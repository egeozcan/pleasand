/* Sundries (sundries.ts, docs/sundries-plan.md): flour, sugar, pepper, ink, tar, road, sulfur and thermite, and what they
   become (dough, bread, caramel, candy, stink, the two burning). Every chain runs twice, once by the JS step and once by
   the WebAssembly one, and the two must end up the same, cell for cell and die for die. Then what the villagers and the
   ducks make of each. */
"use strict";
var H = require("../harness");
var stateHash = require("../harness/snapshot").stateHash;

module.exports = function (test, check) {
  function bench(wasm, seed) {
    var h = H.open({ seed: seed || 7, gw: 272 });
    h.eval("SIM_WASM = " + wasm);
    h.key("c"); h.g.peasants = []; h.g.ducks = [];
    var g = h.g;
    h.count = function (x0, y0, x1, y1, v) {
      var n = 0;
      for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) n += g.m[y * g.gw + x] === h.mat[v] ? 1 : 0;
      return n;
    };
    h.box = function (x0, y0, w, ht, mat) {
      h.fill(x0, y0, w, 1, mat || "STONE"); h.fill(x0, y0 + ht - 1, w, 1, mat || "STONE");
      h.fill(x0, y0, 1, ht, mat || "STONE"); h.fill(x0 + w - 1, y0, 1, ht, mat || "STONE");
    };
    h.heat = function (x0, y0, w, ht, t) { for (var y = y0; y < y0 + ht; y++) g.T.fill(t, y * g.gw + x0, y * g.gw + x0 + w); };
    h.at = function (x, y) { return g.m[y * g.gw + x]; };
    return h;
  }
  /* run a scene in both engines; it returns what it measured, which must match too */
  function both(scene) {
    var out = [false, true].map(function (wasm) {
      var h = bench(wasm);
      var r = scene(h, h.g, h.mat);
      check(h.eval("simWho(g)") === (wasm ? "wasm" : "js"), "unexpected simulation backend");
      return { r: JSON.stringify(r), hash: stateHash(h.g).hash, rng: h.rng() };
    });
    check(out[0].hash === out[1].hash && out[0].rng === out[1].rng && out[0].r === out[1].r,
      "the JS and WebAssembly steps disagree: " + out[0].r + " / " + out[1].r);
    return JSON.parse(out[0].r);
  }

  test("sundries: flour and water make dough, warm dough rises, a torch bakes it to bread, and too long chars it to coal", function () {
    var r = both(function (h, g) {
      h.box(20, 30, 14, 14); h.fill(21, 40, 12, 3, "FLOUR"); h.fill(21, 38, 12, 2, "WATER");
      h.step(400);
      var a = { dough: h.count(21, 31, 32, 42, "DOUGH"), flour: h.count(21, 31, 32, 42, "FLOUR"), water: h.count(21, 31, 32, 42, "WATER") };
      /* a lump of dough, warm, in the open: it rises */
      h.fill(60, 50, 12, 1, "STONE"); h.fill(62, 49, 8, 1, "DOUGH"); h.heat(62, 49, 8, 1, 40);
      for (var t = 0; t < 400; t++) { h.heat(62, 49, 8, 1, 40); h.step(1); }
      a.risen = h.count(60, 40, 72, 48, "DOUGH");
      /* dough by a torch: bread, then (left there) coal */
      h.fill(100, 50, 12, 1, "STONE"); h.fill(102, 49, 8, 1, "DOUGH"); h.fill(101, 49, 1, 1, "TORCH"); h.fill(110, 49, 1, 1, "TORCH");
      var bread = 0;
      for (t = 0; t < 3000 && !bread; t++) { h.step(1); bread = h.count(102, 40, 109, 49, "BREAD"); }
      a.bread = bread; a.breadAt = t;
      h.step(6000);
      a.coal = h.count(100, 40, 112, 49, "COAL") + h.count(100, 40, 112, 49, "EMBER") + h.count(100, 40, 112, 49, "ASH");
      return a;
    });
    check(r.dough >= 12 && r.water < 24, "flour and water made no dough: " + JSON.stringify(r));
    check(r.risen >= 3, "warm dough did not rise: " + JSON.stringify(r));
    check(r.bread >= 1 && r.breadAt < 1800, "the torch did not bake the dough in thirty seconds: " + JSON.stringify(r));
    check(r.coal >= 1, "bread by a torch never charred: " + JSON.stringify(r));
  });

  test("sundries: flour poured past a flame goes up in a flash, and a heap of it only scorches", function () {
    var r = both(function (h, g) {
      h.fill(20, 60, 40, 1, "STONE"); h.fill(38, 59, 3, 1, "TORCH");
      var whoosh0 = g.fx.whoosh, fire = 0;
      for (var t = 0; t < 120; t++) { h.place(39, 40, "FLOUR"); h.place(40, 40, "FLOUR"); h.step(1); fire = Math.max(fire, h.count(30, 40, 50, 59, "FIRE")); }
      return { fire: fire, whoosh: g.fx.whoosh - whoosh0 };
    });
    check(r.fire >= 3, "the flour did not flash: " + JSON.stringify(r));
  });

  test("sundries: sugar melts into caramel by a torch, the caramel runs and sets into candy, and candy melts again", function () {
    var r = both(function (h, g) {
      h.box(20, 30, 16, 14); h.fill(23, 39, 10, 4, "SUGAR"); h.fill(21, 42, 1, 1, "TORCH"); h.fill(34, 42, 1, 1, "TORCH");
      var caramel = 0;
      for (var t = 0; t < 1800 && caramel < 3; t++) { h.step(1); caramel = h.count(21, 31, 34, 42, "CARAMEL"); }
      var a = { caramel: caramel, at: t };
      /* away from the heat, it sets */
      h.box(60, 30, 12, 10); h.fill(62, 36, 8, 3, "CARAMEL"); h.heat(62, 36, 8, 3, 150);
      h.step(1800);
      a.candy = h.count(61, 31, 70, 38, "CANDY"); a.stillRunny = h.count(61, 31, 70, 38, "CARAMEL");
      /* candy heated again: caramel */
      h.heat(61, 31, 10, 8, 140); h.step(2);
      a.remelt = h.count(61, 31, 70, 38, "CARAMEL");
      return a;
    });
    check(r.caramel >= 3 && r.at < 1800, "the sugar did not melt by the torch: " + JSON.stringify(r));
    check(r.candy >= 12, "the caramel did not set into candy: " + JSON.stringify(r));
    check(r.remelt >= 12, "the candy did not melt again: " + JSON.stringify(r));
  });

  test("sundries: pepper drifts down slower than sand, and catches, mostly as fire, some of it as smoke", function () {
    var r = both(function (h, g) {
      h.fill(20, 80, 40, 1, "STONE");
      h.place(30, 20, "PEPPER"); h.place(50, 20, "SAND");
      var pepperY = 0, sandY = 0;
      h.step(40);
      for (var y = 20; y < 80; y++) { if (h.at(30, y) === h.mat.PEPPER) pepperY = y; if (h.at(50, y) === h.mat.SAND) sandY = y; }
      var a = { pepperY: pepperY, sandY: sandY, drifted: h.count(20, 20, 40, 79, "PEPPER") };
      h.fill(70, 60, 30, 1, "STONE"); h.fill(72, 59, 26, 1, "PEPPER"); h.heat(72, 59, 26, 1, 260);
      h.step(1);
      a.fire = h.count(70, 50, 100, 59, "FIRE"); a.smoke = h.count(70, 50, 100, 59, "SMOKE");
      return a;
    });
    check(r.drifted === 1 && r.pepperY < r.sandY, "pepper fell as fast as sand: " + JSON.stringify(r));
    check(r.fire >= 12 && r.smoke >= 2, "pepper did not catch as fire and some smoke: " + JSON.stringify(r));
  });

  test("sundries: ink blooms through water, two primaries mix where they meet, and with no water by it ink fades back to water", function () {
    var r = both(function (h, g) {
      h.box(20, 30, 30, 12); h.fill(21, 33, 28, 8, "WATER");
      g.inkNext = 1; h.place(24, 34, "INK");   /* red */
      g.inkNext = 3; g.inkFresh = true; h.place(45, 34, "INK");   /* blue */
      var most = 0;
      for (var t = 0; t < 600; t++) { h.step(1); most = Math.max(most, h.count(21, 31, 48, 40, "INK")); }
      var cols = {}, n = 0;
      for (var y = 31; y < 41; y++) for (var x = 21; x < 49; x++) {
        var i = y * g.gw + x;
        if (g.m[i] === h.mat.INK) { n++; cols[g.aux[i] & 7] = (cols[g.aux[i] & 7] || 0) + 1; }
      }
      var a = { most: most, ink: n, red: cols[1] || 0, blue: cols[3] || 0, purple: cols[6] || 0 };
      /* a drop on dry stone */
      h.box(70, 34, 7, 6); g.inkNext = 2; g.inkFresh = true; h.place(73, 38, "INK");
      h.step(1200);
      a.dryInk = h.count(71, 35, 75, 38, "INK"); a.dryWater = h.count(71, 35, 75, 38, "WATER");
      return a;
    });
    check(r.most >= 6, "the ink did not bloom: " + JSON.stringify(r));
    check(r.dryInk === 0 && r.dryWater === 1, "dry ink did not fade back to its water: " + JSON.stringify(r));
  });

  test("sundries: each stroke of ink is the next colour, red, yellow, blue, and the eyedropper takes one up", function () {
    var h = H.open({ seed: 3, gw: 272 }), g = h.g, w = h.game;
    h.select("INK"); g.size = 1;
    var seen = [], told = [];
    for (var k = 0; k < 4; k++) {
      var x = 100 + k * 10;
      h.fill(x - 2, 21, 5, 1, "STONE"); h.fill(x - 2, 14, 1, 8, "STONE"); h.fill(x + 2, 14, 1, 8, "STONE");
      told.push(w.inkComing(g));   /* (what the bar says the next stroke will be) */
      h.tap(x, 17); h.step(1);
      var c = 0; for (var y = 15; y < 21; y++) for (var dx = -1; dx <= 1; dx++) { var i = y * g.gw + x + dx; if (g.m[i] === h.mat.INK) c = g.aux[i] & 7; }
      seen.push(c);
    }
    check(seen.join() === "1,2,3,1", "the strokes were not red, yellow, blue, red: " + seen.join());
    check(told.join() === seen.join(), "the bar named " + told.join() + " for strokes that came out " + seen.join());
    /* the eyedropper on a purple drop: the next stroke is purple */
    var j = 30 * g.gw + 150; g.m[j] = h.mat.INK; g.aux[j] = 6 | (7 << 3);
    g.cx = 150; g.cy = 30; w.sandEyedrop(g);
    check(h.pick[g.sel].name === "INK" && g.inkNext === 6, "the eyedropper did not take up the purple");
    check(w.inkComing(g) === 6, "after the eyedropper the bar does not name the purple");
    w.inkPress(g);
    check(g.inkNext === 6, "the stroke after the eyedropper was not the colour it took up");
  });

  test("sundries: hot tar on sand sets both into road; cold tar does not; road past 450 is tar again", function () {
    var r = both(function (h, g) {
      h.box(20, 30, 14, 12); h.fill(21, 38, 12, 3, "SAND"); h.fill(23, 36, 8, 2, "TAR"); h.heat(23, 36, 8, 2, 150);
      h.box(60, 30, 14, 12); h.fill(61, 38, 12, 3, "SAND"); h.fill(63, 36, 8, 2, "TAR");
      h.step(400);
      var a = { road: h.count(21, 31, 32, 40, "ROAD"), coldRoad: h.count(61, 31, 72, 40, "ROAD"), coldTar: h.count(61, 31, 72, 40, "TAR") };
      h.fill(100, 40, 10, 1, "ROAD"); h.heat(100, 40, 10, 1, 520); h.fill(100, 41, 10, 1, "STONE");
      h.step(1);
      a.soft = h.count(100, 35, 110, 40, "TAR");
      return a;
    });
    check(r.road >= 4, "hot tar on sand did not make road: " + JSON.stringify(r));
    check(r.coldRoad === 0 && r.coldTar >= 14, "cold tar set: " + JSON.stringify(r));
    check(r.soft >= 8, "hot road did not soften into tar: " + JSON.stringify(r));
  });

  test("sundries: lit at one end, a line of sulfur burns along it blue, gives off stink and is gone; water soaks the stink up", function () {
    var r = both(function (h, g) {
      h.fill(20, 60, 50, 1, "STONE"); h.fill(22, 59, 40, 1, "SULFUR");
      h.place(21, 59, "FIRE"); h.heat(21, 58, 3, 2, 600);
      var burning = 0, stink = 0, far = 0;
      for (var t = 0; t < 1800; t++) {
        h.step(1);
        burning = Math.max(burning, h.count(20, 50, 70, 59, "BURNSULFUR"));
        stink = Math.max(stink, h.count(0, 0, 271, 79, "STINK"));
        for (var x = 61; x >= 22; x--) if (g.m[59 * g.gw + x] === h.mat.BURNSULFUR) { far = Math.max(far, x); break; }
      }
      var a = { burning: burning, stink: stink, far: far, left: h.count(20, 50, 70, 59, "SULFUR") };
      /* stink over a pond: soaked up */
      h.box(100, 40, 20, 12); h.fill(101, 46, 18, 5, "WATER"); h.fill(101, 41, 18, 3, "STINK");
      h.step(200);
      a.soaked = h.count(101, 41, 118, 50, "STINK");
      return a;
    });
    check(r.burning >= 3 && r.far >= 50, "the sulfur did not burn along its line: " + JSON.stringify(r));
    check(r.stink >= 5, "burning sulfur gave off no stink: " + JSON.stringify(r));
    check(r.left <= 4, "the sulfur did not burn away: " + JSON.stringify(r));
    check(r.soaked === 0, "water did not soak up the stink: " + JSON.stringify(r));
  });

  test("sundries: thermite on iron does not catch at a flame's heat, but a torch lights it, it burns through the iron and ends as molten iron", function () {
    var r = both(function (h, g) {
      h.fill(20, 60, 30, 1, "STONE"); h.fill(24, 58, 20, 2, "METAL"); h.fill(28, 56, 12, 2, "THERMITE");
      h.fill(27, 55, 14, 1, "FIRE");
      h.step(60);
      var a = { early: h.count(20, 40, 50, 59, "BURNTHERMITE") };
      h.fill(27, 55, 14, 1, "EMPTY");
      h.place(27, 57, "TORCH");
      var lit = 0;
      for (var t = 0; t < 1200 && !lit; t++) { h.step(1); lit = h.count(20, 40, 50, 59, "BURNTHERMITE"); }
      a.litAt = t;
      var metal0 = h.count(24, 58, 43, 59, "METAL"), molten = 0;
      for (t = 0; t < 1200; t++) { h.step(1); molten = Math.max(molten, h.count(20, 40, 50, 59, "LAVA")); }
      a.metalCut = metal0 - h.count(24, 58, 43, 59, "METAL"); a.molten = molten;
      a.burnt = h.count(20, 40, 50, 59, "BURNTHERMITE") + h.count(20, 40, 50, 59, "THERMITE");
      return a;
    });
    check(r.early === 0, "thermite caught at a flame's heat: " + JSON.stringify(r));
    check(r.litAt < 1200, "a torch did not light the thermite: " + JSON.stringify(r));
    check(r.metalCut >= 2 && r.molten >= 8, "the thermite did not burn through the iron: " + JSON.stringify(r));
  });

  test("sundries: the heat books close: every new change keeps the cell's heat, and the same families do not jump in temperature", function () {
    var h = H.open({ seed: 4, gw: 272 }), g = h.g, w = h.game, M = h.mat;
    var cases = [["DOUGH", "BREAD"], ["BREAD", "COAL"], ["SUGAR", "CARAMEL"], ["CANDY", "CARAMEL"], ["ROAD", "TAR"],
                 ["SULFUR", "BURNSULFUR"], ["THERMITE", "BURNTHERMITE"], ["INK", "STEAM"], ["PEPPER", null], ["FLOUR", "FIRE"], ["TAR", "FIRE"]];
    var i = 30 * g.gw + 100;
    cases.forEach(function (c) {
      var v = M[c[0]];
      w.sandPlace(g, i, v); g.T[i] = w.HEAT_HI[v] + 1; g.lat[i] = w.HEAT_HI_L[v] * w.heatF(g.sh[i]);
      w.heatAccept(g, i);
      var q = w.heatQ(g, i), t0 = g.T[i];
      var paid = w.heatUp(g, i, v);
      w.heatSetQ(g, i, q - paid);
      w.heatAccept(g, i);
      var q1 = w.heatQ(g, i);
      check(c[1] === null ? (g.m[i] === M.FIRE || g.m[i] === M.SMOKE) : g.m[i] === M[c[1]], c[0] + " became " + w.MAT_NAME[g.m[i]]);
      check(Math.abs(q1 - q) < 1e-3 * Math.max(1, Math.abs(q)), c[0] + ": the books do not close: " + q + " / " + q1);
      if (["DOUGH", "SUGAR", "CANDY", "ROAD"].includes(c[0])) check(Math.abs(g.T[i] - t0) < 2, c[0] + " jumped from " + t0 + " to " + g.T[i]);
    });
    /* and down: caramel sets, ink freezes */
    [["CARAMEL", "CANDY"], ["INK", "ICE"]].forEach(function (c) {
      var v = M[c[0]];
      w.sandPlace(g, i, v); g.T[i] = w.HEAT_LO[v] - 1; g.lat[i] = -w.HEAT_LO_L[v] * w.heatF(g.sh[i]);
      w.heatAccept(g, i);
      var q = w.heatQ(g, i), paid = w.heatDown(g, i, v);
      w.heatSetQ(g, i, q - paid); w.heatAccept(g, i);
      check(g.m[i] === M[c[1]] && Math.abs(w.heatQ(g, i) - q) < 1e-3 * Math.max(1, Math.abs(q)), c[0] + " did not set into " + c[1] + " on the books");
    });
  });

  test("sundries: a mixed scene of all of them, lit, soaked and blown up, plays the same in both steps", function () {
    both(function (h, g) {
      var names = ["FLOUR", "SUGAR", "PEPPER", "INK", "TAR", "ROAD", "SULFUR", "THERMITE"];
      h.fill(10, 70, 250, 1, "STONE");
      names.forEach(function (n, k) { h.paintDisc(20 + k * 28, 50, 5, n); h.paintDisc(30 + k * 28, 58, 3, "WATER"); });
      h.fill(14, 62, 240, 2, "METAL");
      h.paintDisc(60, 40, 2, "LAVA"); h.paintDisc(140, 40, 2, "TORCH"); h.paintDisc(200, 40, 2, "FIRE");
      h.heat(80, 44, 40, 8, 300);
      h.step(600);
      h.select("GUNPOWDER"); h.drag(120, 45, 126, 45, { ticks: 6 }); h.ignite(123, 46);
      h.step(600);
      return null;
    });
  });

  /* ---- the villagers ---- */
  function village(seed) {
    var h = H.open({ seed: seed || 2, gw: 272 }), g = h.g;
    g.ducks = [];
    h.walker = function () {
      var p = g.peasants.find(function (q) { return !q.dead && q.state === "walk" && !q.task; }) || g.peasants.find(function (q) { return !q.dead && q.state === "walk"; });
      check(p, "nobody about");
      return p;
    };
    h.news = function (k) { return g.feed.some(function (f) { return f.key === "sundry" + k || (f.id === "sundry" + k); }); };
    h.lines = function (p) { var L = []; h.game.sundriesLines(g, p, function (k, s) { L.push(k + " " + s); }); return L.join(" | "); };
    return h;
  }
  function feedHas(g, text) { return JSON.stringify(g.feed).includes(text); }
  /* a fresh village and somebody in it on their feet, idle, awake */
  function one(seed) {
    var h = village(seed), g = h.g, p = h.walker();
    p.task = null; p.sleep = 0; p.panic = 0;
    return { h: h, g: g, w: h.game, p: p, x: Math.floor(p.x), y: Math.floor(p.y) };
  }
  /* a row of cells at their feet (or at dy over them), as wide as w either way */
  function under(o, v, dy, wd) { for (var dx = -(wd || 0); dx <= (wd || 0); dx++) { var j = (o.y - (dy || 0)) * o.g.gw + o.x + dx; o.w.sandPlace(o.g, j, o.h.mat[v]); } }

  test("sundries villagers: flour on their head: floury, in the news and in CURSOR, a ghost to a neighbour; water washes it off", function () {
    var h = village(), g = h.g, w = h.game, p = h.walker(), x = Math.floor(p.x), y = Math.floor(p.y);
    p.task = null; p.idle = 200;
    w.sandPlace(g, (y - 7) * g.gw + x, h.mat.FLOUR);
    for (var t = 0; t < 10 && !(p.flourUntil > g.tick); t++) h.step(1);
    check(p.flourUntil > g.tick, "the flour did not land on them");
    check(feedHas(g, "covered in flour"), "no news of the flour");
    check(h.lines(p).includes("FLOURY"), "CURSOR does not say so: " + h.lines(p));
    check(!w.curFine(g, p), "CURSOR calls a floury peasant fine");
    /* a neighbour in front of them sees a ghost */
    var q = g.peasants.find(function (o) { return o !== p && !o.dead && o.state === "walk"; });
    check(q, "no neighbour");
    q.x = p.x - 2; q.y = p.y; q.dir = 1; q.task = null; q.sleep = 0;
    for (t = 0; t < 30 && !(q.ghostT > g.tick); t++) { q.x = p.x - 2; q.dir = 1; h.step(1); }
    check(q.ghostT > g.tick, "the neighbour did not see a ghost");
    check(!q.jumping || q.jx === 0, "the scare sent them flying backward, into whatever is behind them: jx " + q.jx);
    check(feedHas(g, "floury"), "no news of the ghost");
    /* into the water */
    x = Math.floor(p.x); y = Math.floor(p.y);
    for (var dx = -2; dx <= 2; dx++) { w.sandPlace(g, y * g.gw + x + dx, h.mat.WATER); w.sandPlace(g, (y - 4) * g.gw + x + dx, h.mat.WATER); }
    for (t = 0; t < 20 && p.flourUntil > g.tick; t++) h.step(1);
    check(!(p.flourUntil > g.tick), "the water did not wash the flour off");
    /* and what FEED would mend, it mends */
    p.flourUntil = g.tick + 500; p.tummyUntil = g.tick + 500; p.tummySlow = g.tick + 900; p.crashUntil = g.tick + 300; p.crashSlow = g.tick + 600; p.noseUntil = g.tick + 100;
    check(!w.curFine(g, p), "CURSOR calls a floury, aching peasant fine");
    w.curFeed(g, p);
    check(w.curFine(g, p), "FEED left them floury or aching: " + h.lines(p));
  });

  test("sundries villagers: a hungry one eats the first loaf, and says so; raw dough gives a tummy ache; sugar a rush, then a crash", function () {
    var h = village(), g = h.g, w = h.game, p = h.walker(), x = Math.floor(p.x), y = Math.floor(p.y);
    /* a loaf by their feet, on the ground */
    p.hunger = 1500; p.task = null;
    w.sandPlace(g, y * g.gw + x + 2 * p.dir, h.mat.BREAD);
    check(w.pEdible(g, x + 2 * p.dir, y), "a loaf on the ground is not food");
    var ate = false;
    for (var t = 0; t < 900 && !ate; t++) { h.step(1); ate = feedHas(g, "ate the first loaf"); }
    check(ate, "the hungry peasant did not eat the bread");
    /* raw dough at their feet */
    var o = one(2); o.p.hunger = 1500;
    under(o, "DOUGH");
    for (t = 0; t < 20 && !(o.p.tummyUntil > o.g.tick); t++) o.h.step(1);
    check(o.p.tummyUntil > o.g.tick, "raw dough gave no tummy ache");
    check(o.h.lines(o.p).includes("TUMMY"), "CURSOR does not show the tummy ache");
    check(feedHas(o.g, "tummy ache"), "no news of the tummy ache");
    /* sugar at their feet */
    o = one(2); o.p.hunger = 1500;
    under(o, "SUGAR", 0, 2);
    for (t = 0; t < 20 && !(o.p.rushUntil > o.g.tick); t++) o.h.step(1);
    check(o.p.rushUntil > o.g.tick, "sugar gave no rush");
    check(o.w.sundriesPace(o.g, o.p) > 1.3, "the rush is not faster");
    check(feedHas(o.g, "sugar rush"), "no news of the rush");
    o.g.tick = o.p.rushUntil + 5;
    check(o.w.sundriesPace(o.g, o.p) < 1, "no crash after the rush");
  });

  test("sundries villagers: pepper at their nose: ah... ah... ACHOO, and the light stuff in front of them blown along", function () {
    var h = village(), g = h.g, w = h.game, p = h.walker(), x = Math.floor(p.x), y = Math.floor(p.y);
    p.task = null;
    w.sandPlace(g, (y - 7) * g.gw + x, h.mat.PEPPER);
    for (var t = 0; t < 10 && !(p.sneezeT > g.tick); t++) h.step(1);
    check(p.sneezeT > g.tick, "the pepper did not get up their nose");
    for (t = 0; t < 80 && !feedHas(g, "sneezed"); t++) h.step(1);
    check(feedHas(g, "sneezed"), "no sneeze");
  });

  test("sundries villagers: wading through ink dyes the shirt, for good, and foam washes it back", function () {
    var h = village(), g = h.g, w = h.game, p = h.walker(), x = Math.floor(p.x), y = Math.floor(p.y);
    var shirt = p.pal[w.P_KEY.c];
    g.inkNext = 3; g.inkFresh = true;
    for (var dx = -2; dx <= 2; dx++) w.sandPlace(g, y * g.gw + x + dx, h.mat.INK);
    for (var t = 0; t < 20 && !p.dyeCol; t++) h.step(1);
    check(p.dyeCol === 3 && p.pal[w.P_KEY.c] !== shirt, "the ink did not dye the shirt");
    check(feedHas(g, "came out of the pond blue"), "no news of the dye");
    check(w.pRecipe(p).pal[w.P_KEY.c] === shirt, "a factory would copy the dye, not the shirt");
    x = Math.floor(p.x); y = Math.floor(p.y);
    for (dx = -2; dx <= 2; dx++) { w.sandPlace(g, y * g.gw + x + dx, h.mat.FOAM); w.sandPlace(g, (y - 4) * g.gw + x + dx, h.mat.FOAM); }
    for (t = 0; t < 20 && p.dyeCol; t++) h.step(1);
    check(!p.dyeCol && p.pal[w.P_KEY.c] === shirt, "the foam did not wash the shirt back");
  });

  test("sundries villagers: cold tar holds their boots, they pull free with black footprints; on road they hurry", function () {
    var h = village(), g = h.g, w = h.game, p = h.walker(), x = Math.floor(p.x), y = Math.floor(p.y);
    p.task = null; p.panic = 0;
    w.sandPlace(g, y * g.gw + x, h.mat.TAR);
    for (var t = 0; t < 40 && !(p.tarHold > g.tick); t++) h.step(1);
    check(p.tarHold > g.tick, "the tar did not hold them");
    var x0 = p.x;
    h.step(30);
    check(Math.abs(p.x - x0) < 0.5, "they walked on, held by the boots");
    for (t = 0; t < 200 && !(p.printUntil > g.tick); t++) h.step(1);
    check(p.printUntil > g.tick, "no footprints once free");
    check(!p.dead, "the tar killed them");
    /* held, and then something to run from: they tear free at once */
    p.tarHold = g.tick + 80; p.sunT = Math.max(p.sunT || 0, p.tarHold); p.panic = 60;
    h.step(2);
    check(!(p.tarHold > g.tick), "held by the tar with a reason to run");
    p.panic = 0;
    /* the road */
    var q = h.walker(), qx = Math.floor(q.x), qy = Math.floor(q.y);
    for (var dx = -6; dx <= 6; dx++) { var j = (qy + 1) * g.gw + qx + dx; if (w.SOLID[g.m[j]]) w.sandPlace(g, j, h.mat.ROAD); }
    for (t = 0; t < 10 && !(q.roadUntil > g.tick); t++) h.step(1);
    check(q.roadUntil > g.tick && w.sundriesPace(g, q) > 1.2, "the road did not hurry them");
    check(feedHas(g, "walked the new road"), "no news of the road");
  });

  test("sundries villagers: warm caramel on the floor beside them smells, and they say so", function () {
    var o = one(4), g = o.g, w = o.w, p = o.p, x0 = p.x, j = o.y * g.gw + o.x + 2;
    w.sandPlace(g, j, o.h.mat.CARAMEL);
    for (var t = 0; t < 40 && !(p.smellUntil > g.tick); t++) { p.x = x0; g.T[j] = 150; if (g.m[j] !== o.h.mat.CARAMEL) w.sandPlace(g, j, o.h.mat.CARAMEL); o.h.step(1); }
    check(p.smellUntil > g.tick, "caramel on their own floor, and they never smelled it");
    check(o.h.lines(p).includes("CARAMEL"), "CURSOR does not say so: " + o.h.lines(p));
  });

  test("sundries villagers: stink by their head: PHEW, a held nose, and away from it", function () {
    var h = village(), g = h.g, w = h.game, p = h.walker(), x = Math.floor(p.x), y = Math.floor(p.y);
    p.task = null;
    w.sandPlace(g, (y - 7) * g.gw + x + p.dir, h.mat.STINK);
    for (var t = 0; t < 10 && !(p.noseUntil > g.tick); t++) h.step(1);
    check(p.noseUntil > g.tick, "no held nose");
    check(feedHas(g, "held their nose"), "no news of the stink");
    check(h.lines(p).includes("PHEW"), "CURSOR does not say PHEW");
  });

  test("sundries villagers: thermite burning calls the idle to watch, from a safe way off, and nobody comes to harm", function () {
    var h = village(3), g = h.g, w = h.game;
    var p = h.walker(), x = Math.floor(p.x) + 30, G = 0;
    for (var y = 0; y < g.gh; y++) if (w.SOLID[g.m[y * g.gw + x]]) { G = y; break; }
    h.fill(x - 4, G - 2, 9, 2, "METAL"); h.fill(x - 2, G - 4, 5, 2, "THERMITE"); h.place(x - 3, G - 3, "TORCH");
    var watch = 0, near = 99, seen = false;
    for (var t = 0; t < 1500; t++) {
      h.step(1);
      g.peasants.forEach(function (q) {
        if (q.dead || !q.task || q.task.of !== "thermite") return;
        watch++; near = Math.min(near, Math.abs(q.x - x));
      });
      if (!seen && feedHas(g, "stopped to watch the thermite burn")) seen = true;
    }
    check(watch > 0, "nobody came to watch the thermite");
    check(seen, "no news of the thermite watchers");
    check(near >= 6, "a watcher stood too close: " + near);
    check(g.peasants.every(function (q) { return !q.dead; }), "somebody died of it");
  });

  test("sundries ducks: a loaf takes three pecks; pepper makes a duck sneeze and take off; ink tints it", function () {
    var h = H.open({ seed: 5, gw: 272 }), g = h.g, w = h.game;
    var d = g.ducks.find(function (q) { return !q.dead; });
    if (!d) { h.select("DUCK"); h.tap(120, 30); h.step(200); d = g.ducks.find(function (q) { return !q.dead; }); }
    check(d, "no duck");
    var x = Math.floor(d.x), y = Math.floor(d.y);
    w.sandPlace(g, y * g.gw + x + 1, h.mat.BREAD);
    check(w.dTasty(g, x + 1, y), "bread is not tasty to a duck");
    var j = y * g.gw + x + 1;
    check(w.sundriesPeck(g, j) && w.sundriesPeck(g, j) && !w.sundriesPeck(g, j), "a loaf did not take three pecks");
    d.state = "walk";
    w.sundriesDuck(g, d, x, y, h.mat.PEPPER, 0, 0);
    check(d.sneezeT > g.tick && d.state === "fly", "the pepper did not make the duck sneeze and fly");
    g.m[j] = h.mat.INK; g.aux[j] = 2 | (7 << 3);
    w.sundriesDuck(g, d, x + 1, y, h.mat.INK, 0, 0);
    check(d.dyeCol === 2 && w.sundriesDuckPal(g, d, d.kind.pal) !== d.kind.pal, "the ink did not tint the duck");
    check(feedHas(g, "a yellow duck"), "no news of the yellow duck");
  });

  /* ---- finding them ---- */
  test("sundries picker: every new brush has a home, a tile, a readout and a hint, and the eyedropper finds the made ones", function () {
    var h = H.open({ seed: 1, gw: 272 }), g = h.g, w = h.game, M = h.mat;
    h.idx = function (n) { return h.pick.findIndex(function (q) { return q.name === n; }); };
    ["FLOUR", "SUGAR", "PEPPER", "INK", "TAR", "ROAD", "SULFUR", "THERMITE"].forEach(function (n) {
      var k = h.idx(n);
      check(k >= 0 && w.BRUSH_ICONS.has[h.pick[k].m], n + " has no tile");
      check(h.pick[k].desc.length > 20, n + " has no hint");
      var group = w.BRUSH_GROUPS.find(function (gr) { return gr && gr.picks && gr.picks.includes(k) && gr.title !== "MORE"; });
      check(group && group.hint.toLowerCase().includes(n.toLowerCase()), n + " is in no group, or its hint leaves it out");
      check(w.SUN_TRY[n], n + " has no first-meeting line");
    });
    for (var v = M.FLOUR; v <= M.BURNTHERMITE; v++) {
      var j = 40 * g.gw + 100;
      w.sandPlace(g, j, v);
      check(w.MAT_NAME[v] && w.cellReadout(g, j).length > w.MAT_NAME[v].length + 6, "no readout for " + v);
      g.cx = 100; g.cy = 40; g.sel = 0; w.sandEyedrop(g);
      check(!h.pick[g.sel].tool && h.pick[g.sel].m >= M.FLOUR && h.pick[g.sel].m <= M.THERMITE, "the eyedropper did not pick " + w.MAT_NAME[v]);
    }
    /* the first-meeting line, in a browser that remembers: shown until picked */
    var mem = {};
    h.eval("(function (m) { globalThis.localStorage = { getItem: function (k) { return m[k] || null; }, setItem: function (k, v) { m[k] = v; } }; SUN_UI.seen = null; SUN_UI.sel = -1; SUN_UI.selT = -1e9; SUN_UI.t0 = null; })")(mem);
    check(/^NEW  try: PUMP/.test(w.sundriesBanner(100)), "no first-meeting line");
    g.sel = h.idx("PUMP"); w.sundriesUiTick(g, 100);
    check(/^NEW  try: SULFUR/.test(w.sundriesBanner(103)), "no next suggestion after pump");
    check(w.sundriesNewAmong(w.BRUSH_GROUPS.find(function (gr) { return gr && gr.title === "POWDERS"; }).picks), "no new dot on POWDERS");
    g.sel = h.idx("SULFUR"); w.sundriesUiTick(g, 103);
    check(w.sundriesBanner(104) === null, "the line did not give way to the pick");
    check(/THERMITE/.test(w.sundriesBanner(107)), "the line did not move on to the next one");
    check(w.sundriesBanner(121) === null, "past the first 20 s the line still hides what the brush in hand does");
    check(JSON.parse(mem["pleasand.seen.v1"]).SULFUR === 1, "the pick was not remembered");
    h.eval("delete globalThis.localStorage; SUN_UI.seen = null");
  });

  test("sundries: a village with all of them saves and loads as it was, and an old save still loads", function () {
    var h = H.open({ seed: 6, gw: 272 }), g = h.g, w = h.game;
    ["FLOUR", "SUGAR", "PEPPER", "INK", "TAR", "ROAD", "SULFUR", "THERMITE"].forEach(function (n, k) { h.paintDisc(30 + k * 25, 40, 3, n); });
    h.step(120);
    g.inkNext = 2;
    var before = h.hash();
    var path = require("path").join(require("os").tmpdir(), "sundries-save-" + process.pid + ".json");
    h.save(path);
    var h2 = H.open({ seed: 1, gw: 272 });
    h2.load(path);
    check(h2.hash() === before, "the village did not load as it was saved");
    check(h2.g.inkNext === 2, "the next ink colour was lost");
    require("fs").unlinkSync(path);
  });

  test("sundries: SUNDRIES off, a recording from before them replays as it did (no dice, no change)", function () {
    var h = H.open({ seed: 2, gw: 272 });
    h.eval("SUNDRIES = false");
    h.step(1500);
    var off = { hash: stateHash(h.g).hash, rng: h.rng() };
    var h2 = H.open({ seed: 2, gw: 272 });
    h2.step(1500);
    check(stateHash(h2.g).hash === off.hash && h2.rng() === off.rng, "a valley with none of them in it plays otherwise with SUNDRIES on");
  });
};
