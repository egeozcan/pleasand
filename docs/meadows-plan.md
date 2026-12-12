# The living meadow

Give someone a blank valley and no peasants. In half a minute they should be able to grow an orchard, send a gold wave through it and race a line of fire against a living sprinkler. When they bring back the village, the very same plants should matter.

## What to try

* **Ring for breakfast.** Draw a row of honeybells and stroke breadberries over it. Either order works. Drop fresh water at one end. The first bell flashes white, then the next, one beat at a time. A ringing bell ripens nearby green berries and wakes ready bells within seven cells through clear air, fresh water or foliage. The ring spends the flower. The flower needs twelve dry seconds to recharge. Remove a link, watch the wave stop, then grow it back. A bell with room by its lip sheds a real drop of honey when it rings. Catch some in a basin or send the peasants through in their golden boots.
* **Beat the fire.** Raise a line of matchrush across a dry bank. It dries to copper, burns at low heat and makes good winter fuel. Put blue raincups across its path. Each empty cup drinks a single touching fresh drop, turns bright blue and holds it through a dry spell. Near a spark or a hot neighbour, a full cup bursts into the water it stored. The splash wets nearby dry rushes. A new cup can grow from the surviving foot. An empty row burns through. Flood the row, leave gaps or freeze it and see where the line holds. Divert the spill into honeybells for a second act.
* **The thorn walk.** Maroon briar turns a shortcut into a painful one. Touching a thorn leaves a villager limping and losing extra food for a short time. There is a flinch, a complaint, a visible mark, and recovery time on CURSOR. No stacked damage every tick. Lay down the pale starred balm on the far side. A stung peasant can walk to it, pluck one bloom and recover, with brief protection on the walk back. The same balm soothes lingering acid burns. Water the path to get a new bloom. Pull up the roots or salt the patch to clear a way for good.

## The plants and the people

PLANTS opens from the main picker and ALL BRUSHES on touch. Keep PLANT (5) and SEED, add seven named brushes with pixel icons, useful one-line hints, live stage and use in the readout, eyedropper and replay by name. Keep the existing TURF and WOOD access. Distinct silhouettes and bright tips identify plants before the player learns their names. Each dab looks for open ground inside its radius. Plant one start under the pointer first, then work outwards along the bank, leaving soil and buildings alone. A stroke through empty sky makes cuttings that wither. Put a few safe wild patches on open ground in new valleys. Show the bell trick in a tip.

* **Breadberry** makes a low branching bush with red fruit. Hungry peasants pick a ripe berry for more than a mouthful of wheat. They leave the stem. It fruits again slowly, faster when watered or rung. Leave a fruit for about fifteen seconds and it drops one crimson pip over the side of the bush. Follow it downhill like a seed. On wet open soil it founds another bush, at least three columns from the next nearby meadow root. A bite costs that future bush. Dry ground, a wall or a briar runner can spoil a landing. Bare stems and the other six plants stay off the menu.
* **Balm** carries a white cross of petals on a short blue-green stem. A flower is one dose. Severe hunger, fire, drowning, winter shelter and emergency work stay urgent. Let mild ailments pass if the flower is out of reach.
* **Briar** creeps sideways along damp ground in a low sawtooth hedge. It has a strict limit on runners. Each tip must root and may be cut back. Thorns carry a cost even without a peasant by crowding the edge where a berry would take root.
* **Matchrush** grows a tall copper match head, greens again when wet and dries in air. A cold peasant with no shelter, shared fire or fuel can cut a dry sheaf for three sticks, then actually stack and light them with the existing winter routine. Pay with three grown stalk cells. The resulting kindling is only good for a fire. No tradable logs or surplus in a pocket, and no refund after stacking.
* **Framecane** climbs straight up in jointed green and ivory poles. Near fresh water it grows tall quickly. A builder short of timber cuts a grown pole down to the stump and takes boards into the ordinary building economy. No wood from a shoot. Leave water by the stump and watch it grow back.
* **Honeybell** and **raincup** grow distinct nodding gold and forked blue heads. Use changing shape, colour and brief glints to see a front travel, ripe fruit appear, or a full cup pop. A bee-coloured chain can cross a little gap but cannot ring through masonry.

## Make the first stroke work

* Drag the default brush along a flat bank. Honeybells root every six columns, leaving room for two-cell gaps and a second breadberry stroke between them. The berry bush fits in three columns and stands below the bells. Following the same line twice is safe. Empty gaps, slopes, and existing plants can change the spacing. Keep the range forgiving. Tapping with a small brush gives exact placement. Show a green start at once and the first leaves in a second. Aim for bells by four seconds, green fruit by five, naturally ripe berries by twelve, cane ready within ten.
* Water on any part of a ready bell starts the wave. Light the head for a quarter second, then pass the pulse a single hop the next quarter second, in either direction. A wave reaches at most sixteen hops. Each head pays its one stored bloom for at most a drop of honey in adjacent air. It needs twelve dry seconds to recharge, longer than the longest trip around a loop. Standing water keeps it spent. The readout shows this, along with a hint for picking, watering or drying each plant. Try a broken chain with a single missing bell and a long unbroken chain.
* Raincups sip at the lip or stem, one blue store per cup. Give a bank a few seconds of rain, then wait for runoff to clear. A hot approach within a few cells opens the cups before the flame hits. A burst spends a head and delivers one cool drop, with a splash. The spill can put out fire or trip another bell. A row is insurance, never a promise against a torch or lava. A glass screen keeps an approaching fire from tripping the cups through it.
* At ordinary speed a thorn sting costs up to ten seconds of slower walking and extra hunger, followed by a grace period. A plucked balm cancels the cost at once and grants longer protection. Every harvest checks the living stem, the resource, the path and the peasant's reach at the moment it pays out. Losing a race for a crop, losing the plant to fire or interrupting the walk leaves no reward.

## Ground rules and checks

Use real cells, the saved shade and aux bytes and a bounded growth clock. The root and shoots occupy space. New growth never replaces another material or invades a marked plan. No floating canopy after cutting. Unsupported and overloaded plants fade into litter, frost pauses growth, salt and brine kill, and fire, acid and the hand work as expected. Keep established leaf ages, seed flight, turf and wheat rules intact. Cap height, horizontal reach, yields and pulse frequency. Choose one place to update growth in both simulation modes, with no new per-tick valley scan. Keep physics, heat and both renderers in agreement above material 63, including table lookups and fast paths. Keep older scenarios under their old world generation and picker rules.

Check a dry, a wet and a cut patch, a connected and a severed bell chain, a wall, drinking and releasing exactly one drop, dry and wet fuel, the first winter fire without trees, a built piece paid for with cane, eating, stings, relief and expiry. Check competition for the same crop, interruption, rerouting and saves mid-cycle. Exercise real strokes, touch, eyedroppers, state hints, deterministic replay, wide worlds and both engines including checked WebAssembly. Run the default two-stroke orchard and a normal pour. Verify propagation timing, a closed loop, permanent wetness, a missing link, and picked versus fallen berries. Compare the same fire on a charged and an empty bank. Interrupt the rush harvest both before and after stacking. Play a seeded valley as well as controlled gardens. Run the repository verification and production build before merging.


## Independent design review

Scores are out of ten. Each round had a separate reviewer.

| Plan | Creativity | Fun | Breadth | Consistency |
|---|---:|---:|---:|---:|
| Initial | 9.5 | 8.5 | 9.0 | 8.0 |
| Revised | 9.5 | 9.2 | 9.4 | 9.1 |

The first review asked for a reliable opening gesture, a second generation and a clear cost for each reward. The revision interleaves rows, sends out a real pip if nobody picks the fruit, and accounts for each bloom, board, stick and drop. The second review asked for both brush orders, a full winter warm-up and a check that a paid stack cannot turn back into logs. The meadow tests play those cases through.

In the valley, wild stands start grown. The opening orchard looks for high, open ground away from doors, people and tree trunks. The wilderness has cane and cups in hollows, rushes and briars on high ground, and little orchards. This leaves clear ground for ladders and winter fires.
