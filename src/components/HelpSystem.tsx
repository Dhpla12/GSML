import { BookOpen, Download, FileText, Info, Search, X } from "lucide-react";
import { useMemo, useState } from "react";

const docs = [
  {
    title: "Getting Started",
    body: "Run a preset before editing anything. Change one variable at a time, rerun, and compare the plain-language summary with the Energy and Numerical Error tabs.",
    bullets: [
      "Use Earth Escape Trajectory for the first run.",
      "Use RK4 and a 60-180 s time step for initial learning.",
      "Open Numerical Error before trusting any result.",
      "Export only after benchmarks and conservation diagnostics look reasonable."
    ],
    equations: ["v_escape = sqrt(2 mu / r)", "v_circular = sqrt(mu / r)"],
    normalValues: ["LEO altitude: 160-2,000 km", "Burn duration: 300-900 s", "Chemical Isp: 250-460 s"],
    diagram: "assist"
  },
  {
    title: "Scenario Catalog",
    body: "GSML includes Earth escape, Voyager Jupiter assist, Cassini-style chained assist, Mars insertion, and lunar capture presets. Use them as starting laboratories, not fixed answers.",
    bullets: [
      "Earth Escape: circular speed, escape speed, delta-v, and SOI crossing.",
      "Voyager Jupiter: v-infinity, turning angle, B-plane targeting, and frame-dependent energy.",
      "Cassini VEJ: chained assists, timing sensitivity, and multi-body perturbations.",
      "Mars/Lunar Capture: insertion delta-v, final bound orbit, apoapsis, periapsis, and period."
    ],
    equations: ["epsilon = v^2/2 - mu/r", "Delta-v = Isp g0 ln(m0 / mf)"],
    normalValues: ["Mars capture periapsis: 250-400 km", "Jupiter flyby altitude: 0.7-5 million km"],
    diagram: "physics"
  },
  {
    title: "Numerical Methods Guide",
    body: "The integrator controls how the differential equations are stepped forward. The right choice depends on duration, close approaches, and accuracy needs.",
    bullets: [
      "Euler is for demonstration, not research conclusions.",
      "RK4 is the recommended default.",
      "RK45 is useful near close flybys because it estimates local error.",
      "Velocity Verlet and Symplectic methods are strong for long gravitational runs."
    ],
    equations: ["a_total = sum_i G M_i (r_i - r) / |r_i - r|^3"],
    normalValues: ["Time step: 10-300 s", "RK45 tolerance: 100-10,000 m"],
    diagram: "methods"
  },
  {
    title: "Physics and Reference Frames",
    body: "Velocity and energy are frame-dependent. A gravity assist usually conserves planet-relative speed but changes Sun-relative energy.",
    bullets: [
      "PCI: local orbit and hyperbolic excess speed.",
      "PCR: rotating planet-centered ground-track intuition.",
      "HCI: interplanetary energy gain and loss.",
      "Barycentric: conservation checks for multi-body systems."
    ],
    equations: ["r_PCI = r - r_planet", "v_HCI = v - v_sun", "R_b = sum(m_i r_i) / sum(m_i)"],
    normalValues: ["Switch PCI/HCI during flyby studies", "Use barycentric for conservation reviews"],
    diagram: "assist"
  },
  {
    title: "Validation Benchmarks",
    body: "Run benchmarks before citing GSML output. The Validation tab now lets you edit integrator, time step, tolerance scale, altitude assumptions, and report notes.",
    bullets: [
      "Earth escape and circular orbit check basic two-body equations.",
      "Hohmann transfer checks heliocentric vis-viva behavior.",
      "Voyager Jupiter checks hyperbolic turning angle.",
      "Mars capture checks insertion delta-v scale.",
      "One-orbit closure checks the selected integrator and time step."
    ],
    equations: ["v_escape = sqrt(2 mu / r)", "delta = 2 asin(1/e)", "v^2 = mu(2/r - 1/a)"],
    normalValues: ["Validation time step: 10-120 s", "Tolerance scale: 1.0", "LEO validation altitude: 300-600 km"],
    diagram: "methods"
  },
  {
    title: "Monte Carlo and Optimization",
    body: "Monte Carlo estimates robustness under uncertainty. Optimization searches for settings that improve an objective.",
    bullets: [
      "Use 100 runs only as a smoke test.",
      "Use 1,000-10,000 runs for meaningful uncertainty estimates.",
      "Compare optimizer algorithms instead of trusting a single run.",
      "Use convergence plots to detect stagnation."
    ],
    equations: ["confidence interval ~= central 95% outcome range"],
    normalValues: ["Velocity sigma: 0.1-1%", "Burn timing sigma: 10-120 s", "Optimizer population: 24-80"],
    diagram: "monte-carlo"
  }
];

export function HelpSystem() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<"quick" | "manual">("quick");
  const filtered = useMemo(
    () => docs.filter((doc) => `${doc.title} ${doc.body} ${doc.bullets.join(" ")}`.toLowerCase().includes(query.toLowerCase())),
    [query]
  );

  return (
    <>
      <button className="help-button" onClick={() => setOpen(true)} title="Open built-in documentation">
        <Info size={20} />
      </button>
      {open && (
        <div className="help-overlay" role="dialog" aria-label="GSML documentation">
          <div className="help-modal expanded-help">
            <div className="help-header">
              <div>
                <h2>GSML Documentation</h2>
                <p>Quick guides plus an embedded textbook-style researcher manual.</p>
              </div>
              <button className="icon-button" onClick={() => setOpen(false)} title="Close help">
                <X size={18} />
              </button>
            </div>
            <div className="help-mode-row">
              <div className="segmented">
                <button className={mode === "quick" ? "active" : ""} onClick={() => setMode("quick")}>
                  <BookOpen size={16} />
                  Quick Guide
                </button>
                <button className={mode === "manual" ? "active" : ""} onClick={() => setMode("manual")}>
                  <FileText size={16} />
                  PDF Manual
                </button>
              </div>
              <a className="doc-download" href="/GSML_User_Guide.pdf" download>
                <Download size={16} />
                PDF
              </a>
              <a className="doc-download" href="/GSML_User_Guide.md" download>
                <Download size={16} />
                Markdown
              </a>
            </div>
            {mode === "quick" ? (
              <>
                <label className="help-search">
                  <Search size={18} />
                  <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search gravity assist, normal values, RK4, confidence interval..." />
                </label>
                <div className="help-docs rich-help-docs">
                  {filtered.map((doc) => (
                    <article key={doc.title} className="help-article rich-help-article">
                      <div className={`doc-diagram ${doc.diagram}`}>
                        <span />
                        <span />
                        <span />
                      </div>
                      <div>
                        <h3>{doc.title}</h3>
                        <p>{doc.body}</p>
                        <div className="help-columns">
                          <div>
                            <strong>Use this when</strong>
                            <ul>
                              {doc.bullets.map((item) => (
                                <li key={item}>{item}</li>
                              ))}
                            </ul>
                          </div>
                          <div>
                            <strong>Equations</strong>
                            {doc.equations.map((equation) => (
                              <code key={equation}>{equation}</code>
                            ))}
                          </div>
                          <div>
                            <strong>Normal values</strong>
                            <ul>
                              {doc.normalValues.map((item) => (
                                <li key={item}>{item}</li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </>
            ) : (
              <div className="pdf-shell">
                <object data="/GSML_User_Guide.pdf" type="application/pdf">
                  <iframe title="GSML Researcher Guide" src="/GSML_User_Guide.pdf" />
                </object>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
