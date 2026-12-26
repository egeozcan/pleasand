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

## Two towers on one ground ladder

The first ladder is usually the hard part. For [#10](https://github.com/egeozcan/pleasand/issues/10)
the village looks one plot ahead when it chooses that ladder. The next deck can stand on posts
beside it. A channel can run under the last five boards, with the next span measured from the
actual post. A hut's roof can take a post directly over its beam. Once the first tower reaches
its second floor, a call for another bed of cane gives the builders a reason to start the other
tower. They line up the upper floors and leave the facing edges free for a bridge.

These are the same 36 villages with SKYWARD on. To repeat the first column with the new
bridge counter, switch off `SKY_TOWERS` in the version 30 game before the soak. Heights
and house counts are taken at 120,000 ticks. A sky home has an owner and stands on floor
two or higher.

| One screen | Version 29 | Version 30 |
| --- | ---: | ---: |
| Idea within 10,000 ticks of storeys | 19 | 33 |
| Median highest floor | 2.5 | 4 |
| Villages with 3+ floors | 18 | 30 |
| Villages with 5+ floors | 12 | 15 |
| Reached 3 after getting the idea by tick 60,000 | 15 of 25 | 30 of 34 |
| Finished decks including bridges | 121 | 222 |
| Occupied sky homes | 56 | 86 |
| Villages with 2+ sky homes | 16 | 25 |
| Finished bridges | 2 | 16 |
| Villages with a complete walk across a standing bridge | 1 | 13 |
| Complete walks | 45 | 480 |
| Deaths by fall or reports of anyone stuck on a tower | 0 | 0 |
| Drowned, froze, starved | 5, 20, 0 | 2, 22, 1 |
| All deaths except old age | 28 | 29 |

Timing matters too. In a crowded village that already farms, a walker who has the
platform idea in mind now takes it after it has been ready for one idea gap (2,400
ticks), even if the usual roll misses. To measure this separately, we ran all 36
version 30 villages again with only `ideas.ts` from version 29. Storeys arrived at
the same time in every pair. With the old roll, only 19 villages thought of platforms
within 10,000 ticks. Seven had a bridge somebody walked across, 23 reached three floors,
13 reached five, and the median was 3.5. There were 66 occupied sky homes, ten stuck
reports and no starvation. Giving the idea priority improved the housing and height
results. Freezing held at 22 deaths, while deaths other than old age rose from 25 to 29.

Gate J used to count a visit to a bridge in a 30-tick sample. The pins keep the visit
count. Gate J now requires a walk all the way from one floor to the other on a finished
bridge in at least three villages. The observer follows each walker every tick, including
the tick a bridge opens. Returning to the starting end, jumping, and starting in the
middle do not count. A short walk between two visits by the sampler still counts.

In the two extra villages taught at tick 20,000, seed 3 went from three decks on three
floors to nine on five. Seed 5 went from five on five to eight on four. Neither lost
anyone to frost. Both reached the early-start target.

The matched controls with SKYWARD off lost 34 villagers to causes other than old age,
including 23 who froze and one who starved. The one starvation death with the new towers
was Trudy on seed 12, run 3, at tick 88,218. That village had no finished deck. She spent
68 of her last 100 samples fishing and 32 walking. Of the 20 who died of
hunger or cold in villages with a finished deck, none spent a quarter of their last
3,000 ticks on a tower.

During development, a flooded lift left two villagers without a route out, and water
caught on a washing line trapped a crowd outside a dry doorway. Climbers can now find a
clear swim to the surface from a lift and a swimmer can duck into a dry flat. A summit
bell also has to fit below the top of the valley.

The one-screen villages still had air under a foot on 15 of 222 decks. On early seed 3
the sand settled away from a ladder, leaving five rows of air. The footing and wide-valley
measurements are separate from the height and bridge checks.

### A home at the end of the street

When somebody needs a bed and the street ends at a wall, version 31 checks for a room
upstairs before extending the boards behind the ground ladder. An empty plot can still go
behind it, and so can a home when the way up is blocked. This changed three of the 36
one-screen runs. Both early starts kept their final hashes.

The median stayed at four floors. Thirty villages reached three floors, 16 reached five,
and 25 had at least two occupied sky homes (88 homes in total). Thirteen villages had
complete bridge walks, 412 walks across 15 standing bridges. Eighteen villagers froze,
one drowned and one starved. There were 24 deaths other than old age, no falls, and no
reports of a villager stuck on a tower. Fourteen of 218 decks had air under a foot.

## Homes in a long valley

The four wide valleys have 1,088 columns and run for 200,000 ticks each. Version 31
already finished the first deck in all four by tick 68,310. Seeds 3 and 7 reached
the second floor by 120,000. At the end, across all four valleys, nobody lived
above the first floor. Thirteen villagers froze. With SKYWARD off, 14 froze.
The new housing rules apply only to valleys wider than one screen. All 36
one-screen runs with SKYWARD on finished with the same game hashes as in
version 31.

Gate K times the first completed deck and the first completed upper floor on
the tick each opens. Bridges count towards the final deck count only. A house
counts when it is finished, stands above the first floor and its living owner
has it as their home. A house being built for a neighbour who still lives
elsewhere contributes nothing.

In a trial that relaxed the hunger check for every project after the first
deck, one villager starved in seed 11. Only seed 3 made the second floor by
120,000. We kept the usual check for new streets and stores. When the
village is fed and short of timber, its first local cane crop comes before
an extra home. Between meals, a fed neighbour can still put the first home
above a street or build over two consecutive houses. That exception waits
for 6,000 ticks without work on the floor, no other plot waiting for a house
and nobody above four times the usual hunger threshold. A joined plot can
take its first upper landing even when two homes on the other side would
otherwise be enough for the street.

| Version 32, seed | First deck | Second floor | Final decks | Highest floor | Occupied sky homes | Freezing, on / off |
|---|---:|---:|---:|---:|---:|---:|
| 3 | 48,085 | 53,340 | 6 | 3 | 3 | 0 / 1 |
| 5 | 57,516 | 83,101 | 5 | 5 | 2 | 0 / 2 |
| 7 | 54,349 | 116,763 | 9 | 3 | 4 | 2 / 9 |
| 11 | 68,310 | — | 1 | 1 | 0 | 1 / 2 |

Seed 7 had one complete walk across a standing bridge. Nobody starved,
died in a fall or got stuck on a tower. Three villagers froze
and one drowned, against 14 freezing deaths and no other deaths apart
from old age with SKYWARD off. Seed 11 still had just one floor. Sleeping
at home varied, too. In seed 5 the two upstairs homes counted at the
end, but only 70 of 204 sleep samples for upstairs residents were at home.

As a separate check, we ran four more wide valleys for the same length
of time with the version 31 and 32 housing rules. Seeds 1, 4, 8 and 12
went from two occupied sky homes in total to five. All four reached a
second floor, though seeds 4 and 8 still got their first deck after tick
80,000. Each group of four recorded 15 freezing deaths. The one
starvation in each group was in seed 8.
Freezing went from three to five in seed 1 and from five to three in
seed 12. These extra seeds are outside Gate K.

### Timing the same villages together

The first version 32 run started all 36 one-screen villages with SKYWARD
on before starting their controls. Elapsed time rose by 15.6% in total,
with differences of 2.2%, 19.0% and 28.2% across the three sets of 12.
The harness had been labelling elapsed time as CPU time.

We repeated the comparison with the same game code and 12 workers,
starting each village next to its control and alternating which goes
first. All 72 final game hashes matched the first run. Workers used
3,862 CPU seconds against 3,627 (+6.5%). Their elapsed times added up
to 3,636 seconds against 3,438 (+5.8%). Gate N checks both totals
against the 15% budget. These timings depend on the machine and its load.

## Winter ladders and eroding banks

Issue #12 asks whether each of the two rules tried together in
[the original experiment](ambitious-platforms-plan.md#410-the-last-three-attempts-what-each-did-and-why-none-is-adopted)
can stand on its own. We measured the ladder sweep first. We turned it
off before measuring repairs to the feet.

At ticks 60,000 and 100,000, Gate O starts at the bottom of each finished
ground ladder where somebody can stand. It follows the walker's actual
steps and climbs and checks the way back. A floor counts once per look
when the same spot on its boards can be reached in both directions.
Bridges can carry the walk but do not count as extra floors. A swim, a
drop, a rope or a hook cannot complete a trip. We include all finished
floors in the denominator, even a lone cane bed waiting for a crop.

The original survey reported 69% under earlier rules. In the 72 winter
snapshots of the 36 version 32 villages, this round-trip check found 123
of 258 floors accessible (47.7%). The same villages finished with air
under a foot on 14 of 218 decks. All 14 gaps were under side rungs above
sand. The separate early start on seed 3 ended with five, four and three
empty rows under the three columns of the same ladder.

### What the separate trials caught

The first full run with only the sweep passed the one-screen checks on
lives and stalls. In wide seed 3, six villagers drowned in one flooded
gallery. A swimmer looking for air could see past a dry ladder in the
shaft. The first run with only the repairs left air under just one of
220 decks, but there was a fatal fall, two deaths from hunger against
one in the controls, and seven people stuck on towers. We rejected both
builds and replayed the failures.

One builder kept taking the same short ladder down to boards still too
high above the work. Others tried to descend a ladder whose side rails
went farther down the bank than its middle. Builders now take the route
across the boards or walk off the foot. A newcomer landed on a falling
flake as high as an upstairs room and fell to her death. The game now
checks what holds up a loose surface before putting someone there. A
walker considering a hook climb also checks where a failed parachute
could drift, including the space underneath the next deck.

In a later trial with only the sweep, Kevin died at tick 64,724 in
taught `chaos` on seed 6. He had aimed a rope swing at a snowflake
falling across a valley. Walkers now look for support under the far
bank. Even a solid ledge can be narrow enough to overshoot. If the
landing beyond it would be fatal, the walker keeps hold of the rope
and lets himself down. A rung can delay the end of a leap, and a
failed chute can carry a walker past a lower shelf. The check allows
for both. Gate M checks all three presets for fatal falls.

The swimmers can follow a clear route to a dry flight, dive under a
flooded lintel or find the bank where the water gets shallow under a
bridge. Meltwater on a washing line can cover a builder's head while
both boots are dry. A walker short of air there can step into a dry
doorway. Two villagers spent over 2,400 ticks each paddling across a
flooded lift opening. The route now takes the ladder from beside the
opening. These changes leave the breath and fall limits alone.

Two cases in the combined trial were easy to miss in a count of the
floors. On seed 7 with one extra draw, Ingrid repeatedly climbed to
a kitchen garden and the berry was gone by the time she arrived.
The garden already checked for another picker on the way. The ordinary
food search now also leaves a garden berry for someone going hungry
on the climb. The claim ends with the task.

On early seed 5 a bridge was ready at thaw, but the village waited
34 looks for a planner. If nobody else is free, a warm, fed neighbour
can now leave a snowball fight between throws to start the bridge.
In that trial a wet leaf over a field cost Sir Gunther his last breath
at tick 115,267. The same step to air used under the washing now works
in wet leaves. Replaying from 114,000 he was breathing freely at 115,075.

In wide seed 7, a ground plot at the other end of the valley held up
work through the thaw. A group of three near an existing cane bed can
start an upstairs home after the distant plot has stood idle for two
looks. The village must be fed, the two plots must be outside each
other's hiring ranges and there can still be at most two open decks.
The same movement and building rules apply throughout the comparison.

### What the village maintains

Every 300 ticks the village can clear settled snow from a finished
ladder, the four rows over its head and the two boards on each side.
A cane bed on its own waits until a pole is ready. A joined street
or a higher floor needs the way kept clear even before the harvest.

Every 600 ticks a fed village between deck jobs can open one repair.
It follows each rail and each half of a post down through one to six
empty rows to a dry, firm bank. A single row gets 1,200 ticks after
building to settle. If the only cane bed is idle, that shallow repair
can also wait for spring. A field, a reserved approach, water or
unsupported sand can prevent a repair. In the erosion test a builder
spends three units of wood on six braces and leaves the crop under the
other half of the post alone. Two posts meeting in the same column
now claim each brace once, including in an older saved village.

We also tested the loss of a bank directly in a saved wide seed 3.
At tick 100,199 we removed the unclaimed sand in columns 1,000 through
1,007 and rows 139 through 142 underneath a finished post. Both copies
started with the same four-row gap. With repairs enabled the village
ordered eight braces for four units of wood at tick 100,200. The last
brace went in at 102,502 and the deck was finished again at 102,503.
At 112,000 both halves of the post still reached the bank. With repairs
disabled one half still hung four rows clear. This deliberate cut is
separate from the hands-off runs.

### Measuring one rule at a time

We ran the same version 36 game four times. Each comparison paired
60 SKYWARD villages with 60 controls. Only the two maintenance switches
changed. To reproduce the comparisons, run these commands in order.

```sh
node harness/skyward.js --full --jobs 12 --maintenance none
node harness/skyward.js --full --jobs 12 --maintenance snow
node harness/skyward.js --full --jobs 12 --maintenance feet
node harness/skyward.js --full --jobs 12
```

The harness reports every gate each time. The first three commands
returned a nonzero exit code. The last column shows every missed gate,
including those outside the adoption criteria for each rule.
The counts cover the 36 one-screen villages with SKYWARD on, except
for the most drownings in any one of the 60 enabled villages.
Deaths exclude old age. Winter access counts round
trips across both looks. Gaps count finished decks at tick 120,000,
once per deck even if more than one foot is over air.

| Maintenance | Winter access | Decks over air | Froze | Starved | Deaths | Stalls | Most drowned | Gates missed |
|---|---|---|---|---|---|---|---|---|
| Neither | 123/256 (48.0%) | 15/223 (6.7%) | 15 | 1 | 21 | 8 | 2 | H, O |
| Snow only | 246/258 (95.3%) | 12/213 (5.6%) | 15 | 1 | 22 | 8 | 2 | H, K |
| Feet only | 122/257 (47.5%) | 2/218 (0.9%) | 23 | 1 | 32 | 7 | 2 | K, O |
| Both | 246/264 (93.2%) | 1/224 (0.4%) | 13 | 1 | 18 | 7 | 2 | None |

With SKYWARD off, 23 froze, one starved and 34 died of causes other
than old age. There were eight stalls and air under 7 of 20 decks.
The [adoption criteria](ambitious-platforms-plan.md#8-milestones)
require each rule on its own to pass the survival and stall checks
(D and F). Both did. No one died in a fall or got stuck on a tower
in either one-screen trial.

The sweep alone also passed O, above 90% winter access. With repairs
disabled, early seed 3 and wide seed 5 still had a foot at least four
rows above ground. Repairs alone passed H, below 5% over air and
with no other audit findings. They also passed P, at most three drownings
per village. In both separate trials the wide valleys missed K.
Only seed 3 reached a second floor by tick 120,000 with just the
sweep. Seeds 3 and 5 made it with just the repairs. Three must make it.

We replayed both villages with gaps in the repair-only trial. On
seed 5, one rail was over water and the next was over sand. The
villagers were hungry and another deck was under construction. In
an extension beyond the scored run the water receded and the village
opened the repair at 127,200. The ladder reached the bank at 127,501.
On seed 9 with two extra draws, extending the post in column 136
would have put a brace inside the space reserved for a tunnel.

### With both rules

All 15 gates passed. Across the four comparisons all 480 runs
finished, totalling 60,160,000 ticks. The final state of each of the
60 controls matched across all four comparisons and the version 32 run.

The one-screen villages had a round trip on 246 of 264 winter floors
(93.2%). One of 224 finished decks (0.4%) had a foot over air, the
one-row gap beside the tunnel. The seven stalls were all away from
towers. Nobody died in a fall or drowned. Thirteen froze and 18 died
of causes other than old age, compared with 23 and 34 in the controls.

The one-screen starvation deaths were the same in all four comparisons.
With SKYWARD on, Trudy died at tick 88,218 on seed 12 with two extra
draws. Of her last 100 samples, 68 were fishing, 26 walking and six
idle. With it off, Kevin died at tick 102,414 on seed 7 with two extra
draws. He spent 43 samples walking, 33 fishing, 13 idle and 11 on
lookout duty. Neither spent any of those samples on a tower.

The median height was four floors. Of the 36 villages, 28 reached
three floors and 17 reached five. There were 89 occupied homes upstairs,
with at least two in 24 villages. Twelve villages made 643 complete
walks across a bridge. Both early starts reached four floors. Seeds
3 and 5 finished seven and eight decks respectively.
Five villagers froze in early seed 5 against three in its control,
right at the limit for that village.

The wide valleys met K. The second floor came late on seed 11, which
still had no occupied upstairs home at tick 200,000. Across these four
valleys seven people froze, against 14 in the controls. Nobody starved,
drowned or died in a fall in the four SKYWARD runs.

| Wide seed | First deck | Second floor | Final decks | Floors | Occupied sky homes |
|---|---|---|---|---|---|
| 3 | 48,085 | 53,340 | 9 | 5 | 4 |
| 5 | 57,516 | 109,399 | 5 | 4 | 2 |
| 7 | 54,349 | 112,487 | 8 | 2 | 2 |
| 11 | 68,310 | 196,062 | 2 | 2 | 0 |

Across the 36 one-screen pairs, worker CPU time rose from 3,224
seconds to 3,447 (+6.9%) and elapsed time from 2,915 to 3,111 (+6.7%).
Both were within the 15% budget.

Across all 60 enabled villages, nobody died in a fall or got stuck
on a tower. Four drowned in the presets, with at most two in any one
village. Of 307 finished decks, two had a single row of air under a
foot. Extending those feet would have put a brace inside the tunnel's
reserved space on seed 9 and a rung inside a spoil heap's on taught
`chaos` seed 1. No foot hung four or more rows above ground.
