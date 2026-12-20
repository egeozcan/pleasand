/* =====================================================================
   PLEASAND  --  test/turf.js

   TURF (world.ts turfStep, docs/hill-plan.md section 2): sand held
   together by roots. it never moves; fire and salt turn it back to sand,
   a sod over nothing comes down as sand, a raw one greens, a green one
   creeps out over wet sand, and a dug one is sand. in a small patch of
   sky, with turfStep called by itself, and the village left out of it.
   required by test/run.js
   ===================================================================== */
"use strict";
var H = require("../harness");

module.exports = function (test, check, sim) {
  /* a patch of sky, cleared, with a floor of stone under it: (x0, y0) its top left, w wide, h deep; the floor is row
     y0 + h. a valley that has never had turf in it */
  function lab(seed) {
    var w = sim.load(seed || 1), g = w.g, M = w.MAT, x0 = 40, y0 = 20, W = 60, D = 12, x, y;
    for (y = y0 - 4; y <= y0 + D; y++) for (x = x0 - 4; x < x0 + W + 4; x++) w.sandPlace(g, y * g.gw + x, y === y0 + D ? M.STONE : M.EMPTY);
    return { w: w, g: g, M: M, x0: x0, y0: y0, W: W, F: y0 + D, at: function (x, y) { return y * g.gw + x; } };
  }
  /* a tick of turf, and of nothing else */
  function tick(L, n) { for (var k = 0; k < (n || 1); k++) { L.g.tick++; L.w.turfStep(L.g); } }
  function count(g, v, i0, i1) { var n = 0; for (var i = i0 || 0; i < (i1 || g.m.length); i++) if (g.m[i] === v) n++; return n; }

  test("turf: the tables: solid and still, not flammable, as heavy as stone, in MORE under BUILDING, known to the WebAssembly step", function () {
    var w = sim.load(1), M = w.MAT, T = M.TURF;
    check(T === 55, "TURF is " + T);
    check(w.SOLID[T] && w.STILL[T] && !w.P_FLAM[T] && !w.REST_KIND[T] && !w.WOODY[T] && !w.LEAFY[T] && !w.AIRY[T] && !w.P_PASS[T],
          "TURF is not solid and still, or is in a table it should not be in");
    check(w.SAND_DENS[T] === 9 && w.SAND_FREE[T] === 0 && w.SAND_POUR[T] === 0 && w.SAND_DENS[53] === undefined && w.SAND_DENS[54] === undefined,
          "TURF's weight is " + w.SAND_DENS[T] + " (or 53 and 54 are no longer holes)");
    check(w.P_BODYM[T] === 1 && w.P_FOOTM[T] === 1 && w.NAV_FOOTM[T] === 1, "a peasant cannot stand on turf, or walks through it");
    check(w.B_DIG[T] && w.B_TILL[T], "turf is not dug, or not tilled");
    check(Math.abs(w.HEAT_C[T] - 1.2) < 1e-6 && Math.abs(w.HEAT_K[T] - 0.08) < 1e-6 && w.HEAT_HI[T] >= 1e9, "turf's heat is wrong, or heat alone changes it");
    check(w.SAND_SHADES[T].length === 8, "turf has " + w.SAND_SHADES[T].length + " shades, not 8");
    var pick = w.PICK.filter(function (q) { return q.m === T; })[0];
    check(pick && pick.more === "build" && w.MAT_NAME[T] === "TURF", "TURF is not in MORE, under BUILDING");
    var h = H.open({ seed: 1 });
    check(h.eval("simGet() !== null && simGet().ex.sim_known_mats()") >= 56, "the WebAssembly step does not know 56 things (wasm/build.sh)");
  });

  test("turf: painted, it is green with six generations in it; laid by a builder, it is raw; a seed on it sprouts", function () {
    var L = lab(), w = L.w, g = L.g, M = L.M, i = L.at(L.x0, L.F - 1);
    check(!g.turfLo, "a valley with no turf has turf lists");
    w.sandPlace(g, i, M.TURF);
    check(g.m[i] === M.TURF && !(g.sh[i] & 4) && g.aux[i] === 6, "a painted sod: shade " + g.sh[i] + ", aux " + g.aux[i]);
    check(g.turfLo && g.turfLo[L.F - 1] === L.x0 && g.turfHi[L.F - 1] === L.x0, "the sod is not in its row's list");
    var j = L.at(L.x0 + 5, L.F - 1), s = w.bNew(g, "test", null, [w.bE(g, L.x0 + 5, L.F - 1, M.TURF, 0, 6)], [L.x0 + 5, L.F - 1, L.x0 + 5, L.F - 1]);
    var p = g.peasants[0]; p.sayT = 1;
    w.bPlace(g, s, s.plan[0], p);
    check(g.m[j] === M.TURF && (g.sh[j] & 4) && g.aux[j] === 6, "a laid sod: shade " + g.sh[j] + ", aux " + g.aux[j]);
    check(g.turfHi[L.F - 1] === L.x0 + 5, "the laid sod is not in its row's list");
    /* a seed on a sod, with water beside it in a cup of stone */
    var H2 = H.open({ seed: 2 }), g2 = H2.g, x = 60, y = 30;
    H2.fill(x - 3, y - 3, 8, 6, "EMPTY"); H2.fill(x - 3, y + 1, 8, 1, "STONE"); H2.fill(x, y, 1, 1, "TURF"); H2.fill(x + 1, y, 1, 1, "TURF");
    H2.fill(x + 2, y - 1, 1, 2, "STONE"); H2.fill(x - 1, y - 1, 1, 1, "STONE"); H2.fill(x - 1, y, 1, 1, "STONE");
    H2.fill(x + 1, y - 1, 1, 1, "WATER"); H2.fill(x, y - 1, 1, 1, "SEED");
    var grew = false;
    for (var t = 0; t < 1200 && !grew; t++) {
      H2.step(1);
      var sprout = g2.m[(y - 1) * g2.gw + x];
      grew = sprout === H2.mat.PLANT || H2.game.meadowPlant(sprout);
    }
    check(grew, "a seed on turf, with water by it, did not sprout");
  });

  test("turf: a valley with none never has the lists, and its saves have none; turf rolls none of the world's dice", function () {
    var h = H.open({ seed: 3 }), g = h.g;
    h.step(3000);
    check(!("turfLo" in g) && !("turfHi" in g), "a valley with no turf has turf lists");
    var doc = JSON.stringify(h.saveDoc({ keyframes: 0 }));
    check(doc.indexOf("turfLo") < 0 && doc.indexOf("turfHi") < 0, "a save of a valley with no turf has turf in it");
    /* turf, and fire on it: turfStep on its own moves the dice not at all */
    var x = 100, y = 30;
    h.fill(x - 2, y - 4, 14, 6, "EMPTY"); h.fill(x - 2, y + 1, 14, 1, "STONE"); h.fill(x, y, 10, 1, "TURF"); h.fill(x - 1, y, 1, 1, "FIRE");
    h.fill(x + 3, y - 1, 1, 1, "SALT");
    for (var k = 0; k < 64; k++) {
      var r0 = h.loaded.rng.state;
      h.eval("g.tick++; turfStep(g)");
      check(h.loaded.rng.state === r0, "turfStep rolled the world's dice");
    }
  });

  test("turf: fire takes a sod back to sand, and the flame it puts up is paid for by the sod, not by the fire beside it", function () {
    var L = lab(), w = L.w, g = L.g, M = L.M, y = L.F - 1, x = L.x0 + 10, i = L.at(x, y), f = L.at(x - 1, y), u = L.at(x, y - 1);
    w.sandPlace(g, i, M.TURF);
    w.sandPlace(g, f, M.FIRE);
    g.T[i] = 300; g.T[f] = 750;
    var Tf = g.T[f], q0 = w.heatQ(g, i) + w.heatQ(g, u), qi = w.heatQ(g, i), n = 0;
    while (g.m[i] === M.TURF && n++ < 50) { g.T[f] = Tf; g.m[f] = M.FIRE; tick(L); }
    check(g.m[i] === M.SAND, "a sod beside a fire did not burn in 50 ticks");
    check(g.m[u] === M.FIRE, "no flame came up out of the burnt sod (" + g.m[u] + ")");
    check(g.T[f] === Tf && g.m[f] === M.FIRE, "the fire beside it paid for the flame: " + g.T[f]);
    var q1 = w.heatQ(g, i) + w.heatQ(g, u);
    check(Math.abs(q1 - q0) < 1e-3, "heat was made or lost: " + q0 + " to " + q1);
    check(w.heatQ(g, i) < qi - 1, "the sod did not pay for the flame: " + qi + " to " + w.heatQ(g, i));
    /* hot enough on its own, with no flame by it */
    var j = L.at(x + 20, y);
    w.sandPlace(g, j, M.TURF); g.T[j] = 260;
    for (n = 0; g.m[j] === M.TURF && n < 50; n++) { g.T[j] = 260; tick(L); }
    check(g.m[j] === M.SAND, "a sod at 260 degrees did not burn");
    /* and heat alone, short of a flame, past where sand runs to glass, leaves it turf as far as the heat step goes */
    var k = L.at(x + 30, y);
    w.sandPlace(g, k, M.TURF); g.T[k] = 2000;
    w.heatStep(g);
    check(g.m[k] === M.TURF, "the heat step changed a hot sod into " + g.m[k]);
  });

  test("turf: the slow pass finds a sod nobody marked, brings down one over air, and salt kills one", function () {
    var L = lab(), w = L.w, g = L.g, M = L.M, x = L.x0 + 10;
    w.sandPlace(g, L.at(L.x0, L.F - 1), M.TURF);   /* (a sod painted: the valley has turf, and its lists) */
    var y = L.F - 3, i = L.at(x, y);
    w.sandPlace(g, L.at(x, y + 1), M.STONE); w.sandPlace(g, L.at(x, y + 2), M.STONE);
    g.m[i] = M.TURF; w.heatAccept(g, i);   /* (written straight into the grid: thrown by a bang, set down by the hand) */
    check(g.turfLo[y] > g.turfHi[y], "(the row had turf in its list already)");
    tick(L, 32);
    check(g.turfLo[y] <= x && g.turfHi[y] >= x, "a sod nobody marked was not found in 32 ticks: " + g.turfLo[y] + ".." + g.turfHi[y]);
    /* over air */
    var a = L.at(x + 10, L.y0 + 2);
    g.m[a] = M.TURF; w.heatAccept(g, a);
    tick(L, 32);
    check(g.m[a] === M.SAND, "a sod over air is " + g.m[a] + ", 32 ticks on");
    /* salt beside it */
    var b = L.at(x + 20, L.F - 1);
    w.sandPlace(g, b, M.TURF); w.sandPlace(g, b - g.gw, M.SALT);
    for (var n = 0; n < 64 && g.m[b] === M.TURF; n++) { g.m[b - g.gw] = M.SALT; tick(L, 32); }
    check(g.m[b] === M.SAND, "salt on a sod did not kill it");
  });

  test("turf: a sod dug, or carried up out of a mine and tipped, lands as sand", function () {
    var L = lab(), w = L.w, g = L.g, M = L.M, p = g.peasants[0], x = L.x0 + 20, y = L.F - 1, i = L.at(x, y);
    w.sandPlace(g, i, M.TURF);
    g.dugSpark = 1; p.sayT = 1;
    var s = { kind: "test", cx: x + 10, plan: [] }, e = { i: i, v: M.EMPTY };
    var n0 = g.np;
    w.bDig(g, s, e, p);
    check(g.m[i] === M.EMPTY, "the sod was not dug (" + g.m[i] + ")");
    check(g.np === n0 + 1 && g.pm[g.np - 1] === M.SAND, "the spadeful in the air is " + g.pm[g.np - 1] + ", not sand");
    for (var t = 0; t < 400 && g.np > n0; t++) w.partStep(g);
    check(count(g, M.TURF) === 0, "a dug sod landed as turf");
    /* tipped on a mine's spoil heap */
    var w2 = sim.load(4), g2 = w2.g, X = 136, G = w2.mGround(g2, X);
    check(G > 0, "(no ground at " + X + ")");
    var j = (G - 30) * g2.gw + X;
    w2.sandPlace(g2, j, w2.MAT.TURF);
    var ok = w2.mSpoil(g2, { kind: "mine", col: X, cx: X, y0: G - 1 }, j);
    check(ok, "(nowhere to tip the spoil)");
    check(count(g2, w2.MAT.TURF) === 0, "a sod tipped on the spoil heap is still turf");
  });

  test("turf: a green sod creeps over wet sand beside it, six sods out at most, and not into anybody's site", function () {
    var L = lab(), w = L.w, g = L.g, M = L.M, y = L.F - 1, x0 = L.x0, x, n;
    w.sandPlace(g, L.at(x0, y), M.TURF);
    for (x = x0 + 1; x <= x0 + 40; x++) w.sandPlace(g, L.at(x, y), M.SAND);
    /* water on every sod, and none on the sand (watered as it takes), for 36 000 ticks of turf */
    function water() { for (var xx = x0; xx <= x0 + 40; xx++) { var i = L.at(xx, y); g.m[i - g.gw] = g.m[i] === M.TURF ? M.WATER : M.EMPTY; } }
    for (n = 0; n < 36000; n++) { water(); tick(L); }
    var sods = [], low = 9;
    for (x = x0; x <= x0 + 40; x++) if (g.m[L.at(x, y)] === M.TURF) { sods.push(x - x0); low = Math.min(low, g.aux[L.at(x, y)]); }
    check(sods.length === 7 && sods[6] === 6 && low === 0, "a sod at aux 6 on a wet strip made " + sods.length + " (at " + sods.join(",") + "), lowest aux " + low);
    check(count(g, M.TURF, L.at(0, y), L.at(0, y + 1)) === 7, "turf spread outside the strip");
    /* the same, with a site's box over the sand */
    var L2 = lab(), g2 = L2.g, w2 = L2.w;
    w2.sandPlace(g2, L2.at(x0, y), M.TURF);
    for (x = x0 + 1; x <= x0 + 10; x++) w2.sandPlace(g2, L2.at(x, y), M.SAND);
    g2.sites.push({ id: 999, kind: "test", x0: x0 + 1, x1: x0 + 10, y0: y - 3, y1: y, plan: [] });
    for (n = 0; n < 4000; n++) { g2.m[L2.at(x0, y) - g2.gw] = M.WATER; tick(L2); }
    check(count(g2, M.TURF, L2.at(0, y), L2.at(0, y + 1)) === 1, "turf spread into a site's box");
    /* and a raw sod, watered, greens long before a dry one */
    var L3 = lab(), g3 = L3.g, w3 = L3.w, wet = L3.at(x0, y), dry = L3.at(x0 + 20, y), tw = -1, td = -1;
    w3.sandPlace(g3, wet, M.TURF); w3.sandPlace(g3, dry, M.TURF); g3.sh[wet] |= 4; g3.sh[dry] |= 4;
    for (n = 0; n < 40000 && (tw < 0 || td < 0); n++) {
      g3.m[wet - g3.gw] = M.WATER; tick(L3);
      if (tw < 0 && !(g3.sh[wet] & 4)) tw = n;
      if (td < 0 && !(g3.sh[dry] & 4)) td = n;
    }
    check(tw >= 0 && td >= 0 && tw < td, "a watered raw sod greened at " + tw + ", a dry one at " + td);
  });

  test("turf: saved and loaded, the lists come back; a save from before them gets them made", function () {
    var h = H.open({ seed: 5 }), g = h.g, x = 80, y = 30;
    h.fill(x - 2, y - 4, 20, 6, "EMPTY"); h.fill(x - 2, y + 1, 20, 1, "STONE"); h.fill(x, y, 12, 1, "TURF");
    h.step(100);
    check(g.turfLo && g.turfLo[y] === x && g.turfHi[y] === x + 11, "(the turf is not where it was painted)");
    var doc = JSON.parse(JSON.stringify(h.saveDoc({ keyframes: 0 })));
    var h2 = H.open({ seed: 1005 });
    h2.load(doc);
    check(h2.g.turfLo && h2.g.turfLo[y] === x && h2.g.turfHi[y] === x + 11, "the turf lists did not come back with the save");
    /* a save without them: made on load */
    h.eval("delete g.turfLo; delete g.turfHi");
    var old = JSON.parse(JSON.stringify(h.saveDoc({ keyframes: 0 })));
    check(JSON.stringify(old).indexOf("turfLo") < 0, "(the old save has turf lists)");
    var h3 = H.open({ seed: 1006 });
    h3.load(old);
    check(h3.g.turfLo && h3.g.turfLo[y] === x && h3.g.turfHi[y] === x + 11, "a save from before the lists did not get them on load");
    /* and a new valley has none */
    h3.eval("gameNew(g)");
    check(!("turfLo" in h3.g), "a new valley kept the turf lists");
  });
};
