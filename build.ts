/* =====================================================================
   PLEASAND  --  build.ts

   the peasants build things out of the wood they chop. a log saws into
   four boards; a board makes one cell of plank, door, stairs or bed,
   and a ladder takes one a rung. nothing here can be painted from the
   picker: it is all theirs.

   every job is a SITE: a list of cells (a plan), each one a thing that
   should be in a cell, in the order it goes up. a cell goes in only when
   something solid is already next to it, so walls rise from the ground,
   a bridge grows out from the bank and a ladder climbs its wall. anyone
   with wood can help with anyone's site. the unbuilt part of a plan is
   drawn as a faint blueprint, so you can see what they are up to.

   what they build:
     a house, when they have the wood and no home: a level plot (dug out
     and filled in as needed), a door at each end that only peasants can
     open, a plank roof with a window in the gable that lights up when
     someone is in, and a bed. the two old huts get doors and a bed put in.
     stairs or a ladder up a wall too tall to jump.
     a bridge over a gap too wide to leap, or a pond too wide to bother
     swimming.
   and, with what is built, they live: they sleep in their beds (or on
   the ground, and complain), run home and hide when things go bang, go
   and warm up by a fire when they are cold, climb ladders, and put back
   what burns down. a peasant who has cut a tree down sometimes plants a
   sapling, which grows.

   a site is done when every cell of it is there (or cannot be: a site
   does not fight a pile of sand). a done site is checked now and then:
   a few cells gone and it is reopened, for repairs; most of it gone and
   it is a ruin, and forgotten.
   ===================================================================== */
"use strict";

/* (what this file keeps in g) */
interface Game {
  sid?: number; bmark?: Uint8Array; pondNo?: any; dug?: number; dugSpark?: number; resow?: number; noPlotT?: number;
}
/* (what this file keeps on a villager) */
interface Peasant {
  lump?: number; stone?: any; glass?: number; firebrick?: any; failSite?: number; failT?: number; inBed?: boolean;
  underDeck?: boolean; hid?: number;
}

/* a site: something going up, or up (bNew makes one). kind says what, the rest is that kind's own. each file says here
   what it keeps on one */
interface Site {
  cy?: number; win?: number[];
  plan?: PlanCell[]; cx?: number; stock?: any; owner?: number; kind?: string; hut?: boolean; who?: string; id?: number; helped?: any;
  repair?: boolean; lost?: number; x0?: number; x1?: number; flood?: number; nothing?: number; last?: number; puts?: any;
  done?: boolean; sow?: boolean; quiet?: boolean; redo?: boolean; stone?: boolean; handH?: number; handD?: any;
  y0?: number; y1?: number; handX?: any; handWet?: number; handT?: any; clearNews?: number; bed?: any; F?: any; side?: number;
  t0?: number; ix0?: number; ix1?: number; iy0?: number; noStone?: number; unreached?: number; stoned?: boolean;
}

var B_BOARDS = 4;                 /* boards out of one log */
var B_OPEN = 4;                   /* projects the village will have going at once */
var B_HOUSES = 6;                 /* houses there is room for in a valley this size */
var B_REACH_X = 4.5, B_REACH_UP = 13, B_REACH_DOWN = 2;   /* how far a hammer reaches */
var B_SLEEPY = 9000, B_SLEEP = 1300;                     /* ticks awake before bed, and asleep in it */
var B_CLIMB = 0.25;               /* rows a tick, on a ladder */
var B_LAPS = 2;                   /* times a builder goes down a shaft and up again, for work on its upper level, nothing done there between, before it is no way there */
var B_TURNS = 2;                  /* times a builder on a ladder turns back for another look at work they could not get off to */
var B_LIFT = 1;                   /* and in a lift (mines.ts) */

/* what a cell costs, in boards */
var B_COST = new Float32Array(NMAT);
B_COST[MAT.PLANK] = B_COST[MAT.DOOR] = B_COST[MAT.STAIRS] = B_COST[MAT.BED] = B_COST[MAT.WOOD] = 1;
B_COST[MAT.LADDER] = 1 / 3;
B_COST[MAT.GRATE] = 1;            /* three slatted boards cover a rain drain */
B_COST[MAT.LAMP] = 1;             /* a lantern: a board's worth of frame, round a little oil */
B_COST[MAT.TRESTLE] = 0.5;        /* a cell of a platform's leg: two of them a board (platforms.ts) */
/* (tilling a field and sowing it cost nothing but the work: SOIL and CROP are free) */
/* and the things that are not made of wood (mines.ts): what they are made of, and how much of it a cell takes. a stone
   dresses into two blocks, an iron bar into five lengths of girder, and a nugget of gold casts five cells of bell */
var B_RES = [], B_AMT = new Float32Array(NMAT);
for (var bv = 0; bv < NMAT; bv++) if (B_COST[bv]) { B_RES[bv] = "wood"; B_AMT[bv] = B_COST[bv]; }
B_RES[MAT.BRICK] = "stone"; B_AMT[MAT.BRICK] = 0.5;
B_RES[MAT.GIRDER] = "iron"; B_AMT[MAT.GIRDER] = 0.2;
B_RES[MAT.VALVE] = "iron"; B_AMT[MAT.VALVE] = 0.2;
B_RES[MAT.GOLD] = "gold"; B_AMT[MAT.GOLD] = 0.2;
B_RES[MAT.GLASS] = "glass"; B_AMT[MAT.GLASS] = 1;   /* (a pane of glass a cell: leftovers.ts) */
/* (and the great works, wonders.ts: a pail of wet concrete pours five cells, a stained pane is a cell, and so is a
   firebrick. a plate is cast at the foundry, a fifth of a bar) */
B_RES[MAT.CONCRETE] = "mortar"; B_AMT[MAT.CONCRETE] = 1;
B_RES[MAT.STAINED] = "stained"; B_AMT[MAT.STAINED] = 1;
B_RES[MAT.FIREBRICK] = "firebrick"; B_AMT[MAT.FIREBRICK] = 1;
B_RES[MAT.METAL] = "plate"; B_AMT[MAT.METAL] = 1;   /* (a rocket's hull: and its engine bell, which says so itself. heavens.ts) */
var B_KINDS = ["wood", "stone", "iron", "gold", "glass", "firebrick", "stained", "plate", "bell"];
/* what a spade can shift: loose stuff, and greenery */
var B_DIG = new Uint8Array(NMAT);
[...MEADOW, MAT.PIP, MAT.KINDLING, MAT.SAND, MAT.ASH, MAT.SNOW, MAT.SALT, MAT.SEED, MAT.PLANT, MAT.FLOWER, MAT.PACKSNOW, MAT.TURF, MAT.RUBBLE,
 MAT.SOAP, MAT.MUD, MAT.SPRINGMOSS, MAT.GLOWCAP, MAT.PUFFBALL,
 MAT.PEARL, MAT.PUMICE,
 MAT.FLOUR, MAT.SUGAR, MAT.PEPPER, MAT.DOUGH, MAT.BREAD, MAT.SULFUR, MAT.THERMITE].forEach(function (v) { B_DIG[v] = 1; });   /* (the sundries' powders: sundries.ts) */
/* where a board can go: thin air. not into a flame */
var B_AIR = new Uint8Array(NMAT);
[MAT.EMPTY, MAT.SMOKE, MAT.STEAM, MAT.GAS, MAT.LITTER, MAT.FOAM, MAT.FUMES, MAT.SPORES, MAT.STINK].forEach(function (v) { B_AIR[v] = 1; });
/* liquid that can be shoved out of the way of a board, rather than waited on for ever (bSoak, bShove): not lava, which
   would only set it alight, and not wet concrete, which is held in its form (wonders.ts) */
var B_SHOVE = new Uint8Array(NMAT);
[MAT.WATER, MAT.SALTWATER, MAT.OIL, MAT.ACID, MAT.QUICKSILVER].forEach(function (v) { B_SHOVE[v] = 1; });
/* what a hoe turns into tilled earth where it lies, rather than shovelling it away */
var B_TILL = new Uint8Array(NMAT); B_TILL[MAT.SAND] = B_TILL[MAT.ASH] = B_TILL[MAT.TURF] = 1;

P_SAY.build = ["*tap tap tap*", "hammer time", "measure twice, cut once", "nearly there", "who needs an architect",
  "it's not crooked, it's rustic", "mind your thumbs", "OW. MY THUMB", "a bit to the left", "*whistles*", "solid work"];
P_SAY.dig = ["dig dig dig", "foundations first", "sand. everywhere", "*shovel*", "this is the boring bit"];
P_SAY.planHouse = ["i'm building a house!", "this looks like a nice spot", "time to settle down",
  "location, location, location", "a house! with a door!"];
P_SAY.planStairs = ["someone should put stairs here", "enough with the ninja rope", "stairs. i'll build stairs"];
P_SAY.planLadder = ["this wants a ladder", "a ladder, right here", "up we go. properly"];
P_SAY.planBridge = ["we need a bridge", "a bridge, right here", "i'm not swimming that", "mind the gap"];
P_SAY.help = ["i'll help!", "need a hand?", "teamwork!", "pass me a nail", "many hands"];
P_SAY.built = ["ta-da!", "nailed it", "built to last", "a masterpiece", "that'll do", "i built that!"];
P_SAY.homeDone = ["home sweet home", "my own house!", "and it has a door!", "nobody touch it", "a roof over my head"];
P_SAY.nowood = ["out of wood", "need more logs", "back to the woods", "who's got planks?"];
P_SAY.safe = ["safe!", "lock the door", "i'll wait it out in here", "nobody's home", "not coming out"];
P_SAY.home = ["home!", "honey, i'm home", "ahh, indoors", "home sweet home"];
P_SAY.sleep = ["zzz", "z z z", "*snore*", "zzzz", "mmm... sand...", "*mumble mumble*"];
P_SAY.wake = ["*yawn*", "what a sleep", "morning!", "i had the strangest dream", "five more minutes"];
P_SAY.bed = ["bedtime", "so sleepy", "*yawn*", "nighty night"];
P_SAY.nap = ["just a quick nap", "so... sleepy...", "i'll just lie here"];
P_SAY.backache = ["my back", "should've built a bed", "the ground is lumpy", "slept funny"];
P_SAY.lostHome = ["MY HOUSE!", "NOOO MY HOUSE", "i just built that", "WHO DID THIS", "we'll rebuild"];
P_SAY.repair = ["needs a patch", "fixing it up", "good as new", "who did this", "*tap tap*"];
P_SAY.plant = ["for the grandchildren", "grow, little tree", "one chopped, one planted", "a tree for the village"];
P_SAY.warm = ["ahh, warm", "that's better", "toasty", "warming my hands", "lovely fire"];
P_SAY.moveIn = ["a new home!", "it's a bit dusty", "i'll take it", "mine now"];
P_SAY.climb = ["up the ladder", "one rung at a time", "don't look down", "ladders!"];

P_ACHIEVE.house = ["HOME SWEET HOME", "a peasant built a house. with a door"];
P_ACHIEVE.village = ["A REAL VILLAGE", "three new houses. somebody call it a town"];
P_ACHIEVE.bridge = ["BRIDGE BUILDERS", "no more swimming to work"];
P_ACHIEVE.stairs = ["STAIRWAY", "one step at a time"];
P_ACHIEVE.ladder = ["UP THE LADDER", "a ladder. ninjas everywhere are disappointed"];
P_ACHIEVE.door = ["DOORS!", "the old hut has doors now. very exclusive"];
P_ACHIEVE.ruin = ["PROPERTY DAMAGE", "somebody's house is gone"];
P_ACHIEVE.rebuilt = ["WE'LL REBUILD", "the village patched up what you broke"];
P_ACHIEVE.tree = ["TREE HUGGER", "a sapling grew into a tree"];

/* -------------------------------------------------------------------
   SITES
   ------------------------------------------------------------------- */
/* one cell of a plan: put v (with aux a, shade sh, or any shade if sh < 0) at (x, y), in phase ph. v EMPTY means dig it out */
/* one cell of a plan. (and what some kinds of site keep on a cell of theirs) */
interface PlanCell {
  i: number; v: number; a: number; sh: number; ph: number;
  wet?: boolean; clear?: boolean; silt?: boolean; mine?: boolean; drive?: any; bed?: any; res?: any; cost?: number;
  rx?: number; ru?: number; wait?: any; redo?: any; drain?: any; once?: any; strip?: any; rk?: any; off?: any;
  lostAt?: number; lostF?: number; lostN?: number;   /* (a great work's cell nobody can get to: wonders.ts wLost) */
  paint?: any; gild?: any; alt?: any; soak?: number; sealed?: number; letBe?: number;
}
function bE(g: Game, x: number, y: number, v: number, ph: number, a?: number, sh?: number): PlanCell { return { i: y * g.gw + x, v: v, a: a || 0, sh: sh == null ? -1 : sh, ph: ph }; }
function bNew(g: Game, kind: string, p: Peasant, plan: PlanCell[], box: number[], extra?: Record<string, any>) {
  var s: Site = { id: ++g.sid, kind: kind, nothing: 0, owner: p ? p.id : 0, who: p ? p.short : "", plan: plan,
            x0: box[0], y0: box[1], x1: box[2], y1: box[3], done: false, repair: false, t0: g.tick, last: g.tick, helped: {}, lost: 0 };
  var k: any;
  for (k in extra) s[k] = extra[k];
  /* (a great work: its box takes in all of its plan below and to the sides, a terrace made up under it, say, which is
     nobody else's ground; and a puddle where any of it goes, or a pond come up over a beach, is no matter: the stone
     goes in, and the water out of its way. otherwise it waits for ever for the water to go. wonders.ts) */
  if (s.wonder) for (k = 0; k < plan.length; k++) {
    var px = plan[k].i % g.gw, py = (plan[k].i / g.gw) | 0;
    if (plan[k].v === MAT.EMPTY) continue;
    plan[k].wet = true;
    s.x0 = Math.min(s.x0, px); s.x1 = Math.max(s.x1, px); s.y1 = Math.max(s.y1, py);
  }
  s.cx = (s.x0 + s.x1 + 1) / 2; s.cy = (s.y0 + s.y1 + 1) / 2;
  g.sites.push(s);
  bMark(g, s, 1);
  if (g.hill && (kind === "farm" || kind === "house")) hlCede(g, s);   /* (on the hill's tread: hill.ts) */
  return s;
}
/* every cell in a plan is marked, so that nobody chops up somebody's house for firewood */
function bMark(g: Game, s: Site, on: number) {
  if (!g.bmark || g.bmark.length !== g.m.length) g.bmark = new Uint8Array(g.m.length);
  for (var k = 0; k < s.plan.length; k++) if (s.plan[k].v !== MAT.EMPTY) g.bmark[s.plan[k].i] = on;
}
/* a site given up: what was on its pile goes back into p's pockets, not into thin air */
function bNearestLiving(g: Game, s: Site) {
  var best = null, bd = 1e9;
  for (var k = 0; k < g.peasants.length; k++) { var q = g.peasants[k], d = Math.abs(q.x - s.cx); if (!q.dead && d < bd) { bd = d; best = q; } }
  return best;
}
function bGiveBack(s: Site, p: Peasant) {
  if (!s.stock || !p) return;
  for (var r in s.stock) {
    if (!(s.stock[r] > 0)) continue;
    if (r === "wood") p.boards = (p.boards || 0) + s.stock.wood; else p[r] = hardyPocket(r, (p[r] || 0) + s.stock[r], p[r] || 0);
    if (r === "stone" && s.hill) p.rubble = 1;   /* (the hill's stone is the heap's, and goes back to it: hill.ts) */
    if (r === "stained") bTints(s, p, s.stock[r]);
    s.stock[r] = 0;
  }
}
function bRemove(g: Game, idx) {
  var s = g.sites[idx];
  /* (knocked down by the sky, its ruin waiting on a fire to go out meanwhile: what came to it since, back. cursor.ts) */
  if (s.curBy === "raze" && s.stock) { var gb = bNearestLiving(g, s); if (gb) bGiveBack(s, gb); }
  if (s.bins) loftLost(g, s);
  if (s.ceded) hlUncede(g, s);   /* (the hill's cells under a field on its tread, given back: hill.ts) */
  g.sites.splice(idx, 1);
  /* An unfinished dome, lift or bell has lost what held it up.
     A bell may hang from the lift itself. Return each site's pile
     and let its surviving pieces fall, as when a house moves. */
  if (s.platform && s.kind === "tower") {
    var lift = g.sites.find(t => t.kind === "lift" && t.on === s.id);
    for (var j = g.sites.length - 1; j >= 0; j--) {
      var hung = g.sites[j];
      if (hung.tower !== s.id && hung !== lift &&
          !(hung.kind === "bell" && (hung.on === s.id || (lift && hung.on === lift.id)))) continue;
      bGiveBack(hung, bNearestLiving(g, hung));
      if (hung.tower === s.id) { bRemove(g, j); loftCrumble(g, hung); }
      else handFall(g, j);
    }
  }
  if (s.kind === "storey" && !s.done) sUnplan(g, s);   /* (a flat given up: the roof it was to replace is the house's again. storeys.ts) */
  /* (and whoever was on their way to it, or at it, stops: there is nothing there to do now) */
  for (var q = 0; q < g.peasants.length; q++) {
    var t = g.peasants[q].task;
    if (t?.loft && (t.loft === s.id || t.stop === s.id || t.work === s.id || t.farm === s.id)) {
      loftEnd(g, g.peasants[q], false);
      continue;
    }
    if (t && ((t.site === s.id && t.kind !== "sow" && t.kind !== "till" && t.kind !== "water" && t.kind !== "shoo" && t.kind !== "hlreap") || t.field === s.id || t.pond === s.id)) {
      if (t.kind === "cbail" && g.peasants[q].pail) mTipOut(g, g.peasants[q], t, true);   /* (a pail of the crypt's water, carried: tipped out, not lost. monuments.ts) */
      g.peasants[q].task = null;
    }
  }
  bMark(g, s, 0);
  for (var k = 0; k < g.sites.length; k++) bMark(g, g.sites[k], 1);   /* (where two plans shared a cell) */
  if ((s.below || s.commissioned || s.platform) && s.curBy !== "raze") loftCrumble(g, s);
  lMarkMen(g);   /* (and the snowmen, which are nobody's to dig up: leftovers.ts) */
  if (s.whole) hlRuined(g, s);   /* (the hill gone: hill.ts) */
  /* (a first platform, or a bridge, given up before it was ever finished takes its rungs and boards with it, as a flight does: skyward.ts) */
  if (SKYWARD && g.know.deck && s.kind === "deck" && !s.done && !s.repair && !s.below && !s.commissioned && s.curBy !== "raze") loftCrumble(g, s);
  /* (a floor given up before it was up: its stack may take another once rested, not when this one would have been up) */
  if (SKYWARD && g.know.deck && s.kind === "deck" && s.below && !s.done) {
    var base = loftBase(g, s);
    if (base && base !== s && base.loftAfter > g.tick + SKY_REST) base.loftAfter = g.tick + SKY_REST;
  }
}
function bMarked(g: Game, x: number, y: number) { return !!(g.bmark && x >= 0 && y >= 0 && x < g.gw && y < g.gh && g.bmark[y * g.gw + x]); }
/* anything of anybody's in column x, rows a .. b: bMarked of any of them. with a plot's share S (wonders.ts W_GSHARE), each
   column's marks are counted down it once and remembered while the plotting lasts (nothing is marked or let go while a
   plot is looked for), so a column is a subtraction */
function bMarkedCol(g: Game, S, x: number, a, b) {
  var bm = g.bmark, gw = g.gw, gh = g.gh, y, n, base, mk;
  if (!bm || x < 0 || x >= gw) return false;
  a = Math.max(a, 0); b = Math.min(b, gh - 1);
  if (a > b) return false;
  if (!S) { for (y = a; y <= b; y++) if (bm[y * gw + x]) return true; return false; }
  if (!S.mk || S.mkOf !== bm) { S.mk = new Uint16Array(gw * (gh + 1)); S.mkSeen = new Uint8Array(gw); S.mkOf = bm; }
  base = x * (gh + 1); mk = S.mk;
  if (!S.mkSeen[x]) {
    for (n = 0, mk[base] = 0, y = 0; y < gh; y++) { if (bm[y * gw + x]) n++; mk[base + y + 1] = n; }
    S.mkSeen[x] = 1;
  }
  return mk[base + b + 1] !== mk[base + a];
}
var B_SITE_CACHE: { g: Game; len: number; sid: number; gen: number; first: Site; last: Site; map: Map<number, Site> } = { g: null, len: -1, sid: -1, gen: -1, first: null, last: null, map: new Map() };
function bSite(g: Game, id: number) {
  var sites = g.sites, len = sites.length;
  if (len <= 8) {
    for (var k = 0; k < len; k++) if (sites[k].id === id) return sites[k];
    return null;
  }
  var c = B_SITE_CACHE, first = sites[0], last = sites[len - 1];
  if (c.g !== g || c.len !== len || c.sid !== g.sid || c.gen !== SAVE_GEN || c.first !== first || c.last !== last) {
    c.g = g; c.len = len; c.sid = g.sid; c.gen = SAVE_GEN; c.first = first; c.last = last;
    var map = c.map; map.clear();
    for (var j = 0; j < len; j++) map.set(sites[j].id, sites[j]);
  }
  return c.map.get(id) || null;
}
function bOwner(g: Game, s: Site) {
  if (!s.owner) return null;
  for (var k = 0; k < g.peasants.length; k++) { var q = g.peasants[k]; if (q.id === s.owner && !q.dead) return q; }
  return null;
}
/* their house, if they still have one */
function bHome(g: Game, p: Peasant) {
  if (!p.home) return null;
  var s = bSite(g, p.home);
  if (!s || s.owner !== p.id) { p.home = 0; return null; }
  return s;
}
function bLabel(s: Site) {
  if (s.kind === "storey") return sLabel(s);   /* (a flat, over somebody's house: storeys.ts) */
  if (s.kind === "deck") return plLabel(s);     /* (platforms.ts) */
  if (s.hill || s.kind === "rubble") return hlLabel(s);   /* (hill.ts) */
  var what = s.hut ? "hut" : "house";
  if (s.kind === "house") return s.who ? pTitle(s.who) + "'s " + what : "the empty " + what;
  return (iLabel(s) || "the " + s.kind) + (s.platform ? " on a platform" : "");
}
/* a field's cell of sand or ash, to be tilled where it lies */
function bTill(g: Game, e) { return e.v === MAT.SOIL && B_TILL[g.m[e.i]] === 1; }
/* is this cell of the plan as it should be. (a cell of a mine is not dug until the rock is out of it, too) */
/* (a log that has fallen into somewhere meant to be dug out, the head of a mine say, is in the way too: chopped out) */
/* (and a puddle in a mine, say a spilled bucket sitting on the top rung of the ladder, is bailed out: drain) */
/* (and concrete is in once it is poured: wet, it is setting. wonders.ts) */
function bOk(g: Game, e) { var c = g.m[e.i]; if (e.off > g.tick) return true; if (e.strip) return !!e.gone; return e.v === MAT.EMPTY ? (e.once && P_LEAF[c] ? true : !B_DIG[c]) && !(e.mine && ROCK[c]) && !(c === MAT.WOOD && !bMarkedOther(g, e)) && !(e.drain && LIQUID[c]) : c === e.v || (e.v === MAT.CONCRETE && c === MAT.MORTAR); }
/* is the cell of an empty entry some other site's (a log that is somebody's cross is not in anybody's way) */
function bMarkedOther(g: Game, e) { return !!(g.bmark && g.bmark[e.i]); }
/* could it be put right now: a board needs thin air to go into, or something loose they can shovel out of the way first */
function bFree(g: Game, e) {
  var c = g.m[e.i];
  if (c === MAT.EMPTY && !e.dry && e.v !== MAT.SOIL && e.v !== MAT.CROP) return true;
  if (e.dry) for (var u = e.i - g.gw, n = 0; u >= 0 && n < 12; u -= g.gw, n++) {   /* nobody digs under water (a pond's floor): not with water over it, */
    if (LIQUID[g.m[u]]) return false;                                            /* or over sand that is under it */
    if (!B_DIG[g.m[u]]) break;
  }
  if (e.v === MAT.SOIL) return B_TILL[c] === 1;                                  /* earth is tilled where it lies, never brought */
  if (c === MAT.WOOD && e.v !== MAT.EMPTY && e.v !== MAT.WOOD) return true;       /* a fallen log where a board goes: chopped out first */
  if (e.v === MAT.CROP && g.m[e.i + g.gw] !== MAT.SOIL) return false;            /* and wheat is sown in earth */
  if (HARDY && e.v === MAT.CROP && c === MAT.WATER) return hardyShovable(g, e.i);   /* (a furrow drowned in fresh water: sown, the water shoved out of it, if it has somewhere to go. hardy.ts) */
  if (e.redo && c === MAT.PLANK) return true;                                    /* a board to be re-laid in stone (mines.ts) */
  if (e.over && (c === MAT.PLANK || c === MAT.BRICK)) return true;               /* a hatch cut in a ceiling (storeys.ts) */
  if (e.gild && c === MAT.BRICK) return true;                                    /* a stone stand-in, to be gilded (wonders.ts) */
  if (e.v === MAT.STAINED && c === MAT.GLASS) return true;                       /* coloured glass melted and set plain: the glazier (monuments.ts) */
  if (e.wet && B_SHOVE[c] === 1) return true;                                        /* a great work's stone goes in where a puddle is (wonders.ts) */
  if (bStray(g, e, c)) return true;                                              /* wheat where nobody is growing it: pulled up */
  return e.v === MAT.EMPTY || B_AIR[c] === 1 || B_DIG[c] === 1;
}
/* wheat (or a green shoot of it) in a cell of the plan where something else goes, and not in anybody's field: a stalk
   left standing when a field was dug up, say, or one come up somewhere it was never sown. it is pulled up (bDig) */
function bStray(g: Game, e, c: number) {
  if ((c !== MAT.CROP && c !== MAT.WHEAT) || e.v === MAT.CROP || e.v === MAT.EMPTY) return false;
  return !bSiteAround(g, e.i % g.gw, (e.i / g.gw) | 0, "farm", 0);
}
/* a board needs something solid next to it (corners count) */
function bSupported(g: Game, e) {
  if (e.v === MAT.EMPTY) return true;
  var gw = g.gw, i = e.i, x = i % gw, y = (i / gw) | 0;
  if (y >= g.gh - 1) return true;
  if (x > 0 && x < gw - 1 && y > 0) {
    var m = g.m, up = i - gw, dn = i + gw;
    return !!(SOLID[m[up - 1]] || SOLID[m[up]] || SOLID[m[up + 1]] ||
              SOLID[m[i - 1]]  ||                  SOLID[m[i + 1]] ||
              SOLID[m[dn - 1]] || SOLID[m[dn]] || SOLID[m[dn + 1]]);
  }
  var dx, dy;
  for (dy = -1; dy <= 1; dy++) for (dx = -1; dx <= 1; dx++) if ((dx || dy) && SOLID[pCell(g, x + dx, y + dy)]) return true;
  return false;
}
function bReach(g: Game, p: Peasant, e) {
  var gw = g.gw, x = e.i % gw, y = (e.i / gw) | 0, fy = Math.floor(p.y);
  /* (a great work can say it is reached from further off: leaning out from a gantry, say. heavens.ts) */
  return Math.abs(x + 0.5 - p.x) <= (e.rx || B_REACH_X) && y >= fy - (e.ru || B_REACH_UP) && y <= fy + (e.rd || B_REACH_DOWN);
}
/* the next cell to do: the earliest phase with work left in it, and in that, the first cell that can go in now and is
   within reach of p; failing that, the nearest one to p. null when there is nothing left that can be done */
var B_PLAN_IDX = new WeakMap<any[], {
  len: number; f0: any; fn: any; ph0: number; phn: number;
  buckets: { ph: number; entries: any[]; iArr: Int32Array; simple: boolean }[];
}>();
function bPlanIdx(P: any[]) {
  var n = P.length, idx = B_PLAN_IDX.get(P);
  if (idx && idx.len === n && idx.f0 === P[0] && idx.fn === P[n - 1] && idx.ph0 === P[0].ph && idx.phn === P[n - 1].ph) return idx;
  var byPh = new Map<number, any[]>(), k, e, ph;
  for (k = 0; k < n; k++) {
    e = P[k]; ph = e.ph;
    var arr = byPh.get(ph);
    if (!arr) { arr = []; byPh.set(ph, arr); }
    arr.push(e);
  }
  var phs = Array.from(byPh.keys()).sort(function (a, b) { return a - b; });
  var buckets = new Array(phs.length);
  for (k = 0; k < phs.length; k++) {
    var entries = byPh.get(phs[k]), bn = entries.length;
    var iArr = new Int32Array(bn), simple = true;
    for (var j = 0; j < bn; j++) {
      e = entries[j];
      iArr[j] = e.i;
      if (e.strip || e.v === MAT.EMPTY || e.v === MAT.CONCRETE) simple = false;
    }
    buckets[k] = { ph: phs[k], entries: entries, iArr: iArr, simple: simple };
  }
  idx = { len: n, f0: P[0], fn: P[n - 1], ph0: P[0].ph, phn: P[n - 1].ph, buckets: buckets };
  B_PLAN_IDX.set(P, idx);
  return idx;
}
function bNext(g: Game, s: Site, p: Peasant) {
  var P = s.plan, n = P.length, ph = 1e9, k, e, m = g.m, tick = g.tick, gw = g.gw, c;
  if (s.tower && hTowerDown(g, s)) return null;
  if (s.platform && !plStanding(g, s)) n = s.platform.count;
  /* (a great work: what there is the makings for on the pile, or in their pockets, before what there is not. otherwise a
     crew that comes at it from the side where the firebrick goes is turned away, time after time, short of firebrick,
     from the stone that is waiting the other end. wonders.ts) */
  var wantPay = !!(p && s.wonder), hasPay = false, donePh = false;
  var reachPay = null, bestPay = null, bestPayD = 1e9;
  var reachAny = null, bestAny = null, bestAnyD = 1e9;
  var px = p ? p.x : 0, py = p ? p.y : 0, fy = p ? Math.floor(py) : 0;
  if (n === P.length && n > 16) {
    var buckets = bPlanIdx(P).buckets, nb = buckets.length, bi, j, bn, b, entries, iArr;
    for (bi = 0; bi < nb; bi++) {
      b = buckets[bi]; entries = b.entries; bn = entries.length;
      j = 0;
      if (b.simple) {
        iArr = b.iArr;
        for (; j < bn; j++) if (m[iArr[j]] !== entries[j].v) break;
        if (j === bn) continue;
      }
      var foundFree = false;
      for (; j < bn; j++) {
        if (donePh) break;
        e = entries[j];
        if (e.wait > tick || e.off > tick) continue;
        c = m[e.i];
        if (!e.strip) {
          if (e.v !== MAT.EMPTY) { if (c === e.v || (e.v === MAT.CONCRETE && c === MAT.MORTAR)) continue; }
          else if (c === MAT.EMPTY || bOk(g, e)) continue;
        } else if (e.gone) continue;
        if (foundFree && !wantPay && bestAny !== null) {
          var x0 = e.i % gw, y0 = (e.i / gw) | 0, adx = Math.abs(x0 + 0.5 - px);
          if (adx + Math.abs(y0 - py) >= bestAnyD && !(adx <= (e.rx || B_REACH_X) && y0 >= fy - (e.ru || B_REACH_UP) && y0 <= fy + (e.rd || B_REACH_DOWN))) continue;
        }
        if (!bFree(g, e)) continue;
        foundFree = true;
        if (!bSupported(g, e)) continue;
        if (!p) { bestAny = e; donePh = true; break; }
        var x = e.i % gw, y = (e.i / gw) | 0;
        if (wantPay && bCanPay(g, p, s, e)) {
          hasPay = true;
          if (Math.abs(x + 0.5 - px) <= (e.rx || B_REACH_X) && y >= fy - (e.ru || B_REACH_UP) && y <= fy + (e.rd || B_REACH_DOWN)) {
            reachPay = e; donePh = true; break;
          } else {
            var dp = Math.abs(x + 0.5 - px) + Math.abs(y - py);
            if (dp < bestPayD) { bestPayD = dp; bestPay = e; }
          }
        } else if (!hasPay && !reachAny) {
          if (Math.abs(x + 0.5 - px) <= (e.rx || B_REACH_X) && y >= fy - (e.ru || B_REACH_UP) && y <= fy + (e.rd || B_REACH_DOWN)) {
            reachAny = e; if (!wantPay) { donePh = true; break; }
          } else {
            var da = Math.abs(x + 0.5 - px) + Math.abs(y - py);
            if (da < bestAnyD) { bestAnyD = da; bestAny = e; }
          }
        }
      }
      if (foundFree) return hasPay ? (reachPay || bestPay) : (reachAny || bestAny);
    }
    return null;
  }
  for (k = 0; k < n; k++) {
    e = P[k];
    var eph = e.ph;
    if (eph > ph || (donePh && eph === ph)) continue;
    if (e.wait > tick || e.off > tick) continue;
    c = m[e.i];
    if (!e.strip) {
      if (e.v !== MAT.EMPTY) { if (c === e.v || (e.v === MAT.CONCRETE && c === MAT.MORTAR)) continue; }
      else if (c === MAT.EMPTY || bOk(g, e)) continue;
    } else if (e.gone) continue;
    /* same phase as an already-found supported candidate (non-wonder): prune before bFree/bSupported if out of reach and no closer */
    if (eph === ph && !wantPay && bestAny !== null) {
      var x0 = e.i % gw, y0 = (e.i / gw) | 0, adx = Math.abs(x0 + 0.5 - px);
      if (adx + Math.abs(y0 - py) >= bestAnyD && !(adx <= (e.rx || B_REACH_X) && y0 >= fy - (e.ru || B_REACH_UP) && y0 <= fy + (e.rd || B_REACH_DOWN))) continue;
    }
    if (!bFree(g, e)) continue;
    if (eph < ph) {
      ph = eph; hasPay = false; donePh = false;
      reachPay = bestPay = reachAny = bestAny = null;
      bestPayD = bestAnyD = 1e9;
    }
    if (!bSupported(g, e)) continue;
    if (!p) { bestAny = e; donePh = true; continue; }
    var x = e.i % gw, y = (e.i / gw) | 0;
    if (wantPay && bCanPay(g, p, s, e)) {
      hasPay = true;
      if (Math.abs(x + 0.5 - px) <= (e.rx || B_REACH_X) && y >= fy - (e.ru || B_REACH_UP) && y <= fy + (e.rd || B_REACH_DOWN)) {
        reachPay = e; donePh = true;
      } else {
        var dp = Math.abs(x + 0.5 - px) + Math.abs(y - py);
        if (dp < bestPayD) { bestPayD = dp; bestPay = e; }
      }
    } else if (!hasPay && !reachAny) {
      if (Math.abs(x + 0.5 - px) <= (e.rx || B_REACH_X) && y >= fy - (e.ru || B_REACH_UP) && y <= fy + (e.rd || B_REACH_DOWN)) {
        reachAny = e; if (!wantPay) donePh = true;
      } else {
        var da = Math.abs(x + 0.5 - px) + Math.abs(y - py);
        if (da < bestAnyD) { bestAnyD = da; bestAny = e; }
      }
    }
  }
  if (ph === 1e9) return null;
  return hasPay ? (reachPay || bestPay) : (reachAny || bestAny);
}
function bWaiting(g: Game, s: Site) {
  for (var k = 0; k < s.plan.length; k++) if (s.plan[k].wait > g.tick && !bOk(g, s.plan[k])) return true;
  return false;
}
/* water (or oil, say) standing where a board goes (a pond come up over the step at the end of a bridge, a puddle on a step): waited
   for a while, as it may yet run off. a cell that is still under water after B_SOAK has the board put in all the same,
   and the water shoved out of its way (bPlace, bShove), as a great work's stone is. true while any of it is still being
   waited for, which is waiting and not being stuck. (and shut in, the water, with nowhere to shove it: that cell is let
   be, B_LETBE, as a stone in the way would be: not put in, and not in the way of the rest being done. bPlace,
   bFinished. the wait goes on whether anybody is there or not: buildStep) (not down a mine: a flooded mine is let be, and written off, by its
   own clock. mines.ts. nor wheat, which is sown in wet earth) */
var B_SOAK = 600, B_LETBE = 12000;
function bSoak(g: Game, s: Site) {
  if (s.mine || s.kind === "mine" || s.kind === "tunnel") return false;
  var any = false;
  for (var k = 0; k < s.plan.length; k++) {
    var e = s.plan[k];
    if (e.v === MAT.EMPTY || e.v === MAT.CROP || e.v === MAT.SOIL) continue;
    if (B_SHOVE[g.m[e.i]] !== 1 || e.sealed > g.tick) { if (e.soak) { e.soak = 0; e.wet = false; } continue; }   /* (run off: the wait starts again next time. a great work's own wet has no soak, and stays) */
    if (e.wet) { if (e.soak) any = true; continue; }   /* (a great work's is wet from the start: wonders.ts) */
    if (!(e.soak > 0)) e.soak = Math.max(1, g.tick);   /* (0 is not waiting) */
    if (g.tick - e.soak >= B_SOAK) e.wet = true;
    any = true;
  }
  return any;
}
/* finished: nothing left that could be done. liquids and fire only block a board for now: wait for them, rather
   than declaring a repair done without putting anything back, then reopening it as soon as the water moves on.
   permanent obstacles are still left alone, as is digging that cannot be done under water. */
function bFinished(g: Game, s: Site) {
  if ((s.platform && !plStanding(g, s)) || (s.tower && hTowerDown(g, s))) return false;
  for (var k = 0; k < s.plan.length; k++) {
    var e = s.plan[k], c = g.m[e.i];
    if (!bOk(g, e) && (bFree(g, e) || (e.v !== MAT.EMPTY && (LIQUID[c] || c === MAT.FIRE || c === MAT.EMBER) && !(e.sealed > g.tick)))) return false;
  }
  return true;
}
/* anybody (peasant or duck) standing in the cell, which a board would bury. doors and ladders they can share */
function bInTheWay(g: Game, e, side: boolean, by: Peasant) {
  if (P_PASS[e.v] || P_LEAF[e.v] || e.v === MAT.EMPTY) return null;   /* (a seed goes in at anybody's feet) */
  var gw = g.gw, x = e.i % gw, y = (e.i / gw) | 0, k, q;
  for (k = 0; k < g.peasants.length; k++) {
    q = g.peasants[k];
    /* (side: nor right beside them, a great work's: a wall each side of somebody in a slot one wide, the pipes of an
       organ say, and there they are for good. not beside its builder up a ladder, who is not going anywhere. wonders.ts) */
    if (!q.dead && q.state !== "space" && Math.abs(Math.floor(q.x) - x) <= (side && !(q === by && q.climb) ? 1 : 0) && y <= q.y + 0.5 && y >= q.y - 8.5) return q;
  }
  for (k = 0; k < g.ducks.length; k++) {
    q = g.ducks[k];
    if (!q.dead && Math.abs(q.x - x - 0.5) < 2 && y <= q.y + 0.5 && y >= q.y - 3.5) return q;
  }
  return null;
}
/* projects under way. a field being sown is not one: it wants no wood, and is never long about it */
/* (nor is a great work: wonders.ts. the graves, the bell and the mending are never held up by one) */
function bOpenCount(g: Game) { var n = 0; for (var k = 0; k < g.sites.length; k++) if (!g.sites[k].done && !g.sites[k].free && !g.sites[k].wonder) n++; return n; }
function bHouses(g: Game) { var n = 0; for (var k = 0; k < g.sites.length; k++) if (g.sites[k].kind === "house" && !g.sites[k].dug) n++; return n; }   /* (not a room in the hill: hill.ts) */
function bAlive(g: Game) { var n = 0; for (var k = 0; k < g.peasants.length; k++) if (!g.peasants[k].dead) n++; return n; }
/* A raised building has two boxes. Keep the legs and ladder clear of
   later plots without moving the building's own walls or floor. */
function bOverlaps(s: Site, xa: number, ya: number, xb: number, yb: number) {
  if (xb >= s.x0 && xa <= s.x1 && yb >= s.y0 && ya <= s.y1) return true;
  var f = s.platform;
  return !!f && xb >= f.xa && xa <= f.xb && yb >= f.F - 9 && ya <= f.bottom;   /* headroom on the landing */
}
/* the site of a kind whose box (and a little round it) holds (x, y) */
function bSiteAround(g: Game, x: number, y: number, kind: string, pad: number) {
  pad = pad == null ? 3 : pad;
  for (var k = 0; k < g.sites.length; k++) {
    var s = g.sites[k];
    /* (a foundry's roof and chimney, too, as high as it goes: nobody plans a stair, a ladder or anything onto them. its
       sides are cool) */
    var yt = pad > 0 && s.kind === "foundry" ? s.y0 - 16 : s.y0 - pad;
    if (!kind && s.platform && bOverlaps(s, x - pad, y - pad, x + pad, y + pad)) return s;
    if ((!kind || s.kind === kind) && x >= s.x0 - pad && x <= s.x1 + pad && y >= yt && y <= s.y1 + pad) return s;
  }
  return null;
}
/* the stone still to go into house s goes in as planks instead (what is re-laid already stays stone) */
function bUnstone(g: Game, s: Site) {
  for (var k = 0; k < s.plan.length; k++) {
    var e = s.plan[k];
    if (e.v === MAT.BRICK && !bOk(g, e)) { e.v = MAT.PLANK; e.redo = false; }
  }
  feed(g, "out of stone. the rest of " + bLabel(s) + " goes up in wood", "#c8d0dc", "fix" + s.id);
}
var B_NOSTONE = 6;
/* stone the village has about it, in pockets */
/* (and, once the hill is thought of, the heap: as much of it as three haulers carry, while somebody has lately found they
   could get to it. noHeap: pockets only. hill.ts) */
function bStoneToHand(g: Game, noHeap?: boolean) {
  var n = 0, k;
  for (k = 0; k < g.peasants.length; k++) if (!g.peasants[k].dead) n += g.peasants[k].stone || 0;
  if (!noHeap && g.know.hill && g.rubbleX != null && g.rubbleReachT > g.tick) n += Math.min(HL_HAND, g.rubble || 0);
  return n;
}
/* stone in pockets that nothing already going up in stone is owed (bInspect: a house done over in stone) */
function bStoneSpare(g: Game, noHeap?: boolean) {
  var n = bStoneToHand(g, noHeap);
  for (var k = 0; k < g.sites.length; k++) if ((!g.sites[k].done || g.sites[k].repair) && !g.sites[k].hill) n -= Math.max(0, bNeed(g, g.sites[k], "stone"));   /* (the hill has its own: hill.ts) */
  return n;
}
/* wood in hand, in logs */
function bWood(p: Peasant) { return (p.logs || 0) + (p.boards || 0) / B_BOARDS; }
/* what they have in their pockets of a building material, in the units a cell is priced in (wood: boards) */
function bHas(p: Peasant, r) { return r === "wood" ? (p.boards || 0) + (p.logs || 0) * B_BOARDS : (p[r] || 0) + (r === "mortar" ? (p.lump || 0) : 0); }   /* (a lump of concrete gone off pays for a cell as wet concrete does: wonders.ts) */
/* carrying anything worth bringing to a building site */
function bCarries(p: Peasant) { return bWood(p) > 0.3 || (p.stone || 0) >= 1 || (p.iron || 0) >= 0.2 - 1e-6 || (p.gold || 0) >= 0.2 || (p.glass || 0) >= 1 || (p.firebrick || 0) >= 1 || (p.stained || 0) >= 1 || (p.mortar || 0) >= 1 || (p.plate || 0) >= 1 || (p.bell || 0) >= 1; }
/* what a cell of the plan costs: {r: what in, n: how much}. (an entry can be priced on its own: a miner's ladder is
   knocked together out of the pit props, and costs nothing anybody has to carry) */
function bPrice(e) { var n = e.cost != null ? e.cost : B_AMT[e.v]; return n > 0 ? { r: e.res || B_RES[e.v], n: n } : null; }   /* (or in something of its own: heavens.ts) */
/* how much more of r a site wants, for everything still to go in, over what is already stacked on it */
function bNeed(g: Game, s: Site, r) {
  var n = 0, k, e, pr;
  for (k = 0; k < s.plan.length; k++) { e = s.plan[k]; pr = bPrice(e); if (pr && pr.r === r && !bOk(g, e)) n += pr.n; }
  return n - ((s.stock && s.stock[r]) || 0) - (r === "mortar" ? ((s.stock && s.stock.lump) || 0) : 0);   /* (a lump on the pile is a cell's worth: wonders.ts) */
}
/* everything they are carrying that the site wants goes on the site's pile, for whoever is building it: a peasant with
   stone and no wood, and one with wood and no stone, can build a stone tower with wooden doors between them */
function bDeposit(g: Game, p: Peasant, s: Site) {
  var st = s.stock || (s.stock = {}), k, r, need, give;
  for (k = 0; k < B_KINDS.length; k++) {
    r = B_KINDS[k]; need = bNeed(g, s, r);
    if (need <= 1e-6 || bHas(p, r) <= 0) continue;
    if (s.hill && r === "stone" && !hlStoneOk(g, p)) continue;   /* (only the heap's, or stone to spare: hill.ts) */
    if (r === "wood") {
      give = Math.min(p.boards || 0, need); p.boards = (p.boards || 0) - give; st.wood = (st.wood || 0) + give; need -= give;
      while (need > 1e-6 && p.logs > 0) { p.logs--; st.wood += B_BOARDS; need -= B_BOARDS; }
    } else { give = Math.min(p[r], need); p[r] -= give; st[r] = (st[r] || 0) + give; if (r === "stained") bTints(p, s, give); }
  }
  if (p.rubble && !(p.stone >= 1)) p.rubble = 0;   /* (the heap's stone all handed over: hill.ts) */
}
/* coloured panes moved from a to b (a peasant's pockets, or a site's pile): their colours with them, the first in first
   out (a.tints, kept beside the count, for panes fired at the kiln: wonders.ts). a pane with no colour kept goes in as
   the window was drawn */
function bTints(a, b, n: number) {
  if (!a.tints || !a.tints.length) return;
  var mv = a.tints.splice(0, Math.min(Math.round(n), a.tints.length));
  b.tints = (b.tints || []).concat(mv);
}
function bCanPay(g: Game, p: Peasant, s: Site, e) {
  if (s.hill) { var h = hlCanPay(g, p, s, e); if (h != null) return h; }   /* (stone and sand: hill.ts) */
  var pr = bPrice(e);
  return !pr || ((s.stock && s.stock[pr.r]) || 0) + (pr.r === "mortar" ? ((s.stock && s.stock.lump) || 0) : 0) + (p ? bHas(p, pr.r) : 0) >= pr.n - 1e-6;
}
/* pay for a cell: off the site's pile first, then out of their pockets (sawing a log into boards if it comes to that) */
function bPay(g: Game, p: Peasant, s: Site, e) {
  if (s.hill) { var h = hlPay(g, p, s, e); if (h != null) return h; }   /* (hill.ts) */
  var pr = bPrice(e), st = s.stock || (s.stock = {});
  if (!pr) return true;
  var r = pr.r, have = st[r] > 0 ? st[r] : 0;
  if (have >= pr.n - 1e-6) { st[r] -= pr.n; if (Math.abs(st[r]) < 1e-4) st[r] = 0; bTint(s, e); return true; }   /* (no crumbs of float left on it) */
  /* (the pile has some of it, the pockets the rest: what is on the pile first, then the pockets for what it is short.
     bCanPay reckons them together, and so does this, or they can afford it and never pay for it) */
  var want = pr.n - have;
  if (r === "wood") {
    if ((p.boards || 0) < want - 1e-6 && p.logs > 0) {
      p.logs--; p.boards = (p.boards || 0) + B_BOARDS; g.fx.saw++;
      pChips(g, p.x + p.dir * 2, p.y - 3, 4, [SAND_PAL[MAT.PLANK][10], SAND_PAL[MAT.WOOD][200], hex32("#e8d0a0")]);
    }
    if ((p.boards || 0) < want - 1e-6) return false;
    p.boards -= want; if (Math.abs(p.boards) < 1e-4) p.boards = 0; st.wood = 0; return true;
  }
  if ((p[r] || 0) < want - 1e-6) {
    /* (no wet concrete: a lump of it gone off, off the pile or out of a pocket, goes in set. wonders.ts) */
    if (r === "mortar" && (st.lump || 0) >= 1) { st.lump--; e.set = true; return true; }
    if (r === "mortar" && (p.lump || 0) >= 1) { p.lump--; e.set = true; return true; }
    return false;
  }
  p[r] -= want; if (Math.abs(p[r]) < 1e-4) p[r] = 0; st[r] = 0;
  bTint(have >= 0.5 ? s : p, e); return true;
}
/* a coloured pane paid for out of o (a peasant, or a site for its pile): the window is the colour of the pane */
function bTint(o, e) { if (e.v === MAT.STAINED && o.tints && o.tints.length) e.a = o.tints.shift(); }
/* do they carry anything site s still wants */
function bBrings(g: Game, p: Peasant, s: Site) {
  for (var k = 0; k < B_KINDS.length; k++) if (bHas(p, B_KINDS[k]) >= 0.2 - 1e-6 && bNeed(g, s, B_KINDS[k]) > 1e-6 && !(s.hill && B_KINDS[k] === "stone" && !hlStoneOk(g, p))) return true;   /* (a fifth of a bar is a girder's worth) */
  return false;
}
/* would they be any use on site s: they carry something it wants, or there is enough on its pile for the next cell */
function bUseful(g: Game, p: Peasant, s: Site) {
  if (s.wonder && wSetAside(g, s)) return false;   /* (what is left of it let be a while: wonders.ts wLost) */
  if (bBrings(g, p, s)) return true;
  var e = bNext(g, s, s.wonder ? p : null);   /* (a great work: anything of it there are the makings for. above) */
  return !!e && bCanPay(g, s.wonder ? p : null, s, e);
}
/* anything at all on its pile */
function bStocked(s: Site) { for (var r in s.stock) if (s.stock[r] > 1e-6) return true; return false; }
/* what the next cell of s wants that nobody has brought: for the readout, and for what they say about it */
function bShort(g: Game, s: Site) { var e = bNext(g, s, null), pr = e && bPrice(e); return pr ? pr.r : "wood"; }
/* is the village short of wood: something going up, or a homeless peasant with room for a house */
function bWoodWanted(g: Game, p: Peasant) {
  for (var k = 0; k < g.sites.length; k++) if (!g.sites[k].done && !g.sites[k].free && Math.abs(g.sites[k].cx - p.x) < 200) return true;
  if (!p.home && !bOwnsSite(g, p) && g.know.storey && sCrowded(g)) return true;   /* (or for a flat on top of one: storeys.ts) */
  return !p.home && !bOwnsSite(g, p) && bHouses(g) < Math.min(B_HOUSES, bAlive(g));
}
/* a new house going up already: one at a time, or the wood goes everywhere and nothing gets finished */
function bGoingUp(g: Game) {
  for (var k = 0; k < g.sites.length; k++) { var s = g.sites[k]; if (s.kind === "house" && !s.hut && !s.done && !s.repair) return true; }
  return false;
}
function bOwnsSite(g: Game, p: Peasant) {
  for (var k = 0; k < g.sites.length; k++) if (g.sites[k].owner === p.id && sDwelling(g.sites[k])) return true;
  return false;
}
/* Which jobs a carrier will take, also used to count iron within reach (mines.ts).
   A stair from their street keeps even the highest work in reach. */
var B_SITE_RANGE = 170;
function bSiteDistance(g: Game, p: Peasant, s: Site) {
  var vertical = s.below || (s.kind === "house" && s.deck) ? 0.35 : 2;
  return Math.abs(s.cx - p.x) + Math.abs(s.cy - p.y) * vertical - (s.owner === p.id ? 100 : 0) - (bHouseWaits(g, s) ? 250 : 0) - (s.prio ? B_PRIO : 0);
}
/* the nearest unfinished site they would be any use on, their own house first. (left: only one that nobody is building,
   with something on its pile) */
function bNearestSite(g: Game, p: Peasant, R: number, left?: boolean) {
  var best = null, bd = R, k, s, d;
  for (k = 0; k < g.sites.length; k++) {
    s = g.sites[k];
    if (s.done || s.free || (p.failSite === s.id && p.failT > g.tick)) continue;   /* (a field wants hands, not wood: ideas.ts) */
    if (left && (!bStocked(s) || bBusy(g, s))) continue;
    if (s.wonder && wFull(g, s, p)) continue;   /* (a great work has a crew, and only so many in it: wonders.ts) */
    if (!bUseful(g, p, s)) continue;
    d = bSiteDistance(g, p, s);
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}
/* a site the sky wants seen to first (cursor.ts PRIORITY), for one with nothing in their pockets: the nearest they would
   be any use on (what is on its pile pays for the next cell), while it has fewer than B_PRIO_CREW at it */
var B_PRIO = 400, B_PRIO_CREW = 6;
function bPrioSite(g: Game, p: Peasant) {
  var best = null, bd = 1e9, k, s, d, n, j;
  for (k = 0; k < g.sites.length; k++) {
    s = g.sites[k];
    if (!s.prio || s.done || s.free || (p.failSite === s.id && p.failT > g.tick)) continue;
    if (s.wonder && wFull(g, s, p)) continue;
    for (n = 0, j = 0; j < g.peasants.length; j++) { var t = g.peasants[j].task; if (!g.peasants[j].dead && t && t.kind === "build" && t.site === s.id) n++; }
    if (n >= B_PRIO_CREW || !bUseful(g, p, s)) continue;
    d = Math.abs(s.cx - p.x) + Math.abs(s.cy - p.y) * 2;
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}
/* somebody's house, with nowhere else for them to sleep, or a cross for somebody dead, that nobody has brought anything
   to in a good while: wood is brought to it before nearer work. in a village with great works going on: the foundry and
   the duck palace took every log there was, the house and the crosses waited untouched twenty thousand ticks, and were
   given up (buildStep) */
function bHouseWaits(g: Game, s: Site) {
  if (!g.wAny || s.repair || g.tick - s.last < 8000) return false;
  if (s.kind === "grave") return true;
  if (s.kind !== "house") return false;
  var o = bOwner(g, s);
  return !!o && !bHome(g, o);
}
/* a cross waited on a good while (bHouseWaits), and not a log in the pocket of anybody within a walk of it: the rest of it
   goes up in stone, if there is stone about and the village knows how. in a village with great works going on: the
   works took every log, the one peasant with wood in their pocket was the far end of the valley, and the crosses were
   given up untouched (buildStep) */
function bStoneCross(g: Game, s: Site) {
  if (s.stoned || !g.know.masonry || !bHouseWaits(g, s)) return;
  var k, q, e, n = 0;
  for (k = 0; k < g.peasants.length; k++) { q = g.peasants[k]; if (!q.dead && Math.abs(q.x - s.cx) < 200 && bWood(q) > 0.3) return; }
  for (k = 0; k < s.plan.length; k++) { e = s.plan[k]; if (e.v === MAT.WOOD && !bOk(g, e)) n++; }
  if (!n || bStoneToHand(g, true) < n * B_AMT[MAT.BRICK]) return;
  for (k = 0; k < s.plan.length; k++) { e = s.plan[k]; if (e.v === MAT.WOOD && !bOk(g, e)) { e.v = MAT.BRICK; e.redo = false; } }
  s.stoned = true; s.last = g.tick;   /* (a fresh start: buildStep's give-up is counted from now) */
  feed(g, "no wood to be had. the cross for " + iName(s.of) + " goes up in stone", "#c8d0dc", "fix" + s.id);
}
/* off to work on s */
function bJoin(g: Game, p: Peasant, s: Site) {
  if (p.task && hlUpTrip(p.task)) return;   /* (on their way up the hill, for the view or a roll: hill.ts) */
  p.task = { kind: "build", site: s.id, t: 0, act: 0, idle: 0, wait: 0 };
  if (s.owner !== p.id && !s.helped[p.id]) {
    s.helped[p.id] = 1;
    if (s.kind === "house" && s.who && !s.repair) feed(g, p.name + " is helping with " + bLabel(s), "#a8e08a");
    if (p.sayT <= 0) pSay(g, p, s.kind === "farm" ? "helpFarm" : (s.repair ? "repair" : "help"));
  }
}
/* a site found on the way (or just planned): with wood, get to work on it; without, carry on as they would have (a
   rope, a leap, a swim), and somebody with wood will be along */
function bJoinHere(g: Game, p: Peasant, s: Site) {
  if (bWood(p) > 0.3) { bJoin(g, p, s); return true; }
  return false;
}

/* -------------------------------------------------------------------
   PLANNING
   ------------------------------------------------------------------- */
/* a house: eleven wide, walls ten high, a roof over it with a little window in the gable, a door at each end (so it is
   never in anybody's way) and a bed in the middle, on a plank floor. somewhere near p on a plot that is level, or
   nearly (see bPlot) */
function bPlanHouse(g: Game, p: Peasant) {
  var fx = Math.floor(p.x), fy = Math.floor(p.y), best = null, d, sd, r;
  for (d = 0; d <= 70; d++) for (sd = -1; sd <= 1; sd += 2) {
    if (!d && sd > 0) continue;
    r = bPlot(g, fx + d * sd - 5, fy);
    if (r && (!best || r.work + d * 0.15 < best.score)) { best = r; best.score = r.work + d * 0.15; }
  }
  if (!best) return false;
  bHousePlan(g, p, best.x0, best.F, best.dig, best.fill);
  return true;
}
/* the house itself, at x0 on floor row F, for p: its plan and its site. (opts.deck: on a platform, whose deck is its
   floor: platforms.ts) */
function bHousePlan(g: Game, p: Peasant, x0: number, F, dig, fill, opts?) {
  var x1 = x0 + 10, plan = [], x, y, k, deck = opts && opts.deck;
  /* (a village that knows masonry, with stone to spare, builds in it: it does not burn. the doors, the window and the
     bed are still wood) */
  var W = g.know.masonry && bStoneToHand(g) >= 30 ? MAT.BRICK : MAT.PLANK;
  /* 0: dig out whatever is loose in the way, top down. 1: posts down to the ground where it dips, and a plank floor */
  for (k = 0; k < dig.length; k++) plan.push(bE(g, dig[k][0], dig[k][1], MAT.EMPTY, 0));
  for (k = 0; k < fill.length; k++) plan.push(bE(g, fill[k][0], fill[k][1], W, 1));
  if (!deck) for (x = x0; x <= x1; x++) plan.push(bE(g, x, F, W, 1));
  /* 2: the walls are the doors, one at each end, up from the ground. a door cell's aux is how far down the door it is:
     the knob is at 5. 3: the lintels over them, the ceiling, and the roof, with a window in the gable */
  bDoors(g, plan, [x0, x1], F - 9, F - 1, 2);
  plan.push(bE(g, x0, F - 10, W, 3), bE(g, x1, F - 10, W, 3));
  for (k = 0; k <= 5; k++) {
    plan.push(bE(g, x0 + k, F - 11, W, 3));
    if (k < 5) plan.push(bE(g, x1 - k, F - 11, W, 3));
  }
  var win = [(F - 12) * g.gw + x0 + 5, (F - 13) * g.gw + x0 + 5];
  for (x = x0 + 1; x <= x1 - 1; x++) plan.push(x === x0 + 5 ? bE(g, x, F - 12, MAT.PLANK, 3, 1) : bE(g, x, F - 12, W, 3));
  for (x = x0 + 3; x <= x1 - 3; x++) plan.push(x === x0 + 5 ? bE(g, x, F - 13, MAT.PLANK, 3, 1) : bE(g, x, F - 13, W, 3));
  plan.push(bE(g, x0 + 5, F - 14, W, 3));
  /* 4: the bed, in the middle */
  var bx = x0 + 5, blanket = irnd(5);
  for (k = -1; k <= 1; k++) plan.push(bE(g, bx + k, F - 1, MAT.BED, 4, 0, (k === 1 ? 5 : blanket) + 6 * irnd(42)));
  var s = bNew(g, "house", p, plan, [x0, F - 14, x1, F + 3],
               { F: F, ix0: x0 + 1, ix1: x1 - 1, iy0: F - 10, bed: { x: bx, y: F - 1 }, win: win, stone: W === MAT.BRICK });
  if (deck) s.deck = deck;
  feed(g, p.name + " is building a " + (W === MAT.BRICK ? "stone " : "") + "house" + (deck ? " on the platform" : ""), "#a8e08a", "plan" + s.id);
  pSay(g, p, "planHouse", true);
  bJoin(g, p, s);
  return s;
}
/* a door in each of the columns xs, rows y0 (its top) to y1, from the bottom up, in phase ph */
function bDoors(g: Game, plan, xs, y0: number, y1: number, ph: number) {
  for (var y = y1; y >= y0; y--) for (var k = 0; k < xs.length; k++) plan.push(bE(g, xs[k], y, MAT.DOOR, ph, Math.min(9, y - y0 + 1)));
}
/* the ground under column x: the first solid thing, coming down from well above row fy. -1 if it is buried, or under
   water, or too far down */
function bGround(g: Game, x: number, fy: number) {
  if (pBody(g, x, fy - 24)) return -1;
  for (var y = fy - 23; y <= fy + 14 && !pBody(g, x, y); y++) if (!AIRY[pCell(g, x, y)] && !P_LEAF[pCell(g, x, y)]) return -1;   /* water, lava */
  return y > fy + 14 ? -1 : y;   /* (the ground under any bushes: the bushes get dug out) */
}
/* is (x0 .. x0 + 10) a plot for a house, near row fy. the floor goes in level with the highest ground on it, on stilts
   where the ground dips (up to three cells), so the way in at either end is never uphill. how much work it would be,
   and what to clear out of the way */
function bPlot(g: Game, x0: number, fy: number) {
  var gw = g.gw, x1 = x0 + 10, gy = [], x, y, c, k, F = 1e9;
  if (x0 < 4 || x1 > gw - 5) return null;
  for (x = x0; x <= x1; x++) {
    y = bGround(g, x, fy);
    if (y < 0) return null;
    gy.push(y); if (y < F) F = y;
  }
  var dig = [], fill = [], work = 0;
  for (k = 0; k <= 10; k++) if (gy[k] - F > 3) return null;
  /* in front of each door, the ground must not be any higher than the floor */
  for (k = 1; k <= 2; k++) {
    y = bGround(g, x0 - k, fy); if (y >= 0 && y < F) return null;
    y = bGround(g, x1 + k, fy); if (y >= 0 && y < F) return null;
  }
  /* nobody else's site, nothing hot or wet nearby */
  for (k = 0; k < g.sites.length; k++) {
    var s = g.sites[k];
    if (bOverlaps(s, x0 - 4, F - 24, x1 + 4, F + 10)) return null;
  }
  for (y = F - 16; y <= F + 2; y++) for (x = x0 - 3; x <= x1 + 3; x++) {
    c = pCell(g, x, y);
    if (LIQUID[c] || HOT[c] || c === MAT.DRAIN || P_BANG[c]) return null;
  }
  /* inside the house and its roof: dig out what is loose (a sand pile, a bush); anything else there and it will not do */
  for (y = F - 15; y <= F - 1; y++) for (x = x0; x <= x1; x++) {
    c = pCell(g, x, y);
    if (AIRY[c]) continue;
    if (!B_DIG[c]) return null;
    dig.push([x, y]); work++;
  }
  for (x = x0; x <= x1; x++) {
    if (gy[x - x0] > F) work += 2;
    if (x === x0 || x === x1 || x === x0 + 5) for (y = gy[x - x0] - 1; y > F; y--) fill.push([x, y]);   /* stilts */
  }
  /* the dirt comes off the top first */
  dig.sort(function (a, b) { return a[1] - b[1]; });
  /* the foundation goes in from the bottom up */
  fill.sort(function (a, b) { return b[1] - a[1]; });
  return { x0: x0, F: F, dig: dig, fill: fill, work: work };
}

/* a wall too tall to jump: put stairs up it, or if there is no run-up for stairs, a ladder. true if they did something
   about it (started, joined, or turned back for wood) */
function bTryWall(g: Game, p: Peasant, fx: number, fy: number) {
  if (p.fire || p.cold > 400 || (p.task && p.task.kind !== "build")) return false;
  var dir = p.dir, wx = fx + dir, k, y, c;
  for (k = 4; k <= 40; k++) if (pRoom(g, wx, fy - k)) break;
  if (k > 40 || k <= P_JUMP) return false;   /* a hop, not a climb */
  var sy = fy - k;
  /* somebody's house is not a hill, and nor is a tree, or a heap of one */
  for (y = sy + 1; y <= fy; y++) {
    c = pCell(g, wx, y);
    if (WOODY[c] || LEAFY[c] || P_PASS[c]) return false;
  }
  /* (nor a foundry: nobody builds a way up its warm jacket, onto its roof. a ladder against it would only catch) */
  if (bSiteAround(g, wx, fy, "foundry", 2)) return false;
  if (hlOn(g, wx)) return false;   /* (nor the hill, nor the heap: they have their own ladders. hill.ts) */
  var s = bSiteAround(g, wx, fy, "stairs", 2) || bSiteAround(g, wx, fy, "ladder", 2);
  if (s) return s.done ? false : bJoinHere(g, p, s);
  if (bOpenCount(g) >= B_OPEN || p.planCD || Math.random() > (bWood(p) >= 1 ? 1 : 0.4)) return false;
  /* stairs for a short climb (they take a board and a half a row), a ladder for a tall one (one a row) */
  var kind = "stairs", pl = k <= 17 ? bStairsPlan(g, wx, fy, sy, dir) : null;
  if (pl && bPlanClash(g, pl.plan)) pl = null;   /* (stairs across somebody's plan: a ladder, then, which takes less room) */
  if (!pl) { kind = "ladder"; pl = bLadderPlan(g, wx, fy, sy, dir); }
  if (!pl || bPlanClash(g, pl.plan)) { p.planCD = 900; return false; }
  /* stairs are built from the bottom step up, by somebody standing on the step below: never from underneath */
  s = bNew(g, kind, p, pl.plan, pl.box, { side: kind === "stairs" ? -dir : 0 });
  feed(g, p.name + (kind === "stairs" ? " is building some stairs" : " is putting up a ladder"), "#a8e08a", "plan" + s.id);
  pSay(g, p, kind === "stairs" ? "planStairs" : "planLadder", true);
  return bJoinHere(g, p, s);
}
/* would any cell of plan go where somebody else's plan has something still to go in: a house's wall not up yet, say,
   which a stair or a bridge would take the place of, and each wait on the other for ever */
function bPlanClash(g: Game, plan) {
  for (var k = 0; k < plan.length; k++) {
    var i = plan[k].i;
    if (plan[k].v === MAT.EMPTY || !g.bmark || !g.bmark[i]) continue;
    /* (a mark is only a hint: some plans give up cells without the mark going, an organ's valves, say. pleasures.ts) */
    for (var j = 0; j < g.sites.length; j++) {
      var P = g.sites[j].plan;
      for (var n = 0; n < P.length; n++) if (P[n].i === i && P[n].v !== MAT.EMPTY && !bOk(g, P[n])) return true;
    }
  }
  return false;
}
/* steps two up and two along, each one a tread of two and a riser under its front edge, which sits on the corner of the
   step below. the top step is close enough under the top of the wall to step up onto it */
function bStairsPlan(g: Game, wx, fy: number, sy: number, dir: number) {
  var h = fy - sy, n = Math.ceil((h - 3) / 2), plan = [], i, x, y;
  if (n < 1 || n > 14) return null;
  for (i = 1; i <= 2 * n + 1; i++) {
    x = wx - dir * i;
    if (x < 2 || x > g.gw - 3) return null;
    if (!pSolid(g, x, fy + 1)) return null;                 /* a level run-up */
    for (y = fy - 2 * n - 9; y <= fy; y++) if (!AIRY[pCell(g, x, y)]) return null;
  }
  for (i = 1; i <= n; i++) {
    var xin = wx - dir * (1 + 2 * (n - i)), xout = xin - dir, r = fy - 2 * i + 1;
    plan.push(bE(g, xout, r + 1, MAT.STAIRS, 10 + i), bE(g, xout, r, MAT.STAIRS, 10 + i), bE(g, xin, r, MAT.STAIRS, 10 + i));
  }
  var xa = wx - dir * 2 * n, xb = wx - dir;
  return { plan: plan, box: [Math.min(xa, xb), fy - 2 * n, Math.max(xa, xb), fy] };
}
/* a ladder three wide (two rails and the rungs between) up the face of the wall, from the ground to the top of it */
function bLadderPlan(g: Game, wx, fy: number, sy: number, dir: number) {
  var cols = [wx - dir * 3, wx - dir * 2, wx - dir], plan = [], x, y, k, gaps = 0;
  for (k = 0; k < 3; k++) {
    x = cols[k];
    if (x < 1 || x > g.gw - 2) return null;
    for (y = sy + 1; y <= fy; y++) if (!AIRY[pCell(g, x, y)]) return null;
  }
  for (y = sy - 9; y <= sy; y++) if (!AIRY[pCell(g, cols[1], y)]) return null;   /* room for them at the top */
  if (!pSolid(g, cols[1], fy + 1)) return null;
  for (y = sy + 1; y <= fy; y++) if (!pSolid(g, wx, y)) gaps++;
  if (gaps > (fy - sy) / 3) return null;                                          /* nothing much to lean it on */
  var xl = Math.min(cols[0], cols[2]);
  for (y = fy; y >= sy + 1; y--) for (k = 2; k >= 0; k--) plan.push(bE(g, cols[k], y, MAT.LADDER, 10 + fy - y, cols[k] - xl));
  return { plan: plan, box: [xl, sy + 1, xl + 2, fy] };
}
/* a bridge of theirs in columns xa .. xb, lower down than row, with water standing on its deck: drowned */
function bDrownedBelow(g: Game, xa: number, xb: number, row: number) {
  for (var s of g.sites) {
    if (s.kind !== "bridge" || s.x1 < xa || s.x0 > xb || s.y0 <= row || s.y0 - row > 24) continue;
    for (var x = Math.max(s.x0, xa); x <= Math.min(s.x1, xb); x++) if (LIQUID[pCell(g, x, s.y0 - 1)]) return s;
  }
  return null;
}
/* a gap too wide to leap, or a pond: a plank bridge across, at the height they are standing at (or a little higher,
   to clear the water), to ground on the far side about level with it. true if they did something about it */
function bTryBridge(g: Game, p: Peasant, fx: number, fy: number, water: boolean) {
  if (p.fire || p.cold > 400 || p.task) return false;
  var dir = p.dir, s = bSiteAround(g, fx + dir * 2, fy + 1, "bridge", 2), d, dy, x, y, far = 0, fdy = 0;
  if (s) return s.done ? false : bJoinHere(g, p, s);
  /* (a peasant can stand a step out over the edge, held up by the corner: the bridge starts at the edge itself) */
  for (d = 0; d < 2 && !pSolid(g, fx, fy + 1); d++) fx -= dir;
  /* from the ground: not from somebody's roof, or the top of a hedge */
  if (bMarked(g, fx, fy + 1) || WOODY[pCell(g, fx, fy + 1)] || P_LEAF[pCell(g, fx, fy + 1)]) return false;
  /* with wood in hand, always; without, now and then (somebody else will bring the wood) */
  if (bOpenCount(g) >= B_OPEN || p.planCD || Math.random() > (water ? (bWood(p) >= 1 ? 0.3 : 0.05) : (bWood(p) >= 1 ? 1 : 0.4))) return false;
  for (d = 3; d <= 31 && !far; d++) {
    x = fx + dir * d;
    if (x < 2 || x > g.gw - 3) return false;
    for (dy = -2; dy <= 2; dy++) {
      if (pSolid(g, x, fy + 1 + dy) && pRoom(g, x, fy + dy) && !LIQUID[pCell(g, x, fy + dy)] && !LIQUID[pCell(g, x, fy + dy - 3)]) {
        /* to the ground, too: not a roof, and not a tree (a crown is something to walk through, not to walk to) */
        if (bMarked(g, x, fy + 1 + dy) || WOODY[pCell(g, x, fy + 1 + dy)] || P_LEAF[pCell(g, x, fy + 1 + dy)]) return false;
        far = d; fdy = dy; break;
      }
    }
  }
  if (!far) return false;
  /* the deck: where they stand, raised to clear whatever is in the way (water), up to two cells */
  var row = fy + 1, ok = false, wet = 0;
  for (; row >= fy - 1 && !ok; row--) {
    ok = true;
    for (d = 1; d < far; d++) { var c = pCell(g, fx + dir * d, row); if (!AIRY[c] && !SOLID[c]) { ok = false; break; } }
  }
  row++;
  if (!ok || Math.abs(row - (fy + 1 + fdy)) > 3) return false;
  var plan = [];
  for (d = 1; d < far; d++) {
    x = fx + dir * d;
    for (y = row - 9; y < row; y++) if (!AIRY[pCell(g, x, y)]) return false;   /* headroom on the deck */
    for (y = row + 1; y <= row + 6; y++) if (LIQUID[pCell(g, x, y)]) { wet++; break; }
    if (AIRY[pCell(g, x, row)]) plan.push(bE(g, x, row, MAT.PLANK, 2));
  }
  /* raised over the water: a step up onto it at each end, which holds it up too */
  if (row < fy + 1) {
    plan.unshift(bE(g, fx + dir, row + 1, MAT.PLANK, 2));
    if (row + 1 < fy + 1 + fdy) plan.push(bE(g, fx + dir * (far - 1), row + 1, MAT.PLANK, 2));
  }
  if (plan.length < 3 || (water && wet < (far - 1) / 2) || bPlanClash(g, plan)) return false;
  var xa = fx + dir, xb = fx + dir * (far - 1);
  /* A bridge of theirs drowned under this water is not built over again: the water is bailed off it (tidy.ts tDrownedWater) */
  var under = bDrownedBelow(g, Math.min(xa, xb), Math.max(xa, xb), row);
  if (under) {
    if (!(under.drownNews > g.tick)) { under.drownNews = g.tick + 20000; feed(g, "the bridge is under water. no new one on top of it: the water has to go", "#9ad0ff", "drown" + under.id); }
    return false;
  }
  /* The intake is already a crossing. Leave the space over its slats open. */
  if (g.sites.some(drain => drain.kind === "rain drain" && Math.abs(row - drain.y0) <= 2 &&
      Math.min(xa, xb) < drain.x1 && Math.max(xa, xb) > drain.x0)) return false;
  s = bNew(g, "bridge", p, plan, [Math.min(xa, xb), row, Math.max(xa, xb), row], {});
  feed(g, p.name + " is building a bridge", "#a8e08a", "plan" + s.id);
  pSay(g, p, "planBridge", true);
  return bJoinHere(g, p, s);
}

/* -------------------------------------------------------------------
   DOING IT
   ------------------------------------------------------------------- */
/* could not get on with s: leave it to somebody else for a while */
function bFail(g: Game, p: Peasant, s: Site, t: number, why: string) {
  var k0 = p.task;
  if (s.hill && (t = hlFail(g, p, s, t, why, k0)) < 0) return;   /* (the hill's own rules: hill.ts) */
  p.failSite = s.id; p.failT = g.tick + t; p.task = null; p.taskCD = 120;
  /* a stair or a bridge that nobody can find a way to add to, time after time, is not going to happen */
  /* nor anything nobody can find a way to, time after time (a grave across the lake from everybody, a gallery down a
     mine they cannot get into, a pond dug where nobody can get to it to finish it): given up, and planned again
     somewhere they can get to. (a gallery is written off. a pond that was dug once is mended, not given up) */
  var carries = g.know.deck && plCarries(g, s);   /* (a platform with a house on it is mended, whatever it takes: platforms.ts) */
  if (why === "walk") s.unreached = (s.unreached || 0) + 1;   /* (any kind: for the readout, bWhy) */
  /* (a great work is never given up: the cell of it nobody can get to is let be a while instead. wonders.ts wLost) */
  if ((why === "walk" || why === "idle") && s.wonder && k0 && k0.ei != null) wLost(g, s, k0.ei);
  if (why === "walk" && s.kind !== "house" && s.kind !== "farm" && !s.mine && !s.wonder && !carries && !(s.hill && (s.stage || s.whole || s.store)) && (s.kind !== "pond" || !s.repair) && (s.lost = (s.lost || 0) + 1) > 24) {   /* (a scrape of the hill's nobody can get to is given up as anybody's: hill.ts) */
    var j = g.sites.indexOf(s);
    if (j >= 0) {
      feed(g, "nobody can get to " + bLabel(s) + ". the village gave up on it", "#c8d0dc", "plan" + s.id);
      if (s.kind === "glasshouse") lRefund(g, s); else bGiveBack(s, p);
      /* (and a pond is not planned on the same spot again for a good long while: ideas.ts iPlanPond) */
      if (s.kind === "pond") { if (!g.pondNo) g.pondNo = {}; for (var x = s.x0 >> 2; x <= s.x1 >> 2; x++) g.pondNo[x] = g.tick + 30000; }
      bRemove(g, j);
    }
    return;
  }
  /* (nor a field being mended that nobody has got to, two dozen times running, nothing done on it in between: buried, as
     the one under the burned deck was, ten rows of ash over its furrows and the deck over that. it is let go, and sown
     again somewhere else, as a new one that never comes on is: buildStep) */
  if (why === "walk" && g.wAny && s.kind === "farm" && s.repair && s.unreached > 24) {
    var jf = g.sites.indexOf(s);
    if (jf >= 0) {
      feed(g, "nobody can get to " + bLabel(s) + ". another field, somewhere else", "#c8d0dc", "plan" + s.id);
      bGiveBack(s, p); bRemove(g, jf); g.resow = 1; iFarmNo(g, s.x0, s.x1, 30000);
    }
    return;
  }
  if (why === "walk" && s.kind === "tunnel" && (s.lost = (s.lost || 0) + 1) > 24 && !s.flood) {
    s.flood = 2; var m0 = bSite(g, s.of); if (m0 && (m0.lv || 0) === (s.lv || 0)) m0.out[s.dir] = true;
    feed(g, "nobody can get down to " + bLabel(s) + ". that way is done with", "#c8d0dc", "plan" + s.id);
  }
  if (why === "nothing" && s.kind !== "house" && !s.free && !s.wonder && !carries && !(s.hill && s.stage) && ++s.nothing > 6) {   /* (a stage of the hill: hill.ts hlFail) */
    var k = g.sites.indexOf(s);
    if (k >= 0) { feed(g, "the village gave up on " + bLabel(s), "#c8d0dc", "plan" + s.id); if (s.kind === "glasshouse") lRefund(g, s); else bGiveBack(s, p); bRemove(g, k); }
  }
}
/* the laps of shaft s.of a builder has made, working at upper gallery s (bTaskBuild): at the foot of it and then at the
   head of it, nothing done at s by anybody since the last lap began */
function bLaps(g: Game, p: Peasant, s: Site, k: Task) {
  var m = bSite(g, s.of), fy = Math.floor(p.y);
  if (k.lapSeen !== s.last) { k.lapSeen = s.last; k.laps = k.heads = 0; k.lapEnd = 0; }
  if (!m || Math.abs(p.x - m.col - 0.5) > 3) return k.laps || 0;
  var end = fy >= m.B - 1 ? 1 : fy <= m.S ? -1 : 0;
  if (end && end !== k.lapEnd) { if (k.lapEnd === 1) k.laps = (k.laps || 0) + 1; k.lapEnd = end; }
  return k.laps || 0;
}
/* one tick of building. true if they spent it working; false to walk (towards the work, or out of its way) */
function bTaskBuild(g: Game, p: Peasant, k: Task) {
  var s = bSite(g, k.site);
  if (!s || s.done) { p.task = null; p.taskDone = true; return false; }
  if (s.kind === "rain drain" && !tDrainWorkSafe(g, s)) {
    if (s.repair) bFail(g, p, s, 1200, "unsafe");
    else {
      feed(g, p.name + " left the rain drain unfinished. the ground has changed", "#c8d0dc", "plan" + s.id);
      bGiveBack(s, p); bRemove(g, g.sites.indexOf(s));
    }
    return false;
  }
  if (s.kind === "tunnel" && mRetired(g, s)) { p.task = null; p.taskDone = true; return false; }   /* (its shaft written off: mines.ts) */
  if (s.kind === "tunnel" && lChargeOn(g, s.id)) { p.task = null; p.taskCD = 120; return false; }   /* (a lit fuse down there: nobody goes near it. leftovers.ts) */
  /* too cold to hold a hammer: down tools, and go and get warm (see bPick). the site will still be there */
  if (p.cold > 150 && !p.climb) { p.task = null; p.taskDone = true; return false; }
  /* (and hungry, on the hill: off to eat, unless up a ladder. hill.ts) */
  if (s.hill && p.hunger > 1.5 * P_HUNGRY && !p.climb) { p.task = null; p.taskDone = true; return false; }
  /* (the site on fire: nobody stands about at it with a hammer, in the heat of it. off, until it is out: the brigade has
     it, if there is one. ideas.ts iUrgent) */
  if (!p.climb && iBlazeOf(g, s.id)) { bFail(g, p, s, 600, "fire"); return false; }
  k.t++;
  var e = bNext(g, s, p);
  if ((s.hill || s.wonder) && e) k.ei = e.i;   /* (the cell they are making for: hill.ts hlFail, wonders.ts wLost) */
  if (!e) {
    if (bFinished(g, s) || (s.whole && hlStageDone(g, s))) { bFinish(g, s, p); p.task = null; p.taskDone = true; return false; }   /* (the hill mended but for what is let be: hill.ts) */
    /* (waited on long enough, whatever it is: somebody else can wait on it. that is not the site being stuck) */
    if (k.t > 6000) { bFail(g, p, s, 900, "slow"); return false; }
    if (s.wonder && wSetAside(g, s)) { bFail(g, p, s, 1200, "wait"); return false; }   /* (let be a while, all of what is left: wonders.ts wLost) */
    /* nothing that can go in yet (somebody standing in the way: wait for them. water where a board goes: see bSoak).
       come back to it later */
    var soak = bSoak(g, s);
    if (!bWaiting(g, s) && ++k.idle > 240) bFail(g, p, s, soak ? 600 : 1200, soak ? "wet" : "nothing");
    return false;
  }
  /* short of what the next cell is made of: whatever they did bring goes on the pile first (stone for a tower whose next
     cell is a door, say), and then they leave it to somebody who has the rest */
  if (!bCanPay(g, p, s, e) && (k.dep || !bBrings(g, p, s))) {
    /* a house going up (or being done over) in stone, and not a stone left in anybody's pocket: the rest in wood */
    /* (or stone there is, in somebody's pocket, and it never comes: after B_NOSTONE of them turned away for the want of
       it, and not a stone laid between, the same) */
    if (s.kind === "house" && bPrice(e).r === "stone" && (bStoneToHand(g) < 1 || (s.noStone = (s.noStone || 0) + 1) > B_NOSTONE)) { s.noStone = 0; bUnstone(g, s); return false; }
    if (p.sayT <= 0 && P_SAY["no" + bPrice(e).r]) pSay(g, p, "no" + bPrice(e).r);   /* (not the bare word, "noplate") */
    bFail(g, p, s, 600, "short");
    return false;
  }
  var gw = g.gw, x = e.i % gw, y = (e.i / gw) | 0, fx = Math.floor(p.x), fy = Math.floor(p.y), dx = x + 0.5 - p.x;
  if (k.idle > 600 || k.t > 6000) { bFail(g, p, s, 900, k.idle > 600 ? "idle" : "slow"); return false; }
  /* stairs: stand on what is built, on the near side of the next piece, never under it or past it.
     (only stairs use side this way. a lamp carries the side of the door it hangs by, which is
     not a place to stand: it is the same column the builder has to be in) */
  if (s.side && s.kind === "stairs" && !p.climb && (p.x - x - 0.5) * s.side < 0.6) {
    k.act = 0;
    if (pStuck(p, k, Math.abs(p.x - x - 0.5 - s.side))) { bFail(g, p, s, 1500, "side"); return false; }
    p.dir = s.side; return false;
  }
  if (!bReach(g, p, e)) {
    var reachX = e.rx || B_REACH_X, reachUp = e.ru || B_REACH_UP, reachDown = e.rd || B_REACH_DOWN;
    k.act = 0;
    /* an upper gallery, and down the shaft they go and up again, and down, and nothing done at it by anybody between: no
       way to it from the shaft, or from the foot of it, either one (its floor gone at the far end of the one they would
       get to it through, say: riding the ladder, or off at the foot and back up, and off at the head, the way round from
       there no better). a lap or two, and that is no way there. in a village with great works going on */
    if (g.wAny && s.kind === "tunnel" && s.lv && bLaps(g, p, s, k) > B_LAPS) { bFail(g, p, s, 1500, "walk"); return false; }
    /* up a ladder to reach the rest of it */
    /* (steering the climb, but only on a ladder that is by the work, and that goes on that way: a ladder somewhere else
       is the way there, and goes where the way goes) */
    if (p.climb) {
      if (Math.abs(dx) > reachX + 2 || p.climb.stuck > 60) { if (g.wAny) p.climb.side = 0; return false; }
      /* (the work off to one side of the ladder: off it on that side, on the way up. bClimbOffTop. in a village with
         great works going on) */
      if (g.wAny) p.climb.side = Math.abs(dx) > 1.5 ? (dx < 0 ? -1 : 1) : 0;
      /* level with it, but too far across to reach from the ladder: off the ladder, onto whatever is beside it. no way
         off here: on the way they were going, to wherever the ladder lets them off (and the way round from there) */
      var sd = dx < 0 ? -1 : 1, lx = p.climb.x;
      /* (anything gone in at the site since, by anybody: another look. not every other cell of it: the next cell is the
         one nearest them, a different one every few rows up the ladder) */
      if (k.seen !== s.last) { k.seen = s.last; p.climb.missed = false; p.climb.turns = 0; p.climb.ride = false; k.rides = 0; }
      if (y >= fy - reachUp && y <= fy + reachDown) {
        if (bStepOff(g, lx, fy, sd)) { p.x = lx + 2 * sd + 0.5; p.dir = sd; p.climb = null; }
        else p.climb.missed = true;   /* (level with it, and no way off: see below) */
        return false;
      }
      /* turned back towards the work every time they rode on past it, with no way off when they were level with it, they
         never got to either end of the ladder: up and down past it for ever (a gallery whose floor has fallen into the
         cavern under it, say). a few looks (somebody may have cleared the way off since), and then the climb goes on
         where it was going, which, after an odd number of turns, is the far end from where they got on, to look for the
         way round from wherever that lets them off (a landing further up, say). the second time, in one go at it, there
         is no way there from this ladder */
      var want = y > fy ? 1 : -1;
      if (want !== p.climb.dir && p.climb.missed && !p.climb.ride) {   /* (riding on: nothing more to count, until the end of it) */
        p.climb.missed = false;
        if ((p.climb.turns = (p.climb.turns || 0) + 1) > B_TURNS) {
          /* (the second time in one go at it: no way there from this ladder) */
          if ((k.rides = (k.rides || 0) + 1) > 1) { bFail(g, p, s, 1500, "walk"); return false; }
          p.climb.ride = true;
        }
      }
      if (!p.climb.ride) p.climb.dir = want;
      return false;
    }
    if (y < fy - reachUp && Math.abs(dx) <= reachX + 2) {
      var lc = bLadderNear(g, fx, fy);
      /* only a ladder that goes somewhere (or one this site is still putting up):
         an oil derrick's finished ladder ends under its own ironwork, and a builder
         who climbs it gets nowhere, for ever */
      if (lc >= 0 && !(p.ladNo && p.ladNo[lc] > g.tick) && (bLadderGoes(g, lc, fy) || bLadderOurs(g, s, lc) || bLadderReaches(g, lc, fy, y, reachUp, reachDown))) {
        /* (up it and down again, over and over, and no nearer: that is no way up) */
        if ((k.climbs = (k.climbs || 0) + 1) > 12) { bFail(g, p, s, 1500, "walk"); return false; }
        if (bClimbStart(g, p, lc, -1)) return true;
      }
    }
    /* the work is down a shaft, beside the ladder they are standing on top of (an upper level of a mine, worked from the
       ladder: mines.ts): down it they go */
    if (y > fy + reachDown && Math.abs(dx) <= reachX + 2) {
      for (var ld = -1, lx2 = fx - 2; lx2 <= fx + 2 && ld < 0; lx2++) ld = bLadderMid(g, lx2, fy + 1);
      if (ld >= 0 && bWorkDown(g, ld, fy, y - reachDown) && bClimbStart(g, p, ld, 1)) return true;
    }
    /* (and the way to the top of that shaft, the lip of rock beside the ladder, when there is nowhere nearer to stand) */
    var shaft = s.kind === "tunnel" && s.lv ? bSite(g, s.of) : null;
    /* (once it is the shaft they are making for, they keep making for it a while: trying the direct way every tick as
       well, the two routes would push each other out, and each be looked for afresh, every tick) */
    if (shaft && (k.shaftT > g.tick || pathGo(g, p, "b" + s.id + ":" + e.i, x, y, pathNear(x, y, 4, B_REACH_UP, B_REACH_DOWN)) < 0)) {
      var sx = shaft.col, sy = shaft.S - 1;
      if (!(k.shaftT > g.tick)) k.shaftT = g.tick + 600;
      left = pathGo(g, p, "shaft" + shaft.id, sx, sy, function (X, Y) { return Math.abs(X - sx) <= 2 && Y === sy; });
      if (!left) k.shaftT = 0;   /* (there: the ladder down, from here) */
      /* (back at the head of it, the way round from the foot no better, and still no way from here: as many laps, bLaps) */
      if (g.wAny) {
        if (!left && !k.atHead && (k.heads = (k.heads || 0) + 1) > B_LAPS) { bFail(g, p, s, 1500, "walk"); return false; }
        k.atHead = !left;
      }
      if (pStuck(p, k, left > 0 ? left : Math.abs(sx + 0.5 - p.x) + Math.abs(sy - fy))) { bFail(g, p, s, 1500, "walk"); return false; }
      return false;
    }
    /* find a way to somewhere the next piece is in reach from (paths.ts) */
    var left = pathGo(g, p, "b" + s.id + ":" + e.i, x, y, pathNear(x, y, Math.floor(reachX), reachUp, reachDown));
    if (left < 0) {
      /* no way there that they can see. right under it: try from further in (off the ground and onto the floor) */
      if (Math.abs(dx) <= 1.5) { k.idle += 3; p.dir = s.cx < p.x ? -1 : 1; }
      else p.dir = dx < 0 ? -1 : 1;
    }
    if (pStuck(p, k, left > 0 ? left : Math.abs(dx) + Math.max(0, fy - reachUp - y, y - fy - reachDown))) {
      bFail(g, p, s, 1500, "walk"); return false;
    }
    return false;
  }
  var who = bInTheWay(g, e, s.wonder, p);
  if (who === p) { p.dir = dx > 0 ? -1 : 1; if (p.climb) e.wait = g.tick + 120; return false; }   /* step out of its way */
  if (who) { if (++k.wait > 200) { e.wait = g.tick + 300; k.wait = 0; } return true; }
  k.idle = 0;
  /* there: whatever they brought that the site wants goes on its pile */
  if (!k.dep) { k.dep = true; bDeposit(g, p, s); if (!bCanPay(g, p, s, e)) return false; }
  if (Math.abs(dx) > 0.5) p.dir = dx < 0 ? -1 : 1;
  k.act++;
  var pick = !!e.mine && ROCK[g.m[e.i]] === 1;   /* rock: that is a job for a pick (mines.ts) */
  /* (sand where a board should go: shovel it out first. unless it is a timber to be driven in through it, which it
     would only pour into the hole round: a mine's collar) */
  var till = !pick && bTill(g, e), dig = !pick && !till && (e.v === MAT.EMPTY || (B_DIG[g.m[e.i]] === 1 && !e.drive) || g.m[e.i] === MAT.WOOD || bStray(g, e, g.m[e.i]));
  /* (iron tools, from the forge, go faster: mines.ts) */
  var hoe = till || dig, sow = e.v === MAT.CROP, beat = pick ? mStroke(g) : (hoe ? (p.tools ? 14 : 20) : (p.tools && !sow ? 10 : 14));
  p.pose = pick ? ((k.act % beat) < (beat >> 1) ? "pickA" : "pickB") : hoe ? ((k.act % beat) < (beat >> 1) ? "chopA" : "chopB") :
           (sow ? ((k.act % 14) < 7 ? "stand" : "eatB") : ((k.act % beat) < (beat >> 1) ? "hammerA" : "hammerB"));
  if (k.act % beat === (beat >> 1)) {
    var was = g.m[e.i];
    if (pick) mMine(g, s, e, p); else if (till) bTillCell(g, s, e, p); else if (dig) bDig(g, s, e, p); else bPlace(g, s, e, p);
    if (!sow) mWear(g, p);
    k.best = null; k.climbs = 0; k.rides = 0; s.lost = 0;   /* somebody could get to it, after all */
    if (g.m[e.i] !== was) { s.nothing = 0; s.unreached = 0; e.letBe = 0; }   /* and that was progress: it is not stuck (and a cell let be is an ordinary one again: bLetBe) */
    if (s.stage && hlStageDone(g, s)) { hlDone(g, s, p); p.task = null; p.taskDone = true; }   /* (a stage of the hill with nothing left that can go in: hill.ts) */
  }
  return true;
}
/* a stroke of the hoe: sand (or ash) turned over into dark earth, where it lies, keeping its heat */
function bTillCell(g: Game, s: Site, e, p: Peasant) {
  var gw = g.gw;
  heatBecome(g, e.i, MAT.SOIL);
  if (++g.dug >= I_DUG && !g.dugSpark) { g.dugSpark = 1; iSpark(g, p, "dig"); }   /* (all that hoeing: ideas.ts) */
  s.last = g.tick;
  g.fx.thud++;
  pChips(g, e.i % gw + 0.5, ((e.i / gw) | 0) - 0.5, 3, [SAND_PAL[MAT.SOIL][0], SAND_PAL[MAT.SOIL][60], SAND_PAL[MAT.SAND][0]]);
  if (p.sayT <= 0 && Math.random() < 0.06) pSay(g, p, "till");
}
/* a board into the plan. the cell keeps whatever heat it had: a board brought in at room temperature, near enough */
/* the water in cell j shoved out of the way: through the water it is part of, to the nearest open air over or beside it
   (the top of it, or a gap in a lid over it), heat and all. false if it is shut in, with nowhere to go */
function bShove(g: Game, j: number, not?) {   /* (not: cells it is not to go to: a mould it is being shoved out of, say) */
  var gw = g.gw, n = g.m.length, seen = {}, Q = [j], h = 0, i, k, nb, to = -1;
  seen[j] = 1;
  while (h < Q.length && h < 600 && to < 0) {
    i = Q[h++];
    var x = i % gw, N = [i - gw, x > 0 ? i - 1 : -1, x < gw - 1 ? i + 1 : -1, i + gw];
    for (k = 0; k < 4 && to < 0; k++) {
      nb = N[k];
      if (nb < 0 || nb >= n || seen[nb]) continue;
      seen[nb] = 1;
      if (g.m[nb] === MAT.EMPTY) { if (not && not[nb]) Q.push(nb); else to = nb; }
      else if (WET[g.m[nb]] || (g.m[nb] === g.m[j] && B_SHOVE[g.m[j]])) Q.push(nb);   /* (through water, or through the oil it is part of) */
    }
  }
  if (to < 0) return false;
  heatSync(g, j); heatSync(g, to); sandSwap(g, j, to);
  return true;
}
function bPlace(g: Game, s: Site, e, p: Peasant) {
  var gw = g.gw, x = e.i % gw, y = (e.i / gw) | 0;
  /* (where it goes in water, the water is shoved out of the way, up to the top of it, heat and all: none of it lost. a
     pocket of water shut in, with nowhere to go: left a while) */
  /* (a cell that was waited on, under water, and the water is shut in after all, under the deck of the bridge it is
     the step of, say: let be a good long while, and the rest of it finished without it. bSoak) */
  if (B_SHOVE[g.m[e.i]] && !bShove(g, e.i)) {
    if (e.soak) { e.sealed = g.tick + B_LETBE; e.wet = false; e.soak = 0; } else e.wait = g.tick + 300;
    return;
  }
  if (!bPay(g, p, s, e)) return;
  if (e.redo && g.m[e.i] === MAT.PLANK) p.boards = (p.boards || 0) + 1;   /* (the old board, out, and into their pocket) */
  if (e.over && g.m[e.i] !== e.v) { if (g.m[e.i] === MAT.PLANK) p.boards = (p.boards || 0) + 1; else if (g.m[e.i] === MAT.BRICK) p.stone = (p.stone || 0) + 0.5; }   /* (storeys.ts) */
  if (e.gild && g.m[e.i] === MAT.BRICK) p.stone = (p.stone || 0) + 0.5;   /* (the stand-in, out: wonders.ts) */
  if (e.v === MAT.STAINED && g.m[e.i] === MAT.GLASS) p.glass = (p.glass || 0) + 1;   /* (the plain pane, out: monuments.ts) */
  /* (concrete goes in wet, into its form, and sets there: wonders.ts) */
  var wet = e.v === MAT.CONCRETE && !e.set; e.set = false;
  sandSet(g, e.i, wet ? MAT.MORTAR : e.v);
  if (e.soak) { e.soak = 0; e.wet = false; }   /* (in, at last, where the water was: next time it is waited for again. bSoak) */
  g.aux[e.i] = wet ? 128 : e.a;
  if (e.sh >= 0) g.sh[e.i] = e.sh;
  if (e.v === MAT.TURF) { g.sh[e.i] |= 4; turfMark(g, e.i); }   /* (a sod, laid raw: it takes in time. world.ts turfStep) */
  heatAccept(g, e.i);
  s.last = g.tick;
  if (s.wonder) s.puts = (s.puts || 0) + 1;
  if (e.v === MAT.BRICK) s.noStone = 0;   /* (stone came: bTaskBuild) */   /* (how much of a great work has gone in: wonders.ts wLayBy) */
  g.fx.hammer++;
  pChips(g, x + 0.5, y + 0.5, 2, [SAND_PAL[e.v][0], SAND_PAL[e.v][40]]);
  if (p.sayT <= 0 && Math.random() < 0.06) pSay(g, p, e.v === MAT.CROP ? "sow" : (s.repair ? "repair" : "build"));
}
/* a spadeful of sand off the plot, flung out of the way. it lands where it lands, heat and all */
function bDig(g: Game, s: Site, e, p: Peasant) {
  var gw = g.gw, x = e.i % gw, y = (e.i / gw) | 0, out = x + 0.5 < s.cx ? -1 : 1, c = g.m[e.i];
  if (e.strip) { sStrip(g, s, e, p); return; }   /* (a built cell to come out, a gable under a new storey: storeys.ts) */
  /* a log in the way (off a tree somebody felled, or fallen into a hole that should be empty): chopped out of it, and kept */
  if (c === MAT.WOOD) {
    heatVacate(g, e.i); p.logs = (p.logs || 0) + 1; s.last = g.tick; g.fx.thud++;
    pChips(g, x + 0.5, y + 0.5, 4, [SAND_PAL[MAT.WOOD][40], SAND_PAL[MAT.WOOD][200]]);
    return;
  }
  /* a puddle down a mine: a bucketful, carried up and tipped on the spoil heap */
  if (e.drain && LIQUID[c]) { if (!mSpoil(g, s, e.i)) heatVacate(g, e.i); s.last = g.tick; g.fx.splash++; return; }
  /* stray wheat where something else goes: pulled up, and thrown on the ground (bStray) */
  if (bStray(g, e, c)) { heatVacate(g, e.i); s.last = g.tick; g.fx.thud++; return; }
  if (!B_DIG[c]) return;
  if (s.hill && hlDig(g, s, e, p)) return;   /* (sand off the hill is the hill's: hill.ts) */
  /* (a sod dug is sand: thrown, it lands as sand, not as turf nobody laid. world.ts turfStep) */
  if (c === MAT.TURF) { heatBecome(g, e.i, MAT.SAND); c = MAT.SAND; }
  g.dug++;   /* (a village that has done enough of this thinks of landscaping: ideas.ts) */
  if (g.dug >= I_DUG && !g.dugSpark) { g.dugSpark = 1; iSpark(g, p, "dig"); }
  /* (the head of a mine sunk through sand that pours back in as fast as it is dug: after enough of that, they leave
     it, and sink one somewhere firmer. mines.ts) */
  if (s.kind === "mine" && !s.done && !s.repair && !s.sunk && (e.digs = (e.digs || 0) + 1) > 60) { mGiveUpMine(g, s, p); return; }   /* (the first sinking only) */
  /* (and a great work dug into a bank of sand that slides back into the hole as fast as it is dug: the same. the baths,
     say, sunk beside a dune. wonders.ts) */
  if (s.wonder && !s.done && !s.repair && e.v === MAT.EMPTY && (e.digs = (e.digs || 0) + 1) > 60) { wGiveUpSand(g, s, p); return; }
  /* (where a great work's stone (or firebrick) goes, sand that runs back in as fast as it is dug out: after a few
     spadefuls, it is driven in where the sand lies, as the cathedral's crypt walls are. wonders.ts) */
  if (s.wonder && e.v !== MAT.EMPTY && (e.digs = (e.digs || 0) + 1) > 4) e.drive = true;
  /* down the head of a mine there is no throwing it out: it is carried up and tipped on the spoil heap (mines.ts) */
  if (e.clear && s.spots) mSpotDug(g, s);   /* (sand slid in where they stand to work it: mines.ts) */
  if ((s.mine || (e.clear && s.spots)) && !P_LEAF[c] && mSpoil(g, s, e.i)) { g.dug++; s.last = g.tick; g.fx.thud++; return; }
  /* greenery is just cleared. sand goes up and out over their shoulder (or the other, if that way is blocked), high
     enough to clear the sides of a hole as steep as sand stands, and far enough to land well outside it. with no way
     to throw it, it is trodden down instead */
  if (P_LEAF[c] || c === MAT.SEED || !bToss(g, e.i, out)) { g.aux[e.i] = 0; heatVacate(g, e.i); }
  s.last = g.tick;
  g.fx.thud++;
  if (p.sayT <= 0 && Math.random() < 0.05) pSay(g, p, "dig");
}
/* throw cell j (a spadeful of sand) up and away: out first, then the other way. only if the arc it would fly on is
   clear for the first dozen cells or so, or it hits whatever is in the way and lands right back where it came from */
function bToss(g: Game, j: number, out: number) {
  var gw = g.gw, x = j % gw, y = (j / gw) | 0, k, t, X, Y, ok;
  /* (in a village with great works going on: in quarter-ticks, from the hole out. a tick at a time, the first look is
     already two rows up, past a cell of ash or sand right over the shoulder of the hole, which the spadeful hits on the
     way out and drops back in: dug, and back, a field under a heap of ash, for ever) */
  var dt = g.wAny ? 0.25 : 1;
  for (k = 0; k < 2; k++, out = -out) {
    for (ok = true, t = dt; t <= 14 && ok; t += dt) {
      X = x + 0.5 + out * t; Y = y + 0.5 - 1.7 * t + 0.055 * t * t;
      if (X < 0 || X >= gw || Y < 0) break;
      if (Math.floor(X) === x && Math.floor(Y) === y) continue;   /* (the spadeful itself, still in the hole) */
      if (!AIRY[pCell(g, Math.floor(X), Math.floor(Y))]) ok = false;
    }
    if (ok && g.wAny && !bTossLands(g, x, y, out)) ok = false;
    if (ok && sandFling(g, j, out * (0.9 + Math.random() * 0.2), -1.6 - Math.random() * 0.2)) return true;
  }
  return false;
}
/* (in a village with great works going on: and not where it comes down in water, or on a great work: a field dug beside
   the hanging gardens throws its sand into their pool, a spadeful at a time, and the pool is never full. followed on
   past the first cells, the same arc, to the first thing it meets) */
function bTossLands(g: Game, x: number, y: number, out: number) {
  var gw = g.gw, t, X, Y, px = -1, py = -1, c, k, s;
  for (t = 0.25; t <= 90; t += 0.25) {   /* (in quarter-ticks: coming down, a grain falls a cell and more a tick, and a puddle is a cell deep) */
    X = Math.floor(x + 0.5 + out * t); Y = Math.floor(y + 0.5 - 1.7 * t + 0.055 * t * t);
    if (X < 0 || X >= gw || Y >= g.gh) return true;   /* (off the edge, or down a hole out of the grid: nobody's pool) */
    if (Y < 0 || (X === x && Y === y)) continue;   /* (the spadeful itself, still in the hole it came out of) */
    c = pCell(g, X, Y);
    if (!AIRY[c]) break;
    px = X; py = Y;
  }
  if (t > 90 || px < 0) return true;
  if (LIQUID[c]) return false;
  for (k = 0; k < g.sites.length; k++) {
    s = g.sites[k];
    if (s.wonder && px >= s.x0 - 1 && px <= s.x1 + 1 && py >= s.y0 - 1 && py <= s.y1 + 1) return false;
  }
  return true;
}
function bFinish(g: Game, s: Site, p: Peasant) {
  if (s.hill) { hlDone(g, s, p); return; }   /* (a stage of the hill, a scrape, the hill mended: hill.ts) */
  if (s.wonder && !wReady(g, s)) return;   /* (wet concrete in it, still going off: wonders.ts) */
  s.done = true; s.last = g.tick; s.nothing = 0; s.prio = false;   /* (seen to first, and seen to: cursor.ts PRIORITY) */
  /* (the ground cleared for it only had to be cleared the once: a bush grown back there since is no damage) */
  if (!s.mine && s.kind !== "pond") for (var q = 0; q < s.plan.length; q++) { var eq = s.plan[q]; if (eq.v === MAT.EMPTY && !eq.clear && !eq.drain) eq.once = true; }
  var o = bOwner(g, s);
  /* what is left on the pile (a log sawn for one board, say) goes home with whoever finished it */
  if (s.stock && p) for (var r in s.stock) {
    if (r === "wood") p.boards = (p.boards || 0) + s.stock.wood; else p[r] = hardyPocket(r, (p[r] || 0) + s.stock[r], p[r] || 0);
    if (r === "stained") bTints(s, p, s.stock[r]);
    s.stock[r] = 0;
  }
  g.fx.pop++;
  if (s.sow) { s.sow = s.repair = false; if (p && p.sayT <= 0) pSay(g, p, "sown"); return; }   /* a field sown again: no news */
  if (s.repair) {
    s.repair = false;
    if (s.bins?.supplied) loftService(g, s);
    /* (a clearing-out that was not news is not news when it is done either) */
    if (!s.quiet && !s.curBy) feed(g, bLabel(s).charAt(0).toUpperCase() + bLabel(s).slice(1) + (s.redo ? " is stone now. let it burn" : " is as good as new"), "#a8e08a", "fix" + s.id);   /* (put up by the sky: it says so itself. cursor.ts) */
    s.quiet = false;
    s.redo = false;
    achieve(g, "rebuilt");
    if (s.stone) achieve(g, "stonehouse");
    if (p) pSay(g, p, "built", true);
    return;
  }
  if (s.kind === "house") {
    if (s.dug) hlDugDone(g, s, o);   /* (a room in the hill: hill.ts) */
    else if (s.hut) { feed(g, bLabel(s).charAt(0).toUpperCase() + bLabel(s).slice(1) + " has doors and a bed now", "#a8e08a", "plan" + s.id); achieve(g, "door"); }
    else {
      feed(g, (s.who ? pTitle(s.who) : "the village") + " has a house now", "#a8e08a", "plan" + s.id);
      achieve(g, "house");
      var n = 0;
      for (var k = 0; k < g.sites.length; k++) if (g.sites[k].kind === "house" && !g.sites[k].hut && g.sites[k].done) n++;
      if (n >= 3) achieve(g, "village");
    }
    if (o) { o.home = s.id; pSay(g, o, s.dug ? "dugout" : "homeDone", true); }
    if (s.deck) { achieve(g, "stilts"); if (o) pSay(g, o, "deckHome", true); }   /* (a house on a platform: platforms.ts) */
  } else if (s.kind === "rain drain") {
    /* The lowest board at either end is a plug. Once fitted it can be pulled for an outfall. */
    for (var plug of s.plan) if ((plug.i / g.gw | 0) === s.y1 - 1 && plug.v === MAT.PLANK) plug.off = Infinity;
    feed(g, (p ? p.name : "the village") + " fitted the slats. dry feet above, a bucket of rain below", "#9ad0ff", "plan" + s.id);
  } else if (s.kind === "storey") sFinish(g, s, p);   /* (storeys.ts) */
  else if (s.kind === "roofgarden") sRoofFinish(g, s, p);
  else if (s.kind === "deck") plFinish(g, s, p);   /* (platforms.ts) */
  else if (!iFinish(g, s, p)) {
    if (!s.curBy) feed(g, p.name + " built " + (s.kind === "stairs" ? "some stairs" : "a " + s.kind), "#a8e08a", "plan" + s.id);
    achieve(g, s.kind);
  }
  if (p && p !== o) pSay(g, p, "built", true);
}

/* -------------------------------------------------------------------
   KEEPING HOUSE: once a second or so, look the village over
   ------------------------------------------------------------------- */
function buildStep(g: Game) {
  if (!g.sites || g.tick % 30) return;
  if (g.tick % 600 === 0) mFloodClock(g);   /* (the mines' flood clocks run whether or not anybody is planning: mines.ts) */
  if (g.rubble != null) hlBuildTick(g);   /* (the heap, and the hill: hill.ts) */
  var S = g.sites, k, s, j;
  for (k = S.length - 1; k >= 0; k--) {
    s = S[k];
    if (s.kind === "rain drain" && s.done && !s.rainCaught && !s.handH) tDrainCatch(g, s);
    /* the owner is gone. their name stays on it until somebody moves in */
    if (s.owner && !bOwner(g, s)) { s.owner = 0; if (!sDwelling(s) || !s.done) s.who = ""; }
    if (!s.done) bSoak(g, s);   /* (the wait for water to run off goes on with nobody there: bSoak) */
    if (!s.done && s.kind === "grave") bStoneCross(g, s);
    /* A missing footing can be the only fault. Once the roof below
       is mended, the crew has nothing left to hammer into place. */
    if (s.repair && (s.platform || hRaisedTower(g, s)) && !s.handH && !s.handD && bFinished(g, s)) bFinish(g, s, null);
    if (s.done) { if (((g.tick / 30) + s.id) % 4 === 0) bInspect(g, s, k); }
    /* a field that has not come on at all in a good while (buried under a fall of sand, say, its earth out of anybody's
       reach): given up, busy or not, so that another can be started. a village is not to starve waiting on it */
    else if (s.kind === "farm" && !s.repair && g.tick - s.last > 5000) {   /* (a new one: one being sown again is kept) */
      feed(g, "the village gave up on " + bLabel(s) + ". another field, somewhere else", "#c8d0dc", "plan" + s.id);
      bGiveBack(s, bNearestLiving(g, s)); bRemove(g, k); g.resow = 1;   /* (and another, wherever there is room: ideas.ts) */
      iFarmNo(g, s.x0, s.x1, 30000);   /* (not there again, for a good while) */
    }
    else if (g.tick - s.last > 20000 && !bBusy(g, s) && (!s.wonder || (s.platform && !s.repair && plObstructed(g, s))) && !(s.hill && (s.stage || s.whole || s.store)) && !(g.know.deck && plCarries(g, s))) {   /* (a great work waits: wonders.ts. and a platform with a house on it: platforms.ts) */
      /* nobody has touched it in ages. a house that is mostly up is lived in as it is; anything else is forgotten */
      if ((sDwelling(s) || s.free) && (s.repair || s.hut || bShare(g, s) > 0.6)) {
        s.done = true; s.repair = s.sow = s.quiet = false; s.last = g.tick;
        if (sDwelling(s)) bLetBe(g, s);   /* (a field is sown again quietly as it is: ideas.ts) */
        if (sDwelling(s) && bOwner(g, s)) bOwner(g, s).home = s.id;
      }
      else { feed(g, "the village gave up on " + bLabel(s), "#c8d0dc", "plan" + s.id); bGiveBack(s, bNearestLiving(g, s)); bRemove(g, k); }
    }
  }
  /* an empty house: the nearest peasant without one moves in */
  for (k = 0; k < S.length; k++) {
    s = S[k];
    if (!sDwelling(s) || s.owner || !s.done) continue;
    var best = null, bd = 1e9;
    for (j = 0; j < g.peasants.length; j++) {
      var q = g.peasants[j];
      if (q.dead || q.state === "space" || bHome(g, q) || bOwnsSite(g, q)) continue;
      var d = Math.abs(q.x - s.cx);
      if (d < bd) { bd = d; best = q; }
    }
    if (!best) continue;
    var old = s.who;
    s.owner = best.id; s.who = best.short; best.home = s.id;
    if (s.kind === "storey") feed(g, best.name + " moved into the flat over " + bLabel(sHouseOf(g, s) || s), "#a8e08a");
    else feed(g, best.name + " moved into " + (old ? pTitle(old) + "'s old " + (s.hut ? "hut" : "house") : "the empty " + (s.hut ? "hut" : "house")), "#a8e08a");
    pSay(g, best, "moveIn", true);
  }
  sStep(g);   /* (a flat whose floor below is gone goes with it: storeys.ts) */
  plStep(g);   /* (and a house whose platform is gone: platforms.ts) */
}
/* a site taken as done with some of it never put up (buildStep): what is not up is let be a good long while
   (B_STALE), or the next look over it (bInspect) finds it all still missing, opens it again, and says so, and in another
   while it is taken as done again, and so on for ever. when the while is up and it is opened again for only that, that
   is not news. (it is not built, for all that: bOk does not count it) */
var B_STALE = 40000;
function bLetBe(g: Game, s: Site) {
  for (var k = 0; k < s.plan.length; k++) if (!bOk(g, s.plan[k])) s.plan[k].letBe = g.tick + B_STALE;
}
/* how much of it is up */
function bShare(g: Game, s: Site) {
  var n = 0, ok = 0;
  for (var k = 0; k < s.plan.length; k++) { var e = s.plan[k]; if (e.v === MAT.EMPTY) continue; n++; if (bOk(g, e)) ok++; }
  return n ? ok / n : 1;
}
function bBusy(g: Game, s: Site) {
  for (var k = 0; k < g.peasants.length; k++) { var t = g.peasants[k].task; if (t && t.kind === "build" && t.site === s.id) return true; }
  return false;
}
/* a finished site, looked over: a few cells gone and it is reopened for repairs. most of it gone and it is a ruin. a
   field with only its crop gone (eaten, mostly) is not damaged, just harvested: it is quietly reopened, to sow again.
   earth blown out of a field is not put back (it is tilled where it lies, never brought), but it counts towards a ruin */
function bInspect(g: Game, s: Site, idx) {
  var gw = g.gw, n = 0, gone = 0, broken = 0, crops = 0, silt = 0, stale = 0, siltStale = 0, k, e, x, y, wt;
  if (s.handH || s.handD) return;   /* (in the hand, or sunk with its fire and not yet seen to be out: not a ruin, and nothing to mend here, until then. hand.ts) */
  if (s.melts) return;   /* (the ice palace melts, and is mourned, not mended: pleasures.ts) */
  if (s.kind === "tunnel" && mRetired(g, s)) return;   /* (a gallery written off: nobody is going to clear it out. mines.ts) */
  if (s.platform) for (k = 0; k < s.platform.count; k++) {
    var material = g.m[s.plan[k].i];
    if (material === MAT.FIRE || material === MAT.EMBER) return;
  }
  if ((s.platform && !plStanding(g, s)) || (s.tower && hTowerDown(g, s))) gone++;   /* includes missing footing below an otherwise intact frame */
  mSpotSilt(g, s);   /* (sand slid over the place to stand at a furnace, or a pump: mines.ts) */
  if (s.whole) { if (hlBurning(g, s)) return; }   /* (the hill: only fire on it, not a camp fire in its box. hill.ts) */
  else {
    var m0 = g.m, by0 = s.y0 < 0 ? 0 : s.y0, by1 = s.y1 >= g.gh ? g.gh - 1 : s.y1;
    var bx0 = s.x0 < 0 ? 0 : s.x0, bx1 = s.x1 >= gw ? gw - 1 : s.x1;
    for (y = by0; y <= by1; y++) {
      var brow = y * gw;
      for (x = bx0; x <= bx1; x++) {
        var c = m0[brow + x];
        if (c === MAT.FIRE || c === MAT.EMBER) return;   /* still burning: wait until it is out */
      }
    }
  }
  for (k = 0; k < s.plan.length; k++) {
    e = s.plan[k];
    if (e.letBe > g.tick) continue;   /* (never put up, and let be a while: bLetBe) */
    if (e.late) { if (bOk(g, e)) e.late = false; else continue; }   /* (a rung or a door of the hill's not in yet: not damage. hill.ts) */
    /* (sand slid back into a pond, or a mine; a log fallen into one counts for more: it stops up the ladder) */
    if (e.v === MAT.EMPTY) {
      if ((s.kind === "pond" || s.mine || e.clear) && !bOk(g, e) && bFree(g, e)) { wt = e.foot ? (g.m[e.i] === MAT.SAND ? 1 : 0) : g.m[e.i] === MAT.WOOD || LIQUID[g.m[e.i]] || e.clear ? 5 : 1; silt += wt; if (e.letBe) siltStale += wt; }
      continue;
    }
    var lost = !bOk(g, e) && bFree(g, e);
    if (e.v === MAT.CROP) { if (lost) crops++; continue; }
    if (lost) { gone++; if (e.letBe) stale++; }
    /* A bare roof needs rethatching. The timber frame determines whether the hut is a ruin. */
    if (e.v === MAT.THATCH) continue;
    n++;
    if (lost || (e.v === MAT.SOIL && !bOk(g, e))) broken++;
  }
  /* (nor a floor with a flat on it: what is over it stands, and the floor is mended under it. storeys.ts) */
  if ((broken > n * 0.6 || s.handX) && !s.mine && !(g.know.storey && sDwelling(s) && sOver(g, s)) && !(g.know.deck && plCarries(g, s))) {   /* (a mine is a hole in the ground: there is no knocking that down. nor a platform with a house on it: platforms.ts) */
    var o = bOwner(g, s);
    if (s.handWet && !iFlames(g, s).length) handSky(g, s);   /* (out, all round it, and gone at once: the sky put it out before it went. hand.ts) */
    var flew = s.handT != null && g.tick - s.handT < H_LONG && handRuined(g, s, o);   /* (it flew, and came down in pieces, or somewhere it could not be a house: hand.ts) */
    if (s.curBy !== "raze") feed(g, bLabel(s).charAt(0).toUpperCase() + bLabel(s).slice(1) + " is gone", "#ff9a8a", "fix" + s.id);   /* (knocked down by the sky: it said so. cursor.ts) */
    if (o && sDwelling(s)) { o.home = 0; pSay(g, o, "lostHome", true); }
    if (s.kind === "house") { achieve(g, "ruin"); if (!flew) wTale(g, "house", o, bLabel(s), s.cx, s.y1); }
    bRemove(g, idx);
    return;
  }
  if (s.handX) delete s.handX;   /* (a flat stands on it, or a house on it: mended, then. hand.ts) */
  if (s.curBy === "raze") s.curBy = null;   /* (and the sky's knocking down, too: cursor.ts) */
  if (silt > 4) {
    s.done = false; s.repair = true; s.last = g.tick; s.helped = {};
    /* (the same site cleared out again so soon is not news) */
    s.quiet = g.tick - (s.clearNews || -1e9) < 8000 || siltStale === silt;   /* (or only what was let be: bLetBe) */
    if (!s.quiet) { s.clearNews = g.tick; feed(g, "the village is clearing out " + bLabel(s), "#a8e08a", "fix" + s.id); }
    return;
  }
  if (!gone) {
    if (crops) { s.done = false; s.repair = s.sow = true; s.last = g.tick; s.helped = {}; }
    return;
  }
  s.done = false; s.repair = true; s.last = g.tick; s.helped = {};
  /* (nothing gone but what was let be when it was taken as done, and the while is up: another go at it, and no news) */
  s.quiet = stale === gone;
  if (s.quiet) return;
  /* a village that knows masonry, and has stone to hand, puts back what burned (or was knocked out) of a house in
     stone, which does not burn: the doors, the window and the bed are still wood */
  /* (as much of it as the stone in hand will lay: the rest in wood, as it was. not all of it in stone on the strength of
     a pocketful, and nothing going up while the rest of the stone is looked for) */
  var brick = 0, spare = sDwelling(s) && g.know.masonry ? bStoneSpare(g) : 0, room = Math.floor(spare / B_AMT[MAT.BRICK] + 1e-6);
  if (spare >= 6) for (k = 0; k < s.plan.length && brick < room; k++) {
    e = s.plan[k];
    if (e.v === MAT.PLANK && e.a !== 1 && !bOk(g, e) && bFree(g, e)) { e.v = MAT.BRICK; brick++; }
  }
  if (brick) s.stone = true;
  feed(g, (brick ? "the village is rebuilding " + bLabel(s) + " in stone" : "the village is fixing " + bLabel(s)), "#a8e08a", "fix" + s.id);
  var ow = bOwner(g, s);
  if (ow && sDwelling(s) && gone > 3) pSay(g, ow, "lostHome");
}

/* -------------------------------------------------------------------
   WHAT TO DO NEXT. called when they are looking for something to do,
   after food. true if they found something
   ------------------------------------------------------------------- */
function bPick(g: Game, p: Peasant) {
  var t, h;
  if ((p.tired || 0) > B_SLEEPY) { p.task = { kind: "sleep", t: 0 }; if (p.sayT <= 0) pSay(g, p, "bed"); return true; }
  if (p.cold > SHELTER_COLD && !isWinter(g)) {
    if (g.wAny && wWarmBath(g, p)) return true;   /* (warm baths, if there are any: wonders.ts) */
    t = bFindFire(g, p, 80);
    if (t) { p.task = { kind: "warm", x: t.x, y: t.y, t: 0 }; return true; }
    /* no fire: make one, with logs (or coal out of the mine, which burns longer); else home, where it is warmer */
    if ((p.logs || 0) >= 3 || (p.coal || 0) >= 3) {
      var cx = Math.floor(p.x) + p.dir * 5;
      if (pCampOk(g, p, cx, Math.floor(p.y))) { p.task = { kind: "camp", x: cx, y: Math.floor(p.y), t: 0, act: 0, coal: (p.logs || 0) < 3 }; return true; }
    }
    if ((h = bHome(g, p)) && !bInside(h, p)) { p.task = { kind: "home", t: 0, stay: 600 }; return true; }
  }
  /* the heap's stone in their pockets: back to the hill with it. carrying nothing: hauling or scraping for it (hill.ts) */
  if (g.know.hill && p.cold <= 80) {
    if (p.rubble && p.stone >= 1 && (t = hlRejoin(g, p))) { bJoin(g, p, t); return true; }
    if (!bCarries(p) && !hlYield(g) && hlTry(g, p)) return true;   /* (unless the hill gives way to the furnace: then last of all, hlLate) */
  }
  /* something going up that they could help with: with what they carry, or (now and then, empty-handed) a site left
     with what it needs on its pile and nobody building it */
  var s = bCarries(p) ? bNearestSite(g, p, B_SITE_RANGE) : (bPrioSite(g, p) || (Math.random() < 0.2 ? bNearestSite(g, p, B_SITE_RANGE, true) : null));
  if (s) { bJoin(g, p, s); return true; }
  /* A pole in reach can pay an outstanding bill before the builder goes exploring. */
  if (bWood(p) <= 0.3 && p.cold < SHELTER_COLD && g.sites.some(s => !s.done && !s.free && Math.abs(s.cx - p.x) <= 150) &&
      meadowFind(g, p, MAT.FRAMECANE)) return true;
  if (bWood(p) > 0.3) {
    var tried = false;
    if (!bHome(g, p) && !bOwnsSite(g, p) && p.logs >= 4 && !p.planCD && bHouses(g) < Math.min(B_HOUSES, bAlive(g)) && !bGoingUp(g)) {
      if (bPlanHouse(g, p)) return true;
      tried = true;
      if (g.know.masonry) g.noPlotT = g.tick;   /* (no plot: crowded, maybe. storeys.ts) */
    }
    var cd0 = p.planCD;   /* (whether they could plan anything before sTry had its go: platforms.ts) */
    if (g.know.storey && sTry(g, p)) return true;   /* (no room on the ground: on top, then. storeys.ts) */
    if (g.know.roofgarden && sTryRoof(g, p)) return true;   /* (and a field up there: storeys.ts) */
    if (g.know.deck && plTry(g, p, cd0)) return true;             /* (no roof will take a floor: make some ground. platforms.ts) */
    if (tried) p.planCD = 2400;
  }
  if (g.know.deck && loftPick(g, p)) return true;
  if (p.wantPlant) {
    p.wantPlant = false;
    t = bPlantSpot(g, p, g.know.forest ? 120 : 40, !!g.know.forest);
    if (t) { p.task = { kind: "plant", x: t.x, y: t.y, t: 0, act: 0, loose: !!g.know.forest }; return true; }
  }
  /* A free pair of hands for the wheat before going for a walk. */
  if (IRRIGATION && g.know.bucket && p.hunger <= P_HUNGRY && !g.blaze.length && iGoWater(g, p)) return true;
  /* bored, and not yet bored enough for mischief: go and see something (paths.ts) */
  if (p.bored > 600 && !p.exploreCD && Math.random() < 0.25) {
    p.exploreCD = 1500 + irnd(1500);
    if (explorePick(g, p)) return true;
  }
  return false;
}
/* one tick of one of the jobs in here, or undefined if it is not one of ours */
function bTask(g: Game, p: Peasant, k: Task) {
  if (k.loft) return loftTask(g, p, k);
  if (k.kind === "shelter") return seasonShelter(g, p, k);
  if (p.hlsand && hlCarryNow(g, p, k)) return false;   /* (a pocketful of sand for the hill: carried first. hill.ts) */
  if (k.kind === "build") return bTaskBuild(g, p, k);
  if (k.kind === "rubble") return hlTaskRubble(g, p, k);   /* (hill.ts) */
  if (k.kind === "hlsand") return hlTaskSand(g, p, k);
  if (k.kind === "sleep") return bTaskSleep(g, p, k);
  if (k.kind === "warm") return k.winterFire ? seasonWarm(g, p, k) : bTaskWarm(g, p, k);
  if (k.kind === "home") return bTaskHome(g, p, k);
  if (k.kind === "plant") return bTaskPlant(g, p, k);
  if (k.kind === "explore") return exploreTask(g, p, k);
  if (k.kind === "warming") return sTaskWarming(g, p, k);   /* (a housewarming, upstairs: storeys.ts) */
  if (k.kind === "leave") return sTaskLeave(g, p, k);       /* (over the hills: storeys.ts) */
  return iTask(g, p, k);
}

/* bed: their own, if they have one with a bed in it. otherwise wherever they are standing */
function bTaskSleep(g: Game, p: Peasant, k: Task) {
  var h = bHome(g, p);
  if (!h && g.know.deck) { var u = plUnder(g, p, k); if (u !== undefined) return u; }   /* (no home: under a platform, then. platforms.ts) */
  if (!h && g.hill) { var uh = hlUnder(g, p, k); if (uh !== undefined) return uh; }   /* (or the hall, in the hill: hill.ts) */
  if (++k.t > (h && h.deck ? 3600 : 1500) || !h || !h.bed || pCell(g, h.bed.x, h.bed.y) !== MAT.BED) { bNap(g, p); return true; }
  var bx = h.bed.x + 0.5, dx = bx - p.x, fy = Math.floor(p.y);
  if (Math.abs(dx) < 0.7 && Math.abs(fy - (h.bed.y - 1)) <= 1) {
    p.x = bx; p.sleep = B_SLEEP + irnd(500); p.tired = 0; p.inBed = true;
    p.task = null; p.taskDone = true;
    pSay(g, p, "sleep", true);
    return true;
  }
  var bed = h.bed, left = pathGo(g, p, "bed" + h.id, bed.x, bed.y - 1, function (x, y) { return x === bed.x && y === bed.y - 1; });
  if (left < 0) p.dir = dx < 0 ? -1 : 1;
  if (pStuck(p, k, left > 0 ? left : Math.abs(dx) + Math.abs(fy - h.bed.y))) { bNap(g, p); return true; }
  return false;
}
function bNap(g: Game, p: Peasant) {
  p.sleep = (B_SLEEP >> 1) + irnd(300); p.tired = B_SLEEPY * 0.4; p.inBed = false;
  if (p.underDeck) p.underDeck = false;   /* (a nap cut short, by a hand or a blast, left it set: platforms.ts) */
  p.task = null; p.taskDone = true;
  pSay(g, p, "nap", true);
}
/* asleep: lie still, snore now and then, wake up when it is time or when something happens */
function bSleeping(g: Game, p: Peasant) {
  if (p.panic > 0 || p.fire || p.cold > 300 || (isWinter(g) && p.cold >= SHELTER_COLD && !seasonInside(g, Math.floor(p.x), Math.floor(p.y))) || p.acid > 0 || p.breath < P_BREATH) { bWake(g, p); return false; }
  /* a bed that is no longer there */
  if (p.inBed && !SOLID[pCell(g, Math.floor(p.x), Math.floor(p.y) + 1)]) { bWake(g, p); return false; }
  p.pose = "sleep"; p.idle = 0;
  if (--p.sleep <= 0) { bWake(g, p); return true; }
  if (p.sleep % 170 === 0 && p.sayT <= 0) pSay(g, p, "sleep");
  return true;
}
function bWake(g: Game, p: Peasant) {
  var under = !!p.underDeck && !p.inBed, rough = !p.inBed && !under;   /* (under a platform is out of the weather, and no backache: platforms.ts) */
  if (p.underDeck) p.underDeck = false;
  p.sleep = 0; p.inBed = false;
  if (rough && g.know.masonry && !g.know.storey && !p.wspark) wSpark(g, p, "storey");   /* (a night on the ground, and no room: storeys.ts) */
  if (rough && g.know.storey && !g.know.deck && !p.wspark && plReady(g)) wSpark(g, p, "deck");   /* (and no roof that will take a floor: platforms.ts) */
  pSay(g, p, under ? "underWake" : rough && Math.random() < 0.7 ? "backache" : "wake", true);
}

/* cold: go and stand by a fire. a respectful distance from it */
function bFindFire(g: Game, p: Peasant, R: number) {
  var fx = Math.floor(p.x), fy = Math.floor(p.y), best = null, bd = 1e9, x, y, c, d;
  for (y = fy - 14; y <= fy + 6; y++) for (x = fx - R; x <= fx + R; x++) {
    c = pCell(g, x, y);
    if (c !== MAT.FIRE && c !== MAT.EMBER) continue;
    d = Math.abs(x - fx) + Math.abs(y - fy) * 2;
    if (d < bd) { bd = d; best = { x: x, y: y }; }
  }
  return best;
}
function bHotNear(g: Game, x0: number, y0: number, r: number) {
  for (var y = y0 - r; y <= y0 + r; y++) for (var x = x0 - r; x <= x0 + r; x++) { var c = pCell(g, x, y); if (c === MAT.FIRE || c === MAT.EMBER) return true; }
  return false;
}
function bTaskWarm(g: Game, p: Peasant, k: Task) {
  if (k.visitCamp) {
    if (++k.t > 600 || isWinter(g) || !pCanPause(g, p) ||
        (k.t % 15 === 0 && (!bHotNear(g, k.x, k.y, 3) || seasonFireAt(g, k.standX, k.standY, false) < 0)))
      return iDone(p, true);
    if (!seasonWalkToFire(g, p, k)) { k.resting = false; return false; }
    p.dir = p.x < k.x ? 1 : -1;
    p.pose = "handsOut";
    if (!k.resting && p.sayT <= 0) pSay(g, p, "camp");
    k.resting = true;
    return true;
  }
  if (++k.t > 1800 || (!k.social && p.cold <= 0)) {
    if (!k.social && p.sayT <= 0) pSay(g, p, "warm");
    p.task = null; p.taskDone = true; return false;
  }
  if (k.t % 30 === 0 && !bHotNear(g, k.x, k.y, 3)) { p.task = null; return false; }   /* it went out */
  var side = p.x < k.x + 0.5 ? -1 : 1, want = k.x + 0.5 + side * 7, dx = want - p.x;
  if (Math.abs(dx) > 1.2) {
    var wx = Math.round(want - 0.5), left = pathGo(g, p, "warm" + k.x + "," + side, wx, k.y, function (x, y) { return Math.abs(x - wx) <= 1 && Math.abs(y - k.y) <= 6; });
    if (left < 0) p.dir = dx < 0 ? -1 : 1;
    if (pStuck(p, k, left > 0 ? left : Math.abs(dx))) { pGiveUp(g, p, k.x); return false; }
    return false;
  }
  p.dir = -side; p.idle = 0;
  if (p.cold > 0 && !isWinter(g)) p.cold = Math.max(0, p.cold - 3);   /* hands out to the flames */
  if (p.sayT <= 0 && Math.random() < 0.003) pSay(g, p, k.social ? "camp" : "warm");
  return true;
}
/* a campfire has been lit at (x, y): anybody nearby with nothing better to do comes and stands round it for a while */
function bGather(g: Game, p: Peasant, x: number, y: number, social = false) {
  if (social) {
    var guests = g.peasants.filter(q => q !== p && (!q.task || q.task.kind === "explore") && pCanPause(g, q) &&
      Math.abs(q.x - x) <= 64 && Math.abs(q.y - y) <= 16);
    guests.sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x));
    /* One guest on either side. Two coming down the same path would
       stand on top of each other for the whole visit. */
    for (var side of [-1, 1]) {
      var guest = guests.find(q => (q.x - x) * side > 0);
      if (!guest) continue;
      var here = navHere(g, guest);
      if (!here) continue;
      var path = navFind(g, here.x, here.y, (X, Y) =>
        (X - x) * side > 0 && Math.abs(X - x) <= 8 && Math.abs(Y - y) <= 6 && navStand(g, X, Y) === 1 &&
        !navLethalNear(g, X, Y, 5) && seasonFireAt(g, X, Y, true) >= 0, x, y, 160);
      if (!path) continue;
      var stand = path.length ? path[path.length - 1] : here;
      guest.idle = 0;
      guest.task = { kind: "warm", x, y, t: 0, social: true, visitCamp: true, standX: stand.x, standY: stand.y };
    }
    return;
  }
  for (var k = 0; k < g.peasants.length; k++) {
    var q = g.peasants[k];
    if (q === p || q.dead || q.state !== "walk" || q.task || q.sleep || Math.abs(q.x - x) > 90 || Math.abs(q.y - y) > 30 || Math.random() < 0.4) continue;
    q.task = { kind: "warm", x: x, y: y - 1, t: 0, social: true };
  }
}
/* is p indoors, in house h */
function bInside(h, p: Peasant) { return p.x > h.ix0 && p.x < h.ix1 + 1 && Math.abs(p.y - (h.F - 1)) <= 2.5; }
/* go home, and stay in for a bit */
function bTaskHome(g: Game, p: Peasant, k: Task) {
  var h = bHome(g, p);
  if (!h || ++k.t > 1500) { p.task = null; return false; }
  if (bInside(h, p)) {
    p.idle = k.stay || 400; p.task = null; p.taskDone = true;
    pSay(g, p, k.hide ? "safe" : "home");
    return true;
  }
  var left = bGoHome(g, p, h);
  if (pStuck(p, k, left > 0 ? left : Math.abs((h.ix0 + h.ix1 + 1) / 2 - p.x))) { p.task = null; return false; }
  return false;
}
/* steer p for indoors at h: by a route if there is one, else straight for it */
function bGoHome(g: Game, p: Peasant, h: Site) {
  var left = pathGo(g, p, "home" + h.id, Math.round(h.cx), h.F - 1, function (x, y) { return x >= h.ix0 && x <= h.ix1 && y >= h.F - 3 && y <= h.F - 1; });
  if (left < 0) p.dir = (h.ix0 + h.ix1 + 1) / 2 < p.x ? -1 : 1;
  return left;
}
/* things going bang: anyone with a house near enough runs for it, instead of just running. true if that is the plan */
function bHide(g: Game, p: Peasant) {
  var h = bHome(g, p);
  if (!h || Math.abs(h.cx - p.x) > 120 || Math.abs(h.F - p.y) > 40) return mHide(g, p);   /* (far from home: the cathedral, monuments.ts) */
  if (h.handH && handAway(g, h)) return mHide(g, p);   /* (home is up in the hand: not somewhere to be. hand.ts) */
  if (g.know.bucket && iBlazeOf(g, h.id)) return false;   /* (not into a house that is on fire) */
  if (bInside(h, p)) {
    p.panic = 0; p.idle = 400 + irnd(400); p.hid = g.tick;
    pSay(g, p, "safe", true);
    return true;
  }
  bGoHome(g, p, h);
  return true;
}

/* a sapling, after cutting a tree down: open ground, sand or ash under it, plenty of sky, nothing else growing close */
function bPlantSpot(g: Game, p: Peasant, R: number, loose: boolean) {
  var fx = Math.floor(p.x), fy = Math.floor(p.y), d, sd, x, y;
  for (d = 4; d <= R; d++) for (sd = -1; sd <= 1; sd += 2) {
    x = fx + d * sd;
    if (x < 8 || x > g.gw - 9) continue;
    var und = bUnder(g, loose);
    for (y = fy - 12; y <= fy + 12 && (!SOLID[pCell(g, x, y + 1)] || (und && B_SCRUB[pCell(g, x, y + 1)])); y++);
    if (y > fy + 12 || !bPlantOk(g, x, y, loose)) continue;
    return { x: x, y: y };
  }
  return null;
}
/* loose: a forester (ideas.ts) is planting the woods back, and knows a tree wants less room than all that: a crown's
   width from the next tree, room overhead to grow into, and only houses kept well clear of */
function bPlantOk(g: Game, x: number, y: number, loose) {
  var c = pCell(g, x, y + 1), k, yy, W = loose ? 6 : 10, H = loose ? 20 : 30, und = bUnder(g, loose);
  if (c !== MAT.SAND && c !== MAT.ASH) return false;
  if (hlOn(g, x)) return false;   /* (not on the hill, nor the heap: hill.ts) */
  if (pCell(g, x, y) !== MAT.EMPTY && !(und && B_SCRUB[pCell(g, x, y)])) return false;
  for (yy = y - H; yy <= y; yy++) for (k = -W; k <= W; k++) {
    c = pCell(g, x + k, yy);
    if (Math.abs(k) <= 2 && !AIRY[c] && !(und && B_SCRUB[c] && yy > y - B_SCRUB_H)) return false;
    if (c === MAT.WOOD || c === MAT.SAPLING || (LIQUID[c] && Math.abs(k) <= (loose ? 3 : W))) return false;
  }
  /* a tree is firewood waiting to happen: not next to anybody's house. (nor a foundry: it is hot, and its founder works
     the bellows from out beside it, six columns out and more. a crown spreads a long way: one planted eighteen out
     grew up round the station, and nobody could get to it. heavens.ts hSpotAt) */
  if (bSiteAround(g, x, y, loose ? "house" : null, 10) || bSiteAround(g, x, y, "foundry", 26) || (loose && (bSiteAround(g, x, y, null, 3) || bSiteAround(g, x, y, "furnace", 10) || bSiteAround(g, x, y, "well", 10)))) return false;
  return true;
}
/* the bushes a forester cuts back to plant: bushes and flowers, in the sapling's way (two columns either side, as high
   as a loose spot wants clear overhead). in a village with great works going on, whose valley had grown over with
   bushes twenty high: a sapling wants room only in the open, and there was no open left, the woods were never planted
   back, and everything that wanted wood waited on it until it was given up (the graves, the platforms, the houses) */
var B_SCRUB = new Uint8Array(NMAT); B_SCRUB[MAT.PLANT] = B_SCRUB[MAT.FLOWER] = 1;
var B_SCRUB_H = 21;
function bUnder(g: Game, loose) { return !!loose && !!g.wAny; }
function bTaskPlant(g: Game, p: Peasant, k: Task) {
  if (++k.t > 900) { p.task = null; return false; }
  var dx = k.x + 0.5 - p.x;
  if (Math.abs(dx) > 2.5 || Math.abs(dx) < 1 || Math.abs(Math.floor(p.y) - k.y) > 1) {
    var left = Math.abs(dx) < 1 ? -1 : pathGo(g, p, "plant" + k.x, k.x, k.y, function (x, y) { var d = Math.abs(x - k.x); return d >= 1 && d <= 2 && y === k.y; });
    if (left < 0) p.dir = (Math.abs(dx) < 1 ? -dx : dx) < 0 ? -1 : 1;
    if (pStuck(p, k, left > 0 ? left : Math.abs(Math.abs(dx) - 1.7))) { pGiveUp(g, p, k.x); return false; }
    k.act = 0; return false;
  }
  if (!bPlantOk(g, k.x, k.y, k.loose)) { p.task = null; return false; }
  p.dir = dx < 0 ? -1 : 1;
  k.act++;
  p.pose = (k.act >> 3) & 1 ? "eatB" : "stand";
  if (k.act % 10 === 0) pChips(g, k.x + 0.5, k.y + 0.5, 1, [SAND_PAL[MAT.SAND][0]]);
  if (k.act === 50) {
    var j = k.y * g.gw + k.x;
    /* (the bushes cut back first, where the sapling goes and over it) */
    if (bUnder(g, k.loose)) for (var uy = k.y - B_SCRUB_H + 1; uy <= k.y; uy++) for (var ux = k.x - 2; ux <= k.x + 2; ux++) {
      var uj = uy * g.gw + ux;
      if (ux >= 0 && ux < g.gw && uy >= 0 && B_SCRUB[g.m[uj]]) { g.aux[uj] = 0; heatVacate(g, uj); }
    }
    sandSet(g, j, MAT.SAPLING); g.aux[j] = 0; heatAccept(g, j);
    feed(g, p.name + " planted a tree", "#a8e08a", "plant");
    pSay(g, p, "plant", true);
    if (k.loose) achieve(g, "grove");
    p.task = null; p.taskDone = true; p.bored = 0;
  }
  return true;
}
/* a sapling: its tip climbs, leaving trunk behind it, then puts out a crown, a ring at a time. it all comes out of the
   air it grows into, heat and all, the way a plant grows */
function saplingGrow(g: Game, i: number, x: number, y: number, skipRnd?: boolean) {
  if (!skipRnd && Math.random() > 0.007) return;
  var gw = g.gw, m = g.m, a = g.aux[i], H = 9 + ((x * 7 + 3) % 6), dx, dy, j, r;
  if (a < H) {
    j = i - gw;
    if (y > 2 && m[j] === MAT.EMPTY && !SOLID[m[j - gw]]) {
      heatBecome(g, i, MAT.WOOD);
      sandSet(g, j, MAT.SAPLING); g.aux[j] = a + 1; heatAccept(g, j);
      return;
    }
    a = H;   /* something overhead: crown out from here */
  }
  r = a - H;
  var rx = 2 + r * 2, ry = 1 + r, cy = y - 1 - r;
  for (dy = -ry; dy <= ry; dy++) for (dx = -rx; dx <= rx; dx++) {
    if (dx * dx / (rx * rx + 0.5) + dy * dy / (ry * ry + 0.5) > 1 || Math.random() < 0.15) continue;
    var X = x + dx, Y = cy + dy;
    if (X < 0 || Y < 0 || X >= gw || Y >= g.gh) continue;
    j = Y * gw + X;
    if (m[j] === MAT.EMPTY) sandSet(g, j, MAT.PLANT);
  }
  if (r >= 2) { heatBecome(g, i, MAT.WOOD); achieve(g, "tree"); if (g.wAny) bThicken(g, x, y); }
  else { g.aux[i] = a + 1; heatAccept(g, i); }
}
/* a tree grown, in a village with great works going on: its trunk fills out, a second column of wood down the side of
   it, to the ground. (the great works, the decks, the houses over and over: a valley's worth of one-cell trunks was
   chopped bare, and everything that wanted wood waited on saplings, a log a cell. a grown tree is twice the timber) */
function bThicken(g: Game, x: number, y: number) {
  var gw = g.gw, m = g.m, s, yy, j, ok, c;
  for (s = 1; s >= -1; s -= 2) {
    if (x + s < 0 || x + s >= gw) continue;
    /* (the trunk, top to bottom, and the side of it clear to grow into all the way down: air, or the crown's own leaves) */
    for (yy = y, ok = true; yy < g.gh - 1 && m[yy * gw + x] === MAT.WOOD; yy++) {
      c = m[yy * gw + x + s];
      if (c !== MAT.EMPTY && c !== MAT.PLANT && c !== MAT.FLOWER) { ok = false; break; }
    }
    if (!ok || yy - y < 4 || !SOLID[m[yy * gw + x + s]] || LEAFY[m[yy * gw + x + s]]) continue;   /* (and something to stand on at the foot) */
    for (yy = y; yy < g.gh - 1 && m[yy * gw + x] === MAT.WOOD; yy++) {
      j = yy * gw + x + s;
      if (m[j] === MAT.EMPTY) { sandSet(g, j, MAT.WOOD); heatAccept(g, j); }
      else heatBecome(g, j, MAT.WOOD);
    }
    return;
  }
}

/* -------------------------------------------------------------------
   LADDERS
   ------------------------------------------------------------------- */
/* the middle column of a ladder with a cell at (x, y), or -1 */
function bLadderMid(g: Game, x: number, y: number) {
  if (pCell(g, x, y) !== MAT.LADDER) return -1;
  return x - (g.aux[y * g.gw + x] - 1);
}
/* a ladder that a peasant standing at (fx, fy) is in front of, or in: its middle column, or -1 */
function bLadderNear(g: Game, fx: number, fy: number) {
  /* (all five columns and both rows in the grid: bLadderMid's looks, straight off it, in the same order: columns fx,
     fx-1, fx+1, fx-2, fx+2, each at fy and then fy-3) */
  if (fx >= 2 && fx < g.gw - 2 && fy >= 3 && fy < g.gh) {
    var m = g.m, aux = g.aux, gw = g.gw, L = MAT.LADDER, j0 = fy * gw + fx, dd, jj, c2;
    for (var e = 0; e <= 4; e++) {
      dd = e === 0 ? 0 : e === 1 ? -1 : e === 2 ? 1 : e === 3 ? -2 : 2;
      jj = j0 + dd;
      c2 = m[jj] === L ? fx + dd - (aux[jj] - 1) : -1;
      if (c2 < 0) c2 = m[jj - 3 * gw] === L ? fx + dd - (aux[jj - 3 * gw] - 1) : -1;
      if (c2 >= 0) return c2;
    }
    return -1;
  }
  for (var d = 0; d <= 2; d++) for (var s = -1; s <= 1; s += 2) {
    var x = fx + d * s, c = bLadderMid(g, x, fy);
    if (c < 0) c = bLadderMid(g, x, fy - 3);
    if (c >= 0) return c;
    if (!d) break;
  }
  return -1;
}
/* could they step off the ladder (middle column cx) onto the ground beside it, side s, with their feet at fy */
function bStepOff(g: Game, cx: number, fy: number, s: number) {
  /* The roof below can offer a toe-hold two rows short of the landing.
     Check the whole climber before stepping sideways through a deck. */
  var x = cx + 2 * s;
  return pRoom(g, x, fy) && pGround(g, x, fy) && !pSolid(g, cx + s, fy) && (!g.know.deck || !pBlocked(g, x, fy));
}
/* A cane bed can spill one cell of sand onto the landing. Climbers can take
   that step both ways. Check the extra headroom and the whole step across.
   Keep the same landing in the route search and the climb itself. */
var SKY_LANDINGS = true;   /* recording version 29 */
function bDeckHead(g: Game, cx: number, row: number) {
  return g.sites.find(s => s.kind === "deck" && s.lad === cx && s.P === row);
}
function bSandStep(g: Game, cx: number, y: number, side: number) {
  var x = cx + 2 * side;
  if (!SKYWARD || !SKY_LANDINGS || !g.know.deck || pCell(g, x, y) !== MAT.SAND ||
      pCell(g, cx, y + 1) !== MAT.LADDER || pCell(g, cx, y) === MAT.LADDER) return false;
  var board = pCell(g, x, y + 1);
  if (board !== MAT.PLANK && board !== MAT.BRICK) return false;
  var deck = bDeckHead(g, cx, y + 1);
  if (!deck || x < deck.xa || x > deck.xb) return false;
  for (var k = 0; k <= 2; k++) {
    var col = cx + k * side;
    if ((k < 2 && pBody(g, col, y)) || pBlocked(g, col, y - 1) || pBody(g, col, y - 9) || navHazard(g, col, y - 1)) return false;
  }
  return bStepOff(g, cx, y - 1, side) && navStand(g, x, y - 1) === 1;
}
function bLanding(g: Game, cx: number, y: number, side: number) {
  if (bStepOff(g, cx, y, side)) return y;
  return bSandStep(g, cx, y, side) ? y - 1 : -1;
}
/* is this ladder one of the ones this site is putting up? then it is theirs to climb,
   however far up it currently reaches */
function bLadderOurs(g: Game, s: Site, cx: number) {
  for (var k = 0; k < s.plan.length; k++) {
    var e = s.plan[k];
    if (e.v === MAT.LADDER && (e.i % g.gw) === cx) return true;
  }
  return false;
}
/* does the ladder go anywhere: up from (cx, fy) to a top they could step off at */
function bLadderGoes(g: Game, cx: number, fy: number) {
  for (var y = fy; y > 0 && pCell(g, cx, y) === MAT.LADDER; y--);
  return bLanding(g, cx, y, 1) >= 0 || bLanding(g, cx, y, -1) >= 0;
}
/* the rung they would stop at: the top one, or wherever their head is stopped */
function bLadderTop(g: Game, cx: number, fy: number) {
  var y = fy;
  while (y > 0 && pCell(g, cx, y) === MAT.LADDER) {
    if (pBody(g, cx, y - 9)) return y;
    y--;
  }
  return y + 1;
}
/* a dead-end ladder is still worth climbing if its top is near enough the work
   to reach it with a hammer (that is how they work up a wall too tall to jump) */
function bLadderReaches(g: Game, cx: number, fy: number, wy: number, reachUp = B_REACH_UP, reachDown = B_REACH_DOWN) {
  var top = bLadderTop(g, cx, fy);
  return wy >= top - reachUp && wy <= top + reachDown;
}
/* A flight between floors stops on the lower boards. If the work is
   farther down still, let the builder follow the route across those
   boards. Otherwise every step past the ladder puts them back on it. */
function bWorkDown(g: Game, cx: number, fy: number, target: number) {
  if (!SKYWARD || !SKY_SAFETY || !g.know.deck) return true;
  while (fy < target && pCell(g, cx, fy + 1) === MAT.LADDER) fy++;
  return fy >= target || !pGround(g, cx, fy) ||
    !g.sites.some(s => s.kind === "deck" && s.below && s.lad === cx && s.fy === fy);
}
function bLadderBottom(g: Game, cx: number, fy: number) {
  return pCell(g, cx, fy + 1) !== MAT.LADDER && pGround(g, cx, fy);
}
function bClimbStart(g: Game, p: Peasant, cx: number, dir: number, sand?: boolean) {
  /* (never onto a ladder whose column is solid where their body would be: snapped into a wall, and buried. a ladder's
     cells say where its middle is; one that says wrong puts them in the wall beside it. the great works' villages:
     a plain village climbs as it always has) */
  if (g.wAny) for (var d = 0; d <= 8; d++) if (pBody(g, cx, Math.floor(p.y) - d)) return false;
  /* (down a flat's ladder with a fire at it: no. out past it: storeys.ts) */
  if (dir > 0 && (g.know.storey || g.know.deck) && sLadderHot(g, cx, Math.floor(p.y))) return sLeapOff(g, p, cx);
  if (dir > 0 && SKY_LANDINGS && SKYWARD && g.know.deck) {
    /* A raised landing has no rung at the feet. Check the step again:
       the way across may have closed since the route was found. */
    var fy = Math.floor(p.y), fx = Math.floor(p.x), dx = fx - cx;
    if (sand || (pCell(g, fx, fy + 1) === MAT.SAND && pCell(g, cx, fy + 1) !== MAT.LADDER && bDeckHead(g, cx, fy + 2))) {
      if (Math.abs(dx) !== 2 || !bSandStep(g, cx, fy + 1, dx / 2)) return false;
      p.y++;
    }
  }
  /* A side rail may go farther down a slope than the middle. Do not
     start a descent that would let go on the very next tick. */
  if (dir > 0 && SKYWARD && SKY_SAFETY && g.know.deck) {
    var row = Math.floor(p.y) + 1;
    if (bLadderBottom(g, cx, row - 1) &&
        (bLadderMid(g, cx - 1, row) === cx || bLadderMid(g, cx + 1, row) === cx)) return false;
  }
  p.climb = { x: cx, dir: dir, t: 0, y0: p.y, stuck: 0 };
  p.x = cx + 0.5; p.jumping = false; p.falling = false; p.idle = 0;
  /* a ladder with a lift on it: into the cage, if nobody else is in it (mines.ts) */
  var L = mLiftAt(g, cx, Math.floor(p.y));
  if (L && !mLiftBusy(g, L, p)) { p.climb.lift = L.id; return true; }
  if (p.sayT <= 0 && Math.random() < 0.2) pSay(g, p, "climb");
  return true;
}
/* at the foot of a wall: if there is a ladder up it (that goes somewhere), up they go */
function bLadderUp(g: Game, p: Peasant, fx: number, fy: number) {
  var cx = bLadderNear(g, fx, fy);
  if (cx < 0 || !bLadderGoes(g, cx, fy)) return false;
  if (p.ladNo && p.ladNo[cx] > g.tick) return false;   /* (one that got them nowhere a while ago: bClimbStep) */
  return bClimbStart(g, p, cx, -1);
}
/* at the top of one, walking off the edge onto it: down they go */
function bLadderDown(g: Game, p: Peasant, nfx: number, fy: number) {
  for (var y = fy + 1; y <= fy + 2; y++) {
    var cx = bLadderMid(g, nfx, y);
    if (cx >= 0 && bClimbStart(g, p, cx, 1)) return true;
  }
  return false;
}
/* off the top of a ladder, either side, the way they face first */
function bClimbOffTop(g: Game, p: Peasant, cx: number, fy: number) {
  /* (a builder steering for work off one side of it, with more ladder over their heads: off on that side or not yet. a
     landing on the other side, partway up, is no way to it: off there, back across the top of the shaft towards the
     work, down the shaft, up again, off there again, for ever (the king, going for an upper gallery on the far side of
     the shaft from the one they were digging). at the top of it, or riding on past the work (bTaskBuild), either side.
     in a village with great works going on: a plain village gets off as it always has) */
  var c = p.climb, only = g.wAny && c && c.side && !c.ride && p.task && p.task.kind === "build" &&
    (pCell(g, cx, fy) === MAT.LADDER || pCell(g, cx, fy - 1) === MAT.LADDER) && !pBody(g, cx, fy - 9) ? c.side : 0;
  for (var s = 0; s < 2; s++) {
    var sd = s ? -p.dir : p.dir;
    if (only && sd !== only) continue;
    var y = bLanding(g, cx, fy, sd);
    if (y === fy && SKYWARD && SKY_TOWERS && g.know.deck && WET[pCell(g, cx + 2 * sd, fy - 7)] &&
        mLiftAt(g, cx, fy) && navLiftSurface(g, cx + 2 * sd, fy) < 0) continue;
    if (y >= 0) { p.x = cx + 2 * sd + 0.5; p.y += y - fy; p.dir = sd; p.climb = null; return true; }
  }
  return false;
}
/* one tick on a ladder */
var B_LADNO = 900;   /* (how long a ladder that got them nowhere is let be: bClimbStep) */
function bClimbStep(g: Game, p: Peasant) {
  var c = p.climb, cx = c.x, fy = Math.floor(p.y);
  c.t++;
  p.falling = false; p.fallY = p.y; p.vy = 0; p.jumping = false;
  if (p.fire || c.t > 3000 ||
      (pCell(g, cx, fy) !== MAT.LADDER && pCell(g, cx, fy + 1) !== MAT.LADDER && pCell(g, cx, fy - 3) !== MAT.LADDER)) {
    p.climb = null; return;   /* let go, or the ladder let go of them */
  }
  p.x = cx + 0.5;
  p.pose = "climb";
  /* in the lift: it has to come to them first. then it carries them, a good deal faster than hands do (mines.ts) */
  var L = c.lift ? mLiftRide(g, p, c) : null, sp = L ? B_LIFT : B_CLIMB;
  if (L === false) return;
  /* a builder works off the ladder */
  if (p.task && p.task.kind === "build" && bTaskBuild(g, p, p.task)) return;
  if (!p.climb) return;
  if (c.dir < 0) {
    if (p.y < c.y0 - 3 && bClimbOffTop(g, p, cx, fy)) return;
    /* (feet a rung short of the bottom of it, in the floor it stands on, say: up onto it all the same) */
    if ((pCell(g, cx, fy) === MAT.LADDER || pCell(g, cx, fy - 1) === MAT.LADDER) && !pBody(g, cx, fy - 9)) { p.y -= sp; c.stuck = 0; }   /* (on up: a hold-up a while ago is not this one) */
    /* (at the top rung and still short of three up from where they got on: got on a little way up it, off a heap beside
       it, say, a rung or two under the top. off it here all the same, the way it goes on, before up, stuck and down) */
    else if (c.stuck === 0 && p.y < c.y0 - 1 && bClimbOffTop(g, p, cx, fy)) return;
    else if (++c.stuck > 60) {
      /* nowhere to go up there: back down. and not up it again a while, by the way they were going or by walking into
         the wall it stands against: a ladder going up a great work, not finished, with its next piece over their heads,
         say. up, stuck, down, and up again, otherwise, for ever, with the jump the way they were going never tried */
      c.dir = 1;
      if (c.stuck === 61) { p.ladNo = p.ladNo || {}; p.ladNo[cx] = g.tick + B_LADNO; if (p.nav) p.nav.t = -1e9; }
    }
  } else {
    if (bLadderBottom(g, cx, fy)) { p.climb = null; return; }
    if (pCell(g, cx, fy + 1) === MAT.LADDER || pCell(g, cx, fy) === MAT.LADDER) p.y += sp;
    else p.climb = null;   /* the bottom of it is in mid-air: drop */
  }
  if (L) L.cy = p.y;   /* (and the cage goes with them) */
}

/* -------------------------------------------------------------------
   THE OLD HUTS: on the books as houses, with a door and a bed to come
   ------------------------------------------------------------------- */
var HUT_THATCH = true;   /* old recordings were played with roofs of living foliage */
function bHutRoof(g: Game, hx: number, width: number, beam: number) {
  var roof: PlanCell[] = [];
  for (var rise = 1; rise <= 9 && beam >= rise; rise++) {
    var left = Math.max(0, hx - 3 + rise), right = Math.min(g.gw - 1, hx + width + 2 - rise);
    for (var x = left; x <= right; x++) roof.push(bE(g, x, beam - rise, MAT.THATCH, 4 + rise));
  }
  return roof;
}
function bHut(g: Game, hx, w: number, base, H: number, owner: Peasant, roof: PlanCell[]) {
  var gw = g.gw, plan = [], x, y, k;
  for (y = base - H; y < base; y++) for (x = hx; x < hx + w; x++) if (g.m[y * gw + x] === MAT.WOOD) plan.push(bE(g, x, y, MAT.WOOD, 2));
  /* a door in each doorway, in the outer of its two columns */
  bDoors(g, plan, [hx, hx + w - 1], base - 11, base - 1, 3);
  var bx = hx + (w >> 1), blanket = irnd(5);
  for (k = -1; k <= 1; k++) plan.push(bE(g, bx + k, base - 1, MAT.BED, 4, 0, (k === 1 ? 5 : blanket) + 6 * irnd(42)));
  if (HUT_THATCH) plan.push(...roof);
  var s = bNew(g, "house", owner, plan, [hx, base - H - 9, hx + w - 1, base],
               { F: base, ix0: hx + 2, ix1: hx + w - 3, iy0: base - H + 1, bed: { x: bx, y: base - 1 }, win: [], hut: true });
  if (owner) owner.home = s.id;
  return s;
}

/* -------------------------------------------------------------------
   DRAWING: blueprints, lit windows, doors standing open
   ------------------------------------------------------------------- */
var B_PRINT = hex32("#9ad8ff"), B_DIGCOL = hex32("#ffb070"), B_WIN_LIT = hex32("#ffd27a"), B_WIN_GLOW = hex32("#6a4a10");
var B_INSIDE = [hex32("#2a1c14"), hex32("#241810")], B_LAMP = hex32("#c88a3a");
var B_DOOR_OPEN = hex32("#160e08"), B_DOOR_EDGE = hex32("#8a5a30");
function bDraw(g: Game) {
  var S = g.sites, px = g.px, gp = g.gpx, gw = g.gw, k, j, e, s, x, y, lit = 0;
  if (!S) return 0;
  var a = 0.2 + 0.1 * Math.sin(g.t * 3);
  for (k = 0; k < S.length; k++) {
    s = S[k];
    if (!s.done) for (j = 0; j < s.plan.length; j++) {
      e = s.plan[j];
      if (bOk(g, e) || !bFree(g, e)) continue;
      x = e.i % gw; y = (e.i / gw) | 0;
      if (e.v === MAT.EMPTY) px[e.i] = blend32(px[e.i], B_DIGCOL, 0.3);
      else if (((x + y) & 1) === 0 || e.v === MAT.DOOR) px[e.i] = blend32(px[e.i], B_PRINT, a);
    }
    /* indoors, the back wall: dark boards, warm with lamplight when somebody is in */
    var home = sDwelling(s) && s.iy0 && (s.done || s.repair) && bOccupied(g, s);
    if (sDwelling(s) && s.iy0 && (s.done || s.repair)) for (y = s.iy0; y < s.F; y++) for (x = s.ix0; x <= s.ix1; x++) {
      j = y * gw + x;
      if (g.m[j] !== MAT.EMPTY) continue;
      var wall = B_INSIDE[(y % 3 === 0) ? 1 : 0];
      px[j] = home ? blend32(wall, B_LAMP, 0.18 + 0.1 * Math.max(0, 1 - Math.abs(x - s.cx) / 8)) : wall;
    }
    /* somebody home: the window glows */
    if (s.win && s.win.length && home) for (j = 0; j < s.win.length; j++) {
      var w = s.win[j];
      if ((g.m[w] === MAT.PLANK && g.aux[w] === 1) || (g.m[w] === MAT.GLASS && s.kind === "storey")) { px[w] = B_WIN_LIT; gp[w] = B_WIN_GLOW; lit++; }
    }
  }
  /* doors swing open for whoever is going through: a peasant, or a duck slipping in behind */
  var walkers = (g.peasants as (Peasant | Duck)[]).concat(g.ducks);
  for (k = 0; k < walkers.length; k++) {
    var p = walkers[k], duck = k >= g.peasants.length;
    if (p.dead || (p.state !== "walk" && !(duck && p.state === "fly"))) continue;
    var fx = Math.floor(p.x), fy = Math.floor(p.y);
    for (x = fx - 1; x <= fx + 1; x++) for (y = fy - (duck ? 3 : 9); y <= fy; y++) {
      if (x < 0 || y < 0 || x >= gw || y >= g.gh) continue;
      j = y * gw + x;
      if (g.m[j] === MAT.DOOR) px[j] = (x === fx - p.dir || g.aux[j] === 1) ? B_DOOR_EDGE : B_DOOR_OPEN;
    }
  }
  if (g.hill) hlDraw(g);   /* (the granary, in the hall: hill.ts) */
  if (g.know.deck) loftDraw(g);
  return lit;
}
/* why an unfinished site is not going up, in a few words, for the readout */
function bWhy(g: Game, s: Site) {
  if (bBusy(g, s)) return s.sow ? " (BEING SOWN)" : (s.repair ? " (BEING FIXED)" : " (GOING UP)");
  if (!bNext(g, s, null)) return s.wonder && wSetAside(g, s) ? " (WAITING: NOBODY CAN GET TO THE REST OF IT YET)" : " (STUCK)";
  if (s.free) return s.sow ? " (TO BE SOWN)" : " (WAITING FOR HANDS)";
  var r = bShort(g, s), e = bNext(g, s, null);
  /* (somebody has what it wants, and somebody has been trying to get to it, and could not: unreached is how many times
     since the last thing went in. anybody with it in their pocket otherwise is only busy elsewhere) */
  if (s.unreached > 0 && e && bCanPay(g, null, s, e)) return " (NOBODY CAN GET TO IT)";   /* (it has all it needs on its pile) */
  if (s.unreached > 0) for (var k = 0; k < g.peasants.length; k++) if (!g.peasants[k].dead && bHas(g.peasants[k], r) > 0.2) return " (NOBODY CAN GET TO IT)";
  return " (WAITING FOR " + (r === "wood" ? "WOOD" : r.toUpperCase()) + ")";
}
function bOccupied(g: Game, s: Site) {
  for (var k = 0; k < g.peasants.length; k++) {
    var p = g.peasants[k];
    if (!p.dead && p.state !== "space" && bInside(s, p)) return true;
  }
  return false;
}
/* what a cell is part of, for the readout under the cursor */
function bReadout(g: Game, j: number) {
  var S = g.sites, x = j % g.gw, y = (j / g.gw) | 0;
  if (!S) return "";
  for (var k = 0; k < S.length; k++) {
    var s = S[k];
    if (!bOverlaps(s, x - 1, y - 1, x + 1, y + 1)) continue;
    for (var n = 0; n < s.plan.length; n++) {
      var e = s.plan[n];
      if (e.i !== j) continue;
      if (s.kind === "rain drain" && s.done) return "RAIN DRAIN " + tDrainReadout(g, s);
      var what = bLabel(s).toUpperCase() + (g.know.storey ? sNote(g, s) : "") + (g.know.deck ? plNote(g, s) : "") + (s.done ? "" : bWhy(g, s)) + (s.note ? ": " + s.note.toUpperCase() : "");
      if (IRRIGATION && s.kind === "farm" && s.done && g.know.bucket) what += irReadout(g, s);
      if (bOk(g, e)) return what;
      if (e.strip) return "TO TAKE DOWN, FOR " + what;
      if (e.v === MAT.EMPTY) return (e.mine && ROCK[g.m[j]] ? "TO MINE, FOR " : "TO DIG OUT, FOR ") + what;
      return "PLANNED " + (e.v === MAT.PLANK && e.a === 1 ? "WINDOW" : MAT_NAME[e.v]) + ", FOR " + what;
    }
  }
  return "";
}
