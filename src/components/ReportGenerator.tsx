import { FileDown } from "lucide-react";
import type { BenchmarkResult } from "../physics/benchmarks";
import { exportReport } from "../physics/reporting";
import type { MonteCarloResult, OptimizationResult, SimulationResult } from "../physics/types";
import { CollapsibleSection } from "./CollapsibleSection";

interface ReportGeneratorProps {
  result: SimulationResult;
  benchmarks: BenchmarkResult[];
  monteCarlo?: MonteCarloResult;
  optimization?: OptimizationResult;
  compact?: boolean;
}

export function ReportGenerator({ result, benchmarks, monteCarlo, optimization, compact = false }: ReportGeneratorProps) {
  const options = { result, benchmarks, monteCarlo, optimization };
  const content = (
    <>
      <div className="panel-heading compact-heading">
        <h2>Report Generator</h2>
        <span>publication support</span>
      </div>
      <p className="muted-copy">Generate figures-ready data, validation tables, statistical summaries, and manuscript snippets from the current run.</p>
      <div className="export-grid">
        <button onClick={() => exportReport("pdf", options)}>
          <FileDown size={17} />
          PDF
        </button>
        <button onClick={() => exportReport("latex", options)}>
          <FileDown size={17} />
          LaTeX
        </button>
        <button onClick={() => exportReport("csv", options)}>
          <FileDown size={17} />
          CSV
        </button>
        <button onClick={() => exportReport("json", options)}>
          <FileDown size={17} />
          JSON
        </button>
      </div>
    </>
  );
  if (compact) return <section className="tool-card">{content}</section>;
  return (
    <CollapsibleSection title="Report Generator" subtitle="publication support" defaultOpen={false}>
      {content}
    </CollapsibleSection>
  );
}
