import { Download, FileJson, FileText, Table } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { BenchmarkResult } from "../physics/benchmarks";
import { dataDictionaryCsv, detailedMarkdownReport, exportReport } from "../physics/reporting";
import { createScenario, scenarioList } from "../physics/scenarios";
import { defaultConfigForScenario, runSimulation } from "../physics/simulation";
import type { MonteCarloResult, OptimizationResult, SimulationResult } from "../physics/types";
import { simulationToCsv } from "../physics/exporters";

interface ReportStudioProps {
  result: SimulationResult;
  benchmarks: BenchmarkResult[];
  monteCarlo?: MonteCarloResult;
  optimization?: OptimizationResult;
}

const download = (filename: string, content: string, type: string) => {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

export function ReportStudio({ result, benchmarks, monteCarlo, optimization }: ReportStudioProps) {
  const [selectedScenarioId, setSelectedScenarioId] = useState(result.scenario.id);
  const [reportResult, setReportResult] = useState(result);
  const attachedMonteCarlo = reportResult.scenario.id === result.scenario.id ? monteCarlo : undefined;
  const attachedOptimization = reportResult.scenario.id === result.scenario.id ? optimization : undefined;
  const options = { result: reportResult, benchmarks, monteCarlo: attachedMonteCarlo, optimization: attachedOptimization };
  const markdown = detailedMarkdownReport(options);
  const base = reportResult.scenario.id;
  const reportSource = reportResult.scenario.id === result.scenario.id ? "current propagated simulation" : "report-suite preset propagation";

  useEffect(() => {
    setSelectedScenarioId(result.scenario.id);
    setReportResult(result);
  }, [result]);

  const scenarioOptions = useMemo(() => {
    const known = scenarioList.some((item) => item.id === result.scenario.id);
    return known ? scenarioList : [{ id: result.scenario.id, name: result.scenario.name, mode: result.scenario.mode, description: result.scenario.description }, ...scenarioList];
  }, [result.scenario.description, result.scenario.id, result.scenario.mode, result.scenario.name]);

  const generateScenarioReport = (scenarioId: string) => {
    setSelectedScenarioId(scenarioId);
    if (scenarioId === result.scenario.id) {
      setReportResult(result);
      return;
    }
    const scenario = createScenario(scenarioId);
    const config = defaultConfigForScenario(scenario);
    setReportResult(runSimulation(scenario, config));
  };

  const allScenarioResults = () =>
    scenarioList.map((scenario) => {
      const nextScenario = createScenario(scenario.id);
      return runSimulation(nextScenario, defaultConfigForScenario(nextScenario));
    });

  const downloadBatchMarkdown = () => {
    const reports = allScenarioResults()
      .map((scenarioResult) =>
        detailedMarkdownReport({
          result: scenarioResult,
          benchmarks,
          monteCarlo: scenarioResult.scenario.id === result.scenario.id ? monteCarlo : undefined,
          optimization: scenarioResult.scenario.id === result.scenario.id ? optimization : undefined
        })
      )
      .join("\n\n---\n\n");
    download("gsml-all-scenario-reports.md", reports, "text/markdown");
  };

  const downloadBatchJson = () => {
    const payload = allScenarioResults().map((scenarioResult) => ({
      scenarioId: scenarioResult.scenario.id,
      scenarioName: scenarioResult.scenario.name,
      generatedAt: new Date().toISOString(),
      config: scenarioResult.config,
      analytic: scenarioResult.analytic,
      diagnostics: scenarioResult.diagnostics,
      sampleCount: scenarioResult.samples.length,
      firstSample: scenarioResult.samples[0],
      finalSample: scenarioResult.samples.at(-1),
      benchmarks
    }));
    download("gsml-all-scenario-report-data.json", JSON.stringify(payload, null, 2), "application/json");
  };

  return (
    <section className="workspace-card report-studio">
      <div className="workspace-heading">
        <div>
          <h2>Scientific Report Studio</h2>
          <p>Generate manuscript-ready narrative, validation tables, methods text, diagnostics, and data files for the selected mission scenario.</p>
        </div>
      </div>
      <div className="report-control-card">
        <label className="field">
          <span>Report scenario</span>
          <select value={selectedScenarioId} onChange={(event) => generateScenarioReport(event.target.value)}>
            {scenarioOptions.map((scenario) => (
              <option key={scenario.id} value={scenario.id}>
                {scenario.name}
              </option>
            ))}
          </select>
        </label>
        <div className="report-control-summary">
          <strong>{reportResult.scenario.name}</strong>
          <span>{reportResult.scenario.mode}</span>
          <small>Source: {reportSource}</small>
          <small>{reportResult.samples.length.toLocaleString()} propagated states, {reportResult.config.method.toUpperCase()} at {reportResult.config.timeStep} s.</small>
        </div>
        <button onClick={() => generateScenarioReport(selectedScenarioId)}>
          <FileText size={17} />
          Regenerate selected
        </button>
      </div>
      <div className="report-export-grid">
        <button className="primary" onClick={() => exportReport("pdf", options)}>
          <Download size={17} />
          Detailed PDF
        </button>
        <button onClick={() => download(`${base}-research-report.md`, markdown, "text/markdown")}>
          <FileText size={17} />
          Markdown
        </button>
        <button onClick={() => exportReport("latex", options)}>
          <FileText size={17} />
          LaTeX
        </button>
        <button onClick={() => exportReport("json", options)}>
          <FileJson size={17} />
          JSON
        </button>
        <button onClick={() => download(`${base}-trajectory.csv`, simulationToCsv(result), "text/csv")}>
          <Table size={17} />
          Trajectory CSV
        </button>
        <button onClick={() => download(`${base}-data-dictionary.csv`, dataDictionaryCsv(), "text/csv")}>
          <Table size={17} />
          Data Dictionary
        </button>
        <button onClick={downloadBatchMarkdown}>
          <FileText size={17} />
          All Reports MD
        </button>
        <button onClick={downloadBatchJson}>
          <FileJson size={17} />
          All Data JSON
        </button>
      </div>
      <div className="report-preview">
        <pre>{markdown}</pre>
      </div>
    </section>
  );
}
