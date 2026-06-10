import { useRef, useState } from "react";
import { Cpu, Play } from "lucide-react";
import type { MonteCarloRequest, MonteCarloResult } from "../physics/types";
import { formatNumber, percent } from "../ui/format";

interface MonteCarloPanelProps {
  scenarioId: string;
  result?: MonteCarloResult;
  onResult: (result: MonteCarloResult) => void;
  compact?: boolean;
}

type WorkerResponse =
  | { type: "progress"; completed: number; total: number }
  | { type: "complete"; result: MonteCarloResult };

export function MonteCarloPanel({ scenarioId, result, onResult, compact = false }: MonteCarloPanelProps) {
  const workerRef = useRef<Worker | null>(null);
  const [request, setRequest] = useState<MonteCarloRequest>({
    scenarioId,
    runs: 1_000,
    periapsisSigmaMeters: 10_000,
    velocitySigmaFraction: 0.005,
    burnTimingSigmaSeconds: 45,
    massSigmaFraction: 0.01,
    planetPositionSigmaMeters: 2_500,
    seed: 1234
  });
  const [progress, setProgress] = useState(0);
  const [running, setRunning] = useState(false);

  const update = (key: keyof MonteCarloRequest, value: number) => setRequest((current) => ({ ...current, scenarioId, [key]: value }));
  const run = () => {
    workerRef.current?.terminate();
    const worker = new Worker(new URL("../workers/monteCarlo.worker.ts", import.meta.url), { type: "module" });
    workerRef.current = worker;
    setRunning(true);
    setProgress(0);
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      if (event.data.type === "progress") setProgress(event.data.completed / event.data.total);
      if (event.data.type === "complete") {
        onResult(event.data.result);
        setProgress(1);
        setRunning(false);
        worker.terminate();
      }
    };
    worker.postMessage({ type: "run", payload: { ...request, scenarioId } });
  };

  return (
    <section className={compact ? "tool-card" : "panel"}>
      <div className="panel-heading">
        <h2>Monte Carlo Analysis</h2>
        <span className="run-indicator">
          <Cpu size={16} />
          worker
        </span>
      </div>
      <div className="control-grid compact">
        <label className="field">
          <span>Runs</span>
          <select value={request.runs} onChange={(event) => update("runs", Number(event.target.value))}>
            {[100, 1_000, 10_000, 100_000].map((runs) => (
              <option key={runs} value={runs}>
                {runs.toLocaleString()}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Periapsis sigma</span>
          <input type="number" value={request.periapsisSigmaMeters / 1_000} onChange={(event) => update("periapsisSigmaMeters", Number(event.target.value) * 1_000)} />
          <small>km</small>
        </label>
        <label className="field">
          <span>Velocity sigma</span>
          <input type="number" step={0.1} value={request.velocitySigmaFraction * 100} onChange={(event) => update("velocitySigmaFraction", Number(event.target.value) / 100)} />
          <small>%</small>
        </label>
        <label className="field">
          <span>Burn timing sigma</span>
          <input type="number" value={request.burnTimingSigmaSeconds} onChange={(event) => update("burnTimingSigmaSeconds", Number(event.target.value))} />
          <small>s</small>
        </label>
      </div>
      <button className="primary full-width" onClick={run} disabled={running}>
        <Play size={17} />
        {running ? "Running" : "Run Monte Carlo"}
      </button>
      <div className="progress-track">
        <span style={{ width: `${Math.round(progress * 100)}%` }} />
      </div>
      {result && (
        <div className="summary-grid">
          <div>
            <span>Mean energy</span>
            <strong>{formatNumber(result.meanEnergyChange, "J/kg")}</strong>
          </div>
          <div>
            <span>Mean delta-v</span>
            <strong>{formatNumber(result.meanDeltaV, "m/s")}</strong>
          </div>
          <div>
            <span>Success</span>
            <strong>{percent(result.successProbability)}</strong>
          </div>
          <div>
            <span>95% interval</span>
            <strong>{formatNumber(result.confidenceInterval95[0], "J/kg")} to {formatNumber(result.confidenceInterval95[1], "J/kg")}</strong>
          </div>
        </div>
      )}
      {result && (
        <div className="sensitivity-list">
          {result.sensitivities.map((item) => (
            <div key={item.variable}>
              <span>{item.variable}</span>
              <meter min={0} max={1} value={item.score} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
