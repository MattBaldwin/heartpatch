# C5c captures: Clockwork machine look pass (#874)

Branch `issue-874-c5c-machine-look`, head `a1ce0d9` (PR #944). Replaces `c5c-cf97b87/` (same art; the tier is now in every file name and the phone framing is nudged).

- **Tier:** `high` (it is the `-high` suffix of every file name), Chromium (WebKit isn't installed in lanes), WebGL2. No dev HUD (the island page draws none).
- **Devices:** iPhone 15 (393x852 @3x, `dist=17`, `focus=-8.25,-2.5`) and iPad Pro 11 (834x1194 @2x, `dist=12`, `focus=-9,-1`).
- **Script:** `scripts/capture-clockwork-machines.mjs`.

| File | What it shows |
| --- | --- |
| `*-machines-high.png` | Both windmills (L1 cream, L2 teal), Sorters, Depot, Bench, Beacon and Wrapper, day. The Beacon is in view on both devices. |
| `*-machines-night-high.png` | The same at night: working machines' windows and lamps glow (one shared mesh), the Beacon's lantern lit. |
| `*-isle-high.png`, `*-isle-night-high.png` | The whole isle with every machine, day and night. |
| `*-baseline-no-machines-high.png` | The same view with no machines. |

Heights (model units, body box): Sorter 1.03, Windmill L1 about 2.9, L2 about 3.8, Beacon 2.94 (was about 1.6).
Draw calls, worst case (`machines=1`, lines + wind): 88 by day, 89 at night. Triangles 1.33M / 1.34M of a 1.4M cap.
Known cosmetic: the dev layout puts the two windmills on adjacent tiles, so L2's sails cross L1's tower in the machines shot; real machines are placed by Keepers.
