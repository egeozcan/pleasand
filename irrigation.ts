/* A bucket down the row. The water stays in the world, between the stalks,
   where cropGrow looks for it. No moisture clock or extra growth rule. */
"use strict";

var IRRIGATION = true;   /* off for recordings made through scenario version 12 */
var IR_RANGE = 160, IR_REST = 360, IR_SEARCH = 420;
interface Game { irrigated?: boolean; }
interface Site { waterAfter?: number; waterMiss?: boolean; drainAfter?: number; }
interface DryStalk { x: number; y: number; root: number; }
interface Furrow { x: number; y: number; }
P_SAY.savedRain = ["yesterday's rain!", "kept a little of the shower", "from under our feet"];

/* y is the air over the tip, root the bottom green cell. Use the same
   neighbours as cropGrow. A wet stalk only speaks for itself. */
function irDry(g: Game, s: Site) {
  var dry: DryStalk[] = [];
  if (!s || !s.done || s.handH || s.handD || s.burning) return dry;
  for (var e of s.plan) {
    if (e.v !== MAT.CROP || g.m[e.i] !== MAT.CROP || g.m[e.i + g.gw] !== MAT.SOIL) continue;
    var x = e.i % g.gw, root = (e.i / g.gw) | 0, y = root;
    while (y > 0 && pCell(g, x, y) === MAT.CROP) y--;
    if (pCell(g, x, y) !== MAT.EMPTY || !lGrowth(g, (y + 1) * g.gw + x, x) || lWetUnderGlass(g, x)) continue;
    if (sandHas(g, x, root + 1, MAT.WATER) < 0 && sandHas(g, x, root, MAT.WATER) < 0 &&
        sandHas(g, x, y + 1, MAT.WATER) < 0) dry.push({ x, y, root });
  }
  return dry;
}

/* Pair neighbours from the end we approach. Picking the middle first can
   leave two singletons. Plan and pour in the same order, even from the east. */
function irDelivery(g: Game, s: Site, dry: DryStalk[], east: boolean) {
  var gaps: Furrow[] = [];
  for (var e of s.plan) {
    if (e.v !== MAT.SOIL || g.m[e.i] !== MAT.SOIL || g.m[e.i - g.gw] !== MAT.EMPTY) continue;
    var x = e.i % g.gw, y = ((e.i / g.gw) | 0) - 1;
    if (g.T[e.i] >= 60 || navLethalNear(g, x, y, 1)) continue;
    var gap = { x, y };
    if (irPourSpot(g, gap)) gaps.push(gap);
  }
  gaps.sort((a, b) => east ? b.x - a.x : a.x - b.x);
  var chosen: Furrow[] = [], left = dry;
  for (var count = 2; count >= 1; count--) for (var gap of gaps) {
    var rest = left.filter(t => Math.abs(gap.x - t.x) !== 1 || (gap.y !== t.root && gap.y !== t.root + 1));
    if (left.length - rest.length !== count) continue;
    chosen.push(gap);
    left = rest;
  }
  if (chosen.length) return { gap: chosen[0], load: Math.min(chosen.length, I_LOAD) };
  /* An irregular bed with no gaps still gets the old clear-arc throw. */
  return dry.length >= 3 ? { tip: dry[dry.length >> 1], load: Math.min(dry.length, I_LOAD) } : null;
}

/* The first gap may be under a roof. Only count pours they have room
   to make, including the space to lift the pail. */
function irPourSpot(g: Game, gap: Furrow) {
  for (var y = gap.y + 1; y >= gap.y - 6; y--) for (var dx of [-2, 2, -3, 3])
    if (irCanPour(g, gap.x + dx, y, gap)) return true;
  return false;
}

/* From the raised bucket to the gap, all the way down. They can lean over
   wheat, but not through the side of a house or a glass roof. */
function irCanPour(g: Game, x: number, y: number, gap: Furrow) {
  var d = Math.abs(gap.x - x);
  if (d < 2 || d > 3 || y < gap.y - 6 || y > gap.y + 1 || navStand(g, x, y) !== 1 || !iSafe(g, x, y)) return false;
  for (var col = Math.min(x, gap.x); col <= Math.max(x, gap.x); col++)
    if (pCell(g, col, y - 8) !== MAT.EMPTY) return false;
  for (var row = y - 7; row <= gap.y; row++) if (pCell(g, gap.x, row) !== MAT.EMPTY) return false;
  return true;
}

/* Don't carry a field's own water away. The whole dip observes these
   exclusions, including a cell at the very edge of a fire pond. */
function irBarred(g: Game) {
  var bar = iBarred(g, null);
  for (var s of g.sites) if (s.kind === "farm") bar.push(s);
  return bar;
}
function irDip(g: Game, x: number, y: number, bar: Site[], deep = false) {
  if (LIQUID[pCell(g, x, y)] || navStand(g, x, y) !== 1) return -1;
  var j = iScoopAt(g, x, y, true, bar, deep);
  if (j < 0 || !iSafe(g, x, y)) return -1;
  for (var col = Math.min(x, j % g.gw); col <= Math.max(x, j % g.gw); col++)
    if (!AIRY[pCell(g, col, y)] && !P_LEAF[pCell(g, col, y)]) return -1;
  return j;
}

/* Search for a dry, reachable BANK, with the field as the hint. A nearer
   lake behind glass never becomes the destination. Check the return too. */
function irBank(g: Game, p: Peasant, s: Site, dry: DryStalk[], nearField = false) {
  var here = navHere(g, p);
  if (!here) return null;
  var bar = irBarred(g);
  var path = navFind(g, here.x, here.y, (x, y) =>
    (!nearField || Math.abs(x - s.cx) <= I_POND_NEAR) && Math.abs(x - here.x) <= IR_RANGE && Math.abs(y - here.y) <= 24 && irDip(g, x, y, bar) >= 0,
    s.cx, s.y1, IR_SEARCH);
  /* They can wade through a furrow, but swimming costs them the bucket. */
  if (!path || path.some(step => navStand(g, step.x, step.y) !== 1)) return null;
  var bank = path.length ? path[path.length - 1] : here;
  var delivery = irDelivery(g, s, dry, bank.x > s.cx);
  if (!delivery) return null;
  var { gap, tip } = delivery;
  var goal = gap ? (x, y) => irCanPour(g, x, y, gap) :
    (x, y) => iThrowFrom(g, x, y, tip) && iClearArc(g, x, y, tip, false);
  var back = navFind(g, bank.x, bank.y, goal, s.cx, s.y1, IR_SEARCH);
  if (!back || back.some(step => navStand(g, step.x, step.y) !== 1)) return null;
  return { x: bank.x, y: bank.y };
}

/* One bucket per row, at most two in the village. A bailer already on the
   way counts. Let another hand try later if this one couldn't get there. */
function irDispatch(g: Game, p: Peasant) {
  if (p.pail || g.peasants.filter(q => q.task && q.task.irrigate).length >= 2) return false;
  var rows = [];
  for (var s of g.sites) {
    var d = Math.abs(s.cx - p.x);
    if (s.kind !== "farm" || d > IR_RANGE || s.waterAfter > g.tick || iCrew(g, "bucket", s.id)) continue;
    var dry = irDry(g, s);
    if (dry.length >= 2) rows.push({ s, dry, d });
  }
  rows.sort((a, b) => b.dry.length - a.dry.length || a.d - b.d);
  for (var row of rows.slice(0, 2)) {
    var w = irBank(g, p, row.s, row.dry);
    row.s.waterMiss = !w;
    row.s.waterAfter = g.tick + IR_REST;
    if (!w) continue;
    p.task = { kind: "bucket", field: row.s.id, irrigate: true, t: 0, act: 0, w };
    return true;
  }
  return false;
}

function irFinish(g: Game, p: Peasant, s: Site, failed = false) {
  if (s) { s.waterAfter = g.tick + IR_REST; s.waterMiss = failed; }
  if (p.pail) iSpill(g, p);
  return iDone(p, true);
}

function irFetch(g: Game, p: Peasant, k: Task) {
  var s = bSite(g, k.field), dry = irDry(g, s);
  if (k.threw || k.filled || !dry.length) return irFinish(g, p, s);
  var x = Math.floor(p.x), y = Math.floor(p.y), bar = irBarred(g);
  var j = irDip(g, k.w.x, k.w.y, bar);
  if (j < 0) {
    k.act = 0;
    if (k.retried || !(k.w = irBank(g, p, s, dry))) return irFinish(g, p, s, true);
    k.retried = true;
    return false;
  }
  if (x !== k.w.x || y !== k.w.y || p.swimming) {
    var key = "dip" + k.w.x + ":" + k.w.y;
    pLeg(k, key);
    if (iWalk(g, p, k, key, k.w.x, k.w.y, (X, Y) => X === k.w.x && Y === k.w.y)) return irFinish(g, p, s, true);
    return false;
  }
  p.pose = (k.act >> 3) & 1 ? "eatB" : "stand";
  p.dir = j % g.gw < x ? -1 : 1;
  if (++k.act === 16) {
    k.east = x > s.cx;
    var delivery = irDelivery(g, s, dry, k.east);
    if (!delivery) return irFinish(g, p, s);
    k.cast = !delivery.gap;
    var col = j % g.gw, row = (j / g.gw) | 0, drain = bSiteAround(g, col, row, "rain drain", 0);
    k.rain = !!drain && row > drain.y0 && row < drain.y1 && pCell(g, col, drain.y0) === MAT.GRATE;
    p.pail = iScoop(g, j, true, delivery.load, bar);
    k.filled = true; k.act = 0; k.best = null;
  }
  return true;
}

/* Recompute the useful gaps, including on the very tick a drop leaves the
   bucket. Rain, harvest and the player's brush can all beat them to it. */
function irPour(g: Game, p: Peasant, k: Task) {
  var s = bSite(g, k.field), dry = irDry(g, s);
  var gap = dry.length && irDelivery(g, s, dry, k.east)?.gap;
  if (!gap) return irFinish(g, p, s);
  if (!k.pour || gap.x !== k.pour.x || gap.y !== k.pour.y) {
    k.act = 0; k.pour = gap;
    pLeg(k, "pour" + gap.x);
  }
  var x = Math.floor(p.x), y = Math.floor(p.y);
  if (!irCanPour(g, x, y, gap) || p.swimming) {
    if (iWalk(g, p, k, k.leg, gap.x, gap.y, (X, Y) => irCanPour(g, X, Y, gap))) return irFinish(g, p, s, true);
    return false;
  }
  p.dir = gap.x < x ? -1 : 1;
  p.pose = "hammerA";
  if (++k.act < 18) return true;
  iTipCell(g, gap.y * g.gw + gap.x, p.pail.shift());
  g.fx.splash++;
  if (!g.irrigated) {
    feed(g, p.name + " is watering the wheat, a drop between the stalks", "#9ad0ff", "irrigate", s);
    g.irrigated = true;
  }
  if (!k.poured && k.rain) pSay(g, p, "savedRain", true);
  k.poured = (k.poured || 0) + 1;
  k.act = 0;
  if (!p.pail.length) { p.pail = null; return irFinish(g, p, s); }
  return true;
}

function irReadout(g: Game, s: Site) {
  var n = irDry(g, s).length;
  return n ? " · " + n + " DRY" + (iCrew(g, "bucket", s.id) ? " · BUCKET COMING" :
    s.waterMiss && s.waterAfter > g.tick ? " · NO WATER ROUTE" : "") : "";
}
function irMood(g: Game, p: Peasant, k: Task) {
  if (p.pail && iVictim(g, p)) return "is running at somebody who is on fire with a bucket";
  if (!p.pail) return "is fetching water for the wheat";
  if (k.rain) return "is watering the wheat with rain saved under the slats";
  return k.cast ? "is watering the wheat" : "is watering the wheat down the row";
}
function irDrawPour(g: Game, by: number, k: Task) {
  if (k.act < 6) return;
  var end = Math.floor((k.pour.y - by) * (k.act - 5) / 12);
  for (var dy = 2; dy <= end; dy++) if ((dy + k.act) % 4)
    iPut(g, k.pour.x, by + dy, I_PAIL_WET);
}
