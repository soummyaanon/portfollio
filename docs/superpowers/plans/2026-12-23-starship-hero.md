# Starship hero plan

Spec: ../specs/2026-12-23-starship-hero-design.md. Executed inline. Not committed until asked.

1. `figures/starship/flight.ts` + `tests/starship-flight.test.ts`: mission clock and state of every
   body as a pure function of screen time. Tests: event times, continuity, catch position, clearance.
2. `vehicle.ts`, `towers.ts`: V3 geometry in metres.
3. `sky.ts`, `volume.ts`, `post.ts`: horizon and sea, ray-marched flame and smoke, bloom and tone.
4. `scene.ts`, `StarshipLaunch.tsx`: camera, lights, lifecycle (same shape as Endurance).
5. `document/HeroCarousel.tsx`: native scroll-snap; `AudioToggle` moves up out of `SignalPlate`.
6. Still for no-GPU and loading. Verify: tests, types, lint, build, frame times, Lighthouse without
   a GPU, phone width, reduced motion, light theme, keyboard.

Watch for: swiping before the code has loaded; leaving mid-launch and coming back; resize mid-flight;
the hole's cursor capture firing while its slide is away; vertical page scroll starting on the hero.
