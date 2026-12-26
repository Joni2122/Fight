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
