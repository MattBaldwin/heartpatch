# Plan: the finale — the whole patch faces the Hollow Man together, live (#186)

Plan for #186 (big feature, COORDINATOR §2). Written 2026-12-27 against `main` `b956eb5e` (migrations through 0072), read in a checkout that also carries the unmerged branch `fix-boss-full-map` (`efcf53a1`). Fable wrote this plan; Opus codes every lane; a Fable reviewer joins the first full review of the lanes marked ★; Sonnet only for mockup frames (COORDINATOR §6; its table still names older model versions). Every number marked **TUNE** is a guess that belongs in data config with a `// TUNE:` comment. Things I could not verify are marked **Assumption**.

Dependency, not planned around: GitHub Actions is unavailable and deploys wait on the Mac mini project. Nothing here ships to players until that lands; lanes still need `pnpm lint`, `typecheck`, `test` and `build` green locally.

## 1. Summary

When colour has been brought back to every tile of a patch, the Hollow Man is cornered in Juniper's Gap. Any Keeper can call the patch together; everyone who is there picks moves for their own squishies, at the same time, round by round, against one Hollow Man with three forms. The computer plays for anyone who is missing, so nobody is ever stuck. It is one fight in one sitting, built on today's 3-v-1 team engine by letting several Keepers share the team side. Winning plays an ending, heals the patch, and gives every Keeper a keepsake that shows on every patch they ever play.

## 2. What exists today, and what in the issue is out of date

### Reused as is

| What | Where |
|---|---|
| Team battles: side `a` has several squishies out, side `b` one boss; `team` choice with a pick and target per slot; boss stats and targeting; `windup`, `flinch`, `low-energy`, `assist`, all-foes moves at 60 % | `packages/shared/src/battle/engine.ts` (`teamTurn`, `checkTeamSetup`), `schemas/battle.ts` (`BattleFormatSchema`, `TeamPickSchema`), `data/battle.ts` (`team`, `boss`) |
| AI picks for a team squishy | `battle/ai.ts` (`chooseTeamMove`, `standingOut`) |
| Live turns without Colyseus: hidden picks, a deadline timestamp settled lazily, AI cover from a derived seed stored as a concrete pick | `battle/live.ts`, `apps/server/src/modules/battles/live.ts`, `data/live-battles.ts`, table `live_battles` |
| Who is connected | `apps/server/src/ws/hub.ts` (`isOnline`) |
| A boss module that plugs into the battles service through a port | `modules/battles/service.ts` (`MinibossBattlePort`, `startMiniboss`), `modules/boss/*` |
| Boss species kept secret until met; boss sims with gates | `data/server/boss-species.ts`, `data/server/secret-species.ts`, `scripts/sim/boss*.ts` (`pnpm sim:boss`) |
| `off / testers / on` switch | `modules/boss/switch.ts`, `config.ts` (`HP_MINI_BOSSES`) |
| "Wild land still to claim" definition | `packages/shared/src/patch-stats/patch-stats.ts` (`isWild`: no owner, not a home, trading post or village) |
| Land going wild (two code paths clear an owner) | `modules/territory/repo.ts` (rewild), `modules/maps/repo.ts` (a member leaves) |
| Hollow Man off at 0 % strength, which also means no Long Night | `modules/hollow/repo.ts` (`strengthPercent`, read by nightfall) and `modules/push/repo.ts` (`duskMaps`, the dusk nudge); DECISIONS "No Long Night at 0%" |
| Push nudges | `modules/push/*`, `data/push.ts`, `schemas/push.ts` (`PushKindSchema`) |
| Account-level titles, coins and signature clothing | `data/milestones.ts`, `modules/milestones/consumer.ts`, tables `milestone_progress`, `milestone_rewards` |
| Cinematic timeline as data, played in Babylon | `schemas/data/cinematic.ts`, `data/cinematics/great-scatter.ts`, `apps/client/src/cinematics/*` |
| A procedural Hollow Man | `apps/client/src/procedural/hollow-man/hollow-man.ts` |
| Boss arena, HUD, live timer bar | `apps/client/src/battle/boss-battle.ts`, `boss-hud.ts`, `live-turn.ts`, `live-bar.ts`, `battle-clock.ts` |
| Computer patch-mates with teams and a stance | `modules/computer-mates/*`, `data/server/computer-mates.ts` |

### Out of date in the issue (written 2026-10-06)

- **"Colyseus rooms (#29)".** #29 shipped on the battles module and `@fastify/websocket` (TECH_SPEC §3; DECISIONS 2026-10-09). There is no Colyseus dependency. This plan adds none.
- **"The engine needs N-party battles … 2–4 player sides".** #190 shipped a team format instead: one side with up to 3 out against one boss. Battles still have exactly two sides (`BattleSideIdSchema = ['a','b']`). We do not add sides (§3).
- **"AI for absent seats picks inside the reducer."** #29 settled the opposite for a player side that runs out of time: the cover pick is made outside the reducer from `deriveSeed(seed, 'live-cover', …)` and stored in the action list. We follow #29.
- **"He only needs one."** Replaced by "He grows bolder" (#277, GAME_DESIGN §14). The phase idea survives as flavour (§6).
- **"A teammate spends a turn to pull a squishy back."** Needs ally-targeted moves, which the engine does not have. Replaced by the campfire breather (§6). Flagged for the PR as a design-doc difference.
- **"Gaze builds; swapping breaks it."** Team battles have no swaps. Replaced by a status move (§6).
- **2–4 players.** Patches now have up to 6 seats, three patch types, and computer mates.
- **"Land regrowth lane to settle"** shipped (#194): fades after 4 days, can go wild after 12, at most 2 (Gentle) or 3 a night.
- **"#40 web push (optional)"** shipped as #726. **#183 world map** and **#185 farming** are still open, so no world-map glow and no farming tie-in.
- **Juniper's Gap** tiles are ordinary claimable land with the hardest guardians (strength 5, levels 14–18); the Long Night (#727) also opens Gap encounters. The fight's button lives on the Gap whoever owns it.
- **A co-op precedent exists:** Christmas Eve's shared patch bar (`modules/boss/patch-bar.ts`), which is asynchronous.
- **Suggested split (a)–(h)** is replaced by §9.

## 3. The key architecture choice

The owner asked for "a tough fight" that happens "live (meaning all players need be there at the same time helping to battle the hollowman)", with the computer covering for anyone unavailable.

| | A. True N-side engine | **B. One shared side with seats (recommended)** | C. Staged: own battles, shared bar, live presence |
|---|---|---|---|
| What it is | `sides` becomes 3–7 entries, with a turn order across seats | Side `a` holds every Keeper's squishies (up to 6 out). The engine sees one team; the server knows which slots belong to which Keeper, collects each Keeper's picks for the round, fills in the missing ones with the AI, and applies one `team` choice | Christmas Eve's model with a lobby: each Keeper fights their own 3-v-1 at the same time and chips one bar |
| Live together? | Yes | **Yes.** One battle, one Hollow Man, everyone picks in the same round under one timer and sees each other's picks land | Only in presence. Nobody helps anybody's squishy. It does not meet the owner's words |
| Engine change | Non-additive: `BattleSideId`, every `Record<BattleSideId, …>`, `otherSide`, `clientBattleView`, AI, every client reader | Additive: widen `format.a` and the pick list from 3 to 6; optional starting energy in the setup; two pure helpers outside the reducer | None |
| Risk | Very high: touches every stored battle's shape and all replay tests | Medium: the engine path exists and is sim-tested; new risk is the server's seat layer and a phone screen with up to 6 friends | Low |
| Reuse for #734 (weekly live siege) | Yes | Yes (the seat layer is the reusable part) | No |

**Recommendation: B.** It is a real live co-op battle and it keeps the engine a two-sided pure reducer. The seat is a server concept, not an engine one, so stored battles keep their bytes. C is the floor only if the prototype (§9, P0) fails, and choosing it would mean telling the owner the "live together" requirement is not met; it is not a quiet fallback.

**Three forms as short battles, not one long one.** The Hollow Man has three forms. Each form is fought as its own engine battle with energy carried over, inside one sitting. This avoids a new "phase" mechanic in the reducer, gives natural reconnect points, and bounds each battle's length. To players it is one fight with two short campfire breathers.

### Engine deltas (all additive; `BattleState.version` stays 1)

- **E1.** `BattleFormatSchema.a`: 1–6 (today 1–3). In a `format` battle side `a` may bring up to `format.a` squishies; the `rules.teamSize` (3) check keeps applying to every other battle. `team.picks` max 6. Slots already allow 0–5.
- **E2.** `BattleSquishySetupSchema.energy?: int ≥ 1`: starting energy, capped at `stats.hp`. Left out, energy is full as today (the fence setup already has this field).
- **E3.** New pure file `packages/shared/src/battle/seats.ts` (outside the reducer, like `live.ts`):
  - `seatSlots(slotsBySeat, state)`: the standing slots each seat owes a pick for.
  - `coverTeamPicks(content, state, slots, policy, seed)`: `chooseTeamMove` per slot, in slot order, each with `Rng.fromSeed(deriveSeed(seed, 'finale-cover', state.turn, slot))`. A slot that is winding up gets its pending move, with no draw.
  - `mergeSeatPicks(state, picksBySeat)`: the round's one `team` choice, or null while a present seat still owes picks. Refuses a pick for a slot the seat doesn't own.
- No new top-level `BATTLE_RULES` key (`replay-pre-190.test.ts` rebuilds the old hash without `team`/`boss`). The public content hash must not change; the server hash changes when the Hollow Man's species land (a boss fight in flight at that deploy ends no-contest and gives its try back, as #849 noted).
- **E4, only if the sims need it:** an optional per-setup boss action count. Not planned.

No potions and no Heart Charms in the finale (`team.item` is never sent), like a live defense today.

## 4. The unlock rule

### Numbers

| Patch | Tiles | Claimable (not a home ring, post or village) | Sim "map full" day, outside the Gap |
|---|---:|---:|---|
| Cozy, 2 seats | 271 | about 239–245 | 26–33 (2 daily kids); 66–73 (2 kids, 3 days a week) |
| Cozy, 3 seats | 397 | about 351–360 | not in the sim |
| Cozy, 4 seats | 469 | about 423–429 | 23–25 (4 kids); 45–51 (2 kids); 57–62 (1 kid and 3 computer mates) |
| Cozy, 6 seats | 817 | about 748–757 | not in the sim |
| Wild Isle / Clockwork Isle, 6 seats | 1027 stored | land only; not computed here | 28–35 (6 kids) |

Sources: `data/map-gen.ts` (layouts, 7 Gap tiles, 4 posts, or one per home on 6 seats; villages of 4–7 tiles, one per 2 seats), and `pnpm sim:map-fill` run today (75 runs of 75 days, written outside the repo). Claimable counts are my arithmetic from those rules, not generator output: lane F3 prints the real ones.

- **Claim rate:** 5 attempts per Keeper per patch day (`TERRITORY_RULES.attemptsPerDay`), near 100 % wins on ordinary land in the sim. The Gap's 7 tiles are modelled at 40–50 % (a guess in the sim), so about 3 more days for one kid, under 2 for two.
- **Loss rate:** land untended 12 days goes wild at most 2 (Gentle) or 3 tiles a Keeper a night, farthest from home first. The Hollow Man wins back one dark tile per strike: up to 3 strikes a night from night 14 (100 / 100 / 50 %), 1 on Gentle; both share the nightly cap. In all sim runs, kids who keep playing lost 0 tiles. A kid who stops gives back 75–114 tiles over 45 days.
- **The Gap is the centre of the map, so it is farthest from every home and is the first land to go** when someone's land is dark or untended.
- **Active families sit on a full map for a long time:** 24–52 of 75 days had nothing left to claim.

**What this means.** "Every tile held at the same moment" is reachable: a Keeper claims 5 a day and loses at most 3 a night. But once any Keeper is away, or anyone's Gap tile is dark, the patch is full only for the hours between the day's re-claims and 7 PM, and the count the kids watch goes backwards every night. It also cannot be backfilled: nothing records that a patch was once full.

### The rule (recommended)

**The finale unlocks the first time every claimable tile on the patch has been claimed at least once.** The story line: colour has touched every tile, so he has nowhere left to hide.

- **Claimable tile:** not a home-ring tile (any seat, empty ones included), not a trading post, not a village tile (`community_id` set, restored or not), not water. Juniper's Gap's 7 tiles count.
- **"Claimed at least once":** the tile has an owner now, or `tiles.coloured_at` is set. `coloured_at` is stamped where a tile loses its owner (the two paths in §2), so no claim path can be missed.
- **Checked** in the capture transaction of a neutral tile, in a village restore that changes owners, and in a boot catch-up pass. Never in a loop (rule 4).
- **Latched:** `maps.finale_unlocked_at` is set once and never cleared. Land may fade or change hands afterwards; the button stays.
- **Progress shown to kids:** "Colour brought back: 412 of 429". It never goes down.
- **PvP mode** does not matter: On, Gentle and Off all reach it.
- For a family that keeps playing, this lands on the same day as "all held at once", because they lose no land.

### Edge cases

- **A member leaves:** their land was coloured; the count is unchanged.
- **Empty seats:** their home rings are not claimable land.
- **Computer mates:** their land counts. A mate holds at most 60 % of a fair share (`landCapPercent`), so a solo kid still colours the rest (sim: day 57–62).
- **Offshore isles** on a Wild Isle need a Ferry Dock; they count. A patch that cannot reach a tile cannot unlock: F3's unit test asserts every claimable tile of a generated map of each type is reachable by the claim rules. **Assumption** until that test runs.
- **Tutorial maps:** never.
- **A BIG squishy on the last tile:** claiming waits for the visit to end (a client rule today), at most 48 h.
- **Already healed patch:** stays unlocked; the button becomes "Remember the night" (after the cut line).

### Existing patches

- The migration backfills `coloured_at` for unowned tiles that were ever captured (`tile_attacks.outcome = 'captured'`). A patch that was once fully held therefore passes, because every tile was captured at some time.
- The unlock itself is set by the boot catch-up pass, only for patches the switch is open for, so Sprout's announcement fires when the feature is on, not silently during a migration.
- **Assumptions:** nothing prunes `tile_attacks` (`jobs/retention.ts` prunes `game_events` and `push_sends`); a computer mate's plain claim writes no `tile_attacks` row, so a tile only a mate ever held, and then lost, is missed by the backfill. I can't see production data, so I don't know how many patches are full today.

## 5. Player flow

### Seats

Every active member of the patch has a seat: Keepers who are there, Keepers who aren't, and computer mates. Left and removed members have none. A member with no active squishy has a seat with nobody to send and still shares the win.

Squishies out per seat, with at most 6 on the field (`FINALE_RULES.outPerSeat`, TUNE): 1 seat 3; 2 seats 3; 3 seats 2; 4, 5 or 6 seats 1. Each Keeper brings a line-up of up to 3. The first ones with energy left go out; the rest wait and step in for the next battle (§6).

### Lobby

1. **Call.** At the Gap, any human Keeper taps **Face the Hollow Man**. Needs: unlocked, not healed, a try left today, no finale going, the caller has an active squishy and is not in a battle. Everyone online gets a banner ("Moonberry is calling everyone to the Gap!"); everyone else a push (`finale-called`; quiet hours and the daily cap apply).
2. **Gather.** The lobby shows every seat: Keeper, line-up, and "Here", "Ready" or "The computer will play". A present Keeper taps **Ready**. First release: the line-up is the Keeper's current team; reordering is after the cut line.
3. **Start.** The caller's **Start** is enabled when every online Keeper is ready, or after 5 minutes (`lobbySeconds: 300`, TUNE). After the wait any ready Keeper may start. A lobby nobody starts in 15 minutes is called off and uses no try. The caller can cancel.

### Rounds

- Each present Keeper picks a move and target for each of their squishies out. Picks show to the whole party as they lock in (it's co-op; the Hollow Man is the AI).
- **Timer: 45 s a round** (`turnSeconds`, TUNE; live PvP is 30 s, but here a Keeper may make up to 3 picks).
- The round plays as soon as every **present** seat has picked. A seat whose Keeper is not connected is covered at once: the round never waits for someone who isn't there.
- At the deadline, a present Keeper who hasn't picked is covered for that round only.
- Deadlines are timestamps settled on the next read or pick by anyone (rule 4). The client re-reads at the deadline, as the live bar does today.

### Disconnects and the computer

- **Cover policy:** the Keeper's own defense stance (`RAID_RULES.stancePolicies`); a mate's persona stance.
- **Drops mid-fight:** covered from the next round. **Comes back:** their next pick before a deadline is theirs again; nothing to tap. A Keeper who was away at the start sees "Your patch is facing the Hollow Man! Jump in?" and takes their seat if they aren't in another battle.
- A covered round is recorded (`covered: { turn, seat }[]`) and shown as a small "🤖" on that seat's chip.
- **Everyone gone:** if no human seat is connected for 10 minutes (`abandonMinutes`, TUNE), the fight ends as "not this time" and uses the try. Settled on the next read.

### Solo

A Keeper may call it alone (recommended, owner question 3). On a one-member patch that is a 3-v-1, like a weekly BIG squishy but in three forms. On a patch with others, their teams are computer-played. Scaling follows who is on the field, so solo is not a discount.

### Losing and retrying

- Nothing is taken. Every squishy goes home as it was; the fight gives no battle XP, coins or drops.
- The result card shows how close they got: forms beaten plus the share of the current form's energy gone, as a 0–100 % bar.
- **2 tries per patch day** (`triesPerDay`, TUNE; the issue said one). One rematch while everyone is still on the couch. A called-off lobby or a no-contest uses none.

### PvP modes and mates

- The fight is the same in On, Gentle and Off.
- A seated Keeper counts as in a battle: friendly asks and "Defend now?" prompts treat them as busy, so their land is defended by the offline AI as it is today when they're mid-battle. **Assumption:** one busy check covers both; F4 verifies.
- Computer mates never call, are always "ready", get no rewards, and do not count as a human for the abandon rule. A mate never challenges a kid seated in a finale (the existing "online and free" re-check under locks).

## 6. The fight

### Shape

- Three forms, in order. Each form is one engine battle of kind `finale`: field (side `a`, `player`) against that form (side `b`, AI, `boss: true`).
- **Energy carries.** A squishy starts the next battle with the energy it ended on (E2). A tuckered squishy is out until a breather.
- A battle ends when:
  - **the form is down** → campfire breather, then the next form; after form 3, the win;
  - **the field is down** → if any seat has a squishy with energy left, the next line steps in against the same form at its remaining energy ("second wind"); if nobody has, the fight is lost;
  - **the round cap** (`roundsPerBattle: 12`, TUNE) → the same as a second wind, without anyone being tuckered.
- **Whole-fight cap:** `maxRounds: 40` (TUNE); past it he slips away, which is a loss.
- **Campfire breather** (between forms): every line-up squishy, tuckered ones included, gets back `10 % + 30 % × litShare` of its full energy (TUNE), where `litShare` is lit land ÷ owned land across the patch (`patchStats` totals), taken once when the fight starts. This is "Keep the fire lit": fuel up before the fight.

### Forms (drafts; names and moves are settled at the mockup step; all TUNE, all built from effect kinds the engine already has)

| Form | Element / feeling | Signature | Lore line | Countered by |
|---|---|---|---|---|
| 1. The Reaching Shadow | shadow / spooky | **Shadow Reach**: `windup`, one target, heavy. **Cold Hush**: all foes, light, `flinch` | "He only needs one" | Cozy and Sleepy feelings; a flinch breaks the count; a Steady move braces |
| 2. The Long Stare | shadow / sleepy | **Long Stare**: one target, may make it sleepy. **Flicker**: all foes | "Never look too long" | Joy and Brave |
| 3. The Hollow Heart | shadow / brave ("a brave face") | **Empty Echo**: `low-energy`, harder as he fades. **Last Flicker**: all foes | "Joy wins" | Silly and Joy |

Light and Frost moves are strong against Shadow throughout (existing element matrix). Every feeling but Spooky gets a moment, which rewards picking teams together without any new synergy rule. The issue's cross-player synergy bonus is not built.

All three are `SECRET_SPECIES` with `line: 'boss'`, never befriended, never in a spawn, guardian, shop or find table. **Assumption:** `checkServerGameData` accepts a boss line with no base form to befriend; F2 adjusts the check if not.

### Scaling (server-only, deterministic, fixed when the fight starts)

- **Level** = floor of the mean level of every line-up squishy across seats, + `levelBonus` (0, TUNE).
- **Stats** = the form's stats at that level × `rules.boss.stats` (as every boss) × `hpPercentByField[F]`, where F is the field size from the seat table. Draft: 1: 45, 2: 75, 3: 100, 4: 130, 5: 160, 6: 190 (TUNE; per form). The server passes the result as the boss's `stats` in the setup, so the engine needs no change.
- Because strength follows the squishies on the field and their levels, an away sibling's seat neither props up nor sinks the party much. Gate G6 holds that.

### Sim gates (`pnpm sim:finale`, 2000 seeded games a cell, same shape as `pnpm sim:boss`)

| Gate | Target |
|---|---|
| G1. Party at the Hollow Man's level, fires fully lit, 1 / 2 / 3 / 4 / 6 seats: whole-fight win | 50–65 % in every cell |
| G2. Party 5 levels over | ≥ 90 % |
| G3. Party 5 levels under | ≤ 15 % |
| G4. Spread between seat counts | ≤ 8 points |
| G5. All seats but one played by the cover policy, against all seats on `balanced` | within 10 points |
| G6. Adding one covered seat 8 levels under the party | moves the win rate by ≤ 5 points |
| G7. No fires lit (`litShare` 0) against fully lit | 15–25 points lower, and never under 20 % at level |
| G8. Length: median rounds per battle 5–8; whole fight median ≤ 24, 95th percentile ≤ 36 | pass |
| G9. Three forms within 10 points of each other in "share of losses" | pass |

The sim's "human" is an AI policy, so G1 is a model; real kids differ. Re-run the gates before the switch opens for everyone.

## 7. Ending, rewards, afterwards

**The win, in one transaction:** the last battle finishes; the finale row is marked won; `maps.healed_at` is set; every human seat gets the bundle (draft: 20 Heartdust, 10 Heart Coins, TUNE); `finale.ended` and `patch.healed` are appended. Mates get nothing.

**Ending cinematic** ("The Heartpatch Blooms", a second script for the existing player): the Hollow fills with light; given joy for the first time, he softens rather than being destroyed; Heart Seeds glow and the Heartpatch blooms in the Gap; each Keeper and Partner together; an end card naming everyone seated. Plays once per Keeper (`finale_seats.ending_seen_at`); skippable after the first shot, like the opening.

**The keepsake** (account-level, through the existing milestone consumer reading `finale.ended`):
- A new track `heartpatch`, tier 1 at the first win: title **Hollow-Hearted Hero**, a signature clothing piece, coins.
- **Heartpatch Bloom:** a Keeper who holds that tier has a blooming Heart Seed and home garland on every patch, present and future. It is derived from `milestone_rewards`, so no new table. Cosmetic only.
- A Lorebook page.

**The patch afterwards (healed):**
- The Hollow Man no longer strikes: the nightfall job reads his strength as 0 while `healed_at` is set (the admin dial is not overwritten), and the dusk push skips the patch. By the existing 0 % rule that also means no Long Night and no Long Night Gap encounter.
- Land still misses you when untended; weekly BIG squishies, seasons, trading and everything else carry on.
- The Gap is drawn as a Heartpatch meadow (client look keyed on `MapView.finale.healedAt`).
- A Keeper who joins a healed patch gets no keepsake there; they earn it on another patch.
- After the cut line: squishies still in the Hollow come home in the win transaction (until then they are rescued the usual way).

## 8. Contracts

### Migration 0073 `finale_contracts` (one migration; expand only; next free number as of `b956eb5e`)

- `ALTER TYPE battle_kind ADD VALUE 'finale'`.
- `tiles.coloured_at timestamptz null`.
- `maps.finale_unlocked_at timestamptz null`, `maps.healed_at timestamptz null`.
- `finales`: `id`, `map_id`, `status` (`lobby | running | won | lost | called-off`), `called_by`, `called_at`, `starts_at`, `started_at`, `ended_at`, `seed`, `form` (1–3), `battle_id` (the battle going), `boss_level`, `lit_share`, `rounds`, `progress_percent`, `covered` jsonb. Partial unique index: one `lobby` or `running` row per map.
- `finale_seats`: `(finale_id, seat)` primary key; `user_id`; `lineup` jsonb (squishy ids in order); `energy` jsonb (carried energy by squishy id); `cover_policy`; `ready_at`; `ending_seen_at`. Unique `(finale_id, user_id)`.
- `finale_battles`: `battle_id` primary key → `battles`; `finale_id`; `form`; `slots` jsonb (slot → seat); `picks` jsonb (by seat; cleared every round); `deadline_at`.
- **Backfill** (same file): set `coloured_at` to the earliest capture time for unowned tiles that have a `tile_attacks` row with outcome `captured`. Idempotent; touches no owned tile.
- **Rollback:** the previous image runs on the migrated schema (TECH_SPEC §4 rule 5). It ignores the new tables and columns; with the switch off no `finale` battle row exists for it to misread. The enum value stays.
- Regenerate on the latest `main` before merge.

### Shared types (C0)

- `BattleKindSchema` + `'finale'`. **Shared-contract change**, additive.
- E1 and E2 schema changes (§3).
- `schemas/finale.ts`: `FinaleStateSchema` (`unlockedAt`, `healedAt`, `coloured`, `claimable`, `triesLeftToday`, `current` or null), `FinaleViewSchema` (status, seats with user, line-up, `here`, `ready`, `covered`; `form`; `deadlineAt`; `now`; `picks` by seat; `battle: ClientBattleView` with its `moveDefs`), `FinalePickRequestSchema` (`picks: TeamPick[]`).
- `MapView.finale?` (additive, left out while the switch is closed for the patch): `{ unlockedAt, healedAt, coloured, claimable }`. Member view gains optional `bloom: true`.
- `data/finale.ts` (public): `turnSeconds`, `lobbySeconds`, `lobbyExpireSeconds`, `triesPerDay`, `outPerSeat`, `abandonMinutes`. `data/server/finale.ts` (secret): forms, scaling, breather, round caps, bundle.
- `PushKindSchema` + `'finale-called'`, its text and priority (first).
- `MILESTONE_TRACKS` + `heartpatch`; one lore page id; a cinematic id.
- Config: `HP_FINALE` (`off | testers | on`, default `off`; an unknown value fails boot) and `HP_FINALE_TESTERS`, a clone of the mini-boss switch.

### REST (all zod-validated; under `/api/v1`)

| Route | Does |
|---|---|
| `GET /maps/:mapId/finale` | `FinaleState` |
| `POST /maps/:mapId/finale` | call the fight → `FinaleView` (lobby) |
| `GET /finales/:finaleId` | `FinaleView`; settles deadlines first |
| `POST /finales/:finaleId/ready` | ready (later: with a line-up) |
| `POST /finales/:finaleId/start` | start, if the lobby rule allows |
| `POST /finales/:finaleId/cancel` | the caller calls it off |
| `POST /finales/:finaleId/picks` | this seat's picks for the round |
| `POST /finales/:finaleId/ending-seen` | marks the ending watched |

`POST /battles/:battleId/actions` refuses a `finale` battle (`CONFLICT`). Dev-only, behind `HP_DEV_SQUISHY_GRANTS` with `preHandler: [requireAuth, rateLimit('dev')]`: `POST /maps/:mapId/dev/finale-unlock`.

### Events (registered in `schemas/events.ts`; all public on the patch unless noted)

`finale.unlocked` (when), `finale.called` (who, `startsAt`), `finale.readied` (seat), `finale.started` (finale, form 1's battle), `finale.picked` (seat and its picks), `finale.turned` (battle, turn, covered seats), `finale.formed` (a form or line changed: the next battle id and form), `finale.ended` (`won | lost | called-off`, `progressPercent`, the seated user ids; `bossLevel` and `litShare` stay internal), `patch.healed`. The battles service's own `battle.started` / `battle.ended` are not written for `finale` battles.

### Lock order (TECH_SPEC §7 gains step 5f)

- **5f.** The `finales` row, then its `finale_seats` rows (seat order), then the `finale_battles` row; after the battle (5) when a battle is involved, and before tiles (6).
- **Call / ready / cancel:** member row (2) → `finales`.
- **Start:** battle seats (0) for every human seat that is present, user id order → member rows (2) → `finales`, seats → insert the battle and its `finale_battles` row (rows a transaction inserts need no slot).
- **Pick / settle:** battle (5) → `finales`, seats, `finale_battles` → on a form or line change, insert the next battle → on the win, inventory grant rows (11, `lockGrantRows`) → Heart Coins (12b) → `maps` (13: `healed_at`, then the events).
- **Unlock:** in the capture's own transaction, at step 13: `UPDATE maps SET finale_unlocked_at = now WHERE id = … AND finale_unlocked_at IS NULL`, then `finale.unlocked`, before the capture's last append.
- The milestone consumer grants the track in its own transaction (1 → 11 → 12), idempotent on `(user, track, tier)`, as every track is.

### Secrets (rule 6)

Server-only: the three forms' species and moves until met (`hiddenUntilSeen`), scaling and breather formulas, `bossLevel`, `litShare`, round caps, the seed and RNG, the cover seed. The client gets `ClientBattleView` (no `rng`), the forms' move defs once met, `progressPercent`, and the public rules. A `finale/leak.test.ts` like the boss one.

## 9. Lanes

Sizes: S, M, L by diff and risk; no day estimates. Every code lane is Opus; ★ adds a Fable second reviewer on the first full review. Each lane is one fresh session and one PR titled `#186: …`.

| # | Lane | Owns | Size | Depends on | Tests |
|---|---|---|---|---|---|
| P0 | **Prototype** (branch only, not merged): E1–E3, draft forms, a throwaway sim | `packages/shared` only | M | — | the go / no-go below |
| M0 | Mockup frames (Sonnet, no code): Gap button and progress, lobby, fight with 2, 4 and 6 on the field on iPhone and iPad, breather, result card, ending storyboard, healed Gap, Bloom | Mockup Board | S | — | owner approval |
| C0 ★ | Contracts: migration 0073 and backfill, shared schemas and data schemas, events, `HP_FINALE`, TECH_SPEC §4/§5/§7 text | `db/schema.ts`, `db/migrations`, `packages/shared/src/schemas`, `config.ts`, docs | M | P0 go | `migration-0073.test.ts`, schema pins, `lock-order.test.ts` |
| F1 ★ | Engine: seats on a team side (E1–E3) | `packages/shared/src/battle` | M | C0 | §10 engine tests |
| F2 | Hollow Man forms, `FINALE_RULES`, `pnpm sim:finale` and gates | `data/server/finale.ts`, `data/server/boss-species.ts` (or a new file), `scripts/sim/finale*` | M | F1 | gates G1–G9; data pins |
| F3 | Unlock: `coloured_at` stamps, the check, boot catch-up, `GET finale`, `MapView.finale` | `modules/finale` (new), two-line hooks in `territory/repo.ts`, `maps/repo.ts`, `battles` capture finish | M | C0 | §10 unlock tests |
| F4 | Lobby: call, ready, start, cancel, tries, busy rule, push kind | `modules/finale`, `modules/push` (one kind) | M | C0 | §10 lobby tests |
| F5a ★ | Live rounds: battle port for kind `finale`, picks, settle, cover, views, WS public views | `modules/finale`, a narrow port in `modules/battles`, `ws/public-views.ts` | L | F1, F4 | §10 live tests |
| F5b | Forms, second wind, breather, caps, abandon, loss | `modules/finale` | M | F5a, F2 | §10 flow tests |
| F6 | The win: transaction, `healed_at`, strength 0, milestone track, lore page, `bloom` | `modules/finale`, `modules/hollow/repo.ts` and `modules/push/repo.ts` (one read each), `modules/milestones`, `data/milestones.ts` | M | F5b | §10 ending tests |
| U1 | Client: Gap button, progress, unlock moment, lobby sheet | `apps/client/src/finale` (new), map hooks | M | M0, F4 | model tests; iPhone note |
| U2 | Client: fight screen for several seats (HUD, timer, party picks, cover badge, breather, result card) | `apps/client/src/finale`, small exports from `battle/` | L | M0, F5a | model tests; captures |
| U3 | Client: Hollow Man battle body and arena layout for 4–6 friends; frame-time capture | `apps/client/src/battle/arena-*`, `procedural/hollow-man` | M | M0, F2 | layout tests; perf capture on iPhone and iPad |
| U4 | Ending cinematic script and a second-script player; end card | `data/cinematics`, `apps/client/src/cinematics` | M | M0, C0 | timeline tests; reduced motion |
| U5 | Healed look: Gap meadow, Bloom on Heart Seeds and homes, the title and piece art | `apps/client/src/map`, `home`, wardrobe data | M | F6 | captures |
| X1 | e2e, `changes/186-…md`, switch to `testers` | `apps/client/tests/e2e`, compose env | S | all above the cut line | §10 e2e |

**Order and parallelism.** P0 and M0 first, together. Then C0 alone (it defines contracts). Then three tracks in parallel, which touch separate folders: {F1 → F2}, {F3}, {F4}. Then F5a → F5b → F6 in sequence (one module). Client lanes run beside the server from their dependencies: U1 after F4; U2 after F5a; U3 after F2; U4 after C0; U5 after F6. X1 last. F3 and F4 both add files under `modules/finale`: F3 owns `unlock.ts` and the state route, F4 owns `lobby.ts`; F3 merges first and creates the module shell.

**P0, the prototype to do first: go / no-go.**
1. With E1–E3 applied, `golden-bytes.test.ts`, `replay-pre-190.test.ts`, `replay-pre-403.test.ts`, `team-replay.test.ts` and `effects-replay.test.ts` pass unchanged, and the public content hash is identical.
2. A 6-out battle driven only through `mergeSeatPicks` and `coverTeamPicks` replays byte-identically from setup and actions.
3. A rough sim reaches G1 and G4 for 1, 3 and 6 seats by tuning data only (no E4).
If 1 or 2 fails, stop and report. If only 3 fails, try E4 and report the cost. If B cannot pass, the coordinator takes option C to the owner as a change of requirement.

**Cut line for a smaller first release** (everything above it is "Finale v1"):
- In: P0, M0, C0, F1, F2, F3, F4, F5a, F5b, F6, U1, U2, U3, X1. The ending is a short caption card with the Keepers and their Partners over the lit Gap, the title, the Bloom flag (drawn as a simple glow), and the healed patch.
- After the line: U4 (full cinematic), U5 (meadow and Bloom art), line-up reordering in the lobby, hollowed squishies coming home in the win, "Remember the night", world-map glow (needs #183), reuse of the seat layer for #734.

## 10. Edge cases, risks, named tests

### Edge cases

- **Two Keepers call at once:** the partial unique index lets one win; the other gets the lobby.
- **A Keeper is in another battle at the start:** seated as covered; they can jump in once free.
- **A squishy in the line-up is traded, hollowed or let go mid-fight:** the battle holds its own copy of the stats, so the fight is unaffected; the fight pays that squishy nothing anyway.
- **A member leaves or is removed mid-fight:** their seat stays covered to the end; they get no rewards (checked at the win under the member row).
- **A member joins mid-fight:** no seat; they watch the banner. They are not in `finale.ended`.
- **Nightfall during the fight:** nightfall runs as usual; `litShare` was fixed at the start.
- **Content re-tuned mid-fight** (hash mismatch): the finale is called off, no try used, like a no-contest.
- **Server restart mid-fight:** all state is in rows; the next read settles the deadline.
- **Two picks from one seat:** the later one replaces the earlier until the round plays; a pick after the round played is `CONFLICT`.
- **A pick names a slot the seat doesn't own, a move it doesn't know, or the wrong move during a windup:** `BattleRuleError` → `CONFLICT`.
- **Clock skew:** the view carries the server's `now` with `deadlineAt`, as the live view does.
- **A patch of only mates and one kid who leaves:** nobody can call; nothing breaks.
- **Switch closed after an unlock:** the button and state disappear; a fight going still finishes (as bosses do).

### Risks

1. **The battles service's finish path** is 2,600 lines and assumes one Keeper on side `a`. Mitigation: `finale` battles never go through it; the port has two narrow functions (start a battle row; apply one action and, at the end, store result and log) and the generic `act` refuses the kind.
2. **A phone screen with 6 friends and a boss.** The boss HUD was hard to fit with 3 (#873, #868). Mitigation: M0 frames before any client lane; a Keeper only ever picks for their own 1–3; U3's frame-time capture gates X1.
3. **Determinism.** Mitigation: P0's checks; cover picks are concrete stored actions; no reducer RNG is touched by a timeout.
4. **Kids and timers.** 45 s with up to 3 picks is a guess. The cover is never a loss, and the timer is data.
5. **The unlock backfill** misses tiles only a mate ever held; and I could not check production data.
6. **Balance.** A party of real kids is not an AI policy. Keep the switch on `testers` until the owner's family has played it once.
7. **Healed patches lose the Long Night** and its Gap prizes (owner question 4).
8. **Deploy pipeline:** Actions and the Mac mini project. Until then nothing reaches players.
9. **Lane cost:** F5a and U2 are the lanes most likely to pass the $20 stop; split at the handoff if so.

### Named tests

- **Engine (F1):** `seats.test.ts`: "merges two seats' picks into one team choice", "returns null while a present seat owes a pick", "refuses a pick for another seat's slot", "covers a winding-up slot with its pending move and no draw", "the same seed and turn give the same cover picks". `team-six.test.ts`: "six out against a boss replays byte-identically", "a 3-out battle's bytes are unchanged". `setup-energy.test.ts`: "starts at the given energy, capped at full", "left out, energy is full and bytes are unchanged".
- **Unlock (F3):** "stamps coloured_at when land goes wild", "stamps it when a member leaves", "unlocks on the capture that colours the last tile", "does not unlock while one Gap tile was never claimed", "stays unlocked after land fades", "village, post, home and water tiles don't count", "the catch-up pass unlocks an already full patch once", "closed switch: no state, no event", "every claimable tile of a generated map is reachable (cozy 2/3/4/6, wild isle, clockwork isle)".
- **Migration (C0):** `migration-0073.test.ts`: "backfills coloured_at from captured attacks only for unowned tiles", "is idempotent", "the previous schema's queries still run".
- **Lobby (F4):** "only an unlocked, unhealed patch with a try left can be called", "two calls make one lobby", "start waits for every online Keeper or the wait", "an expired lobby uses no try", "a seated Keeper is busy for a friendly ask", "the push goes only to members who aren't connected".
- **Live (F5a):** "the round plays when every present seat has picked", "an absent seat is covered without waiting", "a silent present seat is covered at the deadline, for that round only", "a returning Keeper's pick replaces the cover", "the view never carries rng or seed" (`leak.test.ts`), "a finale replays from its battles' setups and actions".
- **Flow (F5b):** "energy carries into the next form", "a second wind keeps the form's energy", "the breather follows lit land", "the round cap moves to a second wind", "nobody left is a loss with a progress percent", "ten minutes with no human is a loss".
- **Ending (F6):** "the win heals the patch and pays every human seat once", "mates and removed members get nothing", "a healed patch's nightfall strikes nobody and has no Long Night", "a healed patch gets no dusk nudge", "the track's tier is granted once across two patches", "bloom shows on the Keeper's other patches".
- **e2e (X1):** `finale.spec.ts`: two players finish the finale together, a third seat is computer-played, one player drops mid-fight and comes back; `finale-unlock.spec.ts`: the last claim shows the button.

## 11. Owner questions

1. **What unlocks the finale?** Recommended: every claimable tile, the Gap included, has been claimed at least once; it stays unlocked. *Otherwise* ("all held at the same moment"): same day for families who keep playing, but the count goes backwards each night, a patch with an away Keeper unlocks only in the hours before 7 PM, and patches that were once full can't be found by the backfill.
2. **Is one sitting of three short battles "one tough fight"?** Recommended: yes, three forms with campfire breathers, everyone picking live each round. *Otherwise* (one unbroken battle): a new phase mechanic in the engine and a longer, riskier engine lane before anything else can start.
3. **Who has to be there?** Recommended: any one Keeper can call it; it starts when everyone online is ready or after 5 minutes; the computer plays the rest; solo is allowed. *Otherwise* (at least two humans): solo patches and one-kid-left patches can never finish, unless computer mates count as present.
4. **After the win?** Recommended: the Hollow Man softens and the patch stays playable as a healed patch where he no longer strikes (which also ends the Long Night there). *Otherwise* (he still visits, gently, or only on Long Nights): fires and rescues keep their purpose, and F6 needs a "gentle forever" rule instead of strength 0.
5. **The keepsake?** Recommended: cosmetic only: the Heartpatch Bloom on every patch, the title Hollow-Hearted Hero, a signature piece. *Otherwise* (a small perk, such as a starting decoration): one more data row and a fairness check for new siblings.
6. **How many squishies does each Keeper send out?** Recommended: at most 6 on the field: 3 each for one or two Keepers, 2 each for three, 1 each for four to six, with the rest of each team stepping in between battles. *Otherwise* (everyone's 3 out at once): up to 18 on a phone screen; needs a bench in the engine or a far bigger arena, and rounds take much longer.

## 12. Decisions to record after merge (by the coordinator)

The finale shares the team side rather than adding sides; no Colyseus; cover picks outside the reducer; the unlock rule and `coloured_at`; three forms as separate battles with carried energy; no XP, coins, potions or Heart Charms in the fight; `HP_FINALE`; lock-order step 5f; the healed patch as strength 0; the keepsake as a milestone track.
