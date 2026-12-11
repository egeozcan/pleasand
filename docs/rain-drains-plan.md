# Rain, snow and village drains

## What happens in the valley

A shower crosses the valley after a clear opening. In summer, drops land on roofs, run downhill and water wheat. In winter, flakes settle into drifts that peasants can use for snowballs. Warmth turns them back into water. The existing five-minute seasons set the rhythm. Short showers and longer clear spells leave room for village life. The sky, the season indicator and a remark from someone under the cloud make the change visible.

A peasant who knows about buckets and landscaping can do something about a puddle outside a home. They find safe footing, dig directly beneath standing fresh water and fit a timber grate over a shallow lined sump. The site goes through the ordinary blueprint, work and payment system. A puddle on unsuitable ground still gets the usual bucket treatment. Existing ponds, crops, homes and works keep their ground.

Between showers, liquid water can evaporate at any temperature. Warm surfaces dry faster than cold ones under the same conditions. Cold brine evaporates while it remains liquid and leaves its salt behind. Ventilation gives moisture a path to the atmosphere. A small sealed headspace saturates before a whole cell of liquid can leave. Evaporating water cools its surroundings, and the next shower can return that moisture as rain or snow. Boiling still produces steam that can pressurize a vessel.

The slats carry feet and let water into the space below. A duck can cross them. Each drop keeps its heat, and the waterline shows how much room is left. The first catch makes village news. Sand over the slats, ice in the intake or a full sump stops the flow. A worker can dip a bucket through the slats to water wheat or fight a fire. The player can cut a downhill outfall and watch the stored water go.

## Acceptance

- Check a moving summer shower and a winter flurry in a generated valley. Measure precipitation against valley width and test roofs, thirsty crops, thaw, pause, speed, camera independence, save/load and replay.
- Use a generated village with bucket and landscaping knowledge. Give it a small outdoor puddle if the terrain needs one. Watch a worker choose the site, pay for it, complete it and catch water through the normal simulation.
- Use both simulation engines to check the intake, capacity, blocked outlets and conservation. Check living peasants and ducks on the cover, and retain the original painted DRAIN's behavior.
- Compare cold and warm liquid exposed to the same air. Cover a basin, open a side vent, and compare it with a sealed one. Check salt, cooling, saving the atmospheric moisture and returning it as precipitation.
- Run the repository release checks. Review the diff against the design and repository standards, fix issues and repeat.

## Design review

| Version | Fun | Consistency | Immersion |
|---|---:|---:|---:|
| Initial | 8.2 | 8.7 | 9.0 |
| Revised | 9.0 | 9.1 | 9.2 |
| Revised with fair-weather evaporation | 8.9 | 9.2 | 9.1 |

The first review identified an uphill grate that could stand beside a puddle without ever catching it. The revision locates the intake under the puddle and requires a generated-village playtest of the complete job.

## Playtest

In the one-screen seed-38 valley, the villagers began with bucket and landscaping knowledge and eight boards each. Summer rain supplied the puddle on unpainted ground. At tick 4,350, the completed drain held nine cells. Loading that village in the browser showed a full sump with water slowly evaporating through the slats.

In equal-sized open basins over 1,024 ticks, the same exposure removed 19 fresh-water cells at 5°C, 33 at 20°C and 157 at 75°C. Brine at −10°C lost 12 cells of water and left 12 of salt. Opening a side vent let a covered basin dry. Sealing the vent stopped the loss.
