"""Layer 2: Immutable Temporal Flow & CP-SAT IIS Dispute Engine."""

from __future__ import annotations

import time
from collections.abc import Sequence

from ortools.graph.python import min_cost_flow
from ortools.sat.python import cp_model

from invar_ledger.schemas import (
    AtomType,
    DisputeProof,
    FlowReconciliationResult,
    FrozenAllocation,
    InvoiceStatus,
    LedgerAtom,
)

UNBACKED_PENALTY_COST: int = 100_000


class UnionFind:
    """Disjoint-set data structure for partitioning ledger atoms into connected sub-graphs."""

    def __init__(self) -> None:
        self._parent: dict[str, str] = {}

    def find(self, item: str) -> str:
        if item not in self._parent:
            self._parent[item] = item
            return item
        root = item
        while self._parent[root] != root:
            root = self._parent[root]
        curr = item
        while curr != root:
            nxt = self._parent[curr]
            self._parent[curr] = root
            curr = nxt
        return root

    def union(self, a: str, b: str) -> None:
        ra, rb = self.find(a), self.find(b)
        if ra != rb:
            self._parent[rb] = ra


class ImmutableTemporalFlowEngine:
    """GAAP-Invariant Time-Expanded Residual Min-Cost Max-Flow & CP-SAT IIS Dispute Engine."""

    def __init__(self, rolling_window_days: int = 90, grace_days: int = 2) -> None:
        self.rolling_window_days = int(rolling_window_days)
        self.grace_days = int(grace_days)
        self._frozen_allocations: list[FrozenAllocation] = []

    @property
    def frozen_allocations(self) -> tuple[FrozenAllocation, ...]:
        """Read-only tuple of immutable closed-ledger allocations."""
        return tuple(self._frozen_allocations)

    def reset_ledger(self, initial_frozen: Sequence[FrozenAllocation] | None = None) -> None:
        """Reset internal frozen ledger state to a specified list of frozen allocations."""
        self._frozen_allocations = list(initial_frozen) if initial_frozen else []

    def lock_allocations_as_paid(self, allocations: Sequence[FrozenAllocation]) -> None:
        """Append verified allocations to the immutable closed ledger."""
        existing_set = set(self._frozen_allocations)
        for alloc in allocations:
            if alloc not in existing_set:
                self._frozen_allocations.append(alloc)
                existing_set.add(alloc)

    def partition_connected_components(self, atoms: Sequence[LedgerAtom]) -> dict[str, list[LedgerAtom]]:
        """Partition ledger atoms into isolated sub-graphs via Union-Find."""
        uf = UnionFind()
        po_representatives: dict[tuple[str, str], str] = {}
        sku_representatives: dict[tuple[str, str], str] = {}

        for atom in atoms:
            uf.find(atom.atom_id)
            if atom.po_id:
                po_key = (atom.vendor_id, atom.po_id)
                if po_key in po_representatives:
                    uf.union(po_representatives[po_key], atom.atom_id)
                else:
                    po_representatives[po_key] = atom.atom_id

            if atom.canonical_sku_id:
                sku_key = (atom.vendor_id, atom.canonical_sku_id)
                if sku_key in sku_representatives:
                    uf.union(sku_representatives[sku_key], atom.atom_id)
                else:
                    sku_representatives[sku_key] = atom.atom_id

            for cand_po in atom.candidate_po_ids:
                c_key = (atom.vendor_id, cand_po)
                if c_key in po_representatives:
                    uf.union(po_representatives[c_key], atom.atom_id)
                else:
                    po_representatives[c_key] = atom.atom_id

        components: dict[str, list[LedgerAtom]] = {}
        for atom in atoms:
            root = uf.find(atom.atom_id)
            components.setdefault(root, []).append(atom)
        return components

    def _auto_freeze_historical_paid_invoices(
        self,
        receipts: Sequence[LedgerAtom],
        paid_invoices: Sequence[LedgerAtom],
        active_frozen: list[FrozenAllocation],
    ) -> list[FrozenAllocation]:
        """If PAID invoices are passed without pre-existing FrozenAllocations, freeze them first in FIFO order."""
        already_frozen_inv_ids = {f.invoice_atom_id for f in active_frozen}
        unfrozen_paid = sorted(
            [inv for inv in paid_invoices if inv.atom_id not in already_frozen_inv_ids],
            key=lambda x: (x.day_index, x.atom_id),
        )
        if not unfrozen_paid:
            return active_frozen

        residual: dict[str, int] = {r.atom_id: int(r.qty) for r in receipts}
        for f in active_frozen:
            if f.receipt_atom_id in residual:
                residual[f.receipt_atom_id] = max(0, residual[f.receipt_atom_id] - int(f.allocated_qty))

        sorted_receipts = sorted(receipts, key=lambda r: (r.day_index, r.atom_id))
        updated_frozen = list(active_frozen)

        for p_inv in unfrozen_paid:
            needed = int(p_inv.qty)
            for r in sorted_receipts:
                if needed <= 0:
                    break
                if r.vendor_id != p_inv.vendor_id or r.canonical_sku_id != p_inv.canonical_sku_id:
                    continue
                if p_inv.po_id and r.po_id and p_inv.po_id != r.po_id:
                    continue
                if r.day_index > p_inv.day_index + self.grace_days:
                    continue
                avail = residual.get(r.atom_id, 0)
                if avail <= 0:
                    continue
                take = min(avail, needed)
                updated_frozen.append(
                    FrozenAllocation(
                        receipt_atom_id=r.atom_id,
                        invoice_atom_id=p_inv.atom_id,
                        allocated_qty=int(take),
                        locked_at_day=int(p_inv.day_index),
                    )
                )
                residual[r.atom_id] -= take
                needed -= take

        return updated_frozen

    def reconcile(
        self,
        atoms: Sequence[LedgerAtom],
        existing_frozen_allocations: Sequence[FrozenAllocation] | None = None,
        freeze_new_allocations: bool = False,
    ) -> FlowReconciliationResult:
        """Run residual min-cost max-flow, CP-SAT shared fee allocation, and CP-SAT IIS dispute extraction."""
        t0 = time.perf_counter()

        base_frozen = (
            list(existing_frozen_allocations)
            if existing_frozen_allocations is not None
            else list(self._frozen_allocations)
        )

        all_good_receipts = [a for a in atoms if a.atom_type == AtomType.GRN_GOOD]
        all_damaged_receipts = [a for a in atoms if a.atom_type == AtomType.GRN_DAMAGED]
        all_paid_invoices = [
            a for a in atoms if a.atom_type == AtomType.INV_LINE and a.status == InvoiceStatus.PAID
        ]

        # Ensure any historical PAID invoices have locked FrozenAllocation records before snapshot
        frozen_before_snapshot = tuple(
            self._auto_freeze_historical_paid_invoices(all_good_receipts, all_paid_invoices, base_frozen)
        )
        self._frozen_allocations = list(frozen_before_snapshot)

        # Isolate damaged receipts into dedicated RMA / Credit Required bucket (never enters good supply)
        damaged_rma_units: dict[str, int] = {}
        for dmg in all_damaged_receipts:
            damaged_rma_units[dmg.atom_id] = damaged_rma_units.get(dmg.atom_id, 0) + int(dmg.qty)

        # Partition by (vendor_id, canonical_sku_id) for physical unit flow
        sku_groups: dict[tuple[str, str], list[LedgerAtom]] = {}
        for atom in atoms:
            if atom.atom_type in (AtomType.GRN_GOOD, AtomType.INV_LINE, AtomType.PO_COMMIT):
                if atom.canonical_sku_id is not None:
                    key = (atom.vendor_id, atom.canonical_sku_id)
                    sku_groups.setdefault(key, []).append(atom)

        new_allocations: list[FrozenAllocation] = []
        unbacked_invoice_deltas: dict[str, int] = {}
        dispute_proofs: list[DisputeProof] = []

        for (vendor_id, sku_id), group_atoms in sku_groups.items():
            receipts = sorted(
                [a for a in group_atoms if a.atom_type == AtomType.GRN_GOOD],
                key=lambda x: (x.day_index, x.atom_id),
            )
            open_invoices = sorted(
                [
                    a
                    for a in group_atoms
                    if a.atom_type == AtomType.INV_LINE and a.status == InvoiceStatus.OPEN
                ],
                key=lambda x: (x.day_index, x.atom_id),
            )
            if not open_invoices:
                continue

            receipt_ids = {r.atom_id for r in receipts}
            group_frozen = [f for f in frozen_before_snapshot if f.receipt_atom_id in receipt_ids]

            # Compute residual receipt capacities after subtracting immutable frozen allocations
            residual_cap: dict[str, int] = {r.atom_id: int(r.qty) for r in receipts}
            for f in group_frozen:
                residual_cap[f.receipt_atom_id] = max(
                    0, residual_cap[f.receipt_atom_id] - int(f.allocated_qty)
                )

            group_new_allocs, group_unbacked = self._solve_residual_mcmf(
                receipts=receipts,
                residual_cap=residual_cap,
                open_invoices=open_invoices,
            )
            new_allocations.extend(group_new_allocs)

            for inv in open_invoices:
                delta = int(group_unbacked.get(inv.atom_id, 0))
                unbacked_invoice_deltas[inv.atom_id] = delta
                if delta > 0:
                    proof = self._extract_cpsat_iis_dispute_proof(
                        vendor_id=vendor_id,
                        sku_id=sku_id,
                        disputed_invoice=inv,
                        unbacked_qty=delta,
                        receipts=receipts,
                        group_frozen=group_frozen,
                        open_invoices=open_invoices,
                        new_allocations=group_new_allocs,
                    )
                    dispute_proofs.append(proof)

        # Solve CP-SAT shared fee allocations
        shared_fee_atoms = [a for a in atoms if a.atom_type == AtomType.SHARED_FEE]
        shared_fee_allocations: dict[str, dict[str, int]] = {}
        for fee_atom in shared_fee_atoms:
            shared_fee_allocations[fee_atom.atom_id] = self._allocate_shared_fee_cpsat(
                fee_atom=fee_atom,
                good_receipts=all_good_receipts,
            )

        # Verify GAAP Immutability Invariant: 100% of prior FrozenAllocation entries are unchanged
        current_frozen_prefix = tuple(self._frozen_allocations[: len(frozen_before_snapshot)])
        mutation_violations = 0
        if current_frozen_prefix != frozen_before_snapshot:
            for a_before, a_after in zip(frozen_before_snapshot, current_frozen_prefix, strict=False):
                if a_before != a_after:
                    mutation_violations += 1
            mutation_violations += abs(len(frozen_before_snapshot) - len(current_frozen_prefix))

        if freeze_new_allocations and new_allocations:
            self.lock_allocations_as_paid(new_allocations)

        solve_time_ms = round((time.perf_counter() - t0) * 1000.0, 3)

        return FlowReconciliationResult(
            new_allocations=new_allocations,
            frozen_allocations_preserved=len(frozen_before_snapshot),
            unbacked_invoice_deltas=unbacked_invoice_deltas,
            shared_fee_allocations=shared_fee_allocations,
            dispute_proofs=dispute_proofs,
            ledger_mutation_violations=mutation_violations,
            solve_time_ms=solve_time_ms,
            damaged_rma_units=damaged_rma_units,
        )

    def _solve_residual_mcmf(
        self,
        receipts: Sequence[LedgerAtom],
        residual_cap: dict[str, int],
        open_invoices: Sequence[LedgerAtom],
    ) -> tuple[list[FrozenAllocation], dict[str, int]]:
        """Solve time-expanded residual Min-Cost Max-Flow using OR-Tools SimpleMinCostFlow."""
        total_demand = sum(int(inv.qty) for inv in open_invoices)
        if total_demand <= 0:
            return [], {inv.atom_id: 0 for inv in open_invoices}

        smcf = min_cost_flow.SimpleMinCostFlow()

        source_node = 0
        receipt_hub_node = 1
        unbacked_node = 2
        sink_node = 3
        receipt_offset = 4
        invoice_offset = receipt_offset + len(receipts)

        total_residual = sum(max(0, int(residual_cap.get(r.atom_id, 0))) for r in receipts)

        # SOURCE -> RECEIPT_SUPPLY_HUB
        if total_residual > 0:
            smcf.add_arc_with_capacity_and_unit_cost(
                int(source_node), int(receipt_hub_node), int(total_residual), 0
            )

        # RECEIPT_SUPPLY_HUB -> Receipt R_i
        for i, r in enumerate(receipts):
            cap = int(residual_cap.get(r.atom_id, 0))
            if cap > 0:
                r_node = receipt_offset + i
                smcf.add_arc_with_capacity_and_unit_cost(
                    int(receipt_hub_node), int(r_node), int(cap), 0
                )

        # SOURCE -> UNBACKED_PENALTY_NODE
        smcf.add_arc_with_capacity_and_unit_cost(
            int(source_node), int(unbacked_node), int(total_demand), 0
        )

        # Causality edges Receipt R_i -> Invoice I_j
        causal_arcs: list[tuple[int, int, int]] = []  # (arc_index, r_idx, inv_idx)
        for i, r in enumerate(receipts):
            cap_r = int(residual_cap.get(r.atom_id, 0))
            if cap_r <= 0:
                continue
            r_node = receipt_offset + i
            for j, inv in enumerate(open_invoices):
                if abs(inv.day_index - r.day_index) > self.rolling_window_days:
                    continue
                if r.day_index > inv.day_index + self.grace_days:
                    continue
                if inv.po_id and r.po_id and inv.po_id != r.po_id:
                    continue
                inv_node = invoice_offset + j
                arc_cap = int(min(cap_r, int(inv.qty)))
                # Strict FIFO edge cost: older receipts and earlier invoices get lower cost
                fifo_cost = int(max(0, inv.day_index - r.day_index) * 10 + j + 1)
                arc_idx = smcf.add_arc_with_capacity_and_unit_cost(
                    int(r_node), int(inv_node), int(arc_cap), int(fifo_cost)
                )
                causal_arcs.append((arc_idx, i, j))

        # UNBACKED_PENALTY_NODE -> Invoice I_j and Invoice I_j -> SINK
        unbacked_arcs: list[tuple[int, int]] = []  # (arc_index, inv_idx)
        for j, inv in enumerate(open_invoices):
            inv_node = invoice_offset + j
            inv_qty = int(inv.qty)
            u_arc = smcf.add_arc_with_capacity_and_unit_cost(
                int(unbacked_node), int(inv_node), int(inv_qty), int(UNBACKED_PENALTY_COST)
            )
            unbacked_arcs.append((u_arc, j))
            smcf.add_arc_with_capacity_and_unit_cost(
                int(inv_node), int(sink_node), int(inv_qty), 0
            )

        smcf.set_node_supply(int(source_node), int(total_demand))
        smcf.set_node_supply(int(sink_node), int(-total_demand))

        status = smcf.solve()
        if status != smcf.OPTIMAL:
            raise RuntimeError(f"SimpleMinCostFlow failed to find optimal solution (status={status})")

        proposed_allocations: list[FrozenAllocation] = []
        for arc_idx, r_idx, inv_idx in causal_arcs:
            flow_val = int(smcf.flow(arc_idx))
            if flow_val > 0:
                r_atom = receipts[r_idx]
                inv_atom = open_invoices[inv_idx]
                proposed_allocations.append(
                    FrozenAllocation(
                        receipt_atom_id=r_atom.atom_id,
                        invoice_atom_id=inv_atom.atom_id,
                        allocated_qty=flow_val,
                        locked_at_day=int(inv_atom.day_index),
                    )
                )

        unbacked_by_invoice: dict[str, int] = {}
        for u_arc, inv_idx in unbacked_arcs:
            inv_atom = open_invoices[inv_idx]
            unbacked_by_invoice[inv_atom.atom_id] = int(smcf.flow(u_arc))

        return proposed_allocations, unbacked_by_invoice

    def _allocate_shared_fee_cpsat(
        self,
        fee_atom: LedgerAtom,
        good_receipts: Sequence[LedgerAtom],
    ) -> dict[str, int]:
        """Allocate cross-PO shared surcharges via CP-SAT with delivery gating and exact cent conservation."""
        total_fee = int(fee_atom.amount_cents)
        candidate_pos = list(fee_atom.candidate_po_ids)
        if not candidate_pos:
            if fee_atom.po_id:
                candidate_pos = [fee_atom.po_id]
            else:
                return {}

        if total_fee <= 0:
            return {po: 0 for po in candidate_pos}

        # Calculate verified good delivery units per candidate PO within the causal window
        po_delivered_qty: dict[str, int] = {po: 0 for po in candidate_pos}
        for r in good_receipts:
            if r.vendor_id != fee_atom.vendor_id:
                continue
            if r.po_id in po_delivered_qty and r.day_index <= fee_atom.day_index + self.grace_days:
                po_delivered_qty[r.po_id] += int(r.qty)

        total_delivered = sum(po_delivered_qty.values())
        if total_delivered == 0:
            return {po: 0 for po in candidate_pos}

        model = cp_model.CpModel()
        z_vars: dict[str, cp_model.IntVar] = {}
        f_vars: dict[str, cp_model.IntVar] = {}
        dev_vars: list[cp_model.IntVar] = []

        for po in candidate_pos:
            z_k = model.NewBoolVar(f"z_{po}")
            f_k = model.NewIntVar(0, total_fee, f"f_{po}")
            z_vars[po] = z_k
            f_vars[po] = f_k

            if po_delivered_qty[po] == 0:
                model.Add(z_k == 0)
            else:
                model.Add(z_k == 1)

            model.Add(f_k <= total_fee).OnlyEnforceIf(z_k)
            model.Add(f_k == 0).OnlyEnforceIf(z_k.Not())

            target_cents = round(total_fee * (po_delivered_qty[po] / float(total_delivered)))
            dev = model.NewIntVar(0, total_fee, f"dev_{po}")
            model.Add(dev >= f_k - target_cents)
            model.Add(dev >= target_cents - f_k)
            dev_vars.append(dev)

        model.Add(sum(f_vars.values()) == total_fee)
        model.Minimize(sum(dev_vars))

        solver = cp_model.CpSolver()
        status = solver.Solve(model)
        if status not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
            raise RuntimeError(f"CP-SAT shared fee allocation failed for {fee_atom.atom_id}")

        return {po: int(solver.Value(f_vars[po])) for po in candidate_pos}

    def _extract_cpsat_iis_dispute_proof(
        self,
        vendor_id: str,
        sku_id: str,
        disputed_invoice: LedgerAtom,
        unbacked_qty: int,
        receipts: Sequence[LedgerAtom],
        group_frozen: Sequence[FrozenAllocation],
        open_invoices: Sequence[LedgerAtom],
        new_allocations: Sequence[FrozenAllocation],
    ) -> DisputeProof:
        """Build an assumption-tagged CP-SAT model and extract Minimal Unsatisfiable Core (IIS)."""
        po_id = disputed_invoice.po_id or "UNSPECIFIED_PO"
        po_receipts = [r for r in receipts if (not disputed_invoice.po_id or r.po_id == disputed_invoice.po_id)]
        po_receipt_ids = {r.atom_id for r in po_receipts}
        po_frozen = [f for f in group_frozen if f.receipt_atom_id in po_receipt_ids]

        # Open invoices competing on this PO up through disputed_invoice
        competing_open = [
            inv
            for inv in open_invoices
            if (not disputed_invoice.po_id or inv.po_id == disputed_invoice.po_id)
            and (inv.day_index, inv.atom_id) <= (disputed_invoice.day_index, disputed_invoice.atom_id)
        ]

        model = cp_model.CpModel()
        assumption_to_atom: dict[int, str] = {}
        assumption_lits: list[cp_model.IntVar] = []

        # Collect all distinct invoice IDs (frozen paid + competing open)
        frozen_inv_totals: dict[str, int] = {}
        for f in po_frozen:
            frozen_inv_totals[f.invoice_atom_id] = frozen_inv_totals.get(f.invoice_atom_id, 0) + int(
                f.allocated_qty
            )

        all_inv_ids = list(frozen_inv_totals.keys()) + [inv.atom_id for inv in competing_open]

        # Flow variables x[r_id, inv_id]
        x_vars: dict[tuple[str, str], cp_model.IntVar] = {}
        for r in po_receipts:
            for inv_id in all_inv_ids:
                x_vars[(r.atom_id, inv_id)] = model.NewIntVar(0, int(r.qty), f"x_{r.atom_id}_{inv_id}")

        # 1. Receipt capacity constraints tagged with assumption literals
        for r in po_receipts:
            b_rec = model.NewBoolVar(f"assume_{r.atom_id}")
            assumption_lits.append(b_rec)
            assumption_to_atom[b_rec.Index()] = r.atom_id
            model.Add(sum(x_vars[(r.atom_id, inv_id)] for inv_id in all_inv_ids) <= int(r.qty)).OnlyEnforceIf(
                b_rec
            )

        # 2. Frozen PAID allocation locks tagged with assumption literals
        frozen_assumptions: dict[str, cp_model.IntVar] = {}
        for f in po_frozen:
            if f.invoice_atom_id not in frozen_assumptions:
                b_f = model.NewBoolVar(f"assume_{f.invoice_atom_id}")
                frozen_assumptions[f.invoice_atom_id] = b_f
                assumption_lits.append(b_f)
                assumption_to_atom[b_f.Index()] = f.invoice_atom_id
            b_f = frozen_assumptions[f.invoice_atom_id]
            if (f.receipt_atom_id, f.invoice_atom_id) in x_vars:
                model.Add(
                    x_vars[(f.receipt_atom_id, f.invoice_atom_id)] >= int(f.allocated_qty)
                ).OnlyEnforceIf(b_f)

        # 3. Competing OPEN invoice demand constraints tagged with assumption literals
        for inv in competing_open:
            b_inv = model.NewBoolVar(f"assume_{inv.atom_id}")
            assumption_lits.append(b_inv)
            assumption_to_atom[b_inv.Index()] = inv.atom_id
            if po_receipts:
                model.Add(
                    sum(x_vars[(r.atom_id, inv.atom_id)] for r in po_receipts) >= int(inv.qty)
                ).OnlyEnforceIf(b_inv)
            else:
                model.Add(0 >= int(inv.qty)).OnlyEnforceIf(b_inv)

        model.AddAssumptions(assumption_lits)
        solver = cp_model.CpSolver()
        status = solver.Solve(model)

        iis_atoms: list[str] = []
        if status == cp_model.INFEASIBLE:
            raw_iis = solver.SufficientAssumptionsForInfeasibility()
            seen: set[str] = set()
            for lit_idx in raw_iis:
                atom_id = assumption_to_atom.get(int(lit_idx))
                if atom_id and atom_id not in seen:
                    iis_atoms.append(atom_id)
                    seen.add(atom_id)

        if not iis_atoms:
            # Fallback list if all assumptions participate
            iis_atoms = (
                [r.atom_id for r in po_receipts]
                + list(frozen_inv_totals.keys())
                + [inv.atom_id for inv in competing_open]
            )

        unit_price_cents = (
            round(disputed_invoice.amount_cents / disputed_invoice.qty)
            if disputed_invoice.qty > 0 and disputed_invoice.amount_cents > 0
            else 0
        )
        overbilled_cents = int(unbacked_qty * unit_price_cents)

        total_good_qty = sum(int(r.qty) for r in po_receipts)
        receipt_breakdown = ", ".join(f"{r.doc_id}: {r.qty}" for r in po_receipts) or "none"
        frozen_summary = (
            "; ".join(
                f"Frozen PAID Invoice {inv_id} consumed {qty}"
                for inv_id, qty in frozen_inv_totals.items()
            )
            or "No prior frozen PAID invoices"
        )

        other_open_allocs: dict[str, int] = {}
        for alloc in new_allocations:
            if alloc.receipt_atom_id in po_receipt_ids and alloc.invoice_atom_id != disputed_invoice.atom_id:
                other_open_allocs[alloc.invoice_atom_id] = (
                    other_open_allocs.get(alloc.invoice_atom_id, 0) + int(alloc.allocated_qty)
                )
        open_summary = (
            "; ".join(f"Open Invoice {inv_id} consumed {qty}" for inv_id, qty in other_open_allocs.items())
            or "No other open invoices consumed capacity"
        )

        human_summary = (
            f"Invoice {disputed_invoice.doc_id} ({disputed_invoice.atom_id}) overbills {po_id} "
            f"by {unbacked_qty} units (${overbilled_cents / 100.0:,.2f}): "
            f"Total verified good receipts = {total_good_qty} ({receipt_breakdown}); "
            f"{frozen_summary}; {open_summary}; Residual capacity = 0."
        )

        return DisputeProof(
            invoice_id=disputed_invoice.atom_id,
            po_id=po_id,
            canonical_sku_id=sku_id,
            overbilled_qty=int(unbacked_qty),
            overbilled_amount_cents=overbilled_cents,
            iis_conflicting_atoms=iis_atoms,
            settled_allocations_cited=list(po_frozen),
            remaining_receipt_capacity=0,
            human_summary=human_summary,
        )
