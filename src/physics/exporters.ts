import type { OptimizationResult, SimulationResult } from "./types";

const download = (filename: string, content: string, type: string): void => {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

export const simulationToCsv = (result: SimulationResult): string => {
  const header = [
    "time_s",
    "x_m",
    "y_m",
    "z_m",
    "vx_mps",
    "vy_mps",
    "vz_mps",
    "ax_mps2",
    "ay_mps2",
    "az_mps2",
    "specific_energy_j_kg",
    "angular_momentum_m2_s",
    "cumulative_delta_v_mps",
    "fuel_remaining_kg"
  ];
  const rows = result.samples.map((sample) =>
    [
      sample.time,
      ...sample.position,
      ...sample.velocity,
      ...sample.acceleration,
      sample.specificEnergy,
      sample.angularMomentum,
      sample.cumulativeDeltaV,
      sample.fuelRemaining
    ].join(",")
  );
  return [header.join(","), ...rows].join("\n");
};

export const simulationToMatlab = (result: SimulationResult): string => {
  const matrix = result.samples
    .map((sample) =>
      [
        sample.time,
        ...sample.position,
        ...sample.velocity,
        ...sample.acceleration,
        sample.specificEnergy,
        sample.angularMomentum,
        sample.cumulativeDeltaV,
        sample.fuelRemaining
      ].join(" ")
    )
    .join(";\n");
  return `% ${result.scenario.name}\n% columns: time x y z vx vy vz ax ay az energy h deltaV fuel\ntrajectory = [\n${matrix}\n];\n`;
};

export const simulationToExcelXml = (result: SimulationResult): string => {
  const rows = simulationToCsv(result)
    .split("\n")
    .map((line) => {
      const cells = line
        .split(",")
        .map((cell) => `<Cell><Data ss:Type="${Number.isFinite(Number(cell)) ? "Number" : "String"}">${cell}</Data></Cell>`)
        .join("");
      return `<Row>${cells}</Row>`;
    })
    .join("");
  return `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Worksheet ss:Name="Trajectory"><Table>${rows}</Table></Worksheet>
</Workbook>`;
};

export const exportSimulation = (result: SimulationResult, format: "csv" | "json" | "excel" | "matlab"): void => {
  const baseName = result.scenario.id.replace(/[^a-z0-9-]+/gi, "-");
  if (format === "csv") download(`${baseName}-trajectory.csv`, simulationToCsv(result), "text/csv");
  if (format === "json") download(`${baseName}-trajectory.json`, JSON.stringify(result, null, 2), "application/json");
  if (format === "excel") download(`${baseName}-trajectory.xls`, simulationToExcelXml(result), "application/vnd.ms-excel");
  if (format === "matlab") download(`${baseName}-trajectory.m`, simulationToMatlab(result), "text/plain");
};

export const optimizationToCsv = (result: OptimizationResult): string =>
  ["iteration,score", ...result.convergence.map((point) => `${point.iteration},${point.score}`)].join("\n");
