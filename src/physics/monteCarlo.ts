import type { MonteCarloRequest, MonteCarloResult } from "./types";
import { createScenario } from "./scenarios";
import {
  captureDeltaV,
  deltaVToEscape,
  flybyEnergyChange,
  flybyTurningAngle,
  outgoingFlybyVector,
  propellantForDeltaV,
  relativeVelocity
} from "./orbitalMechanics";
import { magnitude, scale, sub } from "./vector";

const random = (seed: number): (() => number) => {
  let state = seed >>> 0;
  return () => {
    state = (1103515245 * state + 12345) >>> 0;
    return state / 2 ** 32;
  };
};

const normal = (rng: () => number): number => {
  const u1 = Math.max(rng(), Number.MIN_VALUE);
  const u2 = Math.max(rng(), Number.MIN_VALUE);
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
};

const percentile = (values: number[], p: number): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.floor((sorted.length - 1) * p)));
  return sorted[index] ?? 0;
};

const histogram = (values: number[], bins = 24): Array<{ bin: number; count: number }> => {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const width = (max - min) / bins || 1;
  const counts = Array.from({ length: bins }, (_, index) => ({ bin: min + width * index, count: 0 }));
  for (const value of values) {
    const index = Math.min(bins - 1, Math.max(0, Math.floor((value - min) / width)));
    counts[index].count += 1;
  }
  return counts;
};

const correlation = (a: number[], b: number[]): number => {
  const meanA = a.reduce((sum, value) => sum + value, 0) / Math.max(1, a.length);
  const meanB = b.reduce((sum, value) => sum + value, 0) / Math.max(1, b.length);
  let numerator = 0;
  let denomA = 0;
  let denomB = 0;
  for (let i = 0; i < a.length; i += 1) {
    const da = a[i] - meanA;
    const db = b[i] - meanB;
    numerator += da * db;
    denomA += da ** 2;
    denomB += db ** 2;
  }
  return numerator / Math.max(Math.sqrt(denomA * denomB), Number.MIN_VALUE);
};

export const runMonteCarloBatch = (request: MonteCarloRequest): MonteCarloResult => {
  const scenario = createScenario(request.scenarioId);
  const encounter = scenario.bodies.find((body) => body.id === (scenario.encounterBodyId ?? scenario.centralBodyId)) ?? scenario.bodies[0];
  const central = scenario.bodies.find((body) => body.id === scenario.centralBodyId) ?? encounter;
  const spacecraft = scenario.spacecraft;
  const rng = random(request.seed || 1);
  const energyChanges: number[] = [];
  const deltaVs: number[] = [];
  const success: number[] = [];
  const variables = {
    mass: [] as number[],
    velocity: [] as number[],
    approach: [] as number[],
    thrust: [] as number[],
    timing: [] as number[],
    planetPosition: [] as number[]
  };

  for (let run = 0; run < request.runs; run += 1) {
    const massNoise = normal(rng) * request.massSigmaFraction;
    const velocityNoise = normal(rng) * request.velocitySigmaFraction;
    const approachNoise = normal(rng) * 0.015;
    const thrustNoise = normal(rng) * 0.02;
    const timingNoise = normal(rng) * request.burnTimingSigmaSeconds;
    const positionNoise = normal(rng) * request.planetPositionSigmaMeters;
    const mass = Math.max(spacecraft.dryMass, spacecraft.mass * (1 + massNoise));
    const rel = relativeVelocity(spacecraft, encounter);
    const baseVInf = Math.max(50, magnitude(rel));
    const vInfinity = Math.max(50, baseVInf * (1 + velocityNoise));
    const periapsisRadius = Math.max(encounter.radius + 25_000, encounter.radius + request.periapsisSigmaMeters * Math.abs(normal(rng)) + 120_000);
    const turning = flybyTurningAngle(encounter.mass, periapsisRadius, vInfinity);
    const incoming = scale(rel, vInfinity / Math.max(baseVInf, 1));
    const outgoing = outgoingFlybyVector(incoming, encounter.mass, periapsisRadius, approachNoise >= 0 ? 1 : -1);
    const fuelAvailable = Math.max(0, spacecraft.fuelMass * (1 - massNoise * 0.4));

    let energyChange = flybyEnergyChange(encounter.velocity, incoming, outgoing);
    let deltaV = 0;
    let passed = false;

    if (scenario.mode === "escape") {
      const altitude = Math.max(200_000, magnitude(sub(spacecraft.position, central.position)) - central.radius);
      deltaV = deltaVToEscape(central.mass, central.radius + altitude, 700 * (1 + velocityNoise));
      const propellant = propellantForDeltaV(spacecraft.dryMass, fuelAvailable, spacecraft.engine?.specificImpulse ?? 320, deltaV);
      energyChange = deltaV * Math.max(vInfinity, 1) - Math.abs(timingNoise) * 0.05;
      passed = propellant < fuelAvailable * 0.95;
    } else if (scenario.mode === "capture") {
      deltaV = captureDeltaV(encounter.mass, periapsisRadius, vInfinity, encounter.radius * 10);
      const propellant = propellantForDeltaV(spacecraft.dryMass, fuelAvailable, spacecraft.engine?.specificImpulse ?? 320, deltaV);
      energyChange = -deltaV * vInfinity;
      passed = propellant < fuelAvailable && periapsisRadius > encounter.radius * 1.02;
    } else {
      deltaV = 2 * vInfinity * Math.sin(turning / 2);
      passed = energyChange > 0 && periapsisRadius > encounter.radius * 1.01;
    }

    deltaV *= 1 + thrustNoise * 0.2;
    energyChange -= Math.abs(positionNoise) * 1e-6 + Math.abs(timingNoise) * 0.02 + Math.max(0, mass - spacecraft.mass) * 0.0001;
    energyChanges.push(energyChange);
    deltaVs.push(Math.max(0, deltaV));
    success.push(passed ? 1 : 0);
    variables.mass.push(massNoise);
    variables.velocity.push(velocityNoise);
    variables.approach.push(approachNoise);
    variables.thrust.push(thrustNoise);
    variables.timing.push(timingNoise);
    variables.planetPosition.push(positionNoise);
  }

  const meanEnergyChange = energyChanges.reduce((sum, value) => sum + value, 0) / Math.max(1, request.runs);
  const meanDeltaV = deltaVs.reduce((sum, value) => sum + value, 0) / Math.max(1, request.runs);
  const stdEnergyChange = Math.sqrt(energyChanges.reduce((sum, value) => sum + (value - meanEnergyChange) ** 2, 0) / Math.max(1, request.runs - 1));
  const stdDeltaV = Math.sqrt(deltaVs.reduce((sum, value) => sum + (value - meanDeltaV) ** 2, 0) / Math.max(1, request.runs - 1));
  const bestIndex = energyChanges.indexOf(Math.max(...energyChanges));
  const worstIndex = energyChanges.indexOf(Math.min(...energyChanges));

  return {
    runs: request.runs,
    meanEnergyChange,
    stdEnergyChange,
    meanDeltaV,
    stdDeltaV,
    successProbability: success.reduce((sum, value) => sum + value, 0) / Math.max(1, request.runs),
    confidenceInterval95: [percentile(energyChanges, 0.025), percentile(energyChanges, 0.975)],
    histogram: histogram(energyChanges),
    sensitivities: Object.entries(variables)
      .map(([variable, values]) => ({ variable, score: Math.abs(correlation(values, energyChanges)) }))
      .sort((a, b) => b.score - a.score),
    bestCase: { energyChange: energyChanges[bestIndex] ?? 0, deltaV: deltaVs[bestIndex] ?? 0 },
    worstCase: { energyChange: energyChanges[worstIndex] ?? 0, deltaV: deltaVs[worstIndex] ?? 0 }
  };
};
