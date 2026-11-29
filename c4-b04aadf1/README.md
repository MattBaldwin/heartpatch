# C4 captures (#874), reshoot after the supervisor 63 render-check

Branch `issue-874-c4-isle-map-client` @ `b04aadf1` (round 8 reviewer APPROVE; PR #939). Replaces `c4-8673f328/`: lines keep to a ring round a node or trading post (no rail through the home boulder), wire posts stand off the rail line.
Chromium (SwiftShader), DPR 2 for the gallery frames and the device's own DPR for the HUD frames. WebKit isn't installed in the lane's container (the PR notes it).

## Gallery frames (`/island.html?tier=high&patch=clockwork&season=christmas…`, C1's `testClockworkIsle()`)
| File | Query extras | Draw calls | Render-check point |
|---|---|---|---|
| `c4-far-day-*` | `far=1&focus=0,0` | 63 | (1) centred and fitted; (5) no frost rim on the island ground any more |
| `c4-wind-far-*` | `wind=1&far=1&focus=0,0` | 65 | (1), (5) |
| `c4-zoom-day-*` | `lines=1&built=1&dist=9` | 74 | road loops round the home buildings |
| `c4-wire-and-rail-*` | `lines=1&dist=7&focus=-5,11` | 68 | (2) the sample lines keep off the trading post's tile (the "white cube" was its snow-capped mailbox prop); (3) brass Tidy rails next to iron Rails; props step aside on line tiles (no shrub in the rail) |
| `c4-night-*` | `lines=1&built=1&lights=2&night=1&dist=9&focus=-3,11` | 76 | (4) deeper moonlit frost (mean luminance 91, was 124), lit wires bright, Twinkle Lights |
| `c4-wind-*` | `lines=1&wind=1&dist=14` | 70 | wind three strengths |

## HUD frames (the real game on a fresh Clockwork Isle, e2e server, iPhone 15 and iPad Pro 11 viewports): point (6)
| File | Shows |
|---|---|
| `c4-hud-map-day-*` | the map with the top bar: patch name, 💛 pill and the 💨 wind chip |
| `c4-hud-wind-on-*` | the wind shown (chip pressed) |
| `c4-hud-build-sheet-lines-*` | the Build sheet on my tile: Path, Wire and Rail cards |
| `c4-hud-tile-panel-lines-*` | the tile panel: "A quiet wire. Join it to a Windmill!", "A rail runs through here.", Take up wire / rail |

The e2e server's game clock isn't in December, so the HUD frames have no snow. The dev perf overlay is the dev build's own.

All frames: high tier, scale 1.0; the HUD frames hide the dev perf badges.

## Not C4's (same on Wild Isle, `/island.html?patch=wild&season=christmas&far=1&focus=0,0`)
The far views' fit (side vertices at the screen edge on iPhone), the pale sky above the sea disc and the cyan rim round the island come from the shared map camera (`maxZoomFor`) and island/sea look, identical on Wild Isle (`wild-far-compare.jpg`: Wild left, Clockwork right). Changing them would change Cozy and Wild too, which C4's acceptance keeps unchanged; a follow-up for the map lane.
