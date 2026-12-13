/* Village menus. Only the open page reads the village. Targets use the same IDs as the cursor inspector. */
"use strict";

var P_CAUSE = { starve: "hunger", old: "old age", fire: "fire", lava: "lava", drown: "drowning", acid: "acid",
  fall: "a long fall", splat: "going splat", nuke: "the nuke", drain: "the drain", buried: "being buried",
  zap: "lightning", chute: "a parachute", reentry: "re-entry", freeze: "the cold" };
/* what the other things they build are called, one and many */
var SITE_NAMES = { farm: ["field", "fields"], storey: ["flat upstairs", "flats upstairs"], deck: ["platform", "platforms"], lamp: ["porch light", "porch lights"], post: ["street lamp", "street lamps"],
  grave: ["cross", "crosses"], scarecrow: ["scarecrow", "scarecrows"], jetty: ["jetty", "jetties"], pond: ["dug pond", "dug ponds"],
  statue: ["statue", "statues"], well: ["oil well", "oil wells"], mine: ["mine", "mines"], tunnel: ["gallery", "galleries"],
  tower: ["watchtower", "watchtowers"], furnace: ["furnace", "furnaces"], lift: ["lift", "lifts"], bell: ["bell", "bells"],
  stairs: ["flight of stairs", "flights of stairs"], ladder: ["ladder", "ladders"], bridge: ["bridge", "bridges"],
  glasshouse: ["glasshouse", "glasshouses"], snowman: ["snowman", "snowmen"] };

var VILLAGE_TITLES = { peasants: "Peasants", ducks: "Ducks", needs: "Village needs", rip: "In memoriam",
  houses: "Village buildings", ideas: "Village ideas", wonders: "The great works" };

interface VillageTarget { k: "p" | "d" | "s"; id: number; name: string; }
interface VillageRow {
  key: string; label: string; value?: string; detail?: string; target?: VillageTarget;
  heading?: boolean; page?: string; ratio?: number; attention?: boolean;
}
function villageTarget(k: VillageTarget["k"], t): VillageTarget {
  if (!t || t.dead || (k === "p" && t.state === "space")) return null;
  var name = k === "p" ? pTitle(t.name) : k === "d" ? (t.baby ? "duckling" : t.kind.name.toLowerCase()) : bLabel(t);
  return { k: k, id: t.id, name: name };
}
function villageSection(label: string): VillageRow { return { key: "#" + label, label: label, heading: true }; }
function villageRow(key: string, label: string, value: string | number, detail: string, target?: VillageTarget): VillageRow {
  return { key: key, label: label, value: String(value), detail: detail, target: target };
}
function villageShare(key: string, label: string, n: number, total: number, detail: string, target?: VillageTarget): VillageRow {
  var row = villageRow(key, label, n + "/" + total, detail, target);
  row.ratio = total ? n / total : 0;
  return row;
}
function villageFolk(g: Game) { return g.peasants.filter(p => !p.dead && p.state !== "space"); }
function villageYears(g: Game, p: Peasant) { return Math.max(0, Math.floor(pAge(g, p) / 1200)); }
function yearsText(n: number) { return n + (n === 1 ? " year" : " years"); }

function peasantRows(g: Game): VillageRow[] {
  var folk = villageFolk(g), n = folk.length, ducks = g.ducks.filter(d => !d.dead);
  var rows = [villageRow("living", "Living here", n, n ? "Everyone currently in the valley, including villagers who are asleep or in the air." : "The valley is quiet. Pick the Peasant brush and tap open ground to start a village.")];
  rows.push({ key: "ducks", label: "Ducks", value: String(ducks.length), page: "ducks" });
  var space = g.peasants.filter(p => !p.dead && p.state === "space").length;
  if (space) rows.push(villageRow("space", "In space now", space, "These villagers are above the valley on a space flight."));
  rows.push(villageRow("astronauts", "Been to space", g.astronauts, "The village keeps a running count of trips into space, including past flights."));
  if (!n) return rows;
  rows.push(villageSection("How they are"));
  function group(key: string, label: string, match: (p: Peasant) => boolean, detail: string, optional = false) {
    var people = folk.filter(match);
    if (people.length || !optional) rows.push(villageShare(key, label, people.length, n, detail, villageTarget("p", people[0])));
  }
  group("home", "With a home", p => sHasHome(g, p), "Villagers with a home of their own can return there to rest.");
  group("busy", "Keeping busy", p => !!p.task && p.task.kind !== "sleep", "These villagers have something in mind, from finding supper to building a bridge.");
  group("sleep", "Asleep", p => p.sleep > 0, "A villager can sleep in bed or on the ground. Sleep restores their energy.");
  group("hungry", "Hungry", p => p.hunger > P_HUNGRY, "These villagers are hungry enough to look for food. They can eat plants, flowers, seeds and ripe wheat.");
  group("cold", "Cold", p => p.cold > 60, "Chilly villagers seek a warm room in winter. If the way indoors is blocked, they can gather around a fire.", true);
  group("swim", "Swimming", p => !!p.swimming, "Swimmers kick for air. A neighbour on a clear bank can throw a life ring. Watch for the wet blue scarf when they get out.", true);
  group("fire", "On fire", p => !!p.fire, "A pond, a bucket or a wet scarf can put them out. A scarf dried by the fire keeps its wearer warm instead.", true);
  var ages = folk.slice().sort((a, b) => villageYears(g, b) - villageYears(g, a));
  var avg = Math.round(folk.reduce((sum, p) => sum + villageYears(g, p), 0) / n);
  rows.push(villageSection("Ages"), villageRow("average", "Average age", yearsText(avg), "The mean age of the villagers here. One village year takes twenty seconds at normal speed."));
  function person(key: string, label: string, p: Peasant) {
    rows.push(villageRow(key, label, pTitle(p.name), pTitle(p.name) + " is " + yearsText(villageYears(g, p)) + " old and " + pMood(g, p) + ".", villageTarget("p", p)));
  }
  person("oldest", "Oldest", ages[0]);
  if (n > 1) person("youngest", "Youngest", ages[n - 1]);
  var king = pKing(g), thinker = iThinker(g);
  if (king || thinker.n) rows.push(villageSection("Notables"));
  if (king) person("king", "The king", king);
  if (thinker.n) rows.push(villageRow("thinker", "The great thinker", pTitle(thinker.name), pTitle(thinker.name) + " is credited with " + iIdeasOf(g, thinker.name) + "."));
  if (g.hand) {
    rows.push(villageSection("The hand"));
    group("trust", "Trust the hand", p => handView(g, p) > 0, "These villagers remember kindness from the hand.", true);
    group("fear", "Fear the hand", p => handView(g, p) < 0, "These villagers remember frightening encounters with the hand.", true);
    group("unsure", "Still undecided", p => handView(g, p) === 0, "These villagers have yet to form a strong opinion of the hand.", true);
    var total = g.hand.kind + g.hand.cruel;
    rows.push(villageShare("kind", "Kindnesses", g.hand.kind, total, "The village remembers help from above, including rescues and gifts."));
    rows.push(villageShare("cruel", "Cruelties", g.hand.cruel, total, "The village remembers harm done from above."));
  }
  return rows;
}

var VILLAGE_MATERIALS = { wood: "Timber boards", iron: "Iron bars", lump: "Concrete", stained: "Stained glass",
  plate: "Metal plates", bell: "Engine bells", firebrick: "Firebricks", moonrock: "Moon rock", barrel: "Barrels of oil" };
var MATERIAL_SOURCE = {
  wood: "Peasants cut logs from trees and split them into boards.", stone: "Miners bring up stone from underground.",
  iron: "Smelters need ore and coal. When seams run out, villagers can bore below an old mine or barter with the peddler.", glass: "Glassmakers turn sand into panes.",
  gold: "Miners look for gold in seams of rock.", firebrick: "The village fires bricks at the furnace.",
  plate: "The foundry casts metal plates.", bell: "The foundry casts the bell for the rocket engine.",
  snow: "Builders gather snow for the walls of the ice palace.", sand: "Workers carry sand to the building site.",
  stained: "Glassmakers colour panes for the village's finer buildings.", lump: "Builders use wet concrete or lumps that have set."
};
function needsRows(g: Game): VillageRow[] {
  var rows = [villageSection("Daily needs")], folk = villageFolk(g);
  function need(key: string, label: string, people: Peasant[], status: string, settled: string, detail: string) {
    var value = people.length ? people.length + " " + status : (folk.length ? settled : "No villagers");
    var row = villageRow(key, label, value, detail, villageTarget("p", people[0]));
    row.attention = people.length > 0;
    rows.push(row);
  }
  need("food", "Food", folk.filter(p => p.hunger > P_HUNGRY), "hungry", "Fed", "Hungry villagers look for edible plants within reach. Grow plants on the ground or give farmers room to sow wheat.");
  need("shelter", "Shelter", folk.filter(p => !sHasHome(g, p)), "unhoused", "All housed", "Villagers need timber and room to build a home. A finished house or upstairs flat gives its owner a place to sleep.");
  need("rest", "Rest", folk.filter(p => !p.sleep && p.tired > B_SLEEPY * 0.8), "sleepy", "Rested", "A long day on their feet wears villagers out. They head home to sleep, or find a patch of ground.");
  need("warmth", "Warmth", folk.filter(p => p.cold > 60), "chilly", "Warm", "In winter, villagers head indoors to warm up. Rooms are heated to at least 21°C. When no room is reachable, they can cut firewood, light a campfire and share it.");
  rows.push(villageSection("Building materials"));
  var totals: Record<string, number> = {}, first: Record<string, Site> = {};
  for (var s of g.sites) {
    if (s.free || (s.done && !s.repair)) continue;
    var wants = curStockWants(g, s);
    for (var r in wants) {
      totals[r] = (totals[r] || 0) + wants[r];
      if (!first[r]) first[r] = s;
    }
  }
  for (var r of Object.keys(totals).sort()) {
    var amount = Math.round(totals[r] * 10) / 10;
    var detail = (MATERIAL_SOURCE[r] || "Villagers carry this material to building sites.") +
      " The count is what builders still need delivered after using what's already on site.";
    var row = villageRow("material-" + r, VILLAGE_MATERIALS[r] || r, amount + " needed", detail, villageTarget("s", first[r]));
    row.attention = true;
    rows.push(row);
  }
  if (!Object.keys(totals).length) rows.push(villageRow("supplied", "Materials", "No requests", "No active building or repair site is waiting for a material delivery."));
  return rows;
}

function duckRows(g: Game): VillageRow[] {
  var birds = g.ducks.filter(d => !d.dead), n = birds.length, rows: VillageRow[] = [];
  function group(key: string, label: string, match: (d: Duck) => boolean, detail: string, share = false) {
    var found = birds.filter(match), target = villageTarget("d", found[0]);
    rows.push(share ? villageShare(key, label, found.length, n, detail, target) : villageRow(key, label, found.length, detail, target));
  }
  group("adult", "Adult ducks", d => !d.baby, "Adult ducks paddle on ponds and help themselves to seeds and wheat. Use the Duck brush to add one.");
  group("baby", "Ducklings", d => !!d.baby, "Ducklings trail their mother across the pond.");
  if (n) {
    rows.push(villageSection("What they're doing"));
    group("swim", "Swimming", d => d.state === "swim", "These ducks are paddling or dabbling in the water.", true);
    group("fly", "Flying", d => d.state === "fly", "Adult ducks take flight when startled and come down again to land.", true);
    group("walk", "Waddling", d => d.state === "walk", "These ducks are on foot, often on the lookout for seeds.", true);
    if (birds.some(d => d.fire)) group("fire", "On fire", d => !!d.fire, "A burning duck needs water to put out its feathers.", true);
    var adults = birds.filter(d => !d.baby);
    if (adults.length) rows.push(villageSection("Kinds"));
    for (var kind of D_KINDS) {
      if (adults.some(d => d.kind === kind)) group(kind.name, pTitle(kind.name), d => !d.baby && d.kind === kind,
        "Adults of this kind in the valley. " + (kind.rubber ? "The bright yellow ones squeak." : "Look for one by the water or among the wheat."));
    }
  }
  if (g.duckRip) rows.push(villageRow("lost", "Ducks lost", g.duckRip, "All the ducks the valley has lost over its lifetime."));
  return rows;
}

function memorialRows(g: Game): VillageRow[] {
  var rows = [villageRow("total", "Villagers lost", g.rip, "Every peasant who has died since this valley began.")];
  var causes = Object.keys(g.causes).sort((a, b) => g.causes[b] - g.causes[a]);
  if (causes.length) rows.push(villageSection("Causes"));
  for (var cause of causes) {
    var label = P_CAUSE[cause] || cause;
    rows.push(villageShare(cause, label, g.causes[cause], g.rip, "Deaths attributed to " + label + ", as a share of all villagers lost."));
  }
  var graves = g.sites.filter(s => s.kind === "grave" && s.done);
  if (graves.length) rows.push(villageRow("graves", "Graveyard crosses", graves.length, "Villagers put up wooden crosses and visit them to leave flowers.", villageTarget("s", graves[0])));
  if (g.dead.length) rows.push(villageSection("Recent losses"));
  for (var i = g.dead.length - 1; i >= Math.max(0, g.dead.length - 4); i--) {
    var d = g.dead[i], key = "loss-" + i + "-" + d.name + "-" + d.note;
    rows.push(villageRow(key, pTitle(d.name), "", d.note, villageTarget("s", bSite(g, d.site))));
  }
  return rows;
}
var BUILDING_DETAIL = {
  farm: "Villagers till this patch of earth, sow wheat and return to harvest it when the ears ripen.",
  pond: "Villagers dig a basin and carry water to fill it. Nearby farms and bucket crews can draw water here.",
  stairs: "Steps give villagers a walkable route up a steep slope.", ladder: "Villagers use ladders to climb between levels.",
  bridge: "A timber crossing gives villagers a dry route over a gap.", jetty: "Fishers walk out over the pond to cast a line.",
  tunnel: "Miners extend these galleries sideways from the shaft to reach more rock.",
  furnace: "Smelters feed ore and coal into the furnace to make iron.", tower: "Villagers climb the watchtower to look out over the valley.",
  well: "The well brings buried oil up to a tank at the surface.", glasshouse: "Glass shelters a field of wheat from the cold."
};
function buildingRows(g: Game): VillageRow[] {
  var homes = g.sites.filter(s => s.kind === "house" && s.done), rows: VillageRow[] = [];
  function group(key: string, label: string, sites: Site[], detail: string, share = false) {
    var target = villageTarget("s", sites[0]);
    rows.push(share ? villageShare(key, label, sites.length, homes.length, detail, target) : villageRow(key, label, sites.length, detail, target));
  }
  group("houses", "Houses", homes.filter(s => !s.hut), "Finished houses have a roof, doors and room for their owner to sleep.");
  if (homes.some(s => s.hut)) group("huts", "Old huts", homes.filter(s => !!s.hut), "These early shelters can be improved with doors.");
  if (homes.length) group("occupied", "Lived in", homes.filter(s => !!bOwner(g, s)), "Completed homes whose owner is still alive.", true);
  if (homes.some(s => s.stone)) group("stone", "Rebuilt in stone", homes.filter(s => !!s.stone), "Masons have rebuilt these homes with stonework.", true);
  var rising = g.sites.filter(s => s.kind === "house" && !s.done);
  if (rising.length) group("building", "Going up", rising, "These houses have plans on the ground and still need work.");
  var byKind: Record<string, Site[]> = {};
  for (var s of g.sites) if (s.done && s.kind !== "house" && s.kind !== "grave") (byKind[s.kind] ||= []).push(s);
  var kinds = Object.keys(byKind).sort((a, b) => byKind[b].length - byKind[a].length);
  var snowmen = (g.lsnowmen || []).filter(m => m.up).length;
  if (kinds.length || snowmen) rows.push(villageSection("Around the valley"));
  for (var kind of kinds) {
    var sites = byKind[kind], names = SITE_NAMES[kind] || [kind, kind + "s"];
    var idea = IDEAS.find(idea => idea.id === kind);
    var detail = BUILDING_DETAIL[kind] || idea?.sub || "Inspect " + bLabel(sites[0]) + " to see its condition and how the villagers use it.";
    group(kind, names[sites.length === 1 ? 0 : 1], sites, detail);
  }
  if (snowmen) rows.push(villageRow("snowmen", "Snowmen", snowmen, "The villagers built these from snow. They last while the valley stays cold."));
  return rows;
}
function villageSentence(s: string) { return /[.?!]$/.test(s) ? s : s + "."; }
var IDEA_SITE = { fish: "jetty", dig: "pond", masonry: "tower", smelt: "furnace", forge: "furnace", oil: "well", glass: "glasshouse" };
function ideaRows(g: Game): VillageRow[] {
  var rows = [villageShare("known", "Ideas discovered", iKnown(g, true), iPlain(), "Well-fed villagers have time to think. An idea spreads to the whole village once someone discovers it.")];
  for (var known of [true, false]) {
    var ideas = IDEAS.filter(i => !i.wonder && !!g.know[i.id] === known);
    if (!ideas.length) continue;
    rows.push(villageSection(known ? "Discovered" : "Still to discover"));
    for (var idea of ideas) {
      var ready = g.readyT?.[idea.id] || (idea.id === "hill" && g.hillMind);
      var kind = IDEA_SITE[idea.id] || idea.id;
      var detail = villageSentence(BUILDING_DETAIL[kind] || idea.sub);
      if (known) {
        var site = g.sites.find(s => s.kind === kind && s.done);
        rows.push(villageRow(idea.id, idea.name, pTitle(iShort(g.know[idea.id])),
          detail + " Discovered by " + pTitle(g.know[idea.id]) + ".", villageTarget("s", site)));
      } else {
        rows.push(villageRow(idea.id, idea.hint, ready ? "On their minds" : "?",
          villageSentence(idea.sub) + (ready ? " A villager has already seen the clue and needs time to think." : " This thought can come to a well-fed villager when the clue is in place.")));
      }
    }
  }
  return rows;
}
function wonderRows(g: Game): VillageRow[] {
  var rows = [villageShare("total", "Standing", wCount(g), W_TOTAL, "Each different great work counts once when the village finishes building it.")];
  for (var done of [false, true]) {
    var sites = wSites(g).filter(s => !!s.done === done);
    if (!sites.length) continue;
    rows.push(villageSection(done ? "Completed" : "Going up"));
    for (var s of sites) {
      var def = wOf(s.kind);
      var detail = villageSentence(def?.achieve?.[1] || def?.idea?.sub || bLabel(s));
      rows.push(villageRow("site-" + s.id, bLabel(s), s.note || "", detail + " " + villageSentence(curStatus(g, s)), villageTarget("s", s)));
    }
  }
  var todo = W_DEFS.filter(d => !iCount(g, d.id));
  if (todo.length || W_TOTAL > W_DEFS.length) rows.push(villageSection("Still to build"));
  for (var d of todo) {
    var known = !!g.know[d.id];
    rows.push(villageRow(d.id, known ? d.idea.name : d.idea.hint, known ? (g.wNo?.[d.id] > g.tick ? "Needs room" : "Planned") : "?",
      known ? (d.achieve?.[1] || d.idea.sub) : villageSentence(d.idea.sub) + " This work is still a possibility for the village."));
  }
  if (W_TOTAL > W_DEFS.length) rows.push(villageRow("unknown", "Undiscovered works", W_TOTAL - W_DEFS.length, "These places in the village's record have yet to be filled."));
  var saved = W_SALVAGE.filter(r => g.salvage?.[r] >= 1);
  if (saved.length) {
    var where = wSalvageAt(g).name;
    rows.push(villageSection("Salvaged materials"));
    for (var r of saved) rows.push(villageRow("salvage-" + r, VILLAGE_MATERIALS[r] || r, Math.floor(g.salvage[r]), "Kept at " + where + " for the village's great works."));
  }
  return rows;
}
function popRows(g: Game, page: string): VillageRow[] {
  return { peasants: peasantRows, needs: needsRows, ducks: duckRows, rip: memorialRows,
    houses: buildingRows, ideas: ideaRows, wonders: wonderRows }[page](g);
}

/* The header fits around the canvas controls. The panel uses native scrolling, buttons and disclosures. */
var villageNav: HTMLElement, villagePanel: HTMLElement, villageList: HTMLElement, villageTitle: HTMLElement;
var villageBack: HTMLButtonElement, villageOpener: HTMLButtonElement;
var villagePage: string, villageNextRead = 0, villageParentScroll = 0;
var villageItems = new Map<string, VillageRow>();

function villageInit() {
  villageNav = document.getElementById("village-nav");
  villagePanel = document.getElementById("village-panel");
  villageList = document.getElementById("village-list");
  villageTitle = document.getElementById("village-title");
  villageBack = document.querySelector("#village-back");
  document.getElementById("village-close").onclick = () => villageClose(true);
  villageBack.onclick = () => {
    g.pop = "peasants";
    villageRefresh(g);
    villageList.scrollTop = villageParentScroll;
    villageList.querySelector<HTMLButtonElement>('[data-key="ducks"]')?.focus({ preventScroll: true });
  };
  villageNav.addEventListener("scroll", villagePosition);
  villageNav.addEventListener("click", e => {
    var button = (e.target as HTMLElement).closest("button");
    if (!button) return;
    if (g.pop === button.dataset.page) { villageClose(true); return; }
    villageOpener = button;
    moreClose(g); TUI.open = false;
    g.pop = button.dataset.page;
    villageRefresh(g);
  });
  document.addEventListener("pointerdown", e => {
    if (g.pop && e.target !== cv && !villageControl(e.target)) villageClose(false);
  });
  villageList.addEventListener("click", e => {
    var node = (e.target as HTMLElement).closest<HTMLElement>("[data-key]");
    var row = node && villageItems.get(node.dataset.key);
    if (!row) return;
    if (row.page) {
      villageParentScroll = villageList.scrollTop;
      g.pop = row.page;
      villageRefresh(g);
    } else if ((e.target as HTMLElement).closest(".village-visit") && row.target) {
      var t = row.target, entity = curGetC(g, t);
      if (!entity || (t.k === "p" && entity.state === "space")) {
        var link = node.querySelector<HTMLButtonElement>(".village-visit");
        link.textContent = "No longer in the valley"; link.disabled = true;
        return;
      }
      var act = "cur:visit:" + t.k + ":" + t.id;
      saveInput(g, "tap", { x: 0, y: 0, btn: 0, pick: curPick(g).name, act: act });
      villageClose(false);
      curDo(g, act);
      cv.focus({ preventScroll: true });
    }
  });
}
function villageControl(target: EventTarget) {
  return villageNav && target instanceof Node && (villageNav.contains(target) || villagePanel.contains(target));
}
function villageKey(e: KeyboardEvent) {
  if (g.pop && e.key === "Escape" && villagePanel && !villagePanel.hidden) {
    e.preventDefault(); villageClose(true); return true;
  }
  return villageControl(e.target) && ["Enter", " ", "Tab", "ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown"].includes(e.key);
}
function villageClose(focus: boolean) {
  g.pop = null;
  villageRefresh(g);
  if (focus && villageOpener?.isConnected) villageOpener.focus({ preventScroll: true });
}
/* In a short window a single-screen save can be narrower than the window.
   Reserve enough room for that stage, even when loading it after a wide valley. */
var villageSeparateRow = false;
function villageFit(width: number, height: number) {
  var available = Math.min(width, height * (DESK_PANEL + VIEW_GW * CELL) / BASE_VH);
  villageSeparateRow = !TOUCH_UI && available < 512;
  if (TOUCH_UI) return 24;
  return villageSeparateRow ? 34 : available < 880 ? 18 : 0;
}
function villageHeader(g: Game, segs: string[][], left: number, right: number) {
  villageNav.style.left = villageSeparateRow ? "0" : left / VW * 100 + "%";
  villageNav.style.right = villageSeparateRow ? "0" : (VW - right) / VW * 100 + "%";
  villageNav.style.height = villageSeparateRow ? "var(--menu-room)" : "calc(" + PLAY_Y / VH * 100 + "% + var(--menu-room, 0px))";
  villagePanel.style.top = "calc(" + PLAY_Y / VH * 100 + "% + 5px)";
  villagePanel.style.maxHeight = "calc(" + PLAY_H / VH * 100 + "% - 10px)";
  /* All seven pages have a permanent place, even before the first house or duck.
     Change the values in place so live counts never replace a focused button. */
  for (var [i, [page, label]] of segs.entries()) {
    var button = villageNav.children[i] as HTMLButtonElement;
    if (!button) {
      button = document.createElement("button");
      button.type = "button"; button.dataset.page = page;
      button.setAttribute("aria-controls", "village-panel");
      button.setAttribute("aria-expanded", "false");
      button.append(document.createElement("span"), document.createElement("span"));
      villageNav.append(button);
    }
    var accessible = label.replace(" ↑", ", IN SPACE ");
    if (button.getAttribute("aria-label") !== accessible) {
      var split = label.indexOf(" ");
      villageText(button.firstElementChild, split < 0 ? label : label.slice(0, split));
      villageText(button.lastElementChild, split < 0 ? "" : label.slice(split));
      button.setAttribute("aria-label", accessible);
      if (page === "peasants") button.title = label.includes("↑") ? accessible : "";
    }
  }
  if (g.pop) villagePosition();
}
/* The highlighted page can differ from the button that gets focus back when
   the player follows the Ducks link inside Peasants. */
function villageExpanded(page: string) {
  for (var button of villageNav.querySelectorAll("button")) {
    button.setAttribute("aria-expanded", String(button.dataset.page === page));
  }
}
function villagePosition() {
  if (villagePanel.hidden) return;
  var active = villageNav.querySelector('[aria-expanded="true"]');
  if (!active) return;
  var stage = villageNav.parentElement.getBoundingClientRect(), anchor = active.getBoundingClientRect();
  /* Leave the desktop picker and landscape touch controls clear wherever the panel fits beside them. */
  var width = villagePanel.offsetWidth, right = stage.width - width - 4;
  var left = Math.min(right, stage.width * PANEL / VW + 4);
  var x = anchor.left - stage.left + anchor.width / 2 - width / 2;
  villagePanel.style.left = clamp(x, left, right) + "px";
}

function villageElement(row: VillageRow) {
  if (row.heading) {
    var title = document.createElement("h3"); title.textContent = row.label;
    return title;
  }
  var head = row.page ? document.createElement("button") : document.createElement("summary");
  head.className = "village-row";
  var label = document.createElement("span"), value = document.createElement("span");
  label.className = "village-label"; value.className = "village-value";
  head.append(label, value);
  if (row.page) return head;
  var item = document.createElement("details"), body = document.createElement("div"), note = document.createElement("p");
  item.name = "village-entry"; body.className = "village-detail"; body.append(note);
  item.append(head, body);
  return item;
}
function villageText(node: Element, value: string) { if (node.textContent !== value) node.textContent = value; }
function villageUpdateRow(node: HTMLElement, row: VillageRow) {
  if (row.heading) return;
  villageText(node.querySelector(".village-label"), row.label);
  var value = node.querySelector<HTMLElement>(".village-value");
  villageText(value, row.value);
  value.classList.toggle("needs-attention", !!row.attention);
  if (row.ratio != null) value.style.setProperty("--share", clamp(row.ratio, 0, 1) * 100 + "%");
  if (row.page) return;
  var body = node.querySelector(".village-detail");
  villageText(body.firstElementChild, row.detail);
  var link = body.querySelector("button");
  if (!row.target) { link?.remove(); return; }
  if (!link) { link = document.createElement("button"); link.className = "village-visit"; body.append(link); }
  link.disabled = false;
  villageText(link, "Show " + row.target.name + " in the valley");
}

function villageRefresh(g: Game) {
  if (!villageNav) return;
  if (!g.pop) {
    if (villagePage) {
      villagePanel.hidden = true; villagePage = null; villageItems.clear();
      villageExpanded(null);
    }
    return;
  }
  var changed = villagePage !== g.pop, now = performance.now();
  if (!changed && now < villageNextRead) return;
  villageNextRead = now + 500;
  if (changed) {
    villagePage = g.pop;
    villagePanel.hidden = false;
    villageTitle.textContent = VILLAGE_TITLES[g.pop];
    villageBack.hidden = g.pop !== "ducks" || villageOpener?.dataset.page !== "peasants";
    villageList.replaceChildren();
    villageExpanded(g.pop);
  }
  var rows = popRows(g, g.pop);
  var nodes = new Map(Array.from(villageList.children, (node: HTMLElement) => [node.dataset.key, node] as const));
  villageItems.clear();
  for (var [i, row] of rows.entries()) {
    var node = nodes.get(row.key) || villageElement(row);
    node.dataset.key = row.key;
    nodes.delete(row.key); villageItems.set(row.key, row);
    if (villageList.children[i] !== node) villageList.insertBefore(node, villageList.children[i] || null);
    villageUpdateRow(node, row);
  }
  for (var stale of nodes.values()) stale.remove();
  if (changed) {
    villageList.scrollTop = 0; villagePosition();
    villageTitle.focus({ preventScroll: true });
  }
}
