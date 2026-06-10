# Gravitational Slingshot Mechanics Laboratory Architecture

This project is a modular astrodynamics laboratory built around a physics-first core and a React interface.

## Runtime

- Frontend: React + TypeScript via Vite.
- Visualization: Three.js for real-time 3D body, trajectory, vector, and burn marker rendering.
- Plots: Plotly.js for scientific diagnostics, convergence traces, and Monte Carlo histograms.
- Backend: dependency-free Java HTTP service in `backend-java/src/main/java/com/gsml/lab/GsmlServer.java` for packaged runs, plus a lightweight Node.js fallback in `backend/server.mjs`.
- Heavy computation: Monte Carlo analysis runs in a Web Worker.

## Physics Core

- `src/physics/vector.ts`: typed 3D vector operations.
- `src/physics/orbitalMechanics.ts`: vis-viva, escape speed, rocket equation, SOI, flyby turning, B-plane, capture, orbital period, object shape metrics.
- `src/physics/frames.ts`: PCI, PCR, HCI, barycentric, and custom-frame transformations with displayed equations and frame-dependent energy comparison.
- `src/physics/trajectoryAnalysis.ts`: continuous hyperbolic excess speed, B-plane parameters, turning angle, Jacobi estimate, and orbital elements.
- `src/physics/integrators.ts`: Euler, RK4, adaptive Dormand-Prince RK45, Velocity Verlet, and kick-drift-kick symplectic integration.
- `src/physics/simulation.ts`: scenario propagation with Newtonian N-body gravity, scheduled burns, finite propellant consumption, diagnostics, conservation-error history, energy, angular momentum, and trails.
- `src/physics/monteCarlo.ts`: randomized analytic mission trials for 100 to 100,000 runs.
- `src/physics/optimization.ts`: Genetic Algorithm, Simulated Annealing, Particle Swarm Optimization, and Differential Evolution.
- `src/physics/benchmarks.ts`: one-click validation suite for escape velocity, circular orbit, Hohmann transfer, Voyager-style flyby, and Mars capture.
- `src/physics/reporting.ts`: publication export support for PDF, LaTeX, CSV, and JSON.

## User Interface

- Left sidebar: collapsible scenario setup, guided workflows, reference-frame controls, and custom body creation.
- Center region: largest-area Three.js simulation view.
- Right sidebar: plain-language and research analysis, Monte Carlo, optimization, benchmark validation, report generation, and research sweeps.
- Bottom panel: tabbed Plotly diagnostics for position, velocity, energy, orbital elements, numerical error, and Monte Carlo results.
- Permanent help system: searchable built-in documentation with animated diagrams and beginner-friendly explanations.
- Embedded 19-page PDF and Markdown researcher guide served from `public/GSML_User_Guide.pdf` and `public/GSML_User_Guide.md`.
- Research assistant layer: parameter tooltips describe meaning, units, typical values, and trajectory effects.
- Packaging path: `npm run package:local` builds the frontend, regenerates the PDF guide, compiles the Java backend when a JDK is present, and creates a distributable release folder/archive.

## Extension Points

The architecture keeps perturbation models separate from integration. Future models can be added as acceleration providers:

- general relativity corrections
- solar radiation pressure
- atmospheric drag
- J2 and higher gravity fields
- low-thrust ion propulsion
- CR3BP and restricted three-body frames
- halo orbit and weak stability boundary transfer libraries

## Data Flow

1. Scenario presets create body and spacecraft initial states.
2. UI controls mutate scenario parameters and integration config.
3. `runSimulation` produces time histories and diagnostics.
4. Three.js renders body trails and spacecraft trajectory.
5. Plotly renders scientific plots.
6. Monte Carlo worker and optimizer produce independent research outputs.
7. Export helpers serialize trajectory, velocity, acceleration, energy, fuel, and optimization data.

## Performance Strategy

- The main propagation loop stores compact vector samples and body trails with stride reduction for long integrations.
- Monte Carlo uses an analytic kernel in a Web Worker, with chunking for 100,000-run workloads.
- The render path scales trajectory geometry into a bounded scene, keeping WebGL stable across Earth orbit and outer-planet spans.
