# C4 captures (#874), render-check round 3: the two frames asked for

Branch `issue-874-c4-isle-map-client` @ `57c8d4bf` (PR #939). Everything else is unchanged from `c4-b04aadf1/`.
Chromium (SwiftShader); high tier, scale 1.0; dev badges hidden on the HUD frames.

| File | Shows |
|---|---|
| `c4-hud-tile-panel-lines-*` | real game: a lone rail on a home tile with a node is now one continuous track across the tile, beside the node (was two stubs at the edges); the wire post stands clear of it |
| `c4-wire-and-rail-*` | gallery (`lines=1&dist=7&focus=-5,11`): crowded wire posts (in a tile, or two ringed tiles across a shared side) now share one post: no more two posts with a little loop between |

Wire posts also stand a little further off the rail line (`WIRE_SHIFT` 0.24 → 0.27).
