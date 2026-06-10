import type { Vec3 } from "./vector";

export type BodyKind = "star" | "planet" | "moon" | "asteroid" | "custom";
export type ObjectKind = "satellite" | "rocket" | "probe" | "asteroid" | "spacecraft";
export type ShapeKind = "sphere" | "cube" | "cuboid" | "cylinder" | "mesh";
export type SimulationMode = "escape" | "slingshot" | "capture";
export type IntegratorMethod = "euler" | "rk4" | "rk45" | "verlet" | "symplectic";
export type ReferenceFrameId = "pci" | "pcr" | "hci" | "barycentric" | "custom";

export interface AtmosphereModel {
  enabled: boolean;
  scaleHeight: number;
  surfaceDensity: number;
  referenceCd: number;
}

export interface CelestialBody {
  id: string;
  name: string;
  kind: BodyKind;
  mass: number;
  radius: number;
  density: number;
  rotationPeriod: number;
  axialTilt: number;
  position: Vec3;
  velocity: Vec3;
  color: string;
  atmosphere?: AtmosphereModel;
  j2?: number;
  albedo?: number;
  surfaceGravity?: number;
}

export interface ShapeDefinition {
  kind: ShapeKind;
  dimensions: {
    radius?: number;
    width?: number;
    height?: number;
    depth?: number;
    length?: number;
  };
  meshUrl?: string;
}

export interface EngineDefinition {
  id: string;
  type: "chemical" | "electric" | "solid" | "nuclear-thermal" | "custom";
  thrust: number;
  specificImpulse: number;
  throttleRange: [number, number];
}

export interface BurnDefinition {
  id: string;
  label: string;
  startTime: number;
  duration: number;
  throttle: number;
  mode: "continuous" | "impulsive";
  directionMode: "prograde" | "retrograde" | "radial-out" | "radial-in" | "normal" | "anti-normal" | "custom";
  customDirection?: Vec3;
}

export interface SpaceObject {
  id: string;
  name: string;
  kind: ObjectKind;
  mass: number;
  dryMass: number;
  fuelMass: number;
  shape: ShapeDefinition;
  position: Vec3;
  velocity: Vec3;
  engine?: EngineDefinition;
  burns: BurnDefinition[];
  color: string;
}

export interface Scenario {
  id: string;
  name: string;
  mode: SimulationMode;
  description: string;
  centralBodyId: string;
  encounterBodyId?: string;
  bodies: CelestialBody[];
  spacecraft: SpaceObject;
  duration: number;
  timeStep: number;
  initialEpoch: string;
}

export interface SimulationConfig {
  duration: number;
  timeStep: number;
  method: IntegratorMethod;
  includeBodyBodyGravity: boolean;
  includeSpacecraftGravity: boolean;
  adaptiveTolerance: number;
}

export interface ReferenceFrameConfig {
  id: ReferenceFrameId;
  originBodyId?: string;
  customOrigin?: Vec3;
  customVelocity?: Vec3;
  customRotationRate?: number;
  customOrientationDegrees?: number;
}

export interface Sample {
  time: number;
  position: Vec3;
  velocity: Vec3;
  acceleration: Vec3;
  specificEnergy: number;
  angularMomentum: number;
  cumulativeDeltaV: number;
  fuelRemaining: number;
}

export interface BodyTrail {
  id: string;
  name: string;
  color: string;
  radius: number;
  times: number[];
  samples: Vec3[];
}

export interface DiagnosticPoint {
  time: number;
  integratorError: number;
  energyErrorPercent: number;
  momentumErrorPercent: number;
  angularMomentumErrorPercent: number;
}

export interface SimulationResult {
  scenario: Scenario;
  config: SimulationConfig;
  samples: Sample[];
  bodyTrails: BodyTrail[];
  diagnostics: {
    maxIntegratorError: number;
    meanIntegratorError: number;
    initialSpecificEnergy: number;
    finalSpecificEnergy: number;
    energyDriftPercent: number;
    momentumDriftPercent: number;
    angularMomentumDriftPercent: number;
    sphereOfInfluenceCrossingTime?: number;
    closestApproach?: number;
  };
  diagnosticHistory: DiagnosticPoint[];
  analytic: Record<string, number | string>;
}

export interface MonteCarloRequest {
  scenarioId: string;
  runs: number;
  periapsisSigmaMeters: number;
  velocitySigmaFraction: number;
  burnTimingSigmaSeconds: number;
  massSigmaFraction: number;
  planetPositionSigmaMeters: number;
  seed: number;
}

export interface MonteCarloResult {
  runs: number;
  meanEnergyChange: number;
  stdEnergyChange: number;
  meanDeltaV: number;
  stdDeltaV: number;
  successProbability: number;
  confidenceInterval95: [number, number];
  histogram: Array<{ bin: number; count: number }>;
  sensitivities: Array<{ variable: string; score: number }>;
  bestCase: Record<string, number>;
  worstCase: Record<string, number>;
}

export interface OptimizationSettings {
  algorithm: "genetic" | "annealing" | "pso" | "differential";
  objective: "energy" | "fuel" | "time" | "capture" | "efficiency";
  iterations: number;
  populationSize: number;
  planetId: string;
}

export interface OptimizationResult {
  settings: OptimizationSettings;
  bestScore: number;
  bestVariables: {
    periapsisAltitude: number;
    vInfinity: number;
    approachAngle: number;
    burnDeltaV: number;
  };
  convergence: Array<{ iteration: number; score: number }>;
}
