/* =====================================================================
   PLEASAND  --  paths.ts

   finding the way. a peasant going somewhere on purpose (to a tree, a
   building site, its bed) used to walk straight at it, and give up at
   the first wall. now it looks for a route first.

   the map is the places a peasant could stand: room for its body, and
   something under its feet (or water to swim in). the ways between them
   are the ways a peasant really moves, worked out with the same rules
   as the walking: a step along (up to three up, two down), walking off
   an edge, a leap over a gap, a jump up a ledge, a ladder, a ninja rope
   up a wall, a swim, straight up through a tree (or down through it). each has a cost, so a route goes round by the
   stairs rather than up the rope, and over the bridge rather than
   through the pond, and nowhere near anything that burns or dissolves.

   the search is A*, on the grid itself, capped so that a peasant who
   cannot get somewhere finds out quickly. the route is a list of
   standing places; following it just means facing the next one and
   walking, and telling the walking which move the route had in mind
   (so a jump is jumped, not turned back from). it is planned again now
   and then, and whenever they wander off it: the world is falling sand,
   and routes do not last.
   ===================================================================== */
"use strict";

/* (what this file keeps in g) */
interface Game {
  navSeen?: Uint32Array; navShut?: Uint32Array; navCost?: Float32Array; navFrom?: Int32Array; navHow?: Int8Array;
  navHeapI?: Int32Array; navHeapF?: Float32Array; navGen?: number; navLad?: Int16Array; seenAt?: Uint32Array;
}
/* (what this file keeps on a villager) */
interface Peasant {
  nav?: any; ladNo?: any;
}

var NAV_CAP = 4000;                 /* places looked at, at most, per search */
var NAV_REPLAN = 240;               /* ticks a route is trusted for */
var NAV_NOROPE = false;             /* set while looking for a route for somebody who cannot use a rope just now */
var NAV_NOLEAP = false;             /* and for somebody burning: no leaps, no ladders */
var NAV_PLAIN = false;              /* and for a way that must be walked: no leaps (skyward.ts navPlain) */
var NAV_COLD = false;               /* and for somebody chilled through: no jump, leap, rope, hook or climb up (hardy.ts) */
var NAV_LADNO = null;               /* and for somebody a ladder would not have: {column: until}, no climbing it (build.ts bClimbStart) */
var NAV_HOTOK = false;              /* (while finding where a burning peasant starts from: hot ground will do) */
var NAV_WETOK = false;              /* (while finding where a swimmer starts from, under an overhang: the bottom will do. navHere) */
var NAV_WETX = -1, NAV_WETY = 0;    /* (and a route from there: the bottom a stroke or two either side of it will do too. pathGo) */
var NAV_MOVES = ["walk", "drop", "leap", "jump", "rope", "ladder", "hook", "up", "down", "abseil", "swing", "cross"];
var NAV_WALK = 0, NAV_DROP = 1, NAV_LEAP = 2, NAV_JUMP = 3, NAV_ROPE = 4, NAV_LADDER = 5, NAV_HOOK = 6, NAV_UP = 7, NAV_DOWN = 8, NAV_ABSEIL = 9, NAV_SWING = 10, NAV_CROSS = 11;
var NAV_ABSEIL_MAX = 135;           /* the longest way down a rope there is: all of it, paid out (peasants.ts pRopeStep) */
var NAV_SWING_OUT = { x: 0, y: 0 };

/* could a peasant stand with its feet at (x, y): 1 on something solid, 2 swimming at the top of some water, 0 not */
function navStand(g: Game, x: number, y: number) {
  if (x < 1 || x > g.gw - 2 || y < 9 || y >= g.gh) return 0;
  /* (in the middle of a search, the world stands still: each place is looked at once, and then remembered. navFind) */
  if (NAV_SG && NAV_SGG === g && NAV_SHOT === NAV_HOTOK && !P_SINK && !NAV_WETOK) {
    var i = y * g.gw + x, v = NAV_SM[i];
    if ((v >>> 2) === NAV_SG) return v & 3;
    v = navStand1(g, x, y);
    NAV_SM[i] = NAV_SG * 4 + v;
    return v;
  }
  return navStand1(g, x, y);
}
/* what one search has found out so far about where they could stand: NAV_SG (the search, 0 outside one) times four, plus
   navStand's answer, by cell. the world it was found in is that search's (NAV_SGG, NAV_SHOT), and is not kept after it */
var NAV_SM = null, NAV_SG = 0, NAV_SN = 0, NAV_SGG = null, NAV_SHOT = false, NAV_NOGR = false;
var NAV_DEAD: Uint32Array = null, NAV_DEAD_GEN = 0, NAV_DEAD_HIT = false, NAV_POPPED: Int32Array = null, NAV_POP_N = 0;
var NAV_DEAD_BUF: Uint32Array = null, NAV_DEAD_SEQ = 0;
/* per-column topmost P_BODYM (NAV_CB) and topmost/bottommost P_SOFT (NAV_CS/NAV_CE), lazily filled during a navFind search.
   and topmost of what a hook bites in (NAV_CT: pSolid, grates aside) */
var NAV_CG: Uint32Array = null, NAV_CB: Int16Array = null, NAV_CS: Int16Array = null, NAV_CE: Int16Array = null, NAV_CT: Int16Array = null;
var NAV_HOOK_OUT = { top: 0, stand: 0, h: 0 };
/* how the last search ended, when it found nothing: NAV_ALL, every place it could get to looked at (so there is no way,
   as the world stands and with the moves it was let use), else it ran out of looking first; and NAV_CLOSE, the place it
   came to nearest where it was aiming (-1: none, or nowhere to aim) */
var NAV_ALL = false, NAV_CLOSE = -1;
function navColFill(g: Game, x: number) {
  var m = g.m, gw = g.gw, gh = g.gh, r, j = x, b = gh, s = gh, e = -1, t = gh, c;
  for (r = 0; r < gh; r++, j += gw) {
    c = m[j];
    if (c !== 0) {
      if (t === gh && SOLID[c] === 1 && !P_PASS[c]) t = r;
      if (P_BODYM[c]) { b = r; break; }
      if (P_SOFT[c]) { if (s === gh) s = r; e = r; }
    }
  }
  for (r++, j += gw; r < gh; r++, j += gw) {
    if (P_SOFT[m[j]]) { if (s === gh) s = r; e = r; }
  }
  NAV_CB[x] = b; NAV_CS[x] = s; NAV_CE[x] = e; NAV_CT[x] = t; NAV_CG[x] = NAV_SG;
}
function navStand1(g: Game, x: number, y: number) {
  if (NAV_SG && NAV_SGG === g && NAV_NOGR && !P_SINK && x >= 1 && x < g.gw - 1 && y >= 8 && y < g.gh - 1) {
    var m = g.m, gw = g.gw, j = y * gw + x, jb = j + gw, fm = NAV_FOOTM;
    var f0 = fm[m[jb]], f1 = fm[m[jb - 1]], f2 = fm[m[jb + 1]], wet = WET[m[jb]];
    if (!(f0 | f1 | f2 | wet)) return 0;
    if (P_BODYM[m[j]] || P_BODYM[m[j - 3 * gw]] || P_BODYM[m[j - 6 * gw]] || P_BODYM[m[j - 8 * gw]]) return 0;
    if (NAV_BADM[m[jb]] || NAV_BADM[m[j]] || NAV_BADM[m[j - 4 * gw]] || NAV_BADM[m[j - 7 * gw]]) return 0;
    if (m[jb - 1] === MAT.DRAIN || m[jb + 1] === MAT.DRAIN) return 0;
    if (!NAV_HOTOK && (g.T[jb] > P_SCALD || g.T[j - 3 * gw] > P_SCALD)) return 0;
    if (g.wAny) {
      if (P_BODYM[m[j - gw]] || P_BODYM[m[j - 2 * gw]]) return 0;
      if (!NAV_WETOK) {
        var j7 = j - 7 * gw, cw = m[j7];
        if ((LIQUID[cw] === 1 || (P_LEAF[cw] === 1 && (WET[m[j7 - 1]] === 1 || WET[m[j7 + 1]] === 1 || WET[m[j7 - gw]] === 1))) &&
            cw !== MAT.LAVA && !(NAV_WETX >= 0 && Math.abs(x - NAV_WETX) <= 2 && Math.abs(y - NAV_WETY) <= 3)) return 0;
      }
    }
    if (f0 === 1 || f1 === 1 || f2 === 1 ||
        (f0 === 2 && pFootOut(m, jb, gw)) || (f1 === 2 && pFootOut(m, jb - 1, gw)) || (f2 === 2 && pFootOut(m, jb + 1, gw))) return 1;
    if (wet && !LIQUID[m[j]]) return 2;
    return 0;
  }
  if (!pRoom(g, x, y) || navHazard(g, x, y)) return 0;
  /* (pRoom looks at four rows of them, not all nine: a slab a cell thick at their knees slips between, the roof of a
     furnace's hearth say, and a route goes in at its mouth and up through it, where nobody can follow. a village with
     great works going on looks there too; one with none finds its way as it always did) */
  if (g.wAny) {
    if (x >= 0 && x < g.gw && y >= 2 && y < g.gh && pNoGrCol(g, x)) { if (P_BODYM[g.m[(y - 1) * g.gw + x]] || P_BODYM[g.m[(y - 2) * g.gw + x]]) return 0; }
    else if (pBody(g, x, y - 1) || pBody(g, x, y - 2)) return 0;
  }
  /* (not on the bottom with their head under: whoever is there swims, up and off it, and goes nowhere along it.
     peasants.ts pStep. the way across is along the top. where there are great works) */
  var gr = pGround(g, x, y);
  if (g.wAny && !NAV_WETOK && y >= 7 && pWater(g, x, y - 7) && pCell(g, x, y - 7) !== MAT.LAVA &&
      !(NAV_WETX >= 0 && Math.abs(x - NAV_WETX) <= 2 && Math.abs(y - NAV_WETY) <= 3)) return 0;
  if (gr) return 1;
  if (WET[pCell(g, x, y + 1)] && !LIQUID[pCell(g, x, y)]) return 2;
  return 0;
}
/* somewhere they would rather not be: fire, lava, acid or a drain in or under them, or ground too hot to stand on */
function navBad(c: number) { return HOT[c] || c === MAT.ACID || c === MAT.DRAIN || c === MAT.CARAMEL; }   /* (caramel runs hot: sundries.ts) */
/* a drain where they stand, under them, or under either side: it has them (peasants.ts pStep) */
function navDrainAt(g: Game, x: number, y: number) {
  return pCell(g, x, y) === MAT.DRAIN || pCell(g, x, y + 1) === MAT.DRAIN || pCell(g, x - 1, y + 1) === MAT.DRAIN || pCell(g, x + 1, y + 1) === MAT.DRAIN;
}
/* anything that would kill a peasant (navBad), within r cells of anywhere their body would be, standing at (x, y) */
function navLethalNear(g: Game, x: number, y: number, r: number) {
  for (var dx = -r; dx <= r; dx++) for (var dy = -9 - r; dy <= 1 + r; dy++) if (navBad(pCell(g, x + dx, y + dy))) return true;
  return false;
}
/* (NAV_BADM: navBad, by material) */
var NAV_BADM = new Uint8Array(NMAT);
(function () { for (var c = 0; c < NMAT; c++) NAV_BADM[c] = navBad(c) ? 1 : 0; })();
function navHazard(g: Game, x: number, y: number) {
  /* (all five rows in the grid: the same looks, straight off it, in the same order) */
  if (x >= 1 && x < g.gw - 1 && y >= 7 && y < g.gh - 1) {
    var m = g.m, gw = g.gw, j = y * gw + x;
    if (NAV_BADM[m[j + gw]] || NAV_BADM[m[j]] || NAV_BADM[m[j - 4 * gw]] || NAV_BADM[m[j - 7 * gw]]) return true;
    if (m[j + gw - 1] === MAT.DRAIN || m[j + gw + 1] === MAT.DRAIN) return true;
    return !NAV_HOTOK && (g.T[j + gw] > P_SCALD || g.T[j - 3 * gw] > P_SCALD);
  }
  return navDrainAt(g, x, y) || navBad(pCell(g, x, y + 1)) || navBad(pCell(g, x, y)) || navBad(pCell(g, x, y - 4)) || navBad(pCell(g, x, y - 7)) ||
         (!NAV_HOTOK && (pHotAt(g, x, y + 1) || pHotAt(g, x, y - 3)));   /* (where a burning peasant starts from may be hot: NAV_HOTOK) */
}

/* every way on from (x, y), as add(x, y, cost, move) */
function navEdges(g: Game, x: number, y: number, add) {
  var s, j, inSearch = NAV_SG && NAV_SGG === g, noGr = inSearch ? NAV_NOGR : pNoGr(g);
  var m = g.m, gw = g.gw, gh = g.gh;
  if (g.works) walkEdges(g, x, y, add);
  /* (no grates (pNoGr), nobody sinking (as in a search: navFind), and every row the ways either side look at in the grid,
     but for the rope's, which navSidesQ sees to: the same looks, cell by cell straight off it. no grates now is no grates
     to the end of the search, which changes nothing; and with grates, or a cache from before, the slow looks fill it as
     they always did) */
  if (!P_SINK && x >= 1 && x <= gw - 2 && y >= P_JUMP + 8 && y + 4 < gh && noGr) navSidesQ(g, x, y, add);
  else navSides(g, x, y, add);
  /* the end of a ledge overhead: hook it and climb up past it (pTryHook) */
  if (!NAV_NOROPE) {
    if (noGr && y >= 0 && y < gh) {
      if (y >= 14) {
        var jh = (y - 9) * gw + x;
        if (!P_BODYM[m[jh]] && !P_BODYM[m[jh - gw]] && !P_BODYM[m[jh - 2 * gw]] &&
            !P_BODYM[m[jh - 3 * gw]] && !P_BODYM[m[jh - 4 * gw]] && !P_BODYM[m[jh - 5 * gw]]) {
          var j0 = y * gw + x;
          for (s = -1; s <= 1; s += 2) {
            var hcx = x + s;
            if (hcx < 1 || hcx > gw - 2 || P_BODYM[m[j0 + s]] || P_BODYM[m[j0 - gw + s]]) continue;
            if (inSearch && NAV_CG[hcx] === NAV_SG && NAV_CB[hcx] > y - 2) continue;
            var hk = pHookGeom(g, x, y, s, NAV_HOOK_OUT);
            if (hk && navStand(g, hcx, hk.stand)) skyNoJump(g, x, hk.stand, s) || add(hcx, hk.stand, 25 + hk.h * 0.6, NAV_HOOK);
          }
        }
      }
    } else {
      for (s = -1; s <= 1; s += 2) {
        var hk2 = pHookGeom(g, x, y, s, NAV_HOOK_OUT);
        if (hk2 && navStand(g, x + s, hk2.stand)) skyNoJump(g, x, hk2.stand, s) || add(x + s, hk2.stand, 25 + hk2.h * 0.6, NAV_HOOK);   /* (nor over a fatal drop: skyward.ts) */
      }
    }
  }
  /* up through a bush or a tree overhead, onto the top of it (pTryUp), and down through the one underfoot (pTrySink) */
  var up = -1;
  if (inSearch && noGr && x >= 0 && x < gw && y < gh) {
    if (NAV_CG[x] !== NAV_SG) navColFill(g, x);
    if (NAV_CS[x] <= y - 3 && NAV_CE[x] >= (y > 44 ? y - 44 : 0)) up = navUp(g, x, y);
  } else up = navUp(g, x, y);
  if (up >= 0 && (y - up <= P_JUMP || !NAV_NOROPE)) add(x, up, y - up <= P_JUMP ? 4 + (y - up) * 0.3 : 25 + (y - up) * 0.6, NAV_UP);   /* (higher than a jump: the rope) */
  if ((x >= 0 && x < gw && y >= 0 && y + 1 < gh) ? P_SOFT[m[(y + 1) * gw + x]] : P_SOFT[pCell(g, x, y + 1)]) {
    var dn = navSink(g, x, y);
    if (dn >= 0) add(x, dn, 2 + (dn - y) * 0.25 + (dn - y > 34 ? 40 : 0), NAV_DOWN);
  }
  /* a ladder, up from the foot of it to wherever it lets them off at the top. (not burning: they would let go of it.
     build.ts bClimbStep) */
  var cx = NAV_NOLEAP ? -1 : bLadderNear(g, x, y);
  if (cx >= 0 && NAV_LADNO && NAV_LADNO[cx] > g.tick) cx = -1;   /* (a ladder that would not have them on it, a while ago) */
  if (cx >= 0 && (g.know.storey || g.know.deck) && sLadderHot(g, cx, y)) cx = -1;   /* (a flat's ladder, with a fire at it: storeys.ts) */
  if (cx >= 0) {
    var m = g.m, gw = g.gw;
    if (noGr && cx < gw && y < g.gh) {
      for (j = y; j > 0 && m[j * gw + cx] === MAT.LADDER && (j < 9 || !P_BODYM[m[(j - 9) * gw + cx]]); j--);
      if (m[j * gw + cx] === MAT.LADDER) j = y;
    } else {
      for (j = y; j > 0 && pCell(g, cx, j) === MAT.LADDER && !pBody(g, cx, j - 9); j--);
      if (pCell(g, cx, j) === MAT.LADDER) j = y;   /* something overhead: the climber would stop under it (bClimbStep) */
    }
    /* (a ladder with a lift on it is a good deal quicker: mines.ts) */
    var lift = navLift(g, cx, y), rate = lift ? 0.3 : 1.2;
    if (j < y - 3) for (s = -1; s <= 1; s += 2) {
      var landing = bLanding(g, cx, j, s);
      if (landing === j && lift && SKYWARD && SKY_TOWERS && g.know.deck && !NAV_PLAIN && !navStand(g, cx + 2 * s, j))
        landing = navLiftSurface(g, cx + 2 * s, j);
      if (landing >= 0 && navStand(g, cx + 2 * s, landing)) add(cx + 2 * s, landing, 2 + (y - landing) * rate, NAV_LADDER, cx);
    }
  }
  /* and down one, from beside the top of it */
  for (s = -1; s <= 1 && !NAV_NOLEAP; s += 2) {
    /* (bLadderMid, straight off the grid when the cell is in it) */
    if (x + s >= 0 && x + s < g.gw && y + 1 >= 0 && y + 1 < g.gh) { j = (y + 1) * g.gw + x + s; cx = g.m[j] === MAT.LADDER ? x + s - (g.aux[j] - 1) : -1; }
    else cx = bLadderMid(g, x + s, y + 1);
    var head = y;
    if (cx < 0 && SKY_LANDINGS && SKYWARD && g.know.deck && pCell(g, x, y + 1) === MAT.SAND) {
      var ladder = bLadderMid(g, x + s, y + 2);
      if (ladder === x + 2 * s && bSandStep(g, ladder, y + 1, -s)) { cx = ladder; head++; }
    }
    if (cx < 0 || (NAV_LADNO && NAV_LADNO[cx] > g.tick)) continue;
    if (cx < g.gw && y >= 0) {
      var m2 = g.m, gw2 = g.gw, gh2 = g.gh;
      for (j = head; j + 1 < gh2 && m2[(j + 1) * gw2 + cx] === MAT.LADDER; j++);
    } else {
      for (j = head; pCell(g, cx, j + 1) === MAT.LADDER && j < g.gh; j++);
    }
    if (j > y + 3 && navStand(g, cx, j)) add(cx, j, 2 + (j - y) * (navLift(g, cx, j) ? 0.3 : 1.2), NAV_LADDER, cx);
  }
}
/* A mine can flood above its lift. The climber steps off under water
   and swims up. Only offer the surface when the whole way is open. */
function navLiftSurface(g: Game, x: number, y: number) {
  if (!WET[pCell(g, x, y - 7)] || !WET[pCell(g, x, y)]) return -1;
  for (var j = y; j >= y - 12 && j >= 9; j--) {
    if (pBlocked(g, x, j) || pBody(g, x, j - 8) || navHazard(g, x, j)) return -1;
    if (!WET[pCell(g, x, j)]) return navStand(g, x, j) ? j : -1;
  }
  return -1;
}
/* With water over a narrow hatch a walker paddles onto the far edge
   before falling through. Take the ladder from beside the opening,
   including at a lookout lift. Wide valleys always use the lift. */
function navNoDrop(g: Game, x: number, y: number) {
  if (pCell(g, x, y + 1) !== MAT.LADDER || !g.know.deck) return false;
  var wet = SKYWARD && SKY_SAFETY && WET[pCell(g, x, y)] && pGround(g, x - 1, y) && pGround(g, x + 1, y);
  if (wet && bDeckHead(g, x, y + 1)) return true;
  if (!skyWide(g) && !wet) return false;
  var lift = mLiftAt(g, x, y);
  return lift && lift.top === y + 1;
}
/* the lifts there are, for a search: mLiftAt's answer, from a list of the lifts built and standing, made at the first
   ladder the search comes to, in the order of the sites. a search changes nothing, so the sites and the lifts' columns
   and rows are as they were when it began; the list goes when it ends (navFind), and the next search makes its own.
   outside a search, mLiftAt itself */
var NAV_LIFTS = null;
function navLift(g: Game, cx: number, y: number) {
  if (!NAV_SG || NAV_SGG !== g) return !!mLiftAt(g, cx, y);
  var L = NAV_LIFTS, k;
  if (L === null) {
    L = NAV_LIFTS = [];
    for (k = 0; k < g.sites.length; k++) { var s = g.sites[k]; if (s.kind === "lift" && s.done) L.push(s.col, s.top, s.bot); }
  }
  for (k = 0; k < L.length; k += 3) if (L[k] === cx && y >= L[k + 1] - 1 && y <= L[k + 2] + 1) return true;
  return false;
}
/* (pFoot's look at the material under their feet, with nobody sinking and no grates: 1 something to stand on, 2 something
   soft, which holds them up only with their feet out of anything soft, 0 nothing) */
var NAV_FOOTM = (function () {
  var t = new Uint8Array(NMAT);
  for (var c = 0; c < NMAT; c++) t[c] = SOLID[c] === 1 && !P_PASS[c] ? (P_SOFT[c] ? 2 : 1) : 0;
  t[MAT.QUICKSILVER] = 2;   /* (peasants.ts P_FOOTM) */
  return t;
})();
/* pRoom, pFoot and pGround with their feet at cell j, for navSidesQ: no grates, nobody sinking, and the rows in the grid */
function navRoomQ(m: Uint8Array, gw: number, j: number) { return !P_BODYM[m[j]] && !P_BODYM[m[j - 3 * gw]] && !P_BODYM[m[j - 6 * gw]] && !P_BODYM[m[j - 8 * gw]]; }
function navFootQ(m: Uint8Array, gw: number, j: number) {
  var f = NAV_FOOTM[m[j + gw]];
  return f === 1 || (f === 2 && pFootOut(m, j + gw, gw));
}
function navGroundQ(m: Uint8Array, gw: number, j: number) {
  var fm = NAV_FOOTM, jb = j + gw, f0 = fm[m[jb]], f1 = fm[m[jb - 1]], f2 = fm[m[jb + 1]];
  if (f0 === 1 || f1 === 1 || f2 === 1) return true;
  if (!(f0 | f1 | f2)) return false;
  return (f0 === 2 && pFootOut(m, jb, gw)) || (f1 === 2 && pFootOut(m, jb - 1, gw)) || (f2 === 2 && pFootOut(m, jb + 1, gw));
}
/* navSides, with no grates (pNoGr), nobody sinking, 1 <= x <= gw - 2 and rows y - 18 to y + 4 in the grid (navEdges): the
   same looks in the same order, pStepUp's, pDuckUnder's, pBody's, pRoom's, pGround's and pSolid's straight off the grid.
   the rope looks up to 54 rows over their feet: straight off the grid too when those are in it, and as before when not */
function navSidesQ(g: Game, x: number, y: number, add) {
  var m = g.m, gw = g.gw, gh = g.gh, fm = NAV_FOOTM, s, nx, k, f, d, dy, ny, j, jj, top, c, lx, hit, dn, room;
  for (s = -1; s <= 1; s += 2) {
    nx = x + s;
    if (nx < 1 || nx > gw - 2) continue;
    /* along: up to three up (pStepUp) */
    for (k = 0, f = -1; k <= 3; k++) {
      j = (y - k) * gw + nx;
      if (!navRoomQ(m, gw, j)) continue;
      if (f < 0) f = k;
      if (!P_SOFT[m[j]] || navFootQ(m, gw, j)) break;
    }
    if (k > 3) k = f < 0 ? 4 : f;
    if (k <= 3) {
      ny = y - k;
      if (!navGroundQ(m, gw, ny * gw + nx)) for (d = 1; d <= 2; d++) { j = (ny + d) * gw + nx; if (navGroundQ(m, gw, j) && navRoomQ(m, gw, j)) { ny += d; break; } }
      c = navStand(g, nx, ny);
      if (c) { add(nx, ny, c === 2 ? 3 : 1, NAV_WALK); continue; }
      /* off the edge (pBody(nx, ny + d - 1): a row in the grid, as ny + d is). further than a fall: down a rope */
      for (d = 1, j = ny * gw + nx; d <= NAV_ABSEIL_MAX; d++, j += gw) {
        if (ny + d >= gh || P_BODYM[m[j]]) { d = 999; break; }
        if (ny + d + 1 < gh) {
          var jb = j + gw + gw;
          if (!(fm[m[jb]] | fm[m[jb - 1]] | fm[m[jb + 1]] | WET[m[jb]])) continue;
        }
        if (navStand(g, nx, ny + d)) break;
      }
      if (d <= 76) {
        if (d <= 6) add(nx, ny + d, 1 + d * 0.2, NAV_WALK);
        else if (!navNoDrop(g, nx, ny)) add(nx, ny + d, 3 + d * 0.25 + (d > 34 ? 40 : 0), NAV_DROP);
      }
      if (d > 30 && d <= NAV_ABSEIL_MAX && ny === y) navAbseil(g, x, y, s, d, add);
      /* or leap it (navCanLeap: rows y - 9 to y - 17 of their own column) */
      hit = false;
      if (d > 6 && !NAV_NOLEAP && !skyNoLeap(g, x, y)) {
        for (k = 0, jj = (y - 9) * gw + x; k <= 8 && !P_BODYM[m[jj]]; k++, jj -= gw);
        if (k > 8 && pLeapOver(g, x + s, y) && pLeapOver(g, x + 2 * s, y)) for (j = 3; j <= P_GAP; j++) {
          lx = x + s * j; hit = false;
          if (lx < 1 || lx > gw - 2 || P_BODYM[m[(y - 9) * gw + lx]] || P_BODYM[m[(y - 12) * gw + lx]]) break;
          for (dy = -3; dy <= 3; dy++) {
            jj = (y + dy) * gw + lx;
            if (navGroundQ(m, gw, jj) && navRoomQ(m, gw, jj)) {
              if (navStand(g, lx, y + dy)) add(lx, y + dy, 3 + j, NAV_LEAP);
              hit = true; break;
            }
          }
          if (hit || !pLeapOver(g, lx, y)) break;
        }
      }
      /* or, with nothing to leap to, swing over */
      if (d > 6 && ny === y && !hit) navSwingAdd(g, x, y, s, add);
      continue;
    }
    /* a lintel, or a low overhang (pDuckUnder) */
    dn = 0;
    for (d = 1; d <= 2; d++) { j = (y + d) * gw + nx; if (navRoomQ(m, gw, j) && navGroundQ(m, gw, j) && !navHazard(g, nx, y + d)) { dn = d; break; } }
    if (dn && navStand(g, nx, y + dn)) { add(nx, y + dn, 1 + dn * 0.2, NAV_WALK); continue; }
    /* a wall: jump it */
    jj = y * gw + x;
    room = !P_BODYM[m[jj - 9 * gw]] && !P_BODYM[m[jj - 10 * gw]] && !P_BODYM[m[jj - 11 * gw]];
    if (room) for (k = 4; k <= P_JUMP; k++) {
      if (P_BODYM[m[jj - (k + 8) * gw]]) break;
      if (navRoomQ(m, gw, (y - k) * gw + nx)) { if (navStand(g, nx, y - k)) skyNoJump(g, x, y - k, s) || add(nx, y - k, 4, NAV_JUMP); break; }
    }
    /* or rope up it */
    if (y >= P_ROPE + 9) {
      for (k = 4; k <= P_ROPE; k++) if (navRoomQ(m, gw, (y - k) * gw + nx)) break;
      if (k > P_JUMP && k <= P_ROPE) {
        for (j = 9; j <= k + 9 && !P_BODYM[m[jj - j * gw]]; j++);
        top = y - k + 1; c = m[top * gw + nx];
        if (!NAV_NOROPE && j > k + 9 && SOLID[c] === 1 && !P_PASS[c] && c !== MAT.INERT && navStand(g, nx, y - k)) skyNoJump(g, x, y - k, s) || add(nx, y - k, 25 + k * 0.6, NAV_ROPE);
      }
    } else {
      for (k = 4; k <= P_ROPE; k++) if (pRoom(g, nx, y - k)) break;
      if (k > P_JUMP && k <= P_ROPE) {
        for (j = 9; j <= k + 9 && !pBody(g, x, y - j); j++);
        top = y - k + 1;
        if (!NAV_NOROPE && j > k + 9 && pSolid(g, nx, top) && pCell(g, nx, top) !== MAT.INERT && navStand(g, nx, y - k)) skyNoJump(g, x, y - k, s) || add(nx, y - k, 25 + k * 0.6, NAV_ROPE);
      }
    }
  }
}
/* the ways along, off the edge, over a gap, under a lintel, over a wall and up it, either side of (x, y) (navEdges) */
function navSides(g: Game, x: number, y: number, add) {
  var s, nx, k, d, dy, ny, j, top, c;
  for (s = -1; s <= 1; s += 2) {
    nx = x + s;
    if (nx < 1 || nx > g.gw - 2) continue;
    /* along: up to three up, as pStepX does it */
    k = pStepUp(g, nx, y);
    if (k <= 3) {
      ny = y - k;
      if (!pGround(g, nx, ny)) for (d = 1; d <= 2; d++) if (pGround(g, nx, ny + d) && pRoom(g, nx, ny + d)) { ny += d; break; }
      c = navStand(g, nx, ny);
      if (c) { add(nx, ny, c === 2 ? 3 : 1, NAV_WALK); continue; }
      /* off the edge: the first thing to land on below (a long way down costs; much further is a rope's work, and
         further than a rope goes is not a route at all) */
      for (d = 1; d <= NAV_ABSEIL_MAX; d++) {
        if (ny + d >= g.gh || pBody(g, nx, ny + d - 1)) { d = 999; break; }
        if (navStand(g, nx, ny + d)) break;
      }
      if (d <= 76) {   /* (found somewhere to land, in the grid) */
        if (d <= 6) add(nx, ny + d, 1 + d * 0.2, NAV_WALK);
        else if (!navNoDrop(g, nx, ny)) add(nx, ny + d, 3 + d * 0.25 + (d > 34 ? 40 : 0), NAV_DROP);
      }
      if (d > 30 && d <= NAV_ABSEIL_MAX && ny === y) navAbseil(g, x, y, s, d, add);
      /* or leap it, if it is a real gap and there is a far side close enough (pTryLeap) */
      var hit = false;
      if (d > 6 && !NAV_NOLEAP && navCanLeap(g, x, y) && pLeapOver(g, x + s, y) && pLeapOver(g, x + 2 * s, y)) {
        /* the landing pTryLeap would aim for is the first one it finds: the leap is only a route if that one is safe */
        for (j = 3; j <= P_GAP; j++) {
          var lx = x + s * j;
          if (lx < 1 || lx > g.gw - 2 || pBody(g, lx, y - 9) || pBody(g, lx, y - 12)) break;
          for (dy = -3; dy <= 3; dy++) if (pGround(g, lx, y + dy) && pRoom(g, lx, y + dy)) {
            if (navStand(g, lx, y + dy)) add(lx, y + dy, 3 + j, NAV_LEAP);
            hit = true; break;
          }
          if (hit || !pLeapOver(g, lx, y)) break;
        }
      }
      /* or, with nothing to leap to, swing over (pTrySwing) */
      if (d > 6 && ny === y && !hit) navSwingAdd(g, x, y, s, add);
      continue;
    }
    /* a lintel, or a low overhang: ducking under it, a step or two down (pStepX, pDuckUnder) */
    var dn = pDuckUnder(g, nx, y);
    if (dn && navStand(g, nx, y + dn)) { add(nx, y + dn, 1 + dn * 0.2, NAV_WALK); continue; }
    /* a wall: jump it (pTryJump) */
    var room = true;
    for (j = 9; j < 12; j++) if (pBody(g, x, y - j)) room = false;
    if (room) for (k = 4; k <= P_JUMP; k++) {
      if (pBody(g, x, y - k - 8)) break;
      if (pRoom(g, nx, y - k)) { if (navStand(g, nx, y - k)) skyNoJump(g, x, y - k, s) || add(nx, y - k, 4, NAV_JUMP); break; }
    }
    /* or rope up it (pTryClimb): the dear way, so stairs and ladders win when there are any */
    for (k = 4; k <= P_ROPE; k++) if (pRoom(g, nx, y - k)) break;
    if (k > P_JUMP && k <= P_ROPE) {
      for (j = 9; j <= k + 9 && !pBody(g, x, y - j); j++);
      top = y - k + 1;
      if (!NAV_NOROPE && j > k + 9 && pSolid(g, nx, top) && pCell(g, nx, top) !== MAT.INERT && navStand(g, nx, y - k)) skyNoJump(g, x, y - k, s) || add(nx, y - k, 25 + k * 0.6, NAV_ROPE);
    }
  }
}
/* the top of the soft stuff overhead (feet out of it, standing on it), with the way up clear of anything hard: its row,
   or -1. no further up than the rope goes */
function navUp(g: Game, x: number, y: number) {
  var k, ty;
  if (x >= 0 && x < g.gw && y < g.gh) {
    /* (nothing soft anywhere in rows y-44 to y-3 of the column: no top of anything to go up onto, whatever else is there.
       but the slow looks' first pBody on air, where there are great works, is what fills pGrate's cache for the tick, if
       nothing has yet: then they are taken, so that it is filled here, as before, and not at some later look, after an
       organ has been finished in the same tick) */
    var m = g.m, gw = g.gw, r = Math.max(0, y - 44), b = y - 3, j, inSearch = NAV_SG && NAV_SGG === g;
    if (inSearch && (NAV_NOGR || !g.wAny || pGrFresh(g))) {
      if (NAV_CG[x] !== NAV_SG) navColFill(g, x);
      if (NAV_CS[x] > b || NAV_CE[x] < r) return -1;
    }
    for (j = b * gw + x; b >= r && !P_SOFT[m[j]]; b--, j -= gw);
    if (b < r && ((inSearch && NAV_NOGR) || !g.wAny || pGrFresh(g))) return -1;
    /* (no grates in the column, pNoGrCol: the same looks, straight off the grid. ty is 9 or more, so every row it looks at
       is in the grid, but for the one ten over ty 9, which is air) */
    if ((inSearch && NAV_NOGR) || pNoGrCol(g, x)) {
      for (k = 1, ty = y - 1, j = ty * gw + x; k <= P_ROPE; k++, ty--, j -= gw) {
        if (ty < 9 || P_BODYM[m[j - 8 * gw]] || navBad(m[j])) return -1;
        if (k >= 4 && !P_SOFT[m[j]] && P_SOFT[m[j + gw]])
          return navStand(g, x, ty) === 1 && !P_BODYM[m[j - 9 * gw]] && (ty < 10 || !P_BODYM[m[j - 10 * gw]]) ? ty : -1;
      }
      return -1;
    }
  }
  for (k = 1; k <= P_ROPE; k++) {
    ty = y - k;
    if (ty < 9 || pBody(g, x, ty - 8) || navBad(pCell(g, x, ty))) return -1;
    if (k >= 4 && !P_SOFT[pCell(g, x, ty)] && P_SOFT[pCell(g, x, ty + 1)])
      return navStand(g, x, ty) === 1 && !pBody(g, x, ty - 9) && !pBody(g, x, ty - 10) ? ty : -1;
  }
  return -1;
}
/* standing on something soft (in this column, and nothing hard under them either side): where they would come down,
   sinking through it, or -1. somewhere safe, and a real way down: not just into a skin of it lying on the ground. (but a
   skin two rows thick of nothing but wild plants, over a hollow: pulled up, and down they go. pTrySink, navPull) */
function navSink(g: Game, x: number, y: number) {
  if (x >= 0 && x < g.gw && y >= 0 && y + 1 < g.gh) {
    if (!P_SOFT[g.m[(y + 1) * g.gw + x]]) return -1;
  } else if (!P_SOFT[pCell(g, x, y + 1)]) return -1;
  if (pFoot(g, x - 1, y) && !P_SOFT[pCell(g, x - 1, y + 1)] ||
      pFoot(g, x + 1, y) && !P_SOFT[pCell(g, x + 1, y + 1)]) return -1;
  var d;
  if ((NAV_SG && NAV_SGG === g && NAV_NOGR) || pNoGrCol(g, x)) {   /* (no grates in the column: the same looks, straight off the grid. it is soft underfoot, so the
                              column is in it) */
    var m = g.m, gw = g.gw, j = (y + 1) * gw + x;
    for (d = 1; d <= 76 && y + d < g.gh; d++, j += gw) {
      if (P_BODYM[m[j]] || navBad(m[j])) return -1;
      if (d > 1 && navStand(g, x, y + d)) return d < 4 ? navPull(g, x, y, d) : y + d;
    }
    return -1;
  }
  for (d = 1; d <= 76 && y + d < g.gh; d++) {
    var c = pCell(g, x, y + d);
    if (pBody(g, x, y + d) || navBad(c)) return -1;
    if (d > 1 && navStand(g, x, y + d)) return d < 4 ? navPull(g, x, y, d) : y + d;
  }
  return -1;
}
/* (navSink: a skin too thin to sink through, d below their feet the place to stand: two rows of wild plants, grass and
   flowers, and nothing else, over it: those pulled up, and they come down there. none of it a crop, or wood: nobody
   pulls up a field, or a tree, to get by. y + d, or -1) */
function navPull(g: Game, x: number, y: number, d: number) {
  if (d !== 3) return -1;
  for (var k = 1; k < d; k++) { var c = pCell(g, x, y + k); if (c !== MAT.PLANT && c !== MAT.FLOWER && !meadowPlant(c)) return -1; }
  return y + d;
}
/* down a rope from the lip at (x, y), off the side s, to the first place to stand d below (pTryAbseil). quicker than
   falling that far, and no bruises: a long drop goes this way */
function navAbseil(g: Game, x: number, y: number, s: number, d: number, add) {
  if (NAV_NOROPE || !pAbseilOk(g, x, y, s)) return;
  add(x + s, y + d, 10 + d * 0.5, NAV_ABSEIL);
}
/* over a gap too wide to leap, on the rope, hooked into something up and ahead (pSwingAt): to where they would come
   down, as pTrySwing sees it */
function navSwingAdd(g: Game, x: number, y: number, s: number, add) {
  if (NAV_NOROPE || NAV_NOLEAP) return;
  /* (nothing up there for a hook to bite in, as high as their hands or higher, as far out as a hook goes: no swing, and
     no need to throw a hook a dozen ways to find that out. a column with a grate in it: thrown) */
  if (NAV_SG && NAV_SGG === g) {
    var noGr = NAV_NOGR;
    for (var k = 2, any = false; k <= 42 && !any; k++) {
      var cx = x + s * k;
      if (cx < 0 || cx >= g.gw) break;
      if (!noGr && !pNoGrCol(g, cx)) { any = true; break; }
      if (NAV_CG[cx] !== NAV_SG) navColFill(g, cx);
      if (NAV_CT[cx] <= y - 6) any = true;
    }
    if (!any) return;
  }
  var o = pSwingAt(g, x + 0.5, y, s, NAV_SWING_OUT);
  if (o && navStand(g, o.x, o.y)) add(o.x, o.y, 30 + Math.abs(o.x - x), NAV_SWING);
}
function navCanLeap(g: Game, x: number, y: number) { if (skyNoLeap(g, x, y)) return false; for (var k = 0; k <= 8; k++) if (pBody(g, x, y - 9 - k)) return false; return true; }

/* A*, from (sx, sy) to anywhere goal(x, y) likes, guided towards (tx, ty). a list of {x, y, m} (m: the move that gets
   there) not including the start, or null */
function navFind(g: Game, sx: number, sy: number, goal, tx: number, ty: number, cap?: number, wadeOnly = false) {
  var sink = P_SINK, sg = NAV_SG, sgg = NAV_SGG, shot = NAV_SHOT, nogr = NAV_NOGR, n = g.gw * g.gh, r;
  P_SINK = false;   /* (the map is of the world as it stands, not as it is for somebody sinking through it) */
  /* (a fresh memory of where they could stand, for this search alone: navStand. the next one may come after somebody
     has dug, or built, or set fire to something) */
  if (!NAV_SM || NAV_SM.length !== n) NAV_SM = new Uint32Array(n);
  if (!NAV_CG || NAV_CG.length !== g.gw) {
    NAV_CG = new Uint32Array(g.gw); NAV_CB = new Int16Array(g.gw);
    NAV_CS = new Int16Array(g.gw); NAV_CE = new Int16Array(g.gw); NAV_CT = new Int16Array(g.gw);
  }
  if (++NAV_SN >= 0x40000000) { NAV_SN = 1; NAV_SM.fill(0); NAV_CG.fill(0); }
  NAV_SG = NAV_SN; NAV_SGG = g; NAV_SHOT = NAV_HOTOK; NAV_NOGR = pNoGr(g); NAV_LIFTS = null;   /* (and of the lifts: navLift) */
  try { r = navFind1(g, sx, sy, goal, tx, ty, cap, wadeOnly); }
  finally { NAV_SG = sg; NAV_SGG = sgg; NAV_SHOT = shot; NAV_NOGR = nogr; NAV_LIFTS = null; }
  P_SINK = sink;
  return r;
}
function navFind1(g: Game, sx: number, sy: number, goal, tx: number, ty: number, cap: number, wadeOnly: boolean) {
  cap = cap || NAV_CAP;
  var n = g.gw * g.gh, gw = g.gw, gh = g.gh, far = tx == null;
  if (!g.navSeen || g.navSeen.length !== n) {
    g.navSeen = new Uint32Array(n); g.navShut = new Uint32Array(n); g.navCost = new Float32Array(n);
    g.navFrom = new Int32Array(n); g.navHow = new Int8Array(n);
    g.navHeapI = new Int32Array(NAV_CAP * 24); g.navHeapF = new Float32Array(NAV_CAP * 24); g.navGen = 0;
  }
  if (g.wAny && (!g.navLad || g.navLad.length !== n)) g.navLad = new Int16Array(n);
  var gen = ++g.navGen, seen = g.navSeen, shut = g.navShut, cost = g.navCost, from = g.navFrom, how = g.navHow, lad = g.wAny ? g.navLad : null;
  var HI = g.navHeapI, HF = g.navHeapF, hn = 0, looked = 0, start = sy * gw + sx, best = -1, full = true, close = -1, closeH = 1e9;
  var dead = NAV_DEAD, deadGen = NAV_DEAD_GEN, popped: Int32Array = null;
  if (dead) {
    if (!NAV_POPPED || NAV_POPPED.length < cap) NAV_POPPED = new Int32Array(cap);
    popped = NAV_POPPED;
  }
  NAV_ALL = false; NAV_CLOSE = -1; NAV_DEAD_HIT = false; NAV_POP_N = 0;
  function push(i: number, f: number) {
    if (hn >= HI.length) return;
    var k = hn++;
    while (k > 0) { var up = (k - 1) >> 1; if (HF[up] <= f) break; HI[k] = HI[up]; HF[k] = HF[up]; k = up; }
    HI[k] = i; HF[k] = f;
  }
  function pop() {
    var top = HI[0], li = HI[--hn], lf = HF[hn], k = 0;
    for (;;) {
      var c = 2 * k + 1;
      if (c >= hn) break;
      if (c + 1 < hn && HF[c + 1] < HF[c]) c++;
      if (HF[c] >= lf) break;
      HI[k] = HI[c]; HF[k] = HF[c]; k = c;
    }
    HI[k] = li; HF[k] = lf;
    return top;
  }
  /* (the guess at what is left, h: nothing with nowhere to aim for (far), else the steps across plus half the rows) */
  seen[start] = gen; cost[start] = 0; from[start] = -1; how[start] = 0;
  push(start, far ? 0 : Math.abs(sx - tx) + Math.abs(sy - ty) * 0.5);
  var cur, cx, cy, base;
  var lookouts = skyLookoutsToAvoid(g, sx, sy, ty);
  function add(x: number, y: number, c, m, lc) {
    if (x < 0 || y < 0 || x >= gw || y >= gh) return;
    if (NAV_COLD && HARDY_COLDM[m]) return;   /* (moves too cold to make: hardy.ts) */
    if (lookouts) for (var t of lookouts) {
      if (x >= mLookoutLeft(t) && x <= t.x1 && y < t.T && y >= t.T - 12) {
        full = false;   /* another walk, from the ground, may use the lookout */
        return;
      }
    }
    var i = y * gw + x, nc = base + c;
    if (shut[i] === gen) return;
    if (dead && deadGen && dead[i] === deadGen) { NAV_DEAD_HIT = true; return; }
    if (seen[i] === gen && cost[i] <= nc) return;
    /* A bailer has to keep working on the way out. Swimming suspends
       the job, even on a level floor if their head would be under. */
    if (wadeOnly && (navStand(g, x, y) !== 1 || pWater(g, x, y - 7))) return;
    seen[i] = gen; cost[i] = nc; from[i] = cur; how[i] = m;
    if (lad) lad[i] = lc == null ? -1 : lc;   /* (which ladder it is, for a ladder: pathGo climbs that one) */
    /* (push, with f = nc + h(x, y)) */
    if (hn >= HI.length) { full = false; return; }
    var f = far ? nc + 0 : nc + (Math.abs(x - tx) + Math.abs(y - ty) * 0.5), k = hn++, up;
    while (k > 0) { up = (k - 1) >> 1; if (HF[up] <= f) break; HI[k] = HI[up]; HF[k] = HF[up]; k = up; }
    HI[k] = i; HF[k] = f;
  }
  while (hn > 0 && looked < cap) {
    cur = pop();
    if (shut[cur] === gen) continue;
    shut[cur] = gen;
    if (popped) popped[looked] = cur;
    looked++;
    cx = cur % gw; cy = (cur / gw) | 0; base = cost[cur];
    if (goal(cx, cy)) { best = cur; break; }
    if (!far) { var hh = Math.abs(cx - tx) + Math.abs(cy - ty) * 0.5; if (hh < closeH) { closeH = hh; close = cur; } }
    navEdges(g, cx, cy, add);
  }
  if (popped) NAV_POP_N = looked;
  if (best < 0) {
    /* (nothing left to look at, and nothing left out for want of room: every place there is a way to, looked at) */
    NAV_ALL = hn === 0 && full;
    NAV_CLOSE = close === start ? -1 : close;
    return null;
  }
  return navTrace(g, best, start);
}
/* the route the last search found to place i (from its start), as a list of places */
function navTrace(g: Game, best: number, start: number) {
  var gw = g.gw, n = gw * g.gh, from = g.navFrom, how = g.navHow, cost = g.navCost, lad = g.wAny ? g.navLad : null, path = [];
  for (var i = best; i !== start && i >= 0 && path.length < n; i = from[i]) {
    var st: PathStep = { x: i % gw, y: (i / gw) | 0, m: how[i], c: cost[i] };
    if (st.m === NAV_CROSS) {
      /* The search checked both banks with P_SINK off. A partial route can
         be traced after restoring the walker's own footing rules. */
      var span = g.works?.find(w => w.kind === "walk" && layerComplete(w) && walkOther(w, from[i] + gw) === i + gw);
      if (!span) return null;
      st.walk = span.id;
    }
    if (lad && how[i] === NAV_LADDER && lad[i] >= 0) st.lc = lad[i];   /* (the great works' villages: the ladder it goes by) */
    /* Remember which descents depend on the raised step, even if the
       landing or the ladder disappears before the walker gets there. */
    if (SKYWARD && SKY_LANDINGS && g.know.deck && st.m === NAV_LADDER && from[i] < i && g.m[from[i] + gw] === MAT.SAND) {
      var foot = Math.floor(from[i] / gw) + 1;
      if (pCell(g, st.x, foot) !== MAT.LADDER) { st.sand = true; st.lc = st.x; }
    }
    path.push(st);
  }
  path.reverse();
  return path;
}

/* where p is standing, as far as the map is concerned: its feet, or the top of the water it is swimming in */
/* a place on a route: where, the move that gets there (NAV_*), and the ladder it goes by */
interface PathStep { walk?: number; x: number; y: number; m?: number; lc?: number; c?: number; wet?: boolean; sand?: boolean; }
function navHere(g: Game, p: Peasant): PathStep {
  var fx = Math.floor(p.x), fy = Math.floor(p.y), d, s, k;
  /* (their own column first. then, half a step off anywhere to stand in it (against a wall, at the lip of something),
     the column beside it they are nearer, then the other: not nowhere, and no route at all) */
  var near = p.x - fx < 0.5 ? -1 : 1, cols = [fx, fx + near, fx - near];
  for (d = 0; d <= 9; d++) for (s = 0; s < 2; s++) {
    var y = s ? fy - d : fy + d;
    if (navStand(g, fx, y)) return { x: fx, y: y };
    if (!d) break;
  }
  /* (beside them, only where a step would take them: level, a row up, or a step or two down, as pStepX goes) */
  for (k = 1; k < 3; k++) for (d = -1; d <= 2; d++) if (navStand(g, cols[k], fy + d)) return { x: cols[k], y: fy + d };
  /* (swimming under an overhang, with no room to come up into: the bottom under them, as before there was any looking
     at heads (navStand1), to start from, and a stroke or two along it (pathGo). nowhere else on a way. where there are
     great works) */
  if (g.wAny && p.swimming && !NAV_WETOK) {
    NAV_WETOK = true;
    var sh = navHere(g, p);
    NAV_WETOK = false;
    if (sh) sh.wet = true;
    return sh;
  }
  return null;
}
/* what is left of route nv, from the last place on it they reached: its cost (as the search counted it: about a cell's
   walk a step) or, for a route that does not know its costs, its places */
function pathLeft(nv): number {
  var P = nv.path, n = P.length;
  if (nv.i >= n) return 0;
  if (P[n - 1].c == null) return n - nv.i;
  return Math.max(1, Math.ceil(P[n - 1].c - (nv.i > 0 ? P[nv.i - 1].c : 0)));
}

/* take p one tick further along a route to anywhere goal(x, y) likes, near (tx, ty); key names the errand, so a new
   errand gets a new route. sets p.dir, and p.navMove for the walking. returns how much is left of the route (pathLeft:
   about a cell's walk a step, a long climb a good deal more; 0: they are standing somewhere goal likes already), or -1 if there is no route: then the caller does what it did
   before there were routes, and walks straight at it */
/* no way there: the caller sends them straight at it. not into fire, acid, a drain or heat, though, any more than a
   route would go: they stand at the edge of it, get no nearer, and give it up (pStuck). where the next two columns
   would put their feet: a step up or down, or, off a ledge, wherever they come down. (burning already, on they go, as
   they always did: standing still is no better) */
function pathNone(g: Game, p: Peasant, tx: number) {
  if (p.fire || tx == null) return -1;
  var fx = Math.floor(p.x), fy = Math.floor(p.y), dir = tx + 0.5 < p.x ? -1 : 1, x, y;
  for (var d = 1; d <= 2; d++) {
    x = fx + dir * d;
    for (y = fy - 4; y < fy; y++) if (pLandBad(g, p, x, y)) { p.hold = true; return -1; }   /* (a step up) */
    if (pDropBad(g, p, x, fy)) { p.hold = true; return -1; }   /* (on, or down) */
  }
  return -1;
}
function pathGo(g: Game, p: Peasant, key: string, tx: number, ty: number, goal) {
  var nv = p.nav, k;
  if (nv && nv.key === key && nv.none > g.tick) return pathNone(g, p, tx);
  /* a new errand that the way they are going already ends at (the next cell of the same wall, say, in reach from the
     same place): on along it, not looked for afresh */
  /* (one found as they are now: one found before they caught fire may go by a rope they cannot use burning) */
  if (nv && nv.key !== key && nv.none == null && !nv.part && nv.i < nv.path.length && g.tick - nv.t <= NAV_REPLAN && !nv.fire === !p.fire) {
    var end = nv.path[nv.path.length - 1];
    if (goal(end.x, end.y)) nv.key = key;
  }
  /* something nasty has turned up on the next few steps (a fire somebody just lit): look again */
  if (nv && nv.key === key && nv.path.length) for (k = nv.i; k < nv.i + 4 && k < nv.path.length; k++) if (navHazard(g, nv.path[k].x, nv.path[k].y)) { nv.t = -1e9; break; }
  if (!nv || nv.key !== key || g.tick - nv.t > NAV_REPLAN || nv.off > 30 || nv.i >= nv.path.length || hardyReroute(p, nv)) {
    NAV_HOTOK = !!p.fire;   /* (burning: where they stand may be hot. the way on from there keeps out of the heat) */
    var here = navHere(g, p);
    NAV_HOTOK = false;
    if (here && goal(here.x, here.y)) { p.nav = { key: key, path: [], i: 0, t: g.tick, off: 0 }; return 0; }
    /* (a rope they cannot use yet, after a fall off one: no routes that need it, until they can) */
    /* (burning, too: no rope, no hook, no leap. pTryHook, pTryLeap) */
    NAV_NOROPE = p.ropeCD > 0 || !!p.fire; NAV_NOLEAP = !!p.fire; NAV_LADNO = p.ladNo || null; NAV_COLD = hardyColdNav(p);
    if (here && here.wet) { NAV_WETX = here.x; NAV_WETY = here.y; }
    var bailing = !!(p.task && p.task.kind === "bucket" && p.task.src);
    var path = here ? navFind(g, here.x, here.y, goal, tx, ty, NAV_CAP, bailing) : null, part = null, all = false;
    NAV_NOROPE = NAV_NOLEAP = false;
    /* (no way without one: the way with one, then, and they wait at the foot of it until they can) */
    if (!path && here && p.ropeCD > 0 && !p.fire) { NAV_COLD = hardyColdNav(p); path = navFind(g, here.x, here.y, goal, tx, ty, NAV_CAP, bailing); }
    NAV_COLD = false;
    NAV_WETX = -1;
    NAV_LADNO = null;
    if (!path && here) {
      /* every place they could get to looked at, with every move they have (not burning, and no ladder put by for a
         while): there is no way, as the world stands */
      all = NAV_ALL && !p.fire && !pathLadNo(g, p) && !hardyColdNav(p);   /* (a search cut down for the cold proves nothing: warmer, there may be a way. hardy.ts) */
      /* or the search ran out of looking first: as far as it got towards it, and look again from there */
      if (!NAV_ALL && NAV_CLOSE >= 0) part = navTrace(g, NAV_CLOSE, here.y * g.gw + here.x);
    }
    if (!path && !part) {
      /* (no way: twice running, a little while apart, and it is no use. pStuck) */
      var proved = all ? (nv && nv.key === key && nv.proved ? nv.proved : 0) + 1 : 0;
      p.nav = { key: key, none: g.tick + (proved === 1 ? 30 : 120), path: [], i: 0, t: g.tick, off: 0, proved: proved };
      if (proved >= 2) PATH_NOWAY = p;
      return pathNone(g, p, tx);
    }
    /* (at: which route this is, for pStuck: the errand's, and when it was found) */
    nv = p.nav = { key: key, path: path || part, i: 0, t: g.tick, off: 0, at: g.tick + ":" + key, fire: !!p.fire };
    if (HARDY && hardyColdNav(p)) nv.cold = true;   /* (a route found that cold has none of the climbs the cold forbids: hardyReroute leaves it be. hardy.ts) */
    if (part) nv.part = Math.ceil(Math.abs(part[part.length - 1].x - tx) + Math.abs(part[part.length - 1].y - ty) * 0.5);
  }
  var P = nv.path, n, py = p.y;
  /* (swimming: where they are is the top of the water, as the route has it, not their feet down in it) */
  if (p.swimming) { var sh = navHere(g, p); if (sh) py = sh.y; }
  /* past the places already reached. a step through a tree needs the row to be
     exactly right: a couple of rows of walking slack would otherwise count as
     arriving at the top of the bush, and the sink from up there goes nowhere.
     next.m is the move out of here, so this tightens only where the through
     move starts, not where it lands */
  /* (further along it than the place they were making for: a swim over a pond's deep floor, where the route walks and they
     float, carried them on past it. on from there, not back to it, and back across the pond, and back, for ever. in the
     water, in a village with great works going on; one with none finds its way as it always did) */
  if (g.wAny && (p.swimming || p.wade) && nv.i < P.length &&Math.abs(p.x - P[nv.i].x - 0.5) + Math.abs(py - P[nv.i].y) > 4)
    for (k = Math.min(P.length - 1, nv.i + 60); k > nv.i; k--) if (Math.abs(p.x - P[k].x - 0.5) < 0.7 && Math.abs(py - P[k].y) < 3.5) { nv.i = k; break; }
  /* (come down from a jump or a leap further on than the place it was for: a jump up onto a wall a cell or two thick, the
     top of a pillar, carries them over it and down the far side. on from there, not back over it, and back, for ever: on
     along the route, where it comes by here, or else a route from here. only just come down from one (landT): a route
     taken up again after work that moved them about some other way is no jump overshot) */
  if (nv.t < p.landT && p.landT > g.tick - 60 && !p.jumping && !p.climb && !p.rope && !p.swimming && nv.i < P.length && (P[nv.i].m === NAV_JUMP || P[nv.i].m === NAV_LEAP)) {
    var jt = P[nv.i], jd = nv.i > 0 ? jt.x - P[nv.i - 1].x : p.dir, past = p.x - jt.x - 0.5;
    if (jd && past * jd > 0 && Math.abs(past) > 1.5 && Math.abs(past) <= P_GAP && py >= jt.y && py - jt.y <= 12) {
      /* Count each landing once. If they cleared the wall and landed exactly on the
         route beyond it, they can keep going from that first landing. */
      var oj = p.overJ;
      if (!oj || oj.t !== p.landT) {
        p.overJ = { x: jt.x, y: jt.y, t: p.landT, key: key };
        var repeat = oj && oj.key === key && oj.x === jt.x && oj.y === jt.y && p.landT - oj.t <= 2000;
        var kn = Math.min(P.length - 1, nv.i + 16);
        for (k = nv.i + 1; k <= kn; k++) {
          if (repeat && Math.abs(p.x - P[k].x - 0.5) < 0.7 && Math.abs(py - P[k].y) < 1.5) break;
          if (p.landT === g.tick - 1 && py - jt.y > 3 && Math.floor(p.x) === P[k].x && py === P[k].y) break;
        }
        if (k <= kn) nv.i = k;
        else if (repeat) { nv.t = -1e9; return pathGo(g, p, key, tx, ty, goal); }
      }
    }
  }
  while (nv.i < P.length) {
    var here: PathStep = P[nv.i], next = P[nv.i + 1];
    /* (the bottom of a way down through a bush, too: three rows under the top of it, as it can be, is not there yet. the
       top of it: a row over it will do, held up there by the bush beside it, as they can be: pTrySink goes from the top) */
    var vtol = (next && (next.m === NAV_UP || next.m === NAV_HOOK)) || here.m === NAV_DOWN ? 0.75 : next && next.m === NAV_DOWN ? 1.25 : 3.5;   /* (a hook, too: thrown from a row off, it does not catch) */
    if (next?.m === NAV_CROSS && (Math.floor(p.x) !== here.x || Math.floor(py) !== here.y)) break;
    if (!(Math.abs(p.x - here.x - 0.5) < 0.7 && Math.abs(py - here.y) < vtol)) break;
    /* (the top of a step up, two or three rows over their feet: in that column, not at the foot of it in the one before.
       counted from the foot, the place on from the top was made for from there, under it: back off the step, at it again,
       and back, until they gave up whatever they were going for. a hungry village beyond a step up to its food starved.
       in a village with great works going on) */
    if (g.wAny && here.m === NAV_WALK && py - here.y >= 1.5 && Math.floor(p.x) !== here.x && nv.i > 0 && P[nv.i - 1].x !== here.x) break;
    nv.i++;
  }
  if (nv.i >= P.length) { if (!nv.part) return 0; nv.t = -1e9; return nv.part; }   /* (the end of as far as the search got: look again from here, next tick) */
  n = P[nv.i];
  /* perched on a bush (or a tree) that the route goes along the foot of: down through it first. walking on along its
     top, at that height, a door's lintel or a low roof is a wall */
  var pfx = Math.floor(p.x), pfy = Math.floor(p.y);
  if (n.y > pfy && Math.abs(n.x - pfx) <= 1 && !p.rope && !p.jumping && !p.sink && P_SOFT[pCell(g, pfx, pfy + 1)]) pTrySink(g, p, pfx, pfy, n.y - pfy + 6);
  /* wandered off it (a fall, a shove, a swim that drifted): plan again soon */
  if (Math.abs(p.x - n.x - 0.5) + Math.abs(py - n.y) > 14) nv.off++;
  /* (a hook is thrown from the column beside the ledge, the place before it on the route: that is where to be, not
     under the ledge. a swimmer drifts on past it otherwise) */
  var hx = n.m === NAV_HOOK ? (nv.i > 0 ? P[nv.i - 1].x : (n.x > Math.floor(p.x) ? n.x - 1 : n.x + 1)) : n.x;
  var dx = hx + 0.5 - p.x;
  if (Math.abs(dx) > 0.3) p.dir = dx < 0 ? -1 : 1;
  /* (in the column a step off an edge is to, held up at the old height by the ground beside it, where the route has
     nobody standing (navStand: the beam of a deck over their heads, say): the fall the route expects never comes, and
     a foothold beside them is a foothold, however far over they stand. on through the column the way they were going, off
     the edge there, and back: under the edge of a deck, ash against the trestle it stands on, they stood there for ever.
     in a village with great works going on) */
  if (g.wAny && n.m === NAV_WALK && nv.i > 0 && pfx === n.x && n.y - pfy >= 1 && n.y - pfy <= 6 && P[nv.i - 1].x !== n.x &&
      !p.climb && !p.jumping && !p.rope && !p.swimming && pGround(g, pfx, pfy) && !navStand(g, pfx, pfy)) p.dir = n.x > P[nv.i - 1].x ? 1 : -1;
  p.navMove = NAV_MOVES[n.m];
  if (n.m === NAV_CROSS) {
    var span = layerWork(g, n.walk);
    if (!span || !walkReady(g, span)) { pathStale(p); p.hold = true; return -1; }
    var start = walkOther(span, (n.y + 1) * g.gw + n.x) % g.gw;
    if (pfx !== start) p.dir = start > pfx ? 1 : -1;
  }
  /* (in the column the route throws a hook from, a row under where it has them stand: on a slope of ash, held up by the
     heap beside them, or sunk into the top of it. that place is never reached, and the hook never thrown: they stood there
     for ever, by the stacked houses on a deck. thrown from where they are, if it will catch from there, or as if from where
     the route has them; else the way looked for again from here. in a village with great works going on) */
  var nh = P[nv.i + 1], hs;
  if (g.wAny && nh && nh.m === NAV_HOOK && n.m === NAV_WALK && !p.rope && !p.jumping && !p.climb && !p.swimming && pfx === n.x &&
      Math.abs(p.x - n.x - 0.5) < 0.7 && Math.abs(py - n.y) >= 0.75 && Math.abs(py - n.y) < 1.5 && pGround(g, pfx, pfy)) {
    if (p.ropeCD) p.hold = true;
    else if (pTryHook(g, p, pfx, pfy, hs = nh.x > n.x ? 1 : nh.x < n.x ? -1 : p.dir) || pTryHook(g, p, pfx, n.y, hs)) { nv.i++; return pathLeft(nv) + (nv.part || 0); }   /* (or aimed as from there: the ash at their elbow is not the ledge) */
    else pathStale(p);
  }
  /* the route hooks a ledge from here: throw the hook (before the walking carries them on under it) */
  if (n.m === NAV_HOOK && !p.rope) {
    hs = n.x > hx ? 1 : -1;
    if (Math.floor(p.x) === hx) { if (p.ropeCD) p.hold = true; else if (!pTryHook(g, p, Math.floor(p.x), Math.floor(p.y), hs)) pathStale(p); }   /* (a rope they cannot use yet: wait) */
  }
  /* the route goes down a rope from here, or swings across on one, and the rope is not to be had yet: wait at the lip */
  if ((n.m === NAV_ABSEIL || n.m === NAV_SWING) && p.ropeCD && !p.rope && nv.i > 0 && Math.floor(p.x) === P[nv.i - 1].x) p.hold = true;
  /* the route goes straight up through a tree from here, or down through it: as soon as they are in the column */
  if ((n.m === NAV_UP || n.m === NAV_DOWN) && !p.rope && !p.jumping && Math.floor(p.x) === n.x) {
    var ux = Math.floor(p.x), uy = Math.floor(p.y), u = n.m === NAV_UP ? navUp(g, ux, uy) : -1;
    /* (down from the top of it, where the route has it: from a row over it, held up by the bush beside, the look down
       from their own row finds air under their feet. sinking, nothing soft holds them up, and down they go) */
    if (n.m === NAV_DOWN && nv.i > 0 && P[nv.i - 1].x === ux && P[nv.i - 1].y === uy + 1) {
      /* (only if sinking lets go of them where they are: held up by a plank or a grate beside, nothing soft, they stay
         up there, and the way down is not from under them) */
      var was = P_SINK; P_SINK = true; var held = pGround(g, ux, uy); P_SINK = was;
      if (!held) uy++;
    }
    if (n.m === NAV_UP && u >= 0 && uy - u > P_JUMP && p.ropeCD) p.hold = true;   /* (up there on a rope they cannot use yet: wait) */
    else if (n.m === NAV_UP ? !(u >= 0 && pTryUp(g, p, ux, uy, u)) : !pTrySink(g, p, ux, uy, 76, true)) pathStale(p);
  }
  /* the route goes up (or down) a ladder from here: on they get, whether or not there is a wall in front of them */
  if (n.m === NAV_LADDER && !p.climb) {
    var fx = Math.floor(p.x), fy = Math.floor(p.y), cx = -1;
    /* (the ladder the route is for, as the search chose it: that one, in the great works' villages, and not the nearest,
       which may be another, one that will not have them. build.ts bClimbStart) */
    if (n.lc != null) cx = n.lc;
    if (cx < 0 && n.y < fy) cx = bLadderNear(g, fx, fy);
    if (n.y > fy) for (k = -1; k <= 1 && cx < 0; k += 2) cx = bLadderMid(g, fx + k, fy + 1);
    /* (a ladder that will not have them on it, its column in the way of a body: not on any way of theirs, for a while, and
       the way found again, round it if there is a way round. build.ts bClimbStart) */
    if (cx >= 0 && Math.abs(cx + 0.5 - p.x) < 2.5 && !bClimbStart(g, p, cx, n.y < fy ? -1 : 1, n.sand)) {
      p.ladNo = p.ladNo || {}; p.ladNo[cx] = g.tick + 300; nv.t = -1e9;
    }
  }
  return pathLeft(nv) + (nv.part || 0);
}
/* the peasant the last pathGo, this tick, found no way at all for (twice running: pathGo). pStuck gives up on it at once.
   (cleared at the start of everybody's tick: pStep) */
var PATH_NOWAY = null;
/* a ladder p has been put off lately (pathGo): a search without it shows nothing about a way with it */
function pathLadNo(g: Game, p: Peasant) {
  var L = p.ladNo;
  if (L) for (var c in L) if (L[c] > g.tick) return true;
  return false;
}
/* walking on from (fx, fy) into column nx, with nothing under it: does the route's move still fit what is down there.
   a walk expects a short step down, a drop a fall onto somewhere safe; terrain changes, routes do not */
function pathDropOk(g: Game, p: Peasant, nx: number, fy: number) {
  var d, m = p.navMove;
  for (d = 1; d <= 86 && fy + d < g.gh; d++) if (pGround(g, nx, fy + d) || WET[pCell(g, nx, fy + d + 1)]) break;
  if (m === "walk" && d <= 6) return true;
  if (m === "drop" && d <= 76 && !pNasty(g, nx, fy) && navStand(g, nx, fy + d)) return true;
  pathStale(p);
  return false;
}
/* the route is wrong: they hit something it did not expect. look again next tick */
function pathStale(p: Peasant) { if (p.nav) p.nav.t = -1e9; }

/* goals. a cell (tx, ty) to work at: somewhere to stand within rx of it across, with it no more than up above their
   feet and no more than down below */
function pathNear(tx: number, ty: number, rx: number, up, down) {
  return function (x, y) { return Math.abs(x - tx) <= rx && ty >= y - up && ty <= y + down; };
}

/* -------------------------------------------------------------------
   EXPLORING. now and then a peasant with nothing much to do goes to
   have a look at somewhere: somewhere it can get to (by any of the
   moves above), a good way off, up high if there is any up high (and
   not down a hole: what goes down a long way may not come up again), and
   nobody has stood lately. the village keeps a rough map of where
   everybody has been, a square of eight cells at a time.
   ------------------------------------------------------------------- */
var EXP_B = 8;
P_SAY.explore = ["i wonder what's up there", "let's have a look", "adventure!", "off exploring", "what's over there?",
  "i've never been up there", "back in a bit"];
P_SAY.view = ["what a view!", "nobody's been up here before", "i can see my house from here", "it's lovely up here",
  "i'm the king of the hill", "worth the climb", "huh. sand", "first!"];
P_ACHIEVE.explorer = ["EXPLORERS", "somebody went up there just to have a look"];

function exploreMap(g: Game) {
  var n = ((g.gw / EXP_B) | 0) + 1, m = ((g.gh / EXP_B) | 0) + 1;
  if (!g.seenAt || g.seenAt.length !== n * m) g.seenAt = new Uint32Array(n * m);
  return n;
}
/* a few times a second: where is everybody standing */
function exploreNote(g: Game) {
  if (g.tick % 15) return;
  var n = exploreMap(g);
  for (var k = 0; k < g.peasants.length; k++) {
    var p = g.peasants[k];
    if (p.dead || p.state !== "walk" || p.x < 0 || p.y < 0) continue;
    g.seenAt[((p.y / EXP_B) | 0) * n + ((p.x / EXP_B) | 0)] = g.tick + 1;
  }
}
/* somewhere to go and look at: everywhere they could get to from here, scored by how long since anyone stood there,
   how far up it is, and a little luck. true if they have set off */
function explorePick(g: Game, p: Peasant) {
  var here = navHere(g, p), n = exploreMap(g), bx = -1, by = -1, bs = -1e9;
  if (!here) return false;
  var hx = here.x, hy = here.y, seenAt = g.seenAt, tick = g.tick;
  navFind(g, hx, hy, function (x, y) {
    /* (every third place will do.) not down a hole: what goes down a long way may not come up again */
    if (Math.abs(x - hx) + Math.abs(y - hy) < 30 || (x + y) % 3 || y > hy + 12) return false;
    var seen = seenAt[((y / EXP_B) | 0) * n + ((x / EXP_B) | 0)];
    var s = Math.min(seen ? tick - seen : 30000, 30000) / 3000 + Math.max(0, hy - y) * 0.2 + Math.random() * 3;
    if (s > bs) { bs = s; bx = x; by = y; }
    return false;
  }, null, null, 12000);
  if (bx < 0) return false;
  p.task = { kind: "explore", x: bx, y: by, t: 0, high: hy - by };
  if (p.sayT <= 0) pSay(g, p, "explore");
  return true;
}
function exploreTask(g: Game, p: Peasant, k: Task) {
  if (++k.t > 3000) { p.task = null; return false; }
  var fx = Math.floor(p.x), fy = Math.floor(p.y);
  if (Math.abs(fx - k.x) <= 2 && Math.abs(fy - k.y) <= 3) {
    /* there: have a good look round */
    p.task = null; p.taskDone = true; p.idle = 150 + irnd(200); p.bored = 0;
    pSay(g, p, "view", true);
    if (k.high >= 20) { feed(g, p.name + " climbed up high to have a look around", "#9ad0ff", "explore"); achieve(g, "explorer"); }
    return true;
  }
  var left = pathGo(g, p, "x" + k.x + "," + k.y, k.x, k.y, function (x, y) { return Math.abs(x - k.x) <= 2 && Math.abs(y - k.y) <= 3; });
  if (left < 0) p.dir = k.x < p.x ? -1 : 1;
  if (pStuck(p, k, left > 0 ? left : Math.abs(k.x - p.x))) { pGiveUp(g, p, k.x); return false; }
  return false;
}
