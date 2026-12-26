/* The street with an upstairs (docs/sky-streets-plan.md).
   Each flight is a deck. A house has its usual, separate site. A store
   and its deck go up together, and goods never go on the building pile. */
"use strict";

type Loft = "pantry" | "cistern" | "stone" | "timber";
type Landing = Loft | "home" | "garden";
interface LoftStock {
  grain: number; stone: number; iron: number; wood: number;
  drops: { m: number; sh: number; q: number }[];
  supplied?: boolean;
  supper?: { until: number; diners: number[] };
}
interface Site {
  below?: number; level?: number; loft?: Loft; bins?: LoftStock; summit?: boolean;
  loftAfter?: number; commissioned?: boolean; pouring?: number; pourUntil?: number; fillAfter?: number;
}
interface Peasant { loftRest?: number; sheaves?: number; }
var LOFT_NAMES = { garden: "kitchen garden", home: "house plot", pantry: "pantry", cistern: "cistern", stone: "stone yard", timber: "timber loft" };
var LOFT_CAP = { grain: 12, stone: 24, iron: 6, wood: 32, water: 20 };
var LOFT_NEAR = 110;
P_ACHIEVE.skyStreet = ["TOP OF THE WORLD", "the street ran out of sky. now the wind turns the winch"];
P_ACHIEVE.roomService = ["ROOM SERVICE", "stone, water and supper. all on one rope"];
P_SAY.loftUp = ["the stairs go the other way now", "one floor nearer the moon", "save me a window"];
P_SAY.loftLoad = ["mind your head", "up it goes!", "pull the string when you want it back"];
P_SAY.loftSupper = ["the ducks are dots!", "i can see both sides of my roof", "pass the clouds, please"];
P_SAY.loftEat = ["the bread came down!", "lovely. still warm", "my compliments to the ladder"];

function loftDeck(g: Game, s: Site) {
  return s.kind === "deck" ? s : s.kind === "house" && s.deck ? bSite(g, s.deck) : null;
}
function loftAbove(g: Game, s: Site) {
  return g.sites.find(t => t.below === s.id && t.P < s.P);
}
function loftBelow(g: Game, s: Site) {
  var lower = bSite(g, s.below);
  return lower && lower.P > s.P ? lower : null;
}
function loftBase(g: Game, s: Site) {
  while (s?.below) s = loftBelow(g, s);
  return s;
}
function loftSound(g: Game, s: Site) {
  return !!s && s.done && !s.repair && !s.handH && !s.handD && !s.handX && !s.burning &&
    (SKYWARD && s.kind === "deck" && g.know.deck ? skyWhole(g, s) : curWhole(g, s));   /* (wet feet: skyward.ts) */
}
function loftRun(g: Game, s: Site) {
  while (s && loftSound(g, s)) {
    if (!s.below) return s;
    s = loftBelow(g, s);
  }
  return null;
}
function loftWheel(g: Game, s: Site) {
  for (var t = s; t && loftSound(g, t); t = loftAbove(g, t)) if (t.summit) return t;
  return null;
}
/* A house, even one waiting for a tenant, owns the middle eleven
   columns. The three at either edge can take a ladder, the fourth a
   brace. The way on is across the room to the other end. sky: the
   village's own plan (skyward.ts), which rises SKY_RISE whatever is
   under it and builds through a puddle. CURSOR's orders do not pass it. */
function loftPlan(g: Game, D: Site, room: Landing, sky?: boolean) {
  if (SKYWARD && D.span) return plWhy("a bridge carries no room");   /* (skyward.ts) */
  if (loftAbove(g, D)) return plWhy("pick the floor above");
  if (D.summit) return plWhy("at the top of the map");
  if (!loftRun(g, D)) return plWhy("finish or mend the way up first");
  var h = D.house && bSite(g, D.house), rise = sky ? SKY_RISE : D.loft ? 14 : 18;
  if (h) {
    var floors = sStack(g, h);
    if (!floors.every(t => loftSound(g, t))) return plWhy("finish the house first");
    if (sBelled(g, h) || sRoofOf(g, h)) return plWhy("the roof is in use");
    rise += (floors.length - 1) * S_ROWS;
  }
  var home = room === "home" || room === "garden", head = home ? 14 : 11, P = D.P - rise;
  if (sky && rise === SKY_RISE) P = skyLevel(g, D, D.hx0 - 4, D.hx0 - 4 + PL_W - 1, P);   /* (level with a floor across the way) */
  if (P <= head) return plWhy("no more sky");
  /* Take up the remainder on the last climb. Row zero stays clear. */
  if (P < (home ? 18 : 14) + 15 && D.P - head - 1 <= PL_LEG) P = head + 1;
  if (D.P - P > PL_LAD) return plWhy("too far to climb");
  var xa = D.hx0 - 4, xb = xa + PL_W - 1;
  if (xa < D.xa || xb > D.xb || xa < 2 || xb > g.gw - 3) return plWhy("no landing");
  if (!skyClearOfLifts(g, xa, xb)) return null;
  function clear(x: number, a: number, b: number) {
    for (var y = a; y <= b; y++) if ((!AIRY[pCell(g, x, y)] && !(sky && B_SHOVE[pCell(g, x, y)] === 1)) || bMarked(g, x, y)) return false;
    return true;
  }
  for (var x = xa; x <= xb; x++) if (!clear(x, P - head, P)) return plWhy("something overhead");
  for (var d of sky ? skyDs(g, D, P, xa, xb) : [-D.d, D.d]) {
    var lad = d < 0 ? xa + 1 : xb - 1;
    var ok = true;
    for (x = lad - 1; x <= lad + 1; x++) {
      if (!pSolid(g, x, D.P) || !clear(x, P + 1, D.P - 1)) ok = false;
    }
    if (!ok || !navStand(g, lad - 2 * d, D.P - 1)) continue;
    /* A flat may have taken the inside three columns for its own
       ladder. Move the post out to the edge, never through a rung. */
    for (var brace = d < 0 ? xb - 3 : xa + 3; brace >= xa && brace <= xb; brace -= d) {
      var foot = D.P;
      if (h) for (var lamp of g.sites) {
        if (lamp.kind === "lamp" && lamp.home === h.id && lamp.x0 === brace && loftSound(g, lamp))
          foot = lamp.y0;
      }
      if (!pSolid(g, brace, foot) || !clear(brace, P + 1, foot - 1)) continue;
      return { xa, xb, P, d, inside: true, lad, fy: D.P - 1, legs: [], hx0: xa + 4,
        box: [xa, home ? P : P - head, xb, D.P - 1], below: D.id, level: (D.level || 1) + 1,
        brace, foot, room, summit: P === head + 1 };
    }
  }
  return plWhy("no clear ladder and footing");
}
function loftFrame(g: Game, r, plan: PlanCell[], W: number) {
  for (var y = r.P + 1; y < r.foot; y++) {
    var e = bE(g, r.brace, y, MAT.TRESTLE, PL_PH_TOP);
    e.rd = PL_LEG + 1; e.drive = true; plan.push(e);
  }
  if (r.room === "home" || r.room === "garden") return;
  var a = r.hx0, b = a + 10;
  bDoors(g, plan, [a, b], r.P - 9, r.P - 1, 310);
  for (var x of [a, b]) plan.push(bE(g, x, r.P - 10, W, 311));
  for (x = a; x <= b; x++) plan.push(bE(g, x, r.P - 11, W, 312));
}
function loftInit(g: Game, s: Site, r) {
  s.below = r.below; s.level = r.level; s.summit = r.summit;
  if (r.room === "garden") s.garden = true;
  else if (r.room !== "home") {
    s.loft = r.room;
    s.bins = { grain: 0, iron: 0, stone: 0, wood: 0, drops: [] };
  }
  var base = loftBase(g, s);
  base.loftAfter = g.tick + (SKYWARD && g.know.deck ? 60000 : 6000);   /* (the village's plan: until this floor is up. skyward.ts) */
}
function loftFinish(g: Game, s: Site) {
  if (s.summit) achieve(g, "skyStreet");
  feed(g, "floor " + s.level + " is up. " + (s.garden ? "a garden for berries and balm" : s.loft ? "the " + LOFT_NAMES[s.loft] + " is open" : SKYWARD && s.cane ? "a cane bed, for the builders' boards" : "room for a house") +
    (s.summit ? ". the wind has the winch!" : ""), "#a8e08a", "plan" + s.id, s);
  if (SKYWARD && g.know.deck) { var base = loftBase(g, s); if (base) base.loftAfter = g.tick + SKY_REST; }
}
function loftHome(g: Game, p: Peasant) {
  if (SKYWARD && g.know.deck) return skyLoftHome(g, p);
  var near = g.sites.filter(s => s.kind === "deck" && Math.abs(s.cx - p.x) <= LOFT_NEAR);
  if (near.some(s => !s.loft && !s.garden && !bSite(g, s.house))) return null;
  near.sort((a, b) => Math.abs(a.cx - p.x) - Math.abs(b.cx - p.x));
  for (var s of near) {
    var r = loftPlan(g, s, "home");
    if (r) return r;
  }
  return null;
}

/* The card doubles as the building menu. The action names include the
   chosen room, so a recorded click cannot turn into a different order. */
var LOFT_MENU = [
  { what: "up-home", label: "+ HOME", full: "HOME  a plot for the next homeless neighbour" },
  { what: "up-pantry", label: "+ PANTRY", full: "PANTRY  keep sheaves for hunger and ring for supper" },
  { what: "up-cistern", label: "+ CISTERN", full: "CISTERN  catch rain for fires or shower the street" },
  { what: "up-stone", label: "+ STONE", full: "STONE YARD  stone and iron for the builders" },
  { what: "up-timber", label: "+ TIMBER", full: "TIMBER LOFT  spare boards for building and repairs" },
  { what: "up-garden", label: "+ GARDEN", full: "GARDEN  grow breadberries for meals and balm for stings" },
  { what: "up-cane", label: "+ CANE", full: "CANE BED  framing cane for the builders, four boards a pole" }   /* (skyward.ts) */
];
/* the room an order is for: a cane bed is a plot's floor, with a bed of sand on it */
function loftRoomOf(what: string): Landing { return what === "up-cane" ? "home" : what.slice(3) as Landing; }
function loftCount(s: Site) {
  var b = s.bins;
  if (s.loft === "stone") return b.stone + "/" + LOFT_CAP.stone + " stone, " + b.iron + "/" + LOFT_CAP.iron + " iron";
  if (s.loft === "timber") return b.wood + "/" + LOFT_CAP.wood + " boards";
  if (s.loft === "pantry") return b.grain + "/" + LOFT_CAP.grain + " sheaves";
  return b.drops.length + "/" + LOFT_CAP.water + " drops";
}
function loftActs(g: Game, t: Site) {
  var D = loftDeck(g, t), out = [];
  if (!D) {
    if (t.kind === "house") out.push({ what: "platform", label: "PLATFORM", full: "PLATFORM  teach the village and plan a deck nearby" });
    return out;
  }
  var h = D.house && bSite(g, D.house);
  if (D.loft === "pantry") out.push({ what: "supper", label: "SUPPER", full: "SUPPER  invite up to three hungry neighbours" });
  if (D.loft === "cistern") out.push({ what: "shower", label: "SHOWER", full: "SHOWER  tip water over the edge" });
  if (D === t && h && !h.done) out.push({ what: "tenant", label: "HOUSE", full: "HOUSE  select the house being built here" });
  if (loftAbove(g, D)) out.push({ what: "higher", label: "UP", full: "UP  select the next platform" });
  else if (!D.summit && !(SKYWARD && D.span)) out.push(...LOFT_MENU.filter(a => a.what === "up-garden" ? GARDENS && SKYWARD : SKYWARD || a.what !== "up-cane"));   /* (a bridge carries no room: skyward.ts) */
  if (D.below) out.push({ what: "lower", label: "DOWN", full: "DOWN  select the platform below" });
  return out;
}
function loftInviting(g: Game, s: Site) {
  return s.bins?.supper?.until > g.tick && s.bins.supper.diners.length < 3 && s.bins.grain > 0;
}
function loftWhy(g: Game, t: Site, what: string) {
  var D = loftDeck(g, t);
  if (what === "platform") {
    if (D || t.kind !== "house" || (!t.hut && !t.done)) return "finish the house first";
    if (plGoingUp(g)) return "a platform is going up";
    return bAlive(g) ? null : "nobody left to build it";
  }
  if (!D) return "no platform";
  if (what === "tenant" || what === "higher" || what === "lower") return null;
  if (what === "shower" || what === "supper") {
    if (!loftSound(g, D)) return "mend this floor first";
    if (what === "shower") return D.loft === "cistern" && D.bins.drops.length ? null : "pour fresh water on the roof";
    if (D.loft !== "pantry" || !D.bins.grain) return "leave ripe wheat for a neighbour to reap";
    if (loftInviting(g, D)) return "supper is already called";
    return loftRun(g, D) ? null : "mend the stairs first";
  }
  if (what === "up-garden") {
    if (!GARDENS || !SKYWARD) return "no such room";
    if (!gardenAccess(g, D)) return "finish or mend the way up first";
  }
  if (!LOFT_MENU.some(a => a.what === what) || (what === "up-cane" && !SKYWARD)) return "no such room";
  if (!bAlive(g)) return "nobody left to build it";
  return loftPlan(g, D, loftRoomOf(what)) ? null : PL_WHY;
}
function loftOrder(g: Game, t: Site, what: string) {
  var D = loftDeck(g, t), target: Site;
  if (what === "tenant") target = bSite(g, D.house);
  else if (what === "higher") target = loftAbove(g, D);
  else if (what === "lower") target = bSite(g, D.below);
  else if (what === "supper") {
    D.bins.supper = { until: g.tick + 7200, diners: [] };
    g.fx.bell++;
    feed(g, loftWheel(g, loftBase(g, D)) ? "supper at the top! mind the last step" : "supper on the first landing!", "#ffe08a", "supper", D);
  } else if (what === "shower") loftShower(g, D);
  else {
    var r = what === "platform" ? plFindAny(g, Math.floor(t.cx), null, { ordered: SKYWARD && SKY_PLANS }) : loftPlan(g, D, loftRoomOf(what));
    if (!r) {
      var why = SKYWARD && SKY_PLANS ? "no room for a platform. " + PL_WHY : "no room nearby for a platform. clear a way for the ladder";
      feed(g, why, "#ffb070", "noDeck", t);
      return;
    }
    if (!g.know.deck) { g.know.deck = "the sky"; g.wAny = true; banner(g, "PLATFORMS", "the sky showed us how to build upstairs"); }
    target = plCommit(g, null, r);
    /* (the player's order, forestry known or not: the village waits for forestry before it lays a bed of its own, caneWanted,
       but a player may plant cane where they please, as they may sow anything anywhere) */
    if (what === "up-cane") skyCaneBegun(g, target, null);
  }
  g.curCard = null;
  if (target) { curSelect(g, { k: "s", id: target.id }); camGo(g, target.cx); }
}
function loftCard(g: Game, t: Site, out: string[][]) {
  var D = loftDeck(g, t);
  if (!D) return;
  var base = loftBase(g, D), wheel = loftWheel(g, base);
  if (SKYWARD && skyCard(g, t, D, out)) return;   /* (a bridge, a cane bed, a house for a hut-dweller: skyward.ts) */
  out.push(["FLOOR", (D.level || 1) + (D.garden ? " · kitchen garden" : D.loft ? " · " + LOFT_NAMES[D.loft] : SKYWARD && D.cane ? " · cane bed" : D.house && bSite(g, D.house) ? " · house" : " · house plot")]);
  if (D.garden) gardenCard(g, D, out);
  if (D.commissioned && !D.done) out.push(["PLAN", "by the sky"]);
  if (D.loft) {
    out.push(["STORED", loftCount(D)]);
    var caller = g.peasants.find(p => !p.dead && p.task?.loft === D.id);
    if (caller) out.push(["BASKET", pTitle(caller.short) + " · " + loftMood(caller.task)]);
    if (loftInviting(g, D)) out.push(["SUPPER", (3 - D.bins.supper.diners.length) + " places left"]);
  }
  out.push(["WINCH", wheel ? "wind power · twice as fast" : "reach the sky for double speed"]);
}

function loftSupplied(g: Game, s: Site, p?: Peasant) {
  if (s.bins.supplied) return;
  s.bins.supplied = true;
  feed(g, (p ? p.name + " stocked " : "water is running into ") + bLabel(s) + " on floor " + s.level, "#ffe08a", "stores" + s.id, s);
  loftService(g, s);
}
/* A gutter can catch its first rain while the floor below is closed.
   Count the stores again when that floor is mended. */
function loftService(g: Game, s: Site) {
  if (g.got.roomService) return;
  var kinds = new Set<Loft>();
  for (var t = loftBase(g, s); t; t = loftAbove(g, t)) if (t.bins?.supplied && t.done) kinds.add(t.loft);
  if (kinds.has("stone") && kinds.has("cistern") && kinds.has("pantry")) achieve(g, "roomService");
}
/* The roof is the gutter. Only the drop on top of an intact board
   comes in. The rest falls or runs off just as on any other roof. */
function loftRain(g: Game) {
  for (var s of g.sites) {
    if (s.loft !== "cistern" || !s.done || s.handH || s.handD || s.handX) continue;
    var water = s.bins.drops;
    if (s.pouring && g.tick % 3 === 0) loftPour(g, s);
    for (var x = s.hx0; x <= s.hx0 + 10 && water.length < LOFT_CAP.water; x++) {
      var j = (s.P - 12) * g.gw + x;
      if (g.m[j] !== MAT.WATER || !iCoolEnough(g, j, true) || !pSolid(g, x, s.P - 11)) continue;
      water.push(iScoop(g, j, true, 1)[0]);
      loftSupplied(g, s);
    }
  }
}
function loftPour(g: Game, s: Site) {
  if (s.pourUntil < g.tick) { s.pouring = 0; return; }
  for (var x of [s.xa - 1, s.xb + 1]) {
    if (!s.pouring || !s.bins.drops.length) break;
    var i = (s.P - 3) * g.gw + x;
    if (g.m[i] !== MAT.EMPTY || g.m[i + g.gw] !== MAT.EMPTY) continue;
    iTipCell(g, i, s.bins.drops.shift());
    s.pouring--;
  }
  if (!s.bins.drops.length) s.pouring = 0;
}
function loftShower(g: Game, s: Site) {
  var n = s.bins.drops.length;
  s.pouring = n;
  s.pourUntil = g.tick + 180;   /* A blocked spout cannot tie up the fire brigade forever. */
  loftPour(g, s);
  if (s.pouring === n) {
    s.pouring = 0;
    feed(g, "both spouts are blocked. clear the sides of the cistern", "#ffb070", "spout", s);
  } else {
    g.fx.splash++;
    feed(g, "look out below! somebody pulled the plug", "#9ad0ff", "spout", s);
  }
}
/* If a flight is lost to fire or abandoned partway up, the rungs
   cannot hang there when the plan has gone. Other sites and anything
   the sky has put in their place stay exactly where they are. */
function loftCrumble(g: Game, s: Site) {
  for (var e of s.plan) if (e.v !== MAT.EMPTY && !g.bmark[e.i] && e.v === g.m[e.i]) {
    var v = curCrumble(CUR_FALLS[e.v]);
    /* A telescope collapses into loose rubble. Solid metal or glass
       would stick in the air as the dome beneath it falls away. */
    if (s.kind === "observatory" && (v === MAT.METAL || v === MAT.GLASS)) v = MAT.RUBBLE;
    sandSet(g, e.i, v);
  }
}
/* A repair keeps the bins. Only removal empties them. Salvage follows
   building stock back to a neighbour. Water comes out at the wreck. */
function loftLost(g: Game, s: Site) {
  var b = s.bins, p = bNearestLiving(g, s);
  if (p) {
    for (var r of ["iron", "stone", "wood", "grain"]) if (b[r]) {
      var key = r === "wood" ? "boards" : r === "grain" ? "sheaves" : r;
      p[key] = (p[key] || 0) + b[r];
    }
  } else curSpill(g, s, { stone: b.stone, iron: b.iron, wood: b.wood, grain: b.grain });
  b.grain = b.wood = b.iron = b.stone = 0;
  if (b.drops.length) {
    for (var y = s.P - 8; y < g.gh && b.drops.length; y++) for (var x = s.hx0; x <= s.hx0 + 10 && b.drops.length; x++) {
      var j = y * g.gw + x;
      if (g.m[j] === MAT.EMPTY) iTipCell(g, j, b.drops.shift());
    }
    for (j = 0; b.drops.length && j < g.m.length; j++) if (g.m[j] === MAT.EMPTY) iTipCell(g, j, b.drops.shift());
    if (b.drops.length) { g.airMoisture = (g.airMoisture || 0) + b.drops.length; b.drops.length = 0; }
  }
}

/* A spare-time delivery. Keep timber for warmth, the hill's cargo and
   the working stock in pockets. A sale, a fire or a new job on the way
   to the landing may change what is still spare. */
type LoftMaterial = "wood" | "stone" | "iron";
var LOFT_MATERIALS: LoftMaterial[] = ["stone", "iron", "wood"];
function loftSpare(g: Game, p: Peasant, r: LoftMaterial) {
  if (r === "wood") return Math.floor(Math.max(0, tradeLoose(p, "boards") - 2)) +
    B_BOARDS * Math.max(0, tradeLoose(p, "logs") - (isWinter(g) ? 3 : 1));
  if (r === "stone") return Math.max(0, Math.floor(tradeLoose(p, "stone")) - 6);
  return Math.max(0, Math.floor(p.iron || 0) - 2);
}
function loftWanted(g: Game, r: LoftMaterial, x: number) {
  return g.sites.some(t => !t.done && !t.free && !t.hill && Math.abs(t.cx - x) <= 170 && bNeed(g, t, r) > 1e-6);
}
function loftOffer(g: Game, p: Peasant, s: Site, r: LoftMaterial) {
  var n = Math.min(LOFT_CAP[r] - s.bins[r], loftSpare(g, p, r), 8);
  return n > 0 && !loftWanted(g, r, p.x) ? n : 0;
}
function loftDeposit(g: Game, p: Peasant, s: Site, r: LoftMaterial) {
  var n = loftOffer(g, p, s, r);
  if (!n) return false;
  if (r === "wood") {
    while ((p.boards || 0) < n + 2 && p.logs > (isWinter(g) ? 3 : 1)) {
      p.logs--; p.boards = (p.boards || 0) + B_BOARDS; g.fx.saw++;
    }
    p.boards -= n;
  } else p[r] -= n;
  s.bins[r] += n;
  return true;
}
function loftField(g: Game, x: number) {
  if (!hlFed(g)) return null;
  var best = null, dist = LOFT_NEAR;
  for (var f of g.sites) if (f.kind === "farm" && f.done && !f.terrace && !f.burning && Math.abs(f.cx - x) < dist) {
    var ears = hlEars(g, f, x);
    if (ears.length >= 5) { best = { id: f.id, ear: ears[0] }; dist = Math.abs(f.cx - x); }
  }
  return best;
}
/* The store a floor on top could be: one only for what there is to put
   in it, one of each kind nearby. who looks for water for a cistern. */
function loftRoom(g: Game, top: Site, locals: Peasant[], who: Peasant): Loft {
  var missing = (kind: Loft) => !g.sites.some(t => t.loft === kind && Math.abs(t.cx - top.cx) < LOFT_NEAR);
  return missing("pantry") && loftField(g, top.cx) ? "pantry" :
    missing("stone") && locals.some(p => loftSpare(g, p, "stone") >= 4 || loftSpare(g, p, "iron")) ? "stone" :
    missing("timber") && locals.some(p => loftSpare(g, p, "wood") >= 8) ? "timber" :
    missing("cistern") && g.know.bucket && (RAIN_WORKS || (!!who && iFindWater(g, who, LOFT_NEAR, null, true, iBarred(g, true), true))) ? "cistern" : null;
}
/* When there is no need for beds, make a place for a real surplus.
   One automatic store of each kind nearby. More by the sky's wish. */
function loftExpand(g: Game) {
  if (g.tick % 600 || g.blaze.length || plGoingUp(g) || sGoingUp(g) || bGoingUp(g) ||
      sHomeless(g) || bOpenCount(g) >= B_OPEN || !hlFed(g)) return;
  for (var top of g.sites) {
    if (top.kind !== "deck" || !top.done || top.summit || loftAbove(g, top)) continue;
    var base = loftBase(g, top);
    if (!base || (base.loftAfter || base.last + 3600) > g.tick) continue;
    var locals = g.peasants.filter(p => !p.dead && p.state === "walk" && Math.abs(p.x - top.cx) < LOFT_NEAR);
    var builder = locals.find(p => hlPlanner(p) && !p.climb && !p.rope && !p.fire && !p.panic &&
      (!p.task || ["explore", "admire", "visit", "lookout"].includes(p.task.kind)) &&
      !p.hlWood && !p.hlChop && bWood(p) >= 3);
    if (!builder) continue;
    var room = loftRoom(g, top, locals, builder);
    if (!room) continue;
    var r = loftPlan(g, top, room);
    if (r) { plCommit(g, builder, r); return; }
  }
}

/* The basket has one caller at a time. The order lives on that caller
   so a death, a change of task or a rescue also releases the rope. */
type LoftJob = "put" | "fetch" | "reap" | "meal" | "supper" | "fill" | "fire";
function loftMood(k: Task) {
  if (k.job === "supper") return "is going to supper upstairs";
  if (k.job === "meal") return "is calling down a meal";
  if (k.job === "reap") return k.ear ? "is reaping for the pantry" : "is sending up sheaves";
  if (k.job === "fill") return "is filling the cistern";
  if (k.job === "fire") return "is drawing water for a fire";
  var what = k.good === "wood" ? "boards" : k.good;
  return k.job === "fetch" ? "is fetching " + what + " for a building" : "is sending up spare " + what;
}
function loftFree(g: Game, s: Site) {
  return s.done && !g.peasants.some(q => !q.dead && q.task?.loft === s.id) && !!loftRun(g, s);
}
function loftCounter(g: Game, p: Peasant, s: Site) {
  var first = loftBase(g, s);
  return Math.abs(p.y - s.P) < Math.abs(p.y - first.P) ? s : first;
}
function loftCall(g: Game, p: Peasant, s: Site, job: LoftJob, extra?: Record<string, any>) {
  var base = loftBase(g, s), stop = job === "supper" ? loftWheel(g, base) || base : loftCounter(g, p, s);
  p.task = { kind: job === "fire" ? "bucket" : "loft", loft: s.id, stop: stop.id, job, t: 0, act: 0, ...extra };
  return true;
}
function loftMeal(g: Game, p: Peasant, food) {
  if (p.loftRest > g.tick) return false;
  var best = null, dist = food ? Math.abs(food.x - p.x) + Math.abs(food.y - p.y) : 220;
  for (var s of g.sites) if (s.loft === "pantry" && s.bins.grain && loftFree(g, s)) {
    var stop = loftCounter(g, p, s), d = Math.abs(p.x - stop.cx) + Math.abs(p.y - stop.P) + Math.abs(stop.P - s.P) / 4;
    if (d < dist) { best = s; dist = d; }
  }
  return best && loftCall(g, p, best, "meal");
}
function loftFire(g: Game, p: Peasant, fire: Site, pond) {
  if (p.loftRest > g.tick) return false;
  var best = null, dist = pond ? Math.abs(pond.x - p.x) + Math.abs(pond.y - p.y) + Math.abs(pond.y - fire.cy) : 260;
  for (var s of g.sites) if (s.loft === "cistern" && s.bins.drops.length && !s.pouring && loftFree(g, s)) {
    var c = loftCounter(g, p, s), d = Math.abs(c.cx - p.x) + Math.abs(c.P - p.y) + Math.abs(c.P - fire.cy);
    if (d < dist) { dist = d; best = s; }
  }
  return best && loftCall(g, p, best, "fire", { site: fire.id });
}
function loftNeed(g: Game, p: Peasant, t: Site, s: Site, r: LoftMaterial) {
  if (!t || t.done || t.free || t.hill || t.burning || t.handH || t.handD || t.handX || (p.failSite === t.id && p.failT > g.tick)) return 0;
  var want = bNeed(g, t, r) - bHas(p, r);
  if (want < 1e-6 || (t.wonder && (wSetAside(g, t) || wFull(g, t, p)))) return 0;
  return Math.min(Math.ceil(want - 1e-6), s.bins[r], r === "iron" ? 2 : 8);
}
function loftPick(g: Game, p: Peasant) {
  if (p.loftRest > g.tick || p.pail || p.rubble || p.hlWood || p.hlChop || p.cold >= SHELTER_COLD ||
      p.hunger > P_HUNGRY || p.tired > B_SLEEPY || g.blaze.length) return false;
  var stores = g.sites.filter(s => s.loft && Math.abs(s.cx - p.x) <= LOFT_NEAR && loftFree(g, s));
  if (!stores.length) return false;
  stores.sort((a, b) => Math.abs(a.cx - p.x) - Math.abs(b.cx - p.x));
  for (var s of stores) {
    if (loftInviting(g, s) && p.hunger >= 500 && !s.bins.supper.diners.includes(p.id)) return loftCall(g, p, s, "supper");
    for (var r of LOFT_MATERIALS) if (s.bins[r]) {
      for (var t of g.sites) if (Math.abs(t.cx - s.cx) <= 170 && loftNeed(g, p, t, s, r))
        return loftCall(g, p, s, "fetch", { good: r, work: t.id });
    }
  }
  for (s of stores) {
    if (s.loft === "pantry" && s.bins.grain < LOFT_CAP.grain) {
      if (p.sheaves) return loftCall(g, p, s, "reap");
      var field = loftField(g, p.x);
      if (field) return loftCall(g, p, s, "reap", { farm: field.id, ear: field.ear });
    }
    if (s.loft === "stone" || s.loft === "timber") {
      for (r of LOFT_MATERIALS) if ((r === "wood") === (s.loft === "timber") && loftOffer(g, p, s, r))
        return loftCall(g, p, s, "put", { good: r });
    }
    if (s.loft === "cistern" && g.know.bucket && !s.pouring && s.bins.drops.length < I_LOAD * 2 && !(s.fillAfter > g.tick)) {
      s.fillAfter = g.tick + 900;
      var bank = loftBank(g, p, loftCounter(g, p, s));
      if (bank) return loftCall(g, p, s, "fill", { bank });
    }
  }
  return false;
}

/* A cistern can be covered later. Leave enough in the pond even for
   the smallest deep dip. A dry route back matters with a full pail. */
function loftBank(g: Game, p: Peasant, stop: Site) {
  var here = navHere(g, p), bar = iBarred(g, true).concat(g.sites.filter(f => f.kind === "farm"));
  if (!here) return null;
  var path = navFind(g, here.x, here.y, (x, y) => Math.abs(x - stop.cx) < LOFT_NEAR && irDip(g, x, y, bar, true) >= 0,
    Math.floor(stop.cx), stop.P, IR_SEARCH);
  if (!path) return null;
  var bank = path.at(-1) || here, cx = stop.hx0 + 2;
  var back = navFind(g, bank.x, bank.y, (x, y) => Math.abs(x - cx) <= 1 && y === stop.P - 1, cx, stop.P - 1, IR_SEARCH);
  return back && back.every(step => navStand(g, step.x, step.y) === 1) ? { x: bank.x, y: bank.y } : null;
}
function loftEnd(g: Game, p: Peasant, ok: boolean) {
  if (p.pail && p.task?.job === "fill") iSpill(g, p);
  p.loftRest = g.tick + (ok ? 300 : 900);
  return iDone(p, true);
}
function loftGather(g: Game, p: Peasant, s: Site, k: Task) {
  var spot = k.ear || k.bank, sx = spot.x, sy = k.ear ? spot.sy : spot.y;
  var near = (x: number, y: number) => y === sy && Math.abs(x - sx) <= (k.ear ? 1 : 0);
  if (!near(Math.floor(p.x), Math.floor(p.y))) {
    var key = "loft-source" + sx + "/" + sy;
    pLeg(k, key);
    if (iWalk(g, p, k, key, sx, sy, near)) return loftEnd(g, p, false);
    return false;
  }
  p.idle = 0; p.pose = (k.act >> 3) & 1 ? "chopB" : "stand";
  if (++k.act < 24) return true;
  k.act = 0;
  if (k.ear) {
    var f = bSite(g, k.farm), j = k.ear.y * g.gw + sx;
    var ears = f && !f.burning && hlFed(g) ? hlEars(g, f, p.x) : [];
    var cut = false;
    if (ears.length > 3 && g.m[j] === MAT.WHEAT && Math.abs(sy - k.ear.y) <= 10 && s.bins.grain + (p.sheaves || 0) < LOFT_CAP.grain) {
      cut = true; heatVacate(g, j); p.sheaves = (p.sheaves || 0) + 1;
    } else if (!p.sheaves) return loftEnd(g, p, false);
    k.ear = cut && ears.length > 4 && p.sheaves < 3 && s.bins.grain + p.sheaves < LOFT_CAP.grain ?
      ears.find(e => g.m[e.y * g.gw + e.x] === MAT.WHEAT && Math.abs(e.sy - e.y) <= 10) : null;
  } else {
    var bar = iBarred(g, true).concat(g.sites.filter(f => f.kind === "farm"));
    var dip = irDip(g, sx, sy, bar, true);
    if (dip < 0 || p.pail || s.bins.drops.length >= LOFT_CAP.water) return loftEnd(g, p, false);
    p.pail = iScoop(g, dip, true, Math.min(I_LOAD - 1, LOFT_CAP.water - s.bins.drops.length), bar);
    if (!p.pail) return loftEnd(g, p, false);
    k.bank = null;
  }
  return true;
}
function loftEat(g: Game, p: Peasant) {
  p.hunger = Math.max(0, p.hunger - 900 - lSeason(g, p));
  p.pose = "eatB"; p.idle = 20;
}
function loftServe(g: Game, p: Peasant, s: Site, k: Task) {
  var b = s.bins, r: LoftMaterial = k.good, n: number;
  if (k.job === "fire") {
    if (!b.drops.length || s.pouring || p.pail) return loftEnd(g, p, false);
    p.pail = b.drops.splice(0, I_LOAD);
    p.task = { kind: "bucket", site: k.site, act: 0, t: 0 };
    return true;
  }
  if (k.job === "supper" || k.job === "meal") {
    if (!b.grain || p.hunger < 300) return loftEnd(g, p, false);
    b.grain--;
    var picnic = k.job === "supper";
    if (picnic) { b.supper.diners.push(p.id); p.bored = 0; }
    if (!b.grain && b.supper) b.supper.until = g.tick;
    loftEat(g, p);
    pSay(g, p, picnic && bSite(g, k.stop).summit ? "loftSupper" : "loftEat", true);
    return loftEnd(g, p, true);
  }
  if (k.job === "fetch") {
    var work = bSite(g, k.work);
    n = loftNeed(g, p, work, s, r);
    if (!n) return loftEnd(g, p, false);
    b[r] -= n;
    var key = r === "wood" ? "boards" : r;
    p[key] = (p[key] || 0) + n;
    p.loftRest = g.tick + 300;
    bJoin(g, p, work);
    return true;
  }
  if (k.job === "fill") {
    if (!p.pail || b.drops.length >= LOFT_CAP.water) return loftEnd(g, p, false);
    b.drops.push(...p.pail.splice(0, LOFT_CAP.water - b.drops.length));
    if (!p.pail.length) p.pail = null;
  } else if (k.job === "reap") {
    n = Math.min(p.sheaves || 0, LOFT_CAP.grain - b.grain);
    if (!n) return loftEnd(g, p, false);
    p.sheaves -= n; b.grain += n;
  } else if (!loftDeposit(g, p, s, r)) return loftEnd(g, p, false);
  if (!b.supplied) pSay(g, p, "loftLoad", true);
  loftSupplied(g, s, p);
  return loftEnd(g, p, true);
}
/* All the way through a pull the goods are still on their shelf or
   with the carrier. If either end goes, no refund is needed. */
function loftTask(g: Game, p: Peasant, k: Task) {
  var s = bSite(g, k.loft), stop = bSite(g, k.stop);
  if (!s?.bins || !stop || ++k.t > 4800 || p.swimming || p.fire || p.panic || !loftSound(g, s) || !loftSound(g, stop))
    return loftEnd(g, p, false);
  if (k.job === "fire" ? !iBlazeOf(g, k.site) : g.blaze.length && k.job !== "meal") return loftEnd(g, p, false);
  if (k.job === "supper" && (!loftInviting(g, s) || s.bins.supper.diners.includes(p.id))) return loftEnd(g, p, false);
  if (k.ear || k.bank) return loftGather(g, p, s, k);
  var sx = stop.hx0 + 2, sy = stop.P - 1;
  var goal = (x: number, y: number) => Math.abs(x - sx) <= 1 && y === sy;
  if (!goal(Math.floor(p.x), Math.floor(p.y)) || !pGround(g, Math.floor(p.x), sy)) {
    var key = "basket" + stop.id;
    pLeg(k, key);
    if (iWalk(g, p, k, key, sx, sy, goal)) return loftEnd(g, p, false);
    return false;
  }
  var base = loftRun(g, s);
  if (!base || (stop !== s && stop !== base && loftRun(g, stop) !== base)) return loftEnd(g, p, false);
  p.idle = 0; p.dir = -1; p.pose = (k.act >> 3) & 1 ? "hammerB" : "hammerA";
  var length = Math.abs(s.P - stop.P);
  k.pull = 24 + length * (length && loftWheel(g, base) ? 1 : 2);
  if (++k.act < k.pull) return true;
  return loftServe(g, p, s, k);
}

/* Back walls, shelves and the winch, drawn behind the walkers. Nothing
   painted here changes the grid, covers a spill or rolls the dice. */
var LOFT_PAINT = {
  stone: hex32("#bfd2de"), timber: hex32("#ee985f"), pantry: hex32("#f7d15c"), cistern: hex32("#52cdf6"),
  rim: hex32("#e7bd86"), dark: hex32("#503124"), wall: hex32("#311f20"), seam: hex32("#24161a"),
  rope: hex32("#a27d50"), brass: hex32("#ffca65"), red: hex32("#ec5944"), white: hex32("#fff2c6"),
  blue: hex32("#2275b2"), iron: hex32("#7694af")
};
function loftPixel(g: Game, x: number, y: number, color: number) {
  var j = y * g.gw + x;
  if (g.m[j] === MAT.EMPTY) g.px[j] = color;
}
function loftShelves(g: Game, s: Site) {
  var b = s.bins, C = LOFT_PAINT, tint = C[s.loft];
  function dot(x: number, y: number, color: number) { loftPixel(g, s.hx0 + x, s.P - y, color); }
  for (var y = 1; y <= 10; y++) for (var x = 1; x <= 9; x++)
    dot(x, y, y % 3 === 1 ? C.seam : C.wall);
  for (x = 2; x <= 8; x++) dot(x, 10, x % 2 ? C.white : tint);
  if (s.loft === "cistern") {
    for (x = 1; x <= 9; x++) dot(x, 2, C.rim);
    for (y = 3; y <= 8; y++) for (x of [2, 8]) dot(x, y, y === 4 || y === 7 ? C.iron : C.rim);
    for (var k = 0; k < b.drops.length; k++) {
      var row = Math.floor(k / 5);
      dot(3 + k % 5, 3 + row, k + 5 >= b.drops.length ? tint : k % 5 === 0 ? C.cistern : C.blue);
    }
    dot(9, 3, C.brass); dot(9, 4, C.red);
  } else if (s.loft === "pantry") {
    for (y of [1, 4, 7]) for (x = 1; x <= 9; x++) dot(x, y, C.rope);
    for (k = 0; k < b.grain; k++) {
      x = 2 + k % 4 * 2; y = 2 + 3 * Math.floor(k / 4);
      dot(x, y, C.brass); dot(x, y + 1, tint); dot(x - 1, y + 1, C.rim);
    }
  } else if (s.loft === "stone") {
    for (y of [1, 6]) for (x = 1; x <= 9; x++) dot(x, y, C.iron);
    for (k = 0; k < b.stone; k++) dot(2 + k % 6, 2 + Math.floor(k / 6), k % 3 ? tint : C.iron);
    for (k = 0; k < b.iron; k++) {
      x = 2 + 3 * (k % 3); y = 7 + Math.floor(k / 3);
      dot(x, y, C.iron); dot(x + 1, y, C.white);
    }
  } else {
    for (y = 1; y <= 8; y++) for (x of [1, 9]) dot(x, y, C.rope);
    for (k = 0; k < b.wood; k++) {
      y = 1 + Math.floor(k / 4); x = 2 + (k % 4) * 2 - y % 2;
      dot(x, y, tint); dot(x + 1, y, y % 2 ? C.rim : C.rope);
    }
  }
}
function loftDraw(g: Game) {
  var C = LOFT_PAINT;
  for (var s of g.sites) {
    if (!s.below || s.handH || s.handD || !(s.done || s.repair)) continue;
    if (s.loft) loftShelves(g, s);
    var X = s.xa - 1;
    for (var y = s.P - 7; y <= s.fy - 7; y++) loftPixel(g, X, y, y % 3 ? C.rope : C.rim);
    loftPixel(g, X, s.P - 7, C.brass);
    if (s.loft) loftPixel(g, X + 1, s.P - 7, C[s.loft]);
    if (loftInviting(g, s)) {
      var at = loftWheel(g, loftBase(g, s)) || loftBase(g, s);
      for (var n = 0; n < 9; n++) loftPixel(g, at.hx0 + 1 + n, at.P - 9 + ((n + (g.tick >> 4)) & 1), n % 2 ? C.white : C.red);
    }
    if (!s.summit) continue;
    var run = loftRun(g, s), pulling = run && g.peasants.some(q => q.task?.loft && q.task.pull && loftBase(g, bSite(g, q.task.loft)) === run);
    var cx = s.lad - s.d, cy = s.P - 6, turn = run ? g.tick / (pulling ? 6 : 25) : 0;
    for (y = cy - 5; y < s.P; y++) loftPixel(g, cx, y, C.rope);
    for (n = 0; n < 4; n++) {
      var angle = turn + n * Math.PI / 2;
      for (var r = 1; r <= 3; r++)
        loftPixel(g, cx + Math.round(Math.cos(angle) * r), cy + Math.round(Math.sin(angle) * r), n % 2 ? C.red : C.white);
    }
    loftPixel(g, cx, cy, C.brass);
    for (n = 1; n <= 3; n++) loftPixel(g, cx + s.d * n, cy - 5 + (n === 3 && (g.tick & 32) ? 1 : 0), C.red);
  }
  for (var p of g.peasants) {
    var k = p.task;
    if (!k?.loft || !k.act || !k.pull || k.ear || k.bank) continue;
    var from = bSite(g, k.loft), to = bSite(g, k.stop);
    if (!from || !to) continue;
    var t = k.act / k.pull;
    if (k.job === "fill" || k.job === "put" || k.job === "reap") t = 1 - t;
    y = Math.round(from.P + (to.P - from.P) * t) - 6;
    for (var x = from.xa - 2; x <= from.xa; x++) {
      loftPixel(g, x, y, C[from.loft]); loftPixel(g, x, y + 1, C.brass);
    }
  }
}
