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
