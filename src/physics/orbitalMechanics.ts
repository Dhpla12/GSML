import { G, STANDARD_GRAVITY } from "./constants";
import type { CelestialBody, ShapeDefinition, SpaceObject } from "./types";
import { cross, distance, dot, magnitude, scale, sub, type Vec3 } from "./vector";

export const gravitationalParameter = (mass: number): number => G * mass;

export const circularOrbitalVelocity = (centralMass: number, orbitalRadius: number): number =>
  Math.sqrt(gravitationalParameter(centralMass) / orbitalRadius);

export const escapeVelocity = (centralMass: number, radius: number): number =>
  Math.sqrt((2 * gravitationalParameter(centralMass)) / radius);

export const visVivaVelocity = (centralMass: number, radius: number, semiMajorAxis: number): number =>
  Math.sqrt(gravitationalParameter(centralMass) * (2 / radius - 1 / semiMajorAxis));

export const specificOrbitalEnergy = (position: Vec3, velocity: Vec3, bodies: CelestialBody[]): number => {
  const kinetic = 0.5 * magnitude(velocity) ** 2;
  const potential = bodies.reduce((sum, body) => {
    const r = distance(position, body.position);
    return r === 0 ? sum : sum - gravitationalParameter(body.mass) / r;
  }, 0);
  return kinetic + potential;
};

export const angularMomentumMagnitude = (position: Vec3, velocity: Vec3, origin: Vec3 = [0, 0, 0]): number =>
  magnitude(cross(sub(position, origin), velocity));

export const hyperbolicExcessVelocity = (speedAtRadius: number, centralMass: number, radius: number): number =>
  Math.sqrt(Math.max(0, speedAtRadius ** 2 - escapeVelocity(centralMass, radius) ** 2));

export const deltaVToEscape = (centralMass: number, orbitalRadius: number, desiredVInfinity = 0): number => {
  const circular = circularOrbitalVelocity(centralMass, orbitalRadius);
  const periapsisHyperbolic = Math.sqrt(escapeVelocity(centralMass, orbitalRadius) ** 2 + desiredVInfinity ** 2);
  return Math.max(0, periapsisHyperbolic - circular);
};

export const sphereOfInfluenceRadius = (orbitRadius: number, bodyMass: number, centralMass: number): number =>
  orbitRadius * (bodyMass / centralMass) ** (2 / 5);

export const rocketDeltaV = (initialMass: number, finalMass: number, specificImpulse: number): number => {
  if (finalMass <= 0 || initialMass <= finalMass || specificImpulse <= 0) return 0;
  return specificImpulse * STANDARD_GRAVITY * Math.log(initialMass / finalMass);
};

export const propellantForDeltaV = (dryMass: number, payloadFuelMass: number, specificImpulse: number, deltaV: number): number => {
  const initialMass = dryMass + payloadFuelMass;
  const massRatio = Math.exp(deltaV / (specificImpulse * STANDARD_GRAVITY));
  const finalMass = initialMass / massRatio;
  return Math.min(payloadFuelMass, Math.max(0, initialMass - finalMass));
};

export const flybyTurningAngle = (centralMass: number, periapsisRadius: number, vInfinity: number): number => {
  if (periapsisRadius <= 0 || vInfinity <= 0) return 0;
  const eccentricity = 1 + (periapsisRadius * vInfinity ** 2) / gravitationalParameter(centralMass);
  return 2 * Math.asin(Math.min(1, 1 / eccentricity));
};

export const bPlaneMagnitude = (centralMass: number, periapsisRadius: number, vInfinity: number): number => {
  if (vInfinity <= 0) return 0;
  const mu = gravitationalParameter(centralMass);
  return periapsisRadius * Math.sqrt(1 + (2 * mu) / (periapsisRadius * vInfinity ** 2));
};

export const flybyEnergyChange = (
  planetVelocity: Vec3,
  incomingVInfinity: Vec3,
  outgoingVInfinity: Vec3
): number => {
  const inboundHeliocentric = magnitude([planetVelocity[0] + incomingVInfinity[0], planetVelocity[1] + incomingVInfinity[1], planetVelocity[2] + incomingVInfinity[2]]);
  const outboundHeliocentric = magnitude([planetVelocity[0] + outgoingVInfinity[0], planetVelocity[1] + outgoingVInfinity[1], planetVelocity[2] + outgoingVInfinity[2]]);
  return 0.5 * (outboundHeliocentric ** 2 - inboundHeliocentric ** 2);
};

export const rotateInPlane = (v: Vec3, angle: number): Vec3 => [
  v[0] * Math.cos(angle) - v[1] * Math.sin(angle),
  v[0] * Math.sin(angle) + v[1] * Math.cos(angle),
  v[2]
];

export const shapeMetrics = (shape: ShapeDefinition, mass: number): { area: number; volume: number; density: number } => {
  const { dimensions } = shape;
  if (shape.kind === "sphere") {
    const radius = dimensions.radius ?? 1;
    const area = Math.PI * radius ** 2;
    const volume = (4 / 3) * Math.PI * radius ** 3;
    return { area, volume, density: mass / volume };
  }
  if (shape.kind === "cube") {
    const width = dimensions.width ?? 1;
    const area = width ** 2;
    const volume = width ** 3;
    return { area, volume, density: mass / volume };
  }
  if (shape.kind === "cuboid") {
    const width = dimensions.width ?? 1;
    const height = dimensions.height ?? 1;
    const depth = dimensions.depth ?? 1;
    const area = Math.max(width * height, width * depth, height * depth);
    const volume = width * height * depth;
    return { area, volume, density: mass / volume };
  }
  if (shape.kind === "cylinder") {
    const radius = dimensions.radius ?? 1;
    const length = dimensions.length ?? dimensions.height ?? 1;
    const area = Math.PI * radius ** 2;
    const volume = area * length;
    return { area, volume, density: mass / volume };
  }
  return { area: 1, volume: 1, density: mass };
};

export const captureDeltaV = (centralMass: number, periapsisRadius: number, incomingVInfinity: number, desiredApoapsisRadius: number): number => {
  const periapsisHyperbolicSpeed = Math.sqrt(escapeVelocity(centralMass, periapsisRadius) ** 2 + incomingVInfinity ** 2);
  const semiMajorAxis = (periapsisRadius + desiredApoapsisRadius) / 2;
  const capturedPeriapsisSpeed = visVivaVelocity(centralMass, periapsisRadius, semiMajorAxis);
  return Math.max(0, periapsisHyperbolicSpeed - capturedPeriapsisSpeed);
};

export const orbitalPeriod = (centralMass: number, semiMajorAxis: number): number =>
  2 * Math.PI * Math.sqrt(semiMajorAxis ** 3 / gravitationalParameter(centralMass));

export const flybyEfficiency = (planetVelocity: Vec3, vInfinity: number, turningAngle: number): number => {
  const planetSpeed = magnitude(planetVelocity);
  if (planetSpeed === 0 || vInfinity === 0) return 0;
  const idealGain = 2 * vInfinity;
  const projectedGain = 2 * vInfinity * Math.sin(turningAngle / 2) * Math.min(1, planetSpeed / Math.max(vInfinity, 1));
  return Math.max(0, Math.min(1, projectedGain / idealGain));
};

export const outgoingFlybyVector = (incoming: Vec3, centralMass: number, periapsisRadius: number, sign = 1): Vec3 => {
  const theta = flybyTurningAngle(centralMass, periapsisRadius, magnitude(incoming));
  return rotateInPlane(incoming, theta * sign);
};

export const relativeVelocity = (spacecraft: SpaceObject, body: CelestialBody): Vec3 => sub(spacecraft.velocity, body.velocity);

export const bPlaneCoordinates = (incomingVInfinity: Vec3, bodyToSpacecraft: Vec3): { bT: number; bR: number; magnitude: number } => {
  const sHat = scale(incomingVInfinity, -1 / Math.max(magnitude(incomingVInfinity), 1));
  const reference = Math.abs(dot(sHat, [0, 0, 1])) > 0.95 ? [0, 1, 0] as Vec3 : [0, 0, 1] as Vec3;
  const tHat = cross(sHat, reference);
  const tMag = magnitude(tHat) || 1;
  const tUnit = scale(tHat, 1 / tMag);
  const rUnit = cross(sHat, tUnit);
  const bVector = sub(bodyToSpacecraft, scale(sHat, dot(bodyToSpacecraft, sHat)));
  const bT = dot(bVector, tUnit);
  const bR = dot(bVector, rUnit);
  return { bT, bR, magnitude: magnitude(bVector) };
};
