import type { MonteCarloResult, SimulationResult } from "./types";
import { latestTrajectoryAnalysis } from "./trajectoryAnalysis";
import { magnitude, sub } from "./vector";

const kmps = (mps: number) => `${(mps / 1_000).toFixed(2)} km/s`;
const kmh = (mps: number) => `${(mps * 3.6).toLocaleString(undefined, { maximumFractionDigits: 0 })} km/h`;
const degrees = (rad: number) => `${((rad * 180) / Math.PI).toFixed(1)} deg`;

export const plainLanguageResults = (result: SimulationResult, monteCarlo?: MonteCarloResult): string[] => {
  const first = result.samples[0];
  const last = result.samples.at(-1);
  const analysis = latestTrajectoryAnalysis(result);
  const lines: string[] = [];
  if (first && last) {
    const startSpeed = magnitude(first.velocity);
    const endSpeed = magnitude(last.velocity);
    const delta = endSpeed - startSpeed;
    const percent = startSpeed === 0 ? 0 : (delta / startSpeed) * 100;
    const verb = delta >= 0 ? "increased" : "decreased";
    lines.push(`The scenario ${verb} spacecraft speed by ${kmps(Math.abs(delta))}, equivalent to about ${kmh(Math.abs(delta))}. This is a ${Math.abs(percent).toFixed(1)}% change from the initial speed.`);
  }
  if (analysis.turningAngle > 0) {
    lines.push(`The planet redirected the spacecraft by ${degrees(analysis.turningAngle)}. Larger turns usually mean the encounter has a stronger effect on the future trajectory.`);
  }
  if (analysis.hyperbolicExcessVelocity > 0) {
    lines.push(`The current hyperbolic excess speed is ${kmps(analysis.hyperbolicExcessVelocity)}. This is the speed the spacecraft would retain far from the encounter body in that body's inertial frame.`);
  }
  if (result.diagnostics.closestApproach !== undefined) {
    lines.push(`The closest approach is ${(result.diagnostics.closestApproach / 1_000).toLocaleString(undefined, { maximumFractionDigits: 0 })} km above the selected body. Lower flybys bend trajectories more, but reduce safety margin.`);
  }
  if (Math.abs(result.diagnostics.energyDriftPercent) > 0.5 || Math.abs(result.diagnostics.momentumDriftPercent) > 0.5) {
    lines.push("The numerical diagnostics show noticeable conservation drift. Try a smaller time step or a higher-accuracy integrator before using this run for publication-quality conclusions.");
  } else {
    lines.push("The conservation diagnostics are within the low-warning range for this run.");
  }
  if (monteCarlo) {
    lines.push(`With the selected uncertainties, about ${(monteCarlo.successProbability * 100).toFixed(0)} out of every 100 simulated missions achieved the desired outcome.`);
  }
  return lines;
};

export const relativeSpeedChange = (result: SimulationResult): number => {
  const first = result.samples[0];
  const last = result.samples.at(-1);
  if (!first || !last) return 0;
  return magnitude(last.velocity) - magnitude(first.velocity);
};

export const finalRelativeDistance = (result: SimulationResult): number => {
  const last = result.samples.at(-1);
  const central = result.scenario.bodies.find((body) => body.id === (result.scenario.encounterBodyId ?? result.scenario.centralBodyId));
  return last && central ? magnitude(sub(last.position, central.position)) : 0;
};
