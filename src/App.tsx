import { useMemo, useState } from "react";
import { BookOpen, CheckCircle2, FlaskConical, Gauge, LineChart, Satellite, ScrollText, Sigma } from "lucide-react";
import { AnalysisPanel } from "./components/AnalysisPanel";
import { BenchmarkSuite } from "./components/BenchmarkSuite";
import { BodyEditor } from "./components/BodyEditor";
import { ControlPanel } from "./components/ControlPanel";
import { FramePanel } from "./components/FramePanel";
import { HelpSystem } from "./components/HelpSystem";
import { MonteCarloPanel } from "./components/MonteCarloPanel";
import { OptimizationLab } from "./components/OptimizationLab";
import { PlotsPanel } from "./components/PlotsPanel";
import { ReportStudio } from "./components/ReportStudio";
import { ResearchToolkit } from "./components/ResearchToolkit";
import { ThreeScene } from "./components/ThreeScene";
import { WorkflowWizard } from "./components/WorkflowWizard";
import type { BenchmarkResult } from "./physics/benchmarks";
import { defaultFrameForResult } from "./physics/frames";
import { createScenario, type ScenarioParameterOverrides } from "./physics/scenarios";
import { defaultConfigForScenario, runSimulation } from "./physics/simulation";
import type { CelestialBody, MonteCarloResult, OptimizationResult, ReferenceFrameConfig, SimulationConfig } from "./physics/types";

const initialScenario = createScenario("earth-escape");
const initialConfig = defaultConfigForScenario(initialScenario);
const initialResult = runSimulation(initialScenario, initialConfig);

type Workspace = "simulation" | "monte-carlo" | "validation" | "research" | "reports" | "guide";

const workspaces: Array<{ id: Workspace; label: string; icon: typeof LineChart }> = [
  { id: "simulation", label: "Simulation", icon: LineChart },
  { id: "monte-carlo", label: "Monte Carlo", icon: Sigma },
  { id: "validation", label: "Validation", icon: CheckCircle2 },
  { id: "research", label: "Research", icon: FlaskConical },
  { id: "reports", label: "Reports", icon: ScrollText },
  { id: "guide", label: "Guide", icon: BookOpen }
];

function App() {
  const [activeWorkspace, setActiveWorkspace] = useState<Workspace>("simulation");
  const [scenarioId, setScenarioId] = useState(initialScenario.id);
  const [params, setParams] = useState<ScenarioParameterOverrides>({});
  const [customBodies, setCustomBodies] = useState<CelestialBody[]>([]);
  const [baseConfig, setBaseConfig] = useState<SimulationConfig>(initialConfig);
  const [result, setResult] = useState(initialResult);
  const [frame, setFrame] = useState<ReferenceFrameConfig>(defaultFrameForResult(initialResult));
  const [monteCarlo, setMonteCarlo] = useState<MonteCarloResult | undefined>();
  const [optimization, setOptimization] = useState<OptimizationResult | undefined>();
  const [benchmarks, setBenchmarks] = useState<BenchmarkResult[]>([]);

  const scenario = useMemo(() => {
    const next = createScenario(scenarioId, params);
    return { ...next, bodies: [...next.bodies, ...customBodies] };
  }, [customBodies, params, scenarioId]);

  const run = () => {
    const next = runSimulation(scenario, baseConfig);
    setResult(next);
    setFrame((current) => ({ ...defaultFrameForResult(next), id: current.id, originBodyId: current.originBodyId ?? next.scenario.encounterBodyId ?? next.scenario.centralBodyId }));
  };

  const reset = () => {
    const nextScenario = createScenario(scenarioId);
    const nextConfig = defaultConfigForScenario(nextScenario);
    const nextResult = runSimulation(nextScenario, nextConfig);
    setParams({});
    setCustomBodies([]);
    setBaseConfig(nextConfig);
    setResult(nextResult);
    setFrame(defaultFrameForResult(nextResult));
  };

  const changeScenario = (id: string) => {
    const nextScenario = createScenario(id, params);
    const nextConfig = { ...defaultConfigForScenario(nextScenario), method: baseConfig.method };
    const nextResult = runSimulation({ ...nextScenario, bodies: [...nextScenario.bodies, ...customBodies] }, nextConfig);
    setScenarioId(id);
    setBaseConfig(nextConfig);
    setResult(nextResult);
    setFrame(defaultFrameForResult(nextResult));
  };

  const applyWorkflow = (id: string, workflowParams: ScenarioParameterOverrides) => {
    const nextParams = { ...params, ...workflowParams };
    const nextScenario = createScenario(id, nextParams);
    const nextConfig = defaultConfigForScenario(nextScenario);
    const nextResult = runSimulation(nextScenario, nextConfig);
    setScenarioId(id);
    setParams(nextParams);
    setBaseConfig(nextConfig);
    setResult(nextResult);
    setFrame(defaultFrameForResult(nextResult));
    setActiveWorkspace("simulation");
  };

  return (
    <main className="app-shell v2-shell">
      <header className="topbar">
        <div>
          <h1>Gravitational Slingshot Mechanics Laboratory</h1>
          <p>{result.scenario.description}</p>
        </div>
        <div className="status-strip">
          <span>
            <Satellite size={17} />
            {result.scenario.spacecraft.name}
          </span>
          <span>
            <Gauge size={17} />
            {result.config.method.toUpperCase()}
          </span>
          <span>
            <Sigma size={17} />
            {result.samples.length.toLocaleString()} states
          </span>
          <HelpSystem />
        </div>
      </header>

      <nav className="workspace-tabs" aria-label="GSML workspaces">
        {workspaces.map((workspace) => {
          const Icon = workspace.icon;
          return (
            <button className={activeWorkspace === workspace.id ? "active" : ""} key={workspace.id} onClick={() => setActiveWorkspace(workspace.id)}>
              <Icon size={17} />
              {workspace.label}
            </button>
          );
        })}
      </nav>

      {activeWorkspace === "simulation" && (
        <section className="workspace-page simulation-workspace">
          <aside className="simulation-setup">
            <ControlPanel
              scenarioId={scenarioId}
              params={params}
              config={baseConfig}
              onScenarioChange={changeScenario}
              onParamsChange={setParams}
              onConfigChange={setBaseConfig}
              onRun={run}
              onReset={reset}
            />
            <WorkflowWizard onApply={applyWorkflow} />
            <FramePanel result={result} frame={frame} onFrameChange={setFrame} />
            <BodyEditor
              bodies={scenario.bodies.filter((body) => !body.id.startsWith("custom"))}
              customBodies={customBodies}
              onAddBody={(body) => setCustomBodies((current) => [...current, body])}
              onRemoveBody={(id) => setCustomBodies((current) => current.filter((body) => body.id !== id))}
            />
          </aside>
          <section className="simulation-main">
            <ThreeScene result={result} frame={frame} />
            <PlotsPanel result={result} frame={frame} monteCarlo={monteCarlo} optimization={optimization} />
          </section>
          <aside className="simulation-analysis">
            <AnalysisPanel result={result} frame={frame} monteCarlo={monteCarlo} />
          </aside>
        </section>
      )}

      {activeWorkspace === "monte-carlo" && (
        <section className="workspace-page two-column-workspace">
          <MonteCarloPanel scenarioId={scenarioId} result={monteCarlo} onResult={setMonteCarlo} />
          <section className="workspace-card">
            <div className="workspace-heading">
              <h2>Uncertainty Study Notes</h2>
              <p>Use this workspace to estimate how navigation and burn uncertainty affect mission outcomes.</p>
            </div>
            <div className="guidance-grid">
              <div>
                <strong>Recommended paper workflow</strong>
                <p>Run 1,000 trials for early screening, then 10,000 or more for reported confidence intervals. Export JSON and CSV from the Reports workspace.</p>
              </div>
              <div>
                <strong>Normal input ranges</strong>
                <p>Velocity sigma: 0.1-1%. Burn timing sigma: 10-120 s. Periapsis sigma: 1-50 km for early mission studies.</p>
              </div>
              <div>
                <strong>Report language</strong>
                <p>State the baseline scenario, randomized variables, assumed distributions, number of runs, success definition, and confidence interval.</p>
              </div>
            </div>
          </section>
        </section>
      )}

      {activeWorkspace === "validation" && (
        <section className="workspace-page two-column-workspace">
          <BenchmarkSuite onResults={setBenchmarks} />
          <section className="workspace-card">
            <div className="workspace-heading">
              <h2>Validation Protocol</h2>
              <p>Use these checks before citing GSML output in a paper, poster, or internal technical note.</p>
            </div>
            <ol className="protocol-list">
              <li>Set the benchmark integrator, time step, tolerance scale, and mission assumptions before running the suite.</li>
              <li>Run the benchmark suite and keep the generated validation report with your manuscript files.</li>
              <li>Repeat the one-orbit closure check with at least two integrators.</li>
              <li>Halve the validation time step and confirm the key benchmark errors decrease or remain stable.</li>
              <li>Include conservation-error plots in supplemental material when possible.</li>
              <li>Record every scenario input, validation setting, and uncertainty assumption.</li>
            </ol>
          </section>
        </section>
      )}

      {activeWorkspace === "research" && (
        <section className="workspace-page two-column-workspace">
          <OptimizationLab result={optimization} onResult={setOptimization} />
          <ResearchToolkit />
        </section>
      )}

      {activeWorkspace === "reports" && (
        <section className="workspace-page">
          <ReportStudio result={result} benchmarks={benchmarks} monteCarlo={monteCarlo} optimization={optimization} />
        </section>
      )}

      {activeWorkspace === "guide" && (
        <section className="workspace-page guide-workspace">
          <section className="workspace-card">
            <div className="workspace-heading">
              <h2>Embedded Researcher Guide</h2>
              <p>The full guide covers simulation setup, missions, equations, numerical methods, normal input values, uncertainty analysis, validation, and report generation.</p>
            </div>
            <div className="guide-actions">
              <a className="doc-download" href="/GSML_User_Guide.pdf" download>
                Download PDF
              </a>
              <a className="doc-download" href="/GSML_User_Guide.md" download>
                Download Markdown
              </a>
            </div>
            <div className="pdf-shell page-pdf">
              <object data="/GSML_User_Guide.pdf" type="application/pdf">
                <iframe title="GSML Researcher Guide" src="/GSML_User_Guide.pdf" />
              </object>
            </div>
          </section>
        </section>
      )}
    </main>
  );
}

export default App;
