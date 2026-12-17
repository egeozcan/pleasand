/* The long scarf and the life ring. A rescue belongs to the one in trouble.
   The neighbour's job points back by id. Either end can let go, including
   halfway through a throw. No water leaves the grid for a wet scarf. */
"use strict";

interface Peasant {
  soakedUntil?: number; snugUntil?: number; dunkUntil?: number;
  rescue?: { from: number; ring: boolean; start: number; best: number; progress: number; pulled?: boolean; landed?: boolean; snag?: boolean; chill?: boolean };
  nextRescue?: number; wrappedUntil?: number; waveUntil?: number;
}

var RESCUES = true;   /* harness recordings before version 15 */
var RING_WIND = 10, RING_CATCH = 32, SCARF_SNAP = 18, SCARF_DRY = 60;
P_SAY.catchRing = ["grab on!", "catch!", "hold tight, {n}!", "special delivery!"];
P_SAY.landRing = ["land!", "i was winning", "again!", "my boots are full"];
P_SAY.scarf = ["mind the hat!", "hold still!", "duck, {n}!"];
P_SAY.wrapped = ["nice scarf", "ears still here?", "now i'm a parcel", "just my size"];
P_SAY.toasty = ["toasty!", "like a hug", "warm all the way round", "smells of toast"];

/* A proper dunk. A single falling drop still puts a fire out, as before. */
function rescueSoak(g: Game, p: Peasant, x: number, y: number) {
  if (y < 4 || y >= g.gh || x < 0 || x >= g.gw) return;
  for (var j = y * g.gw + x, n = 0; n <= 4; n++, j -= g.gw)
    if (!WET[g.m[j]] || g.T[j] > P_SWEAT) return;
  p.soakedUntil = g.tick + 720;
  if (p.snugUntil) p.snugUntil = 0;
}

function rescueWrap(g: Game, p: Peasant, q: Peasant) {
  p.soakedUntil = 0;
  q.fire = q.roll = 0; q.fireTo = null;
  q.wrappedUntil = g.tick + 32;
  if (p !== q && rescueBank(g, Math.floor(q.x), Math.floor(q.y))) {
    p.idle = q.idle = 28;
    q.dir = -p.dir;
  }
  g.fx.hiss++;
  pSay(g, q, "wrapped", true);
  if (p !== q) feed(g, p.short + " put " + q.short + " out with a wet scarf", "#9eeaff", "scarf", q);
}

/* (chill: a ring for somebody freezing in the water, in winter, when everybody on the bank is chilly too. a neighbour
   on their way to a room or a fire stops to throw it, if they are not too cold themselves. hardy.ts) */
function rescueFree(g: Game, p: Peasant, chill = false) {
  if (p.dead || p.state !== "walk" || p.fire || p.rope || p.climb || p.chute || p.jumping || p.falling || p.swimming ||
      p.panic || p.stun || p.slip || p.ivx || p.sleep || p.acid || p.stingUntil > g.tick || p.roll || p.buried || p.sink || p.zap ||
      p.hunger > P_HUNGRY || p.cold >= (chill ? 300 : SHELTER_COLD) || p.ride || p.rescue ||
      p.pail || p.sweep?.length || p.mortar || p.barrel || p.rubble || p.hlWood || p.hlChop) return false;
  var k = p.task;
  if (k && !(k.kind === "rescue" || k.kind === "toast" || k.kind === "explore" || k.kind === "watch" ||
             k.kind === "admire" || (k.kind === "warm" && k.social) ||
             /* (a chilly thrower: only from a walk to warmth, never from a fire being laid, a tree being cut or a rest. hardy.ts) */
             (chill && !k.resting && !(k.act > 0) && k.builder == null && (k.kind === "shelter" || k.winterFire || k.kind === "huddle")))) return false;
  return rescueBank(g, Math.floor(p.x), Math.floor(p.y));
}

function rescueBank(g: Game, x: number, y: number) {
  if (x < 1 || x >= g.gw - 1 || y < 8 || y >= g.gh || !pFoot(g, x, y) || pOnIce(g, x, y) || navHazard(g, x, y)) return false;
  for (var dy = 0; dy <= 8; dy++)
    if (LIQUID[pCell(g, x, y - dy)] || pBody(g, x, y - dy) || navBad(pCell(g, x, y - dy)) || pHotAt(g, x, y - dy)) return false;
  return true;
}

/* Follow the surface straight up from the swimmer. A lid, oil slick or
   overhang leaves them to their own search for an opening. */
function rescueSurface(g: Game, q: Peasant) {
  var x = Math.floor(q.x), y = Math.floor(q.y);
  if (!WET[pCell(g, x, y)]) return -1;
  for (var n = 0; n < P_ROPE && y > 0; n++, y--) {
    var c = pCell(g, x, y);
    if (pHotAt(g, x, y) || navBad(c)) return -1;
    if (!WET[c]) return AIRY[c] ? y : -1;
  }
  return -1;
}

function rescueArc(t: number, ring: boolean) { return Math.round((ring ? 24 : 12) * t * (1 - t)); }

/* Check the flight as well as the taut line. The hoop lands on the surface
   over the swimmer. A scarf needs to reach a hat, even a rolling one. */
function rescueReach(g: Game, p: Peasant, q: Peasant, ring: boolean, flying: boolean) {
  var x = Math.floor(p.x), y = Math.floor(p.y) - 3, tx = Math.floor(q.x);
  var ty = ring ? rescueSurface(g, q) : Math.floor(q.y) - (q.roll ? 2 : 6);
  var dx = tx - x, dy = ty - y;
  if (ty < 0 || (ring ? dx * dx + dy * dy > P_ROPE * P_ROPE : Math.abs(dx) > 18 || Math.abs(dy) > 8)) return false;
  var steps = Math.max(Math.abs(dx), Math.abs(dy), 1);
  for (var n = 0; n <= steps; n++) {
    var t = n / steps, X = x + Math.round(dx * t), Y = y + Math.round(dy * t);
    var top = flying ? Y - rescueArc(t, ring) : Y;
    for (var h = top; h <= Y; h++) {
      var c = pCell(g, X, h);
      if (h < 0 || !(AIRY[c] || (ring && WET[c])) || pGr(g, X, h) || (ring && (navBad(c) || pHotAt(g, X, h)))) return false;
    }
  }
  return true;
}

function rescuePair(g: Game, q: Peasant, ring: boolean, chill = false) {
  var best: Peasant = null, dist = ring ? P_ROPE + 1 : 19;
  for (var p of g.peasants) {
    var d = Math.abs(q.x - p.x);
    if (p === q || d >= dist || (!ring && !(p.soakedUntil > g.tick)) || p.task?.kind === "rescue" ||
        !rescueFree(g, p, chill) || !rescueReach(g, p, q, ring, true)) continue;
    best = p; dist = d;
  }
  if (!best) return;
  best.task = { kind: "rescue", who: q.id };
  best.idle = 0; best.dir = q.x < best.x ? -1 : 1;
  q.rescue = { from: best.id, ring, start: g.tick, best: 2 * P_ROPE, progress: g.tick };
  if (chill) q.rescue.chill = true;
  pSay(g, best, ring ? "catchRing" : "scarf", false, q);
}

function rescueHolding(p: Peasant, q: Peasant) {
  return p?.task?.kind === "rescue" && p.task.who === q.id;
}

function rescueAble(q: Peasant) {
  return !q.dead && q.state === "walk" && !q.climb && !q.rope && !q.chute && !q.jumping && !q.falling &&
         !q.sleep && !q.stun && !q.slip && !q.acid && !q.buried;
}

/* After both villagers have moved, either keep the line or release both
   ends. A successful pull actually has to bring them ashore. */
function rescueKeep(g: Game, p: Peasant, q: Peasant) {
  var r = q.rescue, age = g.tick - r.start;
  if (!rescueAble(q)) return false;
  if (!r.ring) {
    if (!q.fire || !(p.soakedUntil > g.tick) || !rescueReach(g, p, q, false, true)) return false;
    /* A friend running straight at the cloth can get there first. */
    if (age < SCARF_SNAP && Math.abs(q.x - p.x) > 4) return true;
    rescueWrap(g, p, q);
    return false;
  }
  if (q.fire || r.snag || age > 240) return false;
  var x = Math.floor(q.x), y = Math.floor(q.y);
  if (!WET[pCell(g, x, y)]) {
    if (r.landed && rescueBank(g, x, y)) {
      q.waveUntil = p.waveUntil = g.tick + 36;
      q.idle = p.idle = 36;
      q.dir = -p.dir;
      pSay(g, q, "landRing", true);
      feed(g, p.short + " hauled " + q.short + " ashore", "#ffcf81", "lifeline", q);
    }
    return false;
  }
  if (!rescueReach(g, p, q, true, age <= RING_CATCH)) return false;
  if (age === RING_CATCH) g.fx.splash++;
  if (age < RING_CATCH) return true;
  var d = Math.abs(q.x - p.x) + Math.max(0, q.y - p.y);
  if (d < r.best - 0.5) { r.best = d; r.progress = g.tick; }
  return g.tick - r.progress < 42;
}

function rescueStep(g: Game) {
  for (var q of g.peasants) {
    if (q.task?.kind === "toast" && !rescueFree(g, q)) q.task = null;
    if (q.rescue) {
      var p = handPid(g, q.rescue.from);
      if (rescueHolding(p, q)) {
        if (rescueFree(g, p, !!q.rescue.chill) && rescueKeep(g, p, q)) continue;
        p.task = null;
      }
      q.nextRescue = g.tick + (q.rescue.ring ? 90 : 20);
      q.rescue = null;
    }
    if ((g.tick & 3) || (!q.fire && !q.swimming) || q.nextRescue > g.tick || !rescueAble(q)) continue;
    /* (swimming a good while and freezing in it: a ring for them, task or no task, short of breath or not, and a chilly
       neighbour may throw it. hardy.ts) */
    var freezing = HARDY && !q.fire && q.swimming && q.swimT > 300 && q.cold >= SHELTER_COLD;
    if (q.fire && !(q.soakedUntil > g.tick)) rescuePair(g, q, false);
    else if (!q.fire && q.swimming && (q.dunkUntil > g.tick || q.breath <= P_BREATH - 24 || (!q.task && q.swimT > 300) || freezing) &&
             WET[pCell(g, Math.floor(q.x), Math.floor(q.y))]) rescuePair(g, q, true, freezing);
  }
}

/* No extra air. Change the kick and stroke in pSwim, leaving collisions,
   breathing and the search for an opening under ice to the swimmer. */
function rescueTow(g: Game, q: Peasant) {
  var r = q.rescue;
  if (!r?.ring || g.tick - r.start <= RING_CATCH || !rescueAble(q) || q.fire) return 0;
  var p = handPid(g, r.from);
  if (!rescueHolding(p, q) || !rescueFree(g, p, !!r.chill) || !rescueReach(g, p, q, true, false)) return 0;
  r.pulled = true;
  return q.x < p.x ? 1 : -1;
}

/* Check the whole figure both on the ascent and on each stroke. A drain
   can catch a foot from one column to the side. */
function rescueSwimClear(g: Game, x: number, y: number) {
  if (navHazard(g, x, y)) return false;
  for (var h = y; h >= y - 8; h--) {
    var c = pCell(g, x, h);
    if (!(WET[c] || AIRY[c]) || navBad(c) || pHotAt(g, x, h) || pGr(g, x, h)) return false;
  }
  return true;
}

/* A swimmer can choose to dive, jump or rope up a high lip. The line
   can only pull them across clear water and up an ordinary step. */
function rescuePull(g: Game, q: Peasant, speed: number) {
  var x = Math.floor(q.x + q.dir * speed), y = Math.floor(q.y), r = q.rescue;
  if (x !== Math.floor(q.x)) {
    var rise = pStepUp(g, x, y), stand = y - rise;
    if (rise > 3) { r.snag = true; return; }
    stand += pStepDown(g, x, stand);
    var clear = WET[pCell(g, x, stand)] ? rescueSwimClear(g, x, stand) : rescueBank(g, x, stand);
    if (!clear) { r.snag = true; return; }
  }
  if (pStepX(g, q, speed, true) && !WET[pCell(g, x, Math.floor(q.y))]) r.landed = true;
}
function rescueStroke(g: Game, q: Peasant) { return (g.tick - q.rescue.start - RING_CATCH) % 24; }
function rescueKick(g: Game, p: Peasant) {
  return p.breath <= P_BREATH - 36 && (P_BREATH - p.breath - 36) % 32 < 14 &&
    WET[pCell(g, Math.floor(p.x), Math.floor(p.y) - 7)] && WET[pCell(g, Math.floor(p.x), Math.floor(p.y) - 4)];
}

/* Dry on a nearby straight stretch of bank. A different tongue of the
   same fire can warm the cloth on every tick. No heat stored in scenery. */
function rescueFire(g: Game, x: number, y: number, dir: number, reach = 8) {
  for (var d = 5; d <= reach; d++) for (var h = -1; h <= 10; h++) {
    var fx = x + dir * d, fy = y - h, c = pCell(g, fx, fy);
    if ((c === MAT.FIRE || c === MAT.EMBER) && seasonFireClear(g, x, y, fx, fy)) return true;
  }
  return false;
}
function rescueToast(g: Game, p: Peasant, x: number, y: number) {
  var k = p.task;
  if (k?.kind !== "toast") {
    if (!(p.soakedUntil > g.tick) || (p.anim % 12) || !rescueFree(g, p)) return false;
    for (var dir of [p.dir, -p.dir]) {
      for (var step = 0; step <= 10; step++) {
        var stand = x + step * dir;
        if (step && !rescueBank(g, stand, y)) break;
        /* Leave a cell to spare for a flickering flame. */
        if (rescueFire(g, stand, y, dir, 7)) {
          k = p.task = { kind: "toast", x: stand, y, dir, act: 0 };
          break;
        }
      }
      if (k?.kind === "toast") break;
    }
    if (k?.kind !== "toast") return false;
  }
  if (!(p.soakedUntil > g.tick) || !rescueFree(g, p) || y !== k.y || !rescueFire(g, k.x, y, k.dir) ||
      !rescueBank(g, k.x, y) || (x !== k.x && (!rescueBank(g, x + k.dir, y) || (k.x - x) * k.dir < 0))) {
    p.task = null; return false;
  }
  p.idle = 0; p.dir = k.dir;
  if (x !== k.x) { pStepX(g, p, 0.18); return true; }
  p.pose = "handsOut";
  if (++k.act >= SCARF_DRY) {
    p.task = null; p.soakedUntil = 0; p.snugUntil = g.tick + 1200;
    pSay(g, p, "toasty", true);
  }
  return true;
}

function rescueWalk(g: Game, p: Peasant, x: number, y: number) {
  if (p.task?.kind === "rescue") {
    var q = handPid(g, p.task.who);
    if (q?.rescue?.from !== p.id || !rescueFree(g, p, !!q.rescue.chill)) { p.task = null; return false; }   /* (chill: a chilly thrower's ring. hardy.ts) */
    var r = q.rescue, age = g.tick - r.start;
    p.dir = q.x < p.x ? -1 : 1;
    p.pose = age < RING_WIND ? "cast" : r.ring && age > RING_CATCH && rescueStroke(g, q) < 12 ? "heave" : "handsOut";
    return true;
  }
  /* The very last column of water counts as standing on the bank in
     pGround. Keep going through that last step. */
  if (p.rescue?.ring && WET[pCell(g, x, y)]) {
    var dir = rescueTow(g, p);
    if (dir) { p.dir = dir; rescuePull(g, p, 0.36); return true; }
  }
  return rescueToast(g, p, x, y);
}

/* Clothing and spray are part of the figure. Even a wet scarf in flight
   only draws on the picture. The cold and wet readings use the same clock. */
var R_BLUE = hex32("#24c5ff"), R_DEEP = hex32("#1954b8"), R_FOAM = hex32("#aff6ff");
var R_GOLD = hex32("#ffd753"), R_RUST = hex32("#bf521e"), R_RED = hex32("#ff4925"), R_INK = hex32("#43212d");

function rescueSpray(g: Game, x: number, y: number, age: number, high: boolean) {
  for (var k = 0; k < 10; k++) {
    var t = (age - (k % 3) * 2) / 22;
    if (t < 0 || t >= 1) continue;
    var dx = (k % 2 ? 1 : -1) * (2 + Math.floor(t * (6 + k)));
    var dy = Math.round(t * (1 - t) * (high ? 32 : 19) * (1 - (k % 4) * 0.13));
    iPut(g, x + dx, y - dy, k % 3 ? R_FOAM : P_WHITE);
    if (k % 3 === 0) iPut(g, x + dx, y - dy + 1, R_BLUE);
  }
}

/* Four white bands revolve as the ring flies. On the water, see it
   edge on, with the swimmer's face and shoulders above the front rim. */
function rescueRing(g: Game, x: number, y: number, age: number) {
  if (age < RING_CATCH) {
    for (var dy = -3; dy <= 3; dy++) for (var dx = -3; dx <= 3; dx++) {
      var d = dx * dx + dy * dy;
      if (d < 3 || d > 13) continue;
      var white = (age & 4) ? !dx || !dy : Math.abs(dx) === Math.abs(dy);
      iPut(g, x + dx, y + dy, d > 11 ? R_INK : white ? P_WHITE : dy > 1 ? R_RUST : R_RED);
    }
    return;
  }
  for (var i = -4; i <= 4; i++) {
    var at = Math.abs(i), top = at === 4 ? y - 1 : y;
    iPut(g, x + i, top, at === 2 || at === 3 ? P_WHITE : R_RED);
    iPut(g, x + i, top + 1, at === 2 ? R_FOAM : R_RUST);
    iPut(g, x + i, top + 2, at === 4 ? R_FOAM : R_INK);
  }
  rescueSpray(g, x, y, age - RING_CATCH, true);
}

function rescueDrawLine(g: Game, q: Peasant) {
  var r = q.rescue, p = handPid(g, r.from);
  if (!rescueHolding(p, q) || p.state !== "walk" || q.state !== "walk") return;
  var age = g.tick - r.start, dir = q.x < p.x ? -1 : 1;
  var x = Math.floor(p.x), y = Math.floor(p.y) - 5, tx = Math.floor(q.x);
  var ty = r.ring ? rescueSurface(g, q) : Math.floor(q.y) - (q.roll ? 2 : 6);
  if (ty < 0) return;
  var start = r.ring ? RING_WIND : 5, end = r.ring ? RING_CATCH : SCARF_SNAP;
  var t = clamp((age - start) / (end - start), 0, 1);
  var hx = x + dir * (p.pose === "heave" ? 1 : 3), hy = y + 2;
  var cx = age < start ? x - dir * 3 : Math.round(hx + (tx - hx) * t);
  var cy = age < start ? y - 2 - Math.floor(age / 3) : Math.round(hy + (ty - hy) * t) - rescueArc(t, r.ring);
  var steps = Math.max(1, Math.abs(cx - hx), Math.abs(cy - hy));
  for (var i = 0; i <= steps; i++) {
    var f = i / steps, X = Math.round(hx + (cx - hx) * f), Y = Math.round(hy + (cy - hy) * f);
    if (r.ring) {
      iPut(g, X, Y + 1, R_INK);
      iPut(g, X, Y, (i & 3) ? R_GOLD : P_WHITE);
    } else {
      Y -= Math.round(Math.sin(f * 7 - age * 0.5) * 1.5);
      iPut(g, X, Y, (i & 3) ? R_BLUE : P_WHITE);
      iPut(g, X, Y + 1, R_DEEP);
    }
  }
  if (!r.ring) return;
  if (age >= RING_CATCH && r.pulled) {
    for (var k = 0; k < 5; k++) {
      var wake = (age + k * 5) % 18;
      iPut(g, cx + dir * (5 + (wake >> 1)), cy + ((k + age) & 1), k & 1 ? P_WHITE : R_FOAM);
    }
  }
  rescueRing(g, cx, cy, age);
}

function rescueDraw(g: Game, p: Peasant, x: number, y: number) {
  if (p.state !== "walk") return;
  var now = g.tick, dir = p.dir, wet = p.soakedUntil > now, toast = p.task?.kind === "toast" && p.task.act;
  if (p.swimming && rescueKick(g, p)) {
    for (var b = 0; b < 6; b++) iPut(g, x + (b & 1 ? 1 : -1) * (1 + b % 3), y + (p.anim + b * 3) % 9, b & 1 ? P_WHITE : R_FOAM);
  }
  if (p.waveUntil > now && wet) rescueSpray(g, x, y, now + 36 - p.waveUntil, false);
  if ((!p.fire && p.wrappedUntil > now) || (p.fire && wet)) {
    var age = p.wrappedUntil > now ? now + 32 - p.wrappedUntil : p.fire - SCARF_SNAP;
    var sy = y - (p.roll || p.slip || p.stun ? 2 : 6);
    for (var i = -3; i <= 3; i++) {
      var Y = sy + (i > 0 ? 1 : 0) + (age < 0 ? Math.round(2 * Math.sin(i * 0.6 - age * 0.4)) : 0);
      iPut(g, x + i, Y, Math.abs(i) === 2 ? P_WHITE : R_BLUE);
      iPut(g, x + i, Y + 1, R_DEEP);
    }
    if (age >= 0) rescueSpray(g, x, sy, age, false);
  } else if ((wet || p.snugUntil > now) && !p.swimming && !p.roll && !p.slip && !p.stun && !p.sleep && !p.fire) {
    var gold = !wet, tail = toast ? 6 : 5;
    for (var j = 0; j <= tail; j++) {
      var X = x + dir * (toast ? 2 + j : 1 - j), Y = y - 3;
      if (toast || j > 2) Y += Math.round(Math.sin(j * 0.8 - p.anim * 0.25)) - (toast ? 1 : 0);
      var hot = gold || (toast && j > tail - Math.floor(toast * tail / SCARF_DRY));
      iPut(g, X, Y, j === tail - 1 ? P_WHITE : hot ? R_GOLD : R_BLUE);
      iPut(g, X, Y + 1, hot ? R_RUST : R_DEEP);
    }
    if (toast) {
      for (var n = 0; n < 3; n++) {
        var rise = ((p.anim + 8 * n) % 24) >> 2;
        iPut(g, x + dir * (4 + n * 2 + (rise & 1)), y - 6 - rise, rise > 3 ? P_FROST : P_WHITE);
      }
    } else if (wet && (p.anim & 15) < 10) iPut(g, x - dir * 4, y - 1 + ((p.anim & 15) >> 1), R_FOAM);
  }
}

function rescueMood(g: Game, p: Peasant) {
  if (p.task?.kind === "toast") return p.task.act ? "is toasting a damp scarf" : "is off to dry a scarf";
  if (p.task?.kind === "rescue") {
    var q = handPid(g, p.task.who);
    if (q?.rescue?.from === p.id) return !q.rescue.ring ? "is snapping a wet scarf at " + q.short :
      (q.rescue.pulled ? "is hauling " : "is throwing a ring to ") + q.short;
  }
  if (p.rescue?.ring) return p.rescue.pulled ? "is riding a life ring to shore" : "is reaching for the ring";
  if (p.wrappedUntil > g.tick) return "is out. nice scarf";
  if (p.waveUntil > g.tick) return "is waving from the bank";
  return "";
}
