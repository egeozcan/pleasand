/* =====================================================================
   PLEASAND  --  test/pleasures.js

   the great works for enjoying (pleasures.ts): the baths. required by
   test/run.js
   ===================================================================== */
"use strict";

module.exports = function (test, check, sim) {
  /* baths, built and filled with water at 20, on a patch of level ground (sand over stone) at column 200 of seed 1. the
     village moved off out of the way, but for those given */
  function baths(keep) {
    var w = sim.load(1), g = w.g, M = w.MAT, x0 = 200, G = 150, x, y, k;
    /* (nobody's hut in the way: its box would take the fire under the baths for a fire in the hut) */
    for (k = g.sites.length - 1; k >= 0; k--) if (g.sites[k].x1 >= x0 - 12 && g.sites[k].x0 <= x0 + 27) w.bRemove(g, k);
    for (x = x0 - 8; x < x0 + 23; x++) {
      for (y = G - 30; y < G; y++) w.sandPlace(g, y * g.gw + x, M.EMPTY);
      for (y = G; y < G + 9; y++) w.sandPlace(g, y * g.gw + x, M.SAND);
      for (y = G + 9; y < G + 13; y++) w.sandPlace(g, y * g.gw + x, M.STONE);
    }
    ["farm", "dig", "bucket", "mine", "masonry", "smelt", "concrete", "baths"].forEach(function (k) { g.know[k] = "TEST"; });
    var gy = []; for (x = 0; x < 15; x++) gy.push(G);
    var r = w.pBathsFit(g, x0, gy, G, G);
    check(!!r && r.G === G, "(the test wants the baths to fit on level ground)");
    var s = w.bNew(g, "baths", g.peasants[0], r.plan, [x0, G - 13, x0 + 14, G + 5],
                   { wonder: true, G: G, bath: true, L: G, px0: x0 + 3, S: [G + 3, G + 3, G + 3, G + 3, G + 3, G + 3, G + 3, G + 3, G + 3] });
    sim.build(w, s);
    for (x = s.px0; x < s.px0 + 9; x++) for (y = G; y < G + 3; y++) w.sandPlace(g, y * g.gw + x, M.WATER);
    g.peasants.forEach(function (q, k) { if (k >= (keep || 0)) q.dead = 1; else { q.x = x0 - 4 - k * 2 + 0.5; q.y = G - 1; q.task = null; q.hunger = 0; q.coal = 40; } });
    sim.step(w, 1);
    return { w: w, g: g, s: s, G: G, x0: x0 };
  }
  function temp(B) { return B.w.pBathT(B.g, B.s); }

  test("baths: planned sunk into level ground, concrete and firebrick under a colonnade, and the idea comes of swimming", function () {
    var w = sim.load(1), g = w.g, M = w.MAT;
    ["farm", "dig", "bucket", "mine", "masonry", "smelt", "concrete"].forEach(function (k) { g.know[k] = "TEST"; });
    g.found.coal = 20; g.swims = 9;
    var p = g.peasants[0];
    check(!w.wIdea("baths").ready(g, p), "the baths were thought of before anybody had swum enough");
    p.task = null; p.swimming = true;
    w.wSwam(g, p);
    check(p.wspark === "baths", "the tenth swim did not put the baths into the swimmer's head");
    g.know.baths = "TEST";
    check(w.pPlanBaths(g, p), "nowhere for the baths in seed 1");
    var s = g.sites.filter(function (t) { return t.kind === "baths"; })[0];
    var kinds = {};
    s.plan.forEach(function (e) { kinds[e.v] = (kinds[e.v] || 0) + 1; });
    check(kinds[M.CONCRETE] >= 20 && kinds[M.FIREBRICK] >= 6 && kinds[M.BRICK] >= 10, "the plan is not concrete, firebrick and stone: " + JSON.stringify(kinds));
    /* (the water's top level with the ground, nine by three of it to dig, or already air) */
    var dug = {};
    s.plan.forEach(function (e) { if (e.v === M.EMPTY) dug[e.i] = 1; });
    var n = 0;
    for (var x = s.px0; x < s.px0 + 9; x++) for (var y = s.L; y < s.L + 3; y++) if (dug[y * g.gw + x] || w.AIRY[g.m[y * g.gw + x]]) n++;
    check(s.L === s.G && n === 27, "the basin is not sunk to the ground, nine by three: " + n);
  });

  test("baths: sunk into sand that keeps pouring back in, they are given up, and not planned there again for a while", function () {
    var w = sim.load(1), g = w.g, M = w.MAT;
    ["farm", "dig", "bucket", "mine", "masonry", "smelt", "concrete", "baths"].forEach(function (k) { g.know[k] = "TEST"; });
    var p = g.peasants[0];
    check(w.pPlanBaths(g, p), "nowhere for the baths in seed 1");
    var s = g.sites.filter(function (t) { return t.kind === "baths"; })[0], x0 = s.x0, x1 = s.x1;
    s.stock = { stone: 3 };
    var e = s.plan.filter(function (q) { return q.v === M.EMPTY && !q.mine; })[0], stone = p.stone || 0, k;
    /* (the same spadeful, back in the hole every time it is thrown out) */
    for (k = 0; k < 60; k++) { w.sandPlace(g, e.i, M.SAND); w.bDig(g, s, e, p); }
    check(g.sites.indexOf(s) >= 0, "the baths were given up after only 60 spadefuls");
    w.sandPlace(g, e.i, M.SAND); w.bDig(g, s, e, p);
    check(g.sites.indexOf(s) < 0, "the baths were still being dug after 61 spadefuls of the same sand");
    check((p.stone || 0) === stone + 3, "what was on the baths' pile did not go back to the digger");
    check(w.wSandNo(g, x0, x1), "the ground the baths were given up on is not kept clear of great works");
    if (w.pPlanBaths(g, p)) {
      var t = g.sites.filter(function (q) { return q.kind === "baths"; })[0];
      check(t.x1 < x0 - 8 || t.x0 > x1 + 8, "the baths were planned again on the same sand: " + t.x0 + ".." + t.x1);
    }
  });

  test("baths: the basin holds its 27 cells of water, and none leaks in 2000 ticks", function () {
    var B = baths(0), w = B.w, g = B.g;
    check(w.wBathNeed(g, B.s) === 0, "(the test wants it full)");
    sim.step(w, 2000);
    var n = 0;
    for (var x = B.s.px0; x < B.s.px0 + 9; x++) for (var y = B.G; y < B.G + 3; y++) if (g.m[y * g.gw + x] === w.MAT.WATER) n++;
    check(n === 27, n + " cells of water left in the basin");
  });

  test("baths: the stoker brings the water from 20 to over 32 within 3000 ticks", function () {
    var B = baths(1), w = B.w, g = B.g, t;
    for (t = 0; t < 3000 && temp(B) <= 32; t += 30) sim.step(w, 30);
    check(temp(B) > 32, "the water is only " + temp(B).toFixed(1) + " after 3000 ticks (" + (B.s.coals || 0) + " coals)");
  });

  test.fixedClimate("baths: the stoker keeps it between 30 and 46 for 10,000 ticks", function () {
    var B = baths(3), w = B.w, g = B.g, t, lo = 99, hi = 0, start = 0;
    g.traderDue = g.tick + 14001;   /* an intact bath between visits, for the full stoking shift */
    for (t = 0; t < 14000; t += 30) {
      sim.step(w, 30);
      var T = temp(B);
      if (!start && T > 32) start = g.tick;
      if (start && g.tick - start > 1000 && g.tick - start <= 11000) { lo = Math.min(lo, T); hi = Math.max(hi, T); }
    }
    check(start > 0, "it never got warm");
    check(lo >= 30 && hi <= 46, "it went from " + lo.toFixed(1) + " to " + hi.toFixed(1) + " (" + B.s.coals + " coals)");
    check(!g.causes.fire && !g.causes.lava, "the stoker died at the stoke-hole: " + JSON.stringify(g.causes));
  });

  test("baths: a cold peasant bathes, and stops being cold; at 60 the bathers get out", function () {
    var B = baths(2), w = B.w, g = B.g, x, y;
    function heat(T) { for (x = B.s.px0; x < B.s.px0 + 9; x++) for (y = B.G; y < B.G + 3; y++) { var j = y * g.gw + x; g.T[j] = T; } }
    var p = g.peasants[0], q = g.peasants[1];
    q.coal = 0; q.x = B.x0 - 40;   /* (nobody stoking it hotter) */
    heat(37);
    p.cold = 300; p.coal = 0;
    check(w.wWarmBath(g, p), "a cold peasant did not go for a warm bath");
    var bathed = false;
    for (var t = 0; t < 1500 && p.cold > 0; t++) { sim.step(w, 1); heat(37); if (p.bathT === g.tick) bathed = true; }
    check(bathed && p.cold === 0, "still cold (" + Math.round(p.cold) + "), bathed " + bathed);
    /* too hot: out they get */
    p.task = null; w.pGoBathe(g, p, B.s, false);
    for (t = 0; t < 600 && !(p.bathT === g.tick); t++) { sim.step(w, 1); heat(37); }
    check(p.bathT === g.tick, "(the test wants them in the water)");
    heat(60);
    for (t = 0; t < 400; t++) { sim.step(w, 1); heat(60); }
    var fx = Math.floor(p.x), fy = Math.floor(p.y);
    check(!(fx >= B.s.px0 && fx < B.s.px0 + 9 && fy >= B.G && fy <= B.G + 2), "still in water at 60, at " + fx + "," + fy);
    check(!(p.task && p.task.kind === "bathe"), "still bathing at 60");
  });

  /* ---------------------------------------------------------------
     THE HANGING GARDENS
     --------------------------------------------------------------- */
  function know(g, list) { list.forEach(function (k) { g.know[k] = "TEST"; }); }
  function sites(g, kind) { return g.sites.filter(function (s) { return s.kind === kind; }); }
  /* the gardens planned on seed 1's slope and built at once, the terraces with fields on them (built, or only planned),
     the pool full; keep: how many peasants stay */
  function gardens(keep, sow) {
    var w = sim.load(1), g = w.g, M = w.MAT;
    know(g, ["farm", "dig", "bucket", "mine", "masonry", "smelt", "concrete", "gardens"]);
    var p = g.peasants[0];
    check(w.pPlanGardens(g, p), "nowhere for the hanging gardens in seed 1");
    var s = sites(g, "gardens")[0];
    sim.build(w, s);
    w.wFinish(g, s, p);
    var T = g.sites.filter(function (t) { return t.terrace === s.id; });
    if (sow) T.forEach(function (t) { sim.build(w, t); });
    for (var x = s.px0; x < s.px0 + w.P_GPW; x++) for (var y = s.L; y < s.L + w.P_GPOOL; y++) w.sandPlace(g, y * g.gw + x, M.WATER);
    g.peasants.forEach(function (q, k) { if (k >= keep) q.dead = 1; else { q.x = s.crankX + 0.5 - s.d * 3 * (k + 1); q.y = s.crankY; q.task = null; q.hunger = 0; q.tired = 0; } });
    sim.step(w, 1);
    return { w: w, g: g, s: s, T: T, M: M };
  }
  /* water on terrace k of the gardens (on its bed, or over it) */
  function onTerrace(G, k) {
    var w = G.w, g = G.g, s = G.s, n = 0, Yk = w.pGBed(s.Y0, k);
    for (var u = w.P_GLIP[k] + 1; u <= w.P_GLIP[k] + 6; u++) for (var y = Yk - 8; y < Yk; y++) if (g.m[y * g.gw + w.pGU(s, u)] === G.M.WATER) n++;
    return n;
  }

  test("gardens: no room for another field puts the hanging gardens into the head of whoever looked", function () {
    var w = sim.load(1), g = w.g, p = g.peasants[0];
    know(g, ["farm", "dig", "bucket", "masonry", "smelt", "concrete"]);
    g.farmNo = g.farmNo || {}; for (var x = 0; x < g.gw; x++) g.farmNo[x] = 1e12;   /* (every field plot in the valley given up on) */
    check(!g.noField && !w.wIdea("gardens").ready(g, p), "(the test wants the gardens not thought of yet)");
    p.wspark = null;
    check(!w.iPlanFarm(g, p, true), "a field was planned with no room for one");
    check(g.noField > 0, "no room for a field was not noticed");
    check(p.wspark === "gardens", "nobody had the gardens put into their head (" + p.wspark + ")");
    check(g.feed.some(function (f) { return /nowhere for another field/.test(f.text); }), "the valley did not hear there is no room");
  });

  test("gardens: a stair of three terraces up a slope, each a field that is sown and grows", function () {
    var G = gardens(3, false), w = G.w, g = G.g, s = G.s, M = G.M;
    var kinds = {};
    s.plan.forEach(function (e) { kinds[e.v] = (kinds[e.v] || 0) + 1; });
    check(kinds[M.CONCRETE] >= 1 && s.screw.length >= 15 && kinds[M.BRICK] >= 15, "not brick, iron and concrete: " + JSON.stringify(kinds));
    check(G.T.length === 3, G.T.length + " terraces with a field on");
    /* (each a terrace field: not counted against the cap on fields) */
    check(w.iFields(g) === sites(g, "farm").length - 3, "the terraces count against the field cap");
    var Y = G.T.map(function (t) { return t.G; });
    check(Y[0] - Y[1] === 5 && Y[1] - Y[2] === 5, "the terraces are not five over each other: " + Y.join(","));
    /* open sky over every bed */
    G.T.forEach(function (t) { for (var x = t.x0; x <= t.x1; x++) for (var y = t.G - 7; y < t.G; y++) check(w.AIRY[g.m[y * g.gw + x]], "something over a terrace at " + x + "," + y); });
    var t0 = g.tick;
    for (var k = 0; k < 6000 && G.T.some(function (t) { return !t.done; }); k += 30) sim.step(w, 30);
    check(G.T.every(function (t) { return t.done; }), "the terraces were not all sown in 6000 ticks: " + G.T.map(function (t) { return Math.round(w.bShare(g, t) * 100) + "%"; }).join(" "));
    function crops() { var n = 0; G.T.forEach(function (t) { for (var x = t.x0; x <= t.x1; x++) for (var y = t.G - 7; y < t.G; y++) { var c = g.m[y * g.gw + x]; if (c === M.CROP || c === M.WHEAT) n++; } }); return n; }
    var c0 = crops();
    g.peasants.forEach(function (q) { q.dead = 1; });
    sim.step(w, 3000);
    check(crops() > c0, "the wheat on the terraces did not grow (" + c0 + " to " + crops() + ")");
    void t0;
  });

  test.clearSkies("gardens: the screw lifts the pool into the cistern, the water runs down to the bottom terrace, and none is lost", function () {
    var G = gardens(1, false), w = G.w, g = G.g, s = G.s, M = G.M;
    delete g.know.farm;   /* (nobody sows the terraces: wheat drinks what lands on it, and this is about where the water goes) */
    G.T.forEach(function (t) { t.plan = []; t.done = true; });   /* (bare earth, called sown, so the screw is turned) */
    function box() { var n = 0; for (var y = s.y0 - 3; y <= s.y1 + 2; y++) for (var x = s.x0 - 4; x <= s.x1 + 4; x++) if (g.m[y * g.gw + x] === M.WATER) n++; return n; }
    var n0 = box(), bottom = 0, top = 0;
    check(n0 === w.P_GPOOL_N, "(the test wants the pool full: " + n0 + ")");
    for (var t = 0; t < 5000; t++) { sim.step(w, 1); bottom = Math.max(bottom, onTerrace(G, 0)); top = Math.max(top, onTerrace(G, 2)); }   /* (it runs through quick: every tick) */
    check(s.lifted >= 8, "the screw lifted only " + s.lifted + " cells in 5000 ticks");
    check(top > 0, "no water reached the top terrace");
    check(bottom > 0, "no water reached the bottom terrace");
    check(box() === n0, "water in the gardens went from " + n0 + " to " + box());
  });

  test("gardens: a pool left too low to turn the screw on is sent for water, and the screw turns once it is up", function () {
    var G = gardens(3, true), w = G.w, g = G.g, s = G.s, M = G.M, k, most = 0, x, y;
    /* (two cells left in it, its floor: what a turner leaves, stopping) */
    for (y = s.L; y < s.L + w.P_GPOOL - 1; y++) for (x = s.px0; x < s.px0 + w.P_GPW; x++) w.sandPlace(g, y * g.gw + x, M.EMPTY);
    g.tick += (300 - g.tick % 300) % 300;  /* the next call for a carrier */
    g.peasants.forEach(function (q) { q.task = null; q.bored = 0; });
    w.pGardensStep(g, s);
    check(g.peasants.some(function (q) { return q.task && q.task.kind === "pfill"; }), "nobody sent for water for a pool too low to turn the screw on");
    var lifted0 = s.lifted || 0;
    for (k = 0; k < 15000 && (s.lifted || 0) <= lifted0; k += 30) { sim.step(w, 30); most = Math.max(most, w.P_GPOOL_N - w.wBathNeed(g, s)); }
    check(most >= w.P_GTURN && (s.lifted || 0) > lifted0, "the pool came up to " + most + " and the screw lifted " + ((s.lifted || 0) - lifted0));
  });

  test("gardens: a pool silted up with sand is not full: the sand is cleared out of it, and it is filled with water again", function () {
    var G = gardens(3, true), w = G.w, g = G.g, s = G.s, M = G.M, k, x, y, n = 0;
    for (y = s.L; y < s.L + w.P_GPOOL; y++) for (x = s.px0; x < s.px0 + w.P_GPW; x++) { w.sandPlace(g, y * g.gw + x, n < w.P_GPOOL_N - 8 ? M.EMPTY : (n < w.P_GPOOL_N - 2 ? M.SAND : M.WATER)); n++; }
    function count(v) { var c = 0; for (var y = s.L; y < s.L + w.P_GPOOL; y++) for (var x = s.px0; x < s.px0 + w.P_GPW; x++) if (g.m[y * g.gw + x] === v) c++; return c; }
    check(w.P_GPOOL_N - w.wBathNeed(g, s) === count(M.WATER), "the pool counts " + (w.P_GPOOL_N - w.wBathNeed(g, s)) + " of water, with " + count(M.WATER) + " in it");
    var cleared = false;
    for (k = 0; k < 24000 && count(M.WATER) < w.P_GTURN; k += 30) { sim.step(w, 30); if (s.repair) cleared = true; }
    check(cleared, "nobody set about clearing the sand out of the pool");
    check(count(M.WATER) >= w.P_GTURN, "the pool has only " + count(M.WATER) + " of water in it, and " + count(M.SAND) + " of sand");
  });

  test("gardens: built ones keep their own measures: a terrace planned again goes where it was, whatever the plan's numbers are now", function () {
    var G = gardens(0, true), w = G.w, g = G.g, s = G.s;
    var T = G.T.filter(function (t) { return t.tier === 0; })[0], cols = T.plan.map(function (e) { return e.i % g.gw; }).sort().join(",");
    w.eval("P_GLIP = [6, 13, 20]; P_GC = 27; P_GW = 30");   /* (the numbers changed since: a save from before) */
    w.bRemove(g, g.sites.indexOf(T));
    w.pTerraces(g, s);
    var T2 = g.sites.filter(function (t) { return t.terrace === s.id && t.tier === 0; })[0];
    check(!!T2, "(the test wants the terrace planned again)");
    var cols2 = T2.plan.map(function (e) { return e.i % g.gw; }).sort().join(",");
    check(cols2 === cols, "the terrace was planned again on " + cols2 + ", not " + cols);
  });

  /* ---------------------------------------------------------------
     THE STEAM ORGAN
     --------------------------------------------------------------- */
  /* the organ built on seed 1 and its tank filled; keep peasants, each with coal */
  function organ(keep) {
    var w = sim.load(1, { leafRoofs: true }), g = w.g, M = w.MAT;
    know(g, ["farm", "dig", "bucket", "mine", "masonry", "smelt", "concrete", "festival", "organ"]);
    var p = g.peasants[0];
    check(w.pPlanOrgan(g, p), "nowhere for the organ in seed 1");
    var s = sites(g, "organ")[0];
    sim.build(w, s);
    w.wFinish(g, s, p);
    for (var x = s.px0; x < s.px0 + s.bw; x++) for (var y = s.L; y < s.L + s.bh; y++) w.sandPlace(g, y * g.gw + x, M.WATER);
    g.peasants.forEach(function (q, k) { if (k >= keep) q.dead = 1; else { q.x = s.x0 - 3 - k; q.y = s.G - 1; q.task = null; q.hunger = 0; q.tired = 0; q.coal = 12; } });
    sim.step(w, 1);
    return { w: w, g: g, s: s, M: M };
  }
  function tank(O) { return O.w.P_OTANK - O.w.wBathNeed(O.g, O.s) + O.w.pOrganSteam(O.g, O.s); }

  test("organ: its tank is shut in iron a peasant cannot pass, lid, floor and sides; dropped on it over a pipe in a concert, a visitor stays out of the water", function () {
    var O = organ(4), w = O.w, g = O.g, s = O.s, M = O.M, x, y, bad = [];
    for (x = s.px0 - 1; x <= s.px0 + s.bw; x++) for (y = s.L - 1; y <= s.L + s.bh; y++) {
      var inside = x >= s.px0 && x < s.px0 + s.bw && y >= s.L && y < s.L + s.bh;
      if (!inside && (w.P_PASS[g.m[y * g.gw + x]] || !w.SOLID[g.m[y * g.gw + x]])) bad.push(x + "," + y + " " + w.MAT_NAME[g.m[y * g.gw + x]]);
    }
    check(!bad.length, "the tank's shell is passable or open at " + bad.join(" "));
    /* (pi's round 26: a concert going, a visitor let go of over the middle pipe) */
    check(w.pOrganPlay(g, "test"), "(the test wants a concert)");
    sim.step(w, 1699);
    var v = JSON.parse(JSON.stringify(g.peasants[0])); v.id = 88;
    Object.assign(v, { x: w.pOPipeX(s, 2) + 0.5, y: s.G - 37, vx: 0, vy: 0, task: null, state: "walk", life: 1e9, hunger: 0, dir: 1, chuteCD: 0, stun: 0, dead: 0 });
    g.peasants.push(v);
    var entered = false;
    for (var i = 0; i < 400 && !v.dead; i++) { sim.step(w, 1); if (v.y >= s.L && v.y <= s.G - 1 && v.x >= s.px0 && v.x < s.px0 + s.bw) entered = true; }
    check(!entered && !v.dead && !g.causes.drown, "the visitor " + (entered ? "got into the tank" : "stayed out") + ", " + JSON.stringify(g.causes));
  });
  test("organ: its ladder's middle is its own column: a passer-by and a concert's crew climb it and nobody is put in the iron beside it", function () {
    var O = organ(3), w = O.w, g = O.g, s = O.s, M = O.M, i;
    check(w.bLadderMid(g, s.x0, s.G - 2) === s.x0, "the ladder says its middle is at " + w.bLadderMid(g, s.x0, s.G - 2) + ", not its own column " + s.x0);
    check(w.pOrganPlay(g, "test"), "(the test wants a concert)");
    for (i = 0; i < 5200; i++) sim.step(w, 1);
    check(!g.causes.buried && s.notes > 0, "notes " + s.notes + ", " + JSON.stringify(g.causes));
    /* (pi's passer-by, by the foot of it, walking at it) */
    var O2 = organ(1), w2 = O2.w, g2 = O2.g, s2 = O2.s, p = g2.peasants.filter(function (q) { return !q.dead; })[0];
    g2.arriveT = g2.ideaT = 1e9; g2.helloT = 0;
    Object.assign(p, { x: s2.x0 - 1.5, y: s2.G - 2, dir: 1, task: null, hunger: 0, idle: 0, state: "walk", life: 1e9 });
    var buried = false;
    for (i = 0; i < 400 && !p.dead; i++) { sim.step(w2, 1); if (p.buried > 0) buried = true; }
    check(!buried && !p.dead, "the passer-by was put in the iron: " + JSON.stringify(g2.causes));
  });
  test("organ: dropped over a pipe while its valve is open, a visitor stands on the grate at its top: never down the pipe, nor through the valve into the tank", function () {
    var O = organ(4), w = O.w, g = O.g, s = O.s, i, n, open = -1;
    check(w.pOrganPlay(g, "test"), "(the test wants a concert)");
    for (i = 0; i < 4000 && open < 0; i++) { sim.step(w, 1); for (n = 0; n < w.P_ON; n++) if (g.m[w.pOValve(g, s, n)] === O.M.EMPTY) open = n; }
    check(open >= 0, "(the test wants a valve open)");
    var v = JSON.parse(JSON.stringify(g.peasants[0])); v.id = 89;
    Object.assign(v, { x: w.pOPipeX(s, open) + 0.5, y: w.pOLid(s.G) - w.P_OH[open] - 12, vx: 0, vy: 0, task: null, state: "walk", life: 1e9, hunger: 0, dir: 1, dead: 0 });
    g.peasants.push(v);
    var deep = false;
    for (i = 0; i < 400 && !v.dead; i++) { sim.step(w, 1); if (Math.abs(v.x - w.pOPipeX(s, open) - 0.5) < 0.6 && v.y > w.pOLid(s.G) - w.P_OH[open]) deep = true; }
    check(!deep && !v.dead && !g.causes.drown, "the visitor " + (deep ? "went down the pipe" : "stayed out") + ", " + JSON.stringify(g.causes));
    /* (and one picked up and let go of right over the open pipe, as a player does, falling free: held up on the grate,
       not let fall down the pipe and through the valve into the tank) */
    var O2 = organ(4), w2 = O2.w, g2 = O2.g, s2 = O2.s, o2 = -1;
    check(w2.pOrganPlay(g2, "test"), "(the test wants a concert)");
    for (i = 0; i < 4000 && o2 < 0; i++) { sim.step(w2, 1); for (n = 0; n < w2.P_ON; n++) if (g2.m[w2.pOValve(g2, s2, n)] === O2.M.EMPTY) o2 = n; }
    var d = JSON.parse(JSON.stringify(g2.peasants[0])); d.id = 90;
    Object.assign(d, { x: s2.x0 - 5, y: s2.G - 1, task: null, state: "walk", life: 1e9, hunger: 0, dir: 1, chuteCD: 0, stun: 0, dead: 0 });
    g2.peasants.push(d);
    var gx = w2.pOPipeX(s2, o2) + 0.5, gy = w2.pOLid(s2.G) - 2;
    g2.mx = w2.PANEL + w2.CELL * gx; g2.my = w2.PLAY_Y + w2.CELL * (gy - 8); g2.samp = []; g2.cvx = g2.cvy = 0;
    w2.peasantGrab(g2, d); w2.peasantThrow(g2, d); g2.held = null;
    var inTank = false;
    for (i = 0; i < 200 && !d.dead; i++) { sim.step(w2, 1); if (d.y >= s2.L && d.y <= s2.G - 1 && d.x >= s2.px0 && d.x < s2.px0 + s2.bw) inTank = true; }
    check(!inTank && !d.dead, "let go of over the open pipe, fell through the valve into the tank: " + JSON.stringify(g2.causes));
  });
  /* a visitor picked up and let go of, still, with the hand at (x, my): as a player does (pi's round 28) */
  function fRelease(w, g, s, x, my) {
    var v = JSON.parse(JSON.stringify(g.peasants.filter(function (q) { return !q.dead; })[0])); v.id = 77;
    Object.assign(v, { x: s.x0 - 5, y: s.G - 1, task: null, state: "walk", life: 1e9, hunger: 0, dir: 1, chuteCD: 0, stun: 0, dead: 0 });
    g.peasants.push(v);
    g.mx = w.PANEL + w.CELL * x; g.my = w.PLAY_Y + w.CELL * my; g.samp = []; g.cvx = g.cvy = 0;
    w.peasantGrab(g, v); w.sandRelease(g);
    return v;
  }
  test("organ: let go of down a pipe, or in its tank, at any pipe, a visitor is put out of it within a look, somewhere safe", function () {
    var n, i, bad = [];
    for (n = 0; n < 5; n++) [3, -1].forEach(function (dy) {
      var O = organ(4), w = O.w, g = O.g, s = O.s;
      g.peasants.forEach(function (q) { q.coal = 0; });   /* (no coal: nobody fires it to come and get them) */
      var x = w.pOPipeX(s, n) + 0.5, rim = w.pOLid(s.G) - w.P_OH[n], v = fRelease(w, g, s, x, rim + dy), out = -1;
      for (i = 0; i < 40 && !v.dead; i++) {
        sim.step(w, 1);
        var inside = false;
        for (var d = 0; d <= 8; d++) if (w.pOInside(g, s, Math.floor(v.x), Math.floor(v.y) - d)) inside = true;
        if (out < 0 && !inside) out = i;
      }
      if (out < 0 || out > w.W_STRIDE + 1 || v.dead) bad.push("pipe " + n + " " + (dy > 0 ? "inside it" : "over its rim") + ": out at " + out + (v.dead ? ", dead" : ""));
    });
    check(!bad.length, bad.join("; "));
  });
  test("organ: let go of over its tank's iron wall, a visitor is put out of the iron, not buried in it (pi's round 29)", function () {
    var w = sim.load(1), g = w.g, p = g.peasants[0];
    know(g, ["farm", "dig", "bucket", "mine", "masonry", "smelt", "concrete", "festival", "organ"]);
    g.wAny = true;
    check(w.pPlanOrgan(g, p), "(the test wants an organ)");
    var s = sim.build(w, sites(g, "organ")[0]); w.wFinish(g, s, p);
    g.arriveT = g.ideaT = 1e9;
    var x = s.x0 + 1, y = s.G - 2;
    check(w.pCell(g, x, y) === w.MAT.METAL, "(the test wants the tank's wall there)");
    g.mx = w.PANEL + w.CELL * (x + 0.5); g.my = w.PLAY_Y + w.CELL * (y - 8); g.samp = []; g.cvx = g.cvy = 0;
    w.peasantGrab(g, p); w.sandRelease(g);
    sim.step(w, 265);
    check(!p.dead && !g.causes.buried, "buried in the tank's wall: " + JSON.stringify(g.causes));
  });
  test("organ: put out of it, a visitor is put somewhere safe: not by a drain, where they would die (pi's round 29)", function () {
    var w = sim.load(1), g = w.g, M = w.MAT, p = g.peasants[0], x, y;
    w.sandClear(g); g.peasants = [p]; g.ducks = [];
    for (x = 0; x < g.gw; x++) for (y = 150; y < g.gh; y++) w.sandPlace(g, y * g.gw + x, M.STONE);
    g.arriveT = g.ideaT = 1e9; g.helloT = 0;
    know(g, ["farm", "dig", "bucket", "mine", "masonry", "smelt", "concrete", "festival", "organ"]);
    g.wAny = true;
    Object.assign(p, { x: 110.5, y: 149, idle: 900, hunger: 0 });
    check(w.pPlanOrgan(g, p), "(the test wants an organ)");
    var s = sim.build(w, sites(g, "organ")[0]); w.wFinish(g, s, p);
    w.sandPlace(g, s.G * g.gw + s.x0 - 1, M.DRAIN);   /* (a drain in the ground by it, to take away spilt water) */
    var px = w.pOPipeX(s, 1) + 0.5, rim = w.pOLid(s.G) - w.P_OH[1];
    Object.assign(p, { x: s.x0 - 5, y: s.G - 1, task: null, state: "walk", hunger: 0, dir: 1, chuteCD: 0, stun: 0 });
    g.mx = w.PANEL + w.CELL * px; g.my = w.PLAY_Y + w.CELL * (rim + 3); g.samp = []; g.cvx = g.cvy = 0;
    w.peasantGrab(g, p); w.sandRelease(g);
    var at = null, i;
    for (i = 0; i < 60 && !p.dead && !at; i++) { sim.step(w, 1); if (!w.pOInside(g, s, Math.floor(p.x), Math.floor(p.y))) at = { x: Math.floor(p.x), y: Math.floor(p.y) }; }
    check(at && !w.navLethalNear(g, at.x, at.y, 3) && !w.navDrainAt(g, at.x, at.y), "put out at " + JSON.stringify(at) + ", by the drain");
    for (i = 0; i < 3; i++) sim.step(w, 1);
    check(!p.dead && !g.causes.drain, "dead where they were put: " + JSON.stringify(g.causes));
  });
  test("organ: a fired boiler makes steam that goes out of the open pipe and no other", function () {
    var O = organ(0), w = O.w, g = O.g, s = O.s, M = O.M;
    check(tank(O) === w.P_OTANK, "(the test wants the tank full: " + tank(O) + ")");
    for (var u = 0; u < 3; u++) { var j = w.pOBox(g, s, u); w.sandPlace(g, j, M.EMBER); g.aux[j] = 1; w.heatAccept(g, j); }
    w.pOOpen(g, s, 3);
    for (var t = 0; t < 1500; t++) {
      sim.step(w, 1);
      if (t % 200 === 0) for (u = 0; u < 3; u++) { j = w.pOBox(g, s, u); if (g.m[j] !== M.EMBER) { w.sandPlace(g, j, M.EMBER); g.aux[j] = 1; w.heatAccept(g, j); } }
    }
    check(s.exits[3] >= 5, "only " + s.exits[3] + " puffs out of the open pipe");
    check(s.exits.every(function (n, k) { return k === 3 || n === 0; }), "steam out of shut pipes: " + s.exits.join(","));
  });

  test.clearSkies("organ: a concert of thirty notes empties no more than forty cells, and every puff out of a pipe is a note", function () {
    var O = organ(3), w = O.w, g = O.g, s = O.s, heard = 0;
    w.eval("var _os = pOrganSounds; pOrganSounds = function (g) { g._heard = (g._heard || 0) + P_OQ.length; _os(g); }");
    var before = tank(O), n0 = s.notes;
    check(w.pOrganPlay(g, "test"), "the organ would not play with a full tank");
    for (var t = 0; t < 9000 && !s.concerts; t += 30) sim.step(w, 30);
    heard = g._heard || 0;
    check(s.concerts === 1, "no concert in 9000 ticks (" + s.state + ", note " + s.ni + ")");
    check(!g.causes.fire && !g.causes.lava, "the organist died at the boiler: " + JSON.stringify(g.causes));
    check(s.ni >= 30, "the concert was " + s.ni + " notes");
    check(s.lastUsed <= 40, "the concert used " + s.lastUsed + " cells of water");
    check(before - tank(O) <= 40, "the tank went from " + before + " to " + tank(O));
    check(s.notes - n0 >= 30 && heard >= s.notes - n0, (s.notes - n0) + " puffs, " + heard + " notes heard");
    console.log("      (a concert: " + s.lastNotes + " notes, " + s.lastUsed + " cells of water, " + s.coals + " coals)");
  });

  test.clearSkies("organ: the steam comes back down as rain in the valley, and the gutter's catch goes back in the tank", function () {
    var O = organ(2), w = O.w, g = O.g, s = O.s, M = O.M;
    /* (and what is in the organist's bucket: bailing, as it may be at the end) */
    function wet() {
      var n = 0;
      for (var j = 0; j < g.m.length; j++) if (g.m[j] === M.WATER || g.m[j] === M.STEAM) n++;
      g.peasants.forEach(function (q) { if (!q.dead && q.pail) q.pail.forEach(function (c) { if (c.m === M.WATER || c.m === M.STEAM) n++; }); });
      return n;
    }
    w.pOrganPlay(g, "test");
    for (var t = 0; t < 9000 && !s.concerts; t += 30) sim.step(w, 30);
    check(s.concerts === 1, "(the test wants a concert)");
    /* (nobody about with a bucket from here on: only the organist, bailing) */
    g.peasants.forEach(function (q) { if (q.id !== s.organist) q.dead = 1; });
    var w0 = wet();
    sim.step(w, 6000);
    var steam = 0;
    for (var j = 0; j < g.m.length; j++) if (g.m[j] === M.STEAM) steam++;
    check(Math.abs(wet() - w0) <= 2, "water and steam in the valley went from " + w0 + " to " + wet());
    check(steam <= 4, steam + " cells of steam still up in the sky after 6000 ticks");
    console.log("      (of " + s.lastUsed + " cells boiled off, the gutter caught " + s.caught + " back into the tank in 6000 ticks)");
  });

  test("organ: coal chipped in to the organist by the village is all the organist's: none of it lost", function () {
    var O = organ(2), w = O.w, g = O.g, s = O.s;
    var a = g.peasants[0], b = g.peasants[1];
    a.coal = 0; b.coal = 5; b.x = a.x + 2;
    var f = w.mSites(g, "furnace", true)[0]; if (f && f.stock) f.stock.coal = 0;
    var c0 = a.coal + b.coal;
    a.task = { kind: "organ", site: s.id, t: 0, act: 0, brave: true }; s.state = "firing"; s.fireT = g.tick;
    w.pTaskOrgan(g, a, a.task);
    check(a.coal + b.coal === c0, "coal went from " + c0 + " to " + (a.coal + b.coal) + " chipping in to the organist");
  });

  test("organ: a boiler shut up tight with steam in it a long while has its organist open a pipe to let it breathe", function () {
    /* A second worker can tend the boiler while the first is carrying a bucket. */
    var O = organ(2), w = O.w, g = O.g, s = O.s, M = O.M;
    /* (the HEAT brush on the tank, with every valve shut: steam, and nowhere for it to go) */
    s.nextT = 1e9;
    delete g.know.mine; g.sites.filter(function (t) { return t.mine; }).forEach(function (t) { w.bRemove(g, g.sites.indexOf(t)); });   /* (nobody off down a mine: the organist is who is about) */
    function heat() { for (var x = s.px0; x < s.px0 + s.bw; x++) for (var y = s.L; y < s.L + s.bh; y++) { var j = y * g.gw + x; if (g.m[j] === M.WATER) w.heatAdd(g, j, 30); } }
    /* (a few cells of steam kept in it, under the tank's rattle line: heated harder than that, steam shut in pushes, and
       the tank goes before anybody comes. pressure.ts, and test/pressure.js) */
    var maxP = 0;
    for (var t = 0; t < 4000 && !s.breathe; t += 30) {
      if (w.pOrganSteam(g, s) < 5) heat();
      for (var u = 0; u < 30; u++) { sim.step(w, 1); var L = w.eval("PR_LAST"); if (L && L.P > maxP) maxP = L.P; }
    }
    check(s.breathe >= 1, "nobody let it breathe (steam " + w.pOrganSteam(g, s) + ", shut since " + s.shutT + ")");
    check(!g.prHot && maxP < 6.75 && !(g.booms || []).some(function (b) { return b.steam; }), "the tank rattled (P " + maxP.toFixed(1) + ")");
  });
  /* (a torch in the firebox: the cheat. pressure.ts) */
  function torch(O, on) { for (var u = 0; u < 3; u++) { var j = O.w.pOBox(O.g, O.s, u); if (on) O.w.sandPlace(O.g, j, O.M.TORCH); else if (O.g.m[j] === O.M.TORCH) O.w.sandPlace(O.g, j, O.M.EMPTY); } }
  function quiet(O) {
    var w = O.w, g = O.g;
    O.s.nextT = 1e9;
    delete g.know.mine; g.sites.filter(function (t) { return t.mine; }).forEach(function (t) { w.bRemove(g, g.sites.indexOf(t)); });
  }
  test.fixedClimate("organ: a concert never rattles the tank, and coals left in its firebox never boil it", function () {
    var O = organ(3), w = O.w, g = O.g, s = O.s, hot = 0, i;
    check(w.pOrganPlay(g, "test"), "(the test wants a concert)");
    for (i = 0; i < 15000; i++) { sim.step(w, 1); if (w.pOHot(g, s)) hot++; }
    check(s.concerts >= 1 && hot === 0 && !s.blown, s.concerts + " concerts, the tank rattling " + hot + " ticks" + (s.blown ? ", and it blew" : ""));
    var C = organ(0), wc = C.w, gc = C.g, sc = C.s, hc = 0;
    quiet(C);
    for (var u = 0; u < 3; u++) { wc.sandPlace(gc, wc.pOBox(gc, sc, u), C.M.EMBER); gc.aux[wc.pOBox(gc, sc, u)] = 1; }
    for (i = 0; i < 6000; i++) { sim.step(wc, 1); if (wc.pOHot(gc, sc)) hc++; }
    check(hc === 0 && !sc.blown, "three coals left in it rattled the tank " + hc + " ticks" + (sc.blown ? ", and it blew" : ""));
  });
  test.fixedClimate("organ: a torch in the firebox, the organist at the stand: she opens a valve, and it sounds till the torch is gone", function () {
    var O = organ(1), w = O.w, g = O.g, s = O.s, o = g.peasants.filter(function (q) { return !q.dead; })[0], i, opened = -1, shut = 0, sounded = 0;
    quiet(O);
    o.x = s.x0 - 0.5; o.y = s.G - 1; o.task = { kind: "organ", site: s.id, t: 0, act: 0, brave: true }; s.organist = o.id;
    torch(O, true);
    /* (a few seconds of it, and the torch taken out while there is water yet: boiled dry over a torch, the iron goes on
       getting hotter, and lights the ladder up its side) */
    for (i = 0; i < 3000 && !(opened >= 0 && i > opened + 50); i++) {
      sim.step(w, 1);
      var open = g.m[w.pOValve(g, s, 0)] !== O.M.METAL;
      if (opened < 0 && open) opened = i;
      if (opened >= 0 && w.pOrganSteam(g, s) > 0) { if (open) sounded++; else shut++; }
    }
    check(opened > 0 && s.breathe >= 1 && !s.blown && !(g.booms || []).some(function (b) { return b.steam; }) && !g.prHot,
          "the valve " + (opened > 0 ? "opened at " + opened : "never opened") + (s.blown ? ", and the tank blew" : ""));
    check(sounded > 40 && shut === 0, "it sounded " + sounded + " ticks with steam in it, and was shut " + shut);
    /* the torch out: the steam gone, the organist shuts it */
    torch(O, false);
    for (i = 0; i < 1200 && s.breatheT; i++) sim.step(w, 1);
    check(!s.breatheT && g.m[w.pOValve(g, s, 0)] === O.M.METAL, "the torch gone, the valve is " + (s.breatheT ? "still open" : "shut") + " (steam " + w.pOrganSteam(g, s) + ", " + (s.repair ? "under repair, " : "") + "the organist " + (o.task ? o.task.kind : "gone") + ")");
  });
  test("organ: a torch, nobody about: the tank blows, the repair lays a SAFETY VALVE where it went, and the next time it whistles and stands", function () {
    var O = organ(4), w = O.w, g = O.g, s = O.s, M = O.M, i, keep = g.peasants;
    quiet(O);
    g.peasants = [];   /* (nobody about: the village kept to one side, the while) */
    torch(O, true);
    for (i = 0; i < 3000 && !s.blown; i++) sim.step(w, 1);
    check(s.blown && s.valveI != null, "it never blew (" + i + " ticks)");
    torch(O, false);
    var v = s.valveI, x = v % g.gw, y = (v / g.gw) | 0;
    check(g.tales && g.tales.some(function (t) { return t.kind === "burst"; }), "no tale of it");
    /* the village back: the builders */
    g.peasants = keep; g.peasants.forEach(function (q) { q.iron = 12; });
    for (i = 0; i < 12000 && !(s.done && g.m[v] === M.VALVE); i++) sim.step(w, 1);
    check(s.done && g.m[v] === M.VALVE, "the valve was not laid at " + x + "," + y + " (" + w.MAT_NAME[g.m[v]] + ", " + (s.done ? "done" : "under repair") + ")");
    check(w.wOf("organ").readout(g, s).indexOf("safety valve") >= 0, "the readout does not say so: " + w.wOf("organ").readout(g, s));
    /* again: the water put back, the torch put back in */
    for (var xx = s.px0; xx < s.px0 + s.bw; xx++) for (var yy = s.L; yy < s.L + s.bh; yy++) { var j = yy * g.gw + xx; if (g.m[j] === M.EMPTY || g.m[j] === M.STEAM) w.sandPlace(g, j, M.WATER); }
    g.peasants = [];
    var t0 = g.tick, b0 = s.boomT;
    torch(O, true);
    for (i = 0; i < 3000; i++) sim.step(w, 1);
    check(s.boomT === b0 && !(g.booms || []).some(function (b) { return b.steam && b.t > t0; }), "it blew again");
    check(w.eval("PR_VENTS").indexOf(v) >= 0 || g.prPitch, "her valve never sang");
  });

  test("organ: a route's looks off the grid (pRoom, pHookGeom, navUp, navSink) see its grates, and give the cell-by-cell answers with or without them", function () {
    var O = organ(2), w = O.w, g = O.g, s = O.s;
    /* (the slow looks, word for word, cell by cell through pBody: what the quick ones must give, everywhere) */
    var sweep = w.eval("(function (g) {\n" +
      "  function room(x, y) { return !pBody(g, x, y) && !pBody(g, x, y - 3) && !pBody(g, x, y - 6) && !pBody(g, x, y - 8); }\n" +
      "  function hook(x, y, s) {\n" +
      "    var cx = x + s, k, bottom = -1, top;\n" +
      "    if (cx < 1 || cx > g.gw - 2 || pBody(g, cx, y) || pBody(g, cx, y - 1)) return null;\n" +
      "    for (k = 2; k <= P_ROPE; k++) if (pBody(g, cx, y - k)) { bottom = y - k; break; }\n" +
      "    if (bottom < 0) return null;\n" +
      "    for (top = bottom; top > 0 && pBody(g, cx, top - 1); top--);\n" +
      "    var stand = top - 1, h = y - stand;\n" +
      "    if (h > P_ROPE || h < 5 || stand < 9) return null;\n" +
      "    for (k = y - 9; k >= stand - 9; k--) if (pBody(g, x, k)) return null;\n" +
      "    if (!room(cx, stand) || pCell(g, cx, top) === MAT.INERT) return null;\n" +
      "    return { top: top, stand: stand, h: h };\n" +
      "  }\n" +
      "  function up(x, y) {\n" +
      "    for (var k = 1, ty; k <= P_ROPE; k++) {\n" +
      "      ty = y - k;\n" +
      "      if (ty < 9 || pBody(g, x, ty - 8) || navBad(pCell(g, x, ty))) return -1;\n" +
      "      if (k >= 4 && !P_SOFT[pCell(g, x, ty)] && P_SOFT[pCell(g, x, ty + 1)])\n" +
      "        return navStand(g, x, ty) === 1 && !pBody(g, x, ty - 9) && !pBody(g, x, ty - 10) ? ty : -1;\n" +
      "    }\n" +
      "    return -1;\n" +
      "  }\n" +
      "  function sink(x, y) {\n" +
      "    if (!P_SOFT[pCell(g, x, y + 1)] || pFoot(g, x - 1, y) && !P_SOFT[pCell(g, x - 1, y + 1)] ||\n" +
      "        pFoot(g, x + 1, y) && !P_SOFT[pCell(g, x + 1, y + 1)]) return -1;\n" +
      "    for (var d = 1; d <= 76 && y + d < g.gh; d++) {\n" +
      "      if (pBody(g, x, y + d) || navBad(pCell(g, x, y + d))) return -1;\n" +
      "      if (d > 1 && navStand(g, x, y + d)) return d < 4 ? navPull(g, x, y, d) : y + d;\n" +
      "    }\n" +
      "    return -1;\n" +
      "  }\n" +
      "  var bad = [], grates = 0, x, y;\n" +
      "  function eq(a, b, what) { if (JSON.stringify(a) !== JSON.stringify(b) && bad.length < 8) bad.push(what + ' ' + x + ',' + y + ': ' + JSON.stringify(a) + ' not ' + JSON.stringify(b)); }\n" +
      "  for (x = -2; x < g.gw + 2; x++) for (y = -2; y < g.gh + 2; y++) {\n" +
      "    if (pBody(g, x, y) && !P_BODYM[pCell(g, x, y)]) grates++;\n" +
      "    eq(pRoom(g, x, y), room(x, y), 'pRoom');\n" +
      "    eq(pHookGeom(g, x, y, 1), hook(x, y, 1), 'pHookGeom east');\n" +
      "    eq(pHookGeom(g, x, y, -1), hook(x, y, -1), 'pHookGeom west');\n" +
      "    eq(navUp(g, x, y), up(x, y), 'navUp');\n" +
      "    eq(navSink(g, x, y), sink(x, y), 'navSink');\n" +
      "  }\n" +
      "  return { bad: bad, grates: grates, none: pNoGr(g) };\n" +
      "})");
    for (var i = 0; i < 200 && !g.wAny; i++) sim.step(w, 1);   /* (wStep says there are great works, at its next look) */
    check(g.wAny && s.done, "(the test wants a finished organ)");
    /* finished: its valves and pipe tops are grates, and the quick looks are not taken */
    var r = sweep(g);
    check(r.grates > 0 && !r.none && !r.bad.length, "with the organ: grates " + r.grates + ", no grates said " + r.none + ", " + r.bad.join("; "));
    /* not finished, the next tick: great works, and no grates. the first look fills pGrate's cache, then the quick looks */
    s.done = false; g.tick++;
    check(!w.pNoGr(g), "a cache from the tick before was taken for this one's");
    r = sweep(g);
    check(r.grates === 0 && r.none && !r.bad.length, "without it: grates " + r.grates + ", no grates said " + r.none + ", " + r.bad.join("; "));
    /* finished again in the same tick: pGrate goes by what it found at the start of the tick, and so do the quick looks */
    s.done = true;
    r = sweep(g);
    check(r.grates === 0 && r.none && !r.bad.length, "finished in the tick: grates " + r.grates + ", " + r.bad.join("; "));
    /* a load (or another count of sites) and the cache is not good: the organ's grates are back */
    w.saveScratchReset();
    check(!w.pNoGr(g), "a cache from before a load was taken");
    r = sweep(g);
    check(r.grates > 0 && !r.none && !r.bad.length, "after a load: grates " + r.grates + ", " + r.bad.join("; "));
    s.done = false; g.tick++; sweep(g);
    check(w.pNoGr(g), "(no grates, the cache filled)");
    g.sites.push({ kind: "test" });
    check(!w.pNoGr(g), "a cache from before a site was added was taken");
    g.sites.pop();
    /* (and an empty cache from the tick before, the organ finished since: its grates, this tick) */
    s.done = true; g.tick++;
    check(!w.pNoGr(g), "an empty cache from the tick before was taken for this one's");
    r = sweep(g);
    check(r.grates > 0 && !r.none && !r.bad.length, "finished the tick after: grates " + r.grates + ", " + r.bad.join("; "));
  });

  test("organ: a route's quick looks (pRoom, pHookGeom, navUp, navSink, navStand, pFoot, pGround, navHazard, bLadderNear) fill pGrate's cache at the same looks as the slow ones and give their answers, sinking or not, with the organ finished, unfinished, or a site added in the tick", function () {
    var O = organ(2), w = O.w, g = O.g, s = O.s, M = O.M, x, y, k;
    for (var i = 0; i < 200 && !g.wAny; i++) sim.step(w, 1);
    check(g.wAny && s.done, "(the test wants a finished organ)");
    /* (some ladders to be near, three wide, at the edges of the grid and over the organ's pipes; and somewhere hot) */
    [1, w.pOPipeX(s, 0) - 1, g.gw - 3].forEach(function (x0) {
      [0, 40, g.gh - 6].forEach(function (y0) {
        for (x = x0; x < x0 + 3; x++) for (y = y0; y < y0 + 6; y++) { g.m[y * g.gw + x] = M.LADDER; g.aux[y * g.gw + x] = x - x0 + 1; }
      });
    });
    for (x = 30; x < 34; x++) for (y = 20; y < 30; y++) g.T[y * g.gw + x] = 120;
    /* (the slow looks, word for word as at 0580e71, cell by cell: pBody, pFoot and pCell) */
    var run = w.eval("(function (g, stale) {\n" +
      "  function room(x, y) { return !pBody(g, x, y) && !pBody(g, x, y - 3) && !pBody(g, x, y - 6) && !pBody(g, x, y - 8); }\n" +
      "  function hook(x, y, s) {\n" +
      "    var cx = x + s, k, bottom = -1, top;\n" +
      "    if (cx < 1 || cx > g.gw - 2 || pBody(g, cx, y) || pBody(g, cx, y - 1)) return null;\n" +
      "    for (k = 2; k <= P_ROPE; k++) if (pBody(g, cx, y - k)) { bottom = y - k; break; }\n" +
      "    if (bottom < 0) return null;\n" +
      "    for (top = bottom; top > 0 && pBody(g, cx, top - 1); top--);\n" +
      "    var stand = top - 1, h = y - stand;\n" +
      "    if (h > P_ROPE || h < 5 || stand < 9) return null;\n" +
      "    for (k = y - 9; k >= stand - 9; k--) if (pBody(g, x, k)) return null;\n" +
      "    if (!room(cx, stand) || pCell(g, cx, top) === MAT.INERT) return null;\n" +
      "    return { top: top, stand: stand, h: h };\n" +
      "  }\n" +
      "  function foot(x, y) {\n" +
      "    var c = pCell(g, x, y + 1);\n" +
      "    return (SOLID[c] === 1 && !P_PASS[c] && !(P_SOFT[c] && (P_SINK || P_SOFT[pCell(g, x, y)])) && !(P_SINK && P_THIN[c])) || (c === MAT.EMPTY && pGr(g, x, y + 1));\n" +
      "  }\n" +
      "  function ground(x, y) { return foot(x, y) || foot(x - 1, y) || foot(x + 1, y); }\n" +
      "  function hazard(x, y) {\n" +
      "    return navBad(pCell(g, x, y + 1)) || navBad(pCell(g, x, y)) || navBad(pCell(g, x, y - 4)) || navBad(pCell(g, x, y - 7)) ||\n" +
      "           (!NAV_HOTOK && (pHotAt(g, x, y + 1) || pHotAt(g, x, y - 3)));\n" +
      "  }\n" +
      "  function stand1(x, y) {\n" +
      "    if (!room(x, y) || hazard(x, y)) return 0;\n" +
      "    if (g.wAny && (pBody(g, x, y - 1) || pBody(g, x, y - 2))) return 0;\n" +
      "    var gr = ground(x, y);\n" +
      "    if (g.wAny && y >= 7 && pWater(g, x, y - 7) && pCell(g, x, y - 7) !== MAT.LAVA) return 0;\n" +
      "    if (gr) return 1;\n" +
      "    if (WET[pCell(g, x, y + 1)] && !LIQUID[pCell(g, x, y)]) return 2;\n" +
      "    return 0;\n" +
      "  }\n" +
      "  function up(x, y) {\n" +
      "    for (var k = 1, ty; k <= P_ROPE; k++) {\n" +
      "      ty = y - k;\n" +
      "      if (ty < 9 || pBody(g, x, ty - 8) || navBad(pCell(g, x, ty))) return -1;\n" +
      "      if (k >= 4 && !P_SOFT[pCell(g, x, ty)] && P_SOFT[pCell(g, x, ty + 1)])\n" +
      "        return stand1(x, ty) === 1 && !pBody(g, x, ty - 9) && !pBody(g, x, ty - 10) ? ty : -1;\n" +
      "    }\n" +
      "    return -1;\n" +
      "  }\n" +
      "  function sink(x, y) {\n" +
      "    if (!P_SOFT[pCell(g, x, y + 1)] || foot(x - 1, y) && !P_SOFT[pCell(g, x - 1, y + 1)] ||\n" +
      "        foot(x + 1, y) && !P_SOFT[pCell(g, x + 1, y + 1)]) return -1;\n" +
      "    for (var d = 1; d <= 76 && y + d < g.gh; d++) {\n" +
      "      if (pBody(g, x, y + d) || navBad(pCell(g, x, y + d))) return -1;\n" +
      "      if (d > 1 && stand1(x, y + d)) return d < 4 ? navPull(g, x, y, d) : y + d;\n" +
      "    }\n" +
      "    return -1;\n" +
      "  }\n" +
      "  function lmid(x, y) { if (pCell(g, x, y) !== MAT.LADDER) return -1; return x - (g.aux[y * g.gw + x] - 1); }\n" +
      "  function lnear(fx, fy) {\n" +
      "    for (var d = 0; d <= 2; d++) for (var s = -1; s <= 1; s += 2) {\n" +
      "      var x = fx + d * s, c = lmid(x, fy);\n" +
      "      if (c < 0) c = lmid(x, fy - 3);\n" +
      "      if (c >= 0) return c;\n" +
      "      if (!d) break;\n" +
      "    }\n" +
      "    return -1;\n" +
      "  }\n" +
      "  var looks = [['pRoom', function (x, y) { return pRoom(g, x, y); }, room],\n" +
      "    ['pHookGeom east', function (x, y) { return pHookGeom(g, x, y, 1); }, function (x, y) { return hook(x, y, 1); }],\n" +
      "    ['pHookGeom west', function (x, y) { return pHookGeom(g, x, y, -1); }, function (x, y) { return hook(x, y, -1); }],\n" +
      "    ['navUp', function (x, y) { return navUp(g, x, y); }, up], ['navSink', function (x, y) { return navSink(g, x, y); }, sink],\n" +
      "    ['navStand1', function (x, y) { return navStand1(g, x, y); }, stand1], ['pFoot', function (x, y) { return pFoot(g, x, y); }, foot],\n" +
      "    ['pGround', function (x, y) { return pGround(g, x, y); }, ground], ['navHazard', function (x, y) { return navHazard(g, x, y); }, hazard],\n" +
      "    ['bLadderNear', function (x, y) { return bLadderNear(g, x, y); }, lnear]];\n" +
      "  function sweepLook(name, fast, slow) {\n" +
      "    var x, y, a, b, fa, fb;\n" +
      "    for (x = -2; x < g.gw + 2; x++) for (y = -2; y < g.gh + 2; y++) {\n" +
      "      if (stale) g.tick++;\n" +
      "      a = slow(x, y); fa = pGrFresh(g);\n" +
      "      if (stale) g.tick++;\n" +
      "      b = fast(x, y); fb = pGrFresh(g);\n" +
      "      if (stale && fa) fills++;\n" +
      "      if (((a !== b && JSON.stringify(a) !== JSON.stringify(b)) || fa !== fb) && bad.length < 8)\n" +
      "        bad.push(name + ' ' + x + ',' + y + ': ' + JSON.stringify(b) + (fb ? ' filled' : '') + ' not ' + JSON.stringify(a) + (fa ? ' filled' : ''));\n" +
      "    }\n" +
      "  }\n" +
      "  var bad = [], fills = 0, k, hot = NAV_HOTOK, sink0 = P_SINK;\n" +
      "  for (var h = 0; h < 4; h++) {\n" +
      "    NAV_HOTOK = (h & 1) === 1; P_SINK = h >= 2;\n" +
      "    for (k = 0; k < looks.length; k++) sweepLook(looks[k][0], looks[k][1], looks[k][2]);\n" +
      "  }\n" +
      "  NAV_HOTOK = hot; P_SINK = sink0;\n" +
      "  return { bad: bad, fills: fills };\n" +
      "})");
    var r = run(g, true);
    check(r.fills > 0 && !r.bad.length, "a stale cache, the organ finished: " + r.fills + " fills, " + r.bad.join("; "));
    r = run(g, false);
    check(!r.bad.length, "a good cache, the organ finished: " + r.bad.join("; "));
    /* the cache good for the tick, with grates in it; then a site added and the organ unfinished, in the same tick: the
       cache is not good, the next look fills it again, and the quick looks go by what that fill found (no grates) */
    w.pGr(g, 0, 0); check(w.pGrFresh(g) && !w.pNoGr(g), "(the test wants a good cache with grates in it)");
    s.done = false; g.sites.push({ kind: "test" });
    check(!w.pGrFresh(g), "a cache from before a site was added was taken");
    r = run(g, false);
    check(!r.bad.length && w.pNoGr(g), "a site added in the tick, the organ unfinished: " + r.bad.join("; "));
    /* and back: the site taken away, the organ finished, in the same tick. its grates are back */
    g.sites.pop(); s.done = true;
    r = run(g, false);
    check(!r.bad.length && !w.pNoGr(g), "the site taken away in the tick, the organ finished: " + r.bad.join("; "));
    s.done = false;
    r = run(g, true);
    check(r.fills > 0 && !r.bad.length, "a stale cache, the organ unfinished: " + r.bad.join("; "));
    /* a load: SAVE_GEN, and the cache is not good */
    s.done = true; w.pGr(g, 0, 0); w.saveScratchReset();
    check(!w.pGrFresh(g), "a cache from before a load was taken");
    r = run(g, false);
    check(!r.bad.length && !w.pNoGr(g), "after a load: " + r.bad.join("; "));
  });

  test("organ: a route's look up a column with nothing soft over it fills pGrate's cache as the slow looks do, so an organ finished later in the tick is no grate till the next", function () {
    var O = organ(2), w = O.w, g = O.g, s = O.s, M = O.M;
    for (var i = 0; i < 200 && !g.wAny; i++) sim.step(w, 1);
    check(g.wAny && s.done, "(the test wants a finished organ)");
    /* a column with nothing soft in rows y-44 to y-3 over the ground, and air at y-9: navUp's quick no */
    var x, y, r, at = null;
    for (x = 20; x < g.gw - 20 && !at; x++) {
      y = w.mGround(g, x);
      if (y < 60) continue;
      var soft = false;
      for (r = y - 44; r <= y - 3; r++) if (w.P_SOFT[g.m[r * g.gw + x]]) soft = true;
      if (!soft && g.m[(y - 9) * g.gw + x] === M.EMPTY) at = [x, y];
    }
    check(at, "(the test wants a column with nothing soft over it)");
    var vx = w.pOPipeX(s, 0), vy = w.pOLid(s.G) - w.P_OH[0];
    check(g.m[vy * g.gw + vx] === M.EMPTY, "(the test wants air at the top of the first pipe)");
    /* not finished, a fresh tick, and the route's look the first at the grates. then the organ is finished, by its last
       builder, later in the same tick: its pipe tops are no grates till the next tick, as at 0580e71 */
    s.done = false; g.tick++;
    check(!w.pGrFresh(g), "(a cache from the tick before was taken for this one's)");
    check(w.navUp(g, at[0], at[1]) === -1, "navUp found a way up at " + at);
    check(w.pGrFresh(g), "navUp at " + at + " took its quick no and left pGrate's cache for a later look to fill");
    s.done = true;
    check(!w.pGr(g, vx, vy) && !w.pSolid(g, vx, vy), "an organ finished after the first look at the grates was a grate in the same tick");
    g.tick++;
    check(w.pGr(g, vx, vy) && w.pSolid(g, vx, vy), "the finished organ's pipe top was no grate the tick after");
  });

  /* ---------------------------------------------------------------
     THE DUCK PALACE
     --------------------------------------------------------------- */
  /* a flat bank at 150 from x 90 to 200, a pond from 200 to 245 (eight deep), the duck palace on its bank, built. ducks:
     where to put them. peasants: none, unless keep */
  function palace(keep) {
    var w = sim.load(1), g = w.g, M = w.MAT, G = 150, x, y, k;
    for (k = g.sites.length - 1; k >= 0; k--) if (g.sites[k].x1 >= 80 && g.sites[k].x0 <= 255) w.bRemove(g, k);
    for (x = 80; x <= 255; x++) {
      for (y = 40; y < G; y++) w.sandPlace(g, y * g.gw + x, M.EMPTY);
      var pond = x >= 200 && x <= 245;
      for (y = G; y < G + 12; y++) w.sandPlace(g, y * g.gw + x, pond && y < G + 8 ? M.WATER : (y < G + 9 && (x < 185 || x > 250) ? M.SAND : M.STONE));   /* (a bank of rock: sand would slump into the water) */
    }
    know(g, ["farm", "dig", "bucket", "scarecrow", "duckpalace"]);
    g.ducks.length = 0;
    g.peasants.forEach(function (q, k) { if (k >= (keep || 0)) q.dead = 1; else { q.x = 150 + k * 3; q.y = G - 1; q.task = null; q.hunger = 0; } });
    var p = g.peasants[0];
    check(w.pPlanPalace(g, p), "nowhere for the duck palace on the pond");
    var s = sites(g, "duckpalace")[0];
    sim.build(w, s);
    w.wFinish(g, s, p);
    g.duckArriveT = 1e12;
    sim.step(w, 1);
    return { w: w, g: g, s: s, M: M, G: G };
  }
  function seedTrough(P) { P.w.pSeedTrough(P.g, P.s); }

  test("duck palace: on the one beach out of a lake, it leaves a way out: a swimmer in the lake gets out", function () {
    /* (a lake out to the edge of the world, its only way out a sand beach on the left, a row down for every two along) */
    var w = sim.load(1), g = w.g, M = w.MAT, G = 150, x, y, k;
    for (k = g.sites.length - 1; k >= 0; k--) if (g.sites[k].x1 >= 150) w.bRemove(g, k);
    for (x = 150; x < g.gw; x++) {
      for (y = 40; y < G + 14; y++) w.sandPlace(g, y * g.gw + x, M.EMPTY);
      var floor = x < 200 ? G : Math.min(G + 9, G + Math.floor((x - 200) / 2));
      for (y = floor; y < G + 14; y++) w.sandPlace(g, y * g.gw + x, y < floor + 3 ? M.SAND : M.STONE);
      for (y = G + 1; y < floor; y++) w.sandPlace(g, y * g.gw + x, M.WATER);
    }
    sim.step(w, 200);
    know(g, ["farm", "dig", "bucket", "scarecrow", "duckpalace"]);
    g.ducks.length = 0;
    g.peasants.forEach(function (q, k) { if (k >= 1) q.dead = 1; else { q.x = 160; q.y = G - 1; q.task = null; q.hunger = 0; } });
    var p = g.peasants[0];
    check(w.pPlanPalace(g, p), "nowhere for the duck palace on the beach");
    var s = sites(g, "duckpalace")[0];
    /* (without its ramp down into the water, the deck would shut the lake in: what wSeals is there for) */
    check(w.wSeals(g, s.plan.filter(function (e) { return e.i % g.gw <= s.x0 + w.P_DW - 1; }), s.x0, s.x0 + w.P_DW - 1), "(the test wants a deck that would shut the lake in)");
    sim.build(w, s); w.wFinish(g, s, p);
    g.duckArriveT = 1e12;
    p.x = 240.5; p.y = G + 6; p.task = null; p.swimT = 1000;
    var out = 0;
    /* (out: on dry ground; or out of their depth no longer, with a way on foot from there to dry ground. whether they
       then wander back in for another swim is up to the dice) */
    function ashore(x, y) { return w.pDryGoal(g)(x, y) || !!w.navFind(g, x, y, w.pDryGoal(g), 190, G - 1, 6000); }
    for (var t = 1; t <= 8000 && !out; t++) { sim.step(w, 1); if (!p.swimming && p.state === "walk" && ashore(Math.floor(p.x), Math.floor(p.y))) out = t; }
    check(out > 0 && !p.dead, "the swimmer never got out of the lake (at " + Math.floor(p.x) + "," + Math.floor(p.y) + ")");
  });

  test("duck palace: thought of by whoever shoos the most ducks; planned at the water's edge, half out over it", function () {
    var w = sim.load(1, { leafRoofs: true }), g = w.g, p = g.peasants[0], M = w.MAT;
    know(g, ["farm", "dig", "bucket", "scarecrow"]);
    g.raids = 40;
    while (w.pDucksAbout(g) < 4) w.duckSpawn(g, 240, 155, null, false, true);
    g.peasants[1].shoos = 3; p.shoos = 3; p.wspark = null;
    w.pShooed(g, p);
    check(p.wspark === "duckpalace", "the duck palace was not put into the head of whoever shooed the most (" + p.wspark + ")");
    g.know.duckpalace = "TEST";
    check(w.pPlanPalace(g, p), "nowhere for the duck palace in seed 1");
    var s = sites(g, "duckpalace")[0], over = 0, on = 0;
    s.plan.forEach(function (e) {
      if (e.v !== M.PLANK || ((e.i / g.gw) | 0) !== s.Y) return;
      var x = e.i % g.gw, y;
      for (y = s.Y + 1; y < g.gh && w.AIRY[g.m[y * g.gw + x]]; y++);
      if (g.m[y * g.gw + x] === M.WATER) over++; else on++;
    });
    check(over >= 4 && on >= 4, "the deck is not half on the bank and half over the water: " + on + " on, " + over + " over");
  });

  test("duck palace: the reaper keeps seed, the feeder fills the trough, and the seed draws a duck past the wheat", function () {
    var P = palace(1), w = P.w, g = P.g, s = P.s, M = P.M, p = g.peasants[0];
    /* (a handful kept at the harvest) */
    var wx = 120, j = (P.G - 1) * g.gw + wx;
    w.sandPlace(g, j, M.WHEAT);
    p.x = wx + 1.5; p.y = P.G - 1; p.hunger = 900; p.seed = 0;
    p.task = { kind: "eat", x: wx, y: P.G - 1, t: 0, act: 0, n: 0 };
    for (var t = 0; t < 200 && g.m[j] === M.WHEAT; t++) sim.step(w, 1);
    check(p.seed === 1, "no seed kept from the harvest (" + p.seed + ")");
    /* The shower has filled the trough. The feeder makes room for the grain. */
    w.pTrough(g, s).forEach(function (i) { w.sandPlace(g, i, M.WATER); });
    p.seed = 2; p.hunger = 0; p.task = null;
    check(w.pPalacePick(g, p, false), "nobody went to feed the ducks");
    for (t = 0; t < 2000 && !w.pTroughSeed(g, s).length; t++) sim.step(w, 1);
    check(w.pTroughSeed(g, s).length >= 2, "no seed in the trough");
    p.dead = 1;
    /* a duck at 150, wheat ten behind it, the trough fifty ahead */
    var wheat = (P.G - 1) * g.gw + 140;
    w.sandPlace(g, wheat, M.WHEAT); w.sandPlace(g, wheat - g.gw, M.WHEAT);
    var d = w.duckSpawn(g, 150.5, P.G - 0.5, null, false, true);
    d.dir = -1;
    var seeds = w.pTroughSeed(g, s).length, ate = false;
    for (t = 0; t < 6000 && !ate; t++) { sim.step(w, 1); if (w.pTroughSeed(g, s).length < seeds) ate = true; }
    check(ate, "the duck never ate from the trough (it is at " + Math.floor(d.x) + "," + Math.floor(d.y) + " " + d.state + ", trough " + w.pTrough(g, s).map(function (j) { return g.m[j]; }).join(",") + " seed " + JSON.stringify(d.seed) + ")");
    check(g.m[wheat] === M.WHEAT, "the duck went for the wheat");
  });

  test.clearSkies("duck palace: with the trough kept fed, raids on the wheat fall by half", function () {
    function raids(fed) {
      var P = palace(0), w = P.w, g = P.g, s = P.s, M = P.M, x, y;
      /* a field of ripe wheat, no scarecrow, and four ducks between it and the palace */
      function wheat() { for (x = 120; x <= 140; x += 2) for (y = P.G - 4; y < P.G; y++) { var j = y * g.gw + x; if (w.AIRY[g.m[j]]) w.sandPlace(g, j, M.WHEAT); } }
      wheat();
      for (var k = 0; k < 4; k++) w.duckSpawn(g, 150 + k * 8 + 0.5, P.G - 0.5, null, false, true);
      if (!fed) { w.bRemove(g, g.sites.indexOf(s)); g.wDuckPalace = 0; }
      var r0 = g.raids;
      for (var t = 0; t < 10000; t += 100) { if (fed) seedTrough(P); if (t % 1000 === 0) wheat(); sim.step(w, 100); }
      return g.raids - r0;
    }
    var without = raids(false), withP = raids(true);
    check(without >= 4, "(the test wants raids without the palace: " + without + ")");
    check(withP * 2 <= without, "raids in 10,000 ticks: " + without + " without the palace, " + withP + " with it fed");
    console.log("      (raids in 10,000 ticks: " + without + " without the palace, " + withP + " with it, fed)");
  });

  test("duck palace: ducklings hatch at the palace twice as often, never past the cap on ducks", function () {
    var P = palace(0), w = P.w, g = P.g, s = P.s;
    var mum = w.duckSpawn(g, w.pDU(s, 7) + 0.5, s.Y - 0.5, null, false, true);
    check(w.pPalaceMother(g) === mum, "a duck on the deck is not at home");
    var n0 = g.ducks.length;
    check(w.pPalaceHatch(g, mum, 4), "no ducklings hatched");
    check(g.ducks.length === n0 + 4 && s.hatched === 4, "ducklings: " + (g.ducks.length - n0));
    while (g.ducks.length < w.D_MAX) w.duckSpawn(g, 100, 140, null, false, true);
    w.pPalaceHatch(g, mum, 5);
    check(g.ducks.length <= w.D_MAX, g.ducks.length + " ducks, over the cap of " + w.D_MAX);
  });

  test("duck palace: throw a duck at it, and the ducks keep away from it a while", function () {
    var P = palace(0), w = P.w, g = P.g, s = P.s;
    seedTrough(P);
    var d = w.duckSpawn(g, s.cx, s.Y - 6, null, false, true);
    d.state = "thrown"; d.flyT = 4; d.vx = 0.5; d.vy = 0.5;
    sim.step(w, 2);
    check(s.boycott > g.tick, "the ducks were not offended");
    var o = w.duckSpawn(g, s.cx - 30, P.G - 0.5, null, false, true);
    check(!w.pPalaceSeed(g, o), "a duck made for the trough during the boycott");
    sim.step(w, w.P_DBOYCOTT + 30);
    seedTrough(P); o.x = s.cx - 30; o.y = P.G - 0.5; o.state = "walk";
    check(!!w.pPalaceSeed(g, o), "the ducks never forgave it");
  });

  /* ---------------------------------------------------------------
     THE ICE PALACE
     --------------------------------------------------------------- */
  /* a flat valley floor at 150, five deep in snow from 100 to 240, a house at 200 to be the village, the air frozen (the
     COOL brush, held down: freeze() keeps it so), and keep peasants with nothing else to do */
  function ice(keep) {
    var w = sim.load(1, { leafRoofs: true }), g = w.g, M = w.MAT, G = 150, x, y, k;
    for (k = g.sites.length - 1; k >= 0; k--) w.bRemove(g, k);   /* (the village is the one house, below: nothing else to do) */
    g.sites.forEach(function (t) { t.done = true; });
    for (x = 90; x <= 250; x++) {
      for (y = 40; y < G; y++) w.sandPlace(g, y * g.gw + x, M.EMPTY);
      for (y = G; y < G + 8; y++) w.sandPlace(g, y * g.gw + x, M.SAND);
      if (x >= 100 && x <= 240) for (y = G - 5; y < G; y++) { var j = y * g.gw + x; w.sandPlace(g, j, M.SNOW); g.T[j] = -10; w.heatAccept(g, j); }
    }
    w.bNew(g, "house", null, [w.bE(g, 200, G - 9, M.PLANK, 0)], [196, G - 14, 204, G - 6], {}).done = true;
    know(g, ["farm", "dig", "bucket", "icepalace"]);
    g.got.snowman = 1; g.got.skate = 1;
    g.peasants.forEach(function (q, k) { if (k >= keep) q.dead = 1; else { q.x = 190 + k * 3 + 0.5; q.y = G - 6; q.task = null; q.hunger = 0; q.tired = 0; q.cold = 0; q.bored = 0; } });
    var I = { w: w, g: g, M: M, G: G };
    I.freeze = function (t) { for (x = 70; x <= 270; x++) for (y = 60; y < G + 2; y++) { var j = y * g.gw + x; if (g.T[j] > (t == null ? -4 : t) && (w.AIRY[g.m[j]] || g.m[j] === M.SNOW || g.m[j] === M.PACKSNOW || g.m[j] === M.ICE)) g.T[j] = t == null ? -4 : t; } };
    I.warm = function () { for (x = 70; x <= 270; x++) for (y = 60; y < G + 2; y++) { var j = y * g.gw + x; if (w.AIRY[g.m[j]]) g.T[j] = 30; } };
    I.freeze(); sim.step(w, 30); I.freeze();
    return I;
  }
  /* run until the palace is done (or n ticks), keeping it frozen: how long it took, or -1 */
  function iceBuild(I, n) {
    var g = I.g, s = sites(g, "icepalace")[0], t0 = g.tick;
    for (var t = 0; t < n && s && !s.done; t += 30) { sim.step(I.w, 30); I.freeze(); }
    return s && s.done ? g.tick - t0 : -1;
  }

  test("ice palace: a freeze with snow lying about puts it into the snowman-builder's head, and it is planned on the snow", function () {
    var I = ice(3), w = I.w, g = I.g, p = g.peasants[0];
    delete g.know.icepalace;
    g.lsnowmen.push({ id: ++g.sid, x: 150, G: I.G - 5, n: 26, who: p.short, name: "GARY", t0: 0, last: 0, dir: 1, up: true, by: p.id });
    w.L_SNOWMAN.forEach(function (c) { var j = (I.G - 6 - c[0]) * g.gw + 150 + c[1]; w.sandPlace(g, j, I.M.PACKSNOW); g.T[j] = -10; w.heatAccept(g, j); });
    p.wspark = null;
    sim.step(w, 30);
    check(p.wspark === "icepalace", "the snowman's builder did not think of an ice palace (" + p.wspark + ")");
    g.know.icepalace = "TEST";
    check(w.pAirAtHouses(g) < 0 && w.pSnowAbout(g) >= w.P_ISNOW, "(the test wants a freeze with snow about: " + w.pAirAtHouses(g) + "°, " + w.pSnowAbout(g) + " snow)");
    check(w.pPlanIce(g, p), "no ice palace planned in a freeze with snow about");
    var s = sites(g, "icepalace")[0], M = I.M, n = {};
    s.plan.forEach(function (e) { n[e.v] = (n[e.v] || 0) + 1; });
    check(n[M.PACKSNOW] >= 30 && n[M.ICE] >= 10, "it is not packed snow and ice: " + JSON.stringify(n));
    /* (and none when it is warm) */
    w.bRemove(g, g.sites.indexOf(s));
    I.warm(); sim.step(w, 2);
    check(!w.pPlanIce(g, p), "an ice palace was planned in the warm");
  });

  test("ice palace: built of the snow lying about, in under 1500 ticks with three hands and under 2500 with two", function () {
    var I3 = ice(3), I2 = ice(2);
    check(I3.w.pPlanIce(I3.g, I3.g.peasants[0]) && I2.w.pPlanIce(I2.g, I2.g.peasants[0]), "(the test wants it planned)");
    var t3 = iceBuild(I3, 4000), t2 = iceBuild(I2, 4000);
    console.log("      (built in " + t3 + " ticks with three hands, " + t2 + " with two)");
    check(t3 > 0 && t3 < 1500, "three hands took " + t3 + " ticks");
    check(t2 > 0 && t2 < 2500, "two hands took " + t2 + " ticks");
  });

  test("ice palace: it goes up while a pyramid is going up, and the heat melts it, and the village is sorry", function () {
    var I = ice(3), w = I.w, g = I.g, p = g.peasants[0], M = I.M, k;
    /* a pyramid, going up (the great work), far off */
    var plan = [];
    for (k = 0; k < 20; k++) plan.push(w.bE(g, 30 + (k % 5), 120 - (k / 5 | 0), M.BRICK, 0));
    w.bNew(g, "pyramid", p, plan, [30, 116, 34, 120], { wonder: true });
    check(w.wGreats(g).length > 0, "(the test wants a great work going up)");
    g.wPlanT = 0; p.planCD = 0;
    for (k = 0; k < 200 && !sites(g, "icepalace").length; k++) { g.wPlanT = 0; w.wPick(g, p, false); }
    check(sites(g, "icepalace").length === 1, "no ice palace planned while the pyramid was going up");
    check(iceBuild(I, 5000) > 0, "the ice palace was not built while the pyramid was going up");
    var s = sites(g, "icepalace")[0];
    check(s.done, "(the test wants it done)");
    /* the thaw */
    var said = 0;
    for (var t = 0; t < 30000 && sites(g, "icepalace").length; t += 30) {
      /* Keep a witness within earshot while the others can walk off to build the pyramid. */
      p.x = s.cx + 0.5; p.y = s.G - 1; p.sleep = 0;
      I.warm(); sim.step(w, 30);
      g.peasants.forEach(function (q) { if (q.say && w.P_SAY.iceGone.indexOf(q.say) >= 0) said++; });
    }
    check(!sites(g, "icepalace").length, "it never melted (" + w.pIceLeft(g, s) + " of " + s.cells + " left)");
    check(said > 0, "nobody was sorry");
    check(g.feed.some(function (f) { return /ice palace has melted/.test(f.text); }) || said > 0, "no news of it");
    /* the next freeze: again */
    I.freeze(); sim.step(w, 30); I.freeze();
    for (k = 0; k < 4000 && w.pSnowAbout(g) < w.P_ISNOW; k++) { var x = 100 + (k % 140), G = w.mGround(g, x); if (G > 10) { var j = (G - 1) * g.gw + x; if (g.m[j] === M.EMPTY) { w.sandPlace(g, j, M.SNOW); g.T[j] = -10; w.heatAccept(g, j); } } }
    /* (and whatever the village put up in the thirty thousand ticks of the thaw: a house and a field west of the frozen
       ground, with the wood the brush clearing brought in, and the air at the houses is then the air out there) */
    g.sites.filter(function (t) { return t.kind === "pyramid" || t.kind === "quarry" || t.id > s.id; }).forEach(function (t) { w.bRemove(g, g.sites.indexOf(t)); });
    for (k = 0; k < 200 && !sites(g, "icepalace").length; k++) { g.wPlanT = 0; g.wNo = {}; p.task = null; p.planCD = 0; p.hunger = 0; p.cold = 0; w.wPick(g, p, false); }
    check(sites(g, "icepalace").length === 1, "it was not planned again at the next freeze (" + w.pAirAtHouses(g).toFixed(1) + "°, " + w.pSnowAbout(g) + " snow, plan says " + w.pPlanIce(g, p) + ")");
    check(iceBuild(I, 6000) > 0, "it was not built again");
    check(g.got.iceagain, "no news of building it again");
  });
};
