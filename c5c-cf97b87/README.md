# C5c captures: Clockwork machine look pass (#874)

Branch `issue-874-c5c-machine-look`, head `cf97b87` (the art is identical to `a9da0cd`; `cf97b87` merges #942 only).

- **Tier:** `high` (`tier=high`), Chromium (WebKit isn't installed in lanes), WebGL2. No dev HUD (the island page draws none).
- **Devices:** iPhone 15 (393x852 @3x, camera `dist=17`) and iPad Pro 11 (834x1194 @2x, camera `dist=12`), both `focus=-9,-1`.
- **Script:** `scripts/capture-clockwork-machines.mjs`.

| File | What it shows |
| --- | --- |
| `*-machines.png` | Both windmills (L1 cream, L2 teal), Sorters, Depot, Bench, Beacon and Wrapper, day. The Beacon is in view on both devices. |
| `*-machines-night.png` | The same at night: working machines' windows and lamps glow (one shared mesh), the Beacon's lantern lit. |
| `*-isle.png`, `*-isle-night.png` | The whole isle with every machine, day and night. |
| `*-baseline-no-machines.png` | The same view with no machines. |

Heights (model units, body box): Sorter 1.03, Windmill L1 about 2.9, Windmill L2 about 3.8, Beacon 2.94 (was about 1.6).
Draw calls, worst case (`machines=1`, lines + wind): 88 by day, 89 at night (night's own ambient layer is the +1; the glow adds none there). Triangles 1.33M / 1.34M of a 1.4M cap.
