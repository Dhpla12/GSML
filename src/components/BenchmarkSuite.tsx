import { FileText, PlayCircle } from "lucide-react";
import { useEffect, useState } from "react";
import {
  benchmarkIntegratorOptions,
  defaultBenchmarkSettings,
  runBenchmarks,
  validationReportText,
  type BenchmarkResult,
  type BenchmarkSettings
} from "../physics/benchmarks";
import { formatNumber, percent } from "../ui/format";
import { CollapsibleSection } from "./CollapsibleSection";
import { LabelWithTooltip } from "./Tooltip";

interface BenchmarkSuiteProps {
  onResults: (results: BenchmarkResult[]) => void;
  compact?: boolean;
}

const downloadText = (filename: string, text: string) => {
  const blob = new Blob([text], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

export function BenchmarkSuite({ onResults, compact = false }: BenchmarkSuiteProps) {
  const [settings, setSettings] = useState<BenchmarkSettings>(defaultBenchmarkSettings);
  const [results, setResults] = useState<BenchmarkResult[]>(() => runBenchmarks(defaultBenchmarkSettings));
  useEffect(() => {
    onResults(results);
  }, [onResults, results]);
  const updateSetting = <Key extends keyof BenchmarkSettings>(key: Key, value: BenchmarkSettings[Key]) => {
    setSettings((current) => ({ ...current, [key]: value }));
  };
  const run = () => {
    const next = runBenchmarks(settings);
    setResults(next);
  };
  const content = (
    <>
      <div className="panel-heading compact-heading">
        <h2>Benchmark Validation</h2>
        <span>{results.length ? `${results.filter((row) => row.passed).length}/${results.length} passing` : "not run"}</span>
      </div>
      <div className="validation-settings">
        <div className="settings-section-title">
          <strong>Editable Validation Parameters</strong>
          <small>These values are written into the exported validation report.</small>
        </div>
        <div className="control-grid compact validation-grid">
          <label className="field">
            <LabelWithTooltip
              label="Integrator"
              tooltip="Numerical method used by the one-orbit closure benchmark. RK4 is a stable default; compare RK4, Verlet, and symplectic before publishing long-duration studies."
            />
            <select value={settings.integrator} onChange={(event) => updateSetting("integrator", event.target.value as BenchmarkSettings["integrator"])}>
              {benchmarkIntegratorOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <LabelWithTooltip label="Time step" tooltip="Propagation interval for the numerical closure benchmark. Smaller values improve accuracy but take longer to run." />
            <input type="number" min={1} step={10} value={settings.timeStep} onChange={(event) => updateSetting("timeStep", Number(event.target.value))} />
            <small>s</small>
          </label>
          <label className="field">
            <LabelWithTooltip label="RK45 tolerance" tooltip="Local error tolerance used only when Adaptive RK45 is selected for validation." />
            <input
              type="number"
              min={0.01}
              step={100}
              value={settings.adaptiveTolerance}
              onChange={(event) => updateSetting("adaptiveTolerance", Number(event.target.value))}
            />
            <small>m</small>
          </label>
          <label className="field">
            <LabelWithTooltip label="Tolerance scale" tooltip="Multiplier applied to benchmark pass/fail limits. Keep at 1.0 for standard validation; raise only for exploratory coarse checks." />
            <input
              type="number"
              min={0.05}
              step={0.05}
              value={settings.toleranceScale}
              onChange={(event) => updateSetting("toleranceScale", Number(event.target.value))}
            />
            <small>x</small>
          </label>
          <label className="field">
            <LabelWithTooltip label="LEO altitude" tooltip="Altitude used for the circular-orbit speed and one-orbit radius closure checks. Common low Earth orbit studies use 160-2,000 km." />
            <input
              type="number"
              min={120}
              step={10}
              value={Math.round(settings.leoAltitude / 1_000)}
              onChange={(event) => updateSetting("leoAltitude", Number(event.target.value) * 1_000)}
            />
            <small>km</small>
          </label>
          <label className="field">
            <LabelWithTooltip label="Hohmann target" tooltip="Target circular orbit radius in astronomical units for the heliocentric transfer benchmark. Mars is approximately 1.524 AU." />
            <input
              type="number"
              min={0.2}
              step={0.001}
              value={settings.hohmannTargetAu}
              onChange={(event) => updateSetting("hohmannTargetAu", Number(event.target.value))}
            />
            <small>AU</small>
          </label>
          <label className="field">
            <LabelWithTooltip
              label="Jupiter flyby altitude"
              tooltip="Perijove altitude for the Voyager-style gravity-assist benchmark. Lower values increase turning angle but reduce safety margin."
            />
            <input
              type="number"
              min={1}
              step={50}
              value={Math.round(settings.jupiterFlybyAltitude / 1_000)}
              onChange={(event) => updateSetting("jupiterFlybyAltitude", Number(event.target.value) * 1_000)}
            />
            <small>km</small>
          </label>
          <label className="field">
            <LabelWithTooltip label="Mars periapsis" tooltip="Mars periapsis altitude for the orbital capture benchmark. Lower periapsis usually reduces capture delta-v but may imply atmosphere or terrain risk." />
            <input
              type="number"
              min={1}
              step={10}
              value={Math.round(settings.marsPeriapsisAltitude / 1_000)}
              onChange={(event) => updateSetting("marsPeriapsisAltitude", Number(event.target.value) * 1_000)}
            />
            <small>km</small>
          </label>
        </div>
        <div className="validation-options">
          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={settings.includeNumericalClosure}
              onChange={(event) => updateSetting("includeNumericalClosure", event.target.checked)}
            />
            Include one-orbit numerical closure benchmark
          </label>
          <label className="field validation-notes">
            <LabelWithTooltip label="Report notes" tooltip="Optional reproducibility notes, such as purpose, model assumptions, or manuscript section identifier." />
            <textarea value={settings.reportNotes} onChange={(event) => updateSetting("reportNotes", event.target.value)} placeholder="Example: Validation run for Section 3.2, RK4 comparison at 60 s step." />
          </label>
        </div>
      </div>
      <button className="primary full-width" onClick={run}>
        <PlayCircle size={17} />
        Run validation suite
      </button>
      <div className="benchmark-list">
        {results.map((result) => (
          <div className={`benchmark-row ${result.passed ? "pass" : "fail"}`} key={result.id}>
            <strong>{result.name}</strong>
            <span>{result.passed ? "Pass" : "Check"}</span>
            <small>Expected {formatNumber(result.expected, result.unit)}</small>
            <small>Simulated {formatNumber(result.simulated, result.unit)}</small>
            <small>Error {percent(result.relativeError)}</small>
            <small>Tolerance {percent(result.tolerance)}</small>
            <small className="benchmark-explanation">{result.explanation}</small>
          </div>
        ))}
      </div>
      {results.length > 0 && (
        <button className="full-width" onClick={() => downloadText("gsml-validation-report.txt", validationReportText(results, settings))}>
          <FileText size={17} />
          Export validation report
        </button>
      )}
    </>
  );
  if (compact) return <section className="tool-card">{content}</section>;
  return (
    <CollapsibleSection title="Benchmark Validation" subtitle={results.length ? `${results.filter((row) => row.passed).length}/${results.length} passing` : "not run"}>
      {content}
    </CollapsibleSection>
  );
}
