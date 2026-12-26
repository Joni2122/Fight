# 3D Asset Credits

## Aircraft

- A320 and B737, no-logo GLB models by amvlab.
- Source: https://github.com/amvlab/aircraft-models
- License: Creative Commons Attribution 4.0 International (CC BY 4.0).
- The game loads the original aircraft GLB files at runtime and normalizes their scale and forward orientation.

## City buildings and vegetation

- Individual residential and commercial building GLB models from [kayquer/kit-cidade-lowpoly](https://github.com/kayquer/kit-cidade-lowpoly).
- License: Creative Commons Zero v1.0 Universal (CC0 1.0).
- The project loads separate houses, townhouses, shops, restaurants, hotels, apartment buildings and office models. Each placed building is a separate scene object with its own position and collision footprint.
- Yellow Ipe tree model from the same CC0 kit, placed as individual trees. A low-poly pine tree is loaded from InnerScene; generated individual tree models remain as fallbacks if a remote asset cannot be fetched.
- InnerScene tree assets: https://www.innerscene.com/library/low-poly-city-tree-80877d8e and https://www.innerscene.com/library/low-poly-nature-conical-pine-tree-6bfffc05 (CC0).

## Original game elements

The terrain and mountain ranges, roads, railway, airport, control tower, animated river, park paths and benches, driveable cars, player movement and walkable interiors are assembled by this repository from Three.js geometry and game logic. Forests are made from individually placed trees; no complete forest model is used.
