# C4 captures (#874), reshoot after the supervisor 63 render-check

Branch `issue-874-c4-isle-map-client` @ `fc188f82` (round 4 reviewer APPROVE). Replaces `c4-ac0fbd7/`.
Chromium (SwiftShader), DPR 2 for the gallery frames and the device's own DPR for the HUD frames. WebKit isn't installed in the lane's container (the PR notes it).

## Gallery frames (`/island.html?tier=high&patch=clockwork&season=christmas…`, C1's `testClockworkIsle()`)
| File | Query extras | Draw calls | Render-check point |
|---|---|---|---|
| `c4-far-day-*` | `far=1&focus=0,0` | 63 | (1) centred and fitted; (5) no frost rim on the island ground any more |
| `c4-wind-far-*` | `wind=1&far=1&focus=0,0` | 65 | (1), (5) |
| `c4-zoom-day-*` | `lines=1&built=1&dist=9` | 74 | road loops round the home buildings |
| `c4-wire-and-rail-*` | `lines=1&dist=7&focus=-4,12` | 68 | (2) the sample lines keep off the trading post's tile (the "white cube" was its snow-capped mailbox prop); (3) brass Tidy rails next to iron Rails |
| `c4-night-*` | `lines=1&built=1&lights=2&night=1&dist=11` | 76 | (4) moonlit frost (deeper cool tint, rim almost off), Twinkle Lights glowing, lit wires |
| `c4-wind-*` | `lines=1&wind=1&dist=14` | 70 | wind three strengths |

## HUD frames (the real game on a fresh Clockwork Isle, e2e server, iPhone 15 and iPad Pro 11 viewports): point (6)
| File | Shows |
|---|---|
| `c4-hud-map-day-*` | the map with the top bar: patch name, 💛 pill and the 💨 wind chip |
| `c4-hud-wind-on-*` | the wind shown (chip pressed) |
| `c4-hud-build-sheet-lines-*` | the Build sheet on my tile: Path, Wire and Rail cards |
| `c4-hud-tile-panel-lines-*` | the tile panel: "A quiet wire. Join it to a Windmill!", "A rail runs through here.", Take up wire / rail |

The e2e server's game clock isn't in December, so the HUD frames have no snow. The dev perf overlay is the dev build's own.
