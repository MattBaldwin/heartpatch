# C5a machine models (#874) @ d07e431 (reshoot after the c5a-24d3a97 render-check)

Branch `issue-874-c5a-machine-models`. Chromium (WebKit isn't installed in lanes), **tier high**, no dev HUD, iPhone 15 (393x852 @3x) and iPad Pro 11 (834x1194 @2x). Dev island page `?patch=clockwork&machines=1&built=1`; `scripts/capture-clockwork-machines.mjs`. Stills: the terrain clock never ticks, so sails stand at their start phase.

Fixed since 24d3a97: machines centred on their tile (the dev switch had put them on home-ring spots, which draw at a spot offset, and the squat ones' conveyor/cart/table pulled their mass to +x), enlarged to home-building scale, Windmill and Beacon much taller.
Not yet: M3 detail on Sorter/Bench, a Working-vs-Resting cue, glowing windows at night (needs glow meshes, +draw calls; budget is at 88).

- `*-isle`, `*-isle-night`: whole isle, wires and wind, every machine and look.
- `*-machines`, `*-machines-night`: 2 Windmills, 2 Sorters (working / no power), Depot, Bench, Beacon, Wrapper (focus -9,-1).
- `*-baseline-no-machines`: same view with no machines. The red streaks on tile rims are in it too, so they are not from the machines.
