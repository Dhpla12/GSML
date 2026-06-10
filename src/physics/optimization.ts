import { createSolarSystemBodies } from "./bodyFactory";
import type { OptimizationResult, OptimizationSettings } from "./types";
import { flybyEfficiency, flybyTurningAngle, gravitationalParameter } from "./orbitalMechanics";
import { magnitude } from "./vector";

interface Candidate {
  periapsisAltitude: number;
  vInfinity: number;
  approachAngle: number;
  burnDeltaV: number;
}

const bounds = {
  periapsisAltitude: [100_000, 8_000_000],
  vInfinity: [500, 18_000],
  approachAngle: [-Math.PI, Math.PI],
  burnDeltaV: [0, 2_500]
} satisfies Record<keyof Candidate, [number, number]>;

const random = (seed: number): (() => number) => {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
};

const clampCandidate = (candidate: Candidate): Candidate => ({
  periapsisAltitude: Math.min(bounds.periapsisAltitude[1], Math.max(bounds.periapsisAltitude[0], candidate.periapsisAltitude)),
  vInfinity: Math.min(bounds.vInfinity[1], Math.max(bounds.vInfinity[0], candidate.vInfinity)),
  approachAngle: Math.min(bounds.approachAngle[1], Math.max(bounds.approachAngle[0], candidate.approachAngle)),
  burnDeltaV: Math.min(bounds.burnDeltaV[1], Math.max(bounds.burnDeltaV[0], candidate.burnDeltaV))
});

const randomCandidate = (rng: () => number): Candidate => ({
  periapsisAltitude: bounds.periapsisAltitude[0] + rng() * (bounds.periapsisAltitude[1] - bounds.periapsisAltitude[0]),
  vInfinity: bounds.vInfinity[0] + rng() * (bounds.vInfinity[1] - bounds.vInfinity[0]),
  approachAngle: bounds.approachAngle[0] + rng() * (bounds.approachAngle[1] - bounds.approachAngle[0]),
  burnDeltaV: bounds.burnDeltaV[0] + rng() * (bounds.burnDeltaV[1] - bounds.burnDeltaV[0])
});

const mutate = (candidate: Candidate, rng: () => number, intensity = 0.12): Candidate => {
  const jitter = (key: keyof Candidate) => {
    const [min, max] = bounds[key];
    return (rng() * 2 - 1) * (max - min) * intensity;
  };
  return clampCandidate({
    periapsisAltitude: candidate.periapsisAltitude + jitter("periapsisAltitude"),
    vInfinity: candidate.vInfinity + jitter("vInfinity"),
    approachAngle: candidate.approachAngle + jitter("approachAngle"),
    burnDeltaV: candidate.burnDeltaV + jitter("burnDeltaV")
  });
};

const mix = (a: Candidate, b: Candidate, rng: () => number): Candidate => {
  const alpha = rng();
  return {
    periapsisAltitude: a.periapsisAltitude * alpha + b.periapsisAltitude * (1 - alpha),
    vInfinity: a.vInfinity * alpha + b.vInfinity * (1 - alpha),
    approachAngle: a.approachAngle * alpha + b.approachAngle * (1 - alpha),
    burnDeltaV: a.burnDeltaV * alpha + b.burnDeltaV * (1 - alpha)
  };
};

const scoreCandidate = (candidate: Candidate, settings: OptimizationSettings): number => {
  const planet = createSolarSystemBodies().find((body) => body.id === settings.planetId) ?? createSolarSystemBodies()[3];
  const periapsisRadius = planet.radius + candidate.periapsisAltitude;
  const turning = flybyTurningAngle(planet.mass, periapsisRadius, candidate.vInfinity);
  const planetSpeed = magnitude(planet.velocity);
  const energyGain = planetSpeed * 2 * candidate.vInfinity * Math.sin(turning / 2) * Math.cos(candidate.approachAngle);
  const efficiency = flybyEfficiency(planet.velocity, candidate.vInfinity, turning);
  const captureLikelihood = Math.exp(-Math.abs(candidate.vInfinity - 1_400) / 3_800) * Math.exp(-candidate.periapsisAltitude / (planet.radius * 0.7));
  const flightTimePenalty = Math.sqrt(Math.max(candidate.vInfinity, 1));
  const fuelScore = -candidate.burnDeltaV + 0.02 * energyGain;
  const feasibilityPenalty = periapsisRadius < planet.radius * 1.02 ? -1e9 : 0;
  const gravityStrength = gravitationalParameter(planet.mass) / Math.max(periapsisRadius ** 2, 1);

  if (settings.objective === "fuel") return fuelScore + feasibilityPenalty;
  if (settings.objective === "time") return energyGain / flightTimePenalty - candidate.burnDeltaV * 1.8 + feasibilityPenalty;
  if (settings.objective === "capture") return captureLikelihood * 10_000 - candidate.burnDeltaV * 0.6 + gravityStrength * 0.001 + feasibilityPenalty;
  if (settings.objective === "efficiency") return efficiency * 10_000 - candidate.burnDeltaV * 0.2 + feasibilityPenalty;
  return energyGain - candidate.burnDeltaV * 0.7 + feasibilityPenalty;
};

const ranked = (population: Candidate[], settings: OptimizationSettings): Array<{ candidate: Candidate; score: number }> =>
  population
    .map((candidate) => ({ candidate, score: scoreCandidate(candidate, settings) }))
    .sort((a, b) => b.score - a.score);

export const runOptimization = (settings: OptimizationSettings): OptimizationResult => {
  const rng = random(42 + settings.iterations + settings.populationSize);
  let population = Array.from({ length: settings.populationSize }, () => randomCandidate(rng));
  const convergence: Array<{ iteration: number; score: number }> = [];
  let best = ranked(population, settings)[0];

  if (settings.algorithm === "annealing") {
    let current = best.candidate;
    for (let iteration = 0; iteration < settings.iterations; iteration += 1) {
      const temperature = Math.max(0.01, 1 - iteration / settings.iterations);
      const proposal = mutate(current, rng, 0.18 * temperature + 0.015);
      const delta = scoreCandidate(proposal, settings) - scoreCandidate(current, settings);
      if (delta > 0 || Math.exp(delta / Math.max(temperature * 500, 1)) > rng()) current = proposal;
      const score = scoreCandidate(current, settings);
      if (score > best.score) best = { candidate: current, score };
      convergence.push({ iteration, score: best.score });
    }
  } else if (settings.algorithm === "pso") {
    const velocities = population.map(() => randomCandidate(rng));
    const personalBest = [...population];
    for (let iteration = 0; iteration < settings.iterations; iteration += 1) {
      best = ranked([...personalBest, best.candidate], settings)[0];
      population = population.map((particle, index) => {
        const update = (key: keyof Candidate) => {
          const inertia = 0.62 * (velocities[index][key] - particle[key]);
          const cognitive = 1.2 * rng() * (personalBest[index][key] - particle[key]);
          const social = 1.4 * rng() * (best.candidate[key] - particle[key]);
          return particle[key] + inertia + cognitive + social;
        };
        const next = clampCandidate({
          periapsisAltitude: update("periapsisAltitude"),
          vInfinity: update("vInfinity"),
          approachAngle: update("approachAngle"),
          burnDeltaV: update("burnDeltaV")
        });
        velocities[index] = next;
        if (scoreCandidate(next, settings) > scoreCandidate(personalBest[index], settings)) personalBest[index] = next;
        return next;
      });
      convergence.push({ iteration, score: best.score });
    }
  } else if (settings.algorithm === "differential") {
    for (let iteration = 0; iteration < settings.iterations; iteration += 1) {
      population = population.map((candidate, index) => {
        const picks = [0, 1, 2].map(() => population[Math.floor(rng() * population.length)]);
        const trial = clampCandidate({
          periapsisAltitude: picks[0].periapsisAltitude + 0.7 * (picks[1].periapsisAltitude - picks[2].periapsisAltitude),
          vInfinity: picks[0].vInfinity + 0.7 * (picks[1].vInfinity - picks[2].vInfinity),
          approachAngle: picks[0].approachAngle + 0.7 * (picks[1].approachAngle - picks[2].approachAngle),
          burnDeltaV: picks[0].burnDeltaV + 0.7 * (picks[1].burnDeltaV - picks[2].burnDeltaV)
        });
        return scoreCandidate(trial, settings) > scoreCandidate(candidate, settings) ? trial : population[index];
      });
      best = ranked(population, settings)[0];
      convergence.push({ iteration, score: best.score });
    }
  } else {
    for (let iteration = 0; iteration < settings.iterations; iteration += 1) {
      const selected = ranked(population, settings).slice(0, Math.max(2, Math.floor(settings.populationSize * 0.35)));
      best = selected[0];
      const nextPopulation = selected.map(({ candidate }) => candidate);
      while (nextPopulation.length < settings.populationSize) {
        const parentA = selected[Math.floor(rng() * selected.length)].candidate;
        const parentB = selected[Math.floor(rng() * selected.length)].candidate;
        nextPopulation.push(mutate(mix(parentA, parentB, rng), rng));
      }
      population = nextPopulation;
      convergence.push({ iteration, score: best.score });
    }
  }

  best = ranked([...population, best.candidate], settings)[0];
  return {
    settings,
    bestScore: best.score,
    bestVariables: best.candidate,
    convergence
  };
};
