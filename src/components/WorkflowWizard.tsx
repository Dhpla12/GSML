import { WandSparkles } from "lucide-react";
import { useState } from "react";
import type { ScenarioParameterOverrides } from "../physics/scenarios";
import { CollapsibleSection } from "./CollapsibleSection";

interface WorkflowWizardProps {
  onApply: (scenarioId: string, params: ScenarioParameterOverrides) => void;
}

const workflows = [
  { id: "voyager-jupiter", label: "Create Gravity Assist Study", steps: ["Choose target planet", "Set periapsis altitude", "Run flyby", "Compare PCI and HCI energy"] },
  { id: "earth-escape", label: "Create Escape Study", steps: ["Select parking orbit", "Schedule burn", "Check SOI crossing", "Export trajectory"] },
  { id: "mars-insertion", label: "Create Capture Study", steps: ["Set arrival v-infinity", "Choose capture altitude", "Run insertion burn", "Review fuel margin"] },
  { id: "earth-escape", label: "Create Monte Carlo Experiment", steps: ["Pick baseline", "Set uncertainty", "Run 1,000+ trials", "Interpret confidence interval"] },
  { id: "cassini-vej", label: "Create Optimization Study", steps: ["Choose objective", "Pick algorithm", "Run search", "Export convergence"] }
];

export function WorkflowWizard({ onApply }: WorkflowWizardProps) {
  const [selected, setSelected] = useState(workflows[0]);
  const [step, setStep] = useState(0);
  return (
    <CollapsibleSection title="Guided Workflows" subtitle={selected.label} defaultOpen={false}>
      <label className="field">
        <span>Workflow</span>
        <select
          value={selected.label}
          onChange={(event) => {
            const next = workflows.find((workflow) => workflow.label === event.target.value) ?? workflows[0];
            setSelected(next);
            setStep(0);
          }}
        >
          {workflows.map((workflow) => (
            <option key={workflow.label}>{workflow.label}</option>
          ))}
        </select>
      </label>
      <div className="wizard-steps">
        {selected.steps.map((item, index) => (
          <div className={index === step ? "active" : index < step ? "done" : ""} key={item}>
            <span>{index + 1}</span>
            <p>{item}</p>
          </div>
        ))}
      </div>
      <div className="button-row">
        <button onClick={() => setStep(Math.max(0, step - 1))}>Back</button>
        <button onClick={() => setStep(Math.min(selected.steps.length - 1, step + 1))}>Next</button>
        <button className="primary" onClick={() => onApply(selected.id, { periapsisAltitude: 720_000, orbitAltitude: 420_000 })}>
          <WandSparkles size={16} />
          Apply
        </button>
      </div>
    </CollapsibleSection>
  );
}
