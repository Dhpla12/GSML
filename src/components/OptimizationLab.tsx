import { useState } from "react";
import { FlaskConical, Play } from "lucide-react";
import { runOptimization } from "../physics/optimization";
import type { OptimizationResult, OptimizationSettings } from "../physics/types";
import { createSolarSystemBodies } from "../physics/bodyFactory";
import { formatNumber } from "../ui/format";

interface OptimizationLabProps {
  result?: OptimizationResult;
  onResult: (result: OptimizationResult) => void;
  compact?: boolean;
}

export function OptimizationLab({ result, onResult, compact = false }: OptimizationLabProps) {
  const planets = createSolarSystemBodies().filter((body) => body.kind === "planet");
  const [settings, setSettings] = useState<OptimizationSettings>({
    algorithm: "genetic",
    objective: "energy",
    iterations: 80,
    populationSize: 36,
    planetId: "jupiter"
  });
  const run = () => onResult(runOptimization(settings));

  return (
    <section className={compact ? "tool-card" : "panel"}>
      <div className="panel-heading">
        <h2>Optimization Laboratory</h2>
        <span className="run-indicator">
          <FlaskConical size={16} />
          search
        </span>
      </div>
      <div className="control-grid compact">
        <label className="field">
          <span>Algorithm</span>
          <select value={settings.algorithm} onChange={(event) => setSettings({ ...settings, algorithm: event.target.value as OptimizationSettings["algorithm"] })}>
            <option value="genetic">Genetic Algorithm</option>
            <option value="annealing">Simulated Annealing</option>
            <option value="pso">Particle Swarm</option>
            <option value="differential">Differential Evolution</option>
          </select>
        </label>
        <label className="field">
          <span>Objective</span>
          <select value={settings.objective} onChange={(event) => setSettings({ ...settings, objective: event.target.value as OptimizationSettings["objective"] })}>
            <option value="energy">Maximize energy gain</option>
            <option value="fuel">Minimize fuel usage</option>
            <option value="time">Minimize flight time</option>
            <option value="capture">Maximize capture probability</option>
            <option value="efficiency">Maximize flyby efficiency</option>
          </select>
        </label>
        <label className="field">
          <span>Planet</span>
          <select value={settings.planetId} onChange={(event) => setSettings({ ...settings, planetId: event.target.value })}>
            {planets.map((planet) => (
              <option key={planet.id} value={planet.id}>
                {planet.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Iterations</span>
          <input type="number" min={10} max={500} value={settings.iterations} onChange={(event) => setSettings({ ...settings, iterations: Number(event.target.value) })} />
        </label>
        <label className="field">
          <span>Population</span>
          <input type="number" min={8} max={200} value={settings.populationSize} onChange={(event) => setSettings({ ...settings, populationSize: Number(event.target.value) })} />
        </label>
      </div>
      <button className="primary full-width" onClick={run}>
        <Play size={17} />
        Run optimizer
      </button>
      {result && (
        <div className="summary-grid">
          <div>
            <span>Best score</span>
            <strong>{formatNumber(result.bestScore)}</strong>
          </div>
          <div>
            <span>Periapsis</span>
            <strong>{formatNumber(result.bestVariables.periapsisAltitude / 1_000, "km")}</strong>
          </div>
          <div>
            <span>V infinity</span>
            <strong>{formatNumber(result.bestVariables.vInfinity, "m/s")}</strong>
          </div>
          <div>
            <span>Burn delta-v</span>
            <strong>{formatNumber(result.bestVariables.burnDeltaV, "m/s")}</strong>
          </div>
        </div>
      )}
    </section>
  );
}
