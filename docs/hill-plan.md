# The hill: a plan

*The stone has to go somewhere. So does everybody.*

Status: **v16, built** (phases 1–4 on branch `hill`; §12 records the decisions made in building it). Review scores (consistency / design / entertainment), one line a version:
v1 5.5/6.5/6.5 · v2 6.0/6.5/7.5 · v3 5.5/6.5/7.5 · v4 7/7/7.5 · v5 6.5/7/7 · v6 7/7/7.5 · v7 8.0/7.5/7.5 ·
v8 7.5/7.5/7.5 · v9 7.0/7.0/7.5 · v10 7.0/7.0/7.5 · v11 7.0/7.0/7.0 · v12 7.5/7.5/7.0 · v14 7.5/7.0/7.0 · v15 7.5/7.0/7.5.

**What it is.** The rubble a mine lets go piles up in a heap at the mine head. The village builds a hill from it nearby:
a stone step with a gate through it, a crown, and then a storey a time as the mine goes deeper, each pushing the
steps under it back. It is a stepped green mound. People dig rooms into its cells with a window at the back, wheat grows on its terrace and is kept in a granary in the hall; the bored
climb to the top for the view and roll down the ledges; the heap shrinks and grows beside it as the stone goes back and forth.

**How to read it.** §0 is the evidence, every figure from one output file named there, all from master at 9aa0ab0
with this plan's rules (v16). The rest is the spec. A rule no script ran is marked *not run*.

---

## 0. Evidence

Every run is master with this plan's rules patched in by eval: `econ22.js` with `life24.js`, `geom14.js` and
`metrics4.js`, in the session's scratchpad. Hill runs by `run30.sh`; master by `run13.sh` and four more nudges by the
same master path (`econ12.js`, `NOHILL`). Seeds 3, 7 and 11, four screens (`gw` 1088), 300,000 ticks unless said. The
tables are printed by `gen19.py 30` from the files named in their first cell; nothing in them is typed by hand (rows 0
or none on every seed are left out: heap moved, loose stuff dug by a rise, stale chop errands, hill work held for hands,
deaths, tasks put over a live trip, ceded cells, the cap (off), plants picked; and rows said in a bullet).

### 0.1 What a player sees

- **A heap at the mine head**, once THE HILL is thought of: up to 150 stones drawn, 12 high. Before that it is a
  count, and the valley is master's to the tick (§0.6).
- **A stepped green hill**: a stone step with a gate through it, a crown, and a storey a time behind, each ledge 3
  columns out from the one above. Seeds 3 and 11 reach 60 and 72 rows; seed 7's village
  walks to its mine head late and has a crown only at 254,668, unless **the player paints it a way** (§0.3).
- **Sods laid brown that green over**, and flowers coming up on them, picked when a rise needs the room.
- **Wheat on the terrace**, sown by the hill's own rule, carried in sheaves to **the granary** in the hall and eaten
  from there by the hungry; dugouts with a window over the door, lit while somebody is in; water poured on brown sods greens them; look-outs on the summit, and rollers going down the back a ledge
  at a time, 1 to 2 rolls every 10,000 ticks on seeds 3 and 11.
- **Fire, salt, the hand and the nuke** take it apart; the village mends it, and at 60% gone it is a ruin.

### 0.2 The shape (`g16-*.txt`, `rise16.js` = `rise11r.js` on the h25 window, with `geom12.js`)

The finished hill on seed 11 (R = 4, 72 rows, as in §0.3), front to the left. `H` ladder, `"` turf, `#` stone, `|` door, `.` sand.

```
                HHH""""#
                HHH####"
                HHH    "
   ⋮  (9 more rows the same)
                HHH""""#""#
                HHH#######"
                HHH    ###"
   ⋮  (8 more rows the same)
                HHH    ####
                HHH""""####""#
                HHH##########"
                HHH    ######"
   ⋮  (8 more rows the same)
                HHH    #######
                HHH""""#######""#
                HHH#############"
                HHH    #########"
   ⋮  (8 more rows the same)
                HHH    ##########
                HHH""""##########""#
                HHH################"
                HHH    ############"
   ⋮  (8 more rows the same)
                HHH    #############
  HHH""""""""""""""#################""#
  HHH##################################
  HHH#         ########################
  HHH|                                |
   ⋮  (7 more rows the same)
..HHH|                                | ....
....H################################.......
.......##########################...........
```

| seed (g16-*.txt, the h25 window) | stage cells: step, crown, rise 1, 2, 3, 4 | cells: stone, turf, ladder, door | summit (rows) | mending check: cells, unreachable |
|---|---|---|---|---|
| 3 | 153 · 56 · 150 · 186 · 231 | 372, 79, 180, 18 | 60 | 649, 12 |
| 11 | 162 · 56 · 150 · 186 · 231 · 277 | 538, 95, 217, 18 | 72 | 868, 36 |

The unreachable cells (12 and 36) are core under the gate floor and the lowest band: only digging takes them, and
mending never needs them. The mending check counts every cell the geometry lays (868); the ruin test (§0.5) counts the
hill site's plan at the end of the run (853, 614 of them cut).

### 0.3 Three valleys (`h30-*.txt`, `pa30-7.txt`)

| h30-*.txt, 300,000 ticks | seed 3 | seed 7 | seed 11 |
|---|---|---|---|
| window: rises room (R), columns | 3, 37 | 0, 26 | 4, 40 |
| idea had | 21,000 | 110,400 | 39,600 |
| windows refused: village can't walk there (who could walk to heap, to ladder foot, of) | 0 (8, 8, of 8) | 3 (6, 6, of 7) | 0 (8, 8, of 8) |
| stages done at (step · crown · rises) | 35,973 · 46,786 · 75,870 · 97,159 · 122,787 | 184,573 · 254,668 | 51,679 · 64,112 · 81,382 · 98,448 · 114,911 · 136,224 |
| summit, rows over the gate floor | 60 | 24 | 72 |
| last rise refused for (what stood there, row over the gate floor) | room | not refused | room |
| cells given up: short, walk | 23, 5 | 21, 13 | 33, 4 |
| stone the hill laid (`use.rubble`) | 372 | 55 | 522 |
| heap stone to other sites (`heapTo`) | 624 | 360 | 336 |
| rubble left in the heap | 1,071 | 1,003 | 3,487 |
| dugouts planned, done, lived in (most at once) | 4, 4, 4 (4) | 1, 1, 1 (1) | 1, 1, 0 (1) |
| look-outs: to the summit, got up; to a tower | 8, 8; 5 | 2, 1; 7 | 16, 16; 9 |
| rolls: sent up to roll, never got up, rolled, rolled on from a ledge, reached the ground, stunned | 25, 0, 29, 101, 29, 0 | 2, 0, 1, 1, 1, 0 | 33, 0, 41, 196, 41, 0 |
| sods greened; flowers grown, picked for a rise; sods spread | 152; 21, 11; 0 | 29; 4, 0; 0 | 217; 30, 18; 0 |
| at 300,000: green sods, raw sods, flowers on the hill | 68, 0, 5 | 18, 0, 1 | 84, 0, 9 |
| nights in the hall (people) | 2 (1) | 5 (4) | 0 (0) |
| hauls that failed: reachable, unreachable; spots refused in a move | 9, 0; 0 | 0, 0; 0 | 7, 0; 0 |
| ladder fire, after the terrace test | 144 rungs, 2 sods: mended in 34,200 | 36 rungs, 2 sods: mended in 3,600 | 180 rungs, 2 sods: mended in 6,600 |
| wood fetched for the hill: sent to chop, came | 8, 8 | 9, 7 | 11, 10 |
| hungry kept off hill work; look-outs come down hungry | 101, 0 | 212, 0 | 145, 0 |
| great works done / begun | 5 / 9: duckpalace, theatre, baths (open), baths (open), baths, organ (open), organ, lighthouse (open), pyramid | 2 / 17: duckpalace, lighthouse (open), theatre (open), baths (open), pyramid, baths (open), baths (open), baths (open), baths (open), baths (open), baths (open), baths (open), baths (open), baths (open), baths (open), baths (open), baths (open) | 3 / 7: theatre, foundry (open), foundry, organ (open), organ (open), cathedral, pyramid (open) |
| homes lived in, sampled every 600 ticks: dugouts (samples, somebody in, window lit), other houses (samples, somebody in) | 940, 40, 40; 2665, 373 | 44, 0, 0; 1207, 169 | 85, 7, 7; 2427, 187 |
| a stage due and nobody with 3 wood: chop errands | 0 | 11 | 2 |
| rolls since the crown was done (rolls started, any way up) | 29 in 253,214 ticks = 1.15 per 10,000 | 1 in 45,332 ticks = 0.22 per 10,000 | 41 in 235,888 ticks = 1.74 per 10,000 |
| `hillroll` trips that ended in a roll | 25 of 25 = 100% | 1 of 2 = 50% | 33 of 33 = 100% |
| terrace field: people sent to it by the hill | 41 | 6 | 50 |
| granary: trips, sheaves reaped, peak; hungry fed from it (of them, nearer than their own far meal), sheaves eaten | 61, 36, 13; 9 (0), 27 | 30, 0, 0; 0 (0), 0 | 39, 68, 11; 34 (0), 68 |
| dugouts done; with a window; windows not placed | 4; 4; 0 | 1; 1; 0 | 1; 1; 0 |
| raw sods greened by water (of all greened) | 0 (152) | 0 (29) | 0 (217) |
| terrace field planned by the hill; no plot, nobody could reach it | 1; 0, 0 | 1; 0, 0 | 1; 0, 0 |
| hill `navFind` calls, total ms; `mSpoil` calls, false | 144, 745; 30, 5 | 323, 1,027; 35, 0 | 249, 630; 75, 0 |

- **Seeds 3 and 11** reached 60 and 72 rows, both stopped by `room`. **Seed 3 had stopped at 36** in rounds 26–27
  (`full0@25`, `full0@26`): logged once (`fz2-3.txt`), the cell in the way was a PLANT on the ground in the new ground step's
  column 26, row 1, inside the hill's own box. `hlRiseOk` now picks plants, seeds and flowers anywhere in the rise's
  columns, not only on sods (§3.4): 10 picked in round 29, and that run went on to 60; in round 30 none stood there.
- **Seed 7** builds late: 3 windows refused by the walk check, the step at 184,573. **The player can hurry it**
  (`pa30-7.txt`): 36 cells of STONE painted at 40,200 across the pond's broken bridge (row 152, columns 560–595): the
  idea at 105,600 with 7 of 7 able to walk there, the step at 125,293 and the crown at 141,331, 34 rolls (against 1).
- **The heap is not used up**: 1,003 to 3,487 stones left. **A stepped peak cannot take them**: the crown is 5 columns,
  and a level 3 back from it is 2, under `MINW`. Capping the count at the 150 drawn was run and is not taken (§0.6).
- **Cost**: 144 to 323 hill `navFind` calls a run, 630 to 1,027 ms in all.

**One worked rise** (`rise15.js`, `rise15.txt`: seed 11, rise 1) has 147 entries in 16 parts: core, gate doors and roof,
ledge, band and backfill at phases 0.8–2.25 (the gate's doors at 0.95–1.35), then the ladder (36 rungs, columns
14–16), cliff, lintel, ceiling and tread at 12–34.

Peak check: crown 5 wide, `MINW` 4; a level 3 back from the crown would be 2 wide. Sky cap: seed 11's window (131) has room for 6 levels; after R = 4 rises the summit is at 72 rows.

### 0.4 Repair and ruin (`h30-*.txt`, `b30-*.txt`)

**The face burn** (three cells of FIRE by the lowest face sod with air beside it, watched 24,000 ticks):

| burn (b30-*.txt), once the hill is up | lit at (column, row) | sods burnt in 400 ticks | hill cells wrong after | sand out behind the hill, before → after | mended |
|---|---|---|---|---|---|
| seed 3 | (30, 14) | 17 | 24 | 75 → 95 | in 4,600 ticks |
| seed 7 | (21, 13) | 11 | 11 | 66 → 73 | in 7,000 ticks |
| seed 11 | (33, 14) | 11 | 11 | 80 → 87 | in 4,000 ticks |

**The ladder** (every rung of the crown's ladder and two summit sods lifted after the terrace test, watched 60,000
ticks): mended in 34,200, 3,600 and 6,600 ticks. **The ruin**: over 60% lifted on all three, so all are ruins,
their dugouts go and nobody is left with a home that is not there.

### 0.5 Living on it (`h30-*.txt`, `wd-3.txt`, `r13-*.txt`)

| end-of-run tests (h30-*.txt) | seed 3 | seed 7 | seed 11 |
|---|---|---|---|
| terrace field (30,000 ticks) | the village's own; wheat at 600; 13 wheat, 11 soil at 30,000; hill site whole: True | the village's own; wheat at 600; 14 wheat, 11 soil at 30,000; hill site whole: True | the village's own; wheat at 600; 2 wheat, 11 soil at 30,000; hill site whole: True |
| ruin: 2/3 of the hill's cells lifted, 600 ticks | 456 of 638 cut; ruin: True; dugouts 4 → 0; homes pointing nowhere 0 | 122 of 171 cut; ruin: True; dugouts 1 → 0; homes pointing nowhere 0 | 614 of 854 cut; ruin: True; dugouts 1 → 0; homes pointing nowhere 0 |
| turf spread: 40 sand, one sod at aux 6, all wet, 36,000 ticks | 7 sods, the last 6 along, lowest aux 0 at 36,000 (same from 6,000) | 7 sods, the last 6 along, lowest aux 0 at 36,000 (same from 6,000) | 7 sods, the last 6 along, lowest aux 0 at 36,000 (same from 6,000) |
| greening: 12 raw sods with water poured on, 12 dry, 18,000 ticks | watered: all 12 green at 600 (12 at 18,000); dry: 4,200 (12 at 18,000) | watered: all 12 green at 600 (12 at 18,000); dry: 3,600 (12 at 18,000) | watered: all 12 green at 600 (12 at 18,000); dry: 3,600 (12 at 18,000) |

- **Rolling**: no task was put over a live trip (setter trap: none); 100% of `hillroll` trips ended in a roll on seeds 3
  and 11; **1.15 and 1.74 rolls per 10,000 ticks**, counted from the crown. Look-outs got up 8 and 16 times.
- **The granary**: 61 and 39 reaping trips brought 36 and 68 sheaves in; the hungry came 9 and 34 times and ate 27 and 68.
- **Water greens the hill** (the greening row): 12 raw sods with water poured on were all green at 600 ticks; 12 dry
  ones took 3,600 to 4,200. In the runs nothing waters the hill, so every sod greened dry and spread never fired (0).
- **Dugout windows are lit.** Every dugout done has its window (4, 1, 1), and **every sample with somebody in found it
  lit**: 40 of 40 on seed 3, 7 of 7 on 11 (seed 7's one dugout: nobody in, 44 samples). Rounds 26–27 lit none: the
  shutter was planned in the stone lintel, where a board cannot go (`bFree` wants air or something loose), so the site
  was done without it (`wd-3.txt`: PLANK entry, STONE cell). It is now the doorway's top cell, air, over a 9-row door.
- **The scripted roll** (`r13-*.txt`, `r13s-11.txt`): from the summit at `ivx` 0.9 both seeds reach the ground in
  four ledge drops (largest 11 and 14 rows), nobody stunned; from a ledge's inner sod at 0.3 and 0.6 they stop on the
  ledge, at 0.9 they drop one level.

### 0.6 What it does to the village (`h30`, `hp30p*`, `h29`, `hp29p*`, `m13*`)

**Four screens**, eight runs a side: un-nudged and nudged by one extra random draw at 20,400, 25,200, 30,000, 35,400,
40,200, 45,000 or 50,400 ticks. Homes are houses, storeys and dugouts.

| seed: runs (hill: h30, hp30p*; master: m13, m13p*), each un-nudged + 7 nudges | homes | hungry ticks | great works done | done, sorted | begun |
|---|---|---|---|---|---|
| 3: hill | 9, 8, 8, 9, 9, 10, 7, 11 | 1,035,600–1,447,200 | 5, 3, 7, 5, 4, 7, 2, 7 | 2 3 4 5 5 7 7 7 (mean 5.0) | 9, 20, 10, 9, 12, 10, 4, 8 |
| 3: hill, heap capped at 150 (round 29) | 7, 7, 8, 8, 7, 7, 6, 11 | 1,078,200–1,391,400 | 2, 6, 3, 2, 3, 3, 2, 5 | 2 2 2 3 3 3 5 6 (mean 3.2) | 5, 11, 11, 5, 6, 7, 4, 8 |
| 3: master | 8, 9, 9, 9, 7, 8, 8, 7 | 1,137,600–1,297,200 | 4, 8, 7, 8, 5, 5, 6, 5 | 4 5 5 5 6 7 8 8 (mean 6.0) | 12, 8, 10, 11, 25, 16, 25, 15 |
| 7: hill | 6, 8, 6, 6, 8, 4, 6, 6 | 859,800–1,449,600 | 2, 4, 4, 4, 3, 3, 4, 3 | 2 3 3 3 4 4 4 4 (mean 3.4) | 17, 22, 8, 6, 5, 10, 6, 17 |
| 7: hill, heap capped at 150 (round 29) | 6, 7, 6, 6, 7, 4, 6, 6 | 859,800–1,449,600 | 2, 5, 4, 4, 3, 3, 4, 3 | 2 3 3 3 4 4 4 5 (mean 3.5) | 17, 8, 8, 6, 6, 10, 6, 17 |
| 7: master | 6, 7, 5, 7, 5, 4, 5, 6 | 1,060,800–1,415,400 | 3, 4, 3, 5, 3, 3, 2, 3 | 2 3 3 3 3 3 4 5 (mean 3.2) | 10, 12, 7, 7, 6, 6, 14, 13 |
| 11: hill | 7, 8, 8, 7, 7, 7, 10, 8 | 1,041,000–1,296,000 | 3, 2, 3, 2, 5, 3, 4, 4 | 2 2 3 3 3 4 4 5 (mean 3.2) | 7, 6, 10, 7, 6, 7, 24, 6 |
| 11: hill, heap capped at 150 (round 29) | 6, 8, 8, 7, 7, 6, 10, 12 | 960,600–1,377,000 | 3, 3, 3, 2, 5, 3, 1, 2 | 1 2 2 3 3 3 3 5 (mean 2.8) | 6, 9, 10, 7, 6, 6, 17, 6 |
| 11: master | 9, 7, 9, 8, 7, 9, 7, 6 | 977,400–1,296,000 | 4, 4, 6, 5, 5, 5, 4, 1 | 1 4 4 4 5 5 5 6 (mean 4.2) | 5, 11, 13, 6, 6, 5, 5, 6 |

- **Great works: the distributions overlap on every seed**, so it is not called a regression. Done: seed 3 2–7
  (mean 5.0) against master's 4–8 (6.0); seed 7 2–4 (3.4) against 2–5 (3.2); seed 11 2–5 (3.2) against 1–6 (4.2).
  Single runs had looked worse (seed 11's 3 against 4 un-nudged), but master nudged at 50,400 finishes 1. The
  hill's means are about one lower on seeds 3 and 11: a named soak counter (§8, §9).
- What was looked for on seed 11 (`life20.js` logs each great work's `bRemove` caller): every one dropped is
  `wGiveUpSand` (sand pours back into one cell of its dig more than 60 times), never labour, wood or stone; with the
  heap neither stone to hand nor hauled (`nh27p*-11.txt`) 3, 2, 2, 3; with no hill built at all (nudged at 30,000 in
  round 27, `noroom`) 2 of 7. Holding hill work for a great work short of hands never fired; holding the hill's wood
  for one short of wood (round 27) kept seed 3's third stage from planning between 70,744 and 187,200 and was dropped.
- **The heap cap** (round 29, the second hill row) is not taken: it leaves seed 3 short of heap stone (0 left) and
  costs it great works, 2–6 (mean 3.2), and seeds 7 and 11 gain nothing.
- **Homes**: 7–11 on seed 3 (master 7–9), 4–8 on 7 (4–7), 7–10 on 11 (6–9). **Hungry**: 1,035,600–1,447,200 against
  1,137,600–1,297,200 on 3, 859,800–1,449,600 against 1,060,800–1,415,400 on 7, 1,041,000–1,296,000 against
  977,400–1,296,000 on 11.

**One screen** (`o30-*.txt` against `om13-*.txt`, 90,000 ticks): **why the idea never comes**: on seeds 3 and 7 the mine
lets go rubble but no heap spot passes within 9–36 columns of the head (`rubbleX` stays empty, `hlStep` waits), and on
seed 11 no window fits in 272 columns (`noroom`). With the heap a count until the idea, all three are master's to the tick.

| seed (o30, om13) | heap | houses: hill, master | storeys: hill, master | homeless: hill, master | hungry: hill, master | renovations: hill, master |
|---|---|---|---|---|---|---|
| 3 | a count only, idea not had | 3, 3 | 1, 1 | 274,800, 274,800 | 97,800, 97,800 | 0, 0 |
| 7 | a count only, idea not had | 3, 3 | 2, 2 | 178,800, 178,800 | 158,400, 158,400 | 0, 0 |
| 11 | a count only, idea not had | 3, 3 | 3, 3 | 210,600, 210,600 | 138,000, 138,000 | 2, 2 |

### 0.7 Not run

Sod watering by bucket (§11); the rise-clearing rule for loose stuff (no rise met any); stone painted on the mound
(§3.1); the nuke, salt and acid (§6); the save keys (§3.5). Each is marked *not run* where it is specified.

---

## 1. Phases

1. **TURF** (§2): a new material. Ships alone.
2. **THE HILL** (§3, §4): the heap, the hill and its rises, the gate, repair.
3. **Living on it** (§5): homes in the cells, the view, rolling.
4. **Player toys** (§6) and the README (§10).

---

## 2. TURF (phase 1)

### 2.1 Tables (world.ts unless said)

| where | change |
|---|---|
| `MAT` | `TURF: 55` |
| `SOLID`, `STILL` | add it (so it is in `P_BODYM`, `P_FOOTM`, `NAV_FOOTM` at load) |
| `SAND_DENS`, `SAND_FREE`, `SAND_POUR` | by index after the literals: 9, 0, 0, as stone. 53 and 54 stay holes |
| `SAND_SHADES[55]` | `["#5d9a3c", "#68a845", "#548c36", "#72b04e", "#7e7c46", "#88854c", "#747040", "#918b54"]`; `sh & 4` is a raw (brown) sod |
| game.ts | nothing for the brush: `more: "build"` puts it in MORE's BUILDING group (`MORE_GROUPS`, game.ts:597). The tip at game.ts:85 becomes "tip: MORE, under ERASE: coal, ore, gold, building stone, turf. paint some near a mine" |
| `PICK` | after TRESTLE: `{ m: MAT.TURF, name: "TURF", key: "", more: "build", desc: "sand held together by roots. does not move. fire takes it back to sand, and so does salt. wet sand by it greens over. seeds take on it." }` |
| `sandPlace` | `if (v === MAT.TURF) { g.sh[j] &= ~4; g.aux[j] = 6; turfMark(g, j); }` |
| seed sprouting (JS and lib.rs) | TURF beside SAND, ASH, PLANT and SOIL |
| build.ts `B_TILL`, `B_DIG` | `+ TURF` |
| build.ts `bPlace` | `if (e.v === MAT.TURF) { g.sh[e.i] \|= 4; turfMark(g, e.i); }` |

TURF is not in `REST_KIND`, `WOODY`, `LEAFY`, `AIRY`, `P_PASS` or `P_FLAM`. `aux` on turf is the spread generation: 6 for
a laid or painted sod. **Every TURF plan entry carries `a: 6`** (`bPlace` writes `aux = e.a`), greening leaves `aux` as it
is, and a spread sod is `aux − 1`, so a sod's spread stops 6 generations out (§0.5; v14 reset `aux` to 6 on greening).

**A dug sod is sand.** `bDig` throws what it digs (`bToss` → `sandFling`), and a flung particle keeps its material; it
would land as TURF with `aux` 0 and no `turfMark`. So `bDig` and `mSpoil` call `heatBecome(g, i, MAT.SAND)` on a TURF
cell before they throw or swap it. Blast debris can still land as turf; the slow pass (§2.4) finds it.

### 2.2 Heat, Rust, saves

- `def(MAT.TURF, 1.2, 0.08)` in heat.ts, with no `hi`: heat alone never changes turf.
- Rust: `KNOWN_MATS = 56` and the seed line; `ABI` stays 4. After `wasm/build.sh`: `node test/run.js wasm`, `heat:`,
  `harness/same.js`, which must also cover a valley with turf painted in (the fire pass is JS, run under the WASM step).
- `g.turfLo`, `g.turfHi` (each row's turf x-range) are allocated by the first `turfMark` and saved. A valley with no
  turf has neither, and its saves are unchanged. `turfAfterLoad(g)` is the last line of `saveLoad`: a grid with TURF
  and no `turfLo` gets `turfMark` over every row.
- Clearing: `hlClearWorld(g)` beside `wClearWorld` in `sandClear`; `hlReset(g)` after `wReset` in ideas.ts. They delete
  `turfLo`, `turfHi` and every hill key (§3.1, §3.5).

### 2.3 `turfStep(g)` (world.ts, JS for both engines)

After `partStep` in game.ts's two step loops, touch.ts and harness.js `PHASES`. Returns at once without `g.turfLo`.
Its die is `turfDie(i, t) = (Math.imul(i, 0x9E3779B1) ^ Math.imul(t, 0x85EBCA77)) >>> 24`; it never calls
`Math.random`, `irnd` or `sandSet`. Every TURF → SAND is `heatBecome(g, i, MAT.SAND)`, which keeps the cell's heat.

**Fire pass, every tick**, over each row's `[turfLo, turfHi]`: a TURF cell with `T ≥ 250`, or an 8-neighbour FIRE,
EMBER, LAVA or TORCH, becomes SAND if `turfDie < 128`, and spawns FIRE in its first EMPTY 4-neighbour (up, left,
right, down) with `heatSpawn(g, i, j, MAT.FIRE)`. **The sod pays** the spawned fire's heat, as `econ14.js` does.
**Cost** (`bench13.txt`): a painted block of 20,000 sods costs 1.2 ms a tick against a 3.6 ms tick. Skipping rows is
not an option: visiting every 2nd row burnt 5 of a face's 11 sods and every 4th row 1 (`burnst13.txt`), against all 11
every tick. So the pass stays whole and returns at once where a row has no turf; a hill is about 2,800 cells.

**Slow pass**, rows with `y ≡ tick (mod 32)`, **over the whole row** (so turf that arrived without `turfMark`, from
a blast or the hand, is found and the row's range rebuilt). Each TURF cell takes the first rule that applies:

| condition | chance | becomes |
|---|---|---|
| the cell under it is AIRY or LIQUID | always | SAND (a burnt face comes down) |
| SALT, SALTWATER or ACID 4-adjacent | 64/256 | SAND |
| raw, wet: water 4-adjacent or 2 above, or a 4-adjacent sod with water 4-adjacent | 64/256 | green |
| raw | 4/256 | green (`aux` unchanged) |
| green, `aux ≥ 1`, a 4-adjacent SAND `j` with EMPTY above, `WET(i) \|\| WET(j)`, no `bmark`, in no site box but the hill's own | 16/256 | `j` raw TURF, `aux = aux[i] − 1` |
| green, EMPTY above, unmarked, no LEAFY cell within 3 columns and 3 rows up | 1/256 (`turfDie = 7`) | a FLOWER above it |

`WET(c)`: a WATER cell 4-adjacent to `c`. A laid sod is raw (`bPlace` sets `sh |= 4`). **Water greens the hill**:
pour it on and the sods under it and beside them green 16 times as fast (§0.5). **Spread is never seen in the runs**
(0 every seed): nothing waters a laid sod, and spread needs `WET`. Bucket watering is in §11. A SEED on TURF sprouts as on
sand (`sandPowder`'s ground test gains TURF).

---

## 3. THE HILL (phase 2, `hill.ts`)

### 3.1 The heap

```
IDEAS.push({ id: "hill", fresh: true, name: "the hill", title: "THE HILL",
  sub: "all that stone, left in a heap at the mine head. pile it up, and live on it",
  hint: "landscaping, a mine, and a heap of rubble at the head of it",
  ready: function (g) { return hlReady(g); } });
```

**Rubble.** In `mMine`, a stone let go because the pocket is full adds 1 to `g.rubble` and `g.rubbleIn`; with no heap
yet, `hlHeapAt(g, s, null)` looks for one. **Until `g.know.hill` the heap is a count and a spot only**: `hlHeapAt`
sets `g.rubbleX`, `g.rubbleY`, `g.rubbleL` and nothing else, and `hlPileSync` does nothing. The heap's site and its
mound are made the first time `hlPileSync` runs after the idea. So a valley that never has the idea is master's to the
tick (§0.6).

**`hlHeapAt(g, s, not)`.** The shaft head is `hd` (a tunnel's mine). If `not` is given, `g.rubbleNo[not] = tick +
30000`. From `hd.cx ± 9` out to `± 36`, downhill side first, skipping refused columns, it takes the first `x` where
`x − 1 .. x + 3` (mirrored away from the shaft) all pass `mSpoilAt(g, hd, c) > 0` and `navStand(g, x, G_x − 1)`.
The run-out `L` grows from 3 while column `x + L + 1` passes, to 25 (`g.rubbleL`). None found: no heap; the next stone
asks again. Found: `g.rubbleX = x`, `g.rubbleY = G_x − 1`, and a site `bNew(g, "rubble", null, [], box, { done: true })`
over columns `x − 1 .. x + L` and rows from 14 over the highest of their ground to the lowest. A move removes the old
site and lifts the old mound (`heatVanish`) **without changing `g.rubble`**.

**The mound is real stone.** `hlPileSync` (each `hlStep`, each haul) keeps `min(150, g.rubble)` STONE cells in
`g.rubblePile`. Level 0 is columns `x + 2 .. x + L` on each column's own ground; level `k` (to 11) is columns
`x + 2 + k .. x + L − k`, and a cell of it only over a cell of the mound, so no stone is over air. Cells are laid
bottom up into EMPTY, unmarked cells nobody stands in, with **a hashed shade** (`sh = Math.imul(i, 0x9E3779B1) >>> 24`,
not `sandPlace`'s `irnd`), and taken top down. A mound cell that is not STONE any more is a stone gone from `g.rubble`.

**Moving it.** Three failed hauls in a row (§3.6) call `hlHeapAt(g, hd, g.rubbleX, p)` with the third hauler `p`.
Columns `rubbleX ± (L + 1)` are refused 30,000 ticks, and a new spot is taken only if `navFind` (200,000 places) takes
`p` to within 1 column and 3 rows of it; a spot `p` cannot reach is refused too, up to 8 tries. **Every heap spot,
first or moved, must pass `navFind` from where a miner stands at the shaft head to it and back** (300,000 places
each way; the shaft column's own ground is the shaft's bottom, so it cannot be the start): miners and haulers come and
go by the head. A peasant is sent to haul only if `navFind` takes them from where they stand to the heap (asked once
per 3,000 ticks each, `hlCanHaul`). **A failed haul that
`navFind` shows could never have arrived** (the hauler is cut off from the heap) does not count toward a move: that
hauler is kept off hauling 30,000 ticks instead, and somebody who can get there goes.

**The heap is not capped.** Counting a stone let go only while `g.rubble < 150`, so every stone counted is drawn, was
run (round 29) and starved seed 3's great works of heap stone (§0.6); the leftover stays a count. **Stone painted on the
mound** (into an empty mound cell, over a mound cell) is taken into `g.rubblePile` and adds 1 to `g.rubble` (*not run*).

**Ready** (`hlReady`, rolls nothing): `g.know.dig && g.know.mine`; no hill standing, and none gone in 60,000 ticks;
`g.rubbleX != null && g.rubble ≥ 24`; `hlFind` finds a window (cached 3,000 ticks, `g.hillRoomT`); **and that window
passes `hlWalkCk`** (§3.4) from the peasant nearest it, cached in `hlReady` (3,000 ticks after a pass, 30,000 after a
refusal, `g.hillPossT`): **the idea comes only when a hill could be planned** (seed 7: 3 refused, `h30-7.txt`). The spark fires in
`mMine` when a stone is let go and the hill is ready (`wSpark(g, p, "hill")`); `hlStep` also polls every 600 ticks for
the peasant nearest the heap. **Until the idea is had, the heap is only a heap** (§3.6).

### 3.2 Geometry (`geom12.js`)

**Columns** count from the front: `b = x0 + W/2 < rMid(g) ? −1 : +1`; column `c` is `x0 + c` (b > 0) or `x0 + W − 1 −
c`. The ladder, the front door and the cells face the village. `u = c − 3`. **Rows:** `Y1` is the highest ground under
`c = 0..12`; `Z_s = Y1 − 12s`.

**The window** keeps room for `R` rises (0 to 5): `W = 26` (R = 0) or `26 + 2 + 3R`.

| columns | what |
|---|---|
| `c = 0..2` | ladder 1 |
| `u = 0..19` | the step |
| `u = 20 .. 21 + 3R` | room for the rises (none when R = 0) |
| the next 3 columns | the foot; **the first of them is the mouth** (where the back door lets out) |

**Stage 1, the step**, from `Z_1` down to each column's ground (ground already there is left):

| part | where | material |
|---|---|---|
| gate | rows `Y1 − 9 .. Y1 − 1`, `u = 0..19` | EMPTY, phase 0 |
| front door, back door | the gate rows at `u = 0` and `u = 19` | DOOR, at their row's phase (they hold up the roof) |
| hall | `u = 1..9`, rows `Y1 − 10 .. Y1 − 1` | EMPTY, phase 0 |
| gate roof | rows `Y1 − 11 .. Y1 − 10` | STONE |
| tread | row `Z_1` | TURF, `ru: 2` |
| cap; pad | row `Z_1`: `u = 19`; `u = 14..18` | STONE |
| core | the rest | STONE |

Where two rows name a cell, the more specific part wins: a door over the gate, the hall over the roof (so the hall is
10 rows high under a one-row roof), the cap and pad over the tread.

**Stage 2, the crown**, on the pad, `u = 14..18`, rows `Z_2 .. Z_1 − 1`: tread `u = 14..17` (TURF) and cap `u = 18`
(STONE) on row `Z_2`; turf cliff `u = 18` below; `u = 14` a stone lintel over a 10-row doorway; `u = 15..17` a stone
ceiling over a 3 × 10 cell; its ladder at `u = 11..13` on the terrace. Only if `Z_2 ≥ 50` and `hlFitUp` (§3.4).

**Levels.** Level 0 is the step, level 1 the crown, level `j + 1` rise `j`'s storey. After `K` rises level `j` reaches
back to `ext(K, j)`: 19 (level 0) or 18 (the others) as first built; `21 + 3(K − j)` once pushed. So every level stands
3 columns out from the one on it.

**Rise `K` (stage `2 + K`)** puts the crown's shape on top (rows `Z_{2+K} .. Z_{1+K} − 1`, the ladder carried up) and
plans each level `j = 0..K` from `u = 19` (level 0) or `18` out to `E = ext(K, j)`, dropping cells already right:

| part | where | material |
|---|---|---|
| bed | top row, up to `E − 3` | STONE |
| ledge | top row, `E − 2 .. E − 1` | TURF (level 0: `ru: 2`) |
| lip cap | top row, `E` | STONE |
| face; sill | `u = E` below the top; its bottom row | TURF; STONE |
| backfill | `u = 18` below the top (the old cliff) | STONE |
| band | the rest | STONE |
| level 0 instead | gate roof, gate (EMPTY), **new back door at `E`**, core below the floor | as stage 1 |

What a rise covers turns to stone; its sods are dug as sand to `H.sand` first.

**Phases of a rise.** EMPTY cells are 0, but **the old back door's cells are cleared at 1.6**, after the new back door
is in, so the gate's back is never open during a rise. Other level cells are `0.5 + 1.2j + 0.05·min(20, yB − y)`: level
by level, each bottom up. Level cells have `rd: 13`, and levels `j ≥ 1` also `rx: 7`: they are laid by somebody on the
summit or a ledge, leaning over: the reach fields a dome's cells use (heavens.ts:299 gives them `rx: 7, ru: 15`), the same
mechanism. The storey and its rungs go in at `10 + 2r`.

**Bounds.** A rise is refused (asked again in 6,000 ticks) when `K > min(3 + floor(g.rubble / 400), 8)`, `K > R`,
`Z_{2+K} < 50`, or anything is in the way (§3.4). It is due when the crown is up, no stage is going, the last stage was
done 10,000 ticks ago, and 50 more stones have been let go since (`g.rubbleIn`).

**Ladders** are 3 LADDER columns at 1/3 board a cell. Every rung goes in with its row, `10 + 2r`, in building and in
mending. Ladder 1 runs from `Z_1` to the ground; the crown's ladder stands on the terrace and goes up through every
storey. A storey's doorway is the column beside its ladder.

**The silhouette** is in §0.2.

### 3.3 Cells

`rise11r.js` with `geom12.js` counts every stage and the finished hill (§0.2). A rise digs out the sods it covers;
each lays a new 9-cell back door and clears the old one, so the hill always has 18 door cells. A rise takes 12 boards
of rungs and 9 of door.

### 3.4 Where: `hlFind`, `hlFit`, `hlFitUp`, `hlRiseOk`

**`hlFind`** tries `R = 5, 4, … 0`, each with `wPlot(g, { w: W(R), sky: 32, rough: 20, edge: true, pad: 2, fit: hlFit(R) })`;
the first window found wins, **except that a window with no room for rises (R = 0) is taken only once 30,000 ticks
have gone since the idea**; until then `hlFind` asks again every 3,000 ticks. **`hlFit`** needs: ladder 1's three columns within 3 rows of `Y1`; `Z_1 ≥ 50`; no ground
above `Y1` under the step (dips fill with core); for `R > 0`, ground in `Y1 .. Y1 + 8` from behind the back door to
`3 + ext(R, 0)`; the mouth's ground in `Y1 .. Y1 + 3`; no foot column's ground above `Y1 − 3`; no WOODY cell from `Z_1 −
20` down. `score = −fill − 0.5·|x0 + W/2 − g.rubbleX|`. **The walk check:** `navFind` (400,000 places) must take the
planner to within 3 of ladder 1's foot; ladder 1's foot must reach the heap and the heap it (both ways); at least 3
living peasants must reach the heap from where they stand, **and at least half of them must reach ladder 1's foot**.
This is `hlWalkCk(g, P, p)`, shared by `hlReady` and the planner. Otherwise the window and its neighbours are refused
30,000 ticks (`g.hillNoWin`) and asked again after. **A village
that cannot walk to its mine head builds no hill** until it can (seed 7: `h30-7.txt`; a door-of-a-house anchor stood
on roofs and was dropped).

**`hlFitUp`**, before the crown: for each of its columns and its ladder's, `var prev = wShareOpen(g)` and
`wClearCol(g, W_GSHARE, x, Z_2 − 20, G_x, clear)` (wonders.ts:1658; `clear` must come back empty), then `W_GSHARE =
prev`; in no other site's box, not `wHazardCol`, no WOODY cell.

**`hlRiseOk`**, for rise `K` (when it fails only for something in the way, the flowers, plants and seeds in the rise's
columns, on sods or on the ground, are picked and it is asked once more: a plant on the ground stopped seed 3, §0.3): the bounds (§3.2); EMPTY over `u = 11..18` from 3 over the new top down to the summit;
EMPTY in each level's new columns over its rows, **except loose stuff** (`B_DIG`, in no other site's box), which the
rise's own entries dig out, so it waits only for a site or something WOODY; level 0's new columns, the mouth and the foot in no other site's box
(±1 column, ±4 rows) and with no WOODY cell; level 0's new columns with ground in `Y1 .. Y1 + 8` and air above it to
`Z_1`; the new mouth's ground in `Y1 .. Y1 + 3`; no foot ground above `Y1 − 3`.

### 3.5 The hill's site

`bNew(g, "hill", p, [], box, { hill: true, whole: true, b, Y1, x0, R, done: true })`, planned with stage 1. **The box
is the window** (its rises' room and its foot included), rows `Z_2 − 20` to the lowest ground + 2; its top moves up
with each rise. Being a site keeps every box-testing plotter off it (`bPlot`, `iFarmPlot`, `wPlot`, `mPlotAny`,
`iPondPlot`, `mMinePlot`, `mTowerPlot`, `mFurnacePlot`, `oWellPlot`). Plotters that test no box get `hlOn(g, x)`, true
in the window's columns and the heap site's (§4).

**The terrace** (`u = 0..10` on `Z_1`) is the one place another site may stand on the hill. `hlTread(g, x0, x1, F)`
holds when `F` is the tread row, `x0..x1` is within `u = 0..10`, and the crown is done or the hill stopped without one.
Then `iFarmPlot` (three changes, all run, §0.5): its `bMarked` test passes a cell for which `hlTread` holds; TURF is
ground, beside SAND, ASH and SOIL; and the hill's site is skipped in its site loop when both ends of the field are on
the tread.
**`hlCede(g, s)`** (end of `bNew`): when a house, field or dugout is planned on the hill, the hill's plan entries with
the same `e.i` move to the new site as `s.ceded`, and `s.tread = true`; **`hlUncede`** (first line of `bRemove`) puts
them back. So a field's SOIL is the field's, and the hill does not lay turf over it.

Saved keys (*not run*): `g.hills` (`{ id, x0, W, R, b, Y1, rise, built, sand, stone, stageT, union, gone }`), `g.rubble`,
`g.rubbleX`, `g.rubbleY`, `g.rubbleIn`, `g.rubblePile`, `g.rubbleNo`, `g.rubbleL`, `g.hillRoomT`, `g.hillNoWin`.

### 3.6 Building and paying

A stage is `bNew(g, "hill", p, plan, box, { hill: true, of: H.id, stage: s })`. **Prices are on the entries**: a
STONE entry has `res: "stone", cost: 1`, a TURF entry `res: "sand", cost: 1`; LADDER and DOOR entries carry none and
cost what `bPrice` gives any ladder or door, in wood. Sand is not in `B_KINDS`, so `bBrings`, `bCarries` and `bNeed`'s
callers never count a pocket of sand toward a hill site: sand reaches one only through `hlPay`. `hlStep` plans a due stage for the nearest peasant with `bWood ≥ 3`, who joins
it and leaves the wood; if nobody carries 3, the nearest fed idle peasant is sent to chop (one at a time). A new stage's cells leave the hill site's plan, so mending and building never share a cell.

**Paying.** `bCanPay` and `bPay` begin `if (s.hill) return hlCanPay(...)` / `hlPay`. Sand: the stage's pile, then
`H.sand`, or the grain already in a sod's cell; pockets never pay sand. Stone: the pile, then `H.stone`, then a pocket
if `hlStoneOk(g, p) = p.rubble || bStoneSpare(g, true) >= 30`.

**The heap is stone to hand once the hill is thought of.** `bStoneToHand(g, noHeap)` adds `g.rubble` when
`g.rubbleX != null && g.know.hill && !noHeap`; `bStoneSpare(g, noHeap)` passes it on and skips hill sites' need. Its
direct readers decide BRICK or PLANK (`bHousePlan`, build.ts:591; `sPlan`, storeys.ts:188; platforms.ts:384), a house's
stone fallback (build.ts:862) and renovation (`mRenovate`, mines.ts:937); only the repair (build.ts:1285) asks
`bStoneSpare`.

**Hauling.** Every haul is `{ kind: "rubble", site }`: walk to the heap, take `min(24 − p.stone, g.rubble)`, set
`p.rubble = 1`, join the site. **`bStoneToHand` counts at most 72 of the heap** (what three haulers carry), not all of it, so a brick house does not
plan on stone nobody is fetching. **`p.rubble` is cleared in `bDeposit`** when the pocket's stone reaches 0. A hauler who
cannot arrive (`pStuck`, or 3,000 ticks) waits 1,200 ticks; three in a row move the heap.

- **For the hill**, at most 3 at a time, when hill sites need more stone than `H.stone`, the haulers' 24 each and the
  rubble in pockets of people whose task joins a hill site; `g.rubble > 0`; `p` carries no stone.
- **For other sites** (`hlHaulFor`, only once `g.know.hill`), one at a time: the nearest non-hill site within 400
  columns whose stone need is not covered. `wInbound` (wonders.ts:183) counts these haulers as coming.
- **Rubble rejoins.** In `bPick`, after the tired and cold checks, somebody with `p.rubble` and stone joins the first
  hill site that needs stone.

**Sand.** `hlScrape` plans a scrape (a hill site with `scrape: true`) of up to `min(40, short + 10)` SAND cells under
open air, outward from the hill, off every site box and mark; fewer than 3: try again in 3,000. Scraped grains go in the
pocket (`p.sand`, 6, with `p.hlsand` so glassblowers and mixers leave it); a full pocket stops the digging and is
carried to `H.sand`. `H.sand` is also fed by covered sods, sand or turf dug off the hill, and `mSpoil`'s and `tSweep`'s
sand while the hill is short.

**Joining.** Every 600 ticks `hlStep` sends somebody to a hill site nobody is on: if its next cell wants wood, the
nearest idle peasant who brings wood (`bBrings`); otherwise the nearest idle one, if `bUseful`.

**Great works first** was run two ways and is not taken: holding hill work while a great work is short of hands never
fired, and holding the hill's wood while one is short of wood held seed 3's third stage back from 70,744 to 187,200 for nothing (§0.6).

**Wood for the hill.** When a hill site's next cell wants wood (a rung or a door), its pile has none and nobody brings
any, `hlStep` sends the nearest peasant under `2 × P_HUNGRY` who is idle or at leisure (`I_IDLE`, not building) to chop:
the ordinary `chop` task to the nearest choppable tree within 140 columns, or else within 400, with `p.hlWood = s.id`. One at a time per site. In `pPickTask`, before anything else, somebody
with `p.hlWood` and a log joins that site (unless very hungry), and `hlWood` is cleared. **An errand that ended any
other way is cleared too**: on each `hlStep`, somebody with `hlWood` for the site who is not chopping and has no log
loses it (else "one at a time" sends nobody again: §0.4). This mends ladders and stages alike.

**Hunger comes first.** `hlTry` does nothing for somebody with `hunger > P_HUNGRY`. A builder on a hill site with
`hunger > 1.5 × P_HUNGRY`, not on a ladder, drops the task (`bTaskBuild`). A look-out goes to the summit only with
`hunger ≤ P_HUNGRY`, and comes down if it goes over. **No labour cap**: stopping all hill work while over a third
of the village is hungry was run (`hc25-*.txt`) and left hunger inside the same spreads while costing homes (§0.6).

**Giving a cell up.** `bTaskBuild` keeps the entry it is on: `var e = k.e = bNext(g, s, p)`. `bFail` reads `var k =
p.task` before it clears it. On a hill site, "walk" keeps the builder off 6,000 ticks and adds one to `k.e.walkF`; at 6,
`e.off = tick + 6000` (bNext hands out other cells first) and, on a stage, `e.letBe = tick + B_STALE`. A hill site is
never let be for being untouched (`&& !s.hill` in buildStep's 20,000-tick rule), and the hill site itself is never given
up (`&& !s.whole` on "walk" and "nothing"). **No hill site meets bFail's 24-walk give-up**: its condition at
build.ts:817 gains `&& !s.hill`, beside `s.kind !== "house"`, `!s.mine` and `!s.wonder`.

**Finishing.** `bFinish` starts `if (s.hill) return hlDone(g, s, p)`. **`hlStageDone(s)`**: no entry `!bOk && bFree &&
!(e.letBe > g.tick)`, asked after each `bPlace` on a stage and by `hlStep`. **`hlDone`:**

- a scrape: unmark and remove;
- a stage: stock to `H` and the hill's pile; every cell of the stage as first planned (`H.union[s]`) into the hill's
  plan, replacing any entry with the same `e.i`; the plan renumbered by row, **`10 + 2r` for every cell, rungs and doors
  included**, 0 for clear entries, keeping `ru`, `rd`, `rx`; the stage removed, the foot moved (§3.8), `H.built = s`.
  The first stage achieves THE HILL;
- the hill site's repair: **not while any entry is held by `e.off` and not truly in** (`bOk` with `off` ignored); then
  `done`, and the feed says "the hill is mended".

### 3.7 `hlTry(g, p)`

In `bPick`, after the tired and cold checks and the rubble rejoin, before the empty-handed join:
`if (!bCarries(p) && hlTry(g, p)) return true;`. A peasant with wood (`bCarries`) never reaches it. In order:

0. nothing, for somebody hungry (§3.6);
1. a dugout, for somebody with no home who owns no site (§5.1);
2. haul for the hill; 3. scrape; 4. haul for another site.

### 3.8 Repair

`bInspect` runs on the hill site's plan every 120 ticks. A burnt sod, a cell knocked out, a rung or door gone is
mended, bottom up with its row; stone from `H.stone` or the heap, sand from `H.sand`, the foot or a scrape. Silt in the
gate, hall, cells or doorways is dug to `H.sand`. **The foot** is the 3 columns starting at the mouth, the air from
`Y1 − 9` to the ground where no other site is, as `clear: true, foot: true` entries weighing 1 for SAND and 0 for
anything else; it is planned again after each stage. For the hill site, `bInspect` waits only for FIRE or EMBER within
one cell of its own cells (`hlBurning`). **A ruin** is `bInspect`'s own rule: more than 60% of the plan's
non-air entries broken, and `bInspect` removes the hill's site. `hlRuined` is the hook in `bRemove` that follows it:
`H.gone = tick`, every dugout is removed and its people's `home` cleared, the hill's other sites (stages, scrapes) go,
and a new hill may come 60,000 ticks later. A terrace field or house stays where it is, an ordinary site.

---

## 4. Changes to existing systems

| where | change |
|---|---|
| world.ts | §2.1 tables; `turfStep`, `turfDie`, `turfMark`, `turfAfterLoad`; `hlClearWorld` in `sandClear` |
| game.ts, touch.ts, harness.js `PHASES` | `turfStep` after `partStep` |
| heat.ts; lib.rs | `def(MAT.TURF, 1.2, 0.08)`; `KNOWN_MATS = 56`, seeds on turf |
| ideas.ts | `hlReset` after `wReset`; `iFarmPlot`: TURF as ground, `hlTread` exemptions |
| build.ts `B_DIG`, `B_TILL`, `bPlace` | §2.1 |
| build.ts `bNew`, `bRemove` | `hlCede` last; `hlUncede` first |
| build.ts `bLabel`, `bHouses` | labels for the hill, scrape, stage, heap, dugout; `bHouses` skips `s.dug` |
| build.ts `bStoneToHand`, `bStoneSpare` | a `noHeap` parameter; the heap once `g.know.hill`; skip hill sites' need |
| build.ts `bDeposit`, `bBrings` | hill stone only if `hlStoneOk`; `bDeposit` clears `p.rubble` at 0 stone |
| build.ts `bCanPay`, `bPay`, `bFinish` | hill branches first |
| build.ts `bTaskBuild` | `k.e = bNext(...)`; a scrape's dig refused with a full pocket; a hungry hill builder drops the task |
| build.ts `bFail` | `var k = p.task` first; hill rules (§3.6); `&& !s.hill` on the 24-walk give-up (build.ts:817) |
| build.ts `bNext`, `bPlace`, `bInspect`, `buildStep` | `walkF` backstop; `hlStageDone`; `hlBurning`, foot weight, `hlRuined`; `hlStep` every 600 ticks, `&& !s.hill` on the untouched rule |
| build.ts `bDig`; mines.ts `mSpoil` | turf to SAND by `heatBecome` before throwing; hill sand to `H.sand` |
| build.ts `bPick`, `bTask` | rubble rejoin, `hlTry`; `hlsand`, `rubble` tasks |
| build.ts `bTryWall` | `hlOn` |
| mines.ts `mMine` | rubble, `hlHeapAt`, the spark |
| mines.ts `mGoLookout` | offers the summit as a `hilllook` (§5.2) |
| wonders.ts `wInbound` | count rubble haulers |
| tidy.ts | `"rubble"` beside `"heap"` in `tOwnWater`, `tNoSweep`; `tSweep` sand to `H.sand` while short |
| peasants.ts `pPickTask` | first: a peasant with `hlWood` and a log joins that site (§3.6) |
| peasants.ts | `P_ACHIEVE.hill`, `.underhill`; `P_SAY` dugout, underHill, summit, roll, granary; `pCampOk` not on turf; rolling (§5.3) |
| platforms.ts `plUnder` | `hlUnder` first: a floor spot in the hall or a cell with no dugout |
| hand.ts | `handCan \|\| s.dug` |
| leftovers.ts, wonders.ts | pocket sand with `p.hlsand` not for glass or concrete |
| save.ts `saveLoad` | `turfAfterLoad(g)` last |
| `hlOn` users | `plFind`, `tHeapSpot`, `tTipSpot`, `bPlantSpot`, `bPlantOk`, `wQuarryPlotAt`, `wSalvageSpot`, `iJettySpot`, `iPlanLamp`, `iGraveOk`, `iPlanScarecrow`, `iStatueOk`, `iPostOk`, `mPlanLift` |
| build.ts `bTaskSleep`; platforms.ts `plUnder` | the hall as a place to sleep (§5.1) |
| build.ts `bRemove` | `hlUncede` first; `hlRuined` after a hill site goes (§3.8) |
| ideas.ts `iFarmPlot` | the three terrace changes (§3.5) |
| peasants.ts `pSlide` | a roller's stop goes to `hlRollStop`, not "slipped" (§5.3) |
| world.ts `sandPowder` | a seed sprouts on TURF |
| storeys.ts | `S_MAX`, `g.noStoreyT` read by `hlDugout` |
| mines.ts `mTask` | the kinds `hillroll`, `hilllook`, `hlreap`, `hlgrain` (§5) |
| build.ts `bJoin` | passes over a peasant on a live `hillroll` or `hilllook` trip |
| ideas.ts `I_IDLE`, `I_FUN`, `iCanWait` | none of the four kinds is in either table, so no alarm, show or draft takes them |
| peasants.ts `pWalk` | the wading clause (the list `src`, `tidy`, `pfill`, `chase`, `digout`) keeps `hillroll` and `hilllook` |
| peasants.ts `pFoodTask` | after its own search fails: the granary (§5.1) |
| peasants.ts `pLife` | a newcomer is stamped (`p.newT`) for the dugout rule |
| build.ts `bDraw` | a dugout's window (`s.win`) glows as a house's does |
| game.ts:1431 | the MORE line gains ", turf" |
| index.html | `hill.ts` after platforms.ts |

**Left alone.** `mTunnelPlot` (under the hill); the bell; `sPlotCheck`; `H_MOVES` (the hand never carries the hill);
`hPlanObs`. **The other readers of `B_DIG`** (about 50 in build, heavens, mines, ideas, monuments, platforms, pleasures,
storeys and wonders) treat a sod as the sand it is, and each also tests `bMarked`, a site box or `wPlot`, which keep it
off the hill. *Read, not run with turf.*

---

## 5. Living on the hill (phase 3)

### 5.1 Rooms in the hill

The village's numbers are fixed (`g.popGoal`), so a room in the hill does not add homes; it is **somewhere to be**, and
it shows. Three kinds, each counted at 300,000 (§0.5):

**Dugouts.** Every cell can take one: the crown's and each rise's (door at `u = 14`, room `u = 15..17`). `hlDugout(g,
p)` (hlTry's first step, and an `hlStep` offer every 600 ticks to one idle homeless peasant) is for somebody with no
home who owns no site, once the crown is up, in a cell of a level that is done (a stage may be going above it), and
only when a storey cannot take them now (storeys unknown, `S_UP` going up, or no house for which `sPlan` returns a
plan); or **a newcomer**, within 20,000 ticks of arriving; or anybody homeless 15,000 ticks. It plans `bNew(g, "house",
p, plan, box, { F, ix0, ix1, iy0, bed, win, hut: true, dug: true, cell })`: doors down the doorway column, a 3-cell
BED, and **a window** over the door, becomes a shutter (PLANK, `aux` 1), `s.win`, facing
the ladder and the village; **it is the doorway's top cell**, air when planned (a board cannot go into the stone lintel,
§0.5), and the doors go below it, 9 rows. Rises push back and the front stays. `bDraw` lights it while somebody is in. A dugout is a hut: no storey, no bell, no deck, not in `bHouses`, not carried by the
hand. The first one lived in achieves UNDER THE HILL ("the ceiling is somebody's garden"). Talk: "cosy", "it's very
quiet in here", "i can hear them walking about up there".

**The granary**: the hall's first column (`u = 1`, row `Y1 − 1`), up to 30 sheaves, drawn as sheaves stacked against the
gate's wall (a count, `g.hillGrain`, no cells). Every 600 ticks, when the terrace field holds 4 ripe ears or more, the
granary has room and fewer than a third are hungry, the nearest idle peasant under `P_HUNGRY / 2` goes to reap
(`hlreap`): up to 4 ears, each `heatVacate`d as eating does, so the field sows them again, then into the hall ("in it
goes", "for the winter"). **A hungry peasant** whose own search (`pFoodTask`) finds nothing, or finds food more than 80 columns off while the
granary is within 80, within 220 columns of the hall and with `navFind` to it (asked once per 3,000 ticks), goes to eat there (`hlgrain`): a sheaf each 30 ticks, 900
off hunger each, up to 3.

**The hall** is the way through, and somebody with nowhere to sleep lies down on its floor (`hlUnder`: `bTaskSleep` asks
`plUnder` when `g.know.deck` or the hill stands; the nearest free spot of `u = 2..9` on row `Y1 − 1` within 160
columns; "goodnight, hill").

### 5.2 The view

**The summit is a look-out, with a task of its own, `hilllook`**: `mGoLookout` (bored over 500, 8% a try, with masonry)
offers the hill when it is up, unless a free tower is nearer and stands at least as high; and `hlStep`'s roll poll
(§5.3) sends a look-out instead of a roller 1 time in 3 when nobody is looking. Like `hillroll` it is in no leisure
table, gives up after 6,000 ticks, on `hunger > 2 × P_HUNGRY` or a failed walk. Up there they look 360 ticks ("you can
see the whole valley from here", "is that our house", "we carried every stone of this"), and 1 time in 2 roll down.

### 5.3 Rolling

**Down the back, a step at a time.** Two ways up: a look-out on the summit rolls down after the look 1 time in 2;
and **"go and roll down the hill"** is a task of its own, `hillroll`: every 600 ticks `hlStep` sends one peasant with
no task (not hungry, not tired, within 400 columns) whom `navFind` takes to the summit from where they stand (one who
cannot is not asked again for 3,000 ticks), while fewer than 2 are on the way up or rolling. **What took rollers off
the way up** was found with a setter trap on `p.task` (a property whose setter logs its caller when it replaces a live
trip): `pWalk`'s wading clause, which drops a task when its walker is out of its depth. The guard is that clause's list
(§4). `bJoin` passes over a roller too, though it never took one. It gives up after 6,000 ticks, on
`hunger > 2 × P_HUNGRY` or a walk that fails, and up top it looks 60 ticks, not 360. To roll: `p.slip = 30`, `p.ivx = b·0.9`. Off the ice, `pSlide` slows them by 0.8 a tick; past the lip they fall straight down
(`pFall` keeps `x`), 12 rows onto the ledge below, which is 3 columns out. When they stop, and nobody is within 4 on the
ledge below, they roll again (at most 8 times), until they are on the ground behind the foot. `pSlide`'s
"slipped" line is not said by a roller (`p.roll`): they say `P_SAY.roll` going ("WHEEE", "here i go", "down the
hill!") and `P_SAY.rolled` at the bottom ("again!", "the grass is in my ears", "the sky is going round"). No "slipped
on the ice" news, no slip achievement. Nobody rolls off the terrace's front (ladder 1 is under it).

### 5.4 The terrace

**The hill sows its own terrace**: every 6,000 ticks, when the crown is up, the village farms (`g.know.farm`), fewer
than a third are hungry and there is no field on the tread, the nearest of 4 idle peasants that `iFarmReach` gets to
the plot plans one through `iFarmPlot`, as a village does. A field on it is an ordinary field: SOIL in the tread
row, wheat on it, under the open sky between ladder 1 and the crown's ladder (§0.5). **Nobody on it, somebody sent**: build.ts
gives up a field that has not come on in 5,000 ticks, and a terrace field whose planner went off to eat was given up
that way before anything was sown (`h21-11.txt`: `bRemove` from `buildStep` at 5,010 ticks). So `hlStep`, every 600
ticks, sends the nearest fed peasant who is idle or at leisure and `bUseful` there to a terrace field nobody is on. Its wheat goes to the granary
(§5.1). (A terrace house is in §11.)

**Greening.** Every sod is laid raw (brown) and greens by the slow pass (§2.3); green sods put up flowers. Water poured
on them greens them (§2.3); bucket watering is in §11.

---

## 6. Player toys

- **Burning the back** (§0.4). Fire, heat (≥ 250), a torch or lava at the foot of a face. A face burns from the
  bottom in a few hundred ticks; on a low ledge the fire can take the ladder's rungs as well. The burnt sods stay as
  sand on the bands; what spills goes to the foot and can shut the back door. The village digs the
  foot into `H.sand`, scrapes the rest and lays each face again from the ledge above.
- **The ladder.** A fire in a terrace field takes the crown's ladder like any wood. It is mended with its rows (§0.4).
- **Salt** kills a sod in about 128 ticks; **acid** kills it and eats the sand (*not run*).
- **Water** runs off the terrace lip; in a doorway it is silt of weight 5; the gate's doors keep a flood out until
  somebody walks through.
- **The hand.** A bite is mended with heap stone and scraped sand. 60% gone is a ruin. The hand never carries the hill
  or a dugout. A stone carried off the mound is one off `g.rubble`.
- **The nuke** (`sandBoom(g, i, 34, 4.2)`, read, *not run*): every sod within about 31 cells burns, the stone within 18
  is gone, and the hill is a ruin. The undrawn rubble survives.
- **Painting a way** (run, §0.3): where the village cannot walk to its mine head, STONE painted across the gap lets
  `hlWalkCk` pass and the hill come; on seed 7 the step was done at 125,293 against 184,573. Stone painted on the mound
  counts (§3.1, *not run*). **Pouring water** on brown sods greens them at once (§0.5).
- **Painting** turf: a wall with sand behind it stands, and burns from the bottom; a sod on a wet dune greens it.

---

## 7. Determinism

Phase 1: a valley with no turf is untouched to the bit and gets no new keys; `turfStep` rolls only its own hash.
Phase 2: the heap, `hlReady`, the window search, the scrape and the polls roll nothing, and the mound's shade is
hashed. **Until the idea, the heap is a count and a spot**, so a valley that never has the idea is master's to the
tick (§0.6). Once it is had, the heap's site and stones, the hill and its people's choices (`Math.random` in the
look-out and the rolls, as anywhere in the village) take the valley its own way. The Rust changes only the
count and the seed line.

---

## 8. Tests

Tests check order and outcome, not tick counts. Where a test needs a deadline, it is the run's length.

**Phase 1, `test/turf.js`** (a small world, no village):

1. Tables: TURF is SOLID and STILL, not in `P_FLAM`; `SAND_DENS[55] = 9`; `KNOWN_MATS = 56`.
2. A valley with no turf: `harness/same.js` is identical, and a save has no `turfLo`.
3. Fire: a sod by FIRE becomes SAND, and the spawned fire's heat comes off **the sod**, not the fire beside it. The test
   checks only the change to SAND and which cell paid.
4. Slow pass: a TURF cell written without `turfMark` is found within 32 ticks; a sod over air falls as sand.
5. Digging: a sod dug by `bDig` or swapped by `mSpoil` lands as SAND.
6. Spread: a green sod by wet open sand greens it; not into a site box; a sod at `aux` 6 on a wet strip makes 7 in
   all and no more (§0.5).
7. Save and load with turf: `turfLo` comes back; a save from before `turfLo` gets it from `turfAfterLoad`.

**Phase 2, `test/hill.js`** (`harness`, seeds 3, 7, 11, four screens, 300,000 ticks, then the end-of-run tests):

1. **Order.** Rubble counted → THE HILL had → heap site made → step → crown → each rise, in that order; every stage
   planned is done. What stopped the rises is named (room, something in the way, the bound).
2. **Before the idea**: no heap site, no mound; a one-screen valley that never has the idea equals master's; the idea
   is not had while the window fails `hlWalkCk`.
3. **The mound** is at most 150 cells, none over air; `g.rubble` never goes below 0.
4. **Paying.** `use.rubble` > 0; `p.rubble` is 0 on everybody with no stone; heap stone reaches other sites only after
   the idea; `bStoneToHand` never counts more than 72 of the heap.
5. **Hauling**: a hauler `navFind` shows cut off from the heap never moves it.
6. **Rooms**: no dugout for somebody homeless under 15,000 ticks while a storey can take them, unless a newcomer;
   none counted by `bHouses`; **every dugout lived in has its window in the doorway's top cell, and in a sample
   with somebody in it is lit** (lit samples > 0 on seeds 3 and 11). The granary never goes over 30 or
   under 0, and on seeds 3 and 11 somebody eats from it.
7. **The terrace field**: planned on the tread, the hill's tread entries ceded, wheat on it, the hill site done; the
   field removed, the entries back.
8. **The hall**: somebody with no home and no deck sleeps on the hall floor.
9. **Rolling and the view**: on seeds 3 and 11, look-outs get up (> 0) and at least 80% of `hillroll` trips end in a
   roll; the setter trap logs nothing over a live trip; a roller who stops on a ledge with nobody below rolls on;
   nobody says "slipped"; nobody is stunned.
10. **Ladder fire**: not reported mended while an entry is held by `off` and not in; when done, every rung is back.
11. **The face burn** (§0.4): every sod the fire took is back, and the site is done.
12. **Ruin**: more than 60% lifted is a ruin, its dugouts gone and their people homeless; less is mended.
13. **Hunger**: nobody with `hunger > 1.5 × P_HUNGRY` stays on hill work.
14. **The gate stays shut**: at every step of a rise, the gate's back has a door in it.

**Phase 2, `test/geom.js`**: `rise11r.js` with `geom12.js` on seeds 3 and 11: the stage counts of §0.2, and every cell
of the mending check reachable except core under the gate floor. **Phase 3**: the scripted roll of §0.5.

**The soak, against master** (a report, not pass/fail): homes, hungry ticks and **great works done / begun**, eight runs a side (§0.6), the hill and the hill nudged three times
beside master and master nudged three times, and the hill rooms in use at 300,000. A counter outside the spread is named in the review.

---

## 9. Risks and open findings

| finding | evidence | what to do |
|---|---|---|
| Great works about one fewer on seeds 3 and 11 (means 5.0, 3.2 against 6.0, 4.2) | §0.6: the eight-run spreads overlap; every drop is `wGiveUpSand` | Soak counter; find what sand pours into those digs |
| Seed 7's hill comes late | §0.3: the walk check refuses 3 windows, step at 184,573 | By design it waits; painting a way hurries it |
| Heap stone left over (1,003 to 3,487) | §0.3: a stepped peak is 2 columns wide; a cap costs great works | §11: a column or a second hill |
| Fire pass cost on a painted field | §2.3: 1.2 ms a tick for 20,000 sods | Acceptable for a hill; a player painting fields of turf pays it |

---

## 10---

## 10. README

Under materials: **TURF**: sand held by roots. It does not move; fire and salt turn it back to sand; wet sand next to
it greens over, and flowers come up on it.

Under ideas: **THE HILL**: once there is a mine and somebody thinks of it, the stone the mine lets go piles up in a
heap at its head. The village builds a stepped green hill from it, with a gate through the bottom, a field on the
terrace, and another storey on top as the mine goes deeper. The homeless and newcomers dig in, the terrace's wheat is kept in the hall, the bored climb it for the view
and roll down the back. Burn it, salt it or bite it, and they mend it; knock most of it down, and it is a ruin.

---

## 11. Later

- **Terrace a dune**: a hill's steps cut into a dune that is already there, turf laid on its ledges, no stone hauled.
- A cairn the look-outs add a stone to; a flag on the summit at a festival.
- A second hill once the first runs out of room (the heap is not used up, §0.3).
- Bucket watering of raw sods, so spread is seen.
- **A terrace house** (`bPlot` over the tread, `bHousePlan(..., { tread: true })`, no storey on it): not specified enough
  to run, so not in this plan.
- **A column over the summit** for leftover heap stone: 5-wide crowns stacked without a step, up to the sky cap (3 more
  levels on seed 3); no ledge to roll down, a taller look-out.


---

## 12. Implementation decisions (after the v16 review, 7.7)

v17–v23 tried other directions (player hills, spoil tips, terraces); none beat v16's review, so v16 is what is built.
The review's P1s are settled as follows; the P2s are taken where cheap.

1. **Reaping comes back empty.** The reap poll checks the reaper can walk to the field (`navFind`, as other errands),
   with a 3,000-tick cooldown on failure; it re-counts ripe WHEAT on arrival and gives up without a trip when none is
   left; an empty-trip counter is kept. Test: over a soak, sheaves per reaping trip ≥ 1 on average.
2. **One fewer great work on seeds 3 and 11.** During phase 2 three experiments, 8 runs a side against master, record
   where each great work was plotted: (a) the hill's box reserved, nothing built; (b) scraping off; (c) the sweep and
   spoil diversion into `H.sand` off. Whichever moves great works is changed (first suspect: the hill's box in
   `wPlotIn`; the box is then only claimed rise by rise, not whole).
3. **Rooms built but empty.** A dugout is offered not only to the homeless but to anyone in a crowded storey or a house
   farther than 200 columns from their work (`noStoreyT` signal), and an empty finished cell is a **stone store**:
   `H.stone` above the heap's cap is stacked inside it as STONE cells, so haulers visibly go up and down the ladder.
   Look-outs may also sit in an empty doorway.
4. **Scratchpad dependencies.** The prototypes the spec cites are in `docs/hill/` (`geom12.js`, `geom14.js`,
   `rise11r.js`, `rise15.js`, `rise15.txt`, `rise16.js`, `gen19.py`, `econ12.js`, `econ22.js`, `life24.js`,
   `metrics4.js`, `run13.sh`, `run30.sh`). They are references for the implementation, not shipped code; the shipped
   geometry is in `hill.ts`, and `test/` tests it directly.

P2s taken: cite conditions not line numbers; ladder `aux = x − xl`; the dugout rule uses `S_MAX` and `g.noStoreyT`
(not `sPlan`); `hlFind` is spread over polls (no single tick over 10 ms); painted turf is a deliberate grass-fire toy
(say so in the README); a feed line when `hlWalkCk` refuses a window; the ruin is counted over the site plan.

### 12.1 After building: six review rounds

Each round had a fresh code reviewer and a fresh gameplay reviewer (soaks on seeds nobody had tuned on, against
master). The P1s they found, and what was done:

- **Great works lost** to hill labour and a clobbered spark: the hill idea is kept aside from the idea rotation, the
  hill yields to smelting, kilns and short-handed great works (time-limited), and its leisure takes only the idle.
- **Stalls and loops**: unsupported cells are propped; hill stages are exempt from the "nothing" removal; lost walks
  count by distinct place and per-cell give-ups survive a replan; a stage-1 window nobody gets to is dropped and
  another found; a storey nobody gets at twice is let be a long while, and the valley is told.
- **Placement**: windows are capped at 250 + 90 per rise columns from the heap; the hill reserves its ground once the
  idea is had; the walk check tests ladder 1's real approach; ladder 1 stands on a stone base.
- **Dangling state**: ruin, drop and clear reset terrace fields, pocket flags and stone.

Final round (24 pairs, 300k ticks, four screens): great works +0.04 ± 0.34 vs master, alive +0.25 ± 0.30, homes
+0.46 ± 0.34, deaths −1.9 ± 1.6; a hill in 23 of 24 runs, 16 with three or more levels; no P0 or P1 left. Known P2s:
on a rare map the hill stalls or is not built (the player is told); a stall's news can come late; single hill calls
measured over 10 ms only under heavy machine load. Three bugs the reviews found in master's own code
are fixed too: a great-work cell nobody gets to is set aside a while (3,000 to 48,000 ticks) instead of searched for
forever (wonders.ts `wLost`, `wSetAside`); a climb stuck going up sets that ladder aside 900 ticks (`ladNo`); someone
buried under a hard roof pushes sideways out through the loose stuff, and a dig up through a roof counts the sand on
it as cost, not as a bar. These change master's world, so harness/same.js differs from master earlier in 7 more
scenarios, each traced to one of these fixes.
