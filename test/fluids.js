/* =====================================================================
   PLEASAND  --  test/fluids.js

   fluids sorting themselves out by weight (world.ts sandFlows,
   sandGasUp, sandGasAside): water poured into a tank of oil lies flat
   under it, not in a heap or in spikes standing up in it, and steam let
   in under firedamp comes up through it to the top. in a tank of inert
   in the sky, played by the JS step and the WebAssembly one both.
   required by test/run.js
   ===================================================================== */
"use strict";
var H = require("../harness");

module.exports = function (test, check) {
  /* a tank of inert, W wide and D deep inside, high in the sky: (x0, y0) its inside's top left */
  var x0 = 61, y0 = 2, W = 38, D = 35;
  function tank(wasm) {
    /* Keep the original seeded village and the random draws that settle this tank. */
    var h = H.open({ seed: 1, gw: 272, leafRoofs: true });
    h.eval("SIM_WASM = " + (wasm ? "true" : "false"));
    h.fill(x0 - 1, y0, W + 2, D + 1, "INERT"); h.fill(x0, y0, W, D, "EMPTY");
    return h;
  }
  function cells(h, v) {
    var g = h.g, out = [], x, y;
    for (y = y0; y < y0 + D; y++) for (x = x0; x < x0 + W; x++) if (g.m[y * g.gw + x] === v) out.push(y);
    return out;
  }

  [false, true].forEach(function (wasm) {
    var by = wasm ? "WebAssembly" : "JS";
    test("rain drain: a grate passes a drop intact, backs up when full, and keeps solids and oil out (" + by + ")", function () {
      var h = tank(wasm), g = h.g, M = h.mat, x = 70, y = 16, j = y * g.gw + x;
      h.fill(x - 1, y - 2, 3, 5, "INERT");
      h.place(x, y, "GRATE"); h.place(x, y + 1, "EMPTY"); h.place(x, y - 1, "WATER");
      var shade = g.sh[j - g.gw];
      g.T[j - g.gw] = 38;
      h.eval("sandStep(g)");
      check(g.m[j] === M.GRATE && g.m[j + g.gw] === M.WATER && g.m[j - g.gw] === M.EMPTY, "the covered sump did not catch the drop");
      /* The same tick also conducts a little heat into the timber. */
      check(g.sh[j + g.gw] === shade && g.T[j + g.gw] > 37 && g.aux[j] === 1, "the caught drop lost its shade or heat");
      h.place(x, y - 1, "SALTWATER");
      h.eval("sandStep(g)");
      check(g.m[j - g.gw] === M.SALTWATER && g.m[j + g.gw] === M.WATER, "a full sump swallowed another drop");
      h.place(x, y + 1, "EMPTY");
      h.eval("sandStep(g)");
      check(g.m[j + g.gw] === M.SALTWATER, "the grate desalinated the drop");
      for (var material of ["ICE", "SAND", "OIL"]) {
        h.place(x, y - 1, material); h.place(x, y + 1, "EMPTY");
        h.eval("sandStep(g)");
        check(g.m[j + g.gw] === M.EMPTY && g.m[j - g.gw] === M[material], material + " went through the slats");
      }
    });

    test("fluids: water poured into a tank of oil lies flat under it, not in a heap (" + by + ")", function () {
      var h = tank(wasm), M = h.mat;
      h.fill(x0, y0 + 19, W, D - 19, "OIL"); h.step(200);
      h.fill(x0 + 9, y0 + 2, W / 2, 4, "WATER"); h.step(700);
      var water = cells(h, M.WATER), oil = cells(h, M.OIL), floor = y0 + D - 1;
      var top = Math.min.apply(null, water), rows = Math.ceil(water.length / W);
      check(water.length === 2 * W, "the water came to " + water.length + " cells, expected two full rows");
      /* two rows of water, and at most a row of it mixed in with the oil's bottom row */
      check(top >= floor - rows, "water still stands up to row " + (floor - top + 1) + " from the bottom: " + rows + " rows of it would be level");
      check(Math.max.apply(null, oil) <= floor - rows + 1, "oil is still down at the bottom of the tank, under the water");
    });

    test("fluids: steam let in under firedamp comes up through it to the top (" + by + ")", function () {
      var h = tank(wasm), M = h.mat;
      h.fill(x0, y0 + D - 20, W, 10, "GAS"); h.fill(x0, y0 + D - 10, W, 10, "STEAM");
      h.step(60);
      var steam = cells(h, M.STEAM), gas = cells(h, M.GAS);
      function mean(a) { return a.reduce(function (s, y) { return s + y; }, 0) / a.length; }
      check(steam.length > 40 && gas.length > 300, "the steam or the firedamp is gone: " + steam.length + " steam, " + gas.length + " firedamp");
      check(mean(steam) < mean(gas) - 5, "the steam is still under the firedamp: steam at row " + mean(steam).toFixed(1) + " on average, firedamp at " + mean(gas).toFixed(1));
    });
  });

  test("rain drain: a peasant and a duck cross the slats, and the painted drain is still lethal", function () {
    var sim = require("./sim"), w = sim.load(6), g = w.g, M = w.MAT, f = 75;
    w.sandClear(g); g.peasants = []; g.ducks = [];
    for (var x = 55; x < 90; x++) w.sandPlace(g, f * g.gw + x, x >= 65 && x <= 67 ? M.GRATE : M.PLANK);
    var p = w.peasantSpawn(g, 61.5, f - 1, true), d = w.duckSpawn(g, 61.5, f - 1, w.D_KINDS[0], true, true);
    p.idle = p.taskCD = 0; p.task = {kind: "explore", x: 78, y: f - 1, t: 0};
    d.lead = w.duckSpawn(g, 80, f - 1, w.D_KINDS[0], false, true);
    for (var t = 0; t < 300 && (p.x < 69 || d.x < 69); t++) {
      g.tick++; w.pStep(g, p); w.dStep(g, d);
      check(!p.dead && !d.dead && p.y < f && d.y < f, "the cover failed to carry a passerby");
    }
    check(p.x >= 69 && d.x >= 69, "a passerby avoided the grate");
    w.sandPlace(g, f * g.gw + 70, M.DRAIN);
    p.x = d.x = 70.5; p.y = d.y = f - 1;
    w.pStep(g, p); w.dStep(g, d);
    check(p.dead && d.dead && g.causes.drain, "the painted drain lost its danger");
  });

  test("rain drain: a worker draws stored rain for the wheat and leaves the sump alone when filling ponds", function () {
    var sim = require("./sim"), w = sim.load(7), g = w.g, M = w.MAT, f = 80, x = 60;
    w.sandClear(g); g.peasants = []; g.ducks = [];
    for (var col = 40; col < 100; col++) w.sandPlace(g, f * g.gw + col, M.PLANK);
    var cover = w.bE(g, x, f, M.GRATE, 1);
    var sump = sim.build(w, w.bNew(g, "rain drain", null, [cover], [x - 2, f, x + 2, f + 4]));
    w.sandPlace(g, cover.i + 3 * g.gw, M.WATER);
    var stalks = [75, 76, 77].map(col => w.bE(g, col, f - 1, M.CROP, 1));
    for (var col of [75, 76, 77]) stalks.push(w.bE(g, col, f, M.SOIL, 0));
    var field = sim.build(w, w.bNew(g, "farm", null, stalks, [75, f - 1, 77, f]));
    var p = w.peasantSpawn(g, x + 0.5, f - 1, true);
    check(w.iGoWater(g, p) && p.task.field === field.id && p.task.w.y === f - 1, "watering job missed the covered water");
    check(w.iBarred(g, true).includes(sump) && w.iScoopAt(g, x, f - 1, true, w.iBarred(g, true)) < 0, "a pond filler dipped into the sump");
    for (var i = 0; i < 16; i++) w.iTaskBucket(g, p, p.task);
    check(p.pail && p.pail.length === 1 && g.m[cover.i + 3 * g.gw] === M.EMPTY, "the worker failed to draw the stored water");
  });
};
