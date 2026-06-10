import type { BodyTrail, ReferenceFrameConfig, ReferenceFrameId, SimulationResult } from "./types";
import { add, cross, magnitude, scale, sub, type Vec3 } from "./vector";

export interface FrameTransform {
  position: Vec3;
  velocity: Vec3;
}

export interface FrameDescriptor {
  id: ReferenceFrameId;
  label: string;
  origin: string;
  orientation: string;
  equations: string[];
  notes: string;
}

const rotateZ = (value: Vec3, angle: number): Vec3 => {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [value[0] * c - value[1] * s, value[0] * s + value[1] * c, value[2]];
};

const trailAtTime = (trail: BodyTrail | undefined, time: number): { position: Vec3; velocity: Vec3 } => {
  if (!trail || trail.samples.length === 0) return { position: [0, 0, 0], velocity: [0, 0, 0] };
  if (trail.samples.length === 1) return { position: trail.samples[0], velocity: [0, 0, 0] };
  let index = 0;
  while (index < trail.times.length - 1 && trail.times[index + 1] < time) index += 1;
  const nextIndex = Math.min(trail.samples.length - 1, index + 1);
  const t0 = trail.times[index] ?? 0;
  const t1 = trail.times[nextIndex] ?? t0 + 1;
  const alpha = Math.max(0, Math.min(1, (time - t0) / Math.max(t1 - t0, 1)));
  const p0 = trail.samples[index];
  const p1 = trail.samples[nextIndex];
  const position: Vec3 = [
    p0[0] + (p1[0] - p0[0]) * alpha,
    p0[1] + (p1[1] - p0[1]) * alpha,
    p0[2] + (p1[2] - p0[2]) * alpha
  ];
  return { position, velocity: scale(sub(p1, p0), 1 / Math.max(t1 - t0, 1)) };
};

const barycenterAtTime = (result: SimulationResult, time: number): { position: Vec3; velocity: Vec3 } => {
  let totalMass = 0;
  let position: Vec3 = [0, 0, 0];
  let velocity: Vec3 = [0, 0, 0];
  for (const body of result.scenario.bodies) {
    const state = trailAtTime(result.bodyTrails.find((trail) => trail.id === body.id), time);
    totalMass += body.mass;
    position = add(position, scale(state.position, body.mass));
    velocity = add(velocity, scale(state.velocity, body.mass));
  }
  return totalMass === 0
    ? { position: [0, 0, 0], velocity: [0, 0, 0] }
    : { position: scale(position, 1 / totalMass), velocity: scale(velocity, 1 / totalMass) };
};

export const defaultFrameForResult = (result: SimulationResult): ReferenceFrameConfig => ({
  id: result.scenario.mode === "slingshot" ? "hci" : "pci",
  originBodyId: result.scenario.encounterBodyId ?? result.scenario.centralBodyId,
  customOrigin: [0, 0, 0],
  customVelocity: [0, 0, 0],
  customRotationRate: 0,
  customOrientationDegrees: 0
});

export const transformToFrame = (
  result: SimulationResult,
  position: Vec3,
  velocity: Vec3,
  time: number,
  frame: ReferenceFrameConfig
): FrameTransform => {
  const originBodyId =
    frame.id === "hci"
      ? "sun"
      : frame.originBodyId ?? result.scenario.encounterBodyId ?? result.scenario.centralBodyId;
  const body = result.scenario.bodies.find((candidate) => candidate.id === originBodyId);
  const bodyTrail = result.bodyTrails.find((trail) => trail.id === originBodyId);
  const originState =
    frame.id === "barycentric"
      ? barycenterAtTime(result, time)
      : frame.id === "custom"
        ? { position: frame.customOrigin ?? [0, 0, 0], velocity: frame.customVelocity ?? [0, 0, 0] }
        : trailAtTime(bodyTrail, time);
  let relativePosition = sub(position, originState.position);
  let relativeVelocity = sub(velocity, originState.velocity);

  if (frame.id === "pcr" || frame.id === "custom") {
    const rotationRate =
      frame.id === "custom"
        ? frame.customRotationRate ?? 0
        : body?.rotationPeriod
          ? (2 * Math.PI) / Math.abs(body.rotationPeriod)
          : 0;
    const orientation = ((frame.customOrientationDegrees ?? 0) * Math.PI) / 180;
    const theta = -(rotationRate * time + orientation);
    const omega: Vec3 = [0, 0, rotationRate];
    relativeVelocity = sub(relativeVelocity, cross(omega, relativePosition));
    relativePosition = rotateZ(relativePosition, theta);
    relativeVelocity = rotateZ(relativeVelocity, theta);
  }

  return { position: relativePosition, velocity: relativeVelocity };
};

export const frameDescriptors = (result: SimulationResult, frame: ReferenceFrameConfig): FrameDescriptor[] => {
  const originName = (id?: string) => result.scenario.bodies.find((body) => body.id === id)?.name ?? "selected body";
  const planet = originName(frame.originBodyId ?? result.scenario.encounterBodyId ?? result.scenario.centralBodyId);
  return [
    {
      id: "pci",
      label: "Planet-Centered Inertial",
      origin: planet,
      orientation: "Axes do not rotate with the planet.",
      equations: ["r_PCI = r - r_planet", "v_PCI = v - v_planet"],
      notes: "Best for local orbital insertion, escape, and hyperbolic arrival geometry."
    },
    {
      id: "pcr",
      label: "Planet-Centered Rotating",
      origin: planet,
      orientation: "Axes rotate with the planet around its spin axis.",
      equations: ["r_PCR = Rz(-omega t)(r - r_planet)", "v_PCR = Rz(-omega t)(v - v_planet - omega x r_PCI)"],
      notes: "Useful for launch-site geometry, ground tracks, and rotating-frame intuition."
    },
    {
      id: "hci",
      label: "Heliocentric Inertial",
      origin: "Sun",
      orientation: "Axes are inertial and centered on the Sun.",
      equations: ["r_HCI = r - r_sun", "v_HCI = v - v_sun"],
      notes: "This is the frame where gravity assists visibly change heliocentric orbital energy."
    },
    {
      id: "barycentric",
      label: "Barycentric",
      origin: "System center of mass",
      orientation: "Axes are inertial; origin follows the mass-weighted barycenter.",
      equations: ["R_b = sum(m_i r_i) / sum(m_i)", "r_B = r - R_b"],
      notes: "Useful for multi-body conservation checks and large systems."
    },
    {
      id: "custom",
      label: "Custom Frame",
      origin: `User origin ${frame.customOrigin?.map((value) => value.toExponential(2)).join(", ") ?? "0, 0, 0"} m`,
      orientation: "User-set z-axis rotation and optional rotation rate.",
      equations: ["r_custom = Rz(-theta)(r - r_0)", "v_custom = Rz(-theta)(v - v_0 - omega x r_custom)"],
      notes: "Use this for local experiment frames, target-plane studies, or publication figures."
    }
  ];
};

export const currentFrameDescriptor = (result: SimulationResult, frame: ReferenceFrameConfig): FrameDescriptor =>
  frameDescriptors(result, frame).find((descriptor) => descriptor.id === frame.id) ?? frameDescriptors(result, frame)[0];

export const frameEnergyComparison = (result: SimulationResult, frame: ReferenceFrameConfig) => {
  const first = result.samples[0];
  const last = result.samples.at(-1);
  if (!first || !last) return [];
  const frames: ReferenceFrameConfig[] = [
    { ...frame, id: "pci" },
    { ...frame, id: "hci" },
    { ...frame, id: "barycentric" },
    { ...frame, id: "pcr" }
  ];
  return frames.map((candidate) => {
    const start = transformToFrame(result, first.position, first.velocity, first.time, candidate);
    const end = transformToFrame(result, last.position, last.velocity, last.time, candidate);
    const startKinetic = 0.5 * magnitude(start.velocity) ** 2;
    const endKinetic = 0.5 * magnitude(end.velocity) ** 2;
    return {
      frame: candidate.id,
      startKinetic,
      endKinetic,
      deltaKinetic: endKinetic - startKinetic
    };
  });
};
