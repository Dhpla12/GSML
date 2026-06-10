import { Download } from "lucide-react";
import type { SimulationResult } from "../physics/types";
import { exportSimulation } from "../physics/exporters";

interface ExportPanelProps {
  result: SimulationResult;
}

export function ExportPanel({ result }: ExportPanelProps) {
  return (
    <section className="panel">
      <div className="panel-heading">
        <h2>Data Export</h2>
        <span>{result.samples.length.toLocaleString()} samples</span>
      </div>
      <div className="export-grid">
        <button onClick={() => exportSimulation(result, "csv")}>
          <Download size={17} />
          CSV
        </button>
        <button onClick={() => exportSimulation(result, "json")}>
          <Download size={17} />
          JSON
        </button>
        <button onClick={() => exportSimulation(result, "excel")}>
          <Download size={17} />
          Excel
        </button>
        <button onClick={() => exportSimulation(result, "matlab")}>
          <Download size={17} />
          MATLAB
        </button>
      </div>
    </section>
  );
}
