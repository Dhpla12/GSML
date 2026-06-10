import { AU, EARTH_MASS, EARTH_RADIUS, G, PLANET_COLORS, SOLAR_MASS, SOLAR_RADIUS } from "./constants";
import type { CelestialBody, EngineDefinition, ShapeDefinition, SpaceObject } from "./types";
import { add, scale, type Vec3 } from "./vector";

const densityFromMassRadius = (mass: number, radius: number): number => {
  const volume = (4 / 3) * Math.PI * radius ** 3;
  return mass / volume;
};

const body = (
  id: string,
  name: string,
  kind: CelestialBody["kind"],
  mass: number,
  radius: number,
  position: Vec3,
  velocity: Vec3,
  color: string,
  rotationPeriod: number,
  axialTiltDeg: number,
  extras: Partial<CelestialBody> = {}
): CelestialBody => ({
  id,
  name,
  kind,
  mass,
  radius,
  density: densityFromMassRadius(mass, radius),
  rotationPeriod,
  axialTilt: (axialTiltDeg * Math.PI) / 180,
  position,
  velocity,
  color,
  surfaceGravity: (G * mass) / radius ** 2,
  ...extras
});

export const createSolarSystemBodies = (): CelestialBody[] => {
  const circular = (orbitRadius: number) => Math.sqrt((G * SOLAR_MASS) / orbitRadius);
  return [
    body("sun", "Sun", "star", SOLAR_MASS, SOLAR_RADIUS, [0, 0, 0], [0, 0, 0], PLANET_COLORS.star, 2_192_832, 7.25),
    body("mercury", "Mercury", "planet", 3.3011e23, 2_439_700, [0.387 * AU, 0, 0], [0, circular(0.387 * AU), 0], PLANET_COLORS.mercury, 5_067_000, 0.03),
    body("venus", "Venus", "planet", 4.8675e24, 6_051_800, [0.723 * AU, 0, 0], [0, circular(0.723 * AU), 0], PLANET_COLORS.venus, -20_995_200, 177.4, {
      atmosphere: { enabled: true, scaleHeight: 15_900, surfaceDensity: 65, referenceCd: 2.1 }
    }),
    body("earth", "Earth", "planet", EARTH_MASS, EARTH_RADIUS, [AU, 0, 0], [0, circular(AU), 0], PLANET_COLORS.earth, 86_164, 23.44, {
      atmosphere: { enabled: true, scaleHeight: 8_500, surfaceDensity: 1.225, referenceCd: 2.2 },
      j2: 1.08263e-3,
      albedo: 0.306
    }),
    body("mars", "Mars", "planet", 6.4171e23, 3_389_500, [1.524 * AU, 0, 0], [0, circular(1.524 * AU), 0], PLANET_COLORS.mars, 88_642, 25.19, {
      atmosphere: { enabled: true, scaleHeight: 11_100, surfaceDensity: 0.020, referenceCd: 2.0 }
    }),
    body("jupiter", "Jupiter", "planet", 1.8982e27, 69_911_000, [5.204 * AU, 0, 0], [0, circular(5.204 * AU), 0], PLANET_COLORS.jupiter, 35_730, 3.13),
    body("saturn", "Saturn", "planet", 5.6834e26, 58_232_000, [9.583 * AU, 0, 0], [0, circular(9.583 * AU), 0], PLANET_COLORS.saturn, 38_160, 26.73),
    body("uranus", "Uranus", "planet", 8.6810e25, 25_362_000, [19.191 * AU, 0, 0], [0, circular(19.191 * AU), 0], PLANET_COLORS.uranus, -62_064, 97.77),
    body("neptune", "Neptune", "planet", 1.02413e26, 24_622_000, [30.07 * AU, 0, 0], [0, circular(30.07 * AU), 0], PLANET_COLORS.neptune, 57_996, 28.32),
    body("pluto", "Pluto", "planet", 1.303e22, 1_188_300, [39.48 * AU, 0, 0], [0, circular(39.48 * AU), 0], PLANET_COLORS.pluto, -551_856, 119.6)
  ];
};

export const moonNearEarth = (): CelestialBody => {
  const earth = createSolarSystemBodies().find((candidate) => candidate.id === "earth");
  if (!earth) throw new Error("Earth catalog body missing");
  return body(
    "moon",
    "Moon",
    "moon",
    7.342e22,
    1_737_400,
    add(earth.position, [384_400_000, 0, 0]),
    add(earth.velocity, [0, 1_022, 0]),
    PLANET_COLORS.moon,
    2_360_591,
    6.68
  );
};

export const defaultEngine = (overrides: Partial<EngineDefinition> = {}): EngineDefinition => ({
  id: "lh2-lox-main",
  type: "chemical",
  thrust: 450_000,
  specificImpulse: 450,
  throttleRange: [0.15, 1],
  ...overrides
});

export const defaultShape = (overrides: Partial<ShapeDefinition> = {}): ShapeDefinition => ({
  kind: "cylinder",
  dimensions: {
    radius: 2.3,
    length: 11
  },
  ...overrides
});

export const createSpacecraft = (
  id: string,
  name: string,
  position: Vec3,
  velocity: Vec3,
  overrides: Partial<SpaceObject> = {}
): SpaceObject => ({
  id,
  name,
  kind: "probe",
  mass: 8_800,
  dryMass: 4_200,
  fuelMass: 4_600,
  shape: defaultShape(),
  position,
  velocity,
  engine: defaultEngine(),
  burns: [],
  color: PLANET_COLORS.spacecraft,
  ...overrides
});

export const cloneBodies = (bodies: CelestialBody[]): CelestialBody[] =>
  bodies.map((candidate) => ({
    ...candidate,
    position: [...candidate.position],
    velocity: [...candidate.velocity],
    atmosphere: candidate.atmosphere ? { ...candidate.atmosphere } : undefined
  }));

export const scaleOrbitPosition = (bodyPosition: Vec3, radius: number, trueAnomalyRadians: number, z = 0): Vec3 =>
  add(bodyPosition, scale([Math.cos(trueAnomalyRadians), Math.sin(trueAnomalyRadians), z], radius));
