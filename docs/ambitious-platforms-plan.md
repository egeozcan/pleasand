# Ambitious platforms: villages that build up

Branch `feat/ambitious-platforms`. This plan is built on a working prototype of the simulation rules, run headless
against the unmodified game without editing any repository file. Every figure marked *measured* comes from those
runs and can be reproduced with the commands in Appendix C. Everything else is labelled as a target, a rule not yet
measured, or an open item.

**What changed in this revision.** The earlier draft was measured on six seeds, one run each. This one is measured
on twelve seeds, three runs each, with and without the rules (72 runs), because the first thing the wider check
showed is that one run of one seed proves very little (§4.1). The rule set changed with the evidence: the hunger
gate is back, nothing new is begun in winter, a second cane bed is allowed, a rung left under water no longer
condemns a tower, and three more ways to fall to one's death are closed, one of them found only on the 37th run.
The full test suite and the harness's own soak now run with the prototype injected (§4.6). Three further rule sets
were then run in full, 108 more runs, to attack what was still weak, wide valleys above all. They are reported with
their costs in §4.9; none replaced the rule set measured here, and §9 says plainly what that leaves undone. Last,
the structural audit, run over every village, found two blemishes: a ladder planted on a sapling, and a stub of
ladder left standing by a deck the village gave up on. Rule 12 removes both; §4.7 says what it was measured on.

**The last round of measurement.** Three more rule sets were built and run in full to close what was still open:
one that lets a ladder's foot down to ground it has lost, one that keeps ladder heads clear of snow, and one for
wide valleys. Each did the thing it was built for, and **none is adopted**: the 36-run set carrying the first two
lost far more villagers, and the wide-valley set starved one valley (§4.10). The rule set of this plan is still
rules 1 to 12. What the round does add is a stricter structural audit of all 36 villages with the unmodified game
beside it (§4.7), the preset soak and fire probe repeated with rule 12 (§4.6, §4.8), a bridge ledger with boards
already laid (§4.8), tighter gates D and H (§7.3), and an exact statement of what the Hand does to a bridge (§3.6).

## 1. Summary

**The request.** Peasants should be much more ambitious with platforms and use the valley's vertical space, with no
regressions, deterministic replays, and the game's own style.

**The finding that shapes the plan.** Villages stay low for want of timber, not for want of ideas. By the time a
village learns platforms its woods are nearly gone, a forester finds no ground left to plant a sapling on, and one
floor costs about as many boards as the valley will ever yield again (§2). Planning logic alone cannot build a
tower out of nothing. The prototype confirmed this: with only an earlier idea, seed 1 finished one deck.

**The approach.** Twelve rules behind one replay flag, `SKYWARD`. Rule 1 acts once storeys are known; every other
rule acts only once platforms are known, so a village that has not thought of platforms is the village it is today
(§3, §4.6).

| | Rule | In one line |
|---|---|---|
| 1 | Earlier idea | Platforms are thought of soon after storeys. |
| 2 | Cane beds | A village whose forester has nowhere to plant grows framing cane on a platform: one bed first, a second once somebody lives upstairs. Cane is an existing plant that already gives four boards a pole. |
| 3 | One village plan | Every 300 ticks the village picks one sky project in a fixed order: bridge, cane, home, spare plot, room. Nobody needs wood in hand to draw it. |
| 4 | Stalled sites | A floor or flat nobody has touched for 6,000 ticks no longer blocks the plan. |
| 5 | Even floors | Village floors rise 18 rows, so two stacks on one street have floors on the same rows. |
| 6 | Bridges | Two floors facing each other on one row, 4 to 17 columns apart, are joined by a legless span. |
| 7 | Ladders you can walk to | A new ladder is planted only where its foot is reached without a leap or a rope. |
| 8 | No fatal steps | Nobody walks, leaps, jumps or ropes into a drop that would kill, and a missed leap becomes an ordinary fall. |
| 9 | Winter | Nothing new is begun in the frost except the first cane bed. |
| 10 | Wet feet | A rung or a brace foot the builders left standing in water is not a broken way up, and the next ladder may go up through a puddle. |
| 11 | A spare plot | With everybody housed, the village keeps one plot ready; whoever still lives in a founding hut moves up to it. |
| 12 | Clean feet, clean leavings | No ladder or leg is planted on a sapling, and a first deck given up before it was finished takes its rungs down with it, as an abandoned upper flight does today. |

**What the prototype measured** (twelve one-screen seeds, 1 to 12, three runs each, 120,000 ticks, hands-off; §4).
The figures are for rules 1 to 11; rule 12 changes 6 of the 36 villages and leaves the rest identical, tick for
tick (§4.7):

| Over 36 runs | Unmodified | With the rules |
|---|---|---|
| Highest finished floor, median | 1 | 4 |
| Villages with 3 floors or more; with 5 or more | 4; 0 | 26; 17 |
| Finished decks | 49 | 185 |
| Lived-in homes on floor 2 or higher | 14 | 76 |
| Villages that have the platform idea | 24 | 34 (the other two never learn storeys) |
| Sky dwellers asleep in their own house | 93.2% of 2,540 sleep samples | 94.9% of 11,793; 93.2% in winter |
| Deaths by fall or failed parachute | 0 | 0 |
| Freezing; starving; all deaths but old age | 34; 6; 72 | 34; 9; 73 |
| Stuck-villager reports | 10 | 5, none on a deck, ladder or bridge |
| Homeless at the end, of 275 and 291 alive | 76 | 47 |
| Sky-bridges | 0 | 5, in 4 villages |

The limits are stated just as plainly (§9): bridges are rare at one-screen width; ten villages in 36 stay under three floors; in
wide valleys this rule set builds late and houses almost nobody upstairs, and the variant that fixes the timing
costs lives in one-screen valleys; starving deaths are 9 against 6 here and 14 to 18 in the three variants; a wooden
tower with a cane bed burns down to its stone floors; snow on ladder heads sends winter traffic up ropes; and one deck in seven has a row or two of air under a
foot, as one in three has in the game today. Rules that fix the last two, and a wide-valley rule set, were built
and measured and are not adopted (§4.10).

**Scope.** No new material, no WASM change, no new site kind, four new saved fields, about 25 small functions in
one new file, and flagged edits at about 37 existing places. Floors ordered by the player with CURSOR keep today's
shape.

## 2. What holds villages down today

Width 272, 120,000 ticks, unless a row says otherwise. Rows 1 to 5 are *measured* on the unmodified game. The rest
are *measured* on prototype variants: these causes showed once the earlier ones were out of the way. The last two
rows are **not** answered by the rule set measured in this plan; §4.7 and §4.9 say what was tried.

| Cause | Evidence | Code |
|---|---|---|
| The idea comes late or never. | Storeys are known at 27,330 to 54,450 on seeds 1, 2, 3, 5, 7, 11. Platforms follow 6,630 to 88,650 ticks later, and never on seed 3. | `plReady` needs a recent failed storey attempt (`g.noStoreyT`) as well as crowding: `platforms.ts:350`. |
| **There is no timber.** | Seed 1 cut 122 logs in 120,000 ticks, 106 of them before tick 40,000. Seed 7 cut 147, 106 of them before 40,000. That leaves 16 to 41 logs (64 to 164 boards) for everything after the idea. One floor costs 42 to 65 boards. | Wood comes only from trees; a log is four boards (`B_BOARDS`, `build.ts:58`). |
| The woods cannot be replanted. | Columns in the whole valley that pass the forester's test: 0 of 272 on seed 1 at tick 90,000, and 1 on seed 7 at 110,000. | `bPlantOk` wants open sand away from houses and sites: `build.ts:1702`. |
| Cane cannot help on the ground. | Stools a valley has room for: 2 to 8 at tick 40,000, and 0 to 3 at 70,000 and 100,000. One-screen valleys have no wild cane. | Wild patches are sown only when `gw > VIEW_GW`: `world.ts:2087`. |
| Other work blocks platforms. | Five of those six villages end the run with four or more sites open: mines, farms, furnaces, graves. | `plTry` and `loftExpand` return when `bOpenCount(g) >= B_OPEN`: `platforms.ts:372`, `lofts.ts:354`. |
| Nobody plans without wood in hand. | With only the earlier idea, seed 1 had the idea at 35,100 and drew its first deck at 54,900. | The planning block of `bPick`, `plTry` included, sits inside `if (bWood(p) > 0.3)`: `build.ts:1489-1501`. `loftExpand` wants a builder holding three logs: `lofts.ts:362`. |
| One stalled site blocks everything. | A cistern floor 5.5 stone short held seed 2's plan for 43,000 ticks. An unfinished storey held wide seed 7's for 52,500 ticks, and no deck was built. | `plGoingUp` and `sGoingUp` count any unfinished site: `platforms.ts:364`, `storeys.ts:133`. |
| Some ladders are reached only by a leap. | Seed 1, early prototype: a cane deck whose ladder foot lay beyond a well. Its cutters never arrived and no pole was cut. | The route planner offers leaps (`paths.ts:233`, `:307`); the walker then refuses or misses them. |
| A missed leap from a tower kills. | Seed 2, before rule 8: three villagers on ropes up the outside of a seven-floor tower hopped off a wall top and fell to their deaths. | A jump lands through `pLand` (`peasants.ts:1183`), so it never gets the hook that a fall gets (`peasants.ts:1094`). `pLand` kills above 85 rows (`:1101`). |
| A rope climb ends in a hop that can clear the tower. | Seed 4, one run in 36: snow lay on the head of the top ladder, a villager out exploring roped up beside it, hopped the lip, flew six columns and came down 140 rows with a parachute that failed. | A rope climb ends by letting go and jumping, sideways at 0.3 a tick (`pRopeStep`, `peasants.ts:1608`); a wall jump does the same (`pTryJump`, `:1209`). Neither looks at what is beyond the lip. |
| A rung left under water condemns the tower. | Seed 1: the cane deck's two lowest ladder cells stood in water from tick 44,700 to the end. Seed 7: one brace foot, from 70,200. The builders had let those cells be and the deck was finished, yet no floor, bridge or join was allowed on that stack again (82 to 115 refusals a run). | `bSoak` (`build.ts:384`) lets a cell shut in by water be for `B_LETBE` ticks (`:383`, `:1156`). `loftSound` (`lofts.ts:43`) asks `curWhole` (`cursor.ts:296`), which forgives such a cell only until that time is up. |
| Rain on a deck blocks the next ladder. | Seed 7: 261 refusals "no clear ladder and footing". The columns the next ladder wanted held water one or two deep, or snow. | `loftPlan`'s `clear` wants every cell `AIRY` (`lofts.ts:78`, refusal at `:104`). The builders themselves place a board in a puddle and shove the water aside (`bSoak`, `bShove`, `build.ts:1131`). |
| Wood-hungry sites send people out in winter. | An early-start run of seed 3: four froze in the first winter, about 110 columns from their homes; one had been chopping for 36% of his last 3,000 ticks with a deck and a tower open. Cane does not grow in frost (`meadow.ts:392`), so a site begun in winter waits all winter: seed 3's street from 57,600 to 74,700. | The village plan had no season in it. |
| In a wide valley a third of the village is always peckish. | Width 1088, seeds 5, 7 and 11 with the rules: the hunger gate refused 33 looks in 33 for stretches of 20,000 to 60,000 ticks. Four to six of eight villagers are above `P_HUNGRY` at any look, and nobody starves. First decks at 55,530 to 170,580. | `hlFed` (`hill.ts:1659`) counts hunger above `P_HUNGRY` (2,500), and `loftExpand` already stops on it (`lofts.ts:354`). A villager drops everything to eat only at four times that (`peasants.ts:2153`). |
| With ground to spare, nothing asks for a first deck. | Wide seed 11: everybody housed on the ground from tick 60,000 and the woods not thin, so neither a home nor a cane bed was wanted. First deck at 170,580. | The village plan has no project for a housed village with no deck. |

## 3. Design

New code goes in `skyward.ts`, added to `index.html` after `lofts.ts` (line 122). The harness and the tests take
their script list from `index.html`. Rule 1 needs `SKYWARD && g.know.storey`. Everything else needs
`SKYWARD && g.know.deck`, the movement rules of §3.8 included.

New saved state, all plain values that the generic encoder already writes (`save.ts:127`): `site.cane` (this deck's
plot is a cane bed), `site.span` (this deck is a bridge: the ids of its two ends), `site.moveUp` (this house is
being built for somebody who still lives in that hut) and `peasant.caneCD`.

### 3.1 The idea comes with storeys

`plReady` (`platforms.ts:349`) keeps today's test and gains an alternative: storeys are known, a real house is
finished, there is a finished storey or the village is crowded (`sCrowded`, `storeys.ts:108`), and `plSomewhere`
finds a spot. `plSomewhere` (`:354`) also tries housed walkers when no homeless walker finds one. Every 600 ticks
`plStep` puts the idea in the head of one awake, fed villager with `wSpark` (`wonders.ts:319`), as the roof garden
does (`storeys.ts:736`). The existing idea machinery does the rest. A village without storeys never thinks of it.

### 3.2 The cane beds

**When.** `caneWanted`: the village knows forestry (`g.know.forest`), the woods within 150 columns are thin
(`iWoods < I_WOODS`, the forester's own test at `ideas.ts:785`), a forester finds nowhere to plant (`bPlantSpot`
returns nothing, `build.ts:1688`), and fewer than two cane decks stand within 160 columns. A second bed is wanted
only when the first is finished and some other floor is finished too, so there are never two going up. This is the
forester's problem answered the way the Hanging Gardens answer the farmer's: "no room for another field. so: UP"
(`pleasures.ts:435`).

**What.** A cane deck is an ordinary deck, or an ordinary home-shaped floor, whose plot holds a bed instead of a
house. Every 600 ticks `caneKeep` puts free sand in empty cells along the 11 columns above the boards.
The bed is tended directly, outside the construction plan. It waits while the deck is unfinished, under
repair, held, dropped in the lake or burning. Both ends of the deck stay clear for the hatch and brace
of the floor above. `plHouseOn` and `plAnyHome` skip a cane deck.

**Growing.** Every 600 ticks `caneKeep` sows a stool at bed columns 1, 5 and 9 wherever the sand is there and a
stool is not (`meadowStart`, `meadow.ts:42`). The roof garden re-sows on the same beat (`sRoofStep`,
`storeys.ts:816`). Growth, frost, fire and the CURSOR readout "ready · four boards" are the plant's own
(`meadow.ts:392`, `:408`, `:432`). *Measured in a fixture:* three stools on sand over planks are ripe within
700 ticks, and walkers route across the grown bed.

**Cutting** reuses the `forage` task, which already walks to a ripe pole, cuts it and adds four boards
(`meadowTask`, `meadow.ts:477-504`):

- `meadowFind` (`meadow.ts:455`) falls back to ripe poles on cane decks within 160 columns. Its demand rule stays:
  a pole is cut only while an unfinished site within 160 columns needs wood (`:458`). Nothing is stockpiled.
- `caneCall`, every 150 ticks: when such a site exists and a pole is ripe, the nearest idle villager is sent, at
  most two at a time. "Idle" is `wIdle` (`wonders.ts:1421`), which already excludes the cold, the hungry and the
  sleeping. The Hanging Gardens call their screw-turner the same way (`pGardensStep`, `pleasures.ts:679`).
- A cutter cuts the next ripe pole on the same bed before coming down. One who gave up is left alone for 2,400 ticks.

**Balance.** A bed gives at most 12 boards per regrowth, and only on demand. Two beds were needed because one was
the binding constraint: with one bed an unfinished sky site was waiting for wood on about nine looks in ten, in
summer and winter alike (seed 5: 83 of 101 summer looks, 86 of 95 winter looks). Nothing changes before the
platform idea (§4.6), so early-game wood and pacing are untouched.

### 3.3 One village plan

`skyStep` replaces the call to `loftExpand` in `plStep` (`platforms.ts:466`). Every 300 ticks it stops at the first
gate that holds and otherwise commits the first project that applies.

**Gates, in order.**

1. Something is burning (`g.blaze`).
2. A deck or a storey is going up and somebody has touched it within 6,000 ticks (§3.4).
3. It is winter (`isWinter`, `seasons.ts:19`) and the village already has a cane bed. In winter the only project
   considered is a first cane bed (§3.9).

**Projects, in order.**

1. **Bridge.** Two finished floors satisfy §3.6. A bridge is a short job and is begun hungry or not, but not in
   winter.
2. *Gate:* a third of the village is hungry (`hlFed`, `hill.ts:1659`, the test the hill's builders use). Nothing
   below this line is begun by a hungry village.
3. **Cane.** `caneWanted` holds. With no deck yet and the village crowded, the first deck is the cane deck;
   otherwise the bed is the next floor on the lowest top near which a bed is still wanted.
4. *Gate:* it is winter. (Only the first bed gets this far in winter.)
5. **Home.** Somebody is homeless, the village is crowded, and no plot is waiting. Tried in order: run the street on
   (§3.5); once a stack is two floors high, a lot for a second tower a bridge's reach away; the floor above the
   lowest stack; such a lot in any case; anywhere `plFind` finds.
6. **Spare plot** (§3.10). Everybody is housed, no plot is waiting and the valley is not full (`S_CROWD_MAX`,
   `storeys.ts:558`): a lot for a second tower, if one stack is two floors high and there is no second; else the
   street run on.
7. **Room.** A store on the lowest top, chosen by `loftExpand`'s own rule (`lofts.ts:364-368`, extracted
   unchanged): a pantry if there is a field, a stone yard or timber loft if somebody holds spare to put in it, a
   cistern if buckets are known, one of each per neighbourhood. Rooms exist to be used.
8. **Spare floor.** With nothing to store and the conditions of 6: a home-shaped floor on the lowest top.

"Lowest top first" makes stacks rise level with one another, which puts floors opposite each other. The planner is
an idle villager: the homeless one if free, otherwise whoever nearby holds most wood.

| Gate | Today | With `SKYWARD` | Why (*measured*) |
|---|---|---|---|
| Planner holds wood | required | not required for the village plan | the first plan is drawn a median of 740 ticks after the idea, within 3,900 in 27 of 34 villages; with the earlier idea alone seed 1 waited 19,800 |
| Four sites open (`B_OPEN`) | blocks | does not block | one sky site at a time |
| A house going up | blocks | blocks `plTry` only | 47 homeless at the end against 76 (§4.3) |
| A third hungry (`hlFed`) | blocks | blocks everything but a bridge | an earlier rule set, 36 runs each way: starving deaths 14 with the gate, 9 without. No measurable difference; kept on principle. It is also what holds wide valleys down (§2, §4.7) |
| Winter | not looked at | blocks everything but the first bed | §3.9 |
| Rest after a floor | 3,600 to 6,000 ticks | 1,200 | seed 4's floors 2 to 5 were finished at ticks 41,670; 44,700; 45,720 and 49,140 |
| Fire; a deck or storey going up | blocks | blocks, until stalled (§3.4) | |

`plTry` (`platforms.ts:370`), the path for a homeless villager who does hold wood, stays, uses the same home order,
and still refuses while a storey, deck or house is going up. It may make the village's first cane bed and no
other. While the village chooses, a house on a deck takes no flat (`sTry`, `storeys.ts:229`): the next home is the
floor above. A flat would break the even rise of §3.5. Flats on ground houses are untouched, and a player can
still order one on a deck.

### 3.4 A stalled site holds nothing up

For `skyStep`'s gates, a deck or storey counts as going up only if somebody has touched it within 6,000 ticks
(`g.tick - s.last`, the stamp the game's own abandonment rule reads at `build.ts:1336`). A stalled floor stays; the
existing rule still gives up on it after 20,000 ticks. A stack whose top is unfinished takes no further floor, so
the plan moves to another stack or lot.

### 3.5 Even floors, and two stacks to a street

- **Rise.** A village floor rises 18 rows whatever is under it (today 14 over a store and 18 over a plot,
  `lofts.ts:64`). `loftPlan` takes a fourth argument for this. CURSOR orders do not pass it. The last floor under
  the top of the map keeps the game's rule and takes up the remainder (`lofts.ts:74`).
- **Level with the neighbours.** If a deck of another stack stands 4 to 17 columns away and 18 to 30 rows above the
  deck below, the new floor takes that deck's row.
- **Hatch ends.** A floor's ladder comes up at one end and the next floor's at the other. The village starts at
  the end away from where the street runs on, so facing ends are free of hatches on alternate floors. When a
  facing floor already exists on the same row, the new floor mirrors it.
- **A wide second deck.** `plFindJoin` (`platforms.ts:295`) already tries widths 19 to 31 (`:274`), and a joined
  deck's plot sits at its far end (`plJoinAt`, `:253`). The village tries the widest first and stops the street at
  two decks. A floor stands over the plot only, so the two stacks stand 4, 8 or 12 columns apart on one continuous
  first deck. The picture in §4.5 shows the result.

### 3.6 The bridge

`skyBridge(g, A, B)` returns a plan when two finished floors of different stacks are on the same row, 4 to
17 columns apart (`PL_SPAN`, the game's limit for boards with nothing under them, `platforms.ts:33`), neither
facing end holds a hatch, the 11 rows above the span and the 3 below (`PL_OVER_SITE`) are open air nobody has
marked, and nothing a deck may not cover lies under it (`PL_UNDER`, `platforms.ts:47`). That keeps it clear of
roofs, lanterns, furnaces and wonders. The plan is a deck with no legs and no ladder, handed to the unchanged
`plCommit`, which already lays boards outward from the deck they meet (`:403`).

A bridge carries nothing: `loftPlan` refuses a room on it and the housing functions skip it. It depends on its two
ends and nothing depends on it. When either end is gone, `plStep` removes it, hands the boards still in its stock
to the nearest villager (`bGiveBack`, `build.ts:185`) and lets its cells fall (`loftCrumble`, `lofts.ts:286`), as
the Hand's own knocking-down does. A burnt bridge with both ends
standing is mended like any deck.

**In the Hand.** The Hand does not carry a deck whole (`H_MOVES`, `hand.ts:68`, lists no deck). It takes cells,
and a finished site with cells in the Hand is put on hold (`s.handH`, `hand.ts:149`) until the Hand lets go
(`:823`); `plStep` skips a held site (`platforms.ts:469`). A bridge follows that rule and adds nothing to it:

- while cells of the bridge are held, it is not removed, not mended and not built on;
- while cells of one of its ends are held, that end is still a site, so the bridge stays as it is;
- when the Hand lets go, each is looked over like any site: a bridge with both ends standing is mended, and a
  bridge whose end has ceased to be a site goes at the village's next look, with its boards handed back.

### 3.7 Ladders you can walk to

`navPlain` is `navFind` (`paths.ts:437`) with ropes and leaps off: `NAV_NOROPE` (`:39`) plus a new switch read
where leaps are offered. Before the village commits a deck with its own ground ladder, it asks for a plain route
from the planner to the ladder's foot. Without one, that ladder column is set aside and the finder runs again, up
to five times. Floors and joined decks are reached from the deck below and need no check.

### 3.8 No fatal steps

A drop "kills" when the column has no ground and no water within 85 rows, the height at which `pLand` kills
(`peasants.ts:1101`). Each edit sits where the game already makes that decision, and each is skipped for somebody
on fire.

| Rule | Where | What changes |
|---|---|---|
| Turn back | end of `pTryGap` (`peasants.ts:1245`), which every walker at an edge passes through (`:2023-2033`) | With no leap, bridge or rope taken, and a drop that kills in the column ahead, the walker turns round and drops the route. |
| No leap | start of `pTryLeap` (`:1256`); the planner's two leap tests, `paths.ts:233` (the quick look, written out in `navSidesQ`) and `:307` (`navSides`, through `navCanLeap`, `:433`) | No leap is tried or planned where a column within leaping range (`P_GAP` + 2) on either side drops to kill. |
| No hop over the far side | `pTryJump` (`:1199`), `pTryClimb` (`:1338`), `pTryHook` (`:1388`); the planner's jump, rope and hook edges (`paths.ts:261`, `:269`, `:276`, `:331`, `:338`, `:145`) | No wall jump, rope climb or hook is tried or planned when a column two to eight beyond the lip, in the direction of travel, drops to kill from the height they would land at. A jump carries six or seven columns before it lands. |
| A missed leap is a fall | `pJump` (`:1174`) | A jump 12 rows below its take-off with 30 rows of air under it becomes a fall, measured from the take-off. It then gets the parachute and hook that falls already get. |
| The hook, in earnest | `pFall` (`:1094`) | Today a faller throws the hook on 8% of ticks. One whose fall would kill throws it whenever `pTryCatch` allows (it pauses 8 ticks after a miss, `:1509`). It still needs something overhead to catch. |

The planner and the walker must agree, or a route asks for a move the walker refuses and the walker stands there
until the task gives up. The quick look and the slow look must agree too: `test/run.js:841` compares them place
by place. The first prototype changed only `navCanLeap`, which the quick look does not call, and that test failed.
With the rule in both it passes (§4.6).

Falls of 35 to 85 rows still stun. A villager dropped in open sky by the Hand still dies. A parachute can still
fail; the rules remove the reasons to need one.

### 3.9 Winter

In winter `skyStep` begins nothing except a village's first cane bed. Sites already open go on. Three measured
facts are behind this:

- cane does not grow in frost, so a site begun in winter waits for wood until spring whatever anybody does;
- waiting sites draw people out to look for wood (§2, the winter row);
- a variant that also refused the first bed in winter left seeds 3 and 5 with one deck and none: the idea often
  arrives in winter, and the bed must be standing when spring comes.

### 3.10 A spare plot, and moving up

With everybody housed, the village keeps one empty plot ready (projects 6 and 8 of §3.3), as a village on the
ground has room for the next house. Two things fill it:

- **A newcomer.** Unchanged: word gets round only when everybody is housed and fed (`storeys.ts:593-596`), and
  the nearest villager without a home is given the house on a waiting plot (`plHouseOn`, `platforms.ts:439`).
- **Somebody from a hut.** A village's first shelters are huts (`bHut`, `build.ts:1967`); seeds 1, 4, 7 and 10 each
  had exactly two at every 30,000-tick look (*measured*). When `plHouseOn` finds
  nobody homeless, outside winter, the nearest villager within 170 columns whose home is a finished hut is given
  the plot. They go on living in the hut while the house goes up. When it is finished it becomes their home
  (`build.ts:1297` already does that for a house's owner), the hut loses its owner, and the game's existing rule
  lets the next person without a home move into "X's old hut" (`build.ts:1346-1362`). If the new house is given
  up on, they still have the hut.

### 3.11 Wet feet

- **Sound.** For a deck, `loftSound` counts a missing plan cell as whole while a liquid the builders shove aside
  stands in it (`B_SHOVE`: water, salt water, oil, acid; `build.ts:100-101`). The builders already decided to
  let that cell be. Everything else `loftSound` asks is unchanged: finished, not in repair, not in the Hand, not
  burning.
- **Clear.** The village's `loftPlan` accepts such a liquid where it wants air for a ladder, a brace or boards.
  The builders place a cell in a puddle today and the water is moved, not lost (`bSoak`, `bShove`).

Snow on a ladder head is not covered by this rule; §9 says what was measured about it.

### 3.12 Clean feet, clean leavings

Both halves came out of the audit of §4.7, and both are one condition in an existing function.

- **No footing on a sapling.** `plTop` already refuses a deck over a sapling: "it will be a tree"
  (`platforms.ts:71`). `plFoot` (`:87`), which finds the ground for a ladder or a leg, refuses a tree's wood
  (`WOODY`) but not the sapling cell at the tip of a growing tree, which is solid and not woody; `plLadder`
  (`:185`) then ends the ladder on it. *Measured* (seed 6, first run, `hang6.js`): a cane deck's ladder was planned
  at tick 54,900 onto a sapling six rows above the sand; the tree was gone by tick 72,000 and the foot hung
  six rows clear for the rest of the run. With the flag on, `plFoot` returns "no footing" on a sapling, and the
  next place is tried.
- **A first deck given up takes its rungs with it.** The game gives up on a site nobody has touched for 20,000
  ticks and forgets it, leaving what was built (`build.ts:1336-1343`). For a flight above a deck it already
  takes the rungs down: "the rungs cannot hang there when the plan has gone" (`loftCrumble`, `lofts.ts:286`,
  called from `bRemove`, `build.ts:217`, for a deck with a floor below it or one the player ordered). A village's
  first deck is neither, so its half-built ladder stays as a ladder to nowhere. *Measured* (seed 12, second run,
  `orph12.js`): a cane deck begun at tick 60,900 was given up at 83,970 with 27 of its 150 cells laid, a stub of
  ladder nine rows tall, and the next deck was drawn eleven columns from it. With the flag on, the condition at
  `build.ts:217` also holds for a deck that was never finished and is not in repair.

## 4. What the prototype measured

`proto.js` rebinds about 35 of the game's functions through the harness's `eval` inside one loaded village; nothing in
the repository is edited. Appendix A maps each to its production edit. The prototype is the reference
implementation for Milestones 1 and 2.

### 4.1 Method: twelve seeds, three runs each, because one run proves little

The simulation is chaotic. To see how chaotic, each seed was run three times in each condition. Runs 2 and 3
differ from run 1 in one thing only: at tick 30,000, before any village has the platform idea, one extra number
(run 2) or two (run 3) is drawn from the game's dice and thrown away. Width 272, 120,000 ticks, hands-off.

In the **unmodified** game that single throw changes this much:

| Unmodified game, per run of 12 seeds | Run 1 | Run 2 | Run 3 |
|---|---|---|---|
| Freezing deaths | 11 | 16 | 7 |
| Seed 5 alone | 3 | 7 | 0 |
| Starving deaths | 2 | 0 | 4 |
| Deaths other than old age | 21 | 27 | 24 |
| Villages that ever have the platform idea | 8 | 9 | 7 |
| Highest floor, seed 10 | 3 | 1 | 2 |

So a seed that loses two more villagers in one condition than in the other has shown nothing, and a gate of the
form "no seed worse than its own unmodified run" would fail the unmodified game against itself (seed 5: 7 against
3 against 0). This plan therefore compares 36 runs with 36 runs, reports every seed, and asks separately what
each victim had been doing (§4.3).

### 4.2 The skyline

Three runs a seed, in run order.

| Seed | Highest floor, unmodified | Highest floor, rules | Lived-in sky homes, unmodified | Sky homes, rules | Finished decks, rules | Idea, ticks after storeys (rules) |
|---|---|---|---|---|---|---|
| 1 | 0, 1, 0 | 3, 5, 4 | 0, 0, 0 | 0, 1, 1 | 4, 5, 4 | 4,650; 7,290; 6,210 |
| 2 | 0, 0, 0 | 4, 1, 3 | 0, 0, 0 | 1, 0, 0 | 4, 1, 4 | 5,370; 5,820; 5,760 |
| 3 | 0, 0, 0 | 3, 0, 0 | 0, 0, 0 | 2, 0, 0 | 7, 0, 0 | 2,400; 19,230; 9,390 |
| 4 | 3, 2, 2 | 5, 6, 5 | 1, 1, 1 | 3, 5, 4 | 6, 7, 11 | 7,140; 3,570; 2,040 |
| 5 | 1, 1, 3 | 6, 6, 5 | 0, 0, 2 | 4, 3, 3 | 6, 6, 5 | 7,050; 9,390; 2,460 |
| 6 | 2, 0, 2 | 5, 0, 4 | 0, 0, 1 | 2, 0, 2 | 7, 0, 8 | 15,480; 13,350; 6,120 |
| 7 | 1, 1, 2 | 4, 4, 5 | 0, 0, 1 | 4, 4, 6 | 9, 9, 15 | 7,410; 7,410; 2,220 |
| 8 | 0, 1, 0 | 0, 5, 0 | 0, 0, 0 | 0, 3, 0 | 0, 5, 0 | no storeys; 4,110; no storeys |
| 9 | 1, 1, 1 | 3, 6, 6 | 0, 0, 0 | 2, 3, 3 | 10, 6, 6 | 8,430; 5,340; 13,590 |
| 10 | 3, 1, 2 | 6, 2, 5 | 2, 0, 1 | 4, 1, 4 | 7, 5, 6 | 2,400; 27,090; 2,910 |
| 11 | 2, 3, 2 | 7, 6, 7 | 1, 2, 1 | 5, 2, 4 | 7, 7, 7 | 6,630; 3,060; 7,560 |
| 12 | 0, 0, 0 | 0, 0, 1 | 0, 0, 0 | 0, 0, 0 | 0, 0, 1 | 2,310; 20,580; 9,180 |

| Over 36 runs | Unmodified | With the rules |
|---|---|---|
| Villages that learn storeys | 34 | 34 |
| Villages that have the platform idea | 24 | 34 |
| Idea, ticks after storeys: median, range | 9,960; 3,570 to 88,650 | 6,420; 2,040 to 27,090 |
| Finished decks | 49 | 185 |
| Highest finished floor: median, mean | 1; 1.1 | 4; 3.7 |
| Villages with 3 floors or more | 4 | 26 |
| Villages with 4 floors or more | 0 | 22 |
| Villages with 5 floors or more | 0 | 17 |
| Villages that reach the top of the map | 0 | 4 |
| Sky-bridges | 0 | 5, in 4 villages |

Of the 29 villages that had the idea by tick 60,000, 24 reach three floors and 20 reach four; their median is
five.

**The ten that stay under three floors,** and why:

| Runs | What happened |
|---|---|
| Seed 8, runs 1 and 3 | Never learns storeys, in either condition: no houses at all, six homeless. Not this feature's to fix. (In run 2 it learns them at 64,800 and has five floors by the end.) |
| Seed 3 run 2; seed 6 run 2 | Storeys at 71,190 and 80,160; idea at 90,420 and 93,510, in winter; the first bed is going up at the end. |
| Seed 3 run 3 | Idea at 59,250, in the second winter; no deck was finished. Six villagers froze in this run (§4.3). |
| Seed 12, all three | Nowhere to stand a deck for some 30,000 ticks after the idea (`plFind` returns nothing: 52 to 81 looks), then a first bed that is never finished for want of wood. Run 3 finishes one deck at 92,850. With rule 12, run 2 builds four floors: the stub of its given-up first bed had stood in the way (§4.7). |
| Seed 2 run 2 | The first deck took a house whose roof the village then put to use; the game refuses a floor over a roof in use (`lofts.ts:68`), and no second lot was found. |
| Seed 10 run 2 | Idea at 62,370, 27,090 ticks after storeys; five decks but only two floors by the end. |

**What the floors are.** Of 185 finished decks: 100 hold a lived-in home, 53 are cane beds, 22 are stores, 5 are
bridges, 5 are plots waiting or homes not yet moved into. In the unmodified game: 49 decks, 42 lived-in homes,
2 stores.

### 4.3 Lives

| Seed | Freezing, unmodified | Freezing, rules | Starving, unmodified | Starving, rules | Buried, drowned, unmodified | Buried, drowned, rules | Fall or parachute, rules |
|---|---|---|---|---|---|---|---|
| 1 | 1, 1, 0 | 4, 0, 0 | 0, 0, 0 | 0, 0, 0 | 0, 1, 3 | 0, 0, 0 | 0, 0, 0 |
| 2 | 1, 0, 0 | 1, 0, 0 | 0, 0, 2 | 0, 4, 0 | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 |
| 3 | 1, 1, 2 | 0, 1, 6 | 0, 0, 0 | 0, 0, 0 | 4, 5, 4 | 4, 5, 5 | 0, 0, 0 |
| 4 | 1, 1, 0 | 0, 0, 1 | 0, 0, 2 | 3, 0, 0 | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 |
| 5 | 3, 7, 0 | 3, 3, 0 | 0, 0, 0 | 0, 0, 0 | 3, 4, 4 | 3, 3, 3 | 0, 0, 0 |
| 6 | 0, 1, 2 | 0, 2, 0 | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 |
| 7 | 1, 1, 2 | 2, 2, 0 | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 |
| 8 | 0, 0, 0 | 0, 1, 0 | 1, 0, 0 | 1, 0, 0 | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 |
| 9 | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 |
| 10 | 0, 0, 0 | 0, 0, 2 | 1, 0, 0 | 0, 1, 0 | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 |
| 11 | 0, 1, 0 | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 | 0, 1, 0 | 0, 2, 3 | 0, 0, 0 |
| 12 | 3, 3, 1 | 2, 2, 2 | 0, 0, 0 | 0, 0, 0 | 1, 0, 2 | 0, 0, 2 | 0, 0, 0 |
| **all** | **34** | **34** | **6** | **9** | **32** | **30** | **0** |

| Over 36 runs | Unmodified | With the rules |
|---|---|---|
| Alive at the end | 275 | 291 |
| Homeless at the end | 76 | 47 |
| Freezing deaths (per run of 12: 11, 16, 7 against 12, 11, 11) | 34 | 34 |
| Starving deaths; villages with any | 6; 4 | 9; 4 |
| Buried or drowned | 32 | 30 |
| Deaths by fall or failed parachute | 0 | 0 |
| All deaths but old age (per run of 12: 21, 27, 24 against 23, 26, 24) | 72 | 73 |

**Freezing, diagnosed.** The earlier draft left three things unexplained. Each was traced with a log of every
death and what the victim did in the 3,000 ticks before it (`frz3.js`).

- *Seed 5, hands-off (5 against 3 in the earlier six-seed run).* The first death is the same villager at the same
  tick (62,151) in both games. Every victim in both had spent those 3,000 ticks seeking shelter and food, hungry;
  none had been building or cutting. Both games lose two at one spot near column 206, row 150, in the third
  winter. These are deaths of the homeless at a bad shelter, with or without platforms. The unmodified game's
  own three runs of seed 5 give 3, 7 and 0.
- *Early-start seed 3 (7 against 3).* Here platforms were implicated. Four froze in the first winter about
  110 columns from home; one had been chopping for 36% of his last 3,000 ticks while a deck and a tower stood
  open. Rule 9 is the answer: nothing new is begun in winter, so no site is opened that can only wait.
  With it, the same early start loses two to cold against the unmodified game's three (two in the first winter
  against one) and builds six floors (§4.7).
- *Seed 7 under a late rule set (4 against 1).* All four died in the third winter, housed, 40 to 140 columns from
  home, with hunger of 8,300 to 11,200: above 10,000 a villager goes for food however cold (`peasants.ts:2068`).
  A food shortage, not a building errand. With the final rules the same seed loses 2, 2 and 0; unmodified 1, 1, 2.

**Who died, and what they had been at.** Every death by cold or hunger with the rules on, in the villages of the
first two sets that built anything: 27 deaths in 12 villages (`frz3.js`).

- 24 of the 27 had spent none of their last 3,000 ticks on a deck, a bridge or the cane.
- One had spent 26% of them cutting cane and the rest seeking shelter (seed 1, first run, third winter).
- Two had spent 8% and 12% chopping wood, which any site asks for.
- Nine of the 27 lived on a deck. That is their share of the living: 100 of 291 villagers live on decks. Sixteen
  lived on the ground and two had no home.

**Starving.** Nine against six, in four villages each way, inside the unmodified spread of four. That is not the
whole truth, and the rest is this: six rule sets have now been run in full (216 runs), and their starving deaths per
36 runs were 9, 9, 14, 14, 15 and 18. Every one is above the unmodified 6, so the feature as a whole probably raises
it; the set chosen is one of the two lowest. Famines come late (26 of the first 47 deaths fall after tick 100,000)
and in few villages (seed 4 in most sets). Two were traced:

- *Seed 4, second run, an earlier rule set: 8 dead.* Victims fishing, foraging and idle, five ground dwellers and
  three tower dwellers alike.
- *Seed 4, second run, the famine-gate variant of §4.9: 6 dead* (`farmp.js`). The village has one field, eleven
  columns wide. It held 18 plants at ticks 60,000 and 72,000 and none at 84,000; re-sowing had 7 to 9 plants up by
  108,000 and the first wheat at 120,000. The unmodified run of the same village kept 10 to 15 plants and 4 to 8
  wheat standing throughout. Hands were not short: idle samples outnumber every job in every 12,000-tick window.
  No deck stands over the field. Why the crop was lost that winter is **not established**.

No village in the first 144 runs that ended with a pantry lost anybody to hunger (17 villages), so a pantry before
the next home was tried as a rule. It made things worse (§4.9).

**Falls.** None in the final 36 runs. The path to that number is in §4.9: three in an early prototype, none in the
next sixty-odd runs, then one, on the 37th run of a late rule set, which is how the third row of §3.8 was found.
Over the 36 runs villagers turned back from an edge 1,116 times and declined a leap 1,495 times; a missed leap
became an ordinary fall twice, and a faller's hook caught twice. Longest fall 59 rows; 152 stuns against 140
unmodified.

### 4.4 Lived in, and getting about

Samples are taken every 30 ticks.

| Over 36 runs with the rules | Home on the ground | Home on floor 1 | Home on floor 2 or higher |
|---|---|---|---|
| Asleep in their own house, share of sleep samples | 93.7% (45,630) | 92.4% (3,329) | **94.9%** (11,793) |
| The same, winter only | 93.9% | 96.0% | **93.2%** |
| Inside their own house, share of all waking and sleeping samples | 10.9% | 9.2% | 9.3% |
| Mean cold in winter (freezing is 900) | 31.8 | 37.2 | 33.6 |

- **Sky dwellers live like ground dwellers.** They sleep at home as often, spend as much of the day indoors, and
  are no colder in winter. The lowest village for sleeping at home upstairs is 61%; three are under 75%.
- **On the boards.** Villagers stood on floor 2 or higher in 19,227 samples (1.7% of all; unmodified 0.2%).
- **Bridges are crossed** when they exist: 32, 22, 22 and 90 crossings in the four villages that built one.
- **Stuck watcher** (`harness/stuck.js`): 5 reports in 4 villages (`shelter` twice, `digout` twice, `build` once)
  against 10 in 7 unmodified. All are on the ground; the `build` and one `shelter` are at the same spot the
  unmodified game reports (seed 3, column 182; seed 5, column 206).
- **Timber.** 2,594 poles cut, 2 to 256 a village (median 91); every one gave exactly four boards (§4.8).
- **Order.** Never more than two unfinished decks in a village at the end of a run.

**Snow on the ladders, measured and not solved.** At the two winter looks of each run (ticks 60,000 and 100,000)
only 165 of 238 finished floors had a route to the ground by ladders and steps alone; in summer 167 of 180, and
at the end of the runs 167 of 180. Snow settles on a ladder's head and on the boards by a hatch. Residents still
get home (93% asleep in their own beds in winter, above) because the game's route planner then uses ropes and
hooks. That is the game's existing answer to snow on any ladder, but it is exactly the move that killed a
villager on the 37th run (§3.8), and it is why that row of §3.8 is not optional. Clearing the snow is in §9.

### 4.5 What it looks like

Seed 4, run 3, tick 120,000, every third row. One first deck 49 columns long carries two stacks 12 columns
apart. Sky-bridges join them at floor 2 (row 100) and floor 4 (row 64). Cane beds (`%`) on floors 1 and 4 of the
left stack; five lived-in homes on the decks; a fifth floor, a stone store, tops the left stack. `H` ladder, `B` stonework, `=`
planks, `D` door, `|` brace or leg, `~` water, `#` earth, `@` a villager. Rain stands one deep on the lower bridge
between the two ladders (§9). In this village bridges were crossed 90 times, sky dwellers slept at home in 850 of
852 samples, and the audit of §4.7 found nothing.

```
 40              D         D
 43              D         D
 46          ================HHH
 49             |            HHH
 52             |            HHH
 55             |%%  %%  %%  HHH                D         D
 58             | %   %   %  HHH                D         D
 61             | %~  %   %  HHH                D         D
 64          HHH============================BBBBBBBBBBBBBBBBHHH
 67          HHH            |                  |            HHH
 70          HHH  BBBB=BBBB |                  | =========  HHH
 73          HHH D         D|                  |D         D HHH
 76          HHH D         D|                  |D         D HHH
 79          HHH D         D|                  |D         D HHH
 82          BBBBBBBBBBBBBBBBHHH            HHHBBBBBBBBBBBBBBBB
 85             |            HHH            HHH            |
 88             | BBBB=BBBB  HHH            HHH  BBBB=BBBB |
 91             |D         D HHH            HHH D         D|
 94             |D         D HHH            HHH D         D|
 97             |D         D HHH~~~~~~~~~~~~HHH D         D|
100          HHHBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBHHH
103          HHH            |                  |            HHH
106          HHH            |                  | BBBB=BBBB  HHH
109          HHH %%  %%  %% |                  |D         D HHH
112          HHH  %   %   % |                  |D         D HHH
115          HHH  %   %   % |                  |D         D HHH
118       HHHBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB
121       HHH                 ||                 ||          ||
124       HHH                 ||                 ||          ||
127       HHH                 ||                 ||          ||
130       HHH                @||                 ||          ||
133 ####~~#######                ###             ||          ||
136 #################  ~~~    ############       ||          ||
139 ##########################################   ||          ||
142 ##############################################|          ||
145 ##################################################       ||
148 ######################################################~ ~||
151 ###########################################################~~==~~
154 ################~################################################
157 ########~~~~~~~~~~~~~~~~~############~###########################
```

### 4.6 Nothing changes before the idea, and the existing tests hold

- **Same village until the idea.** With the prototype installed, the state hash equals the unmodified game's at
  every 150 ticks until rule 1 first acts, on all twelve seeds: identical through 34,950, 32,550, 54,450, 39,600,
  61,350, 52,350, 40,500, 70,050 (seed 8: the whole check, it never learns storeys), 36,450, 36,450, 41,850 and
  34,500. The movement rules of §3.8 are inside this guarantee because they are behind `g.know.deck`.
- **The whole test suite, prototype injected** into every village the tests load (1,776 villages), run as eight
  shards (`regress.js --shard=I/8`): **1,025 of 1,026 tests pass**, among them every `platforms:`, `lofts:`,
  `storeys:` and `nav:` test and the quick-against-slow route check of `test/run.js:841`.
- **The one failure** is the recorded hill valley, `test/hill.js:59`: "Replay the original valley: its miners chose
  a hillside with room for a third storey." Recorded villages are loaded with the rules of their day
  (`test/run.js:36` passes `meadows: false`, which switches off every later feature flag, `harness/loader.js:203`,
  through `test/sim.js:48`). In production `SKYWARD` is on that list and this test runs as it does today (§6). The
  prototype ignores flags. In that valley, under those rules, the village with the prototype built seven decks,
  began its hill 17,400 ticks later (75,000 against 57,600) and on another hillside, one with no room for a rise
  (`g.hill.R` 0 against 1). The step, its finish and the crown still came in order (75,000; 82,980; 90,240); the
  rise the test waits for cannot come there (`hillp.js`). In a village under today's rules (seed 3, width 1088)
  the hill's crown and first rise came at 44,340 and 55,800 with the prototype, against 46,080 and 56,400.
- **The harness's own soak** (`harness/soak.js` `worker`, `:44`: every standard invariant every tick, inventories
  never negative or over a pocket's size, valid sites and tasks, the stuck watcher), run unchanged on villages with
  the prototype installed: `rich` and `chaos` presets (`applyPreset`, `:96`), seeds 1 to 6, 120,000 ticks, with and
  without the prototype. All 24 villages ran to the end with no invariant broken, no exception and no hang. Stuck
  reports: 4 and 4, the same four builders at the same watchtower site (`rich`, seed 3, tick 8,430). With the
  prototype two `rich` villages built towers (7 and 5 floors against 1 and 1); `rich` seed 4 lost 7 to hunger,
  against 9 without. Repeated with rule 12 on the twelve villages with the prototype: the same. All twelve to the
  end, nothing broken, the same four reports, and `rich` seeds 1 and 4 at 7 and 5 floors.
- **What the `chaos` preset does not show.** None of the six `chaos` villages has the platform idea by tick
  120,000 in either game: all six end on the unmodified game's state hash. To put towers among the lava and acid
  the idea was taught at tick 20,000. Four of six ran to the end (5, 1, 4 and 4 floors) with no invariant broken,
  no fall and no stuck report. Two stopped on the inventory invariant, **and so did one of the six unmodified
  villages taught the same way**. All three were traced (`invwhy3.js`), and no deck is involved: twice a furnace's
  repair was finished and the builder's pockets went from 11 ash to 19 and from 5 to 20 (a pocket holds 12:
  `L_POCKET`, `leftovers.ts:67`); once, in the unmodified game, a pocket of powder went from 1.5 to 4.5 (it holds
  4). This is an existing fault that a furnace built early in a `chaos` village brings out. It is reported, not
  fixed, by this plan (§9).

### 4.7 Wide valleys, early starts, and a structural audit

**Wide valleys:** width 1088, the width the browser plays at; seeds 3, 5, 7 and 11, one run each, 200,000 ticks.

| Seeds 3, 5, 7, 11 | Unmodified | With the rules |
|---|---|---|
| Platform idea | never, on all four | 46,110; 47,520; 54,270; 48,720 |
| First finished deck | none | 60,210; 55,530; 140,940; 170,580 |
| Highest floor at 120,000 | 0 | 1, 1, 0, 0 |
| Highest floor at 200,000; finished decks | 0 | 4, 6, 2, 1; 4, 6, 3, 1 |
| Lived-in sky homes at 200,000 | 0 | 0, 1, 0, 0 |
| Poles of cane cut | 0 | 68, 94, 81, 50 |
| Freezing deaths | 8, 15, 6, 16 | 11, 10, 9, 16 |
| Starving; fall or parachute | 0; 0 | 0; 0 |
| Stuck reports | 2, 0, 0, 2 | 3, 0, 1, 3 |

**This is the weakest result in the plan.** A wide village now has the idea, where today it never does, and then
builds little and late, and almost nobody lives upstairs. The causes are measured (§2, last two rows): the hunger
gate refuses every look for tens of thousands of ticks, and a housed village with woods to spare wants neither a
home nor a cane bed. The variant that removes both is in §4.9, with what it cost. The stuck reports are at the
unmodified game's own spots: the baths at column 446 (seed 3; unmodified reports `bucket` and `eat` there), a
quarry (seed 7), a tunnel at column 242 (seed 11; unmodified reports `shelter` at 241).

**Early starts:** seeds 3 and 5, one screen, with masonry, storeys and platforms taught at tick 20,000, as a
player with CURSOR might.

| Seeds 3, 5 | Unmodified | With the rules |
|---|---|---|
| Finished decks | 1, 3 | 8, 9 |
| Highest floor | 1, 2 | 6, 6 |
| Lived-in sky homes | 0, 1 | 2, 4 |
| Floor 2 finished at | never; 27,990 | 33,270; 21,990 |
| Freezing deaths | 3, 0 | 2, 2 |
| Starving; buried | 0, 1; 0, 1 | 0, 0; 1, 0 |
| Fall or parachute; stuck reports | 0; 0 | 0; 0 |

Seed 3's tower is six floors: cane bed, home, cane bed, home, stone yard, timber loft. Two more homes stand on
first decks beside it.

**Audit.** At the end of every run a script walks the grid and the site plans and counts: rungs or braces in a
tower's own air that no site's plan owns ("floating orphan rungs"); plan cells claimed by a deck and by any other
site (a roof, a wonder, a furnace, a lantern); and deck columns whose lowest rung or brace has four or more rows
of air under it.

| Audit, with rules 1 to 11 | Runs | Finding |
|---|---|---|
| Plan cells shared with another site | all 36, four wide, two early starts | none |
| Orphan rungs or braces in a tower's air | 36 (sets 1 and 2 were run again for this count) | none in 35; **27 rungs in one** (seed 12, second run) |
| Ladders or legs hanging four rows clear | 36, as above; four wide; two early starts | none in 35; **one** (seed 6, first run); none wide; one early start (seed 3, a pond, §9) |
| The same three counts, unmodified game | set 1 (17 decks); early starts | none; one hanging ladder (early-start seed 5) |

Both findings were traced, and neither is new to the game; more decks meet them more often. The hanging ladder
was planned onto a sapling, and the rungs are the stub of a deck the village gave up on (§3.12). Rule 12 was then
added and all 36 villages run again (`cfgRj0.json` to `cfgRj2.json`):

| 36 runs | Rules 1 to 11 | Rules 1 to 12 |
|---|---|---|
| Villages identical to rules 1 to 11, tick for tick | | 30 |
| A ladder or leg wanted on a sapling, and refused | | 109 times, in 2 villages |
| First decks given up before they were finished | not counted | 11, in 8 villages; 158 cells of ladder and brace stood at five of them, and all came down |
| Orphan rungs in a tower's air; hanging ladders; shared plan cells | 27; 1; 0 | 0; 0; 0, in 192 finished decks |
| Highest floor: median; mean; villages with 3 or more; with 5 or more | 4; 3.67; 26; 17 | 4; 3.81; 27; 16 |
| Finished decks; lived-in sky homes; villages with two or more | 185; 76; 21 | 192; 79; 21 |
| Bridges | 5, in 4 villages | 5, in 4 villages |
| Deaths by fall; freezing; starving; all but old age | 0; 34; 9; 73 | 0; 33; 9; 73 |
| Stuck reports; homeless at the end; alive at the end | 5; 47; 291 | 5; 47; 293 |
| Sky dwellers asleep at home | 94.9% of 11,793 | 94.5% of 11,836 |

The six villages that changed: seed 12's second run, where the stub had stood in the way of the next deck, went
from no finished deck to four floors; seed 6 (first run) and seed 10 (first run) each gained a floor, to 6 and 7;
seed 5 (third run) ends with seven decks for five and four floors for five; seed 2 (second run) and seed 3 (third
run) end with the same floors as before. No village in the 36 has a stuck report it did not have before.

The same was done for everything else that could be repeated in the time. **The whole test suite** with rules 1
to 12 in every village: 1,025 of 1,026 again, the same recorded hill valley failing with the same figures (§4.6).
**Early starts:** both identical to the tables above (seed 5 refused a sapling four times and built the same
tower); seed 3's ladder over the pond still hangs. **Wide valleys:** seeds 5, 7 and 11 identical; seed 3 gave up
a deck at tick 184,170, its 66 standing cells came down, and it ends with the same floors, decks, deaths and stuck
reports. The preset soak was repeated with rule 12 (§4.6). The fire and ledger probes were made in villages that
rule 12 leaves identical for as long as the probe runs (seed 4 and seed 7, first run; seed 10's first run changes
only at tick 87,427), and the fire probe, run again, gave the same figures. The death attribution was not
repeated: of its 24 villages rule 12 changes four. The per-seed tables of §4.2 to §4.4 are for rules 1 to 11.

**The stricter audit.** The count above looks for four rows of air. A stricter one was then written and all 36
villages run again with rules 1 to 12 (they reproduced the first runs exactly, 36 of 36), with twelve unmodified
villages beside them. It counts *any* air under the lowest rung or brace of any column, every rung or brace of a
finished deck that is not in place, and every place where a deck's board, rung or brace stands right beside or
right over another site's cell (the house on the deck, another deck, and whatever a foot stands on excepted).

| Strict audit | Unmodified, set 1 (17 finished decks) | Rules 1 to 12, 36 runs (192 finished decks) |
|---|---|---|
| Rungs or braces of a finished deck not in place | 0 | 0 (six cells stand under water, rule 10) |
| Decks with air under any foot | 6 (35%) | 26 (14%) |
| Columns with air under them: one row; two; three; four or more | 12; 2; 0; 0 | 47; 8; 3; 0 |
| Of those columns: legs; a ladder's side column; its centre column | 4; 7; 3 | 23; 26; 9 |
| Touching another site's cell | 14 (0.82 a deck) | 64 (0.33 a deck) |
| What is touched | flats 7, jetties 2, a lamp, a mine, a field, a plank bridge, a scarecrow | lamps 24, flats 12, plank bridges 12, scarecrows 6, houses 5, fields 2, mines 2, a bell |
| Touching a wonder, a furnace, a foundry or anything else a deck may not cover (`PL_UNDER`) | 0 | 0 |

What this says, plainly:

- **Small gaps under feet are in the game today, more often per deck than with the rules.** `plLadder` asks for
  solid ground under a ladder's centre column only (`platforms.ts:192`); the two side columns end on the same row
  whatever the ground does, and sand, thatch and snow under any foot settle later. With the rules every gap is
  one to three rows, and nine in ten are one or two.
- **They are not closed by this plan.** A rule that lets the foot down was built and closes them (§4.10); the
  36-run set that carried it failed on lives and it is not adopted. Gate H now counts them, against the
  unmodified game's rate, so they cannot grow unseen.
- **Things stand beside towers, less often per deck than today.** A lamp post by a ladder's foot is the commonest
  (24). Whether the lamp or the deck came first was not traced. Nothing touches a wonder or a furnace, and no
  cell is shared (above).
- **Wide valleys:** the four wide runs with rule 12 were audited with the first counts only (no orphan rung, no
  shared cell, nothing hanging four rows). The strict counts were taken on the wide variants of §4.10: five
  columns with one row of air in four valleys, five touches (a house, a flat, three plank bridges), nothing missing.
  The picture below is the readability check at that width; a picture is not an automated check, and §7.2 makes
  `skyAudit` run at width 1088 as well.

**A wide valley's tower.** Seed 5, width 1088, tick 200,000, every third row: six floors on one stack, hatches at
alternate ends. Floors 1 and 3 are cane beds, 2 a timber store, 4 a pantry, 5 the valley's one lived-in sky home,
6 a cistern. The legs of the first deck stand in a pond. It reads as the one-screen towers do, and it is also the
plain picture of this section's weakness: one home in six floors.

```
 25           D         D
 28           D         D
 31           D         D
 34       HHH================
 37       HHH            |
 40       HHH  ========= |
 43       HHH D         D|
 46       HHH D         D|
 49       HHH~D         D|
 52       ================HHH
 55          |            HHH
 58          |            HHH
 61          |D         D HHH
 64          |D         D HHH
 67          |D         D HHH
 70       HHH================
 73       HHH            |
 76       HHH            |
 79       HHH %%  %%  %% |
 82       HHH  %   %   % |
 85       HHH  %   %   % |
 88       ================HHH
 91          |            HHH
 94          |            HHH
 97          |D         D HHH
100          |D         D HHH
103          |D         D HHH
106       HHH================
109       HHH            |
112       HHH            |
115       HHH %%  %%  %% |
118       HHH  %   %   % |
121       HHH  %   %~~~% |
124     ~ ================HHH
127 ~~~~~~||              HHH
130 ~~~~~@||              HHH
133 ##~~~~||              HHH
136 ######||              HHH
139 ##########            HHH
142 ##############        HHH
145 ##################~~~~HHH
148 ######################HHH    ~~
151 ###############################
```

### 4.8 Fire, water and the wood ledger

**Fire from the cane bed.** No fire started in any of the hands-off runs in this plan, with or without the rules;
fire here is the player's, or the `chaos` preset's. So it was lit: four cane cells set alight on a finished bed.

| Case | What happened (*measured*) |
|---|---|
| Seed 10, tick 50,000, bed on floor 1 of a four-floor tower | The cane burned (36 cells to 6). Four villagers were carrying buckets within 30 ticks. No board, rung or brace was lost. The bed was re-sown. |
| Seed 4, tick 50,000, bed on floor 3 of a five-floor tower, autumn | Within 1,500 ticks the fire took every wooden cell of all five floors: 436 rungs, braces, doors and beds. The floors themselves are stonework and stood. The fire was out by 4,500 ticks, with up to seven on buckets. Homeless rose from 2 to 5. Winter followed; with no cane growing, no wood reached the repairs. After 54,000 ticks floors 2, 3 and 4 were whole again, the bed was back at full growth, and floor 5 and the ground ladder were still being mended. |

Two things follow. A tower's wood burns, and the bed is fuel in the middle of it; the plan does not pretend
otherwise. And mending is slow for the reason §2 gives for everything else: wood. Thirty thousand ticks after the
fire the ground floor still wanted 51 boards, its pile held none, and seven of eight villagers carried none
(`mendwhy.js`). Offering builders the lowest burnt floor first was tried and changed nothing: 54,000 ticks on, the
ground floor was still 84 cells short. Nobody died in the fire or of it. The run's later deaths (one buried, two
starved after tick 103,000) are no more than the same village's without the fire (three starved).

**Water.** The wet-feet rule of §3.11 was measured in the runs above (it is on in all 36). Before it, seeds 1 and
7 lost a whole stack to one soaked rung (§2). A pool on a bridge is in the picture of §4.5 and in §9.

**The wood ledger.**

- *Cane.* In all 36 runs, boards gained from cane equal four times the poles cut: 10,376 boards from 2,594 poles.
  Cutting goes through the game's own harvest (`meadowTask`, `meadow.ts:504`), so there is no second path to get
  wrong.
- *A bridge that loses an end.* Seed 7, tick 79,383: a bridge going up had 8 boards on its pile and none laid. One
  of its two ends was removed. At the village's next look the bridge was gone, its pile was empty, and the nearest
  villager held 9 boards where she had held 1. Wood in hands, on piles and in lofts: 78 before, 78 after
  (`ledger.js`).
- *The same with boards laid.* Seed 7, tick 79,427: four boards laid and four on the pile when an end was removed.
  At the next look the bridge was gone and no plank of it stood; the four on the pile were in the nearest
  villager's hands (24 to 28); wood in hands, on piles and in lofts was 74 before and 74 after. The four laid
  boards crumbled where they were, as an abandoned flight's do (`loftCrumble`): laid wood is spent wood.
- *Inventories.* The soak's inventory invariant (`INVENTORY_EXPR`, `harness/soak.js:32`: nobody's logs, boards,
  stone or iron below zero, no pocket over its size) held on every tick of the 24 preset runs of §4.6. The three
  stops in taught `chaos` villages are described there.

### 4.9 Variants tried and what they showed

| Variant | Result | Decision |
|---|---|---|
| Earlier idea only | Seed 1: first deck drawn 19,800 ticks after the idea; one deck by 120,000. | Not enough: timber. |
| Stores built in rotation, needed or not | Taller on six seeds, but `test/lofts.js:146` fails and yards go up with nothing to put in them. | Rejected for the game's own room rule. |
| No stall rule | Seed 2 stops at 5 floors behind a stalled cistern floor; wide seed 7 builds no deck. | Rule 4. |
| No cane bed begun in winter at all | Seeds 3 and 5 finish 1 and 0 decks and cut no cane. | Rejected: the first bed is the exception in rule 9. |
| No plain-access check | Seed 1: the cane deck is never reached; one deck, no poles. | Rule 7. |
| No missed-leap rule | Seed 2: three deaths by fall. | Rule 8. |
| No hunger gate, one bed (the earlier draft) | Six seeds, one run: no starvation. Twelve seeds: five starving deaths against two. | Gate restored. |
| Hunger gate, twelve seeds, three runs, against no hunger gate | Starving 14 against 9; freezing 32 against 32; median floor 4.5 against 4; one run each way decides the totals. | No measurable difference. The gate stays because a hungry village starting a building is not the villagers' own reasoning, and the bridge is exempted because a village hungry for 40,000 ticks never built the one it had room for (seed 7). |
| Second cane bed | Six seeds: floors 6, 7, 5, 3, 3, 4 against 5, 7, 3, 3, 3, 4. | Rule 2. |
| Winter pause | Six seeds: freezing 4 against 5; sites no longer wait out a winter. | Rule 9. |
| Wet feet | Removes 82 to 115 refusals a run on a soaked stack, and most of 261 on a rained-on deck. | Rule 10. |
| Moving up from the hut | 10 moves in 36 runs. | Rule 11; a small effect, kept because a spare plot is otherwise bare boards. |
| A second tower as the spare plot | Tried 120 times in 36 runs; a lot was found once. In 606 tries for a homeless villager it was found 4 times. The usual refusal is the ladder: no clear column to the ground within 40 rows (`PL_LAD`). | Kept (it costs nothing), but at one-screen width second stacks come from the street, not from a second lot. This is the measured limit on bridges (§9). |
| Rope, jump and hook rule only in the walker | The planner still routed over the lip; the walker refused and stood. | Rule in planner and walker both (§3.8). |
| **Famine gate and a first deck.** The hunger gate asks instead whether anybody is past the point of dropping everything to eat (four times `P_HUNGRY`), and a housed village with the idea and no deck builds its first one as the spare plot. 36 one-screen runs and four wide. | *Wide:* first decks at 70,290; 55,530; 69,600; 50,580 (against 60,210; 55,530; 140,940; 170,580); floors at 120,000: 2, 3, 2, 1 (against 1, 1, 0, 0); at 200,000: 3, 4, 4, 1 (against 4, 6, 2, 1); sky homes 0, 0, 1, 0. *One screen:* median floor 4; 78 sky homes; 8 bridges in 7 villages; no fall death. Starving 15 against 9; all deaths but old age 81 against 73 and 72 unmodified. 14 stuck reports, four of them one trap (next row). | **Not adopted.** It fixes when wide villages start, not how far they go, and its one-screen death total is past the unmodified spread. It is the measured starting point for Milestone 3. |
| The same, **and no deck within 8 columns of a watchtower or a lift.** | The trap: with the variant above, seed 6 put a cane deck two columns from a watchtower that has a lift. The route planner sent four villagers, one after another, by a jump from the deck's end onto the tower and then by a drop down the lift's ladder shaft, which a walker standing on a ladder head cannot make; each stood between the lift's girders for 2,400 ticks or more (`stuck6.js`). None of the movement rules of §3.8 fired there; the edge is the game's own. With the clearance: 36 runs, 11 stuck reports, none at a tower; median floor 4; 76 sky homes; 8 bridges in 7 villages; starving 14; all deaths 82. | Not adopted with its parent. The clearance and a fixture test for the trap go into Milestone 3 (§9). No report in the 36 runs of the measured rule set is at a tower. |
| The same, **and a pantry before the next home.** | Starving 18. The rule rarely found a field within reach of a tower (`loftField`), so most famine villages still had no pantry; the one that got one (seed 4, floor 5) lost five. | Rejected. |
| Mend the lowest burnt floor first | Seed 4's fire: no difference (§4.8). | Rejected: the limit is wood, not order. |

### 4.10 The last three attempts: what each did, and why none is adopted

The bar was written down before the runs: adopt only with no death by fall, no stuck report on a deck, and deaths
other than old age within the unmodified spread (78 in 36 one-screen runs; within a tenth of unmodified in the
four wide valleys).

**Feet let down, and ladders kept clear of snow** (36 one-screen runs, rules 1 to 12 plus the two).

- *Feet.* Every 600 ticks, where the lowest rung or brace of a finished deck's ground ladder or leg has one to six
  rows of air under it and firm, dry ground below that, the missing cells are added to the deck's plan and the
  game's own inspection (`bInspect`, `build.ts:1388`) opens it for repair.
- *Snow.* At the village's look every 300 ticks, snow lying on a finished deck's rungs, on the four rows over its
  ladder's head and on the boards two columns either side is cleared: about 13 cells a village in a whole run.

| 36 runs | Rules 1 to 12 | With feet and snow |
|---|---|---|
| Finished floors with a route to the ground by ladders and steps alone, winter looks | 167 of 241 (69%) | **213 of 225 (95%)** |
| The same, summer looks | 174 of 187 | 168 of 174 |
| Times a villager turned back at a fatal edge | 1,121 | 42 |
| Decks with air under any foot | 26 of 192 | **4 of 177**, all over water |
| Highest floor: median; mean; villages with 5 or more | 4; 3.81; 16 | 3; 3.31; 10 |
| Lived-in sky homes; bridges | 79; 5 | 66; 3 |
| Freezing; starving; buried or drowned | 33; 9; 31 | 32; **26**; **53** |
| All deaths but old age (bar: 78) | 73 | **111** |
| Stuck reports | 5 | 11 |

Both rules do what they were written for: winter traffic goes by ladder, and the feet reach the ground. But one
village (seed 6, third run) drowned 21 villagers one after another from tick 62,720, where under rules 1 to 12 it
loses nobody, and starving deaths are 26 in ten villages. Which of the two rules is at fault was **not
established** in the time: the drownings begin after the first feet were let down in that village, which is a
suspicion and not a finding. Neither rule is adopted. The snow rule is the better candidate, because it adds no
cell to the world, and Milestone 3 measures it alone first.

**The watchtower clearance at one-screen width** (24 runs, with the two rules above). It refused 1,966 places in
six villages, and all six ended with a lower tower than under rules 1 to 12 (floors 4, 6, 6, 7, 6, 6 became
1, 5, 4, 6, 5, 3). No village under rules 1 to 12 has a stuck report at a watchtower, so at one-screen width the
clearance costs height and buys nothing measured. It is kept for wide valleys and for the fixture test only.

**Wide valleys** (width 1088, seeds 3, 5, 7, 11, 200,000 ticks). The wide rules apply only where the valley is
wider than a screen (`g.gw > VIEW_GW`, the test the game uses for wild cane, `world.ts:2087`), so they cannot
change a one-screen village: the hunger gate asks the famine question, a housed village builds its first deck
as the spare plot, no deck goes within 8 columns of a watchtower or lift, a floor to live on is built for every
floor of stores, and with nobody left in a hut the villager whose house is farthest from the tower (more than
`LOFT_NEAR` columns) is offered the plot.

| Seeds 3, 5, 7, 11 | Unmodified | Rules 1 to 12 | Wide rules | The first three wide rules, with feet and snow |
|---|---|---|---|---|
| First finished deck | none | 60,210; 55,530; 140,940; 170,580 | 70,290; 55,530; 69,600; 50,580 | the same |
| Highest floor at 120,000 | 0 | 1, 1, 0, 0 | 2, 3, 2, 1 | 2, 4, 3, 2 |
| Highest floor at 200,000 | 0 | 4, 6, 2, 1 | 3, 4, 4, 2 | 2, 7, 7, 2 |
| Finished decks | 0 | 4, 6, 3, 1 | 8, 6, 7, 2 | 5, 8, 10, 2 |
| Lived-in sky homes | 0 | 0, 1, 0, 0 | 1, 0, 1, 0 | 0, 1, 1, 0 |
| Freezing | 8, 15, 6, 16 | 11, 10, 9, 16 | 9, 10, 6, 15 | 4, 13, 6, 7 |
| Starving | 0 | 0 | 0, 0, 0, **9** | 0, 0, 1, **8** |
| All deaths but old age (bar: 51) | 47 | 47 | 49 | 43 |
| Death by fall; stuck reports on a deck | 0; 0 | 0; 0 | 0; 0 | 0; 0 |

The wide rules meet the bar as it was written: every valley has a deck by tick 70,290, three of four have two
floors by 120,000, no fall, nothing stuck on a deck, deaths within a tenth. They are still **not adopted**, for
two reasons the bar did not foresee. Seed 11 starves eight or nine in both of these sets (the famine-gate variant of §4.9 lost one there),
and nobody without the famine question; the total holds only because as many fewer freeze there. And the towers are no
taller at the end (13 floors in all against 13) and no more lived in (two sky homes against one): a wide valley
with room on the ground has nobody who needs to live upstairs, and the far-dweller rule found a taker three
times in four valleys. This is the weakest point of the plan and it is not solved.

## 5. What the player sees

- **CURSOR.** `LOFT_MENU` (`lofts.ts:144`) gains `+ CANE`: "CANE BED  framing cane for the builders, four boards a
  pole". A cane deck's card reads "CANE BED · 2 of 3 poles ready"; each pole keeps its own readout. A bridge's card
  reads "SKY BRIDGE · between" and its two floors' labels, with the usual mend and remove actions. Asking for a room
  on a bridge answers "a bridge carries no room". A house going up for a hut-dweller reads "for NAME, from the
  hut". Existing cards and actions are unchanged.
- **Lines**, in the register of `P_SAY.idea_deck` (`platforms.ts:337`).
  Cane bed: "no room for a wood. so: a wood UPSTAIRS", "timber, on legs", "it grows faster than we can argue".
  Bridge: "i'll come round to yours. over THERE", "mind the gap. we're closing it".
  Turning back at an edge: "that's a long way down", "i like my knees".
  Moving up: "the hut was fine. the view is better", "i've kept the key. there was no key".
  Winter: "not in this. in spring", "the cane's asleep. so am i".
- **Feed.** "NAME is laying a cane bed on LABEL"; "there is a bridge between A and B now"; "NAME moved up out of
  the hut" (the existing "moved into X's old hut" line follows when somebody takes the hut).
- **Achievements.** UPSTAIRS WOOD ("a bed of cane on a platform. the woods grow on legs now"), SKY BRIDGE ("two
  towers, one plank. the neighbours come round by air") and MOVING UP ("somebody left a hut for a house with a
  view"). ON STILTS, HIGH STREET (`platforms.ts:341-342`), the summit (`lofts.ts:127`) and room service stay as
  they are.
- **Look.** Nothing new is drawn. Towers are the existing boards, ladders, braces and rooms. Legs stay within
  today's 36 rows because floors stand on the floor below. Cane is the existing plant. A bridge is a run of boards
  no longer than the game's existing unsupported span. The one visible loss: a house on a deck no longer grows a
  flat by the village's own choice (§3.3); the floor above it is a platform's.

## 6. Replays and determinism

- `var SKYWARD = true;` in `platforms.ts`, commented like `RESCUES` (`rescue.ts:12`) and `MINERAL_SUPPLY`
  (`mines.ts:72`).
- Harness scenario version 18: one line after `harness/harness.js:1219`; set from `_scVersion >= 18` on replay
  and restored afterwards, beside the `VILLAGE_PASTIMES` lines (`:1355-1356`). One selftest for a version 17
  recording, in the style of the existing ones in `harness/selftest.js`.
- `harness/loader.js:203` adds `SKYWARD` to the old-rules flag list, which a village loaded with `meadows: false`
  gets (`test/sim.js:48`), and the recorded-village line of `test.fixedClimate` (`test/run.js:44`) turns it off
  beside `PLANT_LIFE` and `TRADER_VISITS`, so recorded villages replay bit for bit.
- New code draws random numbers only through existing calls (`pSay`, `wSpark`, `plCommit`, `bHousePlan`).
  `skyStep`, `caneKeep` and `caneCall` are pure functions of game state on fixed ticks.
- Every rule but the first is behind `g.know.deck`, the movement rules included, in the way `storeys.ts:106`
  keeps "a village that has not thought of storeys … as on master". With the flag on, a village is identical to
  today's until the idea lands (§4.6). The seed-3 hash pinned in `test/hand.js:82` is taken at tick 11,158, long
  before storeys, and does not move.

## 7. Verification

### 7.1 Existing checks

`./scripts/verify.sh` (checked WASM build and the `wasm`, `heat:` and `shortcuts` tests, release WASM build, the
full suite, `node harness/cli.js selftest`, `npm run typecheck`, `npm run build`, the smoke test) passes at the end
of every milestone. No existing assertion is edited. The only changes to shared test code are the two flag lines
of §6. §4.6 is the evidence that this is achievable: the suite already runs with the prototype in every village.

### 7.2 New tests

`test/skyward.js`, registered after `test/lofts.js` (`test/run.js:3895`). Each fixture test runs with the flag on
and, where it says so, off.

| Test | Asserts |
|---|---|
| idea | Storeys known and crowded: `plReady` is true without `noStoreyT`. No storeys, or flag off: false. |
| same before | Seeds 1, 4 and 7, flag on and off: equal hashes every 1,500 ticks until rule 1 first acts. |
| recorded villages | A village loaded with `meadows: false` has `SKYWARD` off; the hill valley of `test/hill.js:59` passes unedited. |
| hill | A village under today's rules with a hill begun (seed 3, width 1088, the setting of §4.6): the crown and the first rise still come, in order, by tick 60,000 (*measured:* 44,340 and 55,800). |
| no wood | Town fixture, nobody holds wood: `skyStep` commits a deck. Flag off: nothing is planned. |
| cane wanted | True only with forestry known, thin woods, no plant spot and fewer than two beds near. A second bed only when the first is finished and another floor is finished. `plTry` never makes a second. |
| cane bed | `caneKeep` replenishes up to 11 free sand cells every 600 ticks. Three stools 600 ticks after finishing; ripe 700 later; none grow frozen. |
| cane cut | With a site needing wood, a cutter returns with 12 boards from one trip. With none, nobody goes. Two cutters at most. |
| stall | An unfinished floor untouched for 6,000 ticks no longer stops `skyStep`; one touched 5,000 ticks ago does. |
| hungry | A third of the village hungry: `skyStep` begins a bridge and nothing else. |
| winter | In winter `skyStep` begins nothing but a first cane bed, and no bridge. A site already open is still built. |
| rooms | The store chosen equals `loftExpand`'s choice on the fixtures of `test/lofts.js`. |
| floors | Village floors rise 18. Floors over a wide join stand on one row, 4, 8 or 12 apart, hatches at the outer ends. A floor ordered with CURSOR keeps today's rise. |
| bridge | Twin stacks: a span is planned within 300 ticks, has no legs, and is walked across both ways. Refused for a hatch at an end, unequal rows, a roof or lantern in its air, a furnace under it. |
| bridge goes | Remove one end: the bridge goes at the next look, the boards in its stock are in the nearest villager's hands, no plank stays in its columns, and the village's wood total is the same before and after. |
| wood ledger | A fixture village with a cane bed and a floor going up, 20,000 ticks: wood in hands, on site piles and in lofts, plus what was laid, changes only by cuts (four a pole) and by cells placed at their listed cost. |
| access | A ladder foot behind a six-column pit is set aside; the plan chosen has a plain route. |
| edge | A walker 90 rows up with no route turns back, for 1,000 ticks. Burning, over a pond: jumps. `g.know.deck` unset: walks as today. |
| leap | No leap beside a 90-row drop; the same leap beside a 40-row drop is taken. |
| hop | The seed-4 fixture: a tower's top deck, snow on the ladder head, a wall beside it to rope up. Nobody ropes, jumps or hooks up while the far side of the lip drops 86 rows; with ground 40 rows under the far side they do. 300 seeded tries, no death. |
| planner | With `g.know.deck` set, the quick looks equal the slow ones place by place (the check of `test/run.js:841`, on a tower fixture as well as its own). With it unset, `navEdges` equals `NAV_EDGES_WAS` (`test/run.js:766`) as today. |
| missed leap | 200 seeded missed leaps from 100 rows beside a tower: none dies. In open sky with nothing to hook: dies. |
| wet feet | A finished deck with a ladder cell under water after `B_LETBE`: `loftSound` is true and a floor is planned over it; flag off: false. A ladder is planned through a one-deep puddle; not through snow or sand. |
| spare plot | Everybody housed and fewer than `S_CROWD_MAX` alive: one plot is laid and no second while it waits. |
| moving up | A hut-dweller is given the plot's house, sleeps in the hut until it is finished, then owns the house; the hut has no owner; give the house up and the hut is still theirs. Not in winter. |
| cane fire | A bed lit on floor 1 of a tower: no board, rung or brace is lost and the bed is re-sown. A bed lit on floor 3 of five: nobody dies in it, every stone floor stands, the burnt floors are offered for mending, and the bed is re-sown once its floor is whole. |
| footing | A ladder or a leg is never planned onto a sapling; the next place is taken. Flag off: it is, as today. |
| given up | A first deck untouched for 20,000 ticks with nine rows of ladder laid: the village gives it up and no rung or brace of it stands the tick after. Flag off: they stand, as today. A finished deck in repair, and one with a house on it, are not touched. |
| CURSOR | `+ CANE` builds a bed; card texts; a room on a bridge is refused with its reason. |
| rain, Hand | A burnt bridge is mended. A bridge with cells in the Hand, or with cells of one end in the Hand, is left exactly as it is for 1,000 ticks (as `test/hand.js:400` does for a deck). Let go with both ends standing: mended. Let go with an end's site gone: removed at the next look, boards handed back, no plank left. |
| audit | The structure audit of §4.7 as a helper, `skyAudit(g)`: no rung or brace in a tower's air that no plan owns; no plan cell shared with another site; no rung or brace of a finished deck missing; the strict counts of §4.7 returned for the soak's gate H. Asserted at the end of every long test here, and on one village at width 1088 (seed 5 to 60,000 ticks). |
| save | Saved with a bridge, a cane floor going up and a move from a hut pending, then loaded: equal hash 600 ticks on (as `test/platforms.js:309`). |
| short soak (under a minute) | Seed 4 to 60,000 ticks: 5 floors (*measured:* the fifth is finished at tick 49,140). No death by fall, no stuck report, clean audit. |

### 7.3 The soak, and where it runs

`harness/skyward.js`, built on `harness/soak.js`'s `worker` (`:44`) so that every standard invariant is checked
every tick.

- **`--quick`** (added to `scripts/verify.sh` after the selftest, line 22, so it runs wherever the selftest
  does): seeds 4, 7, 10 and 11, one run each, 120,000 ticks, in parallel; about two minutes on four cores. A
  village is the same every time it is run (the twelve runs of set 1 were run twice and matched, and so do these
  four), so this is a pin and not a sample. It fails on any invariant, exception, death by fall or parachute,
  stuck report on a deck, ladder, bridge or cane bed, audit finding, cane boards other than four a pole, a highest
  floor below 4 on any of the four (*measured:* 5, 4, 6 and 7), or no finished and crossed bridge on seed 7
  (*measured:* finished at tick 79,500, crossed 22 times). The prototype's figures are the pin's first values.
  Each milestone re-measures them from its own build, because a new line of dialogue alone draws dice and moves
  a village (§4.1), and Milestone 1 has no bridges. A re-measured pin is accepted only with the full soak's gates
  met, and the same holds when a later change to the game moves these villages.
- **So that the pin does not churn the build:** the quick soak has two parts. The hard part (invariants,
  exceptions, falls, stuck reports on a deck, the audit, four boards a pole) is never re-pinned. The pinned part
  (floors, the bridge) lives in one file, `harness/skyward-pins.json`, written only by `harness/skyward.js --repin`,
  which runs the full soak first and refuses to write if a gate fails. A change that moves the dice is then one
  command and one reviewed file, with the full soak's tables in the same pull request.
- **Full** (run at the end of each milestone; its tables go in the pull request): twelve seeds, three runs each,
  flag on and off, at width 272; seeds 3, 5, 7 and 11 at width 1088 to 200,000 ticks; seeds 3 and 5 taught at
  20,000; the `rich` and `chaos` presets on seeds 1 to 6 to 120,000, and `chaos` again taught at 20,000. It prints the tables of §4 and exits non-zero
  when a gate fails.

Gates compare 36 runs with 36. "Spread" is the difference between the highest and lowest of the unmodified
game's three sets of twelve, the measure of what one stray dice throw does.

| Gate | Threshold | Prototype |
|---|---|---|
| A. Idea | every village that learns storeys has the idea; three in four within 10,000 ticks | 34 of 34; 28 of 34 |
| B. Skyline | median highest floor 4; 3 floors in 24 of 36; 5 floors in 12 of 36; of villages with the idea by 60,000, four in five reach 3 floors | 4; 26; 17; 24 of 29 |
| C. Lived in | 60 sky homes in all; two or more in 18 villages; sky dwellers asleep at home in 90% of samples overall, 90% in winter, and 55% in the worst village | 76; 21; 94.9%; 93.2%; 61% |
| D. Lives | no death by fall or parachute. Freezing, and all deaths but old age: not above the unmodified total by more than its spread. Starving: not above the 9 measured here, which is already above the unmodified 6 (§4.3); the bar does not move with the spread | 0. Freezing 34 against 34 (spread 9); all 73 against 72 (spread 6); starving 9 |
| E. Blame | of those who die of cold or hunger in a village that has built a deck, no more than one in ten spent a quarter or more of their last 3,000 ticks on a deck, a bridge or the cane | 1 of 27 (sets 1 and 2) |
| F. Stuck | none on a deck, ladder, bridge or cane bed; total not above unmodified | none; 5 against 10 |
| G. Ledger | cane boards are four a pole in every run; the inventory invariant holds every tick; the bridge ledger test | 36 of 36; held; equal |
| H. Structure | in every run, at both widths: no orphan rung or brace in a tower's air; no plan cell shared with another site; no rung or brace of a finished deck missing; nothing hanging four rows clear at one-screen width (elsewhere no more than unmodified); nothing touching a site a deck may not cover. Over the 36 runs: decks with any air under a foot no more than 15% and no more than the unmodified share; touches per deck no more than unmodified | rules 1 to 12, 36 runs, 192 decks: 0; 0; 0; 0; 0. Air under a foot: 14% against 35%. Touches: 0.33 a deck against 0.82. Wide: 0; 0; 0; 0; early starts one hanging ladder against one (§4.7) |
| I. Unchanged | hash identity until rule 1 acts, all twelve seeds | 12 of 12 |
| J. Bridges | a finished, crossed bridge in 3 of 36 one-screen villages | 4 of 36 (crossed 32, 22, 22 and 90 times) |
| K. Wide | width 1088, four seeds, 200,000 ticks: the idea and a finished deck on every seed; two floors on three of four; no death by fall or parachute; no stuck report on a deck, ladder, bridge or cane bed; freezing in all not above unmodified by more than a quarter. *Milestone 3 raises this gate (§8).* | 4 of 4; 3 of 4 (floors 4, 6, 2, 1); 0; none; 46 against 45 |
| L. Early start | seeds 3 and 5 taught at 20,000: 5 decks and 4 floors; freezing within 2 of unmodified | 8 and 9 decks; 6 and 6 floors; 2 against 3, 2 against 0 |
| M. Presets | `rich` and `chaos`, seeds 1 to 6: no invariant broken, no exception, no hang; stuck reports not above unmodified. Taught `chaos`: no stop that the unmodified game does not also make on the same invariant | 24 of 24 villages; 4 against 4. Taught `chaos`: inventory stops 2 of 6 against 1 of 6, all three at a furnace or a powder pocket (§4.6) |
| N. Order and speed | never more than two unfinished decks; CPU time within 15% of unmodified | 2; +2%, +5% and +11% on seeds 11, 4 and 2 |

**Inventory follow-up (#11).** The prototype table predates the pocket caps on hand-offs and repairs
(`HARDY`, recording version 20) and the capacity check on arrival at the furnace (version 27). Gate G now
checks invariants in both runs, including taught `chaos`. Gate M requires all twelve taught villages to
finish without a stop, exception or timeout. A failure shared by both runs still needs fixing.

**Hunger follow-up (#8).** Gate D keeps its ceiling of nine deaths by starvation and now also requires
the total with SKYWARD to be at most the total without it. Both groups must finish all 36 hands-off villages
at width 272, paired by seed and extra draws. Death events must account for the game's entire death count.
The full soak compares food supplies and crops in matching surveys and reports the last 3,000 ticks of work
for each starvation. See [the field measurements](skyward-results.md#hunger-and-the-field-cycle).

**Winter access and erosion (#12).** Gate O follows walking and ladder moves in both directions
at ticks 60,000 and 100,000. At least 90% of the finished floors in those surveys must have a
round trip to the ground. Gate H now requires fewer than 5% of the finished decks at one screen
to have air under a foot. It also checks for two claims on one cell within a single deck.
Gate M rejects a fatal fall in any preset with SKYWARD on, including taught `chaos`.
Gate P checks that no SKYWARD village loses more than three people to drowning across all six
groups of runs. See [the separate measurements](skyward-results.md#winter-ladders-and-eroding-banks).

Gates J and K are deliberately low and say so. At one-screen width the ground decides whether a village has two
stacks (§4.9, §9). In wide valleys the measured rule set starts late (§4.7); gate K holds what it does do in
place until Milestone 3 has a rule set that does more without costing lives.

## 8. Milestones

Each ends with `./scripts/verify.sh` green, the quick soak in it, and the full soak's gates met.

**Milestone 1: the village builds up, safely.** The flag, harness version and fixtures of §6. Rules 1 to 4 and 7
to 12, and the 18-row rise of rule 5. Tests: idea through rooms, recorded villages, hill, access, edge, leap, hop,
planner, missed leap, wet feet, footing, given up, spare plot, moving up, wood ledger, cane fire, audit, save,
short soak.
Gates A to I, L, M, N. `harness/skyward.js` with `--quick` wired
into `scripts/verify.sh`. This is the prototype minus bridges; `proto.js` is the reference, function by function
(Appendix A).

**Milestone 2: twin stacks, bridges, and the player's side.** The rest of rule 5, rule 6, and all of §5. Tests:
floors, bridge, bridge goes, CURSOR, rain, Hand. Gate J, and the bridge pin in the quick soak.

**Milestone 3: the three candidates of §4.10, one at a time.** Each is already built in the prototype and
measured in company; none is in the rule set. Each is adopted only alone, on the full soak, against the bar
beside it, and Milestones 1 and 2 ship without them if the bars are not met.

| Candidate | Measured so far | Bar to adopt |
|---|---|---|
| Ladders kept clear of snow | Winter routes by ladder alone 95% against 69%, in a set that failed on lives with another rule in it. | Alone, on the full soak: gates D and F hold, and winter routes by ladder alone reach 90%. |
| Feet let down | Decks with air under a foot 4 of 177 against 26 of 192, in the same failed set. | Alone: gates D and F hold, no village with more than three drownings, and gate H's share falls under 5%. Measured only after the snow rule, so that the two are never again confounded. |
| Wide valleys | Decks by tick 70,290 on all four seeds; two floors by 120,000 on three; seed 11 starves eight or nine. | Gate K raised to a finished deck by tick 80,000 on every wide seed and two floors on three of four by 120,000; starving in the four valleys no more than one; and two lived-in sky homes or more in two of the four valleys. The last is the bar no rule set here has met. |

A fixture test for the lift trap of §4.9 goes in with the wide rules or without them: a deck's end two columns
from a watchtower with a lift; nobody is routed onto the tower's top, and nobody stands in the lift's shaft for
more than 600 ticks.

Only the constants of Appendix B are tuned in any milestone, and any tuning reruns the full soak.

## 9. Risks and limits

| Item | What is known (*measured* unless it says otherwise) | What is done |
|---|---|---|
| **Wide valleys build late and house almost nobody upstairs.** | §4.7: first decks at 60,210; 55,530; 140,940 and 170,580; one lived-in sky home in four valleys at tick 200,000. Cause, *measured:* the hunger gate refuses every look for tens of thousands of ticks while nobody starves, and a housed village with woods to spare wants nothing. The variant that removes both starts sooner (§4.9) and cost 8 or 9 more deaths in 36 one-screen runs than the rule set measured here. | Not solved. Two more wide rule sets were built and run (§4.10): they bring the first deck forward to tick 70,290 at the latest and still house two villagers upstairs in four valleys, and one valley starves. Gate K holds what is there; Milestone 3 states the bar a wide rule set must meet, a lived-in one included. Against today, where no wide valley in these runs has the idea at all, it is still a gain, and it costs no lives there (freezing 46 against 45, nobody starves). |
| Bridges are rare. | 5 bridges in 4 of 36 one-screen villages, none in four wide ones. A lot for a second tower was looked for 726 times in the 36 runs and found 5 times; the usual refusal is that no ladder column is clear to the ground. Second stacks come from a street instead, and the ground seldom gives a street room. The variants of §4.9 built 8 in 7 villages. | Reported as measured, gate J. The mechanism is proved by fixture tests whatever the seed, and pinned on seed 7 by the quick soak. A deliberate second tower beside the first was tried as the spare plot: found once in 120 tries. |
| One village in five builds little. | 10 of 36 end under three floors; §4.2 lists each. Five never or very late learn storeys, which this feature does not touch. Three (seed 12) find no ground to stand a deck on for 30,000 ticks. | No rule forces a tower where the villagers' own tests find no place. Gate B is a median and a rate for this reason. |
| Many floors are beds and stores. | Of 185 decks, 100 are lived-in homes, 53 cane beds, 22 stores. | The beds are what pays for the homes (§2). Sky homes: 76 against 14. |
| A tower with a cane bed burns. | §4.8: a bed lit on floor 3 took every wooden cell of five floors; the stone floors stood; nobody died in it; the fire was out in 4,500 ticks. Mending is limited by wood: 54,000 ticks later the ground floor's ladder and floor 5 were still short. A bed lit on floor 1 of another tower burnt out with no structural loss. | Stated, not hidden. The cane-fire test. Mending the lowest floor first was measured and made no difference (§4.9). No fire started by itself in any run of this plan. |
| Snow on ladder heads. | In winter 165 of 238 floors have a route by ladder alone; residents get home by rope and hook (93% asleep at home). A rule that clears the snow was built: 95% of floors by ladder alone and 42 turn-backs against 1,121 (§4.10). | Not adopted: the set that carried it failed on lives, with another rule in it. §3.8's third row makes the rope and hook safe meanwhile, and the snow rule is Milestone 3's first candidate, to be measured alone. |
| One row of air under some feet. | 26 of 192 finished decks, every gap one to three rows; the unmodified game has it on 6 of 17 (§4.7). A rule that lets feet down closed all but four, over water (§4.10). | Not adopted, as above. Gate H counts them at any depth and holds them under the unmodified game's rate. |
| Rain stands on a deck between a hatch and a door, and on a bridge. | One deep, in both pictures (§4.5, §4.7). Rule 10 stops such water from condemning a tower or blocking the next ladder. | The wet-feet test. The puddle itself stays, as it does on any flat roof in the game today; draining decks is not designed here. |
| The ground can leave a ladder's foot. | Two cases in the audits. *A sapling* under the foot, the tree gone later (seed 6): fixed by rule 12, which refused such a place 109 times in two of 36 villages and left no ladder hanging. *A pond* (early-start seed 3): it formed under the first deck's ladder after tick 90,000 and the foot hangs seven rows over a plank bridge; residents still sleep at home (88%). The unmodified game does the same to a deck on early-start seed 5. | Rule 12 and the footing test for the first. The second is existing behaviour, counted by gate H against the unmodified game and not fixed here. |
| Sky sites and the hill both want wood. | In the recorded hill valley run with the prototype, under the rules of its day, the hill was begun 17,400 ticks later and on a hillside with no room to rise (§4.6). In a village under today's rules (seed 3, width 1088) the crown and first rise came at 44,340 and 55,800, against 46,080 and 56,400. | Recorded villages run with the flag off, and that test passes unedited. The hill test of §7.2 pins the live figure. One valley is one valley: hill pacing is checked again in the full soak's wide runs. |
| Starving is probably a little higher with towers. | 9 against 6 here, inside the spread (4), in four villages each way. But all six rule sets run in full are above 6 (9, 9, 14, 14, 15, 18), so the honest reading is a small real cost, concentrated in a few late famines (§4.3). Victims were fishing, visiting, idle or exploring, not building; in the one famine traced to its field, hands were idle all year and no deck stood over the crop. Why that crop failed is not established. | Gate D bounds it against the unmodified spread on every full soak; gate E checks that the dead were not at sky work. The hunger gate stays. A pantry before the next home was tried and rejected (§4.9). |
| A deck's end beside a watchtower with a lift. | In a variant (§4.9), four villagers in one village each stood 2,400 ticks or more in a lift's shaft, sent there by a route the game's planner offers today. No report in the 36 runs of the measured rule set is at a tower. | The fixture test goes in whatever else does (§8). The clearance rule itself was then measured at one-screen width and costs height there (§4.10), so it stays with the wide rules. |
| The `chaos` preset breaks the inventory invariant when a furnace comes early. | §4.6: 2 of 6 taught `chaos` villages with the prototype and 1 of 6 without stop on a pocket over its size, at a furnace repair or a powder pocket; no deck is involved. | An existing fault, outside this feature. Reported with its reproduction (Appendix C), not fixed. Gate M compares with the unmodified game for this reason. |
| The village no longer adds a flat to a deck house. | Its next home is the floor above (§3.3), so floors keep one rise and face each other. | A visible change in upper-floor silhouettes, chosen for bridges. The player can still order a flat with CURSOR; flats on ground houses are untouched. |
| Rule 12 came late. | It was added after the first measurements. It changes 6 of 36 one-screen villages and leaves 30 identical tick for tick; the suite, the wide valleys and the early starts were run again with it (§4.7). | The preset soak, the fire probe and the strict audit were repeated with it as well; the death attribution was not (it changes four of that probe's 24 villages). It can only refuse a place for a ladder or leg, and take down what a given-up deck left. |
| Per-seed outcomes move with any change. | §4.1. | Gates are totals, medians and rates over 36 runs, with the quick soak as a pin. |

## Appendix A: prototype override to production edit

| Prototype (`proto.js`) | Production |
|---|---|
| `plReady`, `plSomewhere`, `skySpark` | `platforms.ts:349`, `:354`; call in `plStep` (`:463`) |
| `skyStep`, `skyTops`, `skyFloor`, `skyPlanner` | `skyward.ts`; called from `plStep` in place of `loftExpand` (`:466`) |
| `skyRoom` | `loftExpand`'s room choice (`lofts.ts:364-368`) extracted as a function and reused |
| stall, hunger and winter tests in `skyStep` | `skyward.ts`, reading `s.last`, `hlFed`, `isWinter` |
| `caneWanted`, `caneKeep`, `caneCall`, `caneDecks`, `caneCols` | `skyward.ts` |
| `caneKeep` writing sand directly | retained in `caneKeep` for the eleven bed columns (`skyward.ts`) |
| `meadowFind`, `meadowTask` wrappers | fallback in `meadowFind` (`meadow.ts:455`); chain and cooldown in `meadowTask` (`:477`) |
| `loftPlan(g, D, room, sky)`, `skyAcross`, `skyDs` | fourth parameter on `lofts.ts:60` (rise, and liquid accepted by `clear`, `:78`); helpers in `skyward.ts` |
| `loftSound` wrapper | one clause in `lofts.ts:43` |
| `plFindJoin(…, cap)`, `plFind`, `plTry`, `loftHome` | `platforms.ts:295`, `:310`, `:370`; `lofts.ts:131` |
| `sPlan` and `sTry` wrappers | one condition in `sTry` (`storeys.ts:229`) |
| `plBridge`, `bridged`, `skyBridgePlan`, removal in `plStep` | `skyward.ts`; `plStep` |
| `skyTwin`, `skyHeads`, `skyStack`, `skyEnds` | `skyward.ts` |
| `plPlan` ban list, `skyAccessOk`, `skyNew`, `navPlain` | `skyward.ts`; one switch in `paths.ts` |
| `pTryGap`, `pTryLeap`, `pJump`, `pFall` wrappers | `peasants.ts:1245`, `:1256`, `:1174`, `:1085` |
| `pTryJump`, `pTryClimb`, `pTryHook` wrappers; `skyNoJump` | `peasants.ts:1199`, `:1338`, `:1388`; the test itself in `skyward.ts` |
| `navCanLeap` wrapper; source edits of `navSidesQ`, `navSides`, `navEdges` | `paths.ts:433`; `:233`, `:261`, `:269`, `:276`; `:307`, `:331`, `:338`; `:145` |
| `plHouseOn` fallback, `moveUpStep`, `plAnyHome` | `platforms.ts:439`, `:522`; the hand-over beside `build.ts:1297` |
| sapling test in the `plPlan` wrapper | one line in `plFoot` (`platforms.ts:87`), as `plTop` has at `:71` |
| `bRemove` wrapper | one more case in the condition at `build.ts:217` |
| `loftInit`, `loftFinish` rest | `lofts.ts:117`, `:126` |
| `pDie` wrapper, counters | measurement only; not ported |

New in production, not in the prototype: CURSOR entries, lines, feed, achievements, the flag and harness version.

## Appendix B: constants

| Name | Value | Meaning |
|---|---|---|
| `SKY_EVERY` | 300 | ticks between the village's looks |
| `SKY_REST` | 1,200 | ticks a stack rests after a floor |
| `SKY_STALL` | 6,000 | ticks untouched before a site stops holding the plan |
| `SKY_RISE` | 18 | rows between village floors |
| `SKY_STREET` | 2 | decks in a street before it goes up |
| `SKY_GAP` | 4 | least gap a bridge spans (most: `PL_SPAN`, 17) |
| `CANE_REACH` | 160 | columns from which a bed serves a site (the cane demand rule's own figure) |
| `CANE_BEDS` | 2 | cane beds within `CANE_REACH` |
| `SKY_HOP` | 2 to 8 | columns beyond a lip looked at before a jump, rope climb or hook |
| `SKY_HUT` | 170 | columns from which a hut-dweller is offered a plot |

## Appendix C: reproducing the measurements

Scratch directory (probes only; not part of the repository):
`/private/tmp/claude-501/-Users-egecan-Code-pleasand/1e2e68a1-7422-42df-b322-af1981a285ce/scratchpad/fresh/`

`proto.js` is the prototype. `cfgFj0.json`, `cfgFj1.json` and `cfgFj2.json` are the measured rule set for runs 1,
2 and 3 (they differ only in `jitter`); `cfgZ.json`, `cfgZ1.json`, `cfgZ2.json` are the unmodified game.
`cfgFT.json` adds the early start. `cfgRj0.json` to `cfgRj2.json` add rule 12 (`cfgRT.json`, `cfgRW.json`: with the
early start, and as run at width 1088; `cfgSj*.json`: its sapling half alone). The variants of §4.9: `cfgGj*.json`
(famine gate and first deck), `cfgHj*.json` (and the watchtower clearance), `cfgIj*.json` (and the pantry),
`cfgFm.json` (mending order). Result files are named `PREFIX-SEED.json`: `fj0`, `fj1`, `fj2` with rules 1 to 11
(`fk0` is set 1 run a second time), `fr0`, `fr1`, `fr2` with rule 12 as well (`fs0` to `fs2`: its sapling half alone), `wZ`, `wZ1`, `wZ2` and `zb0` without;
`gj`, `hj`, `ij` the variants; at width 1088 `fw`, `gw` and `zw2` (`rw` with rule 12); early starts `ft` and `zt2` (`rt` with rule 12). The suite's output is
in `rg-F-shard-1.txt` to `rg-F-shard-8.txt`, and `rg-R-shard-*.txt` with rule 12.

| Command, run in that directory | Gives |
|---|---|
| `node run.js SEED 120000 272 "$(cat cfgFj0.json)" --map` | one run: floors, homes, deaths, stuck reports, sleep and cold samples, audit, plans, picture |
| `node run.js SEED 120000 272 "$(cat cfgZ.json)"` | the same report for the unmodified game |
| `./batch.sh PREFIX CFGFILE 272 120000 1 2 3 4 5 6 7 8 9 10 11 12` | a set of twelve |
| `node final.js fj0 fj1 fj2`, `node final.js wZ wZ1 wZ2` | the totals of §4.2 to §4.4 |
| `node mdtab.js wZ fj` | the per-seed tables |
| `CFG=cfgFj0.json node same.js SEED` | hash identity until the idea |
| `CFG=cfgFj0.json node regress.js --shard=I/8` | the repository's tests with the prototype in every village |
| `node soakp.js SEED 120000 rich cfgFj0.json` (or `chaos`; `base` for unmodified) | the harness's soak worker on a village with the prototype |
| `JITTER=1 node frz3.js SEED 272 cfgFj0.json 0 120000` | every death by cold or hunger, with the victim's last 3,000 ticks |
| `node firecane.js 4 cfgFj0.json 50000 3 60000` | the cane-bed fire on floor 3; `cfgFm.json` for the mending-order variant; `node mendwhy.js` for what the repair was waiting on |
| `node hang6.js`, `node orph12.js` | the ladder planned onto a sapling (seed 6); the deck given up with its stub standing (seed 12) |
| `node sapsum.js` | rules 1 to 11 against rules 1 to 12, run by run |
| `node extra.js fq0,fq1,fq2`, `node extra.js zc0` | the strict audit of §4.7 (`fq*`: rules 1 to 12 run again; `zc0`: unmodified set 1) |
| `node final.js sp0,sp1,sp2`, `node extra.js sp0,sp1,sp2` | §4.10, feet and snow (`cfgSP0.json` to `cfgSP2.json`); `ss0`, `ss1` (`cfgSS*.json`): the same with the clearance |
| `./batch.sh ww cfgWW.json 1088 200000 3 5 7 11`, `./batch.sh sw cfgSW.json 1088 200000 3 5 7 11` | §4.10, the wide rules; the wide rules with feet and snow |
| `LAID=4 node ledger.js 7 cfgFj0.json 78540` | the bridge ledger with boards laid |
| `node soakp.js SEED 120000 rich cfgRj0.json` | the preset soak with rule 12 |
| `node farmp.js`, `node gatew.js`, `node stuck6.js` | the traced famine; what refuses the village plan in a wide valley; the lift trap |
| `TEACH=20000 node soakp.js SEED 120000 chaos cfgFj0.json`, `node invwhy3.js` | taught `chaos`; the three inventory stops |
| `node ledger.js 7 cfgFj0.json 78540` | the bridge that loses an end |
| `node hillp.js cfgFj0.json`, `node hillp.js base` | the recorded hill valley with and without the prototype |
| `node cpu.js SEED 120000 cfgFj0.json`, `node cpu.js SEED 120000 base` | CPU seconds |
| `node run.js 7 200000 1088 "$(cat cfgFj0.json)" --map` | a wide valley |
| `node run.js 3 120000 272 "$(cat cfgFT.json)" --map` | the early start; `'{"base":true,"teachAt":20000}'` unmodified |

Every test run rewrites the repository's git-ignored `test/.timings.json`; nothing tracked is touched.

Milestone 1 begins by copying `proto.js` and `run.js` beside the harness as the reference for the port. They are
deleted once `harness/skyward.js` and `test/skyward.js` reproduce their numbers.
