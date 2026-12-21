/* Four meadow brushes. Each family gets two generations. Bits 5–6 of
   the root shade hold generation 0, 1 or 2 (also used for spent roots).
   Bit 7 means travelling left. While a bud is moving, the root clock
   records its route and beat, so the Hand and a save carry it too. */
"use strict";

const BUD_TRAVEL = 32, BUD_BEATS = 6, BUD_LEFT = 128, BUD_SPENT = 64;
function budReady(v: number) { return 4 * meadowHeight(v); }
function budSpent(g: Game, i: number) { return !!(g.sh[i] & BUD_SPENT); }
function budClock(route: number) { return BUD_TRAVEL + route * BUD_BEATS; }
function budRoute(age: number) { return Math.floor((age - BUD_TRAVEL) / BUD_BEATS); }

/* Check the entire centre line before starting a new plant. Side leaves
   can be missing at a cliff, just as on a hand-planted stalk. */
function budBed(g: Game, i: number, v: number) {
  if (!meadowGround(g, i) || g.T[i] <= 0 || !meadowRoom(g, i, v, 3)) return false;
  for (var h = 0; h <= meadowHeight(v); h++)
    if (!meadowOpen(g, i - h * g.gw)) return false;
  return true;
}
function budBirth(g: Game, i: number, v: number, generation: number) {
  meadowStart(g, i, v);
  g.sh[i] |= generation << 5;
  g.aux[i] = meadowGrow(g, i, 4);
  sparks(g, i % g.gw + 0.5, Math.floor(i / g.gw) - 1, 6, 0.29, [SAND_PAL[v][6], SAND_PAL[v][7]], 14, 0.4, PK_GLINT);
  g.fx.bloom++;
}
function budTrail(g: Game, i: number, v: number) {
  var x = i % g.gw, y = Math.floor(i / g.gw);
  partAdd(g, PK_GLINT, x + 0.5, y + 0.5, 0, -0.25, 28, SAND_PAL[v][7]);
  for (var side of [-1, 1])
    partAdd(g, PK_GLINT, x + 0.5, y + 0.5, side * 0.065, -0.18, 19, SAND_PAL[v][6]);
}

/* The heights at the ends of nine horizontal steps. Check every
   intervening cell, including the vertical drop onto the bank. */
const LEAP_ARC = [7, 9, 10, 11, 11, 10, 9, 7, 4, 0];
function budLeap(g: Game, i: number, side: number) {
  var x = i % g.gw + side * 9;
  if (x < 0 || x >= g.gw || !budBed(g, i + side * 9, MAT.LEAPOD)) return false;
  for (var d = 0; d <= 9; d++) {
    var a = LEAP_ARC[d], b = LEAP_ARC[d - 1] ?? a;
    for (var h = Math.min(a, b); h <= Math.max(a, b); h++)
      if (!meadowOpen(g, i + side * d - h * g.gw)) return false;
  }
  return true;
}
function budSail(g: Game, i: number, side: number) {
  for (var d = 1; d <= 13; d++) {
    var x = i % g.gw + side * d, j = i + side * d;
    if (x < 0 || x >= g.gw || !meadowOpen(g, j)) return 0;
    if (g.m[j + g.gw] !== MAT.WATER) return d >= 3 && budBed(g, j, MAT.SKIFF) ? d : 0;
    if (g.bmark?.[j + g.gw]) return 0;
  }
  return 0;
}
function budRoll(g: Game, i: number, side: number) {
  var x = i % g.gw + side * 5;
  if (x < 0 || x >= g.gw || !budBed(g, i + side * 5, MAT.SPLITCAP)) return false;
  for (var d = 1; d < 5; d++) {
    var j = i + side * d;
    if (!meadowOpen(g, j) || !meadowGround(g, j)) return false;
  }
  return true;
}

/* A pair shares a clock. Only the left plant advances it. The right
   checks the link on its own turn in case its partner has disappeared. */
function budDuet(g: Game, i: number, span: number) {
  var j = i + span, v = MAT.DUET;
  if (i % g.gw + span >= g.gw || g.m[j] !== v || g.T[j] <= 0 || budSpent(g, j) ||
      g.aux[j] !== g.aux[i] || !meadowStands(g, j, v) || meadowStressed(g, j, j)) return false;
  if (g.aux[i] >= BUD_TRAVEL && !(g.sh[j] & BUD_LEFT)) return false;
  for (var d = 0; d <= span; d++) if (!meadowOpen(g, i + d - 7 * g.gw)) return false;
  return budBed(g, i + (span >> 1), v);
}

function budStep(g: Game, i: number, water: number) {
  var v = g.m[i], age = g.aux[i], ready = budReady(v), flying = age >= BUD_TRAVEL;
  var split = v === MAT.SPLITCAP, cut = !meadowStands(g, i, v);
  if (age < ready || budSpent(g, i) || (cut && !split)) {
    g.aux[i] = meadowGrow(g, i, Math.min(ready, age + 1));
    return;
  }
  if (!split) meadowGrow(g, i, age);
  var route = flying ? budRoute(age) : 0, beat = flying ? age - budClock(route) : 0;
  var side = flying && (g.sh[i] & BUD_LEFT) ? -1 : 1;
  var generation = 1 + ((g.sh[i] >> 5) & 1);
  var finish = beat === BUD_BEATS - 1, step = (beat + 1) / BUD_BEATS;
  if (v === MAT.LEAPOD || v === MAT.SKIFF) {
    var reach = (s: number) => v === MAT.SKIFF ? budSail(g, i, s) : water < 0 && budLeap(g, i, s) ? 9 : 0;
    var span = reach(side);
    if (!flying && !span) { side = -1; span = reach(side); }
    if (!span || (flying && span !== route)) { g.aux[i] = ready; return; }
    route = span;
    var d = Math.round(span * step), h = v === MAT.LEAPOD ? LEAP_ARC[d] : 0;
    budTrail(g, i + side * d - h * g.gw, v);
    if (finish) budBirth(g, i + side * span, v, generation);
  } else if (v === MAT.DUET) {
    if (side < 0) {
      var left = i - (route + 8);
      if (i % g.gw < route + 8 || g.m[left] !== v || g.aux[left] !== age || (g.sh[left] & BUD_LEFT)) g.aux[i] = ready;
      return;
    }
    var span = route + 8;
    if (!flying) while (span <= 16 && !budDuet(g, i, span)) span++;
    if (span > 16 || !budDuet(g, i, span)) { g.aux[i] = ready; return; }
    route = span - 8;
    var partner = i + span, middle = i + (span >> 1);
    var head = i - 7 * g.gw;
    budTrail(g, head + Math.round((middle - i) * step), v);
    budTrail(g, head + span - Math.round((partner - middle) * step), v);
    if (finish) {
      budBirth(g, middle, v, Math.max(generation, 1 + ((g.sh[partner] >> 5) & 1)));
      g.sh[partner] = BUD_SPENT | 2;
      g.aux[partner] = ready;
    } else {
      g.sh[partner] |= BUD_LEFT;
      g.aux[partner] = budClock(route) + beat + 1;
    }
  } else {
    if (!cut) { meadowGrow(g, i, ready); return; }
    if (meadowRoot(g, i - 2 * g.gw) !== i) { g.aux[i] = meadowGrow(g, i, ready); return; }
    if (!flying) meadowCut(g, i, 2);
    /* Two bits remember which halves set off. A stopped half stays
       stopped even if its path clears just before the other lands. */
    var open = (budRoll(g, i, -1) ? 1 : 0) | (budRoll(g, i, 1) ? 2 : 0);
    route = flying ? route & open : open;
    if (!route) { g.aux[i] = 8; return; }
    for (var dir of [-1, 1]) if (route & (dir < 0 ? 1 : 2)) {
      budTrail(g, i + dir * Math.round(5 * step), v);
      if (finish) budBirth(g, i + dir * 5, v, generation);
    }
  }
  if (finish) {
    g.sh[i] = BUD_SPENT | 2;
    g.aux[i] = split ? 8 : ready;
  } else {
    g.sh[i] = (g.sh[i] & ~BUD_LEFT) | (side < 0 ? BUD_LEFT : 0);
    g.aux[i] = budClock(route) + beat + 1;
  }
}

function budHint(g: Game, i: number) {
  var v = g.m[i], a = g.aux[i];
  if (budSpent(g, i)) return "spent · no more offspring";
  if (a >= BUD_TRAVEL) return v === MAT.LEAPOD ? "leaping!" : v === MAT.SKIFF ? "sailing!" :
    v === MAT.DUET ? "singing!" : "twins rolling!";
  if (v === MAT.SPLITCAP) return a < budReady(v) ? "growing · wait for gold" : "size 1 ERASE crown · leave stem";
  var state = a < budReady(v) ? "growing" : "waiting";
  if (v === MAT.LEAPOD) return meadowWater(g, i) >= 0 ? "wet · let dry to leap" : "clear sky + 9 cells · " + state;
  if (v === MAT.SKIFF) return "bank · 2–12 drops to sail · " + state;
  return "pair level, 8–16 apart · " + state;
}
