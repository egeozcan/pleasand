# Visiting traders

A peddler rolls in from one edge of the valley about a minute into play. The cart takes the road that brings it closest to a potential customer. Its wheels can follow slopes and cross planks, and a deep pond or a wall can leave it doing business on the bank. Players can change that road with the brushes.

The striped awning goes up at the stop. Each cart carries salt fish, boards, coal and glass in different quantities. Peasants walk to it to buy provisions or meet a building or furnace need. A woodcutter can barter for a travel ration even before getting hungry. The peasant turns toward the trader and pauses for the handoff. The news names the buyer and gives both quantities. The cart, its marker on the valley strip and its inspector let the player find out what is happening.

Each bundle costs a quarter gold. A log, four boards, four salt or eight stone also buys one bundle. Lumber cannot buy lumber. A peasant only pays for whole bundles they want, that fit in their pockets and that the cart can supply. Payment goes onto the cart at arm’s reach. Project cargo stays with its carrier. Village emergencies take priority.

When business is over, the awning comes down and the trader heads for an edge. A broken road can send the cart to the other edge. If both ways stay blocked for fifteen seconds, the trader disappears. Visitors survive hazards, count separately from villagers and leave with their takings. Visit timing, stock and blocked time follow simulation ticks and survive saving and loading.

Acceptance includes real trades by the second visit in at least two of three untouched starting valleys. Exercise both widths, exchange rates, interrupted handoffs, cart stock, hazards, both exits, blocked-road recovery, timeout and save continuity.

## What shall I bring next time?

* **At the awning.** A villager who wants something but cannot buy it can walk up once per visit and ask the price. A paying customer gets first call on the invitation. Both meetings use the same counter, walk, face-to-face pause and safety checks. A price enquiry costs nothing. At a sale or enquiry the villager names something to bring next time, chosen from real uses for boards, furnace supplies and a travelling ration. The receipt or remark and the villager's card tell the player what happened.
* **Between visits.** Someone who met the peddler puts aside one bundle of payment from their own loose stock. Prefer a quarter gold, then barter at the ordinary rates. Leave working supplies in hand, including three logs for winter fires in winter. Leave entrusted stone and timber alone. A villager with empty pockets can make an ordinary nearby woodcutting trip in spare time to earn barter for fish. Use the existing axe, tree protections and cooldown. Keep the saved bundle separate from spendable pockets so construction and crafting cannot spend it twice. The inspector shows the actual amount or the wish if still saving. A failed meeting or a missed cart leaves the bundle with its owner.
* **On the return trip.** The peddler counts requests from living villagers and swaps one bundle of the usual cargo for an extra bundle of the most requested ware, leaving every ware on sale. The cart card and opening news identify it. It goes to whoever gets there first. A returning shopper spends the saved bundle at the counter on the requested item if still useful and available. Hunger can change their mind, and other genuine needs can use the purse if the request has sold out or the village has moved on. A regular can keep a second fish for the road. Lumber still cannot buy lumber. A saved purchase gets a distinct receipt. One purchase per person per visit keeps a well-off regular from clearing the cart.
* **Prove the loop.** Exercise a penniless enquiry, actual work and saving, a return handoff, ordinary competing uses of stock, emergency interruption, affordability and stale quotes, sold-out goods, finite cargo and one-counter fairness. Round-trip a purse and a meeting through save/load, keep old recordings replayable, and play untouched seeded valleys to see which beats actually occur. Run the simulation tests, harness checks, typecheck and production build. Review the diff against the plan and resolve merge blockers.

The first time a villager ties up their payment, give them a short line and name them in the ticker. On a boards request, save gold, salt or stone. If only lumber can be earned, switch the villager's private shopping plan to a ration and say so. The peddler remembers what people actually asked for on the immediately preceding trip, even if they later change their minds at home. Old requests expire from the cart's tally after that one return. A missed visit preserves the person's savings and shopping plan.

Play seeds 7, 8 and 9 at the default 1,088-cell width through the third cart. In at least two valleys, see a named peasant save payment and spend it on a later visit. Record the observed receipts. Also check a narrow valley and use a controlled two-visit test for exact accounting and interruptions.

### Untouched valley playtest

The harness ran each valley from its seed through the third departure at normal speed.

| Width | Seed | Payment set aside | What happened at the cart |
| ---: | ---: | --- | --- |
| 1,088 | 7 | King Judy saved a log at tick 6,600 | Bought one salt fish with it at tick 22,335 on the third visit. |
| 1,088 | 8 | — | Hank bartered a loose log for one salt fish on the third visit. |
| 1,088 | 9 | Ulf saved a log at tick 16,620 | Bought one salt fish with it at tick 23,075 on the third visit. |
| 272 | 7 | Wolfgang saved eight stone at tick 14,760 | Bought one salt fish with them at tick 22,348. Five other purchases used saved logs. |
