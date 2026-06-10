# Gravitational Slingshot Mechanics Laboratory

Professional browser-based astrodynamics lab for gravitational assists, escape, orbital capture, N-body perturbations, Monte Carlo analysis, optimization, validation, and publication-ready reports.

## Requirements

- Node.js 20 or newer
- Java 17 or newer for the Java backend
- A modern browser with WebGL

## Install

```bash
npm install
```

## Development Run

```bash
npm run dev
```

Open `http://127.0.0.1:5173`.

## Production Build

```bash
npm run guide:pdf
npm run build
```

The built app is written to `dist/`. The embedded guide is written to `public/GSML_User_Guide.pdf`.

## Java Backend

Compile:

```bash
npm run backend:java:compile
```

Run:

```bash
npm run backend:java
```

Open `http://127.0.0.1:8787`.

The Java backend serves:

- API health and scenario metadata
- `dist/` frontend assets
- `public/GSML_User_Guide.pdf`
- `public/GSML_User_Guide.md`

## Node Backend Fallback

```bash
npm run backend
```

## Package for Sharing

```bash
npm run package:local
```

This creates `release/gsml-lab/` and, when `tar` is available, `release/gsml-lab.tar.gz`.

Recipients can run the packaged app with:

```bash
java -cp backend-java/out com.gsml.lab.GsmlServer
```

Then open `http://127.0.0.1:8787`.

## Documentation

- Full Markdown manual: `docs/GSML_User_Guide.md`
- Embedded PDF manual: `public/GSML_User_Guide.pdf`
- Architecture notes: `docs/ARCHITECTURE.md`
- Scenario notes: `docs/EXAMPLE_SCENARIOS.md`

## What Is Included

- React + TypeScript frontend
- Three.js mission visualization
- Plotly.js scientific plots
- Explicit reference frames: PCI, PCR, HCI, barycentric, custom
- Custom numerical integration: Euler, RK4, RK45, Velocity Verlet, Symplectic
- N-body Newtonian gravity
- Scheduled continuous and impulsive burns
- Tsiolkovsky rocket equation
- Escape, flyby, and capture scenarios
- Monte Carlo Web Worker
- Genetic, annealing, PSO, and differential evolution optimizers
- Benchmark validation suite
- PDF, LaTeX, CSV, JSON, Excel-compatible XML, and MATLAB exports
- Java backend for packaged use
- Node backend fallback
