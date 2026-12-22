/* =====================================================================
   PLEASAND  --  tidy.ts

   a village that knows landscaping (ideas.ts) looks round at the rest
   of the valley and thinks: that could be somewhere else. a place for
   everything, and everything in its place:

     PUDDLES     (landscaping and the bucket) a puddle lying about the
                 village (a spilt bucket, a melted snowman, the last of
                 what came down off the roof) is bailed out, a bucket at
                 a time, and carried to where water does some good: a
                 pond that is short of it, first, then a field that is
                 thirsty. a puddle on somebody's floor, or on the bridge,
                 or at the foot of the tower, is in the way: it goes in
                 whatever real water is a short walk off, wanted or not,
                 or else out of the door and over the nearest bush. and
                 their own house they see to before most other things
     LITTER      (landscaping) sand that has come down on something they
                 built (a roof, a bridge, the stairs, the lookout on the
                 tower), and ash or salt with it, is swept off, a handful
                 at a time. ash and salt go in a pocket (they come in
                 handy: leftovers.ts); sand goes in a pocket too, if the
                 village makes glass, and the rest is carried off and
                 tipped somewhere out of the way: into a hole in the
                 ground, if there is one about, which it fills in, or
                 else on a heap well away from anybody's house
     WEEDS       (landscaping) a bush grown up in somebody's doorway is
                 cut back, a snip at a time
     PILES       (landscaping) a pile of sand left lying about the
                 village, where there was level ground before (somebody
                 tipped it out of the sky, a blast threw it up, an armful
                 got dropped) is carried off the same way, a handful at a
                 time, into a hole or onto the heap, until the ground is
                 as it was. the heap is the village's: it has a stick in
                 it, so everybody knows

   bailing is the bucket job (ideas.ts iTaskBucket) with a puddle to fill it
   from: k.src and k.at (where the puddle was), k.of (the site it is in the
   way of), k.size (how big it was), k.dump and k.into (where it goes when no
   pond or field wants it), k.topUp, k.ups and k.upT (filling the bucket up
   along a thin one), k.bend (bending for it), k.bad (places nobody could
   throw it at), k.t0 (when it started: the job goes by the clock).

   the ground as it was is g.tGround: the top of every column, looked at
   from the start, and kept up with every few seconds. ground
   that goes down (a hole dug, a pond) is the ground now; ground that comes
   up a cell or two (sand settling, the spoil off a mine, a hole filled
   in) is the ground now; ground that comes up a good deal at once, in a
   pile, is a pile, until it is carried off or nobody can get at it.

   a puddle is fresh water and small: a pond's worth is a pond, and left
   be (but a floor is no pond: all the water on it is bailed, however
   much there is, unless it is the lake come in at the door). salt water
   is left be too (nobody wants it in the pond). a puddle in a field, a
   pond or a mine is the field's, the pond's or the mine's own business
   (the wheat drinks it, the pond is meant to have it in, the mine bails
   its own: build.ts).
   ===================================================================== */
"use strict";

/* (what this file keeps in g) */
interface Game {
  tidyNo?: any; bailNo?: any; bailT?: number; tidyT?: number; bailed?: number; tidied?: number; filled?: number;
  tipped?: number; tip?: any; tidyNewsT?: number; cleanNewsT?: number; levelNewsT?: number; driftNewsT?: number;
  weedNewsT?: number; brushNewsT?: number; tGround?: Int16Array; tLumps?: any; tSpoil?: any; tPiled?: any; tPileFail?: any; tUnder?: any;
}
/* (what this file keeps on a villager) */
interface Peasant {
  sweep?: any; homeT?: number; sweepT?: number;
}
/* (what this file keeps on a site) */
interface Site {
  sweptT?: number; bailDestNo?: number; tidyRest?: number; cleanT?: number;
  pourC?: any; bailRest?: number; nowhereT?: number; weedT?: number; tdoors?: any; doorDune?: any; ashRest?: number;
}

var TD_PUDDLE = 16;          /* fresh water in a body this many cells or fewer is a puddle */
var TD_LAKE = 48;            /* water outside the door, this much of it, is the lake come in, and no floor of anybody's */
var TD_FLOOD = 24;           /* (and a floor with more than this on it is a flood: two buckets to it) */
var TD_PUDDLE_MIN = 3;       /* and a drop or two is left to dry: it is never still long enough to bail */
var TD_VILLAGE = 70;         /* within this many columns of a house or a field is the village */
var TD_CARRY = 80;           /* and real water further off than this is too far to carry a puddle to */
var TD_FAR = 120;            /* and a pond or a field that wants it, further than this */
var TD_STILL = 40;           /* ticks a grain has to lie still before it is litter: one on its way past is not */
var TD_LOAD = 6;             /* handfuls of litter carried off at a time */
var TD_LOAD_PILE = 10;       /* (and shovelled up off a pile: more, with both arms) */
var TD_HEAP_HOUSE = 30;      /* and the village's heap is started at least this far from anybody's house */
var TD_DIP_NEAR = 30;        /* a hole further off than this is not worth passing the heap for */
var TD_HEAP_FAILS = 3;       /* armfuls that could not be got to the heap, running, before the village starts a new one */
var TD_HEAP_HIGH = 10;       /* and once it stands this high over the ground round it, it is full: a new one */
var TD_HEAP_PAD = 8;         /* and tipped at least this far from anybody's site */
var TD_BAIL_GAP = 240;       /* ticks between the village looking for a puddle (one peasant at a time looks) */
var TD_TIDY_GAP = 300;       /* and for litter */
var TD_LOOK = 300;           /* how far off litter, or a pile, is anybody's business */
var TD_TIP_FAR = 140;        /* and the furthest they will carry an armful of it, to a hole or to the heap */
var TD_TRIPS = 4;            /* armfuls carried off a roof in one go (twice as many off a pile), then somebody else's turn */
var TD_HOME = 400;           /* ticks (and up to as many again) between anybody looking over their own house */
var TD_SWIM = 300;           /* ticks a bailer or a sweeper swims before giving it up */
var TD_POUR_ROOM = 60;       /* and room there below the floor for this much water, at least */
var TD_POUR_KEEP = 600;      /* ticks a house's place to pour its floor out at is good for, once looked for */
var TD_WEED = 8000;          /* ticks a doorway cut back is let be (bushes grow back) */
var TD_WEED_MIN = 3;         /* and bush in a doorway, this many cells of it, is a bush in the way */
var TD_LONG = 5000;          /* a bailing or sweeping job is given up after this many ticks, however it is going */
var TD_NO = 6000;            /* somewhere nobody could get to is let be this long */
var TD_LETBE = 20000;        /* and a house or a roof nobody could do anything with, twice, this long */
var TD_FORGET = 30000;       /* (a give-up longer ago than this is forgotten) */
var TD_AGAIN = 1200;         /* a roof given up on part-swept (the trips ran out) is gone back to after this long */
var TD_DUNE = 6000;          /* and one swept clean twice inside this long is a roof at the foot of a dune: TD_REST */
var TD_REST = 5000;          /* and a roof that keeps getting sand on it (a deck at the foot of a dune) is let be this
                                long once it is swept: sweeping it every minute is no life */
var TD_DUNE_DIGS = 3;        /* and a door dug out this many times running, each inside TD_DUNE of the last (or dug clear
                                twice, or left shut twice), is a door at the foot of a dune: it is let be TD_LETBE, and the other door (or a
                                ladder) will have to do */
var TD_LUMP = 3;             /* sand stood this many cells or more over the ground as it was is a pile somebody left */
var TD_LUMP_MIN = 6;         /* and with this many handfuls in it, over the ground round it, at least */
var TD_LUMP_W = 60;          /* and no wider than this: a pile wider than that is the lie of the land now */
var TD_LITTER = new Uint8Array(NMAT); TD_LITTER[MAT.SAND] = TD_LITTER[MAT.ASH] = TD_LITTER[MAT.SALT] = 1;
TD_LITTER[MAT.FLOUR] = TD_LITTER[MAT.SUGAR] = TD_LITTER[MAT.PEPPER] = TD_LITTER[MAT.SULFUR] = 1;   /* (sundries.ts) */
/* what a roof is made of, when it is not in anybody's plan: the old huts were here before anybody planned anything, and
   used to be thatched with live plants, walled in wood and boards, and glazed */
var TD_HUTROOF = new Uint8Array(NMAT); TD_HUTROOF[MAT.THATCH] = TD_HUTROOF[MAT.PLANT] = TD_HUTROOF[MAT.WOOD] = TD_HUTROOF[MAT.PLANK] = TD_HUTROOF[MAT.GLASS] = 1;

P_SAY.bail = ["this belongs in the pond", "waste not", "*slosh*", "every drop counts", "that's pond water, that is"];
P_SAY.bailField = ["the wheat could use this", "waste not", "*slosh*", "every drop counts", "a drink for the wheat"];
P_SAY.bailFloor = ["a puddle! not on my floor", "who left this here", "water, go home", "indoors is for dry things",
  "my socks! my SOCKS"];
P_SAY.bailThrow = ["*sploosh*", "back where you belong", "there you go", "and stay there", "in you go"];
P_SAY.bailPond = ["one more for the pond", "*sploosh*", "fill up, pond", "that's pond water, that is"];
P_SAY.bailOut = ["*slosh*", "a bucket at a time", "out you come", "not in here, you don't", "every drop"];
P_SAY.bailYard = ["*sploosh*", "out you go", "and stay out", "not in the house, water", "off with you"];
P_SAY.bailBush = ["have a drink, bush", "*sploosh*", "there you go, little bush", "somebody's thirsty", "out you go"];
P_SAY.bailDone = ["dry as a bone", "all tidy", "much better", "where it belongs", "not a drop left"];
P_SAY.tidy = ["who put sand on the roof", "*sweep sweep*", "a tidy roof is a happy roof", "sand. everywhere. why",
  "this isn't a beach", "off you go, sand"];
P_SAY.tidyFill = ["that hole's been bothering me", "filled it in", "level ground. lovely", "no more tripping in that"];
P_SAY.tidyHeap = ["on the heap with you", "*tip*", "a heap, for heaps", "it's coming on, the heap", "finest heap in the valley"];
P_SAY.tidyAway = ["out of the way", "*tip*", "that'll do there", "nobody needs that"];
P_SAY.tidyHome = ["my roof! my lovely roof", "not on MY roof", "who's been dumping sand on my house", "i just had that thatched"];
P_SAY.tidyDoor = ["can't get in for sand", "who buried the door", "dig dig. door's under here somewhere", "a door you can't open is a wall"];
P_SAY.tidyPile = ["who tipped this here", "a heap of sand. in the street", "this isn't where sand goes", "somebody's been playing",
  "sand doesn't just fall out of the sky. does it", "this goes on the heap"];
P_SAY.tidyWeed = ["a door, not a hedge", "*snip snip*", "out of my doorway, bush", "you can grow somewhere else",
  "tidy step, tidy mind", "who planted THIS here"];
P_SAY.tidyBrush = ["timber's down, now the twigs", "who leaves a tree hanging", "*rustle rustle*", "come down out of there",
  "it was a tree. now it's a mess", "tidy woods, tidy mind"];
P_SAY.tidyClean = ["spotless", "you could eat off that roof", "now THAT is a roof", "not a grain left"];
P_SAY.tidyLevel = ["flat as a floor", "you'd never know there was a hole", "LEVEL", "the ground's grateful"];
P_ACHIEVE.heap = ["THE HEAP", "a pile of sand, in one place, on purpose. civilisation"];
P_ACHIEVE.tidy = ["A PLACE FOR EVERYTHING", "and everything in its place. the peasants tidied up"];

function tReset(g: Game) {
  g.tidyNo = {}; g.bailNo = {}; g.bailT = 0; g.tidyT = 0; g.bailed = 0; g.tidied = 0; g.filled = 0; g.tipped = 0; g.tip = null;
  g.tidyNewsT = g.cleanNewsT = g.levelNewsT = g.driftNewsT = g.weedNewsT = 0;   /* (when each kind of news is next worth telling) */
  g.tGround = null; g.tLumps = []; g.tUnder = []; g.tSpoil = {}; g.tPiled = {}; g.tPileFail = {};   /* (the ground as it was, and the piles on it: tGroundKeep) */
}
/* somewhere they lately found they could not get to (by the four columns) */
/* (one book for puddles, one for roofs and heaps: a roof nobody can climb onto says nothing about the floor under it) */
function tNo(g: Game, x: number, bail?: boolean) { var b = bail ? g.bailNo : g.tidyNo; return !!(b && b[x >> 2] > g.tick); }
function tNoGo(g: Game, x: number, bail?: boolean) { var k = bail ? "bailNo" : "tidyNo"; if (!g[k]) g[k] = {}; g[k][x >> 2] = g.tick + TD_NO; }

/* -------------------------------------------------------------------
   WHAT TO DO ABOUT IT. called from iPick, once they know landscaping
   ------------------------------------------------------------------- */
function tPick(g: Game, p: Peasant, hungry: boolean) {
  if (hungry || p.pail) return false;
  /* (a puddle on a floor first: it is in everybody's way, and it soaks into the boards. sand on a roof can wait) */
  if (g.know.bucket && Math.random() < 0.7 && tGoBail(g, p)) return true;
  if (tGoTidy(g, p)) return true;
  return false;
}
/* their own house, though, is another matter: a puddle on their own floor, or sand on their own roof, and they see to
   it before the mine or the graves get them (called from iPick, early). now and then, not every time they look up */
function tHome(g: Game, p: Peasant) {
  var s = bHome(g, p), cells, dest, t, k;
  if (!s || !s.done || p.pail || (p.homeT || 0) > g.tick) return false;
  p.homeT = g.tick + TD_HOME + irnd(TD_HOME);
  /* (a puddle on the floor, not one somebody is already bailing, and the door open to get at it) */
  cells = g.know.bucket && !(s.bailRest > g.tick) && !tShut(g, s) ? tPuddleNear(g, { of: s.id }) : null;
  if (cells && cells.length >= TD_PUDDLE_MIN && tBailers(g, s) < tBailCrew(cells)) {
    dest = tBailDest(g, cells, s);
    if (!dest) tNowhere(g, s);
    else {
      tStartBail(g, p, cells, s, dest);
      if (p.sayT <= 0) pSay(g, p, "bailFloor", true);   /* (their own floor) */
      return true;
    }
  }
  if (s.sweptT > g.tick || !(t = tFindLitter(g, p, TD_LOOK, s))) return !tSiteTidying(g, s.id) && tGoWeed(g, p, s);
  for (k = 0; k < g.peasants.length; k++) { var o = g.peasants[k].task; if (o && o.kind === "tidy" && o.site === s.id) return false; }
  p.task = { kind: "tidy", site: t.site, x: t.x, y: t.y, t: 0, t0: g.tick, act: 0, n: 0, trips: 0, mine: true, drift: t.drift };
  return true;
}
/* every twenty ticks: a bailer (or a sweeper) who has ended up swimming (the lake was the way there, or the water to tip it in) gives
   it up after a while, rather than doing laps with a bucket; and nobody bails that puddle again for a while */
function tStep(g: Game) {
  /* (the ground as it was is looked at from the start: a pile tipped out before they knew landscaping is still a pile,
     once they do) */
  if (!g.tGround || g.tick % TD_TIDY_GAP === 0) tGroundKeep(g);
  for (var k = 0; k < g.peasants.length; k++) {
    var p = g.peasants[k], t = p.task;
    if (!t || p.dead || !((t.kind === "bucket" && t.src) || t.kind === "tidy")) continue;
    t.swimT = p.swimming ? (t.swimT || 0) + 20 : 0;
    if (t.swimT <= TD_SWIM) continue;
    /* (and the place they were making for is let be a while, or the next one would swim the same pool) */
    /* (a bailer: it was the way to wherever the water was going, not the puddle: that is written off, and the floor is
       somebody else's to bail. unless it was the puddle they were swimming to) */
    if (t.src) {
      var ds0 = t.pond ? bSite(g, t.pond) : t.field ? bSite(g, t.field) : null;
      if (ds0) ds0.bailDestNo = g.tick + TD_NO;
      else if (t.dump && p.pail) tNoGo(g, t.dump.x, true);
      if (!p.pail && !t.n) {
        tNoGo(g, t.src.x, true); tNoGo(g, t.at.x, true);
        /* (swimming in a flooded floor: twice, and the house is let be, and the village says so) */
        var fs = t.of && bSite(g, t.of);
        if (fs && tBailFloor(fs)) tGaveUp(g, fs, "bail");
      }
    }
    else { tNoGo(g, t.x); if (t.heap) tNoGo(g, t.heap.x); }
    p.task = null; p.taskCD = TD_SWIM;   /* (an armful goes down once they are out, and clear of the houses: tCarry) */
  }
}
/* one tick of a bailing job, the part that is not throwing: the bucket filled out of the puddle (and topped up along a
   floor before they go), or the job finished. undefined once the bucket is full, and the bucket job (ideas.ts
   iTaskBucket) throws it, as it throws any other */
function tBailStep(g: Game, p: Peasant, k: Task) {
  /* (past its time, by the clock: a job that is swimming or stuck does not run, so counts nothing. it is finished with
     the news, as any other, with whatever was bailed counted. a bucket in hand is thrown, if it can be, first) */
  if (k.t0 != null && g.tick - k.t0 > TD_LONG * (p.pail ? 3 : 2)) { tNoGo(g, k.src.x, true); return tBailDone(g, p, k); }
  if (!p.pail || k.topUp) return tBailScoop(g, p, k);
  if (g.know.storey) { var lo = sGardyloo(g, p, k); if (lo !== undefined && lo !== null) return lo; }   /* (in a flat: out of the door with it. storeys.ts) */
  return undefined;
}
/* what a bailer says, throwing it */
function tBailSay(k: Task) { return k.pond ? "bailPond" : k.field ? "bailThrow" : k.into === "the bushes" ? "bailBush" : k.into === "the yard" ? "bailYard" : "bailThrow"; }
/* no way to anywhere the bucket could be thrown from, for a while: true, and they stop trying to get closer (the next
   thing is pStuck: tBailStuck) */
function tBailLost(k: Task) {
  if ((k.nopath = (k.nopath || 0) + 1) <= 90) return false;
  k.nopath = 0; k.since = 1e9;
  return true;
}
/* a bailer stuck with a full bucket, nowhere to throw it at tgt from (standing at column fx): somewhere else, if there is
   anywhere, true. else false, and it goes down where they are (iSpill), and nobody bails that spot again for a while,
   or they would carry it round and round */
function tBailStuck(g: Game, k: Task, tgt, fx: number) {
  /* (a puddle for a pond or a field they cannot get to throw it on: into the water they found to fall back on, then) */
  if ((k.pond || k.field) && k.dump && tgt !== k.dump) { k.pond = k.field = 0; k.last = null; k.aim = 0; k.best = null; k.since = 0; return true; }
  /* (nowhere to throw it on that bush from: another bush, or a bit of ground, out of the door) */
  if (tRetarget(g, k, tgt)) return true;
  /* (and the place nobody could throw it at is not where the next one is sent) */
  tNoGo(g, fx, true); tNoGo(g, k.src.x, true); tNoGo(g, k.at.x, true); tNoGo(g, tgt.x, true);
  return false;
}
/* one tick of one of the jobs in here, or undefined if it is not one of ours. (a puddle is bailed with the bucket: that
   is ideas.ts's bucket job, with a puddle to fill it from) */
function tTask(g: Game, p: Peasant, k: Task) {
  if (k.kind === "tidy") return tTaskTidy(g, p, k);
  if (k.kind === "brush") return tTaskBrush(g, p, k);
  return undefined;
}
function tMood(g: Game, p: Peasant) {
  var k = p.task, s;
  if (!k) return "";
  if (k.kind === "bucket" && k.src) {
    var to = tInto(g, k);
    s = k.of && bSite(g, k.of);
    return p.pail ? "is carrying a puddle to " + to : "is bailing out a puddle" + (s ? " from " + bLabel(s) : "") + ". it's going in " + to;
  }
  if (k.kind === "tidy") {
    s = bSite(g, k.site);
    var n = (p.sweep || []).length;
    var what = n && p.sweep[0].m === MAT.ASH ? "ash" : n && p.sweep[0].m === MAT.SALT ? "salt" : "sand";
    if (k.tipping) return "is carrying " + n + " handful" + (n === 1 ? "" : "s") + " of " + what + " off" + (k.heap && k.heap.dip ? ", to fill in a hole" : k.heap && k.heap.tip ? ", to the heap" : ", out of the way");
    if (k.lump) return "is shovelling away " + tLumpLabel(g, k.lump);
    if (k.weed) return "is cutting back the bush in the doorway of " + (s ? bLabel(s) : "the house");
    if (k.drift) return "is digging the sand away from the door of " + (s ? bLabel(s) : "the house");
    return "is sweeping the sand off " + (s ? bLabel(s) : "the roof");
  }
  return "";
}
/* a site whose puddles are its own business: a field drinks them, a pond is meant to have water in, a mine bails its own */
/* (a field under glass keeps its own damp: leftovers.ts) */
function tOwnWater(s: Site) { return s.kind === "heap" || s.kind === "rubble" || s.kind === "farm" || s.kind === "pond" || s.kind === "rain drain" || s.mine || s.kind === "tunnel" || s.kind === "glasshouse" || !!s.bath; }   /* (the baths: pleasures.ts) */
/* a site nobody sweeps: sand on a field is tilled, a pond's banks and the collar of a mine are sand on purpose, and a
   grave is let be. (a glasshouse's roof is a roof, and is swept) */
function tNoSweep(s: Site, g: Game) { return s.kind === "heap" || s.kind === "rubble" || s.kind === "farm" || s.kind === "pond" || s.mine || s.kind === "tunnel" || s.kind === "grave" ||
  (!!g && !!g.know.deck && plOverRoof(g, s)); }   /* (a roof with a platform low over it: nobody can stand on it to sweep. platforms.ts) */
/* the site at (x, y), its box: a house before a platform over it (platforms.ts) */
function tSiteAt(g: Game, x: number, y: number) { var s = bSiteAround(g, x, y, null, 0); return s && s.kind === "deck" && g.know.deck ? plSiteUnder(g, x, y) || s : s; }
/* is (x, y) somewhere a house or a field is near: the village, where tidiness matters */
function tVillage(g: Game, x: number) {
  for (var k = 0; k < g.sites.length; k++) {
    var s = g.sites[k];
    if ((s.kind === "house" || s.kind === "farm") && Math.abs(s.cx - x) <= TD_VILLAGE) return true;
  }
  return false;
}

/* -------------------------------------------------------------------
   PUDDLES
   ------------------------------------------------------------------- */
/* the body of fresh water (x, y) is part of: its cells (as indices), or null if it is more than a puddle. corners count
   (water sloshing at the edge of a river touches it by a corner as often as not), and so does water a cell or two off
   it: a splash on the bank of the pond is the pond's. seen, if given, gets every cell looked at, so the rest of a pond
   is not looked at again; keep, if given, says which columns it may run on into */
function tPuddleOf(g: Game, x: number, y: number, seen?, keep?, max?: number) {
  var gw = g.gw, gh = g.gh, m = g.m, j0 = y * gw + x;
  if (m[j0] !== MAT.WATER || (keep && !keep(x))) return null;
  var G = T_GOT = tMarks(g, T_GOT), got = G.a, gv = G.v, sa = seen ? seen.a : null, sv = seen ? seen.v : 0;
  var st = [j0], out = [], j, cx, cy, dx, dy, q;
  max = max || TD_PUDDLE;
  while (st.length) {
    j = st.pop();
    if (got[j] === gv) continue;
    got[j] = gv; out.push(j);
    if (seen) sa[j] = sv;
    if (out.length > max) {   /* (a pond: and the rest of it is a pond too) */
      if (seen) while (st.length) sa[st.pop()] = sv;
      return null;
    }
    cx = j % gw; cy = (j / gw) | 0;
    var y0 = cy > 2 ? -2 : -cy, y1 = cy + 2 < gh ? 2 : gh - 1 - cy;
    var x0 = cx > 2 ? -2 : -cx, x1 = cx + 2 < gw ? 2 : gw - 1 - cx;
    for (dy = y0; dy <= y1; dy++) {
      var rj = j + dy * gw;
      for (dx = x0; dx <= x1; dx++) {
        if (!dx && !dy) continue;
        q = rj + dx;
        if (got[q] !== gv && m[q] === MAT.WATER && (!keep || keep(cx + dx))) st.push(q);
      }
    }
  }
  return out.length ? out : null;
}
/* a set of cells, for a search that would otherwise keep them as the keys of an object: the cells stamped with its
   number (S.v) in S.a are in it, so a fresh number is an empty set. one to each search that can be going at once
   (T_GOT: tPuddleOf's; T_SEEN, tGoBail's and T_NEAR, tPuddleNear's, handed down to it as seen; T_BODY: tBodySize's),
   kept, and used again */
var T_GOT = null, T_SEEN = null, T_NEAR = null, T_BODY = null;
function tMarks(g: Game, S) {
  var n = g.gw * g.gh;
  if (!S || S.a.length !== n) S = { a: new Uint32Array(n), v: 0 };
  if (++S.v > 0xfffffff0) { S.a.fill(0); S.v = 1; }
  return S;
}
/* how big the body of water (x, y) is part of is, counted up to max (keep, if given: which columns it may run on into) */
function tBodySize(g: Game, x: number, y: number, keep, max: number) {
  var gw = g.gw, st = [y * gw + x], n = 0, j, dx, dy, q, G = T_BODY = tMarks(g, T_BODY), got = G.a, gv = G.v;
  while (st.length && n < max) {
    j = st.pop();
    if (got[j] === gv || g.m[j] !== MAT.WATER || (keep && !keep(j % gw))) continue;
    got[j] = gv; n++;
    for (dy = -1; dy <= 1; dy++) for (dx = -1; dx <= 1; dx++) { q = j + dy * gw + dx; if ((dx || dy) && q >= 0 && q < g.m.length && got[q] !== gv) st.push(q); }
  }
  return n;
}
function tWalkway(s: Site) { return s.kind === "deck" || s.kind === "bridge"; }
function tBailFloor(s: Site) { return sDwelling(s) || s.kind === "tower" || tWalkway(s); }
/* Ladders and trestles let people through but hold water in. Only
   count a pocket resting on the boards, bounded on both sides. A
   lake under a bridge, or one overtopping the walk, stays a lake. */
function tWalkwayWater(g: Game, s: Site, raw: boolean) {
  var floor = tFloor(g, s), left = -1, out = [];
  function upright(x: number, y: number) {
    var c = pCell(g, x, y);
    return c === MAT.LADDER || c === MAT.TRESTLE || c === MAT.DOOR;
  }
  for (var x = (s.xa ?? s.x0) - 1; x <= (s.xb ?? s.x1) + 1; x++) {
    if (!upright(x, floor - 1)) {
      var board = pCell(g, x, floor);
      if ((board !== MAT.PLANK && board !== MAT.BRICK) ||
          (left >= 0 && pCell(g, x, floor - 1) === MAT.WATER && tHouseAt(g, x, floor - 1))) left = -1;
      continue;
    }
    if (left >= 0 && x > left + 1) {
      var top = floor;
      while (top > 0 && upright(left, top - 1) && upright(x, top - 1)) top--;
      var pocket = [];
      for (var col = left + 1; col < x; col++) {
        for (var y = floor - 1; y >= top && pCell(g, col, y) === MAT.WATER; y--)
          if (raw || !tNo(g, col, true)) pocket.push(y * g.gw + col);
        if (y < top && pCell(g, col, y) === MAT.WATER) { pocket = []; break; }
      }
      if (pocket.length && !tOwned(g, pocket)) out.push(...pocket);
    }
    left = x;
  }
  return out.length ? out : null;
}
/* A lake come up over a bridge of theirs: the water standing over its deck, down to the boards, if a bucket brigade
   could ever see the end of it. Lowering it anywhere lowers it over the boards, so all of it is bailed, from whichever
   bank is handy. Not a pond's water, which is meant to be there, and not a sea. */
var TD_DROWN = 1500;
interface Site { drownNews?: number; drownT?: number; }
function tDrownedWater(g: Game, s: Site, raw: boolean) {
  if (s.kind !== "bridge" || !s.done) return null;
  var F = s.y0, wet = 0, gw = g.gw, st = [], out = [], seen = new Set<number>();
  /* (a film on the boards is waded through, and dries: drowned is two rows deep) */
  for (var x = s.x0; x <= s.x1; x++) if (pCell(g, x, F - 1) === MAT.WATER) { if (pCell(g, x, F - 2) === MAT.WATER) wet++; st.push((F - 1) * gw + x); }
  if (wet * 2 < s.x1 - s.x0 + 1) return null;
  while (st.length) {
    var j = st.pop();
    if (seen.has(j) || g.m[j] !== MAT.WATER || ((j / gw) | 0) >= F) continue;
    seen.add(j);
    if (seen.size > TD_DROWN) return null;
    if (raw || !tNo(g, j % gw, true)) out.push(j);
    var cx = j % gw;
    if (cx > 0) st.push(j - 1);
    if (cx < gw - 1) st.push(j + 1);
    if (j >= gw) st.push(j - gw);
    st.push(j + gw);
  }
  return out.length && !tOwned(g, out) ? out : null;
}
/* is the water at cell j part of the same body as cells (looked for up to max cells of it) */
function tSameWater(g: Game, j: number, cells: number[], max: number) {
  var mine = new Set(cells), seen = new Set<number>(), st = [j], gw = g.gw;
  while (st.length && seen.size < max) {
    var q = st.pop();
    if (seen.has(q) || q < 0 || q >= g.m.length || g.m[q] !== MAT.WATER) continue;
    if (mine.has(q)) return true;
    seen.add(q);
    st.push(q - 1, q + 1, q - gw, q + gw);
  }
  return false;
}
/* A flat's box also takes in its ladder all the way to the ground.
   A house's box can extend under its floor. Only the room is theirs to bail. */
function tRoom(s: Site) {
  if (s.kind === "tower") return { left: s.x0 + 1, right: s.x0 + 5, top: s.T + 1, bottom: s.F - 1 };
  if (!sDwelling(s)) return null;
  var hut = s.hut && !s.dug;   /* the old huts have a recess behind each door */
  return { left: hut ? s.x0 + 1 : s.ix0, right: hut ? s.x1 - 1 : s.ix1, top: s.iy0, bottom: s.F - 1 };
}
function tHouseAt(g: Game, x: number, y: number) {
  for (var s of g.sites) {
    if (!s.done || x < s.x0 || x > s.x1 || y < s.y0 || y > s.y1) continue;
    var room = tRoom(s);
    if (room && x >= room.left && x <= room.right && y >= room.top && y <= room.bottom) return s;
  }
  return null;
}
/* A flood can look deep enough to be a pond when picking a place to pour. */
function tFloodAt(g: Game, x: number, y: number) {
  if (tHouseAt(g, x, y)) return true;
  for (var s of g.sites) {
    if (!s.done || !tWalkway(s) || x < s.x0 || x > s.x1 || y >= tFloor(g, s)) continue;
    if (tWalkwayWater(g, s, true)?.includes(y * g.gw + x)) return true;
  }
  return false;
}
/* All the fresh water on a floor, however deep. An outside pool can
   refill the room only if the wall between them is breached. */
function tHousePuddle(g: Game, s: Site, raw?: boolean) {
  if (tWalkway(s)) return tWalkwayWater(g, s, raw) || tDrownedWater(g, s, raw);
  var room = tRoom(s), out = [];
  if (!room) return null;
  var outside = (x: number) => x < room.left - 1 || x > room.right + 1;
  for (var y = room.top; y <= room.bottom; y++) for (var x = room.left; x <= room.right; x++) {
    var j = y * g.gw + x;
    if (g.m[j] !== MAT.WATER) continue;
    if (x === room.left || x === room.right) {
      var dir = x === room.left ? -1 : 1;
      if (pCell(g, x + dir, y) === MAT.WATER && tBodySize(g, x + 2 * dir, y, outside, TD_LAKE) >= TD_LAKE) return null;
    }
    if (raw || !tNo(g, x, true)) out.push(j);
  }
  return out.length ? out : null;
}
/* the puddle a bailing job is after, as it is now: it runs about, gets smaller, and a thin one on a floor breaks up and
   sloshes from wall to wall. so: the water on the floor of the house it is in (k.of), or every bit of puddle (not pond)
   on the deck or the stair it is in the way of, or else within a few cells of where it was last seen (k.src, k.at).
   not the columns they have lately found they cannot get at. its cells, or null once there is none */
function tPuddleNear(g: Game, k) {
  var s = k.of && bSite(g, k.of), x0, x1, y0, y1, x, y, j, c, seen, out = [];
  if (s && tBailFloor(s)) return tHousePuddle(g, s);
  seen = T_NEAR = tMarks(g, T_NEAR);
  if (s) { x0 = s.x0; x1 = s.x1; y0 = s.y0; y1 = s.y1; }
  else { x0 = Math.min(k.src.x, k.at.x) - 6; x1 = Math.max(k.src.x, k.at.x) + 6; y0 = Math.min(k.src.y, k.at.y) - 6; y1 = Math.max(k.src.y, k.at.y) + 6; }
  x0 = Math.max(0, x0); x1 = Math.min(g.gw - 1, x1); y0 = Math.max(0, y0); y1 = Math.min(g.gh - 1, y1);
  for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++) {
    j = y * g.gw + x;
    if (g.m[j] !== MAT.WATER || seen.a[j] === seen.v || tNo(g, x, true)) continue;
    c = tPuddleOf(g, x, y, seen, null, (k.size || 0) > TD_PUDDLE ? TD_LAKE : TD_PUDDLE);
    /* (only the bits of it inside: a puddle on the floor that runs out under the door is half outside, and that half
       is nobody's floor) */
    /* (a puddle a job is already at is its puddle, sloshing over the edge of a field's ground or not) */
    if (c) for (var q = 0; q < c.length; q++) { var qx = c[q] % g.gw, qy = (c[q] / g.gw) | 0; if (qx >= x0 && qx <= x1 && qy >= y0 && qy <= y1) out.push(c[q]); }
  }
  return out.length ? out : null;
}
/* the bit of it nearest (x, y), on the top of the water: the cell to go to */
function tTop(g: Game, cells, x: number, y?: number) {
  var best = null, bd = 1e9, k, cx, cy, d;
  for (k = 0; k < cells.length; k++) {
    cx = cells[k] % g.gw; cy = (cells[k] / g.gw) | 0;
    if (!AIRY[pCell(g, cx, cy - 1)]) continue;
    d = Math.abs(cx - x) + Math.abs(cy - (y == null ? cy : y)) * 2;
    if (d < bd) { bd = d; best = { x: cx, y: cy }; }
  }
  return best || { x: cells[0] % g.gw, y: (cells[0] / g.gw) | 0 };
}
/* the site, not one with water of its own, whose box (or a cell round it) one of these cells is in: the puddle is in its way */
function tAnyHouseAt(g: Game, cells) {
  var gw = g.gw, len = cells.length;
  if (!len) return false;
  var minX = 1e9, maxX = -1, minY = 1e9, maxY = -1, k, x, y;
  for (k = 0; k < len; k++) {
    x = cells[k] % gw; y = (cells[k] / gw) | 0;
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  var sites = g.sites, rooms = null, q, s;
  for (q = 0; q < sites.length; q++) {
    s = sites[q];
    if (!s.done || maxX < s.x0 || minX > s.x1 || maxY < s.y0 || minY > s.y1) continue;
    var room = tRoom(s);
    if (room && maxX >= room.left && minX <= room.right && maxY >= room.top && minY <= room.bottom) {
      if (!rooms) rooms = [room]; else rooms.push(room);
    }
  }
  if (!rooms) return false;
  for (k = 0; k < len; k++) {
    x = cells[k] % gw; y = (cells[k] / gw) | 0;
    for (q = 0; q < rooms.length; q++) {
      var r = rooms[q];
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return true;
    }
  }
  return false;
}
function tInTheWay(g: Game, cells) {
  var gw = g.gw, len = cells.length;
  if (!len) return null;
  var minX = 1e9, maxX = -1, minY = 1e9, maxY = -1, k, x, y;
  for (k = 0; k < len; k++) {
    x = cells[k] % gw; y = (cells[k] / gw) | 0;
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  var sites = g.sites, hit: Site[] = null, q, s;
  for (q = 0; q < sites.length; q++) {
    s = sites[q];
    if (maxX < s.x0 - 1 || minX > s.x1 + 1 || maxY < s.y0 - 1 || minY > s.y1 + 1) continue;
    if (!tOwnWater(s)) { if (!hit) hit = [s]; else hit.push(s); }
  }
  if (!hit) return null;
  for (k = 0; k < len; k++) {
    x = cells[k] % gw; y = (cells[k] / gw) | 0;
    for (q = 0; q < hit.length; q++) {
      s = hit[q];
      if (x < s.x0 - 1 || x > s.x1 + 1 || y < s.y0 - 1 || y > s.y1 + 1) continue;
      /* Water beside or under the boards is not in the way of the walk. */
      if (!(tWalkway(s) && y >= tFloor(g, s))) return s;
    }
  }
  return null;
}
/* is any of these cells in (or by) a site whose puddles are its own business */
function tOwned(g: Game, cells) {
  var gw = g.gw, len = cells.length;
  if (!len) return false;
  var minX = 1e9, maxX = -1, minY = 1e9, maxY = -1, k, x, y;
  for (k = 0; k < len; k++) {
    x = cells[k] % gw; y = (cells[k] / gw) | 0;
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  var sites = g.sites, q, s, hit: Site[] = null, crypts: Site[] = null;
  for (q = 0; q < sites.length; q++) {
    s = sites[q];
    if (s.kind === "cathedral" && maxX >= s.x0 + 2 && minX <= s.x0 + 14 && maxY > s.F && minY < s.F + 10) {
      if (!crypts) crypts = [s]; else crypts.push(s);
    }
    if (maxX < s.x0 - 2 || minX > s.x1 + 2 || maxY < s.y0 - 3 || minY > s.y1 + 2) continue;
    if (tOwnWater(s)) { if (!hit) hit = [s]; else hit.push(s); }
  }
  if (!hit && !crypts) return false;
  for (k = 0; k < len; k++) {
    x = cells[k] % gw; y = (cells[k] / gw) | 0;
    if (crypts) for (q = 0; q < crypts.length; q++) {
      s = crypts[q];
      if (x >= s.x0 + 2 && x <= s.x0 + 14 && y > s.F && y < s.F + 10) return true;
    }
    if (hit) for (q = 0; q < hit.length; q++) {
      s = hit[q];
      if (x >= s.x0 - 2 && x <= s.x1 + 2 && y >= s.y0 - 3 && y <= s.y1 + 2) return true;
    }
  }
  return false;
}

interface Site { rainCaught?: boolean; }
function tDrainCatch(g: Game, s: Site) {
  for (var x = s.x0 + 1; x < s.x1; x++) {
    var j = s.y0 * g.gw + x;
    if (g.m[j] !== MAT.GRATE || !g.aux[j]) continue;
    s.rainCaught = true;
    feed(g, "the first water through the slats! there's a bucketful in the making underfoot", "#a8d8ed", "catch" + s.id, s);
    return;
  }
}

function tDrainReadout(g: Game, s: Site) {
  var stored = 0, iced = false, open = 0;
  for (var x = s.x0 + 1; x < s.x1; x++) {
    var above = pCell(g, x, s.y0 - 1), below = pCell(g, x, s.y0 + 1);
    if (pCell(g, x, s.y0) === MAT.GRATE && (above === MAT.EMPTY || WET[above]) && below === MAT.EMPTY) open++;
    if (above === MAT.ICE || below === MAT.ICE) iced = true;
    for (var y = s.y0 + 1; y < s.y1; y++) if (WET[pCell(g, x, y)]) stored++;
  }
  var capacity = (s.x1 - s.x0 - 1) * (s.y1 - s.y0 - 1);
  var level = stored + "/" + capacity;
  for (var e of s.plan) {
    if (e.v === MAT.EMPTY || (!AIRY[g.m[e.i]] && !LIQUID[g.m[e.i]])) continue;
    if (e.v === MAT.GRATE) return level + " MISSING SLAT";
    return level + (e.off > g.tick ? " OUTLET OPEN" : " LINING OPEN");
  }
  return level + (stored === capacity ? " FULL" : open ? " STORED" : iced ? " ICED OVER" : " BLOCKED");
}
/* how many are bailing the floor of house s (a job gone on far too long holds nothing up), and how many a floor with
   cells of water on it is worth: one bucket to a puddle, two to a flood */
function tBailers(g: Game, s: Site) {
  for (var k = 0, n = 0; k < g.peasants.length; k++) { var t = g.peasants[k].task; if (t && t.kind === "bucket" && t.src && t.of === s.id && !(t.t0 != null && g.tick - t.t0 > TD_LONG)) n++; }
  return n;
}
function tBailCrew(cells) { return cells.length > TD_FLOOD ? 2 : 1; }
/* somebody already at it: the puddles in house of, or a puddle near x, y. one bucket to a puddle */
function tBailing(g: Game, x: number, y: number, of: Site) {
  for (var k = 0; k < g.peasants.length; k++) {
    var t = g.peasants[k].task;
    if (!t || t.kind !== "bucket" || !t.src) continue;
    if (t.t0 != null && g.tick - t.t0 > TD_LONG) continue;   /* (a job gone on far too long, somebody swimming the lake, say, holds nothing up) */
    if ((of && t.of === of.id) || (Math.abs(t.src.x - x) < 12 && Math.abs(t.src.y - y) < 10) || (Math.abs(t.at.x - x) < 12 && Math.abs(t.at.y - y) < 10)) return true;
  }
  return false;
}
/* where a puddle is to go: a pond short of water, a field that is thirsty, and otherwise (if it is in somebody's way)
   back in the nearest real water. {pond | field, dump, into} or null. there has to be real water to tip it in, whatever
   it is for: the pond fills up, or the wheat has drunk enough, before the puddle is gone, and a bucket with nowhere to
   go is poured out where they stand, which is how a puddle gets carried round and round a house for ever */
function tBailDest(g: Game, cells, of) {
  var top = tTop(g, cells, cells[0] % g.gw), indoor = of && tHouseAt(g, top.x, top.y) === of;
  /* The ladder landing is the outlet upstairs (sGardyloo). A flat
     does not need a second destination down in the valley. */
  if (indoor && of.kind === "storey") return { dump: { x: sDoorX(of) + 6 * of.d, y: of.fy }, into: "the yard" };
  var x0 = 1e9, x1 = -1e9, k, s, best = null, bd = 1e9, d;
  for (k = 0; k < cells.length; k++) { x0 = Math.min(x0, cells[k] % g.gw); x1 = Math.max(x1, cells[k] % g.gw); }
  /* (not back into itself) */
  /* (not miles: a puddle is not worth carrying across the valley, to water or to a pond or a field. one on a floor that
     has nothing near goes out of the door instead) */
  var dump: { x: number; y: number; bush?: boolean } = iFindWater(g, { x: top.x, y: top.y - 1 }, TD_CARRY, null, true, [{ x0: x0 - 3, x1: x1 + 3 }], true);
  for (k = 0; k < g.sites.length; k++) {
    s = g.sites[k];
    d = Math.abs(s.cx - top.x);
    if (s.kind === "pond" && d <= TD_FAR && d < bd && !(s.bailDestNo > g.tick) && iPondThirst(g, s)) { bd = d; best = { pond: s.id }; }
  }
  if (!best) for (k = 0; k < g.sites.length; k++) {
    s = g.sites[k];
    d = Math.abs(s.cx - top.x);
    if (s.kind === "farm" && s.done && d <= TD_FAR && d < bd && !(s.bailDestNo > g.tick) && !iCrew(g, "bucket", s.id) && iThirsty(g, s)) { bd = d; best = { field: s.id }; }
  }
  /* (a pond still being filled is somewhere to tip it however full it gets: a bucket over the top of a full pond only
     wets the bank) */
  var pd = best && best.pond && bSite(g, best.pond);
  /* (and real water: not another puddle, pool-shaped as it may be, which would only be bailed out in its turn. and not
     water higher up the slope than the puddle, close by, that it would only overflow back down into) */
  if (dump && (tPuddleOf(g, dump.x, dump.y + 1) || tFloodAt(g, dump.x, dump.y + 1))) dump = null;
  /* (nor the lake over a drowned bridge, round the far side of it) */
  if (dump && of && of.kind === "bridge" && tSameWater(g, (dump.y + 1) * g.gw + dump.x, cells, TD_DROWN * 3)) dump = null;
  if (dump && dump.y + 1 < top.y && Math.abs(dump.x - top.x) < 24) dump = null;
  /* (nor the pool on the doorstep of the house it came out of: that is where it runs back in from) */
  if (dump && of && tRoom(of) && dump.x >= of.x0 - 6 && dump.x <= of.x1 + 6) dump = null;
  if (!dump && pd) dump = { x: pd.px0 + (I_POND_W >> 1), y: pd.L - 1 };
  /* (a pond or a field that wants it, but much further off than water it could just as well go in: the water, then) */
  var bx = best && (best.pond ? bSite(g, best.pond) : best.field ? bSite(g, best.field) : null);
  if (bx && dump && Math.abs(bx.cx - top.x) > Math.abs(dump.x - top.x) + 30) best = null;
  var into = dump && bSiteAround(g, dump.x, dump.y + 1, "pond", 1) ? "the pond" : "the water";
  if (dump) dump = { x: dump.x, y: dump.y + 1 };
  /* (on somebody's floor, and no water near enough to tip it in: out of the door with it, over the nearest bush, which
     can do with a drink. or, with no bush about, on the ground well away from the houses, where it is in nobody's way) */
  if (!dump && of) {
    var trapped = indoor || (tWalkway(of) && tWalkwayWater(g, of, true)?.includes(cells[0]));
    dump = tOutside(g, of, null, trapped);
    if (dump) into = dump.bush ? "the bushes" : "the yard";
  }
  /* (a puddle in nobody's way, and nobody who wants it: it is let be. one in the way goes wherever there is) */
  if (!dump || (!best && !of)) return null;
  best = best || {};
  best.dump = dump;
  best.into = into;
  return best;
}
/* A pocket on a walk already has uprights on both sides (tWalkwayWater).
   For a room, check that its doors still keep runoff out. */
function tHoldsWater(g: Game, s: Site) {
  if (tWalkway(s)) return true;
  var doors = tDoors(g, s);
  return doors.length > 0 && doors.every(d => {
    for (var y = d.top; y <= d.bot; y++) if (pCell(g, d.x, y) !== MAT.DOOR) return false;
    return true;
  });
}
/* somewhere outside site s to pour a puddle out of it: the top of the nearest bush (or flower, or sapling) with the sky
   over it, nobody's, not in or by anybody's site; or else open ground well away from all of them. {x, y, bush} or null */
function tOutside(g: Game, s: Site, bad?: number[], trapped = false): { x: number; y: number; bush: boolean } {
  var sealed = trapped && tHoldsWater(g, s);
  /* (worked out once in a while, not every time anybody looks: it is a long look) */
  var key = (sealed ? "sealed" : "") + (bad || []).join(",");
  if (s.pourC && s.pourC.key === key && g.tick - s.pourC.t < TD_POUR_KEEP) return s.pourC.at;
  var d, sd, x, y, c, G, sc, fy = Math.floor(s.y1), floor = tFloor(g, s), cand = [], bushes = 0;
  /* (no higher than the floor, and not right at the door: water runs downhill, and in at the door if that is downhill.
     unless there is a rise in the ground between there and the house that it would have to run back up over. the water
     poured out there last time, lying in a pool, is somewhere to pour the next lot too, while it is lower) */
  var rise = {}, r, q, Gq;
  for (sd = -1; sd <= 1; sd += 2) for (r = 1e9, d = 1; d <= 60; d++) {
    q = Math.floor(sd < 0 ? s.x0 - d : s.x1 + d);
    rise[q] = r;
    if ((Gq = tPourAt(g, q, fy)) >= 0 && !LIQUID[pCell(g, q, Gq)]) r = Math.min(r, Gq);
  }
  for (d = 8; d <= 60; d++) for (sd = -1; sd <= 1; sd += 2) {
    x = Math.floor(sd < 0 ? s.x0 - d : s.x1 + d);
    if (x < 6 || x > g.gw - 7 || tBad(bad, x) || tNo(g, x, true)) continue;
    G = tPourAt(g, x, fy);
    if (G < 0) continue;
    var wet = LIQUID[pCell(g, x, G)], low = G >= floor + (wet ? 1 : 0) || rise[x] < G - 2;
    if (!low && !sealed) continue;
    /* (the lowest ground about, not just the nearest: a dip just out of the door fills up to the door, and in it comes.
       a bit further to carry it is worth it for a good drop) */
    sc = (G - floor) * 3 - d * 0.25;
    /* (a bush close by, and it gets a drink: further off than that, the ground out of the door will do) */
    if (low && d <= 20 && bushes < 3) for (y = Math.max(1, fy - 30); y < Math.min(g.gh - 1, fy + 12); y++) {
      c = pCell(g, x, y);
      if (AIRY[c]) continue;
      if ((c === MAT.PLANT || c === MAT.FLOWER || c === MAT.SAPLING) && !bMarked(g, x, y) && !bSiteAround(g, x, y, null, 3)) { cand.push({ x: x, y: y, bush: true, r: 0, sc: -d }); bushes++; }
      break;
    }
    /* (well away from everybody's site; or, a house in among the others, just outside them all; and failing that, any
       bit of ground lower than the floor that is not right up against somebody's site, nor hot: not into the furnace,
       say, or the mouth of the mine) */
    var rank = tPourOk(g, x, G, 6) ? 1 : tPourOk(g, x, G, 2) ? 2 : G > floor && tPourOk(g, x, G, 1) ? 3 : -1;
    /* (and room there for a floor's worth of water, below the floor, or below the rise in between: a little hollow by
       the door fills up, and the pool is on the doorstep, in the way of the next one in) */
    if (low && rank > 0 && tPourRoom(g, x, G - 1, Math.min(floor, rise[x]), TD_POUR_ROOM) >= TD_POUR_ROOM)
      cand.push({ x, y: G - 1, bush: false, r: rank, sc });
    /* A flat bank has no space below floor level either. As a last
       resort, carry trapped water well away from every building. */
    else if (sealed && rank === 1 && d >= 12 && !wet)
      cand.push({ x, y: G - 1, bush: false, r: 4, sc: G - d * 0.25 });
  }
  cand.sort(function (a, b) { return a.r - b.r || b.sc - a.sc; });
  var target = cand.length && tReachablePour(g, s, cand);
  var at = target ? { x: target.x, y: target.y, bush: target.bush } : null;
  s.pourC = { key: key, t: g.tick, at: at };
  return at;
}
/* how much water would lie about (x, y) and stay below row lim (the floor, or the top of a rise): the air and water
   that way down from it, counted up to max */
function tPourRoom(g: Game, x: number, y: number, lim: number, max: number) {
  var st = [y * g.gw + x], seen = {}, n = 0, j, cx, cy, c;
  while (st.length && n < max) {
    j = st.pop();
    if (seen[j]) continue;
    seen[j] = 1;
    cx = j % g.gw; cy = (j / g.gw) | 0;
    c = g.m[j];
    if (cy <= lim || cx < 1 || cx >= g.gw - 1 || cy >= g.gh - 1 || !(AIRY[c] || LIQUID[c] || P_LEAF[c])) continue;
    n++;
    st.push(j - 1, j + 1, j + g.gw, j - g.gw);
  }
  return n;
}
/* Try all the banks from each place a bailer can reach. A row of good
   hollows behind a wall mustn't use up the search. Stop as soon as the
   first choice is in range, otherwise keep the best clear throw seen. */
function tReachablePour(g: Game, s: Site, cand) {
  var fy = tFloor(g, s) - 1, left = -1, right = -1, best = cand.length;
  /* A head-deep flood can separate the two doorways or ends of a walk.
     Check from the other end too if the first search couldn't reach it. */
  for (var x = s.x0; x <= s.x1; x++) {
    if (navStand(g, x, fy) !== 1 || pWater(g, x, fy - 7)) continue;
    if (left < 0) left = x;
    right = x;
  }
  if (left < 0) return cand[0];   /* (nowhere to stand on that floor just now, to look from: it will have to do) */
  var reachedRight = false;
  function look(X: number, Y: number) {
    if (X === right && Y === fy) reachedRight = true;
    for (var k = 0; k < best; k++) {
      if (iThrowFrom(g, X, Y, cand[k]) && iClearArc(g, X, Y, cand[k], true)) best = k;
    }
    return best === 0;
  }
  navFind(g, left, fy, look, cand[0].x, cand[0].y, NAV_CAP, true);
  if (best && !reachedRight) navFind(g, right, fy, look, cand[0].x, cand[0].y, NAV_CAP, true);
  return cand[best];
}
/* the row of the first thing a bucket thrown down column x (about row fy) lands on: the ground, or water lying on it
   (not anything hot, and not anything anybody built). -1 if nothing like that */
function tPourAt(g: Game, x: number, fy: number) {
  for (var y = Math.max(1, fy - 23); y <= fy + 14 && y < g.gh; y++) {
    var c = pCell(g, x, y);
    if (AIRY[c] || P_LEAF[c]) continue;
    return HOT[c] || bMarked(g, x, y) || (!LIQUID[c] && !pBody(g, x, y)) ? -1 : y;
  }
  return -1;
}
/* somewhere to pour water out at, at (x, G): nobody's site within pad, the sky over it, nothing hot or built about it
   (wet is no matter: that is what water is) */
function tPourOk(g: Game, x: number, G, pad: number) {
  if (!AIRY[pCell(g, x, G - 1)] || bSiteAround(g, x, G, null, pad)) return false;
  for (var y = G - 3; y <= G + 1; y++) for (var xx = x - 2; xx <= x + 2; xx++) {
    var c = pCell(g, xx, y);
    if (HOT[c] || bMarked(g, xx, y) || c === MAT.DRAIN) return false;
  }
  return true;
}
/* the row of house s's floor: the row under the foot of its doors (or the bottom of its box) */
function tFloor(g: Game, s: Site) {
  if (tWalkway(s)) return s.P ?? s.y0;
  var ds = tDoors(g, s), f = -1;
  for (var k = 0; k < ds.length; k++) f = Math.max(f, ds[k].bot + 1);
  return f >= 0 ? f : Math.floor(s.y1);
}
/* No safe outlet or no way to it. Leave the floor a while and try again. */
function tNowhere(g: Game, s: Site) {
  if (!s || !tBailFloor(s)) return;
  /* (a while: it may only be the flood sloshing about, or a pool outside that has not run off yet. the news, once) */
  s.bailRest = g.tick + TD_NO;
  if (g.tick - (s.nowhereT ?? -1e9) > TD_LETBE) feed(g, "no safe place to empty a bucket from " + bLabel(s) + ". they'll try again later", "#c8d0dc", "bail" + s.id);
  s.nowhereT = g.tick;
}
/* is column x within a few of any in bad (places they could not throw at from anywhere) */
function tBad(bad: number[], x: number) { for (var k = 0; bad && k < bad.length; k++) if (Math.abs(bad[k] - x) < 6) return true; return false; }
/* a bailer stuck with a full bucket, nowhere to throw it at tgt from: somewhere else outside the house it came out of
   (or out of the way of whatever it was in), a couple of times, before it goes down where they stand. true if so */
function tRetarget(g: Game, k: Task, tgt) {
  var s = k.of && bSite(g, k.of), o;
  (k.bad = k.bad || []).push(tgt.x);
  tNoGo(g, tgt.x, true);   /* (and nobody else is sent there with a bucket a while, either) */
  if (!s || k.bad.length > 3 || !(o = tOutside(g, s, k.bad, tBailFloor(s)))) return false;
  k.dump = o; k.into = o.bush ? "the bushes" : "the yard"; k.pond = k.field = 0;
  k.last = null; k.aim = 0; k.best = null; k.since = 0;
  return true;
}
/* where the bucket is going, in words */
function tInto(g: Game, k: Task) { return k.pond ? "the pond" : k.field ? "the wheat" : (k.into || "the water"); }
/* the job pointed somewhere else: the puddle, as it is, sent where it is wanted now. (pond and field are the bucket job's
   own: a bailer counts in the crew of the pond or the field it is carrying to, iCrew, so nobody piles on) */
function tAim(k: Task, d) {
  k.pond = d.pond; k.field = d.field; k.dump = d.dump; k.into = d.into;
}
/* a puddle in the village that would be better off somewhere else, and off with a bucket to move it */
function tGoBail(g: Game, p: Peasant) {
  if (g.tick < (g.bailT || 0)) return false;
  g.bailT = g.tick + TD_BAIL_GAP;
  /* (the whole village, top to bottom, looked over once in a while: not just what is in front of them. a puddle on the
     floor of the house below is still a puddle) */
  var seen = T_SEEN = tMarks(g, T_SEEN), sa = seen.a, sv = seen.v, cand = [], gw = g.gw, x, y, j, c, k;
  var wet = tWetCols(g);
  /* Look at floors first, before an outdoor puddle search can mark
     water through a wall. A room full to the ceiling has no exposed surface. */
  for (var hs of g.sites) {
    if (!hs.done || !tBailFloor(hs) || Math.abs(hs.cx - p.x) > TD_LOOK) continue;
    if (wet) {
      var hasWet = false, wx0 = Math.max(0, hs.x0 - 1), wx1 = Math.min(gw - 1, hs.x1 + 1);
      for (var wx = wx0; wx <= wx1; wx++) if (wet[wx]) { hasWet = true; break; }
      if (!hasWet) continue;
    }
    var hw = tHousePuddle(g, hs);
    if (!hw) continue;
    for (var cell of hw) sa[cell] = sv;
    var drown = hs.kind === "bridge" && !tWalkwayWater(g, hs, false);
    if (hw.length < TD_PUDDLE_MIN || tBailers(g, hs) >= (drown ? 3 : tBailCrew(hw)) || hs.bailRest > g.tick || tShut(g, hs)) continue;
    var at = hw.find(i => g.T[i] < 60 && !pAvoid(g, p, i % gw));
    if (at != null) cand.push({ d: Math.abs(at % gw - p.x) + Math.abs(((at / gw) | 0) - p.y), cells: hw, of: hs, floor: true, drown });
  }
  /* (a column with no water in it at all is passed over: the look down it would find nothing, and nothing in here
     moves a cell. the same columns, in the same order, the same cells looked at in each) */
  if (!T_VIL || T_VIL.length !== gw) T_VIL = new Uint8Array(gw);
  T_VIL.fill(0);
  for (var vk = 0; vk < g.sites.length; vk++) {
    var vs = g.sites[vk];
    if (vs.kind === "house" || vs.kind === "farm") {
      var vx0 = Math.max(0, Math.ceil(vs.cx - TD_VILLAGE)), vx1 = Math.min(gw - 1, Math.floor(vs.cx + TD_VILLAGE));
      for (var vx = vx0; vx <= vx1; vx++) T_VIL[vx] = 1;
    }
  }
  for (x = 1; x < gw - 1; x++) {
    if ((wet && !wet[x]) || !T_VIL[x] || tNo(g, x, true) || pAvoid(g, p, x)) continue;
    for (y = 1; y < g.gh; y++) {
      j = y * gw + x;
      if (g.m[j] !== MAT.WATER || sa[j] === sv || !AIRY[g.m[j - gw]] || g.T[j] >= 60) continue;
      /* (a pool more than a puddle is a pond, and let be: unless it is lying against somebody's house, at the door,
         where water poured on the roof runs off and stands. that is in the way, pond or no pond, up to a lake) */
      c = tPuddleOf(g, x, y, seen, null, TD_LAKE);
      if (!c || tOwned(g, c) || tAnyHouseAt(g, c)) continue;
      var of0 = tInTheWay(g, c);
      if (c.length > TD_PUDDLE && (!of0 || of0.kind !== "house")) continue;
      /* (a thin one on a floor is in bits, sloshing about: it is all of it in the house that counts, once. and a drop
         or two is left to dry: it is never still long enough to get a bucket under) */
      /* (on a roof, or a deck, or a stair, in its way: that puddle, by itself. a house's floor is seen to above) */
      var all = c;
      var loose = of0 && tBailFloor(of0);
      if (all.length < TD_PUDDLE_MIN || tBailing(g, x, y, loose ? null : of0) || (of0 && of0.bailRest > g.tick)) continue;
      cand.push({ d: Math.abs(x - p.x) + Math.abs(y - p.y), cells: all, of: of0, loose: loose });
    }
  }
  /* (a flood indoors first, then the nearest that has somewhere to go. and not the far
     side of the valley: a puddle is for whoever is about, not for somebody across the lake) */
  function flood(c) { return c.floor && c.cells.length > TD_FLOOD ? 1 : 0; }
  cand.sort(function (a, b) { return flood(b) - flood(a) || a.d - b.d; });
  var found = null, of = null, dest = null, c0 = null;
  for (k = 0; k < cand.length && k < 6 && !dest; k++) {
    /* (a flooded floor, though, is anybody's business, from wherever they are, if there is a way there on foot) */
    if (cand[k].d > TD_CARRY + 20) {
      var ft = cand[k].floor && cand[k].d <= TD_LOOK && tTop(g, cand[k].cells, Math.floor(p.x));
      if (!ft || !tCanGet(g, p, ft.x, ft.y, 5)) continue;
    }
    c0 = cand[k]; found = c0.cells; of = c0.of;
    if (RAIN_WORKS && g.know.bucket && g.know.dig && (!of || c0.loose) && tPlanDrain(g, p, found)) return true;
    dest = tBailDest(g, found, of);
    if (!dest && c0.floor) tNowhere(g, of);
  }
  if (!dest) return false;
  tStartBail(g, p, found, c0.loose ? null : of, dest);
  if (c0.drown) {
    p.task.drown = true;
    if (g.tick - (of.drownT ?? -1e9) > TD_LETBE) feed(g, p.name + " is bailing the lake down off " + bLabel(of) + ", a bucket at a time", "#9ad0ff", "drown" + of.id);
    of.drownT = g.tick;
  }
  return true;
}

/* A small puddle by a door earns a covered sump. The cover goes down first so
   the lane remains walkable while a worker lines and scoops the pocket below. */
function tDrainEarth(c: number) { return c === MAT.SAND || c === MAT.TURF || c === MAT.ASH; }

function tDrainClaimed(g: Game, x: number, top: number, own?: Site) {
  for (var s of g.sites) {
    if (s === own) continue;
    if (s.kind === "rain drain" && Math.abs(s.cx - x) < 24 && Math.abs(s.y0 - top) < 12) return true;
    if (bOverlaps(s, x - 3, top - 2, x + 3, top + 5)) return true;
  }
  return false;
}

function tDrainPlot(g: Game, x: number, top: number, field?: Site) {
  if (x < 7 || x >= g.gw - 7 || top < 10 || top + 5 >= g.gh || tDrainClaimed(g, x, top)) return false;
  if (!field && !g.sites.some(s => s.kind === "house" && x >= s.x0 - 24 && x <= s.x1 + 24 && Math.abs(s.y1 - top) <= 10)) return false;
  if (navLethalNear(g, x, top - 1, 4)) return false;
  for (var col = x - 2; col <= x + 2; col++) {
    /* A surface pool, with room above it, on an unclaimed bed of earth. */
    var above = pCell(g, col, top - 1);
    if ((above !== MAT.EMPTY && above !== MAT.WATER) || !pSolid(g, col, top + 5)) return false;
    for (var row = top; row <= top + 4; row++) {
      var j = row * g.gw + col;
      if (!tDrainEarth(g.m[j]) || bMarked(g, col, row) || g.T[j] >= 60) return false;
    }
  }
  return true;
}

/* Somewhere dry and reachable to work from, even before the slats go in. */
function tDrainBank(g: Game, p: Peasant, x: number, top: number) {
  var here = navHere(g, p);
  if (!here) return false;
  var onBank = (X: number, Y: number) => Math.abs(X - x) >= 3 && Math.abs(X - x) <= 5 && Math.abs(Y - top + 1) <= 1 &&
    !LIQUID[pCell(g, X, Y)] && navStand(g, X, Y) === 1 && iSafe(g, X, Y);
  if (onBank(here.x, here.y)) return true;
  var path = navFind(g, here.x, here.y, onBank, x, top - 1);
  return !!path && path.every(step => navStand(g, step.x, step.y) === 1);
}

function tPlanDrain(g: Game, p: Peasant, cells: number[]) {
  if (cells.length > TD_PUDDLE || bOpenCount(g) >= B_OPEN || iCount(g, "rain drain") >= 3) return false;
  for (var wet of cells) {
    var x = wet % g.gw, top = (wet / g.gw | 0) + 1;
    if (!tDrainEarth(pCell(g, x, top)) || !tDrainPlot(g, x, top) || !tDrainBank(g, p, x, top)) continue;
    return tStartDrain(g, p, x, top);
  }
  return false;
}

/* Catch runoff near a dry field before the next shower. Keep the last
   drain for the houses, and leave the timber for work already under way. */
function tPlanFieldDrain(g: Game, p: Peasant) {
  if (!RAIN_WORKS || bOpenCount(g) >= B_OPEN || iCount(g, "rain drain") >= 2 || !bHas(p, "wood")) return false;
  for (var field of g.sites) {
    if (field.kind !== "farm" || field.roof || field.terrace || field.drainAfter > g.tick ||
        Math.abs(p.x - field.cx) > 100) continue;
    var dry = irDry(g, field);
    if (dry.length < 2) continue;
    if (g.sites.some(s => (s.kind === "rain drain" || s.kind === "pond") &&
        (s.serves === field.id || Math.abs(s.cx - field.cx) < I_POND_NEAR))) continue;
    field.drainAfter = g.tick + 1200;
    if (irBank(g, p, field, dry, true)) continue;
    var wood = 0;
    for (var q of g.peasants) if (!q.dead) wood += bHas(q, "wood");
    for (var s of g.sites) if (!s.done && !s.free) wood -= Math.max(0, bNeed(g, s, "wood"));
    if (wood < 16) return false;   /* thirteen boards and three slats */
    var spots = [];
    for (var d = 4; d <= 24; d++) for (var dir of [-1, 1]) {
      var x = dir < 0 ? field.x0 - d : field.x1 + d, top = bGround(g, x, field.y1);
      if (Math.abs(top - field.y1) > 8 || !tDrainPlot(g, x, top, field)) continue;
      var west = bGround(g, x - 3, top), east = bGround(g, x + 3, top);
      if (west < 0 || east < 0 || west > top || east > top) continue;
      var clear = true;
      for (var col = x - 1; col <= x + 1 && clear; col++) for (var y = top - 1; y >= 0; y--) {
        if (!AIRY[pCell(g, col, y)]) { clear = false; break; }
      }
      if (clear) spots.push({ x, top, score: d - 8 * Math.min(3, 2 * top - west - east) });
    }
    spots.sort((a, b) => a.score - b.score);
    for (var spot of spots.slice(0, 3)) {
      if (tDrainBank(g, p, spot.x, spot.top) && mReachable(g, p, Math.floor(field.cx), field.y1 - 1))
        return tStartDrain(g, p, spot.x, spot.top, field);
    }
  }
  return false;
}

function tStartDrain(g: Game, p: Peasant, x: number, top: number, field?: Site) {
  var plan = [];
  for (var y = top; y <= top + 4; y++) for (var col = x - 2; col <= x + 2; col++) {
    var edge = col === x - 2 || col === x + 2;
    var mat = edge || y === top + 4 ? MAT.PLANK : y === top ? MAT.GRATE : MAT.EMPTY;
    var e = bE(g, col, y, mat, y === top ? 0 : mat === MAT.EMPTY ? 2 : 1, 0, mat === MAT.GRATE ? (col - x + 1) % 2 : -1);
    e.drive = mat !== MAT.EMPTY;   /* drive the lining through the loose sand */
    e.rd = 6; e.rx = 7;            /* every cell within reach from the bank */
    plan.push(e);
  }
  var s = bNew(g, "rain drain", p, plan, [x - 2, top, x + 2, top + 4]);
  if (field) s.serves = field.id;
  feed(g, p.name + (field ? " is saving the next shower for the wheat" : " marked a rain drain under the puddle by the houses"), "#9ad0ff", "plan" + s.id);
  bJoin(g, p, s);
  return true;
}

/* Someone can paint over a blueprint between the survey and the first stroke.
   Never clear a new wall, crop, log or a hotter liquid to finish a drain. */
function tDrainWorkSafe(g: Game, s: Site) {
  var x = s.x0 + 2;
  if (tDrainClaimed(g, x, s.y0, s) || navLethalNear(g, x, s.y0 - 1, 4)) return false;
  for (var col = s.x0; col <= s.x1; col++) {
    if (!pSolid(g, col, s.y1 + 1)) return false;
    /* A lake has come over the work. Nobody excavates the bed from underwater. */
    if (pCell(g, col, s.y0 - 2) === MAT.WATER && !tPuddleOf(g, col, s.y0 - 2, null, null, TD_LAKE)) return false;
  }
  for (var e of s.plan) {
    if (e.off > g.tick) continue;   /* the outlet belongs to whoever opened it */
    var c = g.m[e.i];
    if (g.T[e.i] >= 60) return false;
    if (s.repair && e.v === MAT.EMPTY && c === MAT.SALTWATER) continue;  /* safely stored under the slats */
    if (c !== e.v && c !== MAT.EMPTY && c !== MAT.WATER && !tDrainEarth(c)) return false;
  }
  return true;
}
/* which columns have fresh water anywhere in rows 1 .. gh - 1, the rows tGoBail looks down (1 if so), the valley
   looked over a row at a time, four cells to a word (a word with no water in it: none in its four columns, that
   row). null when a row is not a whole number of words (mines.ts mWords): then every column is looked down */
var T_WET = null;
var T_VIL: Uint8Array = null;
function tWetCols(g: Game) {
  var m32 = mWords(g);
  if (!m32) return null;
  var gw = g.gw, W = gw >> 2, m = g.m, w = MAT.WATER * 0x01010101, i, v, b, x, n = W * g.gh;
  if (!T_WET || T_WET.length !== gw) T_WET = new Uint8Array(gw);
  T_WET.fill(0);
  for (var row = W; row < n; row += W) {
    for (i = row, x = 0; x + 16 <= gw; i += 4, x += 16) {
      var a = m32[i], a1 = m32[i + 1], a2 = m32[i + 2], a3 = m32[i + 3];
      if ((a | a1 | a2 | a3) === 0) continue;
      v = a ^ w; if (((v - 0x01010101) & ~v & 0x80808080) !== 0) for (b = 0; b < 4; b++) if (m[(i << 2) + b] === MAT.WATER) T_WET[x + b] = 1;
      v = a1 ^ w; if (((v - 0x01010101) & ~v & 0x80808080) !== 0) for (b = 0; b < 4; b++) if (m[((i + 1) << 2) + b] === MAT.WATER) T_WET[x + 4 + b] = 1;
      v = a2 ^ w; if (((v - 0x01010101) & ~v & 0x80808080) !== 0) for (b = 0; b < 4; b++) if (m[((i + 2) << 2) + b] === MAT.WATER) T_WET[x + 8 + b] = 1;
      v = a3 ^ w; if (((v - 0x01010101) & ~v & 0x80808080) !== 0) for (b = 0; b < 4; b++) if (m[((i + 3) << 2) + b] === MAT.WATER) T_WET[x + 12 + b] = 1;
    }
    for (; x < gw; i++, x += 4) {
      v = m32[i] ^ w;
      if (((v - 0x01010101) & ~v & 0x80808080) === 0) continue;
      for (b = 0; b < 4; b++) if (m[(i << 2) + b] === MAT.WATER) T_WET[x + b] = 1;
    }
  }
  return T_WET;
}
/* off with a bucket to the puddle (cells, in site of's way, if any), to go where dest says */
function tStartBail(g: Game, p: Peasant, cells, of, dest) {
  var top = tTop(g, cells, Math.floor(p.x), Math.floor(p.y));
  p.task = { kind: "bucket", src: top, at: { x: top.x, y: top.y }, of: of ? of.id : 0, t: 0, t0: g.tick, act: 0, n: 0, size: cells.length };
  tAim(p.task, dest);
}
/* bucket empty, bailing: to the puddle, and a bucketful out of it. (iTaskBucket, while there is nothing in the bucket) */
function tBailScoop(g: Game, p: Peasant, k: Task) {
  if (k.t0 != null && g.tick - k.t0 > TD_LONG) {
    if (p.pail) { k.topUp = false; return false; }   /* (what is in the bucket is thrown first, not tipped on the floor) */
    if (!k.n) tNoGo(g, k.src.x, true);
    return tBailDone(g, p, k);
  }
  var cells = tPuddleNear(g, k);
  if (!cells) {
    k.topUp = false;
    if (!p.pail && !k.n) tNoGo(g, k.src.x, true);
    var hs1 = k.of && bSite(g, k.of), dry = !(hs1 && tBailFloor(hs1) && tHousePuddle(g, hs1, true));   /* (really dry: every column) */
    return p.pail ? false : tBailDone(g, p, k, dry);
  }
  var fx = Math.floor(p.x), fy = Math.floor(p.y), top = tTop(g, cells, fx, fy);
  k.src = top;
  /* (bucket after bucket, and it is bigger than it was: it is coming back as fast as it goes, from wherever it is
     coming from. that is let be) */
  if (!p.pail && k.n >= 3 && cells.length > (k.size || 0) + 4) { for (var q1 = 0; q1 < cells.length; q1++) tNoGo(g, cells[q1] % g.gw, true); return tBailDone(g, p, k); }
  /* (three buckets thrown, and no less of it than there was: it is running back in from wherever it is going. somewhere
     else with the next one; or, with nowhere else, it is let be a while) */
  if (!p.pail && !k.bend && (k.hist = k.hist || [])[k.hist.length - 1] !== k.n) {
    k.hist.push(k.n); (k.size3 = k.size3 || []).push(cells.length);
    var z = k.size3, back = z.length >= 4 && z[z.length - 1] >= z[z.length - 4] - 1;
    if (back) {
      k.size3 = []; k.hist = [];
      if (!(k.dump && tRetarget(g, k, k.dump))) {
        var hs2 = k.of && bSite(g, k.of);
        if (hs2) { hs2.bailRest = g.tick + TD_NO; feed(g, "the water keeps coming back into " + bLabel(hs2) + " as fast as it is bailed. they will leave it a while", "#c8d0dc", "bail" + hs2.id); }
        tNoGo(g, top.x, true); return tBailDone(g, p, k);
      }
    }
  }
  /* (it ran off, or dried up, before they got there: and that spot is let be a while, or a puddle that is three cells
     one minute and two the next would have them back and forth to it all day) */
  if (cells.length < Math.min(TD_PUDDLE_MIN, k.size || 0) && !k.n) { for (var q0 = 0; q0 < cells.length; q0++) tNoGo(g, cells[q0] % g.gw, true); return tBailDone(g, p, k); }
  /* (nowhere for it now: the pond filled, the wheat drank its fill. somewhere else, or it stays where it is) */
  if (!tBailTarget(g, k)) {
    var d = tBailDest(g, cells, k.of && bSite(g, k.of));
    if (!d) { if (p.pail) { k.topUp = false; return false; } return tBailDone(g, p, k); }
    tAim(k, d);
  }
  /* any of it in reach of a bucket from where they stand, they bend for it (and it can run about under the bucket a
     bit: a thin puddle on a floor does) */
  /* (and a puddle on a floor is bailed from in the house, not through the wall from outside it) */
  var hs = k.of && bSite(g, k.of), room = hs && tRoom(hs);
  var inReach = function (x: number, y: number) {
    /* (or from the doorway, or the step just outside it: a floor flooded too deep to stand in is bailed from the door) */
    if (room && (x < room.left || x > room.right || y < room.top || y > room.bottom) && !tAtDoor(g, hs, x, y)) return false;
    if (hs && tWalkway(hs) && !k.drown && (y !== tFloor(g, hs) - 1 || tHouseAt(g, x, y))) return false;
    for (var q = 0; q < cells.length; q++) { var cx = cells[q] % g.gw, cy = (cells[q] / g.gw) | 0; if (Math.abs(cx - x) <= 5 && cy >= y - 4 && cy <= y + 6) return true; }
    return false;
  };
  if (inReach(fx, fy) && !p.swimming && !p.climb && navStand(g, fx, fy) === 1 && iSafe(g, fx, fy)) {
    p.pose = (k.bend >> 3) & 1 ? "eatB" : "stand"; p.dir = top.x + 0.5 < p.x ? -1 : 1;
    if ((k.bend = (k.bend || 0) + 1) >= 10) {
      var got = tScoopCells(g, cells, fx, fy, I_LOAD - (p.pail ? p.pail.length : 0));
      k.bend = 0; k.best = null;
      if (got) {
        if (!p.pail) { k.n++; if (k.n === 1 && p.sayT <= 0 && Math.random() < 0.6) pSay(g, p, k.of && p.home === k.of ? "bailFloor" : k.pond ? "bail" : k.field ? "bailField" : "bailOut"); }
        p.pail = (p.pail || []).concat(got);
      }
      /* (a thin one on a floor is a cell here and a cell there: they go along it filling the bucket before they go,
         a few steps at most, not off with a drop in the bottom of it) */
      k.topUp = !!p.pail && p.pail.length < I_LOAD && cells.length > (got ? got.length : 0) && (k.ups = (k.ups || 0) + 1) <= 4;
      if (!k.topUp) k.ups = 0;
    }
    return true;
  }
  k.bend = 0;
  if (k.topUp && p.pail && (k.upT = (k.upT || 0) + 1) > 150) { k.topUp = false; k.upT = 0; return false; }
  if (iWalk(g, p, k, "bail" + (k.of || ""), top.x, top.y, function (x, y) { return navStand(g, x, y) === 1 && inReach(x, y) && iSafe(g, x, y); })) {
    if (k.topUp && p.pail) { k.topUp = false; k.since = 0; k.best = null; return false; }   /* (that will do: off with what they have) */
    /* (nobody could get at it: none of it is bailed again for a good while, or the next one in would try the same) */
    /* (a door drifted shut is why, as often as not: that is dug out first, and the floor is bailed after) */
    var hs0 = k.of && bSite(g, k.of);
    /* (stuck a long way off, on the way: that is the way, not the puddle. somebody else, from somewhere else) */
    if (Math.abs(p.x - top.x) > 20) { pGiveUp(g, p, Math.floor(p.x)); return false; }
    if (tShut(g, hs0, true)) hs0.sweptT = 0;
    /* (a floor: only the bit they were making for. the rest of it may be easy to get at, and a flood is no reason to be
       let be: a couple of those, though, and the house is: tGaveUp) */
    /* (the middle of a lake over a drowned bridge is out of reach from either bank: that column, not the lake) */
    else if (k.drown) tNoGo(g, top.x, true);
    else {
      if (hs0 && tBailFloor(hs0)) tNoGo(g, top.x, true);
      else for (var q = 0; q < cells.length; q++) tNoGo(g, cells[q] % g.gw, true);
      tGaveUp(g, hs0, "bail");
    }
    pGiveUp(g, p, top.x);
  }
  return false;
}
/* is (x, y) standing in a doorway of house s, or on the step just outside it */
function tAtDoor(g: Game, s: Site, x: number, y: number) {
  var ds = tDoors(g, s);
  for (var k = 0; k < ds.length; k++) { var at = (x - ds[k].x) * ds[k].side; if (at >= 0 && at <= 2 && y >= ds[k].top && y <= ds[k].bot + 1) return true; }
  return false;
}
/* a bucketful out of the puddle: the cells nearest the top of it, in reach, each with its heat (as iScoop) */
function tScoopCells(g: Game, cells, fx: number, fy: number, room: number) {
  var gw = g.gw, pick = [], load = [], k, j, x, y;
  for (k = 0; k < cells.length; k++) {
    j = cells[k]; x = j % gw; y = (j / gw) | 0;
    if (Math.abs(x - fx) <= 5 && y >= fy - 4 && y <= fy + 6 && g.m[j] === MAT.WATER && g.T[j] < 60) pick.push(j);
  }
  pick.sort(function (a, b) { return ((a / gw) | 0) - ((b / gw) | 0) || Math.abs(a % gw - fx) - Math.abs(b % gw - fx); });
  for (k = 0; k < pick.length && load.length < (room == null ? I_LOAD : room); k++) {
    j = pick[k];
    heatSync(g, j);
    load.push({ m: g.m[j], sh: g.sh[j], q: heatQ(g, j) });
    g.m[j] = MAT.EMPTY; g.aux[j] = 0; g.T[j] = AMBIENT; g.lat[j] = 0;
    heatAccept(g, j);
  }
  return load.length ? load : null;
}
/* bucket full, bailing: where it goes. (a pond filled up, or the wheat had enough, on the way: the nearest real water) */
function tBailTarget(g: Game, k: Task) {
  var s;
  if (k.pond && (s = bSite(g, k.pond)) && iPondThirst(g, s)) return iPondTarget(g, s);
  if (k.field && (s = bSite(g, k.field)) && iThirsty(g, s)) return iWaterTarget(g, k.field);
  return k.dump || null;
}
/* the puddle is gone: the news, the first time, and a word about it */
function tBailDone(g: Game, p: Peasant, k: Task, gone?: boolean) {
  if (k.n > 0) {
    g.bailed = (g.bailed || 0) + 1;
    var of = k.of && bSite(g, k.of);
    if (g.bailed === 1) feed(g, p.name + " bailed out a puddle and carried it to " + tInto(g, k) + (k.pond || k.field ? ". waste not" : k.into === "the bushes" ? ". they could do with a drink" : k.into === "the yard" ? ". out of everybody's way" : ". back where it belongs"), "#9ad0ff", "bail");
    /* (a big one out of somebody's house is news too, now and then) */
    else if (of && !gone && k.n >= 4 && g.tick > (g.tidyNewsT || 0)) { g.tidyNewsT = g.tick + 3000; feed(g, p.name + " bailed " + k.n + " buckets out of " + bLabel(of) + ". that will do for now", "#9ad0ff", "bail"); }
    else if (of && gone && k.n >= 2 && g.tick > (g.tidyNewsT || 0)) { g.tidyNewsT = g.tick + 3000; feed(g, p.name + (of.kind === "house" ? " bailed " + bLabel(of) + " dry. " : " bailed the puddle off " + bLabel(of) + ". ") + k.n + " buckets", "#9ad0ff", "bail"); }
    if (p.sayT <= 0 && Math.random() < 0.6) pSay(g, p, "bailDone");
    p.bored = Math.max(0, p.bored - 200);
    tTidyCheer(g);
  }
  return iDone(p, k.n > 0);
}
/* enough tidying, of both kinds, and the village notices */
function tTidyCheer(g: Game) {
  if ((g.bailed || 0) + (g.tidied || 0) >= 5 && (g.bailed || 0) >= 1 && (g.tidied || 0) >= 1) achieve(g, "tidy");
}

/* -------------------------------------------------------------------
   PILES: sand where there was level ground
   ------------------------------------------------------------------- */
/* is column x (its ground at row G) somebody's, for piles: by a site (whose ground goes up and down as it is built, and
   is its own business), where a mine's spoil has gone (tSpoiled), or the village's heap itself */
function tGroundBusy(g: Game, x: number, G, up?: number) {
  /* (ash heaped up where something burned, a platform's timbers say, on its own site and the field under it: the ashes, not
     the ground going up as it is built. a pile, to be carried off, like any other: left, it buries the field and shuts the
     way under the platform. in a village with great works going on) */
  var ash = up >= TD_LUMP && tAshAt(g, x, G);
  for (var k = 0; k < g.sites.length; k++) {
    var s = g.sites[k];
    if (bOverlaps(s, x - 3, G - 4, x + 3, G + 8) && !(ash && !tAshKeeps(s))) return true;
  }
  if (g.tSpoil && g.tSpoil[x >> 2]) return true;
  return !!g.tip && Math.abs(x - g.tip.x) <= 10;
}
/* is (x, y) ash that a pile of it could be shovelled off, wherever it lies (tGroundBusy): in a village with great works */
function tAshAt(g: Game, x: number, y: number) { return !!g.wAny && pCell(g, x, y) === MAT.ASH; }
/* a site whose ground is its own, ash and all: the heap, the rubble, a pond's banks, a mine and its galleries, a grave */
function tAshKeeps(s: Site) { return s.kind === "heap" || s.kind === "rubble" || s.kind === "pond" || !!s.mine || s.kind === "tunnel" || s.kind === "grave"; }
/* is there anything round (x, y) that keeps its ash (tAshKeeps), or a mine's spoil, or the village's heap */
function tAshKept(g: Game, x: number, y: number) {
  for (var k = 0; k < g.sites.length; k++) {
    var s = g.sites[k];
    if (tAshKeeps(s) && x >= s.x0 - 1 && x <= s.x1 + 1 && y >= s.y0 - 1 && y <= s.y1 + 1) return true;
  }
  return !!(g.tSpoil && g.tSpoil[x >> 2]) || (!!g.tip && Math.abs(x - g.tip.x) <= 10);
}
/* the spoil off a mine (or the ground cleared for a furnace) has gone on the ground at column x (mines.ts mSpoil): that
   ground, and a few columns either side that it slides down onto, is the spoil heap's from now on, not a pile */
function tSpoiled(g: Game, x: number) {
  if (!g.tSpoil) g.tSpoil = {};
  for (var q = (x - 4) >> 2; q <= (x + 4) >> 2; q++) g.tSpoil[q] = 1;
}
var T_GALL = null;   /* (tGroundKeep's look at the ground, kept and used again) */
/* every few seconds: the ground as it is now, against the ground as it was (g.tGround), and
   the piles in the village that were not there before (g.tLumps: [{x0, x1, lev}]). a pile is a run of columns come up
   over the ground as it was, TD_LUMP or more somewhere along it, no wider than TD_LUMP_W, standing up over the ground
   either side of it (lev: the row of the lower of the two). anything else that has come up is the ground now: a pile
   on a slope that has slid level, a hollow filled flush, sand that has settled, a dune */
function tGroundKeep(g: Game) {
  var gw = g.gw, B = g.tGround, x, G, up, q, cur = [], lumps = [], now = [];
  /* (mGround in every column, all at once: mines.ts mGroundAll. nothing here moves anything, or marks it) */
  if (!B || B.length !== gw) { B = g.tGround = new Int16Array(gw); mGroundAll(g, B); g.tLumps = []; return; }
  var GA = T_GALL = T_GALL && T_GALL.length === gw ? T_GALL : new Int16Array(gw);
  mGroundAll(g, GA);
  for (x = 0; x < gw; x++) {
    G = cur[x] = now[x] = GA[x];   /* (now: the ground as it is, kept for edge: nothing moves while this looks) */
    /* (water over it, or a tree, or it has gone down: that is the ground now. somebody's, or out of the village: not a
       pile, but not the ground as it was either, unless it has only come up a cell or two: a pile tipped half on the
       step of somebody's door is still a pile, the rest of it) */
    /* (ash lying deep, wherever it lies: the ground is under it, whatever came of the ground as it was. it came down a cell
       or two at a time while the fire burned, on a site, and each cell or two was taken as the ground going up) */
    if (G >= 0 && B[x] >= 0 && tAshAt(g, x, G)) {
      for (var ad = 1; G + ad < g.gh && pCell(g, x, G + ad) === MAT.ASH; ad++);
      if (ad >= TD_LUMP && B[x] < G + ad) B[x] = G + ad;
    }
    up = G >= 0 && B[x] >= 0 ? B[x] - G : 0;
    if (up <= 0) { B[x] = G; cur[x] = -2; }
    else if (tGroundBusy(g, x, G, up) || !tVillage(g, x)) { if (up <= 2) B[x] = G; cur[x] = -2; }
  }
  /* (the ground either side of a pile: the nearest that has not come up, looking out from it) */
  function edge(x: number, dir: number) {
    for (var q = x, Gq; Math.abs(q - x) < 20 && q > 0 && q < gw - 1; q += dir) if ((Gq = now[q]) >= 0 && B[q] >= 0 && B[q] - Gq <= 0) return Gq;
    return -1;
  }
  if (!g.tPiled) g.tPiled = {};
  for (x = 1; x < gw - 1; x++) {
    if (cur[x] < 0) continue;
    var x0 = x, top = 1e9, most = 0;
    for (; x < gw - 1 && cur[x] >= 0; x++) { top = Math.min(top, cur[x]); most = Math.max(most, B[x] - cur[x]); }
    var x1 = x - 1, a = edge(x0 - 1, -1), b = edge(x1 + 1, 1);
    var lev = a >= 0 && b >= 0 ? Math.max(a, b) : Math.max(a, b, B[x0]);
    /* (and enough of it to be worth a trip: a grain or two on a bump is a bump) */
    for (var n = 0, q0 = x0; q0 <= x1; q0++) n += Math.max(0, Math.min(B[q0], lev) - cur[q0]);
    /* (a pile once is a pile to the last handful, while there is any of it left: not a pile only while it is a big one.
       g.tPiled: the columns, by fours) */
    var was = false;
    for (q = x0 >> 2; q <= x1 >> 2; q++) if (g.tPiled[q]) was = true;
    if ((n > 0 && (was || tLumpWork(g, x0, x1))) || (most >= TD_LUMP && x1 - x0 + 1 <= TD_LUMP_W && lev - top >= 2 && n >= TD_LUMP_MIN)) {
      lumps.push({ x0: x0, x1: x1, lev: lev });
      for (q = x0 >> 2; q <= x1 >> 2; q++) g.tPiled[q] = 1;
      continue;
    }
    for (q = x0 >> 2; q <= x1 >> 2; q++) delete g.tPiled[q];
    for (q = x0; q <= x1; q++) B[q] = cur[q];
  }
  g.tLumps = lumps;
  g.tUnder = tUnderLumps(g);
}
/* ASH UNDER A DECK: a platform's timbers burned, and the ash came down under its floor, a slope of it ten deep and more,
   over a field and against the ladder. the ground there is under the boards, out of the sky's sight, and the look at the
   ground above (tGroundKeep) sees the deck. so each deck is looked under: ash lying deep under it is a pile like any other
   (g.tUnder: {x0, x1, under, deck}, under the first row under its floor), shovelled off the top down, to TD_LUMP deep.
   in a village with great works going on */
function tUnderLumps(g: Game) {
  var out = [];
  if (!g.wAny) return out;
  for (var k = 0; k < g.sites.length; k++) {
    var d = g.sites[k];
    if (d.kind !== "deck" || d.P == null || d.xa == null || (d.ashRest || 0) > g.tick) continue;
    var L = { x0: d.xa, x1: d.xb, lev: 0, under: d.P + 1, deck: d.id };
    for (var x = L.x0; x <= L.x1; x++) if (tUnderTop(g, L, x) >= 0) { out.push(L); break; }
  }
  return out;
}
/* the top of the ash lying deep under deck-pile L in column x (the first thing under the floor, and ash TD_LUMP deep or
   more), or -1 */
function tUnderTop(g: Game, L, x: number) {
  var G = mGroundFrom(g, x, false, L.under);
  if (G < 0 || !tAshAt(g, x, G)) return -1;
  for (var ad = 1; ad < TD_LUMP && G + ad < g.gh && pCell(g, x, G + ad) === MAT.ASH; ad++);
  return ad >= TD_LUMP ? G : -1;
}
/* is (x, y) a handful off deck-pile L: the top of the ash under it, lying still, cool, nobody's, air over it, and not on
   ground that keeps its ash (tAshKept) */
function tUnderCell(g: Game, L, x: number, y: number) {
  if (x < L.x0 || x > L.x1 || tUnderTop(g, L, x) !== y || bMarked(g, x, y) || !AIRY[pCell(g, x, y - 1)]) return false;
  return g.T[y * g.gw + x] < 60 && tStill(g, x, y) && !tAshKept(g, x, y);
}
/* how many are shovelling up a pile in columns x0 .. x1 */
function tLumpWork(g: Game, x0: number, x1: number) {
  for (var k = 0, n = 0; k < g.peasants.length; k++) { var o = g.peasants[k].task; if (o && o.kind === "tidy" && o.lump && o.lump.x0 <= x1 && o.lump.x1 >= x0) n++; }
  return n;
}
/* is (x, y) a handful of pile L to shovel off: sand (or ash, or salt), on the top, lying still, cool, nobody's, and over
   both the ground as it was in that column and the ground either side of the pile (it is dug down level, no lower) */
function tLumpCell(g: Game, L, x: number, y: number) {
  if (L.under != null) return tUnderCell(g, L, x, y);   /* (ash under a deck: tUnderLumps) */
  if (!g.tGround || x < L.x0 || x > L.x1 || !TD_LITTER[pCell(g, x, y)] || bMarked(g, x, y) || !AIRY[pCell(g, x, y - 1)]) return false;
  if (g.T[y * g.gw + x] >= 60 || !tStill(g, x, y)) return false;
  /* (in a site, nobody's handful: but ash heaped there, where the site's ground is not its own, is: tGroundBusy) */
  var s = bSiteAround(g, x, y, null, 1);
  if (s && !(tAshAt(g, x, y) && !tAshKept(g, x, y))) return false;
  return y < Math.min(g.tGround[x], L.lev);
}
/* the next handful of pile L: off the top of it, the highest column first (a pile is dug down, not into from the side),
   the nearer of two the same height. {x, y} or null once it is level */
function tLumpNext(g: Game, p: Peasant, L) {
  var best = null, bd = 1e9, x, G, d, k;
  /* (the pile as it is now: shovelling at it changes its outline, and the ground either side) */
  for (k = 0; g.tLumps && L.under == null && k < g.tLumps.length; k++) {
    var o = g.tLumps[k];
    if (o.x0 <= L.x1 + 2 && o.x1 >= L.x0 - 2) { L.x0 = o.x0; L.x1 = o.x1; L.lev = o.lev; break; }
  }
  for (x = L.x0; x <= L.x1; x++) {
    if (tNo(g, x) || (G = L.under != null ? tUnderTop(g, L, x) : mGround(g, x)) < 0 || !tLumpCell(g, L, x, G)) continue;
    d = G * 4 + Math.abs(x - p.x) * 0.5;
    if (d < bd) { bd = d; best = { x: x, y: G }; }
  }
  return best;
}
/* the nearest pile anybody could be shovelling, that nobody is: {x, y, lump} */
function tFindLump(g: Game, p: Peasant) {
  var best = null, bd = 1e9, k, L, t, d;
  var A = (g.tLumps || []).concat(g.tUnder || []);   /* (and the ash under a deck: tUnderLumps) */
  for (k = 0; k < A.length; k++) {
    L = A[k];
    if (Math.abs((L.x0 + L.x1) / 2 - p.x) > TD_LOOK || pAvoid(g, p, (L.x0 + L.x1) >> 1)) continue;
    /* (one to a pile, two to a big one) */
    var L2 = L.under != null ? { x0: L.x0, x1: L.x1, lev: 0, under: L.under, deck: L.deck } : { x0: L.x0, x1: L.x1, lev: L.lev };
    if (tLumpWork(g, L.x0, L.x1) >= (L.x1 - L.x0 >= 12 ? 2 : 1) || !(t = tLumpNext(g, p, L2))) continue;
    d = Math.abs(t.x - p.x) + Math.abs(t.y - p.y);
    if (d < bd) { bd = d; best = { x: t.x, y: t.y, lump: L2 }; }
  }
  return best;
}
/* is any of pile L (or a pile next to it) still a pile, as the village last looked */
function tLumpLeft(g: Game, L) {
  if (L.under != null) { for (var x = L.x0; x <= L.x1; x++) if (tUnderTop(g, L, x) >= 0) return true; return false; }
  for (var k = 0; g.tLumps && k < g.tLumps.length; k++) if (g.tLumps[k].x0 <= L.x1 + 2 && g.tLumps[k].x1 >= L.x0 - 2) return true;
  return false;
}
/* nobody can get at pile L: it is the lie of the land now */
function tLumpLetBe(g: Game, L) {
  if (L.under != null) { var d = bSite(g, L.deck); if (d) d.ashRest = g.tick + TD_LETBE; return; }   /* (under a deck: that deck, a good long while) */
  for (var x = L.x0; g.tGround && x <= L.x1; x++) g.tGround[x] = mGround(g, x);
  for (x = L.x0 >> 2; g.tPiled && x <= L.x1 >> 2; x++) delete g.tPiled[x];
}
/* nobody could get at pile L, again: after a few of those (anybody's: the next one may know a way), it is let be, and
   the village says so. (g.tPileFail, by the four columns at the west end of it) */
function tLumpGaveUp(g: Game, L) {
  if (!g.tPileFail) g.tPileFail = {};
  var key = L.x0 >> 2, f = g.tPileFail[key] || { n: 0, t: 0 };
  if (g.tick - f.t > TD_FORGET) f.n = 0;
  f.n++; f.t = g.tick; g.tPileFail[key] = f;
  if (f.n < 3) return;
  delete g.tPileFail[key];
  tLumpLetBe(g, L);
  feed(g, "nobody can get at " + tLumpLabel(g, L) + ". it can stay where it is", "#c8d0dc", "pile" + key);
}
/* "the pile of sand by marge's hut", or wherever it is */
function tLumpLabel(g: Game, L) {
  if (L.under != null) return "the ash under the platform";
  var best = null, bd = TD_VILLAGE, cx = (L.x0 + L.x1) / 2;
  for (var k = 0; k < g.sites.length; k++) { var s = g.sites[k], d = Math.abs(s.cx - cx); if (s.kind === "house" && d < bd) { bd = d; best = s; } }
  return "the pile of sand " + (best ? "by " + bLabel(best) : "in the village");
}

/* -------------------------------------------------------------------
   WEEDS: a bush grown up in somebody's doorway
   ------------------------------------------------------------------- */
/* is (x, y) a weed at the door of house s: a bush (not a flower somebody left, not a sapling somebody planted), nobody's,
   in the doorway or on the step outside it, as high as the door goes */
function tWeedAt(g: Game, s: Site, x: number, y: number) {
  if (pCell(g, x, y) !== MAT.PLANT || bMarked(g, x, y)) return false;
  var ds = tDoors(g, s);
  for (var k = 0; k < ds.length; k++) {
    var at = (x - ds[k].x) * ds[k].side;
    if (at >= 0 && at <= 3 && y >= ds[k].top - 1 && y <= ds[k].bot) return true;
  }
  return false;
}
/* the weeds at the doors of house s: {x, y (the nearest to p), n (how many)} or null */
function tFindWeed(g: Game, p: Peasant, s: Site) {
  var ds = tDoors(g, s), best = null, bd = 1e9, n = 0, k, a, x, y, d;
  for (k = 0; k < ds.length; k++) for (a = 0; a <= 3; a++) for (y = ds[k].top - 1; y <= ds[k].bot; y++) {
    x = ds[k].x + a * ds[k].side;
    if (tNo(g, x) || !tWeedAt(g, s, x, y)) continue;
    n++; d = Math.abs(x - p.x) + Math.abs(y - p.y);
    if (d < bd) { bd = d; best = { x: x, y: y }; }
  }
  if (best) best.n = n;
  return best;
}
/* a house near p with a bush grown up in its doorway (or house s alone): off to clear it. a doorstep gone to seed is the
   first thing anybody sees of a house. true if so. (ways: the doors of anything else finished, a lighthouse, a tower,
   that are a way through: tGoTidy) */
function tGoWeed(g: Game, p: Peasant, only?: Site, ways?: boolean) {
  for (var k = 0; k < g.sites.length; k++) {
    var s = only || g.sites[k], t;
    if ((ways ? s.kind !== "house" && !sDwelling(s) && tDoors(g, s).length : s.kind === "house") && s.done && !(s.weedT > g.tick) && Math.abs(s.cx - p.x) <= TD_LOOK && !(!only && pAvoid(g, p, s.cx)) &&
        !tSiteTidying(g, s.id) && (t = tFindWeed(g, p, s)) && t.n >= TD_WEED_MIN) {
      p.task = { kind: "tidy", site: s.id, weed: true, x: t.x, y: t.y, t: 0, t0: g.tick, act: 0, n: 0, trips: 0, mine: p.home === s.id };
      return true;
    }
    if (only) break;
  }
  return false;
}
/* is somebody tidying site id already */
function tSiteTidying(g: Game, id: number) {
  for (var k = 0; k < g.peasants.length; k++) { var o = g.peasants[k].task; if (o && o.kind === "tidy" && o.site === id) return true; }
  return false;
}
/* a snip at a time, until the doorway is clear: the clippings go, as greenery cleared off a plot does (build.ts bDig) */
function tTaskWeed(g: Game, p: Peasant, k: Task) {
  var s = bSite(g, k.site);
  if (!s || !tWeedAt(g, s, k.x, k.y)) {
    var t = s && tFindWeed(g, p, s);
    if (!t) return tWeeded(g, p, k, s);
    k.x = t.x; k.y = t.y;
  }
  var go = lGo(g, p, k, "weed" + k.x + "," + k.y, k.x, k.y, 2, 12, 3);
  if (go < 0) { tNoGo(g, k.x); return tWeeded(g, p, k, s); }
  if (go === 0) return false;
  p.dir = k.x + 0.5 < p.x ? -1 : 1;
  k.act++;
  p.pose = (k.act % 12) < 6 ? "chopA" : "chopB";
  if (k.act % 12 !== 6) return true;
  var j = k.y * g.gw + k.x;
  g.aux[j] = 0; heatVacate(g, j);
  pChips(g, k.x + 0.5, k.y + 0.5, 3, [SAND_PAL[MAT.PLANT][0], SAND_PAL[MAT.PLANT][160]]);
  g.fx.thud++;
  if (++k.n === 1 && p.sayT <= 0 && (k.mine || Math.random() < 0.6)) pSay(g, p, "tidyWeed", !!k.mine);
  return true;
}
/* the doorway clear (or as clear as they could get it): let be a good while (bushes grow back, slowly), the news now
   and then, and a word */
function tWeeded(g: Game, p: Peasant, k: Task, s: Site) {
  if (s) s.weedT = g.tick + TD_WEED;
  if (k.n > 0) {
    g.tidied = (g.tidied || 0) + 1;
    if (s && g.tick > (g.weedNewsT || 0)) { g.weedNewsT = g.tick + TD_WEED; feed(g, p.name + " cut back the bush in the doorway of " + bLabel(s) + ". a door, not a hedge", "#a8d88a", "weed" + s.id); }
    p.bored = Math.max(0, p.bored - 200);
    tTidyCheer(g);
  }
  return iDone(p, k.n > 0);
}

/* -------------------------------------------------------------------
   BRUSH: in a village with great works going on, what is left of a tree
   once its trunk is chopped out from under it (a crown caught up in the
   bushes beside it, a branch, a twig or two) hangs in the air where the
   tree stood, for ever: leaves and wood with nothing under them, over
   the ground where a house or a deck would go. the one who felled it
   clears it away after, and whoever has nothing better to do clears what
   is left of the ones felled before, a few armfuls at a time. the wood in
   it goes in a pocket, the leaves go nowhere. (a fresh valley has none of
   it: it is all left over from chopping, and from fires, and from digging)
   ------------------------------------------------------------------- */
var TD_BRUSH_GAP = 300;      /* ticks between the village looking over its brush again */
var TD_BRUSHERS = 2;         /* clearing it at a time, besides whoever has just felled a tree */
var TD_BRUSH_LOAD = 6;       /* cells cleared a tug */
var TD_BRUSH_MAX = 1500;     /* a clump of more than this is not brush: it is a hanging garden, and somebody's business */
function tBrushPart(c: number) { return c === MAT.PLANT || c === MAT.FLOWER || c === MAT.WOOD; }
/* does cell j (of a clump) hold the clump up: a bush rooted in the ground, a trunk standing on it (four high at least:
   a log or two lying about, a stump, is not a tree), a tree still growing (a sapling's trunk, however short), or
   something somebody built */
function tHolds(g: Game, j: number) {
  var m = g.m, gw = g.gw, x = j % gw, y = (j / gw) | 0, c = y < g.gh - 1 ? m[j + gw] : MAT.STONE;
  if (m[j] === MAT.WOOD && (pBuilt(g, x, y) || bMarked(g, x, y) || pGrowing(g, x, y) ||
      (VILLAGE_PASTIMES && pStackedFuel(g, x, y)))) return true;
  /* (on anything that is not more of it, water too: a bush grown out over a pond is the pond's) */
  if (!((SOLID[c] || LIQUID[c]) && !tBrushPart(c))) return false;
  if (m[j] !== MAT.WOOD) return true;
  return y >= 3 && m[j - gw] === MAT.WOOD && m[j - 2 * gw] === MAT.WOOD && m[j - 3 * gw] === MAT.WOOD;
}
var TD_HANG_G = null, TD_HANG_M = null, TD_HANG_B = -1, TD_HANG: Uint8Array = null, TD_HANG_N = 0, TD_SEEN: Uint8Array = null, TD_Q: Int32Array = null;
/* every clump of leaves and wood that nothing holds up (tHolds): those cells marked 1, the rest 0. looked over again
   in every TD_BRUSH_GAP ticks (by the clock's own: pWoodShort) */
function tHanging(g: Game) {
  var m = g.m, n = m.length, b = Math.floor(g.tick / TD_BRUSH_GAP);
  if (TD_HANG_G === g && TD_HANG_M === m && TD_HANG_B === b && TD_HANG && TD_HANG.length === n) return TD_HANG;
  if (!TD_HANG || TD_HANG.length !== n) { TD_HANG = new Uint8Array(n); TD_SEEN = new Uint8Array(n); TD_Q = new Int32Array(n); }
  TD_HANG.fill(0); TD_SEEN.fill(0); TD_HANG_N = 0;
  for (var i = 0; i < n; i++) {
    if (TD_SEEN[i] || !tBrushPart(m[i])) continue;
    var len = tClump(g, i, TD_SEEN, TD_Q);
    if (len > 0) { for (var k = 0; k < len; k++) TD_HANG[TD_Q[k]] = 1; TD_HANG_N += len; }
  }
  TD_HANG_G = g; TD_HANG_M = m; TD_HANG_B = b;
  return TD_HANG;
}
/* the clump of leaves and wood that cell i is in, into Q, every cell of it marked in seen: how many cells, if nothing
   holds it up and it is brush; else 0 (a bush, a tree, somebody's, or too big) */
function tClump(g: Game, i: number, seen: Uint8Array, Q: Int32Array) {
  var m = g.m, gw = g.gw, gh = g.gh, head = 0, tail = 1, held = false, j, x, y, c;
  seen[i] = 1; Q[0] = i;
  while (head < tail) {
    j = Q[head++]; x = j % gw; y = (j / gw) | 0;
    if (!held && tHolds(g, j)) held = true;
    if (y > 0 && !seen[j - gw] && tBrushPart(m[j - gw])) { seen[j - gw] = 1; Q[tail++] = j - gw; }
    if (y < gh - 1 && !seen[j + gw] && tBrushPart(m[j + gw])) { seen[j + gw] = 1; Q[tail++] = j + gw; }
    if (x > 0 && !seen[j - 1] && tBrushPart(m[j - 1])) { seen[j - 1] = 1; Q[tail++] = j - 1; }
    if (x < gw - 1 && !seen[j + 1] && tBrushPart(m[j + 1])) { seen[j + 1] = 1; Q[tail++] = j + 1; }
  }
  return held || tail > TD_BRUSH_MAX ? 0 : tail;
}
function tBrushers(g: Game) {
  var n = 0;
  for (var k = 0; k < g.peasants.length; k++) { var t = g.peasants[k].task; if (t && t.kind === "brush" && !t.felled) n++; }
  return n;
}
/* off to clear the nearest brush they can get to within R columns. felled: they have just felled a tree, and see to
   what is left of it (and of any other about) whoever else is at it */
function tGoBrush(g: Game, p: Peasant, R: number, felled?: boolean) {
  if (!g.wAny || (!felled && (p.brushT > g.tick || tBrushers(g) >= TD_BRUSHERS))) return false;
  var H = tHanging(g), gw = g.gw;
  if (!TD_HANG_N) { p.brushT = g.tick + TD_BRUSH_GAP; return false; }
  var t = pReachFind(g, p, null, R, function (g2, x: number, y: number) { return H[y * gw + x] === 1 && tBrushPart(g2.m[y * gw + x]) && !pAvoid(g2, p, x) && !tNo(g2, x); }, 3, 2, 0);
  if (!t) { p.brushT = g.tick + 1200; return false; }
  p.task = { kind: "brush", x: t.x, y: t.y, t: 0, act: 0, n: 0, wood: 0, felled: !!felled };
  return true;
}
/* the next cell of brush within their reach of (x, y), still there, or null */
function tBrushNear(g: Game, x: number, y: number) {
  var H = tHanging(g), gw = g.gw, best = null, bd = 1e9;
  for (var yy = y - 6; yy <= y + 6; yy++) for (var xx = x - 6; xx <= x + 6; xx++) {
    if (xx < 0 || xx >= gw || yy < 0 || yy >= g.gh) continue;
    var j = yy * gw + xx;
    if (H[j] && tBrushPart(g.m[j])) { var d = Math.abs(xx - x) + Math.abs(yy - y); if (d < bd) { bd = d; best = { x: xx, y: yy }; } }
  }
  return best;
}
/* a tug at a time: the cells of the clump nearest their hands come away, until it is gone */
function tTaskBrush(g: Game, p: Peasant, k: Task) {
  if (++k.t > 2400) return tBrushed(g, p, k);
  var gw = g.gw, m = g.m;
  if (!tBrushPart(pCell(g, k.x, k.y))) {
    var t = tBrushNear(g, k.x, k.y);
    if (!t) { if (k.n > 0 && tGoBrush(g, p, 40, k.felled)) { p.task.n = k.n; p.task.wood = k.wood; return false; } return tBrushed(g, p, k); }
    k.x = t.x; k.y = t.y;
  }
  var go = lGo(g, p, k, "brush" + k.x + "," + k.y, k.x, k.y, 3, 10, 2);
  if (go < 0) { tNoGo(g, k.x); return tBrushed(g, p, k); }
  if (go === 0) return false;
  p.dir = k.x + 0.5 < p.x ? -1 : 1;
  k.act++;
  p.pose = (k.act % 12) < 6 ? "chopA" : "chopB";
  if (k.act % 12 !== 6) return true;
  /* (looked at again as it is now: grown back down onto something since, it is a bush, and let be) */
  var len = tClumpSmall(g, k.y * gw + k.x), Q = TD_TQ;
  if (!len) { tNoGo(g, k.x); return tBrushed(g, p, k); }
  /* (the cells nearest their hands first) */
  var hx = p.x, hy = p.y - 4, cells = [];
  for (var q = 0; q < len; q++) cells.push(Q[q]);
  cells.sort(function (a, b) { return (Math.abs(a % gw + 0.5 - hx) + Math.abs(((a / gw) | 0) - hy)) - (Math.abs(b % gw + 0.5 - hx) + Math.abs(((b / gw) | 0) - hy)) || a - b; });
  for (q = 0; q < cells.length && q < TD_BRUSH_LOAD; q++) {
    var j = cells[q];
    if (m[j] === MAT.WOOD && (p.logs || 0) < P_LOGS) { p.logs = (p.logs || 0) + 1; k.wood++; }
    g.aux[j] = 0; heatVacate(g, j);
    pChips(g, (j % gw) + 0.5, ((j / gw) | 0) + 0.5, 1, [SAND_PAL[MAT.PLANT][0], SAND_PAL[MAT.PLANT][160], SAND_PAL[MAT.WOOD][120]]);
  }
  g.fx.thud++;
  if (++k.n === 1 && p.sayT <= 0 && Math.random() < 0.6) pSay(g, p, "tidyBrush");
  return true;
}
/* tClump for one tug, as the clump is now: into TD_TQ, with a cap of its own (TD_TSEEN: marked with this tug's TD_TGEN) */
var TD_TSEEN: Uint32Array = null, TD_TGEN = 0, TD_TQ = new Int32Array(TD_BRUSH_MAX + 4);
function tClumpSmall(g: Game, i: number) {
  if (!tBrushPart(g.m[i])) return 0;
  var m = g.m, gw = g.gw, gh = g.gh, head = 0, tail = 1, held = false, j, x, y, c, Q = TD_TQ, cap = Q.length - 4;
  if (!TD_TSEEN || TD_TSEEN.length !== m.length) { TD_TSEEN = new Uint32Array(m.length); TD_TGEN = 0; }
  if (++TD_TGEN >= 0x7fffffff) { TD_TSEEN.fill(0); TD_TGEN = 1; }
  var seen = TD_TSEEN, gen = TD_TGEN;
  seen[i] = gen; Q[0] = i;
  while (head < tail && tail < cap) {
    j = Q[head++]; x = j % gw; y = (j / gw) | 0;
    if (tHolds(g, j)) { held = true; break; }
    if (y > 0 && seen[j - gw] !== gen && tBrushPart(m[j - gw])) { seen[j - gw] = gen; Q[tail++] = j - gw; }
    if (y < gh - 1 && seen[j + gw] !== gen && tBrushPart(m[j + gw])) { seen[j + gw] = gen; Q[tail++] = j + gw; }
    if (x > 0 && seen[j - 1] !== gen && tBrushPart(m[j - 1])) { seen[j - 1] = gen; Q[tail++] = j - 1; }
    if (x < gw - 1 && seen[j + 1] !== gen && tBrushPart(m[j + 1])) { seen[j + 1] = gen; Q[tail++] = j + 1; }
  }
  return held || tail >= cap ? 0 : tail;
}
/* all cleared that they could get at: the news now and then, and on with the day */
function tBrushed(g: Game, p: Peasant, k: Task) {
  if (k.n >= 4) {
    g.tidied = (g.tidied || 0) + 1;
    if (g.tick > (g.brushNewsT || 0)) { g.brushNewsT = g.tick + 6000; feed(g, p.name + " cleared away what was left hanging of the trees" + (k.wood ? ". " + k.wood + " logs out of it" : ""), "#a8d88a", "brush"); }
    p.bored = Math.max(0, p.bored - 200);
  }
  return iDone(p, k.n > 0);
}

/* -------------------------------------------------------------------
   LITTER: sand (and ash, and salt) come down on something they built
   ------------------------------------------------------------------- */
/* is (x, y) litter: sand, ash or salt, on the top of a heap of it (air over it), nobody's, cool enough to handle, and
   lying on something somebody built (a roof, a deck, a stair: not a field, a pond's banks or the collar of a mine).
   the site it is lying on, or null */
function tLitterAt(g: Game, x: number, y: number) {
  if (!TD_LITTER[pCell(g, x, y)] || bMarked(g, x, y) || !AIRY[pCell(g, x, y - 1)] || g.T[y * g.gw + x] >= 60 || !tStill(g, x, y)) return null;
  /* (salt flung on an icy deck is at work on the ice: leftovers.ts) */
  if (pCell(g, x, y) === MAT.SALT && (sandHas(g, x, y, MAT.ICE) >= 0 || sandHas(g, x, y, MAT.SNOW) >= 0)) return null;
  for (var yy = y + 1; yy < y + 24 && yy < g.gh; yy++) {   /* (a roof buried deep: the top of it) */
    var c = pCell(g, x, yy), s = bMarked(g, x, yy) ? tSiteAt(g, x, yy) : null;
    if (!s && TD_HUTROOF[c]) {   /* A hut's eaves extend two cells beyond its walls. */
      var house = bSiteAround(g, x, yy, "house", 2);
      if (house && house.hut) s = house;
    }
    if (s) return tNoSweep(s, g) ? null : s;
    if (!TD_LITTER[c]) return null;
  }
  return null;
}
/* has the grain at (x, y) been lying there a while: not sliding off the eaves, not rolling past the door. a grain only
   passing through is nobody's business yet */
function tStill(g: Game, x: number, y: number) { return g.tick - g.stamp[y * g.gw + x] > TD_STILL; }
/* the doors of house s, from its plan: [{x, top, bot, side (which way is out)}], worked out once */
function tDoors(g: Game, s: Site) {
  if (s.tdoors) return s.tdoors;
  var by = {}, out = [], k, e, x, y;
  for (k = 0; k < s.plan.length; k++) {
    e = s.plan[k];
    if (e.v !== MAT.DOOR) continue;
    x = e.i % g.gw; y = (e.i / g.gw) | 0;
    if (!by[x]) by[x] = { x: x, top: y, bot: y, side: x < s.cx ? -1 : 1 };
    by[x].top = Math.min(by[x].top, y); by[x].bot = Math.max(by[x].bot, y);
  }
  for (k in by) out.push(by[k]);
  return (s.tdoors = out);
}
/* is (x, y) sand (or ash, or salt) drifted up against a door of house s, on the outside, so that nobody can walk in (and
   nobody bails the floor inside): the top of the drift, nobody's, while the drift right at the door stands two or
   more cells over the floor of the doorway (a step they walk up and duck in under the lintel). it is dug down to a
   step, no lower: what is left of a dune behind it is a dune, and nobody's business */
function tDriftAt(g: Game, s: Site, x: number, y: number) {
  if (!s || s.kind !== "house" || !s.done || !TD_LITTER[pCell(g, x, y)] || bMarked(g, x, y) || !AIRY[pCell(g, x, y - 1)] || g.T[y * g.gw + x] >= 60 || !tStill(g, x, y)) return false;
  var ds = tDoors(g, s), k, d, o, at;
  for (k = 0; k < ds.length; k++) {
    d = ds[k]; at = (x - d.x) * d.side;
    /* (a door buried deep: the top of the heap over it, so long as it is sand all the way down to the doorway) */
    if (at < 1 || at > 3 || y > d.bot || (y < d.top - 4 && !tSandDown(g, x, y, d.top))) continue;
    if (!tBlocked(g, d) || tDuneDoor(g, s, d)) return false;
    o = tSiteAt(g, x, y);
    return !o || o === s;
  }
  return false;
}
/* the door of house s whose drift column x is in (one to three columns out from it), or null */
function tDoorOf(g: Game, s: Site, x: number) {
  var ds = tDoors(g, s), k, at;
  for (k = 0; k < ds.length; k++) { at = (x - ds[k].x) * ds[k].side; if (at >= 1 && at <= 3) return ds[k]; }
  return null;
}
/* is door d of house s at the foot of a dune just now: dug out, and drifted shut again, too often lately (tDoorDug). it is
   let be: digging it out every few minutes is no life, and the dune behind it only slides down into the hole */
function tDuneDoor(g: Game, s: Site, d) { var e = s.doorDune && s.doorDune[d.x]; return !!(e && e.rest > g.tick); }
/* a job digging out a door of house s is over (k: the job, k.door the door's column): put it down in the door's book.
   a door at the foot of a dune is one dug clear and drifted shut again, and dug clear again inside TD_DUNE, or left
   still shut by two jobs running (or by one whole job of trips), or dug at TD_DUNE_DIGS times running however it went:
   the sand comes back as fast as it goes. (a job given up half way, on a way down to the door that caved in, is a dig
   at it too) */
function tDoorDug(g: Game, s: Site, k: Task) {
  if (!s || !k.drift || !k.n || k.door == null) return;
  var ds = tDoors(g, s), d = null, q;
  for (q = 0; q < ds.length; q++) if (ds[q].x === k.door) d = ds[q];
  if (!d) return;
  var m = s.doorDune || (s.doorDune = {}), e = m[d.x];
  /* (one dig after another, each inside TD_DUNE of the last: a door dug out now and then, by a long while, is no dune) */
  if (!e || g.tick - e.t > TD_DUNE) e = m[d.x] = { t: g.tick, digs: 0, clear: 0, shut: 0, rest: 0 };
  e.t = g.tick; e.digs++;
  var shut = tBlocked(g, d);
  if (shut) e.shut++; else e.clear++;
  if (e.clear >= 2 || e.shut >= 2 || e.digs >= TD_DUNE_DIGS || (shut && k.trips >= TD_TRIPS)) {
    m[d.x] = { t: g.tick, digs: 0, clear: 0, shut: 0, rest: g.tick + TD_LETBE };
    feed(g, "the sand keeps sliding back against the door of " + bLabel(s) + ". it will have to wait", "#c8d0dc", "dune" + s.id);
  }
}
/* is it sand (or ash, or salt) all the way down column x from row y to row y1 */
function tSandDown(g: Game, x: number, y: number, y1: number) {
  for (; y <= y1; y++) if (!TD_LITTER[pCell(g, x, y)]) return false;
  return true;
}
/* is every door of house s drifted shut: nobody gets in until somebody digs one out (and any drifted door is reason
   enough for a bailer who could not get in not to blame the house) */
function tShut(g: Game, s: Site, any?: boolean) {
  if (!s || s.kind !== "house") return false;
  var ds = tDoors(g, s), n = 0;
  for (var k = 0; k < ds.length; k++) if (tBlocked(g, ds[k])) n++;
  return any ? n > 0 : ds.length > 0 && n === ds.length;
}
/* is door d drifted shut: sand (or ash, or salt) heaped up right outside it, over the floor of the doorway, so high that
   whoever walks in off the top of it does not fit in under the lintel (a step or so, and they duck in: pStepUp) */
function tBlocked(g: Game, d) {
  var x = d.x + d.side, y;
  /* (buried over the lintel: shut, whatever room there is up on the eaves) */
  if (TD_LITTER[pCell(g, x, d.top - 1)] && TD_LITTER[pCell(g, x, d.top)]) return true;
  /* (down past a lantern on its bracket by the door, which is nobody's drift) */
  for (y = d.top - 4; y <= d.bot && (AIRY[pCell(g, x, y)] || (bMarked(g, x, y) && !TD_LITTER[pCell(g, x, y)])); y++);
  if (y > d.bot || !TD_LITTER[pCell(g, x, y)]) return false;   /* (nothing heaped there over the floor, or it is not loose) */
  /* (and a step on into the house, under its ceiling: room in the doorway alone was room up past the eaves, beside
     the house, for a drift of ash eight high against a door nobody could get in by. in a village with great works) */
  return !pRoom(g, d.x, y - 1) || (!!g.wAny && !pRoom(g, d.x - d.side, y - 1));
}
/* litter on site s, at (x, y): on top of it, or drifted against its door */
function tIsLitter(g: Game, s: Site, x: number, y: number) { return tLitterAt(g, x, y) === s || tDriftAt(g, s, x, y); }
/* the nearest litter on any site near p (or on site s alone): {x, y, site, drift} */
function tFindLitter(g: Game, p: Peasant, R: number, only?) {
  var best = null, bd = 1e9, k, s, x, y, d, t;
  for (k = 0; k < g.sites.length; k++) {
    s = only || g.sites[k];
    /* (a roof somebody is already on is theirs: the next one along) */
    if (Math.abs(s.cx - p.x) > R + 20 || tNoSweep(s, g) || (!only && tSiteTidying(g, s.id))) { if (only) break; continue; }
    /* (a roof let be is let be; the door of the house under it is another matter: tidyRest, doorRest) */
    var roof = !(s.tidyRest > g.tick) && (only || !(s.sweptT > g.tick));
    for (x = s.x0 - 2; roof && x <= s.x1 + 2; x++) {   /* (the thatch on the old huts hangs out past the walls) */
      if (tNo(g, x) || (!only && pAvoid(g, p, x))) continue;   /* (somewhere they could not get to just now: the next roof) */
      for (y = Math.max(1, s.y0 - 16); y <= s.y1; y++) {
        if (!TD_LITTER[pCell(g, x, y)] || !(t = tLitterAt(g, x, y))) continue;
        d = Math.abs(x - p.x) + Math.abs(y - p.y);
        if (d < bd && d <= R + 20) { bd = d; best = { x: x, y: y, site: t.id }; }
        break;   /* (the top of the heap in this column: the rest of it is under) */
      }
    }
    /* (and a drift against a door comes first, when it shuts the house: every door of it, or the door of their own
       house, which is the one they use. a hut with a dune against its back door and the front open is let be. in a
       village with great works going on, any door: the back door of one house faced the front of the next across an
       alley, the fire's ash filled the alley ten deep, and that was the only way through the village, west, for
       seventy thousand ticks. the dune at a back door is let be all the same: tDuneDoor) */
    if (s.kind === "house" && s.done && !(s.doorRest > g.tick) && (tShut(g, s) || ((p.home === s.id || g.wAny) && tShut(g, s, true)))) {
      var ds = tDoors(g, s), q, dd, xx;
      for (q = 0; q < ds.length; q++) for (dd = 1; dd <= 3; dd++) {
        xx = ds[q].x + ds[q].side * dd;
        if (tNo(g, xx) || tDuneDoor(g, s, ds[q])) continue;   /* (a door at the foot of a dune is let be a while) */
        for (y = Math.max(1, ds[q].top - 24); y <= ds[q].bot; y++) {
          var cc = pCell(g, xx, y);
          if (AIRY[cc] || (!TD_LITTER[cc] && !bMarked(g, xx, y) && P_PASS[cc]) || (!TD_LITTER[cc] && bMarked(g, xx, y))) continue;   /* (a lantern on its bracket, by the door) */
          if (!TD_LITTER[cc] && y < ds[q].top - 4) continue;   /* (the eaves, high over the door: a heap buried under them is looked for below) */
          if (tDriftAt(g, s, xx, y)) { d = Math.abs(xx - p.x) + Math.abs(y - p.y) - 40; if (d < bd) { bd = d; best = { x: xx, y: y, site: s.id, drift: true }; } }
          break;
        }
      }
    }
    if (only) break;
  }
  return best;
}
function tGoTidy(g: Game, p: Peasant) {
  if (g.tick < (g.tidyT || 0)) return false;
  g.tidyT = g.tick + TD_TIDY_GAP;
  /* (a bush grown up in the doorway of something the way through the valley goes in at, a lighthouse, a tower, before
     anything: up the side of a lighthouse, its bushes cut the village in two, and the litter never ran out, so the
     weeding never came round. in a village with great works going on) */
  if (g.wAny && tGoWeed(g, p, null, true)) return true;
  /* (a roof first, or the door: those are somebody's. a pile in the street after) */
  var t = tFindLitter(g, p, TD_LOOK);
  if (t && pAvoid(g, p, t.x)) return false;
  if (!t && !(t = tFindLump(g, p))) return tGoWeed(g, p);   /* (and, nothing else, a bush in somebody's doorway) */
  /* (and somewhere to tip it, before anybody starts: a village built up all round, with nowhere at all to put sweepings,
     has them swept off the roof and put down on the next one. a door is dug out whatever: that goes over the shoulder) */
  if (!t.drift && !tTipSomewhere(g, t)) { var ts = t.site && bSite(g, t.site); if (ts) ts.sweptT = g.tick + TD_NO; else if (t.lump) tLumpLetBe(g, t.lump); return false; }
  p.task = { kind: "tidy", site: t.site || null, lump: t.lump, x: t.x, y: t.y, t: 0, t0: g.tick, act: 0, n: 0, trips: 0, drift: t.drift };
  return true;
}
/* cell j flung up and away, out (one way only: not back over the house), if the arc it would fly on is clear (as
   build.ts bToss). true if so */
function tFling(g: Game, j: number, out: number) {
  var x = j % g.gw, y = (j / g.gw) | 0, t, X, Y;
  for (t = 1; t <= 14; t++) {
    X = x + 0.5 + out * t; Y = y + 0.5 - 1.7 * t + 0.055 * t * t;
    if (X < 0 || X >= g.gw || Y < 0) break;
    if (!AIRY[pCell(g, Math.floor(X), Math.floor(Y))]) return false;
  }
  return sandFling(g, j, out * (0.9 + Math.random() * 0.2), -1.6 - Math.random() * 0.2);
}
/* what they are carrying off, in their arms (p.sweep: cells, heat and all, as a bucket holds water) */
function tHeld(p: Peasant) { return p.sweep ? p.sweep.length : 0; }
/* the next handful for a sweeping job: on the same roof (within R of them), or off the same pile */
function tNext(g: Game, p: Peasant, k: Task, R: number) {
  var s;
  return k.lump ? tLumpNext(g, p, k.lump) : (s = bSite(g, k.site)) ? tFindLitter(g, p, R, s) : null;
}
function tTaskTidy(g: Game, p: Peasant, k: Task) {
  k.t++;
  if (k.t0 != null && g.tick - k.t0 > TD_LONG * (1 + (k.trips || 0))) {
    if (!k.n) tNoGo(g, k.x);   /* (a whole job and nothing swept: wherever it was is let be a while) */
    tDoorDug(g, bSite(g, k.site), k);   /* (a whole job at a door, and it is still not done: the sand is coming back) */
    tDrop(g, p, Math.floor(p.x) + p.dir, Math.floor(p.y)); return iDone(p, k.n > 0);
  }
  if (k.weed) return tTaskWeed(g, p, k);
  if (k.tipping) return tTaskTip(g, p, k);
  var s = bSite(g, k.site);
  if (k.lump ? !tLumpCell(g, k.lump, k.x, k.y) : !s || !tIsLitter(g, s, k.x, k.y)) {
    /* gone (blown off, slid off, somebody else had it): the next bit on the same roof, or off to tip what they have */
    var t = tNext(g, p, k, k.n ? 40 : TD_LOOK);   /* (not started yet: anywhere on it. started: what is near) */
    if (t) { k.x = t.x; k.y = t.y; k.drift = t.drift; }
    else if (tHeld(p)) { k.tipping = true; return false; }
    else return tSwept(g, p, k);
  }
  var go = lGo(g, p, k, "tidy" + k.x + "," + k.y, k.x, k.y, 2, 12, 3);
  if (go < 0) {
    tNoGo(g, k.x);
    if (k.lump) tLumpGaveUp(g, k.lump); else tGaveUp(g, s, k.drift ? "door" : "tidy");
    tDoorDug(g, s, k);
    tDrop(g, p, Math.floor(p.x) + p.dir, Math.floor(p.y)); return false;
  }
  if (go === 0) return false;
  p.dir = k.x + 0.5 < p.x ? -1 : 1;
  k.act++;
  p.pose = (k.act % 14) < 7 ? "chopA" : "chopB";   /* (a sweep) */
  if (k.act % 14 !== 7) return true;
  tSweep(g, p, k, k.x, k.y);
  if (tHeld(p) >= (k.lump ? TD_LOAD_PILE : TD_LOAD)) { k.tipping = true; return true; }
  var more = tNext(g, p, k, 40);
  if (more) { k.x = more.x; k.y = more.y; k.drift = more.drift; return true; }
  if (tHeld(p)) { k.tipping = true; return true; }
  return tSwept(g, p, k);
}
/* is there anywhere to tip what is swept up at (t.x, t.y): a hole, the heap, or open ground, as tHeapSpot looks */
function tTipSomewhere(g: Game, t) {
  var s = t.site && bSite(g, t.site), q = { x: t.x + 0.5, y: t.y, task: null };
  return !!(tHeapSpot(g, q, t.y) || (s && tHeapSpot(g, q, Math.floor(s.y1))) || tHeapSpot(g, q, t.y, true) || (s && tHeapSpot(g, q, Math.floor(s.y1), true)));
}
/* nobody could get to s to bail it (kind "bail"), sweep it ("tidy") or dig out its door ("door"), twice running: it is
   let be a good long while (a door, a shorter while: a house nobody can get into matters), not walked to and walked
   away from every few minutes (the next try finds out if the way in has opened up) */
function tGaveUp(g: Game, s: Site, kind: string) {
  if (!s) return;
  var f = kind + "Fail";
  /* (two in a long while: a sweep that went well somewhere else on the roof says nothing about the bit nobody can get up
     to. the count is forgotten only once the last give-up is long past) */
  if (g.tick - (s[f + "T"] || 0) > TD_FORGET) s[f] = 0;
  s[f + "T"] = g.tick;
  if ((s[f] = (s[f] || 0) + 1) >= 2) {
    /* (a house shut in by the sand is gone back to sooner: somebody lives there) */
    s[f] = 0; s[kind + "Rest"] = g.tick + (kind === "door" || tShut(g, s) ? TD_NO : TD_LETBE);
    feed(g, kind === "bail" ? "nobody can get a bucket into " + bLabel(s) + ". the puddle will have to wait" :
      kind === "door" ? "nobody can get down to the door of " + bLabel(s) + " for the sand. they will have another go in a bit" :
      "nobody can get up onto " + bLabel(s) + " just now. the sand will have to wait", "#c8d0dc", kind + s.id);
  }
}
/* done with the roof: swept clean, or as many trips as anybody makes in one go. a roof that is clean is let be only if
   it keeps getting sand on it again (a deck at the foot of a dune): a fresh lot on a roof swept yesterday is swept
   today. a roof swept clean is worth a word, now and then */
function tSwept(g: Game, p: Peasant, k: Task) {
  var s = bSite(g, k.site), clean = k.lump ? !tLumpNext(g, p, k.lump) : s && !tFindLitter(g, p, 200, s);
  if (k.lump && clean && k.n >= 4 && !tLumpLeft(g, k.lump) && g.tick > (g.cleanNewsT || 0)) { g.cleanNewsT = g.tick + 2500; feed(g, p.name + " carried off " + tLumpLabel(g, k.lump) + ". level ground again", "#d8d0c0", "pile"); }
  /* (dug out the door, and it is drifted shut again, and again: a dune comes down on it, and that door is let be a long
     while. the other door, or a ladder, will have to do: tDoorDug) */
  tDoorDug(g, s, k);
  if (s && k.n > 0) {
    if (!clean) s.sweptT = g.tick + TD_AGAIN;
    else { s.sweptT = s.cleanT && g.tick - s.cleanT < TD_DUNE ? g.tick + TD_REST : 0; s.cleanT = g.tick; }
  }
  if ((s || k.lump) && k.n >= 4 && clean && p.sayT <= 0 && Math.random() < 0.7) pSay(g, p, k.lump ? "tidyLevel" : "tidyClean", true);
  if (s && k.n >= 4 && clean) {
    if (g.tick > (g.cleanNewsT || 0)) { g.cleanNewsT = g.tick + 2500; feed(g, p.name + " swept " + bLabel(s) + " clean", "#d8d0c0", "clean"); }
  }
  return iDone(p, k.n > 0);
}
/* a handful of it off the roof: ash and salt in a pocket (if there is room), and sand too, to a village that makes glass;
   the rest in their arms, heat and all, to be tipped */
function tSweep(g: Game, p: Peasant, k: Task, x: number, y: number) {
  var j = y * g.gw + x, c = g.m[j], r = L_AS[c];
  k.n++;
  /* (which door it is they are digging out: tDoorDug, when the job is over) */
  if (k.drift) { var kd = bSite(g, k.site), dr = kd && tDoorOf(g, kd, x); if (dr) k.door = dr.x; }
  /* (a word about it once they are at it, and not before: a grain that was gone by the time they got there is not worth
     an exclamation) */
  if (k.drift && !k.dug) {
    k.dug = true;
    var hs = bSite(g, k.site);
    if (hs && g.tick > (g.driftNewsT || 0)) { g.driftNewsT = g.tick + 4000; feed(g, p.name + " is digging out the door of " + bLabel(hs), "#d8d0c0", "drift" + hs.id); }
    if (p.sayT <= 0) pSay(g, p, "tidyDoor", true);
  }
  else if (k.n === 1 && p.sayT <= 0 && (k.mine || Math.random() < 0.5)) pSay(g, p, k.mine ? "tidyHome" : k.lump ? "tidyPile" : "tidy", !!k.mine);
  /* (a door buried: no time for armfuls. a spadeful over the shoulder, away from the house, as a hole is dug (build.ts
     bDig), and what lands out there is a pile, for later) */
  var ds0 = k.drift && bSite(g, k.site);
  if (ds0 && tFling(g, j, x + 0.5 < ds0.cx ? -1 : 1)) { g.fx.thud++; if (p.sayT <= 0 && Math.random() < 0.05) pSay(g, p, "tidyDoor"); return; }
  if (g.hill && hlTakeSand(g, j)) { g.fx.thud++; return; }   /* (sand for the hill, while it is short: hill.ts) */
  if (r && (p[r] || 0) < L_POCKET[r]) { lTake(g, p, x, y, false); return; }
  if (c === MAT.SAND && g.know.glass && (p.sand || 0) < L_POCKET.sand) { heatVanish(g, j); p.sand = (p.sand || 0) + 1; g.fx.thud++; return; }
  heatSync(g, j);
  (p.sweep = p.sweep || []).push({ m: c, sh: g.sh[j], q: heatQ(g, j) });
  pChips(g, x + 0.5, y + 0.5, 2, [SAND_PAL[c][0], SAND_PAL[c][120]]);
  g.m[j] = MAT.EMPTY; g.aux[j] = 0; g.T[j] = AMBIENT; g.lat[j] = 0;
  heatAccept(g, j);
  g.fx.thud++;
  if (p.sayT <= 0 && Math.random() < 0.08) pSay(g, p, k.lump ? "tidyPile" : "tidy");
}
/* somewhere to tip it, near p, about row fy: a hole in the ground that wants filling in (dry, nobody's: the lowest point
   of a dip, with the ground higher by a couple of cells or more on both sides within eight columns: a crater, a pond dug
   and given up), else the village's heap (g.tip) while it is still somewhere to heap things, else a stretch of level
   ground (not a slope: a heap on a slope runs back down it), well away from anybody's site and house, and the water,
   that they can see a way to, which is the village's heap from now on (if there is none, or it is full, or a few in a
   row could not get to it; p.task.noTip: this one could not, and goes somewhere else). loose: in a village built up all round,
   anywhere off the roof, just this once. {x, y (the ground), dip, tip (the heap)} or null */
var T_HEAP_HAS: Uint8Array = null, T_HEAP_HOUSE: Uint8Array = null;
function tHeapSpot(g: Game, p: Peasant, fy: number, loose?: boolean) {
  var flat = null, d, sd, x, G, c, k, lvl, gy = {}, pad = loose ? 5 : TD_HEAP_PAD, L = p.task && p.task.lump, tries = 0;
  /* (a new heap for the village, if this is to be it: somewhere they can get to from here, by the look of it) */
  var noTip = !!(p.task && p.task.noTip), anew = !loose && (tTipTop(g) < 0 || g.tip.fail >= TD_HEAP_FAILS);
  var gw = g.gw, px0 = Math.floor(p.x);
  /* Precompute per-column site presence and house proximity masks once (O(sites)) instead of scanning all sites per column. */
  if (!T_HEAP_HAS || T_HEAP_HAS.length !== gw) {
    T_HEAP_HAS = new Uint8Array(gw);
    T_HEAP_HOUSE = new Uint8Array(gw);
  } else {
    T_HEAP_HAS.fill(0);
    T_HEAP_HOUSE.fill(0);
  }
  var hasS = T_HEAP_HAS, hasH = T_HEAP_HOUSE, sites = g.sites, nSites = sites.length;
  var nearSites = [];
  var loX = Math.max(10, px0 - TD_TIP_FAR), hiX = Math.min(gw - 11, px0 + TD_TIP_FAR);
  for (k = 0; k < nSites; k++) {
    var s = sites[k];
    var sx0 = s.x0 - pad, sx1 = s.x1 + pad;
    if (sx1 >= loX && sx0 <= hiX) {
      nearSites.push(s);
      var a0 = sx0 < loX ? loX : sx0, a1 = sx1 > hiX ? hiX : sx1;
      for (var xx = a0; xx <= a1; xx++) hasS[xx] = 1;
    }
    if (!loose && s.kind === "house") {
      var hx0 = s.x0 - TD_HEAP_HOUSE, hx1 = s.x1 + TD_HEAP_HOUSE;
      if (hx1 >= loX && hx0 <= hiX) {
        var b0 = hx0 < loX ? loX : hx0, b1 = hx1 > hiX ? hiX : hx1;
        for (var xx2 = b0; xx2 <= b1; xx2++) hasH[xx2] = 1;
      }
    }
  }
  var m = g.m, bmark = g.bmark;
  function heapOkFast(cx: number, cy: number) {
    for (var yy = cy - 8; yy < cy; yy++) {
      var cv = pCell(g, cx, yy);
      if (!AIRY[cv] || P_LEAF[cv]) return false;
    }
    if (hasS[cx]) {
      for (var si = 0; si < nearSites.length; si++) {
        var ns = nearSites[si];
        if (cx >= ns.x0 - pad && cx <= ns.x1 + pad && cy <= ns.y1 + pad && (cy >= ns.y0 - pad || ns.kind !== "tunnel")) return false;
      }
    }
    for (var y = cy - 3; y <= cy + 1; y++) {
      if (y < 0 || y >= g.gh) {
        for (var xx3 = cx - 2; xx3 <= cx + 2; xx3++) {
          var cc0 = pCell(g, xx3, y);
          if (LIQUID[cc0] || HOT[cc0] || bMarked(g, xx3, y) || cc0 === MAT.DRAIN) return false;
        }
      } else {
        var row = y * gw;
        for (var xx4 = cx - 2; xx4 <= cx + 2; xx4++) {
          var idx = row + xx4, cc = m[idx];
          if (LIQUID[cc] || HOT[cc] || (bmark && bmark[idx]) || cc === MAT.DRAIN) return false;
        }
      }
    }
    return true;
  }
  var reachHere = undefined, reachFailGen = 0;
  function reachFast(cx: number, cy: number) {
    if (reachHere === undefined) reachHere = navHere(g, p);
    if (!reachHere) return false;
    if (reachFailGen && g.navShut && g.navGen === reachFailGen) {
      var shut = g.navShut, any = false;
      var ry0 = Math.max(0, cy - 6), ry1 = Math.min(g.gh - 1, cy + 6);
      for (var ry = ry0; ry <= ry1 && !any; ry++) {
        var rrow = ry * gw;
        for (var dx = 1; dx <= 3; dx++) {
          if ((cx - dx >= 0 && shut[rrow + cx - dx] === reachFailGen) || (cx + dx < gw && shut[rrow + cx + dx] === reachFailGen)) { any = true; break; }
        }
      }
      if (!any) return false;
    }
    var ok = !!navFind(g, reachHere.x, reachHere.y, function (X, Y) { return Math.abs(X - cx) >= 1 && Math.abs(X - cx) <= 3 && Math.abs(Y - cy) <= 6 && navStand(g, X, Y) === 1; }, cx, cy - 1);
    if (!ok && NAV_ALL) reachFailGen = g.navGen;
    return ok;
  }
  /* (loose: the ground from the sky down, wherever it is: a village built up all round has its ground at all heights) */
  function ground(x: number) { return gy[x] != null ? gy[x] : (gy[x] = loose ? mGround(g, x) : bGround(g, x, fy)); }
  for (d = 4; d <= TD_TIP_FAR; d++) for (sd = -1; sd <= 1; sd += 2) {
    x = px0 + d * sd;
    if (x < 10 || x > gw - 11 || tNo(g, x) || hlOn(g, x)) continue;   /* (not on the hill, nor the rubble: hill.ts) */
    G = ground(x);
    if (G < 0 || G >= g.gh - 1 || !heapOkFast(x, G)) continue;
    c = pCell(g, x, G);
    if (c !== MAT.SAND && c !== MAT.STONE && c !== MAT.ASH && c !== MAT.SALT) continue;
    /* (a village built up all round: anywhere off the roof will do, and that is the heap now, if there is none) */
    if (loose) {
      if (tByLump(g, x, L)) continue;   /* (not back on the pile it came off) */
      return { x: x, y: G, dip: false };   /* (just this once: the village's heap is somewhere out of the way) */
    }
    /* (a hole: the lowest column of it, and both rims a couple of cells or more up) */
    var lo = ground(x - 1), ro = ground(x + 1), lr = 1e9, rr = 1e9, ok = lo >= 0 && ro >= 0 && G >= lo && G >= ro;
    for (k = 1; k <= 8 && ok; k++) {
      var a = ground(x - k), b = ground(x + k);
      if (a < 0 || b < 0) ok = false; else { lr = Math.min(lr, a); rr = Math.min(rr, b); }
    }
    /* (a hole close by, that is: further off, things go on the heap, all in one place) */
    if (ok && G - Math.max(lr, rr) >= 2 && G - Math.max(lr, rr) <= 12 && (d <= TD_DIP_NEAR || !g.tip)) return { x: x, y: G, dip: true };
    /* (the village's heap is somewhere out of the way: not by anybody's door, and not where a pile is lying, which
       would only be heaped up the higher) */
    if (flat || tries > 8 || hasH[x] || tByLump(g, x, L)) continue;
    for (k = -3, lvl = true; k <= 3 && lvl; k++) { var gk = ground(x + k); if (gk < 0 || Math.abs(gk - G) > 2) lvl = false; }
    if (lvl && anew && (tries++, !reachFast(x, G))) lvl = false;
    if (lvl) flat = { x: x, y: G, dip: false };
  }
  var heap = !loose && !noTip && tTipSpot(g, p);
  if (heap) return heap;
  /* (the village's heap: this, if there is none yet, or the old one is full, or nobody can get to it from here) */
  if (flat && anew) { tTipAt(g, flat.x, flat.y, p); flat.tip = true; }   /* (and this armful is the first on it) */
  return flat;
}
/* the village's heap is (x, G) now: g.tip, and its site (kind "heap": nobody builds on it, or plants a tree, or sows
   a field over it, any more than on anybody's house). moved, if there was one before, which was full */
function tTipAt(g: Game, x: number, G, p: Peasant) {
  var s = g.tip && bSite(g, g.tip.site), box = [x - 8, G - TD_HEAP_HIGH - 2, x + 8, G];   /* (and room about it: nobody builds right up against the heap) */
  /* (the old one grown as high as a heap goes: that is news, of a sort) */
  if (s && p && (g.tip.n || 0) >= 3 && tTipFull(g)) feed(g, "the heap is as high as a heap goes. " + p.name + " is starting another", "#d8d0c0", "heap");
  /* (nothing to build: a site with an empty plan, all box) */
  if (!s) s = bNew(g, "heap", null, [], box, { done: true });
  else { s.x0 = box[0]; s.y0 = box[1]; s.x1 = box[2]; s.y1 = box[3]; s.cx = (s.x0 + s.x1 + 1) / 2; s.cy = (s.y0 + s.y1 + 1) / 2; }
  g.tip = { x: x, y: G, site: s.id, n: 0 };   /* (n: armfuls tipped on it) */
}
/* is column x within R of a house */
function tByHouse(g: Game, x: number, R: number) {
  for (var k = 0; k < g.sites.length; k++) { var s = g.sites[k]; if (s.kind === "house" && x >= s.x0 - R && x <= s.x1 + R) return true; }
  return false;
}
/* is column x by a pile lying about (within pad, 12 if not given), or by pile L (the one they are shovelling up): a pile
   is no place for the heap, nor for a pond */
function tByLump(g: Game, x: number, L, pad?: number) {
  pad = pad == null ? 12 : pad;
  if (L && x >= L.x0 - pad && x <= L.x1 + pad) return true;
  for (var k = 0; g.tLumps && k < g.tLumps.length; k++) if (x >= g.tLumps[k].x0 - pad && x <= g.tLumps[k].x1 + pad) return true;
  return false;
}
/* is there a way from where p stands to beside (x, G), where a heap could be tipped from */
function tReach(g: Game, p: Peasant, x: number, G) {
  var here = navHere(g, p);
  return !!here && !!navFind(g, here.x, here.y, function (X, Y) { return Math.abs(X - x) >= 1 && Math.abs(X - x) <= 3 && Math.abs(Y - G) <= 6 && navStand(g, X, Y) === 1; }, x, G - 1);
}
/* is there a way on foot from where p stands to within r columns of (x, y) (and a few rows): dry feet, all the way.
   (a way that swims the lake is no way to send somebody with a bucket) */
function tCanGet(g: Game, p: Peasant, x: number, y: number, r: number) {
  var here = navHere(g, p), path = here && navFind(g, here.x, here.y, function (X, Y) { return Math.abs(X - x) <= r && Math.abs(Y - y) <= 6 && navStand(g, X, Y) === 1; }, x, y);
  for (var k = 0; path && k < path.length; k++) if (navStand(g, path[k].x, path[k].y) !== 1) return false;
  return !!path;
}
/* the heap they have been using (g.tip), while it is not grown into a hill and is still out of everybody's way: things
   in one place. {x, y, dip, tip} or null */
function tTipSpot(g: Game, p: Peasant) {
  var t = g.tip, G;
  if (!t || Math.abs(t.x - p.x) > TD_TIP_FAR || tNo(g, t.x) || hlOn(g, t.x)) return null;
  G = tTipTop(g);
  return G >= 0 ? { x: t.x, y: G, dip: false, tip: true } : null;
}
/* has the village's heap grown as high as a heap goes */
/* (by its height over the ground it was started on: a cone of sand takes the ground beside it up with it) */
function tTipFull(g: Game) {
  var t = g.tip, G = t ? mGround(g, t.x) : -1;
  return G >= 0 && t.y - G > TD_HEAP_HIGH;
}
/* the top of the village's heap, while it is still somewhere to heap things (not grown into a hill, not built over,
   not under water): its row, or -1 once they need a new one. (a heap a long way off from whoever has an armful, or
   that nobody can get to just now, is still the heap) */
function tTipTop(g: Game) {
  /* (the ground from the sky down: somebody standing on the heap is not the top of it) */
  var t = g.tip, G = t ? mGround(g, t.x) : -1;
  if (G < 0) return -1;
  return !tTipFull(g) && tHeapOk(g, t.x, G, 2, true) ? G : -1;   /* (somebody's lantern going up nearby since is no reason to give the heap up) */
}
/* nothing of anybody's near it, nothing wet or hot about it */
function tHeapOk(g: Game, x: number, G, pad: number, own?: boolean) {
  /* (open to the sky: not under a bush, which bGround looks through, and which a handful of sand will not go into) */
  for (var yy = G - 8; yy < G; yy++) if (!AIRY[pCell(g, x, yy)] || P_LEAF[pCell(g, x, yy)]) return false;
  /* (own: the heap itself is somewhere to tip things, the heap being what it is for) */
  for (var k = 0; k < g.sites.length; k++) {
    var s = g.sites[k];
    /* (and not anywhere over the top of one, however much sand is heaped on it: a buried house is still a house.
       galleries underground are another matter) */
    if ((!own || s.kind !== "heap") && x >= s.x0 - pad && x <= s.x1 + pad && G <= s.y1 + pad && (G >= s.y0 - pad || s.kind !== "tunnel")) return false;
  }
  for (var y = G - 3; y <= G + 1; y++) for (var xx = x - 2; xx <= x + 2; xx++) {
    var c = pCell(g, xx, y);
    if (LIQUID[c] || HOT[c] || bMarked(g, xx, y) || c === MAT.DRAIN) return false;
  }
  return true;
}
function tTaskTip(g: Game, p: Peasant, k: Task) {
  if (!tHeld(p)) return k.tipped ? tDumped(g, p, k) : tSwept(g, p, k);
  if (!k.heap) {
    /* (looked for about where they stand, and, if they are up on the roof, about where the ground is under it) */
    var s = bSite(g, k.site);
    k.heap = tHeapSpot(g, p, Math.floor(p.y)) || (s ? tHeapSpot(g, p, s.y1) : null) ||
             tHeapSpot(g, p, Math.floor(p.y), true) || (s ? tHeapSpot(g, p, s.y1, true) : null);
    if (!k.heap) { tDrop(g, p, Math.floor(p.x) + p.dir, Math.floor(p.y)); return iDone(p, false); }
    k.best = null; k.since = 0;   /* (a new walk: how close they got to the roof says nothing about how close they are to this) */
  }
  var h = k.heap, fx = Math.floor(p.x), fy = Math.floor(p.y);
  /* (from beside it, or up the side of the heap a little: a heap grown high has steep sides. an armful tossed onto it
     from a few steps off lands on it all the same) */
  var near = function (x: number, y: number) { return Math.abs(x - h.x) >= 1 && Math.abs(x - h.x) <= (h.tip ? 5 : 3) && Math.abs(y - h.y) <= (h.tip ? 12 : 6); };
  if (!near(fx, fy)) {
    /* (nobody can get there: somewhere else, and after a few of those, wherever they are) */
    if (iWalk(g, p, k, "heap" + h.x, h.x, h.y - 1, near)) {
      /* (the village's heap is not given up because one of them could not find the way to it from where they were:
         this armful goes somewhere else, and only after a few of those is there a new heap) */
      if (h.tip && g.tip) { g.tip.fail = (g.tip.fail || 0) + 1; k.noTip = true; } else tNoGo(g, h.x);
      k.heap = null; k.since = 0; k.best = null;
      if ((k.tries = (k.tries || 0) + 1) > 2) { tDrop(g, p, fx + p.dir, fy); return iDone(p, false); }
    }
    return false;
  }
  p.dir = h.x + 0.5 < p.x ? -1 : 1;
  k.act++;
  p.pose = (k.act % 10) < 5 ? "hammerA" : "hammerB";
  if (k.act % 10 !== 5) return true;
  /* a handful into the hole (or on the heap): the first air over the ground there, or either side if it is piled up */
  /* (no room for any more there: the rest goes down where they are, and only what went on the heap is a heap) */
  if (!tTip(g, p, k, h.x) && !tTip(g, p, k, h.x + p.dir)) { tDrop(g, p, fx + p.dir, fy); return k.tipped ? tDumped(g, p, k) : iDone(p, false); }
  return true;
}
/* one handful of what they carry into the air over the ground at column x: false if there is no room for it there */
function tTip(g: Game, p: Peasant, k: Task, x: number) {
  var G = bGround(g, x, k.heap.y), c, j;
  if (G < 1) return false;
  j = (G - 1) * g.gw + x;
  if (!AIRY[g.m[j]] || pBody(g, x, G - 1)) return false;
  c = p.sweep.pop();
  k.tipped = (k.tipped || 0) + 1;
  var qa = heatQ(g, j);
  g.m[j] = c.m; g.aux[j] = 0; g.sh[j] = c.sh; g.vy[j] = 0;
  heatSetQ(g, j, qa + c.q);
  g.fx.thud++;
  pChips(g, x + 0.5, G - 0.5, 2, [SAND_PAL[c.m][0], SAND_PAL[c.m][120]]);
  if (g.tGround) g.tGround[x] = mGround(g, x);   /* (a hole filled in, a heap grown: that is the ground now, not a pile) */
  return true;
}
/* whatever is left in their arms, down where they are (they could not get to the heap, the job ran out, or something
   came up): into the air about them, as a spilt bucket goes (ideas.ts iSpill) */
function tDrop(g: Game, p: Peasant, x: number, y: number, force?) {
  if (!tHeld(p)) return;
  /* (not on somebody's roof, or floor, or bridge, or the step of their door, where it came from: it is held on to until
   they are a few steps clear of it) */
  if (!force && bSiteAround(g, Math.floor(p.x), Math.floor(p.y), null, 4)) return;
  var keep = p.pail;
  p.pail = p.sweep;
  iSpill(g, p, !!force, x, y - 1);
  p.sweep = p.pail; p.pail = keep;
}
/* an armful and no sweeping job (they got hungry, the alarm went, they died): it goes down where they are, as a full
   bucket does (iPail), once they are off anybody's roof or floor. a new sweeping job takes it along to be tipped */
function tCarry(g: Game, p: Peasant) {
  if (!tHeld(p) || (p.task && p.task.kind === "tidy" && !p.dead)) { p.sweepT = 0; return; }
  /* (and a village built up all round, nowhere clear of anybody's door: after a while, wherever they are, but on a roof) */
  p.sweepT = (p.sweepT || 0) + 1;
  var tired = p.sweepT > 600 && !bSiteAround(g, Math.floor(p.x), Math.floor(p.y), null, 2);   /* (not on the eaves either) */
  tDrop(g, p, Math.floor(p.x) + p.dir, Math.floor(p.y), p.dead || tired);
}
/* all of it tipped where it was going: the news, the first time, and a hole filled level is worth a word */
function tDumped(g: Game, p: Peasant, k: Task) {
  var h = k.heap, level = false;
  g.tidied = (g.tidied || 0) + 1;
  if (h && h.dip) {
    g.filled = (g.filled || 0) + 1;
    var G = bGround(g, h.x, h.y), a = bGround(g, h.x - 2, h.y), b = bGround(g, h.x + 2, h.y);
    level = G >= 0 && a >= 0 && b >= 0 && G <= Math.max(a, b);
  }
  var what = k.lump ? tLumpLabel(g, k.lump) : bSite(g, k.site) ? bLabel(bSite(g, k.site)) : "the roof";
  var heaped = h && !h.dip && g.tip && Math.abs(g.tip.x - h.x) <= 2;
  if (heaped) { g.tipped = (g.tipped || 0) + 1; g.tip.fail = 0; g.tip.n = (g.tip.n || 0) + 1; }
  if (g.tidied === 1) g.cleanNewsT = g.tick + 600;   /* (one line of news at a time: not this and "swept it clean" too) */
  if (g.tidied === 1) feed(g, p.name + (k.lump ? " shovelled up " : k.drift ? " dug the sand away from the door of " : " swept the sand off ") + what + (h && h.dip ? " and filled in a hole with it" : heaped ? " and tipped it on a heap, out of the way" : " and tipped it out of the way"), "#d8d0c0", "tidy");
  else if (heaped && !g.got.heap && g.tip.n >= 3) { g.cleanNewsT = g.tick + 600; achieve(g, "heap"); feed(g, "the village has a heap now. " + p.name + " stuck a stick in it, so everybody knows. everything goes on the heap", "#d8d0c0", "heap"); }
  else if (level && g.tick > (g.levelNewsT || 0)) { g.levelNewsT = g.tick + 4000; feed(g, p.name + " filled a hole in with " + (k.lump ? what : "the sweepings off " + what) + ". level ground", "#d8d0c0", "fill"); }
  if (p.sayT <= 0 && Math.random() < 0.6) pSay(g, p, level ? "tidyLevel" : h && h.dip ? "tidyFill" : heaped ? "tidyHeap" : "tidyAway");
  p.bored = Math.max(0, p.bored - 200);
  tTidyCheer(g);
  /* and back up for the next armful, while there is any left up there (a few trips, then somebody else's turn) */
  /* (a pile is a bigger job than a roof: twice the trips) */
  var more = k.trips < (k.lump ? TD_TRIPS * 2 : TD_TRIPS) && tNext(g, p, k, 200);
  if (more) {
    k.trips++; k.tipping = false; k.heap = null; k.tipped = 0; k.tries = 0; k.t = 0; k.best = null; k.since = 0;
    k.x = more.x; k.y = more.y; k.drift = more.drift;
    return true;
  }
  return tSwept(g, p, k);
}

/* -------------------------------------------------------------------
   DRAWING
   ------------------------------------------------------------------- */
var TD_STICK = hex32("#7a5228"), TD_RAG = hex32("#d8483a"), TD_RAG_D = hex32("#a83428");
/* the village's heap, once it is one (THE HEAP): a stick stuck in the top of it, with a rag tied on, so everybody knows
   where things go. it goes up as the heap does */
function tDraw(g: Game) {
  var t = g.tip;
  if (!t || (t.n || 0) < 3) return;   /* (three armfuls on it, and it is a heap) */
  var G = bGround(g, t.x, t.y), y, f = (g.tick >> 4) & 1;
  if (G < 4) return;
  for (y = G - 6; y < G; y++) if (!AIRY[pCell(g, t.x, y)] && !P_LEAF[pCell(g, t.x, y)]) return;   /* (buried, or under something: no stick) */
  for (y = G - 6; y < G; y++) iPut(g, t.x, y, TD_STICK);
  /* (the rag, flapping: three cells out and two down, the far end lifting and dropping) */
  iPut(g, t.x + 1, G - 6, TD_RAG); iPut(g, t.x + 1, G - 5, TD_RAG_D);
  iPut(g, t.x + 2, G - 6 + f, TD_RAG); iPut(g, t.x + 2, G - 5 + f, TD_RAG_D);
  iPut(g, t.x + 3, G - 6 + 2 * f, f ? TD_RAG_D : TD_RAG);
}
