# A bucket down the row

Watch a peasant turn a shower into the next crop. The player can leave one end of a field wet, dam a spring, cut off a bank or tip water over the slats and see the workers change their minds. This all happens with the existing bucket, landscaping, real water and weather.

* **See which wheat needs help.** A drop on one stalk no longer rules out the entire field. Count growing, unfrosted stalks with dry roots and tips outside glasshouses. Send a free, fed bucket carrier to a thirsty row before routine pond refills, mining and leisure can crowd it out. Prefer more dry stalks, breaking ties by distance. One carrier per field including puddle bailers, short rests between trips, and a village limit on routine irrigators leave hands free. Keep urgent needs, fire alarms and dousing a burning neighbour first.
* **Find a way there and back.** Seek cool fresh water within the usual local range, including through clear slats. Look for an actual safe bank the worker can reach and a way from there to the field. A tempting patch behind a wall, an evaporating puddle, a frozen intake or a bank that disappears should lead to another source or a short rest, not endless trips. Do not steal water already on the wheat, from baths or from a pond held back for fire. Check again at the scoop. Protect those exclusions across the whole dip, including neighbouring cells. Only lift as much as the useful pours require, usually three drops for six stalks. Bound the searches and retries.
* **Make one bucket go further.** In an ordinary eleven-column field there are six stalks and five gaps. Walk along it, tipping individual drops into the dry furrows beside growing stalks, favouring a gap that serves two. Allow shallow wading on this errand so the first wet furrow cannot end it. Turn and lift the bucket, show the trickle and leave real blue water between the green stalks. Use each carried cell once with its heat and shade. Recheck the ground and the wheat at each pour. No placing through walls or overwriting anything. A wet, harvested or changed row ends the job, with any unexpected surplus going through the usual physical spill. Keep the existing clear-arc throw for irregular beds without a suitable furrow and for bailing. Water helps through ordinary crop growth.
* **Save rain before you need it.** If the field is far from ready water, a village with landscaping and buckets can commission a covered rain drain on suitable ground beside it before a puddle arrives. Prefer a runoff pocket with open sky over the slats, sound earth and a reachable bank near the row. Skip exposed crests and leave the project for later if timber is scarce. Share the existing construction, timber cost, site protection, spacing, repair and three-drain limit. Reserve the final drain slot for household puddles. A field gets at most one catchment at a time, with no competing pond project for the same field. Preserve fire ponds for homes. Real rain and runoff fill the nine-cell pocket. Someone can draw it and water the row later. Fire crews can dip there too. No free water or special growth bonus.
* **Tell the story.** Hover over the field to see dry stalks and help on the way, or a short reason when a search has failed. A worker's description names the source or the row, the first successful irrigation makes village news, and the farmer has something to say when rain saved underfoot waters the wheat. Read the stored level on the slats. Keep these signals tied to actual events, with no repeating news every trip.

## Acceptance

Test partial watering, reachability and a changed source, competition, reserves, interruption by fire, exact water transfer, wet or obstructed targets, fallback and a mid-trip save. Compare a dry control with irrigated wheat. Watch a generated village choose, pay for, build, fill and use the new catchment in normal ticks with suitable starting knowledge and materials. In 5,400 ticks with farming, bucket and landscaping known, eight boards per worker and otherwise untouched terrain, require a multi-drop trip in at least two of seeds 7, 8 and 9 at each of widths 272 and 1,088, using less than 15% of combined living worker time for routine irrigation. Demonstrate at least one natural shower-to-furrow delivery in a generated valley, extending the run or searching further seeds as needed. Preserve older scenario recordings, check deterministic replay and run the repository verification script. Review the diff against the plan and project conventions, fix and repeat.

## Design review

| Plan | Fun | Consistency | Impact |
| --- | ---: | ---: | ---: |
| Initial | 8.8 | 8.3 | 8.4 |
| Revised | 9.0 | 9.2 | 9.0 |

The first review caught a waste of two drops on a six-stalk row, and a risk of using the last household drain slot. The revision pairs the stalks from one end, sizes the dip to the useful pours, and reserves boards for other work and a drain slot for homes.

## Playtest

I ran `test/sim.js` for 5,400 ticks per valley, setting `g.know.farm`, `g.know.dig` and `g.know.bucket` to `"HELEN"` and giving each peasant eight boards. The crops, terrain, weather and all job choices came from the simulation. Each pour placed one cell of water. Worker time counts every tick spent on a routine field bucket job, including trips that ended early, as a share of all living peasant ticks.

| Width | Seed | Drops placed | Most drops in one trip | Worker time |
| ---: | ---: | ---: | ---: | ---: |
| 272 | 7 | 5 | 3 | 3.62% |
| 272 | 8 | 7 | 3 | 4.97% |
| 272 | 9 | 0 | 0 | 5.15% |
| 1,088 | 7 | 6 | 2 | 4.96% |
| 1,088 | 8 | 3 | 2 | 1.84% |
| 1,088 | 9 | 2 | 1 | 2.84% |

With the same starting conditions at `a3c13c7`, only one of the six villages threw a bucket toward wheat. With irrigation, five villages placed water in furrows, 23 drops altogether. At both widths, two of three villages delivered multiple drops in a trip. These runs measure watering activity. They do not establish how much more wheat the village harvests.

In the narrow seed 9 valley, the first two workers set off from the eastern fields for the same distant bank. Neither completed a pour. The third found the row already wet by the time the shower passed. Irrigation still depends on distance, access and weather.

In narrow seed 7 the village planned a drain near Keith's field at tick 1,025, finished it at 1,634 and announced its first catch at 1,650. Brenda the Immortal drew from it and watered Phil's field at 2,060, then Keith's at 2,855. In a separate flat field, three drops left all six stalks watered from either direction. With the same growth roll of 0.005 the wet stalk grew and the dry control stayed put.

## Implementation review

Review caught water drawn through solid dividers, trips that required swimming, and one obstructed gap preventing a whole row from being watered. The final tests include sealed water, a pane level with the raised bucket, missing soil, new fire alarms and resuming a partly poured bucket. The replay check uses a version 12 recording from `a3c13c7` and the same setup with version 13 irrigation.
