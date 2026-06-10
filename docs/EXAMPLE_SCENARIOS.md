# Example Scenarios

## Voyager Jupiter Assist

Mode: gravitational assist.

Computes incoming excess velocity, B-plane geometry, turning angle, heliocentric energy change, angular momentum change, and flyby efficiency near Jupiter.

## Cassini Venus-Earth-Jupiter Assists

Mode: gravitational assist chain.

Loads Venus, Earth, Jupiter, Saturn, and the Sun as perturbing bodies for a tour-style sandbox. The current implementation models the first Venus encounter and supports future chained targeting.

## Earth Escape Trajectory

Mode: escape from planetary orbit.

Starts in low Earth orbit, applies a finite prograde burn, includes Moon and Sun perturbations, and reports circular velocity, escape velocity, hyperbolic excess velocity, delta-v, energy transfer, and sphere-of-influence crossing.

## Mars Orbital Insertion

Mode: orbital capture.

Approaches Mars on a hyperbolic arrival and applies a retrograde insertion burn. The lab reports required capture delta-v, periapsis, apoapsis, final orbit period, and propellant feasibility.

## Lunar Capture Mission

Mode: orbital capture.

Uses the Earth-Moon-Sun system for a lunar approach with a perilune insertion burn, useful for comparing propulsive capture and ballistic-capture-like approach geometry.
