import { Plus, Trash2 } from "lucide-react";
import type { CelestialBody } from "../physics/types";
import { G } from "../physics/constants";
import { useState } from "react";
import { CollapsibleSection } from "./CollapsibleSection";
import { LabelWithTooltip } from "./Tooltip";

interface BodyEditorProps {
  bodies: CelestialBody[];
  customBodies: CelestialBody[];
  onAddBody: (body: CelestialBody) => void;
  onRemoveBody: (id: string) => void;
}

const density = (mass: number, radius: number) => mass / ((4 / 3) * Math.PI * radius ** 3);

export function BodyEditor({ bodies, customBodies, onAddBody, onRemoveBody }: BodyEditorProps) {
  const [draft, setDraft] = useState({
    name: "Custom asteroid",
    mass: 8e18,
    radius: 12_000,
    x: 1.01e8,
    y: -2.4e8,
    z: 0,
    vx: 0,
    vy: 240,
    vz: 0,
    j2: 0,
    atmosphere: false
  });
  const addBody = () => {
    const id = `custom-${Date.now()}`;
    onAddBody({
      id,
      name: draft.name || "Custom body",
      kind: "custom",
      mass: draft.mass,
      radius: draft.radius,
      density: density(draft.mass, draft.radius),
      rotationPeriod: 12 * 3_600,
      axialTilt: 0,
      position: [draft.x * 1_000, draft.y * 1_000, draft.z * 1_000],
      velocity: [draft.vx, draft.vy, draft.vz],
      color: "#95d5b2",
      j2: draft.j2 || undefined,
      surfaceGravity: (G * draft.mass) / draft.radius ** 2,
      atmosphere: draft.atmosphere ? { enabled: true, scaleHeight: 7_500, surfaceDensity: 0.1, referenceCd: 2.0 } : undefined
    });
  };

  return (
    <section className="panel">
      <CollapsibleSection title="Celestial Bodies" subtitle={`${bodies.length + customBodies.length} active`} defaultOpen={false}>
      <div className="body-list">
        {[...bodies, ...customBodies].map((body) => (
          <div className="body-row" key={body.id}>
            <span style={{ background: body.color }} />
            <strong>{body.name}</strong>
            <small>{body.kind}</small>
            <small>{body.mass.toExponential(2)} kg</small>
            {body.id.startsWith("custom") && (
              <button className="icon-button" title="Remove body" onClick={() => onRemoveBody(body.id)}>
                <Trash2 size={16} />
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="editor-grid">
        <label className="field wide">
          <LabelWithTooltip label="Name" tooltip="Human-readable body name. Use concise labels such as Europa, Test asteroid, or Binary companion." />
          <input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
        </label>
        <label className="field">
          <LabelWithTooltip label="Mass" tooltip="Body mass in kilograms. Asteroids may be 1e12-1e21 kg, moons 1e20-1e23 kg, planets 1e23-1e28 kg." />
          <input type="number" value={draft.mass} onChange={(event) => setDraft({ ...draft, mass: Number(event.target.value) })} />
          <small>kg</small>
        </label>
        <label className="field">
          <LabelWithTooltip label="Radius" tooltip="Mean radius in meters. Small asteroids may be 100-50,000 m; Earth is about 6,371,000 m." />
          <input type="number" value={draft.radius} onChange={(event) => setDraft({ ...draft, radius: Number(event.target.value) })} />
          <small>m</small>
        </label>
        <label className="field">
          <span>X</span>
          <input type="number" value={draft.x} onChange={(event) => setDraft({ ...draft, x: Number(event.target.value) })} />
          <small>km</small>
        </label>
        <label className="field">
          <span>Y</span>
          <input type="number" value={draft.y} onChange={(event) => setDraft({ ...draft, y: Number(event.target.value) })} />
          <small>km</small>
        </label>
        <label className="field">
          <span>Z</span>
          <input type="number" value={draft.z} onChange={(event) => setDraft({ ...draft, z: Number(event.target.value) })} />
          <small>km</small>
        </label>
        <label className="field">
          <span>Vx</span>
          <input type="number" value={draft.vx} onChange={(event) => setDraft({ ...draft, vx: Number(event.target.value) })} />
          <small>m/s</small>
        </label>
        <label className="field">
          <span>Vy</span>
          <input type="number" value={draft.vy} onChange={(event) => setDraft({ ...draft, vy: Number(event.target.value) })} />
          <small>m/s</small>
        </label>
        <label className="field">
          <span>Vz</span>
          <input type="number" value={draft.vz} onChange={(event) => setDraft({ ...draft, vz: Number(event.target.value) })} />
          <small>m/s</small>
        </label>
        <label className="field">
          <span>J2</span>
          <input type="number" value={draft.j2} onChange={(event) => setDraft({ ...draft, j2: Number(event.target.value) })} />
        </label>
        <label className="checkbox-field">
          <input type="checkbox" checked={draft.atmosphere} onChange={(event) => setDraft({ ...draft, atmosphere: event.target.checked })} />
          Atmosphere
        </label>
      </div>
      <button className="primary full-width" onClick={addBody}>
        <Plus size={17} />
        Add custom body
      </button>
      </CollapsibleSection>
    </section>
  );
}
