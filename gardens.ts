/* A kitchen garden is a handful of ordinary meadow plants. The bed upstairs
   remembers where the three starts belong. The grid alone knows what's ripe. */
"use strict";

var GARDENS = true;   /* recordings before version 19 */
interface Site { garden?: boolean; }
interface Peasant { gardenAfter?: Record<number, number>; berryAfter?: number; }
P_SAY.sowBerry = ["lunch. in a little while", "one for me, one for the birds", "grow, please"];
P_SAY.sowBalm = ["good for stings", "the white ones for the prickles"];
P_SAY.gardenUp = ["lunch on the next floor", "a little closer to the sun"];

function gardenPlots(s: Site) {
  return [1, 5, 9].map(dx => ({ x: s.hx0 + dx, y: s.P - 2, crop: dx === 5 ? MAT.BALM : MAT.BREADBERRY }));
}

/* A street may share its first ladder. Even an excused gap in that
   ladder is reason to leave a planting trip until the repair is done. */
function gardenAccess(g: Game, s: Site) {
  for (var n = 0; s && n < g.sites.length; n++) {
    if (!loftSound(g, s) || s.plan.some(e => e.v === MAT.LADDER && g.m[e.i] !== MAT.LADDER)) return false;
    if (s.below) s = loftBelow(g, s);
    else if (s.joins?.length) s = bSite(g, s.joins[0]);
    else return true;
  }
  return false;
}
function gardenAt(g: Game, i: number) {
  var y = Math.floor(i / g.gw), x = i % g.gw;
  return g.sites.find(s => s.garden && s.P - 2 === y && (x === s.hx0 + 1 || x === s.hx0 + 5 || x === s.hx0 + 9));
}
function gardenRoot(g: Game, a: { x: number; y: number; crop: number }) {
  var i = a.y * g.gw + a.x;
  return g.m[i] === a.crop && g.aux[i] < MEADOW_STEM && meadowGround(g, i);
}
/* Let an established field feed the village first. Even a failed crop
   leaves time for several dry berry harvests in the last quarter. */
function gardenField(g: Game, x: number, range: number) {
  return g.sites.some(s => s.kind === "farm" && s.done && Math.abs(s.cx - x) < range);
}
function gardenUrgent(field: boolean) {
  return field ? P_STARVE * 0.75 : 4 * P_HUNGRY;
}
function gardenWanted(g: Game, top: Site) {
  var near = (x: number) => Math.abs(x - top.cx) < LOFT_NEAR;
  var beds = g.sites.filter(s => s.garden && near(s.cx));
  if (beds.length >= 2 || !gardenAccess(g, top)) return false;
  var field = gardenField(g, top.cx, LOFT_NEAR);
  var severe = g.peasants.some(p => !p.dead && p.state === "walk" && near(p.x) && p.eatCD && p.hunger > gardenUrgent(field));
  if (beds.length) {
    var first = beds[0];
    return severe && gardenAccess(g, first) && gardenPlots(first).every(a => gardenRoot(g, a));
  }
  /* Where there is already cane to frame a kitchen garden, a fed
     neighbour can build it for the village, even in a shortage. */
  if (SKYWARD && SKY_TOWERS && (top.cane || top.below) && !hlFed(g) &&
      g.peasants.some(p => !p.dead && near(p.x) && p.eatCD && p.hunger > (field ? 3 : 2) * P_HUNGRY)) return true;
  return severe || (hlFed(g) && !field &&
    g.peasants.some(p => !p.dead && p.state === "walk" && near(p.x) && p.eatCD && p.hunger > 2 * P_HUNGRY));
}

function gardenReady(g: Game, a: { x: number; y: number; crop: number }) {
  return meadowHarvestRoot(g, (a.y - meadowHeight(a.crop)) * g.gw + a.x, a.crop) >= 0;
}
function gardenCard(g: Game, s: Site, out: string[][]) {
  if (!gardenAccess(g, s)) { out.push(["GARDEN", s.done || s.repair ? "mend the way up" : "being built"]); return; }
  var plots = gardenPlots(s), balm = plots[1], ripe = 0, planted = 0;
  for (var a of plots) if (a !== balm && gardenRoot(g, a)) {
    planted++;
    if (gardenReady(g, a)) ripe++;
  }
  out.push(["BERRIES", ripe + " ripe · " + planted + "/2 planted"]);
  out.push(["BALM", gardenReady(g, balm) ? "open" : gardenRoot(g, balm) ? (plantWinter(g) ? "dormant" : "growing") : "unplanted"]);
}

function gardenDefer(g: Game, p: Peasant, i: number) {
  if (!p.gardenAfter) p.gardenAfter = {};
  for (var j in p.gardenAfter) if (p.gardenAfter[j] <= g.tick) delete p.gardenAfter[j];
  p.gardenAfter[i] = g.tick + 1800;
}
/* The usual avoid distance spans a whole garden and all the floors above it.
   Remember just this head when a walk to ripe fruit or balm fails. */
function gardenMiss(g: Game, p: Peasant, k: Task) {
  if (k.kind !== "eat" && !(k.kind === "forage" && k.crop === MAT.BALM)) return false;
  var j = k.y * g.gw + k.x, v = g.m[j];
  if ((v !== MAT.BREADBERRY && v !== MAT.BALM) || !gardenAt(g, j + meadowHeight(v) * g.gw)) return false;
  gardenDefer(g, p, j);
  iDone(p, true);
  return true;
}

/* The gardener checks who is on the way. A walker looking for a
   snack from the landing must also leave a berry for someone who is
   starving down below. The claim lasts only as long as the walk. */
function gardenClaimed(g: Game, p: Peasant, x: number, y: number) {
  if (!GARDENS || !SKYWARD || !SKY_SAFETY || !g.know.deck || pCell(g, x, y) !== MAT.BREADBERRY) return false;
  return g.peasants.some(q => q !== p && !q.dead && q.hunger > 4 * P_HUNGRY &&
    q.task?.kind === "eat" && q.task.x === x && q.task.y === y) &&
    !!gardenAt(g, (y + BERRY_HIGH) * g.gw + x);
}

/* When the usual search comes up empty, look all the way up the
   ladders. Picking still needs a walk, a clear reach and the real head. */
function gardenHarvest(g: Game, p: Peasant, crop: number) {
  for (var s of g.sites) {
    if (!s.garden || Math.abs(s.cx - p.x) >= LOFT_NEAR) continue;
    for (var a of gardenPlots(s)) {
      if (a.crop !== crop || pAvoid(g, p, a.x) || !gardenReady(g, a)) continue;
      var y = a.y - meadowHeight(crop);
      if (p.gardenAfter?.[y * g.gw + a.x] > g.tick) continue;
      if (crop === MAT.BREADBERRY && pNoField(g, p, a.x, y)) continue;
      if (g.peasants.some(q => !q.dead && q.task?.x === a.x && q.task.y === y)) continue;
      return { x: a.x, y };
    }
  }
  return null;
}

function gardenReach(g: Game, x: number, y: number, tx: number, ty: number) {
  var d = Math.abs(x - tx);
  return d >= 1 && d <= 3 && Math.abs(y - ty) <= 1 && navStand(g, x, y) === 1 &&
    meadowClear(g, (y - 4) * g.gw + x, ty * g.gw + tx);
}
function gardenStance(g: Game, tx: number, ty: number) {
  for (var y = ty - 1; y <= ty + 1; y++)
    for (var x = tx - 3; x <= tx + 3; x++)
      if (gardenReach(g, x, y, tx, ty)) return true;
  return false;
}
function gardenSafe(g: Game, x: number, y: number) {
  var i = y * g.gw + x;
  return !g.bmark?.[i] && g.T[i] > 0 && g.T[i] <= P_SWEAT &&
    sandHas(g, x, y, MAT.SALT) < 0 && sandHas(g, x, y, MAT.SALTWATER) < 0;
}
function gardenOpen(g: Game, x: number, y: number, crop: number, deck?: Site) {
  if (x < 1 || x >= g.gw - 1 || y < 9 || y >= g.gh - 1) return false;
  var i = y * g.gw + x, foot = i + g.gw;
  if (deck) {
    if (g.bmark?.[foot] || !pSolid(g, x, y + 2)) return false;
    /* When a plank breaks, its soil turns to sand. A repaired plank can support it again. */
    if (g.m[foot] === MAT.SAND) {
      if (!meadowGround(g, i)) return false;
    } else if (g.m[foot] !== MAT.SOIL && g.m[foot] !== MAT.EMPTY) return false;
  } else {
    /* Keep ground starts off the garden and cane beds. Their roots sit two rows above the deck. */
    if (!meadowGround(g, i) || g.bmark?.[foot] || bSiteAround(g, x, y, null, 2)) return false;
  }
  if (!gardenSafe(g, x, y)) return false;
  for (var h = 0; h <= meadowHeight(crop); h++) {
    for (var dx = -1; dx <= 1; dx++) if (!meadowOpen(g, i - h * g.gw + dx)) return false;
  }
  return meadowRoom(g, i, crop, deck ? 3 : 7);
}
function gardenFree(g: Game, x: number, y: number) {
  return !g.peasants.some(q => !q.dead && q.task?.kind === "garden" &&
    Math.abs(q.task.x - x) < 3 && Math.abs(q.task.y - y) <= 2);
}

/* No field, no ladder, no walk across the valley. Start a patch at
   arm's length. Count neighbours' unfinished work against the limit. */
function gardenGround(g: Game, p: Peasant, crop: number) {
  var fx = Math.floor(p.x), fy = Math.floor(p.y), left = crop === MAT.BALM ? 1 : 2;
  for (var q of g.peasants) if (!q.dead && q.task?.kind === "garden" && q.task.crop === crop &&
      Math.abs(q.task.x - fx) <= 16 && Math.abs(q.task.y - fy) <= 5) left--;
  for (var y = Math.max(0, fy - 5); y <= Math.min(g.gh - 1, fy + 5); y++)
    for (var x = Math.max(0, fx - 16); x <= Math.min(g.gw - 1, fx + 16); x++) {
      var i = y * g.gw + x;
      if (g.m[i] === crop && g.aux[i] < MEADOW_STEM) left--;
    }
  if (left <= 0) return false;
  for (var dx of [2, -2, 3, -3, 1, -1]) for (var dy of [0, -1, 1]) {
    x = fx + dx; y = fy + dy;
    if (!gardenOpen(g, x, y, crop) || !gardenFree(g, x, y) || !gardenReach(g, fx, fy, x, y)) continue;
    p.task = { kind: "garden", x, y, crop, act: 0, t: 0 };
    return true;
  }
  return false;
}
function gardenPick(g: Game, p: Peasant) {
  if (p.cold >= SHELTER_COLD || p.climb || p.rope || p.swimming || isWinter(g)) return false;
  if (p.eatCD && !(p.berryAfter > g.tick) && p.hunger > gardenUrgent(gardenField(g, p.x, 220)) &&
      gardenGround(g, p, MAT.BREADBERRY)) return true;
  if (p.hunger < 2 * P_HUNGRY && (p.stingUntil >= g.tick + 400 || p.acid > 0) && gardenGround(g, p, MAT.BALM)) return true;
  var hungry = p.hunger > 2 * P_HUNGRY;
  if (!g.know.deck || (hungry && !p.eatCD)) return false;
  for (var s of g.sites) {
    if (!s.garden || Math.abs(p.x - s.cx) >= LOFT_NEAR || !gardenAccess(g, s)) continue;
    for (var a of gardenPlots(s)) {
      if (hungry && a.crop !== MAT.BREADBERRY) continue;
      if (p.gardenAfter?.[a.y * g.gw + a.x] > g.tick || pAvoid(g, p, a.x) || !gardenFree(g, a.x, a.y)) continue;
      if (!gardenOpen(g, a.x, a.y, a.crop, s) || !gardenStance(g, a.x, a.y)) continue;
      /* The gardener can step aside to sow. A sleeper or duck might stay. */
      var foot = (a.y + 1) * g.gw + a.x;
      if (g.m[foot] === MAT.EMPTY) {
        var occupant = bInTheWay(g, { i: foot, v: MAT.SOIL }, false, p);
        if (occupant && occupant !== p) continue;
      }
      p.task = { kind: "garden", ...a, bed: s.id, act: 0, t: 0 };
      return true;
    }
  }
  return false;
}
function gardenTask(g: Game, p: Peasant, k: Task) {
  var s = k.bed && bSite(g, k.bed), i = k.y * g.gw + k.x;
  var reach = (x, y) => gardenReach(g, x, y, k.x, k.y);
  var here = reach(Math.floor(p.x), Math.floor(p.y));
  if (isWinter(g) || p.cold >= SHELTER_COLD || (k.bed && (!s || gardenAt(g, i) !== s || !gardenAccess(g, s)))) return iDone(p, true);
  if (k.tending) {
    if (!here || !(p.stingUntil > g.tick || p.acid > 0) || p.hunger > 2 * P_HUNGRY || !gardenSafe(g, k.x, k.y) ||
        g.m[i] !== MAT.BALM || g.aux[i] >= MEADOW_STEM || !meadowGround(g, i) || ++k.t > 350) return iDone(p, true);
    if (gardenReady(g, { x: k.x, y: k.y, crop: MAT.BALM })) {
      p.task = { kind: "forage", x: k.x, y: k.y - meadowHeight(MAT.BALM), crop: MAT.BALM, act: 0, t: 0 };
      return false;
    }
    p.pose = k.t % 60 < 10 ? "sow" : "stand";
    return true;
  }
  if (!gardenOpen(g, k.x, k.y, k.crop, s)) return iDone(p, true);
  if (!here) {
    if (++k.t > 1200 || iWalk(g, p, k, "garden" + i, k.x, k.y, reach)) {
      /* A failed approach rules out just that spot. Try the other end or the next floor. */
      gardenDefer(g, p, i);
      return iDone(p, false);
    }
    return false;
  }
  p.dir = k.x < p.x ? -1 : 1;
  p.pose = k.act & 8 ? "sow" : "stand";
  if (++k.act < 36) return true;
  if (s && g.m[i + g.gw] === MAT.EMPTY) {
    if (bInTheWay(g, { i: i + g.gw, v: MAT.SOIL }, false, p)) {
      gardenDefer(g, p, i);
      return iDone(p, true);
    }
    heatBecome(g, i + g.gw, MAT.SOIL);
  }
  meadowStart(g, i, k.crop);
  pChips(g, k.x + 0.5, k.y + 0.5, 4, SAND_PAL[MAT.SOIL]);
  pSay(g, p, k.crop === MAT.BALM ? "sowBalm" : "sowBerry", true);
  if (!s && k.crop === MAT.BREADBERRY) p.berryAfter = g.tick + BERRY_RIPE * MEADOW_BEAT;
  if (!s && k.crop === MAT.BALM) { k.tending = true; k.t = 0; return true; }
  return iDone(p, true);
}
