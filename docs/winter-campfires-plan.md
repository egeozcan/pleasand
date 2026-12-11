# A fire for the winter

A chilled peasant still looks for a roofed, safe room first. If the route fails, they look for a fire they can reach and stand beside. A wall between them and the glow keeps the warmth out. A builder striking a light nearby gives the next cold traveller a reason to wait on the far side of the stack. Once the embers catch, both can warm their hands, recover, and return to what the village needs. At the usual shelter threshold, warming hands takes about three seconds at normal speed. The shivering and frost fade as the cold meter falls.

If there is no fire to share, the peasant finds a nearby reachable clearing with room to stand back. If a patch of dry ground is only a few steps farther than a snowy one, they make the extra walk. They use the familiar campfire recipe of three or four real logs, or coal from their pocket. An empty-handed peasant chops enough wood from reachable trees. The usual restrictions on cutting homes, saplings and other people's work still apply. The cold clock keeps running through the walk and the work. On bare rock with empty pockets, winter can still kill.

At a dry hearth the existing stack catches as usual. On snow or ice the first spark can hiss out. The builder says something about the wet sticks, bends to strike again and can still get a fire going from the same stack. If water reaches the embers, the sand simulation can put them out. Someone whose fire dies while they are still cold remarks once that the fire went out and looks for warmth again. Opening a route into a house or making a dry place for a hearth gives the player a way to help.

The inspector shows the errand, from cutting firewood through warming hands. Nearby idle neighbours can still come for the company. Exposure resumes when a peasant steps away or the fire goes out. Existing panic, burning, escape and starvation behavior takes priority.

## Checks

- With a warm room reachable, choose shelter even with fuel in hand. With the room sealed, use a reachable fire or build one on a safe patch. Keep warm-up local to live flames or embers with a clear path for the heat.
- Watch a peasant obtain fuel, pay for one stack, light it and recover outdoors through ordinary simulation steps. Time the break at ordinary cold and watch two cold peasants share a fire and leave warm. Put snow beside bare ground and check the choice. In a fuel-poor valley verify exposure still matters.
- Exercise wet kindling and water dousing. Check a save taken between strikes, an interrupted builder and a changed route. Check that retries cost time without consuming the stack twice or repeatedly announcing the same mishap.
- Run the release checks and review the implementation against the design and repository conventions.

## Design review

| Plan | Fun | Consistency | Immersiveness |
|---|---:|---:|---:|
| Initial | 8.2 | 9.0 | 8.7 |
| Revised | 9.0 | 9.1 | 9.2 |

The first review found that ten ticks of recovery would leave little time to see the gathering. The revised break lasts about three seconds at the ordinary threshold. Dry ground within a few extra steps gets preference, and a peasant speaks up if their fire goes out early.
