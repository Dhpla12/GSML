import { AU, EARTH_MASS, EARTH_RADIUS, G, PLANET_COLORS } from "./constants";
import { createSpacecraft } from "./bodyFactory";
import { createMarsInsertionScenario, createVoyagerJupiterScenario } from "./scenarios";
import { captureDeltaV, circularOrbitalVelocity, escapeVelocity, flybyTurningAngle, visVivaVelocity } from "./orbitalMechanics";
import { runSimulation } from "./simulation";
import type { CelestialBody, IntegratorMethod, Scenario } from "./types";
import { magnitude, sub } from "./vector";

export interface BenchmarkSettings {
  integrator: IntegratorMethod;
  timeStep: number;
  adaptiveTolerance: number;
  toleranceScale: number;
  leoAltitude: number;
  hohmannTargetAu: number;
  jupiterFlybyAltitude: number;
  marsPeriapsisAltitude: number;
  includeNumericalClosure: boolean;
  reportNotes: string;
}

export const defaultBenchmarkSettings: BenchmarkSettings = {
  integrator: "rk4",
  timeStep: 60,
  adaptiveTolerance: 1_000,
  toleranceScale: 1,
  leoAltitude: 400_000,
  hohmannTargetAu: 1.524,
  jupiterFlybyAltitude: 720_000,
  marsPeriapsisAltitude: 280_000,
  includeNumericalClosure: true,
  reportNotes: ""
};

export const benchmarkIntegratorOptions: Array<{ id: IntegratorMethod; label: string }> = [
  { id: "euler", label: "Euler" },
  { id: "rk4", label: "RK4" },
  { id: "rk45", label: "Adaptive RK45" },
  { id: "verlet", label: "Velocity Verlet" },
  { id: "symplectic", label: "Symplectic" }
];

export interface BenchmarkResult {
  id: string;
  name: string;
  expected: number;
  simulated: number;
  unit: string;
  tolerance: number;
  relativeError: number;
  passed: boolean;
  explanation: string;
}

const sanitizeSettings = (settings: BenchmarkSettings): BenchmarkSettings => ({
  ...settings,
  timeStep: Math.max(1, settings.timeStep),
  adaptiveTolerance: Math.max(0.01, settings.adaptiveTolerance),
  toleranceScale: Math.max(0.05, settings.toleranceScale),
  leoAltitude: Math.max(120_000, settings.leoAltitude),
  hohmannTargetAu: Math.max(0.2, settings.hohmannTargetAu),
  jupiterFlybyAltitude: Math.max(1, settings.jupiterFlybyAltitude),
  marsPeriapsisAltitude: Math.max(1, settings.marsPeriapsisAltitude)
});

const compare = (
  id: string,
  name: string,
  expected: number,
  simulated: number,
  unit: string,
  tolerance: number,
  explanation: string
): BenchmarkResult => {
  const relativeError = Math.abs(simulated - expected) / Math.max(Math.abs(expected), 1);
  return { id, name, expected, simulated, unit, tolerance, relativeError, passed: relativeError <= tolerance, explanation };
};

const createCircularOrbitValidationScenario = (settings: BenchmarkSettings): Scenario => {
  const orbitalRadius = EARTH_RADIUS + settings.leoAltitude;
  const circularVelocity = circularOrbitalVelocity(EARTH_MASS, orbitalRadius);
  const period = 2 * Math.PI * Math.sqrt(orbitalRadius ** 3 / (G * EARTH_MASS));
  const earth: CelestialBody = {
    id: "earth-validation",
    name: "Earth validation body",
    kind: "planet",
    mass: EARTH_MASS,
    radius: EARTH_RADIUS,
    density: EARTH_MASS / ((4 / 3) * Math.PI * EARTH_RADIUS ** 3),
    rotationPeriod: 86_164,
    axialTilt: (23.44 * Math.PI) / 180,
    position: [0, 0, 0],
    velocity: [0, 0, 0],
    color: PLANET_COLORS.earth,
    surfaceGravity: (G * EARTH_MASS) / EARTH_RADIUS ** 2
  };
  return {
    id: "validation-circular-orbit",
    name: "Circular Orbit Numerical Closure",
    mode: "escape",
    description: "One-orbit propagation used to validate integrator and step-size behavior.",
    centralBodyId: earth.id,
    encounterBodyId: earth.id,
    bodies: [earth],
    spacecraft: createSpacecraft("validation-craft", "Validation spacecraft", [orbitalRadius, 0, 0], [0, circularVelocity, 0], {
      mass: 1_000,
      dryMass: 1_000,
      fuelMass: 0,
      engine: undefined,
      burns: []
    }),
    duration: period,
    timeStep: settings.timeStep,
    initialEpoch: "2026-01-01T00:00:00Z"
  };
};

const tolerance = (base: number, settings: BenchmarkSettings): number => base * settings.toleranceScale;

export const runBenchmarks = (inputSettings: BenchmarkSettings = defaultBenchmarkSettings): BenchmarkResult[] => {
  const settings = sanitizeSettings(inputSettings);
  const earthEscapeExpected = 11_186;
  const earthEscapeSimulated = escapeVelocity(EARTH_MASS, EARTH_RADIUS);
  const leoRadius = EARTH_RADIUS + settings.leoAltitude;
  const circularExpected = Math.sqrt((G * EARTH_MASS) / leoRadius);
  const circularSimulated = circularOrbitalVelocity(EARTH_MASS, leoRadius);
  const hohmannA = (AU + settings.hohmannTargetAu * AU) / 2;
  const hohmannExpected = Math.sqrt(G * 1.98847e30 * (2 / AU - 1 / hohmannA)) - Math.sqrt((G * 1.98847e30) / AU);
  const hohmannSimulated = visVivaVelocity(1.98847e30, AU, hohmannA) - Math.sqrt((G * 1.98847e30) / AU);
  const voyager = createVoyagerJupiterScenario({ periapsisAltitude: settings.jupiterFlybyAltitude });
  const jupiter = voyager.bodies.find((body) => body.id === "jupiter") ?? voyager.bodies[1];
  const voyagerVinf = magnitude(sub(voyager.spacecraft.velocity, jupiter.velocity));
  const voyagerPeriapsis = jupiter.radius + settings.jupiterFlybyAltitude;
  const voyagerExpectedTurn = 2 * Math.asin(1 / (1 + (voyagerPeriapsis * voyagerVinf ** 2) / (G * jupiter.mass)));
  const voyagerSimulatedTurn = flybyTurningAngle(jupiter.mass, jupiter.radius + settings.jupiterFlybyAltitude, voyagerVinf);
  const mars = createMarsInsertionScenario({ periapsisAltitude: settings.marsPeriapsisAltitude });
  const marsBody = mars.bodies.find((body) => body.id === "mars") ?? mars.bodies[1];
  const marsPeriapsis = marsBody.radius + settings.marsPeriapsisAltitude;
  const marsApoapsis = marsBody.radius * 12;
  const marsSemiMajor = (marsPeriapsis + marsApoapsis) / 2;
  const marsExpectedDv = Math.sqrt(2_650 ** 2 + (2 * G * marsBody.mass) / marsPeriapsis) - Math.sqrt(G * marsBody.mass * (2 / marsPeriapsis - 1 / marsSemiMajor));
  const marsSimulatedDv = captureDeltaV(marsBody.mass, marsPeriapsis, 2_650, marsApoapsis);

  const results = [
    compare("earth-escape", "Earth Escape Velocity", earthEscapeExpected, earthEscapeSimulated, "m/s", tolerance(0.02, settings), "Checks v_esc = sqrt(2 mu / r) at Earth's mean radius."),
    compare(
      "circular-earth",
      "Circular Earth Orbit Speed",
      circularExpected,
      circularSimulated,
      "m/s",
      tolerance(0.03, settings),
      `Checks circular speed at the selected validation altitude (${(settings.leoAltitude / 1_000).toFixed(0)} km).`
    ),
    compare(
      "hohmann",
      "Hohmann Transfer Injection",
      hohmannExpected,
      hohmannSimulated,
      "m/s",
      tolerance(0.08, settings),
      `Checks heliocentric first impulse against a reference Earth-to-Mars transfer while allowing the target orbit to be edited (${settings.hohmannTargetAu.toFixed(3)} AU).`
    ),
    compare(
      "voyager-jupiter",
      "Voyager Jupiter Assist",
      voyagerExpectedTurn,
      voyagerSimulatedTurn,
      "rad",
      tolerance(0.12, settings),
      `Checks Jupiter flyby turning angle using the selected periapsis altitude (${(settings.jupiterFlybyAltitude / 1_000).toFixed(0)} km).`
    ),
    compare(
      "mars-capture",
      "Mars Orbital Capture",
      marsExpectedDv,
      marsSimulatedDv,
      "m/s",
      tolerance(0.18, settings),
      `Checks Mars insertion delta-v for the selected periapsis altitude (${(settings.marsPeriapsisAltitude / 1_000).toFixed(0)} km).`
    )
  ];

  if (settings.includeNumericalClosure) {
    const closureScenario = createCircularOrbitValidationScenario(settings);
    const closureResult = runSimulation(closureScenario, {
      duration: closureScenario.duration,
      timeStep: settings.timeStep,
      method: settings.integrator,
      includeBodyBodyGravity: false,
      includeSpacecraftGravity: false,
      adaptiveTolerance: settings.adaptiveTolerance
    });
    const last = closureResult.samples.at(-1);
    const orbitalRadius = EARTH_RADIUS + settings.leoAltitude;
    const finalRadius = last ? magnitude(last.position) : Number.NaN;
    results.push(
      compare(
        "numerical-closure",
        "One-Orbit Radius Closure",
        orbitalRadius,
        finalRadius,
        "m",
        tolerance(0.01, settings),
        `Propagates one selected LEO orbit with ${settings.integrator.toUpperCase()} and ${settings.timeStep.toFixed(0)} s steps; the final planet-centered radius should remain close to the starting radius.`
      )
    );
  }

  return results;
};

export const validationReportText = (results: BenchmarkResult[], settings: BenchmarkSettings = defaultBenchmarkSettings): string => {
  const clean = sanitizeSettings(settings);
  const lines = ["GSML Validation Report", "======================", ""];
  lines.push("Benchmark settings");
  lines.push("------------------");
  lines.push(`Integrator: ${clean.integrator}`);
  lines.push(`Time step: ${clean.timeStep.toFixed(3)} s`);
  lines.push(`Adaptive RK45 tolerance: ${clean.adaptiveTolerance.toFixed(3)} m`);
  lines.push(`Tolerance scale: ${clean.toleranceScale.toFixed(3)}x`);
  lines.push(`Validation LEO altitude: ${(clean.leoAltitude / 1_000).toFixed(3)} km`);
  lines.push(`Hohmann target orbit: ${clean.hohmannTargetAu.toFixed(6)} AU`);
  lines.push(`Jupiter flyby altitude: ${(clean.jupiterFlybyAltitude / 1_000).toFixed(3)} km`);
  lines.push(`Mars periapsis altitude: ${(clean.marsPeriapsisAltitude / 1_000).toFixed(3)} km`);
  lines.push(`Numerical closure test: ${clean.includeNumericalClosure ? "enabled" : "disabled"}`);
  if (clean.reportNotes.trim()) {
    lines.push(`Researcher notes: ${clean.reportNotes.trim()}`);
  }
  lines.push("");
  for (const result of results) {
    lines.push(`${result.passed ? "PASS" : "CHECK"} ${result.name}`);
    lines.push(`Expected: ${result.expected.toFixed(6)} ${result.unit}`);
    lines.push(`Simulated: ${result.simulated.toFixed(6)} ${result.unit}`);
    lines.push(`Relative error: ${(result.relativeError * 100).toFixed(3)}%`);
    lines.push(`Tolerance: ${(result.tolerance * 100).toFixed(3)}%`);
    lines.push(result.explanation);
    lines.push("");
  }
  return lines.join("\n");
};
