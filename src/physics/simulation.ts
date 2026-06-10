import type { CelestialBody, Sample, Scenario, SimulationConfig, SimulationResult, SpaceObject } from "./types";
import { integrateParticles, gravityAccelerationProvider, type AccelerationProvider, type ParticleState } from "./integrators";
import { G, STANDARD_GRAVITY } from "./constants";
import { analyticScenarioMetrics } from "./scenarios";
import { angularMomentumMagnitude, shapeMetrics, specificOrbitalEnergy, sphereOfInfluenceRadius } from "./orbitalMechanics";
import { add, cross, distance, magnitude, normalize, scale, sub, type Vec3 } from "./vector";

interface RuntimeCraft {
  dryMass: number;
  fuelMass: number;
  cumulativeDeltaV: number;
  impulsesApplied: Set<string>;
  lastAcceleration: Vec3;
}

const bodyParticleId = (id: string): string => `body:${id}`;
const spacecraftParticleId = (id: string): string => `spacecraft:${id}`;

const particleToBody = (body: CelestialBody): ParticleState => ({
  id: bodyParticleId(body.id),
  mass: body.mass,
  position: [...body.position],
  velocity: [...body.velocity],
  dynamic: true,
  contributesGravity: true
});

const spacecraftToParticle = (spacecraft: SpaceObject): ParticleState => ({
  id: spacecraftParticleId(spacecraft.id),
  mass: spacecraft.dryMass + spacecraft.fuelMass,
  position: [...spacecraft.position],
  velocity: [...spacecraft.velocity],
  dynamic: true,
  contributesGravity: false
});

const particleMap = (particles: ParticleState[]): Map<string, ParticleState> =>
  new Map(particles.map((particle) => [particle.id, particle]));

const updateScenarioBodies = (scenario: Scenario, particles: ParticleState[]): CelestialBody[] => {
  const map = particleMap(particles);
  return scenario.bodies.map((body) => {
    const particle = map.get(bodyParticleId(body.id));
    return particle
      ? {
          ...body,
          position: [...particle.position],
          velocity: [...particle.velocity]
        }
      : body;
  });
};

const activeBurns = (spacecraft: SpaceObject, time: number) =>
  spacecraft.burns.filter((burn) => time >= burn.startTime && time <= burn.startTime + burn.duration);

const burnDirection = (
  spacecraftParticle: ParticleState,
  particles: ParticleState[],
  scenario: Scenario,
  directionMode: SpaceObject["burns"][number]["directionMode"],
  customDirection?: Vec3
): Vec3 => {
  const map = particleMap(particles);
  const central = map.get(bodyParticleId(scenario.encounterBodyId ?? scenario.centralBodyId)) ?? map.get(bodyParticleId(scenario.centralBodyId));
  const relativePosition = central ? sub(spacecraftParticle.position, central.position) : spacecraftParticle.position;
  const relativeVelocity = central ? sub(spacecraftParticle.velocity, central.velocity) : spacecraftParticle.velocity;
  if (directionMode === "retrograde") return scale(normalize(relativeVelocity), -1);
  if (directionMode === "radial-out") return normalize(relativePosition);
  if (directionMode === "radial-in") return scale(normalize(relativePosition), -1);
  if (directionMode === "normal") return normalize(cross(relativePosition, relativeVelocity));
  if (directionMode === "anti-normal") return scale(normalize(cross(relativePosition, relativeVelocity)), -1);
  if (directionMode === "custom" && customDirection) return normalize(customDirection);
  return normalize(relativeVelocity);
};

const thrustAccelerationProvider = (scenario: Scenario, runtime: RuntimeCraft): AccelerationProvider => {
  return (particles, time) => {
    const accelerations = new Map<string, Vec3>();
    const craftParticle = particles.find((particle) => particle.id === spacecraftParticleId(scenario.spacecraft.id));
    if (!craftParticle || !scenario.spacecraft.engine || runtime.fuelMass <= 0) return accelerations;
    let totalAcceleration: Vec3 = [0, 0, 0];
    for (const burn of activeBurns(scenario.spacecraft, time)) {
      if (burn.mode !== "continuous") continue;
      const direction = burnDirection(craftParticle, particles, scenario, burn.directionMode, burn.customDirection);
      const throttle = Math.max(scenario.spacecraft.engine.throttleRange[0], Math.min(scenario.spacecraft.engine.throttleRange[1], burn.throttle));
      const thrust = scenario.spacecraft.engine.thrust * throttle;
      totalAcceleration = add(totalAcceleration, scale(direction, thrust / Math.max(craftParticle.mass, 1)));
    }
    runtime.lastAcceleration = totalAcceleration;
    accelerations.set(craftParticle.id, totalAcceleration);
    return accelerations;
  };
};

const applyImpulsiveBurns = (scenario: Scenario, particles: ParticleState[], runtime: RuntimeCraft, time: number, dt: number): ParticleState[] => {
  if (!scenario.spacecraft.engine || runtime.fuelMass <= 0) return particles;
  const craftIndex = particles.findIndex((particle) => particle.id === spacecraftParticleId(scenario.spacecraft.id));
  if (craftIndex < 0) return particles;
  let next = particles;
  for (const burn of scenario.spacecraft.burns) {
    if (burn.mode !== "impulsive" || runtime.impulsesApplied.has(burn.id)) continue;
    if (burn.startTime < time || burn.startTime > time + dt) continue;
    const craft = next[craftIndex];
    const throttle = Math.max(scenario.spacecraft.engine.throttleRange[0], Math.min(scenario.spacecraft.engine.throttleRange[1], burn.throttle));
    const propellant = Math.min(runtime.fuelMass, (scenario.spacecraft.engine.thrust * throttle * Math.max(burn.duration, 1)) / (scenario.spacecraft.engine.specificImpulse * STANDARD_GRAVITY));
    const initialMass = runtime.dryMass + runtime.fuelMass;
    const finalMass = initialMass - propellant;
    const deltaV = scenario.spacecraft.engine.specificImpulse * STANDARD_GRAVITY * Math.log(initialMass / Math.max(finalMass, runtime.dryMass));
    const direction = burnDirection(craft, next, scenario, burn.directionMode, burn.customDirection);
    runtime.fuelMass -= propellant;
    runtime.cumulativeDeltaV += deltaV;
    runtime.impulsesApplied.add(burn.id);
    next = next.map((particle, index) =>
      index === craftIndex
        ? {
            ...particle,
            mass: runtime.dryMass + runtime.fuelMass,
            velocity: add(particle.velocity, scale(direction, deltaV))
          }
        : particle
    );
  }
  return next;
};

const consumeContinuousBurnFuel = (scenario: Scenario, runtime: RuntimeCraft, time: number, dt: number): void => {
  if (!scenario.spacecraft.engine || runtime.fuelMass <= 0) return;
  for (const burn of activeBurns(scenario.spacecraft, time)) {
    if (burn.mode !== "continuous") continue;
    const throttle = Math.max(scenario.spacecraft.engine.throttleRange[0], Math.min(scenario.spacecraft.engine.throttleRange[1], burn.throttle));
    const burnStep = Math.min(dt, burn.startTime + burn.duration - time);
    const massFlow = (scenario.spacecraft.engine.thrust * throttle) / (scenario.spacecraft.engine.specificImpulse * STANDARD_GRAVITY);
    const propellant = Math.min(runtime.fuelMass, massFlow * Math.max(0, burnStep));
    const initialMass = runtime.dryMass + runtime.fuelMass;
    runtime.fuelMass -= propellant;
    const finalMass = runtime.dryMass + runtime.fuelMass;
    runtime.cumulativeDeltaV += scenario.spacecraft.engine.specificImpulse * STANDARD_GRAVITY * Math.log(initialMass / Math.max(finalMass, runtime.dryMass));
  }
};

const totalSystemMomentum = (particles: ParticleState[]): Vec3 =>
  particles.reduce((momentum, particle) => {
    if (!particle.contributesGravity) return momentum;
    return add(momentum, scale(particle.velocity, particle.mass));
  }, [0, 0, 0] as Vec3);

const totalSystemAngularMomentum = (particles: ParticleState[]): Vec3 =>
  particles.reduce((momentum, particle) => {
    if (!particle.contributesGravity) return momentum;
    return add(momentum, scale(cross(particle.position, particle.velocity), particle.mass));
  }, [0, 0, 0] as Vec3);

const totalSpecificBodyEnergy = (particles: ParticleState[]): number => {
  let kinetic = 0;
  let potential = 0;
  const massive = particles.filter((particle) => particle.contributesGravity);
  for (let i = 0; i < massive.length; i += 1) {
    kinetic += 0.5 * massive[i].mass * magnitude(massive[i].velocity) ** 2;
    for (let j = i + 1; j < massive.length; j += 1) {
      potential -= (G * massive[i].mass * massive[j].mass) / Math.max(distance(massive[i].position, massive[j].position), 1);
    }
  }
  return kinetic + potential;
};

const closestApproach = (samples: Sample[], body: CelestialBody): number =>
  samples.reduce((minDistance, sample) => Math.min(minDistance, distance(sample.position, body.position) - body.radius), Number.POSITIVE_INFINITY);

export const defaultConfigForScenario = (scenario: Scenario): SimulationConfig => ({
  duration: scenario.duration,
  timeStep: scenario.timeStep,
  method: "rk4",
  includeBodyBodyGravity: true,
  includeSpacecraftGravity: false,
  adaptiveTolerance: 5_000
});

export const runSimulation = (scenario: Scenario, config: SimulationConfig): SimulationResult => {
  const runtime: RuntimeCraft = {
    dryMass: scenario.spacecraft.dryMass,
    fuelMass: scenario.spacecraft.fuelMass,
    cumulativeDeltaV: 0,
    impulsesApplied: new Set<string>(),
    lastAcceleration: [0, 0, 0]
  };

  let particles: ParticleState[] = [...scenario.bodies.map(particleToBody), spacecraftToParticle(scenario.spacecraft)];
  let time = 0;
  const samples: Sample[] = [];
  const bodyTrailMap = new Map<string, Vec3[]>();
  const bodyTrailTimeMap = new Map<string, number[]>();
  const integratorErrors: number[] = [];
  const diagnosticHistory: SimulationResult["diagnosticHistory"] = [];
  const initialMomentum = magnitude(totalSystemMomentum(particles));
  const initialAngularMomentum = magnitude(totalSystemAngularMomentum(particles));
  const initialBodyEnergy = totalSpecificBodyEnergy(particles);
  const trailStride = Math.max(1, Math.floor(config.duration / config.timeStep / 900));
  const centralInitial = scenario.bodies.find((body) => body.id === scenario.centralBodyId) ?? scenario.bodies[0];
  const initialSpecificEnergy = specificOrbitalEnergy(scenario.spacecraft.position, scenario.spacecraft.velocity, scenario.bodies);
  let soiCrossingTime: number | undefined;
  const sun = scenario.bodies.find((body) => body.id === "sun");
  const centralOrbitRadius = sun && centralInitial.id !== "sun" ? distance(centralInitial.position, sun.position) : 0;
  const soi = sun && centralInitial.id !== "sun" ? sphereOfInfluenceRadius(centralOrbitRadius, centralInitial.mass, sun.mass) : Number.POSITIVE_INFINITY;

  const thrustProvider = thrustAccelerationProvider(scenario, runtime);
  const accelerationProvider = gravityAccelerationProvider(config.includeBodyBodyGravity, config.includeSpacecraftGravity, thrustProvider);

  const steps = Math.max(1, Math.ceil(config.duration / config.timeStep));
  for (let step = 0; step <= steps; step += 1) {
    const map = particleMap(particles);
    const craft = map.get(spacecraftParticleId(scenario.spacecraft.id));
    const currentBodies = updateScenarioBodies(scenario, particles);
    const central = currentBodies.find((body) => body.id === scenario.centralBodyId) ?? currentBodies[0];
    if (craft) {
      const sample: Sample = {
        time,
        position: [...craft.position],
        velocity: [...craft.velocity],
        acceleration: [...runtime.lastAcceleration],
        specificEnergy: specificOrbitalEnergy(craft.position, craft.velocity, currentBodies),
        angularMomentum: angularMomentumMagnitude(craft.position, craft.velocity, central.position),
        cumulativeDeltaV: runtime.cumulativeDeltaV,
        fuelRemaining: runtime.fuelMass
      };
      samples.push(sample);
      if (soiCrossingTime === undefined && central.id !== "sun" && distance(craft.position, central.position) > soi) {
        soiCrossingTime = time;
      }
    }
    if (step % trailStride === 0 || step === steps) {
      for (const body of currentBodies) {
        const trail = bodyTrailMap.get(body.id) ?? [];
        const times = bodyTrailTimeMap.get(body.id) ?? [];
        trail.push([...body.position]);
        times.push(time);
        bodyTrailMap.set(body.id, trail);
        bodyTrailTimeMap.set(body.id, times);
      }
    }
    if (step === steps) break;
    particles = applyImpulsiveBurns(scenario, particles, runtime, time, config.timeStep);
    const integration = integrateParticles(particles, time, config.timeStep, config.method, accelerationProvider, {
      tolerance: config.adaptiveTolerance
    });
    particles = integration.particles.map((particle) =>
      particle.id === spacecraftParticleId(scenario.spacecraft.id)
        ? { ...particle, mass: runtime.dryMass + runtime.fuelMass }
        : particle
    );
    integratorErrors.push(integration.error);
    const currentBodyEnergy = totalSpecificBodyEnergy(particles);
    const currentMomentum = magnitude(totalSystemMomentum(particles));
    const currentAngularMomentum = magnitude(totalSystemAngularMomentum(particles));
    diagnosticHistory.push({
      time: time + config.timeStep,
      integratorError: integration.error,
      energyErrorPercent: initialBodyEnergy === 0 ? 0 : ((currentBodyEnergy - initialBodyEnergy) / Math.abs(initialBodyEnergy)) * 100,
      momentumErrorPercent: initialMomentum === 0 ? 0 : ((currentMomentum - initialMomentum) / Math.abs(initialMomentum)) * 100,
      angularMomentumErrorPercent:
        initialAngularMomentum === 0 ? 0 : ((currentAngularMomentum - initialAngularMomentum) / Math.abs(initialAngularMomentum)) * 100
    });
    consumeContinuousBurnFuel(scenario, runtime, time, config.timeStep);
    particles = particles.map((particle) =>
      particle.id === spacecraftParticleId(scenario.spacecraft.id)
        ? { ...particle, mass: runtime.dryMass + runtime.fuelMass }
        : particle
    );
    time += config.timeStep;
  }

  const finalMomentum = magnitude(totalSystemMomentum(particles));
  const finalAngularMomentum = magnitude(totalSystemAngularMomentum(particles));
  const finalBodyEnergy = totalSpecificBodyEnergy(particles);
  const finalSpecificEnergy = samples.at(-1)?.specificEnergy ?? initialSpecificEnergy;
  const encounterBody = scenario.encounterBodyId
    ? updateScenarioBodies(scenario, particles).find((body) => body.id === scenario.encounterBodyId)
    : centralInitial;
  const metrics = analyticScenarioMetrics(scenario);
  const shape = shapeMetrics(scenario.spacecraft.shape, scenario.spacecraft.mass);
  return {
    scenario,
    config,
    samples,
    bodyTrails: scenario.bodies.map((body) => ({
      id: body.id,
      name: body.name,
      color: body.color,
      radius: body.radius,
      times: bodyTrailTimeMap.get(body.id) ?? [0],
      samples: bodyTrailMap.get(body.id) ?? [[...body.position]]
    })),
    diagnostics: {
      maxIntegratorError: Math.max(0, ...integratorErrors),
      meanIntegratorError: integratorErrors.reduce((sum, error) => sum + error, 0) / Math.max(1, integratorErrors.length),
      initialSpecificEnergy,
      finalSpecificEnergy,
      energyDriftPercent: initialBodyEnergy === 0 ? 0 : ((finalBodyEnergy - initialBodyEnergy) / Math.abs(initialBodyEnergy)) * 100,
      momentumDriftPercent: initialMomentum === 0 ? 0 : ((finalMomentum - initialMomentum) / Math.abs(initialMomentum)) * 100,
      angularMomentumDriftPercent:
        initialAngularMomentum === 0 ? 0 : ((finalAngularMomentum - initialAngularMomentum) / Math.abs(initialAngularMomentum)) * 100,
      sphereOfInfluenceCrossingTime: soiCrossingTime,
      closestApproach: encounterBody ? closestApproach(samples, encounterBody) : undefined
    },
    diagnosticHistory,
    analytic: {
      ...metrics,
      "Cross-sectional area": shape.area,
      "Spacecraft volume": shape.volume,
      "Spacecraft density": shape.density
    }
  };
};
