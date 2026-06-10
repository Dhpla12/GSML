import { formatNumber, secondsToHuman } from "../ui/format";

interface MetricGridProps {
  metrics: Record<string, number | string | undefined>;
}

const unitFor = (label: string): string => {
  const lower = label.toLowerCase();
  if (lower.includes("velocity") || lower.includes("delta-v") || lower.includes("excess") || lower.includes("v-infinity")) return "m/s";
  if (lower.includes("angle")) return "rad";
  if (lower.includes("energy")) return "J/kg";
  if (lower.includes("radius") || lower.includes("approach") || lower.includes("apoapsis") || lower.includes("periapsis") || lower.includes("b-plane")) return "m";
  if (lower.includes("period") || lower.includes("time")) return "s";
  if (lower.includes("area")) return "m^2";
  if (lower.includes("volume")) return "m^3";
  if (lower.includes("density")) return "kg/m^3";
  return "";
};

export function MetricGrid({ metrics }: MetricGridProps) {
  return (
    <div className="metric-grid">
      {Object.entries(metrics).map(([label, value]) => {
        const unit = unitFor(label);
        const display = typeof value === "number" ? (unit === "s" ? secondsToHuman(value) : formatNumber(value, unit)) : value ?? "n/a";
        return (
          <div className="metric" key={label}>
            <span>{label}</span>
            <strong>{display}</strong>
          </div>
        );
      })}
    </div>
  );
}
