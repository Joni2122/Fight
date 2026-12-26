# SKYBOUND — Arcade Flight

A browser-based 3D arcade flight prototype built with Three.js.

## Run it
Publish the repository with GitHub Pages (Settings → Pages → Deploy from a branch → main / root), then open the Pages URL. The Three.js module is loaded from jsDelivr, so an internet connection is required.

## Controls
- **W / S** or **Arrow Up / Down**: pitch up/down
- **A / D** or **Arrow Left / Right**: roll
- **Q / E**: yaw
- **Shift**: boost
- **Ctrl / Alt**: reduce/increase throttle
- **Space**: forward energy cannon
- **F**: lock the nearest target in front and launch a homing arcade missile
- **1–4**: select one of four aircraft paint/performance presets
- **Esc**: return to the menu

## Included
- Three.js 3D flight scene, follow camera, terrain, and procedural city blocks
- Four selectable aircraft presets
- Training drone targets with hit points, respawns, and score
- Energy cannon and homing arcade missile system
- 50,000 deterministic procedural world-tile records in ten JSONL data files under `data/`
- Responsive page layout and keyboard controls

## World tile data
The ten files `data/world-tiles-01.jsonl` through `data/world-tiles-10.jsonl` contain 5,000 records each (50,000 total). Each line is a separate JSON object with coordinates, seed, biome, elevation, roughness, water flag, city density, and a point-of-interest hint. These are procedural world metadata records, not 50,000 lines of hand-written gameplay code.

## Prototype limitations
This is an early prototype, not a finished AAA simulator. The world data is not yet streamed into a full geometry-clipmap terrain system. Walking mode, detailed cockpit instruments, proper mobile touch flight controls, sound, richer missions, and extensive aircraft models still need implementation and testing. Combat is fictional arcade gameplay against training drones.
