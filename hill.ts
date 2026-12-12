/* =====================================================================
   PLEASAND  --  hill.ts

   the stone has to go somewhere (docs/hill-plan.md, phase 2). a miner
   whose pockets are full of stone lets the next one go: it is RUBBLE,
   counted. once the village has thought of THE HILL, the rubble is a
   heap at the mine head, real stone, and the village builds a stepped
   green hill out of it nearby: a stone step with a gate through it (a
   hall in it, a door at each end), a crown on top of that with a cell
   in it, and then, as the mine goes deeper and more rubble comes up,
   another storey on top, each one pushing the levels under it three
   columns further back. every level's top is a ledge of turf (world.ts
   turfStep), every level's back a face of it.

   the hill is a site (kind "hill", whole), which is the finished hill:
   it is never given up, and it is mended as a house is. each stage of
   it is a site of its own while it goes up, and when it is done its
   cells go into the hill's plan. stone comes from the heap (hauled, a
   pocketful at a time), sand for the sods from scrapes dug out of the
   valley's open sand, from the foot of the hill and from the spoil and
   the sweepings while the hill is short of it; rungs and doors are
   wood, as anybody's are.

   until the idea is had, the heap is a count and a spot only: nothing
   in here lays a cell, makes a site, rolls a die or keeps anything on
   a peasant, and a valley that never has the idea is master's to the
   tick.

   and once it is up, it is lived on (phase 3, LIVING ON IT below): a
   room in each of its cells for somebody, a stone store in one nobody
   wants, a field on the terrace whose wheat is kept in the hall, the
   hall to sleep in, the summit to look out from, and the back of it,
   ledge by ledge, to roll down.
   ===================================================================== */
"use strict";

/* (what this file keeps in g: the heap, and the hill) */
interface Game {
  rubble?: number; rubbleIn?: number; rubbleX?: number; rubbleY?: number; rubbleL?: number; rubbleDir?: number;
  rubbleSeek?: number; rubbleNo?: any; rubbleBad?: any; rubblePile?: number[]; rubbleSite?: number; rubbleHead?: number; rubbleFail?: number;
  hill?: any; hillFind?: any; hillRoom?: any; hillRoomT?: number; hillPoss?: string; hillPossT?: number; hillNoWin?: any;
  hillMind?: number; hillYieldT?: number; hillShort?: number[]; rubbleReachT?: number; hillGone?: number; hillKnowT?: number; hillPlanT?: number; hillPitT?: number; hillWalk?: any; hillPlanOk?: number; hillPlanX?: number; hillNoRoomT?: number; hillDrops?: number; hillDropX?: number[][];
}
/* (what this file keeps on a villager) */
interface Peasant {
  rubble?: number; hlsand?: number; hlWood?: number; hlChop?: number; hlHaul?: any; haulCD?: number; hlHaulNo?: number;
  hlNewT?: number; hlHomeT?: number; hlWorkX?: number; hlRoll?: number; hlRollNo?: number; hlReapNo?: number; hlGran?: any; hlStoreNo?: any;
  hlReach?: any; hlNoStage?: number;
}
/* (what this file keeps on a site) */
interface Site {
  whole?: boolean; stage?: number; scrape?: boolean; ceded?: any; tread?: boolean; dug?: boolean; store?: boolean; cell?: number;
  hlLost?: number; hlLostAt?: number; hlLostBy?: number[];
}
/* (and on a cell of a plan: what part of the hill it is, a ladder or a door still to come, the walks failed on it) */
interface PlanCell {
  part?: string; late?: boolean; walkF?: number; foot?: boolean; rd?: number; lv?: number;
}

var HL_SET = 14;          /* columns from the front of the step to the crown */
var HL_MINW = 4;          /* the narrowest a level may be */
var HL_CAP = 50;          /* rows of sky kept over the summit */
var HL_RMAX = 5;          /* rises a window is looked for room for, at most */
var HL_MAXRISE = 8;       /* and rises there may ever be */
var HL_PILE = 150;        /* stones of the heap drawn, at most */
var HL_PILELV = 12;       /* and levels of it */
var HL_PILEL = 25;        /* and columns it runs out to */
var HL_HAULERS = 3;       /* hauling for the hill at once */
var HL_HAND = 72;         /* of the heap counted as stone to hand: what three haulers carry */
var HL_GONE = 60000;      /* ticks after a ruin before another hill */
var HL_RWAIT = 30000;     /* ticks after the idea before a window with no room for rises will do */
var HL_STALL = 40000;     /* ticks a stage may go without a cell laid before it is given up and planned afresh */
var HL_NOSTAGE = 20000;   /* ticks somebody who could not get to a stage is not sent to the hill's stages */
var HL_LOST = 3;          /* walks to a stage's cells lost, with nothing laid between, before it is given up so */
var HL_LOSTNEAR = 8;      /* (lost walks given up within this many cells of one another: the same pocket, counted once) */
var HL_S1GONE = 3;        /* times the first stage may be given up before the window is dropped (hlDrop) */
var HL_DROPT = 120000;    /* ticks a dropped window is let be (times the drops so far) */
var HL_S1PLACES = 6;      /* places walks to the first stage were lost from, over all its plans, before the window is dropped */
var HL_DROPMIN = 30000;   /* ticks a dropped window is let be at least, even with nowhere else to go */
var HL_S1QUIET = 6000;    /* ticks since the last cell laid on the first stage before lost walks drop its window */
var HL_REST = 120000;     /* ticks the hill stays as it is after a storey nobody can get at is given up twice */
var HL_AGE = 100000;      /* ticks a stage may stay open, not half laid, before it is given up as trickling */
var HL_SCRAPEW = 40;       /* columns a scrape spans at most */
var HL_SCRAPEOFF = 4;      /* columns a scrape keeps off the hill and its sites */
var HL_HEAPFAR = 250;     /* columns from the heap a window with no room for rises may be, at most */
var HL_HEAPFAR_R = 90;    /* and further, a window for each rise it has room for: a big hill is worth a longer haul */
var HL_STAIR = 2;         /* rows a back step goes down a column (hlStair) */

P_SAY.idea_hill = ["all that stone. we could make a hill of it", "a hill! with a door in it", "pile it up. plant grass on it",
  "the heap wants to be a hill"];
P_SAY.planHill = ["a hill, right here", "step by step", "stone first, then the grass", "mind the gate"];
P_ACHIEVE.hill = ["THE HILL", "a heap of rubble, piled up into a stepped green hill"];

IDEAS.push({ id: "hill", fresh: true, aside: true, name: "the hill", title: "THE HILL",
  sub: "all that stone, left in a heap at the mine head. pile it up, and live on it",
  hint: "landscaping, a mine, and a heap of rubble at the head of it",
  ready: function (g) { return hlReady(g); } });

/* -------------------------------------------------------------------
   THE SHAPE (docs/hill-plan.md 3.2). a window W columns wide, counted
   from the front (the side facing the village): c 0..2 ladder 1, then
   the step (u = c - 3, 0..19), then room for R rises, then the foot.
   rows: Y1 is the highest ground under the front, Z_s = Y1 - 12 s.
   P is a window ({x0, W, b, Y1, gy, R, rise}): a found one, or the
   hill itself
   ------------------------------------------------------------------- */
function hlW(R: number) { return 26 + (R ? 2 + 3 * R : 0); }
/* how far back level j reaches (u) after K rises: the step to u 19 and the crown's levels to u 18 as first built, and
   three columns further back a rise, so that each level stands three out from the one over it */
function hlExt(K: number, j: number) { if (K < 1 || j > K) return j === 0 ? 19 : 18; return 21 + 3 * (K - j); }
function hlX(P, c: number) { return P.b > 0 ? P.x0 + c : P.x0 + P.W - 1 - c; }
function hlG(P, c: number) { return P.gy[P.b > 0 ? c : P.W - 1 - c]; }
function hlGx(g: Game, P, c: number) { return c >= 0 && c < P.W ? hlG(P, c) : hlGround(g, hlX(P, c)); }
/* the first thing down column x that is not air: the ground, or the hill (which mGround, being somebody's, is not) */
function hlGround(g: Game, x: number) { return mSurface(g, x, false, 0); }
function hlZ(P, s: number) { return P.Y1 - 12 * s; }
/* the first column of the foot, where the back door lets out */
function hlMouth(P) { return 3 + hlExt(P.rise || 0, 0) + 1; }
/* how wide level s is: the step, then the crown (and every rise's storey, which is the crown's shape on top) */
function hlTierW(P, s: number) { return s === 1 ? 20 : s >= 2 && s <= 2 + Math.min(P.rise || 0, HL_MAXRISE) ? 5 : 0; }
/* the summit: the last stage there is room for */
function hlTop(P) { var s = 1; while (hlTierW(P, s + 1) >= HL_MINW && hlZ(P, s + 1) >= HL_CAP) s++; return s; }
/* the window's columns, left to right */
function hlX0(P) { return Math.min(hlX(P, 0), hlX(P, P.W - 1)); }

/* the back steps: where the ground out of a back door (at column m) falls away more than the 3 rows a peasant steps
   down off the gate's floor, a flight of stone steps from it, level with the floor at m and HL_STAIR rows lower each
   column after, until the ground is no more than 3 under the last. G(c): the ground in column c. the steps, [c, the
   row of each one's top], left to right: [] if none are wanted, and null if they would run on past the window's end
   (columns 0 .. W - 1). a valley grown up round its mines has little level ground left, and a hill whose back is
   the slope of it would otherwise never be built */
function hlStair(Y1: number, G: (c: number) => number, m: number, W: number) {
  var S = [], top = Y1, c;
  for (c = m; c < W; c++) {
    if (G(c) <= top + 3) return S;
    if (c > m) top += HL_STAIR;
    S.push([c, top]);
  }
  return null;
}
/* the cells of the back steps out of mouth m, as the ground is now: stone from each step's top down to the ground */
function hlStairCells(g: Game, P, m: number, E, ph: (y: number, G: number) => number) {
  if (!P.wide) return;   /* (only a hill on a window found over the whole valley has them: hlFit) */
  var S = hlStair(P.Y1, function (c) { return hlGround(g, hlX(P, c)); }, m, P.W) || [];
  if (!S.length) return;
  /* (run on past the window's end: as many as there is room for, which is better than none) */
  S.forEach(function (q) {
    var G = hlGround(g, hlX(P, q[0]));
    for (var y = q[1]; y < G; y++) hlAdd(g, P, E, q[0], y, MAT.STONE, "stair", 0, ph(y, G));
  });
}
/* hlFit: wPlot's fit for a window with room for R rises: ladder 1 on level ground, nothing above the gate's floor
   under the step, room behind for the rises, a mouth and a foot, no tree, not a window lately refused */
/* how far from the heap a window for R rises may be */
function hlFar(R: number) { return HL_HEAPFAR + HL_HEAPFAR_R * Math.max(0, R); }
/* (wide: anywhere in the valley, however far from the heap, looked for only once there is nowhere near it: hlFindStep.
   a village grown up round its mine head has no level stretch near the heap, and a long haul is better than no hill) */
function hlFit(R: number, wide?: boolean) {
  return function (g: Game, x0: number, gy: number[]) {
    var W = hlW(R), b = (x0 + W / 2 < rMid(g)) ? -1 : 1;
    if (!wide && g.rubbleX != null && Math.abs(x0 + W / 2 - g.rubbleX) > hlFar(R)) return null;   /* (too far to haul the heap to) */
    /* (facing the middle of the valley; or, looked for over the whole valley (wide), the other way about if only that
       fits: a slope falling away from the village is all a valley grown full may have left) */
    return hlFitB(g, R, x0, gy, b, wide) || (wide ? hlFitB(g, R, x0, gy, -b, wide) : null);
  };
}
function hlFitB(g: Game, R: number, x0: number, gy: number[], b: number, wide?: boolean) {
  var W = hlW(R), c, Y1 = 1e9, xx, yy;
  function G(c: number) { return gy[b > 0 ? c : W - 1 - c]; }
  for (c = 0; c < 13; c++) Y1 = Math.min(Y1, G(c));
  for (c = 0; c < 3; c++) if (G(c) > Y1 + 3) return null;
  var Zn = Y1 - 12;
  if (Zn < HL_CAP) return null;
  for (c = 3; c < 23; c++) if (G(c) < Y1) return null;          /* nothing above the gate's floor */
  /* out of the back: a step of 3 at most, or, for a window looked for over the whole valley (wide), the back steps
     down to the ground within the window (hlStair) */
  if (G(23) < Y1 || (G(23) > Y1 + 3 && !(wide && hlStair(Y1, G, 23, W)))) return null;
  var eR = 3 + hlExt(R, 0);
  for (c = 23; c <= eR; c++) if (G(c) < Y1 || G(c) > Y1 + 8) return null;   /* room behind, for the rises */
  if (R && (G(eR + 1) < Y1 || (G(eR + 1) > Y1 + 3 && !(wide && hlStair(Y1, G, eR + 1, W))))) return null;
  /* (and the mouth of every rise before the last, as hlRiseOk1 asks for it when that rise comes: within the room behind,
     a dip down to 8 is room enough, but not at a mouth. a window with one there took its step and its crown, and then
     never rose) */
  for (var K = 1; K < R; K++) { c = 4 + hlExt(K, 0); if (G(c) > Y1 + 3 && !(wide && hlStair(Y1, G, c, W))) return null; }
  for (c = Math.max(23, eR + 1); c < W; c++) if (G(c) < Y1 - 3) return null;
  for (c = 0; c < W; c++) {
    xx = b > 0 ? x0 + c : x0 + W - 1 - c;
    for (yy = Zn - 20; yy < G(c); yy++) if (WOODY[g.m[yy * g.gw + xx]]) return null;
  }
  if (g.hillNoWin) for (var nk in g.hillNoWin) if (g.hillNoWin[nk] > g.tick && Math.abs(+nk - x0) < W) return null;
  var fill = 0, u;
  for (u = 0; u < 20; u++) fill += Math.max(0, G(3 + u) - (Y1 - 12));
  return { score: -fill - (g.rubbleX == null ? 0 : Math.abs(x0 + W / 2 - g.rubbleX) * 0.5), b: b, Y1: Y1, R: R };
}
/* one window, looked for with room for R rises: {x0, W, b, Y1, gy, R, cl (, wide)} or null. lo: only the window at x0
   lo. wide: however far from the heap (hlFit) */
function hlPlotR(g: Game, R: number, lo?: number, hi?: number, wide?: boolean) {
  var W = hlW(R), o: any = { w: W, sky: 32, rough: 20, edge: true, pad: 2, fit: hlFit(R, wide), hill: true };
  if (lo != null) { o.lo = lo; o.hi = hi != null ? hi : lo + W; }
  var r = wPlot(g, o);
  var P: any = r ? { x0: r.x0, W: W, gy: r.gy.slice(), b: r.r.b, Y1: r.r.Y1, R: R, rise: 0, cl: r.clear.map(function (q) { return [q[0], q[1]]; }), score: r.score } : null;
  if (P && wide) P.wide = true;
  return P;
}
/* hlFind, spread over the build ticks (a wPlot a call, never the whole search in one tick): the widest window first,
   room for five rises, then four, down to none. the first found is g.hillRoom, until the next search, 3,000 ticks on */
var HL_FINDW = 96;   /* window starts looked at a build tick */
function hlFindStep(g: Game) {
  /* (a stretch of the valley a call, left to right: the best of them all, the first of a tie, is wPlot's best of it all) */
  /* (only the stretch within hlFar of the heap: hlFit refuses anything further. F.wide: the whole valley, looked over
     once nothing near the heap would do, room for five rises down to none again) */
  var F = g.hillFind, W = hlW(F.R), near = g.rubbleX != null && !F.wide, far = hlFar(F.R);
  var lo = near ? Math.max(0, Math.floor(g.rubbleX - far - W)) : 0, hi = near ? Math.min(g.gw, Math.ceil(g.rubbleX + far)) : g.gw;
  var a = F.a == null ? lo : F.a, r = hlPlotR(g, F.R, a, a + HL_FINDW + W - 1, F.wide);
  if (r && (!F.best || r.score > F.best.score)) F.best = r;
  F.a = a + HL_FINDW;
  if (F.a < hi) return;
  r = F.best; delete F.a; F.best = null;
  if (!r && F.R === 0 && !F.wide && g.rubbleX != null) { F.R = HL_RMAX; F.wide = true; return; }
  if (r || --F.R < 0) {
    if (r) delete r.score; g.hillRoom = r; g.hillRoomT = g.tick + 3000; delete g.hillFind;
    /* (nowhere at all: whatever the last walk check said is stale, and once the hill is thought of, the valley hears
       why nothing comes of it, now and then) */
    /* (nowhere, but for windows dropped as nobody could get to them: better one of those than none. hlDrop) */
    /* (only one let be HL_DROPMIN already: not straight back to the one just dropped) */
    var DX = g.hillDropX || [], back = DX.filter(function (d) { return g.tick - d[1] >= HL_DROPMIN; });
    if (!r && back.length && g.hillNoWin) {
      back.forEach(function (d) { delete g.hillNoWin[d[0]]; });
      g.hillDropX = DX.filter(function (d) { return back.indexOf(d) < 0; }); g.hillFind = { R: HL_RMAX }; return;
    }
    if (!r) {
      g.hillPoss = ""; g.hillPossT = 0;
      if (g.know.hill && !(g.hillNoRoomT > g.tick)) { g.hillNoRoomT = g.tick + 60000; feed(g, "there is no room for the hill in the valley. not yet", "#c8d0dc", "hillroom"); }
    }
  }
}
/* hlHold: columns a .. b over the window found for the hill (g.hillRoom). no other great work is plotted on it
   (wonders.ts wPlotIn) while the hill waits for its walk check, its idea, its planner and a window with room for rises
   (HL_RWAIT): a valley grown full has few stretches the hill fits, and a pyramid planned on the one it found, while it
   was being walked, left it nowhere */
function hlHold(g: Game, a: number, b: number) {
  var P = g.hillRoom;
  if (!P || g.hill) return false;
  return b >= P.x0 - 1 && a <= P.x0 + P.W;
}
/* is a search wanted: the hill not planned, rubble enough, and a heap to plan it by */
function hlWantRoom(g: Game) {
  return !g.hill && g.rubbleX != null && !!g.know.dig && !!g.know.mine && g.rubble >= 24 && !hlGoneLately(g);
}
function hlGoneLately(g: Game) { return g.hillGone != null && g.tick - g.hillGone < HL_GONE; }

/* the cells of stage s, as they would be planned now (what is already as wanted left out), in their order: {i, v, a,
   ph, part, x, y, ru, rd, rx, clear}. stage 1 is the step; 2 the crown; 2 + K rise K */
function hlStageCells(g: Game, P, s: number) {
  return s === 1 ? hlStep1(g, P) : hlRiseCells(g, P, s);
}
function hlAdd(g: Game, P, E, c: number, y: number, v: number, part: string, a: number, ph) {
  var x = hlX(P, c), e: any = { i: y * g.gw + x, v: v, a: v === MAT.TURF ? 6 : (a || 0), ph: ph, part: part, x: x, y: y };
  E.push(e);
  return e;
}
/* drop what is as wanted already, and sort into the order it goes in */
function hlKeep(g: Game, E) {
  E = E.filter(function (e) { return e.v === MAT.EMPTY ? g.m[e.i] !== MAT.EMPTY : g.m[e.i] !== e.v; });
  E.sort(function (a, b) { return a.ph - b.ph; });
  return E;
}
/* stage 1, the step: from Z_1 down to each column's ground. the gate through it, a door at each end; the hall; the
   gate's roof; a tread of turf with a stone cap at the back, and a pad of stone for the crown; core under it all;
   ladder 1 up the front. a row at a time from the bottom, each cell (rungs and doors too) with its row */
function hlStep1(g: Game, P) {
  var E = [], u, c, y, Y1 = P.Y1, Zs = Y1 - 12, base = -1, k, crown = hlTop(P) > 1;
  for (u = 0; u < 20; u++) base = Math.max(base, hlG(P, 3 + u));
  for (u = 0; u < 20; u++) {
    c = 3 + u;
    var G = hlG(P, c);
    for (y = Zs; y < G; y++) {
      var ph = 10 + 2 * (base - y), hall = u >= 1 && u <= 9 && y >= Zs + 2 && y <= Y1 - 1;
      if (y >= Y1 - 9 && y <= Y1 - 1 && !hall) {
        if (u === 0 || u === 19) hlAdd(g, P, E, c, y, MAT.DOOR, "gatedoor", Math.min(9, y - (Y1 - 9) + 1), ph);
        else hlAdd(g, P, E, c, y, MAT.EMPTY, "gate", 0, 0);
      }
      else if (hall) hlAdd(g, P, E, c, y, MAT.EMPTY, "hall", 0, 0);
      else if (y === Zs) {
        var pad = crown && u >= HL_SET && u < 19;
        hlAdd(g, P, E, c, y, u === 19 || pad ? MAT.STONE : MAT.TURF, u === 19 ? "cap" : pad ? "pad" : "tread", 0, ph);
      }
      else if (u <= 9 && y === Zs + 1) hlAdd(g, P, E, c, y, MAT.STONE, u === 0 ? "lintel" : "ceiling", 0, ph);
      else hlAdd(g, P, E, c, y, MAT.STONE, y >= Y1 - 11 && y <= Y1 - 10 ? "gateroof" : "core", 0, ph);
    }
  }
  /* the back steps out of the back door, where the ground falls away behind it (bottom first, with the core) */
  hlStairCells(g, P, 23, E, function (y) { return 10 + 2 * (base - y); });
  var have = {};
  E.forEach(function (e) { have[e.i] = 1; });
  /* (what wPlot found to clear over the window: a bush, a drift of sand) */
  (P.cl || []).forEach(function (q) {
    var i = q[1] * g.gw + q[0];
    if (have[i]) return;
    E.push({ i: i, v: MAT.EMPTY, a: 0, ph: q[1] < Y1 - 9 ? 10 + 2 * (base - q[1]) : 0, part: "clear", x: q[0], y: q[1], clear: true });
  });
  /* ladder 1, three columns of it, each rung with its row: whoever builds the step climbs what they built. (aux: the
     column's place in the ladder, x - its left column) */
  /* (its foot on stone, a row at a time at most from the gate's floor down to it, and from it out to the ground in
     front: the middle column, the one climbed, lowest of all within two columns of it, so whoever is about to get on
     it from anywhere near is never standing lower than its bottom rung. a column filled out in front only where that
     is air or loose stuff nobody has marked) */
  var xl = Math.min(hlX(P, 0), hlX(P, 2)), S = [], fy;
  S[2] = Math.min(hlG(P, 2), Y1 + 1);
  S[1] = Math.min(hlG(P, 1), S[2] + 1, hlG(P, 0) + 1);
  S[0] = Math.min(hlG(P, 0), S[1]);
  var xo = hlX(P, -1), Go = hlGround(g, xo), so = Go;
  if (Go > S[1] && Go - S[1] <= 4) {
    so = S[1];
    for (fy = so; fy < Go && so < Go; fy++) { var ci = fy * g.gw + xo; if ((g.m[ci] !== MAT.EMPTY && !B_DIG[g.m[ci]]) || (g.bmark && g.bmark[ci]) || hlInBox(g, xo, fy)) so = Go; }
    for (fy = so; fy < Go; fy++) hlAdd(g, P, E, -1, fy, MAT.STONE, "lfoot", 0, 10 + 2 * (base - fy));
  }
  for (k = 0; k < 3; k++) {
    for (y = S[k]; y < hlG(P, k); y++) hlAdd(g, P, E, k, y, MAT.STONE, "lfoot", 0, 10 + 2 * (base - y));
    for (y = Zs; y <= S[k] - 1; y++) hlAdd(g, P, E, k, y, MAT.LADDER, "ladder", hlX(P, k) - xl, 10 + 2 * (base - y));
  }
  E.forEach(function (e) { if (e.part === "tread") e.ru = 2; });
  return hlKeep(g, E);
}
/* stage s >= 2: the crown's shape on top (a tread and a cap, a turf cliff at the back, a doorway, a cell under a stone
   ceiling, its ladder on the level under it), and, for a rise (s > 2), every level under it pushed three columns
   further back: a stone bed, a turf ledge and a stone lip, a turf face on a stone sill; the step's gate carried on out
   under it to a new back door, the old one cleared only once the new one is in. built level by level, each from the
   bottom, by somebody on the level above leaning over (rd, rx) */
function hlRiseCells(g: Game, P, s: number) {
  var E = [], Zs = hlZ(P, s), Zp = hlZ(P, s - 1), u, y, c, k, lc = 14, e;
  for (u = 0; u < 5; u++) {
    c = 17 + u;
    for (y = Zs; y < Zp; y++) {
      if (y === Zs) hlAdd(g, P, E, c, y, u === 4 ? MAT.STONE : MAT.TURF, u === 4 ? "cap" : "tread", 0, null);
      else if (u === 4) hlAdd(g, P, E, c, y, MAT.TURF, "cliff", 0, null);
      else if (u === 0) { if (y >= Zs + 2) hlAdd(g, P, E, c, y, MAT.EMPTY, "door", 0, 0); else hlAdd(g, P, E, c, y, MAT.STONE, "lintel", 0, null); }
      else if (y === Zs + 1) hlAdd(g, P, E, c, y, MAT.STONE, "ceiling", 0, null);
      else hlAdd(g, P, E, c, y, MAT.EMPTY, "room", 0, 0);
    }
  }
  if (s > 2) {
    var K = s - 2, lv, uu, Y1 = P.Y1;
    for (lv = 0; lv <= K; lv++) {
      var E1 = hlExt(K, lv);
      for (uu = lv === 0 ? 19 : 18; uu <= E1; uu++) {
        var cc = 3 + uu, yT = hlZ(P, lv + 1), yB = lv === 0 ? hlGx(g, P, cc) - 1 : hlZ(P, lv) - 1, bot = lv === 0 ? Y1 + 8 : yB;
        for (y = yT; y <= yB; y++) {
          var v, part, a = 0;
          if (y === yT && !(lv > 0 && uu === 18)) { v = uu === E1 ? MAT.STONE : uu >= E1 - 2 ? MAT.TURF : MAT.STONE; part = uu === E1 ? "lcap" : uu >= E1 - 2 ? "ledge" : "bed"; }
          else if (lv === 0) {
            if (y <= Y1 - 10) { v = MAT.STONE; part = "gateroof"; }
            else if (y <= Y1 - 1) { if (uu === E1) { v = MAT.DOOR; part = "gatedoor"; a = Math.min(9, y - (Y1 - 9) + 1); } else { v = MAT.EMPTY; part = "gate"; } }
            else { v = MAT.STONE; part = "core"; }
          }
          else if (uu === 18) { if (y === yT) continue; v = MAT.STONE; part = "backfill"; }
          else if (uu === E1) { v = y === yB ? MAT.STONE : MAT.TURF; part = y === yB ? "lsill" : "lface"; }
          else { v = MAT.STONE; part = "band"; }
          /* (the old back door's cells are cleared at 1.6, after the new one is in: the gate's back is never open) */
          var ph = v === MAT.EMPTY ? (lv === 0 && part === "gate" && uu === hlExt(K - 1, 0) ? 1.6 : 0) : 0.5 + 1.2 * lv + 0.05 * Math.min(20, Math.max(0, bot - y));
          e = hlAdd(g, P, E, cc, y, v, part, a, ph);
          e.rd = 13; e.lv = lv;
          if (lv >= 1 && v !== MAT.EMPTY) e.rx = 7;
          if (lv === 0 && part === "ledge") e.ru = 2;
          if (v === MAT.EMPTY) e.clear = true;
        }
      }
    }
  }
  /* the back steps out of the new back door, where the ground falls away behind it: in with the level under it */
  if (s > 2) {
    var n0 = E.length;
    hlStairCells(g, P, hlMouth({ rise: s - 2 }), E, function (y, G) { return 0.5 + 0.05 * Math.min(20, Math.max(0, G - 1 - y)); });
    for (k = n0; k < E.length; k++) { E[k].rd = 13; E[k].lv = 0; }
  }
  /* its ladder goes up a row at a time with the storey, so whoever builds it climbs what they built */
  var xl = Math.min(hlX(P, lc), hlX(P, lc + 2));
  for (k = 0; k < 3; k++) for (y = Zs; y < Zp; y++) hlAdd(g, P, E, lc + k, y, MAT.LADDER, "ladder", hlX(P, lc + k) - xl, null);
  /* the storey's own cells, and its rungs, a row at a time from its bottom (10 + 2r) */
  var lo = -1;
  E.forEach(function (q) { if (q.ph == null) lo = Math.max(lo, q.y); });
  E.forEach(function (q) { if (q.ph == null) q.ph = 10 + 2 * (lo + 1 - q.y); });
  return hlKeep(g, E);
}
/* is anything somebody else's at (x, y): a site box, not the hill's own */
function hlInBox(g: Game, x: number, y: number) {
  for (var k = 0; k < g.sites.length; k++) { var s = g.sites[k]; if (!s.hill && x >= s.x0 && x <= s.x1 && y >= s.y0 && y <= s.y1) return true; }
  return false;
}
/* hlFitUp: room for the crown, before it is planned: its columns and its ladder's clear air over the tread (nothing a
   spade or an axe would have to clear), nothing wet or hot, nothing woody, nobody else's. a flower come up on the
   tread (or a plant, a seed) is picked: that is no reason not to */
function hlFitUp(g: Game, P) {
  var Z2 = hlZ(P, 2), c, x, y, G, ok = true, clear = [], prev = wShareOpen(g), k;
  try {
    for (c = 14; c <= 21 && ok; c++) {
      x = hlX(P, c); G = hlGround(g, x);
      if (G < 0 || G <= Z2 - 20) { ok = false; break; }
      if (!wClearCol(g, W_GSHARE, x, Z2 - 20, G, clear) || wHazardCol(g, W_GSHARE, x, Z2 - 20, G - 1)) ok = false;
      for (y = Z2 - 20; y < G && ok; y++) if (WOODY[g.m[y * g.gw + x]] || hlInBox(g, x, y)) ok = false;
    }
  } finally { W_GSHARE = prev; }
  for (k = 0; k < clear.length && ok; k++) if (!HL_PICK[g.m[clear[k][1] * g.gw + clear[k][0]]]) ok = false;
  if (ok) for (k = 0; k < clear.length; k++) heatVanish(g, clear[k][1] * g.gw + clear[k][0]);
  return ok;
}
/* what is picked off the hill where a storey is to go: a flower, a plant, a seed */
var HL_PICK = new Uint8Array(NMAT); HL_PICK[MAT.FLOWER] = HL_PICK[MAT.PLANT] = HL_PICK[MAT.SEED] = HL_PICK[MAT.PIP] = 1;
for (var leaf of MEADOW) HL_PICK[leaf] = 1;
/* hlRiseOk: rise K (the next): within its bounds, nothing but air where the storey goes and over it, nothing in the way
   of the levels' new columns but loose stuff (which the rise's own cells dig out), room on the ground behind for the
   step's new columns, the mouth and the foot. why (H.riseNo): what stopped it. flowers, plants and seeds stood in the
   way are picked, and it is asked again once */
function hlRiseOk(g: Game, P) {
  var r = hlRiseOk1(g, P);
  if (r || !/^full/.test(P.riseNo || "")) return r;
  var n = 0, x0 = Math.min(hlX(P, 0), hlX(P, P.W + 3)), x1 = Math.max(hlX(P, 0), hlX(P, P.W + 3)), x, y, i;
  for (y = Math.max(1, hlZ(P, hlTop(P)) - 8); y < P.Y1; y++) for (x = x0; x <= x1; x++) {
    i = y * g.gw + x;
    if (HL_PICK[g.m[i]]) { heatVanish(g, i); n++; }
  }
  return n ? hlRiseOk1(g, P) : false;
}
function hlRiseOk1(g: Game, P) {
  var K = (P.rise || 0) + 1, s = 2 + K, Zs = hlZ(P, s), Zp = hlZ(P, s - 1), c, y, u, j, m;
  function no(why: string) { P.riseNo = why; return false; }
  if (K > Math.min(HL_MAXRISE, 3 + Math.floor((g.rubble || 0) / 400))) return no("bound");
  if (K > (P.R || 0)) return no("room");
  if (Zs < HL_CAP) return no("cap");
  for (c = 14; c < 22; c++) for (y = Zs - 3; y < Zp; y++) { m = g.m[y * g.gw + hlX(P, c)]; if (m !== MAT.EMPTY) return no((WOODY[m] ? "woody" : "full") + "@" + (c - 17) + "," + (P.Y1 - y)); }
  for (j = 1; j <= K; j++) for (u = j === K ? 19 : hlExt(K - 1, j) + 1; u <= hlExt(K, j); u++) for (y = hlZ(P, j + 1); y < hlZ(P, j); y++) {
    var x = hlX(P, 3 + u);
    m = g.m[y * g.gw + x];
    if (m === MAT.EMPTY || (B_DIG[m] && !hlInBox(g, x, y))) continue;
    return no("level" + j + "@" + u + "," + (P.Y1 - y));
  }
  var e0 = hlExt(K, 0);
  for (u = hlExt(K - 1, 0) + 1; u <= e0 + 3; u++) {
    c = 3 + u;
    var xc = hlX(P, c), G = hlGx(g, P, c);
    for (var k = 0; k < g.sites.length; k++) { var q = g.sites[k]; if (!q.hill && xc >= q.x0 - 1 && xc <= q.x1 + 1 && G >= q.y0 - 4 && G <= q.y1 + 4) return no("site@" + u); }
    for (y = Zs - 3; y < G; y++) if (WOODY[g.m[y * g.gw + xc]]) return no("woody@" + u);
    if (u <= e0) {
      if (G < P.Y1) return no("gate@" + u);
      if (G > P.Y1 + 8) return no("deep@" + u);
      for (y = hlZ(P, 1); y < P.Y1; y++) if (g.m[y * g.gw + xc] !== MAT.EMPTY) return no("full0@" + u);
    }
    /* (deeper than 3, on a window found over the whole valley: the back steps down out of it, as hlFit took it on, and the
       rise's own cells put them in. hlStairCells) */
    else if (u === e0 + 1) { if (G < P.Y1 || (G > P.Y1 + 3 && !(P.wide && hlStair(P.Y1, function (cc: number) { return hlGx(g, P, cc); }, c, P.W)))) return no("mouth"); }
    else if (G < P.Y1 - 3) return no("foot");
  }
  return true;
}

/* -------------------------------------------------------------------
   THE HEAP (3.1)
   ------------------------------------------------------------------- */
/* a stone let go by a miner with a full pocket (mines.ts mMine): rubble. the first one looks for a spot for the heap;
   one let go when the hill could be thought of puts it into the miner's head */
function hlRubble(g: Game, s: Site, p: Peasant) {
  g.rubble = (g.rubble || 0) + 1; g.rubbleIn = (g.rubbleIn || 0) + 1;
  if (!g.know.hill && !g.hillMind && hlReady(g)) hlMind(g, p);
  if (g.rubbleX == null) {
    var hd = s.kind === "tunnel" ? bSite(g, s.of) || s : s;
    if (hlHeapAt(g, hd, p)) g.rubbleHead = hd.id;
  }
}
/* the hill put into p's head (g.hillMind): not p.wspark, which a great work's spark keeps, and not in the rotation of
   ideas (ideas.ts iEureka): it comes to them the next time they are bright, gap or no gap since the last idea */
function hlMind(g: Game, p: Peasant) {
  if (!p) return;
  g.hillMind = p.id;   /* (on their minds: the readout, game.ts) */
}
/* (ideas.ts iEureka, before anything) the one it was put into, bright now, and the hill still possible: they think of it.
   no die, no turn of the village's: the next idea comes when it would have */
function hlEureka(g: Game, p: Peasant) {
  if (p.id !== g.hillMind || g.know.hill) return false;
  if (!hlReady(g)) { delete g.hillMind; return false; }
  var I = wIdea("hill");
  delete g.hillMind;
  g.know.hill = p.name;
  p.bulb = I_BULB;
  pSay(g, p, "idea_hill", true);
  feed(g, p.name + " invented " + I.name, "#ffe08a", null, p);
  banner(g, I.title, pTitle(p.short) + "'s idea: " + I.sub);
  wTale(g, "idea", p, I.name);
  g.fx.idea++;
  return true;
}
/* can a peasant walk from (x0, y0) (or a row or three off it) to within a column and three rows of (x1, y1) */
/* (aimed at it: a search that goes towards it first, and so is over sooner, the way there being there) */
function hlNav(g: Game, x0: number, y0: number, x1: number, y1: number) {
  for (var d = 1; d <= 3 && !navStand(g, x0, y0); d++) { if (navStand(g, x0, y0 - d)) { y0 -= d; break; } if (navStand(g, x0, y0 + d)) { y0 += d; break; } }
  if (!navStand(g, x0, y0)) return false;
  return !!navFind(g, x0, y0, function (x, y) { return Math.abs(x - x1) <= 1 && Math.abs(y - y1) <= 3; }, x1, y1, 300000);
}
/* and p, from where they stand, there and back (asked of a spot once per 3,000 ticks, a refusal) */
function hlHeapReach(g: Game, p: Peasant, x: number, y: number) {
  if (!p) return true;
  if (g.rubbleBad && g.rubbleBad[x] > g.tick) return false;
  var st = navHere(g, p);
  if (!st) return true;
  if (hlNav(g, st.x, st.y, x, y) && hlNav(g, x, y, st.x, st.y)) return true;
  (g.rubbleBad || (g.rubbleBad = {}))[x] = g.tick + 3000;
  return false;
}
/* the heap's spot, by the head of mine hd (its shaft head): 9 to 36 columns out from the shaft, downhill first, five
   columns of the mine's own floor (mSpoilAt) for the haulers to stand on and the mound to start from, somewhere to
   stand, and a way there and back for p. the mound runs out as far as the floor goes on, to 25. refused: columns a
   heap was lately moved off. true if one was found (then it is g.rubbleX, and the old mound, if any, is lifted) */
/* a map of column (or window) to the tick it is let be until: what has run out dropped, so it does not grow for ever */
function hlPrune(o, t: number) { if (o) for (var k in o) if (!(o[k] > t)) delete o[k]; }
function hlHeapSpot(g: Game, hd: Site, p: Peasant, test?) {
  hlPrune(g.rubbleNo, g.tick); hlPrune(g.rubbleBad, g.tick);
  var cx = hd.col != null ? hd.col : Math.round(hd.cx), dn = mGround(g, cx - 9) >= mGround(g, cx + 9) ? -1 : 1, d, k, jj, L;
  for (d = 9; d <= 36; d++) for (k = 0; k < 2; k++) {
    var sg = k ? -dn : dn, x = cx + sg * d;
    if (g.rubbleNo && g.rubbleNo[x] > g.tick) continue;
    var G = mSpoilAt(g, hd, x), ok = G > 0;
    for (jj = -1; jj <= 3 && ok; jj++) if (!(mSpoilAt(g, hd, x + sg * jj) > 0)) ok = false;
    if (!ok || !navStand(g, x, G - 1)) continue;
    if (test ? !test(x, G - 1) : !hlHeapReach(g, p, x, G - 1)) continue;
    for (L = 3; L < HL_PILEL && mSpoilAt(g, hd, x + sg * (L + 1)) > 0; L++);
    hlPileClear(g);
    g.rubbleX = x; g.rubbleY = G - 1; g.rubbleL = L; g.rubbleDir = sg; g.rubbleReachT = g.tick + 6000;
    return true;
  }
  return false;
}
/* (the first heap's spot, looked for over the strokes of the miners' picks: three spots walked to a stroke, at most,
   taking up where the last stroke left off, g.rubbleSeek) */
function hlHeapAt(g: Game, hd: Site, p: Peasant) {
  var from = g.rubbleSeek || 0, idx = 0, n = 0, more = false;
  var ok = hlHeapSpot(g, hd, p, function (x: number, y: number) {
    if (idx++ < from) return false;
    if (n >= 3) { more = true; return false; }
    n++;
    return hlHeapReach(g, p, x, y);
  });
  if (ok) delete g.rubbleSeek; else g.rubbleSeek = more ? from + n : 0;
  return ok;
}
/* three hauls in a row that never got there: the heap moves. the old spot and its run-out are refused 30,000 ticks,
   and a new spot is taken only if the third hauler p can walk to it (up to 8 tried) */
function hlHeapMove(g: Game, hd: Site, p: Peasant) {
  var L0 = g.rubbleL || 3, x0 = g.rubbleX, c, tries = 0;
  if (!g.rubbleNo) g.rubbleNo = {};
  for (c = x0 - L0 - 1; c <= x0 + L0 + 1; c++) g.rubbleNo[c] = g.tick + 30000;
  var st = navHere(g, p);
  return hlHeapSpot(g, hd, p, function (x: number, y: number) {
    if (++tries > 8) return false;
    var ok = !!st && !!navFind(g, st.x, st.y, function (X, Y) { return Math.abs(X - x) <= 1 && Math.abs(Y - y) <= 3; }, null, null, 200000);
    if (!ok) g.rubbleNo[x] = g.tick + 30000;
    return ok;
  });
}
/* where the furnace would go if it were planned now (mines.ts mPlanFurnace's first plot, whoever could get to it): the
   columns from its back to the place to stand at its mouth. null with a furnace already, or no mine */
function hlFurnaceAt(g: Game) {
  if (mSites(g, "furnace").length) return null;
  var m = mSites(g, "mine")[0], d, sd, r;
  if (!m) return null;
  for (d = m.x1 - m.col + 12; d <= m.x1 - m.col + 72; d++) for (sd = -1; sd <= 1; sd += 2) {
    r = mFurnacePlot(g, sd > 0 ? m.col + d : m.col - d - 4, -sd, m.ref);
    if (r) return [r.x0 - 4, r.x0 + 8];
  }
  return null;
}
/* the heap's run (and a column either side) over columns a .. b */
function hlHeapOver(x: number, sg: number, L: number, a: number, b: number) { return Math.max(x - sg, x + sg * L) + 1 >= a && Math.min(x - sg, x + sg * L) - 1 <= b; }
/* (hlPileSync, the mound about to be laid where none is) the heap is not where the furnace will want to go: moved along
   the mine's floor off it, if there is anywhere else (the old spot refused 30,000 ticks) */
function hlFurnaceRoom(g: Game) {
  var F = hlFurnaceAt(g);
  if (!F || !hlHeapOver(g.rubbleX, g.rubbleDir || 1, g.rubbleL || 3, F[0], F[1])) return;
  var hd = bSite(g, g.rubbleHead) || mSites(g, "mine")[0];
  if (!hd) return;
  if (!g.rubbleNo) g.rubbleNo = {};
  for (var c = F[0]; c <= F[1]; c++) g.rubbleNo[c] = g.tick + 30000;
  var cx = hd.col != null ? hd.col : Math.round(hd.cx);
  hlHeapSpot(g, hd, null, function (x: number) { return !hlHeapOver(x, x < cx ? -1 : 1, HL_PILEL, F[0], F[1]); });   /* (nowhere else: where it was) */
}
/* Recount the loose stone inside the mine's heap. A grain may have fallen since
   the last count. Moving within the site changes its position but costs no stock.
   The balance above the visible pile is the mine's undrawn reserve. */
function hlReadPile(g: Game, site: Site) {
  var before = g.rubblePile ? g.rubblePile.length : 0, pile: number[] = [];
  for (var y = Math.min(site.y1, g.gh - 1); y >= Math.max(0, site.y0); y--) {
    for (var x = Math.max(0, site.x0); x <= Math.min(site.x1, g.gw - 1); x++) {
      var i = y * g.gw + x;
      if (g.m[i] === MAT.RUBBLE) pile.push(i);
    }
  }
  g.rubble = Math.max(0, (g.rubble || 0) + pile.length - before);
  g.rubblePile = pile;
}
/* the mound lifted: its stones go out of the world, not out of the count (a heap moved, a heap at a new spot) */
function hlPileClear(g: Game) {
  var hs = g.rubbleSite != null ? bSite(g, g.rubbleSite) : null;
  if (hs) hlReadPile(g, hs);
  var P = g.rubblePile;
  if (P) for (var i of P) if (g.m[i] === MAT.RUBBLE) heatVanish(g, i);
  if (P) g.rubblePile = [];
  if (hs) bRemove(g, g.sites.indexOf(hs));
  delete g.rubbleSite;
}
/* the mound, real stone: min(150, g.rubble) cells of it in g.rubblePile, level 0 on each column's own ground beside the
   haulers' spot, level k (to 11) narrower by k each end, a cell only over a cell of the mound. laid bottom up into
   empty cells that are nobody's and nobody stands in, with a hashed shade; taken top down. a cell of it that is not
   stone any more is a stone gone from the count, and stone that turns up on top of it is one more. (the heap's own
   site, made the first time after the idea, keeps everybody's plotting off it.) before the idea: nothing */
function hlPileSync(g: Game) {
  if (!g.know.hill || g.rubbleX == null) return;
  if ((g.rubbleSite == null || !bSite(g, g.rubbleSite)) && !(g.rubblePile && g.rubblePile.length)) hlFurnaceRoom(g);
  var gw = g.gw, x = g.rubbleX, sg = g.rubbleDir || 1, L = g.rubbleL || 3, G = g.rubbleY + 1, j, lv, y, i;
  var hs = g.rubbleSite != null ? bSite(g, g.rubbleSite) : null;
  if (!hs) {
    /* (down to the ground under the far end of the run, where that is lower: nobody's to dig out from under it) */
    var Gl = G;
    for (j = 0; j <= L; j++) {
      y = mGroundNear(g, x + sg * j, false, G - 1);
      Gl = Math.max(Gl, Math.min(y + 1, g.gh - 1));
    }
    hs = bNew(g, "rubble", null, [], [Math.min(x - sg, x + sg * L), G - (HL_PILELV + 2), Math.max(x - sg, x + sg * L), Gl], { done: true });
    g.rubbleSite = hs.id;
  }
  hlReadPile(g, hs);
  var P = g.rubblePile, on = new Set(P);
  var want = Math.min(HL_PILE, g.rubble);
  while (P.length > want) { i = P.pop(); on.delete(i); heatVanish(g, i); }
  for (lv = 0; lv < HL_PILELV && P.length < want; lv++) for (j = 2 + lv; j <= L - lv && P.length < want; j++) {
    var xx = x + sg * j, h = 0;
    y = mGroundNear(g, xx, false, G - 1);
    if (y < 2 || y - 1 < hs.y0 || y - 1 > hs.y1) continue;
    while (on.has((y + h) * gw + xx)) h++;   /* (the mound's height in that column) */
    if (h !== lv) continue;
    i = (y - 1) * gw + xx;
    if (g.m[i] !== MAT.EMPTY || (g.bmark && g.bmark[i])) continue;
    if (g.peasants.some(function (q) { return !q.dead && Math.abs(q.x - xx - 0.5) < 1 && Math.abs(q.y - (y - 1)) < 9; })) continue;
    g.m[i] = MAT.RUBBLE; g.vy[i] = 0; g.aux[i] = 0; g.sh[i] = Math.imul(i, 0x9E3779B1) >>> 24; g.T[i] = HEAT_T0[MAT.RUBBLE]; g.lat[i] = 0;
    heatAccept(g, i);
    P.push(i); on.add(i);
  }
}

/* -------------------------------------------------------------------
   THE IDEA (3.1)
   ------------------------------------------------------------------- */
/* could the hill be planned: digging and mining known, no hill standing (and none gone lately), a heap of 24, a window
   for it (looked for over the build ticks, hlFindStep), and that window passes the walk check from the peasant nearest
   it (3,000 ticks after a pass, 30,000 after a refusal; walked over the build ticks too, hlWalkStep: until it is
   done, the last answer stands). rolls nothing */
function hlReady(g: Game) {
  if (!hlWantRoom(g) || !g.hillRoom) return false;
  if (!(g.tick < g.hillPossT) && !g.hillWalk) {
    var P = g.hillRoom, p = hlNearest(g, hlX(P, 6), function (q) { return !q.sleep && !q.wade && q.state === "walk" && !!navHere(g, q); });
    if (p) g.hillWalk = { P: P, pid: p.id, plan: false, i: 0, n: 0, m: 0, all: 0, seen: {}, why: "" };
  }
  return g.hillPoss === "ok";
}
/* THE WALK CHECK (hlWalkCk), a search a build tick: p can walk to within 3 of ladder 1's foot; the foot and the heap
   reach each other; 3 living peasants reach the heap from where they stand, and half of them the foot. a window that
   fails is refused 30,000 ticks, with its neighbours, and (once the hill is thought of) the valley hears why. its
   answer: "ok", "unwalked" or "heapfar", in W.why */
function hlWalkStep(g: Game) {
  var W = g.hillWalk, P = W.P, hx = hlX(P, -2), hy = hlGround(g, hx) - 1, rx = g.rubbleX, ry = g.rubbleY, p, st, k, q;
  /* (and where the builders of the first stage stand: on the ground at ladder 1's foot, its middle column. hlStep1) */
  var fx = hlX(P, 1), fy = Math.min(hlG(P, 1), P.Y1 + 1) - 1;
  if (rx == null) { delete g.hillWalk; return; }
  if (W.i === 0) {
    p = null;
    for (k = 0; k < g.peasants.length; k++) if (g.peasants[k].id === W.pid && !g.peasants[k].dead) p = g.peasants[k];
    st = p && navHere(g, p);
    /* (gone, or nowhere to stand just now, in the air or the water: no answer, and asked again soon, not a refusal) */
    if (!st) {
      delete g.hillWalk;
      if (W.plan) g.hillPlanT = g.tick + 600; else g.hillPossT = g.tick + 600;
      return;
    }
    if (!navFind(g, st.x, st.y, function (x, y) { return Math.abs(x - hx) <= 3 && Math.abs(y - hy) <= 3; }, hx, hy, 400000) || !hlNav(g, st.x, st.y, fx, fy)) W.why = "unwalked";
  }
  else if (W.i === 1) { if (!hlNav(g, hx, hy, rx, ry) || !hlNav(g, fx, fy, rx, ry)) W.why = "heapfar"; }
  else if (W.i === 2) { if (!hlNav(g, rx, ry, hx, hy) || !hlNav(g, rx, ry, fx, fy)) W.why = "heapfar"; }
  else {
    /* (each of them in turn, a search a tick: to the heap, then to the foot. none for any of them standing where another
       already looked from) */
    k = (W.i - 3) >> 1;
    var two = (W.i - 3) & 1;
    if (k >= g.peasants.length) { if (!(W.n >= 3 && W.m * 2 >= W.all)) W.why = "heapfar"; else W.why = "ok"; }
    else if (!(q = g.peasants[k]).dead) {
      st = navHere(g, q);
      var key = st ? st.x + "," + st.y : "", r = st ? W.seen[key] || (W.seen[key] = [null, null]) : null;
      if (!two) {
        W.all++;
        if (r && r[0] == null) r[0] = hlNav(g, st.x, st.y, rx, ry);
        if (r && r[0]) W.n++;
      }
      else {
        if (r && r[1] == null) r[1] = hlNav(g, st.x, st.y, hx, hy) && hlNav(g, st.x, st.y, fx, fy);
        if (r && r[1]) W.m++;
      }
    }
  }
  W.i++;
  if (!W.why) return;
  delete g.hillWalk;
  if (W.why !== "ok") {
    (g.hillNoWin || (g.hillNoWin = {}))[P.x0] = g.tick + 30000;
    if (g.hillRoom && g.hillRoom.x0 === P.x0) { g.hillRoom = null; g.hillRoomT = g.tick; }
    if (g.know.hill && !(g.hillNoRoomT > g.tick)) g.hillNoRoomT = g.tick + 60000, feed(g, W.why === "unwalked" ? "nobody can get to where the hill would go. not yet" : "the heap is too hard to get to from where the hill would go. not yet",
                          "#c8d0dc", "hillwalk");
  }
  if (W.plan) { g.hillPlanT = W.why === "ok" ? 0 : g.tick + 600; g.hillPlanOk = W.why === "ok" ? W.pid : 0; }
  else { g.hillPoss = W.why; g.hillPossT = g.tick + (W.why === "ok" ? 3000 : 30000); }
}

/* -------------------------------------------------------------------
   THE HILL, STAGE BY STAGE (3.5, 3.6)
   ------------------------------------------------------------------- */
function hlWhole(g: Game) { return g.hill ? bSite(g, g.hill.id) : null; }
/* the hill's sites still to do: stages, scrapes, and the hill itself while it is being mended */
function hlOpen(g: Game) {
  var out = [], k, s;
  for (k = 0; k < g.sites.length; k++) { s = g.sites[k]; if (s.hill && !s.scrape && !s.store && !(s.whole && s.done)) out.push(s); }
  for (k = 0; k < g.sites.length; k++) { s = g.sites[k]; if (s.store && !s.done) out.push(s); }   /* (a stone store filling: last) */
  return out;
}
function hlScrapeOn(g: Game) { for (var k = 0; k < g.sites.length; k++) if (g.sites[k].scrape) return g.sites[k]; return null; }
/* sand and stone the hill is short of: what its stages and its mending want, less what it has */
function hlShort(g: Game) {
  if (!g.hill) return 0;
  var n = 0, S = hlOpen(g);
  for (var k = 0; k < S.length; k++) n += Math.max(0, bNeed(g, S[k], "sand"));
  return n - g.hill.sand;
}
/* (asked at every pick: worked out once a tick. a load starts it afresh: save.ts SAVE_GEN) */
var HL_SWC = { g: null, t: -1, gen: -1, v: 0 };
function hlStoneWant(g: Game) {
  if (HL_SWC.g === g && HL_SWC.t === g.tick && HL_SWC.gen === SAVE_GEN) return HL_SWC.v;
  var v = hlStoneWant1(g);
  HL_SWC.g = g; HL_SWC.t = g.tick; HL_SWC.gen = SAVE_GEN; HL_SWC.v = v;
  return v;
}
function hlStoneWant1(g: Game) {
  var n = 0, S = hlOpen(g);
  for (var k = 0; k < S.length; k++) n += Math.max(0, bNeed(g, S[k], "stone"));
  return n - g.hill.stone;
}
/* the rungs and doors still to go in on the hill's own plan: the next stage waits for them */
function hlLateLeft(g: Game) {
  var W = hlWhole(g), n = 0;
  if (W) for (var k = 0; k < W.plan.length; k++) { var e = W.plan[k]; if ((e.v === MAT.LADDER || e.v === MAT.DOOR) && !bOk(g, e) && bFree(g, e)) n++; }   /* (not one stopped up with stone: nobody can put it in) */
  return n;
}
/* none of the hill's missing rungs and doors let be (hlFail) any longer */
function hlLateFree(g: Game, W: Site) {
  for (var k = 0; k < W.plan.length; k++) { var e = W.plan[k]; if ((e.v === MAT.LADDER || e.v === MAT.DOOR) && !bOk(g, e) && bFree(g, e) && e.letBe > g.tick) return false; }
  return true;
}
/* cells handed to a field or a house on the terrace (hlCede): not the hill's to lay */
function hlCeded(g: Game) {
  var CD = {}, k, j;
  for (k = 0; k < g.sites.length; k++) { var c = g.sites[k].ceded; if (c) for (j = 0; j < c.length; j++) CD[c[j].i] = 1; }
  return CD;
}
/* a plan entry for one of the hill's cells: priced on the entry, stone a stone, a sod a grain of sand. rungs and doors
   are wood, as anybody's */
function hlEntry(g: Game, e) {
  var c: PlanCell = bE(g, e.i % g.gw, (e.i / g.gw) | 0, e.v, e.ph, e.a);
  if (e.v === MAT.STONE) { c.res = "stone"; c.cost = 1; }
  else if (e.v === MAT.SAND || e.v === MAT.TURF) { c.res = "sand"; c.cost = 1; }
  c.part = e.part;
  if (e.ru) c.ru = e.ru;
  if (e.rd) c.rd = e.rd;
  if (e.rx) c.rx = e.rx;
  if (e.clear) c.clear = true;
  return c;
}
/* the hill begins: window P, stage 1 planned by p */
function hlBegin(g: Game, P, p: Peasant) {
  g.hill = { x0: P.x0, W: P.W, R: P.R, b: P.b, Y1: P.Y1, gy: P.gy, cl: P.cl, rise: 0, built: 0, top: 0, sand: 0, stone: 0,
             stageT: g.tick, inAt: g.rubbleIn || 0, union: {}, id: 0, stage: 0 };
  if (P.wide) g.hill.wide = true;
  g.hill.top = hlTop(g.hill);
  delete g.hillRoom; delete g.hillFind;
  feed(g, p.name + " is building the hill", "#a8e08a", "hill");
  pSay(g, p, "planHill", true);
  hlPlan(g, 1, p);
}
/* stage s, as a site of its own, planned by p, who joins it with the nearest idle peasant: its cells leave the hill's
   own plan, so building and mending never share one. the first is the hill's own site too: the window's box, which
   keeps everybody else's plotting off it */
function hlPlan(g: Game, s: number, p: Peasant) {
  var H = g.hill, Es = hlStageCells(g, H, s), plan = [], x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1, CD = hlCeded(g), k;
  /* (the stage's whole shape, as first planned, is what goes into the hill's plan when it is done: a stage given up and
     planned again plans only what is still missing) */
  if (!H.union[s]) { var U = H.union[s] = {}; Es.forEach(function (e) { U[e.i] = { i: e.i, v: e.v, a: e.a, ph: e.ph, part: e.part, ru: e.ru, rd: e.rd, rx: e.rx, clear: e.clear }; }); }
  var Un = H.union[s];
  Es.forEach(function (e) {
    if (CD[e.i]) return;
    var c = hlEntry(g, e), ue = Un[e.i];
    /* (a cell nobody could get to, the last time this stage was planned, is let be as it was: hlFail) */
    if (ue && ue.letBe > g.tick) { c.letBe = ue.letBe; c.off = ue.off; }
    if (ue && ue.walkF) c.walkF = ue.walkF;
    plan.push(c);
    x0 = Math.min(x0, e.x); x1 = Math.max(x1, e.x); y0 = Math.min(y0, e.y); y1 = Math.max(y1, e.y);
  });
  var W = hlWhole(g);
  if (!W) {
    var gl = Math.max.apply(null, H.gy);
    W = bNew(g, "hill", p, [], [hlX0(H), hlZ(H, H.top) - 20, hlX0(H) + H.W - 1, gl + 2], { hill: true, whole: true });
    W.done = true; W.stock = {}; H.id = W.id;
    hlBox(g, H, W);
  }
  if (s > 1) { var own = {}; plan.forEach(function (c) { own[c.i] = 1; }); W.plan = W.plan.filter(function (e) { return !own[e.i]; }); }
  if (!plan.length) { x0 = x1 = hlX(H, 17); y0 = y1 = hlZ(H, s); }
  var site = bNew(g, "hill", p, plan, [x0, y0, x1, y1], { hill: true, stage: s });
  site.stock = {}; H.stage = site.id;
  hlProp(g, site);
  bJoin(g, p, site);
  var q = null, bd = 1e9;
  for (k = 0; k < g.peasants.length; k++) { var o = g.peasants[k]; if (!o.dead && !o.task && !o.sleep && o !== p && Math.abs(o.x - site.cx) < bd) { bd = Math.abs(o.x - site.cx); q = o; } }
  if (q) bJoin(g, q, site);
  return site;
}
/* hlProp: a cell of the bottom of stage s with nothing under or about it to stand on (the ground under the rise gone since
   the window was looked at: dug, washed or fallen away) holds up everything after it. stone is planned under it, down to
   whatever is there, before it (nobody else's cells; 12 at most a column). true if any was */
function hlProp(g: Game, s: Site) {
  var gw = g.gw, own = {}, add = [], k, e, i, n;
  for (k = 0; k < s.plan.length; k++) own[s.plan[k].i] = 1;
  for (k = 0; k < s.plan.length; k++) {
    e = s.plan[k];
    /* (the rise's bottom: its core, and its gate's back door, on the ground at the gate's floor or under it. what else is
       up in the air is held up by the rest of the stage) */
    if ((e.part !== "core" && e.part !== "gatedoor" && e.part !== "lfoot") || ((e.i / gw) | 0) < g.hill.Y1 - 1 || bOk(g, e) || bSupported(g, e)) continue;
    var x = e.i % gw, col = [];
    for (i = e.i + gw, n = 0; n < 12 && i < g.m.length && !own[i] && AIRY[g.m[i]] && !(g.bmark && g.bmark[i]) && !hlInBox(g, x, (i / gw) | 0); i += gw, n++) col.push(i);
    if (!col.length || !(i < g.m.length && SOLID[g.m[i]])) continue;   /* (nothing to stand it on within reach: let be) */
    for (n = 0; n < col.length; n++) {
      var c = hlEntry(g, { i: col[n], v: MAT.STONE, a: 0, ph: e.ph - 0.01 * (n + 1), part: "core" });
      c.rd = e.rd || 13; own[col[n]] = 1; add.push(c);
      var U = g.hill && s.stage && g.hill.union[s.stage];   /* (and it is the hill's from then on, mended with the rest) */
      if (U) U[col[n]] = { i: col[n], v: MAT.STONE, a: 0, ph: c.ph, part: "core" };
      s.y1 = Math.max(s.y1, (col[n] / gw) | 0);
    }
  }
  if (!add.length) return false;
  for (k = 0; k < add.length; k++) s.plan.push(add[k]);
  /* (the old foot, if it was there, is not kept clear any more: it is under the rise now) */
  var W = hlWhole(g), at = {};
  for (k = 0; k < add.length; k++) at[add[k].i] = 1;
  if (W) W.plan = W.plan.filter(function (q) { return !(q.foot && at[q.i]); });
  bMark(g, s, 1);
  return true;
}
/* hlStageDone: nothing left on stage s that is not in and could go in (but what was let be) */
function hlStageDone(g: Game, s: Site) {
  for (var k = 0; k < s.plan.length; k++) { var e = s.plan[k]; if (!bOk(g, e) && bFree(g, e) && !(e.letBe > g.tick)) return false; }
  return true;
}
/* a hill site finished (build.ts bFinish, and a stage after every cell laid): a scrape is done with; the hill itself is
   mended (but not while a cell held off is not truly in); a stage's cells, all of them as first planned, go into the
   hill's plan, renumbered by row, and the foot is planned again behind the back door */
function hlDone(g: Game, s: Site, p: Peasant) {
  var H = g.hill, j;
  if (s.scrape) { bMark(g, s, 0); j = g.sites.indexOf(s); if (j >= 0) bRemove(g, j); return; }
  if (s.store) { hlStoreDone(g, s, p); return; }
  if (s.whole) {
    for (var k = 0; k < s.plan.length; k++) {
      var e = s.plan[k];
      if (!(e.off > g.tick) || e.letBe > g.tick) continue;   /* (let be, nobody able to get to it: no reason to wait) */
      var o2 = e.off; e.off = 0; var ok = bOk(g, e); e.off = o2;
      if (!ok) { s.last = g.tick; return; }
    }
    s.done = true; s.last = g.tick; s.nothing = 0; s.helped = {};
    if (s.repair && !s.quiet) feed(g, "the hill is mended", "#a8e08a", "fix" + s.id);
    s.repair = false; s.quiet = false;
    return;
  }
  var W = hlWhole(g);
  if (!H || !W) { j = g.sites.indexOf(s); if (j >= 0) bRemove(g, j); return; }
  var st = s.stock || {};
  H.stone += st.stone || 0; H.sand += st.sand || 0;
  if (st.wood) W.stock.wood = (W.stock.wood || 0) + st.wood;   /* (to the hill's pile, for its rungs and doors) */
  s.stock = {};
  bMark(g, s, 0);
  var U = H.union[s.stage] || {}, CD = hlCeded(g), late = 0, at = {}, lb = {};
  for (k = 0; k < W.plan.length; k++) at[W.plan[k].i] = k;
  /* (a cell the stage let be, nobody able to get to it, is let be on the hill too, as long: or it is never done) */
  for (k = 0; k < s.plan.length; k++) if (s.plan[k].letBe > g.tick) lb[s.plan[k].i] = s.plan[k].letBe;
  Object.keys(U).forEach(function (key) {
    var u = U[key];
    if (u.part === "clear" || CD[u.i]) return;
    var c = hlEntry(g, u);
    if (u.v === MAT.EMPTY) c.clear = true;
    if (lb[u.i]) c.letBe = lb[u.i];
    if ((u.v === MAT.LADDER || u.v === MAT.DOOR) && !bOk(g, c)) { c.late = true; late++; }
    if (at[c.i] != null) W.plan[at[c.i]] = c; else { at[c.i] = W.plan.length; W.plan.push(c); }
  });
  /* (rungs and doors still to come: the hill's site is opened for them, quietly) */
  if (late) { W.done = false; W.repair = true; W.quiet = true; W.last = g.tick; W.helped = {}; }
  j = g.sites.indexOf(s);
  if (j >= 0) bRemove(g, j);
  hlFoot(g);
  var gl = Math.max.apply(null, H.gy);
  W.plan.forEach(function (e) { e.ph = e.v === MAT.EMPTY ? 0 : 10 + 2 * (gl - ((e.i / g.gw) | 0)); });
  bMark(g, W, 1);
  H.built = s.stage; H.stageT = g.tick; H.inAt = g.rubbleIn || 0; H.stage = 0;
  if (s.stage === 1) {
    feed(g, "the village has a hill now", "#a8e08a", "hill");
    achieve(g, "hill");
    if (p) pSay(g, p, "built", true);
  }
  else feed(g, s.stage === 2 ? "the hill has its crown" : "the hill is a storey taller", "#a8e08a", "hill");
}
/* the foot: the three columns from the mouth (where the back door lets out), the air from the gate's top row down to
   the ground, where nobody else's site is. sand that comes down there is dug out (into the hill's sand), and nothing
   else is minded. planned again after every stage: a rise moves the back door */
function hlFoot(g: Game) {
  var H = g.hill, W = hlWhole(g), mo = hlMouth(H), c, x, y, G, k;
  W.plan = W.plan.filter(function (e) { return !e.foot; });
  for (c = mo; c < mo + 3; c++) {
    x = hlX(H, c); G = hlGround(g, x);
    var other = false;
    for (k = 0; k < g.sites.length && !other; k++) { var t = g.sites[k]; if (t !== W && x >= t.x0 && x <= t.x1 && G >= t.y0 - 2 && G <= t.y1 + 2) other = true; }
    if (other) continue;
    for (y = H.Y1 - 9; y < G; y++) if (g.m[y * g.gw + x] === MAT.EMPTY) {
      var e = bE(g, x, y, MAT.EMPTY, 0);
      e.clear = true; e.foot = true; e.part = "foot";
      W.plan.push(e);
    }
  }
}
/* the hill's site is gone (build.ts bRemove): a ruin (bInspect's own rule), or the world cleared. its stages and
   scrapes go with it, and another hill may come 60,000 ticks on */
function hlRuined(g: Game, s: Site) {
  if (!g.hill || g.hill.id !== s.id) return;
  delete g.hill;
  g.hillGone = g.tick;
  /* (a field on its terrace is a field on the ground now: nothing of it is the hill's, nor the next one's) */
  for (var c = 0; c < g.sites.length; c++) if (g.sites[c].ceded || g.sites[c].tread) { g.sites[c].ceded = null; delete g.sites[c].tread; }
  for (var k = g.sites.length - 1; k >= 0; k--) if (g.sites[k].hill) bRemove(g, k);
  /* (and the rooms in it: whoever lived there has no home now) */
  for (k = g.sites.length - 1; k >= 0; k--) if (g.sites[k].dug) {
    var d = g.sites[k];
    for (var j = 0; j < g.peasants.length; j++) if (g.peasants[j].home === d.id) g.peasants[j].home = 0;
    bRemove(g, k);
  }
  feed(g, "the hill is a ruin", "#ff9a8a", "fix" + s.id);   /* (in place of bInspect's "is gone") */
}

/* a hill whose first stage never got built, given up where it is: its sites gone (what was laid of it left standing),
   its stone back on the heap, the window let be HL_DROPT, and another window looked for at once (not a ruin: no wait) */
function hlDrop(g: Game) {
  var H = g.hill, W = hlWhole(g), k, q, st = 0;
  if (!H) return;
  g.hillDrops = (g.hillDrops || 0) + 1;
  (g.hillNoWin || (g.hillNoWin = {}))[H.x0] = g.tick + HL_DROPT * g.hillDrops;   /* (longer each time) */
  (g.hillDropX || (g.hillDropX = [])).push([H.x0, g.tick]);
  /* (what it had back: its stone, its stages' piles and its own, on the heap; stone in pockets for it, likewise; its
     logs to whoever planned it last. its sand is let go where it lies) */
  st = H.stone || 0;
  for (k = 0; k < g.sites.length; k++) if (g.sites[k].hill && g.sites[k].stock) st += g.sites[k].stock.stone || 0;
  for (k = 0; k < g.peasants.length; k++) {
    q = g.peasants[k];
    var qt = q.task, qs = qt && qt.site != null ? bSite(g, qt.site) : null;
    /* (only stone on its way to the hill: carried to one of its sites, or hauled off the heap for it. not somebody else's) */
    var forHill = qt && ((qs && qs.hill) || (qt.kind === "rubble" && !qt.other));
    if (!q.dead && q.rubble && q.stone >= 1 && forHill) { st += Math.floor(q.stone); q.stone -= Math.floor(q.stone); q.rubble = 0; }
  }
  g.rubble = (g.rubble || 0) + Math.floor(st);
  var wood = 0;
  for (k = 0; k < g.sites.length; k++) if (g.sites[k].hill && g.sites[k].stock) wood += g.sites[k].stock.wood || 0;
  if (wood && W) { var pl = null; for (k = 0; k < g.peasants.length; k++) if (g.peasants[k].id === W.owner && !g.peasants[k].dead) pl = g.peasants[k]; if (pl) pl.logs = (pl.logs || 0) + wood; }
  delete g.hill;
  for (k = g.sites.length - 1; k >= 0; k--) if (g.sites[k].hill) bRemove(g, k);
  delete g.hillRoom; delete g.hillFind; delete g.hillWalk; g.hillRoomT = 0; g.hillPlanT = g.tick + 600;
  /* (dropped three times over: the valley has had enough of it for a good while, as after a ruin) */
  if (g.hillDrops >= 3) { g.hillGone = g.tick; g.hillDrops = 0; }
  feed(g, "nobody could get to the hill's first step. it will go somewhere else", "#c8d0dc", "hilldrop");
}

/* -------------------------------------------------------------------
   EVERY 600 TICKS (build.ts buildStep)
   ------------------------------------------------------------------- */
function hlStep(g: Game) {
  var H = g.hill, k, p;
  hlPileSync(g);
  if (!H) { hlStepIdea(g); return; }
  var W = hlWhole(g);
  if (!W) { var gone = { id: H.id } as any; hlRuined(g, gone); return; }   /* (its site gone some other way: a ruin all the same, its stages and rooms with it) */
  /* a rise: the summit is up, nothing going up, its rungs and doors in, 10,000 ticks since, and 50 more stones let go */
  if (!H.stage && H.built === H.top && hlLateLeft(g) === 0 && g.tick - H.stageT >= 10000 && (g.rubbleIn || 0) - H.inAt >= 50 && !(H.riseNoT > g.tick)) {
    if (hlRiseOk(g, H)) {
      H.rise++; H.top = hlTop(H);
      hlBox(g, H, W);
      H.stageT = g.tick - 2000; H.riseNo = "";
    }
    /* (a tree in its way, or a log: felled, and asked again sooner) */
    else H.riseNoT = g.tick + (/^(woody|level)/.test(H.riseNo || "") && hlRiseClear(g, H) ? 1200 : 6000);
  }
  /* (its rungs and doors not all in, every one of them let be after walks to it were lost, and the hill taken as done
     with them out: once none is let be any longer, it is reopened for them, or nothing goes on up for ever) */
  if (W.done && !W.repair && hlLateLeft(g) > 0 && hlLateFree(g, W)) {
    for (k = 0; k < W.plan.length; k++) { var le = W.plan[k]; if ((le.v === MAT.LADDER || le.v === MAT.DOOR) && !bOk(g, le) && bFree(g, le)) le.late = true; }
    W.done = false; W.repair = true; W.quiet = true; W.last = g.tick; W.helped = {};
  }
  var cs = H.stage ? bSite(g, H.stage) : null;
  /* (a cell laid on the first stage since its walks were lost: those places are let go, laid or not since) */
  if (cs && H.s1LostSite === cs.id && (cs.last || 0) !== H.s1LostAt) H.s1Lost = [];
  if (H.stage && !cs) { H.stage = 0; H.stageT = g.tick + 18000; }   /* (given up: bFail, mostly with nothing to put in. another go in a while) */
  else if (cs && hlStageDone(g, cs)) hlDone(g, cs, null);
  /* (nothing laid on it for 40,000 ticks, whatever the reason, or three walks to it lost with nothing laid: given up, its pile to the hill's, and planned afresh later) */
  /* (or open HL_AGE, a cell now and then all the while, and not half laid: it trickles. given up so too) */
  else if (cs && (g.tick - (cs.last || 0) > HL_STALL || (cs.hlLost >= HL_LOST && cs.hlLostAt === (cs.last || 0)) || (g.tick - (cs.t0 || g.tick) > HL_AGE && !hlHalfLaid(g, cs)))) {
    /* (counted against the window only if it was not for want of stone: nobody got there, or there was stone enough) */
    var shortSt = bNeed(g, cs, "stone") > (H.stone || 0) + (g.rubble || 0) + ((cs.stock && cs.stock.stone) || 0);
    var none = (cs.last || 0) === (cs.t0 || 0), most = cs.plan.filter(function (e) { return !bOk(g, e); }).length * 2 > cs.plan.length;
    hlStockBack(g, cs);
    var jc = g.sites.indexOf(cs);
    if (jc >= 0) bRemove(g, jc);
    H.stage = 0; H.stageT = g.tick + 6000;
    if (H.built === 0 && (!shortSt || cs.hlLost > 0)) H.s1Gone = (H.s1Gone || 0) + 1;
    /* (a later stage given up twice over, nothing of it laid or most of it still to do: the hill stays as it is a long
       while, and the valley hears so. never dropped: it is a hill) */
    if (H.built > 0 && (none || (most && !shortSt))) {   /* (nothing laid at all counts, stone or no stone) */
      var RN = H.reNo || (H.reNo = {});
      RN[cs.stage] = (RN[cs.stage] || 0) + 1;
      if (RN[cs.stage] >= 2) {
        RN[cs.stage] = 0; H.upNoT = g.tick + HL_REST;
        if (!(H.restSaid > g.tick)) { H.restSaid = g.tick + HL_REST; feed(g, "nobody can get at the hill's next storey. it stays as it is a while", "#c8d0dc", "hillrest"); }
      }
    }
  }
  /* (the first stage given up three times over: whatever the walk check saw, the builders do not get there. the window
     is let be a long while, and another looked for) */
  if (H.built === 0 && ((!H.stage && (H.s1Gone || 0) >= HL_S1GONE) || ((H.s1Lost || []).length >> 1 >= HL_S1PLACES && !(cs && g.tick - (cs.last || 0) < HL_S1QUIET)))) { hlDrop(g); return; }
  /* the next stage, for the nearest peasant with three logs (or somebody sent to chop them) */
  if (!H.stage && H.built < H.top && g.tick - H.stageT >= 2000 && hlLateLeft(g) === 0 && !(H.upNoT > g.tick) && !hlYield(g)) {   /* (not while it gives way) */
    var Es = hlStageCells(g, H, H.built + 1), need = 0;
    for (k = 0; k < Es.length; k++) if (Es[k].v === MAT.STONE) need++;
    if (H.built + 1 === 2 && !hlFitUp(g, H)) H.upNoT = g.tick + 6000;
    else if ((g.rubble || 0) + H.stone >= need / 2) {
      var cx = hlX(H, 20);
      p = hlNearest(g, cx, function (q) { return hlPlanner(q) && bWood(q) >= 3; });
      if (p) hlPlan(g, H.built + 1, p); else hlChopFor(g, cx, 0);
    }
  }
  /* nobody's pockets say rubble that have no stone in them */
  for (k = 0; k < g.peasants.length; k++) { p = g.peasants[k]; if (p.rubble && !(p.stone >= 1)) p.rubble = 0; if (p.hlChop && !(p.task && p.task.kind === "chop")) p.hlChop = 0; }
  hlSendHaul(g);
  hlJoinPoll(g, hlYield(g));
  hlLive(g);   /* (living on it) */
}
/* before the hill: the idea, from the peasant nearest the heap; after it, the hill planned on the window found, by the
   nearest peasant with three logs, once the walk check passes from where they stand */
function hlStepIdea(g: Game) {
  if (!(g.know.dig && g.know.mine && g.rubble >= 24) || g.rubbleX == null || g.hillPlanT > g.tick || g.hillWalk) return;
  if (!g.know.hill) {
    if (!hlReady(g)) return;
    var mind = null;
    for (var j = 0; j < g.peasants.length; j++) if (g.peasants[j].id === g.hillMind && !g.peasants[j].dead) mind = g.peasants[j];
    if (!mind) hlMind(g, hlNearest(g, g.rubbleX, function (q) { return !q.sleep; }));
    return;
  }
  if (g.hillKnowT == null) g.hillKnowT = g.tick;
  if (hlGoneLately(g) || !g.hillRoom) return;
  g.hillPlanT = g.tick + 3000;
  /* (the window as it is now: looked at again, alone) */
  var P = hlPlotR(g, g.hillRoom.R, g.hillRoom.x0, undefined, g.hillRoom.wide);
  if (!P) { g.hillRoom = null; g.hillRoomT = g.tick; return; }
  if (P.R < 1 && g.tick - g.hillKnowT < HL_RWAIT) return;   /* (no room for rises: wait a while for a better window) */
  /* (walked from where the planner stands, over the build ticks first: hlWalkStep. passed, they plan it) */
  if (g.hillPlanOk) {
    var po = null, k;
    for (k = 0; k < g.peasants.length; k++) if (g.peasants[k].id === g.hillPlanOk && !g.peasants[k].dead) po = g.peasants[k];
    var x0 = g.hillPlanX;
    delete g.hillPlanOk; delete g.hillPlanX;
    if (po && x0 === P.x0 && hlPlanner(po) && bWood(po) >= 3) { hlBegin(g, P, po); return; }
  }
  var cx = hlX(P, 6), p = hlNearest(g, cx, function (q) { return hlPlanner(q) && bWood(q) >= 3 && !!navHere(g, q); });
  if (!p) { hlChopFor(g, cx, 0); g.hillPlanT = g.tick + 600; return; }
  g.hillWalk = { P: P, pid: p.id, plan: true, i: 0, n: 0, m: 0, all: 0, seen: {}, why: "" };
  g.hillPlanX = P.x0;
}
/* the living peasant nearest column x that ok likes */
function hlNearest(g: Game, x: number, ok) {
  var best = null, bd = 1e9;
  for (var k = 0; k < g.peasants.length; k++) { var q = g.peasants[k]; if (!q.dead && ok(q) && Math.abs(q.x - x) < bd) { bd = Math.abs(q.x - x); best = q; } }
  return best;
}
/* somebody fed and idle (or at leisure) sent to chop, for the hill: one at a time. site: the site whose rung or door
   it is for (they bring it there: peasants.ts pPickTask), or 0, a stage due and nobody with three logs */
function hlChopFor(g: Game, x: number, site: number) {
  var k, q;
  for (k = 0; k < g.peasants.length; k++) {
    q = g.peasants[k];
    if (q.dead) continue;
    if (site ? q.hlWood === site : q.hlChop && q.task && q.task.kind === "chop") return false;
  }
  var qc = hlNearest(g, x, function (z) {
    return !z.sleep && z.hunger < P_HUNGRY * (site ? 2 : 1) && (!z.task || (I_IDLE[z.task.kind] && z.task.kind !== "build")) && !z.hlWood;
  });
  if (!qc) return false;
  var ok = function (g2: Game, xx: number, yy: number) { return pChoppable(g2, xx, yy); };
  var tw = pFind(g, qc, P_WOOD, 140, ok, 60) || pFind(g, qc, P_WOOD, 400, ok, 60);
  if (!tw) return false;
  qc.task = { kind: "chop", x: tw.x, y: tw.y, t: 0, act: 0, n: 0, want: true };
  if (site) qc.hlWood = site; else qc.hlChop = 1;
  return true;
}
/* a peasant sent to chop for a hill site, with a log now: off to it (peasants.ts pPickTask, before anything else) */
function hlWoodJoin(g: Game, p: Peasant) {
  var s = bSite(g, p.hlWood);
  if (!s || s.done) { p.hlWood = 0; return false; }
  if (bWood(p) >= 1 && p.hunger <= P_HUNGRY * 2) { p.hlWood = 0; bJoin(g, p, s); return true; }
  return false;
}
/* every hill site with nobody on it: somebody sent. its next cell wants wood: the nearest idle peasant who brings some,
   or else somebody sent to chop it; otherwise the nearest idle one, if there is something for them there (or a haul or
   a scrape for the hill, first: hlTry) */
/* has stage s half its cells in */
function hlHalfLaid(g: Game, s: Site) {
  var n = 0;
  for (var k = 0; k < s.plan.length; k++) if (bOk(g, s.plan[k])) n++;
  return n * 2 >= s.plan.length;
}
/* can q get to (near) cell e of stage s from where they stand: a search, kept 6,000 ticks for that peasant and stage
   (and that cell's row, give or take three) */
function hlCanReach(g: Game, q: Peasant, s: Site, e) {
  var R = q.hlReach, ey = (e.i / g.gw) | 0, ex = e.i % g.gw, qx = Math.floor(q.x / 8) + ":" + (ex >> 3);
  if (R && R.s === s.id && R.t > g.tick && Math.abs(R.y - ey) <= 3 && R.qx === qx) return R.ok;   /* (asked from about here) */
  var st = navHere(g, q), ok = !!st && hlNav(g, st.x, st.y, ex, ey);
  q.hlReach = { s: s.id, y: ey, t: g.tick + 6000, ok: ok, qx: qx };
  return ok;
}
function hlJoinPoll(g: Game, yielding?: boolean) {
  var S = g.sites.slice(), k, j;
  for (k = 0; k < S.length; k++) {
    var s = S[k];
    if (!s.hill || s.done || g.sites.indexOf(s) < 0) continue;
    /* giving way to the furnace or the kiln, an open stage still gets its one builder, nothing else */
    if (yielding && !(s.stage && hlHalfLaid(g, s))) continue;
    var on = false;
    for (j = 0; j < g.peasants.length && !on; j++) { var t = g.peasants[j].task; if (!g.peasants[j].dead && t && t.site === s.id) on = true; }
    if (on) continue;
    var Q = g.peasants.filter(function (q) { return !q.dead && !q.task && !q.sleep && q.hunger <= P_HUNGRY && !(q.failSite === s.id && q.failT > g.tick) && !(s.stage && q.hlNoStage > g.tick); });
    Q.sort(function (a, b) { return Math.abs(a.x - s.cx) - Math.abs(b.x - s.cx); });
    var e = bNext(g, s, null), pr = e && bPrice(e), wood = !!pr && pr.r === "wood", qw = null;
    if (wood) for (j = 0; j < Q.length && !qw; j++) if (bBrings(g, Q[j], s)) qw = Q[j];
    if (!qw && wood && !(s.stock && s.stock.wood)) {
      for (j = 0; j < g.peasants.length; j++) { var z = g.peasants[j]; if (z.hlWood === s.id && !z.dead && !(z.task && z.task.kind === "chop") && !(bWood(z) >= 1)) z.hlWood = 0; }
      if (hlChopFor(g, s.cx, s.id)) continue;
    }
    var q = qw || Q[0];
    /* (a stage: only somebody who can get to where its next cell is laid from, as far as a search can tell. two looked
       at a poll at most; what was found kept a while: hlCanReach) */
    if (q && s.stage && e) {
      var tries = 0;
      while (q && !hlCanReach(g, q, s, e) && ++tries < 2) { Q.splice(Q.indexOf(q), 1); q = Q[0]; }
      if (q && !hlCanReach(g, q, s, e)) q = null;
    }
    if (q && !hlTry(g, q) && bUseful(g, q, s)) bJoin(g, q, s);
  }
}

/* -------------------------------------------------------------------
   PAYING (3.6): build.ts bCanPay and bPay begin here for a hill site
   ------------------------------------------------------------------- */
/* the first hill site that wants stone, for somebody with the heap's in their pockets (build.ts bPick) */
function hlRejoin(g: Game, p: Peasant) {
  var S = hlOpen(g);
  for (var k = 0; k < S.length; k++) if (!(p.failSite === S[k].id && p.failT > g.tick) && bNeed(g, S[k], "stone") > 0) return S[k];
  return null;
}
/* stone out of a pocket goes into the hill only if it is the heap's, or the village has stone to spare */
/* (stone to spare in the village, after every other site's wants: summed once a tick) */
var HL_SPC = { g: null, t: -1, gen: -1, v: 0 };
function hlStoneSpare(g: Game) {
  if (HL_SPC.g !== g || HL_SPC.t !== g.tick || HL_SPC.gen !== SAVE_GEN) { HL_SPC.g = g; HL_SPC.t = g.tick; HL_SPC.gen = SAVE_GEN; HL_SPC.v = bStoneSpare(g, true); }
  return HL_SPC.v;
}
function hlStoneOk(g: Game, p: Peasant) { return !!p && (!!p.rubble || hlStoneSpare(g) >= 30); }
function hlCanPay(g: Game, p: Peasant, s: Site, e) {
  var pr = bPrice(e), st = s.stock || {}, H = g.hill;
  if (!pr) return true;
  if (pr.r === "sand") return g.m[e.i] === MAT.SAND || (st.sand || 0) + (H ? H.sand : 0) >= pr.n - 1e-6;
  if (pr.r === "stone") { var have = (st.stone || 0) + (H ? H.stone : 0); return have >= pr.n - 1e-6 || (p && p.stone > 0 && hlStoneOk(g, p) && have + p.stone >= pr.n - 1e-6); }   /* (the stage's pile and the hill's first; pockets only if those are short) */
  return null;   /* (wood: as anybody's) */
}
function hlPay(g: Game, p: Peasant, s: Site, e) {
  var pr = bPrice(e), st = s.stock || (s.stock = {}), H = g.hill;
  if (!pr) return true;
  if (pr.r === "sand") {
    if ((st.sand || 0) >= 1) { st.sand--; return true; }
    if (H && H.sand >= 1) { H.sand--; return true; }
    return false;
  }
  if (pr.r === "stone") {
    if ((st.stone || 0) >= 1) { st.stone--; return true; }
    if (H && H.stone >= 1) { H.stone--; return true; }
    if (hlStoneOk(g, p) && (p.stone || 0) >= 1) { p.stone--; if (!(p.stone >= 1)) p.rubble = 0; return true; }
    return false;
  }
  return null;
}

/* -------------------------------------------------------------------
   HAULING AND SCRAPING (3.6, 3.7)
   ------------------------------------------------------------------- */
/* p can walk to the heap from where they stand (asked once per 3,000 ticks each) */
function hlCanHaul(g: Game, p: Peasant) {
  if (g.rubbleX == null) return false;
  var c = p.hlHaul;
  if (c && c[0] > g.tick && c[2] === g.rubbleX) return c[1];
  var st = navHere(g, p), ok = !!st && hlNav(g, st.x, st.y, g.rubbleX, g.rubbleY);
  p.hlHaul = [g.tick + 3000, ok, g.rubbleX];
  if (ok) g.rubbleReachT = g.tick + 6000;   /* (the heap counts as stone to hand while somebody can get to it: build.ts bStoneToHand) */
  return ok;
}
/* hauling: for the hill (other false), or for anybody's site */
function hlHaulers(g: Game, other: boolean) {
  var n = 0;
  for (var k = 0; k < g.peasants.length; k++) { var t = g.peasants[k].task; if (!g.peasants[k].dead && t && t.kind === "rubble" && !!t.other === other) n++; }
  return n;
}
/* the hill gives way: while the village knows smelting and has next to no iron yet, or the kiln has orders and nobody is
   at it, nobody is taken off to the hill before the mine, the furnace and the kiln have had their pick of them (build.ts
   bPick leaves hlTry out; peasants.ts pPickTask asks hlLate last of all, and hlJoinPoll sends nobody) */
var HL_IRON = 20;   /* iron smelted, before the hill is any of the village's business again */
var HL_YIELDT = 30000;   /* ticks the hill gives way at a stretch, at most: a furnace that never gets going does not stop it */
/* a great work going up short of hands: its crew under a third of the village, and the great works' crews between them
   under half of it (wonders.ts wFull, as the great works ask it) */
function hlWonderShort(g: Game) {
  if (!g.wAny) return false;
  var S = wUp(g), n = 0, k, short = false;
  for (k = 0; k < S.length; k++) {
    if ((wOf(S[k].kind) || {}).exempt) continue;
    var c = wCrew(g, S[k]);
    n += c;
    if (c < wCap(g)) short = true;
  }
  return short && n < Math.max(1, Math.floor(bAlive(g) / 2));
}
/* (asked at every pick: worked out once a tick. a load starts it afresh: save.ts SAVE_GEN) */
var HL_YC = { g: null, t: -1, gen: -1, v: false };
function hlYield(g: Game) {
  if (!g.know.hill) return false;
  if (HL_YC.g === g && HL_YC.t === g.tick && HL_YC.gen === SAVE_GEN) return HL_YC.v;
  var v = hlYield1(g);
  HL_YC.g = g; HL_YC.t = g.tick; HL_YC.gen = SAVE_GEN; HL_YC.v = v;
  return v;
}
function hlYield1(g: Game) {
  var on = false, k;
  /* (smelting known, a furnace there or going up, and next to no iron yet. no furnace at all: nothing to give way to) */
  if (g.know.smelt && !((g.iron || 0) >= HL_IRON) && mSites(g, "furnace").length) on = true;
  else if (g.kiln && g.kiln.length) {
    on = true;
    for (k = 0; k < g.peasants.length && on; k++) { var t = g.peasants[k].task; if (!g.peasants[k].dead && t && t.kind === "kiln") on = false; }
  }
  /* (a great work short of hands, too: it gets them first) */
  if (!on && hlWonderShort(g)) on = true;
  /* (for 30,000 ticks at most out of any 60,000: iron coming and going over twenty, on and off, does not start it afresh) */
  if (!on) return false;
  if (g.hillYieldT == null || g.tick - g.hillYieldT >= 2 * HL_YIELDT) g.hillYieldT = g.tick;
  return g.tick - g.hillYieldT < HL_YIELDT;
}
/* (peasants.ts pPickTask, the last thing, while the hill gives way) nothing else to do: the hill, then */
function hlLate(g: Game, p: Peasant) {
  if (p.cold > 80 || p.hunger > P_HUNGRY || bCarries(p)) return false;
  if (hlTry(g, p)) return true;
  var S = hlOpen(g);
  for (var k = 0; k < S.length; k++) if (!(p.failSite === S[k].id && p.failT > g.tick) && bUseful(g, p, S[k])) { bJoin(g, p, S[k]); return true; }
  return false;
}
/* stone the hill's sites want that is not on its way: what they need, less the hauls under way and the heap's stone in
   the pockets of whoever is on their way to one of them */
function hlStoneOwed(g: Game, S) {
  var ids = {}, k, want = hlStoneWant(g) - hlHaulers(g, false) * M_POCKET.stone;
  for (k = 0; k < S.length; k++) ids[S[k].id] = 1;
  for (k = 0; k < g.peasants.length; k++) { var q = g.peasants[k]; if (!q.dead && q.rubble && q.task && ids[q.task.site] && q.task.kind !== "rubble") want -= q.stone || 0; }
  return want;
}
/* (hlStep) a stage waiting on stone, with the heap there: haulers sent for it, of the idle and fed, nearest the heap
   first, up to HL_HAULERS hauling at once (one, while the hill gives way) */
function hlSendHaul(g: Game) {
  var H = g.hill, cs = H && H.stage ? bSite(g, H.stage) : null;
  if (!cs || !(g.rubble > 0) || g.rubbleX == null || bNeed(g, cs, "stone") <= 0) return;
  /* (while the hill gives way, one hauler: a stage that is open is not left to wait on nobody) */
  var S = hlOpen(g), want = hlStoneOwed(g, S), n = hlHaulers(g, false), tried = 0, searched = false, most = hlYield(g) ? 1 : HL_HAULERS;
  while (want > 0 && n < most && tried < 4) {
    var q = hlNearest(g, g.rubbleX, function (z) {
      return hlFree(z) && !z.dead && z.hunger <= P_HUNGRY && z.cold <= 80 && !(z.stone >= 1) && !(z.haulCD > g.tick) && !z.hlsand && !z.hlChop && !z.hlWood && !z.climb && !(z.hlHaulNo > g.tick);
    });
    if (!q) return;
    tried++;
    /* (a search at most a call: whoever has not been asked lately is asked, and that is it till the next) */
    var fresh = !(q.hlHaul && q.hlHaul[0] > g.tick && q.hlHaul[2] === g.rubbleX);
    if (fresh && searched) return;
    if (fresh) searched = true;
    if (!hlCanHaul(g, q)) { q.hlHaulNo = g.tick + 3000; continue; }
    q.task = { kind: "rubble", site: cs.id, t: 0, best: null, t0: g.tick };
    q.hlHaulNo = g.tick + 600;
    want -= M_POCKET.stone; n++;
  }
}
/* hlTry (build.ts bPick, for somebody carrying nothing): haul for the hill; plan a scrape; haul for somebody else's site.
   nothing for the hungry */
function hlTry(g: Game, p: Peasant) {
  if (p.sleep || !g.know.hill || p.hunger > P_HUNGRY) return false;
  if (!g.hill) return hlHaulFor(g, p);
  if (hlDugout(g, p)) return true;   /* (a room in it, first, for somebody who wants one) */
  var S = hlOpen(g), k;
  if (!S.length) return hlHaulFor(g, p);
  /* (only stone on its way to a hill site counts as coming) */
  var want = hlStoneOwed(g, S);
  if (want > 0 && hlHaulers(g, false) < HL_HAULERS && !(p.stone >= 1) && !(p.haulCD > g.tick)) {
    var s = S[0];
    for (k = 0; k < S.length; k++) if (bNeed(g, S[k], "stone") > 0) { s = S[k]; break; }
    /* (stone for a stage or the mending: out of a store in the hill, if there is one, and down the ladder with it) */
    var sto = s.store ? null : hlStoreFull(g);
    if (sto && hlCanStore(g, p, sto)) { p.task = { kind: "rubble", site: s.id, t: 0, best: null, t0: g.tick, from: sto.id }; return true; }
    if (g.rubble > 0 && hlCanHaul(g, p)) { p.task = { kind: "rubble", site: s.id, t: 0, best: null, t0: g.tick }; return true; }
  }
  if (!hlScrapeOn(g) && hlShort(g) > 0 && !(g.hillPitT > g.tick) && hlScrape(g, p)) return true;
  return hlHaulFor(g, p);
}
/* the heap is the village's stone, once the hill is thought of: one hauler at a time for the nearest site of anybody's,
   within 400 columns, whose stone is not all coming */
function hlHaulFor(g: Game, p: Peasant) {
  if (!g.know.hill || p.sleep || !(g.rubble > 0) || g.rubbleX == null || p.stone >= 1 || p.haulCD > g.tick || hlHaulers(g, true) >= 1) return false;
  var best = null, bd = 1e9, k, j;
  for (k = 0; k < g.sites.length; k++) {
    var t = g.sites[k];
    if (t.hill || (t.done && !t.repair)) continue;
    var need = bNeed(g, t, "stone");
    if (need <= 0) continue;
    var coming = 0;
    for (j = 0; j < g.peasants.length; j++) { var q = g.peasants[j]; if (!q.dead && q.task && q.task.kind === "rubble" && q.task.site === t.id) coming += M_POCKET.stone; }
    if (coming >= need) continue;
    var d = Math.abs(t.cx - g.rubbleX);
    if (d < bd && d < 400) { bd = d; best = t; }
  }
  if (!best || !hlCanHaul(g, p)) return false;
  p.task = { kind: "rubble", site: best.id, t: 0, best: null, t0: g.tick, other: best.kind };
  return true;
}
/* a scrape: up to min(40, short + 10) cells of the valley's sand under open sky, outward from the hill, off every site
   and its box: dug into the pocket (p.sand, with p.hlsand), and the pocketful carried to the hill. fewer than 3: none,
   and not asked again for 3,000 ticks */
function hlScrape(g: Game, p: Peasant) {
  var H = g.hill, mid = hlX(H, H.W >> 1), want = Math.min(40, hlShort(g) + 10), r = null;
  /* (one side of the hill a scrape, the side p is on first, then the other: a scrape both sides would have a box over
     the whole hill. and somewhere p can walk to: its first cell) */
  for (var side = 0; side < 2 && !r; side++) {
    r = hlScrapeSide(g, mid, (p.x < mid ? -1 : 1) * (side ? -1 : 1), want);
    if (r) { var st = navHere(g, p), e0 = r.plan[0]; if (!st || !hlNav(g, st.x, st.y, e0.i % g.gw, ((e0.i / g.gw) | 0) - 1)) r = null; }
  }
  if (!r) { g.hillPitT = g.tick + 3000; return false; }
  var s = bNew(g, "hill", p, r.plan, r.box, { hill: true, scrape: true });
  s.stock = {};
  bJoin(g, p, s);
  return true;
}
/* the sand for a scrape on side sg of the hill, out to 200 columns from its middle: {plan, box}, or null under 3 */
function hlScrapeSide(g: Game, mid: number, sg: number, want: number) {
  /* (one unbroken run of columns, 40 at most: a gap, somebody's site, the hill, a column with no sand, and it ends
     there, so its box never spans anything else) */
  var W = hlWhole(g), plan = [], sand = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1, d, x, y, G, k, first = -1;
  for (d = 0; d <= 200 && sand < want; d++) {
    x = mid + sg * d;
    if (first >= 0 && Math.abs(x - first) >= HL_SCRAPEW) { if (sand >= 3) break; plan = []; sand = 0; x0 = y0 = 1e9; x1 = y1 = -1; first = -1; }
    var bad = x < 2 || x >= g.gw - 2 || (W && x >= W.x0 - HL_SCRAPEOFF && x <= W.x1 + HL_SCRAPEOFF);
    G = bad ? -1 : mGround(g, x);
    if (!bad && (G < 2 || G >= g.gh - 2)) bad = true;
    for (k = 0; k < g.sites.length && !bad; k++) {
      var t = g.sites[k], off = t.hill ? HL_SCRAPEOFF : 2;
      if (x >= t.x0 - off && x <= t.x1 + off && G >= t.y0 - 4 && G <= t.y1 + 4) bad = true;
    }
    var n = 0;
    for (y = G; !bad && y < G + 2 && sand < want; y++) {
      var i = y * g.gw + x;
      if (g.m[i] !== MAT.SAND || (g.bmark && g.bmark[i]) || (y === G && !AIRY[g.m[i - g.gw]])) break;
      plan.push(bE(g, x, y, MAT.EMPTY, y - G)); sand++; n++;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    if (n && first < 0) first = x;
    else if (!n && first >= 0) {
      if (sand >= 3) break;
      plan = []; sand = 0; x0 = y0 = 1e9; x1 = y1 = -1; first = -1;   /* (too little in that run: the next one) */
    }
  }
  return sand < 3 ? null : { plan: plan, box: [x0, y0 - 2, x1, y1] };
}
/* one tick of a haul: to the heap, a pocketful of it (up to 24), and on to the site it is for. one who cannot get there
   (stuck, or 3,000 ticks) waits 1,200 ticks; three in a row and the heap moves. one who could never have got there (cut
   off from it, as navFind shows) is kept off hauling 30,000 ticks instead, and that is not counted against the heap */
function hlTaskRubble(g: Game, p: Peasant, k: Task) {
  var s = bSite(g, k.site);
  if (k.from) return hlTaskStore(g, p, k, s);
  if (!s || !(g.rubble > 0) || g.rubbleX == null) { p.task = null; return false; }
  var rx = g.rubbleX, ry = g.rubbleY;
  if (Math.abs(rx + 0.5 - p.x) < 2 && Math.abs(Math.floor(p.y) - ry) <= 3) {
    g.rubbleFail = 0;
    var heap = bSite(g, g.rubbleSite);
    if (heap) hlReadPile(g, heap);
    var take = Math.min(M_POCKET.stone - (p.stone || 0), g.rubble);
    if (take <= 0) { p.task = null; return false; }
    p.stone = (p.stone || 0) + take; g.rubble -= take; p.rubble = 1; g.rubbleReachT = g.tick + 6000;
    hlPileSync(g);
    bJoin(g, p, s);
    return false;
  }
  ++k.t;
  var goal = function (x: number, y: number) { return Math.abs(x - rx) <= 1 && Math.abs(y - ry) <= 3; };
  var left = pathGo(g, p, "rubble", rx, ry, goal);
  if (left < 0) p.dir = rx + 0.5 < p.x ? -1 : 1;
  if (k.t > 3000 || pStuck(p, k, left > 0 ? left : Math.abs(rx + 0.5 - p.x))) {
    p.task = null; p.haulCD = g.tick + 1200;
    var st = navHere(g, p);
    if (!st || !navFind(g, st.x, st.y, goal, null, null, 200000)) { p.haulCD = g.tick + 30000; return false; }
    if ((g.rubbleFail = (g.rubbleFail || 0) + 1) >= 3) {
      g.rubbleFail = 0;
      var hd = bSite(g, g.rubbleHead) || mSites(g, "mine")[0];
      if (hd && hlHeapMove(g, hd, p)) feed(g, "the heap is moving, somewhere easier to get to", "#c8d0dc", "heap");
    }
  }
  return false;
}
/* one tick of carrying a pocketful of scraped sand to the hill (its stage going up, or the hill), into its sand */
function hlTaskSand(g: Game, p: Peasant, k: Task) {
  var H = g.hill, W = H ? bSite(g, H.stage) || hlWhole(g) : null;
  if (!W || !(p.sand > 0)) { p.hlsand = 0; p.task = null; return false; }
  var tx = W.cx, ty = W.y1;
  if (Math.abs(tx + 0.5 - p.x) < 4 || (W.x0 - 1 <= p.x && p.x <= W.x1 + 1)) { H.sand += p.sand; p.sand = 0; p.hlsand = 0; p.task = null; return false; }
  ++k.t;
  var left = pathGo(g, p, "sand", Math.round(tx), ty, function (x: number) { return x >= W.x0 - 1 && x <= W.x1 + 1; });
  if (left < 0) p.dir = tx + 0.5 < p.x ? -1 : 1;
  if (k.t > 3000 || pStuck(p, k, left > 0 ? left : Math.abs(tx + 0.5 - p.x))) { H.sand += p.sand; p.sand = 0; p.hlsand = 0; p.task = null; }
  return false;
}
/* (build.ts bTask, before any task: scraped sand in the pocket is carried, whatever they were doing, once the pocket is
   full or they are off the scrape) */
function hlCarryNow(g: Game, p: Peasant, k: Task) {
  if (!p.hlsand) return false;
  if (!g.hill) { p.hlsand = 0; return false; }   /* (the hill is gone: the sand in the pocket is theirs again) */
  if (k.kind === "rubble" || k.kind === "hlsand" || !((p.sand || 0) > 0)) return false;
  /* (eating, sleeping, warming, a bucket for a fire: not taken off them. the pocket waits till that is done) */
  if (!I_IDLE[k.kind]) return false;
  var s = k.kind === "build" ? bSite(g, k.site) : null;
  if (s && s.scrape && p.sand < L_POCKET.sand) return false;
  p.hlsand = 1;
  p.task = { kind: "hlsand", t: 0, t0: g.tick };
  return true;
}
/* a spadeful off a hill site (build.ts bDig): sand, or a sod, dug as sand. a scrape's goes into the pocket (not with a
   pocket full: they carry it first); a sod's cell's grain pays for the sod; the rest (silt in the gate, the foot, a rise
   covering sods) into the hill's sand. true if it was the hill's */
function hlDig(g: Game, s: Site, e, p: Peasant) {
  var c = g.m[e.i];
  if (c !== MAT.SAND && c !== MAT.TURF) return false;
  if (s.scrape && p && (p.sand || 0) >= L_POCKET.sand) return true;
  heatVanish(g, e.i); s.last = g.tick; g.dug++; g.fx.thud++;
  if (s.scrape && p) { p.sand = (p.sand || 0) + 1; p.hlsand = 1; return true; }
  if (!s.scrape && e.v !== MAT.EMPTY && e.res === "sand") { var st = s.stock || (s.stock = {}); st.sand = (st.sand || 0) + 1; return true; }
  if (g.hill) g.hill.sand++;
  return true;
}
/* sand off the spoil heap (mines.ts mSpoil) or a roof (tidy.ts tSweep), while the hill is short of it: into the hill */
/* (what the hill is short of, worked out once a tick, g.hillShort [tick, short]: a grain at a time off a big heap would
   otherwise go over every site's plan for every grain) */
function hlTakeSand(g: Game, j: number) {
  if (!g.hill || (g.m[j] !== MAT.SAND && g.m[j] !== MAT.TURF)) return false;
  var c = g.hillShort;
  if (!c || c[0] !== g.tick) c = g.hillShort = [g.tick, hlShort(g)];
  if (c[1] <= 0) return false;
  heatVanish(g, j); g.hill.sand++; c[1]--;
  return true;
}

/* -------------------------------------------------------------------
   GIVING UP, MENDING (3.6, 3.8)
   ------------------------------------------------------------------- */
/* build.ts bFail, on a hill site: who cannot get there is not sent again for 6,000 ticks; a cell six walks have failed
   on is held off 6,000 ticks (a stage's is let be, B_STALE: the stage closes without it, and the hill mends it from
   the finished terrace). the hill itself is never given up. the new wait, or -1 when it is all seen to */
function hlFail(g: Game, p: Peasant, s: Site, t: number, why: string, k: Task) {
  if (why === "walk") t = Math.max(t, 6000);
  if (why === "walk" && (s.stage || s.whole) && k && k.ei != null) {
    var e = null;
    for (var j = 0; j < s.plan.length; j++) if (s.plan[j].i === k.ei) { e = s.plan[j]; break; }
    if (e && (e.walkF = (e.walkF || 0) + 1) >= 6) { e.off = g.tick + 6000; e.letBe = g.tick + B_STALE; e.walkF = 0; }
    /* (and the hill remembers it, cell by cell, past the stage being given up and planned again: hlPlan) */
    var Ue = e && s.stage && g.hill && g.hill.union[s.stage] ? g.hill.union[s.stage][e.i] : null;
    if (Ue) { Ue.walkF = e.walkF; Ue.letBe = e.letBe; Ue.off = e.off; }
  }
  /* (a stage's walks lost from three different places with nothing laid between: hlStep gives it up, as a stalled one.
     one peasant who cannot get there, or several stuck in the same pocket, are only kept off the hill's stages a
     while: hlJoinPoll. the pocket is the trouble there, not the stage) */
  if (why === "walk" && s.stage) {
    if (s.hlLostAt !== (s.last || 0)) { s.hlLostAt = s.last || 0; s.hlLost = 0; s.hlLostBy = []; }
    if (!s.hlLostBy) s.hlLostBy = [];
    var lx = Math.floor(p.x), ly = Math.floor(p.y), seen = false;
    for (var jl = 0; jl + 1 < s.hlLostBy.length; jl += 2) if (Math.abs(s.hlLostBy[jl] - lx) <= HL_LOSTNEAR && Math.abs(s.hlLostBy[jl + 1] - ly) <= HL_LOSTNEAR) seen = true;
    if (!seen) { s.hlLostBy.push(lx, ly); s.hlLost = s.hlLostBy.length >> 1; }
    p.hlNoStage = g.tick + HL_NOSTAGE;
    /* (and the first stage's, over every time it is planned: from enough places, and the window is dropped. hlStep) */
    var H1 = g.hill;
    if (H1 && H1.built === 0 && s.stage === 1) {
      /* (a cell laid on it since: the places so far count for nothing. planned afresh, they carry over) */
      if (H1.s1LostSite === s.id && H1.s1LostAt !== (s.last || 0)) H1.s1Lost = [];
      H1.s1LostSite = s.id; H1.s1LostAt = s.last || 0;
      var P1 = H1.s1Lost || (H1.s1Lost = []), seen1 = false;
      for (jl = 0; jl + 1 < P1.length; jl += 2) if (Math.abs(P1[jl] - lx) <= HL_LOSTNEAR && Math.abs(P1[jl + 1] - ly) <= HL_LOSTNEAR) seen1 = true;
      if (!seen1) P1.push(lx, ly);
    }
  }
  if (s.whole) { p.failSite = s.id; p.failT = g.tick + t; p.task = null; p.taskCD = 120; return -1; }
  /* (a stage with nothing that can go in is not given up as anybody's site is, after seven: whatever holds it up is seen
     to, hlProp. only if it is still stuck after 30 is it given up, its pile back to the hill's, and planned again later) */
  if (why === "nothing" && s.stage) {
    if (hlProp(g, s)) s.nothing = 0;
    else if (++s.nothing > 30) {
      hlStockBack(g, s);
      var j2 = g.sites.indexOf(s);
      if (j2 >= 0) bRemove(g, j2);
    }
  }
  return t;
}
/* a stage given up: what is on its pile goes to the hill's (stone and sand to the hill, wood to its own pile) */
function hlStockBack(g: Game, s: Site) {
  var H = g.hill, W = hlWhole(g), st = s.stock || {};
  if (H) { H.stone += st.stone || 0; H.sand += st.sand || 0; }
  if (W && st.wood) { W.stock = W.stock || {}; W.stock.wood = (W.stock.wood || 0) + st.wood; }
  s.stock = {};
}
/* (build.ts bInspect) fire within a cell of any of the hill's own cells: wait for it to go out */
function hlBurning(g: Game, s: Site) {
  var gw = g.gw, m = g.m, k, dx, dy, c;
  for (k = 0; k < s.plan.length; k++) {
    var i = s.plan[k].i;
    for (dy = -1; dy <= 1; dy++) for (dx = -1; dx <= 1; dx++) { c = m[i + dy * gw + dx]; if (c === MAT.FIRE || c === MAT.EMBER) return true; }
  }
  return false;
}

/* -------------------------------------------------------------------
   THE TERRACE (3.5): a field (or a house) planned on the step's tread
   ------------------------------------------------------------------- */
/* is (x, y) the tread, in front of the crown, once the crown is up (or the hill stopped without one) */
function hlTreadAt(g: Game, x: number, y: number) {
  var H = g.hill;
  if (!H || !(H.built >= 2 || (H.top === 1 && H.built === 1)) || y !== hlZ(H, 1)) return false;
  var a = Math.min(hlX(H, 3), hlX(H, 13)), b = Math.max(hlX(H, 3), hlX(H, 13));
  return x >= a && x <= b;
}
function hlTread(g: Game, x0: number, x1: number, F: number) { return hlTreadAt(g, x0, F) && hlTreadAt(g, x1, F); }
/* a field or a house planned on the hill (build.ts bNew): the hill's cells under it are its own now (s.ceded), so the
   hill does not lay turf over a field's earth. given back when it goes (hlUncede, build.ts bRemove) */
function hlCede(g: Game, s: Site) {
  var W = hlWhole(g);
  if (!W) return;
  var own = {}, k;
  for (k = 0; k < s.plan.length; k++) own[s.plan[k].i] = 1;
  var ced = W.plan.filter(function (e) { return own[e.i]; });
  if (!ced.length) return;
  W.plan = W.plan.filter(function (e) { return !own[e.i]; });
  s.ceded = ced;
  if (!s.dug && !s.store) s.tread = true;
}
function hlUncede(g: Game, s: Site) {
  var W = hlWhole(g);
  /* (only what is in the hill's box: cells of a hill that is gone are nobody's) */
  if (W && s.ceded) W.plan = W.plan.concat(s.ceded.filter(function (e) { var x = e.i % g.gw, y = (e.i / g.gw) | 0; return x >= W.x0 && x <= W.x1 && y >= W.y0 && y <= W.y1; }));
  s.ceded = null;
}
/* the hill's box: what it stands on so far, out to its foot, from 20 rows over the summit there is room for down to the
   ground. claimed a rise at a time (a rise takes its three columns more when it is planned, if nobody else has them:
   hlRiseOk), not the whole window it was found in, which held the great works off ground the hill never came to */
function hlBox(g: Game, H, W: Site) {
  /* (out to the foot of the last rise it has room for, and two past it: a box nobody else's site goes in, so the rises
     find their ground free. wPlot, bPlot, oWellPlot. hlOn too) */
  var a = hlX(H, 0), b = hlX(H, hlReach(H)), gl = Math.max.apply(null, H.gy);
  W.x0 = Math.min(a, b); W.x1 = Math.max(a, b); W.y0 = hlZ(H, H.top) - 20; W.y1 = gl + 2;
  W.cx = (W.x0 + W.x1 + 1) / 2; W.cy = (W.y0 + W.y1 + 1) / 2;
}
/* the hill's window (all of it, its room for rises too: a tree planted there, or a grave, would stop a rise), and the
   heap's columns: for the small things whose plotters look at no site box */
/* the last column the hill (or the window) will ever want, counted from its front: its window, and past its back the
   foot of the last rise it has room for (hlRiseOk), and two more */
function hlReach(H) { return Math.max(H.W - 1, 3 + hlExt(H.R || 0, 0) + 3) + 2; }
function hlOn(g: Game, x: number) {
  /* (the window found and not yet planned, too: nobody builds on it while the planner waits or walks there) */
  var H = g.hill || (g.know.hill ? g.hillRoom : null);
  /* (the window, and past its back the foot of the last rise it has room for: nobody's post or furnace where a rise
     will want its ground. hlRiseOk) */
  if (H) { var a = hlX(H, -2), b = hlX(H, hlReach(H)); if (x >= Math.min(a, b) && x <= Math.max(a, b)) return true; }
  if (g.rubbleSite == null) return false;
  var hs = bSite(g, g.rubbleSite);
  return !!hs && x >= hs.x0 && x <= hs.x1;
}
/* the hill's window (or the hill) alone over column x, not the heap: hlOn without it. nothing before the idea */
function hlOnHill(g: Game, x: number) {
  var H = g.hill || (g.know.hill ? g.hillRoom : null);
  if (!H) return false;
  var a = hlX(H, -2), b = hlX(H, hlReach(H));
  return x >= Math.min(a, b) && x <= Math.max(a, b);
}
/* what the readout calls a hill site */
function hlLabel(s: Site) {
  if (s.kind === "rubble") return "the heap";
  if (s.scrape) return "the sand for the hill";
  if (s.store) return "the stone store in the hill";
  if (s.stage === 1) return "the hill's step";
  if (s.stage === 2) return "the hill's crown";
  if (s.stage) return "the hill's new storey";
  return "the hill";
}

/* =====================================================================
   LIVING ON IT (docs/hill-plan.md 5, and 12): phase 3

   a cell in the crown, and in every storey on it: a room somebody can
   live in (a dugout: doors down the doorway, a bed, a window over the
   door that is lit while they are in), or, with the heap running over,
   a store of stone, filled from the heap and emptied down the ladder
   again for the next storey. a field on the terrace, sown by the hill
   if nobody else does, its wheat reaped into the granary in the hall
   for the hungry. the hall's floor to sleep on, for somebody with
   nowhere better. the summit to look out from (or a doorway), and the
   back, a ledge at a time, to roll down. all of it every 600 ticks
   from hlStep (hlLive), and nothing of it before there is a hill.
   ===================================================================== */
var HL_GRAN = 30;           /* sheaves the granary holds */
var HL_REAP = 4;            /* ears a reaper brings in */
var HL_NEWT = 20000;        /* ticks somebody is new to the valley, for a room */
var HL_HOMELESS = 15000;    /* ticks somebody can go without a home before a room is theirs, storey or no storey */
var HL_FAR = 200;           /* columns between home and work that make the hill a better place to live */
var HL_ROLLS = 8;           /* ledges a roller rolls on from */
var HL_STORE_ROWS = 9;      /* rows of a cell a store fills (the top one is left) */

P_SAY.dugout = ["cosy", "it's very quiet in here", "i can hear them walking about up there"];
P_SAY.underHill = ["it's dry in here at least", "the hill keeps the wind off", "goodnight, hill"];
P_SAY.summit = ["you can see the whole valley from here", "is that our house", "we carried every stone of this"];
P_SAY.roll = ["WHEEE", "here i go", "down the hill!"];
P_SAY.rolled = ["again!", "the grass is in my ears", "the sky is going round"];
P_SAY.granary = ["in it goes", "for the winter", "the hill's larder"];
P_ACHIEVE.underhill = ["UNDER THE HILL", "somebody lives in the hill. the ceiling is somebody's garden"];

/* a die for the hill's own choices (who looks, who rolls on): hashed, so nothing of the village's dice is rolled */
function hlDie(g: Game, p: Peasant, salt: number) { return turfDie(p.id * 977 + salt, g.tick); }
/* the hill is up and nothing is going up on it: lived on */
function hlUp(g: Game) { var H = g.hill, W = hlWhole(g); return !!(H && W && W.done && H.built >= 2 && !H.stage); }
/* fewer than a third of the village hungry */
function hlFed(g: Game) {
  var n = 0, a = 0;
  for (var k = 0; k < g.peasants.length; k++) { var q = g.peasants[k]; if (q.dead) continue; a++; if (q.hunger > P_HUNGRY) n++; }
  return n * 3 < a;
}
/* idle, or at something that can wait (but not building): somebody who could be asked */
/* who may plan a stage (and is joined to it at once, whatever they were at): free (hlFree), fed and warm */
function hlPlanner(q: Peasant) { return hlFree(q) && q.hunger < P_HUNGRY && !(q.cold > 80); }
function hlFree(q: Peasant) { return !q.dead && !q.sleep && !q.wade && q.state === "walk" && (!q.task || (I_IDLE[q.task.kind] && q.task.kind !== "build")); }

function hlLive(g: Game) {
  var k, q, t;
  /* who has had no home since when, and where everybody's work is: the last site they worked on that is not a home */
  for (k = 0; k < g.peasants.length; k++) {
    q = g.peasants[k];
    if (q.dead) continue;
    if (sHasHome(g, q)) { if (q.hlHomeT != null) delete q.hlHomeT; }
    else if (q.hlHomeT == null) q.hlHomeT = g.tick;
    var ws = q.task && q.task.site != null ? bSite(g, q.task.site) : null;
    if (ws && !ws.hill && !sDwelling(ws)) q.hlWorkX = ws.cx;
  }
  /* somebody who moved into the hill gives up the house they had: the next without one moves in */
  for (k = 0; k < g.sites.length; k++) {
    t = g.sites[k];
    if (t.dug || !sDwelling(t) || !t.owner || !t.done) continue;
    var o = bOwner(g, t), h = o && bHome(g, o);
    if (h && h.dug && h !== t) t.owner = 0;
  }
  hlDugPoll(g);
  hlStorePoll(g);
  hlTerrPoll(g);
  if (g.tick % 6000 === 0) hlTerrPlan(g);
  hlReapPoll(g);
  hlRollPoll(g);
}

/* -------------------------------------------------------------------
   THE CELLS (5.1): the crown's and every storey's. door at u 14, the
   room u 15 .. 17 under a stone ceiling, ten rows high
   ------------------------------------------------------------------- */
function hlCell(H, s: number) { return { s: s, xd: hlX(H, 17), xs: [hlX(H, 18), hlX(H, 19), hlX(H, 20)], top: hlZ(H, s) + 2, base: hlZ(H, s - 1) }; }
/* the cells of the levels that are done (not the summit's, while a storey goes up on it) */
function hlCells(g: Game) {
  var H = g.hill, W = hlWhole(g), out = [], s;
  if (!H || !W) return out;
  var st = H.stage ? bSite(g, H.stage) : null;
  for (s = 2; s <= Math.min(H.top, H.built); s++) if (!(st && st.stage && s >= st.stage - 1)) out.push(hlCell(H, s));
  return out;
}
/* what is in cell s: a room (a dugout) or a store, or nothing */
function hlCellSite(g: Game, s: number) {
  for (var k = 0; k < g.sites.length; k++) { var t = g.sites[k]; if ((t.dug || t.store) && t.cell === s) return t; }
  return null;
}
/* can no storey take somebody now: storeys not thought of, as many going up as go up at once, none planned lately for
   want of a roof that would take one (storeys.ts sTry), or every stack as tall as stacks go */
function hlNoStorey(g: Game) {
  if (!g.know.storey || sGoingUp(g) >= S_UP || (g.noStoreyT != null && g.tick - g.noStoreyT < S_CROWD_T)) return true;
  for (var k = 0; k < g.sites.length; k++) { var s = g.sites[k]; if (s.kind === "house" && !s.hut && sStack(g, s).length < S_MAX) return false; }
  return true;
}
/* is a room in the hill for p: somebody with no home (and nothing of theirs going up) whom a storey cannot take now,
   or who is new to the valley, or who has gone without one a good while; or somebody living at the top of a full stack
   (crowded), or a long way from their work with the hill nearer it */
function hlDugWho(g: Game, p: Peasant) {
  if (p.dead || p.sleep || p.state === "space") return false;
  var h = bHome(g, p), k;
  if (!h) {
    if (bOwnsSite(g, p)) return false;
    if (p.hlNewT != null && g.tick - p.hlNewT < HL_NEWT) return true;
    if (p.hlHomeT != null && g.tick - p.hlHomeT >= HL_HOMELESS) return true;
    return hlNoStorey(g);
  }
  if (h.dug) return false;
  for (k = 0; k < g.sites.length; k++) if (g.sites[k] !== h && g.sites[k].owner === p.id && sDwelling(g.sites[k])) return false;
  if (h.kind === "storey") { var hh = sHouseOf(g, h); if (hh && sStack(g, hh).length >= S_MAX) return true; }
  if (p.hlWorkX == null) return false;
  var far = Math.abs(h.cx - p.hlWorkX);
  return far > HL_FAR && Math.abs(hlX(g.hill, 17) - p.hlWorkX) < far;
}
/* a room in the first free cell, for p: the doors down the doorway, a bed across the room, and a window over the door
   (the doorway's top cell, which is air: the lintel over it is stone, which no board goes into), a shutter facing the
   ladder and the village. a hut: no storey on it, no bell, not counted among the houses (build.ts bHouses) */
function hlDugout(g: Game, p: Peasant) {
  var H = g.hill, k, c = null;
  if (!H || H.built < 2 || !hlWhole(g)) return false;
  var C = hlCells(g);
  for (k = 0; k < C.length && !c; k++) if (!hlCellSite(g, C[k].s)) c = C[k];
  if (!c || !hlDugWho(g, p)) return false;
  var plan = [], bx = c.xs[1], hs = Math.imul(p.id * 131 + c.s, 0x9E3779B1) >>> 0;
  plan.push(bE(g, c.xd, c.top, MAT.PLANK, 3, 1));
  bDoors(g, plan, [c.xd], c.top + 1, c.base - 1, 3);
  for (k = -1; k <= 1; k++) plan.push(bE(g, bx + k, c.base - 1, MAT.BED, 4, 0, (k === 1 ? 5 : hs % 5) + 6 * ((hs >>> 8) % 42)));
  var x0 = Math.min(c.xd, c.xs[0], c.xs[2]), x1 = Math.max(c.xd, c.xs[0], c.xs[2]);
  var s = bNew(g, "house", p, plan, [x0, c.top - 1, x1, c.base],
               { F: c.base, ix0: Math.min(c.xs[0], c.xs[2]), ix1: Math.max(c.xs[0], c.xs[2]), iy0: c.top, bed: { x: bx, y: c.base - 1 },
                 win: [c.top * g.gw + c.xd], hut: true, dug: true, cell: c.s });
  H.dugs = (H.dugs || 0) + 1;
  feed(g, p.name + " is making a home in the hill", "#a8e08a", "plan" + s.id);
  bJoin(g, p, s);
  return true;
}
/* a room finished (build.ts bFinish): theirs, and the house they had is somebody else's to move into */
function hlDugDone(g: Game, s: Site, o: Peasant) {
  feed(g, (o ? o.name : "somebody") + " lives in the hill now", "#a8e08a", "plan" + s.id);
  if (!o) return;
  o.home = s.id;
  for (var k = 0; k < g.sites.length; k++) { var t = g.sites[k]; if (t !== s && t.owner === o.id && sDwelling(t) && t.done) t.owner = 0; }
  achieve(g, "underhill");
}
/* every 600 ticks: a free cell offered to somebody idle who wants it, the homeless first. and now and then whoever is
   in one says so */
function hlDugPoll(g: Game) {
  var C = hlCells(g), free = false, k, q, pass;
  for (k = 0; k < C.length; k++) if (!hlCellSite(g, C[k].s)) free = true;
  for (pass = 0; pass < 2 && free; pass++) for (k = 0; k < g.peasants.length; k++) {
    q = g.peasants[k];
    if (hlFree(q) && sHasHome(g, q) === (pass === 1) && hlDugout(g, q)) return;
  }
  for (k = 0; k < g.peasants.length; k++) {
    q = g.peasants[k];
    var h = !q.dead && q.sayT <= 0 ? bHome(g, q) : null;
    if (h && h.dug && h.done && bInside(h, q) && hlDie(g, q, 1) < 32) pSay(g, q, "dugout", true);
  }
}

/* -------------------------------------------------------------------
   THE STONE STORE (12.3): a cell nobody lives in, with the heap running
   over (more of it than is drawn), filled with stone off the heap by
   the haulers, up the ladder; and emptied again, down it, when a stage
   or the mending wants stone (hlTry). one cell is always left for a room
   ------------------------------------------------------------------- */
function hlStorePoll(g: Game) {
  var H = g.hill, k, y, j;
  if (H.stage || !((g.rubble || 0) > HL_PILE + M_POCKET.stone)) return;
  for (k = 0; k < g.sites.length; k++) if (g.sites[k].store && !g.sites[k].done) return;
  if (hlStoneWant(g) > 0) return;
  var C = hlCells(g).filter(function (c) { return !hlCellSite(g, c.s); });
  if (C.length < 2) return;
  var c = C[C.length - 1], plan = [];
  for (y = c.base - 1; y > c.base - 1 - HL_STORE_ROWS; y--) for (j = 0; j < 3; j++) {
    var i = y * g.gw + c.xs[j];
    if (g.m[i] !== MAT.EMPTY || (g.bmark && g.bmark[i])) continue;
    var e: PlanCell = bE(g, c.xs[j], y, MAT.RUBBLE, 10 + 2 * (c.base - 1 - y));
    e.res = "stone"; e.cost = 1; e.part = "store";
    plan.push(e);
  }
  if (plan.length < 9) return;
  var s = bNew(g, "hill", null, plan, [Math.min(c.xs[0], c.xs[2]), c.base - HL_STORE_ROWS, Math.max(c.xs[0], c.xs[2]), c.base - 1], { hill: true, store: true, cell: c.s });
  s.stock = {};
  hlCede(g, s);
  feed(g, "the heap is spilling over. some of it is going into the hill", "#c8d0dc", "hillstore");
}
/* a store filled (hlDone): it is kept, done, and mended like anything else if a stone goes missing that was not taken */
function hlStoreDone(g: Game, s: Site, p: Peasant) {
  var st = s.stock || {};
  if (g.hill && st.stone) g.hill.stone += st.stone;
  s.stock = {};
  if (!s.done) { var H = g.hill; if (H) H.stored = (H.stored || 0) + s.plan.length; }
  s.done = true; s.repair = false; s.quiet = false; s.last = g.tick; s.nothing = 0; s.helped = {};
}
/* a store with stone in it */
function hlStoreFull(g: Game) {
  for (var k = 0; k < g.sites.length; k++) {
    var s = g.sites[k];
    if (s.store && s.done && s.plan.some(function (e) { return g.m[e.i] === MAT.RUBBLE; })) return s;
  }
  return null;
}
/* where somebody stands to take stone out of a store: the doorway's floor */
function hlStoreSpot(g: Game, s: Site) { var c = hlCell(g.hill, s.cell); return { x: c.xd, y: c.base - 1 }; }
/* p can walk to store s (asked once per 3,000 ticks each) */
function hlCanStore(g: Game, p: Peasant, s: Site) {
  var c = p.hlStoreNo;
  if (c && c[0] > g.tick && c[2] === s.id) return c[1];
  var sp = hlStoreSpot(g, s), st = navHere(g, p), ok = !!st && hlNav(g, st.x, st.y, sp.x, sp.y);
  p.hlStoreNo = [g.tick + 3000, ok, s.id];
  return ok;
}
/* one tick of fetching stone out of a store for site s (hlTaskRubble, with k.from): up the ladder to its doorway, a
   pocketful off the top of the stack, and on to s. the store goes when it is empty */
function hlTaskStore(g: Game, p: Peasant, k: Task, s: Site) {
  var sto = bSite(g, k.from), H = g.hill;
  if (!s || !sto || !H) { p.task = null; return false; }
  var sp = hlStoreSpot(g, sto), sx = sp.x, sy = sp.y;
  if (Math.abs(sx + 0.5 - p.x) < 1.5 && Math.abs(Math.floor(p.y) - sy) <= 2) {
    var E = sto.plan.slice().sort(function (a, b) { return a.i - b.i; }), room = M_POCKET.stone - (p.stone || 0), n = 0, j;
    for (j = 0; j < E.length && n < room; j++) if (g.m[E[j].i] === MAT.RUBBLE) { heatVanish(g, E[j].i); if (g.bmark) g.bmark[E[j].i] = 0; n++; }
    sto.plan = sto.plan.filter(function (e) { return g.m[e.i] === MAT.RUBBLE; });
    H.storeOut = (H.storeOut || 0) + n;
    if (!sto.plan.length) bRemove(g, g.sites.indexOf(sto));
    if (n) { p.stone = (p.stone || 0) + n; p.rubble = 1; bJoin(g, p, s); } else p.task = null;
    return false;
  }
  ++k.t;
  var left = pathGo(g, p, "store" + sto.id, sx, sy, function (x: number, y: number) { return Math.abs(x - sx) <= 1 && Math.abs(y - sy) <= 2; });
  if (left < 0) p.dir = sx + 0.5 < p.x ? -1 : 1;
  if (k.t > 3000 || pStuck(p, k, left > 0 ? left : Math.abs(sx + 0.5 - p.x))) { p.task = null; p.haulCD = g.tick + 1200; p.hlStoreNo = [g.tick + 3000, false, sto.id]; }
  return false;
}

/* -------------------------------------------------------------------
   A RISE'S ROOM (3.4): a tree stood where a rise goes (or a log fell
   there) is felled, as anybody fells one, for the logs: one at a time,
   and the rise asked again sooner. a sapling is pulled up, as a plant
   ------------------------------------------------------------------- */
function hlRiseClear(g: Game, P) {
  var K = (P.rise || 0) + 1, Zs = hlZ(P, 2 + K), Zp = hlZ(P, 1 + K), W = [], c, u, j, y, x, i, k;
  function look(xx: number, y0: number, y1: number) {
    for (var yy = Math.max(1, y0); yy <= y1; yy++) {
      var ii = yy * g.gw + xx;
      if ((g.m[ii] === MAT.WOOD || g.m[ii] === MAT.SAPLING) && !(g.bmark && g.bmark[ii])) W.push(ii);
    }
  }
  for (c = 14; c < 22; c++) look(hlX(P, c), Zs - 3, Zp - 1);
  for (j = 1; j <= K; j++) for (u = j === K ? 19 : hlExt(K - 1, j) + 1; u <= hlExt(K, j); u++) look(hlX(P, 3 + u), hlZ(P, j + 1), hlZ(P, j) - 1);
  for (u = hlExt(K - 1, 0) + 1; u <= hlExt(K, 0) + 3; u++) look(hlX(P, 3 + u), Zs - 3, hlGx(g, P, 3 + u) - 1);
  if (!W.length) return false;
  for (k = 0; k < W.length; k++) if (g.m[W[k]] === MAT.SAPLING) heatVanish(g, W[k]);
  for (k = 0; k < g.peasants.length; k++) if (!g.peasants[k].dead && g.peasants[k].hlChop && g.peasants[k].task && g.peasants[k].task.kind === "chop") return true;
  /* (the lowest of it, nearest the ground: a tree comes down from its foot) */
  var best = -1;
  for (k = 0; k < W.length; k++) {
    i = W[k]; x = i % g.gw; y = (i / g.gw) | 0;
    if (g.m[i] === MAT.WOOD && pChoppable(g, x, y) && (best < 0 || y > ((best / g.gw) | 0))) best = i;
  }
  if (best < 0) return true;
  var bx = best % g.gw, by = (best / g.gw) | 0;
  var q = hlNearest(g, bx, function (z) { return hlFree(z) && z.hunger < P_HUNGRY && !z.hlWood; });
  if (!q) return true;
  q.task = { kind: "chop", x: bx, y: by, t: 0, act: 0, n: 0, want: true };
  q.hlChop = 1;
  P.fells = (P.fells || 0) + 1;
  return true;
}

/* -------------------------------------------------------------------
   THE TERRACE AND THE GRANARY (5.4, 5.1): a field on the step's tread,
   sown by the hill if nobody has, and reaped into the hall
   ------------------------------------------------------------------- */
/* the field on the terrace, if there is one */
function hlTerrField(g: Game) { for (var k = 0; k < g.sites.length; k++) if (g.sites[k].kind === "farm" && g.sites[k].tread) return g.sites[k]; return null; }
/* every 6,000 ticks: no field on the terrace, the crown up, the village farming and mostly fed: the nearest of four
   idle peasants who can get to the plot plans one, as a village does (ideas.ts iPlanFarm) */
function hlTerrPlan(g: Game) {
  var H = g.hill, k;
  if (!g.know.farm || H.built < 2 || !hlFed(g) || hlTerrField(g)) return;
  var x0 = Math.min(hlX(H, 3), hlX(H, 13)), r = iFarmPlot(g, x0, hlZ(H, 1) - 1);
  if (!r) return;
  var C = g.peasants.filter(function (q) { return hlFree(q) && q.hunger < P_HUNGRY; });
  C.sort(function (a, b) { return Math.abs(a.x - x0) - Math.abs(b.x - x0); });
  var p = null, plan = [];
  for (k = 0; k < C.length && k < 4 && !p; k++) if (iFarmReach(g, C[k], r)) p = C[k];
  if (!p) return;
  for (k = 0; k < r.dig.length; k++) plan.push(bE(g, r.dig[k][0], r.dig[k][1], MAT.EMPTY, 0));
  for (k = 0; k < I_FARM_W; k++) plan.push(bE(g, x0 + k, r.gy[k], MAT.SOIL, 1));
  for (k = 0; k < I_FARM_W; k += 2) plan.push(bE(g, x0 + k, r.gy[k] - 1, MAT.CROP, 2));
  var s = bNew(g, "farm", p, plan, [x0, r.lo - 6, x0 + I_FARM_W - 1, r.hi], { free: true, G: r.lo });
  feed(g, p.name + " is sowing the hill's terrace", "#a8e08a", "plan" + s.id);
  pSay(g, p, "planFarm", true);
  bJoin(g, p, s);
}
/* every 600 ticks: a field on the terrace going in with nobody on it gets somebody (build.ts gives up a field not come
   on in 5,000 ticks) */
function hlTerrPoll(g: Game) {
  var F = hlTerrField(g), k;
  if (!F || F.done) return;
  for (k = 0; k < g.peasants.length; k++) { var t = g.peasants[k].task; if (!g.peasants[k].dead && t && t.site === F.id) return; }
  var C = g.peasants.filter(function (q) { return hlFree(q) && q.hunger < P_HUNGRY; });
  C.sort(function (a, b) { return Math.abs(a.x - F.cx) - Math.abs(b.x - F.cx); });
  for (k = 0; k < C.length && k < 4; k++) if (bUseful(g, C[k], F)) { bJoin(g, C[k], F); return; }
}
/* the granary: the hall's first column, on its floor */
function hlGranXY(g: Game) { var H = g.hill; return H && hlWhole(g) ? { x: hlX(H, 4), y: H.Y1 - 1 } : null; }
/* the ripe ears on field F, nearest column x first: [{x, y, sy (the row to stand on to reach it)}] */
function hlEars(g: Game, F: Site, x: number) {
  var out = [], xx, y;
  for (xx = F.x0; xx <= F.x1; xx++) for (y = F.y0; y <= F.y1; y++) if (g.m[y * g.gw + xx] === MAT.WHEAT) {
    var yy = y;
    while (yy < g.gh - 1 && (g.m[yy * g.gw + xx] === MAT.WHEAT || g.m[yy * g.gw + xx] === MAT.CROP)) yy++;
    out.push({ x: xx, y: y, sy: yy - 1 });
  }
  out.sort(function (a, b) { return Math.abs(a.x - x) - Math.abs(b.x - x) || a.x - b.x; });
  return out;
}
/* every 600 ticks: four ripe ears or more on the terrace, room in the granary, the village mostly fed: the nearest
   idle and well fed peasant who can walk to the field goes to reap (one who cannot is not asked for 3,000 ticks) */
function hlReapPoll(g: Game) {
  var H = g.hill, F = hlTerrField(g), k;
  if (!F || !hlGranXY(g) || (H.grain || 0) >= HL_GRAN || !hlFed(g)) return;
  for (k = 0; k < g.peasants.length; k++) { var t = g.peasants[k].task; if (!g.peasants[k].dead && t && t.kind === "hlreap") return; }
  var E = hlEars(g, F, F.cx);
  if (E.length < HL_REAP) return;
  var C = g.peasants.filter(function (q) { return !q.dead && !q.sleep && !q.task && !q.wade && q.state === "walk" && q.hunger < P_HUNGRY / 2 && !(q.hlReapNo > g.tick); });
  C.sort(function (a, b) { return Math.abs(a.x - F.cx) - Math.abs(b.x - F.cx); });
  for (k = 0; k < C.length && k < 3; k++) {
    var q = C[k], st = navHere(g, q), e = hlEars(g, F, q.x)[0];
    if (st && hlNav(g, st.x, st.y, e.x, e.sy)) {
      q.task = { kind: "hlreap", site: F.id, x: e.x, y: e.y, sy: e.sy, t: 0, act: 0, n: 0, back: 0, at: 0 };
      return;
    }
    q.hlReapNo = g.tick + 3000;
  }
}
/* one tick of reaping: to the ears (counted again on getting there: none left, and it was a trip for nothing), up to
   four of them, each taken as eating takes one so the field sows it again, and into the granary */
function hlTaskReap(g: Game, p: Peasant, k: Task) {
  var H = g.hill, G = hlGranXY(g), F = bSite(g, k.site);
  if (!G || ++k.t > 6000) return iDone(p, false);
  if (k.t === 1) H.reapTrips = (H.reapTrips || 0) + 1;   /* (a trip: counted once it is under way) */
  if (!k.back) {
    if (!F) { if (!k.n) return iDone(p, false); k.back = 1; return false; }
    if (Math.abs(p.x - k.x - 0.5) > 1.5 || Math.abs(Math.floor(p.y) - k.sy) > 1) {
      var kx = k.x, ksy = k.sy;
      if (iWalk(g, p, k, "reap" + F.id, kx, ksy, function (x: number, y: number) { return Math.abs(x - kx) <= 1 && Math.abs(y - ksy) <= 1; })) {
        if (!k.n) return iDone(p, false);
        k.back = 1;
      }
      return false;
    }
    if (!k.at) {
      k.at = 1;
      if (!hlEars(g, F, p.x).length) { H.reapEmpty = (H.reapEmpty || 0) + 1; return iDone(p, false); }
    }
    p.idle = 0; p.pose = (k.act >> 3) & 1 ? "chopB" : null;
    if (++k.act % 30) return true;
    var j = k.y * g.gw + k.x;
    if (g.m[j] === MAT.WHEAT) { heatVacate(g, j); k.n++; }
    var E = k.n < HL_REAP ? hlEars(g, F, p.x) : [];
    if (E.length) { k.x = E[0].x; k.y = E[0].y; k.sy = E[0].sy; }
    else if (k.n) { k.back = 1; k.act = 0; }
    else { H.reapEmpty = (H.reapEmpty || 0) + 1; return iDone(p, false); }
    return true;
  }
  if (Math.abs(p.x - G.x - 0.5) > 1.5 || Math.abs(Math.floor(p.y) - G.y) > 2) {
    if (iWalk(g, p, k, "gran", G.x, G.y, function (x: number, y: number) { return Math.abs(x - G.x) <= 1 && Math.abs(y - G.y) <= 2; })) return iDone(p, false);
    return false;
  }
  H.grain = Math.min(HL_GRAN, (H.grain || 0) + k.n);
  H.reaped = (H.reaped || 0) + k.n;
  if (p.sayT <= 0 || hlDie(g, p, 2) < 128) pSay(g, p, "granary", true);
  return iDone(p, true);
}
/* (peasants.ts pFoodTask, for somebody hungry) nothing to eat found, or nothing nearer than 80 columns while the
   granary is: the granary, if there is any in it, it is within 220 columns and they can walk to it (asked once per
   3,000 ticks) */
function hlGrainFor(g: Game, p: Peasant, t) {
  var H = g.hill, G = hlGranXY(g);
  if (!G || !(H.grain > 0)) return false;
  var far = !!t && Math.abs(t.x - p.x) > 80;
  if (t && !far) return false;
  if (Math.abs(p.x - G.x) > (far ? 80 : 220)) return false;
  var c = p.hlGran;
  if (!(c && c[0] > g.tick)) { var st = navHere(g, p); c = p.hlGran = [g.tick + 3000, !!st && hlNav(g, st.x, st.y, G.x, G.y)]; }
  if (!c[1]) return false;
  p.eatCD = 0;
  p.task = { kind: "hlgrain", t: 0, act: 0, n: 0 };
  return true;
}
/* came away from the granary with nothing eaten (could not get there, say): not asked again for 3,000 ticks */
function hlGrainEnd(g: Game, p: Peasant, k: Task) {
  if (!(k.n > 0)) p.hlGran = [g.tick + 3000, false];
  return iDone(p, k.n > 0);
}
/* one tick of eating from the granary: a sheaf every 30 ticks, up to three */
function hlTaskGrain(g: Game, p: Peasant, k: Task) {
  var H = g.hill, G = hlGranXY(g);
  if (!G || !(H.grain > 0) || ++k.t > 4000) return hlGrainEnd(g, p, k);
  if (Math.abs(p.x - G.x - 0.5) > 1.5 || Math.abs(Math.floor(p.y) - G.y) > 2) {
    if (iWalk(g, p, k, "gran", G.x, G.y, function (x: number, y: number) { return Math.abs(x - G.x) <= 1 && Math.abs(y - G.y) <= 2; })) return hlGrainEnd(g, p, k);
    return false;
  }
  p.idle = 0; p.pose = (k.act >> 3) & 1 ? "eatB" : null;
  if (++k.act % 30) return true;
  H.grain--; H.eaten = (H.eaten || 0) + 1;
  p.hunger = Math.max(0, p.hunger - 900 - lSeason(g, p)); k.n++;
  if (k.n === 1) achieve(g, "harvest");
  if (p.hunger > 300 && k.n < 3 && H.grain > 0) return true;
  return iDone(p, true);
}
/* the granary drawn: a sheaf a pixel, three abreast against the front door, up from the hall's floor */
var HL_SHEAF = [hex32("#e3c25a"), hex32("#cfa640"), hex32("#f0d47a")];
function hlDraw(g: Game) {
  var H = g.hill, n = H ? H.grain || 0 : 0;
  if (!n || !hlWhole(g)) return;
  for (var k = 0; k < n; k++) {
    var j = (H.Y1 - 1 - ((k / 3) | 0)) * g.gw + hlX(H, 4 + (k % 3));
    if (g.m[j] === MAT.EMPTY) g.px[j] = HL_SHEAF[(k * 7) % 3];
  }
}

/* -------------------------------------------------------------------
   THE HALL (5.1): nowhere to sleep, and the hill up: its floor
   ------------------------------------------------------------------- */
/* (build.ts bTaskSleep, for somebody with no home: undefined if it is not to be the hall, else as bTaskSleep) */
function hlUnder(g: Game, p: Peasant, k: Task) {
  var H = g.hill;
  if (!H || !hlWhole(g) || k.hx === -1 || k.t > 1500) return undefined;
  if (k.hx == null) {
    var best = null, bd = 1e9, y = H.Y1 - 1;
    for (var c = 7; c <= 12; c++) {
      var x = hlX(H, c);
      if (!navStand(g, x, y) || g.peasants.some(function (q) { return q !== p && !q.dead && q.sleep > 0 && Math.abs(q.x - x - 0.5) < 1 && Math.abs(q.y - y) < 2; })) continue;
      var d = Math.abs(x + 0.5 - p.x);
      if (d < bd) { bd = d; best = x; }
    }
    if (best == null || bd > 160) { k.hx = -1; return undefined; }
    k.hx = best; k.hy = y;
  }
  ++k.t;
  var hx = k.hx, hy = k.hy;
  if (Math.abs(hx + 0.5 - p.x) < 0.8 && Math.abs(Math.floor(p.y) - hy) <= 1) {
    bNap(g, p); H.naps = (H.naps || 0) + 1;
    if (p.sayT <= 0 || hlDie(g, p, 3) < 128) pSay(g, p, "underHill", true);
    return true;
  }
  var left = pathGo(g, p, "hall" + hx, hx, hy, function (x: number, y: number) { return x === hx && Math.abs(y - hy) <= 1; });
  if (left < 0) p.dir = hx + 0.5 < p.x ? -1 : 1;
  if (pStuck(p, k, left > 0 ? left : Math.abs(hx + 0.5 - p.x))) { k.hx = -1; return undefined; }
  return false;
}

/* -------------------------------------------------------------------
   THE VIEW AND THE ROLL (5.2, 5.3)
   ------------------------------------------------------------------- */
/* where somebody stands on the summit */
function hlSummit(H, p: Peasant) { return { x: hlX(H, 18 + (p.id & 1)), y: hlZ(H, H.built) - 1 }; }
/* the doorways of the cells nobody lives in (a store's will do: the stone is beside it), for a look-out to sit in */
function hlDoorways(g: Game) {
  return hlCells(g).filter(function (c) { var t = hlCellSite(g, c.s); return !t || t.store; }).map(function (c) { return { x: c.xd, y: c.base - 1 }; });
}
/* up the hill: to roll down it (roll), or for the view, from the summit or (spot) a doorway */
function hlGoHill(g: Game, p: Peasant, roll: boolean, spot?) {
  var H = g.hill, W = hlWhole(g), at = spot || hlSummit(H, p);
  p.task = { kind: roll ? "hillroll" : "hilllook", site: W.id, t: 0, act: 0, x: at.x, y: at.y, door: spot ? 1 : 0 };
  if (roll) H.rollTrips = (H.rollTrips || 0) + 1; else H.lookTrips = (H.lookTrips || 0) + 1;
}
/* (mines.ts mGoLookout, for somebody bored) the hill, when it is up and nobody is looking out from it, unless a free
   tower nearer stands at least as high. one time in two, a doorway, if there is one nobody lives in */
function hlGoLook(g: Game, p: Peasant) {
  var H = g.hill, W = hlWhole(g), k;
  if (!hlUp(g) || p.hunger > P_HUNGRY || mCrew(g, "hilllook", W.id) || Math.abs(W.cx - p.x) > 400) return false;
  var sy = hlZ(H, H.built), dw = Math.abs(W.cx - p.x), T = mSites(g, "tower", true);
  for (k = 0; k < T.length; k++) if (Math.abs(T[k].cx - p.x) < dw && !mCrew(g, "lookout", T[k].id) && T[k].T <= sy) return false;
  var D = hlDoorways(g);
  hlGoHill(g, p, false, D.length && hlDie(g, p, 4) < 128 ? D[hlDie(g, p, 5) % D.length] : null);
  return true;
}
/* one tick of going up the hill and looking out from it (360 ticks, then one time in two a roll down the back), or of
   going up to roll (a look of 60 ticks first). given up after 6,000 ticks, or on a walk that fails; a look-out comes
   down hungry, a roller only very hungry */
function hlTaskHill(g: Game, p: Peasant, k: Task) {
  var H = g.hill, W = hlWhole(g);
  if (!H || !W || W.id !== k.site || ++k.t > 6000 || p.hunger > P_HUNGRY * (k.kind === "hillroll" ? 2 : 1)) return iDone(p, false);
  if (!k.door) { var sm = hlSummit(H, p); k.x = sm.x; k.y = sm.y; }   /* (a storey gone up meanwhile: the new summit) */
  var sx = k.x, sy = k.y;
  if (Math.abs(p.x - sx - 0.5) > 1 || Math.floor(p.y) !== sy) {
    if (iWalk(g, p, k, "hill" + sx + "," + sy, sx, sy, function (x: number, y: number) { return Math.abs(x - sx) <= 1 && y === sy; })) iDone(p, false);
    return false;
  }
  p.idle = 0; p.pose = "stand"; k.act++;
  if (k.act % 150 === 1) p.dir = k.act % 300 === 1 ? -H.b : H.b;
  if (k.act === 20) pSay(g, p, hlDie(g, p, 6) < 128 ? "summit" : "lookout", true);
  if (k.kind === "hillroll" && k.act > 60) { H.rollUp = (H.rollUp || 0) + 1; p.bored = 0; iDone(p, true); hlRollGo(g, p, 0); return false; }
  if (k.kind === "hilllook" && k.act > 360) {
    H.lookUp = (H.lookUp || 0) + 1; p.bored = 0; iDone(p, true);
    if (!k.door && hlDie(g, p, 7) < 128 && !(p.tired > B_SLEEPY * 0.8)) hlRollGo(g, p, 0);
    return false;
  }
  return true;
}
/* off the back: on their back, going at 0.9 a tick towards the back of the hill, slowing on the grass; over a lip they
   drop to the ledge below. n: ledges rolled on from so far */
function hlRollGo(g: Game, p: Peasant, n: number) {
  var H = g.hill;
  p.hlRoll = n + 1; p.slip = 30; p.ivx = H.b * 0.9; p.idle = 0; p.pose = null; p.jumping = false;
  if (!n) { H.rolls = (H.rolls || 0) + 1; pSay(g, p, "roll", true); }
  else H.rollLedges = (H.rollLedges || 0) + 1;
}
/* (peasants.ts pSlide) a roller has stopped: still on the hill, over its ground, and nobody on the ledge below, they
   roll on (to eight times); otherwise that was the bottom */
function hlRollStop(g: Game, p: Peasant) {
  var H = g.hill, n = p.hlRoll - 1;
  p.hlRoll = 0;
  if (!H) return;
  if (p.stun > 0) H.rollStun = (H.rollStun || 0) + 1;
  var c = (Math.floor(p.x) - hlX(H, 0)) * H.b, fy = Math.floor(p.y);
  var below = g.peasants.some(function (q) { return q !== p && !q.dead && Math.abs(q.x - p.x - H.b * 3) < 4 && q.y > p.y && q.y < p.y + 14; });
  if (c >= 0 && c <= H.W + 3 && fy < H.Y1 - 2 && n + 1 < HL_ROLLS && !below) { hlRollGo(g, p, n + 1); return; }
  if (fy >= H.Y1 - 2) H.rollDown = (H.rollDown || 0) + 1;
  pSay(g, p, "rolled", true);
}
/* every 600 ticks, fewer than two on their way up to roll or rolling: somebody only amusing themselves (wandering
   about, watching something), fed, not tired,
   within 400 columns, who can walk to the summit from where they stand (one who cannot is not asked for 3,000 ticks),
   goes and rolls down it; or, one time in three with nobody looking out from it, goes up for the view */
function hlRollPoll(g: Game) {
  if (!hlUp(g)) return;
  var H = g.hill, W = hlWhole(g), n = 0, k, q, tries = 0;
  for (k = 0; k < g.peasants.length; k++) { q = g.peasants[k]; if (!q.dead && (q.hlRoll || (q.task && q.task.kind === "hillroll"))) n++; }
  /* (not while a great work, the furnace or the kiln wants hands: hlYield) */
  if (n >= 2 || hlYield(g)) return;
  /* (only somebody already amusing themselves: one with nothing to do yet may be about to take up work, and is left to) */
  var C = g.peasants.filter(function (z) { return !z.dead && !z.sleep && (z.task && I_FUN[z.task.kind] && z.task.kind !== "chop" && z.task.kind !== "lookout") && !z.wade && z.state === "walk" && z.hunger < P_HUNGRY && !(z.tired > B_SLEEPY * 0.6) && Math.abs(z.x - W.cx) < 400 && !(z.hlRollNo > g.tick); });
  C.sort(function (a, b) { return Math.abs(a.x - W.cx) - Math.abs(b.x - W.cx); });
  for (k = 0; k < C.length && tries < 3; k++, tries++) {
    q = C[k];
    var st = navHere(g, q), sm = hlSummit(H, q);
    if (st && hlNav(g, st.x, st.y, sm.x, sm.y)) { hlGoHill(g, q, !!mCrew(g, "hilllook", W.id) || hlDie(g, q, 8) >= 85); return; }
    q.hlRollNo = g.tick + 3000;
  }
}
/* the hill's errands (mines.ts mTask) */
function hlTask(g: Game, p: Peasant, k: Task) {
  if (k.kind === "hlreap") return hlTaskReap(g, p, k);
  if (k.kind === "hlgrain") return hlTaskGrain(g, p, k);
  return hlTaskHill(g, p, k);
}
/* (build.ts bJoin) somebody on their way up the hill for the view or a roll */
function hlUpTrip(k: Task) { return !!k && (k.kind === "hillroll" || k.kind === "hilllook"); }
/* (peasants.ts pWalk: what wading through the shallows does not make them drop) any of the hill's errands */
function hlErrand(k: Task) { return !!k && (k.kind === "hillroll" || k.kind === "hilllook" || k.kind === "hlreap" || k.kind === "hlgrain"); }

/* -------------------------------------------------------------------
   BUILD TICKS (build.ts buildStep): the window search, a step a call
   ------------------------------------------------------------------- */
/* a room in the hill is nine rows high over its bed: a grain of sand at the feet of somebody on it (come in at the door,
   or down from a storey going up overhead) and they cannot climb out over it under the ceiling. whoever is in a room and
   finds sand at their feet kicks it out: every grain in the room goes into the hill's sand */
function hlRoomSand(g: Game) {
  for (var k = 0; k < g.peasants.length; k++) {
    var p = g.peasants[k];
    if (p.dead || !(p.buried > 0)) continue;
    for (var j = 0; j < g.sites.length; j++) {
      var s = g.sites[j];
      if (!s.dug || p.x < s.x0 || p.x > s.x1 + 1 || p.y < s.y0 || p.y > s.F) continue;
      for (var y = s.y0 + 1; y < s.F; y++) for (var x = s.x0; x <= s.x1; x++) {
        var i = y * g.gw + x;
        if (g.m[i] === MAT.SAND || g.m[i] === MAT.TURF) { heatVanish(g, i); if (g.hill) g.hill.sand++; }
      }
    }
  }
}
function hlBuildTick(g: Game) {
  if (g.hill) hlRoomSand(g);
  /* (a window found, or being looked for, while the hill was wanted, and it is not now: let go of) */
  if ((g.hillRoom || g.hillFind) && !hlWantRoom(g)) { delete g.hillRoom; delete g.hillFind; }
  if (g.hillFind) hlFindStep(g);
  else if (g.hillWalk) hlWalkStep(g);
  else if (hlWantRoom(g) && !(g.hillRoomT > g.tick)) { hlPrune(g.hillNoWin, g.tick); g.hillFind = { R: HL_RMAX }; hlFindStep(g); }
  if (g.tick % 600 === 0) hlStep(g);
  else if (g.rubblePile && g.rubblePile.some(function (i) { return g.m[i] !== MAT.RUBBLE; })) hlPileSync(g);
}

/* -------------------------------------------------------------------
   A NEW WORLD
   ------------------------------------------------------------------- */
var HL_GKEYS = ["rubbleSeek", "hillYieldT", "hillMind", "hillShort", "rubbleReachT", "rubble", "rubbleIn", "rubbleX", "rubbleY", "rubbleL", "rubbleDir", "rubbleNo", "rubbleBad", "rubblePile", "rubbleSite",
  "rubbleHead", "rubbleFail", "hill", "hillFind", "hillRoom", "hillRoomT", "hillPoss", "hillPossT", "hillNoWin", "hillGone",
  "hillKnowT", "hillPlanT", "hillPitT", "hillWalk", "hillPlanOk", "hillPlanX", "hillNoRoomT", "hillDrops", "hillDropX"];
/* the world cleared (world.ts sandClear): the heap and the hill go with it, and the turf's lists */
function hlClearWorld(g: Game) {
  for (var k = 0; k < HL_GKEYS.length; k++) delete g[HL_GKEYS[k]];
  turfClear(g);
}
/* a new village (ideas.ts ideasReset) */
function hlReset(g: Game) { hlClearWorld(g); }
