# GSML Researcher Guide

Version: 2.2  
Audience: first-year undergraduate researchers, mission-design students, and early-stage astrodynamics projects

This guide is written so a new user can run a simulation, understand the numbers, choose reasonable inputs, and export a defensible research report without already knowing professional trajectory tools.

<!-- pagebreak -->

## What GSML Is For

The Gravitational Slingshot Mechanics Laboratory (GSML) is a browser-based research environment for studying spacecraft motion under gravity and thrust. It is not a game physics sandbox. It is organized around astrodynamics questions:

- How much speed does a spacecraft need to escape a planet?
- How does a flyby change heliocentric energy?
- How much delta-v is required to capture into orbit?
- How sensitive is a mission to timing, velocity, mass, and position uncertainty?
- Which numerical integrator is accurate enough for a given study?

GSML uses SI units internally:

- Distance: meters
- Time: seconds
- Mass: kilograms
- Velocity: meters per second
- Acceleration: meters per second squared
- Energy: joules per kilogram for specific energy

The application is organized as workspace tabs. This keeps the screen from becoming crowded while still making research workflows available:

- Simulation: setup, 3D view, frame controls, and live plots
- Monte Carlo: uncertainty experiments and histograms
- Validation: editable benchmark tests and validation reports
- Research: optimization and parameter-sweep tools
- Reports: publication-oriented exports
- Guide: this embedded manual

Inside the Simulation workspace, the screen is split into four regions:

- Left sidebar: scenario setup, spacecraft, bodies, burns, frames
- Center: 3D simulation
- Right sidebar: analysis and research tools
- Bottom: graphs and diagnostics

Start with a preset scenario. Modify one variable at a time. Run the simulation. Then compare the plain-language summary with the research metrics.

<!-- pagebreak -->

## Running Your First Simulation

1. Choose a scenario from the left sidebar.
2. Keep the default integrator as RK4 for the first run.
3. Press Run propagation.
4. Look at the center 3D view to understand the trajectory shape.
5. Read the plain-language explanation in the right sidebar.
6. Open the Energy tab in the bottom graph panel.
7. Open the Numerical Error tab before trusting the result.

Suggested first scenario:

- Scenario: Earth Escape Trajectory
- Orbit altitude: 400 to 500 km
- Burn timing: 600 to 2,000 s
- Burn duration: 300 to 900 s
- Specific impulse: 320 to 460 s
- Time step: 60 to 180 s

For learning, keep the time step around 120 s. For higher quality, reduce it to 30 to 60 s and compare energy drift.

Good research habit:

Run the same scenario twice. First use RK4. Then use Velocity Verlet or Adaptive RK45. If the qualitative result changes strongly, the time step or setup is not yet trustworthy.

<!-- pagebreak -->

## Common Inputs and Normal Values

Use these normal ranges as starting points.

### Orbit and flyby geometry

| Field | Normal range | Notes |
| --- | ---: | --- |
| Orbit altitude | 160 to 2,000 km for LEO | Below 160 km atmospheric drag is severe. |
| Lunar orbit altitude | 50 to 300 km | Low lunar orbits are sensitive to mascons in real missions. |
| Mars periapsis altitude | 250 to 400 km | Typical for insertion or aerobraking studies. |
| Jupiter flyby altitude | 700,000 to 5,000,000 km | Lower flybys turn more but raise radiation and safety issues. |
| Inclination | 0 to 180 deg | 0 deg equatorial, 90 deg polar. |

### Propulsion

| Field | Normal range | Notes |
| --- | ---: | --- |
| Chemical thrust | 1,000 to 1,000,000 N | Small probes use less; launch stages use far more. |
| Specific impulse | 250 to 460 s | Chemical propulsion. |
| Electric specific impulse | 1,000 to 5,000 s | Low thrust, long duration. |
| Burn duration | 10 to 1,500 s | Long burns are not impulsive. |

### Numerical settings

| Field | Normal range | Notes |
| --- | ---: | --- |
| Time step | 10 to 300 s | Smaller near close approaches. |
| RK45 tolerance | 100 to 10,000 m | Lower means slower but more accurate. |
| Monte Carlo runs | 1,000 to 10,000 | 100 is only a quick smoke test. |

### Validation settings

| Field | Normal range | Notes |
| --- | ---: | --- |
| Validation time step | 10 to 120 s for Earth-orbit closure | Halve it and confirm errors improve before publishing. |
| Tolerance scale | 1.0 for normal validation | Larger values are useful only for rough exploratory runs. |
| LEO validation altitude | 300 to 600 km | 400 km is a common teaching/reference value. |
| Hohmann target orbit | 1.524 AU for Mars | Use other values for custom transfer checks. |
| Jupiter flyby altitude | 700,000 to 5,000,000 km | Lower gives stronger turning but more environmental risk. |
| Mars periapsis altitude | 250 to 400 km | Lower may reduce delta-v but can enter atmosphere. |

<!-- pagebreak -->

## Workspace Map and Study Flow

Think of GSML as a laboratory notebook with instruments.

### Simulation workspace

Use this tab when defining a physical case. It contains scenario selection, spacecraft parameters, custom bodies, reference frames, the 3D view, and scientific plots. A normal workflow is:

1. Select a scenario.
2. Adjust only one or two inputs.
3. Run propagation.
4. Inspect the 3D view.
5. Read the plain-language explanation.
6. Open Energy and Numerical Error plots.
7. Export only after the result is stable.

### Monte Carlo workspace

Use this tab when the question includes uncertainty. For example, "What happens if periapsis targeting is uncertain by 10 km?" or "How often does capture succeed if burn timing is off by 60 s?" Monte Carlo outputs should be reported with the number of runs, assumed distributions, and confidence intervals.

### Validation workspace

Use this tab before citing results. The benchmark settings are editable, so a validation report can document the exact integrator, time step, tolerances, orbit altitude, flyby altitude, and capture periapsis used for the test.

### Research workspace

Use this tab for optimization and parameter sweeps. It is where you search, compare, and rank alternatives rather than only simulating one trajectory.

### Reports workspace

Use this tab when moving from exploration to writing. Reports include figures-ready data, validation tables, method descriptions, statistical summaries, and export formats useful for papers and appendices.

<!-- pagebreak -->

## Scenario Catalog

GSML includes preset scenarios that cover the main mission families in orbital mechanics. They are starting points, not immutable truth. A researcher should change assumptions, rerun, validate, and document the final configuration.

| Scenario | Mission type | Main body | What it teaches | Primary outputs |
| --- | --- | --- | --- | --- |
| Earth Escape Trajectory | Escape | Earth | Leaving a parking orbit with finite thrust | orbital speed, escape speed, delta-v, SOI crossing, heliocentric energy |
| Voyager Jupiter Assist | Gravity assist | Jupiter | Planet-relative turning versus Sun-relative energy change | v-infinity, turning angle, B-plane values, flyby efficiency |
| Cassini Venus-Earth-Jupiter Assists | Multi-assist tour | Venus, Earth, Jupiter | Chained flybys and multi-body perturbations | energy gain sequence, timing sensitivity, optimizer behavior |
| Mars Orbital Insertion | Capture | Mars | Propulsive capture from hyperbolic approach | capture delta-v, periapsis, apoapsis, period, fuel margin |
| Lunar Capture Mission | Capture | Moon | Low-energy arrival and insertion near a moon | perilune, insertion burn, final bound orbit, perturbation sensitivity |

How to choose:

- Use Earth Escape when learning the relationship between circular velocity, escape velocity, and rocket delta-v.
- Use Voyager Jupiter Assist when studying frame-dependent energy gain.
- Use Cassini VEJ when testing chained-assist hypotheses or optimization algorithms.
- Use Mars Orbital Insertion when estimating capture burns and orbit shape.
- Use Lunar Capture when exploring weaker gravity, shorter length scales, and sensitivity to approach geometry.

<!-- pagebreak -->

## Gravitational Assist in Plain Language

A gravitational assist is a flyby that changes a spacecraft's direction and, in the Sun-centered frame, may change its speed and orbital energy.

The key idea:

- In the planet-centered inertial frame, the spacecraft approaches and leaves with nearly the same speed if no thrust is used.
- In the heliocentric inertial frame, the planet is moving. Redirecting the spacecraft's velocity relative to the moving planet can increase or decrease heliocentric speed.

That is why GSML includes frame switching. A flyby can look like a simple direction change in PCI, but an energy gain in HCI.

Important outputs:

- Incoming v-infinity: speed relative to the planet far before encounter
- Turning angle: how much the trajectory is redirected
- B-plane coordinates: targeting coordinates for the incoming hyperbola
- Energy change: heliocentric energy gained or lost
- Flyby efficiency: how effectively the encounter converted geometry into useful energy change

Lower periapsis generally increases turning angle. But in real mission design, low periapsis may violate atmosphere, terrain, radiation, ring, or navigation constraints.

<!-- pagebreak -->

## Escape, Capture, and Sphere of Influence

Escape means the spacecraft has enough energy to leave the local planet-centered region.

Escape velocity:

```text
v_escape = sqrt(2 mu / r)
```

where:

- mu = G M
- G is the gravitational constant
- M is the planet mass
- r is distance from the planet center

Circular orbital velocity:

```text
v_circular = sqrt(mu / r)
```

The minimum impulsive delta-v from a circular orbit to barely escape is:

```text
Delta-v_escape = v_escape - v_circular
```

Capture is the opposite process. The spacecraft arrives with positive hyperbolic energy and must lose enough velocity to become bound.

Sphere of influence is an approximate boundary where one body's gravity becomes the main design influence:

```text
r_SOI = a (m / M)^(2/5)
```

where a is orbital distance from the central body, m is the planet mass, and M is the central mass.

<!-- pagebreak -->

## Reference Frames

GSML supports several frames because frame choice changes the interpretation of velocity and energy.

### Planet-Centered Inertial (PCI)

Origin: selected planet  
Axes: non-rotating  
Use for: local orbit, capture, escape, hyperbolic excess speed

```text
r_PCI = r - r_planet
v_PCI = v - v_planet
```

### Planet-Centered Rotating (PCR)

Origin: selected planet  
Axes: rotate with planet  
Use for: ground tracks, launch-site intuition, rotating-frame visualization

```text
r_PCR = Rz(-omega t) (r - r_planet)
v_PCR = Rz(-omega t) (v - v_planet - omega x r_PCI)
```

### Heliocentric Inertial (HCI)

Origin: Sun  
Axes: non-rotating  
Use for: interplanetary energy, gravity-assist gain/loss

```text
r_HCI = r - r_sun
v_HCI = v - v_sun
```

### Barycentric

Origin: system center of mass  
Use for: multi-body conservation checks

```text
R_b = sum(m_i r_i) / sum(m_i)
```

<!-- pagebreak -->

## Newtonian Gravity and N-Body Motion

GSML uses Newtonian gravitation:

```text
F = G m1 m2 / r^2
```

For acceleration of a spacecraft due to one body:

```text
a = G M (r_body - r_spacecraft) / |r_body - r_spacecraft|^3
```

For N-body simulation, accelerations are summed:

```text
a_total = sum_i G M_i (r_i - r) / |r_i - r|^3
```

Why this matters:

- A planet-only model may be good for short local motion.
- A Sun-planet model is better for escape and heliocentric transfer.
- Moons perturb flybys and capture trajectories.
- Long-duration studies should include relevant large bodies.

Research caution:

Newtonian point-mass gravity is a strong first model, but real mission design may require atmospheric drag, J2, solar radiation pressure, non-spherical gravity, ephemerides, and navigation covariance.

<!-- pagebreak -->

## Orbital Energy and Angular Momentum

Specific orbital energy is energy per unit spacecraft mass:

```text
epsilon = v^2 / 2 - mu / r
```

Interpretation:

- epsilon < 0: bound orbit
- epsilon = 0: parabolic escape boundary
- epsilon > 0: hyperbolic escape or arrival

Angular momentum per unit mass:

```text
h = r x v
```

The magnitude of h controls orbit shape and periapsis distance.

Vis-viva equation:

```text
v^2 = mu (2/r - 1/a)
```

where a is semi-major axis.

For elliptical orbits, a is positive. For hyperbolic trajectories, a is negative.

In GSML:

- The Energy plot shows specific energy and cumulative delta-v.
- The Orbital Elements plot shows semi-major axis, eccentricity, and inclination over time.
- The Numerical Error plot shows conservation drift.

<!-- pagebreak -->

## Hyperbolic Flyby and B-Plane Targeting

For a flyby, the incoming hyperbolic excess speed is:

```text
v_infinity = sqrt(v^2 - 2 mu / r)
```

The turning angle is estimated from hyperbolic eccentricity:

```text
e = 1 + r_p v_infinity^2 / mu
delta = 2 asin(1/e)
```

where r_p is periapsis radius.

B-plane targeting describes where the incoming asymptote pierces a plane normal to the incoming velocity.

Common B-plane values:

- B.T: target-plane coordinate along the T axis
- B.R: target-plane coordinate along the R axis
- |B|: miss-distance magnitude in the B-plane

Typical use:

- Adjust B.T and B.R to target a desired periapsis and outgoing direction.
- Use Monte Carlo to estimate how navigation uncertainty spreads B-plane arrival.
- Compare HCI energy change with PCI speed conservation.

<!-- pagebreak -->

## Rocket Equation and Burns

The Tsiolkovsky rocket equation relates delta-v to mass ratio:

```text
Delta-v = Isp g0 ln(m0 / mf)
```

where:

- Isp is specific impulse in seconds
- g0 = 9.80665 m/s^2
- m0 is initial mass
- mf is final mass

Impulsive burn:

- Assumes velocity changes instantly.
- Useful for clean mission-design estimates.

Continuous burn:

- Applies thrust over time.
- More realistic for finite burn duration.
- Can change direction as the spacecraft moves.

Recommended starting values:

- Earth escape chemical burn: 300 to 900 s, 300 to 460 s Isp
- Mars orbit insertion: 400 to 1,200 s, 300 to 450 s Isp
- Small probe correction maneuver: 5 to 120 s, low thrust

Use the delta-v plot to confirm that the burn occurred when expected.

<!-- pagebreak -->

## Numerical Integrators

Numerical integration advances the spacecraft state from time t to time t + Delta t. The state is:

```text
y = [x, y, z, vx, vy, vz]
```

The differential equation being solved is:

```text
dr/dt = v
dv/dt = a(r, t)
```

For gravitational motion, a(r, t) is computed from the bodies in the system. For powered flight, thrust acceleration is added. The exact solution is usually not available for a full N-body mission, so GSML approximates the solution in many small steps.

The time step matters because each step assumes the force field can be approximated over that interval. Near periapsis or close flyby, acceleration changes rapidly, so smaller steps are needed.

<!-- pagebreak -->

## Euler Integrator

Euler is the simplest possible method. It estimates the new state using only the current derivative:

```text
r_(n+1) = r_n + v_n Delta t
v_(n+1) = v_n + a_n Delta t
```

Advantages:

- Very fast
- Easy to understand
- Useful for demonstrating why numerical error matters

Disadvantages:

- First-order accuracy
- Energy drift grows quickly
- Circular orbits may spiral inward or outward
- Not recommended for research conclusions

Use Euler only as a teaching comparison. If Euler and RK4 give very different trajectories, trust RK4 or reduce the time step and investigate.

Typical GSML use:

- Demonstration of numerical instability
- Classroom comparison with RK4 or Verlet
- Quick smoke test, not final analysis

<!-- pagebreak -->

## RK4 Integrator

Fourth-order Runge-Kutta evaluates the derivative four times:

```text
k1 = f(y_n, t_n)
k2 = f(y_n + k1 Delta t/2, t_n + Delta t/2)
k3 = f(y_n + k2 Delta t/2, t_n + Delta t/2)
k4 = f(y_n + k3 Delta t, t_n + Delta t)

y_(n+1) = y_n + Delta t (k1 + 2k2 + 2k3 + k4) / 6
```

Why it works well:

- It samples the beginning, middle, and end of the step.
- Errors are much smaller than Euler for the same time step.
- It is predictable and easy to compare across runs.

Limitations:

- Fixed time step unless the user changes it.
- Not symplectic, so long-term energy behavior can drift.
- Close approaches still require smaller steps.

Recommended use:

- First serious run of most studies
- Escape simulations
- Moderate-length flyby and capture scenarios
- Validation comparisons against other methods

Suggested starting time steps:

- Low Earth orbit: 30 to 120 s
- Mars capture near periapsis: 10 to 120 s
- Broad interplanetary tour: 1,000 to 10,000 s, with caution near encounter

<!-- pagebreak -->

## Adaptive RK45 Integrator

Adaptive RK45 uses two related Runge-Kutta estimates, one fourth-order and one fifth-order. Their difference estimates local error:

```text
error ~= |y_5th - y_4th|
```

If the error is too large, the method takes smaller internal substeps. If the error is small, it can accept larger internal substeps.

Advantages:

- Better near close flybys and capture periapsis
- Gives a local error estimate
- Good for trajectories where acceleration changes unevenly

Disadvantages:

- More computationally expensive
- A loose tolerance can hide poor accuracy
- A very tight tolerance can make simulations slow
- Adaptive methods can be harder to reproduce exactly across implementations

Typical tolerance values:

- 10,000 m: rough interplanetary exploration
- 1,000 m: normal educational/research run
- 100 m: stricter flyby/capture check
- Below 10 m: use only if runtime is acceptable and the model assumptions justify it

Use RK45 when:

- Closest approach is important
- B-plane targeting is being studied
- Capture periapsis altitude is small
- RK4 and Verlet disagree at reasonable time steps

<!-- pagebreak -->

## Velocity Verlet and Symplectic Methods

Velocity Verlet updates position using current velocity and acceleration, then updates velocity using both old and new acceleration:

```text
r_(n+1) = r_n + v_n Delta t + 0.5 a_n Delta t^2
v_(n+1) = v_n + 0.5 (a_n + a_(n+1)) Delta t
```

It is popular in gravitational dynamics because it often behaves well for conservative systems.

Symplectic methods are designed for Hamiltonian systems such as gravity-dominated orbital motion. GSML uses a kick-drift-kick style update:

```text
v_half = v_n + a_n Delta t/2
r_(n+1) = r_n + v_half Delta t
v_(n+1) = v_half + a_(n+1) Delta t/2
```

Why this matters:

- In long orbital simulations, exact energy may oscillate but usually does not drift catastrophically.
- The qualitative shape of an orbit may remain trustworthy longer than with non-symplectic fixed-step methods.

Limitations:

- Symplectic behavior is strongest for conservative gravity-only motion.
- Thrust, drag, or other non-conservative forces reduce the advantage.
- A method can conserve structure and still be inaccurate if the time step is too large.

Use Verlet or symplectic methods when:

- Studying long-duration N-body perturbations
- Comparing energy conservation
- Modeling planet-moon systems without heavy thrust
- Testing whether RK4 long-run drift is affecting conclusions

<!-- pagebreak -->

## Choosing a Numerical Method

| Study type | Recommended first method | Cross-check method | Notes |
| --- | --- | --- | --- |
| First learning run | RK4 | Verlet | Keep time step moderate and inspect energy. |
| Earth escape | RK4 | RK45 | Reduce step around burn and SOI crossing. |
| Jupiter flyby | RK45 | RK4 with smaller step | Check B-plane and turning angle stability. |
| Mars capture | RK45 | RK4 | Periapsis timing and burn duration matter. |
| Lunar capture | RK4 | Verlet or RK45 | Lunar cases are sensitive to geometry. |
| Long N-body system | Symplectic | Verlet | Watch long-term energy and angular momentum. |
| Demonstrating error | Euler | RK4 | Euler should not be used for final numbers. |

Publication rule:

Do not publish a single run without a convergence check. At minimum, rerun with half the time step and one alternate integrator. If the main conclusion changes, the original run was not resolved enough.

<!-- pagebreak -->

## Numerical Accuracy Diagnostics

GSML displays:

- Energy conservation error
- Momentum conservation error
- Angular momentum conservation error
- Local integrator error estimate

These errors should be interpreted as warnings, not absolute truth. Low numerical error means the numerical method is behaving consistently for the modeled equations. It does not prove the physical model includes every real-world force.

Rules of thumb:

- Error below 0.1%: usually acceptable for exploratory work.
- Error from 0.1% to 0.5%: inspect plots and rerun with smaller time step.
- Error above 0.5%: do not use for conclusions without refinement.
- Close flybys need smaller time steps.
- Long integrations benefit from symplectic or Verlet methods.

Validation workflow:

1. Run baseline with RK4.
2. Reduce time step by half.
3. Compare key outputs.
4. Switch integrator.
5. Check benchmark section.
6. Export a report only after outputs are stable.

<!-- pagebreak -->

## Mission Template: Earth Escape

Purpose: study leaving a parking orbit around Earth.

Recommended setup:

- Scenario: Earth Escape Trajectory
- Orbit altitude: 300 to 600 km
- Inclination: 0 to 60 deg for simple studies
- Burn direction: prograde
- Burn duration: 300 to 900 s
- Time step: 30 to 120 s

Expected outputs:

- Orbital velocity around 7.6 to 7.8 km/s for low Earth orbit
- Escape velocity around 10.8 to 11.0 km/s at low orbit altitude
- Delta-v to escape from LEO around 3.1 to 3.3 km/s for ideal impulsive escape

Questions to ask:

- Did the burn occur near the intended orbital point?
- Did the spacecraft cross the sphere of influence?
- How much hyperbolic excess speed remains?
- Does the heliocentric trajectory make sense after escape?

<!-- pagebreak -->

## Mission Template: Gravity Assist

Purpose: study energy exchange during a planetary flyby.

Recommended setup:

- Scenario: Voyager Jupiter Assist
- Frame: compare PCI and HCI
- Periapsis altitude: 0.7 to 5 million km for Jupiter examples
- Time step: 1,000 to 10,000 s for broad tours; smaller near encounter
- Integrator: RK45 or RK4 for first pass

Expected behavior:

- PCI speed should be similar before and after an unpowered flyby.
- HCI speed may increase or decrease.
- Turning angle grows as periapsis decreases.
- B-plane values define targeting geometry.

Research note:

Gravity assist does not create energy from nowhere. The spacecraft exchanges orbital energy and angular momentum with the planet. The planet's change is tiny because its mass is enormous.

<!-- pagebreak -->

## Mission Template: Capture

Purpose: study insertion from hyperbolic arrival into bound orbit.

Recommended setup:

- Scenario: Mars Orbital Insertion or Lunar Capture Mission
- Periapsis altitude: 100 to 400 km for Mars; 50 to 200 km for Moon
- Burn direction: retrograde
- Burn duration: 300 to 1,200 s
- Integrator: RK45 for close periapsis analysis

Expected outputs:

- Required capture delta-v
- Capture apoapsis
- Capture periapsis
- Orbital period
- Fuel margin

Interpretation:

If final specific energy is negative relative to the target body, the spacecraft is bound. If it remains positive, the spacecraft is still escaping unless additional burns or aerobraking are applied.

<!-- pagebreak -->

## Monte Carlo Analysis

Monte Carlo simulation repeats a scenario with randomized uncertainty.

Examples of uncertainty:

- Periapsis targeting error
- Velocity magnitude error
- Approach angle error
- Thrust variation
- Burn timing error
- Planet position uncertainty

Recommended runs:

- 100: interface smoke test
- 1,000: early estimate
- 10,000: stronger study
- 100,000: expensive but useful for rare events

Outputs:

- Mean outcome
- Standard deviation
- Confidence interval
- Success probability
- Sensitivity ranking
- Histogram

Plain-language interpretation:

If success probability is 82%, then about 82 out of every 100 missions with similar uncertainties would be expected to meet the criterion.

<!-- pagebreak -->

## Optimization Studies

Optimization searches for input values that improve an objective.

Objectives in GSML:

- Maximize energy gain
- Minimize fuel usage
- Minimize flight time
- Maximize capture probability
- Maximize flyby efficiency

Algorithms:

- Genetic Algorithm: evolves candidate solutions by selection and mutation.
- Simulated Annealing: explores widely early, then narrows.
- Particle Swarm Optimization: moves candidates toward good solutions.
- Differential Evolution: combines candidates using vector differences.

Recommended starting values:

- Iterations: 50 to 150
- Population: 24 to 80
- Planet: start with Jupiter for flyby energy studies

Do not trust one optimizer run blindly. Run multiple algorithms and compare convergence plots.

<!-- pagebreak -->

## Benchmarks, Reports, and Packaging

The Benchmark Validation panel compares expected values with simulated or analytic results. It is not a replacement for peer review or high-fidelity mission software, but it is an important sanity check before using GSML output in a paper, poster, or technical note.

Included benchmarks:

- Earth Escape Velocity
- Circular Earth Orbit Speed
- Hohmann Transfer Injection
- Voyager Jupiter Assist
- Mars Orbital Capture
- One-Orbit Radius Closure

### Editable validation settings

The Validation workspace lets you set:

- Integrator used for the numerical closure test
- Validation time step
- Adaptive RK45 tolerance
- Tolerance scale
- LEO altitude
- Hohmann target orbit in AU
- Jupiter flyby altitude
- Mars periapsis altitude
- Whether to include the one-orbit closure benchmark
- Report notes

These settings are written into the exported validation report. This matters because a validation result is only meaningful if another researcher can reproduce the assumptions.

<!-- pagebreak -->

## Benchmark Tests Explained

### Earth Escape Velocity

Equation:

```text
v_escape = sqrt(2 mu / r)
```

What it checks:

- Correct use of gravitational parameter mu = GM
- Correct distance from planet center
- Correct unit scale

Why it matters:

Escape studies are meaningless if the simulator cannot reproduce the most basic two-body escape speed. This benchmark is a first-order unit and equation check.

### Circular Earth Orbit Speed

Equation:

```text
v_circular = sqrt(mu / r)
```

What it checks:

- Orbit altitude input
- Conversion from altitude to planet-centered radius
- Expected low Earth orbit speed

Why it matters:

Most escape and insertion studies start from or end in a near-circular orbit. If circular speed is wrong, delta-v estimates will also be wrong.

<!-- pagebreak -->

## Transfer and Flyby Benchmarks

### Hohmann Transfer Injection

Equation:

```text
v_transfer = sqrt(mu_sun (2/r1 - 1/a_transfer))
Delta-v1 = v_transfer - sqrt(mu_sun / r1)
```

where:

```text
a_transfer = (r1 + r2) / 2
```

What it checks:

- Vis-viva equation
- Heliocentric transfer logic
- Target orbit radius in AU

Why it matters:

Hohmann transfer is the canonical first estimate for interplanetary transfer energy. It gives a useful baseline before considering gravity assists, launch windows, finite burns, and perturbations.

### Voyager Jupiter Assist

Equation:

```text
e = 1 + r_p v_infinity^2 / mu
delta = 2 asin(1/e)
```

What it checks:

- Hyperbolic turning angle
- Jupiter periapsis altitude
- Planet-relative v-infinity

Why it matters:

Gravity assist conclusions depend strongly on turning angle. A small error in periapsis or v-infinity can change the outgoing heliocentric trajectory.

<!-- pagebreak -->

## Capture and Numerical Closure Benchmarks

### Mars Orbital Capture

Equation:

```text
v_periapsis_hyperbola = sqrt(v_infinity^2 + 2 mu / r_p)
v_periapsis_capture = sqrt(mu (2/r_p - 1/a_capture))
Delta-v_capture = v_periapsis_hyperbola - v_periapsis_capture
```

What it checks:

- Hyperbolic arrival energy
- Capture orbit geometry
- Retrograde insertion delta-v scale

Why it matters:

Capture studies often drive spacecraft fuel budgets. A capture delta-v error can change whether a mission appears feasible.

### One-Orbit Radius Closure

The simulator propagates a circular low Earth orbit for approximately one orbital period using the selected integrator and time step. At the end, the planet-centered radius should remain close to the initial radius.

What it checks:

- Integrator behavior
- Step-size sensitivity
- Basic orbit stability

Why it matters:

This benchmark connects validation directly to numerical settings. If Euler fails while RK4 passes, that is not a bug; it is a demonstration of why integrator selection matters.

Interpreting results:

- Pass: benchmark error is within tolerance for the selected assumptions.
- Check: inspect settings, reduce step size, and rerun.
- Repeated failure: do not cite the result until the cause is understood.

<!-- pagebreak -->

## Publication Reports

Publication exports:

- PDF: quick research summary
- LaTeX: manuscript-ready text and tables
- CSV: trajectory samples
- JSON: complete structured data
- Validation report: benchmark settings, pass/fail table, and explanatory notes

A good paper-oriented export should include:

- Scenario name and date of software version
- Reference frame used for reported energy and velocity
- Integrator, time step, and tolerance
- Body model and custom bodies
- Spacecraft mass, dry mass, fuel mass, thrust, and Isp
- Burn schedule
- Monte Carlo uncertainty assumptions, if used
- Optimization algorithm and objective, if used
- Validation benchmark table
- Conservation-error plots or numerical diagnostics

When writing a methods section, avoid saying only "we simulated the trajectory." A reproducible methods sentence is more like:

"The trajectory was propagated in GSML using Newtonian N-body gravity, RK4 integration with a 60 s time step, an Earth-centered inertial frame for local orbital quantities, and a heliocentric inertial frame for post-escape energy. Validation benchmarks were run with the same integrator and a one-orbit closure test."

<!-- pagebreak -->

## Packaging and Sharing

Packaging checklist for sharing:

1. Run `npm run build`.
2. Run the backend with Java or Node.
3. Send the project folder or packaged archive.
4. Include `README.md`, `docs/GSML_User_Guide.md`, and `public/GSML_User_Guide.pdf`.
5. Tell users to install Node.js 20+ and Java 17+ if using the Java backend.

For classroom use, distribute a zip after building. For research use, commit the exact version used for exported figures and reports.
