import { useState } from "react";
import type { BenchmarkResult } from "../physics/benchmarks";
import type { MonteCarloResult, OptimizationResult, SimulationResult } from "../physics/types";
import { BenchmarkSuite } from "./BenchmarkSuite";
import { MonteCarloPanel } from "./MonteCarloPanel";
import { OptimizationLab } from "./OptimizationLab";
import { ReportGenerator } from "./ReportGenerator";
import { ResearchToolkit } from "./ResearchToolkit";

interface ResearchToolsPanelProps {
  scenarioId: string;
  result: SimulationResult;
  monteCarlo?: MonteCarloResult;
  optimization?: OptimizationResult;
  benchmarks: BenchmarkResult[];
  onMonteCarlo: (result: MonteCarloResult) => void;
  onOptimization: (result: OptimizationResult) => void;
  onBenchmarks: (results: BenchmarkResult[]) => void;
}

type ToolTab = "monte-carlo" | "optimization" | "benchmarks" | "reports" | "sweeps";

const tabs: Array<{ id: ToolTab; label: string }> = [
  { id: "monte-carlo", label: "Monte Carlo" },
  { id: "optimization", label: "Optimization" },
  { id: "benchmarks", label: "Benchmarks" },
  { id: "reports", label: "Reports" },
  { id: "sweeps", label: "Sweeps" }
];

export function ResearchToolsPanel({
  scenarioId,
  result,
  monteCarlo,
  optimization,
  benchmarks,
  onMonteCarlo,
  onOptimization,
  onBenchmarks
}: ResearchToolsPanelProps) {
  const [active, setActive] = useState<ToolTab>("monte-carlo");
  return (
    <section className="panel research-tools-panel">
      <div className="panel-heading compact-heading">
        <h2>Research Tools</h2>
      </div>
      <div className="segmented tool-tabs">
        {tabs.map((tab) => (
          <button className={active === tab.id ? "active" : ""} key={tab.id} onClick={() => setActive(tab.id)}>
            {tab.label}
          </button>
        ))}
      </div>
      <div className="tool-tab-content">
        {active === "monte-carlo" && <MonteCarloPanel scenarioId={scenarioId} result={monteCarlo} onResult={onMonteCarlo} compact />}
        {active === "optimization" && <OptimizationLab result={optimization} onResult={onOptimization} compact />}
        {active === "benchmarks" && <BenchmarkSuite onResults={onBenchmarks} compact />}
        {active === "reports" && <ReportGenerator result={result} benchmarks={benchmarks} monteCarlo={monteCarlo} optimization={optimization} compact />}
        {active === "sweeps" && <ResearchToolkit compact />}
      </div>
    </section>
  );
}
