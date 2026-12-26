# SKYWARD measurements after the prototype

The [original plan](ambitious-platforms-plan.md) records the prototype. These follow-ups use the
same seeds, play times and extra random draws on more recent versions of the game. A run number of
1, 2 or 3 means zero, one or two extra draws at tick 30,000. Run `node harness/skyward.js --full`
for the current results. The [harness guide](../harness/README.md) explains the columns.

## Hunger and the field cycle

The one-screen comparison uses seeds 1–12, three runs each, with SKYWARD on and off.
Each village gets 120,000 ticks. Every 1,200 ticks we count cells that pass the game's food test
per living villager. Distance is horizontal, from home to the centre of the nearest field.
A ready ear must be on a planted stalk and pass the food test. A field awaiting resowing can
still carry ripe ears in other furrows.

### The sixteen deaths in the original comparison

I reran the merge of [#7](https://github.com/egeozcan/pleasand/pull/7) at `f853c24` with
the food surveys alongside the existing checks. Seed 6, run 1 stopped at the old inventory
check on both sides (tick 56,750 off and 57,189 on). For that pair only, I also ran a
diagnostic copy that recorded the first failure and kept observing. Nobody starved in either
continuation. The current soak still fails on any inventory violation.

Each row covers the last 3,000 ticks of one life. The work column gives counts from 100
observations, 30 ticks apart. “Eat” includes travelling to food and waiting for a way to reach it.
The food column averages the two or three village surveys in the same window. Distance uses
the last home before death. A deck can belong to the older building rules with SKYWARD off.

| Seed/run | SKYWARD | Villager | Tick | Home, field distance | Food/head | Work samples |
| --- | --- | --- | ---: | --- | ---: | --- |
| 2/3 | Off | Agatha | 114218 | house, 19.5 | 2.17 | idle 36, walk 35, explore 15, admire 14 |
| 2/3 | Off | King Doris | 114629 | storey, 32 | 1.81 | sleep 32, walk 28, admire 15, visit 13, idle 10, explore 2 |
| 4/3 | Off | King Fergus | 117798 | deck, 97 | 0 | walk 32, lookout 22, fish 15, visit 14, idle 13, explore 4 |
| 4/3 | Off | King Baldrick | 119475 | deck, 97 | 0 | walk 42, lookout 27, fish 14, visit 10, idle 7 |
| 4/3 | On | Sir Ivy | 112495 | house, 23.5 | 0 | visit 48, walk 21, idle 16, explore 10, fish 5 |
| 4/3 | On | Iris | 116543 | deck, 92 | 0 | walk 36, admire 27, explore 19, idle 12, build 3, trade 3 |
| 7/3 | On | Wolfgang | 88753 | deck, 15 | 8.45 | eat 66, walk 34 |
| 8/1 | Off | Gertrude | 109555 | none | 0.04 | explore 36, walk 22, idle 17, eat 13, build 12 |
| 8/1 | On | Gertrude | 109555 | none | 0.04 | explore 36, walk 22, idle 17, eat 13, build 12 |
| 10/1 | Off | Rosa | 108978 | house, 83 | 0 | fish 37, chop 36, walk 13, idle 13, build 1 |
| 10/1 | On | Pip | 91050 | house, 21.5 | 0 | cane 31, trade 24, walk 16, build 13, fish 9, idle 7 |
| 10/1 | On | Sir Gunther | 104303 | deck, 16 | 0 | walk 47, fish 25, cane 16, explore 7, build 5 |
| 10/1 | On | King Kevin | 113191 | house, 83 | 0 | explore 28, fish 25, walk 18, lookout 14, idle 10, sleep 5 |
| 10/2 | On | Gordon | 111307 | deck, 66 | 0 | fish 66, explore 23, walk 6, idle 5 |
| 10/3 | On | Ted | 80473 | house, 131.5 | 0 | explore 42, sleep 22, idle 18, eat 11, walk 7 |
| 11/1 | On | Chad | 110531 | house, 81 | 0.13 | walk 62, eat 22, idle 10, fish 6 |

Seven of the ten victims with SKYWARD on had **zero** edible cells, ripe ears, stored grain,
carried sheaves, fish or dried berries at every survey in that window. Five of those seven
lived on seed 10. Three of the ten spent at least a quarter of those samples at a tower or
on a tower job (Iris 31, Pip 58, Wolfgang 38). That includes walking, eating and other work
on a deck. Gertrude died at the same tick with the same activities in both villages.
Pip and Sir Gunther were both after framing cane. The crop on the forage task identifies the
errand, including time spent walking to it. Only 28 of Pip's 31 samples and none of Gunther's
were explicitly marked as tower errands. The tower column in gate E keeps its original rule.

### Seed 7 and the blocked landing

The distance difference is real. At the end of run 1, the five occupied deck houses with
SKYWARD on were 144 or 171 columns from the nearer field. The storeys with it off were
4 or 15 columns away. Nobody starved in that pair. The victim in run 3 lived just **15**
columns from a field. Both of his last surveys found ten ripe ears.

At tick 86,400, Wolfgang had 2,092 ticks left to wait for his hook. A cane bed had spilt
one cell of sand onto the landing at (168, 122). The ladder led to no exit as far as the
route search and the climber were concerned. Removing that one cell in a diagnostic copy
let him eat. The game now lets climbers step onto the sand and back down, checking the
headroom and the way across again when they arrive. The sand stays in place.

Playing that same saved state under version 28 rules, Wolfgang starved at tick 88,991.
Under version 29 he ate at 87,038, with 1,454 ticks still to go on the hook, and was alive
at 89,600. The original death occurred at 88,753 under the older rules in the table.

### Matched village surveys

Each row combines the same 36 villages. Food/head is the mean across 1,800 surveys in each
half, including surveys with no food. The remaining columns describe the second half, when
all 16 original starvation deaths occurred. Stalks and ripe ears are village means. The last
two columns give the share of surveys with no ripe ear in any surveyed field and the share
with at least one field being resown.

| Rules | SKYWARD | Starved | Food/head through 60k | Food/head after 60k | Stalks | Ripe ears | No ripe ears | Resowing |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| #7 | Off | 6 | 6.06 | 1.34 | 8.60 | 3.75 | 32.5% | 71.2% |
| #7 | On | 10 | 6.13 | 1.78 | 7.77 | 3.34 | 34.3% | 73.3% |
| Version 29 | Off | 1 | 6.78 | 1.36 | 11.37 | 7.75 | 6.2% | 43.6% |
| Version 29 | On | 0 | 6.79 | 1.29 | 10.67 | 7.14 | 5.4% | 53.4% |

Food was distributed unevenly. A high average across valleys could coexist with an empty
valley late in the season, as it did on seed 10. Several changes landed between #7 and the
new measurements, including [winter food and farming](https://github.com/egeozcan/pleasand/commit/a4892c93699fa8a74a22cdeb99cd3abaff79aa6a).
The starvation count was already zero on and one off before the ladder change. All 72 version 29
runs matched their version 28 final hashes. The saved state above isolates what the new
step does for a villager who can see food across a gap.

The only starvation death in version 29 was Kevin on seed 7, run 3, with SKYWARD off.
He lived on a deck 148 columns from the nearer field. His final 100 samples were walking
43, fishing 33, idle 13 and lookout 11. His last three surveys at ticks 99,600, 100,800
and 102,000 found 0.43, 0.29 and 0.14 edible cells per head and 3, 2 and 1 ripe ears.
The matched village with SKYWARD on had 0.83, 0.67 and 0.67 edible cells per head and
5, 4 and 4 ripe ears. Kevin died at tick 102,414.
