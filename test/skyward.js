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
  /* test/lofts.js's town: a flat valley of stone at row 112 and the first deck at row 100, with a house on it for its only
     resident. q and z stand by, off the books. here it is spring (and, with forest, it knows forestry and its woods are gone), and the hour
     is one the village looks at its plan (a multiple of SKY_EVERY and of 600) */
  function town(d = -1, width = 19, forest = false) {
    let w = sim.load(7), g = w.g, M = w.MAT;
    w.sandClear(g);
    let [p, q, z] = g.peasants;
    g.ducks = []; g.peasants = [p]; g.know = { deck: "TEST", storey: "TEST" };
    if (forest) g.know.forest = "TEST"; g.wAny = true;
    for (let x = 0; x < g.gw; x++) w.sandPlace(g, 112 * g.gw + x, M.STONE);
    for (let a of [p, q, z]) { stand(a, 65, 111); a.home = 0; a.logs = 0; a.boards = 0; }
    let base = finish(w, w.plCommit(g, null, w.plPlan(g, 80, width, d, true, {}, 100)));
    let house = finish(w, w.bSite(g, base.house));
    p.task = null;
    g.tick = 6000; g.seasonStart = 6000;
    w.heatReset(g);
    return { w, g, M, p, q, z, base, house };
  }
  function decks(g) { return g.sites.filter(s => s.kind === "deck"); }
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

  /* ---------------- the same village before the idea ---------------- */

  for (let seed of [1, 4, 7]) test("skyward: seed " + seed + " is the same village with the flag on and off, every 1500 ticks, until the idea", () => {
    let a = H.open({ seed, trail: false }), b = H.open({ seed, trail: false }), n = 0;
    b.eval("SKYWARD = false");
    while (!a.g.know.deck && a.g.tick < 90000) {
      check(a.hash() === b.hash(), "seed " + seed + " went otherwise by tick " + a.g.tick);
      a.step(1500); b.step(1500); n++;
    }
    check(a.g.know.deck && n > 10, "seed " + seed + " never had the idea (" + a.g.tick + ")");
  });

  test("skyward: a recorded village (meadows: false) plays without the rules; today's has them", () => {
    let old = sim.load(1, { meadows: false }), now = sim.load(1);
    check(old.eval("SKYWARD") === false && now.eval("SKYWARD") === true, "SKYWARD " + old.eval("SKYWARD") + " and " + now.eval("SKYWARD"));
  });

  /* ---------------- the cane ---------------- */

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

  test("skyward: no ladder or leg is planned onto a sapling; flag off, it is", () => {
    for (let on of [true, false]) {
      let T = town(), { w, g, M } = T;
      w.eval("SKYWARD = " + on);
      let r = w.plPlan(g, 150, 19, 1, false, {});
      check(r && r.lad >= 0, "(the test wants a deck with a ladder) " + w.PL_WHY);
      let f = w.plFoot(g, r.lad, r.P, w.PL_LAD);
      w.sandPlace(g, f * g.gw + r.lad, M.EMPTY);
      w.sandPlace(g, (f - 0) * g.gw + r.lad, M.SAPLING);
      check(!!w.plPlan(g, 150, 19, 1, false, {}) === !on, "a ladder onto a sapling: " + (on ? "planned" : "refused · " + w.PL_WHY));
    }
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
  /* ---------------- whole villages ---------------- */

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

  test("skyward: short soak: seed 4 to 60000 ticks has five floors, no fall, nobody stuck, a clean audit, four boards a pole", () => {
    let r = SKY.village({ seed: 4, ticks: 60000, on: true });
    check(!r.stop && !r.threw, "stopped: " + JSON.stringify(r.stop || r.threw));
    check(r.floors >= 5, "highest floor " + r.floors);
    check(!r.falls && !r.stuck.length, r.falls + " falls; stuck: " + JSON.stringify(r.stuck));
    check(SKY.auditClean(r.audit), "audit " + JSON.stringify(r.audit));
    check(r.ledger.cuts > 0 && r.ledger.boards === 4 * r.ledger.cuts, "cane: " + JSON.stringify(r.ledger));
  });

  test("skyward: the audit of a wide valley (seed 5, 1088 wide, to 60000 ticks) is clean", () => {
    let r = SKY.village({ seed: 5, ticks: 60000, gw: 1088, on: true });
    check(!r.stop && !r.threw && r.audit.decks >= 1, "stopped, or no deck: " + JSON.stringify(r.stop || r.threw || r.audit));
    check(SKY.auditClean(r.audit) && !r.falls, "audit " + JSON.stringify(r.audit) + ", " + r.falls + " falls");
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
