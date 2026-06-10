import { AU, DAY, EARTH_RADIUS, G } from "./constants";
import { createSolarSystemBodies, createSpacecraft, moonNearEarth, scaleOrbitPosition } from "./bodyFactory";
import {
  bPlaneCoordinates,
  bPlaneMagnitude,
  captureDeltaV,
  circularOrbitalVelocity,
  deltaVToEscape,
  escapeVelocity,
  flybyEfficiency,
  flybyEnergyChange,
  flybyTurningAngle,
  outgoingFlybyVector,
  orbitalPeriod,
  relativeVelocity,
  rocketDeltaV,
  sphereOfInfluenceRadius
} from "./orbitalMechanics";
import type { CelestialBody, Scenario, SpaceObject } from "./types";
import { add, magnitude, normalize, scale, sub, type Vec3 } from "./vector";

const findBody = (bodies: CelestialBody[], id: string): CelestialBody => {
  const body = bodies.find((candidate) => candidate.id === id);
  if (!body) throw new Error(`Scenario body ${id} missing`);
  return body;
};

const withOnly = (ids: string[]): CelestialBody[] => {
  const bodies = createSolarSystemBodies();
  return bodies.filter((candidate) => ids.includes(candidate.id));
};

export interface ScenarioParameterOverrides {
  orbitAltitude?: number;
  periapsisAltitude?: number;
  inclinationDegrees?: number;
  burnStart?: number;
  burnDuration?: number;
  thrust?: number;
  isp?: number;
}

const applyEngineOverrides = (spacecraft: SpaceObject, overrides: ScenarioParameterOverrides): SpaceObject => ({
  ...spacecraft,
  engine: spacecraft.engine
    ? {
        ...spacecraft.engine,
        thrust: overrides.thrust ?? spacecraft.engine.thrust,
        specificImpulse: overrides.isp ?? spacecraft.engine.specificImpulse
      }
    : undefined
});

export const createEarthEscapeScenario = (overrides: ScenarioParameterOverrides = {}): Scenario => {
  const bodies = withOnly(["sun", "earth"]);
  bodies.push(moonNearEarth());
  const earth = findBody(bodies, "earth");
  const altitude = overrides.orbitAltitude ?? 420_000;
  const orbitalRadius = earth.radius + altitude;
  const inclination = ((overrides.inclinationDegrees ?? 28.5) * Math.PI) / 180;
  const localPosition = scaleOrbitPosition([0, 0, 0], orbitalRadius, 0, Math.sin(inclination) * 0.08);
  const localVelocity: Vec3 = [0, circularOrbitalVelocity(earth.mass, orbitalRadius) * Math.cos(inclination), circularOrbitalVelocity(earth.mass, orbitalRadius) * Math.sin(inclination)];
  const craft = createSpacecraft("spacecraft-escape", "Earth escape test article", add(earth.position, localPosition), add(earth.velocity, localVelocity), {
    burns: [
      {
        id: "escape-burn",
        label: "Perigee escape injection",
        startTime: overrides.burnStart ?? 1_200,
        duration: overrides.burnDuration ?? 420,
        throttle: 1,
        mode: "continuous",
        directionMode: "prograde"
      }
    ]
  });
  return {
    id: "earth-escape",
    name: "Earth Escape Trajectory",
    mode: "escape",
    description: "Low Earth orbit escape with finite prograde injection and lunar perturbation.",
    centralBodyId: "earth",
    encounterBodyId: "sun",
    bodies,
    spacecraft: applyEngineOverrides(craft, overrides),
    duration: 3.5 * DAY,
    timeStep: 120,
    initialEpoch: "2026-01-01T00:00:00Z"
  };
};

export const createVoyagerJupiterScenario = (overrides: ScenarioParameterOverrides = {}): Scenario => {
  const bodies = withOnly(["sun", "jupiter", "saturn"]);
  const jupiter = findBody(bodies, "jupiter");
  const periapsisAltitude = overrides.periapsisAltitude ?? 720_000;
  const vInf = 5_900;
  const incomingDirection = normalize([-0.65, -0.76, 0.04]);
  const startOffset = add(scale(incomingDirection, -110 * jupiter.radius), [0, jupiter.radius + periapsisAltitude, 0]);
  const craft = createSpacecraft("spacecraft-voyager", "Voyager-style flyby probe", add(jupiter.position, startOffset), add(jupiter.velocity, scale(incomingDirection, vInf)), {
    mass: 825,
    dryMass: 790,
    fuelMass: 35,
    burns: []
  });
  return {
    id: "voyager-jupiter",
    name: "Voyager Jupiter Assist",
    mode: "slingshot",
    description: "Hyperbolic Jupiter flyby estimating deflection, B-plane geometry, and heliocentric energy gain.",
    centralBodyId: "sun",
    encounterBodyId: "jupiter",
    bodies,
    spacecraft: applyEngineOverrides(craft, overrides),
    duration: 180 * DAY,
    timeStep: 7_200,
    initialEpoch: "1979-03-05T00:00:00Z"
  };
};

export const createMarsInsertionScenario = (overrides: ScenarioParameterOverrides = {}): Scenario => {
  const bodies = withOnly(["sun", "mars"]);
  const mars = findBody(bodies, "mars");
  const periapsisAltitude = overrides.periapsisAltitude ?? 280_000;
  const vInf = 2_650;
  const incoming = normalize([-0.92, -0.35, 0.03]);
  const startOffset = add(scale(incoming, -80 * mars.radius), [0, mars.radius + periapsisAltitude, 0]);
  const craft = createSpacecraft("spacecraft-mars-capture", "Mars orbital insertion vehicle", add(mars.position, startOffset), add(mars.velocity, scale(incoming, vInf)), {
    mass: 3_200,
    dryMass: 1_800,
    fuelMass: 1_400,
    burns: [
      {
        id: "moi",
        label: "Mars orbit insertion",
        startTime: overrides.burnStart ?? 1.7 * DAY,
        duration: overrides.burnDuration ?? 760,
        throttle: 1,
        mode: "continuous",
        directionMode: "retrograde"
      }
    ]
  });
  return {
    id: "mars-insertion",
    name: "Mars Orbital Insertion",
    mode: "capture",
    description: "Propulsive Mars capture from an incoming hyperbola into a high elliptical science orbit.",
    centralBodyId: "mars",
    encounterBodyId: "mars",
    bodies,
    spacecraft: applyEngineOverrides(craft, overrides),
    duration: 9 * DAY,
    timeStep: 240,
    initialEpoch: "2026-09-22T00:00:00Z"
  };
};

export const createLunarCaptureScenario = (overrides: ScenarioParameterOverrides = {}): Scenario => {
  const bodies = withOnly(["sun", "earth"]);
  bodies.push(moonNearEarth());
  const moon = findBody(bodies, "moon");
  const periapsisAltitude = overrides.periapsisAltitude ?? 100_000;
  const incoming = normalize([-0.86, -0.42, 0.12]);
  const craft = createSpacecraft(
    "spacecraft-lunar-capture",
    "Lunar capture mission",
    add(moon.position, add(scale(incoming, -45 * moon.radius), [0, moon.radius + periapsisAltitude, 0])),
    add(moon.velocity, scale(incoming, 820)),
    {
      mass: 1_950,
      dryMass: 1_050,
      fuelMass: 900,
      burns: [
        {
          id: "loi",
          label: "Lunar orbit insertion",
          startTime: overrides.burnStart ?? 2.4 * DAY,
          duration: overrides.burnDuration ?? 540,
          throttle: 0.9,
          mode: "continuous",
          directionMode: "retrograde"
        }
      ]
    }
  );
  return {
    id: "lunar-capture",
    name: "Lunar Capture Mission",
    mode: "capture",
    description: "Lunar ballistic approach with a retrograde insertion burn near perilune.",
    centralBodyId: "moon",
    encounterBodyId: "moon",
    bodies,
    spacecraft: applyEngineOverrides(craft, overrides),
    duration: 7 * DAY,
    timeStep: 180,
    initialEpoch: "2026-04-18T00:00:00Z"
  };
};

export const createCassiniVEJScenario = (overrides: ScenarioParameterOverrides = {}): Scenario => {
  const bodies = withOnly(["sun", "venus", "earth", "jupiter", "saturn"]);
  const venus = findBody(bodies, "venus");
  const incoming = normalize([-0.52, -0.84, 0.06]);
  const craft = createSpacecraft("spacecraft-cassini-chain", "Cassini-style VEJ tour", add(venus.position, scale(incoming, -130 * venus.radius)), add(venus.velocity, scale(incoming, 6_600)), {
    mass: 5_600,
    dryMass: 3_100,
    fuelMass: 2_500,
    burns: [
      {
        id: "trim-1",
        label: "Deep-space trim",
        startTime: overrides.burnStart ?? 11 * DAY,
        duration: overrides.burnDuration ?? 180,
        throttle: 0.35,
        mode: "continuous",
        directionMode: "prograde"
      }
    ]
  });
  return {
    id: "cassini-vej",
    name: "Cassini Venus-Earth-Jupiter Assists",
    mode: "slingshot",
    description: "Multi-body tour sandbox for comparing chained assists and resonant return geometry.",
    centralBodyId: "sun",
    encounterBodyId: "venus",
    bodies,
    spacecraft: applyEngineOverrides(craft, overrides),
    duration: 420 * DAY,
    timeStep: 21_600,
    initialEpoch: "1998-04-26T00:00:00Z"
  };
};

export const scenarioFactories = {
  "earth-escape": createEarthEscapeScenario,
  "voyager-jupiter": createVoyagerJupiterScenario,
  "cassini-vej": createCassiniVEJScenario,
  "mars-insertion": createMarsInsertionScenario,
  "lunar-capture": createLunarCaptureScenario
};

export const scenarioList = Object.entries(scenarioFactories).map(([id, factory]) => {
  const scenario = factory();
  return { id, name: scenario.name, mode: scenario.mode, description: scenario.description };
});

export const createScenario = (id: string, overrides: ScenarioParameterOverrides = {}): Scenario => {
  const factory = scenarioFactories[id as keyof typeof scenarioFactories] ?? createEarthEscapeScenario;
  return factory(overrides);
};

export const analyticScenarioMetrics = (scenario: Scenario): Record<string, number | string> => {
  const central = findBody(scenario.bodies, scenario.centralBodyId);
  const encounter = scenario.encounterBodyId ? findBody(scenario.bodies, scenario.encounterBodyId) : central;
  const craft = scenario.spacecraft;
  const relativePosition = sub(craft.position, encounter.position);
  const relativeSpeed = magnitude(sub(craft.velocity, encounter.velocity));
  const radius = Math.max(magnitude(relativePosition), encounter.radius + 1);
  const periapsisRadius = encounter.radius + (scenario.mode === "escape" ? Math.max(180_000, radius - encounter.radius) : Math.max(80_000, radius * 0.012));
  const vInfinity = Math.max(0, Math.sqrt(Math.max(0, relativeSpeed ** 2 - (2 * G * encounter.mass) / radius)));
  const turningAngle = flybyTurningAngle(encounter.mass, periapsisRadius, Math.max(vInfinity, 1));
  const outgoing = outgoingFlybyVector(relativeVelocity(craft, encounter), encounter.mass, periapsisRadius, 1);
  const bPlane = bPlaneCoordinates(relativeVelocity(craft, encounter), relativePosition);
  const targetApoapsis = encounter.radius * 12;
  const dryPlusFuel = craft.dryMass + craft.fuelMass;
  const finalMass = Math.max(craft.dryMass, dryPlusFuel - craft.fuelMass * 0.7);

  if (scenario.mode === "escape") {
    const altitude = Math.max(0, radius - central.radius);
    const circular = circularOrbitalVelocity(central.mass, central.radius + altitude);
    const escape = escapeVelocity(central.mass, central.radius + altitude);
    const desiredVInf = 900;
    const sun = scenario.bodies.find((body) => body.id === "sun");
    return {
      "Orbital velocity": circular,
      "Escape velocity": escape,
      "Delta-v to escape": deltaVToEscape(central.mass, central.radius + altitude, desiredVInf),
      "Hyperbolic excess": desiredVInf,
      "Rocket equation capacity": rocketDeltaV(dryPlusFuel, finalMass, craft.engine?.specificImpulse ?? 320),
      "SOI radius": sun ? sphereOfInfluenceRadius(AU, central.mass, sun.mass) : Number.POSITIVE_INFINITY
    };
  }

  if (scenario.mode === "slingshot") {
    return {
      "Incoming v-infinity": magnitude(relativeVelocity(craft, encounter)),
      "Closest approach model": periapsisRadius - encounter.radius,
      "Deflection angle": turningAngle,
      "B-plane magnitude": bPlaneMagnitude(encounter.mass, periapsisRadius, Math.max(vInfinity, 1)),
      "B.T": bPlane.bT,
      "B.R": bPlane.bR,
      "Energy change": flybyEnergyChange(encounter.velocity, relativeVelocity(craft, encounter), outgoing),
      "Flyby efficiency": flybyEfficiency(encounter.velocity, Math.max(vInfinity, 1), turningAngle)
    };
  }

  const desiredApoapsis = targetApoapsis;
  const semiMajor = (periapsisRadius + desiredApoapsis) / 2;
  return {
    "Incoming v-infinity": Math.max(vInfinity, 1),
    "Required capture delta-v": captureDeltaV(encounter.mass, periapsisRadius, Math.max(vInfinity, 1), desiredApoapsis),
    "Capture periapsis": periapsisRadius - encounter.radius,
    "Capture apoapsis": desiredApoapsis - encounter.radius,
    "Orbital period": orbitalPeriod(encounter.mass, semiMajor),
    "Rocket equation capacity": rocketDeltaV(dryPlusFuel, finalMass, craft.engine?.specificImpulse ?? 320)
  };
};
