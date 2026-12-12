/* Honey rain (docs/fluids-plan.md). Use the sand clock for closed tanks so
   evaporation, workers and plants cannot quietly change the counts. */
"use strict";
var H = require("../harness");
var stateHash = require("../harness/snapshot").stateHash;

module.exports = function (test, check) {
  function tank(wasm, seed) {
    var h = H.open({ seed: seed || 7, gw: 272 });
    h.eval("SIM_WASM = " + wasm);
    h.key("c"); h.g.peasants = []; h.g.ducks = [];
    h.sand = function (n) {
      for (var t = 0; t < n; t++) h.game.sandStep(h.g);
      check(h.eval("simWho(g)") === (wasm ? "wasm" : "js"), "unexpected simulation backend");
    };
    return h;
  }

  test("wasm: warm honey runs, cold honey heaps up and fizz settles between oil and water", function () {
    var a = tank(false), b = tank(true);
    for (var h of [a, b]) {
      var g = h.g, M = h.mat;
      function shaft(x, order) {
        h.fill(x - 1, 55, 3, 7, "INERT");
        order.forEach((v, y) => h.place(x, y + 56, v));
      }
      shaft(100, ["HONEY", "OIL", "WATER", "SALTWATER", "HONEY"]);
      shaft(111, ["WATER", "FIZZ", "OIL", "FIZZ", "OIL"]);
      for (var [x, temp] of [[61, 1], [190, 68]]) {
        h.fill(x - 45, 80, 90, 1, "INERT");
        h.fill(x - 2, 70, 5, 10, "HONEY");
        for (var y = 70; y < 80; y++) g.T.fill(temp, y * g.gw + x - 2, y * g.gw + x + 3);
      }
      h.sand(40);
      var col = x => [56, 57, 58, 59, 60].map(y => g.m[y * g.gw + x]);
      check(col(100).join() === [M.OIL, M.WATER, M.SALTWATER, M.HONEY, M.HONEY].join(), "honey did not sink");
      check(col(111).join() === [M.OIL, M.OIL, M.FIZZ, M.FIZZ, M.WATER].join(), "fizz did not float between oil and water");
      var footing = x => g.m.slice(79 * g.gw + x - 45, 79 * g.gw + x + 45).filter(c => c === M.HONEY).length;
      check(footing(190) > 2 * footing(61), "warm and cold pours look too similar");
    }
    check(stateHash(a.g).hash === stateHash(b.g).hash && a.rng() === b.rng(), "different pours or dice");
  });

  test("wasm: fizz freezes, boils and goes flat without losing partial latent heat, and hot honey burns", function () {
    for (var h of [tank(false), tank(true)]) {
      var g = h.g, w = h.game, M = h.mat, i = 65 * g.gw + 80;
      h.fill(79, 64, 9, 3, "INERT");
      for (var dx of [0, 2, 4]) h.place(80 + dx, 65, "FIZZ");
      h.place(86, 65, "HONEY");
      g.T[i] = -250; g.T[i + 2] = 550; g.T[i + 6] = 210;
      g.T[i + 4] = 0; g.lat[i + 4] = -330; g.aux[i + 4] = 1;
      var q = w.heatQ(g, i + 4), shade = g.sh[i + 4];
      h.sand(1);
      check(g.m[i] === M.ICE && g.m[i + 2] === M.STEAM && g.m[i + 6] === M.FIRE, "wrong phase change");
      check(g.m[i + 4] === M.WATER && !g.aux[i + 4] && g.lat[i + 4] === -330 &&
        g.sh[i + 4] === shade && w.heatQ(g, i + 4) === q, "the last bubble changed the water's heat or shade");
    }
  });

  test("wasm: salt and brine trigger fizz whichever drop moves first, even halfway through a fast fall", function () {
    for (var h of [tank(false), tank(true)]) {
      var g = h.g, M = h.mat;
      g.parity = 0;
      h.fill(55, 80, 24, 1, "STONE");
      for (var x of [58, 61, 64]) h.place(x, 79, "STONE");
      h.place(59, 79, "SALTWATER"); h.place(60, 79, "FIZZ");
      h.place(62, 79, "FIZZ"); h.place(63, 79, "SALTWATER");
      h.fill(69, 76, 3, 4, "INERT"); h.place(70, 79, "FIZZ");
      h.place(70, 78, "EMPTY"); h.place(70, 77, "EMPTY"); h.place(70, 76, "SALT");
      g.vy[76 * g.gw + 70] = 12;
      h.sand(1);
      check([60, 62, 70].every(x => g.m[79 * g.gw + x] === M.FIZZ && g.aux[79 * g.gw + x] > 0),
        "salt or brine traded places with still fizz");
      h.sand(50);
      check(!g.m.includes(M.FIZZ), "a pair kept trading places");
    }
  });

  test("wasm: a ripple turns the corner under glass, cannot cross a partition and exhausts itself in a sealed jar", function () {
    for (var h of [tank(false), tank(true)]) {
      var g = h.g, M = h.mat, i = 50 * g.gw + 1;
      h.fill(0, 49, 18, 8, "GLASS");
      h.fill(1, 50, 10, 1, "FIZZ"); h.fill(10, 51, 1, 5, "FIZZ");
      h.fill(12, 50, 5, 6, "FIZZ");
      h.place(0, 50, "SALTWATER");
      h.sand(2);
      check(g.aux[i] > h.game.FIZZ_RISE && !g.aux[i + 1], "the ripple skipped its delay");
      h.sand(42);
      check(g.aux[i + 9 + 5 * g.gw] > 0 && g.fx.pop > 0, "the ripple never turned the corner");
      h.sand(65);
      check(g.m.filter(c => c === M.WATER).length === 15 && g.m.filter(c => c === M.FIZZ).length === 30,
        "an extra drop, lost charge or a leak through the glass");
      check(!g.aux.some((v, j) => v && g.m[j] === M.FIZZ), "a sealed jar kept bubbling");
    }
  });

  test("wasm: one honey drop rides over a divider to set off another pool only with a short shelf", function () {
    var a = tank(false), b = tank(true);
    for (var h of [a, b]) {
      var g = h.g, M = h.mat;
      /* Four pairs of troughs, one to four deep. In each pair only the second has a roof. */
      for (var n = 0; n < 8; n++) {
        var x = 20 + n * 24, depth = 1 + (n >> 1);
        h.fill(x, 70, 17, 1, "INERT"); h.fill(x, 46, 1, 24, "INERT");
        h.fill(x + 6, 62, 1, 8, "INERT"); h.fill(x + 16, 60, 1, 10, "INERT");
        if (n & 1) h.fill(x + 1, 55, 7, 1, "INERT");
        h.fill(x + 1, 70 - depth, 5, depth, "FIZZ"); h.fill(x + 7, 69, 9, 1, "FIZZ");
        h.place(x + 2, 59, "HONEY");
      }
      h.sand(20);
      check(g.m.filter((v, i) => v === M.HONEY && g.aux[i] > 0).length === 8, "a drop missed the lift");
      h.sand(28);
      check(g.m.filter((v, i) => v === M.HONEY && g.aux[i] > 0 && g.aux[i] <= h.game.FIZZ_PAUSE).length === 8,
        "the spray did not pause");
      h.sand(49);
      for (var n = 0; n < 8; n++) {
        var x = 20 + n * 24, right = false, lifted = false;
        for (var i = g.m.indexOf(M.HONEY); i >= 0; i = g.m.indexOf(M.HONEY, i + 1)) {
          if (i % g.gw > x + 6 && i % g.gw < x + 16) { right = true; lifted = g.aux[i] > 0; }
        }
        check(n & 1 ? right && lifted : !right, "wrong side of the divider or no second lift in trough " + n);
      }
      check(g.m.filter(c => c === M.WATER || c === M.FIZZ).length === 172 && g.m.filter(c => c === M.HONEY).length === 8,
        "a lift lost or duplicated a drop");
    }
    check(stateHash(a.g).hash === stateHash(b.g).hash && a.rng() === b.rng(), "the two relays diverged");
  });

  test("fluids: a peasant gritting ice sets off a shower, and a bucket can use it across the lip", function () {
    var h = tank(true, 2), g = h.g, w = h.game, M = h.mat;
    h.fill(36, 80, 54, 4, "STONE"); h.fill(60, 80, 4, 1, "ICE");
    h.fill(64, 80, 6, 2, "FIZZ"); h.fill(71, 80, 7, 2, "EMPTY"); h.fill(62, 67, 10, 1, "GLASS");
    check(w.iScoopAt(g, 70, 79, true) < 0 && !w.iDrinkable(M.HONEY, false), "a bucket took sweet water");
    var p = w.peasantSpawn(g, 58.5, 79, true);
    p.dir = 1; p.hunger = 0; p.salt = 3; g.know.salt = p.name;
    g.lslip.push({ x: 63, y: 80, t: g.tick });
    check(w.lGoGrit(g, p), "the worker did not see the slippery spot");
    h.step(40);
    check(p.salt < 3 && g.got.grit && g.aux.some((v, i) => v && g.m[i] === M.FIZZ), "the gritting missed the pool");
    h.step(150);
    var j = w.iScoopAt(g, 78, 79, true);
    check(j >= 0 && j % g.gw >= 71 && g.m[j] === M.WATER, "no fresh water collected across the lip");
  });

  test("fluids: a hard landing cannot recharge rising fizz, and unspent fizz survives a throw", function () {
    for (var active of [true, false]) {
      var h = tank(true), w = h.game, g = h.g, M = h.mat, j = 40 * g.gw + 60;
      h.fill(0, 90, 272, 2, "STONE"); h.place(60, 40, "FIZZ");
      if (active) { w.sandPrimeFizz(g, j); h.sand(5); j = g.m.indexOf(M.FIZZ); }
      h.select("HAND"); g.size = 1; h.mouse(59.5, Math.floor(j / g.gw) - 0.5); h.down(0);
      check(g.hand.held, "missed the drop");
      h.flick(0, 0); h.up(); h.step(150);
      check(g.m.filter(v => v === (active ? M.WATER : M.FIZZ)).length === 1, "wrong liquid after a crash");
      h.place(60, 40, "FIZZ"); j = 40 * g.gw + 60;
      if (active) w.sandPrimeFizz(g, j);
      check(w.sandFling(g, j, 0, 1), "the drop didn't fly");
      h.step(150);
      check(g.m.filter(v => v === (active ? M.WATER : M.FIZZ)).length === 2, "wrong liquid after a fling");
    }
  });

  test("fluids: cloners pour both liquids and drains swallow them, even during a lift", function () {
    var h = tank(true), w = h.game, g = h.g;
    for (var mat of ["HONEY", "FIZZ"]) {
      var x = mat === "FIZZ" ? 110 : 70, j = 60 * g.gw + x;
      h.fill(x - 1, 59, 3, 4, "INERT");
      h.place(x, 60, "CLONER"); h.place(x, 61, mat);
      h.sand(1);
      check(g.aux[j] === h.mat[mat], "the cloner did not learn " + mat);
      h.place(x, 61, "EMPTY"); h.sand(120);
      check(g.m[j + g.gw] === h.mat[mat] && !g.aux[j + g.gw], "the cloner did not reproduce a fresh drop");
      h.place(x, 60, "DRAIN"); g.aux[j + g.gw] = w.FIZZ_RISE;
      h.sand(24);
      check(!g.m[j + g.gw] && !g.aux[j + g.gw] && g.T[j + g.gw] === w.AMBIENT, "a drain failed to take " + mat);
    }
  });
};
