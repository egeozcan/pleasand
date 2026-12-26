/* =====================================================================
   PLEASAND  --  skyward.ts

   villages that build up (docs/ambitious-platforms-plan.md). the
   platform idea comes soon after storeys; a village whose woods are
   gone grows framing cane on a deck; every SKY_EVERY ticks the village
   picks one sky project; a stalled site holds nothing up; village
   floors rise SKY_RISE rows; a new ladder goes up only where its foot
   can be walked to; and nobody walks, leaps, jumps or ropes into a drop
   that would kill them.

   all of it behind SKYWARD (platforms.ts), and all but the idea behind
   g.know.deck: a village that has not thought of platforms is the
   village it was. nothing in here rolls a die of its own.
   ===================================================================== */
"use strict";

interface Site { cane?: boolean; moveUp?: number; span?: number[]; inside?: boolean; }
interface Peasant { caneCD?: number; }
interface Game { skyWinter?: number; }

var SKY_TOWERS = true;   /* recording version 30 */
var SKY_UPSTAIRS = true; /* recording version 31 */
var SKY_WIDE = true;     /* recording version 32 */
var SKY_SNOW = true;     /* recording version 33 */
var SKY_FEET = true;     /* recording version 34 */
var SKY_SAFETY = true;   /* recording version 35 */
var SKY_EVERY = 300;     /* ticks between the village's looks */
var SKY_REST = 1200;     /* ticks a stack rests after a floor */
var SKY_STALL = 6000;    /* ticks untouched before a site stops holding the plan */
var SKY_RISE = 18;       /* rows between village floors */
var SKY_STREET = 2;      /* decks in a street before it goes up */
var CANE_REACH = 160;    /* columns from which a bed serves a site (the cane demand rule's own figure, meadow.ts) */
var CANE_BEDS = 2;       /* cane beds within CANE_REACH */
var SKY_HUT = 170;       /* columns from which a hut-dweller is offered a plot */
var SKY_KILL = 86;       /* rows of drop that kill (pLand, peasants.ts: more than 85) */
var SKY_HOP = [2, 8];    /* columns beyond a lip looked at before a jump, a rope climb or a hook */
var SKY_HOP_RISE = 3;    /* rows above the lip at the top of the hop */
var SKY_GAP = 4;         /* the least gap a bridge spans (the most: PL_SPAN) */
var SKY_TWIN_AT = 2;     /* floors a stack stands before a second tower is looked for across the way */

/* -------------------------------------------------------------------
   0. WHAT THEY SAY, AND WHAT THE PLAYER IS TOLD
   ------------------------------------------------------------------- */
P_SAY.skyCane = ["no room for a wood. so: a wood UPSTAIRS", "timber, on legs", "it grows faster than we can argue"];
P_SAY.skyBridge = ["i'll come round to yours. over THERE", "mind the gap. we're closing it"];
P_SAY.skyEdge = ["that's a long way down", "i like my knees"];
P_SAY.skyMoveUp = ["the hut was fine. the view is better", "i've kept the key. there was no key"];
P_SAY.skyWinter = ["not in this. in spring", "the cane's asleep. so am i"];
P_ACHIEVE.skyCane = ["UPSTAIRS WOOD", "a bed of cane on a platform. the woods grow on legs now"];
P_ACHIEVE.skyBridge = ["SKY BRIDGE", "two towers, one plank. the neighbours come round by air"];
P_ACHIEVE.skyMoveUp = ["MOVING UP", "somebody left a hut for a house with a view"];
/* a line of the rules' own: its words chosen by the hour, as skyReword's are, so no die is drawn for it, the village's or
   the side's (what a line sets, sayT, is the village's, and the side dice differ between a browser and the harness) */
function skySay(g: Game, p: Peasant, kind: string, force?: boolean) {
  var L = P_SAY[kind], r = ((g.tick % L.length) + 0.5) / L.length, keep = Math.random;
  Math.random = function () { return r; };
  try { pSay(g, p, kind, force); } finally { Math.random = keep; }
}
/* (in place of what plCommit just had the planner say, which drew the dice: the words differ and nothing else does, so the
   village goes on as it would have) */
function skyReword(g: Game, p: Peasant, kind: string) {
  if (!p || p.dead || !p.say) return;
  var L = P_SAY[kind];
  p.say = L[g.tick % L.length];
}
/* a deck just committed is a cane bed: so marked, and said */
function skyCaneBegun(g: Game, s: Site, p: Peasant) {
  s.cane = true;
  var who = p ? p.name : "the village";
  feed(g, who + " is laying a cane bed on " + (s.below ? "floor " + s.level : "a platform of its own"), "#a8e08a", "plan" + s.id, s);
  skyReword(g, p, "skyCane");
}
/* (plLabel) */
function skyLabel(g: Game, s: Site) {
  if (s.span) return "the sky bridge";
  return s.cane ? "the cane bed" : null;
}
/* (plFinish) a bridge or a bed finished: said so, and remembered */
function skyFinished(g: Game, s: Site) {
  if (s.span) {
    var A = bSite(g, s.span[0]), B = bSite(g, s.span[1]);
    feed(g, "there is a bridge between " + (A ? plLabel(A) : "a floor") + " and " + (B ? plLabel(B) : "a floor") + " now", "#a8e08a", "plan" + s.id, s);
    achieve(g, "skyBridge");
    return true;
  }
  /* If the last timber was used up building the first village deck,
     put cane there before asking for the timber for a house. */
  if (SKY_TOWERS && g.know.deck && !s.commissioned && !s.below && !s.cane && !s.house &&
      !caneDecks(g).length && caneWanted(g, s.cx)) s.cane = true;
  if (s.cane) achieve(g, "skyCane");
  return false;
}
/* (loftCard, and a house's card: loftDeck) what a bed, a bridge, or a house for a hut-dweller has to say */
function skyCard(g: Game, t: Site, D: Site, out: string[][]) {
  if (t.kind === "house" && t.moveUp && !t.done) {
    var o = bOwner(g, t);
    var old = bSite(g, t.moveUp);
    if (o) out.push(["FOR", pTitle(o.short) + (old ? old.hut ? ", from the hut" : ", moving closer" : "")]);
  }
  if (t !== D) return false;
  if (D.span) {
    var A = bSite(g, D.span[0]), B = bSite(g, D.span[1]);
    out.push(["SKY BRIDGE", "between " + (A ? plLabel(A) : "nothing") + " and " + (B ? plLabel(B) : "nothing")]);
    return true;
  }
  if (D.cane) out.push(["CANE BED", caneReady(g, D) + " of 3 poles ready"]);
  return false;
}

/* -------------------------------------------------------------------
   1. THE IDEA: soon after storeys
   ------------------------------------------------------------------- */
/* (plReady's other way) storeys known, a real house finished, a finished storey or the ground full, and room for a deck */
function skyReady(g: Game) {
  var real = 0, flat = false;
  for (var k = 0; k < g.sites.length; k++) {
    var s = g.sites[k];
    if (s.kind === "house" && !s.hut && s.done) real++;
    if (s.kind === "storey" && s.done) flat = true;
  }
  if (!real || !(flat || sCrowded(g))) return false;
  return plSomewhere(g);
}
/* (plSomewhere's look) the first three walkers, those without a home first, then those with one */
function skySomewhere(g: Game) {
  var ok = false, n = 0;
  for (var pass = 0; pass < 2 && !ok; pass++) for (var k = 0; k < g.peasants.length && !ok && n < 3; k++) {
    var p = g.peasants[k];
    if (p.dead || p.state !== "walk" || !!bHome(g, p) !== (pass === 1)) continue;
    n++;
    if (skyLot(g, Math.floor(p.x))) ok = true;
  }
  return ok;
}
/* every 600 ticks, before the idea: put it in the head of one awake, fed villager (as the roof garden is, storeys.ts) */
function skySpark(g: Game) {
  if (g.know.deck || g.tick % 600 || !plReady(g)) return;
  for (var k = 0; k < g.peasants.length; k++) {
    var q = g.peasants[k];
    if (!q.dead && q.state === "walk" && !q.sleep && !q.wspark && q.hunger < P_HUNGRY) { wSpark(g, q, "deck"); return; }
  }
}

/* -------------------------------------------------------------------
   2. THE CANE BEDS: framing cane on a deck, for a village with no
   woods left
   ------------------------------------------------------------------- */
function caneDecks(g: Game) { return g.sites.filter(function (s) { return s.kind === "deck" && s.cane; }); }
function caneCols(D: Site) { return [D.hx0 + 1, D.hx0 + 5, D.hx0 + 9]; }
function caneReady(g: Game, D: Site) {
  var y = D.P - 2 - meadowHeight(MAT.FRAMECANE);
  return caneCols(D).filter(x => meadowHarvestRoot(g, y * g.gw + x, MAT.FRAMECANE) >= 0).length;
}
/* is a bed wanted near x: forestry known, the woods thin, fewer than CANE_BEDS beds near, and a second only once the first
   is finished and some other floor is finished too. (the prototype also asked bPlantSpot, but of a place with no row, so
   it never found a spot: what was measured is this) */
function caneWanted(g: Game, x: number, firstOnly = false) {
  if (!g.know.forest) return false;
  var beds = caneDecks(g).filter(function (D) { return Math.abs(D.cx - x) <= CANE_REACH; });
  if (beds.length >= CANE_BEDS || (firstOnly && beds.length)) return false;
  if (beds.length && (!beds.every(function (D) { return D.done; }) ||
      !g.sites.some(function (t) { return t.kind === "deck" && t.done && !t.cane && !t.span; }))) return false;
  return iWoods(g, x, 150, I_WOODS) < I_WOODS;
}
/* every 600 ticks: the bed's sand laid where it is missing, and a stool sown at columns 1, 5 and 9 where there is none */
function caneKeep(g: Game) {
  if (g.tick % 600) return;
  var beds = caneDecks(g);
  for (var k = 0; k < beds.length; k++) {
    var D = beds[k], x, i;
    if (!D.done || D.repair || D.handH || D.handD || D.burning) continue;   /* (in the Hand, or on fire: no sand comes back) */
    for (x = D.hx0; x <= D.hx0 + 10; x++) { i = (D.P - 1) * g.gw + x; if (g.m[i] === MAT.EMPTY) heatBecome(g, i, MAT.SAND); }
    var cols = caneCols(D);
    for (var c = 0; c < cols.length; c++) {
      i = (D.P - 2) * g.gw + cols[c];
      if (g.m[i] === MAT.EMPTY && g.m[i + g.gw] === MAT.SAND && meadowGround(g, i)) { meadowStart(g, i, MAT.FRAMECANE); g.aux[i] = 0; }
    }
  }
}
/* is somebody already off to cut the pole at (x, y) */
function caneTaken(g: Game, x: number, y: number) {
  return g.peasants.some(function (q) { return !q.dead && q.task && q.task.kind === "forage" && q.task.x === x && q.task.y === y; });
}
/* a site within CANE_REACH of x that wants wood (meadowFind's demand rule: nothing is stockpiled) */
function caneDemand(g: Game, x: number) {
  return g.sites.some(function (s) { return !s.done && !s.free && Math.abs(s.cx - x) <= CANE_REACH && bNeed(g, s, "wood") > 0; });
}
/* (meadowFind, when no wild pole will do) the nearest ripe pole on a finished bed within CANE_REACH, for a site that wants
   wood near it */
function caneFind(g: Game, p: Peasant) {
  if (p.caneCD > g.tick) return false;
  var best = null, bd = 1e9, H = meadowHeight(MAT.FRAMECANE), beds = caneDecks(g);
  for (var k = 0; k < beds.length; k++) {
    var D = beds[k];
    if (!D.done || Math.abs(D.cx - p.x) > CANE_REACH) continue;
    var cols = caneCols(D), y = D.P - 2 - H;
    for (var c = 0; c < cols.length; c++) {
      var cx = cols[c];
      if (meadowHarvestRoot(g, y * g.gw + cx, MAT.FRAMECANE) < 0 || caneTaken(g, cx, y)) continue;
      var d = Math.abs(cx - p.x) + Math.abs(D.P - p.y);
      if (d < bd) { bd = d; best = { x: cx, y: y }; }
    }
  }
  if (!best || !caneDemand(g, best.x)) return false;
  p.task = { kind: "forage", crop: MAT.FRAMECANE, x: best.x, y: best.y, act: 0, t: 0, sky: 1 };
  return true;
}
/* every 150 ticks: a site wants wood near a bed with a pole ready, and the nearest idle hand is sent up to cut it. two at
   most at a time (as the hanging gardens call their screw-turner: pleasures.ts) */
function caneCall(g: Game) {
  if (g.tick % 150) return;
  var out = 0, k;
  for (k = 0; k < g.peasants.length; k++) { var t = g.peasants[k].task; if (!g.peasants[k].dead && t && t.kind === "forage" && t.sky) out++; }
  if (out >= 2) return;
  var H = meadowHeight(MAT.FRAMECANE), beds = caneDecks(g);
  for (k = 0; k < beds.length && out < 2; k++) {
    var D = beds[k];
    if (!D.done || !caneDemand(g, D.cx)) continue;
    var cols = caneCols(D), y = D.P - 2 - H;
    for (var c = 0; c < cols.length && out < 2; c++) {
      var cx = cols[c];
      if (meadowHarvestRoot(g, y * g.gw + cx, MAT.FRAMECANE) < 0 || caneTaken(g, cx, y)) continue;
      var best = null, bd = 1e9;
      for (var j = 0; j < g.peasants.length; j++) {
        var q = g.peasants[j];
        if (!wIdle(g, q) || q.caneCD > g.tick || Math.abs(q.x - cx) > CANE_REACH || Math.abs(q.y - D.P) > 60) continue;
        var d = Math.abs(q.x - cx) + Math.abs(q.y - D.P);
        if (d < bd) { bd = d; best = q; }
      }
      if (!best) continue;
      best.task = { kind: "forage", crop: MAT.FRAMECANE, x: cx, y: y, act: 0, t: 0, sky: 1 };
      out++;
    }
  }
}
/* (meadowTask, for a cutter sent up to a bed) the cut, then the next pole along while they are up there; one who gave up
   is not asked again for a while */
function caneTask(g: Game, p: Peasant, k: Task) {
  var b0 = p.boards || 0, stale = meadowHarvestRoot(g, k.y * g.gw + k.x, k.crop) < 0, r = meadowTaskOne(g, p, k);
  if ((p.boards || 0) > b0) {
    if (p.task) return r;
    var H = meadowHeight(k.crop), D = caneDecks(g).filter(function (c) { return k.x >= c.xa && k.x <= c.xb && Math.abs(c.P - 2 - H - k.y) < 1; })[0];
    if (D) caneCols(D).some(function (cx) {
      if (meadowHarvestRoot(g, k.y * g.gw + cx, k.crop) < 0 || caneTaken(g, cx, k.y)) return false;
      p.task = { kind: "forage", crop: k.crop, x: cx, y: k.y, act: 0, t: 0, sky: 1 };
      return true;
    });
  } else if (p.task !== k && !stale) p.caneCD = g.tick + 2400;
  return r;
}

/* -------------------------------------------------------------------
   3. WHERE: the floor plan, a home, and the way to the ladder's foot
   ------------------------------------------------------------------- */
/* the floors across the way from a floor at columns xa .. xb over deck D: decks whose near end is a bridge's reach from
   it. [{ N, side }] */
function skyAcross(g: Game, D: Site, xa: number, xb: number) {
  var out = [];
  for (var k = 0; k < g.sites.length; k++) {
    var N = g.sites[k];
    if (N.kind !== "deck" || N.span || N === D) continue;
    var na = N.below ? N.xa : N.hx0 - 4, nb = na + PL_W - 1;   /* (a floor, or the part of a first deck a floor would stand over) */
    var gapR = na - xb - 1, gapL = xa - nb - 1;
    if (gapR >= SKY_GAP && gapR <= PL_SPAN) out.push({ N: N, side: 1 });
    else if (gapL >= SKY_GAP && gapL <= PL_SPAN) out.push({ N: N, side: -1 });
  }
  return out;
}
/* (loftPlan's row, for a village floor at columns xa .. xb over D) level with a floor across the way, if one stands 18 to
   30 rows over D */
function skyLevel(g: Game, D: Site, xa: number, xb: number, P: number) {
  var ac = skyAcross(g, D, xa, xb), best = null;
  for (var k = 0; k < ac.length; k++) {
    var np = ac[k].N.P;
    if (np <= D.P - SKY_RISE && np >= D.P - 30 && (best == null || np > best)) best = np;
  }
  if (best != null) return best;
  /* When the new plot is a step higher, both towers can meet one
     flight later. Never shorten the rise over an occupied floor. */
  if (SKY_TOWERS) for (var { N } of ac) if (N.done && Math.abs(N.P - D.P) <= PL_STEP) P = Math.min(P, N.P - SKY_RISE);
  return P;
}
/* is there a hatch (the floor's own ladder) at end e of deck D */
function skyHatch(D: Site, e: number) { return D.inside && D.lad >= 0 && (e > 0 ? D.lad >= D.xb - 2 : D.lad <= D.xa + 2); }
/* the ends a village floor's ladder tries, in order: as a floor across the way on the same row has it, so that the facing
   ends are free; else at the end away from where the street runs on */
function skyDs(g: Game, D: Site, P: number, xa: number, xb: number) {
  var ac = skyAcross(g, D, xa, xb);
  for (var k = 0; k < ac.length; k++) if (Math.abs(ac[k].N.P - P) <= (SKY_TOWERS ? PL_STEP : 0) && ac[k].N.below) {
    var sd = ac[k].side;
    return skyHatch(ac[k].N, -sd) ? [sd, -sd] : [-sd, sd];
  }
  return !D.below && D.joins && D.joins.length ? [-D.d, D.d] : [D.d, -D.d];
}
/* (loftSound, for a deck) every cell as planned, or let be, or standing in a liquid the builders shove aside: a rung the
   builders left under water is not a broken way up */
function skyWhole(g: Game, s: Site) {
  for (var k = 0; k < s.plan.length; k++) {
    var e = s.plan[k];
    if (!curOk(g, e) && !(e.letBe > g.tick) && B_SHOVE[g.m[e.i]] !== 1) return false;
  }
  return true;
}
/* Start both stacks low enough for a crossing. Once there is a bridge,
   add rooms above the taller of the two, sharing its ladder and stores. */
function skyRank(g: Game, top: Site) {
  var level = top.level || 1;
  if (!SKY_TOWERS || !top.below) return level;
  for (var t = top; t && t.below; t = loftBelow(g, t)) {
    if (g.sites.some(b => b.done && b.span && b.span.includes(t.id))) return -level;
  }
  return level;
}
/* (loftHome) the next floor near p, at the village's rise. none while a plot near p is waiting */
function skyLoftHome(g: Game, p: Peasant) {
  var near = g.sites.filter(function (s) { return s.kind === "deck" && !s.span && Math.abs(s.cx - p.x) <= LOFT_NEAR; });
  if (near.some(function (s) { return !s.loft && !s.cane && !s.garden && !bSite(g, s.house); })) return null;
  near.sort(function (a, b) { return skyRank(g, a) - skyRank(g, b) || Math.abs(a.cx - p.x) - Math.abs(b.cx - p.x); });
  for (var k = 0; k < near.length; k++) { var r = loftPlan(g, near[k], "home", true); if (r) return r; }
  return null;
}
/* The village can plan two stacks together. A survey of a single
   platform (plFind without a resident) keeps the short ladder hops. */
function skyJoin(g: Game, x: number) {
  return plFindJoin(g, x, { street: SKY_TOWERS }, SKY_STREET);
}
function skyStreetHome(g: Game, x: number, resident: Peasant) {
  var r = skyJoin(g, x);
  /* At a dead end, give a neighbour a home upstairs before starting
     a second tower on the far side of the street's ground ladder. */
  if (SKY_UPSTAIRS && r?.join && r.grow !== plGrow(bSite(g, r.join))) return loftHome(g, resident) || r;
  return r;
}
function skyLot(g: Game, x: number, resident?: Peasant) {
  return plFindAny(g, x, resident, { street: SKY_TOWERS });
}
/* (plFind, for somebody who needs a home) the street run on, the floor above, a lot across the way, or anywhere with a
   ladder they can walk to */
function skyFind(g: Game, fx: number, resident: Peasant) {
  var r = skyStreetHome(g, fx, resident) || loftHome(g, resident) || skyNew(g, resident, function () { return skyTwin(g, fx); });
  if (r) return r;
  return skyNew(g, resident, function () { return skyLot(g, fx, resident); });
}
/* (plPlan's last word) no ladder or leg on a sapling's tip (plTop refuses a deck over one already), nor on what will not
   stay under it: a sown seed (it is wheat, and then reaped), snow or ice (they melt) or ash (it is swept up, and blows); and no
   ladder whose column skyNew has set aside */
var SKY_BAN: Record<number, number> = null;
function skyFootBad(c: number) { return c === MAT.SAPLING || c === MAT.SEED || c === MAT.SNOW || c === MAT.PACKSNOW || c === MAT.ICE || c === MAT.ASH; }
function skyPlanBad(g: Game, r) {
  /* Since version 28 plFoot checks the ground while choosing each column. Older recordings
     checked just the first column of a leg at the deeper of its two feet, after planning. */
  if (SKY_BAN && r.lad >= 0 && SKY_BAN[r.lad]) return true;
  /* Disused rungs from a well or watchtower are still climbable.
     A new ladder must not lead people onto one of those dead ends. */
  if (SKY_TOWERS && r.lad >= 0) {
    for (var y = r.P - PL_ROOM; y <= r.fy; y++) for (var x = r.xa - 2; x <= r.xb + 2; x++) {
      var c = pCell(g, x, y);
      if ((c === MAT.LADDER || c === MAT.TRESTLE) && !bMarked(g, x, y)) return true;
    }
  }
  if (SKY_PLANS) return false;
  var y0 = r.P + (r.inside ? 1 : 0), k, f;
  if (r.lad >= 0) for (k = -1; k <= 1; k++) {
    f = plFoot(g, r.lad + k, y0, PL_LAD);
    if (f >= 0 && skyFootBad(pCell(g, r.lad + k, f))) return true;
  }
  for (k = 0; k < r.legs.length; k++) if (skyFootBad(pCell(g, r.legs[k].x, r.legs[k].gy))) return true;
  return false;
}
/* No rope, leap or swim out of a lift. The winter survey also rules
   out drops, including short ones the planner counts as walking. */
function navOnFoot<T>(search: () => T) {
  var plain = NAV_PLAIN, rope = NAV_NOROPE;
  NAV_PLAIN = true; NAV_NOROPE = true;
  try { return search(); } finally { NAV_PLAIN = plain; NAV_NOROPE = rope; }
}
function navPlain(g: Game, sx: number, sy: number, goal, tx: number, ty: number) {
  return navOnFoot(() => navFind(g, sx, sy, goal, tx, ty, 12000));
}
/* can p walk to the foot of r's own ladder (a floor, or a deck run on from another, is reached from the deck below) */
function skyAccessOk(g: Game, p: Peasant, r) {
  if (!p || r.below || r.lad < 0 || r.join) return true;
  var goal = function (x: number, y: number) { return r.exact ? x === r.lad && y === r.fy : Math.abs(x - r.lad) <= 2 && Math.abs(y - r.fy) <= 1; };
  return !!navPlain(g, Math.floor(p.x), Math.floor(p.y), goal, r.lad, r.fy);
}
/* find(), again with the ladder's column set aside, until p can walk to the foot of it: five tries */
function skyNew(g: Game, p: Peasant, find: () => any) {
  SKY_BAN = {};
  try {
    for (var n = 0; n < 5; n++) {
      var r = find();
      if (!r || skyAccessOk(g, p, r)) return r;
      SKY_BAN[r.lad] = 1;
    }
    return null;
  } finally { SKY_BAN = null; }
}

/* -------------------------------------------------------------------
   4. WHO: a homeless villager with wood (plTry), and somebody from a
   hut
   ------------------------------------------------------------------- */
/* (plTry) as plTry, with no limit on open sites, and a house going up in the way. it may make the village's first bed.
   in winter nothing is begun but that first bed (rule 9, as skyStep) */
function skyTry(g: Game, p: Peasant, cd: number) {
  if (bHome(g, p) || bOwnsSite(g, p) || cd || !sCrowded(g)) return false;
  var winter = isWinter(g);
  if (winter && (caneDecks(g).length || !caneWanted(g, p.x))) return false;   /* (before any looking: a search is dear) */
  if (sGoingUp(g) || plGoingUp(g) || bGoingUp(g)) return false;
  var poor = bWood(p) < 2;
  if (poor && g.plJoinNo != null && g.tick - g.plJoinNo < 300) return false;
  var x = Math.floor(p.x), r = poor ? (skyStreetHome(g, x, p) || loftHome(g, p)) : plFind(g, x, p);
  if (!r && poor) { g.plJoinNo = g.tick; return false; }
  if (!r) { g.noDeckT = g.tick; p.planCD = 2400; return false; }
  var mid = (r.xa + r.xb) / 2;
  var cane = caneWanted(g, mid, true);
  if (winter && !cane) { p.planCD = 2400; return false; }
  var s = plCommit(g, p, r);
  if (cane) skyCaneBegun(g, s, p);
  return true;
}
/* is anybody alive without a home or a site of their own (if only busy just now: on fire, at a bucket) */
function skyHomeless(g: Game) {
  return g.peasants.some(function (c) { return !c.dead && c.state !== "space" && !bHome(g, c) && !bOwnsSite(g, c); });
}
/* Free, fed and warm, and neither on a climb nor fleeing a fire. */
function skyAvailable(p: Peasant) {
  return hlPlanner(p) && !p.climb && !p.rope && !p.fire && !p.panic;
}
/* Once everybody has a home, offer the plot to the nearest hut-dweller.
   Upstairs in a long valley, the next choice is a neighbour whose walk
   home from here is longest. They keep the old place until this one is up. */
function skyMoveUp(g: Game, s: Site) {
  if (!s.done || isWinter(g)) return null;
  var q = null, bd = 1e9, far = null, commute = LOFT_NEAR;
  for (var k = 0; k < g.peasants.length; k++) {
    var c = g.peasants[k];
    if (c.dead || c.state !== "walk") continue;
    var hm = bHome(g, c);
    if (!hm || !hm.done || hm.repair) continue;
    if (!hm.hut && (!s.below || !skyWide(g) || hm.deck || !skyAvailable(c) || c.ride || c === g.held)) continue;
    if (g.sites.filter(function (t) { return t.owner === c.id && sDwelling(t); }).length !== 1) continue;
    var d = Math.abs(c.x - s.cx);
    if (hm.hut) {
      if (d < bd) { bd = d; q = c; }
    } else if (d < LOFT_NEAR && d < Math.abs(c.x - hm.cx) && Math.abs(hm.cx - s.cx) > commute) {
      commute = Math.abs(hm.cx - s.cx); far = c;
    }
  }
  if (!q || bd > SKY_HUT) q = far;
  if (!q) return null;
  var h = bHousePlan(g, q, s.hx0, s.P, [], [], { deck: s.id });
  s.house = h.id; h.moveUp = bHome(g, q).id;
  return h;
}
/* Every 30 ticks, free the old place for the next villager without a
   home (build.ts). A cancelled move leaves the old place occupied. */
function moveUpStep(g: Game) {
  if (g.tick % 30) return;
  var k;
  for (k = 0; k < g.sites.length; k++) {
    var h = g.sites[k];
    if (!h.moveUp || h.kind !== "house") continue;
    var old = bSite(g, h.moveUp), o = bOwner(g, h);
    if (!o) { h.moveUp = 0; continue; }
    if (h.done) {
      if (old && old.owner === o.id) {
        old.owner = 0;
        if (old.hut) {
          feed(g, o.name + " moved up out of the hut", "#a8e08a");
          skySay(g, o, "skyMoveUp", true);
          achieve(g, "skyMoveUp");
        } else feed(g, o.name + " moved closer to work", "#a8e08a");
      }
      o.home = h.id; h.moveUp = 0;
    }
  }
  /* The new place can be lost between completion and this handover.
     Its owner still holds the old dwelling, even if it wasn't a hut. */
  for (k = 0; k < g.peasants.length; k++) {
    var p = g.peasants[k];
    if (p.dead || p.home) continue;
    for (var j = 0; j < g.sites.length; j++) {
      var t = g.sites[j];
      if (t.owner === p.id && t.done && sDwelling(t) && (t.hut || skyWide(g))) { p.home = t.id; break; }
    }
  }
}

/* -------------------------------------------------------------------
   5. THE VILLAGE'S PLAN: every SKY_EVERY ticks, one sky project at a
   time
   ------------------------------------------------------------------- */
function skyCanPlan(p: Peasant) {
  return p && skyAvailable(p) && !p.hlWood && !p.hlChop;
}
/* an idle hand to draw the plan: pref if free, else whoever free within LOFT_NEAR of cx holds most wood (the homeless a
   little ahead) */
function skyPlanner(g: Game, cx: number, pref?: Peasant, minWood = 0) {
  function free(p: Peasant) {
    if (!skyCanPlan(p)) return false;
    if (minWood && bWood(p) < minWood) return false;
    return !p.task || ["explore", "admire", "visit", "lookout"].indexOf(p.task.kind) >= 0;
  }
  if (free(pref)) return pref;
  var best = null, bw = -1;
  for (var k = 0; k < g.peasants.length; k++) {
    var p = g.peasants[k];
    if (!free(p) || (cx != null && Math.abs(p.x - cx) >= LOFT_NEAR)) continue;
    var w = bWood(p) + (bHome(g, p) ? 0 : 0.5);
    if (w > bw) { bw = w; best = p; }
  }
  return best;
}
/* finished tops that can take a floor, rested, in the village's order */
function skyTops(g: Game) {
  return g.sites.filter(function (s) {
    if (s.kind !== "deck" || !s.done || s.summit || s.span || loftAbove(g, s)) return false;
    var hh = s.house && bSite(g, s.house);
    if (hh && !hh.done) return false;
    var base = loftBase(g, s);
    return !!base && (base.loftAfter || base.last + SKY_REST) <= g.tick;
  }).sort(function (a, b) { return skyRank(g, a) - skyRank(g, b) || a.id - b.id; });
}
/* the store for the lowest top: loftExpand's own choice (lofts.ts loftRoom) */
function skyRoom(g: Game, top: Site) {
  var locals = g.peasants.filter(function (p) { return !p.dead && p.state === "walk" && Math.abs(p.x - top.cx) < LOFT_NEAR; });
  return loftRoom(g, top, locals, locals[0]);
}
/* a floor of the given room on the first top that will take one (and want() likes) */
function skyFloor(g: Game, room: Landing, cane: boolean, want?: (top: Site) => boolean) {
  var tops = skyTops(g);
  for (var k = 0; k < tops.length; k++) {
    if (want && !want(tops[k])) continue;
    var r = loftPlan(g, tops[k], room, true);
    if (!r) continue;
    /* Like a spare store (loftExpand), a garden waits for a builder with timber to start it. */
    var b = skyPlanner(g, tops[k].cx, null, room === "garden" ? 3 : 0);
    if (!b && SKY_TOWERS && room === "garden" && (tops[k].below || tops[k].cane)) {
      var nearby = g.peasants.filter(p => !p.dead && Math.abs(p.x - tops[k].cx) < LOFT_NEAR);
      if (nearby.reduce((sum, p) => sum + bWood(p), 0) >= 3) b = skyPlanner(g, tops[k].cx);
    }
    if (!b) continue;
    var s = plCommit(g, b, r);
    if (cane) skyCaneBegun(g, s, b);
    if (s.garden) skyReword(g, b, "gardenUp");
    return true;
  }
  return false;
}
/* once a winter, somebody says why nothing is going up */
function skyWintry(g: Game, homeless: Peasant) {
  var n = Math.floor((g.tick - g.seasonStart) / SEASON_TICKS);
  if (g.skyWinter === n) return;
  var p = homeless || skyPlanner(g, null);
  if (!p) return;
  g.skyWinter = n;
  skySay(g, p, "skyWinter");
}
function skyWide(g: Game) { return SKYWARD && SKY_WIDE && g.gw > VIEW_GW; }
/* Keep the same clearance whichever goes up first. */
function skyBeside(xa: number, xb: number, left: number, right: number) {
  return left <= xb + 8 && right >= xa - 8;
}
function skyNearDeck(g: Game, left: number, right: number) {
  return skyWide(g) && g.know.deck && g.sites.some(d => d.kind === "deck" && skyBeside(d.xa, d.xb, left, right));
}
function skyClearOfLifts(g: Game, xa: number, xb: number) {
  /* CURSOR searches before teaching the village the idea. */
  if (skyWide(g) && g.sites.some(s => (s.kind === "tower" || s.kind === "lift") &&
      skyBeside(xa, xb, s.kind === "tower" ? mLookoutLeft(s) : s.x0, s.x1))) {
    return plWhy("too close to the lookout or lift");
  }
  return true;
}
/* A lookout can already stand beside a street in a saved valley.
   Going down from the street, use its ladder. The lift is reached
   from the ground, not by walking in at the top between its girders. */
function skyLookoutsToAvoid(g: Game, x: number, y: number, ty: number) {
  if (!skyWide(g) || !g.know.deck || (ty != null && ty <= y)) return null;
  var avoid: Site[] = null;
  for (var lift of g.sites) {
    if (lift.kind !== "lift" || !lift.done || (ty != null && ty <= lift.top) || Math.abs(lift.col - x) > PL_NEAR) continue;
    var t = bSite(g, lift.on);
    if (!t || t.kind !== "tower" || (x >= mLookoutLeft(t) && x <= t.x1)) continue;
    if (g.sites.some(d => d.kind === "deck" && d.done && y <= d.P &&
        x >= d.xa - 1 && x <= d.xb + 1 && skyBeside(d.xa, d.xb, mLookoutLeft(t), t.x1))) {
      if (!avoid) avoid = [];
      avoid.push(t);
    }
  }
  return avoid;
}
/* A street in a long valley makes room for two homes upstairs, then
   one for each floor of stores. Between meals, a local builder may start
   the first home upstairs or add to an established house. */
function skyWideHome(g: Game, top: Site, fed: boolean) {
  if (fed) {
    /* With time for supplies, make sure the street has its first wood
       crop before adding houses that need the boards. */
    if (caneWanted(g, top.cx, true)) return false;
  } else {
    if (g.tick - top.last < SKY_STALL) return false;
    if (top.below && (!top.house || !bSite(g, top.below)?.house)) return false;
  }
  /* The other half of a street needs a landing to meet the bridge,
     even if the neighbours on the first side already have two homes. */
  if (!top.below && top.joins?.length) return true;
  var beds = 0, stores = 0;
  for (var s of g.sites) {
    if (!s.below || Math.abs(s.cx - top.cx) >= LOFT_NEAR) continue;
    if (s.house) beds++;
    else if (s.loft || s.cane) stores++;
  }
  return beds < 2 || beds < stores;
}
/* A ground plot at the other end of a valley can stand idle for days.
   Once it has missed two looks, a group of three at a cane bed can use
   its first upstairs plot. Keep the two building sites out of each
   other's hiring range and at most two decks open in the valley. */
function skyLocalHome(g: Game) {
  if (!SKY_SAFETY || !skyWide(g) || isWinter(g) || !hlFed(g)) return;
  var work = g.sites.filter(d => d.kind === "deck" && !d.done);
  if (work.length !== 1) return;
  var site = work[0];
  if (site.repair || site.below || site.span || g.tick - site.last < 2 * SKY_EVERY) return;
  skyFloor(g, "home", false, top => !top.below && top.cane && Math.abs(top.cx - site.cx) > 2 * LOFT_NEAR &&
    g.peasants.filter(p => !p.dead && Math.abs(p.x - top.cx) < LOFT_NEAR).length >= 3);
}
/* A bed by itself needs no visits until a pole is ready. Keep the way
   open as soon as the street or a higher floor uses it. */
function skyIdleBed(g: Game, s: Site) {
  return s.cane && !s.below && !s.joins?.length && !plCarries(g, s) && !caneReady(g, s);
}
/* A drift at the hatch cuts off the floors above it. At each look
   sweep the three columns of rungs and the two boards on either side.
   A street can have a short hanging ladder instead of a ground one.
   Its head, too, is the top middle rung in the plan. */
function skySweep(g: Game, s: Site) {
  if (skyIdleBed(g, s)) return;
  var gw = g.gw, head = -1;
  for (var e of s.plan) if (e.v === MAT.LADDER) {
    if (e.a === 1 && (head < 0 || e.i < head)) head = e.i;
    if (g.m[e.i] === MAT.SNOW || g.m[e.i] === MAT.PACKSNOW) heatVanish(g, e.i);
  }
  if (head < 0) return;
  for (var x = -3; x <= 3; x++) {
    if (head % gw + x < 0 || head % gw + x >= gw) continue;
    var i = head + x;
    if (Math.abs(x) > 1 && g.m[i] !== MAT.PLANK && g.m[i] !== MAT.BRICK) continue;
    for (var j = i - gw; j >= 0 && j >= i - 4 * gw; j -= gw) {
      if (g.m[j] !== MAT.SNOW && g.m[j] !== MAT.PACKSNOW) break;
      heatVanish(g, j);
    }
  }
}
/* Look straight down through at most six empty cells. Keep clear of the
   plots below, including cells somebody has reserved to dig out. */
function skyBank(g: Game, s: Site, x: number, top: number) {
  var y = top;
  while (y < g.gh - 1 && y - top < 6 && pCell(g, x, y) === MAT.EMPTY && !bMarked(g, x, y)) y++;
  if (y === top || y >= g.gh - 1 || bMarked(g, x, y)) return -1;
  var i = y * g.gw + x;
  if (!plFirm(g, i) || P_FOOD[g.m[i]] || g.m[i] === MAT.MUD || pLooseFooting(g, x, y)) return -1;
  if (navLethalNear(g, x, y - 1, 1)) return -1;
  /* Keep the same clearance around furnaces and other works as a new
     deck. Doorways and approaches can be outside a site's box. An
     empty cell in one of those plans has no building mark. */
  for (var t of g.sites) {
    var gap = t.kind !== "deck" && PL_UNDER[t.kind] ? 1 : 0;
    if (t !== s && bOverlaps(t, x - gap, top, x + gap, y)) return -1;
    for (var e of t.plan) if (e.i <= i && e.i >= top * g.gw + x && e.i % g.gw === x) return -1;
  }
  return y;
}
/* The bank can slip after a deck goes up. Extend each half of a post
   and each column of the ground ladder separately. Street ladders and
   upstairs flights end on boards, never on the ground. */
function skyLowerFeet(g: Game, s: Site, index: number) {
  if (s.below || s.span) return false;
  var gw = g.gw, low = new Map<number, PlanCell>();
  for (var e of s.plan) {
    var x = e.i % gw;
    if (e.v !== MAT.TRESTLE && !(e.v === MAT.LADDER && s.lad >= 0 && Math.abs(x - s.lad) <= 1)) continue;
    if (!low.has(x) || low.get(x).i < e.i) low.set(x, e);
  }
  var n = s.plan.length, bottom = s.y1, fy = s.fy, depth = 0;
  for (var [x, foot] of low) {
    if (g.m[foot.i] !== foot.v) continue;
    var top = (foot.i - x) / gw + 1, ground = skyBank(g, s, x, top);
    if (ground < 0) continue;
    bottom = Math.max(bottom, ground - 1);
    depth = Math.max(depth, ground - top);
    if (foot.v === MAT.LADDER) {
      fy = Math.max(fy, ground - 1);
      for (var y = ground - 1; y >= top; y--) s.plan.push(plRung(g, x, y, foot.a, ground - 1));
    } else {
      for (y = top; y < ground; y++) s.plan.push(plBrace(g, x, y, foot.a, s.P));
    }
  }
  if (s.plan.length === n) return false;
  /* A single row can settle back after construction. In winter save
     wood when the only bed has no poles ready and nobody needs it. */
  if (depth === 1 && (g.tick - s.last < SKY_REST || (isWinter(g) && skyIdleBed(g, s) && caneDecks(g).length === 1))) {
    s.plan.length = n;
    return false;
  }
  /* The ordinary inspection opens a repair. If a fire in the extended
     box makes it wait, leave neither claims nor a larger box behind. */
  var was = s.y1;
  s.y1 = bottom;
  bInspect(g, s, index);
  if (s.done) { s.plan.length = n; s.y1 = was; return false; }
  s.fy = fy;
  s.cy = (s.y0 + s.y1 + 1) / 2;
  bMark(g, s, 1);
  return true;
}
function skyStep(g: Game) {
  if (g.tick % SKY_EVERY || g.blaze.length) return;
  /* One job between floors, when the village can spare the builders. */
  var feet = SKY_FEET && g.tick % 600 === 0 && hlFed(g) && !g.sites.some(d => d.kind === "deck" && !d.done);
  if (SKY_SNOW || feet) for (var i = 0; i < g.sites.length; i++) {
    var d = g.sites[i];
    if (d.kind !== "deck" || !d.done || d.repair || d.handH || d.handD || d.handX || d.burning) continue;
    if (SKY_SNOW) skySweep(g, d);
    if (feet && skyLowerFeet(g, d, i)) feet = false;
  }
  /* (a floor or a flat nobody has laid a hand on in a long while holds nothing up) */
  var going = function (kind: string) { return g.sites.some(function (t) { return t.kind === kind && !t.done && g.tick - t.last < SKY_STALL; }); };
  if (going("storey")) return;
  if (going("deck")) return skyLocalHome(g);
  var decks = g.sites.filter(function (s) { return s.kind === "deck"; }), r, b, s, k;
  if (SKY_TOWERS && decks.filter(d => !d.done).length >= 2) return;
  /* a bridge wherever two towers' floors face each other: a morning's work, begun hungry or not, but not in the frost */
  if (!isWinter(g) && (r = skyBridgePlan(g))) {
    var middle = (r.xa + r.xb) / 2;
    b = skyPlanner(g, middle);
    /* At thaw a snowball fight can outlast the snow on the bridge
       landings. An empty-handed player can draw the plan if nobody else can. */
    if (!b && SKY_SAFETY) b = g.peasants.find(p => p.task?.kind === "snowball" &&
      !p.task.ball && Math.abs(p.x - middle) < LOFT_NEAR && skyCanPlan(p));
    if (b) { s = plCommit(g, b, r); s.span = r.span; s.level = r.level; skyReword(g, b, "skyBridge"); return; }
  }
  /* A fed neighbour can still put a garden up for somebody going without. */
  if (GARDENS && !isWinter(g) && decks.length && g.peasants.some(p => p.eatCD && p.hunger > 2 * P_HUNGRY) &&
      skyFloor(g, "garden", false, top => gardenWanted(g, top))) return;
  var wide = skyWide(g), fed = hlFed(g), winter = isWinter(g);
  /* A distant meal can keep a long valley waiting for seasons. The
     exception still needs a fed local planner and waits through a famine. */
  if (wide && decks.length && !winter && !plAnyHome(g) &&
      (fed || !g.peasants.some(p => !p.dead && p.hunger > 4 * P_HUNGRY)) &&
      skyFloor(g, "home", false, top => skyWideHome(g, top, fed))) return;
  if (!fed) return;
  var homeless = null;
  for (k = 0; k < g.peasants.length; k++) { var q = g.peasants[k]; if (!q.dead && q.state === "walk" && !bHome(g, q) && !bOwnsSite(g, q)) { homeless = q; break; } }
  var crowded = sCrowded(g), ref = decks.length ? decks[0].cx : homeless ? homeless.x : null;
  if (winter && caneDecks(g).length) return skyWintry(g, homeless);   /* (nothing new is begun in the frost but the first bed, for the spring) */
  /* the woods gone and nowhere to plant them: the cane goes up first */
  if (decks.length || crowded || ((SKY_TOWERS || wide) && !homeless)) {
    var anyone = skyPlanner(g, null, homeless);
    if (anyone && decks.length) {
      if (SKY_TOWERS && !winter && skyPair(g)) return;
      if (skyFloor(g, "home", true, function (top) { return caneWanted(g, top.cx); })) return;
    } else if (anyone) {
      var firstCane = caneWanted(g, ref != null ? ref : anyone.x);
      if (firstCane || (wide && !winter && !homeless)) {
        r = skyNew(g, anyone, function () { return skyLot(g, Math.floor(anyone.x)); });
        if (r) {
          s = plCommit(g, anyone, r);
          if (firstCane) skyCaneBegun(g, s, anyone);
          return;
        }
      }
    }
  }
  if (winter) return skyWintry(g, homeless);
  /* somebody without a home, and no plot waiting: along the street; once a stack is two floors up, a lot across the way;
     up; such a lot in any case; or anywhere */
  if (homeless && crowded) {
    if (plAnyHome(g)) return;
    var x = Math.floor(homeless.x), tall = decks.some(function (d) { return d.done && (d.level || 1) >= SKY_TWIN_AT; });
    var twin = function () { return skyNew(g, homeless, function () { return skyTwin(g, x); }); };
    r = skyStreetHome(g, x, homeless) || (tall && twin()) || loftHome(g, homeless) || twin() ||
      skyNew(g, homeless, function () { return skyLot(g, x); });
    b = r && skyPlanner(g, (r.xa + r.xb) / 2, homeless);
    if (r && b) plCommit(g, b, r);
    return;
  }
  if (!decks.length) return;
  /* everybody housed: a plot kept ready on the street for whoever comes next */
  var spare = !homeless && !plAnyHome(g) && bAlive(g) < S_CROWD_MAX;
  if (spare) {
    /* (a tower two floors up and nobody across the way: the plot is the foot of its twin, a bridge's reach off) */
    if (skyHeads(g).length < 2 && decks.some(function (d) { return d.done && (d.level || 1) >= SKY_TWIN_AT; })) {
      var tp = skyPlanner(g, null);
      r = tp && skyNew(g, tp, function () { return skyTwin(g, Math.floor(ref)); });
      if (r) { plCommit(g, skyPlanner(g, (r.xa + r.xb) / 2) || tp, r); return; }
    }
    r = skyJoin(g, Math.floor(ref));
    b = r && skyPlanner(g, (r.xa + r.xb) / 2);
    if (r && b) { plCommit(g, b, r); return; }
  }
  /* a room on the next top, if there is something to put in it, or a plot upstairs */
  var tops = skyTops(g);
  if (!tops.length) return;
  var room = skyRoom(g, tops[0]);
  if (room && skyFloor(g, room, false)) return;
  if (spare) skyFloor(g, "home", false);
}

/* -------------------------------------------------------------------
   5b. TWO STACKS, AND THE BRIDGE BETWEEN
   ------------------------------------------------------------------- */
/* the heads of the streets (a first deck with its own ladder), left to right */
function skyHeads(g: Game) {
  return g.sites.filter(function (s) { return s.kind === "deck" && !s.below && !s.span && !(s.joins && s.joins.length); })
    .sort(function (a, b) { return a.cx - b.cx; });
}
/* A hut under a street. Only the part of its roof directly over the
   wooden beam bears a post. The thatch must be whole down to the beam,
   with none missing, no eaves and no loose material under the post. */
function skyBeam(g: Game, x: number, y: number) {
  for (var h of g.sites) {
    if (!h.hut || !h.done || h.repair || h.burning || h.handD || h.handH || h.handX || x < h.x0 || x > h.x1) continue;
    var beam = h.iy0 - 1;
    if (y < h.y0 || y >= beam || pCell(g, x, beam) !== MAT.WOOD || !bMarked(g, x, beam)) continue;
    for (var j = y; j < beam; j++) if (pCell(g, x, j) !== MAT.THATCH || !bMarked(g, x, j)) return false;
    return true;
  }
  return false;
}
/* Count from the actual support, even when the last post stands in
   from the end of the boards. D can be a candidate or a built deck. */
function skyInset(g: Game, D, side: number) {
  var edge = side > 0 ? D.xb : D.xa;
  var gap = 1e9;
  if (D.inside && D.d === side) return 0;
  if (D.legs) for (var leg of D.legs) gap = Math.min(gap, (edge - leg.x) * side - (side > 0 ? 1 : 0));
  if (D.plan) for (var e of D.plan) {
    if (e.v === MAT.TRESTLE && Math.floor(e.i / g.gw) === D.P + 1) gap = Math.min(gap, (edge - e.i % g.gw) * side);
  }
  return gap <= PL_OVERHANG ? gap : 0;
}
/* Once there is a second floor, put the next cane bed on legs beside
   the stack if there is room. Its cutters share the ground ladder. */
function skyPair(g: Game) {
  for (var base of skyHeads(g)) {
    var upper = loftAbove(g, base);
    if (!upper || !loftRun(g, upper) || plNext(g, base) || !caneWanted(g, base.cx)) continue;
    var plot = skySidePlot(g, base, {});
    if (!plot) continue;
    var x = (plot.xa + plot.xb) / 2, b = skyPlanner(g, x);
    if (b && caneWanted(g, x)) { skyCaneBegun(g, plCommit(g, b, plot), b); return true; }
  }
  return false;
}
/* The next plot shares the first ladder. Leave a bridge's width between
   the two houses upstairs. A post can miss its footing at 23 and 27
   columns and find solid ground at 25. Try the intervening widths too. */
function skySidePlot(g: Game, D, tops: PlatformSearch) {
  var widest = PL_WIDTHS[PL_WIDTHS.length - 1];
  var street: PlatformSearch = Object.create(tops);
  street.street = false;
  for (var k = PL_WIDTHS.length - 1; k >= 0 && PL_WIDTHS[k] >= PL_W + SKY_GAP; k--) {
    var first = plJoin(g, D, PL_WIDTHS[k], street, PL_STEP_ROWS);
    if (first) return first;
  }
  street.street = street.joined = true;
  for (var w = widest; w >= PL_W + SKY_GAP; w--) {
    var plot = plJoin(g, D, w, street, PL_STEP_ROWS);
    if (plot) return plot;
  }
  if (D.lad >= 0) {
    var across = { ...D, grow: D.d };
    if (!D.inside) {
      if (D.d > 0) across.xb += 3;
      else across.xa -= 3;
    }
    var spare = across.xb - across.xa + 1 - PL_W;
    for (w = Math.min(widest, PL_W + PL_SPAN - spare); w >= PL_W && w + spare >= PL_W + SKY_GAP; w--) {
      plot = plJoin(g, across, w, street, [0]);
      if (plot) return plot;
    }
  }
  return null;
}
/* Look one plot ahead when choosing the first ladder. Prefer a street
   with room for two towers, especially if its hatch can stay outside. */
function skyStreetScore(g: Game, r, tops: PlatformSearch) {
  var D = { ...r, id: -1, kind: "deck", done: true };
  var other = skySidePlot(g, D, tops);
  /* Three rungs or two pieces of post to the board. A wide deck
     needing three long legs can cost more than two small ones. */
  var boards = r.fy + 1 - r.P + r.xb - r.xa + 1 - (r.inside ? 3 : 0);
  for (var leg of r.legs) boards += (leg.feet[0] + leg.feet[1]) / 2 - r.P - 1;
  return boards * 0.5 - (other ? PL_STREET_UP + SKY_RISE + (r.inside && other.grow !== r.d ? 0 : PL_STEP) : 0);
}
/* a lot for another tower, a bridge's reach from the outer end of a street, best at that street's row */
function skyTwin(g: Game, fx: number) {
  var heads = skyHeads(g), best = null, bs = 1e9;
  if (heads.length >= Math.max(3, Math.floor(g.gw / 90))) return null;
  for (var i = 0; i < heads.length; i++) {
    var st = plStreet(g, heads[i]).sort(function (a, b) { return a.cx - b.cx; });
    for (var e = 0; e < 2; e++) {
      var D = e ? st[st.length - 1] : st[0], side = e ? 1 : -1;
      if (plGrow(D) === side && !plNext(g, D) && st.length < SKY_STREET) continue;   /* (the street is still to grow that way) */
      if (SKY_TOWERS && st.length >= SKY_STREET) continue;
      if (heads.some(function (o) { return o !== heads[i] && (o.cx - D.cx) * side > 0 && Math.abs(o.cx - D.cx) < 80; })) continue;
      for (var gap = SKY_GAP + 2; gap <= PL_SPAN; gap++) for (var n = 0; n < 2; n++) for (var q = 0; q < 2; q++) for (var same = 0; same < 2; same++) {
        var xa = side > 0 ? D.xb + 1 + gap : D.xa - gap - PL_W;
        var r = same ? plPlan(g, xa, PL_W, q ? -side : side, n === 1, {}, D.P) : plPlan(g, xa, PL_W, q ? -side : side, n === 1, {});
        if (!r || hlOn(g, r.xa) || hlOn(g, r.xb) || (same && r.P !== D.P)) continue;
        var sc = r.tall + gap + q * 3 + (r.P === D.P ? -20 : 0) + Math.abs(r.hx0 + 5.5 - fx) * 0.05;
        if (sc < bs) { bs = sc; best = r; }
      }
    }
  }
  return best;
}
/* a bridge between finished floors A and B of different stacks: the same row, SKY_GAP to PL_SPAN columns apart, no hatch
   at either facing end, open air nobody's over and just under the span, and nothing under it a deck may not cover. a
   deck's plan with no legs and no ladder, for plCommit; or null */
function skyBridge(g: Game, A: Site, B: Site) {
  if (A.xa > B.xa) { var t = A; A = B; B = t; }
  var xa = A.xb + 1, xb = B.xa - 1, P = A.P, x, y;
  if (A.P !== B.P || xb - xa + 1 < SKY_GAP || xb - xa + 1 > PL_SPAN) return plWhy("reach");
  if (!skyClearOfLifts(g, xa, xb)) return null;
  if (skyHatch(A, 1) || skyHatch(B, -1)) return plWhy("a hatch at that end");
  for (x = xa; x <= xb; x++) {
    for (y = P - 11; y <= P + PL_OVER_SITE; y++) if (!AIRY[pCell(g, x, y)] || bMarked(g, x, y)) return plWhy("over");
    for (var k = 0; k < g.sites.length; k++) {
      var s = g.sites[k];
      if (s.kind !== "deck" && PL_UNDER[s.kind] && x >= s.x0 && x <= s.x1 && s.y1 > P) return plWhy("under");
    }
  }
  return { xa: xa, xb: xb, P: P, d: -1, grow: 1, inside: false, lad: -1, fy: -1, legs: [], rise: [], xn: xa, jl: null,
    hx0: xa, box: [xa, P, xb, P], tall: 1, span: [A.id, B.id], level: A.level || 1 };
}
function skyBridged(g: Game, A: Site, B: Site) {
  return g.sites.some(function (s) { return s.span && s.P === A.P && s.span.indexOf(A.id) >= 0 && s.span.indexOf(B.id) >= 0; });
}
/* the first bridge to be had between two sound floors */
function skyBridgePlan(g: Game) {
  var F = g.sites.filter(function (s) { return s.kind === "deck" && s.below && !s.span && s.done && loftSound(g, s) && loftRun(g, s); });
  for (var i = 0; i < F.length; i++) for (var j = 0; j < F.length; j++) {
    var A = F[i], B = F[j];
    if (A.xb >= B.xa || A.P !== B.P || skyBridged(g, A, B)) continue;
    var r = skyBridge(g, A, B);
    if (r) return r;
  }
  return null;
}
/* every 30 ticks: a bridge with an end that has ceased to be a site goes, its boards to the nearest villager and its cells
   let fall. (one in the hand, or in the lake, waits till it is let go: hand.ts) */
function skyBridgesLost(g: Game) {
  for (var k = g.sites.length - 1; k >= 0; k--) {
    var s = g.sites[k];
    if (!s.span || s.handH || s.handD) continue;
    if (bSite(g, s.span[0]) && bSite(g, s.span[1])) continue;
    bGiveBack(s, bNearestLiving(g, s)); bRemove(g, k); loftCrumble(g, s);
  }
}

/* -------------------------------------------------------------------
   6. NO FATAL STEPS: nobody walks, leaps, jumps or ropes into a drop
   that would kill them
   ------------------------------------------------------------------- */
/* a drop that kills within leaping range of (fx, fy) in direction dir */
function skyLeapBad(g: Game, fx: number, fy: number, dir: number) {
  if (fy + SKY_KILL > g.gh) return false;
  for (var d = 1; d <= P_GAP + 2; d++) {
    var x = fx + dir * d;
    if (x < 1 || x > g.gw - 2) break;
    if (pDropBelow(g, x, fy, SKY_KILL) >= SKY_KILL) return true;
  }
  return false;
}
/* (the planner's leap, navSidesQ and navCanLeap) none for a plain route, nor beside a fatal drop either side */
function skyNoLeap(g: Game, x: number, y: number) {
  return NAV_PLAIN || (SKYWARD && !!g.know.deck && y + SKY_KILL <= g.gh && (skyLeapBad(g, x, y, 1) || skyLeapBad(g, x, y, -1)));
}
/* A walker can open the chute at the top of the hop, or just after
   falling past a rung. pDropBelow stops at the rung, pGround doesn't. */
function skyChuteSpace(g: Game, x: number, yTop: number, drop: number) {
  var end = yTop - SKY_HOP_RISE + P_CHUTE_H - 1;
  for (var y = yTop + drop - 1; y < end; y++) if (pLandingGround(g, x, y)) return false;
  return true;
}
/* A failed chute keeps the hop's sideways speed. At 0.3 columns per
   tick, losing 3% each tick, that carries a walker about seven more
   columns before impact. Count from the top of the hop. As in pChute,
   look for a floor or water deep enough to swim. */
function skyDriftBad(g: Game, x: number, yTop: number, s: number, peak: number, reach: number, far = reach) {
  var limit = peak + SKY_KILL, entry = yTop;
  for (var k = 0; k <= reach; k++) {
    var col = x + s * k;
    if (col < 1 || col >= g.gw - 1) break;
    /* A facing deck can be overhead by the time they drift across.
       Keep the lowest row they can reach in the air and enter from
       the side, just as pChute checks the way into that column. */
    while (entry > yTop && pBlocked(g, col, entry)) entry--;
    /* pChute checks ground before water. Even at full speed there
       must be a whole tick with water at the chest before impact. */
    for (var y = entry, wet = 0; y < limit; y++) {
      if (pLandingGround(g, col, y)) break;
      wet = WET[pCell(g, col, y - 4)] ? wet + 1 : 0;
      if (wet >= Math.ceil(P_CHUTE_FAIL_V)) { y -= wet - 1; break; }
    }
    if (y === limit) return true;
    /* A lower shelf can leave room to fly past the end of the leap.
       A rung delays the fall, and a failed chute keeps moving sideways. */
    if (y - peak > P_MISSED_LEAP) reach = far;
    entry = Math.max(yTop, y - 1);
  }
  return false;
}
/* A swing can carry someone clear over a narrow bank. Check as far
   as a missed leap. If there is room to fall farther, allow for the
   slower descent of a failed chute all the way to a fatal drop. */
function skySwingRisk(g: Game, p: Peasant) {
  if (!SKYWARD || !SKY_SAFETY || !g.know.deck || p.fire) return false;
  var peak = p.y, vy = clamp(p.vy, -P_RELEASE_UP, 3), ticks = 0;
  while (vy < 0) { peak += vy; vy += P_GRAV; ticks++; }
  if (Math.floor(peak) + SKY_KILL > g.gh) return false;
  var speed = Math.min(Math.abs(p.vx), P_RELEASE_SIDE), leap = 0;
  for (var fall = 0; fall < SKY_KILL;) {
    ticks++;
    if (fall <= P_MISSED_LEAP) leap = ticks;
    fall += vy;
    vy = Math.min(vy + P_CHUTE_FAIL_G, P_CHUTE_FAIL_V);
  }
  return skyDriftBad(g, Math.floor(p.x), Math.floor(p.y), p.dir, Math.floor(peak),
    Math.ceil(leap * speed), Math.ceil(ticks * speed));
}
/* a jump, a rope climb or a hook up to row yTop ends in a hop sideways (s) of six or seven columns: none where the far
   side of the lip drops to kill. the planner's edges, and the walker's (skyJumpBad, skyRopeBad, skyHookBad) */
function skyNoJump(g: Game, x: number, yTop: number, s: number) {
  if (!(SKYWARD && g.know.deck) || yTop + SKY_KILL > g.gh + (SKY_SAFETY ? SKY_HOP_RISE : 0)) return false;
  var first = 0, last = 0;
  for (var d = SKY_HOP[0]; d <= SKY_HOP[1]; d++) {
    var c = x + s * d;
    if (c < 1 || c > g.gw - 2) break;
    var drop = pDropBelow(g, c, yTop, SKY_KILL);
    if (drop >= SKY_KILL) return true;
    if (SKY_SAFETY && skyChuteSpace(g, c, yTop, drop)) {
      if (!first) first = d;
      last = d;
    }
  }
  /* The chute can open anywhere in the hop. The drift ranges overlap,
     so check each column just once, through the last possible drift. */
  return !!first && skyDriftBad(g, x + first * s, yTop, s, yTop - SKY_HOP_RISE, last - first + 7);
}
function skyJumpBad(g: Game, p: Peasant, fx: number, fy: number) {
  for (var k = 4; k <= P_JUMP; k++) {
    if (pBody(g, fx, fy - k - 8)) break;
    if (pRoom(g, fx + p.dir, fy - k)) return skyNoJump(g, fx, fy - k, p.dir);
  }
  return false;
}
function skyRopeBad(g: Game, p: Peasant, fx: number, fy: number) {
  for (var k = 4; k <= P_ROPE; k++) if (pRoom(g, fx + p.dir, fy - k)) break;
  return k <= P_ROPE && skyNoJump(g, fx, fy - k, p.dir);
}
function skyHookBad(g: Game, fx: number, fy: number, s: number) {
  var r = pHookGeom(g, fx, fy, s);
  return !!r && skyNoJump(g, fx, r.stand, s);
}
/* (pTryGap, with nothing taken) the column ahead drops to kill: turn round, and drop the route */
function skyTurnBack(g: Game, p: Peasant, fx: number, fy: number) {
  var x = fx + p.dir;
  for (var k = 0; k <= SKY_KILL - 1 && fy + k < g.gh - 1; k++) if (pGround(g, x, fy + k) || LIQUID[pCell(g, x, fy + k)]) return false;
  if (fy + SKY_KILL - 1 >= g.gh - 1) return false;
  pathStale(p); p.dir = -p.dir;
  skySay(g, p, "skyEdge");
  return true;
}
