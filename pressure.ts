/* =====================================================================
   PLEASAND  --  pressure.ts

   steam shut in, and what it does about it. a cell of water boiled is a
   cell of steam (heat.ts), but a cell of steam wants a great deal more
   room than that: shut in, it pushes. a pot over a fire rattles, then
   its lid strains, then goes, thrown in pieces. steam shut in over water
   pushes the water out of whatever way it has, so a chamber with a pipe
   up out of its bottom is a fountain. and while there is steam over it,
   water will not level back in under it (world.ts sandPressure, and the
   same in wasm/src/lib.rs: prHeld, the one part of this the WebAssembly
   step has to know about).

   the rest runs here, in JS, after the sand step and before the heat
   step, whichever step played the tick, as turfStep does. it never rolls
   the world's dice unless there is steam shut in somewhere, and a
   village that never shuts any in never comes past the first look.

   (ideas/steam-pressure.md is the plan: what is here, and why)
   ===================================================================== */
"use strict";

/* (what this file keeps in g: the walls that are rattling, and how near each is to going) */
interface Game {
  prHot?: PrHot[];
  prPitch?: number; prLoud?: number;
  prErupt?: PrErupt[];
}
/* a fountain, by its mouth: when it last pushed, how many times it has started up again after a rest, the last twenty
   looks it pushed in, and when the village was last called to watch it */
/* (and on the steam organ: when she blew, the last burst looked at, and where her valve went. pleasures.ts pOBlown) */
interface Site { blown?: number; boomT?: number; valveI?: number; }
interface PrErupt { x: number; y: number; t: number; n: number; ts: number[]; w: number; }
interface PrHot { i: number; x: number; y: number; P: number; R: number; strain: number; big: boolean; t: number; }

var PR_EVERY = 4;        /* it looks every fourth tick */
var PR_CAP = 400;        /* a pocket bigger than this is open air */
var PR_LCAP = 400;       /* the most of a vessel's water it looks at */
var PR_E = 20;           /* P = PR_E * steam / room: a vessel that is all steam is at 20 */
var PR_NMIN = 4;         /* fewer cells of steam than this push nothing */
var PR_THICK = 4;        /* a wall thicker than this holds anything */
var PR_FLANK = 0.5;      /* a piece with solid either side of where it would go is held in its seat */
var PR_HOLD = 120;       /* strain enough to go */
var PR_HOTMAX = 32;      /* rattling walls remembered at once */
var PR_LIFE = 600;       /* a burst piece's life in the air: more than anything else's, which is how it is known */
var PR_PUSH0 = 1, PR_HEAD = 0.25, PR_PUSHMAX = 6;   /* the push: what it takes to start, and a row of lift */
var PR_SCANS = 12;       /* pockets looked at, a look, at most */
var PR_VALVE = 4, PR_VENT = 4;   /* a valve lifts at this, and lets out at most this much steam a look */
var PR_SCANCELLS = 1600; /* and the most cells flooded finding them: four open clouds' worth. a look takes every pocket
                            it finds until one or the other runs out */

/* a wall's resistance, a cell of it (Infinity: it never goes) */
var PR_S = new Float32Array(NMAT).fill(Infinity);
(function () {
  function s(v: number, list: number[]) { list.forEach(function (t) { PR_S[t] = v; }); }
  s(1, [...MEADOW, MAT.PIP, MAT.KINDLING, MAT.SAND, MAT.ASH, MAT.SALT, MAT.SNOW, MAT.SEED, MAT.GUNPOWDER, MAT.FIREWORK, MAT.NUKE, MAT.SOIL, MAT.MORTAR,
        MAT.PLANT, MAT.THATCH, MAT.LITTER, MAT.CROP, MAT.WHEAT, MAT.FLOWER, MAT.SAPLING, MAT.BED, MAT.EMBER,
        MAT.SOAP, MAT.MUD, MAT.FOAM, MAT.SPRINGMOSS, MAT.GLOWCAP, MAT.PUFFBALL,   /* (curios.ts) */
        MAT.FLOUR, MAT.DOUGH, MAT.BREAD, MAT.SUGAR, MAT.PEPPER, MAT.SULFUR, MAT.THERMITE]);   /* (sundries.ts: as sand) */
  s(0.5, [MAT.LINEN]); s(1.5, [MAT.LAMP, MAT.TURF]); s(2, [MAT.ICE]); s(2.5, [MAT.RUBBLE, MAT.PACKSNOW, MAT.GLASS, MAT.STAINED, MAT.CANDY]);
  s(6, [MAT.ROAD]);   /* (candy breaks as glass does, road holds as stone: sundries.ts) */
  s(1, [MAT.SPONGE, MAT.WETSPONGE, MAT.KELP, MAT.PEARL, MAT.PUMICE]);
  s(2.5, [MAT.CORAL, MAT.OYSTER, MAT.SEAGLASS]); s(6, [MAT.BLOWHOLE]);
  s(3, [MAT.WOOD, MAT.PLANK, MAT.DOOR, MAT.LADDER, MAT.STAIRS, MAT.TRESTLE, MAT.GRATE]);
  s(4, [MAT.GOLD]); s(5, [MAT.BRICK, MAT.FIREBRICK, MAT.MOONROCK]); s(6, [MAT.STONE, MAT.COAL, MAT.ORE, MAT.ROCKSALT]);
  s(9, [MAT.METAL, MAT.GIRDER, MAT.VALVE]);   /* (a valve with no air beyond it is only iron) */
  s(24, [MAT.CONCRETE]);   /* more than P can ever be: concrete takes anything you can boil */
})();
P_ACHIEVE.pressure = ["UNDER PRESSURE", "steam shut in. it did not stay shut in"];
P_ACHIEVE.geyser = ["GEYSER", "hot water, out of the ground, three times. on purpose"];
P_SAY.rattle = ["it's going to go", "is it meant to do that", "everybody back", "that's not a noise a pot should make",
                "*backs away slowly*"];
var PR_QUIET = 300;      /* a fountain that has not pushed for this long erupts, when it starts again */
var PR_SIGHT = 20, PR_SIGHTT = 600, PR_WATCHT = 900;   /* pushed in 20 of its last 150 looks: a sight, worth a walk, for 900 */
var PR_WARN = 30;        /* how near a rattle has to be to be heard over everything else, and backed away from */
var PR_PUFF = ["#ffffff", "#eef2f4", "#dfe6ea"].map(function (h) { return hex32(h); });

/* scratch, the module's own (not the sand step's pmark: the WebAssembly step keeps that one's count itself) */
var PR_MARK: Uint32Array = null, PR_GEN = 0;
var PR_POCK = new Int32Array(PR_CAP + 1), PR_LIQ = new Int32Array(PR_LCAP), PR_LC = new Int32Array(PR_LCAP);
var PR_IN = new Int32Array(PR_LCAP), PR_OUT = new Int32Array(PR_LCAP);
/* what the last look found, for whoever wants to know (the tests, the readout): {n, V, P, R, i, open} */
var PR_LAST: any = null;

function prGen(n: number) {
  if (PR_MARK === null || PR_MARK.length !== n || PR_GEN >= 0xfffffff0) { PR_MARK = new Uint32Array(n); PR_GEN = 0; }
  return ++PR_GEN;
}

/* -------------------------------------------------------------------
   THE LOOK, every fourth tick
   ------------------------------------------------------------------- */
/* steam with a wall straight over it: that is steam that is not going anywhere. steam rising in the open has air over it,
   and steam shut in piles up under its lid. the walk starts at a cell that moves on every look (a golden ratio's worth
   of the grid further on), so that a cloud of steam under an overhang, or the pots to the left on the same row, cannot
   keep a pot further on from ever being looked at */
function prStep(g: Game) {
  var T = g.tick;
  if (T % PR_EVERY !== 0) return;
  if (g.prHot) prAge(g);
  var m = g.m, gw = g.gw, n = m.length;
  var i = prFind(m, gw);
  if (i < 0) return;
  /* (anything flooded this look is marked past gen0: the same pocket is not looked at twice) */
  var start = Math.floor((((T / PR_EVERY) | 0) * 0.6180339887498949) % 1 * n), gen0 = prGen(n), scans = 0, cells = 0, wrapped = false, u;
  if (start < gw) start = gw;
  i = prFind(m, start);
  for (;;) {
    if (i < 0) { if (wrapped || start <= gw) break; wrapped = true; i = prFind(m, gw); continue; }
    if (wrapped && i >= start) break;
    u = m[i - gw];
    if (!AIRY[u] && !LIQUID[u] && PR_MARK[i] <= gen0) {
      cells += prPocket(g, i);
      if (++scans >= PR_SCANS || cells >= PR_SCANCELLS) break;
    }
    i = prFind(m, i + 1);
  }
}
/* the first steam in the grid at or after cell i, or -1. four cells at a time, a word of the grid (a word with a byte of
   steam in it: that byte, xored with steam's, is zero), so a valley with none in it is passed over in a few microseconds.
   (the grid's view as words is made again whenever the grid is: a load, a new valley, the WebAssembly step's memory) */
var PR_M32: Int32Array = null, PR_M32Of: Uint8Array = null;
function prFind(m: Uint8Array, i: number) {
  var n = m.length, S = MAT.STEAM, q, N, v;
  var scan = simScanner(m);
  if (scan && i >= 0 && i < n && i === (i | 0)) return scan.sim_find(i, SIM_FIND_STEAM);
  if ((m.byteOffset & 3) !== 0) return m.indexOf(S, i);
  if (PR_M32Of !== m || PR_M32.buffer !== m.buffer) { PR_M32 = new Int32Array(m.buffer, m.byteOffset, n >> 2); PR_M32Of = m; }
  var M = PR_M32, X = S * 0x01010101;
  for (; i < n && (i & 3) !== 0; i++) if (m[i] === S) return i;
  for (q = i >> 2, N = M.length; q < N; q++) {
    v = M[q] ^ X;
    if (((v - 0x01010101) & ~v & 0x80808080) !== 0) for (i = q << 2; i < (q << 2) + 4; i++) if (m[i] === S) return i;
  }
  for (i = Math.max(i, N << 2); i < n; i++) if (m[i] === S) return i;
  return -1;
}
/* the rattles that have not been heard for a while are over */
function prAge(g: Game) {
  var H = g.prHot, k;
  for (k = H.length - 1; k >= 0; k--) if (g.tick - H[k].t > 32) H.splice(k, 1);
  if (!H.length) delete g.prHot;
}

/* one pocket, from the steam at s: flood it, find its water, push, and try its walls. how many cells it flooded */
function prPocket(g: Game, s: number) {
  var m = g.m, gw = g.gw, gh = g.gh, n = m.length;
  var gp = prGen(n), gl = prGen(n), mark = PR_MARK, P = PR_POCK;
  var np = 0, steam = 0, k, j, x, y, dx, dy, nx, ny, nb, open = false;
  var bx0 = gw, bx1 = -1, by0 = gh, by1 = -1;
  /* the pocket: air of any kind, 8 ways round (steam slips up the diagonals) */
  mark[s] = gp; P[np++] = s;
  for (k = 0; k < np; k++) {
    j = P[k]; y = (j / gw) | 0; x = j - y * gw;
    if (y === 0) { open = true; break; }
    if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y;
    for (dy = -1; dy <= 1; dy++) {
      ny = y + dy;
      if (ny < 0 || ny >= gh) continue;
      for (dx = -1; dx <= 1; dx++) {
        nx = x + dx;
        if ((dx === 0 && dy === 0) || nx < 0 || nx >= gw) continue;
        nb = ny * gw + nx;
        if (mark[nb] === gp || !AIRY[m[nb]]) continue;
        if (np >= PR_CAP) { open = true; break; }
        mark[nb] = gp; P[np++] = nb;
      }
      if (open) break;
    }
    if (open) break;
  }
  if (open) { PR_LAST = { open: true, cells: np }; return np; }
  for (k = 0; k < np; k++) if (m[P[k]] === MAT.STEAM) steam++;
  if (steam < PR_NMIN) { PR_LAST = { open: false, n: steam, cells: np }; return np; }
  /* its water: every liquid touching it (but lava, and wet concrete), and what that touches, a body at a time */
  var L = PR_LIQ, LC = PR_LC, nl = 0, nc = 0, c0, top = gh;
  for (k = 0; k < np && nl < PR_LCAP; k++) {
    j = P[k];
    for (var d = 0; d < 4 && nl < PR_LCAP; d++) {
      nb = prNb(g, j, d);
      if (nb < 0 || mark[nb] === gl || !prWater(m[nb])) continue;
      /* a new body of water: all of it that can be had, breadth first */
      c0 = nl; mark[nb] = gl; L[nl] = nb; LC[nl++] = nc;
      for (var q = c0; q < nl; q++) {
        var a = L[q];
        for (var e = 0; e < 4; e++) {
          var b = prNb(g, a, e);
          if (b < 0 || mark[b] === gl || !prWater(m[b])) continue;
          if (nl >= PR_LCAP) break;
          mark[b] = gl; L[nl] = b; LC[nl++] = nc;
        }
      }
      nc++;
    }
  }
  /* its surface: water with the pocket straight over it. the room steam has: the pocket, and the water at or under the
     highest of that (a pipe and a basin above the water's surface in the vessel are somewhere else) */
  for (k = 0; k < nl; k++) { j = L[k]; if (j >= gw && mark[j - gw] === gp) { y = (j / gw) | 0; if (y < top) top = y; } }
  var V = np;
  if (top < gh) for (k = 0; k < nl; k++) if (((L[k] / gw) | 0) >= top) V++;
  var Pr = PR_E * steam / V;
  PR_LAST = { open: false, n: steam, V: V, P: Pr, cells: np + nl, push: 0, vent: 0 };
  /* a valve lets some out first, and what is left is what pushes */
  if (Pr >= PR_VALVE) {
    var vented = prVent(g, Pr, V, gp, np);
    if (vented) { steam -= vented; Pr = PR_E * steam / V; PR_LAST.vent = vented; PR_LAST.P = Pr; }
  }
  if (nl) { PR_LAST.push = prPush(g, Pr, gp, nl, nc); if (PR_LAST.push && prSky(g, PR_OUT0)) prErupted(g); }
  prWalls(g, Pr, steam, gp, gl, np, bx0, bx1, by0, by1);
  return np + nl;
}
/* -------------------------------------------------------------------
   THE SAFETY VALVE: shut until it cannot be, then it lets steam out, whistling
   ------------------------------------------------------------------- */
/* a valve on the pocket's edge with an empty cell beyond it lifts at P 4: a cell of steam out at 4, two at 4.5, four at
   5.5 and over, each swapped out past the valve with the next empty cell along. the steam touching the valve first, then
   the rest as they were found. it sings at the vessel's pitch, as a bottle does: a big boiler hoots and a small kettle
   shrieks. how many it let out */
var PR_VENTS: number[] = [];   /* (the valves that sang lately, and when: [i, tick, ...]. the picture's and the readout's) */
function prVent(g: Game, Pr: number, V: number, gp: number, np: number) {
  var m = g.m, P = PR_POCK, k, d, a, b = -1, bd = 0, o, want, done = 0, j;
  for (k = 0; k < np && b < 0; k++) {
    a = P[k];
    for (d = 0; d < 4; d++) {
      var c = prNb(g, a, d);
      if (c >= 0 && m[c] === MAT.VALVE && prOut(g, c, d) >= 0) { b = c; bd = d; break; }
    }
  }
  if (b < 0) return 0;
  want = Math.min(PR_VENT, Math.floor(2 * (Pr - PR_VALVE)) + 1);
  a = prNb(g, b, 3 - bd);   /* (the cell of the pocket the valve is on: d and 3 - d are opposite ways) */
  for (k = -1; k < np && done < want; k++) {
    j = k < 0 ? a : P[k];
    if (j < 0 || m[j] !== MAT.STEAM || (k >= 0 && j === a)) continue;
    o = prOut(g, b, bd);
    if (o < 0) break;
    sandSwap(g, j, o); done++;
  }
  if (done) {
    g.fx.valve = (g.fx.valve || 0) + 1;
    g.prPitch = Math.round(clamp(880 * Math.sqrt(30 / V), 220, 1760));
    g.prLoud = Math.min(1, (Pr - PR_VALVE) / 4);
    for (k = 0; k < PR_VENTS.length; k += 2) if (PR_VENTS[k] === b) break;
    PR_VENTS[k] = b; PR_VENTS[k + 1] = g.tick;
  }
  return done;
}
/* the first empty cell out past the valve at b along d, through air, eight at most. -1 if there is none */
function prOut(g: Game, b: number, d: number) {
  var c = b;
  for (var s = 0; s < 8; s++) {
    c = prNb(g, c, d);
    if (c < 0 || !AIRY[g.m[c]]) return -1;
    if (g.m[c] === MAT.EMPTY) return c;
  }
  return -1;
}
/* is cell j a valve that has sung in the last few looks */
function prVenting(g: Game, j: number) {
  for (var k = 0; k < PR_VENTS.length; k += 2) if (PR_VENTS[k] === j && g.tick - PR_VENTS[k + 1] <= 3 * PR_EVERY && g.tick >= PR_VENTS[k + 1]) return true;
  return false;
}

function prWater(t: number) { return LIQUID[t] === 1 && t !== MAT.LAVA && t !== MAT.MORTAR; }
/* the cell beside j: 0 up, 1 left, 2 right, 3 down (the order a wall's ties go in). -1 off the edge */
function prNb(g: Game, j: number, d: number) {
  var gw = g.gw, x = j % gw;
  if (d === 0) return j >= gw ? j - gw : -1;
  if (d === 1) return x > 0 ? j - 1 : -1;
  if (d === 2) return x < gw - 1 ? j + 1 : -1;
  return j + gw < g.m.length ? j + gw : -1;
}
var PR_DX = [0, -1, 1, 0], PR_DY = [-1, 0, 0, 1];

/* -------------------------------------------------------------------
   THE PUSH: steam over water drives it out of whatever way it has
   ------------------------------------------------------------------- */
/* inlets: the vessel's water touching the pocket, below, beside or above. outlets: air (not the pocket's) straight over
   that water somewhere else: a basin's surface, the top of a pipe. the body of water that is easiest pushed, if steam has
   the better of it: the water nearest the top of the pocket goes out at the lowest outlet, up to six cells a look, and
   with plenty to spare it goes out as a jet. a cell of air comes in for each cell of water out, so the steam has neither
   more room nor less. how many cells it pushed */
function prPush(g: Game, Pr: number, gp: number, nl: number, nc: number) {
  var m = g.m, gw = g.gw, L = PR_LIQ, LC = PR_LC, mark = PR_MARK, best = -1, bestNeed = 0, c, k, j, y, hi, lo, need;
  for (c = 0; c < nc; c++) {
    hi = -1; lo = -1;
    for (k = 0; k < nl; k++) {
      if (LC[k] !== c) continue;
      j = L[k];
      if (prTouches(g, j, gp) && (hi < 0 || j < hi)) hi = j;
      if (j >= gw && m[j - gw] === MAT.EMPTY && mark[j - gw] !== gp && (lo < 0 || ((j / gw) | 0) > ((lo / gw) | 0))) lo = j;
    }
    if (hi < 0 || lo < 0) continue;
    need = PR_PUSH0 + PR_HEAD * Math.max(0, ((hi / gw) | 0) - ((lo / gw) | 0) + 1);
    if (Pr > need && (best < 0 || need < bestNeed)) { best = c; bestNeed = need; }
  }
  if (best < 0) return 0;
  /* the inlets, top first; the outlets, bottom first (in the order they were found, among a row: the nearest the pipe) */
  var IN = PR_IN, OUT = PR_OUT, ni = 0, no = 0;
  for (k = 0; k < nl; k++) {
    if (LC[k] !== best) continue;
    j = L[k];
    if (prTouches(g, j, gp)) IN[ni++] = j;
    if (j >= gw && m[j - gw] === MAT.EMPTY && mark[j - gw] !== gp) OUT[no++] = j - gw;
  }
  prSort(IN, ni, gw, 1); prSort(OUT, no, gw, -1);
  PR_OUT0 = OUT[0];
  var spare = Pr - bestNeed, todo = Math.min(PR_PUSHMAX, Math.floor(spare), ni, no), done = 0, o, up;
  for (k = 0; k < todo; k++) {
    j = IN[k]; o = OUT[k];
    if (!prWater(m[j]) || m[o] !== MAT.EMPTY) continue;
    sandSwap(g, j, o); g.vy[o] = 0; done++;
    up = o - gw;
    if (spare >= 2 && up >= 0 && m[up] === MAT.EMPTY)
      sandFling(g, o, (Math.random() - 0.5) * 0.2, -Math.min(4.5, 0.6 * spare) * (0.85 + Math.random() * 0.3));
  }
  PR_JET = done > 0 && spare >= 2;
  return done;
}
var PR_OUT0 = -1, PR_JET = false;   /* (the last push's mouth, and whether it went up as a jet) */

/* a fountain pushed: after a rest, that is an eruption, and the village says ooh. one that keeps on is worth going to stand
   and watch. a duck sitting on its mouth goes up with it. rolls nothing here but what peasantsReact and a call to watch
   roll, and a village with no fountain never comes here */
function prErupted(g: Game) {
  var gw = g.gw, oy = (PR_OUT0 / gw) | 0, ox = PR_OUT0 - oy * gw, E = g.prErupt || (g.prErupt = []), e = null, k, T = g.tick;
  for (k = E.length - 1; k >= 0; k--) {
    if (T - E[k].t > 20 * PR_QUIET) { E.splice(k, 1); continue; }
    if (!e && Math.abs(E[k].x - ox) <= 6) e = E[k];   /* (one pipe, however far down its water has been pushed) */
  }
  if (!e) {
    if (E.length >= 8) E.shift();
    e = { x: ox, y: oy, t: -1e9, n: 0, ts: [], w: -1e9 };   /* (y: the mouth, the highest it has come out) */
    E.push(e);
  }
  var rest = T - e.t > PR_QUIET;
  e.t = T; if (oy < e.y) { e.x = ox; e.y = oy; }   /* (its mouth: the highest it has come out) */
  if (rest) {
    e.n++;
    peasantsReact(g, "geyser", e.x, e.y);
    var all = 0;
    for (k = 0; k < E.length; k++) all += E[k].n;
    if (all >= 3) achieve(g, "geyser");
  }
  e.ts.push(T); if (e.ts.length > PR_SIGHT) e.ts.shift();
  if (PR_JET) prDucks(g, e.x, e.y);
  if (e.ts.length >= PR_SIGHT && T - e.ts[0] <= PR_SIGHTT && T - e.w >= PR_SIGHTT) { e.w = T; prWatch(g, e); }
  if (!E.length) delete g.prErupt;
}
/* is there open air over cell j, a dozen rows of it (a mouth, out in the world: not a bubble half way up a pipe) */
function prSky(g: Game, j: number) {
  for (var s = 0; s < 12; s++) { j -= g.gw; if (j < 0) return true; if (!AIRY[g.m[j]]) return false; }
  return true;
}
/* the idle about it are called to come and watch, as to a fireworks show (ideas.ts iTaskFestival) */
function prWatch(g: Game, e: PrErupt) {
  for (var q = 0; q < g.peasants.length; q++) {
    var o = g.peasants[q];
    if (o.dead || o.state !== "walk" || o.sleep || o.fire || (o.task && !I_FUN[o.task.kind]) || Math.abs(o.x - e.x) > 160 || Math.random() < 0.15) continue;
    o.task = { kind: "watch", of: "geyser", x: e.x, y: e.y, t: 0, until: g.tick + PR_WATCHT, side: o.x < e.x ? -1 : 1 };
  }
}
/* a duck on the mouth of a jet goes up with it */
function prDucks(g: Game, ox: number, oy: number) {
  var D = g.ducks;
  if (!D) return;
  for (var k = 0; k < D.length; k++) {
    var d = D[k];
    if (d.dead || d.state === "held" || d.state === "thrown" || Math.abs(d.x - (ox + 0.5)) > 2.5 || Math.abs(d.y - oy - 1) > 3) continue;
    d.state = "thrown"; d.flyT = 0;
    d.vx = (d.x < ox + 0.5 ? -1 : 1) * 0.4; d.vy = -3.2;
    dFeathers(g, d, 4); dSay(g, d, "quack", true);
  }
}
/* is the water at j touching the pocket */
function prTouches(g: Game, j: number, gp: number) {
  for (var d = 0; d < 4; d++) { var b = prNb(g, j, d); if (b >= 0 && PR_MARK[b] === gp) return true; }
  return false;
}
/* by row, up (s 1) or down (s -1), and among a row in the order found: an insertion sort, the lists are short */
function prSort(A: Int32Array, n: number, gw: number, s: number) {
  for (var k = 1; k < n; k++) {
    var v = A[k], ry = ((v / gw) | 0) * s, q = k - 1;
    while (q >= 0 && ((A[q] / gw) | 0) * s > ry) { A[q + 1] = A[q]; q--; }
    A[q + 1] = v;
  }
}

/* -------------------------------------------------------------------
   THE WALLS: rattle, strain, burst
   ------------------------------------------------------------------- */
/* a wall's resistance at b, pushed along d (0 up, 1 left, 2 right, 3 down): what it is made of, cell by cell, to the first
   air or water beyond it (its exit), and a little more for a piece with nowhere to go. Infinity if it is too thick, runs off
   the edge of the world, or comes out in this same pocket or its own water (a wall pushed from both sides holds) */
function prResist(g: Game, b: number, d: number, gp: number, gl: number) {
  var m = g.m, gw = g.gw, R = 0, c = b, s, t, ex, x, y;
  for (s = 0; s <= PR_THICK; s++) {
    if (s > 0) { c = prNb(g, c, d); if (c < 0) return Infinity; }
    t = m[c];
    if (AIRY[t] || LIQUID[t]) { if (s === 0) return Infinity; break; }
    if (s === 0 && t === MAT.VALVE && prOut(g, c, d) >= 0) return Infinity;   /* (it lifts before it goes) */
    if (s === PR_THICK) return Infinity;
    R += PR_S[t];
    if (R === Infinity) return R;
  }
  if (PR_MARK !== null && (PR_MARK[c] === gp || PR_MARK[c] === gl)) return Infinity;
  /* its flanks: either side of the way out, across it */
  y = (c / gw) | 0; x = c - y * gw;
  for (s = -1; s <= 1; s += 2) {
    if (d === 0 || d === 3) { ex = x + s; if (ex < 0 || ex >= gw || prSolid(m[c + s])) R += PR_FLANK; }
    else { ex = y + s; if (ex < 0 || ex >= g.gh || prSolid(m[c + s * gw])) R += PR_FLANK; }
  }
  return R;
}
function prSolid(t: number) { return !AIRY[t] && !LIQUID[t]; }

function prWalls(g: Game, Pr: number, steam: number, gp: number, gl: number, np: number, bx0: number, bx1: number, by0: number, by1: number) {
  var m = g.m, gw = g.gw, P = PR_POCK, k, d, a, b, R, bR = Infinity, bb = -1, bd = 0, bmid = 0, mid, x, y;
  var cx2 = bx0 + bx1, cy2 = by0 + by1;
  for (k = 0; k < np; k++) {
    a = P[k];
    for (d = 0; d < 4; d++) {
      b = prNb(g, a, d);
      if (b < 0 || !prSolid(m[b])) continue;
      R = prResist(g, b, d, gp, gl);
      if (R === Infinity || R > bR) continue;
      y = (b / gw) | 0; x = b - y * gw;
      mid = d === 0 || d === 3 ? Math.abs(2 * x - cx2) : Math.abs(2 * y - cy2);
      if (R === bR && (d > bd || (d === bd && (mid > bmid || (mid === bmid && b >= bb))))) continue;
      bR = R; bb = b; bd = d; bmid = mid;
    }
  }
  if (PR_LAST) { PR_LAST.R = bR; PR_LAST.i = bb; }
  var e = prHotFind(g, gp);
  if (bb < 0 || Pr < 0.75 * bR) { if (e) prHotDrop(g, e); return; }
  /* it rattles */
  if (!e) {
    if (!g.prHot) g.prHot = [];
    /* (a valley full of rattling pots: the one nearest holding is forgotten, not the one nearest going) */
    if (g.prHot.length >= PR_HOTMAX) {
      for (var k2 = 1, lo = 0; k2 < g.prHot.length; k2++) if (g.prHot[k2].strain < g.prHot[lo].strain) lo = k2;
      g.prHot.splice(lo, 1);
    }
    e = { i: bb, x: 0, y: 0, P: 0, R: 0, strain: 0, big: false, t: 0 };
    g.prHot.push(e);
  }
  e.i = bb; e.y = (bb / gw) | 0; e.x = bb - e.y * gw; e.P = Pr; e.R = bR; e.t = g.tick;
  g.fx.rattle = (g.fx.rattle || 0) + 1;
  prWarn(g, e);
  /* it strains */
  if (Pr >= bR) e.strain += 4 * Pr / bR;
  var twice = Pr >= 2 * bR;
  if (e.strain >= PR_HOLD || (twice && e.big)) {
    if (prBurst(g, bb, bd, bR, Pr, steam)) prHotDrop(g, e);
    else e.strain = Math.max(e.strain, PR_HOLD);
    return;
  }
  e.big = twice;
}
/* everybody walking near a rattle backs off from it, as from a bang a long way off (peasantsBlast), and somebody says
   so. not anybody on a brave task: the organist, minding her boiler, walks the other way */
function prWarn(g: Game, e: PrHot) {
  var L = g.peasants;
  for (var k = 0; k < L.length; k++) {
    var p = L[k];
    if (p.dead || p.state !== "walk" || (p.task && p.task.brave)) continue;
    var dx = p.x - (e.x + 0.5), dy = (p.y - 4) - e.y;
    if (dx * dx + dy * dy >= PR_WARN * PR_WARN) continue;
    p.panic = Math.max(p.panic || 0, 90); p.idle = 0;
    p.dir = dx < 0 ? -1 : 1;
    if (p.sayT <= 0 && Math.random() < 0.15) pSay(g, p, "rattle");
  }
}
/* this pocket's rattle, if it has one: the strain is the pocket's, wherever its weakest wall has got to */
function prHotFind(g: Game, gp: number) {
  var H = g.prHot;
  if (!H) return null;
  for (var k = 0; k < H.length; k++) {
    var b = H[k].i;
    if (AIRY[g.m[b]] || LIQUID[g.m[b]]) continue;
    for (var d = 0; d < 4; d++) { var a = prNb(g, b, d); if (a >= 0 && PR_MARK[a] === gp) return H[k]; }
  }
  return null;
}
function prHotDrop(g: Game, e: PrHot) {
  var H = g.prHot, k = H ? H.indexOf(e) : -1;
  if (k >= 0) H.splice(k, 1);
  if (H && !H.length) delete g.prHot;
}
/* is cell j a wall that is rattling: the entry, or null (the readout) */
function prHotAt(g: Game, j: number) {
  var H = g.prHot;
  if (!H) return null;
  for (var k = 0; k < H.length; k++) if (H[k].i === j) return H[k];
  return null;
}

/* the wall at b goes, along d: its line out to the air, and as many of the cells either side of it as would have gone on
   their own, two at most. they are thrown, still hot, as burst pieces. a white puff, and anybody near is knocked over but
   not set alight. false if there is no room in the air for the pieces yet: then it waits, strained to the limit */
function prBurst(g: Game, b: number, d: number, R: number, Pr: number, steam: number) {
  if (g.np >= PMAX - 400) return false;
  var m = g.m, gw = g.gw, over = Pr - R, hw = Math.min(2, Math.floor(over / 4)), dx = PR_DX[d], dy = PR_DY[d];
  var by = (b / gw) | 0, bx = b - by * gw, cells = [], s, k, c, side, sd = d === 0 || d === 3 ? 1 : gw;
  prLine(g, b, d, cells);
  for (side = -1; side <= 1; side += 2) for (s = 1; s <= hw; s++) {
    c = b + side * s * sd;
    if (sd === 1 ? (bx + side * s < 0 || bx + side * s >= gw) : (by + side * s < 0 || by + side * s >= g.gh)) break;
    if (!prSolid(m[c]) || prResist(g, c, d, -1, -1) > Pr) break;
    prLine(g, c, d, cells);
  }
  var sp = clamp(0.8 + 0.25 * over + steam / 40, 0.8, 4);
  for (k = 0; k < cells.length; k++) {
    c = cells[k];
    if (sandFling(g, c, dx * sp + (Math.random() - 0.5) * 0.5, dy * sp - 0.3 + (Math.random() - 0.5) * 0.5)) g.pl[g.np - 1] = PR_LIFE;
  }
  /* the puff, the knock, and the news */
  sparks(g, bx + 0.5 + dx, by + 0.5 + dy, 10, 0.6 + sp * 0.4, PR_PUFF, 14, 0.2, PK_GLINT);
  var Rb = 2 + Math.min(6, steam / 6), Pb = Math.min(3, 0.5 + over * 0.2);
  peasantsBlast(g, bx, by, Rb, Pb, true);
  ducksBlast(g, bx, by, Rb, Pb, true);
  if (!g.booms) g.booms = [];
  g.booms.push({ x: bx, y: by, R: Rb, t: g.tick, steam: true });
  if (g.booms.length > 8) g.booms.shift();
  if (Pr >= 10) {
    g.fx.boom++;
    g.shake = Math.min(4, g.shake + 1 + over * 0.2);
    var ring = g.wAny ? RNG_SIDE.random() < 0.5 : g.rings.length < 8;
    if (ring && g.rings.length < 8) g.rings.push({ x: bx, y: by, r: 0, R: Rb * 2, t: 0 });
  } else g.fx.pop++;
  achieve(g, "pressure");
  return true;
}
/* the wall's line from c along d, to the air beyond it */
function prLine(g: Game, c: number, d: number, out: number[]) {
  var m = g.m;
  while (c >= 0 && prSolid(m[c])) { out.push(c); c = prNb(g, c, d); }
}

/* -------------------------------------------------------------------
   THE HOLD: water does not level in under steam (world.ts sandPressure, wasm/src/lib.rs pr_held)
   ------------------------------------------------------------------- */
/* is there steam over the empty cell j: up its column, or either column beside it, through air, sixteen cells at most.
   rolls nothing and keeps nothing: it is how the cells are */
function prHeld(g: Game, j: number) {
  var m = g.m, gw = g.gw, x = j % gw, c, s, t, dx;
  for (dx = -1; dx <= 1; dx++) {
    if (x + dx < 0 || x + dx >= gw) continue;
    for (c = j + dx, s = 0; s < 16 && c >= 0; s++, c -= gw) {
      t = m[c];
      if (t === MAT.STEAM) return true;
      if (!AIRY[t]) break;
    }
  }
  return false;
}

/* -------------------------------------------------------------------
   THE LOOK OF IT: a rattling wall shivers, a cell either way, now and then (on the side dice: a picture rolls nothing of
   the village's)
   ------------------------------------------------------------------- */
function prDraw(g: Game) {
  var H = g.prHot, px = g.px;
  if (!px) return;
  var gw = g.gw, n = px.length;
  /* a valve that is singing glints white */
  for (var v = PR_VENTS.length - 2; v >= 0; v -= 2) {
    var vi = PR_VENTS[v];
    if (vi >= n || g.m[vi] !== MAT.VALVE || g.tick - PR_VENTS[v + 1] > 60 || g.tick < PR_VENTS[v + 1]) { PR_VENTS.splice(v, 2); continue; }
    if (prVenting(g, vi)) px[vi] = RNG_SIDE.random() < 0.5 ? 0xffffffff : PR_PUFF[1];
  }
  if (!H) return;
  for (var k = 0; k < H.length; k++) {
    var i = H[k].i, r = RNG_SIDE.random();
    if (r < 0.4 || i >= n) continue;
    var j = r < 0.55 ? i - 1 : r < 0.7 ? i + 1 : r < 0.85 ? i - gw : i + gw;
    if (j < 0 || j >= n || Math.abs((j % gw) - (i % gw)) > 1) continue;
    var c = px[i]; px[i] = px[j]; px[j] = c;
  }
}
