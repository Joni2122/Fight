# SKYBOUND — Arcade Flight

Browserbasiertes 3D-Arcade-Flugspiel mit Three.js.

## Start
Repository mit GitHub Pages veröffentlichen (Settings → Pages → Deploy from a branch → main / root). Three.js wird über jsDelivr geladen; Internet ist erforderlich.

## Funktionen
- 3D-Jet mit vier auswählbaren Lackierungs-/Leistungsprofilen (Tasten 1–4)
- Arcade-Flugsteuerung mit Pitch, Roll, Gieren, Schub und einfacher Auftriebs-/Schwerkraftwirkung
- 10 Trainingsdrohnen, Trefferpunkte, Respawn und Punktestand
- Energiewaffe (Space) und gelenkte Arcade-Rakete (F)
- Fußmodus mit Ein-/Aussteigen (E) und einfacher Laufsteuerung
- Touch-Steuerung auf Mobilgeräten; Querformat empfohlen
- 50.000 Welt-Tile-Datensätze werden aus zehn JSONL-Dateien geladen und in nachladbare Gelände-Chunks umgewandelt; Biome und Höhenwerte färben/formen das Terrain.

## Steuerung
W/S oder Pfeile: Pitch / zu Fuß vor-zurück · A/D: Rollen / zu Fuß drehen · Q/E: Gieren (E schaltet am Boden/zu Fuß um) · Shift: Boost · Ctrl/Alt: Schubstufen · Space: Energiewaffe · F: Rakete · 1–4: Flugzeugprofil · Esc: Pause-Menü.

## Hinweise
Die Weltdaten decken den mitgelieferten Datensatzbereich ab; außerhalb davon erzeugt das Spiel einfaches Standardgelände. Das ist ein spielbarer Ausbau-Prototyp, kein vollwertiger Flugsimulator: Cockpit, detaillierte Flugzeugmodelle, Missionen, Audio, KI-Gegner und echte Multiplayer-Funktionen sind noch nicht enthalten. Kampf ist rein fiktionales Arcade-Gameplay gegen Trainingsdrohnen.


## Airframe damage and crash system

The current flight build includes a first-pass impact system:
- Terrain-height sampling from loaded world tile records.
- Hard-impact detection based on speed and vertical descent.
- Airframe condition display in the HUD.
- Impact damage, camera shake, debris and expanding smoke particles.
- Crash state with flight score/speed report and restart control.
- Soft landings at low speed are possible, while high-energy impacts end the flight.

The crash system is an arcade approximation, not a real-world aircraft damage model. It has not yet been validated across all browsers and devices.


## Additional aircraft visuals

- Animated afterburner exhaust flames when boost is active.
- Three visible landing-gear wheels and struts on the player jet.
- Crash debris and smoke are spawned as independent scene objects and cleaned up after their lifetime.


## Procedural city rendering and aircraft/building collisions

- City blocks are generated deterministically from the 50,000 world records' `cityDensity`, biome and elevation fields.
- Buildings have varied footprints, heights, roof details and glass facade bands.
- City chunks stream with terrain chunks and are removed outside the active area.
- Building AABBs are tested against the aircraft position; a high-speed impact triggers the aircraft crash sequence.
- Shared city materials are retained while streamed building geometry is disposed.

## PC rendering profile

The renderer now uses ACES filmic tone mapping, sRGB output, soft shadow maps and a higher adaptive device-pixel-ratio cap. This improves lighting and image presentation, but it is not photorealistic: the project still needs authored high-resolution textures, detailed aircraft/environment models, reflection probes and extensive performance testing to approach that level.


## Start on Windows

1. Download the repository as a ZIP and extract it.
2. Double-click `START-SKYBOUND-WINDOWS.bat`.
3. The launcher starts a local HTTP server and opens `http://localhost:8000` in the browser.
4. Keep the command window open while playing; press Ctrl+C there to stop the server.

Python 3 with the Windows `py` launcher is required. Opening `index.html` directly as a file is not recommended because the game loads its world data with fetch requests.


## World startup (current implementation)

The game no longer waits for the ten remote JSONL metadata files before becoming playable. It generates nearby terrain tiles and city chunks locally as soon as the JavaScript module starts, then streams further chunks while flying. The JSONL files in `data/` are metadata samples for the larger world dataset; they are not prebuilt 3D terrain or building models. If a browser-side JavaScript error occurs, the loading panel displays the error instead of remaining on the loading message.


## Flight and terrain performance update

- Pitch is inverted to the requested convention: W pitches the nose down, S pitches it up.
- The world loader now runs only after terrain constants are initialized.
- Terrain uses continuous multi-scale height functions rather than a flat tile-height grid.
- Terrain is streamed in a wider radius, with nearest chunks generated first; distant terrain chunks omit city meshes.
- City placement uses the same world coordinates as terrain tiles.
- Expensive real-time shadow maps are disabled and render pixel ratio is capped at 1.5 for lower GPU load.
- The 2D fallback is no longer loaded by the game page; the page stays on the 3D engine.


## Flight controls and scenery update

- Mouse pointer lock controls flight attitude after clicking the canvas; Escape releases the pointer.
- R/F change throttle, Shift boosts, and keyboard arrows/WASD remain as an alternative.
- On-foot mode has been removed. The airport runway is aligned to the local terrain height and the aircraft starts on the runway.
- Procedural city blocks use instanced meshes to reduce draw calls. Forests use instanced trees; roads, rail corridors, cars and occasional raised bridge structures are generated per chunk.
- Terrain includes broader mountain ridges, high-altitude snow coloring, valleys and water surfaces. Distant chunks use reduced mesh resolution.
- Other aircraft are non-hostile traffic/formation aircraft. This build does not implement realistic weapons or combat behavior.
