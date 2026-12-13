# The long scarf and the life ring

*“I was saving that for my neck.”*

These tricks belong to everyone from the first minute, like jumping and the ninja rope. Try a deep, open pool level with a flat bank. Put a peasant on the bank, then put another well under water, about twenty cells out. Watch for a striped ring flying out and coming back with a passenger. Now set the neighbour's hat alight. The rescue can go the other way.

## Fun to watch

At 60 ticks per second give the cast a wind-up, about a third of a second of flight and a conspicuous splash. A bright vermilion and white hoop big enough to see around a five-pixel figure spins out on a gold line, settles around the swimmer and bobs against a wake. The neighbour leans back, then reaches forward to pull again. Each pull makes the swimmer surge shoreward. Finish with a fan of spray and a raised hand. Deep blue stripes and falling beads on the scarf read differently from the hoop. A scarf flick unfurls from the hand, wraps the burning hat in blue and disappears in a white hiss. At the fire the cloth stretches out, steams and turns into a fluttering golden scarf. Match the little bodies' poses and existing splash and hiss sounds to those beats. Keep banter short, name the pair on a successful rescue in a keyed feed line that takes the player there. No new controls. Show the action and remaining scarf time in the existing inspector, keeping air and danger visible.

## Skills for both elements

* Chest and boots immersed together in actual cool fresh or salt water wet a scarf for about 12 seconds after leaving. This is damp clothing, like sticky boots, with no bucket, grid transfer or source of free water. Decorative droplets and steam cannot wet, ignite or irrigate anything. Rain on a hat, oil, acid, honey and scalding water do not qualify.
* One wet scarf can smother one burning person. A wet peasant who catches fire snaps it around their own head after a brief flail. A free neighbour can flick theirs over a burning friend within about 16 cells, even while the friend runs or rolls. Check reach and a clear line again when the cloth lands. Spend it once on a successful smother, clear the actual personal fire and rolling/escape state, and leave the world burning. No immunity to flames underfoot, lava, heat or a second mishap. Water contact, buckets and ordinary rolling still work, and can win the race.
* A wet walker with free hands pauses to toast the scarf at a safe, visible live flame or ember within eight cells. Let them spot one a few steps farther down a clear, level, dry bank and walk to a safe stand. About one second of continuous warmth turns it gold. It halves subsequent cold gain for about twenty seconds, even after walking away. A new dunk takes that away. Interrupt the toast if the fire goes out, heat is blocked, the ground changes or more pressing work calls. Do not spend or ignite fuel, dry through walls or replace winter shelter. Give the player a dependable way to try this with a torch's real flames or a log fire.
* A lone swimmer running short of air kicks hard in bursts with a stream of bubbles, using the existing collision and air-seeking rules. A rope gives an even faster ascent and a ride to shore. Neither gives free breath. A sealed pool is still deadly.

## Village teamwork

A deep dunk (roughly half a second out of air), a protracted swim without work, or a plunge to put out a personal fire calls for help. Short routine crossings stay quiet. A nearby available neighbour on safe, firm ground within roughly one rope length casts across clear air and water towards the struggling swimmer. They plant their feet for the cast and the pull. Keep one helper per swimmer and one rescue per helper. Give urgent scarf rescues priority over drying. Free walkers and those at leisure can help. Leave cargo, building work, urgent hunger, the bucket brigade, winter shelter, sleep, hurt and panic alone. Never drag a helper into the pond.

Check both people and the line continuously, including during flight. Pull up first when submerged and tow in strokes at the surface. Use the swimmer's ordinary vertical collision and horizontal stepping, including the final scramble up the bank. Let go on safety, a blocked or dangerous route, loss of water or footing, an interruption such as the hand, too little progress or a short absolute limit. Resume the normal swim immediately on failure. Cool down failed or repeated attempts. A successful cast must get a real swimmer back to a walkable bank in the open-pool example. A steep lip can still foil it. Never teleport either participant or announce a rescue on a failed throw.

## Reactive sandbox

Use a small script listed in index.html, with hooks in the existing peasant tick, movement, heat, drawing and inspector. Only scan nearby candidates at intervals when somebody needs help. Check the actual cells for barriers and hazards, including glass, ice, hot ground and drains, at each step. No global grid searches, new material, physics fork or render-time dice. Store just the necessary optional numbers, ids and plain state with the villagers. Old saves start without scarves. Version harness scenarios so previous recordings keep their rules.

## Proof before shipping

1. Inspect successive rendered frames of the throw, taut line, wake, scarf snap and drying at game scale. Time each beat at normal speed. Verify poses and pixels, and that drawing leaves simulation state alone. Document a short brush recipe and play it through.
2. Use real simulation ticks for the pool and a bank fire. Compare a lone swimmer, a pair and competing helpers. Verify faster surfacing and dry land, wet self and friend saves, range, one use, re-ignition, ordinary water and bucket precedence, cold protection and expiry. Check other liquids, water accounting, hunger and busy villagers.
3. Interrupt with a wall, a drain, removal of water or fire, grabbing a participant, or cutting the bank. Check timeouts, an enclosed swimmer, release and recovery. Replay saves taken during a cast, a pull and a scarf action through identical outcomes and hashes. Exercise narrow and wide valleys and previous scenarios.
4. Run sh scripts/verify.sh for checked and release WebAssembly tests, the harness, typechecking, production build and browser smoke checks. Review the full diff independently before publication.
