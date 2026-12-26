/* =====================================================================
   PLEASAND  --  hardy.ts

   getting through the winter. at the end of every summer the village
   lays in: three logs of firewood apiece, kept apart from the building
   wood, and a few sheaves reaped off the fields, the stalks left
   standing. out in the cold with no room to reach and nothing to burn,
   two peasants stand close and lose their warmth half as fast. and somebody who cannot find anything to
   eat gets brought something, by a neighbour with a sheaf or a salt
   fish in their pocket. and a few of the old ways out of trouble work
   better: a hurried walk home, a fire on the way, a room given up on,
   a hearth on a slope, a ring for a freezing swimmer, a drowned furrow
   sown again, and a swimmer who ducks under a lip of rock for the air.
   ===================================================================== */
"use strict";

interface Peasant { firewood?: number; noRoom?: { x: number; y: number; until: number }; huddleUntil?: number; biteFrom?: number; fwOut?: number; fwStamp?: string | null; }
interface Game { layInNews?: number; }

var HARDY = true;   /* harness recordings before version 20 */
var HARDY_FIREWOOD = 3, HARDY_SHEAVES = 3;
var HARDY_HUDDLE_RANGE = 60, HARDY_BITE_RANGE = 160;
var HARDY_WHEAT = new Uint8Array(NMAT); HARDY_WHEAT[MAT.WHEAT] = 1;

P_SAY.layIn = ["better get some wood in", "winter's coming", "one for the fire", "the nights are drawing in"];
P_SAY.reap = ["one for the winter", "into the sack", "*swish*", "a sheaf put by"];
P_SAY.noRoom = ["can't get in there", "the long way, then", "no way in"];
P_SAY.tooFar = ["too far. fire first", "i'll never make it home", "warm up, then go"];
P_SAY.huddle = ["budge up", "share a bit of warmth?", "your elbow's cold", "closer. closer"];
P_SAY.bring = ["here, eat something", "you look starved", "i saved you a bite"];
P_SAY.thanks = ["thank you!", "oh, bless you", "*munch*", "you're a star"];

/* Summer preparations follow the coming winter, even in a hot summer. */
function hardyLayingIn(g: Game) {
  return HARDY && !isWinter(g) && SEASON_TICKS - (g.tick - g.seasonStart) % SEASON_TICKS <= seasonWinter(g).layIn;
}

function hardyForecast(g: Game) {
  var season = Math.floor((g.tick - g.seasonStart) / SEASON_TICKS);
  if (g.layInNews === season) return;
  g.layInNews = season;
  var winter = seasonWinter(g);
  var news = winter === WINTERS[2] ? "harsh winter ahead. lay in some firewood early" :
    winter === WINTERS[0] ? "mild winter ahead. time to lay in some firewood" :
    "the evenings are drawing in. time to lay in some firewood";
  feed(g, news, "#e8c890", "layin");
}

/* -------------------------------------------------------------------
   LAYING IN: firewood and sheaves, for the winter
   ------------------------------------------------------------------- */
function hardyLayIn(g: Game, p: Peasant) {
  if (!hardyLayingIn(g) || p.hunger > P_HUNGRY || p.cold >= SHELTER_COLD || p.climb || p.rope || p.swimming) return false;
  var busy = 0;
  for (var q of g.peasants) if (q !== p && !q.dead && q.task && (q.task.stock || q.task.kind === "layin")) busy++;
  if (busy * 2 >= bAlive(g)) return false;   /* (half the village at most, so the building goes on) */
  if (!VARIED_SEASONS) hardyForecast(g);
  if ((p.firewood || 0) < HARDY_FIREWOOD && !p.chopCD) {
    var t = pFind(g, p, P_WOOD, 140, (g2, x, y) => !pAvoid(g2, p, x) && pChoppable(g2, x, y), 60);
    if (t) {
      p.task = { kind: "chop", stock: true, x: t.x, y: t.y, t: 0, act: 0, n: 0, want: true };
      pSay(g, p, "layIn");
      return true;
    }
  }
  if (g.know.farm && (p.sheaves || 0) < HARDY_SHEAVES) {
    var ok = (g2, x, y) => !pAvoid(g2, p, x) && !pNoField(g2, p, x, y) && !!bSiteAround(g2, x, y, "farm", 1) && pEdible(g2, x, y);
    var e = pFind(g, p, HARDY_WHEAT, 140, ok, 40);
    if (e) { p.task = { kind: "layin", x: e.x, y: e.y, t: 0, act: 0, want: true }; return true; }
  }
  return false;
}
/* a chop for the woodpile: the log goes in with the firewood, not the building wood */
function hardyStockLog(p: Peasant) {
  if ((p.firewood || 0) >= HARDY_FIREWOOD || !(p.logs > 0)) return;
  p.logs--; p.firewood = (p.firewood || 0) + 1;
}
/* a winter fire to lay: the firewood comes out first, as logs, enough for a fire. (logs still out on loan to a fire
   let be, and not yet given back: this fire has them now, the loan and all) */
function hardyUnpack(p: Peasant) {
  if (!HARDY) return 0;
  var lent = Math.min(p.fwOut || 0, p.logs || 0);
  p.fwOut = 0; p.fwStamp = null;
  if (!p.firewood) return lent;
  var n = Math.min(p.firewood, Math.max(0, 3 - (p.logs || 0)), Math.max(0, P_LOGS - (p.logs || 0)));
  p.firewood -= n; p.logs = (p.logs || 0) + n;
  return n + lent;
}
/* a fire of logs laid out of the firewood: the logs are on loan to that fire until they are stacked on it. (fwStamp:
   the fire's task and the peasant both carry it, so a save keeps the loan) */
function hardyLend(g: Game, p: Peasant, lay: Task, n: number) {
  if (!n) return;
  var stamp = g.tick + ":" + p.id;
  lay.fwStamp = stamp; p.fwStamp = stamp; p.fwOut = n;
}
/* the loan: stacked on the fire (the camp past its first look), the firewood is burnt; the fire let be, for anything
   else at all, back into the bundle what is left of the logs */
function hardyFwKeep(p: Peasant) {
  if (!p.fwOut) return;
  var k = p.task;
  if (k && k.fwStamp === p.fwStamp && !(k.act > 20)) return;
  if (!(k && k.fwStamp === p.fwStamp)) hardyRepack(p, p.fwOut);
  p.fwOut = 0; p.fwStamp = null;
}
/* (and back into the bundle, if no fire of logs came of it: builders never get the firewood) */
function hardyRepack(p: Peasant, n: number) {
  /* (never past the bundle's three: logs chopped since, on top of the loan, stay logs) */
  n = Math.min(n, p.logs || 0, Math.max(0, HARDY_FIREWOOD - (p.firewood || 0)));
  if (n > 0) { p.logs -= n; p.firewood = (p.firewood || 0) + n; }
}
function hardyLayInTask(g: Game, p: Peasant, k: Task) {
  if (!hardyLayingIn(g) || p.hunger > P_HUNGRY * 2 || ++k.t > 2400) return iDone(p, false);
  var ok = (g2, x, y) => !pAvoid(g2, p, x) && !!bSiteAround(g2, x, y, "farm", 1) && pEdible(g2, x, y);
  if (g.m[k.y * g.gw + k.x] !== MAT.WHEAT || !ok(g, k.x, k.y)) {
    var t = pFind(g, p, HARDY_WHEAT, 4, ok);
    if (!t) return iDone(p, (p.sheaves || 0) > 0);
    k.x = t.x; k.y = t.y; k.act = 0;
  }
  var fx = Math.floor(p.x), fy = Math.floor(p.y), dx = k.x + 0.5 - p.x;
  if (Math.abs(dx) > 3.5 || k.y < fy - 10 || k.y > fy + 2) {
    var left = pathGo(g, p, "layin" + k.x + "," + k.y, k.x, k.y, pathNear(k.x, k.y, 3, 10, 2));
    if (left < 0) p.dir = dx < 0 ? -1 : 1;
    if (pStuck(p, k, left > 0 ? left : Math.abs(dx))) { pGiveUp(g, p, k.x); return false; }
    p.idle = 0; k.act = 0;
    return false;
  }
  if (Math.abs(dx) > 0.5) p.dir = dx < 0 ? -1 : 1;
  k.act++;
  p.pose = (k.act >> 3) & 1 ? "eatB" : null;
  if (k.act % 30 === 0) {
    heatVacate(g, k.y * g.gw + k.x);
    pChips(g, k.x + 0.5, k.y + 0.5, 3, [SAND_PAL[MAT.WHEAT][0], SAND_PAL[MAT.WHEAT][100]]);
    p.sheaves = (p.sheaves || 0) + 1;
    if (p.sayT <= 0 && Math.random() < 0.5) pSay(g, p, "reap");
    if (p.sheaves >= HARDY_SHEAVES) return iDone(p, true);
    var more = pFind(g, p, HARDY_WHEAT, 3, ok);
    if (!more) return iDone(p, true);
    k.x = more.x; k.y = more.y;
  }
  return true;
}

/* -------------------------------------------------------------------
   A DROWNED FURROW: sown again, if the water has somewhere to go
   ------------------------------------------------------------------- */
/* bShove's search, without the shove: open air reachable through the water (not through a bush grown over the field,
   say). a furrow whose water cannot go anywhere is let be, as it always was, so the field counts as done */
var HARDY_SEEN: Uint8Array, HARDY_Q: Int32Array;
function hardyShovable(g: Game, j: number) {
  var gw = g.gw, n = g.m.length;
  if (!HARDY_SEEN || HARDY_SEEN.length !== n) { HARDY_SEEN = new Uint8Array(n); HARDY_Q = new Int32Array(256); }
  var Q = HARDY_Q, seen = HARDY_SEEN, t = 0, found = false;
  Q[t++] = j; seen[j] = 1;
  for (var h = 0; h < t && !found; h++) {
    var i = Q[h], x = i % gw;
    for (var nb of [i - gw, x > 0 ? i - 1 : -1, x < gw - 1 ? i + 1 : -1, i + gw]) {
      if (nb < 0 || nb >= n || seen[nb]) continue;
      if (g.m[nb] === MAT.EMPTY) { found = true; break; }
      if (WET[g.m[nb]] && t < Q.length) { seen[nb] = 1; Q[t++] = nb; }
    }
  }
  for (h = 0; h < t; h++) seen[Q[h]] = 0;
  return found;
}

/* -------------------------------------------------------------------
   HUDDLING: no room to reach and nothing to burn
   ------------------------------------------------------------------- */
function hardyExposed(g: Game, q: Peasant) {
  return !q.dead && q.state === "walk" && !q.swimming && !q.sleep && !q.fire && !q.climb && !q.rope &&
    !seasonInside(g, Math.floor(q.x), Math.floor(q.y));
}
/* (called once the fire search has come up empty, seasonSeek: whatever fuel they carry makes no fire here) */
function hardyHuddleStart(g: Game, p: Peasant) {
  if (!HARDY || !isWinter(g)) return null;
  var best: Peasant = null, bd = HARDY_HUDDLE_RANGE;
  for (var q of g.peasants) {
    if (q === p || !hardyExposed(g, q) || Math.abs(q.y - p.y) > 20) continue;
    var d = Math.abs(q.x - p.x);
    if (d < bd) { bd = d; best = q; }
  }
  if (!best) return null;
  return { kind: "huddle", who: best.id, x: Math.floor(best.x), y: Math.floor(best.y), t: 0 };
}
function hardyClose(g: Game, p: Peasant, q: Peasant) {
  return Math.abs(q.x - p.x) <= 2 && Math.abs(q.y - p.y) <= 6 &&
    pClearLine(g, Math.floor(p.x), Math.floor(p.y) - 4, Math.floor(q.x), Math.floor(q.y) - 4);
}
function hardyHuddleTask(g: Game, p: Peasant, k: Task) {
  var q = handPid(g, k.who);
  if (!isWinter(g) || p.cold <= 0 || ++k.t > 2400 || !q || !hardyExposed(g, q)) return iDone(p, true);
  if (hardyClose(g, p, q)) {
    if (!k.resting) { k.resting = true; pSay(g, p, "huddle", false, q); }
    p.dir = q.x < p.x ? -1 : 1; p.pose = "handsOut"; p.idle = 0;
    p.huddleUntil = q.huddleUntil = g.tick + 2;
    return true;
  }
  k.resting = false;
  if ((k.t % 60) === 1) { k.x = Math.floor(q.x); k.y = Math.floor(q.y); }
  var left = pathGo(g, p, "huddle" + k.who + "," + k.x + "," + k.y, k.x, k.y, pathNear(k.x, k.y, 2, 6, 6));
  if (left < 0) p.dir = q.x < p.x ? -1 : 1;
  if (pStuck(p, k, left > 0 ? left : Math.abs(q.x - p.x))) return iDone(p, false);
  p.idle = 0;
  return false;
}

/* -------------------------------------------------------------------
   BRINGING A BITE: somebody starving, who could not find any food
   ------------------------------------------------------------------- */
function hardyStarving(g: Game, q: Peasant) {
  return !q.dead && q.state === "walk" && q.hunger > P_HUNGRY * 3 && q.eatCD > 0 && !q.sheaves && !(q.fish >= 1);
}
function hardyBite(g: Game, p: Peasant) {
  if (!HARDY || p.hunger >= I_FED || p.cold >= SHELTER_COLD || (!(p.sheaves >= 1) && !(p.fish >= 1)) || (g.tick % 3)) return false;
  var best: Peasant = null, bd = HARDY_BITE_RANGE;
  for (var q of g.peasants) {
    if (q === p || !hardyStarving(g, q) || Math.abs(q.y - p.y) > 40) continue;
    var helper = q.biteFrom != null ? handPid(g, q.biteFrom) : null;
    if (helper && helper.task?.kind === "bite" && helper.task.who === q.id) continue;
    var d = Math.abs(q.x - p.x);
    if (d < bd) { bd = d; best = q; }
  }
  if (!best) return false;
  best.biteFrom = p.id;
  p.task = { kind: "bite", who: best.id, x: Math.floor(best.x), y: Math.floor(best.y), t: 0 };
  return true;
}
function hardyBiteTask(g: Game, p: Peasant, k: Task) {
  var q = handPid(g, k.who);
  if (!q || q.dead || q.hunger < P_HUNGRY || ++k.t > 2400 || (!(p.sheaves >= 1) && !(p.fish >= 1))) return iDone(p, false);
  /* (handed over, not through a wall or a floor) */
  if (Math.abs(q.x - p.x) <= 3 && Math.abs(q.y - p.y) <= 6 &&
      pClearLine(g, Math.floor(p.x), Math.floor(p.y) - 4, Math.floor(q.x), Math.floor(q.y) - 4)) {
    if (p.sheaves >= 1) { p.sheaves--; loftEat(g, q); }
    else { p.fish--; q.hunger = Math.max(0, q.hunger - 1400); q.pose = "eatB"; q.idle = 20; }
    q.eatCD = 0; q.biteFrom = null;
    p.dir = q.x < p.x ? -1 : 1; p.idle = 30;
    pSay(g, p, "bring", true, q); pSay(g, q, "thanks", true);
    feed(g, p.short + " brought " + q.short + " something to eat", "#e8c890", "bite", q);
    return iDone(p, true);
  }
  if ((k.t % 60) === 1) { k.x = Math.floor(q.x); k.y = Math.floor(q.y); }
  var left = pathGo(g, p, "bite" + k.who + "," + k.x + "," + k.y, k.x, k.y, pathNear(k.x, k.y, 3, 6, 6));
  if (left < 0) p.dir = q.x < p.x ? -1 : 1;
  if (pStuck(p, k, left > 0 ? left : Math.abs(q.x - p.x))) return iDone(p, false);
  p.idle = 0;
  return false;
}

/* -------------------------------------------------------------------
   A ROOM THEY CANNOT GET INTO: given up on, and let be a while
   ------------------------------------------------------------------- */
/* a walk to a room that has got no nearer in ten seconds: bobbing about in a flooded shaft, back and forth along a
   bank. (pStuck is fooled by the little gains: this goes by the nearest they have ever been) */
function hardyStalled(g: Game, p: Peasant, k: Task, d: number) {
  /* (a new route, much the longer way round: the old nearest is no yardstick for it. a fresh start from here, a few
     times a walk, as pStuck does. a new route about as long, as a bank walked back and forth gives every little while,
     keeps the old one. hNavAt: pStuck keeps its own navAt on the same task) */
  var at = p.nav && p.nav.at;
  if (at != null && at !== k.hNavAt) {
    k.hNavAt = at;
    if (k.near != null && d > k.near + 8 && (k.hDetours || 0) < 4) { k.hDetours = (k.hDetours || 0) + 1; k.near = k.mark = d; k.markT = g.tick; return false; }
  }
  if (k.near == null || d < k.near) k.near = d;
  if (k.mark == null) { k.mark = k.near; k.markT = g.tick; return false; }
  if (g.tick - k.markT < 600) return false;
  var stalled = k.mark - k.near < 4;
  k.mark = k.near; k.markT = g.tick;
  return stalled;
}
/* in the room, resting: whatever the walk there was, it is over. (nudged out again later, they start the count afresh) */
function hardyRested(k: Task) {
  if (!HARDY) return;
  delete k.near; delete k.mark; delete k.markT; delete k.hNavAt;
}
function hardyNoRoom(g: Game, p: Peasant, x: number, y: number) { p.noRoom = { x, y, until: g.tick + 2400 }; }
function hardyShut(g: Game, p: Peasant, x: number, y: number) {
  var r = HARDY && p.noRoom;
  return !!r && r.until > g.tick && Math.abs(x - r.x) <= 10 && Math.abs(y - r.y) <= 6;
}

/* chilled through, they will not jump, leap, climb a rope, throw a hook or climb up through a bush (pTryJump, pTryLeap,
   pTryClimb, pTryHook, pTryUp: past cold 400). a route that needs any of those is no route for them: the room or the
   fireside up a ledge they could have jumped warm is one they never reach. (was: routed up it, stuck at its foot, the
   errand given up and the same spot picked again, over and over, till they froze). from 400, where the refusals start:
   a route found warmer is looked for again as they pass it (pathGo) */
var HARDY_COLDM = new Uint8Array(16);
HARDY_COLDM[NAV_JUMP] = HARDY_COLDM[NAV_LEAP] = HARDY_COLDM[NAV_ROPE] = HARDY_COLDM[NAV_HOOK] = HARDY_COLDM[NAV_UP] = 1;
function hardyColdNav(p: Peasant) { return HARDY && p.cold > 400 && !p.fire; }
/* a route found for somebody chilled through, and they now are, and the way on has a move in it they will not make:
   look again. (only then: a route found for the cold is good warm too, and a warm one with no climb in it is good cold) */
function hardyReroute(p: Peasant, nv: any) {
  if (!HARDY || nv.cold || !hardyColdNav(p)) return false;
  for (var k = nv.i; k < nv.path.length; k++) if (HARDY_COLDM[nv.path[k].m]) return true;
  return false;
}
/* out in the winter, cold and getting colder, looking for warmth between goes: nothing taken up meanwhile but what
   keeps them alive (food, wood or rushes for a fire, a bucket at a fire, a rescue, warmth itself). (was: the 240 ticks
   between looks went on fishing, exploring, building across the valley, and the next look came too late) */
var HARDY_COLD_OK: { [k: string]: boolean } = { eat: true, chop: true, forage: true, bucket: true, rescue: true, toast: true, camp: true,
  light: true, shelter: true, huddle: true, warm: true, digout: true, layin: true };
function hardyHoldOn(g: Game, p: Peasant) {
  return HARDY && isWinter(g) && p.cold > 200 && !seasonInside(g, Math.floor(p.x), Math.floor(p.y));
}
function hardyPick(g: Game, p: Peasant) {
  var hold = hardyHoldOn(g, p);
  pPickTask(g, p);
  /* (to bed is to a room, for anybody with a home: their sky home, say. without one, they would lie down out here) */
  if (hold && p.task && !hardyColdOk(g, p, p.task)) p.task = null;
}
function hardyColdOk(g: Game, p: Peasant, k: Task) {
  if (HARDY_COLD_OK[k.kind] || k.winterFire) return true;
  /* (a meal from the pantry or the granary in the hill is food all the same: pFoodTask) */
  if ((k.kind === "loft" && k.job === "meal") || k.kind === "hlgrain") return true;
  return k.kind === "sleep" && !!bHome(g, p);
}
/* and the looks closer together, that cold */
function hardyRetry(g: Game, p: Peasant) { return g.tick + (HARDY && p.cold > 200 ? 60 : 240); }
/* a walk to warmth, that cold, is not broken off for a meal until the hunger is worse than the cold */
function hardyKeepWalking(p: Peasant) {
  var k = p.task;
  return HARDY && p.cold > 200 && !!k && (k.kind === "shelter" || k.winterFire || k.kind === "huddle") && p.hunger < P_STARVE * 0.75;
}
/* Rain can collect on the washing between two flats, over the stairs
   the builders take to a tower. A swimmer can duck into the dry flat
   just as a walker can. Check all the way down and through the door. */
function hardyDoor(g: Game, from: number, x: number, y: number) {
  if (!HARDY || !SKYWARD || !SKY_TOWERS || !g.know.deck || pCell(g, x, y) !== MAT.DOOR) return 0;
  /* A submerged swimmer can float higher than a walker's step above
     the sill. Let them dive under the lintel if the way down is clear. */
  var d = pDuckUnder(g, x, y, SKY_SAFETY && pWater(g, from, y - 7) ? 4 : 2);
  if (!d || navStand(g, x, y + d) !== 1 || pBlocked(g, x, y + d) || pWater(g, x, y + d - 7)) return 0;
  for (var k = 1; k <= d; k++) if (pBody(g, from, y + k)) return 0;
  return d;
}
/* Meltwater caught on the washing or a leaf can drown someone with dry boots.
   They can't swim in it. Take an ordinary step to air, even mid-job. */
function hardyAirStep(g: Game, p: Peasant, x: number, y: number) {
  if (!HARDY || !SKY_SAFETY || !SKYWARD || !g.know.deck) return false;
  for (var d = -1; d <= 1; d += 2) {
    var nx = x + d, up = pStepUp(g, nx, y);
    if (up > 3) continue;
    var ny = y - up;
    ny += pStepDown(g, nx, ny);
    if (navStand(g, nx, ny) !== 1 || pBlocked(g, nx, ny) || pWater(g, nx, ny - 7) || navLethalNear(g, nx, ny, 1)) continue;
    p.dir = d;
    pathStale(p);
    if (pStepX(g, p, P_WALK_SPEED)) return true;
  }
  return false;
}
/* In a flooded gallery the shaft can be the only way to breathe.
   Rungs keep water out, but aren't AIRY. Require a dry, whole flight
   beside the swimmer and a clear way back to it. */
function hardyDryLadder(g: Game, from: number, x: number, y: number) {
  if (pCell(g, x, y - 7) !== MAT.LADDER) return false;
  for (var k = 0; k <= 8; k++) if (pCell(g, x, y - k) !== MAT.LADDER) return false;
  for (var i = x; i !== from; i += Math.sign(from - x)) {
    if (pBlocked(g, i, y) || pBody(g, i, y - 8) || navHazard(g, i, y)) return false;
  }
  return true;
}
/* a swimmer short of breath, making for air they have found (pAirDir), with a lip of rock at head height in the way and
   water under it: down under it, as a walker ducks a lintel. (was: the lip turned them round, and round again, a few
   cells from the air, until they drowned: a pool in a cave off a mine's shaft, opening to it only low down) */
function hardyDuck(g: Game, p: Peasant, x: number, y: number) {
  if (p.breath < P_BREATH - 60) {
    var door = hardyDoor(g, Math.floor(p.x), x, y);
    if (door) return door;
  }
  if (!HARDY || !(p.airDir === 1 || p.airDir === -1) || !(p.breath < P_BREATH - 60)) return 0;
  for (var d = 1; d <= 3; d++) if (pRoom(g, x, y + d) && LIQUID[pCell(g, x, y + d - 4)]) return d;
  return 0;
}
/* a pocketful handed over (what was left on a site's pile, what somebody leaving the valley had on them): no more
   than the pocket holds. the rest is lost: the site's pile is emptied all the same, and a leaver takes theirs out of the
   valley. (was: anything, and a pocket of 21 ash, over the soak's limit). had:
   what the pocket held before, which is never taken away */
function hardyPocket(r: string, n: number, had = 0) {
  if (!HARDY) return n;
  var cap = r === "firewood" ? HARDY_FIREWOOD : r === "stone" || r === "iron" ? null : L_POCKET[r];
  return cap == null ? n : Math.min(n, Math.max(cap, had));
}

/* what they are up to, for the inspector (game.ts pMood) */
function hardyMood(g: Game, p: Peasant) {
  var k = p.task;
  if (!HARDY) return "";
  /* (the one huddled up to: warm by half too, whatever they were at) */
  if (p.huddleUntil > g.tick && !(k && k.kind === "huddle")) {
    var by = g.peasants.find(q => q !== p && !q.dead && q.task?.kind === "huddle" && q.task.who === p.id && q.task.resting);
    if (by) return "is sharing warmth with " + by.short;
  }
  if (!k) return hardyHoldOn(g, p) && p.cold > 200 ? "is freezing. nothing else till they are warm" : "";
  if (k.kind === "chop" && k.stock) return "is laying in firewood for the winter";
  if (k.kind === "layin") return "is reaping sheaves for the winter";
  if (k.kind === "huddle") {
    var q = handPid(g, k.who), n = q ? q.short : "somebody";
    return k.resting ? "is huddling with " + n + " for warmth" : "is going to huddle with " + n + ". no fire, no room";
  }
  if (k.kind === "bite") {
    var h = handPid(g, k.who);
    return "is bringing something to eat to " + (h ? h.short : "somebody");
  }
  /* (chilled through: the routes leave out the climbs they will not make. hardyColdNav) */
  var climb = hardyColdNav(p) ? ". too cold to climb now" : "";
  if (k.kind === "shelter" && !k.resting && p.cold > 200) return "is hurrying inside. " + (climb ? "too cold to climb now" : "half frozen");
  if (!k.winterFire) return "";
  /* (on the way: why, or the hurry. at it, chopping, laying, striking, waiting, warming: what they are at, and why) */
  var at = k.act > 0 || k.builder != null || !!k.resting;
  if (!at) {
    if (k.far) return "is too far from a roof. warming up here first";
    if (k.locked) return "can't get into that room. looking for a fire";
    return p.cold > 200 ? "is hurrying to get warm. " + (climb ? "too cold to climb now" : "half frozen") : "";
  }
  if (!k.far && !k.locked) return "";
  var doing = k.kind === "chop" ? "is cutting firewood for the winter cold" : k.kind === "forage" ? "is cutting rushes for a winter fire" :
    k.kind === "camp" ? (k.damp ? "is striking a light again. damp kindling" : "is laying a winter campfire") :
    k.builder != null ? "is waiting for the campfire to catch" : "is warming their hands by the fire";
  return doing + (k.far ? ". too far from a roof" : ". can't get into that room");
}
