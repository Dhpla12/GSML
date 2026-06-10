import { BarChart3 } from "lucide-react";
import { createSolarSystemBodies } from "../physics/bodyFactory";
import { flybyEfficiency, flybyTurningAngle, gravitationalParameter } from "../physics/orbitalMechanics";
import { magnitude } from "../physics/vector";
import { formatNumber } from "../ui/format";

export function ResearchToolkit({ compact = false }: { compact?: boolean }) {
  const rows = createSolarSystemBodies()
    .filter((body) => body.kind === "planet")
    .map((planet) => {
      const periapsisRadius = planet.radius + Math.max(150_000, planet.radius * 0.03);
      const vInfinity = planet.id === "jupiter" || planet.id === "saturn" ? 6_000 : 3_500;
      const turn = flybyTurningAngle(planet.mass, periapsisRadius, vInfinity);
      const efficiency = flybyEfficiency(planet.velocity, vInfinity, turn);
      const characteristicEnergy = magnitude(planet.velocity) * 2 * vInfinity * Math.sin(turn / 2);
      return {
        planet: planet.name,
        mu: gravitationalParameter(planet.mass),
        turn,
        efficiency,
        characteristicEnergy,
        perturbationIndex: gravitationalParameter(planet.mass) / periapsisRadius ** 2
      };
    });

  return (
    <section className={compact ? "tool-card" : "panel"}>
      <div className="panel-heading">
        <h2>Research Toolkit</h2>
        <span className="run-indicator">
          <BarChart3 size={16} />
          sweep
        </span>
      </div>
      <div className="research-table">
        <div className="research-head">
          <span>Planet</span>
          <span>Turn</span>
          <span>Efficiency</span>
          <span>Energy gain</span>
          <span>Perturbation</span>
        </div>
        {rows.map((row) => (
          <div className="research-row" key={row.planet}>
            <strong>{row.planet}</strong>
            <span>{formatNumber(row.turn, "rad")}</span>
            <span>{formatNumber(row.efficiency)}</span>
            <span>{formatNumber(row.characteristicEnergy, "J/kg")}</span>
            <span>{formatNumber(row.perturbationIndex, "m/s^2")}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
