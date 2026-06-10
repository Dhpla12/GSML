import type { BenchmarkResult } from "./benchmarks";
import type { MonteCarloResult, OptimizationResult, SimulationResult } from "./types";
import { simulationToCsv } from "./exporters";
import { plainLanguageResults } from "./interpretation";
import { latestTrajectoryAnalysis } from "./trajectoryAnalysis";

interface ReportOptions {
  result: SimulationResult;
  benchmarks: BenchmarkResult[];
  monteCarlo?: MonteCarloResult;
  optimization?: OptimizationResult;
}

const download = (filename: string, content: string | ArrayBuffer, type: string): void => {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

export const reportJson = (options: ReportOptions): string =>
  JSON.stringify(
    {
      scenario: options.result.scenario.name,
      generatedAt: new Date().toISOString(),
      analytic: options.result.analytic,
      diagnostics: options.result.diagnostics,
      plainLanguage: plainLanguageResults(options.result, options.monteCarlo),
      benchmarks: options.benchmarks,
      monteCarlo: options.monteCarlo,
      optimization: options.optimization
    },
    null,
    2
  );

const formatMetric = (value: number | string | undefined): string => {
  if (value === undefined) return "n/a";
  if (typeof value === "string") return value;
  if (!Number.isFinite(value)) return String(value);
  return Math.abs(value) >= 1e5 || (Math.abs(value) > 0 && Math.abs(value) < 0.01)
    ? value.toExponential(6)
    : value.toFixed(6);
};

const benchmarkMarkdownTable = (benchmarks: BenchmarkResult[]): string =>
  [
    "| Benchmark | Expected | Simulated | Relative Error | Tolerance | Status |",
    "| --- | ---: | ---: | ---: | ---: | --- |",
    ...benchmarks.map(
      (row) =>
        `| ${row.name} | ${formatMetric(row.expected)} ${row.unit} | ${formatMetric(row.simulated)} ${row.unit} | ${(row.relativeError * 100).toFixed(4)}% | ${(row.tolerance * 100).toFixed(2)}% | ${row.passed ? "Pass" : "Check"} |`
    )
  ].join("\n");

export const detailedMarkdownReport = (options: ReportOptions): string => {
  const { result, monteCarlo, optimization, benchmarks } = options;
  const analysis = latestTrajectoryAnalysis(result);
  const bodies = result.scenario.bodies.map((body) => `- ${body.name}: mass ${body.mass.toExponential(6)} kg, radius ${body.radius.toExponential(6)} m`).join("\n");
  const burns = result.scenario.spacecraft.burns.length
    ? result.scenario.spacecraft.burns
        .map((burn) => `- ${burn.label}: ${burn.mode}, ${burn.directionMode}, start ${burn.startTime}s, duration ${burn.duration}s, throttle ${burn.throttle}`)
        .join("\n")
    : "- No scheduled burns.";
  const analytic = Object.entries(result.analytic)
    .map(([key, value]) => `| ${key} | ${formatMetric(value)} |`)
    .join("\n");
  const sensitivity = monteCarlo?.sensitivities.map((item) => `| ${item.variable} | ${item.score.toFixed(6)} |`).join("\n") ?? "| n/a | n/a |";
  const convergence = optimization?.convergence.slice(-10).map((point) => `| ${point.iteration} | ${point.score.toFixed(6)} |`).join("\n") ?? "| n/a | n/a |";

  return `# GSML Research Report: ${result.scenario.name}

Generated: ${new Date().toISOString()}

## Executive Summary

${plainLanguageResults(result, monteCarlo).map((line) => `- ${line}`).join("\n")}

## Scenario Definition

- Scenario ID: ${result.scenario.id}
- Mode: ${result.scenario.mode}
- Description: ${result.scenario.description}
- Initial epoch: ${result.scenario.initialEpoch}
- Central body: ${result.scenario.centralBodyId}
- Encounter body: ${result.scenario.encounterBodyId ?? "n/a"}
- Duration: ${result.config.duration} s
- Time step: ${result.config.timeStep} s
- Integrator: ${result.config.method}
- Adaptive tolerance: ${result.config.adaptiveTolerance} m
- Body-body gravity: ${result.config.includeBodyBodyGravity}
- Spacecraft gravity: ${result.config.includeSpacecraftGravity}

## Spacecraft and Burns

- Spacecraft: ${result.scenario.spacecraft.name}
- Kind: ${result.scenario.spacecraft.kind}
- Mass: ${result.scenario.spacecraft.mass} kg
- Dry mass: ${result.scenario.spacecraft.dryMass} kg
- Fuel mass: ${result.scenario.spacecraft.fuelMass} kg
- Engine thrust: ${result.scenario.spacecraft.engine?.thrust ?? "n/a"} N
- Specific impulse: ${result.scenario.spacecraft.engine?.specificImpulse ?? "n/a"} s

${burns}

## Celestial Bodies

${bodies}

## Methods and Equations

Newtonian gravity:

\`\`\`text
a = sum_i G M_i (r_i - r) / |r_i - r|^3
\`\`\`

Specific orbital energy:

\`\`\`text
epsilon = v^2/2 - mu/r
\`\`\`

Vis-viva equation:

\`\`\`text
v^2 = mu (2/r - 1/a)
\`\`\`

Rocket equation:

\`\`\`text
Delta-v = Isp g0 ln(m0/mf)
\`\`\`

Hyperbolic turning angle:

\`\`\`text
e = 1 + r_p v_infinity^2 / mu
delta = 2 asin(1/e)
\`\`\`

## Trajectory Analysis

| Quantity | Value |
| --- | ---: |
| Hyperbolic excess velocity | ${formatMetric(analysis.hyperbolicExcessVelocity)} m/s |
| Turning angle | ${formatMetric(analysis.turningAngle)} rad |
| B-plane T | ${formatMetric(analysis.bPlaneT)} m |
| B-plane R | ${formatMetric(analysis.bPlaneR)} m |
| B-plane magnitude | ${formatMetric(analysis.bPlaneMagnitude)} m |
| Jacobi constant | ${formatMetric(analysis.jacobiConstant)} |
| Semi-major axis | ${formatMetric(analysis.elements.semiMajorAxis)} m |
| Eccentricity | ${formatMetric(analysis.elements.eccentricity)} |
| Inclination | ${formatMetric(analysis.elements.inclination)} rad |
| RAAN | ${formatMetric(analysis.elements.raan)} rad |
| Argument of periapsis | ${formatMetric(analysis.elements.argumentOfPeriapsis)} rad |
| True anomaly | ${formatMetric(analysis.elements.trueAnomaly)} rad |

## Mission Outputs

| Metric | Value |
| --- | ---: |
${analytic}

## Numerical Diagnostics

| Diagnostic | Value |
| --- | ---: |
| Max integrator error | ${formatMetric(result.diagnostics.maxIntegratorError)} |
| Mean integrator error | ${formatMetric(result.diagnostics.meanIntegratorError)} |
| Initial specific energy | ${formatMetric(result.diagnostics.initialSpecificEnergy)} J/kg |
| Final specific energy | ${formatMetric(result.diagnostics.finalSpecificEnergy)} J/kg |
| Energy drift | ${formatMetric(result.diagnostics.energyDriftPercent)}% |
| Momentum drift | ${formatMetric(result.diagnostics.momentumDriftPercent)}% |
| Angular momentum drift | ${formatMetric(result.diagnostics.angularMomentumDriftPercent)}% |
| Closest approach | ${formatMetric(result.diagnostics.closestApproach)} m |

## Benchmark Validation

${benchmarkMarkdownTable(benchmarks)}

## Monte Carlo Summary

| Quantity | Value |
| --- | ---: |
| Runs | ${monteCarlo?.runs ?? "not run"} |
| Mean energy change | ${formatMetric(monteCarlo?.meanEnergyChange)} J/kg |
| Energy standard deviation | ${formatMetric(monteCarlo?.stdEnergyChange)} J/kg |
| Mean delta-v | ${formatMetric(monteCarlo?.meanDeltaV)} m/s |
| Delta-v standard deviation | ${formatMetric(monteCarlo?.stdDeltaV)} m/s |
| Success probability | ${monteCarlo ? `${(monteCarlo.successProbability * 100).toFixed(4)}%` : "not run"} |
| 95% interval | ${monteCarlo ? `${formatMetric(monteCarlo.confidenceInterval95[0])} to ${formatMetric(monteCarlo.confidenceInterval95[1])} J/kg` : "not run"} |

### Sensitivity Ranking

| Variable | Absolute correlation score |
| --- | ---: |
${sensitivity}

## Optimization Summary

| Quantity | Value |
| --- | ---: |
| Algorithm | ${optimization?.settings.algorithm ?? "not run"} |
| Objective | ${optimization?.settings.objective ?? "not run"} |
| Best score | ${formatMetric(optimization?.bestScore)} |
| Periapsis altitude | ${formatMetric(optimization?.bestVariables.periapsisAltitude)} m |
| V-infinity | ${formatMetric(optimization?.bestVariables.vInfinity)} m/s |
| Approach angle | ${formatMetric(optimization?.bestVariables.approachAngle)} rad |
| Burn delta-v | ${formatMetric(optimization?.bestVariables.burnDeltaV)} m/s |

### Last Convergence Points

| Iteration | Score |
| ---: | ---: |
${convergence}

## Data Products

The trajectory CSV contains time, position, velocity, acceleration, specific energy, angular momentum, cumulative delta-v, and fuel remaining. The JSON export contains complete scenario configuration, samples, diagnostics, analytic metrics, validation results, Monte Carlo results, and optimization results.

## Reproducibility Notes

Use the same GSML version, scenario ID, integrator, time step, body set, burn schedule, and uncertainty model when reproducing figures. For paper-quality claims, include benchmark validation status and numerical conservation plots.
`;
};

export const detailedLatexReport = (options: ReportOptions): string =>
  detailedMarkdownReport(options)
    .replace(/^# (.*)$/gm, "\\section{$1}")
    .replace(/^## (.*)$/gm, "\\subsection{$1}")
    .replace(/^### (.*)$/gm, "\\subsubsection{$1}")
    .replace(/%/g, "\\%")
    .replace(/_/g, "\\_");

export const reportLatex = (options: ReportOptions): string => {
  const lines = plainLanguageResults(options.result, options.monteCarlo);
  const benchmarkRows = options.benchmarks
    .map((row) => `${row.name} & ${row.expected.toExponential(3)} & ${row.simulated.toExponential(3)} & ${(row.relativeError * 100).toFixed(2)}\\% & ${row.passed ? "Pass" : "Check"} \\\\`)
    .join("\n");
  return `\\section{${options.result.scenario.name}}
\\subsection{Summary}
${lines.map((line) => line.replace(/%/g, "\\%")).join("\n\n")}

\\subsection{Validation}
\\begin{tabular}{lllll}
Benchmark & Expected & Simulated & Error & Status \\\\
${benchmarkRows}
\\end{tabular}

\\subsection{Numerical Diagnostics}
Energy drift: ${options.result.diagnostics.energyDriftPercent.toFixed(4)}\\%.
Momentum drift: ${options.result.diagnostics.momentumDriftPercent.toFixed(4)}\\%.
Angular momentum drift: ${options.result.diagnostics.angularMomentumDriftPercent.toFixed(4)}\\%.
`;
};

const escapePdf = (value: string): string => value.replace(/[()\\]/g, "\\$&");

export const reportPdfBytes = (options: ReportOptions): Uint8Array => {
  const rawLines = detailedMarkdownReport(options)
    .replace(/```text/g, "")
    .replace(/```/g, "")
    .split("\n")
    .flatMap((line) => {
      const clean = line.replace(/^#{1,6}\s*/, "").replace(/^\|\s*/g, "").replace(/\s*\|\s*/g, "   ");
      if (clean.length <= 92) return [clean];
      const chunks = [];
      for (let i = 0; i < clean.length; i += 92) chunks.push(clean.slice(i, i + 92));
      return chunks;
    });
  const pages: string[][] = [];
  for (let i = 0; i < rawLines.length; i += 42) pages.push(rawLines.slice(i, i + 42));
  const pageObjects = pages.map((lines, pageIndex) => [
    "BT",
    "/F1 10 Tf",
    "50 780 Td",
    ...lines.flatMap((line, index) => [
      pageIndex === 0 && index === 0 ? "/F1 17 Tf" : "/F1 9 Tf",
      `(${escapePdf(line.slice(0, 100))}) Tj`,
      "0 -16 Td"
    ]),
    "/F1 8 Tf",
    `0 -8 Td`,
    `(Page ${pageIndex + 1} of ${pages.length}) Tj`,
    "ET"
  ].join("\n"));
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${pages.map((_, index) => `${3 + index} 0 R`).join(" ")}] /Count ${pages.length} >>`
  ];
  const fontObjectNumber = 3 + pages.length * 2;
  pageObjects.forEach((_, index) => {
    objects[3 + index - 1] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontObjectNumber} 0 R >> >> /Contents ${3 + pages.length + index} 0 R >>`;
  });
  pageObjects.forEach((content, index) => {
    objects[3 + pages.length + index - 1] = `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
  });
  objects[fontObjectNumber - 1] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach((offset) => {
    pdf += `${offset.toString().padStart(10, "0")} 00000 n \n`;
  });
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new TextEncoder().encode(pdf);
};

export const dataDictionaryCsv = (): string =>
  [
    "field,unit,description",
    "time_s,s,Simulation time from scenario start",
    "x_m,m,Inertial x position",
    "y_m,m,Inertial y position",
    "z_m,m,Inertial z position",
    "vx_mps,m/s,Inertial x velocity",
    "vy_mps,m/s,Inertial y velocity",
    "vz_mps,m/s,Inertial z velocity",
    "ax_mps2,m/s^2,Thrust acceleration x component",
    "ay_mps2,m/s^2,Thrust acceleration y component",
    "az_mps2,m/s^2,Thrust acceleration z component",
    "specific_energy_j_kg,J/kg,Specific orbital energy relative to modeled gravity field",
    "angular_momentum_m2_s,m^2/s,Specific angular momentum magnitude",
    "cumulative_delta_v_mps,m/s,Cumulative delta-v imparted by burns",
    "fuel_remaining_kg,kg,Remaining propellant mass"
  ].join("\n");

export const exportReport = (format: "pdf" | "latex" | "csv" | "json", options: ReportOptions): void => {
  const base = options.result.scenario.id;
  if (format === "json") download(`${base}-research-report.json`, reportJson(options), "application/json");
  if (format === "latex") download(`${base}-research-report.tex`, detailedLatexReport(options), "application/x-tex");
  if (format === "csv") download(`${base}-trajectory-and-statistics.csv`, simulationToCsv(options.result), "text/csv");
  if (format === "pdf") {
    const bytes = reportPdfBytes(options);
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    download(`${base}-research-report.pdf`, buffer, "application/pdf");
  }
};
