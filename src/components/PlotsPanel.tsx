import { useEffect, useMemo, useRef, useState } from "react";
import Plotly from "plotly.js-dist-min";
import type { Data, Layout } from "plotly.js";
import type { MonteCarloResult, OptimizationResult, ReferenceFrameConfig, SimulationResult } from "../physics/types";
import { analyzeTrajectory } from "../physics/trajectoryAnalysis";
import { transformToFrame } from "../physics/frames";

interface PlotsPanelProps {
  result: SimulationResult;
  frame: ReferenceFrameConfig;
  monteCarlo?: MonteCarloResult;
  optimization?: OptimizationResult;
}

type PlotMode = "position" | "velocity" | "energy" | "elements" | "error" | "monte-carlo";

const baseLayout: Partial<Layout> = {
  paper_bgcolor: "rgba(0,0,0,0)",
  plot_bgcolor: "rgba(0,0,0,0)",
  font: { color: "#d8dee9", family: "Inter, system-ui, sans-serif" },
  margin: { l: 54, r: 24, t: 24, b: 42 },
  xaxis: { gridcolor: "#202a36", zerolinecolor: "#2f3b4a" },
  yaxis: { gridcolor: "#202a36", zerolinecolor: "#2f3b4a" },
  showlegend: true,
  legend: { orientation: "h" }
};

export function PlotsPanel({ result, frame, monteCarlo, optimization }: PlotsPanelProps) {
  const plotRef = useRef<HTMLDivElement | null>(null);
  const [mode, setMode] = useState<PlotMode>("energy");
  const analysis = useMemo(() => analyzeTrajectory(result), [result]);

  useEffect(() => {
    if (!plotRef.current) return;
    const t = result.samples.map((sample) => sample.time / 3_600);
    const framed = result.samples.map((sample) => transformToFrame(result, sample.position, sample.velocity, sample.time, frame));
    const speed = framed.map((sample) => Math.hypot(...sample.velocity));
    let data: Data[] = [];
    let layout: Partial<Layout> = { ...baseLayout, xaxis: { ...baseLayout.xaxis, title: "Time (hr)" } };

    if (mode === "energy") {
      data = [
        {
          x: t,
          y: result.samples.map((sample) => sample.specificEnergy / 1e6),
          type: "scatter",
          mode: "lines",
          name: "Specific energy",
          line: { color: "#7dd3c7", width: 2 }
        },
        {
          x: t,
          y: result.samples.map((sample) => sample.cumulativeDeltaV),
          type: "scatter",
          mode: "lines",
          name: "Delta-v",
          yaxis: "y2",
          line: { color: "#ffc857", width: 2 }
        }
      ];
      layout = {
        ...layout,
        yaxis: { ...baseLayout.yaxis, title: "Energy (MJ/kg)" },
        yaxis2: { title: "Delta-v (m/s)", overlaying: "y", side: "right", gridcolor: "rgba(0,0,0,0)" }
      };
    }
    if (mode === "velocity") {
      data = [
        { x: t, y: speed, type: "scatter", mode: "lines", name: "Frame speed", line: { color: "#4ea3ff", width: 2 } },
        { x: t, y: result.samples.map((sample) => Math.hypot(...sample.acceleration)), type: "scatter", mode: "lines", name: "Acceleration", yaxis: "y2", line: { color: "#ff6b6b", width: 2 } }
      ];
      layout = { ...layout, yaxis: { ...baseLayout.yaxis, title: "Speed (m/s)" }, yaxis2: { title: "Acceleration (m/s^2)", overlaying: "y", side: "right" } };
    }
    if (mode === "position") {
      data = [
        { x: t, y: framed.map((sample) => sample.position[0] / 1e9), type: "scatter", mode: "lines", name: "X", line: { color: "#4ea3ff" } },
        { x: t, y: framed.map((sample) => sample.position[1] / 1e9), type: "scatter", mode: "lines", name: "Y", line: { color: "#7dd3c7" } },
        { x: t, y: framed.map((sample) => sample.position[2] / 1e9), type: "scatter", mode: "lines", name: "Z", line: { color: "#ffc857" } }
      ];
      layout = { ...layout, yaxis: { ...baseLayout.yaxis, title: "Position in active frame (Gm)" } };
    }
    if (mode === "elements") {
      data = [
        { x: t, y: analysis.map((point) => point.elements.semiMajorAxis / 1e6), type: "scatter", mode: "lines", name: "Semi-major axis", line: { color: "#95d5b2" } },
        { x: t, y: analysis.map((point) => point.elements.eccentricity), type: "scatter", mode: "lines", name: "Eccentricity", yaxis: "y2", line: { color: "#f4a261" } },
        { x: t, y: analysis.map((point) => (point.elements.inclination * 180) / Math.PI), type: "scatter", mode: "lines", name: "Inclination", line: { color: "#4ea3ff" } }
      ];
      layout = { ...layout, yaxis: { ...baseLayout.yaxis, title: "a (Mm) / inclination (deg)" }, yaxis2: { title: "Eccentricity", overlaying: "y", side: "right" } };
    }
    if (mode === "error") {
      data = [
        { x: result.diagnosticHistory.map((point) => point.time / 3_600), y: result.diagnosticHistory.map((point) => point.energyErrorPercent), type: "scatter", mode: "lines", name: "Energy error", line: { color: "#7dd3c7" } },
        { x: result.diagnosticHistory.map((point) => point.time / 3_600), y: result.diagnosticHistory.map((point) => point.momentumErrorPercent), type: "scatter", mode: "lines", name: "Momentum error", line: { color: "#ffc857" } },
        { x: result.diagnosticHistory.map((point) => point.time / 3_600), y: result.diagnosticHistory.map((point) => point.angularMomentumErrorPercent), type: "scatter", mode: "lines", name: "Angular momentum error", line: { color: "#ff6b6b" } }
      ];
      layout = { ...layout, yaxis: { ...baseLayout.yaxis, title: "Conservation error (%)" } };
    }
    if (mode === "monte-carlo") {
      data = monteCarlo
        ? [
            {
              x: monteCarlo.histogram.map((bin) => bin.bin / 1e6),
              y: monteCarlo.histogram.map((bin) => bin.count),
              type: "bar",
              name: "Energy outcomes",
              marker: { color: "#7dd3c7" }
            },
            ...(optimization
              ? [
                  {
                    x: optimization.convergence.map((point) => point.iteration),
                    y: optimization.convergence.map((point) => point.score),
                    type: "scatter" as const,
                    mode: "lines" as const,
                    name: "Optimization score",
                    yaxis: "y2" as const,
                    line: { color: "#ffc857", width: 2 }
                  }
                ]
              : [])
          ]
        : [{ x: [], y: [], type: "bar", name: "Run Monte Carlo to populate histogram" }];
      layout = {
        ...baseLayout,
        xaxis: { ...baseLayout.xaxis, title: "Energy change (MJ/kg) or iteration" },
        yaxis: { ...baseLayout.yaxis, title: "Runs" },
        yaxis2: { title: "Optimization score", overlaying: "y", side: "right" }
      };
    }

    Plotly.react(plotRef.current, data, layout, { responsive: true, displayModeBar: false });
  }, [analysis, frame, mode, monteCarlo, optimization, result]);

  const tabs: Array<[PlotMode, string]> = [
    ["position", "Position"],
    ["velocity", "Velocity"],
    ["energy", "Energy"],
    ["elements", "Orbital Elements"],
    ["error", "Numerical Error"],
    ["monte-carlo", "Monte Carlo Results"]
  ];

  return (
    <section className="bottom-panel plot-panel">
      <div className="panel-heading">
        <h2>Graphs and Diagnostics</h2>
        <div className="segmented">
          {tabs.map(([id, label]) => (
            <button className={mode === id ? "active" : ""} key={id} onClick={() => setMode(id)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="plot" ref={plotRef} />
    </section>
  );
}
