"""Phase 6: Deterministic Compiled Carrier Contract DSL Plug-In."""

from __future__ import annotations

import math

from pydantic import Field

from invar_ledger.schemas import ContractVerdict, StrictDomainModel


class CompiledCarrierContract(StrictDomainModel):
    """Declarative compiled carrier tariff & detention ruleset."""

    contract_id: str
    vendor_id: str
    free_detention_hours: float = 2.0
    standard_hourly_rate_cents: int = 5_000
    hazmat_hourly_rate_cents: int = 8_500
    weekend_cap_cents: int = 30_000
    dock_arrival_grace_mins: int = 15
    non_compilable_triggers: list[str] = Field(
        default_factory=lambda: ["force_majeure", "severe_weather", "port_strike"]
    )


class DetentionClaim(StrictDomainModel):
    """Incoming carrier detention or accessorial surcharge claim."""

    claim_id: str
    invoice_id: str
    vendor_id: str
    total_dwell_hours: float = Field(ge=0.0)
    claimed_amount_cents: int = Field(ge=0)
    is_hazmat: bool = False
    is_weekend: bool = False
    arrival_delay_mins: int = 0
    invoked_clause: str | None = None


class ContractEvaluationResult(StrictDomainModel):
    """Exact-cent deterministic evaluation or advisory routing decision."""

    claim_id: str
    verdict: ContractVerdict
    claimed_amount_cents: int
    allowed_amount_cents: int
    disallowed_delta_cents: int
    billable_hours: float
    applied_hourly_rate_cents: int
    rationale: str


class ContractDSLEvaluator:
    """Sub-millisecond deterministic carrier contract ruleset evaluator."""

    def __init__(self, contract: CompiledCarrierContract) -> None:
        self.contract = contract
        self._non_compilable_set = {t.strip().lower() for t in contract.non_compilable_triggers}

    def evaluate_claim(self, claim: DetentionClaim) -> ContractEvaluationResult:
        """Evaluate a carrier detention claim to the exact cent."""
        if claim.invoked_clause and claim.invoked_clause.strip().lower() in self._non_compilable_set:
            clause = claim.invoked_clause.strip().lower()
            return ContractEvaluationResult(
                claim_id=claim.claim_id,
                verdict=ContractVerdict.NON_COMPILABLE_ADVISORY,
                claimed_amount_cents=claim.claimed_amount_cents,
                allowed_amount_cents=0,
                disallowed_delta_cents=claim.claimed_amount_cents,
                billable_hours=0.0,
                applied_hourly_rate_cents=0,
                rationale=(
                    f"Claim invokes non-compilable clause '{clause}'. "
                    "Strictly isolated from deterministic auto-pay and routed to human legal advisory."
                ),
            )

        # Dock arrival grace window check: carrier forfeits detention if arriving late beyond grace window
        if claim.arrival_delay_mins > self.contract.dock_arrival_grace_mins:
            verdict = (
                ContractVerdict.APPROVED_DETERMINISTIC
                if claim.claimed_amount_cents == 0
                else ContractVerdict.REJECTED_DETERMINISTIC
            )
            return ContractEvaluationResult(
                claim_id=claim.claim_id,
                verdict=verdict,
                claimed_amount_cents=claim.claimed_amount_cents,
                allowed_amount_cents=0,
                disallowed_delta_cents=claim.claimed_amount_cents,
                billable_hours=0.0,
                applied_hourly_rate_cents=0,
                rationale=(
                    f"Carrier arrival delay ({claim.arrival_delay_mins} mins) exceeds contract dock grace "
                    f"window ({self.contract.dock_arrival_grace_mins} mins). Allowed detention = $0.00."
                ),
            )

        billable_hours = max(0.0, claim.total_dwell_hours - self.contract.free_detention_hours)
        rate_cents = (
            self.contract.hazmat_hourly_rate_cents
            if claim.is_hazmat
            else self.contract.standard_hourly_rate_cents
        )
        raw_allowed_cents = int(math.floor(billable_hours * rate_cents + 0.5))

        if claim.is_weekend:
            allowed_cents = min(raw_allowed_cents, self.contract.weekend_cap_cents)
        else:
            allowed_cents = raw_allowed_cents

        if claim.claimed_amount_cents <= allowed_cents:
            verdict = ContractVerdict.APPROVED_DETERMINISTIC
            disallowed = 0
            rationale = (
                f"Deterministic pass: claimed ${claim.claimed_amount_cents / 100.0:,.2f} <= "
                f"contract allowed ${allowed_cents / 100.0:,.2f} "
                f"(billable_hrs={billable_hours:.2f}, rate=${rate_cents / 100.0:,.2f}/hr, "
                f"weekend_cap_applied={claim.is_weekend and raw_allowed_cents > self.contract.weekend_cap_cents})."
            )
        else:
            verdict = ContractVerdict.REJECTED_DETERMINISTIC
            disallowed = claim.claimed_amount_cents - allowed_cents
            rationale = (
                f"Deterministic overcharge rejected: claimed ${claim.claimed_amount_cents / 100.0:,.2f} > "
                f"contract allowed ${allowed_cents / 100.0:,.2f} "
                f"(excess=${disallowed / 100.0:,.2f}, billable_hrs={billable_hours:.2f})."
            )

        return ContractEvaluationResult(
            claim_id=claim.claim_id,
            verdict=verdict,
            claimed_amount_cents=claim.claimed_amount_cents,
            allowed_amount_cents=allowed_cents,
            disallowed_delta_cents=disallowed,
            billable_hours=billable_hours,
            applied_hourly_rate_cents=rate_cents,
            rationale=rationale,
        )
