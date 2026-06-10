import { Activity, Orbit, Play, RotateCcw } from "lucide-react";
import type { IntegratorMethod, SimulationConfig } from "../physics/types";
import type { ScenarioParameterOverrides } from "../physics/scenarios";
import { scenarioList } from "../physics/scenarios";
import { CollapsibleSection } from "./CollapsibleSection";
import { LabelWithTooltip } from "./Tooltip";

interface ControlPanelProps {
  scenarioId: string;
  params: ScenarioParameterOverrides;
  config: SimulationConfig;
  onScenarioChange: (id: string) => void;
  onParamsChange: (params: ScenarioParameterOverrides) => void;
  onConfigChange: (config: SimulationConfig) => void;
  onRun: () => void;
  onReset: () => void;
}

const integrators: Array<{ id: IntegratorMethod; label: string; hint: string }> = [
  { id: "euler", label: "Euler", hint: "Fast and simple, but error grows quickly. Use only for demonstrations." },
  { id: "rk4", label: "RK4", hint: "Reliable default for short to medium-duration mission studies." },
  { id: "rk45", label: "Adaptive RK45", hint: "Adapts step size using an error estimate. Good near close approaches." },
  { id: "verlet", label: "Velocity Verlet", hint: "Good energy behavior for conservative orbital dynamics." },
  { id: "symplectic", label: "Symplectic", hint: "Best for long-duration gravitational systems where qualitative conservation matters." }
];

export function ControlPanel({
  scenarioId,
  params,
  config,
  onScenarioChange,
  onParamsChange,
  onConfigChange,
  onRun,
  onReset
}: ControlPanelProps) {
  const scenario = scenarioList.find((item) => item.id === scenarioId) ?? scenarioList[0];
  const updateParam = (key: keyof ScenarioParameterOverrides, value: number) => onParamsChange({ ...params, [key]: value });
  return (
    <section className="panel control-panel">
      <div className="panel-heading">
        <h2>Scenario Setup</h2>
        <span className={`mode-badge ${scenario.mode}`}>{scenario.mode}</span>
      </div>

      <CollapsibleSection title="Planet Selection" subtitle={scenario.name}>
        <label className="field">
          <LabelWithTooltip
            label="Scenario"
            tooltip="Preconfigured mission study. Each scenario sets the central body, encounter body, spacecraft, and starting trajectory."
          />
          <select value={scenarioId} onChange={(event) => onScenarioChange(event.target.value)}>
            {scenarioList.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
      </CollapsibleSection>

      <CollapsibleSection title="Initial Conditions" subtitle="orbit and approach geometry">
        <div className="control-grid">
          <label className="field">
            <LabelWithTooltip
              label="Orbit altitude"
              tooltip="Height above the planet for an initial parking orbit. Low Earth orbit is commonly 160 to 2,000 km."
            />
            <input
              type="number"
              min={80}
              step={10}
              value={Math.round((params.orbitAltitude ?? 420_000) / 1_000)}
              onChange={(event) => updateParam("orbitAltitude", Number(event.target.value) * 1_000)}
            />
            <small>km</small>
          </label>
          <label className="field">
            <LabelWithTooltip
              label="Periapsis altitude"
              tooltip="Closest altitude above the encounter body. Lower values increase flyby deflection and capture efficiency, but reduce safety margin."
            />
            <input
              type="number"
              min={25}
              step={25}
              value={Math.round((params.periapsisAltitude ?? 280_000) / 1_000)}
              onChange={(event) => updateParam("periapsisAltitude", Number(event.target.value) * 1_000)}
            />
            <small>km</small>
          </label>
          <label className="field">
            <LabelWithTooltip
              label="Inclination"
              tooltip="Tilt of the orbital plane relative to the reference plane. Equatorial is 0 deg; polar is near 90 deg."
            />
            <input
              type="number"
              min={0}
              max={180}
              step={0.5}
              value={params.inclinationDegrees ?? 28.5}
              onChange={(event) => updateParam("inclinationDegrees", Number(event.target.value))}
            />
            <small>deg</small>
          </label>
        </div>
      </CollapsibleSection>

      <CollapsibleSection title="Thrusters" subtitle="engine model" defaultOpen={false}>
        <div className="control-grid">
          <label className="field">
            <LabelWithTooltip
              label="Engine thrust"
              tooltip="Force produced by the engine. Higher thrust changes velocity faster and consumes propellant faster."
            />
            <input
              type="number"
              min={1}
              step={1_000}
              value={params.thrust ?? 450_000}
              onChange={(event) => updateParam("thrust", Number(event.target.value))}
            />
            <small>N</small>
          </label>
          <label className="field">
            <LabelWithTooltip
              label="Specific impulse"
              tooltip="Engine efficiency measured in seconds. Chemical engines are often 250 to 460 s; electric propulsion can be far higher with low thrust."
            />
            <input
              type="number"
              min={50}
              step={5}
              value={params.isp ?? 450}
              onChange={(event) => updateParam("isp", Number(event.target.value))}
            />
            <small>s</small>
          </label>
        </div>
      </CollapsibleSection>

      <CollapsibleSection title="Burns" subtitle="scheduled maneuvers" defaultOpen={false}>
        <div className="control-grid">
          <label className="field">
            <LabelWithTooltip
              label="Burn timing"
              tooltip="Simulation time when the burn starts. In escape studies, burn timing controls where on the orbit the injection occurs."
            />
            <input
              type="number"
              min={0}
              step={60}
              value={params.burnStart ?? 1_200}
              onChange={(event) => updateParam("burnStart", Number(event.target.value))}
            />
            <small>s</small>
          </label>
          <label className="field">
            <LabelWithTooltip
              label="Burn duration"
              tooltip="How long the engine fires. Longer burns add more delta-v but may smear an ideal impulsive maneuver over a large arc."
            />
            <input
              type="number"
              min={1}
              step={10}
              value={params.burnDuration ?? 420}
              onChange={(event) => updateParam("burnDuration", Number(event.target.value))}
            />
            <small>s</small>
          </label>
        </div>
      </CollapsibleSection>

      <CollapsibleSection title="Numerical Settings" subtitle={config.method.toUpperCase()} defaultOpen={false}>
        <div className="method-block">
          <div className="section-label">
            <Orbit size={16} />
            <span>Integrator</span>
          </div>
          <div className="segmented wrap">
            {integrators.map((integrator) => (
              <button
                key={integrator.id}
                className={config.method === integrator.id ? "active" : ""}
                title={integrator.hint}
                onClick={() => onConfigChange({ ...config, method: integrator.id })}
              >
                {integrator.label}
              </button>
            ))}
          </div>
        </div>
        <div className="toggle-row">
          <label>
            <input
              type="checkbox"
              checked={config.includeBodyBodyGravity}
              onChange={(event) => onConfigChange({ ...config, includeBodyBodyGravity: event.target.checked })}
            />
            N-body body perturbations
          </label>
          <label>
            <input
              type="checkbox"
              checked={config.includeSpacecraftGravity}
              onChange={(event) => onConfigChange({ ...config, includeSpacecraftGravity: event.target.checked })}
            />
            spacecraft gravity
          </label>
        </div>
        <div className="control-grid compact">
          <label className="field">
            <LabelWithTooltip label="Duration" tooltip="Total simulated time. Long runs benefit from symplectic or adaptive integration." />
            <input
              type="number"
              min={1}
              step={0.25}
              value={(config.duration / 86_400).toFixed(2)}
              onChange={(event) => onConfigChange({ ...config, duration: Number(event.target.value) * 86_400 })}
            />
            <small>days</small>
          </label>
          <label className="field">
            <LabelWithTooltip label="Time step" tooltip="Propagation step size. Smaller steps improve accuracy but increase runtime." />
            <input
              type="number"
              min={1}
              step={30}
              value={config.timeStep}
              onChange={(event) => onConfigChange({ ...config, timeStep: Number(event.target.value) })}
            />
            <small>s</small>
          </label>
          <label className="field">
            <LabelWithTooltip label="RK45 tolerance" tooltip="Allowed local error for adaptive RK45. Lower values are more accurate but slower." />
            <input
              type="number"
              min={1}
              step={500}
              value={config.adaptiveTolerance}
              onChange={(event) => onConfigChange({ ...config, adaptiveTolerance: Number(event.target.value) })}
            />
            <small>m</small>
          </label>
        </div>
      </CollapsibleSection>

      <div className="button-row">
        <button className="primary" onClick={onRun}>
          <Play size={17} />
          Run propagation
        </button>
        <button onClick={onReset}>
          <RotateCcw size={17} />
          Reset
        </button>
        <span className="run-indicator">
          <Activity size={16} />
          {scenario.name}
        </span>
      </div>
    </section>
  );
}
