# Honey rain

Pour a pool of pink FIZZ under a short shelf. A pinch of SALT sends a white ripple down the pool, up in a shower and back as ordinary water. Try it again with HONEY. This time the heavy gold drops go **up**, collect against the shelf and drip off the far side. Put someone underneath.

## Two brushes in Fluids

* **Honey** falls in amber ropes. It sinks through brine, water and oil. A cold spoonful heaps up, a warm one runs down a slope. Heat controls sideways flow, from a reluctant crawl near freezing to a broad pour by 60°C. At 200°C it burns. A peckish passerby on firm ground takes one ordinary, cool drop from their boots, gains one bite of food and says so. No eating while submerged, fleeing or on fire. No seeking food in vats. Limit bites to one per coating, with a cooldown.
* **Fizz** floats on water, under oil. A still pool shows moving pinpricks of light. A grain of salt, brine, ordinary honey or a sticky boot touching still fizz sets off a bright travelling ripple. Give it a few ticks per cell so the player can watch where it goes. Fizz carries the heat and shade of water. Freezing or boiling spends it into ordinary ice, snow or steam. Only the resulting water is available to the bucket brigade.

## Follow one drop

1. A triggered drop flashes white and holds its place briefly. It primes its four immediate still fizz neighbours **before** lifting anything. The wave can turn a corner, take a fork or stop at a glass partition. The pinch of salt can still dissolve into the returning water. No wave jumps across air.
2. As it springs up, a drop touching unlifted honey gives its one lift to one gold drop instead and turns to fresh water on the spot. With no honey to carry, the fizz rises itself and turns to fresh water at the end of the ride. The shower falls under ordinary gravity. Every lift leaves exactly one water cell and every honey cell survives it. Another drop cannot claim honey still on the ride.
3. Aim for roughly half a second of climbing and a short pause at the top. Pale gold marks riding honey. The spray can displace water and oil. Where blocked, slide under a short ceiling towards an opening one cell at a time. Never cut corners through solids. A blocked lift also runs out. Even a sealed jar settles. After the pause the gold turns amber again and can prime a second pool. Each ride consumes another fizz. No new cells.
4. **Build a relay.** A thin upright divider splits a trough in two. Run a low shelf from the left wall over the left pool, just above the divider's top, ending over the right pool. Drop honey into the left through an opening or put it there first. It rides up, slides out over the divider, rains into still pink fizz and goes up again. Remove the shelf and it rains back into the first pool. A short shelf, a long one and a sealed lid give different outcomes. Test the crossing and the missed crossing with a single drop.

## A story on the road

A passing villager can carry the trigger across a gap even the shelf cannot cross. Honey at the feet leaves gold boots for eight seconds even on a full peasant. Let the gold flicker near expiry. Water or brine washes it off at once. The boots carry a trace and cannot create a new honey cell. Give the villager a line for a bite, a rinse and a surprise. Show the sticky boots on inspection. On stepping in still fizz the coating is spent, the wave starts, and the first such trick makes village news. Someone with fizz bursting underfoot on firm ground makes a startled hop, with headroom, safe ordinary landing and a cooldown. Keep the boots, ripple and hop legible with speech off.

Extend the one-cell rain exception at work to shallow honey and fizz, including spray. Keep both out of WET. Deep swimming, real danger and urgent work retain their usual rules. No jumping while held, airborne, sleeping, stunned or on a ladder. A worker walking across separate one-cell puddles should coat their feet, set one off, land and finish the **same** errand. Try a rinse in between and compare. A full villager starts the trick just as well as a hungry one.

Let the valley surprise the player too. The villagers already grit ice where they slip. Put fizz beside a patch of ice and watch a worker's real salt trigger the pool, directly or via brine. A low lip can catch the rain on the other side, where roots or a bucket can use it. Test with the existing gritting job and real falling drops. No free water or special farming rule.

## Seeing and testing it

Give both brushes distinct icons, colours, desktop and touch slots, and short hints pointing to one another and to salt. Hovering identifies the slow or runny syrup, the rising drops and the front. Describe the shelf, puddle walk, salt and irrigation experiments in the README, with measured dimensions where useful.

Use material IDs 62 and 63 and the travelling cell's aux byte. Respect drains, cloners, the hand, old brush names, saves and recording replay. Preserve random draws in villages without them. Match the JS and WebAssembly steps, heat and drawing. No per-tick search across the valley for drops.

Test a cold and warm pour, density order, front propagation and exhaustion, open and sealed tanks, one-for-one honey rain and the relay, freezing, boiling and burning. Check food cost, wash, work, hop and cooldown, a mid-burst save with coated boots, both pickers, JS/WebAssembly grids, colours and random state. Play the experiments headlessly with the real brushes and villagers. Check the full repository suite and review the implementation against this plan.

## Independent design review

| Draft | Entertainment | Consistency | Creativity |
| --- | ---: | ---: | ---: |
| First | 8/10 | 7/10 | 9/10 |
| Revised | 9/10 | 9/10 | 9/10 |

The first review found that a one-cell puddle could cancel the job of the worker crossing it. The revision covers continuing the errand, the order of the ripple and the lift, fading boots and a villager setting off the shower while gritting ice. The second review singled out a fast drop sinking past its lift. The falling step now catches it even partway through a four-cell fall.

## Playtest

With the smallest brush, I drew two glass pools on pause in a 1,088-column valley. The left was six cells across, the right eleven, with three rows of fizz in each. A three-by-three dab of honey went into the left. With a short roof over it, two to five drops caught a second lift on the right in each of seeds 1 through 5. Without the roof, none crossed. A separate single-drop test at depths one through four checks both simulation engines.

In seed 7 a woodcutter crossed four cells of honey, hopped in the fizz and finished the same chopping job. With four cells of water in between, the worker still got the log and left the fizz alone. Both trips also finished the same way after saving and loading while the boots were gold and a separate pool was bursting.

For the ice test I gave a worker three salt, a known slippery spot and the usual gritting job. In seeds 1 through 6 the first burst came 33 to 37 ticks in. A short glass overhang directed some spray into a dry basin on the other side of a stone lip. The test checks a bucket can reach the fresh water there. Whether a villager chooses to grit a particular patch in an ordinary village still depends on the village and the weather.

## Implementation review

Two independent reviewers checked the simulation and played the interactions. They repeated their failing cases after the fixes and found no remaining blockers.

| What the reviewers found | What changed and how it was checked |
| --- | --- |
| In a narrow channel, brine and fizz could trade places forever. | Salt and brine also check for contact on their turns and partway through a fall. The trapped pair now pops once in both engines. |
| A hop could take a worker past a drain beside the road. | Check for danger along the ascent. A drain on either side keeps the worker on the ground while the ripple goes ahead. |
| A hard landing in the hand could recharge spent fizz. | A shattered active drop becomes water. A gentle landing keeps the clock. Both engines preserve untriggered fizz. |
| The taller Fluids menu intercepted clicks and wheel turns in old recordings. | Replay uses the recorded brushes to reconstruct the flyout, then restores today's menu. Six old recordings matched. |
| Changing the timing in the console could desynchronise the engines. | Both use fixed rise and pause durations. |

Across 12 seeds the woodcutter completed all 24 trips with and without a rinse. Keep the road puddles four cells wide and one deep for this experiment. In a sixteen-cell pool the rain sometimes piled up two deep and the walker stopped work to wade.

The full verification run passed 928 release tests, 34 checked WebAssembly tests, the heat and shortcut checks, and 36 harness self-tests. Type checking and the production build passed. The browser smoke tests covered the default renderer, WebGL with WebAssembly, Canvas 2D with JavaScript and loading a save offline.
