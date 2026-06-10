import type { ReferenceFrameConfig, SimulationResult } from "../physics/types";
import { currentFrameDescriptor, frameEnergyComparison } from "../physics/frames";
import { formatNumber } from "../ui/format";
import { CollapsibleSection } from "./CollapsibleSection";
import { LabelWithTooltip } from "./Tooltip";

interface FramePanelProps {
  result: SimulationResult;
  frame: ReferenceFrameConfig;
  onFrameChange: (frame: ReferenceFrameConfig) => void;
}

export function FramePanel({ result, frame, onFrameChange }: FramePanelProps) {
  const descriptor = currentFrameDescriptor(result, frame);
  const bodies = result.scenario.bodies;
  const energy = frameEnergyComparison(result, frame);
  return (
    <CollapsibleSection title="Reference Frame" subtitle={descriptor.label} defaultOpen={false}>
      <label className="field">
        <LabelWithTooltip
          label="Active frame"
          tooltip="The coordinate system used for visualization and frame-dependent velocity and energy interpretation. Gravity assists look very different in planet-centered and heliocentric frames."
        />
        <select value={frame.id} onChange={(event) => onFrameChange({ ...frame, id: event.target.value as ReferenceFrameConfig["id"] })}>
          <option value="pci">Planet-Centered Inertial</option>
          <option value="pcr">Planet-Centered Rotating</option>
          <option value="hci">Heliocentric Inertial</option>
          <option value="barycentric">Barycentric</option>
          <option value="custom">Custom</option>
        </select>
      </label>
      <label className="field">
        <LabelWithTooltip
          label="Frame origin"
          tooltip="The body or point subtracted from inertial coordinates. For PCI and PCR this is usually the encounter planet."
        />
        <select value={frame.originBodyId ?? result.scenario.encounterBodyId ?? result.scenario.centralBodyId} onChange={(event) => onFrameChange({ ...frame, originBodyId: event.target.value })}>
          {bodies.map((body) => (
            <option key={body.id} value={body.id}>
              {body.name}
            </option>
          ))}
        </select>
      </label>
      {frame.id === "custom" && (
        <div className="control-grid compact">
          {(["x", "y", "z"] as const).map((axis, index) => (
            <label className="field" key={axis}>
              <span>{axis.toUpperCase()} origin</span>
              <input
                type="number"
                value={((frame.customOrigin?.[index] ?? 0) / 1_000).toFixed(0)}
                onChange={(event) => {
                  const next = [...(frame.customOrigin ?? [0, 0, 0])] as [number, number, number];
                  next[index] = Number(event.target.value) * 1_000;
                  onFrameChange({ ...frame, customOrigin: next });
                }}
              />
              <small>km</small>
            </label>
          ))}
          <label className="field">
            <span>Rotation rate</span>
            <input type="number" value={frame.customRotationRate ?? 0} onChange={(event) => onFrameChange({ ...frame, customRotationRate: Number(event.target.value) })} />
            <small>rad/s</small>
          </label>
          <label className="field">
            <span>Orientation</span>
            <input type="number" value={frame.customOrientationDegrees ?? 0} onChange={(event) => onFrameChange({ ...frame, customOrientationDegrees: Number(event.target.value) })} />
            <small>deg</small>
          </label>
        </div>
      )}
      <div className="frame-card">
        <div>
          <span>Origin</span>
          <strong>{descriptor.origin}</strong>
        </div>
        <div>
          <span>Orientation</span>
          <strong>{descriptor.orientation}</strong>
        </div>
        <p>{descriptor.notes}</p>
        <code>{descriptor.equations.join("   |   ")}</code>
      </div>
      <div className="energy-compare">
        {energy.map((item) => (
          <div key={item.frame}>
            <span>{item.frame.toUpperCase()}</span>
            <strong>{formatNumber(item.deltaKinetic, "J/kg")}</strong>
          </div>
        ))}
      </div>
    </CollapsibleSection>
  );
}
