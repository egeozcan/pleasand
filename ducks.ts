/* =====================================================================
   PLEASAND  --  ducks.ts

   ducks. like the peasants, they are not on the grid: each is a little
   bag of numbers that reads the cells around it. a duck waddles, heads
   for water, floats on it and paddles about, dabbles for snacks, eats any
   seeds lying around, and every so often takes off, flaps across the sky
   and comes down somewhere, preferably wet. some come with ducklings,
   which follow their mother in a line, and cannot fly yet, and grow up.

   they do not like fire, lava, acid, drains, lightning or being thrown
   very hard, and fly off from anything hot, loud or flying at them. a
   duck's feet are at (x, y); its body is the few cells above.
   ===================================================================== */
"use strict";

/* (what this file keeps in g) */
interface Game {
  did?: number; duckRip?: number; heldDuck?: Duck;
}

var D_MAX = 60, D_GROW = 3600;   /* how many ducks the world holds, and how long a duckling takes to grow up */
var D_FLAP = 0.25;               /* how fast a duck comes down when it is gliding in to land */

var D_SAY = { quack: ["quack", "quack!", "quack quack", "QUACK", "*quack*"], peep: ["peep", "peep peep", "pip", "peep!"],
              squeak: ["squeak", "squeak!", "*squeak*"], achoo: ["achoo!", "*sneeze*", "QUACHOO"] };
var D_DEATH = {
  fire: ["a duck was roasted", "roast duck, anyone?", "a duck got far too toasty"],
  lava: ["a duck went for a swim in lava", "a duck tried the hot pond"],
  acid: ["a duck went for a swim in acid", "a duck fizzed away"],
  drain: ["a duck went down the drain", "a duck was flushed"],
  splat: ["a duck hit something at speed", "a duck was thrown too hard"],
  zap: ["a duck was struck by lightning. crispy", "a duck conducted electricity. once"],
  nuke: ["a duck was vaporised", "a duck saw a bright light"],
  buried: ["a duck was buried", "a duck is part of the scenery now"],
  freeze: ["a duck froze into the pond"]
};
/* what peasants say about ducks, and what the village thinks of them */
P_SAY.duck = ["a duck!", "hello duck", "quack", "here ducky ducky", "look, a duck", "i love ducks", "nice duck", "duck!"];
P_SAY.ducklings = ["ducklings!", "make way for ducklings", "aww", "look at the little ones", "so many ducks"];
P_SAY.rubber = ["is that duck... rubber?", "squeak", "a rubber duck!", "that duck is not real"];
P_ACHIEVE.duck = ["DUCKS", "the pond is complete"];
P_ACHIEVE.ducklings = ["MAKE WAY FOR DUCKLINGS", "a duck has brought the whole family"];
P_ACHIEVE.rubber = ["RUBBER DUCK", "it floats. it squeaks. it is not a real duck"];
P_ACHIEVE.duckspace = ["DUCK IN SPACE", "quack, houston"];

/* -------------------------------------------------------------------
   KINDS AND SPRITES. letters are palette slots: h head, e eye, B beak,
   t tail, b body, W wing, f feet. drawn facing right; mirrored for left.
   the bottom row of a sprite is the duck's feet row.
   ------------------------------------------------------------------- */
var D_KEY = { h: 0, e: 1, B: 2, t: 3, b: 4, W: 5, f: 6 };
function dParse(rows: string[]) {
  var out = [], n = rows.length;
  for (var r = 0; r < n; r++) for (var c = 0; c < rows[r].length; c++) {
    var ch = rows[r][c];
    if (ch !== ".") out.push(c, r - (n - 1), D_KEY[ch]);
  }
  return new Int8Array(out);
}
var D_SPR = {
  walkA: dParse(["...hh.", "...heB", "tbbbb.", ".bWbb.", "..f.f."]),
  walkB: dParse(["...hh.", "...heB", "tbbbb.", ".bWbb.", "...f.."]),
  swim:  dParse(["...hh.", "...heB", "tbbbb.", ".bbbb."]),
  dab:   dParse(["t.....", "bb....", ".bbbb.", "..bbhh"]),
  flyA:  dParse(["..W....", "..WW...", "tbbbheB", ".bbbb.."]),
  flyB:  dParse(["tbbbheB", ".bWWb..", "..WW..."]),
  babyA: dParse(["..hB", "bbb.", ".f.f"]),
  babyB: dParse(["..hB", "bbb.", "..f."]),
  babySwim: dParse(["..hB", "bbb."])
};
/* a breed: how common it is, its colours (and its ducklings'), and whether it is rubber */
interface DuckKind { name: string; w: number; cols: string[]; baby: string[]; rubber?: boolean; pal?: Uint32Array; bpal?: Uint32Array; }
/* a duck (duckSpawn makes one). lead: the one a duckling follows; seed: where the seed it is after is */
interface Duck {
  id: number; kind: DuckKind; x: number; y: number; vx: number; vy: number; dir: number; state: string;
  t: number; baby: boolean; lead: Duck; idle: number; dab: number; fire: number; stuck: number; submerged: number;
  flyT: number; alt: number; goal: number; quackT: number; say: string; sayT: number; anim: number; dead: number;
  look: number; seed: { x: number; y: number }; ride?: any; shoved?: number; detour?: number;
}

var D_KINDS: DuckKind[] = [
  { name: "MALLARD", w: 35, cols: ["#2f7a3a", "#101010", "#e8c040", "#f0f0f0", "#8a6a4a", "#5a5a6e", "#f08a20"],
    baby: ["#d8b850", "#101010", "#e8a030", "#b89a48", "#b89a48", "#b89a48", "#e88a20"] },
  { name: "DUCK", w: 35, cols: ["#7a5a3a", "#101010", "#d08a30", "#6a4a2a", "#8a6a44", "#6a5038", "#f08a20"],
    baby: ["#d8b850", "#101010", "#e8a030", "#b89a48", "#b89a48", "#b89a48", "#e88a20"] },
  { name: "WHITE DUCK", w: 25, cols: ["#f4f4ec", "#101010", "#f0a020", "#f4f4ec", "#e8e8e0", "#d4d4cc", "#f0a020"],
    baby: ["#ffe070", "#101010", "#f0a020", "#ffd84a", "#ffd84a", "#ffd84a", "#f0a020"] },
  { name: "RUBBER DUCK", w: 4, rubber: true, cols: ["#ffd030", "#101010", "#f07a20", "#ffd030", "#ffd030", "#f0c020", "#ffd030"],
    baby: ["#ffd030", "#101010", "#f07a20", "#ffd030", "#ffd030", "#ffd030", "#ffd030"] }
];
D_KINDS.forEach(function (k) { k.pal = pPal(k.cols.concat(["#000000", "#000000", "#000000"])); k.bpal = pPal(k.baby.concat(["#000000", "#000000", "#000000"])); });
var D_FEATHER = [hex32("#f4f4ec"), hex32("#c8b090"), hex32("#8a6a4a")];
var D_THERM = new Uint32Array(10);

/* -------------------------------------------------------------------
   MAKING, FINDING, LOSING DUCKS
   ------------------------------------------------------------------- */
function duckSpawn(g: Game, x: number, y: number, kind?: DuckKind, baby?: boolean, quiet?: boolean) {
  if (g.ducks.length >= D_MAX) { if (!quiet) feed(g, "that is enough ducks", "#ffd94a"); return null; }
  kind = kind || pWeighted(D_KINDS);
  var d: Duck = { id: ++g.did, kind: kind, x: x, y: y, vx: 0, vy: 0, dir: Math.random() < 0.5 ? -1 : 1, state: "walk",
            t: baby ? 0 : D_GROW, baby: !!baby, lead: null, idle: 0, dab: 0, fire: 0, stuck: 0, submerged: 0, flyT: 0, alt: 0, goal: -1,
            quackT: 120 + irnd(600), say: "", sayT: 0, anim: irnd(100), dead: 0, look: irnd(60), seed: null };
  g.ducks.push(d);
  if (!quiet) { achieve(g, "duck"); if (kind.rubber) achieve(g, "rubber"); }
  return d;
}
/* a mother and a line of ducklings behind her, each following the one in front */
function duckFamily(g: Game, x: number, y: number) {
  var kind = Math.random() < 0.5 ? D_KINDS[1] : D_KINDS[2], mom = duckSpawn(g, x, y, kind), prev = mom, n = 3 + irnd(3);
  if (!mom) return null;
  for (var k = 0; k < n; k++) {
    var b = duckSpawn(g, x - mom.dir * (k + 1) * 4, y, kind, true, true);
    if (!b) break;
    b.dir = mom.dir; b.lead = prev; prev = b;
  }
  achieve(g, "ducklings");
  return mom;
}
/* The Duck brush can bring a whole family, including at a derby invitation. */
function duckPlace(g: Game, x: number, y: number) {
  if (Math.random() < 0.2) duckFamily(g, x, y);
  else duckSpawn(g, x, y);
}
function duckAt(g: Game, x: number, y: number, pad?: number) {
  pad = pad || 0;
  var best = null, bd = 1e9;
  for (var k = 0; k < g.ducks.length; k++) {
    var d = g.ducks[k];
    if (d.dead) continue;
    var dx = Math.abs(x - (d.x + 0.5)), dy = y - (d.y - 1.5);
    if (dx < 3 + pad && Math.abs(dy) < 3 + pad) { var q = dx * dx + dy * dy; if (q < bd) { bd = q; best = d; } }
  }
  return best;
}
function dSay(g: Game, d: Duck, kind: string, force?: boolean) {
  if (d.dead || (!force && d.sayT > 0)) return;
  if (kind === "quack" && d.kind.rubber) kind = "squeak";
  if (kind === "quack" && d.baby) kind = "peep";
  d.say = pick(D_SAY[kind] || [kind]); d.sayT = 50 + d.say.length * 4;
  if (kind === "squeak") g.fx.squeak++; else if (kind === "peep") g.fx.peep++; else g.fx.quack++;
}
function dFeathers(g: Game, d: Duck, n: number) {
  for (var k = 0; k < n; k++) partAdd(g, PK_GLINT, d.x + 0.5, d.y - 2, (Math.random() - 0.5) * 1.2, -0.3 - Math.random() * 0.6, 30 + irnd(40), pick(D_FEATHER));
}
function dDie(g: Game, d: Duck, cause: string) {
  if (d.dead) return;
  if (g.derby) derbyOut(g, d, cause);
  d.dead = 1;
  g.duckRip = (g.duckRip || 0) + 1;
  annalsLoss(g, "d");
  feed(g, pick(D_DEATH[cause] || D_DEATH.splat), "#ffb0a0", null, d.x);
  dFeathers(g, d, cause === "nuke" ? 0 : 8);
  if (cause === "fire" || cause === "zap") {
    var j = Math.floor(d.y) * g.gw + Math.floor(d.x);
    if (d.x >= 0 && d.x < g.gw && d.y >= 0 && d.y < g.gh && g.m[j] === MAT.EMPTY) sandPlace(g, j, MAT.ASH);
  }
  g.fx.die++;
}

/* -------------------------------------------------------------------
   THE WORLD, AS A DUCK SEES IT
   ------------------------------------------------------------------- */
/* anything solid holds a duck up, leaves and all. but a duck pushes through leaves and flowers, squeezes through a
   ladder, and slips through a door after whoever opened it: none of those are in a duck's way */
var D_PASS = new Uint8Array(NMAT);
[...MEADOW, MAT.PLANT, MAT.FLOWER, MAT.DOOR, MAT.LADDER, MAT.CROP, MAT.WHEAT, MAT.GIRDER].forEach(function (v) { D_PASS[v] = 1; });
/* what a duck will waddle a long way for: seeds, and ripe wheat (which is seeds, on a stalk, in a row, somebody's) */
function dTasty(g: Game, x: number, y: number) { var c = pCell(g, x, y); return c === MAT.SEED || c === MAT.PIP || (c === MAT.WHEAT && !iScarecrowNear(g, x, y)) || (c === MAT.BREAD && sundriesDuckTasty(g, x, y)); }
function dSolid(g: Game, x: number, y: number) { return SOLID[pCell(g, x, y)] === 1; }
function dBody(g: Game, x: number, y: number) { var c = pCell(g, x, y); return SOLID[c] === 1 && !D_PASS[c]; }
function dBlocked(g: Game, x: number, y: number) { var fx = Math.floor(x), fy = Math.floor(y); return dBody(g, fx, fy) || dBody(g, fx, fy - 1) || dBody(g, fx, fy - 2); }
/* wedged into something (a gap too low for a duck, sand poured on it, a plank laid over it): the nearest place close by
   that a duck fits and could wriggle to (through open cells only: never through a wall), and better still one it can
   stand in, and never one that would kill it. or null */
var D_WRIG = new Int8Array(9 * 9);
function dWriggle(g: Game, d: Duck) {
  var fx = Math.floor(d.x), fy = Math.floor(d.y), best = null, bs = 1e9, s, i, j, k, x, y;
  var seen = D_WRIG, q = [40];   /* a 9x9 window round the duck; 40 is the middle */
  seen.fill(0); seen[40] = 1;
  for (i = 0; i < q.length; i++) {
    x = fx + (q[i] % 9) - 4; y = fy + ((q[i] / 9) | 0) - 4;
    if (i && !dBlocked(g, x, y) && !dNasty(g, x, y) && !dNasty(g, x, y + 1) && !dNasty(g, x, y - 2) && x >= 1 && x <= g.gw - 2 && y >= 3) {
      /* get above the water if possible: a grain of floating ash can trade
         places with the next water cell every tick, chasing a duck sideways
         for ever. air over the surface is a real escape, not another dodge */
      s = Math.abs(x - fx) + Math.abs(y - fy) * 1.5 + (dGround(g, x, y) || LIQUID[pCell(g, x, y + 1)] ? 0 : 3) +
          (LIQUID[pCell(g, x, y)] ? 4 : 0);
      if (s < bs) { bs = s; best = { x: x + 0.5, y: y }; }
    }
    for (k = 0; k < 4; k++) {
      var nx = (q[i] % 9) + (k === 0 ? -1 : k === 1 ? 1 : 0), ny = ((q[i] / 9) | 0) + (k === 2 ? -1 : k === 3 ? 1 : 0);
      if (nx < 0 || nx > 8 || ny < 0 || ny > 8) continue;
      j = ny * 9 + nx;
      if (seen[j] || dBody(g, fx + nx - 4, fy + ny - 4) || fy + ny - 4 >= g.gh) continue;
      seen[j] = 1; q.push(j);
    }
  }
  return best;
}
function dGround(g: Game, x: number, y: number) { return dSolid(g, Math.floor(x), Math.floor(y) + 1); }
/* where a duck coming down out of the air comes to rest: the ground, but not a ladder. a duck waddles across the rungs
   from the side, but it drops between them. (landing on them, one that flew up the shaft of a lighthouse came down on
   the top rung in the watch room and stayed there for good: every rung under it a floor, and no way down) */
function dLand(g: Game, x: number, y: number) { return dGround(g, x, y) && pCell(g, Math.floor(x), Math.floor(y) + 1) !== MAT.LADDER; }
/* is it unpleasant to be at (x, y): hot, fire, acid, a drain */
function dNasty(g: Game, x: number, y: number) {
  var c = pCell(g, x, y);
  return HOT[c] || c === MAT.ACID || c === MAT.DRAIN || pHotAt(g, x, y);
}

/* -------------------------------------------------------------------
   THINGS THAT HAPPEN TO DUCKS
   ------------------------------------------------------------------- */
/* take off and fly somewhere: water if there is any within reach, else wherever */
function dTakeOff(g: Game, d: Duck, scared?: boolean) {
  if (d.baby) { d.idle = 0; d.dir = -d.dir; return; }   /* too small to fly: run the other way */
  if (g.derby) derbyOut(g, d, "flew away");
  d.state = "fly"; d.flyT = scared ? 120 + irnd(120) : 200 + irnd(300); d.vy = -0.6; d.idle = 0; d.dab = 0;
  d.alt = clamp(Math.floor(d.y) - 18 - irnd(30), 8, g.gh - 30);
  d.goal = -1;
  for (var k = 0; k < 40; k++) {
    var x = rCol(g), y;   /* (water in the village's range: world.ts) */
    for (y = 4; y < g.gh && AIRY[g.m[y * g.gw + x]]; y++);
    if (y < g.gh && WET[g.m[y * g.gw + x]]) { d.goal = x; break; }
  }
  if (d.goal >= 0) d.dir = d.goal > d.x ? 1 : -1;
  if (scared) dSay(g, d, "quack", true);
}
/* something going bang, or flying at them */
function ducksScare(g: Game, x: number, y: number, r: number) {
  for (var k = 0; k < g.ducks.length; k++) {
    var d = g.ducks[k];
    if (d.dead || d.state === "held" || d.state === "thrown" || d.state === "fly") continue;
    if ((d.x - x) * (d.x - x) + (d.y - y) * (d.y - y) < r * r) { d.dir = d.x < x ? -1 : 1; dTakeOff(g, d, true); }
  }
}
function ducksBlast(g: Game, cx: number, cy: number, R: number, P: number, cold?: boolean) {
  var big = R >= 12, reach = R * 2.4;
  for (var k = 0; k < g.ducks.length; k++) {
    var d = g.ducks[k];
    if (d.dead || d.state === "held") continue;
    var dx = d.x - cx, dy = (d.y - 2) - cy, dd = Math.sqrt(dx * dx + dy * dy) || 0.5;
    if (big && dd < R * 0.6) { dDie(g, d, "nuke"); continue; }
    if (dd < reach) {
      var f = P * (1 - dd / reach) * 1.3 + 0.3;
      d.state = "thrown"; d.flyT = 0;
      d.vx = clamp(d.vx + dx / dd * f, -4.5, 4.5); d.vy = clamp(d.vy + dy / dd * f - f * 0.7, -4.5, 4.5);
      if (!cold && dd < R * 1.3 && Math.random() < 0.4) d.fire = 1;
      dFeathers(g, d, 4); dSay(g, d, "quack", true);
    } else if (dd < (big ? 400 : R * 10)) ducksScare(g, d.x, d.y, 1);
  }
}
function ducksZapNear(g: Game, x: number, y: number, r: number) {
  for (var k = 0; k < g.ducks.length; k++) {
    var d = g.ducks[k];
    if (!d.dead && (d.x - x) * (d.x - x) + (d.y - 2 - y) * (d.y - 2 - y) < (r + 3) * (r + 3)) dDie(g, d, "zap");
  }
}
/* swimming in water that lightning has just gone through */
function ducksZapMarked(g: Game) {
  for (var k = 0; k < g.ducks.length; k++) {
    var d = g.ducks[k], fx = Math.floor(d.x), fy = Math.floor(d.y);
    if (d.dead || fx < 0 || fx >= g.gw || fy < 0 || fy >= g.gh) continue;
    if (g.zmark[fy * g.gw + fx] || (fy + 1 < g.gh && g.zmark[(fy + 1) * g.gw + fx])) dDie(g, d, "zap");
  }
}
function duckGrab(g: Game, d: Duck) {
  if (g.derby) derbyOut(g, d, "picked up");
  if (d.ride) delete d.ride;   /* (hand.ts) */
  d.state = "held"; g.heldDuck = d;
  dSay(g, d, "quack", true);
}
function dHeld(g: Game, d: Duck) {
  d.x = clamp((g.mx - PANEL) / CELL + (g.camI || 0) - 0.5, 1, g.gw - 2);
  d.y = clamp((g.my - PLAY_Y) / CELL + 2, 4, g.gh - 1);
  d.vx = g.cvx; d.vy = g.cvy; d.anim++;
  if (d.sayT <= 0 && Math.random() < 0.02) dSay(g, d, "quack");
}
function duckThrow(g: Game, d: Duck) {
  g.heldDuck = null;
  if (d.dead) return;
  dHeld(g, d);
  var v = cursorVel(g);
  d.state = "thrown"; d.flyT = 0;
  d.vx = clamp(v[0], -4.5, 4.5); d.vy = clamp(v[1], -4.5, 4.5);
  if (Math.abs(d.vx) + Math.abs(d.vy) > 1.5) { dSay(g, d, "quack", true); g.fx.whee++; }
}

/* -------------------------------------------------------------------
   THE DUCK, ONE TICK AT A TIME
   ------------------------------------------------------------------- */
function ducksStep(g: Game) {
  var D = g.ducks, k, d;
  for (k = 0; k < D.length; k++) if (!D[k].dead) dStep(g, D[k]);
  /* a peasant flying at a duck knocks it flapping */
  for (k = 0; k < D.length; k++) {
    d = D[k];
    if (d.dead || d.state === "held") continue;
    for (var j = 0; j < g.peasants.length; j++) {
      var p = g.peasants[j];
      if (p.dead || p.state !== "fly" || p.vx * p.vx + p.vy * p.vy < 1.5) continue;
      if (Math.abs(p.x - d.x) < 3 && Math.abs((p.y - 4) - (d.y - 2)) < 6) {
        d.state = "thrown"; d.flyT = 0; d.vx = p.vx * 0.8; d.vy = Math.min(p.vy, 0) - 1;
        dFeathers(g, d, 5); dSay(g, d, "quack", true); g.fx.thud++;
      }
    }
  }
  if (derbyActive(g)) derbySettle(g);
  /* peasants have opinions about ducks */
  if ((g.tick & 31) === 0 && D.length) {
    d = D[irnd(D.length)];
    var q = d.dead ? null : pOther(g, { x: d.x, y: d.y }, 16);
    if (q && q.state === "walk" && !q.fire && q.sayT <= 0 && Math.random() < 0.25)
      pSay(g, q, d.kind.rubber ? "rubber" : (d.baby ? "ducklings" : "duck"));
  }
  for (k = D.length - 1; k >= 0; k--) if (D[k].dead) { if (g.heldDuck === D[k]) g.heldDuck = null; D.splice(k, 1); }
  if ((g.tick % 60) === 0) duckArrivals(g);
}

function dStep(g: Game, d: Duck) {
  /* A thrown swimmer can land again before the end of this very step. */
  if (g.derby && d.state === "thrown") derbyOut(g, d, "thrown");
  d.anim++;
  if (d.sayT > 0) d.sayT--;
  if (d.state === "held") { if (!(d.ride && g.hand)) dHeld(g, d); return; }   /* (on a lump in the hand: hand.ts) */
  if (d.baby && ++d.t >= D_GROW) { d.baby = false; d.lead = null; dSay(g, d, "quack", true); }
  /* the one in front is gone: follow whoever it was following */
  while (d.lead && d.lead.dead) d.lead = d.lead.lead;
  var fx = Math.floor(d.x), fy = Math.floor(d.y);
  var cf = pCell(g, fx, fy), cb = pCell(g, fx, fy - 1), ch = pCell(g, fx, fy - 2), cu = pCell(g, fx, fy + 1);

  /* the dangers of the world */
  if (cf === MAT.DRAIN || cu === MAT.DRAIN) { dDie(g, d, "drain"); return; }
  if (cf === MAT.LAVA || cb === MAT.LAVA) { dDie(g, d, "lava"); return; }
  if (cf === MAT.ACID || cb === MAT.ACID) { dDie(g, d, "acid"); return; }
  var tb = fx >= 0 && fx < g.gw && fy - 1 >= 0 && fy - 1 < g.gh ? g.T[(fy - 1) * g.gw + fx] : AMBIENT;
  if (HOT[cb] || HOT[ch] || HOT[cf] || tb > P_IGNITE) { if (!d.fire) { d.fire = 1; dSay(g, d, "quack", true); } }
  if (d.fire) {
    if (WET[cf] || WET[cb]) { d.fire = 0; g.fx.hiss++; }
    else {
      if (++d.fire > 150) { dDie(g, d, "fire"); return; }
      if (Math.random() < 0.3) partAdd(g, PK_SPARK, d.x + Math.random() * 3 - 1, d.y - 2 - Math.random() * 2, (Math.random() - 0.5) * 0.3, -0.5, 6 + irnd(8), pick(SPARK_HOT));
      if (d.state === "walk" || d.state === "swim") dTakeOff(g, d, true);
    }
  } else if (tb > P_SCALD && (d.state === "walk" || d.state === "swim")) dTakeOff(g, d, true);
  if (SUNDRIES && (cf >= MAT.FLOUR || cb >= MAT.FLOUR || ch >= MAT.FLOUR)) sundriesDuck(g, d, fx, fy, cf, cb, ch);   /* (pepper, ink: sundries.ts) */

  /* unable to get its head above water: count the actual condition, not
     swimming updates. trying to take off under the ceiling is not a breath */
  if (LIQUID[cf] && LIQUID[cb] && (dBody(g, fx, fy - 2) || dBody(g, fx, fy - 3))) {
    d.submerged = (d.submerged || 0) + 1;
    if (d.submerged > 400) { dDie(g, d, "freeze"); return; }
  } else d.submerged = 0;

  /* inside something: climb out of the top, if there is a top. a wriggle
     only counts as an escape once the next update finds the duck clear */
  if (dBlocked(g, d.x, d.y) && d.state !== "thrown") {
    var above = pCell(g, fx, fy - 3), out = dWriggle(g, d);
    if (++d.stuck > 300) { dDie(g, d, cb === MAT.ICE || above === MAT.ICE ? "freeze" : "buried"); return; }
    if (out) { d.x = out.x; d.y = out.y; d.vy = 0; if (d.state === "fly") d.state = "walk"; }
    else if (!SOLID[above] || D_PASS[above]) d.y = fy - 1;
    else if (!P_HARD[above] && (d.anim % 3) === 0) d.y = fy - 1;
    return;
  }
  d.stuck = 0;
  if (d.quackT > 0) d.quackT--;
  else { d.quackT = 300 + irnd(900); if (d.state !== "thrown") dSay(g, d, "quack"); }

  if (d.shoved && d.state !== "thrown") d.shoved = 0;   /* (down again from a knock: hand.ts) */
  if (d.state === "thrown") dThrown(g, d);
  else if (d.state === "fly") dFly(g, d);
  else if (LIQUID[cf] || (LIQUID[cu] && !dGround(g, d.x, d.y))) dSwim(g, d);
  else dWalk(g, d);
}

/* a step sideways: up a step or two, down a step or two, turn at walls (or, now and then, fly over them) */
function dStepX(g: Game, d: Duck, sp: number, racer?: DerbyEntry) {
  var nx = d.x + d.dir * sp, nfx = Math.floor(nx), fx = Math.floor(d.x), fy = Math.floor(d.y), k;
  if (nx < 1 || nx > g.gw - 2) { d.dir = -d.dir; return false; }
  if (nfx !== fx) {
    for (k = 0; k <= 2; k++) if (!dBlocked(g, nfx, fy - k)) break;
    if (k > 2 && racer) { racer.blocked = "wall · erase a gap"; return false; }
    if (k > 2) { if (!d.baby && Math.random() < 0.3) dTakeOff(g, d); else d.dir = -d.dir; return false; }
    fy -= k;
    if (!dGround(g, nfx, fy) && !LIQUID[pCell(g, nfx, fy)]) for (k = 1; k <= 2; k++) if (dGround(g, nfx, fy + k) && !dBlocked(g, nfx, fy + k)) { fy += k; break; }
    if (racer && derbyDanger(g, nfx, fy)) { racer.blocked = "unsafe · clear the path"; return false; }
    if (racer && iScarecrowNear(g, nfx, fy)) { racer.blocked = "scarecrow ahead"; return false; }
    d.y = fy;
  }
  d.x = nx;
  return true;
}
/* which way to go: after mother, after seeds, towards water, or wherever */
function dHeading(g: Game, d: Duck) {
  if (d.lead) {
    var dx = d.lead.x - d.x;
    if (Math.abs(dx) > 3.5) { d.dir = dx < 0 ? -1 : 1; return d.baby ? 0.13 : 0.11; }
    return 0;
  }
  if (--d.look <= 0) {
    d.look = 60 + irnd(60);
    var s, hit, best = 999;
    /* a scarecrow: off the other way, smartish */
    var sc = iScarecrowNear(g, d.x, d.y);
    if (sc && d.state === "walk") {
      d.seed = null; d.dir = d.x < sc.cx ? -1 : 1;
      if (Math.random() < 0.3) dSay(g, d, "quack", true);
      iShooed(g, sc);
      return 0.16;
    }
    /* seeds lying about, that it could waddle to. ducks love seeds */
    d.seed = null;
    for (s = -1; s <= 1; s += 2) {
      hit = dScan(g, d, s, 40, function (x, y) {
        for (var yy = y - 1; yy <= y + 1; yy++) for (var xx = x - 1; xx <= x + 1; xx++) if (dTasty(g, xx, yy)) return { x: xx, y: yy };
        return null;
      });
      if (hit && hit.n < Math.abs(best)) { best = hit.n * s; d.seed = hit.at; }
    }
    /* (seed in the duck palace's trough: looked for a good deal further off than that, and liked better than wheat.
       pleasures.ts) */
    if (g.wDuckPalace && (!d.seed || pCell(g, d.seed.x, d.seed.y) !== MAT.SEED)) d.seed = pPalaceSeed(g, d) || d.seed;
    if (!d.seed && d.state === "walk" && Math.random() < 0.6) {
      /* water it could waddle to: go and get in it */
      for (s = -1; s <= 1; s += 2) {
        hit = dScan(g, d, s, 50, function (x, y) { return WET[pCell(g, x, y + 1)] || WET[pCell(g, x, y)] ? 1 : null; });
        if (hit && hit.n < Math.abs(best)) best = hit.n * s;
      }
      if (best !== 999) d.dir = best < 0 ? -1 : 1;
    }
  }
  if (d.seed) {
    if (!dTasty(g, d.seed.x, d.seed.y)) d.seed = null;
    else d.dir = d.seed.x + 0.5 < d.x ? -1 : 1;
  }
  return 0.1;
}
/* waddle along the ground from d, dir s, up to max columns, the way it would walk (a step or two up, any way down,
   it flaps), and stop at a wall. the first place fn likes, as {n: how far, at: what fn said}, or null */
function dScan(g: Game, d: Duck, s: number, max: number, fn) {
  var x = Math.floor(d.x), y = Math.floor(d.y), i, k, r;
  for (i = 1; i <= max; i++) {
    x += s;
    if (x < 1 || x > g.gw - 2) return null;
    for (k = 0; k <= 2; k++) if (!dBlocked(g, x, y - k)) break;
    if (k > 2) return null;
    y -= k;
    for (k = 0; k < 40 && !dGround(g, x, y) && !LIQUID[pCell(g, x, y + 1)] && !LIQUID[pCell(g, x, y)] && y < g.gh - 1; k++) y++;
    if (!dGround(g, x, y) && !LIQUID[pCell(g, x, y + 1)] && !LIQUID[pCell(g, x, y)]) return null;   /* a long way down: not a waddle */
    if (dNasty(g, x, y) || dNasty(g, x, y + 1)) return null;
    r = fn(x, y);
    if (r) return { n: i, at: r };
  }
  return null;
}
/* any seed (or ear of wheat) within reach of the beak gets eaten */
function dPeck(g: Game, d: Duck) {
  var fx = Math.floor(d.x), fy = Math.floor(d.y), x, y, j;
  for (x = fx - 1; x <= fx + 2; x++) for (y = fy - 1; y <= fy + 1; y++) {
    if (dTasty(g, x, y) && Math.random() < 0.08) {
      j = y * g.gw + x;
      var racer = g.m[j] === MAT.SEED && derbyActive(g) && derbyEntry(g, d);
      if (g.m[j] === MAT.WHEAT) iRaided(g, d, x, y);
      if (!sundriesPeck(g, j)) heatVacate(g, j);   /* (a loaf takes three pecks: sundries.ts) */
      if (racer) racer.boost = g.tick + 75;
      else d.idle = 20;
      if (Math.random() < 0.4) dSay(g, d, "quack");
      return;
    }
  }
}
function dWalk(g: Game, d: Duck) {
  var fx = Math.floor(d.x), fy = Math.floor(d.y);
  d.dab = 0; d.state = "walk";
  if (!dGround(g, d.x, d.y)) {
    /* off an edge: a duck does not fall far before it starts flapping. a duckling just tumbles, being light */
    d.vy = Math.min(d.vy + P_GRAV, d.baby ? 1.2 : 2);
    if (d.vy > 0.7 && !d.baby) { d.state = "fly"; d.flyT = 0; return; }
    var target = d.y + d.vy, cy = fy;
    while (cy < Math.floor(target) && !dLand(g, d.x, cy) && !LIQUID[pCell(g, fx, cy + 1)]) cy++;
    if ((dLand(g, d.x, cy) || LIQUID[pCell(g, fx, cy + 1)]) && cy <= target) { d.y = cy; d.vy = 0; } else d.y = target;
    return;
  }
  d.vy = 0;
  if (derbyActive(g) && derbyMove(g, d)) return;
  dPeck(g, d);
  if (d.idle > 0) { d.idle--; return; }
  var sp = dHeading(g, d);
  /* hot or acid or a drain ahead: the other way */
  var ax = fx + d.dir * 3;
  if (dNasty(g, ax, fy) || dNasty(g, ax, fy + 1) || dNasty(g, ax, fy - 2)) { d.dir = -d.dir; d.seed = null; }
  if (sp > 0) dStepX(g, d, sp);
  if (!d.lead && !d.seed) {
    if (Math.random() < 0.004) d.idle = 30 + irnd(120);
    else if (Math.random() < 0.002) d.dir = -d.dir;
    else if (Math.random() < 0.0008 && !d.baby) dTakeOff(g, d);
  }
}
function dSwim(g: Game, d: Duck) {
  var fx = Math.floor(d.x), fy = Math.floor(d.y), depth = 0;
  if (d.state !== "swim") { d.state = "swim"; d.vy = 0; }
  /* float: feet in the water, the rest of the duck above it */
  while (depth < 5 && LIQUID[pCell(g, fx, fy - depth)]) depth++;
  if (depth > 1) { if (!dBody(g, fx, fy - 3)) d.y -= 0.2; }
  else if (depth === 0) {
    if (dGround(g, d.x, d.y)) { d.state = "walk"; return; }
    if (LIQUID[pCell(g, fx, fy + 1)]) d.y = Math.min(fy + 0.99, d.y + 0.25);
    else { d.state = "walk"; return; }
  } else d.y = fy + 0.5 + Math.sin(d.anim * 0.1) * 0.15;   /* a little bob */
  if (derbyActive(g) && derbyMove(g, d)) return;
  /* dabbling: tail up, head under, for a moment */
  if (d.dab > 0) { d.dab--; return; }
  if (!d.baby && Math.random() < 0.003) { d.dab = 40 + irnd(40); return; }
  dPeck(g, d);
  var sp = dHeading(g, d);
  if (sp > 0 || (!d.lead && Math.random() < 0.6)) dStepX(g, d, sp > 0 ? sp * 0.8 : 0.06);
  if (!d.lead && Math.random() < 0.003) d.dir = -d.dir;
  if (!d.baby && !d.lead && Math.random() < 0.0004) dTakeOff(g, d);
  /* came ashore */
  fx = Math.floor(d.x); fy = Math.floor(d.y);
  if (!LIQUID[pCell(g, fx, fy)] && dGround(g, d.x, d.y)) d.state = "walk";
}
function dFly(g: Game, d: Duck) {
  var fx, fy, nx, ny;
  if (d.flyT > 0) {
    /* cruising: towards the water it picked, at the height it picked */
    d.flyT--;
    /* (going round something it flew into: away from it for a bit, then on again) */
    if (d.detour > 0) d.detour--;
    else if (d.goal >= 0) { d.dir = d.goal > d.x ? 1 : -1; if (Math.abs(d.goal - d.x) < 3) d.flyT = 0; }
    d.vx += (d.dir * 0.6 - d.vx) * 0.08;
    d.vy += (clamp((d.alt - d.y) * 0.03, -0.4, 0.4) + Math.sin(d.anim * 0.15) * 0.05 - d.vy) * 0.1;
  } else {
    /* gliding in to land */
    d.vx *= 0.985;
    d.vy += (D_FLAP - d.vy) * 0.1;
  }
  if (d.y < 6) d.vy = Math.abs(d.vy);
  nx = d.x + d.vx; ny = d.y + d.vy;
  if (nx < 1 || nx > g.gw - 2) { d.dir = -d.dir; d.vx = -d.vx; nx = d.x; }
  if (dBlocked(g, nx, d.y)) {
    /* flew into something: back off and climb over it, or, with a ceiling overhead too, back off and dive under */
    d.vx = -d.vx * 0.5; d.dir = -d.dir; nx = d.x;
    if (d.flyT > 0) { d.vy = dBody(g, Math.floor(d.x), Math.floor(d.y) - 4) ? 0.4 : -0.5; d.detour = 30 + irnd(30); }
  }
  if (d.vy < 0 && dBody(g, Math.floor(nx), Math.floor(ny) - 3)) { d.vy = 0.2; ny = d.y; }
  else if (d.vy > 0) {
    /* touching down: on ground, or on water */
    var cy = Math.floor(d.y);
    while (cy < Math.floor(ny) && !dLand(g, nx, cy) && !LIQUID[pCell(g, Math.floor(nx), cy + 1)]) cy++;
    if ((dLand(g, nx, cy) || LIQUID[pCell(g, Math.floor(nx), cy + 1)]) && cy <= ny) {
      if (d.flyT > 0 && d.vy < 0.5) { d.vy = -0.3; ny = d.y; }   /* skimming the ground while it means to cruise: up again */
      else {
        d.x = nx; d.y = cy; d.vx = d.vy = 0;
        d.state = LIQUID[pCell(g, Math.floor(nx), cy + 1)] ? "swim" : "walk";
        if (d.state === "swim") { d.y = cy + 1.5; g.fx.splash++; }
        d.idle = 20;
        return;
      }
    }
  }
  if (LIQUID[pCell(g, Math.floor(nx), Math.floor(ny))]) { d.x = nx; d.y = ny; d.state = "swim"; d.vx = d.vy = 0; return; }
  d.x = nx; d.y = ny;
}
function dThrown(g: Game, d: Duck) {
  d.flyT++;
  d.vy += 0.1; d.vx *= 0.995;
  var spd = Math.sqrt(d.vx * d.vx + d.vy * d.vy), n = Math.ceil(spd * 2) || 1, s, nx, ny;
  if (spd > 5) { d.vx *= 5 / spd; d.vy *= 5 / spd; spd = 5; }
  for (s = 0; s < n; s++) {
    nx = d.x + d.vx / n; ny = d.y + d.vy / n;
    if (d.shoved && (nx < 1 || nx > g.gw - 1)) { d.vx = -d.vx * 0.5; nx = d.x; }   /* (knocked by the hand: the edge is a wall. hand.ts) */
    if (nx < -4 || nx > g.gw + 4 || ny > g.gh + 8) { d.dead = 1; feed(g, "a duck left. by air", "#c8d0dc"); return; }
    if (ny < -40) { d.dead = 1; feed(g, "a duck has gone to space", "#9ad0ff"); achieve(g, "duckspace"); return; }
    if (LIQUID[pCell(g, Math.floor(nx), Math.floor(ny))]) { d.x = nx; d.y = ny; d.vx = d.vy = 0; d.state = "swim"; g.fx.splash++; return; }
    if (!dBlocked(g, nx, ny)) { d.x = nx; d.y = ny; continue; }
    if (spd > 4.2) { dDie(g, d, "splat"); g.fx.splat++; return; }
    if (spd > 2) { g.fx.thud++; dFeathers(g, d, 3); }
    var hx = dBlocked(g, nx, d.y), vt = dBlocked(g, d.x, ny);
    if (vt || !hx) { d.vy = -d.vy * 0.3; d.vx *= 0.6; }
    if (hx || !vt) d.vx = -d.vx * 0.4;
    break;
  }
  /* slowed down enough to get its wings out */
  if (d.flyT > 8 && spd < 3) {
    if (dLand(g, d.x, d.y) && Math.abs(d.vy) < 0.6) { d.state = "walk"; d.vx = d.vy = 0; d.idle = 40; dSay(g, d, "quack", true); }
    else if (!d.baby) { d.state = "fly"; d.flyT = 0; d.dir = d.vx < 0 ? -1 : 1; }
  }
}

/* a new village gets a couple of ducks on its pond, if it has one */
function duckPond(g: Game, pond: number[]) {
  delete g.derby;
  g.ducks.length = 0; g.heldDuck = null;
  if (!pond) return;
  var x0 = pond[0], x1 = pond[1], y = pond[2], n = Math.min(3, Math.max(1, Math.floor((x1 - x0) / 12)));
  for (var k = 0; k < n; k++) {
    var x = x0 + 2 + Math.random() * Math.max(1, x1 - x0 - 4), d = duckSpawn(g, x, y + 0.5, null, false, true);
    if (d) d.state = "swim";
  }
}

/* -------------------------------------------------------------------
   NEWCOMERS. now and then a duck (or, sometimes, a mother and her
   ducklings) waddles in from the edge of the valley, as long as the
   valley is not already full of ducks
   ------------------------------------------------------------------- */
var D_ARRIVE = 7200, D_ARRIVE_MORE = 7200;   /* ticks between ducks walking in: at the least, and up to this many more */
var D_ARRIVE_UPTO = 8;                        /* no more walk in once there are this many grown ducks about */
function duckArrivals(g: Game) {
  /* (the first wait comes from the clock, not the dice: a valley's luck is the same with ducks due or not) */
  if (g.duckArriveT == null) { g.duckArriveT = g.tick + D_ARRIVE + (g.tick * 7919) % D_ARRIVE_MORE; return; }
  if (g.tick < g.duckArriveT) return;
  g.duckArriveT = g.tick + D_ARRIVE + irnd(D_ARRIVE_MORE);
  var grown = 0;
  for (var k = 0; k < g.ducks.length; k++) if (!g.ducks[k].dead && !g.ducks[k].baby) grown++;
  if (grown >= D_ARRIVE_UPTO) return;
  /* (a duck at home on the duck palace's deck: twice the chance of ducklings, and they hatch there. pleasures.ts) */
  var mum = g.wDuckPalace ? pPalaceMother(g) : null, n = Math.random() < (mum ? 0.5 : 0.25) ? 3 + irnd(3) : 0;
  if (mum && n && pPalaceHatch(g, mum, n)) return;
  duckWalkIn(g, n);
}
/* a duck from one edge or the other, wherever there is ground to stand on near it; n ducklings behind, towards the edge */
function duckWalkIn(g: Game, n: number) {
  var first = Math.random() < 0.5 ? 1 : -1;
  for (var t = 0; t < 120; t++) {
    var side = (t & 1) ? -first : first, dir = side, off = 3 + (t >> 1) + n * 4;
    var x = side > 0 ? rLo(g, off) : rHi(g, 1 + off), y = mGround(g, x);
    if (y < 10 || !pRoom(g, x, y - 1)) continue;
    var kind = n ? (Math.random() < 0.5 ? D_KINDS[1] : D_KINDS[2]) : null, d = duckSpawn(g, x + 0.5, y - 0.5, kind, false, true);
    if (!d) return null;
    d.dir = dir;
    var prev = d, kids = 0;
    for (var c = 1; c <= n; c++) {
      var bx = x - dir * c * 4, by = mGround(g, bx);
      if (bx < 1 || bx > g.gw - 2 || by < 10) break;
      var b = duckSpawn(g, bx + 0.5, by - 0.5, kind, true, true);
      if (!b) break;
      b.dir = dir; b.lead = prev; prev = b; kids++;
    }
    feed(g, kids ? "a duck has brought her ducklings to the valley" : "a duck has waddled into the valley", "#ffd94a", "duckarrive", d);
    dSay(g, d, "quack", true);
    return d;
  }
  return null;
}

/* how a duck is doing, for the bar at the bottom */
function dMood(d: Duck, g: Game) {
  if (d.state === "held" && d.ride && g && g.hand) return g.hand.held ? "is sitting on a lump of the valley. quack" : "is flying, with the ground it was sitting on. quack";   /* (hand.ts) */
  if (d.state === "held") return "is being held. quack";
  if (d.fire) return "is on fire";
  if (d.state === "thrown") return "is airborne. not on purpose";
  if (d.state === "fly") return d.flyT > 0 ? "is flying" : "is coming in to land";
  if (d.baby && d.lead) return "is following its mother";
  if (d.state === "swim") return d.dab > 0 ? "is looking for snacks underwater" : "is paddling about";
  if (d.seed) return "is going for the seeds";
  if (d.idle > 0) return "is having a think";
  return "is waddling about";
}

/* -------------------------------------------------------------------
   DRAWING
   ------------------------------------------------------------------- */
function ducksDraw(g: Game) {
  var D = g.ducks, k, c;
  for (k = 0; k < D.length; k++) {
    var d = D[k];
    if (d.dead) continue;
    var spr, fast = (d.anim >> 2) & 1, ox = Math.floor(d.x), oy = Math.floor(d.y), flip = d.dir < 0;
    /* (one sitting on a lump in the hand sits, feet tucked, as on the pond: hand.ts. thrown with it, it flaps) */
    var sat = d.state === "held" && d.ride && g.hand && g.hand.held;
    if (d.baby) spr = d.state === "swim" || sat ? D_SPR.babySwim : (((d.anim / 6) | 0) & 1 ? D_SPR.babyA : D_SPR.babyB);
    else if (sat) spr = D_SPR.swim;
    else if (d.state === "fly" || d.state === "held" || d.state === "thrown") spr = fast ? D_SPR.flyA : D_SPR.flyB;
    else if (d.state === "swim") spr = d.dab > 0 ? D_SPR.dab : D_SPR.swim;
    else spr = d.idle > 0 || ((d.anim / 7) | 0) & 1 ? D_SPR.walkA : D_SPR.walkB;
    var pal = d.baby ? d.kind.bpal : d.kind.pal;
    if (SUNDRIES) pal = sundriesDuckPal(g, d, pal);   /* (dyed: sundries.ts) */
    if (g.thermal) { for (c = 0; c < 10; c++) D_THERM[c] = thermCol(d.fire ? 800 : (c === 6 || c === 2 ? 30 : 40)); pal = D_THERM; }
    else if (d.fire) { for (c = 0; c < 10; c++) D_THERM[c] = c === 1 ? pal[1] : P_FIRE[irnd(256)]; pal = D_THERM; }
    dBlit(g, spr, ox, oy, flip, pal, d.fire > 0);
  }
}
function dBlit(g: Game, spr, ox: number, oy: number, flip: boolean, pal: Uint32Array, glow: boolean) {
  var px = g.px, gp = g.gpx, m = g.m, gw = g.gw, gh = g.gh, w = 0, k;
  for (k = 0; k < spr.length; k += 3) if (spr[k] > w) w = spr[k];
  for (k = 0; k < spr.length; k += 3) {
    var X = ox + (flip ? w - spr[k] : spr[k]) - (w >> 1), Y = oy + spr[k + 1];
    if (X < 0 || Y < 0 || X >= gw || Y >= gh) continue;
    var i = Y * gw + X, col = pal[spr[k + 2]];
    if (LIQUID[m[i]] && m[i] !== MAT.LAVA) col = mix32(col, px[i]);   /* the part under water looks it */
    px[i] = col;
    if (glow) gp[i] = col;
  }
}
/* quacks, written small over the duck */
function ducksBubbles(g: Game, c) {
  c.font = "bold 6px " + UI_FONT; c.textAlign = "center";
  for (var k = 0; k < g.ducks.length; k++) {
    var d = g.ducks[k];
    if (d.dead || d.sayT <= 0 || g.hush) continue;
    var sx = scrX(d.x), sy = PLAY_Y + (d.y - 6) * CELL;
    if (sx < PANEL - 20 || sx > VW + 20) continue;
    c.globalAlpha = Math.min(1, d.sayT / 12);
    c.fillStyle = "rgba(10,14,22,0.6)";
    var w = c.measureText(d.say).width + 4;
    c.fillRect(sx - w / 2, sy - 6, w, 8);
    c.fillStyle = d.say === d.say.toUpperCase() ? "#ffe070" : "#f4f6fa";
    c.fillText(d.say, sx, sy);
  }
  c.globalAlpha = 1; c.textAlign = "left";
}
