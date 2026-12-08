# CURSOR — plan

A tool for looking, not painting. Pick CURSOR (top of the list, above PEASANT), and the field stops being a canvas
and becomes the village: drag it to look along the valley, click somebody (or something) to see how they are doing,
and then, if you like, do something about it.

## 1. Where it lives

- `PICK[0]` becomes `{ tool: "cursor", name: "CURSOR", key: "Q", desc: "click anybody or anything to see how they are doing. drag to look along the valley." }`.
  Everything after it moves down one index; `FUN_N` goes 7 → 8 (CURSOR is one of the "fun" tools, the orange group).
  `g.sel`'s default stays SAND (`FUN_N`, now 8). `PICK_N` is computed, so MORE is unaffected.
  (`C` is CLEAR; `Q` is free and sits by `A`/`S` under the left hand.)
- **Nothing may count on a brush's index.** `sandEyedrop` today sets `g.sel = 0` for a peasant and `1` for a duck; those
  become lookups by name (`pickIdx("PEASANT")`, `pickIdx("DUCK")`, a small helper in game.ts), and every other numeric
  use of a PICK index (touch.ts's `fun = k < FUN_N` and friends, the harness) is checked and moved to `FUN_N`/names.
- **Room for the row.** The panel is full to the pixel (picker to 350, MORE to 360, SIZE/PAUSE/SPEED/THERMAL rows to
  409 of 410). `rowY(k)` keeps its formula and `FUN_GAP` stays 4; there is one more row, so the picker runs to 360
  and MORE's row to 370. The four control rows at the bottom go from 12px pitch to 10px (`SIZE_Y/BTN_Y/BTN2_Y/BTN3_Y`
  = 370/380/390/400, ending at 410 exactly). `button()` (game.ts, hard-coded 12px tall) gets a height argument, drawn
  10px with its label at `y + 8` (not `y + 9`, which would sit on the bottom edge); the hover tests in `drawPanelPicker` (`+ 12`) and `panelAt`'s `+ 12` and `Math.max(400, …)` read the
  layout's `L.BH` (button-row height) and `L.END`. The trade-off, stated: every desktop player's SIZE/PAUSE/SPEED/
  THERMAL buttons lose 2px of height (12 → 10) to buy CURSOR its row at the top, where the request puts it. Squeezing
  `FUN_GAP` instead buys only 4px and blurs the line between the toys and the materials; moving a brush into MORE
  would change the list players know. The button rows are the cheapest place.
- **Arrow keys in old recordings.** `gameKey`'s ↑/↓ step `g.sel` by index; a pre-CURSOR recording's ↑ on PEASANT
  would now land on CURSOR. On replay with `_scPicks`, ↑/↓ step through the old name list, as `_stepSel` already does
  for the wheel (a test covers it).
- **Old recordings.** `rowY`/`rowAt` read the globals `FUN_N`, `FUN_GAP`, and `MORE_Y` is fixed at load. They become
  fields of the layout object (`L.fun`, `L.gap`, `L.moreY`, `L.BH`) that `panelAt(x, y, L)` threads through
  `rowAt(x, y, n, L)`; `PANEL_LAYOUT` carries the new numbers. The harness builds **three** old layouts today
  (harness.js ~1202: with MORE; pre-MORE at 351…; master's at 341…). A recording made **before CURSOR** (`sc.picks`
  lacking `"CURSOR"`, or no `sc.picks`) gets, in whichever of the three it falls in, `fun: 7` and `BH: 12` and its
  `moreY` 10px higher. The "with MORE" layout today reads `this.game.SIZE_Y/BTN_Y/…`, which will be the new numbers:
  for a pre-CURSOR recording it is frozen at the old literals 361/373/385/397 (12px), like the other two already are; and the harness's existing flyout patch (harness.js ~1221, which already shrinks `MORE_TOP/MORE_H`
  for recordings with fewer MORE brushes) also moves `MORE_TOP` **and the global `MORE_Y`** (which `moreIn` bounds the flyout's bottom by) up by the 10px for it, restoring both afterwards as it already restores `MORE_TOP`. So a bare panel click (recorded
  without an `act`) and a click on MORE's flyout still land where they did. Tests replay such clicks (row 7 → SAND,
  MORE's row → MORE, a flyout row, PAUSE and SIZE+ from a recording made with MORE but before CURSOR) under the old
  layouts. The world.ts comment that says "every brush above
  keeps its place in the list (saves, and recordings, count on it)" is rewritten to say they now count on names.
- **Saves.** `saveSelOf`'s fallback list (for saves without `ui.picks`) filters out `"CURSOR"` just as it filters
  WET CONCRETE, so an old keyframe's `sel` index still names the brush it named. The harness's `_scPicks` fallback does
  the same.
- **Touch** (touch.ts): CURSOR is in the box of brushes like everything else and can sit in one of the four quick
  slots. With CURSOR picked, a one-finger drag pans (the PAN mode's grab, §2), and a tap selects. The card's buttons are
  drawn at finger size (18px tall), and a dimmed button, tapped, puts its reason in the bar (there is no hover).

## 2. Input model

- **Press + release without moving more than 3 game-px (and within 300 ms or not — time does not matter)** = a click:
  select whatever is under the pointer (§3). Clicking empty ground (nothing selectable) deselects.
- **Press + move past 3px** = a drag: the picture stays under the hand, cursor `grabbing`; let go with some speed
  and it glides on to a stop. This is exactly touch.ts's PAN grab (`TUI.drag`, `tpDragMove`, `tpDragEnd`: `camX =
  camT = cam0 − dx/CELL`, then `camT` thrown ahead by `cursorVel`, `camJournal` when still). Those three become one
  shared grab in game.ts (`camGrab(g, x)`, `camGrabMove(g)`, `camGrabEnd(g)`), used by PAN and by CURSOR alike, not
  written twice. In a valley one screen wide there is nothing to pan; a drag does nothing (and is not a click either).
- **Right button** with CURSOR deselects. It does **not** erase: CURSOR is the one tool you cannot hurt anything with by
  accident. (Every other tool keeps right-drag = erase.) `painting(g)` returns false for CURSOR on any button.
- **Middle-click / Alt-click** eyedrops as before: a peasant under it picks PEASANT, a duck DUCK (by name, §1).
- **Esc** deselects (after closing MORE / a popup, as now: one Esc, one thing closed).
- **Hover** (no button): the entity that a click would pick gets a faint outline, and the description bar names it
  ("ALDRIC THE TALL  is chopping wood. 3 logs so far" / "ALDRIC'S HOUSE  click to look closer"). Over nothing, the
  bar shows CURSOR's own desc and the right side keeps the cell readout, as now.
- **Pointer cursor**: `default` arrow over the field (not the crosshair), `pointer` over something selectable,
  `grabbing` while dragging.

## 3. What can be selected, and how it is found

Selection is `g.cur = { k: "p" | "d" | "s", id }` — a peasant id, a duck id or a site id — never an object reference,
re-resolved every frame. It is UI state, not saved: a load clears it. Hit-test order at the pointer
cell, first hit wins:

1. **Peasant**: `peasantAt(g, cx, cy, 2)` (the living only; a peasant in space is not on
   screen either).
2. **Duck**: `duckAt(g, cx, cy, 2)`.
3. **Site** (houses, huts, flats, decks, stairs, ladders, bridges, fields, ponds, mines, wells, graves, statues,
   lanterns, scarecrows, jetties, every great work…): among `g.sites` whose box (`x0..x1, y0..y1`, padded by 1) holds
   the cell **and** that has one of its plan cells (any entry, dug-out ones included) within 2 cells of it (a house's
   room is planned — dug out — so a click inside it counts; open sky or rock inside a mine's or a great work's big box
   does not), the one with the **smallest box area** (so a ladder on a house's wall, or a lantern by its door, is
   pickable, and a click in the middle of a house's room gets the house). Only the plans of sites whose box holds the
   cell are scanned (`g.bmark` cannot be used: it marks only the non-empty plan cells, not the rooms). Sites with a `kind` the player should not
   see as a thing — none known today, but a `CUR_SKIP` table keeps the option — are passed over.
4. Nothing → deselect.

If the selected thing no longer exists (peasant died, duck died, site removed), the card does not just vanish:

- **Peasant died** → the card turns into a one-line epitaph for ~4 s ("ALDRIC THE TALL  smitten from above. 1 cross
  waiting") then closes.
- **Site gone** → "ALDRIC'S HOUSE  is no more" for ~3 s, then closes.
- **Peasant in hand** (`g.held === p`, held by PEASANT; `p.ride`, on a lump in the HAND; `p.aboard`, on a rocket on
  its pad): the card is live, but SMITE / SET ON FIRE / FEED are dim ("in hand" / "aboard"), so no action ever
  leaves `g.held` or the hand's riders pointing at a dead peasant. Ducks the same with `g.heldDuck`.
- **Peasant in space** (`state === "space"`, not on the field) → the card stays, its mood line "is in space. waving",
  the bars frozen, every action dim ("out of reach"), FOLLOW parks the view where they left the field. When they come
  back down (re-entry is a `pDie` or a landing) the card follows that.

## 4. Showing it

### In the field
- A **bracket box** around the selected thing (the same four-corner bracket PEASANT draws round the one under the
  pointer, but white-cyan `#9ad0ff`, gently pulsing), sized to the peasant/duck sprite or the site's box.
- If the selection is **out of view** (wide valley), a small arrow at that edge of the field, like the news line's
  arrows; clicking it glides there (`camGo`).
- **FOLLOW** (a toggle on the card, peasant and duck only): the view keeps the selected one in the middle third,
  gliding, until you take the view yourself (a CURSOR or PAN drag, a fling, the strip, an arrow key, Home/End/G, a news
  arrow) or switch it off. Clicks on the field replay by where the view was, so a following view is journalled like
  any other move of it: `camJournal` each time it settles and at least every 30 updates while it glides, so a replay
  — even one started from a keyframe, with no selection — has the view where the player had it. Following somebody you have just thrown off a cliff with PEASANT is the point (selection
  is kept while you switch tools: the card and FOLLOW stay up under any tool, only CURSOR clicks change them).

### The card
Drawn in game pixels, docked in a corner of the field. The news runs down from the top-right and the title and
milestones sit centre-top, so the candidates are **top-left** (usually sky: the default), bottom-left, bottom-right.
Every 30 frames it picks, among the candidates whose rect does not hold the selected thing's screen box, the one with
the fewest peasants and solid cells under it (in the order above on a tie), and only moves if the new corner is clearly better (hysteresis:
no jumping about). Compact: 140px wide, one 9px line per bar (`HUNGER ▮▮▮▮▯▯ peckish`, bars 40px); a peasant's
card shows, by default, title, mood, WANTS, CARRYING, **only the bars that are not "fine"** (AIR only under water,
IDEA only when well fed; a content peasant shows none), HOME and AGE/FEELS on one line, and two button rows — ~90px
typically, ~150px at worst (a drowning, burning, starving one). A small `more`/`less` toggle on the title line shows
every bar. On a narrow field (touch upright: as few as 200px) it is the field's width less 8px and goes to a compact
layout: title, mood, the two most urgent bars, WANTS, buttons (dropped first: AGE/FEELS, HOME, the calm bars,
CARRYING). As tall as it needs, the panel's colours (`#0a0d16` body, `#26344e`
border). Opening it shuts a counts popup (one popup at a time, as MORE does). Cached with `uiCached` on a signature of
its text, re-signed every 10 frames (values tick). Contents:

**Peasant**
```
ALDRIC THE TALL                         [x]
is chopping wood. 3 logs so far               ← pMood, as the bar says it
HUNGER   ▓▓▓▓▓▓░░░░  peckish                  ← bars with a word; red past P_HUNGRY
WARMTH   ▓▓▓▓▓▓▓▓░░  fine / chilly / freezing / too warm
ENERGY   ▓▓▓░░░░░░░  tired                    ← from tired/sleep
SPIRITS  ▓▓▓▓▓▓░░░░  bored                    ← from bored/panic
AIR      ▓▓▓▓░░░░░░  (only while under water)
IDEA     ▓▓▓▓▓░░░░░  thinking about buckets   ← muse toward the next idea, if well fed
WANTS    a house of their own (planned: 40% up, 6 boards short)   ← the most pressing want, in a line
CARRYING 3 logs · 2 boards · 1 stone · coal   ← every non-zero pocket (bWood, mPockets, bucket/pail/armful)
HOME     their house (lit) / no house
AGE      getting on                           ← pAge (p.born), in the game's words: young / grown / getting on / old
FEELS    the sky is kind                       ← handView/p.feel, once the village has a view of the sky (§5)
[ FEED ] [ BURN ] [ SMITE ]    ← the deeds, one row (the bar names them in full on hover: FEED & HEAL, SET ON FIRE)
[ FOLLOW ]                                     ← apart, on its own row (a view, not a deed)
```
WANTS is the first that applies, from what the game already decides on: air (drowning), to be put out (on fire),
warmth (cold > 60: "a fire"), food (hunger > P_HUNGRY: "food. the nearest wheat is …" / "anything to eat"), sleep,
a house of their own (no home: the house planned for them, `bOwnsSite`, with its `bShare` and what it is short of;
or "somewhere to build"), something to do (bored), else "nothing much. content".

**Duck**: name of kind (or DUCKLING), dMood, who leads it / how many ducklings follow, then
`[ FEED ] [ BURN ] [ SMITE ]` and `[ FOLLOW ]` under them. Button labels are short where room is short
(`FEED`, `BURN`, `SMITE`; `FINISH`, `BURN`, `DESTROY` for sites) so three fit across 140px at the panel's 7px font.

**Site**
```
ALDRIC'S HOUSE                                ← bLabel, capitalised
built · lived in by Aldric (home)             ← done / under construction / being mended / given up soon
PROGRESS ▓▓▓▓▓▓▓░░░  72%                      ← bShare (hidden when done and whole)
NEEDS    6 boards · 4 stone                   ← bNeed per resource still owed (wood in boards)
ON SITE  2 boards                             ← s.stock
WORKING  Aldric, Berta                         ← peasants whose task.site is this id
NOTE     waiting for the water to run off      ← bWhy / s.note, when there is one
[ FINISH ] [RESTOCK] [PRIORITY]  ← COMPLETE, RESTOCK, PRIORITY in full in the bar
[ BURN ] [ DESTROY ]             ← SET ON FIRE, DESTROY
```
For a field the progress line is the crop (sown / growing / ripe %); for a mine, its depth and what it has found; for
a well, its tank; for a great work, its stage name and the next stage. A **cross** says who lies there and how
(`g.dead`'s entry whose `site` is this one: "HERE LIES BERTA THE BOLD · Berta the Bold was struck down from above"),
how many flowers and nuggets have been left on it; a **statue** whom it is of (`s.of`), and whether they are still
alive to admire it. Each of these comes from the module that owns
the kind through one small hook per module, `xCard(g, s)` → extra lines (or nothing), so game.ts does not learn every
kind's internals.

Buttons that cannot do anything are drawn dim with a reason on hover in the bar ("nothing here burns", "already
finished", "nothing to feed: they are full"). Under CURSOR a press anywhere on the card is used up (`g.eaten`): it
never selects through it. **Under any other tool the card folds to its title line** (name, mood, `[x]`), so it does not
sit over the field you are painting; a press on that line is used up, the rest of the field paints as ever. `[x]`
closes it (deselects).

## 5. The actions

All actions go through one function, `curAct(g, action, k, id)`. **One source of truth for replay:** a press on the
card is resolved, at the press, into an act string — `"cur:smite:p:17"`, `"cur:close"`, `"cur:follow:d:4"` — exactly as
a press on the panel is resolved into `"sel:SAND"` today, and goes through `gameTap(g, x, y, act)`'s existing `act`
argument. This is new for the save journal (today `gameTap` journals the tap before any act exists, and only the
harness keeps acts): the CURSOR act is resolved before `gameTap`'s `saveInput("tap", …)` and journalled in it as an
`act` field, and save replay hands it back to `gameTap`. In the harness, `_panelAct` gains a card branch
(`curActAt(g, mx, my)`), `tap()`/`drag()` widen their "panel or flyout" test to "panel, flyout or card", and `up()`
records the release act as `down()` records the press, so a replay — headless, at 640×410, with no card drawn and maybe a different corner — calls `curAct` with the
same target id and never re-hit-tests the card. There is no separate "act" op.
**Field clicks too.** Selecting is not purely UI (the sky's eye makes the selected peasant flinch or wave, §5), so
the click-vs-drag decision at release is resolved into an act as well — `"cur:sel:p:17"`, `"cur:sel:s:9"`,
`"cur:sel:none"` — journalled with the release (`saveInput("up", { …, act })`) and recorded by the harness's release
the way `_panelAct` records presses; the replay applies the act and never re-runs the 3px threshold or the hit test. (The harness gains `h.cursorAct(a)`,
sugar for a tap carrying that act string, for scripted tests.) The card's rect and buttons are laid out in the update
(`curStep`), not in drawing, so a live press and the picture always agree. The DESTROY confirm window is 120 updates
(`g.t`), not wall-clock; only the confirming press carries the act. Randomness, where any, is the simulation's dice. Effects use the game's own systems, so the
village reacts the way it reacts to anything else.

**The sky remembers.** hand.ts already keeps a ledger of what the hand from the sky does to the village (`handDeed`,
`H_DEEDS`: each deed moves the peasant's own `feel` and the village's `kind`/`cruel`; `handView` is what somebody
thinks of the sky; the `wrath` and `kindly` achievements; thank-you gifts left out on the hill). The cursor's actions
are deeds of the same sky, booked there. `handDeed(g, p, d)` moves one peasant's `feel` and the village's
`kind`/`cruel`, so each action books the village once (`handDeed(g, null, d)`) and moves the feelings it concerns
itself: new deeds `smote` (cruel +3; every living witness within `CUR_SEE` `feel` −3 — the victim is dead), `burned`
(cruel +2; the victim, or a burned house's owner, −3), `blessed` (kind +2; the peasant +3), `razed` (cruel +2; the
owner, and anybody knocked flat, −3), `raised` (COMPLETE; kind +1; the credited builder and the owner +2). The same
peasant and deed book their `feel` at most once per `H_QUIET` (`p.deedT[d]`); and the village's `kind`/`cruel` take
**one cursor deed of each kind per `H_QUIET` for the whole village** (`g.hand.curT[d]`), so feeding five peasants in a
row, or smiting four, is one entry in the ledger, not five or four. The `wrath`/`kindly` achievements then take
minutes of a consistent sky, as they do for the hand, not seconds. So a village you
smite fears the sky, and one you feed leaves gifts out for it (hand.ts's thank-you), and the two achievements come
either way. And it shows when you look at them: **selecting a peasant is the sky's eye on them**. One who thinks ill of
the sky (`handView < 0`) flinches — stops dead (`idle`), turns to face away, and says so (the `handGrudge` lines, plus
"IT'S LOOKING AT ME") — but is **not** set panicking (panic runs people into ponds and off ledges: that is for real
deeds, and looking must stay harmless); one who
thinks well of it stops and waves (`p.ask`, as under the hand); one with no view glances up. Not while asleep,
burning or busy with a bucket (the same exceptions `handHover` makes), and at most once per peasant per `H_QUIET`
(their `handLook` tick, the very one `handHover` uses), so clicking somebody over and over is not a way to keep them
panicking. `g.hand` is made on the first deed if
there is none (the same initialiser `handLift` uses).

### Peasant
- **SMITE** — a lightning bolt comes down on them (drawn with the existing bolt effect, `g.bolts`), but *only they*
  die: `pDie(g, p, "smite")`, with new `P_DEATH.smite` lines ("{n} was struck down from above", "{n} angered the sky",
  "{n} was smitten. nobody knows what for", …). Being a `pDie`, everything downstream follows: the grave says how,
  the mourning, the bucket they were carrying spills, a newcomer walks in later. A small scorch (ash, as a "zap" death
  leaves). Witnesses within `CUR_SEE` (40 cells, the one radius for panic, the ledger's `feel` and who says something) get
  the panic they get from a bang (`panic` set as for a nearby explosion), and
  one of them may say something. The ground is not glassed and nobody else is hurt — this is the precise
  instrument; LIGHTNING is the blunt one.
  One press; no confirm (NUKE and LIGHTNING do not ask either).
- **SET ON FIRE** — `pIgnite(g, p)`, the same ignition fire gives them, so the run-for-the-pond, the bucket brigade and
  the screaming all happen. Dim while already burning or under water.
- **FEED & HEAL** — hunger to 0 (well fed, so they start thinking), out if burning, warmed (cold 0, warm 0), acid and
  stun cleared, air refilled, panic calmed; a little sparkle of gold glints, and they say something grateful
  (`pSay` with a new "blessed" line set: "…I feel wonderful", "was that you?", "THANK YOU, SKY"). Booked as `blessed`,
  so later they may leave something out for the sky, as hand.ts's `thank` task does. Does not raise the dead, wake
  the sleeping, or cure old age.
- **FOLLOW** — see §4.

### Duck
- **SMITE** — bolt, `dDie(g, d, "smite")` with a feather puff.
- **SET ON FIRE** — the duck fire flag, as fire gives it.
- **FEED** — a few seeds dropped beside it (real `SEED` cells, so it dabbles at them, and the rest may sprout).
- **FOLLOW**.

### Site
- **COMPLETE** — every cell of its plan that is not as planned (`!bOk`) is made so: a cell to be filled gets `e.v`
  (`sandPlace`; concrete as set CONCRETE, not MORTAR, so `wReady` holds; a window's or pane's `aux` as planned); a cell
  to be dug (`e.v === EMPTY`, `e.mine` included) is emptied, and what came out of it goes nowhere (a mine dug in an
  instant, its rock vanished: it is a miracle, after all); `e.strip` cells are marked `gone`; cells switched off for now
  (`e.off > g.tick`) and cells being let be (`e.letBe`) are left alone; cells someone is standing in (`bInTheWay`) are
  skipped — the builders finish those themselves. The site's owed resources are cleared. Then, if `bFinished`,
  `bFinish(g, s, p)` with `p` = whoever was working on it, else the nearest living peasant (so the news is "Berta built
  a jetty", the owner moves in, achievements fire). If no peasant is alive, the cells are filled and the site is left
  for the game's own inspection to mark done. The kinds with their own finishing go through it, never round it: the
  hill (`s.hill`) finishes through `hlDone`/`hlStageDone` exactly as `bFinish` routes it; a **great work** with wet
  concrete in it finishes when `wReady` says (the cells are set, so it is at once). A great work built in stages
  completes its **current stage** (the next is planned by wonders.ts as it would be); the card shows "stage 2 of 3", so
  a second COMPLETE is the obvious next click. Decided: **it is allowed, on purpose** — this is the game where NUKE is
  one click — so the work's own finish runs (its fanfare, its bells) and it counts in WONDERS; but it is marked
  `s.sky = 1` for good, its card says "raised by the sky", its news line says so ("the sky put up the observatory. the
  village stands and stares"), and **its first-time achievement is withheld** (`achieve` is skipped while `s.sky`): the
  first sky-raised work earns one achievement of its own instead (the check lives in `wFinish`, where a work's
  achievement fires, and nowhere else), "THE SKY'S OWN". The village's achievement for a
  work is only had by the village building it, or by building another the long way. A field: tilled and sown (its wheat then grows as wheat grows). Dim when
  already done and whole. It is noticed: a news line of its own ("the jetty built itself, all at once. Berta takes the
  credit" — the credited builder's name, or "nobody knows who" when none) instead of bFinish's plain "built a …" (the
  mechanism: `s.curBy = "raise"` is set before `bFinish`/`bInspect` are called and cleared after; the two `feed` calls
  that would say "built a …" / "is gone" check it and stay quiet, and cursor.ts writes its own line under the same
  `"plan"+id` / `"fix"+id` key; a house's "has a house now" and a move-in line are kept — they are news about people), a
  glint of sparks over the site, and one or two witnesses within `CUR_SEE` say something astonished (a new `miracle`
  say set: "it just… went up", "I only blinked", "SKY?"). Booked as `raised`.
- **SET ON FIRE** — every flammable cell of the site (wood, planks, doors, beds, thatch, stairs, ladders, crops…)
  is a candidate; the fire is started at **two** of them, chosen deterministically: the lowest flammable cell nearest
  the site's door (or its centre column, if it has no door), and the one furthest from it along the bottom. Started as
  fire starts anywhere (`pIgniteCell`), so it catches and spreads the way a real fire does and the bucket brigade has
  a chance. Booked as `burned` to the owner. Dim with "nothing here burns" for all-stone works.
- **DESTROY** — it comes down. hand.ts already has the motion: `handFall` takes every built cell of a site
  (`e.v !== EMPTY` and in place) and flings it with `sandFling`, marking each grain as the hand's (`g.ph[q] = 1`), so
  that wherever it strikes — a neighbour's wall, the edge of the valley, the end of its life — `partHand`/`handLand`
  set it down **in its own column, on top of what is there**: grains heap, nothing sticks to a wall in mid-air, nothing
  is lost off the edge. DESTROY does the same, with a small outward-and-up kick from the site's centre and a bang
  sound, after turning each cell into what it lands as: planks, doors, beds, stairs, ladders,
  trestle → `WOOD`; stonework, concrete, firebrick → `STONE`; stained glass → `GLASS`; girders → `METAL`; a lantern →
  `FIRE` (a smashed lantern starts a fire); earth and wheat → `SAND`/`SEED`. So the roof falls in, the timber lands in
  heaps the village will chop and use again, a stone tower buries its neighbours, a bridge drops into the pond. Over
  the particle budget (`PMAX`), the rest of the cells crumble in place to the same material, loose (sand where
  stone, ash where wood). Anybody inside is knocked flat (the bowling rule's shove, `H_SHOVE`), not killed. The site
  record is then settled at once, through the game's own code: a **finished** site gets `s.handX = 1` (the flag
  hand.ts already sets to force a ruin) and `bInspect(g, s, idx)` is called on it there and then, so it is mourned and
  forgotten, the owner homeless (and, for a house, the `ruin` achievement and the house's tale, as `bInspect` does for
  houses; nothing more is invented for other kinds);
  an **unfinished** one (which `bInspect` never looks at, and builders would just put back) is given up as the village
  gives one up — `bGiveBack(s, bNearestLiving(g, s))` + `bRemove` (with no living peasant, the stock drops as cells
  of its material at the site). **Stacks come down together**: a house with a
  flat over it (`sOver`) takes its flats with it, and a platform carrying a house (`plCarries`) its house, each
  destroyed the same way, top first — otherwise `bInspect` refuses the ruin and mends it. Dim where `bInspect` would
  not settle it: **mines** and written-off tunnels ("a hole in the ground: there is nothing to knock down", as
  `bInspect` itself says), a site **in the hand** (`handH`/`handD`: "it is in the hand"), the **ice palace** (`melts`:
  "it is melting. give it time"), and **the hill** (`s.hill` / `kind === "rubble"`: "it is the hill. it will be a hill"
  — it is the village's heap, huge, and has its own ruin in hill.ts). A site **on fire** keeps `handX`, and the ruin is settled by the first inspection
  after the fire is out (the card says "coming down… once the fire is out"). It has a voice: the news line is the
  sky's ("the sky knocked down Aldric's house"), replacing `bInspect`'s plain "is gone" for this one (`s.curBy =
  "raze"`, as for COMPLETE), and the owner and a
  witness or two say something from a new `razed` say set ("it just fell DOWN", "I was IN that", "…my bed"). Booked as
  `razed`. Cannot be undone, so on **a great work, or a house somebody is inside**, it asks once: "DESTROY? again"
  on the button for 2 s; only the confirming press is journalled. Anything else comes down on one press.
- **RESTOCK** — everything it still wants goes on its pile (`curStockWants`): for one going up or being mended, `bNeed`
  of every resource its unbuilt cells are priced in, wet concrete as lumps gone off (a cell's worth each); for a built
  **furnace**, ore and coal up to a pocketful (12) each; for a built **lighthouse** under a barrel, a barrel of oil.
  The builders do the rest, off the pile. News ("the sky left 40 boards, 12 stone at Aldric's house"), a witness's
  word, booked as `stocked` (kind +1, the owner +1). Dimmed when it wants nothing ("it wants nothing brought" / "built,
  and wants for nothing").
- **PRIORITY** — a toggle, `s.prio` (saved with the site, cleared by `bFinish`). Carriers rank it 400 cells nearer
  than it is (`bNearestSite`, `B_PRIO`), so it wins over anything nearby and reaches well past the usual 170; and the
  empty-handed, whenever they look for something to do, go and build off its pile while it has fewer than six at it
  (`bPrioSite`, `B_PRIO_CREW`; a great work's crew cap still holds). Lit on the card while on. Not for a finished site,
  a field or a mine (`s.free`). RESTOCK then PRIORITY is "this one, now".

## 6. Code shape

- New file **`cursor.ts`** (loaded after `hand.ts`, before `save.ts`, in index.html, vite config and harness loader
  order): selection state, hit test, card layout + drawing, actions, follow. game.ts gets small hooks only:
  - `gameTap`: CURSOR branch → `curPress(g)`; `sandRelease` → `curRelease(g)`; `gameUpdate1` → `curStep(g)` (drag pan,
    fling, follow, epitaph timers).
  - drawing: `drawCur(g, c)` after the field and before the bar; the bar's hover line gets the CURSOR case.
  - `painting()` false for CURSOR; `gameKey` Esc deselects; the pointer-cursor style.
- `xCard` hooks in ideas.ts / mines.ts / oil.ts / wonders.ts for kind-specific lines (each a few lines; absent = none).
- `P_DEATH.smite`, a duck death cause, a `blessed` say set, the new `H_DEEDS`.
- `camGrab/camGrabMove/camGrabEnd` in game.ts, replacing touch.ts's `tpDrag*` bodies.
- The layout object fields (§1) in `panelAt`/`rowAt`/`rowY`, and the harness's `_scLayout`.

## 7. Order of work

Three changes, landed in order so a regression in the replay fixtures pins to one of them, the suite green after each:
1. **The panel row**: CURSOR in PICK, the layout object, `button()` heights, eyedrop by name, saves' and the harness's
   old layouts, arrow keys on replay. CURSOR does nothing yet but pan (the shared grab).
2. **Selection and the card**: hit test, `g.cur`, selection acts, card layout/drawing, hover, FOLLOW, epitaphs,
   the `xCard` hooks.
3. **The deeds**: the actions, the sky's ledger, the say sets and news lines, the achievement.

## 8. Tests

`test/cursor.js`, in the suite:

1. CURSOR is `PICK[0]`, `FUN_N` is 8, the panel's rows and buttons fit in VH, and every button is where `panelAt` says.
2. A click on a peasant selects it; on a house, the house; on a ladder on a house's wall, the ladder; on open sky inside
   a mine's box, nothing.
3. A drag pans `camX` by the drag distance, selects nothing and paints nothing; in a one-screen valley it does nothing.
4. Right-drag with CURSOR erases nothing.
5. Middle-click on a peasant picks PEASANT, on a duck DUCK.
6. SMITE kills exactly the selected peasant, cause `"smite"`, `rip` +1, everybody else alive.
7. FEED & HEAL zeroes hunger and puts out fire; five FEEDs on one peasant book the ledger once.
8. SMITE and FEED move `g.hand.kind/cruel`, and four SMITEs on four peasants in a row book `cruel` once.
9. COMPLETE on a planned house makes every unblocked plan cell `bOk`, the house done, the owner home; the news line is
   the sky's, not "built a".
10. COMPLETE on a planned great work finishes it with `s.sky` set, and its first-time achievement withheld.
11. DESTROY of a finished wooden house puts hand grains in the air, WOOD on the ground within N ticks, the site gone,
    the owner homeless, and a peasant who was inside alive; DESTROY on a mine and on the hill is refused.
12. SET ON FIRE on a wooden house has FIRE in it within N ticks; on a stone work it is refused.
13. Every action and a field selection, recorded through the harness, replay to the same state (determinism), including
    from a keyframe with FOLLOW on.
14. A recording made before CURSOR (each of the harness's three old layouts) replays its bare panel clicks — row 7,
    MORE's row, a flyout row, PAUSE, SIZE+ — onto the same brushes and buttons.
15. The card's rect never intersects the news lines' rects, the header, or the strip.

The existing suite and replay fixtures stay green.

## 9. Out of scope
Multi-select, box-select, giving orders (go here / build this), editing a site's plan, selecting terrain or trees.
