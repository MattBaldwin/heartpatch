# Clockwork Isle balance (`pnpm sim:clockwork`)

#874 Wave 1, lane C6. 14 days from 2026-12-01, a casual and an engaged kid on one Clockwork Isle homestead, every number read from the data (`BUILDINGS`, `POWER_RULES`, `RAIL_RULES`, `RESEARCH_TREE`, `RESOURCES`, `JOB_RULES`, `GLIMMER_SWAP`). Each kid runs twice: with the research tree as the data has it, and with the owner's Blueprint ruling (supervisor 58, 2026-11-28: tier 1 grants 8). 4 runs in 0.5 s.

## Guards (with the ruling)

| guard | result | |
|---|---|---|
| casual kid builds a Windmill by day 3 | day 1 | ✅ |
| casual kid builds a Sorter by day 7 | day 3 | ✅ |
| Spark Jars never run negative (every run) | least 0 | ✅ |
| casual kid: Parts income ≥ Parts spend over 14 days | 216 in, 51 spent | ✅ |
| engaged kid: Parts income ≥ Parts spend over 14 days | 782 in, 167 spent | ✅ |
| engaged kid's Beacon by day 10 | day 2 | ✅ |
| engaged kid wraps at most 2 presents a day | most 1 a day | ✅ |

## Summary

| kid | Blueprints | Windmill | Sorter | Beacon | Wrapper | plan | Blueprints granted / spent | Parts in / spent | Spark made / used | presents (most a day) |
|---|---|---|---|---|---|---|---|---|---|---|
| casual | data (6) | 1 | 3 | 4 | — | done | 4 / 3 | 216 / 51 | 624 / 114 | 0 (0) |
| casual | ruling (8) | 1 | 3 | 4 | — | done | 4 / 3 | 216 / 51 | 624 / 114 | 0 (0) |
| engaged | data (6) | 1 | 2 | 2 | 3 | stuck on sorter L2 (short 2 blueprints) | 6 / 6 | 782 / 147 | 1372 / 299 | 11 (1) |
| engaged | ruling (8) | 1 | 2 | 2 | 3 | done | 8 / 8 | 782 / 167 | 1372 / 299 | 11 (1) |

## Blueprint balance

Every Wave 1 build that costs Blueprints, each level built once, needs **8**. Tier 1 research grants **6** as the data has it, and **8** with the ruling (one time: research is never repeated).

| build | level | Blueprints |
|---|---|---|
| sorter | 1 | 1 |
| sorter | 2 | 2 |
| research-bench | 2 | 1 |
| rail-depot | 2 | 1 |
| clockwork-beacon | 1 | 2 |
| gift-wrapper | 1 | 1 |

| node | grants (data) | grants (ruling, modelled) |
|---|---|---|
| sorting | 2 | 2 |
| bright-bulbs | 2 | 2 |
| tidy-rails | 1 | 2 |
| wrapping | 1 | 2 |

How C3 splits the extra two is C3's call; the sim's split (`grantsOverride` in `clockwork-config.ts`) only needs the total. Once C3's data says 8, `grantsOverride` empties and both rows read the same.

## Windmill Spark Jars a day

| level | wind 1 | wind 2 | wind 3 |
|---|---|---|---|
| 1 | 36 | 48 | 72 |
| 2 | 54 | 72 | 108 |

A works cycle runs at `JOB_RULES.work.cyclePercent` (200 %) like every works building, so a level-1 Windmill at wind 2 makes 2 an hour, as the row's comment says (supervisor 61 kept that pace: Spark Jars are oversupplied).

## Proposed upkeep (for Wave 2; the owner keeps Wave 1 upkeep-free, G5 2026-11-29)

A day's output at sell price, less what it eats (fed every cycle), at wind 2; upkeep at 15–25 % of it (owner decision 2026-10-22). Proposals only; no data changed.

| works | level | a day | net worth 💛 | upkeep 💛 |
|---|---|---|---|---|
| windmill | 1 | 48.0 spark | 9.6 | 1–2 |
| windmill | 2 | 72.0 spark | 14.4 | 2–4 |
| sorter | 1 | 144.0 treats | 19.2 | 3–5 |
| sorter | 2 | 216.0 treats | 28.8 | 4–7 |
| gift-wrapper | 1 | 1.5 presents | not sold | — (pick by hand) |

## casual kid, day by day (ruling)

| day | bought | Spark | Parts | Blueprints | Greens | Treats | presents |
|---|---|---|---|---|---|---|---|
| 1 | windmill L1 | 0 | 4 | 0 | 8 | 0 | 0 |
| 2 | research-bench L1, research sorting | 44 | 8 | 2 | 24 | 0 | 0 |
| 3 | sorter L1, research bright-bulbs | 70 | 4 | 1 | 8 | 48 | 0 |
| 4 | clockwork-beacon L1 | 110 | 5 | 1 | 8 | 72 | 0 |
| 5 | — | 150 | 21 | 1 | 8 | 96 | 0 |
| 6 | — | 190 | 37 | 1 | 8 | 120 | 0 |
| 7 | — | 230 | 53 | 1 | 8 | 144 | 0 |
| 8 | — | 270 | 69 | 1 | 8 | 168 | 0 |
| 9 | — | 310 | 85 | 1 | 8 | 192 | 0 |
| 10 | — | 350 | 101 | 1 | 8 | 216 | 0 |
| 11 | — | 390 | 117 | 1 | 8 | 240 | 0 |
| 12 | — | 430 | 133 | 1 | 8 | 264 | 0 |
| 13 | — | 470 | 149 | 1 | 8 | 288 | 0 |
| 14 | — | 510 | 165 | 1 | 8 | 312 | 0 |

## engaged kid, day by day (ruling)

| day | bought | Spark | Parts | Blueprints | Greens | Treats | presents |
|---|---|---|---|---|---|---|---|
| 1 | windmill L1, research-bench L1, research bright-bulbs | 21 | 6 | 0 | 32 | 0 | 0 |
| 2 | rail-depot L1, rail to heap 1, research sorting, clockwork-beacon L1, sorter L1, research wrapping | 81 | 1 | 1 | 64 | 12 | 0 |
| 3 | gift-wrapper L1, rail to heap 2, research tidy-rails, windmill L2, research-bench L2 | 116 | 13 | 3 | 8 | 156 | 0 |
| 4 | rail-depot L2, sorter L2 | 203 | 35 | 0 | 8 | 214 | 1 |
| 5 | — | 290 | 93 | 0 | 8 | 272 | 2 |
| 6 | — | 377 | 151 | 0 | 8 | 330 | 3 |
| 7 | — | 464 | 209 | 0 | 8 | 388 | 4 |
| 8 | — | 551 | 267 | 0 | 8 | 446 | 5 |
| 9 | — | 638 | 325 | 0 | 8 | 504 | 6 |
| 10 | — | 725 | 383 | 0 | 8 | 562 | 7 |
| 11 | — | 812 | 441 | 0 | 8 | 620 | 8 |
| 12 | — | 899 | 499 | 0 | 8 | 678 | 9 |
| 13 | — | 986 | 557 | 0 | 8 | 736 | 10 |
| 14 | — | 1073 | 615 | 0 | 8 | 794 | 11 |

## What the model leaves out

- build income (Timber, Stone, Greens) is the Cozy patch economy's (the fuel model's spare share on a 4-seat Cozy map), on top of the Scrap Heap gatherers: a Clockwork Isle's own land income is a later lane's
- every build stands on a free homestead next to home; wires and rails are laid at the tile counts the plan gives, each machine powered as soon as its wires are down
- gatherers get no match bonus and the Keeper never gathers Parts by hand; a rail-joined gatherer is always within the rail’s reach of the Depot; the Greens gatherer works owned meadow from day 1
- a missing Glimmer (the Beacon) is swapped for at the trading post (`GLIMMER_SWAP`) the session the rest of the cost is covered; exploring finds none
- no upkeep (Wave 1 has none); nothing is sold, so Heart Coins are not modelled; a run that ends short of its plan is shown, not padded
- one Windmill each; its tile’s wind is the plan’s, all fortnight (Wave 1 has no wind fronts)
- the Sorter always settles before the Gift Wrapper (`SETTLE_ORDER`); the server puts eaters last and keeps row order between two eaters, so the Wrapper may find a few more Treats here than there
