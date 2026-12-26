/* =====================================================================
   PLEASAND  --  test/skyward.js

   villages that build up (skyward.ts, docs/ambitious-platforms-plan.md
   §7.2, milestone 1): the idea soon after storeys, the cane beds, the
   village's own plan every SKY_EVERY ticks, ladders that can be walked
   to, and no fatal steps. each with the flag on and, where it says so,
   off. required by test/run.js
   ===================================================================== */
"use strict";

const H = require("../harness");
const SKY = require("../harness/skyward.js");
const foodSurvey = require("../harness/skyward-food.js");
const routes = require("../harness/skyward-routes.js");
module.exports = function (test, check, sim) {
  function act(w, s, what) { w.curDo(w.g, "cur:" + what + ":s:" + s.id); }
  function finish(w, s) {
    act(w, s, "raise");
    check(s.done && w.curWhole(w.g, s), "unfinished " + s.id + " " + s.kind);
    return s;
  }
  function stand(p, x, y) {
    Object.assign(p, { x: x + 0.5, y, state: "walk", sleep: 0, tired: 0, hunger: 0, cold: 0, task: null,
      climb: null, rope: null, falling: false, idle: 0, jumping: false, vy: 0, taskCD: 0, loftRest: 0, nav: null, dead: false });
  }
  /* test/lofts.js's town: a flat valley of stone at row 112 with a house
     for its only resident on a deck at row 100 (on the ground for width
     zero). q and z stand by, off the books. It is spring and time for a
     look at the plan. With forest, it knows forestry and its woods are gone. */
  function town(d = -1, width = 19, forest = false, gw = 272) {
    let w = sim.load(7, { gw }), g = w.g, M = w.MAT;
    w.sandClear(g);
    let [p, q, z] = g.peasants;
    g.ducks = []; g.peasants = [p]; g.know = { deck: "TEST", storey: "TEST" };
    if (forest) g.know.forest = "TEST"; g.wAny = true;
    for (let x = 0; x < g.gw; x++) w.sandPlace(g, 112 * g.gw + x, M.STONE);
    for (let a of [p, q, z]) { stand(a, 65, 111); a.home = 0; a.logs = 0; a.boards = 0; }
    let base = width ? finish(w, w.plCommit(g, null, w.plPlan(g, 80, width, d, true, {}, 100))) : null;
    let house = base ? finish(w, w.bSite(g, base.house)) : finish(w, w.bHousePlan(g, p, 30, 112, [], []));
    p.task = null;
    g.tick = 6000; g.seasonStart = 6000;
    w.heatReset(g);
    function put(x, y, v) { w.sandPlace(g, y * g.gw + x, v); }
    return { w, g, M, p, q, z, base, house, put };
  }
  function decks(g) { return g.sites.filter(s => s.kind === "deck"); }

  /* The stone was level at row 112 when the platform was built. */
  function erode(T, x, depth, ground = T.M.SAND) {
    for (let k = 0; k < depth; k++) T.put(x, 112 + k, T.M.EMPTY);
    T.put(x, 112 + depth, ground);
    if (ground === T.M.SAND) T.put(x, 113 + depth, T.M.STONE);
  }

  test("skyward: a newcomer walks in on settled ground, even with snow falling past a high room", () => {
    let { w, g, M, put } = town(-1, 0), x = 4;
    g.sites.push({ kind: "house", done: true, y1: 46 });
    for (let material of [M.SNOW, M.SAND]) {
      put(x, 22, material);
      put(x, 23, material);
      w.eval("SKY_SAFETY = false");
      check(w.pArriveY(g, x) === 22, "did not reproduce the high arrival");
      w.eval("SKY_SAFETY = true");
      check(w.pArriveY(g, x) === 112 && w.pFirstGround(g, x) === -1, "picked a falling cell");
      put(x, 24, M.STONE);
      check(w.pArriveY(g, x) === 22 && w.pFirstGround(g, x) === 22, "lost a settled ledge");
      put(x, 24, M.EMPTY);
    }
  });

  test("skyward: a side rail below the centre is no way down for a builder", () => {
    for (let d of [-1, 1]) {
      let T = town(d), { w, g, base, p } = T;
      let x = base.lad, floor = base.fy;
      erode(T, x + d, 1);
      w.skyStep(g);
      finish(w, base);
      check(w.bLadderMid(g, x + d, floor + 1) === x, "no longer rail");
      stand(p, x, floor);
      check(!w.bLadderDown(g, p, x + d, floor) && !p.climb, "started a descent from the bottom");
      w.eval("SKY_SAFETY = false");
      check(w.bLadderDown(g, p, x + d, floor), "lost the old descent");
      w.eval("SKY_SAFETY = true");
      stand(p, x, floor - 1);
      check(w.bLadderDown(g, p, x + d, floor - 1), "missed a real centre rung");
    }
  });

  test("skyward: the way through a narrow hatch with water over it is down the ladder", () => {
    for (let d of [-1, 1]) {
      let { w, g, M, base, put } = town(d);
      let x = base.lad, y = base.P - 1;
      put(x + 2 * d, y + 1, M.PLANK);
      for (let dx = -2; dx <= 2; dx++) put(x + dx, y, M.WATER);
      function ways() {
        let moves = [];
        w.navEdges(g, x + d, y, (a, b, cost, move) => {
          if (a === x && b === base.fy) moves.push(move);
        });
        return moves;
      }
      w.eval("SKY_SAFETY = false");
      check(ways().includes(w.NAV_DROP), "missing the old shortcut");
      w.eval("SKY_SAFETY = true");
      let moves = ways();
      check(moves.includes(w.NAV_LADDER) && !moves.includes(w.NAV_DROP), "walked back and forth over the hatch");
      put(x, y, M.EMPTY);
      check(ways().includes(w.NAV_DROP), "closed a dry hatch");
      put(x, y, M.WATER);
      put(x + 2 * d, y + 1, M.EMPTY);
      check(ways().includes(w.NAV_DROP), "closed the open end of a deck");
    }
  });

  test("skyward: after the thaw take the lift down instead of paddling across its head", () => {
    for (let d of [-1, 1]) {
      let { w, g, M, p, put } = town(-1, 0);
      stand(p, 160, 111);
      check(w.mPlanTower(g, p), "no lookout");
      finish(w, g.sites.at(-1));
      check(w.mPlanLift(g, p), "no lift");
      let lift = finish(w, g.sites.at(-1)), x = lift.col, y = lift.top - 1;
      let down = () => w.navFind(g, x + d, y, (a, b) => a === x && b === lift.bot, x, lift.bot, 12000)?.[0].m;
      check(down() === w.NAV_DROP, "lost the dry shortcut");
      for (let a = x - 2; a <= x + 2; a++) for (let b = y; b >= y - 2; b--)
        if (w.pCell(g, a, b) === M.EMPTY) put(a, b, M.WATER);
      w.eval("SKY_SAFETY = false");
      check(down() === w.NAV_DROP, "missing the old shortcut");
      w.eval("SKY_SAFETY = true");
      check(down() === w.NAV_LADDER, "tried to fall through the flooded shaft");
      stand(p, x + d, y);
      Object.assign(p, { dir: -d, hunger: 15000, ropeCD: 3000 });
      put(x + 10 * d, 111, M.BREAD);
      check(w.pFoodTask(g, p) && p.task.kind === "eat", "missed the loaf below");
      for (let t = 0; t < 600 && p.hunger >= 15000 && !p.dead; t++) sim.step(w, 1);
      check(!p.dead && p.hunger < 15000 && p.y === 111, "still at the head of the lift");
    }
  });

  test("skyward: builders cross the lower landing when the work is farther down", () => {
    for (let d of [-1, 1]) {
      let T = town(d), { w, g, M, base, p } = T;
      let upper = floorOn(T, base), x = upper.lad, y = upper.fy;
      let col = x + d * 4;
      let job = w.bNew(g, "lamp", p, [w.bE(g, col, 111, M.PLANK, 1)], [col, 111, col, 111]);
      function start() {
        stand(p, x, y - 2);
        p.boards = 2;
        p.task = { kind: "build", site: job.id, t: 0, act: 0, idle: 0, wait: 0 };
        w.bTaskBuild(g, p, p.task);
      }
      w.eval("SKY_SAFETY = false");
      start();
      check(p.climb?.dir === 1, "did not reproduce the short descent");
      w.eval("SKY_SAFETY = true");
      start();
      check(!p.climb, "took a short flight instead of walking across to the ground ladder");
      check(w.bWorkDown(g, x, y - 2, y), "work within reach at the foot of the ladder");
    }
  });

  test("skyward: a swimmer can breathe at the ladder in a flooded gallery", () => {
    for (let d of [-1, 1]) {
      let { w, g, M, put, p } = town(-1, 0), x = 90;
      for (let y = 100; y <= 111; y++) {
        put(x - 3 * d, y, M.STONE);
        for (let k = -2; k <= 0; k++) put(x + k * d, y, M.LADDER);
        for (let k = 1; k <= 6; k++) put(x + k * d, y, y < 102 ? M.STONE : M.WATER);
        put(x + 7 * d, y, M.STONE);
      }
      let at = x + 5 * d, air = no => w.pAirDir(g, at, 110, no || 0);
      for (let flag of ["SKYWARD", "SKY_SAFETY", "HARDY"]) {
        w.eval(flag + " = false");
        check(!air(), "found the dry shaft with " + flag + " off");
        w.eval(flag + " = true");
      }
      check(air() === -d && !air(-d), "wrong way to the ladder or ignored a blocked route");
      for (let v of [M.STONE, M.ACID]) {
        put(x + 2 * d, 106, v);
        check(!air(), "swam through a hazard");
        put(x + 2 * d, 106, M.WATER);
      }
      for (let k = -2; k <= 0; k++) put(x + k * d, 103, M.WATER);
      check(!air(), "a flooded ladder gave air");
      for (let k = -2; k <= 0; k++) put(x + k * d, 103, M.LADDER);
      stand(p, at, 110);
      p.breath = 180;
      for (let t = 0; t < 180 && !p.dead && p.breath < w.P_BREATH; t++) sim.step(w, 1);
      check(!p.dead && p.breath === w.P_BREATH, "the swimmer never caught breath");
    }
  });

  test("skyward: a bank rising under a bridge can hide the surface from a swimmer", () => {
    for (let d of [-1, 1]) {
      let { w, g, M, put, p } = town(-1, 0), x = 90;
      for (let y = 100; y <= 111; y++) {
        put(x - 2 * d, y, M.STONE);
        for (let k = -1; k <= 6; k++) put(x + k * d, y, y < 102 ? M.PLANK : M.WATER);
        for (let k = 7; k <= 12; k++) put(x + k * d, y, y < 102 ? M.EMPTY : y < 109 ? M.WATER : M.STONE);
        put(x + 13 * d, y, M.STONE);
      }
      let air = no => w.pAirDir(g, x, 110, no || 0);
      w.eval("SKY_SAFETY = false");
      check(!air(), "the bank was low enough to see past");
      w.eval("SKY_SAFETY = true");
      check(air() === d && !air(d), "missed the shallows or ignored a blocked way");
      for (let y = 102; y <= 111; y++) put(x + 3 * d, y, M.STONE);
      check(!air(), "swam through a wall");
      for (let y = 102; y <= 111; y++) put(x + 3 * d, y, M.WATER);
      stand(p, x, 110);
      p.breath = 180;
      for (let t = 0; t < 180 && !p.dead && p.breath < w.P_BREATH; t++) sim.step(w, 1);
      check(!p.dead && p.breath === w.P_BREATH, "did not swim out from under the bridge");
    }
  });

  test("skyward: builders let a suspended ground ladder down to the bank, one paid rung at a time", () => {
    for (let d of [-1, 1]) {
      let T = town(d, 27), { w, g, M, base: s, p } = T;
      let first = s.plan.length;
      for (let k = -1; k <= 1; k++) erode(T, s.lad + k, 4 + k * d);
      check(SKY.audit(w, g).hanging4 === 1 && !w.bNext(g, s, null), "the gap isn't under a finished ladder");
      p.sleep = 300;  // no new floor in the intervening look
      g.tick += 300;
      w.skyStep(g);
      check(decks(g).length === 1 && s.done && s.plan.length === first, "opened early");
      p.sleep = 0;
      g.tick += 300;
      w.skyStep(g);
      let add = s.plan.slice(first);
      check(!s.done && s.repair && s.last === g.tick && add.length === 12, "did not reopen the whole flight");
      check(s.fy === 116 && s.y1 === 116, "the plan still ends above the bank");
      check(add.every(e => e.v === M.LADDER && g.m[e.i] === M.EMPTY && g.bmark[e.i] &&
        e.a === e.i % g.gw - s.lad + 1 && e.drive && e.rd === w.PL_DIG), "free, unclaimed or crooked rung");
      check(Math.abs(w.bNeed(g, s, "wood") - 4) < 1e-5, "wood bill");
      w.skyStep(g);
      check(s.plan.length === first + 12, "counted the same air twice");
      s.stock = { wood: 4 };
      for (let k = 0; k < add.length; k++) {
        let e = w.bNext(g, s, null);
        check(e && add.includes(e), "the new rung was missing from the work list");
        w.bPlace(g, s, e, p);
      }
      check(w.bFinished(g, s) && Math.abs(s.stock.wood) < 1e-5, "ladder unfinished or wood unspent");
      w.bFinish(g, s, p);
      for (let k = -1; k <= 1; k++) {
        let x = s.lad + k, y = 116 + k * d;
        check(w.pCell(g, x, y - 1) === M.LADDER && w.pCell(g, x, y) === M.SAND, "buried or short rung");
      }
      check(!SKY.audit(w, g).airDecks && w.curWhole(g, s), "still hanging");
      w.curRaze(g, s);
      check(!add.some(e => g.bmark[e.i]), "a razed foot still owns the bank");
    }
  });

  test("skyward: a shallow gap gets time to settle and a repair waits for food and the other floor", () => {
    let T = town(), { g, w, base: s, p } = T;
    let n = s.plan.length;
    erode(T, s.lad - 1, 1);
    erode(T, s.lad, 1);
    s.last = g.tick - 600;
    check(!w.skyLowerFeet(g, s, g.sites.indexOf(s)), "no time to settle");
    check(s.done && s.plan.length === n && s.y1 === 111, "reopened a new floor over a loose row");
    g.tick += 600;
    p.hunger = 2 * w.P_HUNGRY;
    w.skyStep(g);
    check(s.done && s.plan.length === n, "took the only worker away from food");
    p.hunger = 0;
    let next = w.plCommit(g, null, w.loftPlan(g, s, "home", true));
    w.skyStep(g);
    check(s.done && s.plan.length === n && !next.done, "started a second job");
    finish(w, next);
    w.skyStep(g);
    check(s.repair && s.plan.length === n + 2, "failed to extend the rails when the builders were free");
  });

  test("skyward: an idle first cane bed can wait out the frost over one row of air", () => {
    for (let why of ["thaw", "deeper", "second bed"]) {
      let T = town(-1, 0), { w, g } = T;
      function make(x) {
        let s = w.plCommit(g, null, w.plPlan(g, x, 19, -1, true, {}, 100));
        s.cane = true;
        return finish(w, s);
      }
      let s = make(110), n = s.plan.length;
      g.tick += w.SKY_REST;
      g.seasonStart = g.tick - w.SEASON_TICKS;
      erode(T, s.lad, 1);
      let repair = () => w.skyLowerFeet(g, s, g.sites.indexOf(s));
      check(!repair() && s.done && s.plan.length === n, "spent the first boards in winter");
      if (why === "thaw") g.seasonStart = g.tick;
      if (why === "deeper") erode(T, s.lad, 2);
      if (why === "second bed") make(180);
      check(repair() && s.repair && s.plan.length > n, "kept waiting after " + why);
    }
  });

  test("skyward: a post follows eroded ground without touching its neighbour or a field", () => {
    let T = town(-1, 27), { w, g, M, base: s, p } = T;
    let x = s.plan.find(e => e.v === M.TRESTLE).i % g.gw;
    let first = s.plan.length, fy = s.fy;
    erode(T, x, 6, M.STONE);
    erode(T, x + 1, 2, M.CROP);
    w.skyStep(g);
    let add = s.plan.slice(first);
    check(s.repair && s.y1 === 117 && s.fy === fy && add.length === 6, "post or ladder depth");
    check(add.every(e => e.i % g.gw === x && e.v === M.TRESTLE && e.a === 0 && e.ph === w.PL_PH_TOP &&
      e.drive && e.rd === w.PL_LEG + 1 && g.bmark[e.i]), "lost the post's shape or reach");
    check(w.bNeed(g, s, "wood") === 3 && w.pCell(g, x + 1, 114) === M.CROP, "dug up a field or gave away wood");
    s.stock = { wood: 3 };
    for (let e of add) w.bPlace(g, s, e, p);
    check(w.bFinished(g, s) && w.pCell(g, x, 117) === M.TRESTLE && w.pCell(g, x, 118) === M.STONE, "missed the new bank");
    w.bFinish(g, s, p);
    g.tick += 600;
    w.skyStep(g);
    check(s.done && s.plan.length === first + 6, "reopened a sound post");
    check(!SKY.audit(w, g).orphans, "an owned brace counted as a stray");
    s.plan.pop();
    check(SKY.audit(w, g).orphans === 1, "the audit missed a loose brace below the last rung");
  });

  test("skyward: a builder on the boards can lower even the longest post to the new bank", () => {
    let T = town(-1, 0), { w, g, M, p } = T;
    let r = w.plPlan(g, 110, 19, -1, true, {}, 112 - w.PL_LEG);
    let s = finish(w, w.plCommit(g, null, r)), n = s.plan.length;
    let x = s.plan.find(e => e.v === M.TRESTLE).i % g.gw;
    erode(T, x, 6, M.STONE);
    stand(p, x, s.P - 1);
    check(w.skyLowerFeet(g, s, g.sites.indexOf(s)) && s.plan.length === n + 6, "no repair");
    s.stock = { wood: 3 };
    for (let e of s.plan.slice(n)) {
      check(w.bNext(g, s, p) === e && w.bReach(g, p, e), "brace out of reach from the deck");
      w.bPlace(g, s, e, p);
    }
    check(w.bFinished(g, s) && w.pCell(g, x, 117) === M.TRESTLE, "failed to finish the repair");
  });

  test("skyward: feet wait for a short dry gap, an intact frame and a clear claim", () => {
    let T = town(), { w, g, M, base: s, put } = T;
    let x = s.lad, n = s.plan.length, mark = 113 * g.gw + x;
    T.p.sleep = 300;  // keep this the only deck while the bank changes
    function refused(why) {
      w.skyStep(g);
      check(decks(g).length === 1 && s.done && !s.repair && s.plan.length === n && s.fy === 111 && s.y1 === 111 && !g.bmark[mark], why);
    }
    for (let ground of [M.WATER, M.LAVA, M.ICE, M.SNOW, M.PACKSNOW, M.ASH, M.SAPLING, M.CROP, M.DRAIN, M.BREAD, M.MUD]) {
      erode(T, x, 3, ground);
      refused("built on " + ground);
    }
    erode(T, x, 7);
    refused("went too deep");
    erode(T, x, 3);
    for (let below of [M.EMPTY, M.WATER]) {
      put(x, 116, below);
      refused("rested a rung on falling sand");
    }
    put(x, 116, M.STONE);
    put(x, 113, M.WATER);
    refused("drove a new rung into a puddle");
    put(x, 113, M.EMPTY);
    g.bmark[mark + g.gw] = 1;
    refused("took a marked cell");
    g.bmark[mark + g.gw] = 0;
    let claim = w.bNew(g, "tunnel", null, [w.bE(g, x, 113, M.EMPTY, 1)], [x, 113, x, 113]);
    refused("filled another plan's empty cell");
    g.sites.splice(g.sites.indexOf(claim), 1);
    let kiln = w.bNew(g, "furnace", null, [w.bE(g, x + 1, 113, M.BRICK, 1)], [x + 1, 113, x + 1, 113]);
    refused("brushed up against a furnace");
    w.bRemove(g, g.sites.indexOf(kiln));
    put(x, 111, M.EMPTY);
    refused("extended a missing rung");
    put(x, 111, M.LADDER);
    put(s.xb, 114, M.EMBER);
    refused("reserved a foot when the inspection was deferred");
    put(s.xb, 114, M.EMPTY);
    for (let key of ["handH", "handD", "handX", "burning", "below", "span"]) {
      s[key] = 1;
      refused(key);
      delete s[key];
    }
    w.eval("SKY_FEET = false");
    refused("old recording");
    w.eval("SKY_FEET = true; SKYWARD = false");
    w.plStep(g);
    check(s.done && s.plan.length === n, "flag off");
    T.p.sleep = 0;
    w.eval("SKYWARD = true");
    w.plStep(g);
    check(!s.done && s.repair && s.plan.length === n + 3, "never tried again");
  });

  test("skyward: two posts meeting at the far end of a plot share the same column of braces", () => {
    let { w, g, M } = town(1, 0);
    let r = w.plPlan(g, 120, 19, 1, false, {}, 100);
    check(r.legs.length === 2 && r.legs[0].x === r.legs[1].x + 1, "posts do not meet");
    w.eval("SKY_BRACES = false");
    let old = w.plFrame(g, r, M.PLANK);
    w.eval("SKY_BRACES = true");
    let s = finish(w, w.plCommit(g, null, r));
    check(old.length - s.plan.length === 11 && SKY.auditClean(SKY.audit(w, g)), "two claims to a brace");
    s.plan = old;
    let save = w.saveDocument(g);
    w.saveLoad(g, save);
    let post = w.bSite(g, s.id).plan.filter(e => e.v === M.TRESTLE);
    check(post.length === 33 && post.every(e => g.m[e.i] === e.v && g.bmark[e.i]), "damaged an existing support");
    check(SKY.auditClean(SKY.audit(w, g)), "loaded both claims");
    let outer = w.bSite(g, s.id), rail = outer.plan.findIndex(e => e.v === M.LADDER && e.i % g.gw === outer.xb + 3);
    check(rail >= 0, "missing the outside rail");
    outer.plan.splice(rail, 1);
    check(SKY.audit(w, g).orphans === 1, "the audit missed a loose rung beyond the boards");
  });

  test("skyward: a street's first post starts below its steps, including on the left bank", () => {
    for (let d of [-1, 1]) {
      let { w, g, M, base, put } = town(d, 27);
      let near = d < 0 ? base.xb + 1 : base.xa - 1, xa = d < 0 ? near : near - 23;
      for (let k = 2; k <= 17; k++) put(near - d * k, 108, M.SAPLING);
      let r = w.plJoinAt(g, base, xa, xa + 23, base.P - 3, -d, { street: true, joined: true });
      check(r?.rise.length === 3 && Math.abs(r.legs[0].x - near) <= 1, "post did not move to the step");
      w.eval("SKY_BRACES = false");
      let old = w.plFrame(g, r, M.PLANK);
      check(old.length - new Set(old.map(e => e.i)).size === 3, "missing the old double claim");
      g.sites.push({ kind: "deck", plan: old });
      check(SKY.audit(w, g).overlap === 3, "the audit missed a duplicate in a single plan");
      g.sites.pop();
      w.eval("SKY_BRACES = true");
      let s = w.plCommit(g, null, r);
      check(s.plan.length === old.length - 3 && new Set(s.plan.map(e => e.i)).size === s.plan.length, "steps and leg share a cell");
      finish(w, s);
      check(!SKY.audit(w, g).missing && w.pCell(g, near, base.P + 1) === M.TRESTLE, "missing brace");
      for (let y of r.rise) check([M.PLANK, M.BRICK].includes(w.pCell(g, near, y)), "lost the rise");
      /* The three conflicting entries in an older save describe no
         actual braces. Loading must preserve the steps and their marks. */
      s.plan = old;
      let save = w.saveDocument(g);
      w.eval("SKY_BRACES = false");
      w.saveLoad(g, save);
      check(SKY.audit(w, g).missing === 3, "changed the original recording");
      w.eval("SKY_BRACES = true");
      w.saveLoad(g, save);
      check(SKY.auditClean(SKY.audit(w, g)), "the saved post still overlaps the steps");
      for (let y of r.rise) check(w.bMarked(g, near, y) && w.pCell(g, near, y) === M.PLANK, "lost a saved board");
    }
  });

  test("skyward: at a village look a drift is swept off the ladder and its landing in either direction", () => {
    for (let d of [-1, 1]) {
      let { w, g, M, base, put } = town(d, 27);
      let x = base.lad, y = base.P, landing = x - 2 * d;
      check(routes.survey(w, g).connected === 1, "there is a ladder up and back");
      put(landing, y - 1, M.SNOW);
      check(!routes.survey(w, g).connected, "a rope or hook counted as a walk");
      for (let k = 1; k <= 4; k++) put(x, y - k, M.PACKSNOW);
      put(x + d, y - 1, M.SNOW);
      put(x + d, y - 2, M.SNOW);
      put(landing - d, y - 1, M.SNOW);
      put(landing - 2 * d, y - 1, M.SNOW);
      put(x - d, y - 4, M.SNOW);
      put(x, y - 5, M.SNOW);
      put(x + 2 * d, y - 1, M.SNOW);
      g.tick += 270;
      w.plStep(g);
      check(w.pCell(g, landing, y - 1) === M.SNOW, "swept between looks");
      g.tick += 30;
      w.plStep(g);
      for (let [a, b] of [[landing, y - 1], [landing - d, y - 1], [x, y - 4], [x + d, y - 2]])
        check(w.pCell(g, a, b) === M.EMPTY, "drift left at " + [a, b]);
      for (let [a, b] of [[landing - 2 * d, y - 1], [x, y - 5], [x + 2 * d, y - 1], [x - d, y - 4]])
        check(w.pCell(g, a, b) === M.SNOW, "swept outside the landing at " + [a, b]);
      check(!routes.survey(w, g).connected, "climbed through the fifth row overhead");
      put(x, y - 5, M.EMPTY);
      check(routes.survey(w, g).connected === 1, "the way up and back did not reopen");
    }
  });

  test("skyward: sweeping only clears snow at a finished ladder in use", () => {
    let { w, g, base, M, put } = town(), x = base.lad, y = base.P - 1;
    put(x, y, M.SNOW);
    for (let key of ["SKYWARD", "SKY_SNOW"]) {
      w.eval(key + " = false");
      w.plStep(g);
      check(w.pCell(g, x, y) === M.SNOW, key + " off");
      w.eval(key + " = true");
    }
    delete g.know.deck;
    w.plStep(g);
    check(w.pCell(g, x, y) === M.SNOW, "before the idea");
    g.know.deck = "TEST";
    for (let key of ["done", "repair", "burning", "handH", "handD", "handX"]) {
      let was = base[key];
      base[key] = key !== "done";
      w.skyStep(g);
      base[key] = was;
      check(w.pCell(g, x, y) === M.SNOW, "swept with " + key);
    }
    for (let v of [M.SAND, M.ICE, M.WATER, M.ASH, M.BRICK]) {
      put(x, y, v);
      w.skyStep(g);
      check(w.pCell(g, x, y) === v, "lost material " + v);
    }
    put(x, y + 3, M.SNOW);
    w.skyStep(g);
    check(w.pCell(g, x, y + 3) === M.EMPTY, "a missing rung filled with snow");
  });

  test("skyward: the short ladders joining a street are swept at the higher end", () => {
    for (let dy of [-6, 6]) {
      let { w, g, base, M, put } = town(-1, 27);
      let r = w.plJoinAt(g, base, base.xb + 1, base.xb + 19, base.P + dy, 1, { street: true, joined: true });
      let s = finish(w, w.plCommit(g, null, r));
      check(s.lad === -1 && r.jl.hang === (dy > 0), "expected a street ladder");
      let x = r.jl.cx - 2 * Math.sign(dy), y = r.jl.top - 1;
      put(x, y, M.SNOW);
      w.skySweep(g, s);
      check(w.pCell(g, x, y) === M.EMPTY && routes.survey(w, g).connected === 2, "blocked step " + dy);
    }
  });

  test("skyward: the ladder to a lone cane bed is swept when its crop is ready", () => {
    let T = town(-1, 0), { w, g, M, put } = T;
    let s = w.plCommit(g, null, w.plPlan(g, 150, 19, 1, false, {}));
    s.cane = true;
    finish(w, s);
    let x = s.lad - 2, y = s.P - 1;
    put(x, y, M.SNOW);
    w.skySweep(g, s);
    check(w.pCell(g, x, y) === M.SNOW, "a visit to an empty bed");
    grow(T, s, 1200);
    check(poles(T, s) > 0, "no pole to cut");
    w.skySweep(g, s);
    check(w.pCell(g, x, y) === M.EMPTY, "cutters still need a rope");
  });

  test("skyward: winter access requires both ladder directions, a solid foot and a finished floor", () => {
    let { w, g, M, base, put } = town();
    for (let dir of [-1, 1]) {
      let oneWay = Object.create(w);
      oneWay.navEdges = (g, x, y, add) => {
        w.navEdges(g, x, y, (nx, ny, cost, move) => {
          if (move !== w.NAV_LADDER || Math.sign(ny - y) === dir) add(nx, ny, cost, move);
        });
      };
      check(!routes.survey(oneWay, g).connected, "accepted a one-way ladder " + dir);
    }
    let upper = w.plCommit(g, null, w.loftPlan(g, base, "home", true));
    check(routes.survey(w, g).floors === 1, "an unfinished floor counted");
    finish(w, upper);
    check(routes.survey(w, g).connected === 2, "lost a floor from the round trip");
    /* A walker can straddle a single absent cell. */
    for (let x = base.lad - 1; x <= base.lad + 1; x++) put(x, base.fy + 1, M.WATER);
    check(!routes.survey(w, g).connected, "swimming counted as walking");
    for (let x = base.lad - 1; x <= base.lad + 1; x++) put(x, base.fy + 1, M.EMPTY);
    check(!routes.survey(w, g).connected, "started on an unsupported ladder");
    upper.repair = true;
    check(routes.survey(w, g).floors === 1, "floor under repair counted");
    upper.repair = false;
    upper.span = [base.id, base.id + 1];
    check(routes.survey(w, g).floors === 1, "bridge counted as another floor");
  });

  test("skyward: builders caught in water on the washing can duck into a dry flat", () => {
    for (let d of [-1, 1]) {
      let { w, g, M, p, put } = town(), x = 56, door = x + d;
      put(door, 102, M.BRICK);
      for (let y = 103; y <= 111; y++) put(door, y, M.DOOR);
      for (let y = 103; y <= 107; y++) put(x, y, M.WATER);
      put(x, 108, M.LINEN);
      stand(p, x, 110);
      Object.assign(p, { x: x + (d > 0 ? 0.96 : 0.04), swimming: true, breath: 120, dir: d });
      for (let [cx, y, bad, old] of [[door, 106, M.GLASS, M.DOOR], [x, 111, M.PLANK, M.EMPTY], [door, 112, M.DRAIN, M.STONE]]) {
        put(cx, y, bad);
        check(!w.hardyDoor(g, x, door, 110), "an unsafe door at " + cx + "," + y);
        put(cx, y, old);
      }
      w.eval("SKY_TOWERS = false");
      check(!w.hardyDuck(g, p, door, 110), "the old swim reached dry ground");
      w.eval("SKY_TOWERS = true");
      check(w.pAirDir(g, x, 110, d) !== d, "tried the blocked side again");
      check(w.pAirDir(g, x, 110, 0) === d, "missed the open door");
      check(w.pStepX(g, p, 0.1, true) && Math.floor(p.x) === door && p.y === 111, "did not land in the doorway");
    }
  });

  test("skyward: jumping off the end of a street is not a return by steps", () => {
    let { w, g, M, put, p } = town(-1, 0);
    function street(lad, P) {
      let plan = [], xa = lad + 2, xb = xa + 18;
      for (let x = lad - 1; x <= lad + 1; x++) for (let y = P; y <= 111; y++) {
        put(x, y, M.LADDER);
        plan.push(w.plRung(g, x, y, x - lad + 1, 111));
      }
      for (let x = xa; x <= xb; x++) {
        put(x, P, M.PLANK);
        plan.push(w.bE(g, x, P, M.PLANK, 1));
      }
      w.bNew(g, "deck", null, plan, [lad - 1, P, xb, 111], { P, lad, fy: 111, xa, xb, done: true });
    }
    street(80, 106);
    check(routes.survey(w, g).connected === 1, "missed the low deck");
    /* A low ceiling and a washed-out side rail leave a six-row fall
       at the far end as the only way back. navEdges calls it a walk. */
    put(81, 106, M.WATER);
    put(81, 97, M.STONE);
    let drop = false;
    w.navEdges(g, 101, 105, (x, y, cost, move) => { if (x === 102 && y === 111 && move === w.NAV_WALK) drop = true; });
    check(drop && !routes.survey(w, g).connected, "counted a six-row fall as a step");
    /* A step up followed by three down looks like two down if the
       survey compares only the heights at the ends of the edge. */
    put(102, 97, M.STONE);
    put(102, 108, M.STONE);
    put(103, 110, M.STONE);
    street(120, 100);
    stand(p, 101, 105);
    Object.assign(p, { x: 101.98, dir: 1, navMove: "walk" });
    check(w.pStepX(g, p, 0.18) && p.y === 104 && !w.pGround(g, 102, 104), "missed the step up into air");
    w.pStep(g, p);
    check(p.falling && routes.survey(w, g).connected === 1, "counted a three-row fall after a step up");
  });

  test("skyward: winter ladders must let walkers off with their heads above water even before the great works", () => {
    let { w, g, M, base, put, p } = town(), x = base.lad + 2;
    g.wAny = false;
    check(routes.survey(w, g).connected === 1, "no dry trip");
    for (let y = base.P - 8; y < base.P; y++) put(x, y, M.WATER);
    stand(p, x, base.P - 1);
    w.pStep(g, p);
    check(p.swimming && !routes.survey(w, g).connected, "counted a submerged landing");
  });

  test("skyward: step out of a wet leaf with dry boots", () => {
    for (let d of [-1, 1]) {
      let { w, g, M, p, put } = town(), x = 56;
      put(x, 104, M.PLANT);
      put(x - d, 104, M.WATER);
      stand(p, x, 111);
      Object.assign(p, { breath: 40, idle: 120, dir: -d });
      w.eval("SKY_SAFETY = false");
      w.pStep(g, p);
      check(p.x === x + 0.5 && p.breath === 39 && !p.swimming, "old walker was not gasping");
      w.eval("SKY_SAFETY = true");
      for (let i = 0; i < 6; i++) w.pStep(g, p);
      check(Math.floor(p.x) === x + d && p.breath > 40 && !p.swimming, "stayed in the weed");
    }
  });

  test("skyward: water on the washing can cover a walker's head while their boots stay dry", () => {
    for (let d of [-1, 1]) {
      let { w, g, M, p, put } = town(), x = 56, door = x + d;
      for (let y = 103; y <= 106; y++) put(x, y, M.WATER);
      put(x, 107, M.LINEN);
      for (let y = 102; y <= 110; y++) {
        put(x - d, y, M.BRICK);
        put(door, y, M.DOOR);
      }
      put(door, 111, M.PLANK);
      stand(p, x, 111);
      Object.assign(p, { breath: 40, idle: 120, dir: -d });
      w.eval("SKY_SAFETY = false");
      w.pStep(g, p);
      check(p.x === x + 0.5 && p.breath === 39 && !p.swimming, "old walkers could get out");
      w.eval("SKY_SAFETY = true");
      for (let [y, bad, old] of [[111, M.DRAIN, M.PLANK], [103, M.WATER, M.DOOR], [107, M.GLASS, M.DOOR]]) {
        put(door, y, bad);
        w.pStep(g, p);
        check(p.x === x + 0.5, "stepped into danger at row " + y);
        put(door, y, old);
      }
      w.pStep(g, p);
      check((p.x - x - 0.5) * d > 0 && Math.floor(p.x) === x, "no ordinary step towards air");
      for (let n = 0; n < 6; n++) w.pStep(g, p);
      check(Math.floor(p.x) === door && p.y === 110 && p.breath > 40 && !p.swimming, "did not breathe in the doorway");
    }
  });

  test("skyward: a swimmer can dive under a lintel to a dry sill four rows down", () => {
    for (let d of [-1, 1]) {
      let { w, g, M, p, put } = town(), x = 56, door = x + d;
      for (let y = 103; y <= 111; y++) put(door, y, M.DOOR);
      for (let y = 100; y <= 111; y++) put(x, y, M.WATER);
      for (let y = 99; y <= 102; y++) put(door, y, M.BRICK);
      stand(p, x, 107);
      Object.assign(p, { x: x + (d > 0 ? 0.96 : 0.04), swimming: true, breath: 120, dir: d });
      w.eval("SKY_SAFETY = false");
      check(!w.hardyDoor(g, x, door, 107), "changed a recorded swim");
      w.eval("SKY_SAFETY = true");
      check(!w.pDuckUnder(g, door, 107), "a walker took the dive");
      put(x, 109, M.STONE);
      check(!w.hardyDoor(g, x, door, 107), "dived through a rock");
      put(x, 109, M.WATER);
      check(w.hardyDoor(g, x, door, 107) === 4 && w.pAirDir(g, x, 107, 0) === d, "missed the way out");
      check(w.pStepX(g, p, 0.1, true) && Math.floor(p.x) === door && p.y === 111, "did not land inside");
    }
  });

  test("skyward: a flooded lift offers a way out to the water surface only while it is clear", () => {
    for (let d of [-1, 1]) {
      let { w, g, M, p, base, put } = town(d);
      let cx = base.lad, x = cx + 2 * d, y = base.P - 1;
      let lift = w.bNew(g, "lift", null, [], [cx - 2, y - 9, cx + 2, y],
        { col: cx, top: base.P, bot: base.fy, cy: base.fy, on: base.id });
      lift.done = true;
      put(cx - 2 * d, y, M.STONE);
      put(x, y + 1, M.PLANK);
      for (let j = y; j > y - 9; j--) {
        put(cx + d, j, M.GIRDER);
        put(x, j, M.WATER);
      }
      let route = () => {
        let out;
        w.navEdges(g, cx, base.fy, (a, b, cost, m) => { if (m === w.NAV_LADDER && a === x) out = b; });
        return out;
      };
      w.eval("SKY_TOWERS = false");
      check(route() == null, "old rules found a route through deep water");
      w.eval("SKY_TOWERS = true");
      check(route() === y - 9, "no route up to the water surface");
      check(w.navOnFoot(route) == null, "offered a swim from a lift on a walking route");
      check(!routes.survey(w, g).connected && route() === y - 9, "the survey used a swim or changed the lift");
      for (let v of [M.STONE, M.ACID, M.FIRE]) {
        put(x, y - 3, v);
        check(route() == null, "sent a climber into " + v);
      }
      put(x, y - 3, M.WATER);
      stand(p, cx, base.fy);
      p.dir = d;
      check(w.bClimbStart(g, p, cx, -1), "missed the lift");
      for (let t = 0; t < 80 && p.climb; t++) w.bClimbStep(g, p);
      check(!p.climb && Math.floor(p.x) === x && Math.floor(p.y) === y, "failed to get out of the lift");
      put(x, y - 10, M.STONE);
      stand(p, cx, y);
      check(!w.bClimbOffTop(g, p, cx, y), "stepped under an obstruction after the route changed");
    }
  });
  /* A short, safe drop can be cheaper. Ask the real search for a route
     using just ladder edges, then follow it with the usual movement. */
  function ladderRoute(w, p, cx, tx, ty) {
    let path, g = w.g;
    let restore = w.eval(`(() => {
      let all = navEdges;
      navEdges = (g, x, y, add) => all(g, x, y, (a, b, c, m, lc) => {
        if (m === NAV_LADDER) add(a, b, c, m, lc);
      });
      return () => { navEdges = all; };
    })()`);
    try { path = w.navPlain(g, Math.floor(p.x), Math.floor(p.y), (x, y) => x === tx && y === ty, tx, ty); }
    finally { restore(); }
    check(path?.length === 1 && path[0].lc === cx && !!path[0].sand === (ty > p.y), "no ladder path to " + tx + "," + ty);
    p.nav = { key: "cross", path, i: 0, t: g.tick, off: 0 };
  }
  /* A cane bed's sand can spill one column onto the landing. The walker
     in seed 7 had 2,092 ticks left to wait for a hook and food beyond it. */
  test("skyward: the hungry can step onto sand at a ladder head and come back without a hook", () => {
    for (let d of [-1, 1]) {
      let { w, g, M, p, base } = town(d);
      let cx = base.lad, x = cx - 2 * d, y = base.P - 2, i = (y + 1) * g.gw + x;
      w.sandPlace(g, i, M.SAND);
      stand(p, cx, base.fy);
      Object.assign(p, { ropeCD: 2092, hunger: 16073, dir: -d });
      function travel(tx, ty) {
        ladderRoute(w, p, cx, tx, ty);
        for (let t = 0; t < 180; t++) {
          g.tick++;
          if (p.climb) w.bClimbStep(g, p);
          else if (!w.pathGo(g, p, "cross", tx, ty, (a, b) => a === tx && b === ty)) break;
          check(!p.rope && !w.pBlocked(g, p.x, p.y), "the climber went through the landing");
        }
        check(Math.floor(p.x) === tx && Math.floor(p.y) === ty && !p.climb, "stopped at " + p.x + "," + p.y);
      }
      travel(x, y);
      travel(cx, base.fy);
      check(g.m[i] === M.SAND, "the way through destroyed sand");
    }
  });

  test("skyward: a villager waiting for a hook can eat before starving beyond a sandy landing", () => {
    for (let legacy of [false, true]) {
      let { w, g, M, p } = town();
      if (legacy) w.eval("SKY_LANDINGS = false");
      let s = w.plCommit(g, null, w.plPlan(g, 170, 19, -1, true, {}, 87));
      s.cane = true;
      finish(w, s);
      let i = (s.P - 1) * g.gw + s.lad + 2;
      w.sandPlace(g, i, M.SAND);
      w.sandPlace(g, i + 6, M.BREAD);
      stand(p, s.lad, s.fy);
      Object.assign(p, { ropeCD: 2092, hunger: 17400, dir: 1 });
      check(w.pFoodTask(g, p) && p.task.kind === "eat", "did not notice the loaf");
      for (let tick = 0; tick < 500 && p.hunger >= 17400 && !p.dead; tick++) sim.step(w, 1);
      check((p.hunger < 17400) === !legacy && !p.dead && p.ropeCD > 0, "hunger " + p.hunger + " at " + p.x + "," + p.y);
      check(g.m[i] === M.SAND, "took away the landing");
    }
  });

  test("skyward: a new obstruction or a lost ladder invalidates a planned descent from the sand", () => {
    for (let change of ["stone", "raze", "lost sand"]) {
      let { w, g, M, p, base } = town(), cx = base.lad, x = cx + 2, y = base.P - 2;
      w.sandPlace(g, (y + 1) * g.gw + x, M.SAND);
      stand(p, x, y);
      ladderRoute(w, p, cx, cx, base.fy);
      if (change === "raze") w.curRaze(g, base);
      else if (change === "lost sand") w.sandSet(g, (y + 1) * g.gw + x, M.EMPTY);
      else w.sandSet(g, (y - 2) * g.gw + cx + 1, M.STONE);
      w.pathGo(g, p, "cross", cx, base.fy, (x, y) => x === cx && y === base.fy);
      check(!p.climb && p.x === x + 0.5 && p.y === y && p.ladNo?.[cx] > g.tick, "stepped onto a lost route");
    }
  });

  test("skyward: sand needs a clear head and a deck underneath, and old rules still wait for the hook", () => {
    let { w, g, M, base } = town(), cx = base.lad, x = cx + 2, y = base.P - 1;
    let can = () => w.bLadderGoes(g, cx, base.fy);
    w.sandPlace(g, y * g.gw + x, M.SAND);
    check(can(), "no landing");
    for (let [dx, dy] of [[0, -9], [1, -3], [2, -2], [0, 0], [1, 0]]) {
      let i = (y + dy) * g.gw + cx;
      w.sandSet(g, i, M.STONE);
      check(!can(), "stepped through an obstruction");
      w.sandSet(g, i, M.EMPTY);
    }
    w.eval("SKY_LANDINGS = false");
    check(!can(), "a version 28 ladder changed");
    w.eval("SKY_LANDINGS = true; SKYWARD = false");
    check(!can(), "changed a plain ladder");
    w.eval("SKYWARD = true");
    w.sandSet(g, (y + 1) * g.gw + x, M.EMPTY);
    check(!can(), "stood on loose sand");
  });

  test("skyward: hunger traces cover the last 3000 ticks, with the work and home of the right victim", () => {
    let { w, g, p, q, house } = town();
    let watch = foodSurvey.watch(SKY.onTower), field = { id: 501, kind: "farm", cx: 250, plan: [] };
    g.sites.push(field);
    g.peasants.push(q);
    let id = p.id;
    for (let i = 0; i < 110; i++) {
      g.tick += 30;
      p.task = i < 10 ? { kind: "build" } : i < 85 ? { kind: "fish" } :
        i < 90 ? { kind: "forage", crop: w.MAT.FRAMECANE, sky: i === 85 } : { kind: "idea", job: "meal", sky: true };
      q.task = { kind: "visit" };
      watch.sample(w, g);
    }
    g.peasants = [q];
    watch.sample(w, g);
    let out = watch.finish([{ id: q.id, cause: "old" }, { id, tick: g.tick, name: p.name, cause: "starve" }]);
    let victim = out.starved[0];
    check(out.blame.length === 1 && out.blame[0] === 0.21, "gate E attribution changed");
    check(out.starved.length === 1 && victim.id === id && victim.tasks.fish === 75 && victim.tasks.meal === 20 && victim.tasks.cane === 5 &&
      !victim.tasks.build && !victim.tasks.visit, "wrong task window: " + JSON.stringify(victim));
    check(victim.home === "deck" && victim.distance === 250 - house.cx, "lost the distance to the field");
  });

  test("skyward: the food survey counts edible ears, tracks resowing and leaves the village alone", () => {
    let { w, g, M, p, q } = town(), watch = foodSurvey.watch(SKY.onTower);
    g.peasants.push(q);
    let i = 111 * g.gw + 190;
    let farm = { id: 501, kind: "farm", cx: 190.5, plan: [{ i, v: M.CROP }, { i: i + 2, v: M.CROP }] };
    g.sites.push(farm);
    g.m[i] = g.m[i - g.gw] = M.WHEAT;
    g.m[i + 2] = M.CROP;
    q.home = 999;
    watch.sample(w, g);
    check(q.home === 999 && g.m[i] === M.WHEAT, "the survey repaired a home or picked a crop");
    g.tick += 1200;
    Object.assign(p, { sheaves: 3, fish: 2, driedBerries: 1 });
    g.hill = { grain: 9 };
    g.sites.push({ kind: "deck", loft: "pantry", bins: { grain: 4 } });
    farm.sow = true;
    g.m[i] = g.m[i - g.gw] = M.EMPTY;
    watch.sample(w, g);
    let food = watch.finish([]).food;
    check(food.samples === 2 && food.perHead === 0.25 && food.stalks === 1.5 && food.ripe === 0.5 &&
      food.resowing === 1 && food.noRipeEars === 1, JSON.stringify(food));
    let [early, late] = food.history;
    check(early.tick === 6000 && early.ripe === 1 && late.tick === 7200 && !late.ripe && late.resowing, "lost the crop cycle");
    check(late.grain === 13 && late.sheaves === 3 && late.fish === 2 && late.berries === 1, "missed stored food");
  });

  function oneScreen(seed, jitter, on, causes = {}) {
    let rip = Object.values(causes).reduce((a, b) => a + b, 0);
    return { set: "one", spec: { seed, jitter, on, ticks: 120000, gw: 272, preset: "plain", teach: 0 },
      ticks: 120000, causes, deaths: Array(rip), state: { rip } };
  }

  test("skyward: the food report pairs identical dice draws, identifies deaths and marks partial controls", () => {
    let row = (jitter, on, perHead) => {
      let r = oneScreen(7, jitter, on);
      let sample = { tick: 82800, perHead, stalks: 9, ripe: 4, resowing: 0, noRipeEars: 0,
        grain: 5, sheaves: 2, fish: 1, berries: 0, distance: null };
      r.food = { ...sample, samples: 1, history: [sample] };
      return r;
    };
    let r = row(2, true, 1.5);
    r.starved = [{ name: "ANN", tick: 84000, home: "deck", distance: 161, tasks: { fish: 100 }, samples: 100, sky: 0 }];
    let text = foodSurvey.report([r, { ...row(1, false, 9), ticks: 90000 }, row(2, false, 2.5), row(1, true, 4)]);
    check(/7\/3 +2\.50.*1\.50/.test(text) && /7\/2 +incomplete +4\.00/.test(text), text);
    check(/on ANN starved at 84000.*161 columns.*fish 100/.test(text) && /82800 +2\.50.*1\.50/.test(text), text);
  });

  test("skyward: gate D keeps the starvation ceiling and also checks all 36 matching controls", () => {
    let rows = [];
    for (let seed = 1; seed <= 12; seed++) for (let jitter = 0; jitter < 3; jitter++) for (let on of [true, false])
      rows.push(oneScreen(seed, jitter, on));
    let gate = () => SKY.gates(rows).find(g => g.id === "D").ok;
    rows[0] = oneScreen(1, 0, true, { starve: 2 });
    rows[1] = oneScreen(1, 0, false, { starve: 1, drown: 1 });
    check(!gate(), "more starvation than the control, even though total deaths are level");
    rows[0] = oneScreen(1, 0, true, { starve: 10 });
    rows[1] = oneScreen(1, 0, false, { starve: 10 });
    check(!gate(), "more than nine starved");
    rows[0] = oneScreen(1, 0, true, { starve: 9 });
    check(gate(), "a complete comparison within both limits");
    rows[0].spec.on = 1;
    check(!gate(), "non-boolean switch hid a village from the totals");
    rows[0].spec.on = true;
    rows[1].deaths.pop();
    check(!gate(), "missing death event");
    rows[1] = oneScreen(1, 0, false, { starve: 10 });
    rows[1].ticks = 90000;
    check(!gate(), "short control counted as a complete village");
    rows[1].ticks = 120000;
    for (let patch of [{ gw: 1088 }, { teach: 20000 }, { preset: "rich" }, { seed: 2 }, { on: 0 }, { seed: "1" }]) {
      rows[1].spec = { ...oneScreen(1, 0, false).spec, ...patch };
      check(!gate(), "mismatched control " + JSON.stringify(patch));
    }
  });

  function auditedSoak() {
    return SKY.fullSpecs().map(({ set, ...spec }) => {
      let r = oneScreen(spec.seed, spec.jitter || 0, spec.on);
      return { ...r, set, spec: { ...r.spec, ...spec }, ticks: spec.ticks, falls: 0,
        audit: { decks: 0, airDecks: 0, orphans: 0, overlap: 0, missing: 0, hanging4: 0, touch: 0, touchUnder: 0 } };
    });
  }

  test("skyward: gate H requires less than 5% of decks over air and checks early starts for missing supports", () => {
    let rows = auditedSoak(), gate = () => SKY.gates(rows).find(g => g.id === "H").ok;
    let a = rows.find(r => r.set === "one" && r.spec.on).audit;
    let b = rows.find(r => r.set === "one" && !r.spec.on).audit;
    b.decks = 10; b.airDecks = 2;
    a.decks = 20; a.airDecks = 1;
    check(!gate(), "equal to 5%");
    a.decks++;
    check(gate(), "under 5%");
    let wide = rows.splice(rows.findIndex(r => r.set === "wide" && r.spec.on), 1)[0];
    check(!gate(), "missing a valley");
    rows.push(wide);
    check(gate(), "did not recognize the valley out of order");
    let audit = wide.audit;
    for (let bad of [{}, { ...audit, missing: undefined }, { ...audit, overlap: -1 }, { ...audit, airDecks: 0.5 },
        { ...audit, airDecks: 1 }, { ...audit, hanging4: 1 }, { ...audit, touchUnder: 1 }]) {
      wide.audit = bad;
      check(!gate(), "accepted an incomplete or invalid audit");
    }
    wide.audit = audit;
    b.airDecks = 0;
    check(!gate(), "worse than the unmodified share");
    b.airDecks = 2;
    rows.find(r => r.set === "early" && r.spec.on).audit.missing = 1;
    check(!gate(), "overlooked an early missing leg");
  });

  test("skyward: gate M catches a fatal swing in a preset even when the village finishes", () => {
    let rows = auditedSoak(), gate = () => SKY.gates(rows).find(g => g.id === "M").ok;
    check(gate(), "a clean set of presets failed");
    for (let set of ["rich", "chaos", "taught chaos"]) {
      let r = rows.find(r => r.set === set && r.spec.on && r.spec.seed === 6);
      r.falls = 1;
      check(!gate(), "overlooked a fall in " + set);
      delete r.falls;
      check(!gate(), "missing fall count in " + set);
      r.falls = 0;
      for (let cause of ["fall", "chute"]) {
        r.causes[cause] = 1;
        check(!gate(), "overlooked " + cause + " in the death totals for " + set);
        delete r.causes[cause];
      }
    }
  });

  test("skyward: gate P checks drownings in each village, including the last preset", () => {
    let rows = auditedSoak(), gate = () => SKY.gates(rows).find(g => g.id === "P").ok;
    function drown(r, n) {
      r.causes.drown = r.state.rip = n;
      r.deaths = Array(n);
    }
    let last = rows.find(r => r.set === "taught chaos" && r.spec.on && r.spec.seed === 6);
    drown(rows.find(r => !r.spec.on), 6);
    drown(rows.find(r => r.spec.on), 3);
    drown(last, 3);
    check(gate(), "three per village, six in a control");
    drown(last, 4);
    check(!gate(), "four in one village");
    drown(last, 3);
    last.deaths.pop();
    check(!gate(), "a partial death history");
    drown(last, 3);
    rows.pop();
    check(!gate(), "missing preset");
  });

  test("skyward: gate N measures CPU and keeps the elapsed-time limit for all 36 pairs", () => {
    let rows = [];
    for (let seed = 1; seed <= 12; seed++) for (let jitter = 0; jitter < 3; jitter++) for (let on of [true, false]) {
      let ms = on ? 115 : 100;
      rows.push({ ...oneScreen(seed, jitter, on), maxOpen: 2, ms, cpuMicros: ms * 900 });
    }
    let gate = () => SKY.gates(rows).find(g => g.id === "N").ok;
    check(gate(), "both totals exactly 15% above the control");
    let first = rows[0];
    for (let patch of [{ maxOpen: 3 }, { ms: 116 }, { cpuMicros: first.cpuMicros + 1 },
        { ms: 0 }, { cpuMicros: undefined }, { cpuMicros: -1 }, { ticks: 110000 }]) {
      rows[0] = { ...first, ...patch };
      check(!gate(), "accepted " + JSON.stringify(patch));
    }
    rows[0] = first;
    rows.pop();
    check(!gate(), "missing control");
  });

  test("skyward: gate O requires two winter looks per village and 90% round trips across floors", () => {
    let rows = [];
    for (let seed = 1; seed <= 12; seed++) for (let jitter = 0; jitter < 3; jitter++) for (let on of [true, false]) {
      rows.push({ ...oneScreen(seed, jitter, on), winterRoutes: [
        { tick: 60000, floors: 0, connected: 0 }, { tick: 100000, floors: 0, connected: 0 }
      ] });
    }
    let gate = () => SKY.gates(rows).find(g => g.id === "O").ok;
    check(!gate(), "no floors at either look");
    rows[0].winterRoutes[0] = { tick: 60000, floors: 1, connected: 0 };
    rows[2].winterRoutes[1] = { tick: 100000, floors: 9, connected: 9 };
    check(gate(), "nine round trips in ten");
    for (let patch of [{ tick: 99990 }, { floors: 10 }, { connected: 8 }, { connected: 10 }, { connected: null }]) {
      rows[2].winterRoutes[1] = { tick: 100000, floors: 9, connected: 9, ...patch };
      check(!gate(), "accepted " + JSON.stringify(patch));
    }
    rows[2].winterRoutes[1] = { tick: 100000, floors: 9, connected: 9 };
    rows[4].winterRoutes.pop();
    check(!gate(), "missing look");
  });

  test("skyward: gate K times finished decks and checks occupied homes against all four wide controls", () => {
    function wide(seed, on, causes = {}) {
      let r = oneScreen(seed, 0, on, causes);
      r.set = "wide";
      r.spec.gw = 1088;
      r.spec.ticks = r.ticks = 200000;
      return Object.assign(r, { deckT: 40000, firstDeckT: 80000, secondFloorT: seed === 11 ? null : 120000,
        floors: seed === 11 ? 1 : 2, decks: 2, skyHomes: seed < 7 ? 2 : 1, falls: 0, stuckSky: [] });
    }
    let rows = [3, 5, 7, 11].flatMap(seed => [wide(seed, true), wide(seed, false)]);
    let gate = () => SKY.gates(rows).find(g => g.id === "K").ok;
    rows[0] = wide(3, true, { starve: 1, freeze: 5 });
    rows[1] = wide(3, false, { freeze: 4 });
    check(gate(), "the boundary case must pass");
    let first = rows[0];
    for (let patch of [{ firstDeckT: 80001 }, { firstDeckT: null }, { secondFloorT: 120001 }, { secondFloorT: null },
        { secondFloorT: 79999 }, { decks: 0 }, { floors: 1 }, { skyHomes: 1 }, { falls: 1 }, { stuckSky: [{}] }, { stuckSky: null },
        { ticks: 199999 }, { stop: { kind: "crash" } },
        wide(3, true, { starve: 2 }), wide(3, true, { freeze: 6 })]) {
      rows[0] = { ...first, ...patch };
      check(!gate(), "accepted " + JSON.stringify(patch));
    }
    rows[0] = first;
    rows[7] = rows[5];
    check(!gate(), "duplicate control");
    rows.pop();
    check(!gate(), "missing control");
  });

  /* a cane bed run on from the town's deck, finished */
  function bed(T) {
    let { w, g } = T, r = w.plFindJoin(g, T.base.cx, {});
    check(r, "no room along the street for a bed · " + w.PL_WHY);
    let s = w.plCommit(g, null, r);
    s.cane = true;
    return finish(w, s);
  }
  function grow(T, s, ticks) { for (let t = 0; t < ticks; t++) { T.g.tick++; if (!(T.g.tick % 600)) T.w.caneKeep(T.g); T.w.meadowStep(T.g); } }
  function poles(T, s) {
    let { w, g, M } = T, y = s.P - 2 - w.meadowHeight(M.FRAMECANE);
    return w.caneCols(s).filter(x => w.meadowHarvestRoot(g, y * g.gw + x, M.FRAMECANE) >= 0).length;
  }
  function stools(T, s) { return T.w.caneCols(s).filter(x => T.g.m[(s.P - 2) * T.g.gw + x] === T.M.FRAMECANE).length; }

  /* ---------------- the idea ---------------- */

  test("skyward: the idea comes soon after storeys, with a house up and the roofs in use, and not without storeys or the flag", () => {
    let w = sim.load(4), g = w.g, at = -1, storeyT = -1;
    w.eval("VARIED_SEASONS = false");   /* this village needs the original timing of the housing shortage */
    for (let t = 0; t < 90000 && at < 0; t += 30) {
      sim.step(w, 30);
      if (g.know.storey && storeyT < 0) storeyT = g.tick;
      if (g.know.storey && !g.know.deck && w.plReady(g)) at = g.tick;
      if (g.know.deck && at < 0) at = g.tick;
    }
    check(at > 0 && storeyT > 0 && at - storeyT <= 10000, "storeys at " + storeyT + ", platforms ready at " + at);
    if (!g.know.deck) {
      check(!(g.noStoreyT != null && g.tick - g.noStoreyT < w.S_CROWD_T), "(the test wants the old rule not to be what is ready)");
      w.eval("SKYWARD = false");
      g.plSpotT = null;
      check(!w.plReady(g), "ready with the flag off");
      w.eval("SKYWARD = true");
      let st = g.know.storey;
      delete g.know.storey;
      check(!w.plReady(g), "ready without storeys");
      g.know.storey = st;
    }
  });

  test("skyward: a crowded village gives a waiting platform idea a turn after one gap", () => {
    let { w, g, p, q } = town();
    for (let idea of w.IDEAS) g.know[idea.id] = "TEST";
    delete g.know.deck;
    g.peasants.push(q);
    g.noPlotT = g.tick;
    g.ideaT = 0;
    p.wspark = "deck";
    w.eval("wRand = () => 0.99");   /* miss the usual roll */
    check(w.plReady(g) && w.sCrowded(g), "the village needs to be ready and short of housing");
    g.readyT.deck = g.tick - w.I_GAP + 1;
    check(!w.iEureka(g, p), "promoted the idea too early");
    g.readyT.deck--;
    w.eval("SKY_TOWERS = false");
    check(!w.iEureka(g, p), "changed an older recording");
    w.eval("SKY_TOWERS = true");
    check(w.iEureka(g, p) && g.know.deck === p.name, "the waiting idea lost another roll");
  });

  /* ---------------- the same village before the idea ---------------- */

  for (let seed of [1, 4, 7]) test("skyward: seed " + seed + " is the same village with the flag on and off, every 1500 ticks, until the idea", () => {
    let a = H.open({ seed, trail: false }), b = H.open({ seed, trail: false }), n = 0;
    b.eval("SKYWARD = false");
    /* (until the idea is in the running: from then on it is in the great works' draw, and the draw goes otherwise even
       when another idea wins it) */
    while (!a.g.know.deck && !a.g.readyT?.deck && a.g.tick < 90000) {
      check(a.hash() === b.hash(), "seed " + seed + " went otherwise by tick " + a.g.tick);
      a.step(1500); b.step(1500); n++;
    }
    check((a.g.know.deck || a.g.readyT?.deck) && n > 10, "seed " + seed + " never had the idea (" + a.g.tick + ")");
  });

  test("skyward: a recorded village (meadows: false) plays without the rules; today's has them", () => {
    let old = sim.load(1, { meadows: false }), now = sim.load(1);
    check(old.eval("SKYWARD") === false && now.eval("SKYWARD") === true, "SKYWARD " + old.eval("SKYWARD") + " and " + now.eval("SKYWARD"));
  });

  /* ---------------- the cane ---------------- */

  test("skyward: a shortage while the first bed goes up can change a village plot, never an order", () => {
    for (let commissioned of [false, true]) {
      let { w, g, p } = town();
      let s = w.plCommit(g, commissioned ? null : p, w.plPlan(g, 150, 19, 1, false, {}));
      g.know.forest = "TEST";
      finish(w, s);
      check(!!s.cane !== commissioned && !s.house, "wrong use of the plot");
    }
  });

  test("skyward: a fed neighbour can start a kitchen garden above cane with the local timber", () => {
    let T = town(), { w, g, p, q, z } = T;
    let bed = floorOn(T, T.base);
    bed.cane = true;
    g.tick += w.SKY_REST;
    g.peasants.push(q, z);
    q.hunger = 3 * w.P_HUNGRY;
    q.eatCD = 600;
    p.logs = q.logs = 1;
    w.skyStep(g);
    check(!w.loftAbove(g, bed), "began without the three logs");
    z.logs = 1;
    w.eval("SKY_TOWERS = false");
    w.skyStep(g);
    check(!w.loftAbove(g, bed), "old rule pooled timber");
    w.eval("SKY_TOWERS = true");
    w.skyStep(g);
    let garden = w.loftAbove(g, bed);
    check(garden?.garden && garden.owner !== q.id && w.bNeed(g, garden, "wood") > 0, "missing or free garden");
  });

  test("skyward: a cane bed is wanted with forestry known, the woods thin and fewer than two beds near; a second once the first and another floor are finished", () => {
    let T = town(-1, 19, true), { w, g, M } = T, x = T.base.cx;
    check(w.caneWanted(g, x), "no bed wanted in a town with no woods");
    delete g.know.forest;
    check(!w.caneWanted(g, x), "a bed wanted without forestry");
    g.know.forest = "TEST";
    for (let k = 0; k < 10; k++) w.sandPlace(g, 111 * g.gw + 30 + 3 * k, M.SAPLING);
    check(!w.caneWanted(g, x), "a bed wanted with saplings coming up");
    for (let k = 0; k < 10; k++) w.sandPlace(g, 111 * g.gw + 30 + 3 * k, M.EMPTY);
    let r = w.plFindJoin(g, x, {}), s = w.plCommit(g, null, r);
    s.cane = true;
    check(!w.caneWanted(g, x), "a second bed wanted with the first unfinished");
    finish(w, s);
    check(w.caneWanted(g, x), "no second bed wanted with the first finished, and the first floor");
    check(!w.caneWanted(g, x, true), "a second bed took the first bed's priority");
    T.base.cane = true;
    check(!w.caneWanted(g, x), "a second bed wanted with no other floor finished");
    T.base.cane = false;
    let u = w.plCommit(g, null, w.plPlan(g, 160, 19, 1, true, {}, 100));
    u.cane = true;
    check(!w.caneWanted(g, x), "a third bed wanted");
    /* plTry: somebody homeless with wood plans a deck, and makes it a bed only if there is none near */
    let V = town(-1, 19, true);
    V.g.peasants = [V.p, V.q];
    V.q.home = 0; V.q.boards = 40; V.q.planCD = 0;
    let n = decks(V.g).length;
    check(V.w.eval("sCrowded = function () { return true; }") && V.w.plTry(V.g, V.q, 0), "plTry planned nothing · " + V.w.PL_WHY);
    let first = decks(V.g)[n];
    check(first && first.cane, "plTry's first deck in a town with no woods is not a bed");
    V.w.bRemove(V.g, V.g.sites.indexOf(first));
    V.g.sites.filter(t => t.owner === V.q.id).forEach(t => V.w.bRemove(V.g, V.g.sites.indexOf(t)));
    let bedV = V.w.plCommit(V.g, null, V.w.plFindJoin(V.g, V.base.cx, {}));
    bedV.cane = true;
    finish(V.w, bedV);
    V.q.planCD = 0; V.q.home = 0;
    n = decks(V.g).length;
    check(V.w.plTry(V.g, V.q, 0), "plTry planned nothing the second time · " + V.w.PL_WHY);
    check(decks(V.g).length === n + 1 && !decks(V.g)[n].cane, "plTry made a second bed");
  });

  test("skyward: a finished bed has eleven cells of sand and three stools within 600 ticks; ripe soon after; none grow frozen", () => {
    let T = town(-1, 19, true), { w, g, M } = T, s = bed(T);
    check(!s.house, "a house planned on a bed");
    let t0 = g.tick, sown = -1, ripe = -1;
    for (let t = 0; t < 3000 && ripe < 0; t++) {
      sim.step(w, 1);
      if (sown < 0 && stools(T, s) === 3) sown = g.tick - t0;
      if (ripe < 0 && poles(T, s) === 3) ripe = g.tick - t0;
    }
    let sand = 0;
    for (let x = s.hx0; x <= s.hx0 + 10; x++) if (g.m[(s.P - 1) * g.gw + x] === M.SAND) sand++;
    check(sand === 11, sand + " cells of sand on the bed");
    check(sown >= 0 && sown <= 600, "three stools after " + sown + " ticks");
    check(ripe > sown && ripe - sown <= 900, "ripe " + (ripe - sown) + " ticks after sown");
    /* frozen */
    let U = town(-1, 19, true), u = bed(U);
    for (let t = 0; t < 600; t++) sim.step(U.w, 1);
    check(stools(U, u) === 3, "(the test wants three stools)");
    let ages = () => U.w.caneCols(u).map(x => U.g.aux[(u.P - 2) * U.g.gw + x]).join(), a0 = ages();
    for (let t = 0; t < 300; t++) { U.g.T.fill(-5); U.w.meadowStep(U.g); }
    check(ages() === a0, "the cane grew frozen: " + a0 + " to " + ages());
  });

  test("skyward: no sand comes back to a bed in the Hand, or burning", () => {
    for (let held of ["handH", "burning"]) {
      let T = town(-1, 19, true), { w, g, M } = T, s = bed(T);
      g.tick += 600 - g.tick % 600; w.caneKeep(g);
      let i = (s.P - 1) * g.gw + s.hx0;
      check(g.m[i] === M.SAND, "(the test wants the bed's sand)");
      w.sandSet(g, i, M.EMPTY);
      s[held] = held === "handH" ? 1 : true;
      g.tick += 600; w.caneKeep(g);
      check(g.m[i] === M.EMPTY, "sand back on a bed " + (held === "handH" ? "in the Hand" : "burning"));
      delete s[held];
      g.tick += 600; w.caneKeep(g);
      check(g.m[i] === M.SAND, "(and back once let go, or out)");
    }
  });

  /* a plot off to the right, wanting wood (somewhere the forester has not put a sapling) */
  function plot(T) {
    for (let x = 140; x < 220; x += 7) { let r = T.w.plPlan(T.g, x, 19, 1, true, {}); if (r) return r; }
    check(false, "(no plot for the test) · " + T.w.PL_WHY);
  }
  /* a bed with its three poles ripe (and the village's plan, and the forester's saplings, kept out of it) */
  function ripeBed(T) {
    T.w.eval("skyStep = function () {}");
    delete T.g.know.forest;
    let s = bed(T);
    for (let t = 0; t < 3000 && poles(T, s) < 3; t++) sim.step(T.w, 1);
    check(poles(T, s) === 3, "(the test wants three ripe poles)");
    return s;
  }
  /* (dry: a cutter who finds a puddle on the bed wades, and wading drops a forage, peasants.ts) */
  test.clearSkies("skyward: with a site wanting wood a cutter brings twelve boards from one trip up the bed; with none nobody goes; two at most", () => {
    let T = town(-1, 19, true), { w, g, p, q, z } = T, s = ripeBed(T);
    p.boards = 0;
    for (let t = 0; t < 600; t++) { sim.step(w, 1); check(!(p.task && p.task.sky), "sent up with nothing wanting wood"); }
    let u = w.plCommit(g, null, plot(T));
    check(w.bNeed(g, u, "wood") > 0, "(the test wants a site wanting wood)");
    /* (called up by the bed: caneCall, every 150 ticks. a cutter who happens by of their own accord, meadowFind, cuts one
       pole and goes) */
    g.tick += 150 - g.tick % 150;
    p.task = null;
    w.caneCall(g);
    check(p.task && p.task.sky, "nobody called up to the bed");
    let b0 = p.boards || 0, t = 0;
    for (; t < 4000 && p.task && p.task.sky; t++) sim.step(w, 1);
    check(p.boards - b0 === 12 && poles(T, s) === 0, (p.boards - b0) + " boards from one trip, " + poles(T, s) + " poles left, " + t + " ticks");
    /* three idle at a ripe bed: two go */
    let V = town(-1, 19, true);
    V.g.peasants = [V.p, V.q, V.z];
    let vs = ripeBed(V);
    V.w.plCommit(V.g, null, plot(V));
    let most = 0;
    for (let t = 0; t < 1500; t++) {
      V.g.tick++;
      V.w.caneCall(V.g);
      most = Math.max(most, V.g.peasants.filter(c => c.task && c.task.sky).length);
    }
    check(most === 2, most + " cutters at once");
  });

  /* ---------------- ladders that can be walked to ---------------- */

  test("skyward: a ladder whose foot is behind a six-column pit is set aside; the next is taken", () => {
    let T = town(), { w, g, M, p } = T;
    for (let x = 40; x <= 45; x++) for (let y = 112; y < 150; y++) w.sandPlace(g, y * g.gw + x, M.EMPTY);
    stand(p, 30, 111);
    let behind = { lad: 55, fy: 111, below: 0, join: 0 }, near = { lad: 20, fy: 111, below: 0, join: 0 };
    check(!w.skyAccessOk(g, p, behind), "a ladder foot behind the pit is walked to");
    check(w.skyAccessOk(g, p, near), "a ladder foot this side of the pit is not walked to");
    let tried = [], r = w.skyNew(g, p, () => { let c = w.SKY_BAN && w.SKY_BAN[55] ? near : behind; tried.push(c.lad); return c; });
    check(r === near && tried.join() === "55,20" && w.SKY_BAN === null, "took " + (r && r.lad) + " after " + tried.join());
    for (let x = 40; x <= 45; x++) for (let y = 112; y < 150; y++) w.sandPlace(g, y * g.gw + x, M.STONE);
    check(w.skyAccessOk(g, p, behind), "the pit filled in, the ladder foot is still not walked to");
  });

  /* ---------------- no fatal steps ---------------- */

  /* a slab of stone at rows 20 to 23, x0 .. x1, over the town's ground at row 112: 92 rows of drop off either end. and a
     second, lower, at rows 72 to 75 (40 rows up) */
  function cliff(T, x0 = 100, x1 = 130) {
    let { w, g, M } = T;
    for (let x = x0; x <= x1; x++) for (let y = 20; y <= 23; y++) w.sandPlace(g, y * g.gw + x, M.STONE);
    for (let x = 160; x <= 190; x++) for (let y = 72; y <= 75; y++) w.sandPlace(g, y * g.gw + x, M.STONE);
  }

  test("skyward: a walker 92 rows up turns back at an edge with no way down; with the idea unthought of they walk as today", () => {
    let T = town(), { w, g, p } = T;
    cliff(T);
    stand(p, 129, 19); p.dir = 1;
    check(w.skyTurnBack(g, p, 131, 19) && p.dir === -1, "no turning back at the high edge");
    stand(p, 189, 71); p.dir = 1;
    check(!w.skyTurnBack(g, p, 191, 71) && p.dir === 1, "turned back at the low edge");
    let ends = [];
    for (let mode of ["deck", "none", "off"]) {
      let T = town(), { w, g, p } = T;
      cliff(T);
      if (mode !== "deck") delete g.know.deck;
      if (mode === "off") w.eval("SKYWARD = false");
      w.eval("skyStep = function () {}");
      stand(p, 120, 19);
      p.dir = 1;
      for (let t = 0; t < 1000; t++) {
        sim.step(w, 1);
        if (mode === "deck") check(!p.dead, "died at " + g.tick + " from " + [p.x, p.y]);
      }
      if (mode !== "deck") ends.push(JSON.stringify([p.x, p.y, p.dead, p.state, g.m.reduce((a, c, i) => (a * 31 + c * i) % 1000000007, 0)]));
    }
    check(ends[0] === ends[1], "with the idea unthought of the walker went otherwise than with the flag off: " + ends.join(" "));
  });

  test("skyward: no leap beside a 92-row drop; beside a 40-row one, as today", () => {
    let T = town(), { w, g } = T;
    cliff(T);
    check(!w.navCanLeap(g, 130, 19) && w.skyLeapBad(g, 130, 19, 1), "a leap planned off the high slab");
    check(w.navCanLeap(g, 190, 71) && !w.skyLeapBad(g, 190, 71, 1), "no leap off the low slab");
    delete g.know.deck;
    check(w.navCanLeap(g, 130, 19), "with the idea unthought of, no leap off the high slab");
  });

  test("skyward: nobody jumps, ropes or hooks up a lip whose far side drops 86 rows or more; over a 40-row drop they do", () => {
    let T = town(), { w, g, M, p } = T;
    cliff(T);
    /* a step of stone six rows up at the end of each slab: the hop off its top lands past the end */
    for (let y = 14; y <= 19; y++) for (let x of [129, 130]) w.sandPlace(g, y * g.gw + x, M.STONE);
    for (let y = 66; y <= 71; y++) for (let x of [189, 190]) w.sandPlace(g, y * g.gw + x, M.STONE);
    stand(p, 127, 19); p.dir = 1;
    check(w.skyNoJump(g, 128, 13, 1) && w.skyJumpBad(g, p, 128, 19), "a jump up the high step");
    check(!w.pTryJump(g, p, 128, 19), "jumped the high step");
    stand(p, 187, 71); p.dir = 1;
    check(!w.skyNoJump(g, 188, 65, 1) && !w.skyJumpBad(g, p, 188, 71), "no jump up the low step");
    delete g.know.deck;
    check(!w.skyNoJump(g, 128, 13, 1), "with the idea unthought of, no jump up the high step");
  });

  function swingGap(d) {
    let { w, g, M, p, put } = town(-1, 0), x = 134, y = 53;
    stand(p, x, y);
    p.dir = d;
    for (let j = 1; j <= 5; j++) put(x - j * d, y + 1, M.PLANK);
    put(x + 20 * d, y - 27, M.STONE);
    for (let j = 1; j <= 94; j++) {
      put(x + j * d, 112, M.EMPTY);
      put(x + j * d, 144, M.STONE);
    }
    return { w, g, M, p, put, x, y };
  }

  test("skyward: a falling flake is not the far bank for a rope swing", () => {
    for (let d of [-1, 1]) {
      let { w, g, M, p, put, x, y } = swingGap(d), bank = x + d * 36;
      function route() {
        let swing;
        w.navEdges(g, x, y, (a, b, cost, move) => { if (move === w.NAV_SWING) swing = [a, b]; });
        return swing;
      }
      put(bank, y + 5, M.SNOW);
      w.eval("SKY_SAFETY = false");
      check(route()?.[0] === bank - d, "the old route missed the flake under one foot");
      w.eval("SKY_SAFETY = true");
      check(!route() && !w.pTrySwing(g, p, x, y), "swung out to a falling flake");
      put(bank, y + 6, M.SAND);
      check(!route(), "rested on falling sand");
      for (let j = 36; j <= 72; j++) put(x + j * d, y + 7, M.STONE);
      check(route()?.[1] === y + 4 && w.pTrySwing(g, p, x, y), "turned down a firm bank");
    }
  });

  test("skyward: keep the rope over a narrow bank if letting go would clear it", () => {
    for (let d of [-1, 1]) for (let [bank, end] of [["narrow", 52], ["shelf", 52], ["rungs", 41], ["wide", 72]]) {
      let { w, g, M, p, put, x, y } = swingGap(d);
      for (let j = 36; j <= end; j++) put(x + j * d, y + 7, M.STONE);
      if (bank === "shelf") for (let j = 53; j <= 61; j++) put(x + j * d, 108, M.STONE);
      if (bank === "rungs") {
        for (let j = 42; j <= 61; j++) put(x + j * d, 76, M.INERT);
        for (let j = 62; j <= 64; j++) put(x + j * d, 76, M.LADDER);
      }
      check(w.pTrySwing(g, p, x, y), "could not start a swing");
      let lowered = false;
      for (let k = 0; k < 300 && (p.rope || p.jumping || p.chute || p.falling) && !p.dead; k++) {
        w.pStep(g, p);
        if (p.rope?.mode === "abseil") lowered = true;
      }
      check(lowered === (bank !== "wide"), "wrong release over " + bank);
      check(!p.dead && p.y === y + 6 && (p.x - x) * d >= 36, "missed " + bank);
    }
  });

  test("skyward: a hop past a ladder leaves room for drift if the chute fails", () => {
    for (let d of [-1, 1]) {
      let { w, g, M, p, put } = town(d, 0), x = 135;
      stand(p, x, 38);
      p.dir = d;
      for (let j = 0; j <= 5; j++) put(x + d * j, 39, M.PLANK);
      put(x + d, 29, M.PLANK);
      for (let j = 6; j <= 8; j++) { put(x + d * j, 76, M.LADDER); put(x + d * j, 109, M.STONE); }
      function water(top) {
        for (let j = 9; j <= 15; j++) for (let y = top; y < 112; y++) put(x + d * j, y, M.WATER);
      }
      function route() {
        let hook = false;
        w.navEdges(g, x, 38, (a, b, cost, move) => {
          if (a === x + d && b === 28 && move === w.NAV_HOOK) hook = true;
        });
        return hook;
      }
      water(108);
      w.eval("SKY_SAFETY = false");
      check(route() && !w.skyHookBad(g, x, 38, d), "missing the old shortcut");
      w.eval("SKY_SAFETY = true");
      check(!route() && !w.pTryHook(g, p, x, 38, d), "hooked over a fatal drop beyond the ladder");
      water(105);
      check(!route() && !w.pTryHook(g, p, x, 38, d), "a fast fall can skip the last two chances to swim");
      water(104);
      check(route() && w.pTryHook(g, p, x, 38, d), "no hook with room to swim");
    }
  });

  test("skyward: a late chute can drift beyond a bank that would catch an earlier fall", () => {
    for (let d of [-1, 1]) {
      let { w, g, M, p, put } = town(d, 0), x = 135;
      stand(p, x, 38);
      p.dir = d;
      for (let j = -10; j <= 1; j++) put(x + d * j, 39, M.PLANK);
      put(x + d, 29, M.PLANK);
      for (let j = 2; j <= 8; j++) for (let y = 109; y < 112; y++) put(x + d * j, y, M.STONE);
      let hook = false;
      w.navEdges(g, x, 38, (a, b, cost, move) => { if (a === x + d && move === w.NAV_HOOK) hook = true; });
      check(!hook && w.skyHookBad(g, x, 38, d) && !w.pTryHook(g, p, x, 38, d), "the bank ends before the drift");
      for (let j = 11; j <= 28; j++) put(x + d * j, 39, M.PLANK);
      check(w.skyHookBad(g, x, 38, d), "the facing deck is overhead by the time the walker reaches it");
      for (let j = 9; j <= 28; j++) for (let y = 105; y < 112; y++) put(x + d * j, y, M.WATER);
      check(w.skyHookBad(g, x, 38, d), "seven rows of water cannot catch every chute");
      for (let j = 9; j <= 28; j++) put(x + d * j, 104, M.WATER);
      check(!w.skyHookBad(g, x, 38, d), "missed deep water beyond the bank");
    }
  });

  test("skyward: a chute can open below a rung or above the lip of a short drop", () => {
    for (let d of [-1, 1]) {
      let { w, g, M, put } = town(d, 0), x = 135;
      put(x, 39, M.PLANK); put(x + d, 39, M.PLANK); put(x + d, 29, M.PLANK);
      function shelf(y, mat) { for (let j = 2; j <= 8; j++) put(x + d * j, y, mat); }
      shelf(32, M.LADDER);
      check(w.skyHookBad(g, x, 38, d), "the rungs would not catch a falling villager");
      shelf(32, M.EMPTY);
      shelf(57, M.STONE);
      check(w.skyHookBad(g, x, 38, d), "overlooked the height of the hop");
      shelf(54, M.STONE);
      check(!w.skyHookBad(g, x, 38, d), "no space to open a chute here");
    }
  });

  test("skyward: a missed leap from high up beside a ledge is a fall with a fall's chances (the rope, or the parachute); in open sky it is a fall", () => {
    let caught = 0, died = 0, open = 0;
    for (let k = 0; k < 40; k++) {
      let T = town(), { w, g, p } = T;
      cliff(T);
      w.eval("skyStep = function () {}");
      stand(p, 131 + (k % 4) * 0.7, 30 + (k % 5));
      Object.assign(p, { jumping: true, vy: 0.4 + (k % 3) * 0.3, jx: 0.3, dir: 1, fallY: 10 });
      for (let t = 0; t < 400 && !p.dead && (p.jumping || p.falling || p.rope); t++) sim.step(w, 1);
      if (p.dead) died++; else caught++;
    }
    for (let k = 0; k < 5; k++) {
      let T = town(), { w, g, p } = T;
      w.eval("skyStep = function () {}");
      stand(p, 200 + k, 12);
      Object.assign(p, { jumping: true, vy: 0.5, jx: 0.3, dir: 1, fallY: 0 });
      for (let t = 0; t < 30 && !p.dead && !p.chute; t++) sim.step(w, 1);
      if ((p.dead || p.chute) && !p.jumping) open++;
    }
    check(!died && caught === 40, died + " of 40 died beside the ledge");
    check(open === 5, "only " + open + " of 5 missed leaps in open sky fell (dead, or the parachute out)");
  });

  test("skyward: a missed leap keeps its downward speed and the full drop", () => {
    let { w, g, p } = town();
    stand(p, 200, 60);
    Object.assign(p, { jumping: true, vy: 1.5, jx: 0.3, fallY: 45 });
    w.pJump(g, p);
    check(p.falling && !p.jumping && !p.jx && p.fallY === 45, "lost the fall or its height");
    check(Math.abs(p.vy - 1.59) < 1e-6 && Math.abs(p.y - 61.59) < 1e-6, "fall restarted at " + p.y + " with speed " + p.vy);
  });

  test("skyward: a recorded fall uses the rules in force before the first switch", () => {
    for (let mixed of [false, true]) {
      let h = H.open({ seed: 5 }), copy = H.open();
      if (mixed) h.eval("STORE_LIMITS = false");
      h.give(["deck"]);
      for (let [k, v] of Object.entries({ x: 200.5, y: 60, fallY: 45, jumping: true, vy: 1.5, jx: 0.3 })) h.set("g.peasants[0]." + k, v);
      h.step(1);
      h.set("SKY_PLANS", false);
      let sc = h.scenario();
      check(mixed ? sc.version === 26 && sc.skyPlans : sc.version >= 28, "missed the initial rules");
      check(copy.replay(sc).matches && copy.g.peasants[0].vy > 1.5, "recorded fall lost its speed");
      copy.replay({ ...sc, version: 27, skyPlans: undefined });
      check(copy.g.peasants[0].vy === 0.09 && copy.game.SKY_PLANS && copy.game.STORE_LIMITS, "old fall changed or rules leaked");
    }
  });

  test("skyward: with the idea, a route's quick looks either side of a place are the slow ones, place by place, on a tower's ledges", () => {
    /* the town with its slabs and steps (drops that kill and drops that do not), and a patch of everything a route looks
       at scattered at random over a third of it, looked at from every place (as test/run.js does without the idea) */
    let T = town(), { w, g, M } = T, gw = g.gw, gh = g.gh, r = 777;
    cliff(T);
    for (let y = 14; y <= 19; y++) for (let x of [129, 130]) w.sandPlace(g, y * gw + x, M.STONE);
    for (let y = 66; y <= 71; y++) for (let x of [189, 190]) w.sandPlace(g, y * gw + x, M.STONE);
    let mats = [M.EMPTY, M.EMPTY, M.EMPTY, M.EMPTY, M.EMPTY, M.EMPTY, M.SAND, M.STONE, M.WATER, M.PLANT, M.WOOD, M.LADDER, M.PLANK, M.BRICK];
    let rnd = n => { r = (r * 1664525 + 1013904223) >>> 0; return r % n; };
    for (let y = 10; y < 112; y++) for (let x = 2; x < 76; x++) if (!rnd(3)) { let i = y * gw + x; g.m[i] = mats[rnd(mats.length)]; g.aux[i] = rnd(6); }
    w.pGrate(g, 0);
    check(!w.P_SINK && w.pNoGr(g), "(the test wants nobody sinking and no grates)");
    let oa = [], ob = [], looked = 0, kept = 0, all = 0;
    let addA = (a, b, c, m) => oa.push(a, b, c, m), addB = (a, b, c, m) => ob.push(a, b, c, m);
    for (let deck of [true, false]) {
      if (deck) g.know.deck = "TEST"; else delete g.know.deck;
      let n = 0;
      for (let y = w.P_JUMP + 8; y + 4 < gh; y++) for (let x = 1; x <= gw - 2; x++) {
        oa.length = 0; ob.length = 0;
        w.navSidesQ(g, x, y, addA); w.navSides(g, x, y, addB);
        if (oa.join() !== ob.join()) throw new Error("at " + x + "," + y + (deck ? " with" : " without") + " the idea: quick " + oa.join() + ", slow " + ob.join());
        if (oa.length) looked++;
        n += oa.length;
      }
      if (deck) kept = n; else all = n;
    }
    check(looked > 3000 && kept < all, looked + " places looked at; " + kept + " ways on with the idea, " + all + " without");
  });

  /* ---------------- wet feet, footing, giving up ---------------- */

  test("skyward: a rung under water is not a broken way up, and a floor is planned through a puddle; flag off, as today", () => {
    for (let on of [true, false]) {
      let T = town(), { w, g, M, base } = T;
      w.eval("SKYWARD = " + on);
      let rung = base.plan.find(e => e.v === M.LADDER);
      g.m[rung.i] = M.WATER;
      check(w.loftSound(g, base) === on, "a rung under water: sound " + w.loftSound(g, base));
      g.m[rung.i] = M.LADDER;
      w.sandPlace(g, (base.P - 20) * g.gw + base.hx0, M.WATER);
      base.loftAfter = 0;
      check(!!w.loftPlan(g, base, "home", on) === on, (on ? "no " : "") + "floor through a puddle: " + w.PL_WHY);
    }
  });

  /* (and none on a sown seed, snow, ice or ash: seed 12's second run put a leg on a seed, and the reaped field left it over air; wide seed 11 a ladder on a frozen pond) */
  test("skyward: no ladder or leg is planned onto a sapling, a seed, snow, ice or ash; flag off, it is", () => {
    for (let on of [true, false]) for (let v of ["SAPLING", "SEED", "SNOW", "PACKSNOW", "ICE", "ASH"]) {
      let T = town(), { w, g, M } = T;
      w.eval("SKYWARD = " + on);
      let r = w.plPlan(g, 150, 19, 1, false, {});
      check(r && r.lad >= 0, "(the test wants a deck with a ladder) " + w.PL_WHY);
      let f = w.plFoot(g, r.lad, r.P, w.PL_LAD);
      w.sandPlace(g, f * g.gw + r.lad, M.EMPTY);
      w.sandPlace(g, f * g.gw + r.lad, M[v]);
      check(!!w.plPlan(g, 150, 19, 1, false, {}) === !on, "a ladder onto " + v + ": " + (on ? "planned" : "refused · " + w.PL_WHY));
    }
  });

  function snowOrder(snow, depth, legacy = false, cover = false) {
    let w = sim.load(5), g = w.g, M = w.MAT;
    w.sandClear(g);
    if (legacy) w.eval("SKY_PLANS = false");
    g.know.deck = "TEST";
    for (let x = 0; x < g.gw; x++) {
      if (cover) w.sandPlace(g, 110 * g.gw + x, M.PLANT);
      let ground = 111 + depth(x);
      w.sandPlace(g, ground * g.gw + x, M.STONE);
      for (let y = 111; y < ground; y++) w.sandPlace(g, y * g.gw + x, M[snow]);
    }
    let hut = w.bNew(g, "house", null, [w.bE(g, 130, 110, M.PLANK, 1)], [130, 110, 130, 110], { hut: true, done: true });
    w.plWhy("edge");
    if (snow !== "EMPTY") check(!w.plFind(g, 130) && (legacy || w.PL_WHY !== "edge"), "village chose " + snow + " or kept a stale reason");
    g.tick = 299;
    act(w, hut, "platform");
    g.tick++;
    w.plStep(g);
    return { w, g, M, s: decks(g)[0] };
  }

  test("skyward: a CURSOR platform reaches firm ground through snow while the village waits", () => {
    for (let snow of ["SNOW", "PACKSNOW", "EMPTY"]) for (let depth of [() => 1, x => x % 2 ? 1 : 2, x => x % 2 ? 2 : 1, () => 8]) {
      let { w, g, M, s } = snowOrder(snow, depth), p = g.peasants[0];
      check(s?.commissioned && s.fy === 110 + Math.max(...[s.lad - 1, s.lad, s.lad + 1].map(depth)), "order did not find ground through " + snow + " " + w.PL_WHY);
      for (let x = s.lad - 1; x <= s.lad + 1; x++)
        check(g.m[(110 + depth(x)) * g.gw + x] === M[snow], "planning cleared snow before construction");
      /* RAISE would replace a rock in a rung's way. Let the builder choose and pay for each cell. */
      s.stock = { wood: s.plan.length };
      for (let k = 0; k < s.plan.length; k++) {
        let e = w.bNext(g, s, null);
        check(e, "could not place every rung and post");
        w.bPlace(g, s, e, p);
      }
      check(w.bFinished(g, s), "builder did not finish");
      w.bFinish(g, s, p);
      check(w.loftSound(g, s), "builder left a broken way up");
      let feet = s.plan.filter(e => (e.v === M.LADDER || e.v === M.TRESTLE) && Math.floor(e.i / g.gw) === 110 + depth(e.i % g.gw));
      check(feet.filter(e => e.v === M.LADDER).length === 3 && feet.length >= 5 && feet.every(e => g.m[e.i + g.gw] === M.STONE), "feet above the stone");
    }
  });

  test("skyward: CURSOR refuses ice, cliffs and drifts too deep to dig", () => {
    for (let [snow, depth] of [["ICE", () => 1], ["PACKSNOW", () => 9], ["SNOW", x => x % 2 ? 1 : 7]]) {
      let { g, s } = snowOrder(snow, depth);
      check(!s && g.feed.some(a => a.text.includes("footing")), "bad footing accepted or stale news for " + snow);
    }
    check(!snowOrder("PACKSNOW", () => 8, false, true).s, "the plants on top count towards digging depth");
    let { g, s } = snowOrder("SNOW", () => 1, true);
    check(!s && g.feed.some(a => a.text.includes("clear a way for the ladder")), "the old order or its news changed");
  });

  test("skyward: both searches stop at two street decks and CURSOR can still order a third", () => {
    let T = town(), { w, g, base, q } = T;
    let second = finish(w, w.plCommit(g, null, w.plFindJoin(g, base.cx, {}, 2)));
    check(w.plFindJoin(g, second.cx)?.join === second.id, "the fixture needs room along the street");
    for (let resident of [undefined, q]) {
      let r = w.plFindAny(g, Math.floor(second.cx), resident);
      check(!r?.join, "fallback added a third deck");
    }
    let hut = w.bNew(g, "house", null, [w.bE(g, 50, 110, T.M.PLANK, 1)], [50, 110, 50, 110], { hut: true, done: true });
    act(w, hut, "platform");
    check(w.plNext(g, second)?.commissioned, "a player order was capped");
  });

  test("skyward: a first deck given up before it was finished takes its rungs and braces with it; flag off they stand", () => {
    for (let on of [true, false]) {
      let T = town(), { w, g, M } = T;
      w.eval("SKYWARD = " + on);
      let s = w.plCommit(g, T.p, w.plPlan(g, 150, 19, 1, false, {}));
      check(!s.commissioned, "(the test wants a deck of a villager's own, not one the sky ordered)");
      let laid = s.plan.filter(e => e.v === M.LADDER || e.v === M.TRESTLE);
      laid.forEach(e => { w.sandSet(g, e.i, e.v); g.aux[e.i] = e.a; });
      check(laid.length > 9 && laid.every(e => g.m[e.i] === e.v), "(the test wants rungs laid) " + laid.filter(e => g.m[e.i] === e.v).length + " of " + laid.length);
      w.bRemove(g, g.sites.indexOf(s));
      let left = laid.filter(e => g.m[e.i] === e.v).length;
      check(on ? left === 0 : left === laid.length, left + " of " + laid.length + " rungs and braces stand");
    }
    /* a finished deck in repair: not touched */
    let T = town(), { w, g } = T, s = finish(w, w.plCommit(g, T.p, w.plPlan(g, 150, 19, 1, false, {})));
    s.repair = true;
    let n = s.plan.filter(e => g.m[e.i] === e.v).length;
    w.bRemove(g, g.sites.indexOf(s));
    check(s.plan.filter(e => g.m[e.i] === e.v).length === n, "a finished deck in repair crumbled");
  });

  /* ---------------- moving up ---------------- */

  test("skyward: somebody from a hut is given the new plot's house, lives in the hut till it is up, then owns it; not in winter", () => {
    for (let winter of [false, true]) {
      let T = town(), { w, g, p, q } = T;
      g.peasants = [p, q];
      stand(q, 60, 111);
      let hut = w.bHut(g, 50, 11, 112, 11, q, []);
      finish(w, hut);
      check(q.home === hut.id, "(the test wants q in a hut)");
      if (winter) g.seasonStart = g.tick - w.SEASON_TICKS;
      let s = finish(w, w.plCommit(g, null, w.plFindJoin(g, T.base.cx, {})));
      let h = s.house && w.bSite(g, s.house);
      if (winter) { check(!h, "a house given out in winter"); continue; }
      check(h && h.owner === q.id && h.moveUp === hut.id, "no house for the hut-dweller");
      g.tick += 30 - g.tick % 30; w.moveUpStep(g);
      check(q.home === hut.id && hut.owner === q.id, "moved out of the hut before the house is up");
      finish(w, h);
      g.tick += 30; w.moveUpStep(g);
      check(q.home === h.id && !hut.owner && !h.moveUp, "not moved up: home " + q.home + ", hut owner " + hut.owner);
    }
    /* the house given up: the hut is still theirs */
    let T = town(), { w, g, p, q } = T;
    g.peasants = [p, q];
    stand(q, 60, 111);
    let hut = w.bHut(g, 50, 11, 112, 11, q, []);
    finish(w, hut);
    let s = finish(w, w.plCommit(g, null, w.plFindJoin(g, T.base.cx, {}))), h = w.bSite(g, s.house);
    w.bRemove(g, g.sites.indexOf(h));
    g.tick += 30 - g.tick % 30; w.moveUpStep(g);
    check(q.home === hut.id && hut.owner === q.id, "the hut lost with the house given up");
  });

  test.clearSkies("skyward: a cane bed lit on the first floor loses no board, rung or brace, and is sown again", () => {
    let T = town(-1, 19, true), { w, g, M } = T, s = ripeBed(T);
    let wood = s.plan.filter(e => e.v !== M.EMPTY), whole = () => wood.filter(e => g.m[e.i] === e.v).length, n = whole();
    let y = s.P - 2 - w.meadowHeight(M.FRAMECANE);
    for (let x of w.caneCols(s)) w.sandSet(g, (y + 2) * g.gw + x, M.FIRE);
    let burnt = 3, least = n;
    for (let t = 0; t < 6000; t++) {
      sim.step(w, 1);
      burnt = Math.min(burnt, poles(T, s), stools(T, s));
      least = Math.min(least, whole());
    }
    check(burnt < 3, "(the test wants the cane burnt)");
    check(least === n, (n - least) + " of " + n + " cells of the bed's deck lost to the fire");
    check(stools(T, s) === 3, "the bed not sown again: " + stools(T, s) + " stools");
  });

  /* (plan §4.8: a bed lit high up takes the wood of the floors around it; what it may not do is kill, or bring a stone
     floor down. the burnt floors are reopened for mending, and the bed is sown again once it is whole) */
  test.clearSkies("skyward: a cane bed lit on floor 3 of five: nobody dies, every stone floor stands, the burnt floors are offered for mending, the bed sown again once whole", () => {
    let T = town(-1, 19, true), { w, g, M, p } = T;
    w.eval("skyStep = function () {}");
    delete g.know.forest;
    /* (the upper floors of stone, as a mason's village lays them: platforms.ts) */
    g.know.masonry = "TEST";
    w.eval("window.__stone = bStoneToHand; bStoneToHand = function () { return 99; }");
    let F2 = floorOn(T, T.base);
    w.curDo(g, "cur:up-cane:s:" + F2.id);
    let s = g.sites.find(t => t.kind === "deck" && t.below === F2.id);
    check(s && s.cane, "no cane bed ordered on floor 2 · " + w.PL_WHY);
    finish(w, s);
    let F4 = floorOn(T, s), F5 = floorOn(T, F4), tower = [T.base, F2, s, F4, F5];
    w.eval("bStoneToHand = window.__stone");
    for (let t = 0; t < 3000 && poles(T, s) < 3; t++) sim.step(w, 1);
    check(poles(T, s) === 3, "(the test wants three ripe poles)");
    let stone = tower.flatMap(u => u.plan.filter(e => e.v === M.BRICK)), lost = u => u.plan.filter(e => e.v !== M.EMPTY && g.m[e.i] !== e.v).length;
    check(stone.length > 0, "(the test wants stone floors) " + [...new Set(tower.flatMap(u => u.plan.map(e => w.MAT_NAME[e.v])))]);
    let y = s.P - 2 - w.meadowHeight(M.FRAMECANE);
    for (let x of w.caneCols(s)) w.sandSet(g, (y + 2) * g.gw + x, M.FIRE);
    let burnt = 3, burned = new Set(), offered = new Set();
    for (let t = 0; t < 6000; t++) {
      sim.step(w, 1);
      burnt = Math.min(burnt, poles(T, s), stools(T, s));
      check(!p.dead, "died in the fire at " + g.tick);
      for (let e of stone) check(g.m[e.i] === M.BRICK, "a stone floor's cell gone at " + g.tick);
      for (let u of tower) { if (lost(u)) burned.add(u.id); if (u.repair) offered.add(u.id); }
    }
    check(burnt < 3, "(the test wants the cane burnt)");
    for (let id of burned) check(offered.has(id) || !lost(tower.find(u => u.id === id)), "burnt floor " + id + " not offered for mending");
    /* mended (the wood is the village's to find: §4.8), the bed is sown again */
    for (let u of tower) if (lost(u)) finish(w, u);
    g.tick += 600 - g.tick % 600; w.caneKeep(g);
    check(stools(T, s) === 3, "the mended bed not sown again: " + stools(T, s) + " stools");
  });

  test.clearSkies("skyward: the wood ledger: with a bed and a floor going up, wood changes only by cane cut and cells laid at their cost", () => {
    let T = town(-1, 19, true), { w, g, M, p } = T;
    w.eval("TRADER_VISITS = false");   /* (nobody sells a board to a peddler) */
    g.peasants = [p, T.q];
    stand(T.q, 70, 111);
    ripeBed(T);
    w.plCommit(g, p, plot(T));
    w.eval("window.__wood = { cut: 0, laid: 0 };" +
      "meadowTaskOne = (function (f) { return function (g, p, k) { var b = p.boards || 0, r = f(g, p, k); if (k.crop === MAT.FRAMECANE) window.__wood.cut += (p.boards || 0) - b; return r; }; })(meadowTaskOne);" +
      "bPay = (function (f) { return function (g, p, s, e) { var pr = bPrice(e), ok = f(g, p, s, e); if (ok && pr && pr.r === 'wood' && !(s.hill && hlPay)) window.__wood.laid += pr.n; return ok; }; })(bPay)");
    let total = () => g.peasants.reduce((n, q) => n + (q.boards || 0) + w.B_BOARDS * (q.logs || 0), 0) +
      g.sites.reduce((n, s) => n + (s.stock && s.stock.wood || 0) + (s.bins && s.bins.wood || 0), 0);
    let t0 = total();
    for (let t = 0; t < 20000; t += 100) {
      sim.step(w, 100);
      let L = w.eval("window.__wood"), now = total();
      check(Math.abs(now - (t0 + L.cut - L.laid)) < 1e-6, "at " + g.tick + ": " + now + " wood, against " + t0 + " + " + L.cut + " cut - " + L.laid + " laid");
    }
    let L = w.eval("window.__wood");
    check(L.cut >= 12 && L.laid > 0, "(the test wants cane cut and cells laid) " + JSON.stringify(L));
  });

  /* ---------------- the village's plan ---------------- */

  test("skyward: nobody holds wood, everybody housed: the village still lays a plot along the street. flag off: nothing", () => {
    for (let on of [true, false]) {
      let T = town(), { w, g, p } = T;
      w.eval("SKYWARD = " + on);
      check(w.bWood(p) === 0, "(the test wants nobody with wood)");
      let n = decks(g).length;
      w.plStep(g);
      check(on ? decks(g).length === n + 1 : decks(g).length === n, (on ? "no plot laid" : "a plot laid with the flag off") + ": " + decks(g).length);
      if (on) {
        let s = decks(g)[n];
        check(!s.done && s.joins && s.joins.length, "the plot is not along the street");
        g.tick += w.SKY_EVERY; w.plStep(g);
        check(decks(g).length === n + 1, "a second plot while the first waits");
      }
    }
  });

  test("skyward: a stalled site holds nothing up: untouched 6000 ticks, the plan goes on; touched 5000 ago, it waits", () => {
    for (let ago of [6000, 5000]) {
      let T = town(-1, 19, true), { w, g } = T, r = w.plFindJoin(g, T.base.cx, {}), s = w.plCommit(g, null, r);
      s.last = g.tick - ago;
      let n = g.sites.length;
      w.skyStep(g);
      check(ago === 6000 ? g.sites.length > n : g.sites.length === n, ago + " ticks: " + (g.sites.length - n) + " sites begun");
    }
  });

  test("skyward: a third of the village hungry, nothing is begun", () => {
    let T = town(-1, 19, true), { w, g, p, q, z } = T;
    g.peasants = [p, q, z];
    q.home = z.home = 0;
    p.hunger = w.P_HUNGRY + 1;
    let n = g.sites.length;
    w.skyStep(g);
    check(g.sites.length === n, "begun while hungry");
    p.hunger = 0;
    w.skyStep(g);
    check(g.sites.length > n, "(the test wants the plan to begin something fed)");
  });

  /* (rule 9 for the homeless with wood, or none, too: plTry) */
  test("skyward: in winter a homeless villager begins nothing through plTry but a first cane bed; in spring they do", () => {
    let go = (forest, winter, bed) => {
      let T = town(-1, 19, forest), { w, g, q } = T;
      w.eval("sCrowded = function () { return true; }");
      g.peasants = [T.p, q]; stand(q, 70, 111); q.boards = 30;
      if (bed) finish(w, w.plCommit(g, null, w.plFindJoin(g, T.base.cx, {}))).cane = true;
      if (winter) g.seasonStart = g.tick - w.SEASON_TICKS;
      check(w.isWinter(g) === winter, "(the test wants " + (winter ? "winter" : "spring") + ")");
      let n = g.sites.length, ok = w.plTry(g, q, 0);
      return { ok: ok && g.sites.length > n, cane: ok && g.sites[g.sites.length - 1].cane };
    };
    check(go(false, false).ok, "nothing begun in spring");
    check(!go(false, true).ok, "begun in winter with no need of cane");
    let c = go(true, true);
    check(c.ok && c.cane, "no first bed in winter: " + JSON.stringify(c));
    check(!go(true, true, true).ok, "begun in winter with a bed");
  });

  /* (a floor given up before it was up: rested, its stack takes another; it does not wait 60000 ticks) */
  test("skyward: a floor removed unfinished frees its stack after a rest", () => {
    let T = town(), { w, g } = T;
    let r = w.loftPlan(g, T.base, "home", true), s = w.plCommit(g, null, r);
    check(T.base.loftAfter > g.tick + 50000, "(the test wants the stack held) " + (T.base.loftAfter - g.tick));
    w.bRemove(g, g.sites.indexOf(s));
    check(T.base.loftAfter <= g.tick + w.SKY_REST, "the stack held " + (T.base.loftAfter - g.tick) + " ticks by a floor given up");
  });

  test("skyward: a bridge's card offers no room; a house on a plot is for a homeless villager busy at a bucket, not for a hut-dweller", () => {
    let V = town(1), X = twins(V), r = V.w.skyBridge(V.g, X.A2, X.B2), b = V.w.plCommit(V.g, null, r);
    b.span = r.span; b.level = r.level;
    let acts = V.w.loftActs(V.g, b).map(a => a.what);
    check(!acts.some(a => /^up-/.test(a)), "a room offered on a bridge: " + acts);
    let U = town(), { w, g, p, q, z } = U;
    g.peasants = [p, q, z];
    stand(q, 60, 111); stand(z, 70, 111);
    finish(w, w.bHut(g, 50, 11, 112, 11, q, []));
    z.task = { kind: "bucket" };
    let s = finish(w, w.plCommit(g, null, w.plFindJoin(g, U.base.cx, {})));
    let h = w.bSite(g, s.house);
    check(!(h && h.moveUp), "the house given to the hut-dweller with somebody homeless");
  });

  test("skyward: in winter nothing is begun but a first cane bed, and a site already open is still built", () => {
    let T = town(-1, 19, true), { w, g, p } = T;
    g.seasonStart = g.tick - w.SEASON_TICKS;
    check(w.isWinter(g), "(the test wants winter)");
    /* the woods gone: the first bed goes up, winter or not */
    let n = decks(g).length;
    w.skyStep(g);
    let s = decks(g)[n];
    check(s && s.cane, "no first bed in winter");
    /* and with a bed, nothing else: not even its floor's next */
    finish(w, s);
    let m = g.sites.length;
    g.tick += w.SKY_EVERY; w.skyStep(g);
    check(g.sites.length === m, "begun in winter with a bed");
    /* the woods not gone: nothing at all */
    let U = town(), u = U.w, ug = U.g;
    ug.seasonStart = ug.tick - u.SEASON_TICKS;
    m = ug.sites.length;
    u.skyStep(ug);
    check(ug.sites.length === m, "begun in winter with no need of cane");
    /* a site open is built: a builder at a plot keeps at it */
    let r = u.plFindJoin(ug, U.base.cx, {}), o = u.plCommit(ug, U.p, r);
    U.p.boards = 20;
    let laid = () => o.plan.filter(e => u.curOk(ug, e)).length, l0 = laid();
    sim.step(u, 3000);
    check(laid() > l0, "nothing laid of a site open in winter");
  });

  test("skyward: the store the village puts on top is loftExpand's own choice", () => {
    for (let have of [{ stone: 30, boards: 12 }, { boards: 30 }]) {
      let choice = [];
      for (let on of [true, false]) {
        let T = town(), { w, g, p } = T;
        Object.assign(p, have);
        w.eval("SKYWARD = " + on);
        T.base.loftAfter = 0;
        if (on) choice.push(w.skyRoom(g, T.base));
        else {
          let n = g.sites.length;
          w.loftExpand(g);
          choice.push(g.sites.length > n ? g.sites[n].loft : null);
        }
      }
      check(choice[0] && choice[0] === choice[1], JSON.stringify(have) + ": the village chose " + choice[0] + ", loftExpand " + choice[1]);
    }
    let T = town();
    check(T.w.skyRoom(T.g, T.base) === null, "a store with nothing to put in it");
  });

  test("skyward: flag off keeps plTry's winter street, loftExpand's surplus and the old rise over a store", () => {
    let T = town(), { w, g, q } = T;
    w.eval("SKYWARD = false");
    g.peasants.push(q); g.noPlotT = g.tick; g.seasonStart = g.tick - w.SEASON_TICKS;
    q.boards = 5;
    check(w.isWinter(g) && !w.plTry(g, q, 1) && w.plTry(g, q, 0), "the old winter plan or cooldown changed");
    check(w.plNext(g, T.base)?.owner === q.id, "the old plan did not run the street on");
    let U = town();
    U.w.eval("SKYWARD = false");
    U.w.loftExpand(U.g);
    check(!U.w.loftAbove(U.g, U.base), "the old village built with empty pockets");
    U.p.boards = 30;
    U.w.loftExpand(U.g);
    let store = U.w.loftAbove(U.g, U.base);
    check(store?.loft === "timber" && U.base.P - store.P === 18, "no timber loft over the house");
    finish(U.w, store);
    let next = U.w.loftHome(U.g, U.q);
    check(next?.below === store.id && store.P - next.P === 14, "the old rise over a store changed");
  });
  /* ---------------- even floors, two stacks, and the bridge ---------------- */

  /* a village floor on D, finished: the village's own (sky), or as CURSOR orders one */
  function floorOn(T, D, room = "home", sky = true) {
    let r = T.w.loftPlan(T.g, D, room, sky);
    check(r, "no floor on " + D.id + " · " + T.w.PL_WHY);
    return finish(T.w, T.w.plCommit(T.g, null, r));
  }
  /* town(1): its deck's ladder at its right end. and a second tower six columns off that end, on the same row, its ladder
     at its left; and a floor on each, their hatches at the far ends (a floor's ladder comes up at the other end from the
     one below it), the second's mirroring the first's */
  function twins(T) {
    let { w, g } = T, B = finish(w, w.plCommit(g, null, w.plPlan(g, 105, 19, -1, true, {}, 100)));
    let A2 = floorOn(T, T.base), B2 = floorOn(T, B);
    return { A: T.base, B, A2, B2 };
  }
  function planks(T, xa, xb, P) { let n = 0; for (let x = xa; x <= xb; x++) if (T.g.m[P * T.g.gw + x] !== T.M.EMPTY) n++; return n; }

  test("skyward: a free hand can leave a snowball fight to join two towers at thaw", () => {
    let T = town(1), { w, g, p } = T;
    twins(T);
    p.task = { kind: "snowball", ball: false };
    w.eval("SKY_SAFETY = false");
    w.skyStep(g);
    check(w.skyBridgePlan(g), "old village started the bridge");
    w.eval("SKY_SAFETY = true");
    for (let [a, prop, value] of [[p, "cold", 100], [p, "hunger", w.P_HUNGRY], [p.task, "ball", true]]) {
      let old = a[prop];
      a[prop] = value;
      w.skyStep(g);
      check(w.skyBridgePlan(g) && p.task.kind === "snowball", "interrupted a player with " + prop);
      a[prop] = old;
    }
    w.skyStep(g);
    check(decks(g).some(s => s.span) && p.task.kind === "build", "waited for the snowball fight");
  });

  test("skyward: a finished bridge between two floors under repair adds no height", () => {
    let T = town(1), { w, g } = T, { A2, B2 } = twins(T);
    w.skyStep(g);
    let bridge = finish(w, decks(g).find(s => s.span));
    check(bridge.level === 2 && SKY.finishedFloors(g.sites) === 2, "missed the second floor");
    for (let s of [A2, B2]) { s.done = false; s.repair = true; }
    w.skyBridgesLost(g);
    check(g.sites.includes(bridge) && bridge.done, "fixture lost the span");
    check(SKY.finishedFloors(g.sites) === 1, "measured the bridge as a second floor");
  });

  test("skyward: a bell needs room above the top floor", () => {
    let T = town(), { w, g, p, q, z } = T, top = T.base;
    while (!top.summit) top = floorOn(T, top);
    g.peasants.push(q);
    let home = finish(w, w.plHouseOn(g, top));
    check(home.F === 15, "expected a roof on row one");
    p.gold = 2;
    check(!w.mPlanBell(g, p), "a bell planned outside the valley");
    g.peasants.push(z);
    let lower = finish(w, w.bHousePlan(g, z, 50, 112, [], []));
    check(w.mPlanBell(g, p) && g.sites.at(-1).on === lower.id, "did not try a lower roof");
  });

  test("skyward: the village builds up beside a finished bridge after getting the two towers level", () => {
    let T = town(1), { w, g } = T, { A2, B2 } = twins(T);
    w.skyStep(g);
    let bridge = decks(g).find(s => s.span);
    let A3 = floorOn(T, A2);
    g.tick += w.SKY_REST;
    check(w.skyTops(g)[0] === B2, "gave priority to an unfinished bridge");
    finish(w, bridge);
    check(w.skyTops(g)[0] === A3, "did not use the taller flight");
    w.eval("SKY_TOWERS = false");
    check(w.skyTops(g)[0] === B2, "old rules changed");
  });

  test("skyward: an old ladder nobody owns rules out the plot overhead", () => {
    let { w, g, M } = town();
    let find = () => w.plPlan(g, 150, 19, 1, false, {});
    let r = find(), i = (r.P + 4) * g.gw + 158;
    for (let c of [M.LADDER, M.TRESTLE]) {
      w.sandPlace(g, i, c);
      check(!find(), "put the ladder over a ruin");
      w.eval("SKY_TOWERS = false");
      check(find(), "fixture did not isolate the stray post");
      w.eval("SKY_TOWERS = true");
    }
  });

  test("skyward: posts can stand on a whole hut roof above its beam, never the eaves", () => {
    let { w, g, M, q } = town();
    let beam = 97, left = 32, x = left + 10, top = beam - 9;
    for (let k = left; k < left + 22; k++) w.sandPlace(g, beam * g.gw + k, M.WOOD);
    let hut = finish(w, w.bHut(g, left, 22, 112, 15, q, w.bHutRoof(g, left, 22, beam)));
    let foot = (x, roof, joined) => w.plFoot(g, x, top - 8, 35, roof, { street: true, joined });
    check(foot(x, true, true) === top, "missed the ridge");
    check(foot(left - 1, true, true) < 0 && foot(x, false, true) < 0, "used the eaves or put a ladder on the roof");
    check(foot(x, true, false) < 0, "changed the old search");
    for (let attr of ["repair", "burning", "handH", "handD", "handX"]) {
      hut[attr] = 1;
      check(foot(x, true, true) < 0, "used a roof in " + attr);
      hut[attr] = 0;
    }
    for (let y of [beam, beam - 4]) {
      let i = y * g.gw + x, c = g.m[i];
      w.sandPlace(g, i, M.EMPTY);
      check(foot(x, true, true) < 0, "ignored the hole at " + y);
      w.sandPlace(g, i, c);
    }
  });

  test("skyward: the next span starts at the last post, even where an end overhangs the bank", () => {
    for (let d of [-1, 1]) {
      let { w, g, M } = town(), edge = d > 0 ? 144 : 127;
      let legs = (a, b, inset) => w.plLegs(g, Math.min(a, b), Math.max(a, b), 100, -d, [], { street: true }, inset);
      for (let k = 0; k < 5; k++) w.sandPlace(g, 111 * g.gw + edge - k * d, M.WATER);
      let first = legs(edge - 18 * d, edge);
      check(first?.length && first.at(-1).x === edge - 5 * d - (d > 0 ? 1 : 0), "expected five boards beyond the last post");
      let D = { xa: d > 0 ? edge - 18 : edge, xb: d > 0 ? edge : edge + 18, legs: first };
      let gap = w.skyInset(g, D, d);
      check(gap === 5, "lost the overhang");
      for (let k = 1; k <= 13; k++) w.sandPlace(g, 111 * g.gw + edge + k * d, M.WATER);
      check(legs(edge + d, edge + 23 * d, 0), "fixture lacks room for an ordinary street");
      check(!legs(edge + d, edge + 23 * d, gap), "overlong span between posts");
    }
  });

  test("skyward: at a dead end a neighbour takes the room upstairs before a plot behind the ladder", () => {
    for (let d of [-1, 1]) {
      let { w, g, M, q, base } = town(d);
      for (let y = 1; y < 111; y++) w.sandPlace(g, y * g.gw + (d < 0 ? base.xb + 2 : base.xa - 2), M.INERT);
      g.peasants.push(q);
      let behind = r => r?.join === base.id && r.grow === d;
      w.eval("SKY_UPSTAIRS = false");
      check(behind(w.plFind(g, base.cx, q)), "the version 30 village needs a reverse plot");
      w.eval("SKY_UPSTAIRS = true");
      check(w.plFind(g, base.cx, q)?.below === base.id, "missed the upstairs home");
      check(behind(w.skyJoin(g, base.cx)), "lost the spare plot");
      base.summit = true;
      check(behind(w.plFind(g, base.cx, q)), "left the neighbour homeless when the stairs ran out");
    }
  });

  test("skyward: the village still runs a street up or down a short ladder where no level plot fits", () => {
    for (let down of [false, true]) {
      let { w, g, M, base } = town();
      w.sandPlace(g, 111 * g.gw + base.xa - 6, M.SAPLING);
      for (let x = base.xb + 1; x <= base.xb + 31; x++) {
        w.sandPlace(g, 112 * g.gw + x, M.EMPTY);
        w.sandPlace(g, (down ? 142 : 106) * g.gw + x, M.STONE);
      }
      let r = w.skyJoin(g, base.cx);
      check(r?.join === base.id && r.jl?.hang === down && r.P === base.P + (down ? 6 : -6), "no short ladder " + w.PL_WHY);
      base.handH = 1;
      check(!w.skyJoin(g, base.cx), "extended a platform in the hand");
      base.handH = 0;
      let next = finish(w, w.plCommit(g, null, r));
      check(next.plan.filter(e => e.v === M.LADDER).length === 18, "expected six three-column rungs");
    }
  });

  test("skyward: a second cane bed takes a legged plot off the first ladder", () => {
    for (let d of [-1, 1]) {
      let T = town(d, 19, true), { w, g, M, base } = T;
      let upper = floorOn(T, base);
      upper.cane = true;
      /* Two firm columns for posts, never three for another ground ladder. */
      for (let x = 8; x < g.gw - 8; x += 3) if (x < base.xa || x > base.xb) w.sandPlace(g, 111 * g.gw + x, M.WATER);
      g.tick += w.SKY_REST;
      w.skyStep(g);
      let pair = decks(g).at(-1);
      check(pair !== upper && pair.cane && pair.joins[0] === base.id && pair.lad < 0 && !pair.below, "no shared ladder");
      check(pair.plan.some(e => e.v === M.TRESTLE) && !pair.plan.some(e => e.v === M.LADDER), "missing posts or extra ladder");
      finish(w, pair);
      let other = floorOn(T, pair);
      let A = floorOn(T, upper), B = floorOn(T, other);
      check(!!w.skyBridge(g, A, B) || !!w.skyBridge(g, upper, other), "neither floor can take a bridge");
      check(w.plStreet(g, base).length === 2 && !w.plFindJoin(g, pair.cx, {}, 2), "street ran past two plots");
    }
  });

  test("skyward: village floors rise 18 and match a floor across the way, hatches free on alternate floors; a CURSOR order keeps today's rise", () => {
    let T = town(1), { w, g, M } = T, X = twins(T);
    check(X.A2.P === X.A.P - 18 && X.B2.P === X.A2.P, "floors at " + [X.A.P, X.A2.P, X.B2.P]);
    check(w.skyHatch(X.A2, -1) && !w.skyHatch(X.A2, 1) && w.skyHatch(X.B2, 1) && !w.skyHatch(X.B2, -1), "hatches at " + X.A2.lad + " of " + [X.A2.xa, X.A2.xb] + ", " + X.B2.lad + " of " + [X.B2.xa, X.B2.xb]);
    /* a floor over a store: the village's rises 18, CURSOR's 14 as today */
    let U = town(), store = floorOn(U, U.base, "timber");
    let sky = U.w.loftPlan(U.g, store, "home", true), cur = U.w.loftPlan(U.g, store, "home");
    check(sky && cur && store.P - sky.P === 18 && store.P - cur.P === 14, "over a store: the village's rises " + (sky && store.P - sky.P) + ", CURSOR's " + (cur && store.P - cur.P));
    /* a wide street: the widest second deck, and floors over both plots on one row, 4, 8 or 12 apart, hatches at the outer ends */
    let V = town(1), r = V.w.plFindJoin(V.g, V.base.cx, {}, V.w.SKY_STREET);
    check(r && r.xb - r.xa + 1 === Math.max(...V.w.PL_WIDTHS.filter(W => V.w.plJoin(V.g, V.base, W, {}))), "the street did not take its widest second deck: " + (r && r.xb - r.xa + 1));
    let J = finish(V.w, V.w.plCommit(V.g, null, r)), F1 = floorOn(V, V.base), F2 = floorOn(V, J);
    let [L, R] = F1.xa < F2.xa ? [F1, F2] : [F2, F1], gap = R.xa - L.xb - 1;
    check(F1.P === F2.P && [4, 8, 12].includes(gap), "floors over the street at rows " + [F1.P, F2.P] + ", " + gap + " apart");
    /* (each floor's hatch at the other end from the one below's: the facing ends are free on alternate floors) */
    let L3 = floorOn(V, L), R3 = floorOn(V, R);
    check(L3.P === R3.P && V.w.skyHatch(L3, -1) && V.w.skyHatch(R3, 1), "the third floors' hatches are not at the outer ends: " + [L3.lad, R3.lad]);
    check(V.w.skyHatch(L, 1) && V.w.skyHatch(R, -1), "the second floors' hatches are not at the inner ends: " + [L.lad, R.lad]);
  });

  test("skyward: the soak follows a walk across a finished bridge, in either direction, without counting turns or jumps", () => {
    let T = town(1), { w, g, M, p } = T;
    twins(T);
    g.tick += w.SKY_EVERY - g.tick % w.SKY_EVERY;
    w.skyStep(g);
    let s = g.sites.find(t => t.span), traffic = SKY.bridgeTraffic(M);
    let left = s.xa - 1, right = s.xb + 1;
    function walk(a, b, skip) {
      for (let x = a; ; x += Math.sign(b - a)) {
        stand(p, x, s.P - 1);
        p.jumping = x === skip;
        traffic.tick(g);
        if (x === b) break;
      }
    }
    walk(left, right);
    check(!traffic.count(s), "counted a half-built span");
    finish(w, s);
    walk(right, left);
    check(traffic.count(s) === 1, "missed a walker on the approach when the bridge opened");
    walk(left, right);
    walk(right, s.xa);
    walk(s.xa, right);
    walk(right, left, s.xb);
    check(traffic.count(s) === 2, "missed the return or counted a visit or a jump");
    let rows = [1, 2, 3].map(seed => ({ set: "one", spec: { seed, on: true, jitter: 0 }, bridges: 1, crossings: 0, walks: 1 }));
    let gate = () => SKY.gates(rows).find(g => g.id === "J").ok;
    check(gate(), "a short walk between samples did not count");
    rows[0].crossings = 3;
    rows[0].walks = 0;
    check(!gate(), "visits alone passed as a complete crossing");
  });

  test("skyward: two towers' facing floors get a bridge at the next look: no legs, walked across both ways; refused for a hatch, a row, the air, a furnace", () => {
    let T = town(1), { w, g, M, p } = T, X = twins(T);
    g.tick += w.SKY_EVERY - g.tick % w.SKY_EVERY;
    w.skyStep(g);
    let s = g.sites.find(t => t.span);
    check(s && s.span.includes(X.A2.id) && s.span.includes(X.B2.id) && s.level === 2, "no bridge planned between the floors");
    check(g.feed.some(f => f.key === "plan" + s.id && f.text.includes("sky bridge")), "bridge announced as a platform");
    check(!s.plan.some(e => e.v === M.LADDER || e.v === M.TRESTLE), "a bridge with legs or a ladder");
    finish(w, s);
    check(planks(T, s.xa, s.xb, s.P) === s.xb - s.xa + 1, "the bridge's boards are not all down");
    for (let [a, b] of [[X.A2, X.B2], [X.B2, X.A2]]) {
      let route = w.navFind(g, a.hx0 + 5, a.P - 1, (x, y) => x >= b.hx0 && x <= b.hx0 + 10 && y === b.P - 1, b.hx0 + 5, b.P - 1, 12000);
      check(route && route.some(n => n.x >= s.xa && n.x <= s.xb && n.y === s.P - 1), "no way across the bridge from " + a.id + " to " + b.id);
    }
    check(!w.skyBridgePlan(g), "a second bridge between the same floors");
    w.bRemove(g, g.sites.indexOf(s));
    s.plan.forEach(e => w.sandPlace(g, e.i, M.EMPTY));
    /* refusals */
    let why = () => { let r = w.skyBridge(g, X.A2, X.B2); return r ? "planned" : w.PL_WHY; };
    check(why() === "planned", "(the test wants a bridge to be had) " + why());
    let lad = X.A2.lad; X.A2.lad = X.A2.xb - 1;
    check(why() === "a hatch at that end", "a hatch at the facing end: " + why());
    X.A2.lad = lad;
    let P = X.B2.P; X.B2.P = P - 1;
    check(why() === "reach", "another row: " + why());
    X.B2.P = P;
    let mid = (X.A2.xb + X.B2.xa) >> 1;
    w.sandPlace(g, (P - 6) * g.gw + mid, M.PLANK);
    check(why() === "over", "a roof in its air: " + why());
    w.sandPlace(g, (P - 6) * g.gw + mid, M.EMPTY);
    g.sites.push({ kind: "furnace", id: 999, x0: mid, x1: mid + 1, y0: P + 20, y1: P + 30, plan: [] });
    check(why() === "under", "a furnace under it: " + why());
    g.sites.pop();
  });

  test("skyward: a bridge whose end goes goes at the next look, its boards to the nearest villager, no plank left, the wood the same", () => {
    let T = town(1), { w, g, M, p } = T, X = twins(T);
    let r = w.skyBridge(g, X.A2, X.B2), s = w.plCommit(g, null, r);
    s.span = r.span; s.level = r.level;
    /* half laid, five boards on its pile */
    s.plan.slice(0, 4).forEach(e => { w.sandSet(g, e.i, e.v); g.aux[e.i] = e.a; });
    s.stock = { wood: 5 };
    p.boards = 3;
    let wood = () => g.peasants.reduce((n, q) => n + (q.boards || 0), 0) + g.sites.reduce((n, t) => n + (t.stock && t.stock.wood || 0), 0), w0 = wood();
    w.bRemove(g, g.sites.indexOf(X.B2));
    check(g.sites.includes(s), "(the bridge went with its end, not at the next look)");
    g.tick += 30 - g.tick % 30;
    w.plStep(g);
    check(!g.sites.includes(s), "the bridge is still there");
    check(p.boards === 8 && wood() === w0, "boards in hand " + p.boards + ", wood " + wood() + " against " + w0);
    check(!s.plan.some(e => g.m[e.i] === M.PLANK || g.m[e.i] === M.BRICK), "a plank of the bridge left in its columns");
  });

  /* (the abandon rule, build.ts buildStep: 20000 ticks untouched) */
  test("skyward: a half-built bridge given up takes its boards down, its pile to the nearest villager", () => {
    let T = town(1), { w, g, M, p } = T, X = twins(T);
    /* (planned by somebody, as the village's plan does: one the player commissioned crumbles as a floor does) */
    let r = w.skyBridge(g, X.A2, X.B2), s = w.plCommit(g, p, r);
    check(!s.commissioned, "(the test wants a bridge the village planned)");
    s.span = r.span; s.level = r.level;
    s.plan.filter(e => e.v !== M.EMPTY).slice(0, 4).forEach(e => { w.sandSet(g, e.i, e.v); g.aux[e.i] = e.a; });
    s.stock = { wood: 5 };
    p.boards = 3; p.task = null;
    check(s.plan.filter(e => e.v !== M.EMPTY && g.m[e.i] === e.v).length === 4, "(the test wants four boards laid)");
    s.last = g.tick - 25000;
    for (let t = 0; t < 60 && g.sites.includes(s); t++) { g.tick++; w.buildStep(g); }
    check(!g.sites.includes(s), "the bridge not given up");
    check(p.boards === 8, "boards in hand " + p.boards);
    check(!s.plan.some(e => e.v !== M.EMPTY && g.m[e.i] === e.v && !g.bmark[e.i]), "a board of the given-up bridge left hanging");
    /* and, once what fell has fallen, the gap can be bridged again (the village's plan may well have begun it already) */
    sim.step(w, 600);
    let again = g.sites.find(t => t.span && t !== s && t.xa === r.xa && t.xb === r.xb);
    check(again || w.skyBridge(g, X.A2, X.B2), "the gap not bridged again · " + w.PL_WHY);
  });

  test("skyward: CURSOR's + CANE lays a bed; the bed's, the bridge's and a hut-dweller's house's cards; no room on a bridge", () => {
    let T = town(), { w, g, M } = T;
    w.curDo(g, "cur:up-cane:s:" + T.base.id);
    let s = g.sites.find(t => t.kind === "deck" && t.below === T.base.id);
    check(s && s.cane && T.base.P - s.P === 18, "no cane bed ordered");
    finish(w, s);
    g.tick += 600 - g.tick % 600; w.caneKeep(g);
    check(stools(T, s) === 3, "the ordered bed not sown");
    let rows = w.curKind(g, s).map(r => r.join(" · "));
    check(rows.includes("CANE BED · 0 of 3 poles ready"), "the bed's card: " + rows.join(" | "));
    check(w.bLabel(s) === "the cane bed", "the bed is called " + w.bLabel(s));
    let V = town(1), X = twins(V), r = V.w.skyBridge(V.g, X.A2, X.B2), b = V.w.plCommit(V.g, null, r);
    b.span = r.span; b.level = r.level;
    rows = V.w.curKind(V.g, b).map(r => r.join(" · "));
    check(rows.some(t => /^SKY BRIDGE · between .+ and .+/.test(t)), "the bridge's card: " + rows.join(" | "));
    check(V.w.loftWhy(V.g, b, "up-home") === "a bridge carries no room" && V.w.loftWhy(V.g, b, "up-cane") === "a bridge carries no room", "a room on a bridge: " + V.w.loftWhy(V.g, b, "up-home"));
    /* a house going up for somebody from a hut */
    let U = town(), { q } = U;
    U.g.peasants = [U.p, q];
    stand(q, 60, 111);
    finish(U.w, U.w.bHut(U.g, 50, 11, 112, 11, q, []));
    let plot = finish(U.w, U.w.plCommit(U.g, null, U.w.plFindJoin(U.g, U.base.cx, {}))), h = U.w.bSite(U.g, plot.house);
    rows = U.w.curKind(U.g, h).map(r => r.join(" · "));
    check(rows.includes("FOR · " + U.w.pTitle(q.short) + ", from the hut"), "the house's card: " + rows.join(" | "));
  });

  test("skyward: a burnt bridge is mended; held in the hand, it or an end, it is left be; let go, mended, or gone if an end is", () => {
    /* burnt: mended by whoever has the wood */
    let T = town(1), { w, g, M, p } = T, X = twins(T);
    w.eval("skyStep = function () {}");
    let r = w.skyBridge(g, X.A2, X.B2), s = finish(w, w.plCommit(g, null, r));
    s.span = r.span; s.level = r.level;
    p.boards = 40;
    s.plan.slice(1, 4).forEach(e => w.sandSet(g, e.i, M.FIRE));
    let t = 0;
    for (; t < 8000 && !(s.done && !s.repair && w.curWhole(g, s)); t++) sim.step(w, 1);
    check(t > 0 && t < 8000 && g.sites.includes(s), "the burnt bridge not mended in " + t + " ticks");
    /* held */
    for (let what of ["bridge", "end", "gone"]) {
      let U = town(1), { w: u, g: ug, p: up } = U, Y = twins(U);
      u.eval("skyStep = function () {}");
      let rr = u.skyBridge(ug, Y.A2, Y.B2), b = finish(u, u.plCommit(ug, null, rr));
      b.span = rr.span; b.level = rr.level;
      up.boards = 40;
      let held = what === "end" ? Y.B2 : b;
      ug.size = 1; ug.cx = what === "end" ? Y.B2.hx0 + 5 : (b.xa + b.xb) / 2; ug.cy = held.P;
      u.handLift(ug);
      check(held.handH, "(the test wants " + what + " held)");
      if (what === "gone") u.bRemove(ug, ug.sites.indexOf(Y.B2));
      let box = () => { let o = []; for (let y = b.y0 - 2; y <= b.y1 + 2; y++) for (let x = b.x0; x <= b.x1; x++) o.push(ug.m[y * ug.gw + x]); return o.join(); }, was = box();
      for (let k = 0; k < 1000; k++) sim.step(u, 1);
      check(ug.sites.includes(b) && box() === was && !b.repair, what + " held: the bridge did not stay as it was");
      u.handLetGo(ug, [0, 0]);
      for (let k = 0; k < 600 && ug.hand.fly; k++) sim.step(u, 1);
      let k = 0;
      if (what === "gone") {
        for (; k < 60 && ug.sites.includes(b); k++) sim.step(u, 1);
        check(!ug.sites.includes(b) && !b.plan.some(e => ug.m[e.i] === e.v), "let go with an end gone: the bridge is still there, or a plank of it");
      } else {
        for (; k < 8000 && !(b.done && !b.repair && u.curWhole(ug, b) && u.curWhole(ug, Y.B2)); k++) sim.step(u, 1);
        check(ug.sites.includes(b) && k < 8000, what + " let go: not mended in " + k + " ticks " + JSON.stringify({ done: b.done, repair: b.repair, hH: b.handH, hX: b.handX, hT: b.handT, hD: b.handD, bad: b.plan.filter(e => !u.curOk(ug, e)).map(e => [e.i % ug.gw, (e.i / ug.gw) | 0, e.v, ug.m[e.i]]), B2: u.curWhole(ug, Y.B2), boards: up.boards, task: up.task && up.task.kind }));
      }
    }
  });

  /* ---------------- whole villages ---------------- */

  test("skyward: a housed wide village can start a spare plot without needing cane, once fed", () => {
    let { w, g, q } = town(-1, 0, false, 1088);
    g.peasants.push(q);
    finish(w, w.bHousePlan(g, q, 270, 112, [], []));
    w.eval("SKY_WIDE = false");
    w.skyStep(g);
    check(!decks(g).length, "an older village started a spare plot");
    w.eval("SKY_WIDE = true");
    q.hunger = w.P_HUNGRY + 1;
    w.skyStep(g);
    check(!decks(g).length, "begun a first plot with half the village hungry");
    q.hunger = 0;
    w.skyStep(g);
    check(decks(g).length === 1 && !decks(g)[0].cane, "no spare plot");
  });

  test("skyward: a wide village can house a neighbour above a long-finished street between meals", () => {
    let { w, g, p, q, base } = town(-1, 19, false, 1088);
    g.peasants.push(q);
    q.hunger = w.P_HUNGRY + 1;
    base.last = w.SKY_EVERY;
    w.skyStep(g);
    check(decks(g).length === 1, "started too early");
    g.tick += w.SKY_EVERY;
    q.hunger = 4 * w.P_HUNGRY + 1;
    w.skyStep(g);
    check(decks(g).length === 1, "started in famine");
    q.hunger = p.hunger = w.P_HUNGRY + 1;
    w.skyStep(g);
    check(decks(g).length === 1, "started without a fed planner");
    p.hunger = 0;
    w.skyStep(g);
    let top = w.loftAbove(g, base);
    check(top && !top.loft && !top.cane && !top.garden, "missed the first upstairs home");
    finish(w, top);
    finish(w, w.bSite(g, top.house));
    g.tick += w.SKY_STALL;
    stand(p, 65, 111);
    w.skyStep(g);
    check(w.loftAbove(g, top), "a second home above a residential street had to wait for the whole valley");
  });

  test("skyward: a separate crew can build upstairs when a distant ground plot stands idle", () => {
    let { w, g, q, z } = town(-1, 0, false, 1088);
    g.peasants.push(q, z);
    let plot = x => w.plCommit(g, null, w.plPlan(g, x, 19, -1, true, {}, 100));
    let base = plot(80);
    base.cane = true;
    finish(w, base);
    g.tick += w.SKY_REST;
    let other = plot(475);
    function wait(why) {
      w.skyStep(g);
      check(!w.loftAbove(g, base), why);
    }
    wait("the other crew was still working");
    g.tick += 2 * w.SKY_EVERY;
    stand(z, 400, 111);
    wait("only two people nearby");
    stand(z, 70, 111);
    other.repair = true;
    wait("opened a new floor during repairs");
    other.repair = false;
    let far = other.cx;
    other.cx = base.cx + 2 * w.LOFT_NEAR;
    wait("the two sites draw on the same neighbours");
    other.cx = far;
    w.eval("SKY_SAFETY = false");
    wait("changed the original recording");
    w.eval("SKY_SAFETY = true");
    let second = plot(650);
    wait("started a third job");
    w.bRemove(g, g.sites.indexOf(second));
    w.skyStep(g);
    let home = w.loftAbove(g, base);
    check(home && !home.cane && !home.loft && !home.garden && !other.done, "the local builders still had to wait");
  });

  test("skyward: a fed wide street without timber grows its first cane before the spare house", () => {
    let { w, g, base } = town(-1, 19, true, 1088);
    check(w.caneWanted(g, base.cx), "fixture needs wood");
    w.skyStep(g);
    check(w.loftAbove(g, base)?.cane, "the only available floor went to housing");
  });

  test("skyward: a wide street with two upstairs homes leaves room to meet the bridge across the way", () => {
    let T = town(-1, 19, false, 1088), { w, g, p, q, z, base } = T;
    g.peasants.push(q, z);
    let second = floorOn(T, base);
    finish(w, w.bSite(g, second.house));
    let third = floorOn(T, second);
    finish(w, w.bSite(g, third.house));
    let plot = w.skySidePlot(g, base, {});
    check(plot, "no plot across the way");
    let other = w.plCommit(g, null, plot);
    other.cane = true;
    finish(w, other);
    g.tick += w.SKY_STALL;
    stand(p, 95, 111);
    q.hunger = w.P_HUNGRY + 1;
    w.skyStep(g);
    let landing = w.loftAbove(g, other);
    check(landing && landing.P === second.P, "two homes on one side blocked the other landing");
    finish(w, landing);
    /* The facing ends have hatches on alternate floors. */
    if (!w.skyBridgePlan(g)) floorOn(T, landing);
    check(w.skyBridgePlan(g), "the landings cannot be joined");
  });

  test("skyward: between meals the wide village leaves its stores alone", () => {
    let T = town(-1, 19, false, 1088), { w, g, q, base } = T;
    let store = floorOn(T, base, "timber");
    g.tick += w.SKY_STALL;
    g.peasants.push(q);
    q.hunger = w.P_HUNGRY + 1;
    w.skyStep(g);
    check(decks(g).length === 2, "begun another project at the store while hungry");
    q.hunger = 0;
    w.skyStep(g);
    let top = w.loftAbove(g, store);
    check(top && !top.loft && !top.cane && !top.garden, "no home over the store after supper");
    finish(w, top);
    finish(w, w.bSite(g, top.house));
    g.tick += w.SKY_STALL;
    stand(T.p, 65, 111);
    q.hunger = w.P_HUNGRY + 1;
    w.skyStep(g);
    check(!w.loftAbove(g, top), "an extra climb above the store while hungry");
    q.hunger = 0;
    w.skyStep(g);
    check(w.loftAbove(g, top), "still waiting after supper");
  });

  test("skyward: a neighbour far from home can move upstairs without losing the old place during construction", () => {
    for (let end of ["finish", "cancel", "collapse", "raze before handover"]) {
      let T = town(-1, 19, false, 1088), { w, g, q, z, base } = T;
      g.peasants.push(q, z);
      let near = finish(w, w.bHousePlan(g, q, 240, 112, [], []));
      let old = finish(w, w.bHousePlan(g, z, 520, 112, [], []));
      stand(q, 88, 111);
      stand(z, 115, 111);
      w.eval("SKY_WIDE = false");
      let deck = floorOn(T, base);
      check(!deck.house, "an older village moved a householder");
      w.eval("SKY_WIDE = true");
      stand(q, 180, 111);
      z.panic = 30;
      check(!w.plHouseOn(g, deck), "offered a longer walk home or interrupted an escape");
      stand(q, 88, 111);
      z.panic = 0;
      let house = w.plHouseOn(g, deck);
      check(house?.owner === z.id && house.moveUp === old.id, "missed the longer journey home");
      check(z.home === old.id && old.owner === z.id && near.owner === q.id, "gave away a home early");
      if (end === "cancel") w.curRaze(g, house);
      if (end === "collapse") w.bRemove(g, g.sites.indexOf(deck));
      if (end === "finish") finish(w, house);
      if (end === "raze before handover") w.curRaze(g, finish(w, house));
      g.tick += 30;
      w.plStep(g);
      check(end === "finish" ? z.home === house.id && !old.owner : z.home === old.id && old.owner === z.id, "wrong home after " + end);
    }
  });

  test("skyward: wide lookouts and streets keep their distance whichever goes up first", () => {
    let { w, g, p, base } = town(-1, 19, false, 1088);
    stand(p, 106, 111);
    check(!w.mTowerPlot(g, 103), "lookout planned four columns from the street");
    check(w.mPlanTower(g, p), "lookout had room farther along");
    let tower = finish(w, g.sites.at(-1));
    check(tower.x0 - 1 - base.xb > 8 && w.loftPlan(g, base, "home", true), "blocked the next floor");
    let U = town(-1, 0, false, 1088);
    delete U.g.know.deck;
    stand(U.p, 50, 111);
    check(U.w.mPlanTower(U.g, U.p), "no lookout");
    let t = finish(U.w, U.g.sites.at(-1));
    check(U.w.mPlanLift(U.g, U.p), "no lift");
    finish(U.w, U.g.sites.at(-1));
    act(U.w, U.house, "platform");
    let first = decks(U.g)[0];
    check(U.g.know.deck && first && first.xa - t.x1 > 8, "CURSOR taught the village a plot too close to the lift");
  });

  test("skyward: an old lookout beside a street cannot add a lift in the clearance", () => {
    let { w, g, p, base } = town(-1, 19, false, 1088);
    stand(p, 106, 111);
    w.eval("SKY_WIDE = false");
    check(w.mPlanTower(g, p), "fixture needs a nearby lookout");
    let t = finish(w, g.sites.at(-1));
    check(t.x0 - 1 - base.xb === 4, "unexpected lookout position");
    w.eval("SKY_WIDE = true");
    check(!w.mPlanLift(g, p), "built a new lift beside the street");
    w.eval("SKY_WIDE = false");
    check(w.mPlanLift(g, p), "fixture needs room for a lift");
  });

  test("skyward: an old street between two lifts avoids both lookouts, even while searching for a destination", () => {
    for (let d of [-1, 1]) {
      let { w, g, p } = town(-1, 19, false, 1088);
      w.eval("SKY_WIDE = false");
      let towers = [635 - 15 * d, 635 + 15 * d].map(x => {
        stand(p, x, 111);
        check(w.mPlanTower(g, p), "no lookout");
        let tower = finish(w, g.sites.at(-1));
        check(w.mPlanLift(g, p), "no lift");
        finish(w, g.sites.at(-1));
        return tower;
      });
      let target = towers[1], r = w.plPlan(g, 626, 19, -d, true, {}, target.T);
      let s = w.plCommit(g, null, r);
      s.cane = true;
      finish(w, s);
      let x = 635 + 8 * d, tx = target.lad + d * 14, ty = target.F - 1;
      let route = known => w.navFind(g, x, s.P - 1, (a, b) => a === tx && b === ty, known ? tx : null, known ? ty : null, 12000);
      let lookout = a => towers.some(t => a.x >= t.x0 - 1 && a.x <= t.x1 && a.y < t.T);
      check(route(true)?.some(lookout), "fixture needs a shortcut");
      w.eval("SKY_WIDE = true");
      for (let known of [true, false]) {
        let path = route(known);
        check(path?.length && !path.some(lookout), "took a shortcut via the other lookout");
      }
    }
  });

  test("skyward: a wide street keeps clear of lifts and an old deck beside one still has a safe route down", () => {
    for (let d of [-1, 1]) {
      let { w, g, M, p, put } = town(-1, 19, false, 1088);
      stand(p, 650, 111);
      check(w.mPlanTower(g, p), "no lookout");
      let t = finish(w, g.sites.at(-1));
      check(w.mPlanLift(g, p), "no lift");
      let lift = finish(w, g.sites.at(-1));
      let plot = gap => w.plPlan(g, d < 0 ? t.x0 - 1 - gap - 18 : t.x1 + gap, 19, d, true, {}, t.T);
      check(!plot(2) && !plot(8) && plot(9), "the village must leave room around the lookout");
      let first = { ...plot(27), id: -1, kind: "deck", done: true };
      check(!w.plJoin(g, first, 19, {}), "extended the street into the clearance");
      w.eval("SKY_WIDE = false");
      check(w.plJoin(g, first, 19, {}), "fixture needs room to extend the street");
      let s = w.plCommit(g, null, plot(2));
      s.cane = true;
      finish(w, s);
      let x = d < 0 ? s.xb - 1 : s.xa + 1, tx = t.lad - d * 14, ty = t.F - 1;
      let route = () => w.navFind(g, x, s.P - 1, (a, b) => a === tx && b === ty, tx, ty, 12000);
      let lookout = a => a.x >= t.x0 - 1 && a.x <= t.x1 && a.y < t.T;
      function drops(sides) {
        let drop = false;
        sides(g, lift.col + d, lift.top - 1, (a, b, cost, move) => {
          if (a === lift.col && b === lift.bot && move === w.NAV_DROP) drop = true;
        });
        return drop;
      }
      check(route()?.some(lookout), "fixture needs the old shortcut");
      check(drops(w.navSides) && drops(w.navSidesQ), "fixture needs the drop down the lift");
      w.eval("SKY_WIDE = true");
      check(!drops(w.navSides) && !drops(w.navSidesQ), "planned a fall through the lift's ladder");
      check(!w.loftPlan(g, s, "home", true), "built upstairs over the shortcut");
      let path = route();
      check(path?.length && !path.some(lookout), "routed down from the top of the lift");
      stand(p, x, s.P - 1);
      Object.assign(p, { dir: -d, ropeCD: 3000, hunger: 15000 });
      put(tx, ty, M.BREAD);
      check(w.pFoodTask(g, p) && p.task.kind === "eat", "missed the loaf beyond the lookout");
      let shaft = 0;
      for (let k = 0; k < 1200 && p.hunger >= 15000 && !p.dead; k++) {
        sim.step(w, 1);
        if (Math.abs(Math.floor(p.x) - lift.col) <= 1 && p.y >= lift.top - 10 && p.y <= lift.bot) shaft++;
      }
      check(!p.dead && p.hunger < 15000 && shaft <= 600, "missed dinner or stood in the shaft " + shaft + " ticks");
    }
  });

  /* (the plan's figures, a crown and a rise by 60000, were not reproduced. in this valley, in its old climate, the crown
     and the rise come at 79050 and 118800 with the rules, against 75930 and 87000 without) */
  test.fixedClimate("skyward: a wide valley under today's rules begins its hill, crowns it and rises, in order, platforms and all", () => {
    let w = sim.load(3, { gw: 1088 }), g = w.g, at = {};
    let first = (k, ok) => { if (ok && at[k] == null) at[k] = g.tick; };
    for (let t = 0; t < 125000 && at.rise == null; t += 30) {
      sim.step(w, 30);
      let H = g.hill;
      first("step", !!H); first("crown", H && H.built >= 2); first("deck", !!g.know.deck);
      first("rise", H && H.stage && w.bSite(g, H.stage) && w.bSite(g, H.stage).stage === 3);
    }
    check(at.step != null && at.crown > at.step && at.rise > at.crown && at.deck != null, "step, crown, rise and platforms at " + JSON.stringify(at));
  });

  test("skyward: short soak: seed 7 to 60000 ticks has five floors, no fall, nobody stuck, a clean audit, four boards a pole", () => {
    /* Keep this five-floor construction history on its version 22 planting rules. */
    let r = SKY.village({ seed: 7, ticks: 60000, on: true, mixedSeeds: false });
    check(!r.stop && !r.threw, "stopped: " + JSON.stringify(r.stop || r.threw));
    check(r.floors >= 5, "highest floor " + r.floors);
    check(!r.falls && !r.stuck.length, r.falls + " falls; stuck: " + JSON.stringify(r.stuck));
    check(SKY.auditClean(r.audit), "audit " + JSON.stringify(r.audit));
    check(r.ledger.cuts > 0 && r.ledger.boards === 4 * r.ledger.cuts, "cane: " + JSON.stringify(r.ledger));
  });

  /* (seed 4: seed 5 bails its drowned bridge, puts up a second storey sooner, and has nobody left wanting a platform by
     60000) */
  test("skyward: the audit of a wide valley (seed 4, 1088 wide, to 60000 ticks) is clean", () => {
    let r = SKY.village({ seed: 4, ticks: 60000, gw: 1088, on: true, ordinary: true });
    check(!r.stop && !r.threw && r.audit.decks >= 1, "stopped, or no deck: " + JSON.stringify(r.stop || r.threw || r.audit));
    check(SKY.auditClean(r.audit) && !r.falls, "audit " + JSON.stringify(r.audit) + ", " + r.falls + " falls");
  });

  test("skyward: a save keeps a bed's cane, a bridge's span, a move up, a cutter's rest and the winter's word", () => {
    let h = H.open({ seed: 4, trail: false }), g = h.g;
    for (let t = 0; t < 60000 && g.sites.length < 3; t += 600) h.step(600);
    let [s, t, u] = g.sites, p = g.peasants[0];
    check(s && t && u, "(the test wants three sites)");
    s.cane = true; t.span = [s.id, u.id]; u.moveUp = s.id; p.caneCD = g.tick + 2400; g.skyWinter = 3;
    let a = H.open({ seed: 4, trail: false });
    a.load(h.saveDoc());
    let b = a.g, S = id => b.sites.find(x => x.id === id);
    check(S(s.id).cane === true, "the cane lost");
    check(JSON.stringify(S(t.id).span) === JSON.stringify([s.id, u.id]), "the span lost: " + JSON.stringify(S(t.id).span));
    check(S(u.id).moveUp === s.id, "the move up lost");
    check(b.peasants.find(q => q.id === p.id).caneCD === p.caneCD, "the cutter's rest lost");
    check(b.skyWinter === 3, "the winter's word lost");
  });

  /* (a rules' line sets sayT, which is the village's: its words are the hour's, never the side dice's, so the village goes on
     the same whatever the side dice have rolled) */
  test("skyward: a rules' line leaves the village the same whatever the side dice say", () => {
    let h = H.open({ seed: 4, trail: false });
    h.step(3000);
    let doc = h.saveDoc(), run = side => {
      let a = H.open({ seed: 4, trail: false });
      a.load(doc);
      a.eval("RNG_SIDE.state = " + side + "; for (var i = 0; i < " + (side % 7) + "; i++) RNG_SIDE.random()");
      let p = a.g.peasants.find(q => !q.dead);
      a.game.skySay(a.g, p, "skyEdge", true);
      let said = p.say;
      a.step(3000);
      return { said, hash: a.hash() };
    };
    let x = run(1), y = run(987654321);
    check(x.said && x.said === y.said, "the line differs with the side dice: " + x.said + " / " + y.said);
    check(x.hash === y.hash, "the village went on otherwise with other side dice");
  });

  test("skyward: saved and loaded with a floor going up, a village goes on as it would have", () => {
    let h = H.open({ seed: 4, trail: false }), g = h.g;
    h.step(39000);
    let going = () => g.know.deck && g.sites.some(s => s.kind === "deck" && !s.done && s.plan.some(e => g.m[e.i] === e.v && e.v !== h.game.MAT.EMPTY));
    for (let t = 0; t < 30000 && !going(); t += 150) h.step(150);
    check(going(), "(the test wants a deck half up) at " + g.tick);
    let doc = h.saveDoc(), a = H.open({ seed: 4, trail: false });
    a.load(doc);
    a.step(600); h.step(600);
    check(a.hash() === h.hash(), "the loaded village went on otherwise: " + a.hash() + " against " + h.hash());
  });
};
