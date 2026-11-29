# C4 captures (#874), render-check round 4: wire posts clear of rails

Branch `issue-874-c4-isle-map-client` @ `7084f86` (PR #939). Replaces the same two frames in `c4-57c8d4bf/`; everything else is unchanged from `c4-b04aadf1/`.
Chromium (SwiftShader); high tier, scale 1.0; DPR 2 for the gallery frames and the device's own DPR for the HUD frames; dev badges hidden on the HUD frames.

| File | Shows |
|---|---|
| `c4-hud-tile-panel-lines-*` | real game on a fresh Clockwork Isle (e2e server, iPhone 15 and iPad Pro 11 viewports): the tile panel on a home tile with a node, a wire and a rail laid ("A quiet wire. Join it to a Windmill!", "A rail runs through here."). The lone rail by the node now takes a track on the far side from the wire post, so the post stands clear of it |
| `c4-wire-and-rail-*` | gallery (`/island.html?tier=high&patch=clockwork&season=christmas&lines=1&dist=7&focus=-5,11`, 68 draw calls): wire posts keep clear of the rails; ringed posts are clamped sideways off the rail line |

Wire posts also stand further off the rail line (`WIRE_SHIFT` 0.27 → 0.34).
