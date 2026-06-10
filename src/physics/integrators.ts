import { G } from "./constants";
import type { IntegratorMethod } from "./types";
import { add, magnitude, scale, sub, type Vec3 } from "./vector";

export interface ParticleState {
  id: string;
  mass: number;
  position: Vec3;
  velocity: Vec3;
  dynamic: boolean;
  contributesGravity: boolean;
}

export interface Derivative {
  dPosition: Vec3;
  dVelocity: Vec3;
}

export type AccelerationProvider = (particles: ParticleState[], time: number) => Map<string, Vec3>;

interface IntegratorOptions {
  tolerance?: number;
  maxSubsteps?: number;
}

const cloneParticle = (particle: ParticleState): ParticleState => ({
  ...particle,
  position: [...particle.position],
  velocity: [...particle.velocity]
});

const cloneParticles = (particles: ParticleState[]): ParticleState[] => particles.map(cloneParticle);

export const gravityAccelerationProvider = (
  includeBodyBodyGravity: boolean,
  includeSpacecraftGravity: boolean,
  extraProvider?: AccelerationProvider
): AccelerationProvider => {
  return (particles, time) => {
    const accelerations = new Map<string, Vec3>();
    for (const particle of particles) {
      let acceleration: Vec3 = [0, 0, 0];
      if (particle.dynamic) {
        for (const attractor of particles) {
          if (particle.id === attractor.id || !attractor.contributesGravity || attractor.mass <= 0) continue;
          if (!includeSpacecraftGravity && attractor.id.startsWith("spacecraft")) continue;
          if (!includeBodyBodyGravity && particle.contributesGravity && attractor.contributesGravity) continue;
          const r = sub(attractor.position, particle.position);
          const softenedR2 = Math.max(r[0] ** 2 + r[1] ** 2 + r[2] ** 2, 1);
          const factor = (G * attractor.mass) / (softenedR2 * Math.sqrt(softenedR2));
          acceleration = add(acceleration, scale(r, factor));
        }
      }
      accelerations.set(particle.id, acceleration);
    }
    if (extraProvider) {
      const extras = extraProvider(particles, time);
      for (const [id, extra] of extras) {
        accelerations.set(id, add(accelerations.get(id) ?? [0, 0, 0], extra));
      }
    }
    return accelerations;
  };
};

const derivative = (particles: ParticleState[], time: number, accelerationProvider: AccelerationProvider): Derivative[] => {
  const accelerations = accelerationProvider(particles, time);
  return particles.map((particle) => ({
    dPosition: particle.dynamic ? particle.velocity : [0, 0, 0],
    dVelocity: particle.dynamic ? accelerations.get(particle.id) ?? [0, 0, 0] : [0, 0, 0]
  }));
};

const combine = (particles: ParticleState[], derivatives: Derivative[][], coefficients: number[], step: number): ParticleState[] =>
  particles.map((particle, index) => {
    if (!particle.dynamic) return cloneParticle(particle);
    let position = particle.position;
    let velocity = particle.velocity;
    for (let i = 0; i < coefficients.length; i += 1) {
      if (coefficients[i] === 0) continue;
      position = add(position, scale(derivatives[i][index].dPosition, coefficients[i] * step));
      velocity = add(velocity, scale(derivatives[i][index].dVelocity, coefficients[i] * step));
    }
    return { ...particle, position, velocity };
  });

const maxStateDifference = (a: ParticleState[], b: ParticleState[]): number =>
  a.reduce((maxDifference, particle, index) => {
    const positionError = magnitude(sub(particle.position, b[index].position));
    const velocityError = magnitude(sub(particle.velocity, b[index].velocity));
    return Math.max(maxDifference, positionError + velocityError);
  }, 0);

const stepEuler = (particles: ParticleState[], time: number, dt: number, accelerationProvider: AccelerationProvider): ParticleState[] => {
  const k1 = derivative(particles, time, accelerationProvider);
  return combine(particles, [k1], [1], dt);
};

const stepRK4 = (particles: ParticleState[], time: number, dt: number, accelerationProvider: AccelerationProvider): ParticleState[] => {
  const k1 = derivative(particles, time, accelerationProvider);
  const k2 = derivative(combine(particles, [k1], [0.5], dt), time + dt / 2, accelerationProvider);
  const k3 = derivative(combine(particles, [k2], [0.5], dt), time + dt / 2, accelerationProvider);
  const k4 = derivative(combine(particles, [k3], [1], dt), time + dt, accelerationProvider);
  return combine(particles, [k1, k2, k3, k4], [1 / 6, 1 / 3, 1 / 3, 1 / 6], dt);
};

const stepVelocityVerlet = (
  particles: ParticleState[],
  time: number,
  dt: number,
  accelerationProvider: AccelerationProvider
): ParticleState[] => {
  const a0 = accelerationProvider(particles, time);
  const predicted = particles.map((particle) => {
    if (!particle.dynamic) return cloneParticle(particle);
    const acceleration = a0.get(particle.id) ?? [0, 0, 0];
    return {
      ...particle,
      position: add(add(particle.position, scale(particle.velocity, dt)), scale(acceleration, 0.5 * dt ** 2))
    };
  });
  const a1 = accelerationProvider(predicted, time + dt);
  return predicted.map((particle, index) => {
    if (!particle.dynamic) return particle;
    const acceleration0 = a0.get(particle.id) ?? [0, 0, 0];
    const acceleration1 = a1.get(particle.id) ?? [0, 0, 0];
    return {
      ...particle,
      velocity: add(particles[index].velocity, scale(add(acceleration0, acceleration1), 0.5 * dt))
    };
  });
};

const stepSymplectic = (
  particles: ParticleState[],
  time: number,
  dt: number,
  accelerationProvider: AccelerationProvider
): ParticleState[] => {
  const a0 = accelerationProvider(particles, time);
  const halfKick = particles.map((particle) => {
    if (!particle.dynamic) return cloneParticle(particle);
    return {
      ...particle,
      velocity: add(particle.velocity, scale(a0.get(particle.id) ?? [0, 0, 0], dt / 2))
    };
  });
  const drift = halfKick.map((particle) => {
    if (!particle.dynamic) return particle;
    return {
      ...particle,
      position: add(particle.position, scale(particle.velocity, dt))
    };
  });
  const a1 = accelerationProvider(drift, time + dt);
  return drift.map((particle) => {
    if (!particle.dynamic) return particle;
    return {
      ...particle,
      velocity: add(particle.velocity, scale(a1.get(particle.id) ?? [0, 0, 0], dt / 2))
    };
  });
};

const stepDormandPrince = (
  particles: ParticleState[],
  time: number,
  dt: number,
  accelerationProvider: AccelerationProvider
): { fifthOrder: ParticleState[]; fourthOrder: ParticleState[]; error: number } => {
  const k1 = derivative(particles, time, accelerationProvider);
  const k2 = derivative(combine(particles, [k1], [1 / 5], dt), time + dt * (1 / 5), accelerationProvider);
  const k3 = derivative(combine(particles, [k1, k2], [3 / 40, 9 / 40], dt), time + dt * (3 / 10), accelerationProvider);
  const k4 = derivative(
    combine(particles, [k1, k2, k3], [44 / 45, -56 / 15, 32 / 9], dt),
    time + dt * (4 / 5),
    accelerationProvider
  );
  const k5 = derivative(
    combine(particles, [k1, k2, k3, k4], [19372 / 6561, -25360 / 2187, 64448 / 6561, -212 / 729], dt),
    time + dt * (8 / 9),
    accelerationProvider
  );
  const k6 = derivative(
    combine(particles, [k1, k2, k3, k4, k5], [9017 / 3168, -355 / 33, 46732 / 5247, 49 / 176, -5103 / 18656], dt),
    time + dt,
    accelerationProvider
  );
  const k7 = derivative(
    combine(particles, [k1, k2, k3, k4, k5, k6], [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84], dt),
    time + dt,
    accelerationProvider
  );

  const fifthOrder = combine(particles, [k1, k2, k3, k4, k5, k6, k7], [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84, 0], dt);
  const fourthOrder = combine(particles, [k1, k2, k3, k4, k5, k6, k7], [5179 / 57600, 0, 7571 / 16695, 393 / 640, -92097 / 339200, 187 / 2100, 1 / 40], dt);
  return { fifthOrder, fourthOrder, error: maxStateDifference(fifthOrder, fourthOrder) };
};

const stepAdaptiveRK45 = (
  particles: ParticleState[],
  time: number,
  dt: number,
  accelerationProvider: AccelerationProvider,
  options: IntegratorOptions
): { particles: ParticleState[]; error: number } => {
  const tolerance = options.tolerance ?? 5_000;
  const maxSubsteps = options.maxSubsteps ?? 64;
  let remaining = dt;
  let h = dt;
  let accepted = cloneParticles(particles);
  let localTime = time;
  let maxError = 0;
  let substeps = 0;

  while (remaining > 1e-9 && substeps < maxSubsteps) {
    h = Math.min(h, remaining);
    const candidate = stepDormandPrince(accepted, localTime, h, accelerationProvider);
    if (candidate.error <= tolerance || h <= 0.5) {
      accepted = candidate.fifthOrder;
      remaining -= h;
      localTime += h;
      maxError = Math.max(maxError, candidate.error);
      substeps += 1;
    }
    const scaleFactor = candidate.error === 0 ? 2 : Math.min(2, Math.max(0.25, 0.9 * (tolerance / candidate.error) ** 0.2));
    h *= scaleFactor;
  }

  if (remaining > 1e-9) {
    const fallback = stepDormandPrince(accepted, localTime, remaining, accelerationProvider);
    accepted = fallback.fifthOrder;
    maxError = Math.max(maxError, fallback.error);
  }

  return { particles: accepted, error: maxError };
};

export const integrateParticles = (
  particles: ParticleState[],
  time: number,
  dt: number,
  method: IntegratorMethod,
  accelerationProvider: AccelerationProvider,
  options: IntegratorOptions = {}
): { particles: ParticleState[]; error: number } => {
  if (method === "rk45") {
    return stepAdaptiveRK45(particles, time, dt, accelerationProvider, options);
  }
  if (method === "euler") {
    const next = stepEuler(particles, time, dt, accelerationProvider);
    const reference = stepRK4(particles, time, dt, accelerationProvider);
    return { particles: next, error: maxStateDifference(next, reference) };
  }
  if (method === "verlet") {
    const next = stepVelocityVerlet(particles, time, dt, accelerationProvider);
    const reference = stepRK4(particles, time, dt, accelerationProvider);
    return { particles: next, error: maxStateDifference(next, reference) };
  }
  if (method === "symplectic") {
    const next = stepSymplectic(particles, time, dt, accelerationProvider);
    const reference = stepRK4(particles, time, dt, accelerationProvider);
    return { particles: next, error: maxStateDifference(next, reference) };
  }
  const next = stepRK4(particles, time, dt, accelerationProvider);
  const half = stepRK4(stepRK4(particles, time, dt / 2, accelerationProvider), time + dt / 2, dt / 2, accelerationProvider);
  return { particles: next, error: maxStateDifference(next, half) };
};
