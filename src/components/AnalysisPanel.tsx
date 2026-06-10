import { useMemo, useState } from "react";
import type { MonteCarloResult, ReferenceFrameConfig, SimulationResult } from "../physics/types";
import { latestTrajectoryAnalysis } from "../physics/trajectoryAnalysis";
import { plainLanguageResults } from "../physics/interpretation";
import { transformToFrame } from "../physics/frames";
import { magnitude } from "../physics/vector";
import { formatNumber, percent, secondsToHuman } from "../ui/format";
import { CollapsibleSection } from "./CollapsibleSection";
import { MetricGrid } from "./MetricGrid";

interface AnalysisPanelProps {
  result: SimulationResult;
  frame: ReferenceFrameConfig;
  monteCarlo?: MonteCarloResult;
}

export function AnalysisPanel({ result, frame, monteCarlo }: AnalysisPanelProps) {
  const [view, setView] = useState<"plain" | "research">("plain");
  const analysis = useMemo(() => latestTrajectoryAnalysis(result), [result]);
  const latest = result.samples.at(-1);
  const frameState = latest ? transformToFrame(result, latest.position, latest.velocity, latest.time, frame) : undefined;
  const researchMetrics = {
    "Frame speed": frameState ? magnitude(frameState.velocity) : undefined,
    "Hyperbolic excess": analysis.hyperbolicExcessVelocity,
    "Turning angle": analysis.turningAngle,
    "B-plane T": analysis.bPlaneT,
    "B-plane R": analysis.bPlaneR,
    "B-plane magnitude": analysis.bPlaneMagnitude,
    "Jacobi constant": analysis.jacobiConstant,
    "Semi-major axis": analysis.elements.semiMajorAxis,
    Eccentricity: analysis.elements.eccentricity,
    Inclination: analysis.elements.inclination,
    RAAN: analysis.elements.raan,
    "Argument of periapsis": analysis.elements.argumentOfPeriapsis,
    "True anomaly": analysis.elements.trueAnomaly,
    "Orbital period": analysis.elements.period
  };
  const diagnostics = {
    "Energy conservation error": result.diagnostics.energyDriftPercent,
    "Momentum conservation error": result.diagnostics.momentumDriftPercent,
    "Angular momentum error": result.diagnostics.angularMomentumDriftPercent,
    "Integrator local error": result.diagnostics.maxIntegratorError,
    "SOI crossing": result.diagnostics.sphereOfInfluenceCrossingTime ? secondsToHuman(result.diagnostics.sphereOfInfluenceCrossingTime) : "not crossed",
    "Closest approach": result.diagnostics.closestApproach
  };
  const warn =
    Math.abs(result.diagnostics.energyDriftPercent) > 0.5 ||
    Math.abs(result.diagnostics.momentumDriftPercent) > 0.5 ||
    Math.abs(result.diagnostics.angularMomentumDriftPercent) > 0.5;

  return (
    <section className="panel analysis-panel">
      <div className="panel-heading">
        <h2>Analysis</h2>
        <div className="segmented">
          <button className={view === "plain" ? "active" : ""} onClick={() => setView("plain")}>
            Plain
          </button>
          <button className={view === "research" ? "active" : ""} onClick={() => setView("research")}>
            Research
          </button>
        </div>
      </div>
      {warn && <div className="warning-banner">Numerical conservation drift is significant. Reduce the time step or switch integrators before treating this run as high confidence.</div>}
      {view === "plain" ? (
        <div className="plain-results">
          {plainLanguageResults(result, monteCarlo).map((line) => (
            <p key={line}>{line}</p>
          ))}
          {monteCarlo && (
            <p>
              Monte Carlo confidence interval: {formatNumber(monteCarlo.confidenceInterval95[0], "J/kg")} to{" "}
              {formatNumber(monteCarlo.confidenceInterval95[1], "J/kg")}, with a success probability of {percent(monteCarlo.successProbability)}.
            </p>
          )}
        </div>
      ) : (
        <>
          <CollapsibleSection title="Orbital Parameters" defaultOpen>
            <MetricGrid metrics={researchMetrics} />
          </CollapsibleSection>
          <CollapsibleSection title="Statistics" defaultOpen={false}>
            <MetricGrid metrics={diagnostics} />
          </CollapsibleSection>
          <CollapsibleSection title="Energy Information" defaultOpen={false}>
            <MetricGrid metrics={result.analytic} />
          </CollapsibleSection>
        </>
      )}
    </section>
  );
}
