# Starship hero and carousel

Approved by the owner on 2026-12-23. Built locally; released only on their "ship it".

## Why
The hero is one masterwork, the black hole. The owner wants a second beside it: a Starship launch on
the left, the booster falling away near orbit, and the booster caught on the right. Highly
realistic, physically informed, and as light on the page as the first.

## What it does
- One continuous shot, about 46 s from liftoff to catch, then a short hold and a loop.
  Launch tower on the left of the frame, catch tower on the right.
- 33 engines up, hot staging, flip, 13-engine braking burn, fall, 13 then 3 engines, catch.
  The ship flies on to orbit.
- Grey at rest, colour while hovered, as the black hole is. Negative on the light theme.
- A two-slide carousel: swipe, trackpad, mouse drag, arrow keys, two small marks. Black hole first,
  unchanged. Starship's code loads only on the way to its slide; the slide out of view pauses.

## Physics (screen time is mapped onto a real mission clock)
Flight 5 and 7 timeline: staging T+2:40 at about 65 km, apogee 96 km at T+4:00, landing burn T+6:31,
catch T+6:55. V3 geometry: 72.3 m booster, 52.1 m ship, 9 m wide, 20/10/3 engines, three grid fins.
Cheats, both told to the owner: height is squeezed logarithmically, and the catch tower stands to
the right instead of being the launch tower.

Second pass, same day, at the owner's request: camera pulled back; air density, Mach, dynamic
pressure, heating, engine gimbal and fin angles worked out from the flight and shown; blue, not
sunset red; the Earth as a globe. A third cheat: from high up the Earth is drawn as from 5.5 times
the height, because from 65 km it is only haze seen edge on.

## Approaches
1. **Directed real-time 3D (chosen).** Camera follows, volumetric flame and smoke.
2. One fixed wide frame: rocket under 80 px tall, no detail.
3. Pre-rendered video: megabytes, cannot take the theme or hover colour.

## Limits
No new dependencies. No GPU or reduced motion: a still. No controls beyond the marks.

## Third pass, same day
At the owner's request Starship is the first slide, and its telemetry stands along the top of the
sky in Geist Pixel: mission clock and stage, altitude, speed, Mach, dynamic pressure, all from
`telemetry.ts` on the flight model. The black hole starts only when someone heads to it. The still
is now the opening frame on the pad, so the picture turns into the scene.
