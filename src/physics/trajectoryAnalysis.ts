import { G } from "./constants";
import { bPlaneCoordinates, flybyTurningAngle, gravitationalParameter } from "./orbitalMechanics";
import type { CelestialBody, SimulationResult } from "./types";
import { cross, dot, magnitude, normalize, scale, sub, type Vec3 } from "./vector";

export interface OrbitalElements {
  semiMajorAxis: number;
  eccentricity: number;
  inclination: number;
  raan: number;
  argumentOfPeriapsis: number;
  trueAnomaly: number;
  period?: number;
}

export interface TrajectoryAnalysisPoint {
  time: number;
  hyperbolicExcessVelocity: number;
  turningAngle: number;
  bPlaneT: number;
  bPlaneR: number;
  bPlaneMagnitude: number;
  jacobiConstant?: number;
  elements: OrbitalElements;
}

const clamp = (value: number, min = -1, max = 1) => Math.max(min, Math.min(max, value));

export const orbitalElementsFromState = (relativePosition: Vec3, relativeVelocity: Vec3, mu: number): OrbitalElements => {
  const r = magnitude(relativePosition);
  const v = magnitude(relativeVelocity);
  const h = cross(relativePosition, relativeVelocity);
  const hMag = magnitude(h);
  const n = cross([0, 0, 1], h);
  const nMag = magnitude(n);
  const eccentricityVector = sub(scale(cross(relativeVelocity, h), 1 / Math.max(mu, 1)), scale(relativePosition, 1 / Math.max(r, 1)));
  const eccentricity = magnitude(eccentricityVector);
  const energy = 0.5 * v ** 2 - mu / Math.max(r, 1);
  const semiMajorAxis = Math.abs(energy) < 1e-12 ? Number.POSITIVE_INFINITY : -mu / (2 * energy);
  const inclination = Math.acos(clamp(h[2] / Math.max(hMag, 1)));
  let raan = nMag === 0 ? 0 : Math.acos(clamp(n[0] / nMag));
  if (n[1] < 0) raan = 2 * Math.PI - raan;
  let argumentOfPeriapsis = nMag === 0 || eccentricity === 0 ? 0 : Math.acos(clamp(dot(n, eccentricityVector) / (nMag * eccentricity)));
  if (eccentricityVector[2] < 0) argumentOfPeriapsis = 2 * Math.PI - argumentOfPeriapsis;
  let trueAnomaly = eccentricity === 0 ? 0 : Math.acos(clamp(dot(eccentricityVector, relativePosition) / (eccentricity * Math.max(r, 1))));
  if (dot(relativePosition, relativeVelocity) < 0) trueAnomaly = 2 * Math.PI - trueAnomaly;
  const period = semiMajorAxis > 0 && Number.isFinite(semiMajorAxis) ? 2 * Math.PI * Math.sqrt(semiMajorAxis ** 3 / mu) : undefined;
  return { semiMajorAxis, eccentricity, inclination, raan, argumentOfPeriapsis, trueAnomaly, period };
};

const nearestTrailState = (result: SimulationResult, bodyId: string, time: number) => {
  const body = result.scenario.bodies.find((candidate) => candidate.id === bodyId);
  const trail = result.bodyTrails.find((candidate) => candidate.id === bodyId);
  if (!body || !trail || trail.samples.length === 0) return body ? { body, position: body.position, velocity: body.velocity } : undefined;
  let index = 0;
  let best = Number.POSITIVE_INFINITY;
  for (let i = 0; i < trail.times.length; i += 1) {
    const delta = Math.abs((trail.times[i] ?? 0) - time);
    if (delta < best) {
      best = delta;
      index = i;
    }
  }
  const prev = Math.max(0, index - 1);
  const next = Math.min(trail.samples.length - 1, index + 1);
  const dt = Math.max((trail.times[next] ?? 1) - (trail.times[prev] ?? 0), 1);
  return {
    body,
    position: trail.samples[index],
    velocity: scale(sub(trail.samples[next], trail.samples[prev]), 1 / dt)
  };
};

const jacobiEstimate = (result: SimulationResult, position: Vec3, velocity: Vec3, time: number): number | undefined => {
  const primary = nearestTrailState(result, "sun", time);
  const secondary = nearestTrailState(result, result.scenario.encounterBodyId ?? result.scenario.centralBodyId, time);
  if (!primary || !secondary || primary.body.id === secondary.body.id) return undefined;
  const axis = sub(secondary.position, primary.position);
  const distance = magnitude(axis);
  const n = Math.sqrt((G * (primary.body.mass + secondary.body.mass)) / Math.max(distance ** 3, 1));
  const barycenter = scale(
    [
      primary.position[0] * primary.body.mass + secondary.position[0] * secondary.body.mass,
      primary.position[1] * primary.body.mass + secondary.position[1] * secondary.body.mass,
      primary.position[2] * primary.body.mass + secondary.position[2] * secondary.body.mass
    ],
    1 / (primary.body.mass + secondary.body.mass)
  );
  const rotatingVelocity = sub(velocity, cross([0, 0, n], sub(position, barycenter)));
  const r1 = magnitude(sub(position, primary.position));
  const r2 = magnitude(sub(position, secondary.position));
  const rho = magnitude(sub(position, barycenter));
  const potential = (G * primary.body.mass) / Math.max(r1, 1) + (G * secondary.body.mass) / Math.max(r2, 1) + 0.5 * n ** 2 * rho ** 2;
  return 2 * potential - magnitude(rotatingVelocity) ** 2;
};

export const analyzeTrajectory = (result: SimulationResult): TrajectoryAnalysisPoint[] => {
  const centralId = result.scenario.encounterBodyId ?? result.scenario.centralBodyId;
  const centralBody = result.scenario.bodies.find((body) => body.id === centralId) ?? result.scenario.bodies[0];
  return result.samples.map((sample) => {
    const central = nearestTrailState(result, centralId, sample.time) ?? { body: centralBody, position: centralBody.position, velocity: centralBody.velocity };
    const relativePosition = sub(sample.position, central.position);
    const relativeVelocity = sub(sample.velocity, central.velocity);
    const r = magnitude(relativePosition);
    const speed = magnitude(relativeVelocity);
    const mu = gravitationalParameter(central.body.mass);
    const vInf = Math.sqrt(Math.max(0, speed ** 2 - (2 * mu) / Math.max(r, 1)));
    const b = bPlaneCoordinates(relativeVelocity, relativePosition);
    const periapsisRadius = Math.max(central.body.radius + 1, b.magnitude > 0 ? b.magnitude : r);
    return {
      time: sample.time,
      hyperbolicExcessVelocity: vInf,
      turningAngle: flybyTurningAngle(central.body.mass, periapsisRadius, Math.max(vInf, 1)),
      bPlaneT: b.bT,
      bPlaneR: b.bR,
      bPlaneMagnitude: b.magnitude,
      jacobiConstant: jacobiEstimate(result, sample.position, sample.velocity, sample.time),
      elements: orbitalElementsFromState(relativePosition, relativeVelocity, mu)
    };
  });
};

export const latestTrajectoryAnalysis = (result: SimulationResult): TrajectoryAnalysisPoint =>
  analyzeTrajectory(result).at(-1) ?? {
    time: 0,
    hyperbolicExcessVelocity: 0,
    turningAngle: 0,
    bPlaneT: 0,
    bPlaneR: 0,
    bPlaneMagnitude: 0,
    elements: orbitalElementsFromState([1, 0, 0], [0, 1, 0], 1)
  };

export const bodyPairJacobiAvailable = (bodies: CelestialBody[]): boolean =>
  Boolean(bodies.find((body) => body.id === "sun")) && bodies.length >= 2;
