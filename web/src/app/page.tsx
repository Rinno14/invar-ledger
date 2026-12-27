import BellCurvePinch from "@/components/BellCurvePinch";
import BenchmarkSuite from "@/components/BenchmarkSuite";
import HeroAnatomy from "@/components/HeroAnatomy";
import Layer1Lab from "@/components/Layer1Lab";
import Layer2FlowLab from "@/components/Layer2FlowLab";
import Layer3VisionLab from "@/components/Layer3VisionLab";
import Navbar from "@/components/Navbar";
import ThemeBridge from "@/components/ThemeBridge";

export default function Page() {
  return (
    <main>
      <Navbar />
      <HeroAnatomy />
      <BellCurvePinch />
      <ThemeBridge />
      <div className="bg-obsidian text-fg">
        <Layer1Lab />
        <Layer2FlowLab />
        <Layer3VisionLab />
        <BenchmarkSuite />
        <footer className="border-t border-hairline px-6 py-12 text-center">
          <p className="font-mono text-sm text-fg2">
            InvarLedger · MIT · Neural models propose. Physics, flow conservation and Python decide.
          </p>
        </footer>
      </div>
    </main>
  );
}

