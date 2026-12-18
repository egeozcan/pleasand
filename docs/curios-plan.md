# Curios

Nine new materials, the reactions between them, and what they do to the villagers. Six of them are brushes:
SOAP, MUD, QUICKSILVER, SPRINGMOSS, GLOWCAP and PUFFBALL. Three are earned: FOAM, FUMES and SPORES. The rules are
in `curios.ts`, with one-line hooks in `world.ts`, `heat.ts`, `peasants.ts`, `paths.ts`, `game.ts`, `cursor.ts`,
`hand.ts` and `build.ts`. The Rust step mirrors every rule it plays (`wasm/src/lib.rs`).

## What the player meets

| Brush | Flyout | Hint |
| --- | --- | --- |
| SOAP | POWDERS | sprinkle them on WATER and it froths up into FOAM. slippery underfoot. ASH sprinkled into hot OIL makes more. |
| MUD | POWDERS | drop it on a fire: out. put a TORCH to it: sand, and steam. paint it across a road and watch the boots. |
| QUICKSILVER | FLUIDS | so heavy the peasants walk on it. it drinks GOLD: torch the pool and the gold comes back. the fumes make heads swim. |
| SPRINGMOSS | PLANTS | throw a peasant at it. boing. water spreads it, salt and fumes kill it. |
| GLOWCAP | PLANTS | glows in the dark: paint it in a cave or under a roof. creeps over damp wood and mud. peckish villagers snack on it, and glow. |
| PUFFBALL | PLANTS | step on it, or drop sand on it: a puff of giggle spores. spores near a flame go up in a flash. |

Each new brush goes at the end of its group, so old recordings keep their rows. Hovering over FOAM, FUMES and
SPORES explains them, and the eyedropper picks up SOAP, QUICKSILVER and PUFFBALL from them.

## Reactions

| Material | With | Result |
| --- | --- | --- |
| SOAP | fresh water | Lathers it into foam, six times, then becomes foam itself. Brine does not lather. |
| SOAP | ash in oil at 60 °C or hotter | Ash sinking through the oil becomes soap. This is the one change to an existing material, behind `CURIOS`. |
| SOAP, MUD | acid | Eaten like sand. |
| FOAM | fire | Put out in the fire step, on the die that step already rolls. |
| FOAM | ember | Becomes ash on the beat. |
| FOAM | liquids | Floats up through any of them. |
| FOAM | time | Pops: three times in four it vanishes, the fourth time it leaves a drop of water. |
| FOAM | temperature | Boils at 100 and freezes to snow at 0, on water's heat books. |
| MUD | fire | Put out, the same way foam puts it out. |
| MUD | temperature | Dries at 100 with water's latent heat, leaving sand at about 100 °C and a puff of steam. |
| MUD | water | Sinks. Slides down a heap only one time in six. |
| QUICKSILVER | gold | Gold touching it dissolves into amalgam, which flows. |
| QUICKSILVER | 357 °C | Plain quicksilver boils to fumes; amalgam leaves its gold behind. |
| QUICKSILVER | other materials | Sinks under every fluid liquid. Grains rest on it. Conducts lightning. A cloner copies it. |
| FUMES | cool surfaces, the top of the sky | Below 60 °C, touching anything, or at the top of the sky, they condense back into the same number of quicksilver drops; out in the open they rain back down. |
| FUMES | plants, moss, mushrooms | Wither them. |
| SPRINGMOSS, GLOWCAP | water or mud | Spread along wet ground. Glowcaps also need a roof. Each is capped per patch, and keeps clear of sites, doors and people. |
| SPRINGMOSS, GLOWCAP, PUFFBALL | salt, brine, fumes | Turn to ash. |
| PUFFBALL | trodden on, squashed by a grain, 60 °C | Bursts into a puff of spores. |
| SPORES | flame | Flash, clean, through the whole cloud. |
| SPORES | damp mud, wood, ash or turf | Settle into a new puffball, never within six cells of another. |

### Chains

The tests in `test/curios.js` play each of these chains in both engines:

1. **Soap from a fire.** Plants burn to ash. Ash sprinkled into hot oil becomes soap. Water poured into the pot
   froths the soap up into foam, which rises through the oil.
2. **Dust flash.** A grain bursts a puffball. The spores reach a torch and flash, which sets off gunpowder.
3. **Gold refining.** Quicksilver drinks a gold seam. A torch gives the gold back, and the fumes drip back down as
   the same number of quicksilver drops.
4. **Life cycle.** Spores settle on damp mud into new puffballs.

## Villagers

| Effect | Kind | What shows | CURSOR |
| --- | --- | --- | --- |
| Squeaky clean, in foam | good | Bubbles. Honey, mud, acid, a sting and fire are all cleared. | CLEAN |
| Safe landing on springmoss | good | They bounce, each time lower. A throw that kills on stone leaves them unhurt here. | BOUNCED |
| A glowcap snack | good, odd | They glow for a minute, and the cold bites half as hard. | GLOW |
| Soapy slip | bad | They go down on their back, as on ice. Soap has its own news and none of the ice's tale or ideas. | SOAPED |
| Muddy boots | bad | Brown boots, three fifths of their pace for 8 s. Water or foam washes them. | BOOTS |
| Woozy, from fumes | bad, odd | Green skin. They sway, walk at 70%, and stop now and then. | WOOZY |
| The giggles, from spores | odd | They stand and shake for 3 to 5 s, then cannot catch it again for 20 s. | GIGGLES |
| Walking on quicksilver | odd | They stand on the surface of a pool lying on firm ground. One dropped in bobs up without swimming. A throw at it, or a fall into a held pool four or more deep, does them no harm, as deep water would. Under a roof too low to stand on it, as in a flooded mine gallery, it is water to them: they wade along the bottom or swim. | AFLOAT |

The first of each makes village news. Urgent work goes on through the giggles and the woozy spells, only slower.
None of the effects can kill. The one way to die in a curio is the old one: shut under a lid in a pool of
quicksilver with nowhere to come up, they drown as they would in water.

## How it is built

**Ids and saves.** The new ids run from 73 to 81, and `NMAT` is now 82. The Rust ABI and `SIM_ABI` are 11, and
`SAVE_VERSION` is 5.

**Movement.** Every new material moves along a path both engines already share, so none of them goes through
`js_turn`:

- Soap, foam and mud are powders, with `REST_KIND` 1.
- Quicksilver is a generic liquid, with `REST_KIND` 2. It is LIQUID but not FLUID, like wet concrete.
- Fumes and spores use the gas step. Fumes never ignite.

The springmoss, glowcaps and puffballs are STILL. They grow on the meadow's 15-tick beat, which runs in JS after the
step in either engine. The beat lists the curios first and then visits that list, so nothing made during a beat
gets a turn in the same beat.

**Heat books.** Every conversion closes the books:

- Mud: its stored heat (`HEAT_HS`) is set so that, once the steam has taken its share, the sand is left at 100 °C.
  With no room for the steam, it seeps out through the sand and takes its share with it.
- Quicksilver and fumes have the same heat capacity, so boiling and condensing neither gain nor lose heat.
- Amalgam leaves its gold at about 490 °C.
- Foam is water's family.

**Drawing.** Quicksilver has a 7th deep-liquid slot. Two drawing branches are mirrored in `game.ts`, Rust
`sim_draw` and `hand.ts`: amalgam is drawn gold-tinted, and glowcaps light the glow pass.

**Replay.** `CURIOS` gates the ash rule, the beat and the peasant hooks. Rust learns it through the `flags`
argument of `sim_sand`. Harness scenario version 21 turns it on.

**Peasants.**

- Glowcaps and puffballs are soft and walked through, like flowers.
- A quicksilver pool holds a peasant only with their feet out of it. `pFootOut` drives this in `pGround`, both
  paths of `pFoot`, and `navFootQ`: a quicksilver cell holds whatever stands in it except quicksilver, so a soft
  cell (a flower, a glowcap) over a quicksilver film stands like grass over sand rather than looping the bob-up.
- It holds them only as a pool lying on something firm (`pQsHeld`). Drops caught in a bush, or hanging in the air,
  hold nobody. This came out of the curios soak: rain from fumes caught in a tree had lifted villagers into the
  leaves. A soft cell beside the pool unholds it too.
- Acid eating mud or foam, and a builder digging them out, settle the books with `heatVanish`, so the water they
  carry leaves no hot air behind.
- Villagers bob up only where they have room to stand on top of the pool, both where they are and one step ahead.
  Walking on the pool into a roof too low to stand under, they step down into it (`curiosDuck`, beside the old
  duck under a lintel in `pStepX`). They go to the bottom if they can stand there, and otherwise as high as they fit.
  Under the roof the pool is water to them.
- The bridge trigger in `pStepX` ignores quicksilver.
- Builders dig through soap, mud and the growing things, put boards through foam, fumes and spores, and shove
  quicksilver aside.

## Evidence

- **Tests.** `test/curios.js` has 37 tests:
  - Each material scene runs in both engines, and the two must match cell for cell and die for die.
  - Each hint is set up through the picker with the real brushes, within 1800 ticks.
  - There are villager tests, a test that the fast and slow footing paths agree, and a building-site test.
  - Regression tests cover fumes in open air raining back, a long fall onto quicksilver, a soft cell over a
    quicksilver film, acid on mud and foam leaving cool air, mud dug out by a builder, quicksilver flooding a mine gallery under a
    shaft, a blast in mud or foam, a villager dropped from the hand deep in quicksilver, and a long fall onto a
    film of it.
- **Full suite.** It passes, including every WebAssembly test and the old recordings.
- **Soak.** The new `--preset curios` strews every curio along the road and adds an oil fire with ash falling into
  it. Seeds 1 to 20, 18,000 ticks each: no deaths, and nobody stuck but on seed 17 (see Known limits). In those villages the giggles, glowing,
  muddy boots, slipping and walking on quicksilver all happened without being staged.
- **Performance.**
  - `harness/bench.js --ab` against `99dfff0` gives B/A 0.999 for the median and 0.993 for p95, with identical
    world hashes.
  - In a stress scene of 1,000 mud, 500 foam and 1,000 quicksilver cells, a tick takes 1.08 times as long as the
    same scene in like ids (PIP, ash and honey). Like PIP, the new ids miss Rust's 64-bit word masks.

## Known limits

- Fumes are made at 357 °C and cool slowly. A villager who walks into them while they are still hot catches fire,
  the old rule for any hot gas, steam and smoke included.
- The harness `hash()` does not cover the villagers' curio timers (boots, glow, giggles, woozy). Replays still match,
  and a drift would show once it moved somebody.
- Mud that dries with no room for its steam lets the steam out through the sand anyway, and the steam's heat goes
  with it, as `heatVanish` takes the heat of anything that leaves. The inside of a mud heap dried by a torch cools that
  way, as evaporation would cool it.

- Curios soak seed 17 flags a builder treading water for 2,400 ticks at the top of a flooded mine ladder, 35 cells
  from any curio. The same wait happens with the curio rules switched off at that tick, and the builder gives up
  and moves on at tick 14,000; it is the old flooded-shaft wait, not a curio.

- A splash that flings amalgam as a loose grain loses its gold. A flung grain has no aux byte.
- A woodpile smothered by foam or mud stops flaming, but the embers inside it smoulder on.
- Villagers never seek these materials out on purpose. A glowcap is eaten only when it is within reach.

## Plan reviews

The plan went through four independent evaluations against four criteria: delight, reaction web, peasant
interactions and integrity. Each finding is fixed in the plan above. They included:

- drift between the JS and WebAssembly engines from playing quicksilver through JS;
- a moss bounce that gained height;
- quicksilver footing that held peasants at any depth;
- fumes hot enough to set breathers alight (they still can, as hot steam and smoke can; see Known limits);
- mud that dried before it could smother a fire;
- builders stuck on new cells;
- heat books that did not close.

Scores held at 6 to 8 out of 10. The owner then released the plan gate, and the numbers were settled in code and
tests instead.
