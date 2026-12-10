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
    var h = H.open({ seed: 1, gw: 272 });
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
};
