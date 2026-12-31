"use client";

import { useState } from "react";

import ArchivalMarginRuler from "@/components/ArchivalMarginRuler";
import BellCurvePinch from "@/components/BellCurvePinch";
import BenchmarkSuite from "@/components/BenchmarkSuite";
import EngineeringBoundaries from "@/components/EngineeringBoundaries";
import EngineRoom, { type EngineTab } from "@/components/EngineRoom";
import Footer from "@/components/Footer";
import HeroAnatomy from "@/components/HeroAnatomy";
import Navbar from "@/components/Navbar";
import ValueProposition from "@/components/ValueProposition";

export default function Page() {
  const [engineTab, setEngineTab] = useState<EngineTab>(1);

  const jumpToEngine = (tab: EngineTab) => {
    setEngineTab(tab);
    const el = document.getElementById("engine-room");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <main className="overflow-x-clip bg-paper text-ink">
      <Navbar />
      <ArchivalMarginRuler />
      <HeroAnatomy />
      <ValueProposition onJumpToEngine={jumpToEngine} />
      <BellCurvePinch />
      <EngineRoom activeTab={engineTab} onTabChange={setEngineTab} />
      <BenchmarkSuite onJumpToEngine={jumpToEngine} />
      <EngineeringBoundaries />
      <Footer />
    </main>
  );
}
