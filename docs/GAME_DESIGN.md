# Heartpatch — Game Design Document

> Source of truth for game design. Issues link to sections here instead of restating them.
> Items marked **[DEFAULT]** are sensible starting values chosen during design; tune them in playtesting and keep them in data config, not code.

## Contents
1. [Vision](#1-vision)
2. [Lore](#2-lore)
3. [Players, maps and invites](#3-players-maps-and-invites)
4. [Squishies](#4-squishies)
5. [Elements and feelings](#5-elements-and-feelings)
6. [Battles](#6-battles)
7. [Growth: care, habitats and XP](#7-growth-care-habitats-and-xp)
8. [Evolution](#8-evolution)
9. [Breeding](#9-breeding)
10. [Trading and gifting](#10-trading-and-gifting)
11. [Territory](#11-territory)
12. [Resources](#12-resources)
13. [Home base and buildings](#13-home-base-and-buildings)
14. [The Hollow Man](#14-the-hollow-man)
15. [Seasons](#15-seasons)
16. [Lorebook and Easter eggs](#16-lorebook-and-easter-eggs)
17. [Communication](#17-communication)
18. [Accounts and safety](#18-accounts-and-safety)
19. [Visual direction](#19-visual-direction)
20. [Camera and views](#20-camera-and-views)
21. [Retention loops](#21-retention-loops)
22. [Phased roadmap](#22-phased-roadmap)
23. [Keepers and wardrobe](#23-keepers-and-wardrobe)
24. [Keeper milestones](#24-keeper-milestones)
25. [Opening cinematic](#25-opening-cinematic-the-great-scatter)
26. [Single-player tutorial](#26-single-player-tutorial-the-first-patch)
27. [Mini-boss: the BIG squishy](#27-mini-boss-the-big-squishy)

---

## 1. Vision

A bright, playful, invite-only multiplayer game for ages 10–17, played mainly on **iPhone and iPad** as an installable web app (PWA) at `play.pumpkinpatchgames.com`.

Players pick and dress up their own **Keeper** character, collect adorable **squishies**, raise and train them, evolve them into rarer and more powerful forms, build a home base where they thrive, capture territory on a shared map, and defend it from 1–3 rival players and from the **Hollow Man**.

**Long-term goal:** collect every type of squishy, defend your territory, and build the most wonderful home base in the land.

**Design pillars**
- **The squishy is the star.** Every system should make squishies feel alive, loved and worth collecting.
- **Effort is rewarded, absence is not punished.** Attentive players progress faster; no one loses what they love by missing a day.
- **Rivals, but family.** Competition drives the map; cooperation and generosity are rewarded mechanically.
- **Always something to come back for.** Timers, nightly events, seasons and secrets.

## 2. Lore

**The Heartpatch.** Long ago every squishy was born in the Heartpatch, a glowing field in a valley called **Juniper's Gap**, where the world's joy took shape. Laughter, celebrations and cozy moments bloomed into new squishies.

**The Great Scatter.** The **Hollow Man** — a being with no joy of his own — was drawn to the Heartpatch and tried to swallow it. The Heartpatch shattered into **Heart Seeds**, and squishies tumbled across the wild lands.

**Keepers.** Each player is a young Keeper (see §23 for how Keepers look and dress) who plants a Heart Seed. It grows into their **home base**, rooted in Heartpatch magic, which is why a home base can never be taken.

**Seasons.** When the world celebrates, Heartpatch magic surges and new squishies bloom: spooky ones at Halloween, cozy ones at Thanksgiving, frosty ones in winter. New seasonal content is the world growing, not something bolted on.

**Juniper's Gap** sits at the center of every map: the richest land, the hardest guardians, and the shadowy entrance to the Hollow Man's Hollow.

Tone: whimsical, warm, lightly spooky. Never gory or cruel.

New players experience this story in the opening cinematic (§25) and the tutorial (§26).

## 3. Players, maps and invites

- Up to 6 players per map (owner decision 2026-10-09, #318; patches made before it keep 4 seats). One player creates the map and is its **owner** (admin).
- Creating a map produces an **invite code**. Entering a code creates a **join request** that the owner must approve.
- Codes expire **[DEFAULT: 7 days]** and can be regenerated or revoked.
- Owner admin powers: approve/deny joins, remove a player, set the map's **PvP mode** (§11), and reset the password of a member whose game maps (tutorial maps excluded) are **all** owned by this owner (otherwise the operator resets it, §18). Mute a player and toggle free chat arrive with free chat in Phase 2 (Phase 1 has only preset messages and emoji, which rate limits cover).
- A player can be in several maps. **Per map:** squishies, territory, resources and buildings. **Per account:** Keeper, wardrobe, Patch Coins, milestones and titles (§23–24). Account-level daily caps reset at midnight in the time zone saved on the account (taken from the device at signup).
- **Multiplayer model: hybrid.**
  - The world is **persistent and asynchronous**: state lives in Postgres; timers (mining, training, care decay) resolve from timestamps.
  - Attacks on an offline defender resolve server-side using the defender's **defense stance**.
  - **Live battles** (#29, Phase 1; owner decision 2026-10-09) happen when both players are online: a friendly battle (any PvP mode; both sides earn a little XP and the winner a few coins, paid for at most **[DEFAULT: 3]** wins over the same patch-mate a day) or a live tile defense. Both players pick at the same time and the turn plays when both have; a player who runs out of time gets an AI pick for that turn, never a loss.
- Map size scales with players **[DEFAULT]**: hex radius 9 (2 players, 271 tiles), 11 (3 players, 397), 12 (4 players, 469), 16 (6 players, 817). New patches are made for 6 (#318); older ones stay at 4. Home bases are placed evenly around Juniper's Gap. A home nobody has joined yet is saved for the next Keeper: its home tiles can't be taken, faded or reclaimed, and the land around it is ordinary wild land.

## 4. Squishies

Each squishy is an instance of a **species**. Species are data, not code.

**Species fields (minimum):** `id`, `name`, `element`, `feeling` (default/base), `rarity` (common, uncommon, rare, epic, legendary, mythic, secret; mythic is the top of the ladder, secret a separate hidden tier), `season` (optional), `baseStats` (hp, attack, defense, speed), `moves`, `evolutions` (see §8), `visual` (procedural parameters, see §19), `habitatPreferences`. Spawn rules live in server-only spawn tables, not on the species, so they can't be datamined (tech spec §2). **Secret species** (rarity `secret`) and secret evolution forms are server-only too: the client receives a species definition only when the player meets it.

**Instance fields:** `id`, `speciesId`, `ownerId`, `nickname`, `level`, `xp`, `element`, `feeling` (can shift with care), `contentment`, `lastCaredAt`, `careHistoryScore`, `habitatId`, `state` (active, hollowed, in-trade…), `accessories` (items from the shared Wardrobe catalog, §23), `stats` (with small individual variance).

**Launch roster (Phase 1):** 12–15 base species across elements and feelings, plus 3–4 Halloween species.

**First squishy:** on joining a patch, a new player picks 1 of 3 starters, one per element family (a data-driven list; Puddlepuff is one). The tutorial presents the same choice as meeting their Partner (§26).

## 5. Elements and feelings

Every squishy has **one element** and **one feeling**.

**Elements [DEFAULT set]:** Fire, Water, Leaf, Frost, Spark, Stone, Shadow, Light.
**Feelings [DEFAULT set]:** Joy, Cozy, Brave, Silly, Sleepy, Spooky.

Three data tables drive combat (all JSON config in `packages/shared`):

1. **Element matrix** — attacker element vs defender element. Multipliers in the range **[DEFAULT: about 0.67× to 1.5×]**, softened so feelings can push back (tuned with the balance simulator). Standard advantage wheel (e.g. Fire > Leaf > Water > Fire).
2. **Feeling matrix** — attacker feeling vs defender feeling. Smaller range **[DEFAULT: 0.75× to 1.35×]**. This is where counters live: a plain-looking squishy with the right feeling can blunt an element disadvantage (e.g. Silly disarms Brave; Brave overwhelms Sleepy).
3. **Synergy table** — a squishy's own element × feeling combination gives a bonus or penalty **[DEFAULT: 0.85× to 1.2×]** to its stats. Harmonious combos (e.g. Spooky + Shadow, Cozy + Fire) are stronger; conflicted combos (e.g. Joy + Shadow) are weaker but may unlock unique evolution branches.

**Design intent:** no squishy is strictly best. Synergistic squishies are valuable finds; underdog counters to overpowered squishies are equally valuable.

A **balance simulator** (see issues) runs thousands of seeded battles and flags any combo with an outlier win rate.

## 6. Battles

**Turn-based**, Pokémon-style: each side picks a move per turn; speed decides order.

- Teams of up to **[DEFAULT: 3]** squishies. Swap costs a turn.
- **Pick your team.** The player picks who comes along to battles, in order (the team picker). Each squishy has **one job** at a time: on the team, a guard on watch (§11, §14), a gatherer (§12), or resting at home or in a habitat; picking a guard or a gatherer for the team takes it off that job. With nobody picked, the strongest resting squishies go, never guards or gatherers, so a new player is never stuck. The trade-off is the point: this one gathers well, that one guards well, and the strongest are needed to befriend a strong squishy.
- Each species has 2–4 moves. Moves have element, power, accuracy and optional effects (status, buffs, heal).
- **Steady and Big (owner decision 2026-10-19, #587):** every damaging move is 💥 **Big** or 🛡️ **Steady**, per species: its lowest-power attack is Steady and the rest are Big (one attack: Big), with hand fixes in battle rules. A Big move leaves its user open, so the next hit it takes is bigger; a Steady move raises its guard, so the next hit is smaller (either way, hit or miss, until that hit or a swap). Steady is also **gentle**: against a wild squishy or neutral land's guardians, the player's Steady move never tuckers it out, stopping at a sliver of energy, so it's the befriending tool. Never against a rival's guards or land, offline defense or another Keeper.
- **Damage** = `base(move power, attack, defense, level)` × element multiplier × feeling multiplier × synergy multiplier × random(0.9–1.1, seeded).
- **Engine:** a pure deterministic reducer in `packages/shared`: `(state, action) → newState`, with the seeded RNG state stored inside the battle state. The same code runs in live battles, offline raid resolution, client previews and the balance simulator. Every battle can be replayed from its seed and action log (server-side only; the seed and RNG state never reach clients).
- **PvE:** wild squishies and tile guardians use a simple AI.
- **Offline defense:** the defender's squishies are controlled by an AI following their **defense stance** (aggressive, defensive, balanced).
- **Capture:** weakening a wild squishy and using a **Heart Charm** (craftable) gives a capture chance that rises as its HP drops.
- **Befriending land guardians (owner decision, #279):** a Heart Charm works on neutral land's guardians too, with the same odds, one charm a try. A guardian who says yes joins the player and leaves the fight like a tuckered-out one, so the next guardian steps in; befriending the last one claims the tile. It joins one evolution back from the form it fought as (an evolved Juniper's Gap guardian joins as the form before it; a base form stays itself), below that form's next evolution. A guardian a player has befriended stays out of that player's later fights on that tile for the rest of the guardian window, like a wild squishy; the others still defend (owner decisions 2026-10-08). It counts for the catalog and the Heart Charm milestones; the claim pays and drops as any claim does, nothing extra for the friends. A rival's squishies and fences can never be befriended.
- **No re-fighting for XP, and no getting stuck:** a wild squishy you beat without befriending, lose to or run from wanders off for you for the rest of its spawn window, so the next one you find is someone new. A tie leaves it there. Other players can still find it. On the Tutorial Glade only befriending moves one on, so a new player can always try again.
- **Rarer wild squishies are a step harder:** rare and rarer base forms have bigger stats, so at your Partner's level they're a real challenge. A team is the way to take them on, and battle potions are coming (#214) (owner decision 2026-10-07).
- Battles are never violent: squishies get "tuckered out", not hurt.

## 7. Growth: care, habitats and XP

**XP gained = battle XP × care multiplier × habitat multiplier**

- **Care multiplier.** Care actions (**feed, pet, play**, and the rare Heart Snack below) raise **contentment** (0–100). Contentment decays slowly over real time **[DEFAULT: ~24h from full to baseline]**, but only while a squishy rests or gathers a resource it has no knack for (owner decision 2026-10-11, #376). A job that suits it holds contentment steady (it never raises it; only care does): the team, standing watch, Training (until its XP is full), and gathering a resource it's Good or Great at (until its basket is full, the land is lost or the resource goes out of season). A job that has stopped working counts as resting. Multiplier **[DEFAULT: 1.0× to 1.75×]**. A new squishy starts at contentment **[DEFAULT: 50]** ("Feeling okay!"), not at the baseline.
- **Habitat multiplier.** Habitats carry element and feeling tags. A squishy housed in a matching habitat gets **[DEFAULT: up to 1.75×]**. A mismatch gives 1.0×. A squishy is either housed in a habitat or standing watch (§14), not both.
- **Floor of 1.0×.** Neglect never weakens or sickens a squishy; it only means no bonus. Combat alone always advances a squishy, just more slowly.
- **Cap.** Combined multiplier capped at **[DEFAULT: 3×]**.
- **Implementation:** no ticking simulation. Store a checkpoint (contentment and when), written at every care action and job change; compute current contentment lazily on read from the time since, leaving out the stretches its job held it steady. Whether a job suits it is worked out on the server. Care can't be tap-spammed: each squishy's returns shrink as the day's actions pile up (below), and the server ignores a repeat of the same action within about 10 seconds so one stroke counts once.
- **Diminishing returns:** the first **[DEFAULT: 3]** care actions per squishy per day give full contentment; later ones give less (50%, then 25%, then 10%). Patch Coins from care are capped per account per day **[DEFAULT: 10]**, and only full-value actions earn one. Attentive play is rewarded without turning care into a chore that favours whoever has the most screen time.
- **Heart Snack (rare treat).** A care button that costs **[DEFAULT: 3]** Heartdust and adds **[DEFAULT: 25]** contentment. It always counts in full, sits outside the day's diminishing returns and earns no Patch Coins, so Heartdust from rescues has a use (owner decision 2026-10-06).
- **Why three everyday actions:** each maps to close-up gestures (§20): drag a treat → **feed**, stroke → **pet**, tap to boop or pinch to tickle → **play**. Each also has a visible button. This keeps care easy to pick up. Training is the **Training Grounds** building (§13), not a care button. Grooming returns with squishy dress-up (Phase 2). Care actions are data, so adding one later needs no engine change.
- **Levels and pace.** Levels go up to 100. Wild squishies match the player's Partner at **[DEFAULT: −2 to +0]** of its level, so a lone Partner beats an ordinary one about 75% of the time as it grows (owner decision 2026-10-07). The XP curve steepens past level 16 (when starters reach their kid stage) and again past 30, so 30–100 is a long tail rather than a first-week sprint. A befriended squishy joins at most **[DEFAULT: 1]** level below its first evolution, so it grows up by training rather than by being caught. Battle XP tires out over a day: each squishy gets full XP for its first **[DEFAULT: 7]** wins of the map-local day, then **[DEFAULT: 10%]**, so playing all day doesn't race far ahead (owner decisions 2026-10-06). Squishies on the team that never came out (the bench) get **[DEFAULT: 50%]** of the best award on their side, through their own care and their own falloff, and a win they were cheered on from the bench fills one of their daily slots too (#732, owner decision 2026-11-15). `pnpm sim:progression` shows the pace day by day.
- Care history (a rolling score over the squishy's life) feeds evolution odds (§8).

## 8. Evolution

Squishies evolve at level thresholds through **four stages: baby → kid → teen → grown-up** (owner decisions 2026-10-12, #443). Each stage is a bit bigger and fiercer, and stays cute (ART_BIBLE §1.3). For a line whose baby first evolves at level E (by default 16 common, 18 uncommon, 22 rare, 26 epic, 30 legendary; secret Heartlet 25):

- **Kid** at **E**: one shared form, the same rarity as the baby.
- **Teen** at **E + 8 [DEFAULT]**: the step that **branches**, one rarity step up. Today's two evolved forms of each line are its teens.
- **Grown-up** at **E + 20 [DEFAULT]**: one per teen, so the branch the kid grew into decides it; one more rarity step, capped at legendary.

Kids land in batches (#443): until a line's kid ships, its baby evolves straight to its teens at E.

The teen step **branches by feeling plus rare conditions**, and the whole environment the player builds influences the outcome.

When a squishy is ready, the server rolls a **weighted table** of possible forms for that species:

- **Dominant feeling** at evolution time (shaped by care and habitat) sets the base branch.
- **Home Base Harmony** (Phase 3; a cached score for habitat variety, upkeep, Hearthfire coverage, decorations and play areas) raises rare-form odds.
- **Care quality** over the squishy's lifetime raises rare-form odds.
- **Rare conditions** unlock secret branches: season, time of day, nearby buildings, battle feats, Easter-egg triggers.

**Guardrails**
- **Hints, not a slot machine.** In-game "whispers" and Lorebook pages hint at conditions ("this squishy seems to love moonlight…").
- **Pity protection.** Each common result for a well-cared-for squishy slightly raises that player's next rare roll odds.
- Rolls are server-side with a seeded RNG; inputs are logged so any result can be explained and replayed.

**Phase 1** ships the kid forms and the branching teen step (feeling-aimed odds, whispers and pity, #32; the 8 wave-1 lines get a kid and a single teen, and their branch teens follow in Phase 2); a line whose grown-up hasn't shipped yet stops at its teen ("Fully evolved") and evolves on its next XP once the grown-up lands. **Phase 2** adds the grown-ups. A squishy never goes back a stage: one that grew up before its line's kid existed keeps its form.

## 9. Breeding

(Phase 3.) A **Nursery** building pairs two squishies to produce an egg.

- **Trait inheritance (common):** the egg's species comes from a parent; element from one parent and feeling from the other, enabling combos not found in the wild.
- **Hybrid species (rarer):** specific parent pairings produce species that exist only through breeding.
- Nursery quality and Home Base Harmony raise hybrid odds (same weighted-roll system as evolution).
- Eggs hatch on a timer; cooldowns per parent.

## 10. Trading and gifting

(Phase 2.)

- **Trades** use **escrow**: both offers lock the squishies/items; a single database transaction swaps ownership or nothing changes. An append-only trade ledger records every trade.
- **Fair trade bonus:** each squishy has a server-computed value (rarity, level, synergy, evolution stage). If both sides are within **[DEFAULT: ±15%]**, both players get a bonus (XP, resources or Harmony).
- **Generosity:** gifting builds **warmth** with that player. Warmth strengthens the "family love" defense against the Hollow Man (§14) when territories are near each other.
- **Anti-farming:** diminishing returns and a per-pair daily cap on bonuses.
- **Clothing** trades and gifts use the same flow, bonuses and caps (see §23). Milestone items are account-bound.
- **Regret window:** lopsided trades show a gentle "Are you sure?" with a value comparison. Traded squishies have a **24h take-back window**.
- **Trading posts (owner decisions on #30, 2026-10-07/08; built in parts, #269 first).** Trades and gifts happen only between members of a patch, and wait at **trading posts** until picked up. Every patch map has **[DEFAULT: 4]** posts, or one per seat on a 6-seat patch (#318): shared tiles nobody can ever claim, own, fence, build on or gather, placed fairly at mapgen so every home slot has one within **[DEFAULT: 5]** steps of its Heart Seed and every home's nearest post is the same distance away (older patches get theirs at the next server start, on free neutral land only). A post whose tile touches your land joined to home is part of your community; any other post needs a **journey** battle on every visit, harder the further it is from your nearest land (#270).
- **Journeys (#270).** The trail squishies' level is **[DEFAULT: 4 + 2 × the distance]** from your nearest land, with no cap, so a far post can be out of reach until your team grows; levels don't follow your Partner, so a far post gets easier as your team does. **[DEFAULT: 1]** trail squishy at 1–2 tiles, **2** at 3–5 and **3** from 6. They're common and uncommon base forms, the same team for you, that post and a **[DEFAULT: 4 h]** window, so trying again can't reroll them, and they can't be befriended. A journey uses none of your daily tries and starts no rest on any land; it pays XP like a wild win (the daily falloff applies) and no coins, and losing costs nothing. A win opens the post for you for **[DEFAULT: 20 minutes]**. `pnpm sim:progression` reports the win rate by distance for a casual and an engaged kid: a casual kid wins the trip to the nearest post (4 tiles or less) at least 60 % of the time from day 3.
- **Trades, gifts and the mailbox (#271).** At a post you can use, a post's screen has **Trade**, **Gift** and **Mailbox** tabs. A trade offer names what you give and what you'd like from one patch-mate, up to **[DEFAULT: 3]** squishies and **[DEFAULT: 6]** things a side, with an optional quick-message note (never typed text). What you give is held safely the moment you send: a squishy leaves its job and waits, items leave your bag, a clothing piece is held. Your patch-mate says yes at a post (both sides move at once: theirs comes to you, yours lands with them now) or no thanks from anywhere; you can call it off from anywhere; an offer nobody answers in **[DEFAULT: 3 days]** goes home by itself. A **gift** asks for nothing back and waits in their mailbox; picking it up is the yes, and they may say no thanks. Your **mailbox** is yours on the patch, not one post's: any post you can use opens it, and things that come back to you (a no, a call-off, a time-out, the owner switching trading off, or someone leaving) go straight to your bag or wardrobe with a little note. Up to **[DEFAULT: 5]** open offers each, one per patch-mate each way. Your patch starter, a busy squishy and your last squishy at home stay; tools and account-bound clothing never trade; coins never trade. The patch owner can switch trading off. Bonuses, the take-back window, warmth and the post shop come next (#272, #273).
- **The trade screen and the fairness meter (#305; owner picks on the mockup, 2026-10-09).** The Trade tab shows my things and the patch-mate's side by side, in two columns on every device. Colours go by role, not by player: **mint is always you, lilac is always the patch-mate** (there's no Keeper colour yet). Each side has its own filter (All, Squishies, Items, Clothing) and sort (A–Z, Rarest, Newest), kept while the screen is open. What you've picked is pinned at the bottom ("You give" ⇄ "You get") with each side's **1–5 hearts** (never numbers) and a meter whose heart slides toward whoever gets more: "Fair trade! 💛" within **[DEFAULT: ±15%]**, else "Tips toward you" or "Tips toward <name>". From **[DEFAULT: 2×]** it's lopsided, and a friendly nudge offers a shortcut to ask for more or add something, never blocking the send. The offer card the patch-mate gets shows the same meter from their side, with a calm note instead of a button. Values come from rarity, evolution stage, synergy and level (squishies), each item, and clothing rarity; a species you haven't met counts as a plain middle value. The meter is only a display; #272's bonuses use the same values on the server. On an iPad in landscape the post's side panel is wider (640) so both columns fit.

## 11. Territory

- The map is a **hex grid** (axial coordinates `q, r`). Each tile has terrain, owner, state and optional resource node / guardian.
- **Capture:** defeat the tile's wild guardians or the rival squishies defending it. On a rival's tile, every defender (a squishy on watch, or the land's guardians standing in) fights at least at that Keeper's **Partner level + [DEFAULT: 3]** (`TERRITORY_RULES.guardLevel.partnerBonus`; owner decision 2026-10-18, #529). Only the battle is lifted: the squishy's own level never changes. A Keeper with no Partner on the patch uses their strongest active squishy; with no active squishies, there's no floor. A Partner in the Hollow still counts. Neutral land's guardians fight at their own levels, so befriending them is unchanged.
- **Expansion rule:** you may attack tiles **adjacent to your territory** or **within an outpost's reach** (outposts: Phase 2).
- **Home base:** the Heart Seed tile and its surrounding ring are permanently owned and can never be captured. You can lose territory right up to your home base.
- **Guaranteed home resources:** every home ring contains a Timber node, a Stone node, an **Emberwood** node and a farm plot (Treats), regardless of the ring's terrain, so a player can always fuel their Hearthfires and feed their squishies, however much land they lose. It also has two **seasonal** nodes (owner decision 2026-10-06): a **pumpkin patch** (Pumpkins, with Witch Dust) and a **leaf pile** (Magic Fallen Leaves). Each one only shows and gathers in its season (§15), so every kid can carve a Jack-o'-Lantern without map luck. Its middle spot stays reserved all year. Patches made before these nodes get them the next time the patch or a home is read, on a ring tile picked by the map seed; if a building stands in that tile's middle, it moves to a free spot beside it on the same tile, keeping everything.
- **Connected supply (Phase 2):** owned tiles must connect to the home base. After each capture, run BFS from the home base; unreached tiles become **stranded** and fade to neutral over **[DEFAULT: 36h]** unless reconnected.
- **Raid rules [DEFAULT]:** a tile can't be re-attacked for 4h after a battle on it; new players get a 48h protection shield; each player gets **[DEFAULT: 5]** attack attempts per map-local day (refills daily; owner decision 2026-10-06, was 10). Starting a tile battle (neutral or rival) uses an attempt and starts the tile cooldown; wild encounters and rescues don't use attempts. **Leaving** a battle means an explicit forfeit or no action for **[DEFAULT: 10 minutes]**, and counts as a loss. A dropped connection (app backgrounded, a phone call) resumes where it left off, because battle state lives on the server. On a fenced tile, the squishy that broke the fence sits out the guard battle that finishes the challenge, however the team is re-picked; once the Keep going window lapses, the next challenge is an ordinary one with the whole team, after the tile's rest (owner decision 2026-10-18, #529).
- **PvP mode (map owner setting) [DEFAULT: Gentle]:** families have kids of very different ages and schedules, so rivalry must never turn into one player farming another.
  - **On:** rival tiles can be challenged; a defender can lose at most **[DEFAULT: 3]** tiles per map-local day. Once a defender reaches the cap, challenges against them are blocked for the day (they don't use up attempts).
  - **Gentle (default):** as On, but a defender can lose at most **[DEFAULT: 1]** tile per map-local day, and challenging a player with far less territory (under **[DEFAULT: half]** of yours, home rings not counted) earns **[DEFAULT: 50%]** rewards, battle XP included (the result card shows the reduced XP).
  - **Off:** no player-vs-player challenges. Players race for neutral land and work together against the Hollow Man.
- **Land that misses you (owner decision 2026-10-06):** land is tended, not finished. Claiming a tile tends it, and **Visit** tends all of a player's land at once. Land untended for **[DEFAULT: 4 days]** starts to fade and its owner sees "Some land misses you!". Land untended for **[DEFAULT: 12 days]** can go wild again at nightfall: it turns neutral and its guardians come back, at most **[DEFAULT: 2]** of a player's tiles a night in Gentle (**[DEFAULT: 3]** in On and Off), farthest from home first. The home ring and the ring right outside it (**[DEFAULT: 2 tiles]** from the Heart Seed) never fade, so a week away never costs land and a returning player always has a home patch. Only the owner sees their own land fading. `pnpm sim:map-fill` models it.
- Hearthfire safe radii are measured in hex tiles (§14).
- **Exploring your land (#199, owner design 2026-10-07):** on a tile they own (home ring included; not Juniper's Gap in Phase 1), a player taps **Explore** and walks their Keeper around the tile up close. The team waits at home (owner decision 2026-10-14, for performance) and still gets each search's XP. Each tile has a fixed set of **search spots** from its terrain's prop kit (8–14, by terrain), the same for everyone and never moved by buildings. Searching a spot plays a short touch mini-interaction and the server rolls what's found: resources, now and then a lore page, Heartdust or a piece of clothing. Each search gives every team squishy a little plain XP (held to the `sim:progression` gate) and counts towards the Keeper's **Seeker** milestone track (§24).
  - **Tools** are crafted (recipe book) and wear out: a Shovel digs mounds (20 digs), a Snorkel dives to bubble springs and reed beds under a lake (20), a Walking Stick hikes up to lookouts and pokes snow drifts on the mountain trail (10; 2 Timber and 1 Greens) and a Lantern lights the dark nooks of the hills cave (15). Cairns (stack a stone) and glow mushrooms (boop the caps) are searched by hand. Hands lift rocks and logs and shake trees and flower beds. Meadows, forests and pumpkin fields want hands and a Shovel; lakes a Snorkel; mountains a Walking Stick; hills a Lantern. Mountains are a trail and hills are a cave (#335), in the same soft meadow style, under a sky that follows the patch's time of day. (#335: the Snorkel and Walking Stick were the Net and Rope, renamed in place, so players kept their uses.) Every mini-interaction has an easy way (a tap or a hold), so nobody gets stuck.
  - Progress is per player per tile and is kept if the tile is lost and won back; a rival who takes it explores their own fresh set.
- **Homesteads (#199, owner decisions 2026-10-07):** a tile its owner has fully explored joins their home as a **homestead** if it borders the home ring or another homestead, so home grows outward as one shape. A joined homestead keeps its land yield and gives **+1 a gather cycle** (squishy and Keeper; `// TUNE:`, sized with `pnpm sim:economy`). It can still be challenged and captured, needs a Hearthfire at night like any land, never fades, and takes no home buildings in Phase 1 except **Training Grounds** (§13; owner decision 2026-10-08, #277). A homestead cut off from home by a capture **naps**: its gatherers earn nothing until it joins up again. Winning a lost homestead back makes it a homestead again at once.

## 12. Resources

Resources vary by terrain, making certain tiles worth fighting over.

| Resource | Source | Use |
|---|---|---|
| Timber | Forest | Basic building |
| Stone | Hills, Stone nodes | Basic building |
| Emberwood | Old forest | Hearthfire fuel (nightly upkeep) |
| Glimmer | Mountains, caves | Hearthfire level 3, advanced habitats, decorations |
| Heartdust | Rescuing Hollowed squishies, events | Heart Snack (care), nurseries, evolution boosters (rare) |
| Treats | Grown on farm plots (the best way), or cooked from Greens at home (2 Greens → 3 Treats) (#238) | Feeding squishies, raising care |
| Water | A well on every lake (#238) | Moats; freezing into Ice; later, watering farm plots |
| Greens | Meadow land, worked by a squishy gatherer; a Greens spot on about 1 forest in 4 (#238) | Hedges and Bramble Hedges; cooking Treats |
| Ice | Mountain land, worked by a squishy gatherer, or 3 Water frozen at home (half the time with a Frost squishy on your team) (#238) | Ice Walls |

**Seasonal resources** (special uses, see §15): Pumpkins, Witch Dust, Magic Fallen Leaves, Turkey Feathers, Presents, Fireworks.

Gathering is timer-based (start a gather on an owned node; when it's done it goes straight into your bag), computed from timestamps.

**Recipe book.** Every craft recipe and every building you can put up has a page. A page opens the first time your account has collected everything it needs, on any patch, and stays open. The Heart Charm, the Hearthfire and both habitats are open from the start (the tutorial uses them). A sealed page can't be crafted or built yet and shows a short hint about where its missing pieces turn up (DECISIONS "Recipe book and unlocks"). One thing cooks at a time per patch; the book shows what's cooking with a countdown, and it pops into your bag when it's done. Batches happen only in the Crafting Factory (§13), which the book offers as **Queue in Factory** next to **Make it** once one is built.

**Squishy gatherers.** The Keeper still gathers by hand. On top of that, each squishy given the gatherer job works one more tile of the player's land **on its own, again and again**, until it's moved: a spot in the home ring, or **owned territory** outside the home base, which yields its terrain's **primary resource** (meadow → Greens, forest → Timber, old forest → Emberwood, hills → Stone, mountains → Ice, lake → Water, pumpkin fields → Pumpkins in season; `JOB_RULES.terrainYields`, **[DEFAULT]**). Gather spots are the rarer **secondary** (Glimmer and Stone on mountains, Greens on some forests). **Out on the land, squishies gather the land's main resource; spots are the Keeper's.** In the home ring, a squishy works its spot (home land itself yields nothing). Juniper's Gap has no land yield, so a squishy there works its spot, as before. Treats are cooked from Greens or grown on farm plots (the nesting economy, owner decision on #238). More squishies and more land mean more resources, which is why capturing squishies and holding territory both matter.

- One gatherer per tile, one job per squishy. A squishy's gather takes about **[DEFAULT: twice]** the Keeper's time per cycle; finished cycles go into the bag by themselves; if nobody visits, up to **[DEFAULT: 4]** wait, then it naps until you're back.
- **Matches gather faster**, like the habitat match (§7): a squishy whose element (or a Halloween squishy, for Pumpkins) matches the resource is 1.35× as quick, and 1.75× when its feeling matches too (Leaf/Brave → Timber, Stone/Sleepy → Stone, Fire/Cozy → Emberwood, Light or Spark/Joy → Glimmer, Water/Silly → Water, Leaf/Cozy → Greens, Frost/Sleepy → Ice, Shadow or Halloween/Spooky → Pumpkins; **[DEFAULT]**). The job board shows each squishy's best jobs: "Great at gathering Timber 🪵", "Strong fighter 💪".
- Taking a gatherer off its tile puts what it had ready in the bag; a half-done gather is let go. If its land changes hands, what it finished before then still goes in the bag; the unfinished cycle is lost, as with the Keeper's own gathers.
- **Night risk:** a gatherer spends the night on its tile, so outside a lit Hearthfire's safe radius it's exposed to the Hollow Man like any squishy outside the firelight (§14). The job board warns before assigning.

## 13. Home base and buildings

The home base is where squishies live, train, play, breed and hang out to be admired.

- **The Heart Seed keeps home safe (owner decision 2026-10-07).** Every home tile is always safe at nightfall, fire or no fire; it's the ultimate, permanent hearthfire.
- **Hearthfire:** stands only on **captured land** (an owned tile outside the home base), **one per tile, in the tile's middle**; a tile whose middle holds a resource can't take one, but a fire next door reaches it. It projects a safe radius (in tiles) against the Hollow Man, burns one night of Emberwood at each nightfall and stores several nights of fuel (§14). It's built, fuelled, upgraded and taken down from that tile's panel on the map; **Fuel all fires** on the home screen tops up every fire on your land in one tap, the lowest first, a night at a time, as far as the bag goes. The home build sheet says where fires go. A fire on land you lose (a rival wins it, it goes wild, or you leave the patch) comes down and gives back what taking it down would (half of what it cost, upgrades included) plus all its unburned fuel, with a line in the Challenge report or the welcome-back card. Fires that stood at home before this rule packed up and gave back **everything** spent on them, unburned fuel included, with a one-time note on the morning report (owner decision 2026-10-07).
- **Habitats:** tagged by element/feeling (e.g. Frost Grotto, Cozy Meadow, Ember Den, Glimmer Cave). Each has capacity. Matching squishies get the habitat multiplier. A housed squishy can't stand watch on a tile (§14).
- **Crafting Factory (#294, owner decisions 2026-10-08):** a homestead building (#295: one building a tile, so it moved off home), one per player per patch, built from the tile's Build sheet and opened from its tile card, that makes batches of the pot's recipes while the kid is away. Level 1 runs **2** batches at once, level 2 **3**, level 3 **4** (costs `// TUNE:`, set by `pnpm sim:factory`: a casual kid builds level 1 in their first week). A batch is one recipe, as many as the bag can pay for (up to a sane 999), paid up front; the same recipe can run in two batches. Things finish one at a time at the recipe's own speed (a speed-up like Frozen Water's Frost squishy is fixed when the batch starts) and land in the bag by themselves. Only open recipe pages can be queued; a seasonal recipe only starts in season, and a batch started in season finishes after. **Stop** keeps what's made and gives back everything not finished, the one being made too. Upgrades keep batches going; taking the Factory down stops its batches the same way, plus the usual half back. If its land is lost (captured, or gone wild), everything comes back (owner decision 2026-10-11): the full build and upgrade cost, what its batches made, and every unfinished batch's inputs; a player who leaves the patch gets the usual half, like any building they leave behind. After 30 minutes or more away, a **Welcome back!** card lists what it made. The pot stays as it is: one thing at a time, for quick crafts and the tutorial.
- **Training Grounds:** passive XP trickle for assigned squishies (small): a **Train** job on the job board, **[DEFAULT: 5 XP an hour, room for 2]** (level 2: 8 an hour, room for 3), at most **[DEFAULT: 24 h]** waiting, landing by itself like gathered things. Plain XP: no care bonus, and it isn't a battle win, so the daily battle-XP falloff doesn't apply (owner decisions 2026-10-06). **They stand only on homesteads** (§11), on a ring spot, **[DEFAULT: 1]** per homestead tile, built from that tile's panel on the map (owner decision 2026-10-08, #277; habitats stay home-only). A trainee sleeps on its homestead and leaves its habitat bed, so it needs a lit fire's light like a gatherer; the job board says whether each one is lit before assigning ("It's dark here at night…"). A homestead cut off from home naps: its trainees keep their job and earn nothing until it joins up again, and nobody new starts there. A homestead captured or won back by the Hollow Man loses its Training Grounds at the take-down share, its trainees landing what they earned first. Training Grounds that stood at home before this rule packed up and gave back **everything** spent on them, their trainees' XP landing first, with a one-time note on the morning report.
- **The Keeper's house (#381, owner decisions 2026-10-11):** a walk-around dollhouse that grows out of the Heart Seed. It has **its own level** (everyone starts with the Snug, free) and the **Heart Seed level caps it**. Each level adds one named room with beds (the Snug, the Playroom, the Kitchen upstairs, and the two-storey **Heart Hall**, the hard-won final level). Growing it is **unlock, then build**: meet every requirement (your home base, your residents' wellbeing, your patch-mates, your land), then spend resources. A few favourite squishies **also** move in as residents (their habitat and job stay as they are) and their happiness fades more slowly at home. The house never changes where a squishy sleeps at night. Behind a switch until it ships (`HP_HOUSE`).
- **Play areas and decorations:** raise Harmony (Phase 3) and give squishies cute idle behavior.
- **Nursery** (Phase 3), **Noise buildings** (bells, drums, squishy choir) for extra Hollow Man deterrence.
- Home buildings are placed on a grid within home-base tiles, on **typed spots** (#204): a tile's middle is its centre spot (the Heart Seed, a resource node, or a centre building such as a Hearthfire on land), and habitats and Training Grounds go on the six ring spots around it. Upgrade levels increase capacity/radius. **Upgrade** on a building's card pays the next level's cost and raises it at once: Hearthfire levels reach 1, 1 and 2 tiles, and level 3 needs a Glimmer (owner decision 2026-10-08, #277: every bit of land needs a fire's light, so one fire covers less); habitats and Training Grounds get more room. Taking one down gives back half of everything spent on it, upgrades included.

## 14. The Hollow Man

The shared threat and the heart of the lore. Tall, flickering silhouette with glowing eyes — spooky, never gory. Strongest in October.

**His rules → mechanics**

- **He grows bolder (owner decisions 2026-10-08, #277, replacing "he only needs one").** Each night at **nightfall [DEFAULT: 7:00 PM in the map's time zone]** a server job runs per map, early enough for kids to watch. For each Keeper it rolls how many times he **strikes** tonight, from a curve in data counted from the night they joined: nights 1–2 grace (**Watching**); nights 3–6 a rising chance (25 % to 100 %) of one strike (**Curious**); nights 7–13 one, plus a rising chance of a second (**Bold**); from night 14 up to three (**Boldest**, 100 / 100 / 50 %). Gentle patches cap him at one strike for good. Each strike takes one **exposed** squishy (picked by a seeded roll the player can't see) and wins back one **dark tile** (owned land outside home with no lit fire's light, farthest from home first), which goes wild through the untended-land path (§11): its guards go home, and its fires, fences and Training Grounds come down for their take-down share. A homestead keeps its explore progress, so winning it back makes it a homestead again at once. Land claimed since the last nightfall is safe on its first night, and land no fire could ever light (every tile a fire could stand on within reach has a node in its middle) is skipped until land can be cleared (#242). Across his reclaims and untended land, a Keeper loses at most **[DEFAULT: 3]** tiles a night. Kids see the stage name (with moon icons), never the numbers. An operator can scale his chances per patch (the admin console's "Hollow Man strength", 0–300 %; 0 turns him off) without a deploy; it never raises the caps. Tutorial maps take nothing. If the server was down, only the latest missed night runs, and a map's first night is the first nightfall after its first member joined (that's when the map starts running; each player's own grace is below).
- **The walk.** From 7:00 to 7:30 PM the map dims and he drifts along each Keeper's border, backing away from lit tiles ("The fire's too bright!", a narrator caption: he never speaks); at 7:30 he reaches the dark spots. It's a show the client plays from the night's outcome, decided at 7:00 PM; kids who open the app later see a short replay at the top of the morning report. Everyone on the patch sees every Keeper's walk on the map, but never another's report or which squishy was taken.
- **"…but never your last friend."** He never takes a player's last active squishy (one that isn't already in the Hollow, wherever it sleeps), so a player always has someone to play with and to go and rescue the others. The morning report still says he came by (owner decision 2026-10-05).
- **First-night grace [DEFAULT: 2 nightfalls]:** he skips a player for their first 2 nightfalls after joining a patch, so someone who joins at 6:55 PM with no fire yet loses nothing. A cozy hint tells them to light a fire when one of their gatherers or guards would spend the night out in the dark.
- **Exposure:** a squishy spends the night in its habitat's tile, or at its owner's Heart Seed if it has no habitat; a gatherer (§12) spends it on the tile it works, a trainee on its Training Grounds' homestead (§13), and a guard on the tile it stands watch on. Home tiles are always safe (the Heart Seed, §13). Any other tile is exposed if it's outside every lit Hearthfire's safe radius (noise coverage joins in once noise buildings exist), or if the fire there has gone out. So only a gatherer, trainee or guard out on dark land can be taken.
- **Defenders stand watch, in the firelight (owner decision 2026-10-07, superseding "guards are safe on watch"):** squishies stationed to defend an owned tile are on watch, and a guard needs a lit Hearthfire's reach like a gatherer does: on a tile no lit fire reaches, it's exposed. A guard taken to the Hollow leaves the watch that same nightfall, and its tile falls back to its land's guardians, as with any guard that can't stand watch. Those guardians fight at the owner's guard level floor too (§11), so a dark tile is never softer than its Keeper's progress. The tile panel warns before a guard stands in the dark ("It's dark here at night. Build a fire nearby to keep your guard safe! 🔥"), and the "light a fire" nudge counts guards too. A squishy on watch isn't housed in a habitat, and a housed one isn't on watch. Holding territory never has to cost a squishy, so the Hollow Man stays a planning challenge (light fires on your land, keep guards and gatherers inside their light), not a daily loss.
- **"Keep the fire lit."** Hearthfires store up to **[DEFAULT: 8 nights]** of Emberwood (owner decision 2026-10-08, #277: a full week away, home after 7 PM, keeps every fire lit). At each nightfall: if the fire has fuel for tonight, it burns one night's worth and protects tonight; otherwise it goes out. Stocking up teaches planning ahead: an active player tops up in seconds, and a player who misses a few days comes back to a fire that's still lit. The fire shows its remaining nights clearly (e.g. "3 nights left").
- **Absence is not punished (pillar 2).** Squishies at home are always safe, however long the player is away; only a gatherer or guard the player sent out onto land past the firelight can be taken. If a player is away longer than their stored fuel lasts, fires on their land go out: gatherers and guards there become exposed, and he can win the dark land back, a little a night within the cap above. Taken squishies can always be rescued.
- **Repelled by noise.** Noise buildings extend protection.
- **Repelled by family love.** (Phase 2) Warmth between players with nearby territories reduces his reach.
- **"Never look too long."** (Phase 2 polish) Keeping the camera locked on him when he appears makes nearby squishies start to drift toward him.
- **Hollowed squishies** turn grey and are taken to **the Hollow** (entrance in Juniper's Gap). They are **never permanently lost**: a player rescues them via a rescue expedition (a special battle against shadow guardians, sized just under the player's strongest squishy, drawn as the Nookling shape in a dark lavender, softly glowing tint; if every squishy is in the Hollow, the one being rescued fights), started from anywhere: the Hollow's entrance is in Juniper's Gap, but reaching it doesn't require owning nearby land. Rescue rewards Heartdust, capped at **[DEFAULT: 1]** rescue reward per player per day so exposing squishies on purpose isn't a farm.
- Morning summary: "The Hollow Man visited last night…" shown on next login, covering the last 3 nights (push notification in Phase 3).

## 15. Seasons

Seasons are date windows in config (with time zone). Resource nodes, recipes, spawn tables and evolution branches carry an optional `season` tag. A dev-only date override lets any season be tested early.

**Windows may overlap** (New Year already overlaps Christmas). When two seasons are active, content tagged with either is available.

**Window format:** each season has a **recurring month-day window** (e.g. `10-01` to `11-02`, in the map's time zone) plus optional **per-year overrides** (e.g. `2026: 10-01 to 11-09`). A one-year change is a data edit that doesn't affect future years. A window whose end is earlier than its start (New Year, `12-31` to `01-02`) wraps into the next year; its per-year override is keyed by the start year.

**2026 launch:** the Halloween window is extended to **[DEFAULT: Nov 9, 2026]** via a 2026 override so the first playable gets a full Halloween run.

| Season | Window [DEFAULT] | Resources | Specials |
|---|---|---|---|
| Halloween | Oct 1 – Nov 2 (2026: Nov 9) | Pumpkins, Witch Dust | Jack-o'-Lantern Hearthfires (extra-bright, scare the Hollow Man); spooky squishies and evolutions; Hollow Man at full strength |
| Thanksgiving | Nov 3 – Nov 30 | Magic Fallen Leaves (the home leaf pile; a bonus on Timber gathers), Turkey Feathers | Cozy habitats; Harvest Feast tables (hosting another player = big warmth bonus) |
| Christmas / Winter | Dec 1 – Dec 31 | Presents | Presents open for random drops; gifting an unopened present doubles warmth; frosty squishies |
| New Year | Dec 31 – Jan 2 | Fireworks | Fireworks are noise (Hollow Man repellent); midnight countdown event |

**Rules:** presents are **earned only, never bought**, and each shows its possible contents. Leftover seasonal resources carry over as **keepsakes**; their special recipes only unlock during their season. A Jack-o'-Lantern Hearthfire already built keeps protecting after Halloween (radius 2).

Each season also brings **seasonal clothing** (§23), obtainable only during that season and wearable forever.

There are **no real-money purchases** in Heartpatch. The only currency, **Patch Coins**, is earned in play (§23).

## 16. Lorebook and Easter eggs

A second collection alongside the squishy catalog.

- **Hidden lore pages** unlock when players capture certain tiles or meet conditions: journal scraps from old Juniper's Gap, tiny paw prints leading to a mysteriously tidied clearing, a sketch of two watchful dogs by a fire.
- **The forest chihuahuas** — benevolent spirits said to guard the old Gap — are never NPCs. They appear only as lore, ambient glimpses (a tiny silhouette at the edge of firelight, distant barking just before the Hollow Man would have arrived) and **ultra-rare secret squishies** with the game's tightest spawn conditions (e.g. near a fully lit Hearthfire at night; when two players defend adjacent tiles together).
- **Implementation:** data-driven triggers `{ id, conditions: [...], reward }` evaluated server-side on game events. Conditions never ship to the client, so they can't be datamined. Neither does an unfound page's title or text.

**Phase 1 (#307):** the Lorebook has 12 pages in four chapters (Juniper's Gap, The Wild Lands, The Hollow Man, Little Guardians). Pages are found by playing: the tutorial, exploring your land, claiming land, befriending, fuelling a fire, rescues and the Hollow Man's nights. Pages still to find show as faded blanks with a short hint, under "Pages found: N of 12". The book opens from a 📖 tile at the top of the Bag (the Bag button sparkles while a page is unread), from **Open Lorebook** on every found-page card and on explore's find card, and from Settings. From the Bag and Settings the book opens at its contents; from a found-page card or an explore find it opens at that page. An iPad held sideways shows a two-page spread. A page counts as read once it's on screen in the book. The full Lorebook and the chihuahua Easter eggs arrive in Phase 3 (§22).

## 17. Communication

- **Quick messages** (preset phrases like "Nice trade!", "Watch out, it's getting dark!") and **emoji / squishy stickers** — Phase 1.
- **Free text chat** — Phase 2, with:
  - server-side filtering (profanity + personal info: phone numbers, emails, addresses, links) before broadcast; the client is never trusted to filter;
  - owner controls (mute, remove, chat off per map);
  - report button; message history retained **[DEFAULT: 30 days]** for parent review;
  - rate limiting;
  - chat unlocks for under-13 profiles only after parent approval (see §18).

## 18. Accounts and safety

- Kids create their own accounts: **username + password**. **No email required.**
- **Family signup code (Phase 1):** creating an account requires a signup code issued by the game operator (a server setting). The site is genuinely family-only even if someone finds the URL or an invite code leaks.
- Passwords hashed with **Argon2id**. Sessions in secure, HttpOnly, SameSite cookies. Login rate-limited per username and IP.
- At signup the player gets a **recovery code** to save (one active code, stored hashed; using it to reset the password shows a fresh code). The map owner can also reset the password of a member whose maps are all owned by that owner; any other reset goes to the operator. A reset revokes the member's sessions and tells them on next login.
- **Operator reset:** a player who isn't in any map yet (e.g. still in the tutorial) has no owner to help, so the game operator can reset any password with a server-side command-line tool.
- Usernames pass the same filter as chat (no inappropriate or identifying names).
- **Birth year** prompt at signup; under-13 profiles need a lightweight parent-approval step before free chat unlocks. (COPPA consideration — verify before public launch.)
- Passkeys (WebAuthn) are an optional later upgrade.
- Collect the minimum personal data possible.

## 19. Visual direction

**Soft vinyl-toy style** in smooth, stylized 3D: glossy, rounded, bright collectible-toy squishies. Playful and crisp — **never pixelated, never retro/8-bit**. Think a modern 3D creature-collector, lighter-weight.

- **Procedural squishies:** a parametric body (blob shape, proportions) plus swappable parts (ears, eyes, mouths, tails, horns, wings, patterns) and palettes, all driven from species data. Scales to hundreds of species, hybrids and evolutions.
- **Materials:** PBR with a clearcoat layer for vinyl sheen; image-based lighting from an environment map; rim lighting so squishies pop.
- **Squish:** squash-and-stretch via vertex shader — wobble on landing, jiggle on tap, bounce when happy.
- **World:** rounded terrain, pastel-bright palettes, baked soft shadows for static scenery, gentle bloom. The world is lightweight so squishies are the stars.
- **Sharpness on iOS:** render at device pixel ratio capped around 2; FXAA; dynamic resolution scaling to hold frame rate instead of going blurry; KTX2 compressed textures; LODs; instancing.
- **UI:** vector icons (SVG) and SDF/vector fonts; touch-first, large tap targets, iOS safe areas.

## 20. Camera and views

- **Map view:** third-person, top-down (slight tilt), pan with one finger, pinch to zoom, smooth inertia.
- **Close-up interaction view:** tap a squishy and the camera swoops in face-to-face; background blurs (depth of field, only in this view); high-detail model swapped in. **The squishy is the star.**
  - Gestures: tap to boop, stroke to pet, drag a treat to feed, pinch to tickle → reactions (happy wiggle, blush, giggle, yawn) and care credit. Boop and tickle both count as **play**; stroke is **pet**; the treat is **feed** (§7). Each care action also has a visible button.
  - Idle personality animations reflect feeling (Silly spins, Sleepy nods off, Brave puffs up).
  - Dress-up accessories (shared Wardrobe, §23) and photo mode (Phase 2+).

## 21. Retention loops

- **Daily:** tend and feed squishies, refuel Hearthfires before nightfall, check the morning Hollow Man report, and see what your gatherers brought home.
- **Session:** capture tiles, battle, capture wild squishies, build and upgrade.
- **Long-term:** Keeper milestones and signature clothing (§24); complete the catalog (including seasonal and secret squishies), rare evolutions, hybrids, Lorebook pages.
- **Seasonal:** new squishies, resources and events every holiday; keepsakes build anticipation.
- **Social:** rivalry over territory; showing off outfits and titles; trades, gifts (squishies and clothing), feasts and joint defense against the Hollow Man.

## 22. Phased roadmap

**Phase 1 — Halloween first playable (by Oct 31, 2026):** accounts (family signup code); **opening cinematic and single-player tutorial (§25–26)**; create/join maps with codes and approval; hex map with home bases and adjacent-tile capture, with the map-owner PvP mode (On / Gentle / Off); 12–15 starter + 3–4 Halloween squishies (procedural vinyl style); elements, feelings and matrices; turn-based battles, capture; offline raid defense via stance AI; home base with Hearthfires and 1–2 habitats; Timber, Stone, Emberwood, Pumpkins, Witch Dust; care + close-up view; XP formula and evolution (kids and the branching teens, #32, #443); the Hollow Man's nightly visit and simple rescue; quick messages and emoji; **Keeper selection and customization, Wardrobe with starter and Halloween clothing, found clothing, Keeper milestones with clothing rewards, Patch Coins and the Boutique**; installable PWA deployed to AWS Lightsail.

**Phase 2 — Thanksgiving:** trading and gifting (squishies and clothing); free text chat with filtering and parent controls; grown-up evolutions (#443); outposts and stranded tiles; Thanksgiving content; family-love and stare mechanics; dress-up.

**Phase 3 — Christmas:** breeding and hybrids; presents; Home Base Harmony; full Lorebook and chihuahua Easter eggs; web push notifications; New Year fireworks; passkeys.

## 23. Keepers and wardrobe

Every player is represented by a **Keeper**, a character drawn in the same soft vinyl-toy style as the squishies (§19): rounded, chibi-proportioned, glossy and playful. Squishies are still the stars, but your Keeper is how *you* show up in the world.

### Choosing a Keeper
- At signup, players **build their Keeper step by step** (#372, owner-approved): **Face → Body → Skin → Hair → Colors → Details**, one step per screen with Back and Next, and every step starts on a pick so Next all the way through makes a Keeper.
- Any face goes with any body: **[DEFAULT: 12]** face shapes and **[DEFAULT: 14]** body types (the 12 starting looks' own, plus Lanky and Sturdy). The Body step also holds the **[DEFAULT: 6]**-color palette for the starter outfit; Colors holds hair and eye color; Details holds eyes, brows, mouth and extras. Any Keeper can wear any hair style.
- The 12 preset starting looks still exist underneath (a Keeper saved before #372 is drawn from its own), but the creator no longer shows them as a row.
- Players can change their Keeper at any time from the Wardrobe, for free. Progress and clothing stay with the account, not the base character.
- No clothing is locked to any body type or presentation. Everything fits every Keeper.

### Where your Keeper appears
- **Home base:** your Keeper wanders and idles among your squishies; tap them to open the Wardrobe.
- **Map:** a small Keeper figure marks your home base and the tile you're currently battling on, so rivals can see who's who.
- **Battles:** your Keeper stands behind your squishies, cheering and reacting (a happy jump on a super-effective hit).
- **Profile card:** shown on invites, join requests, trades, chat and the raid log.
- **Close-up view:** your Keeper appears at the edge of the frame when feeding or petting, but the squishy stays the focus (§20).

### Wardrobe and clothing
- **Slots:** hat, hair accessory, top, bottom, shoes, back (capes, backpacks, wings), held item (lantern, wand, net), and a full-body **costume** slot that overrides the others.
- **Rarity:** common, uncommon, rare, epic, legendary, mythic, matching squishy rarity colors. Mythic pieces are found-only, never sold (#261).
- **Outfits:** players can save **[DEFAULT: 3]** outfit presets and swap between them.
- **Squishy accessories** (tiny hats, bows, scarves) live in the same Wardrobe and inventory system, so one item catalog and one trading flow cover both.
- Clothing is **cosmetic only**. It never affects battle stats, so no one can buy or trade their way to power.

### Getting clothing
1. **Found:** small chance from capturing tiles (better when the land is taken from another player), opening resource nodes, rescuing Hollowed squishies, winning wild battles, exploring, and (Phase 3) presents. Some items only drop in specific terrain or seasons.
2. **Awarded through milestones:** see §24. Milestone items are signature pieces you can't get any other way, so wearing them shows what you've achieved.
3. **Purchased** in the **Boutique** using **Patch Coins**, an in-game currency earned from battles, captures, daily care and milestones. Patch Coins belong to the **account** (like the wardrobe), with daily earning caps **[DEFAULT]** so extra maps or accounts aren't a coin farm. Patch Coins can **never be bought with real money** (§15). The Boutique stock rotates **[DEFAULT: daily]**, with seasonal racks during each season.
4. **Traded and gifted** between players, using the same escrow, fair-trade bonus, generosity/warmth and regret-window rules as squishy trades (§10). Milestone items are **account-bound** and can't be traded, so they stay meaningful.

### Seasonal clothing
Each season brings its own items: Halloween costumes (pumpkin hoods, ghost capes, witch hats, squishy onesies), Thanksgiving scarves and leaf crowns, Christmas sweaters and elf hats, New Year party hats. Like seasonal resources, seasonal clothing stays wearable year-round as keepsakes; it's just only *obtainable* during its season.

**Special Halloween costumes (#261):** ten head-to-toe costumes from Common to Mythic. Common to Legendary also sell on the Boutique's Halloween rack at 3 to 8 busy days of coins; the Mythic Hollow Man is found-only. Costumes wear their rarity's material finish (sparkle, rainbow rim, Mythic shimmer), and each piece sits on a body socket so a costume fits every Keeper base. `pnpm sim:costumes` shows how long each tier takes to find or buy.

### Implementation notes
- **Procedural Keepers:** a parametric base body (a few preset meshes) with attachment bones/sockets per slot, so clothing is modular meshes plus material/palette swaps driven from data, the same approach as squishy parts.
- **Data:** `clothing` items are data in `packages/shared/data` (`id, name, slot, rarity, season?, sources[], tradable, boutiquePrice?, visual`). `keeper` config is stored per player.
- **Server-authoritative:** ownership, Boutique purchases and Patch Coin balances are validated server-side; purchases run in a single DB transaction (CLAUDE.md rule 7).
- **Names and nicknames** players type (outfit names) pass the same text filter as usernames.

## 24. Keeper milestones

Milestones are long-term goals that reward signature clothing, Patch Coins and titles. They give players something to work toward across every system.

| Track | Example tiers [DEFAULT] | Example rewards |
|---|---|---|
| Territory | Capture 10 / 50 / 150 tiles; hold Juniper's Gap tile for 7 days | Explorer's Hat → Cartographer Cape → Crown of the Gap |
| Collector | Befriend 3 / 8 / 14 kinds of squishy with a Heart Charm; complete an element | Collector's Satchel → Rainbow Jacket |
| Evolution | Evolve 1 / 5 / 20 squishies; get a rare branch | Evolver's Goggles → Prism Boots |
| Caretaker | Pet/feed 100 / 500 / 2,000 times; keep 5 squishies at max contentment | Heart Mittens |
| Defender | Win 1 / 10 / 50 defenses (only on maps where PvP isn't Off); protect every squishy for 7 nights | Hearthkeeper Lantern → Ember Cloak |
| Rescuer | Rescue 1 / 10 Hollowed squishies | Brave Scarf → Lightbringer Wings |
| Seeker (#199) | Search 25 / 100 / 300 spots exploring your land | Seeker's Bandana → Trail Pack → Mossy Crown |
| Friendship | (Phase 2) Gift 10 items; complete 10 fair trades | Friendship Bracelet → Matching outfit sets for both players |
| Seasonal | Complete each season's event goals | That season's legendary costume |
| Secret | Hidden conditions tied to the Lorebook (§16) | Secret items, never listed until found |

**Phase 1 built tracks: see DECISIONS #44** ("Keeper milestones (#44)"). The tiers above are examples; the built ones differ (for example Collector is 3 / 8 / 14, sized to the kinds Phase 1 has), and the Cozy Apron and Squishy Net stay found pieces.

- Each tier also grants a **title** shown on the profile card (e.g. "Keeper of the Gap", "Hollow Rescuer").
- A **Milestones screen** shows progress bars for visible tracks. Secret milestones show as "???" until earned.
- **Scope:** milestones and titles belong to the **account**. Progress from map play (territory, defenses) only counts on maps with at least **[DEFAULT: 2]** active members, so a solo second account can't farm them.
- **Implementation:** milestone definitions are data. Progress counters update server-side from game events (the same event stream used for Easter-egg triggers in §16). Rewards are granted exactly once, idempotently.

## 25. Opening cinematic: "The Great Scatter"

A short, skippable cinematic that every new player sees once, right after choosing their Keeper (§23) and before the tutorial (§26). It explains what happened to the world and **why** each core mechanic matters, so the tutorial feels like a story and not a manual.

**Format [DEFAULT]**
- **Length:** about 120–150 seconds, nine shots: the backstory, then "Your part" (what the player does), then the title.
- **In-engine, not video:** rendered live in Babylon.js using the same procedural squishies, terrain and the player's own Keeper. That keeps the download small and lets the final shot show *your* character.
- **Narration as captions** (large, rounded, readable for a 10-year-old) over music and sound effects. Each caption stays up long enough to read, and a tap advances early. Recorded voice-over can come later.
- **Skippable** after the first viewing (and by a long-press for impatient siblings), **replayable** from Settings.
- **Tone:** wonder first, a spooky-tense middle, then hope. The Hollow Man is a tall, thin, flickering silhouette with long reaching arms and glowing eyes that flare as he reaches (owner decision 2026-10-04, style guide §5); never gory or jump-scary, and he never rushes at the camera. Reduced motion drops the shake, the flicker and the flare.

**Shot list [DEFAULT script — edit freely]**

| # | Shot | What we see | Caption (narration) | Why it matters |
|---|---|---|---|---|
| 1 | **The Heartpatch** | Sweeping golden-hour flight over a glowing valley. Squishies bloom out of the ground like flowers when nearby squishies laugh. | "Long ago, every squishy was born in the Heartpatch — a glowing field where the world's joy took shape." | Establishes the world before the fall. |
| 2 | **Seasons of joy** | Quick dissolves: pumpkins glowing and spooky squishies popping up; leaf piles with cozy squishies; snowfall and frosty squishies. | "When the world celebrated, the magic surged — and new squishies bloomed with every season." | Sets up seasonal squishies. |
| 3 | **The Keepers of old** | Keepers tending Hearthfires; squishies playing, napping and growing into bigger, sparklier forms in cared-for meadows. | "Keepers tended the fires and cared for the squishies. Loved squishies grew… and changed into something wonderful." | Hearthfires, care, habitats and evolution. |
| 4 | **The Hollow Man** | Color drains from the edges of the frame. A tall, thin silhouette steps out of the trees, eyes glowing, and flickers. The music drops out. At the end his long arms start to lift. | "But one night, something hollow came. He had no joy of his own… so he wanted ours." | Introduces the threat. |
| 5 | **The Great Scatter** | He glides to the Heartpatch and reaches out with his long arms. The glow (joy) drifts out of every squishy as little warm lights into his hands; his eyes flare and a low rumble rises. The Heartpatch cracks with light and shatters into glowing Heart Seeds, with a short camera shake. A cold wind blows the lights and the squishies away across the land; a few turn grey and drift into the shadows. | "He pulled the joy right out of them…" "The Heartpatch shattered, and its Heart Seeds scattered." "A cold wind blew the squishies across the land." | How the Great Scatter happened; why squishies are wild, why some are Hollowed. |
| 6 | **The land today** | The map from above: patchy, washed-out, wild. One by one, old Hearthfires flicker out. Far away, a few other Heart Seeds glow. | "Now the land is wild, and the fires are going out. He still walks at night — and he only needs one." | Territory to reclaim; nightfall; other Keepers. |
| 7 | **Your Heart Seed** | A Heart Seed lands at the feet of **the player's own Keeper** and glows. | "But a Heart Seed has found you, Keeper." "Now it's your turn!" | The player's goal. |
| 8 | **Your part** (about 24 s, owner's playtest notes 2026-10-04) | Four quick beats with soft dissolves, the world still drained grey until the colour comes back: **plant** (the Keeper plants the seed and a Hearthfire comes up, lit); **claim** (from above, grey land turns colourful tile by tile round home, and squishies come back to it); **care** (a boop, a puff of hearts, and the squishy glows); **befriend** (a wild squishy, a Heart Charm toss, three wobbles, and it joins with a happy bounce). | "Plant your seed. Light a fire. Make a home." "Bring color back to the land, one patch at a time." "Care for your squishies…" "…and find new friends with a Heart Charm!" | Teaches the player's role: home, territory, care, collecting. |
| 9 | **Heartpatch** | The colourful home: the Keeper, the lit fire, and their squishies, new friend included. | (none) | Title card: **HEARTPATCH**. |

**Lore consistency:** reclaiming a tile visibly restores its color and brings squishies back to it (shot 8 shows exactly that). This is the in-world reason territory matters, and the map's art should show it (neutral and stranded tiles look a little washed-out; owned tiles are vivid).

## 26. Single-player tutorial: "The First Patch"

Every new player plays a short solo tutorial before joining or creating a multiplayer map, unless the operator has turned the tutorial gate off (see Rules below). It teaches every Phase 1 mechanic hands-on, in story order, with nothing to lose.

**Where:** a small private map, **the Tutorial Glade** [DEFAULT: hex radius 3, 37 tiles], hand-authored (not random) so every player gets the same, well-paced experience.

**Guide [DEFAULT]:** **Sprout**, the tiny glowing spirit of your Heart Seed. Sprout talks in short speech bubbles, points at things, and cheers you on. (The forest chihuahuas stay lore-only, §16.) Sprout appears again later for occasional tips.

**Steps [DEFAULT]** — each is a short goal with a highlighted target and one or two lines from Sprout:

1. **Plant your Heart Seed.** Tap the glowing spot → your home base grows from the ground with color spreading outward. *Teaches: home base can never be taken.*
2. **Gather.** Gather Timber from a nearby node; it pops into your bag when it's ready (tutorial timers take seconds, not minutes). *Teaches: resources and timers.*
3. **Your Heart Seed keeps you safe.** Sprout explains that the Heart Seed glows all night, so home is always safe, and that land past home gets dark (owner decision 2026-10-07; the fire itself comes after step 8). *Teaches: home is safe.*
4. **Meet a wild squishy.** A friendly wild squishy wanders up. **First battle** (scripted to be winnable) introduces moves and one clear example of element and feeling effectiveness ("Super cozy!").
5. **Capture it.** Use a Heart Charm (capture is guaranteed here). *Teaches: befriending.* Then the player meets their **Partner**: the starter pick from §4 (1 of 3), named by the player. Exact beats are #24's.
6. **Care for it.** The camera swoops into the **close-up view**: pet, boop and feed it. Sprout explains, simply, that happy squishies learn faster.
7. **Give it a home.** Build a habitat that matches its element or feeling and move it in. *Teaches: the right home helps it grow.*
8. **Claim your first territory.** Attack a neighboring tile, beat its guardian, and watch color return to the land. Sprout explains you can only claim land next to land you already hold, and that land brings resources and new squishies. Then **light a fire on your land**: build a Hearthfire in the new tile's middle and fuel it. *Teaches: fires keep squishies out on your land safe.*
9. **Defend.** A shadowy "echo" (not a real player) raids your new tile. Pick a **defense stance** and win. *Teaches: rivals can attack your tiles, but never your home base.*
10. **Nightfall.** The sky dims and the Hollow Man appears at the edge of the Glade. Home glows safe under the Heart Seed and the new fire lights the land past it. He hesitates at the light and fades away. Sprout explains the rules: keep the fire lit, he only needs one — and if he ever takes a squishy, you can always rescue it.
11. **Evolve.** One more battle gives your Partner enough XP to evolve. Big celebration moment. *Teaches: battles plus care plus a good home = growth.*
12. **Your first milestone.** Earn the **"First Patch"** milestone and the account-bound **Seedling Scarf**; open the Wardrobe and put it on.
13. **Graduation.** Sprout: "Other Keepers have Heart Seeds too…" The player chooses **Create a map** or **Enter an invite code**.

**Rules**
- Target length **[DEFAULT: 12–18 minutes]**. Progress is saved after every step; quitting resumes where you left off.
- Nothing can be lost in the tutorial. The Hollow Man can't take anything here.
- **Carry-over:** the Seedling Scarf and the "First Patch" milestone are account-level rewards. The Partner is not copied: it is stored on the account, and on every patch the player joins they pick 1 of 3 starters (§4) with their Partner's species pre-selected (DECISIONS "The First Patch (#24)").
- Players can skip the tutorial only after finishing it once (e.g. on a new device), and can replay it any time from Settings.
- **Tutorial gate is a server setting:** while the tutorial is still being built (and for testing), the operator can let new accounts create or join maps without finishing it. The multiplayer game never waits on the tutorial to be playable. A player who skipped it picks 1 of 3 starters from the starter list (§4) when they join a patch, like everyone else. The tutorial's last steps (Seedling Scarf in the Wardrobe, First Patch milestone) are built.
- Every step is reachable with one hand on an iPhone; text is short and large.

**Built as (#24; DECISIONS "The First Patch (#24)"):**
- The tutorial has 15 steps. Sprout's `welcome` comes first, and `name-partner` follows `befriend`.
- **Defend** is posting a guard: the step completes when a squishy goes on watch on the new tile. There is no echo raid and no stance pick.
- **Nightfall** is a scripted button ("Night falls"); the Hollow Man takes nothing. Moving a squishy into the firelight isn't a beat yet.
- A Glade friend (a level-5 Pebblesnooze) plays the first battle, and the Glade's wild squishies are the three starters.

---

## 27. Mini-boss: the BIG squishy

Once a week, a BIG squishy wanders onto your patch. It stands on one tile, a golden hexagon with a wobbly marker ("?!" and "A BIG squishy" until you've met it). Bring your whole team, work together, and it might become your friend. Nothing here is scary: a beaten boss is just "tuckered out", and a friendly one can join you.

*Built as #190 (DECISIONS "Supervisor 41"). Every number below is a **[DEFAULT]**, lives in data (`BOSS_EVENTS`, server-only, `// TUNE:`) and can change without code.*

- **When:** one visit a week per patch. A visit lasts **48 hours from 16:00 patch-local** (it spans three patch-local days) and never lands on the Long Night. The tile is one the boss likes, with a fallback: unclaimed land first, then unclaimed Juniper's Gap, then claimed land (quiet tiles before ones with a building, fence, guard or gatherer), so a fully claimed patch still gets its visit. The land stays its owner's, who can still guard it; the tile card hides Claim and Challenge until the visit ends. It never stands on a home, a Hollowed village, a trading post or water. Its level is the Partner's plus 2 (floor 15). The marker says "here until <day>", and "last day!" on the visit's final calendar day in the patch's zone.
- **How it fights:** your whole team (up to 3) against the one BIG squishy. It uses the team-battle engine. You get **3 tries a patch day**; a try that ends in a no-contest is given back. If you leave a fight alone for 10 minutes the BIG squishy wanders off, and that try is used.
  - **Boss numbers (#838, owner kept):** the BIG squishy acts **once a round** and has **1.5×** a normal squishy's health (`rules.boss`, `// TUNE:`). A team of 3 at the boss's level wins a bit over half the time, and five levels over it wins nearly always. Four lines visit in turn, each growing at level 30 and again at 50. A befriended boss joins as its smallest form.
  - **Signature moves (#234 PR 2; `BOSS_MOVES`, server-only, `// TUNE:`):** boss moves use four battle effects, all resolved by the shared battle engine so client and server agree.
    - **Wind-up:** a *wind-up* move takes a round. The user starts winding up (the battle says so and warns you about next round), does nothing else, and the move lands as a fresh hit on its next action. A one-foe wind-up keeps its target, and if that foe is out it is re-aimed when it lands. If the user loses that action (flinched, put to sleep or dizzy, swapped out or busy with an item) or is tuckered out, the count is lost. The wind-up itself has no accuracy roll and takes no stance.
    - **Flinch:** a *flinch* chance can make a foe that hasn't had its action yet this round lose it. It rolls once per foe hit, and only for a foe still in and not yet moved this round; nobody else draws a roll or shows anything. A flinched foe skips its action entirely (no status roll, its status doesn't tick). A side that isn't picking a move that round (a swap, a Heart Charm, a bare potion or a fence) has already had its turn, so nobody on it can flinch.
    - **Backup (assist):** an *assist* move calls in a friend's move at once, using the caller's own stats, on the foes the parent move aimed at (re-aimed if they're out). It rolls accuracy and damage and applies its effects, but it can't be skipped by sleepy or dizzy and takes no stance, it only fires if the parent move landed and a foe is still standing, and a backup move can't itself call backup or wind up. The battle shows "Backup! <move>!".
    - **Fired up (low energy):** a *low-energy* move adds its **extra percent** of its power, scaled by the share of energy the user has lost: `power + floor(power × extra% × lost ÷ (100 × full))`. At full energy it is just its power; with almost none left it is nearly `power × (1 + extra%)`. There is no roll.

    | Line | Move | Element | Power | Accuracy | What it does |
    | --- | --- | --- | --- | --- | --- |
    | Rake | Rake Mouth | Leaf | 90 | 95 | 15% chance of dizzy |
    | Rake | Stink Bomb | Leaf | 55 | 100 | all foes; 20% chance of dizzy each |
    | Rake | Leaf Pile Pounce | Leaf | 75 | 100 | 25% chance to flinch |
    | Rake | Count to Three | Leaf | 170 | 100 | wind-up (lands next action); replaces Mossy Nap |
    | Mom | The Look | Fire | none | 100 | foe's attack −1 (always) |
    | Mom | Full Name Shout | Fire | 85 | 100 | 35% chance to flinch (was a 20% dizzy chance) |
    | Mom | Mama Bear Charge | Fire | 80 | 100 | fired up: extra 80% (up to ×1.8 when nearly out) |
    | Dad | Dad Joke | Frost | none | 100 | 60% chance of dizzy |
    | Dad | Lawnmower Rumble | Frost | 65 | 100 | all foes |
    | Dad | Thermostat Lock | Frost | 70 | 100 | 50% chance foe's speed −1 |
    | Dad | Ask Your Mother | Frost | none | 100 | backup: calls in Mama Bear Charge; 20% chance the user's defense +1 (no heal) |
    | Kart | Pit Stop | Spark | none | 100 | heals 30% and speed +1 (always) |
    | Kart | Drift Spin | Spark | 60 | 100 | all foes |
    | Kart | Speed Bump | Spark | 70 | 100 | 30% chance foe's speed −1 |

    Ask Your Mother and Mama Bear Charge were tuned down in `pnpm sim:boss` (DECISIONS "Supervisor 43") so a team of 3 at the boss's level wins about 56–61% against each line.
- **The first win each week pays a bundle:** 3 Heart Charms, 5 Heartdust, 3 Treats, 5 coins and 5 Heart Coins, and a 20% chance of a piece of clothing. Winning again that week is for fun and for the Big Friend milestones. Nothing is paid for a fight a kid scoots out of.
- **Befriending:** after a win the BIG squishy may ask to be friends. Each ask costs **3 Heart Charms**, and you get **2 asks per win**, open for 24 hours. The chance is 20%, plus 5% for each squishy you already have, plus 15% for every earlier miss; **after 4 misses the next ask always works.** The boss gives a hint, never a number: its warmth goes from 0 to 4 as it likes you more ("Not yet! Rakelet likes you a little more now."). A yes brings the BIG squishy's **small first form** to your team, at your Partner's level × 50% (at least level 5). You can have one friend of each boss kind; asking again says "You already have a ...!" and spends nothing.
- **Big Friend milestones:** beat a BIG squishy **1 / 4 / 10** times to earn Big Hugger, Big Friend and Giant Heart (25 / 50 / 100 coins).
- **Catalog:** a boss's page appears once you've met it, and it sits outside the Catalog tiers, so it never makes a tier look unfinished.
- **Secrets stay server-side (§16):** boss species, their odds and their schedule are never sent to the client until a Keeper has met one.
