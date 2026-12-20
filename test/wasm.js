/* =====================================================================
   PLEASAND  --  test/wasm.js

   the WebAssembly step (simwasm.ts, wasm/src/lib.rs) plays the world the
   JS step does: two villages of one seed, through the harness (its dice
   are a mulberry32 the module rolls itself), one played by the JS and
   one by the module, the same things done to both, the whole state
   compared (harness/snapshot.js stateHash) every so often. every
   paintable thing in heaps, fire, lava on water, lightning, a nuke,
   fireworks, the heat and cool brushes, cloners, faucets and drains,
   seeds, wet concrete; a snapshot put back; a save loaded; a valley made
   another width. (harness/same.js is the long check: this is the quick
   one, run with the rest. test/heat.js puts the heat step through its
   hardest cases, and run.js the sand step's walk, both ways too)
   required by test/run.js
   ===================================================================== */
"use strict";

var lib = require("../harness/harness.js"), snap = require("../harness/snapshot.js");

module.exports = function (test, check) {
  /* two villages, a by the JS and b by the module */
  function pair(seed, gw) {
    var a = lib.open({ seed: seed, gw: gw }), b = lib.open({ seed: seed, gw: gw });
    a.eval("SIM_WASM = false"); b.eval("SIM_WASM = true");
    return { a: a, b: b };
  }
  function both(p, fn) { fn(p.a); fn(p.b); }
  /* the same, and played by the ones they should be */
  function same(p, what) {
    var ha = snap.stateHash(p.a.g), hb = snap.stateHash(p.b.g);
    if (ha.hash !== hb.hash) {
      var k = Object.keys(ha.fields).filter(function (f) { return ha.fields[f] !== hb.fields[f]; });
      check(false, what + ": the WebAssembly step and the JS differ, in g." + k.join(", g."));
    }
    check(p.a.loaded.rng.state === p.b.loaded.rng.state, what + ": the dice differ");
    check(p.a.eval("simWho(g)") === "js" && p.b.eval("simWho(g)") === "wasm", what + ": not played by the steps asked for");
  }
  function run(p, n, every, what) {
    for (var t = 0; t < n; t += every) { both(p, function (h) { h.step(every); }); same(p, what + ", update " + (p.b.ticks)); }
  }

  test("wasm: the module is there, and plays a village as the JS does", function () {
    var p = pair(3, 1088);
    check(p.b.eval("SIM_MOD !== null && !SIM_DEAD"), "the WebAssembly step did not load (is simwasm-bin.js built? wasm/build.sh)");
    both(p, function (h) { h.speed(h.eval("SPEEDS").length - 1); });
    run(p, 1500, 250, "seed 3, 1088 wide, at the top speed");
  });

  test("wasm: winter air, convection across a block edge and phase changes after a recount", function () {
    var p = pair(3, 276);
    both(p, function (h) {
      var g = h.g, row = 10 * g.gw;
      g.m.fill(h.mat.EMPTY);
      g.hm.fill(h.mat.EMPTY);
      g.T.fill(-8);
      g.lat.fill(0);
      g.T[row + 19] += 0.049;
      g.T[row + 20] += 0.051;
      g.T[row + 35] -= 0.6;
      g.T[row + 52] += 0.6;
      g.T[row + 84] = 90;
      g.m[row + 117] = h.mat.WATER;
      g.hm[row + 117] = h.mat.WATER;
      g.lat[row + 117] = -1;
      g.m[g.m.length - 1] = h.mat.STONE;
    });
    for (var i = 0; i < 12; i++) {
      both(p, h => h.eval("heatStep(g)"));
      same(p, "winter heat " + i);
    }
  });

  test("wasm: sleeping sand mixed with stone preserves stamps, velocity and dice in both directions", function () {
    var p = pair(7, 276);
    both(p, function (h) {
      var g = h.g, row = 10 * g.gw;
      g.m.fill(h.mat.STONE);
      g.vy.fill(3);
      for (var x = 4; x < g.gw - 4; x++) {
        if (x % 3) g.m[row + x] = h.mat.SAND;
      }
      g.stamp[row + 62] = g.tick + 1;
      g.m[row + g.gw + 116] = h.mat.EMPTY;
      g.hm.set(g.m);
      g.T.fill(20);
      g.lat.fill(0);
    });
    for (var i = 0; i < 3; i++) {
      both(p, h => h.eval("sandStep(g)"));
      same(p, "mixed sand " + i);
    }
  });

  test("wasm: quiet mixed blocks respect the Float64 conduction cutoff and outside diagonals", function () {
    var p = pair(14, 276);
    both(p, function (h) {
      var g = h.g, row = 20 * g.gw;
      g.m.fill(h.mat.EMPTY);
      g.T.fill(0);
      g.lat.fill(0);
      for (var x = 8; x < g.gw - 4; x += 16) g.m[row + x] = h.mat.STONE;
      g.hm.set(g.m);
      g.T[row + 18] = 0.049999997;
      g.T[row + 34] = 0.05; // rounds just above .05 in Float32
      g.T[row - g.gw + 51] = -1;
      g.T[row - g.gw + 100] = -1;
      g.T[row + 115] = 3;
    });
    for (var i = 0; i < 4; i++) {
      both(p, h => h.eval("heatStep(g)"));
      same(p, "mixed heat " + i);
    }
  });

  test("wasm: material searches see edits, unaligned starts and the last partial block", function () {
    var h = lib.open({ seed: 3, gw: 276 });
    h.step(1);
    var m = h.g.m, scan = h.eval("simScanner(g.m)"), last = m.length - 1;
    check(!!scan, "expected the bound material view");
    [h.mat.STEAM, h.mat.BREADBERRY, h.mat.FLOWER].forEach(function (v, kind) {
      m.fill(0);
      m[16] = m[last] = v;
      check(scan.sim_find(1, kind) === 16, "missed lane 15");
      m[17] = v;
      check(scan.sim_find(17, kind) === 17, "missed a new neighbour");
      check(scan.sim_find(18, kind) === last, "missed the tail");
      check(scan.sim_find(last + 1, kind) === -1, "walked past the end");
    });
    check(h.eval("simScanner(g.m.slice()) === null"), "searched an unrelated grid");
  });

  test("wasm: a wet orchard, falling pips, cups and burning rushes play identically above material 63", function () {
    var p = pair(13, 272);
    both(p, function (h) {
      h.key("c"); h.fill(0, 111, 272, 2, "STONE");
      ["HONEYBELL", "BREADBERRY", "HONEYBELL", "BALM", "BRIAR", "FRAMECANE", "MATCHRUSH", "RAINCUP"].forEach((v, k) => h.place(40 + k * 5, 110, v));
      h.place(120, 45, "PIP"); h.fill(133, 110, 3, 1, "KINDLING");
    });
    run(p, 330, 110, "mature plants");
    both(p, h => { h.fill(37, 110, 3, 1, "WATER"); h.place(75, 105, "WATER"); });
    run(p, 75, 15, "ring and catch");
    both(p, h => { h.paintDisc(69, 108, 2, "FIRE"); h.place(133, 109, "TORCH"); });
    run(p, 180, 60, "flash and spill");
  });

  test("wasm: rimestone grows a walkable shelf from a summer pond bank and a torch opens the far end", function () {
    var p = pair(17, 272), first = 49 * 272 + 91;
    both(p, function (h) {
      h.key("c");
      h.fill(90, 51, 6, 1, "STONE");
      h.fill(90, 48, 1, 3, "STONE"); h.fill(95, 48, 1, 3, "STONE");
      h.fill(91, 49, 4, 2, "WATER");
      h.select("RIMESTONE");
      h.g.size = 1;
      h.game.sandDab(h.g, 89, 49, h.pick[h.g.sel].m, true);
    });
    run(p, 10, 10, "water against the cold bank");
    both(p, function (h) {
      var g = h.g, latent = g.lat[first], t = g.T[first - 1];
      check(g.m[first] === h.mat.WATER && latent < 0, "the pond skipped the slushy stage");
      h.load(JSON.stringify(h.saveDoc()));
      check(h.pick[g.sel].m === h.mat.RIMESTONE && g.m[first - 1] === h.mat.RIMESTONE &&
        g.T[first - 1] === t && g.lat[first] === latent, "saving lost the brush, cold bank or partly frozen water");
    });
    run(p, 350, 50, "ice growing into open water");
    both(p, function (h) {
      for (var x = 91; x < 95; x++) check(h.game.pOnIce(h.g, x, 48), "a gap in the ice shelf at " + x);
      h.place(95, 50, "TORCH");
    });
    var thawed = false;
    for (var tick = 0; tick < 45 && !thawed; tick++) {
      both(p, function (h) { h.step(1); });
      thawed = p.b.g.m[first + 3] === p.b.mat.WATER;
    }
    same(p, "torch opening the channel");
    check(thawed && p.b.g.m[first] === p.b.mat.ICE && p.b.g.m[first - 1] === p.b.mat.RIMESTONE,
      "the far end never thawed with the cold bank and its shelf intact");
  });

  test("wasm: rimestone takes finite heat, leaves deeper cold alone and makes nothing in dry air", function () {
    var p = pair(9, 272), i = 45 * 272 + 100;
    both(p, function (h) {
      var g = h.g;
      h.key("c");
      h.fill(99, 44, 7, 3, "INERT");
      [0, 2, 4].forEach(function (dx) { h.place(100 + dx, 45, "RIMESTONE"); });
      g.T[i] = 200; g.T[i + 2] = -130; g.T[i + 4] = -90;
      g.dmask = new Uint8Array(g.m.length); g.dmask[i] = 1;
      h.place(130, 45, "RIMESTONE");
    });
    run(p, 1, 1, "isolated rimestone in the bellows");
    var g = p.b.g, M = p.b.mat;
    check(g.T[i] === 170 && g.T[i + 2] === -130 && g.T[i + 4] === -100, "the sink exceeded its power or warmed a colder stone");
    run(p, 120, 60, "exposed rimestone in dry air");
    check(g.T[46 * g.gw + 130] < 20 && g.m.filter(v => v === M.RIMESTONE).length === 4, "the cold stone moved or failed to cool air");
    check(!g.m.includes(M.WATER) && !g.m.includes(M.ICE) && !g.m.includes(M.SNOW), "water appeared in a dry valley");
  });

  test("wasm: rubble poured with the brush falls, sinks through water and rests on the floor", function () {
    var p = pair(5, 272);
    both(p, function (h) {
      h.key("c");
      h.select("RUBBLE");
      var w = h.game, g = h.g, M = w.MAT;
      check(h.pick[g.sel].m === M.RUBBLE && M.RUBBLE !== M.STONE, "the picker has no separate rubble brush");
      h.paintLine(98, 50, 98, 60, "METAL");
      h.paintLine(100, 50, 100, 60, "METAL");
      h.paintLine(98, 60, 100, 60, "METAL");
      h.paintLine(99, 51, 99, 59, "WATER");
      h.paintDisc(104, 35, 0, "STONE");
      g.size = 0;
      w.sandDab(g, 99, 35, h.pick[g.sel].m, true);
    });
    run(p, 90, 30, "rubble in a flooded shaft");
    var g = p.b.g, M = p.b.game.MAT;
    check(g.m[59 * g.gw + 99] === M.RUBBLE && g.m[35 * g.gw + 104] === M.STONE, "loose and fixed stone did not keep their respective footing");
    check(g.m.filter(function (v) { return v === M.WATER; }).length === 9, "sinking rubble displaced water out of existence");
    both(p, function (h) { h.paintDisc(99, 60, 0, "EMPTY"); });
    run(p, 180, 90, "rubble with the floor removed");
    check(g.m[(g.gh - 1) * g.gw + 99] === M.RUBBLE, "unsupported rubble did not settle on the valley floor");
  });

  test("wasm: a suspended hedge turns ochre and drops through both simulation paths", function () {
    var p = pair(13, 272), i = 35 * 272 + 95;
    both(p, function (h) {
      h.key("c");
      h.fill(90, 35, 12, 1, "PLANT");
      h.fill(85, 78, 20, 1, "STONE");
      h.fill(85, 72, 1, 6, "STONE");
      h.fill(104, 72, 1, 6, "STONE");
      h.fill(86, 74, 18, 4, "WATER");
    });
    run(p, 64, 64, "hanging hedge");
    both(p, function (h) {
      var g = h.g, w = h.game;
      w.drawWorld(g, true);
      check(g.px[i] === w.SAND_PAL[w.MAT.LITTER][g.sh[i]], "wilt was not visible before the drop");
    });
    run(p, 320, 64, "falling leaves");
    var g = p.b.g, M = p.b.mat;
    check(g.m.slice(70 * g.gw, 75 * g.gw).includes(M.LITTER), "no loose leaves at the surface of the pond");
    check(g.m.filter(v => v === M.WATER).length + (g.airMoisture || 0) === 72, "floating litter consumed the pond");
    run(p, 576, 192, "leaf litter decays");
    check(!g.m.includes(M.LITTER), "floating litter lasted indefinitely");
  });

  test("wasm: explosives catch a passing drop or flame in either scan direction", function () {
    var p = pair(3, 272), triggers = ["WATER", "SALTWATER", "FIRE", "LAVA"];
    both(p, h => {
      h.key("c"); h.g.peasants = []; h.g.ducks = [];
      h.fill(0, 43, 272, 1, "STONE");
      triggers.forEach((v, k) => {
        for (var dir of [-1, 1]) {
          var x = 33 + 66 * k + 15 * dir;
          h.place(x, 42, k < 2 ? "POPSEED" : "BLASTGUM");
          h.place(x + dir, 42, v);
        }
      });
    });
    for (var tick of [0, 1]) {
      run(p, 1, 1, tick ? "counting down" : "brief contact");
      triggers.forEach((v, k) => {
        for (var dir of [-1, 1]) {
          var i = 42 * 272 + 33 + 66 * k + 15 * dir;
          check(p.b.g.aux[i] === (k < 2 ? 12 : 90) - tick, "missed or renewed contact with " + v + " on side " + dir);
        }
      });
    }
  });

  test("wasm: explosives catch contact before oil floats up and displaces the trigger", function () {
    var p = pair(1, 272);
    both(p, h => {
      h.key("c"); h.g.peasants = []; h.g.ducks = [];
      function aboveOil(x, left, right) {
        h.fill(x - 4, 42, 8, 1, "INERT"); h.fill(x - 3, 41, 7, 1, "INERT");
        h.place(x, 41, "OIL");
        h.place(x, 40, left); h.place(x + 1, 40, right);
      }
      aboveOil(100, "WATER", "POPSEED");
      aboveOil(130, "POPSEED", "SALTWATER");
      aboveOil(160, "LAVA", "BLASTGUM");
    });
    run(p, 1, 1, "displaced trigger");
    var g = p.b.g, row = 40 * g.gw;
    check(g.m[row + 100] === p.b.mat.OIL && g.aux[row + 101] === 12, "missed the displaced water");
    check(g.aux[row + 130] === 12, "oil displaced the wet seed");
    check(g.aux[row + 161] === 90, "missed the lava");
  });

  test("wasm: explosives see a drop before it drains and lava between fall steps", function () {
    var p = pair(1, 272);
    both(p, h => {
      h.key("c"); h.g.peasants = []; h.g.ducks = [];
      h.fill(90, 41, 20, 1, "GRATE");
      h.place(100, 40, "POPSEED"); h.place(101, 40, "WATER");
      h.place(130, 41, "INERT"); h.place(131, 41, "DRAIN");
      h.place(130, 40, "POPSEED"); h.place(131, 40, "WATER");
      h.place(160, 40, "BLASTGUM"); h.place(161, 38, "LAVA");
      h.g.vy[38 * h.g.gw + 161] = 12;
    });
    run(p, 1, 1, "brief contact before draining and in free fall");
    var g = p.b.g, row = 40 * g.gw;
    check(g.m[row + 101 + 2 * g.gw] === p.b.mat.WATER && g.aux[row + 100] === 12, "grate stole the drop");
    check(g.m.filter(v => v === p.b.mat.WATER).length === 1 && g.aux[row + 130] === 12, "missed the draining drop");
    check(g.m[row + 161 + 2 * g.gw] === p.b.mat.LAVA && g.aux[row + 160] === 90, "missed the falling lava");
  });

  test("wasm: explosives stop at the first wet cell along a fast Popseed fall", function () {
    var p = pair(1, 272);
    both(p, h => {
      h.key("c"); h.g.peasants = []; h.g.ducks = [];
      h.place(100, 14, "POPSEED");
    });
    run(p, 12, 12, "accelerating seed");
    both(p, h => h.place(101, 39, "WATER"));
    run(p, 1, 1, "overtaking the drop");
    var g = p.b.g, j = 40 * g.gw + 100;
    check(g.m[j] === p.b.mat.POPSEED && g.aux[j] === 12 && !g.vy[j], "fell past the drop");
    run(p, 12, 6, "splash after the drop left");
    check(!g.m.includes(p.b.mat.POPSEED) && g.rings.length, "lost the countdown");
  });

  test("wasm: explosives keep their timers, local chain and cold spray through a save in both engines", function () {
    var p = pair(19, 272);
    both(p, h => {
      h.key("c");
      h.g.peasants = []; h.g.ducks = [];
      h.fill(20, 40, 35, 9, "STONE");
      h.place(29, 40, "INERT");
      h.select("BLASTGUM"); h.g.size = 0;
      for (var x of [30, 37, 44, 80]) h.game.sandDab(h.g, x, 39, h.mat.BLASTGUM, true);
      h.place(30, 38, "TORCH");
      h.fill(120, 55, 24, 1, "INERT");
      h.fill(120, 45, 1, 10, "INERT"); h.fill(143, 45, 1, 10, "INERT");
      h.fill(121, 49, 22, 6, "SALTWATER");
      h.place(130, 23, "POPSEED");
    });
    run(p, 14, 7, "dry fall, lighting the first dab");
    both(p, h => {
      var g = h.g, w = h.game, j = g.m.indexOf(h.mat.POPSEED), i = 39 * g.gw + 30;
      check(j === 48 * g.gw + 130 && g.aux[j] && /swelling/.test(w.cellReadout(g, j)), "missed the brine");
      check(!w.sandCan(g, h.mat.HONEY, j) && !w.sandFling(g, j, 1, 0), "the swelling seed lost its timer");
      var fuse = g.aux[i], swell = g.aux[j];
      w.sandDab(g, 30, 39, h.mat.BLASTGUM, true);
      h.load(JSON.stringify(h.saveDoc()));
      check(g.aux[i] === fuse && g.aux[j] === swell && /lit/.test(w.cellReadout(g, i)), "lost a fuse");
      check(h.pick[g.sel].m === h.mat.BLASTGUM, "lost the brush");
    });
    run(p, 14, 7, "spray and lit gum");
    var g = p.b.g, M = p.b.mat, i = 39 * g.gw + 30;
    check(!g.m.includes(M.POPSEED) && g.np && !g.got.bombfish, "the seed failed to pop or fed the village");
    check(g.m[i] === M.BLASTGUM && g.m[i + 50] === M.BLASTGUM && !g.aux[i + 50], "gum moved or armed at a distance");
    run(p, 68, 34, "the first blast");
    check(g.m[i] !== M.BLASTGUM && g.m[i + 7] === M.BLASTGUM && g.aux[i + 7] && !g.aux[i + 14],
      "the chain skipped a fuse");
    check(g.m[i + g.gw] !== M.STONE && g.m[i + g.gw - 1] === M.INERT, "wrong crater");
    run(p, 60, 20, "a gap stops the chain");
    check(g.m[i + 14] !== M.BLASTGUM && g.m[i + 50] === M.BLASTGUM && !g.aux[i + 50], "wrong chain reach");
  });

  test("wasm: a large blast chips bedrock into rubble, which melts and cools back into stone", function () {
    var p = pair(3, 272);
    both(p, function (h) {
      var g = h.g, w = h.game, M = w.MAT;
      h.key("c");
      h.fill(80, 20, 35, 35, "STONE");
      w.sandBoom(g, 37 * g.gw + 97, 15, 2);
      check(g.m.includes(M.RUBBLE) && g.m[20 * g.gw + 80] === M.STONE, "the crater did not chip the surrounding bedrock");
      h.fill(39, 39, 3, 3, "INERT");
      w.sandPlace(g, 40 * g.gw + 40, M.RUBBLE);
    });
    function heat(h, dt) { h.game.heatAdd(h.g, 40 * h.g.gw + 40, dt); }
    for (var t = 0; t < 10; t++) { both(p, function (h) { heat(h, 3000); }); run(p, 1, 1, "hot rubble"); }
    var g = p.b.g, M = p.b.game.MAT, i = 40 * g.gw + 40;
    check(g.m[i] === M.LAVA && g.aux[i] === 0, "rubble failed to melt into rock lava");
    for (t = 0; t < 10; t++) { both(p, function (h) { heat(h, -3000); }); run(p, 1, 1, "cooling rock lava"); }
    check(g.m[i] === M.STONE, "molten rubble failed to set as stone");
  });

  [272, 1088].forEach(function (gw) {
    test("wasm: every paintable thing, burning, melting, boiling, struck and blown up, plays as the JS does (" + gw + " wide)", function () {
      var p = pair(4, gw), PICK = p.a.pick, names = [], k, mid = gw >> 1, q1 = gw >> 2, q3 = (gw * 3) >> 2;
      for (k = 0; k < PICK.length; k++) if (PICK[k].m != null && PICK[k].name !== "NUKE" && PICK[k].name !== "ERASE") names.push(PICK[k].name);
      both(p, function (h) {
        for (k = 0; k < names.length; k++) {
          var x = 10 + Math.floor((k + 0.5) * (gw - 20) / names.length), y = 22 + (k % 5) * 7;
          h.paintDisc(x, y, 4, names[k]);
          h.paintDisc(x + 3, y + 5, 2, names[(k + 7) % names.length]);
        }
        /* a cloner on a peasant's head, salt on ice, seeds on wet sand, a torch under oil, a faucet over a drain */
        var pz = h.g.peasants[0];
        if (pz) h.paintDisc(Math.floor(pz.x), Math.floor(pz.y) - 6, 1, "CLONER");
        h.paintDisc(mid - 30, 30, 3, "ICE"); h.paintDisc(mid - 30, 26, 2, "SALT");
        h.paintDisc(mid - 20, 40, 3, "SAND"); h.paintDisc(mid - 20, 36, 2, "WATER"); h.paintDisc(mid - 20, 34, 1, "SEED");
        h.paintDisc(mid + 20, 30, 1, "TORCH"); h.paintDisc(mid + 20, 25, 2, "OIL");
        h.paintDisc(mid + 30, 10, 0, "FAUCET"); h.paintDisc(mid + 30, 40, 1, "DRAIN");
        h.ignite(10 + Math.floor((names.indexOf("WOOD") + 0.5) * (gw - 20) / names.length), 22 + (names.indexOf("WOOD") % 5) * 7);
        h.paintDisc(mid, 8, 3, "LAVA");
      });
      run(p, 300, 300, gw + " wide, heaps");
      both(p, function (h) { h.select("LIGHTNING"); h.drag(q1, 10, q1 + 24, 10, { ticks: 30 }); });
      run(p, 200, 200, gw + " wide, after lightning");
      both(p, function (h) { h.select("HEAT"); h.drag(mid - 30, 20, mid - 30, 60, { ticks: 30 }); h.select("COOL"); h.drag(mid + 10, 20, mid + 10, 70, { ticks: 30 }); });
      run(p, 200, 200, gw + " wide, after the brushes");
      both(p, function (h) { h.select("FIREWORK"); h.tap(mid + 5, 40); h.select("NUKE"); h.tap(q3, 12); });
      run(p, 600, 300, gw + " wide, after a nuke and a firework");
      both(p, function (h) { h.select("GUNPOWDER"); h.drag(q3, 20, q3 + 6, 20, { ticks: 6 }); h.ignite(q3 + 3, 22); });
      run(p, 300, 300, gw + " wide, after gunpowder");
    });
  });

  test("wasm: turf (world.ts turfStep, JS under either step) burning, salted, watered, seeded and blown up plays as the JS does", function () {
    [272, 1088].forEach(function (gw) {
      var p = pair(5, gw), a = gw >> 2, b = (gw * 3) >> 2, mid = gw >> 1;
      both(p, function (h) {
        h.fill(a - 12, 26, 25, 3, "TURF"); h.fill(a - 12, 29, 25, 1, "STONE");
        h.fill(b - 12, 26, 25, 3, "TURF"); h.fill(b - 12, 29, 25, 1, "STONE");
        h.fill(mid - 6, 10, 13, 3, "TURF");   /* (in the air: it comes down as sand) */
        h.paintDisc(a - 6, 22, 2, "WATER"); h.paintDisc(a + 2, 24, 0, "SEED");
        h.paintDisc(b - 10, 24, 1, "SALT"); h.paintDisc(b + 10, 24, 1, "FIRE");
      });
      run(p, 600, 200, gw + " wide, turf");
      both(p, function (h) { h.paintDisc(a, 20, 3, "LAVA"); h.select("NUKE"); h.tap(b, 22); });
      run(p, 600, 200, gw + " wide, turf after lava and a nuke");
    });
  });

  test("wasm: the picture of the valley is the one the JS draws, colour for colour and die for die", function () {
    [272, 1088].forEach(function (gw) {
      var h = lib.open({ seed: 9, gw: gw });
      require("../harness/soak.js").applyPreset(h, "rich");
      h.step(1200);
      /* every thing there is, in every state its colour depends on: in a band across the sky, a column each, with aux
         from the list (a window, a door's knob, a cloner's memory, a shirt, a mushroom cloud), from frozen to white hot,
         some of the water at the boil. and lava and fire, which roll the picture's dice */
      h.eval("(function () {" +
        "  var AUX = [0, 1, 2, 5, 6, 3, 200, 180, 255, MAT.SAND, MAT.GLASS, MAT.METAL], TS = [-120, -30, 20, 20, 60, 300, 500, 600, 900, 1300], k = 0;" +
        "  var materials = Object.keys(MAT).length;" +
        "  for (var y = 20; y < 60; y++) for (var x = 4; x < g.gw - 4; x++, k++) {" +
        "    var i = y * g.gw + x, v = ((x >> 1) + (y >> 3)) % materials;" +
        "    g.m[i] = v; g.sh[i] = (k * 37) & 255; g.aux[i] = AUX[(k * 7 + y) % AUX.length];" +
        /* (only what each can hold: a cloner remembers a thing or a peasant, a shirt is 0 to 6) */
        "    if (v === MAT.CLONER && g.aux[i] >= MAT.PLANK && g.aux[i] !== CLONE_PEASANT) g.aux[i] = MAT.SAND;" +
        "    if (v === MAT.LINEN) g.aux[i] %= 7;" +
        "    g.T[i] = TS[(x * 3 + y) % TS.length]; g.lat[i] = 0;" +
        "    if (v === MAT.WATER || v === MAT.SALTWATER) g.lat[i] = (k & 3) === 0 ? 5 : -30 * (k % 17);" +
        "  }" +
        "})()");
      [0.5, 3.25, 17.9].forEach(function (t) {
        var pics = [false, true].map(function (w) {
          return h.eval("(function () {" +
            "  var keep = Math.random, origDraw = simDraw, used = 0;" +
            "  simDraw = function () { var r = origDraw.apply(this, arguments); if (r >= 0) used++; return r; };" +
            "  Math.random = RNG_SIDE.random; RNG_SIDE.state = 4321; SIM_WASM = " + w + "; g.t = " + t + ";" +
            "  try { var hot = drawWorld(g, true), hot2 = drawWorld(g); }" +
            "  finally { simDraw = origDraw; Math.random = keep; SIM_WASM = true; }" +
            "  return { hot: hot, hot2: hot2, used: used, px: g.px.slice(), gp: g.gpx.slice(), side: RNG_SIDE.state };" +
            "})()");
        });
        var a = pics[0], b = pics[1], i, n = a.px.length;
        check(a.used === 0 && b.used === 2, gw + " wide, t " + t + ": expected WASM simDraw to run twice (got js=" + a.used + " wasm=" + b.used + ")");
        for (i = 0; i < n; i++) if (a.px[i] !== b.px[i] || a.gp[i] !== b.gp[i]) break;
        if (i < n) check(false, gw + " wide, t " + t + ": the picture differs at " + (i % gw) + "," + ((i / gw) | 0) + " (cell " + h.g.m[i] + "): " +
              a.px[i].toString(16) + " / " + b.px[i].toString(16) + ", glow " + a.gp[i].toString(16) + " / " + b.gp[i].toString(16));
        check(a.hot === b.hot && a.hot2 === b.hot2, gw + " wide, t " + t + ": hot " + a.hot + " / " + b.hot);
        check(a.side === b.side, gw + " wide, t " + t + ": the picture's dice differ");
      });
    });
  });

  test("wasm: a snapshot put back, a save loaded and a valley made wider play as the JS does", function () {
    var p = pair(6, 272), sa, sb;
    both(p, function (h) { require("../harness/soak.js").applyPreset(h, "rich"); });
    run(p, 600, 200, "rich");
    sa = p.a.snapshot(); sb = p.b.snapshot();
    run(p, 300, 150, "on from the snapshot");
    p.a.restore(sa); p.b.restore(sb);
    same(p, "the snapshot put back");
    run(p, 300, 150, "on from the snapshot again");
    /* a save, through JSON as the game writes it, into games that have never seen this village */
    var doc = JSON.parse(JSON.stringify(p.b.saveDoc({ keyframes: 0 })));
    var q = pair(1006, 272);
    q.a.load(JSON.parse(JSON.stringify(doc))); q.b.load(JSON.parse(JSON.stringify(doc)));
    run(q, 600, 200, "loaded from a save");
    /* NEW, the browser's width: new arrays, and new room for them in the module's memory */
    both(q, function (h) { h.eval("gameResize(g, 1088); sandLandscape(g)"); });
    run(q, 600, 200, "made 1088 wide");
  });

  test("wasm: test/sim.js LCG dice roll inside the module identically to JS", function () {
    var sim = require("./sim.js");
    var a = sim.load(7, { gw: 272 }), b = sim.load(7, { gw: 272 });
    a.eval("SIM_WASM = false"); b.eval("SIM_WASM = true");
    sim.step(a, 800); sim.step(b, 800);
    var ha = snap.stateHash(a.g), hb = snap.stateHash(b.g);
    if (ha.hash !== hb.hash) {
      var k = Object.keys(ha.fields).filter(function (f) { return ha.fields[f] !== hb.fields[f]; });
      check(false, "LCG WASM and JS differ in g." + k.join(", g."));
    }
    check(a.eval("window.PLEASAND_RNG.state") === b.eval("window.PLEASAND_RNG.state"), "LCG dice states differ");
    check(a.eval("simWho(g)") === "js" && b.eval("simWho(g)") === "wasm", "not played by the steps asked for");
  });

  test("wasm: imported JS RNG (mode 3 native + custom fallback) matches JS in draw count and state", function () {
    var sim = require("./sim.js");
    [true, false].forEach(function (asNative) {
      var a = sim.load(13, { gw: 272 }), b = sim.load(13, { gw: 272 });
      var setup = function (w, useWasm) {
        w.eval("SIM_WASM = " + useWasm + "; window.PLEASAND_RNG = null; var _s = 1337, _n = 0; var _fn = function () { _n++; _s = (Math.imul(_s, 1664525) + 1013904223) >>> 0; return _s / 4294967296; };" + (asNative ? " SIM_NATIVE_RND = _fn;" : "") + " Math.random = _fn; window._rngCount = function () { return _n; };");
        var g = w.g, M = w.MAT, gw = g.gw, gh = g.gh, x, y, i;
        for (i = 0; i < g.m.length; i++) { g.m[i] = M.EMPTY; g.T[i] = 20; g.lat[i] = 0; g.aux[i] = 0; g.vy[i] = 0; g.stamp[i] = 0; }
        /* buried 4-wide sand, water, oil, and plant bands to exercise skip_rnd */
        for (x = 0; x < gw; x++) g.m[(gh - 1) * gw + x] = M.STONE;
        for (y = gh - 7; y < gh - 1; y++) {
          var mat = y < gh - 5 ? M.WATER : y < gh - 3 ? M.OIL : y < gh - 2 ? M.SAND : M.PLANT;
          for (x = 8; x < 40; x++) g.m[y * gw + x] = mat;
          g.m[y * gw + 7] = M.STONE; g.m[y * gw + 40] = M.STONE;
        }
        /* warm air column under cool air to force air convection */
        for (y = 10; y < 18; y++) for (x = 8; x < 32; x++) g.T[y * gw + x] = y >= 14 ? 80 : 20;
        g.hm.set(g.m); g.ha.set(g.aux); g.hs.set(g.sh);
      };
      setup(a, false); setup(b, true);
      for (var k = 0; k < 20; k++) { a.sandStep(a.g); b.sandStep(b.g); }
      check(b.eval("simWho(g)") === (asNative ? "wasm" : "js"), (asNative ? "mode 3" : "custom RNG") + " unexpected engine: " + b.eval("simWho(g)"));
      var na = a.eval("window._rngCount()"), nb = b.eval("window._rngCount()");
      check(nb > 0, (asNative ? "mode 3" : "custom RNG") + " did not invoke RNG");
      check(na === nb, (asNative ? "mode 3" : "custom RNG") + " draw count differs: js=" + na + " wasm=" + nb);
      var ha = snap.stateHash(a.g), hb = snap.stateHash(b.g);
      if (ha.hash !== hb.hash) {
        var diff = Object.keys(ha.fields).filter(function (f) { return ha.fields[f] !== hb.fields[f]; });
        check(false, (asNative ? "mode 3" : "custom RNG") + " WASM and JS differ in g." + diff.join(", g."));
      }
    });
  });

  test("wasm: pressure search handles grids wider than 65535 and taller than 32767", function () {
    var sim = require("./sim.js");
    function checkDim(gw, gh, x0, y0) {
      [false, true].forEach(function (useWasm) {
        var w = sim.load(3, { gw: 16 });
        w.eval("SIM_WASM = " + useWasm + ";");
        var g = w.g, M = w.MAT, n = gw * gh;
        g.gw = gw; g.gh = gh;
        g.m = new Uint8Array(n); g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n);
        g.sh = new Uint8Array(n); g.vy = new Uint8Array(n); g.T = new Float32Array(n);
        g.T.fill(20); g.lat = new Float32Array(n); g.hm = new Uint8Array(n);
        g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
        g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
        g.dmask = null; g.bg = null;
        /* sealed U-bend whose top water sits at (x0, y0) and whose only lower supported outlet is (x0 + 2, y0 + 1) */
        var put = function (x, y, v) { g.m[y * gw + x] = v; };
        for (var dx = -1; dx <= 3; dx++) put(x0 + dx, y0 + 3, M.STONE);
        put(x0 - 1, y0, M.STONE); put(x0, y0, M.WATER); put(x0 + 1, y0, M.STONE);
        put(x0 - 1, y0 + 1, M.STONE); put(x0, y0 + 1, M.WATER); put(x0 + 1, y0 + 1, M.STONE); put(x0 + 3, y0 + 1, M.STONE);
        put(x0 - 1, y0 + 2, M.STONE); put(x0, y0 + 2, M.WATER); put(x0 + 1, y0 + 2, M.WATER); put(x0 + 2, y0 + 2, M.WATER); put(x0 + 3, y0 + 2, M.STONE);
        g.hm.set(g.m);
        w.sandStep(g);
        check(w.eval("simWho(g)") === (useWasm ? "wasm" : "js"),
          (useWasm ? "wasm" : "js") + " " + gw + "x" + gh + " pressure did not run expected engine");
        check(g.m[y0 * gw + x0] === M.EMPTY && g.m[(y0 + 1) * gw + (x0 + 2)] === M.WATER,
          (useWasm ? "wasm" : "js") + " " + gw + "x" + gh + " pressure failed to move (" + x0 + "," + y0 + ") to (" + (x0 + 2) + "," + (y0 + 1) + ")");
      });
    }
    checkDim(65540, 5, 65536, 1);
    checkDim(8, 32773, 2, 32768);
  });

  test("wasm: full-metal grid does not overflow fastList in JS or WASM", function () {
    var sim = require("./sim.js");
    var a = sim.load(1, { gw: 12 }), b = sim.load(1, { gw: 12 });
    var makeSmall = function (w, useWasm) {
      w.eval("SIM_WASM = " + useWasm + ";");
      var g = w.g, M = w.MAT, gw = 12, gh = 5, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.m.fill(M.METAL);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = new Float32Array(n); g.T.fill(20); g.T[0] = 200;
      g.lat = new Float32Array(n); g.hm = new Uint8Array(n); g.hm.set(g.m);
      g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = new Uint8Array(n); g.bg = null;
      w.heatStep(g);
    };
    makeSmall(a, false); makeSmall(b, true);
    check(b.eval("simWho(g)") === "wasm", "full-metal test did not run WASM");
    /* dmask sits right after fastList in WASM memory and must stay zero; every temperature must match and stay finite */
    for (var i = 0; i < 60; i++) {
      check(b.g.dmask[i] === 0, "WASM fastList overflow corrupted dmask at " + i);
      check(Number.isFinite(a.g.T[i]) && Number.isFinite(b.g.T[i]), "non-finite metal T at " + i);
      check(a.g.T[i] === b.g.T[i], "JS and WASM full-metal T differ at " + i + ": " + a.g.T[i] + " vs " + b.g.T[i]);
    }
    /* bottom-right cell should receive heat across the 8 fast passes (only reaches it if vertical pairs past index 60 ran) */
    check(b.g.T[59] > 20, "metal pairs past n were dropped (T[59]=" + b.g.T[59] + ")");
  });

  test("wasm: negative PRESS_SCAN runs zero pressure iterations in both JS and WASM", function () {
    var sim = require("./sim.js");
    var runOne = function (useWasm) {
      var w = sim.load(5, { gw: 12 });
      w.eval("SIM_WASM = " + useWasm + "; PRESS_SCAN = -1;");
      var g = w.g, M = w.MAT, gw = 12, gh = 5, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n);
      g.sh = new Uint8Array(n); g.vy = new Uint8Array(n); g.T = new Float32Array(n); g.T.fill(20);
      g.lat = new Float32Array(n); g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      var put = function (x, y, v) { g.m[y * gw + x] = v; };
      for (var dx = 1; dx <= 5; dx++) put(dx, 4, M.STONE);
      put(1, 1, M.STONE); put(2, 1, M.WATER); put(3, 1, M.STONE);
      put(1, 2, M.STONE); put(2, 2, M.WATER); put(3, 2, M.STONE); put(5, 2, M.STONE);
      put(1, 3, M.STONE); put(2, 3, M.WATER); put(3, 3, M.WATER); put(4, 3, M.WATER); put(5, 3, M.STONE);
      g.hm.set(g.m);
      w.sandStep(g);
      return { top: g.m[1 * gw + 2], out: g.m[2 * gw + 4], water: M.WATER, empty: M.EMPTY, who: w.eval("simWho(g)") };
    };
    var rj = runOne(false), rw = runOne(true);
    check(rw.who === "wasm", "negative PRESS_SCAN did not run WASM");
    check(rj.top === rj.water && rj.out === rj.empty, "JS moved water despite PRESS_SCAN = -1");
    check(rw.top === rj.top && rw.out === rj.out, "WASM moved water despite PRESS_SCAN = -1");
  });

  test("wasm: custom Math.random callbacks fall back cleanly and match JS", function () {
    var sim = require("./sim.js");
    /* 1. heat_step: vertical write from cell 0 must be visible to Math.random during cell 1 */
    var runHeat = function (useWasm) {
      var w = sim.load(1, { gw: 12 }), g = w.g, gw = 12, gh = 5, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n);
      g.sh = new Uint8Array(n); g.vy = new Uint8Array(n); g.T = new Float32Array(n); g.T.fill(20);
      g.lat = new Float32Array(n); g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      g.T[16] = 80; g.T[17] = 80;
      w.eval("SIM_WASM = " + useWasm + "; window.PLEASAND_RNG = null; window._draws = 0; Math.random = function () { window._draws++; if (window._draws === 7 && g.T[28] > 20) return 0.6; return 0.8; };");
      w.heatStep(g);
      return { who: w.eval("simWho(g)"), draws: w.eval("window._draws"), t17: g.T[17] };
    };
    var hj = runHeat(false), hw = runHeat(true);
    check(hw.draws === hj.draws && hw.t17 === hj.t17,
      "custom RNG heat observable writes diverged: js(draws=" + hj.draws + ", T[17]=" + hj.t17 + ") vs fallback(draws=" + hw.draws + ", T[17]=" + hw.t17 + ")");

    /* 1b. heat_step: mutating T[29] inside custom RNG callback must be seen by both JS and fallback */
    var runHeatMut = function (mode) {
      var w = sim.load(1, { gw: 12 }), g = w.g, gw = 12, gh = 5, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = mode === "scalar" ? new Uint8Array(new ArrayBuffer(n + 4), 1, n) : new Uint8Array(n);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n);
      g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = mode === "scalar" ? new Float32Array(new ArrayBuffer(n * 4 + 8), 4, n) : new Float32Array(n);
      g.T.fill(20);
      g.lat = new Float32Array(n); g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      g.T[16] = 80; g.T[17] = 80;
      w.eval("SIM_WASM = " + (mode === "wasm") + "; window.PLEASAND_RNG = null; window._draws = 0; Math.random = function () { window._draws++; if (window._draws === 7 && g.T[28] > 20) g.T[29] = 50; return 0.8; };");
      w.heatStep(g);
      return { who: w.eval("simWho(g)"), draws: w.eval("window._draws"), t29: g.T[29] };
    };
    var ms = runHeatMut("scalar"), mj = runHeatMut("js"), mw = runHeatMut("wasm");
    check(mj.draws === ms.draws && mj.t29 === ms.t29,
      "JS open-sky held stale b1 across callback: scalar(draws=" + ms.draws + ", T[29]=" + ms.t29 + ") vs js(draws=" + mj.draws + ", T[29]=" + mj.t29 + ")");
    check(mw.draws === ms.draws && mw.t29 === ms.t29,
      "fallback diverged on mutating callback: scalar(draws=" + ms.draws + ", T[29]=" + ms.t29 + ") vs fallback(draws=" + mw.draws + ", T[29]=" + mw.t29 + ")");

    /* 1c. heat_step: full Step-0 recount must complete before first mode-0 callback */
    var runRecount = function (useWasm) {
      var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 7, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n);
      g.sh = new Uint8Array(n); g.vy = new Uint8Array(n); g.T = new Float32Array(n); g.T.fill(20);
      g.lat = new Float32Array(n); g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      g.T[4] = 80; g.m[100] = M.STONE; /* hm[100] stays EMPTY */
      w.eval("SIM_WASM = " + useWasm + "; window.PLEASAND_RNG = null; Math.random = function () { return g.hm[100] === MAT.STONE ? 0 : 0.99; };");
      w.heatStep(g);
      return { who: w.eval("simWho(g)"), t4: g.T[4] };
    };
    var rj = runRecount(false), rw = runRecount(true);
    check(rw.t4 === rj.t4, "mode 0 saw unrecounted cell in WASM: js T[4]=" + rj.t4 + " vs wasm T[4]=" + rw.t4);

    /* 1d. heat_step: mode-0 callback edit to m[100] during Step 1 must NOT be recounted mid-step by WASM */
    var runMidEdit = function (useWasm) {
      var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 8, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n);
      g.sh = new Uint8Array(n); g.vy = new Uint8Array(n); g.T = new Float32Array(n); g.T.fill(20);
      g.lat = new Float32Array(n); g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      g.T[4] = 80;
      w.eval("SIM_WASM = " + useWasm + "; HEAT_KP.fill(0); HEAT_BK.fill(0); window.PLEASAND_RNG = null; window._ed = false; Math.random = function () { if (!window._ed) { window._ed = true; g.m[100] = MAT.WATER; g.T[100] = 30; } return 0.99; };");
      w.heatStep(g);
      return { who: w.eval("simWho(g)"), hm: g.hm[100], t: g.T[100] };
    };
    var mej = runMidEdit(false), mew = runMidEdit(true);
    check(mew.hm === mej.hm && mew.t === mej.t,
      "WASM recounted mid-step callback edit: js(hm=" + mej.hm + ", T=" + mej.t + ") vs wasm(hm=" + mew.hm + ", T=" + mew.t + ")");

    /* 1e. heat_step: mode-0 air fallback must re-read T[up] live after RNG callback mutates it */
    var runUpMut = function (useWasm) {
      var w = sim.load(1, { gw: 12 }), g = w.g, gw = 12, gh = 5, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n);
      g.sh = new Uint8Array(n); g.vy = new Uint8Array(n); g.T = new Float32Array(n); g.T.fill(20);
      g.lat = new Float32Array(n); g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      g.T[16] = 80;
      w.eval("SIM_WASM = " + useWasm + "; HEAT_KP.fill(0); HEAT_BK.fill(0); window.PLEASAND_RNG = null; window._c = 0; Math.random = function () { window._c++; if (window._c <= 2) return 0.99; if (window._c === 3) { g.T[4] = 85; return 0.6; } return 0.6; };");
      w.heatStep(g);
      return { who: w.eval("simWho(g)"), t4: g.T[4], t16: g.T[16] };
    };
    var umj = runUpMut(false), umw = runUpMut(true);
    check(umw.t4 === umj.t4 && umw.t16 === umj.t16,
      "WASM air fallback held stale T[up]: js=(" + umj.t4 + "," + umj.t16 + ") vs wasm=(" + umw.t4 + "," + umw.t16 + ")");

    /* 1f. heat_step Step 2: boiling water RNG callback mutating T[100]=400 must invalidate phase skips in both engines */
    [false, true].forEach(function (warmRow) {
      var runBoil = function (mode) {
        var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 8, n = gw * gh;
        g.gw = gw; g.gh = gh;
        g.m = mode === "scalar" ? new Uint8Array(new ArrayBuffer(n + 4), 1, n) : new Uint8Array(n);
        g.m.fill(M.STONE);
        g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
        g.T = mode === "scalar" ? new Float32Array(new ArrayBuffer(n * 4 + 8), 4, n) : new Float32Array(n);
        g.T.fill(20);
        g.lat = new Float32Array(n); g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
        g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
        g.dmask = null; g.bg = null;
        g.m[5] = M.WATER; g.T[5] = 900;
        g.m[100] = M.WOOD; g.T[100] = 20;
        if (warmRow) g.T[111] = 25;
        g.hm.set(g.m);
        w.eval("SIM_WASM = " + (mode === "wasm") + ";" + (mode === "scalar" ? " heatColdRow = function () { return 0; };" : "") +
          " window.PLEASAND_RNG = null; Math.random = function () { g.T[100] = 400; return 0.99; };");
        w.heatStep(g);
        return { who: w.eval("simWho(g)"), m100: g.m[100], t100: g.T[100], ember: M.EMBER };
      };
      var bs = runBoil("scalar"), bj = runBoil("js"), bw = runBoil("wasm");
      check(bs.m100 === bs.ember, "scalar oracle did not ignite callback-heated wood");
      check(bj.m100 === bs.m100 && bw.m100 === bs.m100,
        "boil callback phase skip stale (warmRow=" + warmRow + "): scalar=" + bs.m100 + " js=" + bj.m100 + " wasm=" + bw.m100);
    });

    /* 2. sand_step: buried water word must not clear all 4 vy bytes before first js_rnd callback */
    var runSand = function (useWasm) {
      var w = sim.load(1, { gw: 12 }), g = w.g, M = w.MAT, gw = 12, gh = 5, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.m.fill(M.STONE);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      for (var k = 28; k < 32; k++) { g.m[k] = M.WATER; g.vy[k] = 3; }
      g.hm.set(g.m);
      w.eval("SIM_WASM = " + useWasm + "; window.PLEASAND_RNG = null; window._seen = null; Math.random = function () { if (window._seen === null) window._seen = [g.vy[28], g.vy[29], g.vy[30], g.vy[31]]; return 0.5; };");
      w.sandStep(g);
      return { who: w.eval("simWho(g)"), seen: w.eval("window._seen") };
    };
    var sj = runSand(false), sw = runSand(true);
    check(JSON.stringify(sw.seen) === JSON.stringify(sj.seen),
      "mode 0 buried liquid vy snapshot diverged: js=" + JSON.stringify(sj.seen) + " vs wasm=" + JSON.stringify(sw.seen));

    /* 3. sand_step: mode-0 callback inspecting pmark agrees between JS and WASM */
    var runPressMemo = function (useWasm) {
      var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 7, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.m.fill(M.STONE);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      [3, 7, 11].forEach(function (x) { g.m[0 * gw + x] = M.EMPTY; g.m[1 * gw + x] = M.WATER; });
      g.m[2 * gw + 3] = M.WATER; g.m[2 * gw + 11] = M.WATER;
      for (var x = 3; x <= 11; x++) g.m[3 * gw + x] = M.WATER;
      g.T[35] = 80;
      g.hm.set(g.m);
      w.eval("SIM_WASM = " + useWasm + "; window.PLEASAND_RNG = null; Math.random = function () { return g.pmark[19] >= 3 ? 0 : 0.99; };");
      w.sandStep(g);
      return { who: w.eval("simWho(g)"), t19: g.T[19] };
    };
    var pmj = runPressMemo(false), pmw = runPressMemo(true);
    check(pmw.t19 === pmj.t19, "mode 0 pressure memo diverged: js T[19]=" + pmj.t19 + " vs wasm T[19]=" + pmw.t19);

    /* 3b. pure-RNG sandStep followed by mode-0 heatStep must leave identical pgen/pmark in JS, WASM, and HEAD */
    var runPressSeq = function (useWasm) {
      var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 7, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.m.fill(M.STONE);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      [3, 7, 11].forEach(function (x) { g.m[0 * gw + x] = M.EMPTY; g.m[1 * gw + x] = M.WATER; });
      g.m[2 * gw + 3] = M.WATER; g.m[2 * gw + 11] = M.WATER;
      for (var x = 3; x <= 11; x++) g.m[3 * gw + x] = M.WATER;
      g.hm.set(g.m);
      w.eval("SIM_WASM = " + useWasm + ";");
      w.sandStep(g);
      var who1 = w.eval("simWho(g)"), pgen1 = g.pgen, pm19 = g.pmark[19];
      g.m[4] = M.EMPTY; g.hm[4] = M.EMPTY; g.T[3] = 80;
      w.eval("window.PLEASAND_RNG = null; Math.random = function () { return g.pmark[19] >= 3 ? 0 : 0.99; };");
      w.heatStep(g);
      return { who: who1, pgen1: pgen1, pm19: pm19, t3: g.T[3] };
    };
    var psqj = runPressSeq(false), psqw = runPressSeq(true);
    check(psqw.who === "wasm", "pressure pgen/pmark transition test did not run WASM");
    check(psqj.pgen1 === 3 && psqw.pgen1 === 3 && psqj.pm19 === 3 && psqw.pm19 === 3 && psqw.t3 === psqj.t3,
      "pressure memo left different pgen/pmark across engines: js=" + JSON.stringify(psqj) + " wasm=" + JSON.stringify(psqw));

    /* 4. sandPressure: mode-0 callback inspecting g.pstack[0] sees linear index in BOTH JS and WASM,
          even after an earlier pure-RNG sand step */
    var runPstack = function (useWasm) {
      var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 6, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.m.fill(M.STONE);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      /* Step A: pure-RNG sand step with sealed water at 18 leaves linear index 18 in pstack[0] */
      g.m[2] = M.EMPTY; g.m[18] = M.WATER; g.hm.set(g.m);
      w.eval("SIM_WASM = " + useWasm + ";");
      w.sandStep(g);
      var whoA = w.eval("simWho(g)"), pureP0 = g.pstack[0];
      /* Step B: switch to mode 0 and run sandStep with sealed water at 18 and outlet-bearing water at 26 */
      g.m.fill(M.STONE); g.vy.fill(0); g.stamp.fill(0);
      g.m[2] = M.EMPTY; g.m[18] = M.WATER;
      g.m[10] = M.EMPTY; g.m[26] = M.WATER;
      g.m[42] = M.WATER; g.m[41] = M.EMPTY; g.m[43] = M.EMPTY;
      g.hm.set(g.m);
      w.eval("window.PLEASAND_RNG = null; Math.random = function () { return g.pstack[0] === 18 ? 0.1 : 0.9; };");
      w.sandStep(g);
      return { who: whoA, pureP0: pureP0, p0: g.pstack[0], m41: g.m[41], m43: g.m[43], water: M.WATER };
    };
    var psj = runPstack(false), psw = runPstack(true);
    check(psw.who === "wasm", "mode-0 pstack test did not run WASM");
    check(psj.pureP0 === 18 && psw.pureP0 === 18,
      "pure-RNG sand step left packed pstack[0]: js=" + psj.pureP0 + " wasm=" + psw.pureP0);
    check(psw.m41 === psj.m41 && psw.m43 === psj.m43 && psw.p0 === psj.p0,
      "mode-0 sandPressure pstack diverged: js=" + JSON.stringify(psj) + " wasm=" + JSON.stringify(psw));

    /* 5. fastList: mode-0 callback sees HEAD-compatible linear edge format (0, not packed 0xc0000000) */
    var runFastFmt = function (mode) {
      var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 6, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = mode === "scalar" ? new Uint8Array(new ArrayBuffer(n + 4), 1, n) : new Uint8Array(n);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = mode === "scalar" ? new Float32Array(new ArrayBuffer(n * 4 + 8), 4, n) : new Float32Array(n);
      g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      g.m[0] = M.METAL; g.m[1] = M.METAL; g.m[16] = M.METAL; g.T[10] = 80;
      g.hm.set(g.m);
      w.eval("SIM_WASM = " + (mode === "wasm") + "; window.PLEASAND_RNG = null; Math.random = function () { return g.fastList[0] === 0 ? 0 : 0.99; };");
      w.heatStep(g);
      return { who: w.eval("simWho(g)"), fl0: g.fastList[0], t9: g.T[9] };
    };
    var ffj = runFastFmt("js"), ffw = runFastFmt("wasm");
    check(ffj.fl0 === 0 && ffw.fl0 === 0 && ffj.t9 === ffw.t9,
      "fastList[0] format diverged from HEAD: js=" + JSON.stringify(ffj) + " wasm=" + JSON.stringify(ffw));

    /* 5b. nested JS heatStepJs during RNG callback must not overwrite outer step's metal overflow edges */
    var runNestedMetal = function (nested) {
      var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 12, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.m.fill(M.METAL);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      g.m[190] = M.EMPTY; g.m[191] = M.EMPTY; g.T[190] = 80; g.T[128] = 200;
      g.hm.set(g.m);
      if (nested) {
        w.eval("SIM_WASM = false; window.PLEASAND_RNG = null; window._nh = false; Math.random = function () { if (!window._nh) { window._nh = true; var g2 = { gw: 8, gh: 8, m: new Uint8Array(64).fill(MAT.METAL), T: new Float32Array(64).fill(20), lat: new Float32Array(64), aux: new Uint8Array(64), sh: new Uint8Array(64), vy: new Uint8Array(64), stamp: new Uint32Array(64), hm: new Uint8Array(64).fill(MAT.METAL), ha: new Uint8Array(64), hs: new Uint8Array(64), fastList: new Int32Array(64), dmask: null }; heatStepJs(g2); } return 0.99; };");
      } else {
        w.eval("SIM_WASM = false; window.PLEASAND_RNG = null; Math.random = function () { return 0.99; };");
      }
      w.heatStep(g);
      return g.T[128];
    };
    var nmRef = runNestedMetal(false), nmNest = runNestedMetal(true);
    check(nmNest === nmRef, "nested heatStepJs corrupted outer metal overflow: ref=" + nmRef + " nested=" + nmNest);

    /* 5c. nested JS heatStepJs must not overwrite outer step's row-skip flags */
    var runNestedPhase = function (nested) {
      var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 6, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.m.fill(M.STONE);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      g.m[4] = M.WOOD; g.T[4] = 400;
      g.m[52] = M.EMPTY; g.m[53] = M.EMPTY; g.T[52] = 80;
      g.hm.set(g.m);
      var inner = nested ? "if (!window._np) { window._np = true; var g2 = { gw: 16, gh: 6, m: new Uint8Array(96).fill(MAT.STONE), T: new Float32Array(96).fill(20), lat: new Float32Array(96), aux: new Uint8Array(96), sh: new Uint8Array(96), vy: new Uint8Array(96), stamp: new Uint32Array(96), hm: new Uint8Array(96).fill(MAT.STONE), ha: new Uint8Array(96), hs: new Uint8Array(96), fastList: new Int32Array(96), dmask: null }; heatStepJs(g2); }" : "";
      w.eval("SIM_WASM = false; HEAT_KP.fill(0); HEAT_BK.fill(0); window.PLEASAND_RNG = null; window._np = false; Math.random = function () { " + inner + " return 0.99; };");
      w.heatStep(g);
      return { m4: g.m[4], ember: M.EMBER };
    };
    var npRef = runNestedPhase(false), npNest = runNestedPhase(true);
    check(npRef.m4 === npRef.ember && npNest.m4 === npRef.m4,
      "nested heatStepJs corrupted outer row-skip flags: ref=" + npRef.m4 + " nested=" + npNest.m4);

    /* 5d. nested WASM heatStep(other) inside mode-0 RNG callback must not evict/corrupt outer live memory */
    var runNestedWasm = function (useWasm) {
      var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 6, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.m.fill(M.STONE);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      g.m[6] = M.EMPTY; g.m[7] = M.EMPTY; g.T[6] = 80;
      g.hm.set(g.m);
      w.eval("SIM_WASM = " + useWasm + "; window.PLEASAND_RNG = null; window._nwDone = false; window._g2 = { gw: 16, gh: 6, m: new Uint8Array(96).fill(MAT.STONE), T: new Float32Array(96).fill(40), lat: new Float32Array(96), aux: new Uint8Array(96), sh: new Uint8Array(96), vy: new Uint8Array(96), stamp: new Uint32Array(96), hm: new Uint8Array(96).fill(MAT.STONE), ha: new Uint8Array(96), hs: new Uint8Array(96), pmark: new Uint32Array(96), pstack: new Int32Array(96), fastList: new Int32Array(96), pressList: new Int32Array(12), dmask: null, bg: null }; Math.random = function () { if (!window._nwDone) { window._nwDone = true; heatStep(window._g2); } return 0.99; };");
      w.heatStep(g);
      return { who: w.eval("simWho(g)"), innerT6: w.eval("window._g2.T[6]"), outerT6: g.T[6], hash: snap.stateHash(g).hash };
    };
    var nwj = runNestedWasm(false), nww = runNestedWasm(true);
    check(nww.innerT6 === nwj.innerT6 && nww.outerT6 === nwj.outerT6 && nww.hash === nwj.hash,
      "nested heatStep corrupted memory: js=" + JSON.stringify(nwj) + " wasm=" + JSON.stringify(nww));

    /* 5e. nested heatStep(other) inside a live pure-RNG WASM js_boom import exercises SIM_BUSY directly */
    var runNestedBusy = function (useWasm) {
      var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 6, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.m.fill(M.STONE);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      g.m[36] = M.FIRE; g.m[37] = M.GUNPOWDER; g.hm.set(g.m);
      w.eval("SIM_WASM = " + useWasm + "; window._nbDone = false; window._nbBusy = false; window._nbKeptG = false; window._g2 = { gw: 16, gh: 6, m: new Uint8Array(96).fill(MAT.STONE), T: new Float32Array(96).fill(40), lat: new Float32Array(96), aux: new Uint8Array(96), sh: new Uint8Array(96), vy: new Uint8Array(96), stamp: new Uint32Array(96), hm: new Uint8Array(96).fill(MAT.STONE), ha: new Uint8Array(96), hs: new Uint8Array(96), pmark: new Uint32Array(96), pstack: new Int32Array(96), fastList: new Int32Array(96), pressList: new Int32Array(12), dmask: null, bg: null }; var _origBoom = sandBoom; sandBoom = function (gg, jj) { if (!window._nbDone) { window._nbDone = true; window._nbBusy = SIM_BUSY; heatStep(window._g2); window._nbKeptG = !SIM || SIM.g === gg; } return _origBoom(gg, jj); };");
      w.sandStep(g);
      return { who: w.eval("simWho(g)"), done: w.eval("window._nbDone"), busy: w.eval("window._nbBusy"), keptG: w.eval("window._nbKeptG"), innerT6: w.eval("window._g2.T[6]"), hash: snap.stateHash(g).hash };
    };
    var nbj = runNestedBusy(false), nbw = runNestedBusy(true);
    check(nbw.who === "wasm" && nbj.done && nbw.done && nbw.busy && nbw.keptG,
      "live WASM SIM_BUSY test did not run boom inside busy WASM or rebound g2: " + JSON.stringify(nbw));
    check(nbw.innerT6 === nbj.innerT6 && nbw.hash === nbj.hash,
      "live WASM SIM_BUSY nested heatStep diverged: js=" + JSON.stringify(nbj) + " wasm=" + JSON.stringify(nbw));

    /* 5f. nested WASM step inside a JS fallback (sandStep, standalone heatStep, AND drawWorld) must not grow memory and detach outer views */
    var runFallbackDetach = function (useWasm) {
      var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 6, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.m.fill(M.STONE);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      g.m[36] = M.FIRE; g.hm.set(g.m);
      w.eval("SIM_WASM = " + useWasm + ";");
      w.heatStep(g);
      w.eval("var _savedRng = window.PLEASAND_RNG, _savedRnd = Math.random, _fired = false; window.PLEASAND_RNG = null; var _g32 = { gw: 32, gh: 6, m: new Uint8Array(192).fill(MAT.STONE), T: new Float32Array(192).fill(20), lat: new Float32Array(192), aux: new Uint8Array(192), sh: new Uint8Array(192), vy: new Uint8Array(192), stamp: new Uint32Array(192), hm: new Uint8Array(192).fill(MAT.STONE), ha: new Uint8Array(192), hs: new Uint8Array(192), pmark: new Uint32Array(192), pstack: new Int32Array(192), fastList: new Int32Array(192), pressList: new Int32Array(12), dmask: null, bg: null }; Math.random = function () { if (!_fired) { _fired = true; window.PLEASAND_RNG = _savedRng; var _cur = Math.random; Math.random = _savedRnd; heatStep(_g32); Math.random = _cur; window.PLEASAND_RNG = null; } return 0; };");
      w.sandStep(g);
      var m36 = g.m[36];
      /* standalone heatStep fallback nesting */
      var w2 = sim.load(1, { gw: 16 }), g2 = w2.g;
      g2.gw = gw; g2.gh = gh;
      g2.m = new Uint8Array(n); g2.m.fill(M.STONE);
      g2.stamp = new Uint32Array(n); g2.aux = new Uint8Array(n); g2.sh = new Uint8Array(n); g2.vy = new Uint8Array(n);
      g2.T = new Float32Array(n); g2.T.fill(20); g2.lat = new Float32Array(n);
      g2.hm = new Uint8Array(n); g2.ha = new Uint8Array(n); g2.hs = new Uint8Array(n);
      g2.pmark = new Uint32Array(n); g2.pstack = new Int32Array(n); g2.fastList = new Int32Array(n);
      g2.dmask = null; g2.bg = null;
      g2.m[6] = M.EMPTY; g2.m[7] = M.EMPTY; g2.T[6] = 80; g2.hm.set(g2.m);
      w2.eval("SIM_WASM = " + useWasm + "; HEAT_KP.fill(0); HEAT_BK.fill(0);");
      w2.heatStep(g2);
      g2.T[6] = 80; g2.T[7] = 20;
      w2.eval("var _sr2 = window.PLEASAND_RNG, _sd2 = Math.random, _f2 = false; window.PLEASAND_RNG = null; var _g32b = { gw: 32, gh: 6, m: new Uint8Array(192).fill(MAT.STONE), T: new Float32Array(192).fill(20), lat: new Float32Array(192), aux: new Uint8Array(192), sh: new Uint8Array(192), vy: new Uint8Array(192), stamp: new Uint32Array(192), hm: new Uint8Array(192).fill(MAT.STONE), ha: new Uint8Array(192), hs: new Uint8Array(192), pmark: new Uint32Array(192), pstack: new Int32Array(192), fastList: new Int32Array(192), pressList: new Int32Array(12), dmask: null, bg: null }; Math.random = function () { if (!_f2) { _f2 = true; window.PLEASAND_RNG = _sr2; var _c2 = Math.random; Math.random = _sd2; heatStep(_g32b); Math.random = _c2; window.PLEASAND_RNG = null; } return 0; };");
      w2.heatStep(g2);
      var t6 = g2.T[6], t7 = g2.T[7];
      /* drawWorld JS fallback nesting */
      var w3 = sim.load(1, { gw: 16 }), g3 = w3.g;
      g3.m.fill(M.STONE); g3.m[36] = M.FIRE; g3.m[37] = M.FIRE; g3.hm.set(g3.m);
      w3.eval("SIM_WASM = " + useWasm + ";");
      w3.heatStep(g3);
      w3.eval("var _sr3 = window.PLEASAND_RNG, _sd3 = Math.random, _f3 = false; window.PLEASAND_RNG = null; var _g32c = { gw: 32, gh: 6, m: new Uint8Array(192).fill(MAT.STONE), T: new Float32Array(192).fill(20), lat: new Float32Array(192), aux: new Uint8Array(192), sh: new Uint8Array(192), vy: new Uint8Array(192), stamp: new Uint32Array(192), hm: new Uint8Array(192).fill(MAT.STONE), ha: new Uint8Array(192), hs: new Uint8Array(192), pmark: new Uint32Array(192), pstack: new Int32Array(192), fastList: new Int32Array(192), pressList: new Int32Array(12), dmask: null, bg: null }; Math.random = function () { if (!_f3) { _f3 = true; window.PLEASAND_RNG = _sr3; var _c3 = Math.random; Math.random = _sd3; heatStep(_g32c); Math.random = _c3; window.PLEASAND_RNG = null; } return 0.5; };");
      var hot = w3.drawWorld(g3, true);
      /* drawWorld thermal path fallback nesting with WebGL-backed px and burning peasant */
      var w4 = sim.load(1, { gw: 16 }), g4 = w4.g;
      g4.m.fill(M.STONE); g4.T.fill(500); g4.hm.set(g4.m);
      g4.peasants = g4.peasants.slice(0, 1); g4.peasants[0].x = 4; g4.peasants[0].y = 4; g4.peasants[0].fire = 10; g4.peasants[0].dead = 0;
      w4.eval("SIM_WASM = " + useWasm + "; GLR = {};");
      w4.drawWorld(g4, true);
      g4.thermal = 1;
      w4.eval("var _sr4 = window.PLEASAND_RNG, _sd4 = Math.random; window._f4 = false; window.PLEASAND_RNG = null; var _g32d = { gw: 64, gh: 186, m: new Uint8Array(11904).fill(MAT.STONE), T: new Float32Array(11904).fill(20), lat: new Float32Array(11904), aux: new Uint8Array(11904), sh: new Uint8Array(11904), vy: new Uint8Array(11904), stamp: new Uint32Array(11904), hm: new Uint8Array(11904).fill(MAT.STONE), ha: new Uint8Array(11904), hs: new Uint8Array(11904), pmark: new Uint32Array(11904), pstack: new Int32Array(11904), fastList: new Int32Array(11904), pressList: new Int32Array(12), dmask: null, bg: null }; Math.random = function () { if (!window._f4) { window._f4 = true; window.PLEASAND_RNG = _sr4; var _c4 = Math.random; Math.random = _sd4; heatStep(_g32d); Math.random = _c4; window.PLEASAND_RNG = null; } return 0.5; };");
      w4.drawWorld(g4, true);
      return { m36: m36, ash: M.ASH, t6: t6, t7: t7, hot: hot, px36: g3.px[36], px37: g3.px[37], f4: w4.eval("window._f4"), thermPx0: g4.px[0] };
    };
    var fdj = runFallbackDetach(false), fdw = runFallbackDetach(true);
    check(fdj.m36 === fdj.ash && fdw.m36 === fdj.m36 && fdj.t7 === 80 && fdw.t6 === fdj.t6 && fdw.t7 === fdj.t7 &&
          fdj.hot >= 2 && fdw.hot === fdj.hot && fdw.px36 === fdj.px36 && fdw.px37 === fdj.px37 &&
          fdj.f4 && fdw.f4 && fdj.thermPx0 !== 0 && fdw.thermPx0 === fdj.thermPx0,
      "nested WASM step inside JS fallback detached outer views: js=" + JSON.stringify(fdj) + " wasm=" + JSON.stringify(fdw));

    /* 5g. earlier WASM heatStep must not alter g.pressList.length seen by a later custom RNG fallback */
    var runPressListLen = function (useWasm) {
      var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 6, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.m.fill(M.STONE);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      g.m[36] = M.FIRE; g.hm.set(g.m);
      w.eval("SIM_WASM = " + useWasm + ";");
      w.heatStep(g);
      w.eval("window.PLEASAND_RNG = null; Math.random = function () { return g.pressList.length === 12 ? 0 : 0.99; };");
      w.sandStep(g);
      return { plen: g.pressList.length, m36: g.m[36], ash: M.ASH };
    };
    var plj = runPressListLen(false), plw = runPressListLen(true);
    check(plj.plen === 12 && plw.plen === 12 && plj.m36 === plj.ash && plw.m36 === plj.m36,
      "WASM bind changed g.pressList.length: js=" + JSON.stringify(plj) + " wasm=" + JSON.stringify(plw));

    /* 5h. native-RNG detector must reject custom functions containing [native code] comments or bound functions */
    (function () {
      var origRand = Math.random;
      try {
        Math.random = function () { "use strict"; /* [native code] */ return this === undefined ? 0 : 0.99; };
        var wj = sim.load(1, { gw: 16 }), ww = sim.load(1, { gw: 16 });
        var runFake = function (w, useWasm) {
          var g = w.g, M = w.MAT, gw = 16, gh = 6, n = gw * gh;
          g.gw = gw; g.gh = gh;
          g.m = new Uint8Array(n); g.m.fill(M.STONE);
          g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
          g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
          g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
          g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
          g.dmask = null; g.bg = null;
          g.m[20] = M.EMPTY; g.m[36] = M.EMPTY; g.T[36] = 100; g.hm.set(g.m);
          w.eval("SIM_WASM = " + useWasm + "; HEAT_KP.fill(0); HEAT_BK.fill(0); window.PLEASAND_RNG = null; Math.random = globalThis.Math.random;");
          w.heatStep(g);
          return { nat: w.eval("SIM_NATIVE_RND === null"), t20: g.T[20], t36: g.T[36] };
        };
        var fj = runFake(wj, false), fw = runFake(ww, true);
        check(fw.nat && fj.t20 === 100 && fw.t20 === fj.t20 && fw.t36 === fj.t36,
          "native-RNG detector accepted forged [native code] comment: js=" + JSON.stringify(fj) + " wasm=" + JSON.stringify(fw));
      } finally {
        Math.random = origRand;
      }
    })();

    /* 6. mid-step HEAT_SRC (on both warm AND ambient stone), HEAT_HI lowering, and SAND_CLEAN snapshot in mode 0 */
    var runSolidSrc = function (mode) {
      var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 6, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = mode === "scalar" ? new Uint8Array(new ArrayBuffer(n + 4), 1, n) : new Uint8Array(n);
      g.m.fill(M.INERT);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = mode === "scalar" ? new Float32Array(new ArrayBuffer(n * 4 + 8), 4, n) : new Float32Array(n);
      g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      g.m[10] = M.EMPTY; g.m[11] = M.EMPTY; g.T[10] = 80;
      for (var sx = 36; sx <= 39; sx++) g.m[sx] = M.STONE;
      g.T[36] = 50;
      g.m[52] = M.STONE; /* ambient stone in later row */
      g.hm.set(g.m);
      w.eval("SIM_WASM = " + (mode === "wasm") + "; HEAT_KP.fill(0); HEAT_BK.fill(0);" +
        (mode === "scalar" ? " heatColdRow = function () { return 0; };" : "") +
        " window.PLEASAND_RNG = null; Math.random = function () { HEAT_SRC[MAT.STONE] = 900; HEAT_POW[MAT.STONE] = 1000; return 0.99; };");
      w.heatStep(g);
      return { who: w.eval("simWho(g)"), t36: g.T[36], t52: g.T[52] };
    };
    var sss = runSolidSrc("scalar"), ssj = runSolidSrc("js"), ssw = runSolidSrc("wasm");
    check(sss.t36 > 500 && ssj.t36 === sss.t36 && ssw.t36 === sss.t36 && sss.t52 > 500 && ssj.t52 === sss.t52 && ssw.t52 === sss.t52,
      "mid-step HEAT_SRC mutation diverged: scalar=" + JSON.stringify(sss) + " js=" + JSON.stringify(ssj) + " wasm=" + JSON.stringify(ssw));

    var runMidHiAndClean = function (mode) {
      var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 6, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = mode === "scalar" ? new Uint8Array(new ArrayBuffer(n + 4), 1, n) : new Uint8Array(n);
      g.m.fill(M.STONE);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = mode === "scalar" ? new Float32Array(new ArrayBuffer(n * 4 + 8), 4, n) : new Float32Array(n);
      g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      g.m[6] = M.EMPTY; g.m[7] = M.EMPTY; g.T[6] = 80;
      g.m[52] = M.WOOD; g.T[52] = 50;
      g.m[54] = M.FIRE; g.sh[54] = 0; g.T[54] = 700;
      g.hm.set(g.m);
      w.eval("SIM_WASM = " + (mode === "wasm") + "; HEAT_KP.fill(0); HEAT_BK.fill(0);" +
        (mode === "scalar" ? " heatColdRow = function () { return 0; };" : "") +
        " window.PLEASAND_RNG = null; Math.random = function () { HEAT_HI[MAT.WOOD] = 40; SAND_CLEAN = 0; return 0.99; };");
      w.heatStep(g);
      return { who: w.eval("simWho(g)"), m52: g.m[52], ember: M.EMBER, t54: g.T[54] };
    };
    var hcs = runMidHiAndClean("scalar"), hcj = runMidHiAndClean("js"), hcw = runMidHiAndClean("wasm");
    check(hcs.m52 === hcs.ember && hcj.m52 === hcs.m52 && hcw.m52 === hcs.m52 && hcj.t54 === hcs.t54 && hcw.t54 === hcs.t54,
      "mid-step HEAT_HI/SAND_CLEAN diverged: scalar=" + JSON.stringify(hcs) + " js=" + JSON.stringify(hcj) + " wasm=" + JSON.stringify(hcw));

    /* 7. WASM SIMD vertical conduction (pure RNG, solid_word_sl -> cond_vert_f64x2) must not quiet an untouched signaling NaN in T[dn] */
    var runSnan = function (useWasm, nanBits) {
      var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 6, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.m.fill(M.STONE);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      /* interior uniform STONE word 36..39 with row below 52..55 also uniform STONE; lane 0 conducts (80 vs 20), lane 1 has untouched NaN */
      g.T[36] = 80;
      new Uint32Array(g.T.buffer, g.T.byteOffset, n)[53] = nanBits;
      g.hm.set(g.m);
      w.eval("SIM_WASM = " + useWasm + ";");
      w.heatStep(g);
      return { who: w.eval("simWho(g)"), fin: new Uint32Array(g.T.buffer, g.T.byteOffset, n)[53], t36: g.T[36], t52: g.T[52] };
    };
    var snqj = runSnan(false, 0x7fc01234), snqw = runSnan(true, 0x7fc01234);
    check(snqw.who === "wasm", "qNaN SIMD test did not run WASM");
    check(snqj.t36 !== 80 && snqw.t36 === snqj.t36 && snqw.t52 === snqj.t52 && snqj.fin === 0x7fc01234 && snqw.fin === 0x7fc01234,
      "WASM SIMD vertical conduction altered untouched qNaN: js=" + JSON.stringify(snqj) + " wasm=" + JSON.stringify(snqw));
    var snsj = runSnan(false, 0x7f801234), snsw = runSnan(true, 0x7f801234);
    check(snsw.who === "wasm" && snsw.t36 === snsj.t36 && snsw.t52 === snsj.t52 && snsw.fin === snsj.fin,
      "WASM SIMD vertical conduction diverged on sNaN: js=" + JSON.stringify(snsj) + " wasm=" + JSON.stringify(snsw));
    /* helper-boundary check on checked WASM builds: cond_vert_f64x2 itself must preserve untouched sNaN 0x7f801234 before row 3 runs */
    (function () {
      var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 6, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.m.fill(M.STONE);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.hm.set(g.m); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      w.eval("SIM_WASM = true;");
      w.heatStep(g);
      var hasTestCondVert = w.eval("SIM && typeof SIM.ex.sim_test_cond_vert === 'function'");
      if (process.env.PLEASAND_REQUIRE_CHECKED) {
        check(hasTestCondVert, "PLEASAND_REQUIRE_CHECKED is set but sim_test_cond_vert export is missing");
      }
      if (hasTestCondVert) {
        g.T.fill(20); g.T[36] = 80;
        new Uint32Array(g.T.buffer, g.T.byteOffset, n)[53] = 0x7f801234;
        w.eval("SIM.ex.sim_test_cond_vert(36, 52, 0.25, 0.5);");
        var gotBits = new Uint32Array(g.T.buffer, g.T.byteOffset, n)[53];
        check(g.T[36] < 80 && g.T[52] > 20 && gotBits === 0x7f801234,
          "cond_vert_f64x2 quieted untouched sNaN lane: t36=" + g.T[36] + " t52=" + g.T[52] + " bits=0x" + gotBits.toString(16));
      }
    })();

    /* 8. custom Math.random receiver (this._calls), mid-step Math.random replacement, mid-step g.pgen read, and replacing HEAT_SRC object */
    var runCustomRngEdge = function (useWasm) {
      /* 8a. strict callback reading `this._calls` during sandStep */
      var w1 = sim.load(1, { gw: 16 }), g1 = w1.g, M = w1.MAT, gw = 16, gh = 6, n = gw * gh;
      g1.gw = gw; g1.gh = gh;
      g1.m = new Uint8Array(n); g1.m.fill(M.STONE);
      g1.stamp = new Uint32Array(n); g1.aux = new Uint8Array(n); g1.sh = new Uint8Array(n); g1.vy = new Uint8Array(n);
      g1.T = new Float32Array(n); g1.T.fill(20); g1.lat = new Float32Array(n);
      g1.hm = new Uint8Array(n); g1.ha = new Uint8Array(n); g1.hs = new Uint8Array(n);
      g1.pmark = new Uint32Array(n); g1.pstack = new Int32Array(n); g1.fastList = new Int32Array(n);
      g1.dmask = null; g1.bg = null;
      g1.m[2] = M.EMPTY; g1.m[18] = M.WATER; g1.hm.set(g1.m);
      w1.eval("SIM_WASM = " + useWasm + "; window.PLEASAND_RNG = null; Math._calls = 0; Math.random = function () { 'use strict'; this._calls++; return 0.99; };");
      w1.sandStep(g1);
      var calls = w1.eval("Math._calls");
      /* 8b. replacing Math.random on first roll in heatStep (JS captures rnd at entry) */
      var w2 = sim.load(1, { gw: 16 }), g2 = w2.g;
      g2.gw = gw; g2.gh = gh;
      g2.m = new Uint8Array(n); g2.m.fill(M.STONE);
      g2.stamp = new Uint32Array(n); g2.aux = new Uint8Array(n); g2.sh = new Uint8Array(n); g2.vy = new Uint8Array(n);
      g2.T = new Float32Array(n); g2.T.fill(20); g2.lat = new Float32Array(n);
      g2.hm = new Uint8Array(n); g2.ha = new Uint8Array(n); g2.hs = new Uint8Array(n);
      g2.pmark = new Uint32Array(n); g2.pstack = new Int32Array(n); g2.fastList = new Int32Array(n);
      g2.dmask = null; g2.bg = null;
      g2.m[2] = M.EMPTY; g2.m[3] = M.EMPTY; g2.T[2] = 80;
      g2.m[34] = M.EMPTY; g2.m[35] = M.EMPTY; g2.T[34] = 80;
      g2.hm.set(g2.m);
      w2.eval("SIM_WASM = " + useWasm + "; HEAT_KP.fill(0); HEAT_BK.fill(0); window.PLEASAND_RNG = null; Math.random = function () { Math.random = function () { return 0; }; return 0.99; };");
      w2.heatStep(g2);
      var t34 = g2.T[34], t35 = g2.T[35];
      /* 8c. custom Math.random inspecting g.pgen chooses the same pressure outlet */
      var w3 = sim.load(1, { gw: 16 }), g3 = w3.g;
      g3.gw = gw; g3.gh = gh;
      g3.m = new Uint8Array(n); g3.m.fill(M.STONE);
      g3.stamp = new Uint32Array(n); g3.aux = new Uint8Array(n); g3.sh = new Uint8Array(n); g3.vy = new Uint8Array(n);
      g3.T = new Float32Array(n); g3.T.fill(20); g3.lat = new Float32Array(n);
      g3.hm = new Uint8Array(n); g3.ha = new Uint8Array(n); g3.hs = new Uint8Array(n);
      g3.pmark = new Uint32Array(n); g3.pstack = new Int32Array(n); g3.fastList = new Int32Array(n);
      g3.dmask = null; g3.bg = null;
      g3.m[1 * gw + 5] = M.EMPTY; g3.m[2 * gw + 5] = M.WATER; g3.m[3 * gw + 5] = M.WATER;
      g3.m[3 * gw + 4] = M.EMPTY; g3.m[3 * gw + 6] = M.EMPTY;
      g3.hm.set(g3.m);
      w3.eval("SIM_WASM = " + useWasm + "; window.PLEASAND_RNG = null; Math.random = function () { return g.pgen > 0 ? 0.1 : 0.9; };");
      w3.sandStep(g3);
      var outL = g3.m[3 * gw + 4], outR = g3.m[3 * gw + 6];
      /* 8d. replacing HEAT_SRC array object mid-step does not affect current JS/WASM step */
      var w4 = sim.load(1, { gw: 16 }), g4 = w4.g;
      g4.gw = gw; g4.gh = gh;
      g4.m = new Uint8Array(n); g4.m.fill(M.STONE);
      g4.stamp = new Uint32Array(n); g4.aux = new Uint8Array(n); g4.sh = new Uint8Array(n); g4.vy = new Uint8Array(n);
      g4.T = new Float32Array(n); g4.T.fill(20); g4.lat = new Float32Array(n);
      g4.hm = new Uint8Array(n); g4.ha = new Uint8Array(n); g4.hs = new Uint8Array(n);
      g4.pmark = new Uint32Array(n); g4.pstack = new Int32Array(n); g4.fastList = new Int32Array(n);
      g4.dmask = null; g4.bg = null;
      g4.m[6] = M.EMPTY; g4.m[7] = M.EMPTY; g4.T[6] = 80;
      g4.hm.set(g4.m);
      w4.eval("SIM_WASM = " + useWasm + "; HEAT_KP.fill(0); HEAT_BK.fill(0); window.PLEASAND_RNG = null; Math.random = function () { HEAT_SRC = HEAT_SRC.slice(); HEAT_SRC[MAT.STONE] = 900; HEAT_POW[MAT.STONE] = 1000; return 0.99; };");
      w4.heatStep(g4);
      return { calls: calls, t34: t34, t35: t35, outL: outL, outR: outR, t52: g4.T[52] };
    };
    var crj = runCustomRngEdge(false), crw = runCustomRngEdge(true);
    check(crj.calls > 0 && crw.calls === crj.calls && crw.t34 === crj.t34 && crw.t35 === crj.t35 &&
          crw.outL === crj.outL && crw.outR === crj.outR && crj.t52 === 20 && crw.t52 === crj.t52,
      "custom Math.random edge cases diverged: js=" + JSON.stringify(crj) + " wasm=" + JSON.stringify(crw));
  });

  test("wasm: first WASM bind and post-init steps refresh cached idle/quiet masks after table mutations", function () {
    var sim = require("./sim.js");
    var makeStone = function (w) {
      var g = w.g, M = w.MAT, gw = 12, gh = 5, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.m.fill(M.STONE);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.hm.set(g.m); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      return g;
    };
    /* Case A: first WASM bind at T=30 (exercises idle mask) and T=20 (exercises quiet mask) */
    [30, 20].forEach(function (startT) {
      var runOne = function (useWasm) {
        var w = sim.load(1, { gw: 12 }), g = makeStone(w);
        w.eval("SIM_WASM = false;");
        w.heatStep(g);
        w.eval("HEAT_SRC[MAT.STONE] = 900; HEAT_POW[MAT.STONE] = 1000; HEAT_KP.fill(0); HEAT_BK.fill(0); SIM_WASM = " + useWasm + ";");
        g.T.fill(startT);
        w.heatStep(g);
        return { who: w.eval("simWho(g)"), t: g.T[16] };
      };
      var rj = runOne(false), rw = runOne(true);
      check(rw.who === "wasm", "first WASM bind (T=" + startT + ") did not run WASM");
      check(rj.t > 100, "JS stone source (T=" + startT + ") did not heat up: " + rj.t);
      check(rw.t === rj.t, "WASM used stale mask at T=" + startT + ": js=" + rj.t + " wasm=" + rw.t);
    });
    /* Case B: post-WASM-init mutation keeps JS and WASM in sync */
    var runPostInit = function (useWasm) {
      var w = sim.load(1, { gw: 12 }), g = makeStone(w);
      w.eval("SIM_WASM = " + useWasm + ";");
      w.heatStep(g);
      w.eval("HEAT_SRC[MAT.STONE] = 900; HEAT_POW[MAT.STONE] = 1000;");
      w.heatStep(g);
      return { who: w.eval("simWho(g)"), t: g.T[16] };
    };
    var pj = runPostInit(false), pw = runPostInit(true);
    check(pw.who === "wasm", "post-init test did not run WASM");
    check(pj.t > 500 && pw.t === pj.t, "post-init HEAT_SRC mutation split engines: js=" + pj.t + " wasm=" + pw.t);

    /* Case C: AMBIENT = 0 with T[1] = -0 does not confuse +0 and -0 in JS cold scanner */
    var runAmbZero = function (mode) {
      var w = sim.load(1, { gw: 16 }), g = w.g, gw = 16, gh = 7, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = mode === "scalar" ? new Uint8Array(new ArrayBuffer(n + 4), 1, n) : new Uint8Array(n);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = mode === "scalar" ? new Float32Array(new ArrayBuffer(n * 4 + 8), 4, n) : new Float32Array(n);
      g.T.fill(0); g.T[1] = -0;
      g.lat = new Float32Array(n); g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      w.eval("AMBIENT = 0; SIM_WASM = " + (mode === "wasm") + ";");
      w.heatStep(g);
      return { who: w.eval("simWho(g)"), bits: new Uint32Array(g.T.buffer, g.T.byteOffset, n)[1] };
    };
    var zs = runAmbZero("scalar"), zj = runAmbZero("js"), zw = runAmbZero("wasm");
    check(zw.who === "wasm", "AMBIENT=0 test did not run WASM");
    check(zj.bits === zs.bits && zw.bits === zs.bits,
      "AMBIENT=0 confused +0/-0: scalar=0x" + zs.bits.toString(16) + " js=0x" + zj.bits.toString(16) + " wasm=0x" + zw.bits.toString(16));

    /* Case D: AMBIENT = -0 with T filled with -0 must run boundary addition (-0 + +0 = +0) in all engines */
    var runAmbNegZero = function (mode) {
      var w = sim.load(1, { gw: 12 }), g = w.g, gw = 12, gh = 5, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = mode === "scalar" ? new Uint8Array(new ArrayBuffer(n + 4), 1, n) : new Uint8Array(n);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = mode === "scalar" ? new Float32Array(new ArrayBuffer(n * 4 + 8), 4, n) : new Float32Array(n);
      g.T.fill(-0); g.T[11] = 1;
      g.lat = new Float32Array(n); g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      w.eval("AMBIENT = -0; SIM_WASM = " + (mode === "wasm") + ";" + (mode === "scalar" ? " heatColdRow = function () { return 0; };" : ""));
      w.heatStep(g);
      return { who: w.eval("simWho(g)"), bits: new Uint32Array(g.T.buffer, g.T.byteOffset, n)[0] };
    };
    var nzs = runAmbNegZero("scalar"), nzj = runAmbNegZero("js"), nzw = runAmbNegZero("wasm");
    check(nzw.who === "wasm", "AMBIENT=-0 test did not run WASM");
    check(nzs.bits === 0 && nzj.bits === 0 && nzw.bits === 0,
      "AMBIENT=-0 skipped boundary sign flip: scalar=0x" + nzs.bits.toString(16) + " js=0x" + nzj.bits.toString(16) + " wasm=0x" + nzw.bits.toString(16));

    /* Case E: off-diagonal HEAT_KP mutation after WASM init stays in sync */
    var runOffDiag = function (useWasm) {
      var w = sim.load(1, { gw: 12 }), g = w.g, M = w.MAT, gw = 12, gh = 5, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n);
      g.sh = new Uint8Array(n); g.vy = new Uint8Array(n); g.T = new Float32Array(n); g.T.fill(20);
      g.lat = new Float32Array(n); g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      w.eval("SIM_WASM = " + useWasm + ";");
      w.heatStep(g);
      g.m[17] = M.STONE; g.hm[17] = M.STONE; g.T[17] = 70;
      w.eval("HEAT_KP[MAT.STONE] = 0;");
      w.heatStep(g);
      return { who: w.eval("simWho(g)"), t16: g.T[16] };
    };
    var odj = runOffDiag(false), odw = runOffDiag(true);
    check(odw.who === "wasm", "off-diagonal HEAT_KP test did not run WASM");
    check(odj.t16 === 20 && odw.t16 === odj.t16, "off-diagonal HEAT_KP mutation split engines: js=" + odj.t16 + " wasm=" + odw.t16);

    /* Case F: LIQUID mutation after WASM init is visible on the next sandStep (not one tick late) */
    var runLiqSand = function (useWasm) {
      var w = sim.load(5, { gw: 12 }), g = w.g, M = w.MAT, gw = 12, gh = 5, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n);
      g.sh = new Uint8Array(n); g.vy = new Uint8Array(n); g.T = new Float32Array(n); g.T.fill(20);
      g.lat = new Float32Array(n); g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      w.eval("SIM_WASM = " + useWasm + ";");
      w.heatStep(g);
      var put = function (x, y, v) { g.m[y * gw + x] = v; };
      for (var dx = 1; dx <= 5; dx++) put(dx, 4, M.STONE);
      put(1, 1, M.STONE); put(2, 1, M.WATER); put(3, 1, M.STONE);
      put(1, 2, M.STONE); put(2, 2, M.WATER); put(3, 2, M.STONE); put(5, 2, M.STONE);
      put(1, 3, M.STONE); put(2, 3, M.WATER); put(3, 3, M.WATER); put(4, 3, M.WATER); put(5, 3, M.STONE);
      g.hm.set(g.m);
      w.eval("LIQUID[MAT.WATER] = 0;");
      w.sandStep(g);
      return { who: w.eval("simWho(g)"), top: g.m[1 * gw + 2], out: g.m[2 * gw + 4], water: M.WATER };
    };
    var lsj = runLiqSand(false), lsw = runLiqSand(true);
    check(lsw.who === "wasm", "LIQUID sandStep test did not run WASM");
    check(lsj.top === lsj.water && lsw.top === lsj.top && lsw.out === lsj.out,
      "LIQUID mutation arrived one sandStep late in WASM: js=(" + lsj.top + "," + lsj.out + ") wasm=(" + lsw.top + "," + lsw.out + ")");
  });

  test("wasm: PRESS_TRIES, PRESS_SCAN, pgen wrap, replaced views, and dynamic LIQUID parity", function () {
    var sim = require("./sim.js");
    /* Case G: increasing PRESS_TRIES + refreshing heat tables does not overflow pressList in WASM */
    var runPressGrow = function (useWasm) {
      var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 5, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.m.fill(M.STONE);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      w.eval("SIM_WASM = " + useWasm + ";");
      w.heatStep(g);
      w.eval("PRESS_TRIES = 13; HEAT_BK[0] = 0;");
      w.heatStep(g);
      for (var x = 0; x < gw; x++) { g.m[1 * gw + x] = M.EMPTY; g.m[2 * gw + x] = M.WATER; }
      g.hm.set(g.m);
      g.pressList = new Int32Array(13);
      w.sandStep(g);
      return { who: w.eval("simWho(g)"), pn: g.pressN, plen: g.pressList.length, hash: snap.stateHash(g).hash };
    };
    var pgj = runPressGrow(false), pgw = runPressGrow(true);
    check(pgw.who === "wasm", "PRESS_TRIES grow test did not run WASM");
    check(pgw.pn === pgj.pn && pgw.plen >= 13 && pgw.hash === pgj.hash,
      "PRESS_TRIES grow diverged: js(pn=" + pgj.pn + ") vs wasm(pn=" + pgw.pn + ", plen=" + pgw.plen + ")");

    /* Case H: lowering PRESS_TRIES to 0 without touching heat tables updates WASM */
    var runPressShrink = function (useWasm) {
      var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 6, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.m.fill(M.STONE);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      w.eval("SIM_WASM = " + useWasm + ";");
      w.heatStep(g);
      w.eval("PRESS_TRIES = 0;");
      g.m[2] = M.EMPTY; g.m[36] = M.EMPTY;
      [18, 34, 50, 51, 52].forEach(function (idx) { g.m[idx] = M.WATER; });
      g.hm.set(g.m);
      w.sandStep(g);
      return { who: w.eval("simWho(g)"), m18: g.m[18], m36: g.m[36], water: M.WATER, empty: M.EMPTY };
    };
    var prsj = runPressShrink(false), prsw = runPressShrink(true);
    check(prsw.who === "wasm", "PRESS_TRIES=0 test did not run WASM");
    check(prsj.m18 === prsj.water && prsj.m36 === prsj.empty && prsw.m18 === prsj.m18 && prsw.m36 === prsj.m36,
      "PRESS_TRIES=0 stayed stale in WASM: js=(" + prsj.m18 + "," + prsj.m36 + ") wasm=(" + prsw.m18 + "," + prsw.m36 + ")");

    /* Case I: growing PRESS_TRIES without manually resizing g.pressList still records candidate 13 in JS & WASM */
    var runPressGrowAuto = function (useWasm) {
      var w = sim.load(1, { gw: 32 }), g = w.g, M = w.MAT, gw = 32, gh = 5, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.m.fill(M.STONE);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      for (var ox = 12; ox <= 23; ox++) { g.m[1 * gw + ox] = M.EMPTY; g.m[2 * gw + ox] = M.OIL; }
      g.m[0 * gw + 2] = M.EMPTY; g.m[1 * gw + 2] = M.WATER; g.m[2 * gw + 2] = M.WATER;
      g.m[3 * gw + 2] = M.WATER; g.m[3 * gw + 3] = M.WATER; g.m[3 * gw + 4] = M.WATER;
      g.m[2 * gw + 4] = M.EMPTY;
      g.stamp[3 * gw + 4] = g.tick + 1;
      g.hm.set(g.m);
      w.eval("SIM_WASM = " + useWasm + "; PRESS_TRIES = 13;");
      w.sandStep(g);
      return { who: w.eval("simWho(g)"), mOut: g.m[2 * gw + 4], water: M.WATER };
    };
    var pgaj = runPressGrowAuto(false), pgaw = runPressGrowAuto(true);
    check(pgaw.who === "wasm", "PRESS_TRIES auto-grow test did not run WASM");
    check(pgaj.mOut === pgaj.water && pgaw.mOut === pgaj.mOut,
      "PRESS_TRIES auto-grow dropped candidate 13: js=" + pgaj.mOut + " wasm=" + pgaw.mOut);

    /* Case J: non-Float32-exact AMBIENT disables cold skipping so double-precision boundary update runs */
    var runAmbExact = function (mode) {
      var w = sim.load(1, { gw: 12 }), g = w.g, gw = 12, gh = 5, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = mode === "scalar" ? new Uint8Array(new ArrayBuffer(n + 4), 1, n) : new Uint8Array(n);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = mode === "scalar" ? new Float32Array(new ArrayBuffer(n * 4 + 8), 4, n) : new Float32Array(n);
      g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      w.eval("AMBIENT = 20.0000009; HEAT_BK[0] = 1; HEAT_IC[0] = 2; SIM_WASM = " + (mode === "wasm") + ";" +
        (mode === "scalar" ? " heatColdRow = function () { return 0; };" : ""));
      w.heatStep(g);
      return { who: w.eval("simWho(g)"), t0: g.T[0] };
    };
    var aes = runAmbExact("scalar"), aej = runAmbExact("js"), aew = runAmbExact("wasm");
    check(aew.who === "wasm", "non-f32 AMBIENT test did not run WASM");
    check(aes.t0 > 20 && aej.t0 === aes.t0 && aew.t0 === aes.t0,
      "non-f32 AMBIENT skipped boundary update: scalar=" + aes.t0 + " js=" + aej.t0 + " wasm=" + aew.t0);

    /* Case K: replacing HEAT_KP buffer (HEAT_KP = HEAT_KP.slice()) triggers WASM table refresh */
    var runReplaceBuf = function (useWasm) {
      var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 6, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n);
      g.sh = new Uint8Array(n); g.vy = new Uint8Array(n); g.T = new Float32Array(n); g.T.fill(20);
      g.lat = new Float32Array(n); g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      w.eval("SIM_WASM = " + useWasm + ";");
      w.heatStep(g);
      g.m[21] = M.STONE; g.hm[21] = M.STONE; g.T[21] = 70;
      w.eval("HEAT_KP = HEAT_KP.slice(); HEAT_KP[MAT.STONE] = 0;");
      w.heatStep(g);
      return { who: w.eval("simWho(g)"), t20: g.T[20] };
    };
    var rbj = runReplaceBuf(false), rbw = runReplaceBuf(true);
    check(rbw.who === "wasm", "replaced HEAT_KP buffer test did not run WASM");
    check(rbj.t20 === 20 && rbw.t20 === rbj.t20, "replaced HEAT_KP buffer split engines: js=" + rbj.t20 + " wasm=" + rbw.t20);

    /* Case L: PRESS_TRIES = -2147483648 (i32::MIN) works for gameGrid allocation AND a live water candidate */
    var runPressMin = function (useWasm) {
      var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT;
      w.eval("PRESS_TRIES = -2147483648; gameGrid(g, 16); g.bg = null; SIM_WASM = " + useWasm + ";");
      g.m.fill(M.STONE); g.m[2] = M.EMPTY; g.m[18] = M.WATER; g.hm.set(g.m);
      w.sandStep(g);
      return { who: w.eval("simWho(g)"), pn: g.pressN, m18: g.m[18], water: M.WATER };
    };
    var minj = runPressMin(false), minw = runPressMin(true);
    check(minw.who === "wasm", "PRESS_TRIES=i32::MIN test did not run WASM");
    check(minj.pn === 1 && minw.pn === minj.pn && minw.m18 === minj.m18,
      "PRESS_TRIES=i32::MIN diverged: js=" + JSON.stringify(minj) + " wasm=" + JSON.stringify(minw));

    /* Case M: PRESS_SCAN = 2147483648 (> i32::MAX), pgen = 0xffffffff wrap, replacing g.pmark/g.pstack, and LIQUID[WATER]=0 sand dispatch */
    var runScanBig = function (useWasm) {
      var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 6, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.m.fill(M.STONE);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      g.m[2] = M.EMPTY; g.m[18] = M.WATER; g.hm.set(g.m);
      w.eval("SIM_WASM = " + useWasm + ";");
      w.heatStep(g);
      /* 1. PRESS_SCAN = 2147483648 must not wrap negative */
      w.eval("PRESS_SCAN = 2147483648;");
      w.sandStep(g);
      var pm2Big = g.pmark[2];
      /* 2. g.pgen = 0xffffffff wraps to 1 and clears old marks */
      g.pgen = 0xffffffff; g.pmark[4] = 42;
      w.sandStep(g);
      var pgenWrap = g.pgen, pm4Wrap = g.pmark[4];
      /* 3. replacing g.pmark and g.pstack after bind must rebind them */
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n);
      w.sandStep(g);
      var pm18Repl = g.pmark[18];
      /* 4. LIQUID[MAT.WATER] = 0 stops sand dispatch of falling water too */
      g.m.fill(M.EMPTY); g.m[18] = M.WATER; g.hm.set(g.m);
      w.eval("LIQUID[MAT.WATER] = 0;");
      w.sandStep(g);
      return { who: w.eval("simWho(g)"), pm2Big: pm2Big, pgenWrap: pgenWrap, pm4Wrap: pm4Wrap, pm18Repl: pm18Repl, m18: g.m[18], m34: g.m[34] };
    };
    var sbj = runScanBig(false), sbw = runScanBig(true);
    check(sbw.who === "wasm", "PRESS_SCAN/pgen/rebind/LIQUID test did not run WASM");
    check(sbj.pm2Big > 0 && sbw.pm2Big === sbj.pm2Big, "PRESS_SCAN=2147483648 diverged: js=" + sbj.pm2Big + " wasm=" + sbw.pm2Big);
    check(sbj.pgenWrap === 1 && sbw.pgenWrap === 1 && sbj.pm4Wrap === 0 && sbw.pm4Wrap === 0,
      "pgen=0xffffffff wrap diverged: js=(" + sbj.pgenWrap + "," + sbj.pm4Wrap + ") wasm=(" + sbw.pgenWrap + "," + sbw.pm4Wrap + ")");
    check(sbj.pm18Repl > 0 && sbw.pm18Repl === sbj.pm18Repl, "replaced pmark/pstack ignored in WASM: js=" + sbj.pm18Repl + " wasm=" + sbw.pm18Repl);
    check(sbj.m18 === 2 && sbj.m34 === 0 && sbw.m18 === sbj.m18 && sbw.m34 === sbj.m34,
      "LIQUID[WATER]=0 sand dispatch diverged: js=(" + sbj.m18 + "," + sbj.m34 + ") wasm=(" + sbw.m18 + "," + sbw.m34 + ")");
  });

  test("wasm: 32x3 SIMD boundary scans, simFireScan, and swapped/reshaped views parity", function () {
    var sim = require("./sim.js");
    /* Case N: 32x3 exact 4- and 8-word SIMD boundary scans (including buried sand word stamp SIMD load) + simFireScan boundary & tail */
    [0, 1, 2].forEach(function (kind) {
      var wj = sim.load(2, { gw: 32 }), ww = sim.load(2, { gw: 32 });
      [wj, ww].forEach(function (w, idx) {
        var g = w.g, M = w.MAT, gw = 32, gh = 3, n = gw * gh;
        g.gw = gw; g.gh = gh;
        g.m = new Uint8Array(n);
        g.m.fill(kind === 0 ? M.EMPTY : M.STONE);
        g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
        g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
        if (kind === 2) {
          /* buried 4-cell sand word at x=24..27, y=1 with mixed stamps to exercise stamp v128_load_p in both directions */
          for (var sx = 24; sx < 28; sx++) g.m[1 * gw + sx] = M.SAND;
          g.stamp[1 * gw + 25] = g.tick + 1;
        }
        g.hm = new Uint8Array(n); g.hm.set(g.m); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
        g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
        g.dmask = null; g.bg = null;
        w.eval("SIM_WASM = " + (idx === 1) + ";");
        w.sandStep(g);
        w.sandStep(g);
      });
      check(ww.eval("simWho(g)") === "wasm", "32x3 SIMD boundary test did not run WASM");
      check(snap.stateHash(wj.g).hash === snap.stateHash(ww.g).hash, "32x3 SIMD boundary diverged for kind=" + kind);
    });
    var wf = sim.load(1, { gw: 20 }), gf = wf.g, Mf = wf.MAT, fn = 20 * 3;
    gf.gw = 20; gf.gh = 3;
    gf.m = new Uint8Array(fn); gf.stamp = new Uint32Array(fn); gf.aux = new Uint8Array(fn);
    gf.sh = new Uint8Array(fn); gf.vy = new Uint8Array(fn); gf.T = new Float32Array(fn); gf.T.fill(20);
    gf.lat = new Float32Array(fn); gf.hm = new Uint8Array(fn); gf.ha = new Uint8Array(fn); gf.hs = new Uint8Array(fn);
    gf.pmark = new Uint32Array(fn); gf.pstack = new Int32Array(fn); gf.fastList = new Int32Array(fn);
    gf.dmask = null; gf.bg = null;
    var fireIdx = [0, 15, 16, 47, 48, 59];
    fireIdx.forEach(function (fi, k) { gf.m[fi] = (k & 1) ? Mf.EMBER : Mf.FIRE; });
    gf.hm.set(gf.m);
    wf.eval("SIM_WASM = true;");
    var fCount = wf.simFireScan(gf);
    check(fCount === fireIdx.length, "simFireScan count=" + fCount + " expected " + fireIdx.length);
    for (var fk = 0; fk < fireIdx.length; fk++) {
      check(wf.SIM_FIRE_BUF[fk] === fireIdx[fk], "simFireScan[" + fk + "]=" + wf.SIM_FIRE_BUF[fk] + " expected " + fireIdx[fk]);
    }

    /* Case O: swapping two WASM-bound views (g.aux <-> g.sh), both same-layout AND across a width/height reshape */
    var runSwapViews = function (useWasm) {
      var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 6, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.m.fill(M.STONE);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.hm.set(g.m); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      w.eval("SIM_WASM = " + useWasm + ";");
      w.heatStep(g);
      g.aux[1] = 7; g.sh[1] = 21;
      var tmp = g.aux; g.aux = g.sh; g.sh = tmp;
      w.heatStep(g);
      var sameAux = g.aux[1], sameSh = g.sh[1];
      /* reshape 16x6 -> 8x12 with swapped views still pointing into WASM memory */
      tmp = g.aux; g.aux = g.sh; g.sh = tmp;
      g.gw = 8; g.gh = 12;
      w.heatStep(g);
      var reshapeAux = g.aux[1], reshapeSh = g.sh[1];
      /* reshape 8x12 -> 16x6 WITHOUT replacing any views: simBind fast-return must still detect dimension change */
      g.m.fill(M.EMPTY); g.m[18] = M.SAND; g.hm.set(g.m);
      g.gw = 16; g.gh = 6;
      w.sandStep(g);
      return { who: w.eval("simWho(g)"), sameAux: sameAux, sameSh: sameSh, reshapeAux: reshapeAux, reshapeSh: reshapeSh, m26: g.m[26], m34: g.m[34], sand: M.SAND };
    };
    var swj = runSwapViews(false), sww = runSwapViews(true);
    check(sww.who === "wasm", "swapped views test did not run WASM");
    check(swj.sameAux === 21 && swj.sameSh === 7 && sww.sameAux === 21 && sww.sameSh === 7 &&
          swj.reshapeAux === 7 && swj.reshapeSh === 21 && sww.reshapeAux === 7 && sww.reshapeSh === 21 &&
          swj.m34 === swj.sand && sww.m34 === swj.m34 && sww.m26 === swj.m26,
      "swapped/reshaped WASM views diverged: js=" + JSON.stringify(swj) + " wasm=" + JSON.stringify(sww));
  });

  test("wasm: scalar consts, browser startup Mode-3 RNG, and standalone heatStep convection", function () {
    var sim = require("./sim.js");
    /* Case Q: fractional/large scalar consts (SAND_CLEAN=200.5 & 2**63, W_SET=112.5, SAND_VMAX=2**31) */
    var runCleanFrac = function (useWasm) {
      var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 6, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.m.fill(M.STONE);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      g.m[36] = M.FIRE; g.sh[36] = 200; g.T[36] = 800; g.hm.set(g.m);
      w.eval("SIM_WASM = " + useWasm + "; HEAT_KP.fill(0); HEAT_BK.fill(0); SAND_CLEAN = 200.5;");
      w.heatStep(g);
      var tCleanFrac = g.T[36];
      /* SAND_CLEAN = 2**63: gas heated to fire writes shade 0 (ToUint8 wraps, does not saturate to 255) */
      g.m[38] = M.GAS; g.T[38] = 800; g.sh[38] = 99; g.hm[38] = M.GAS;
      w.eval("SAND_CLEAN = Math.pow(2, 63);");
      w.heatStep(g);
      var shBig = g.sh[38], mBig = g.m[38];
      /* W_SET = 112.5: mortar whose cure counter reaches 112 stays mortar (not concrete) */
      g.m.fill(M.STONE); g.T.fill(20); g.aux.fill(0); g.vy.fill(0); g.stamp.fill(0);
      var mi = 2 * gw + 4;
      g.tick = (8 - (mi & 7)) & 7; g.tick--; /* so ++g.tick + mi is divisible by 8 */
      g.m[mi] = M.MORTAR; g.aux[mi] = 111; g.hm.set(g.m);
      w.eval("W_SET = 112.5;");
      /* falling grain with SAND_VMAX = 2**31 gets vy = 1 (not 0) */
      g.m[1 * gw + 8] = M.SAND; g.m[2 * gw + 8] = M.EMPTY; g.vy[1 * gw + 8] = 0; g.hm.set(g.m);
      w.eval("SAND_VMAX = Math.pow(2, 31);");
      w.sandStep(g);
      return { who: w.eval("simWho(g)"), tCleanFrac: tCleanFrac, mBig: mBig, shBig: shBig, fire: M.FIRE, mMortar: g.m[mi], mortar: M.MORTAR, vySand: g.vy[2 * gw + 8] };
    };
    var cfj = runCleanFrac(false), cfw = runCleanFrac(true);
    check(cfw.who === "wasm", "scalar const parity test did not run WASM");
    check(cfj.tCleanFrac === 800 && cfw.tCleanFrac === cfj.tCleanFrac &&
          cfj.mBig === cfj.fire && cfw.mBig === cfj.mBig && cfj.shBig === 0 && cfw.shBig === 0 &&
          cfj.mMortar === cfj.mortar && cfw.mMortar === cfj.mMortar &&
          cfj.vySand === 1 && cfw.vySand === 1,
      "scalar const parity diverged: js=" + JSON.stringify(cfj) + " wasm=" + JSON.stringify(cfw));

    /* Case R: RNG mode 3 (native pure Math.random) parity for convecting air and buried 4-cell water word */
    var runMode3 = function (useWasm) {
      var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 8, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.m.fill(M.EMPTY);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      /* open-sky convecting air in rows 1..3 */
      g.T[2 * gw + 4] = 80; g.T[2 * gw + 5] = 60; g.T[2 * gw + 6] = 40; g.T[2 * gw + 7] = 30;
      /* buried 4-cell water word at x=4..7, y=5 boxed by STONE */
      for (var y = 4; y <= 6; y++) for (var x = 3; x <= 8; x++) g.m[y * gw + x] = M.STONE;
      for (var wx = 4; wx < 8; wx++) g.m[5 * gw + wx] = M.WATER;
      g.hm.set(g.m);
      w.eval("SIM_WASM = " + useWasm + "; window.PLEASAND_RNG = null; var _s = 1337, _n = 0; var _nat = function () { _n++; _s = (Math.imul(_s, 1664525) + 1013904223) >>> 0; return _s / 4294967296; }; SIM_NATIVE_RND = _nat; Math.random = _nat; window._m3 = function () { return { n: _n, s: _s }; };");
      /* standalone heatStep exercises Mode-3 open-sky air convection directly before sandStep */
      w.heatStep(g);
      var hSt = w.eval("window._m3()"), hHash = snap.stateHash(g).hash;
      w.sandStep(g);
      w.sandStep(g);
      return { who: w.eval("simWho(g)"), hSt: hSt, hHash: hHash, st: w.eval("window._m3()"), hash: snap.stateHash(g).hash };
    };
    var m3j = runMode3(false), m3w = runMode3(true);
    check(m3w.who === "wasm", "RNG mode 3 test did not run WASM");
    check(m3j.hSt.n > 0 && m3w.hSt.n === m3j.hSt.n && m3w.hSt.s === m3j.hSt.s && m3w.hHash === m3j.hHash &&
          m3j.st.n > m3j.hSt.n && m3w.st.n === m3j.st.n && m3w.st.s === m3j.st.s && m3w.hash === m3j.hash,
      "RNG mode 3 diverged: js=" + JSON.stringify(m3j) + " wasm=" + JSON.stringify(m3w));

    /* Case R2: positive native-RNG detector smoke test (both harness startup and browser startup where rng.ts replaces Math.random first),
                verifying that sim_heat and sim_sand actually receive RNG mode 3 */
    (function () {
      var w = sim.load(1, { gw: 16 }), g = w.g;
      w.eval("SIM_WASM = true; window.PLEASAND_RNG = null; Math.random = globalThis.Math.random;");
      w.heatStep(g);
      w.eval("window._hOwn = -1; window._sOwn = -1; var _oh = SIM.ex.sim_heat, _os = SIM.ex.sim_sand; SIM.ex = Object.assign({}, SIM.ex); SIM.ex.sim_heat = function (dm, own) { window._hOwn = own; return _oh.call(this, dm, own); }; SIM.ex.sim_sand = function (tk, pa, pg, dm, own) { window._sOwn = own; return _os.call(this, tk, pa, pg, dm, own); };");
      w.heatStep(g);
      w.sandStep(g);
      check(w.eval("SIM_NATIVE_RND === globalThis.Math.random && simWho(g) === 'wasm' && window._hOwn === 3 && window._sOwn === 3"),
        "native-RNG detector did not dispatch mode 3: hOwn=" + w.eval("window._hOwn") + " sOwn=" + w.eval("window._sOwn"));
      /* browser-style startup: HTMLCanvasElement defined and Math === globalThis.Math, so rng.ts replaces Math.random before simwasm.ts runs */
      var origRand = globalThis.Math.random, hadCanvas = "HTMLCanvasElement" in globalThis, origCanvas = globalThis.HTMLCanvasElement;
      try {
        var loader = require("../harness/loader.js"), path = require("path"), root = path.join(__dirname, "..");
        var src = loader.gameFiles().map(function (f) { return loader.gameSource(root, f); }).join("\n;\n");
        var stubCtx = function () {
          var c = { createImageData: function (ww, hh) { return { data: new Uint8ClampedArray(ww * hh * 4), width: ww, height: hh }; },
                    measureText: function (s) { return { width: s.length * 4 }; },
                    createRadialGradient: function () { return { addColorStop: function () {} }; } };
          ["fillRect", "strokeRect", "drawImage", "putImageData", "clearRect", "save", "restore", "translate", "scale", "beginPath",
           "moveTo", "lineTo", "quadraticCurveTo", "fill", "stroke", "rect", "clip", "fillText", "setTransform", "arc", "closePath"]
            .forEach(function (k) { c[k] = function () {}; });
          return c;
        };
        var stubCan = function () { return { width: 0, height: 0, getContext: function (k) { return k === "2d" ? stubCtx() : null; }, addEventListener: function () {}, setPointerCapture: function () {}, getBoundingClientRect: function () { return { left: 0, top: 0, width: 640, height: 410 }; } }; };
        globalThis.HTMLCanvasElement = function () {};
        var ev = new Function("window", "document", "requestAnimationFrame", "performance", "Math", "location",
          '"use strict";\n' + src + "\n;return function (expr) { return eval(expr); };")(
          { addEventListener: function () {}, matchMedia: function () { return { matches: false }; }, devicePixelRatio: 1, PLEASAND_GW: 16 },
          { readyState: "complete", createElement: stubCan, getElementById: stubCan, querySelector: stubCan, addEventListener: function () {} },
          function () {}, { now: function () { return 0; } }, globalThis.Math, { search: "" });
        check(ev("RNG !== null && globalThis.Math.random === RNG.random"), "browser startup did not install seeded RNG");
        globalThis.Math.random = origRand;
        ev("SIM_WASM = true; heatStep(g);");
        ev("window._bhOwn = -1; window._bsOwn = -1; var _oh2 = SIM.ex.sim_heat, _os2 = SIM.ex.sim_sand; SIM.ex = Object.assign({}, SIM.ex); SIM.ex.sim_heat = function (dm, own) { window._bhOwn = own; return _oh2.call(this, dm, own); }; SIM.ex.sim_sand = function (tk, pa, pg, dm, own) { window._bsOwn = own; return _os2.call(this, tk, pa, pg, dm, own); }; heatStep(g); sandStep(g);");
        check(ev("SIM_NATIVE_RND === Math.random && simWho(g) === 'wasm' && window._bhOwn === 3 && window._bsOwn === 3"),
          "browser startup did not dispatch mode 3: hOwn=" + ev("window._bhOwn") + " sOwn=" + ev("window._bsOwn"));
      } finally {
        globalThis.Math.random = origRand;
        if (hadCanvas) globalThis.HTMLCanvasElement = origCanvas;
        else delete globalThis.HTMLCanvasElement;
      }
    })();
  });

  test("wasm: fractional PRESS_TRIES, non-Float32Array tables, air-word phase change, and drawWorld guards", function () {
    var sim = require("./sim.js");
    /* Case S: fractional PRESS_TRIES = 12.5 preserves exact g.pressList.length and written slots (both no-growth & growth),
               non-Float32Array heat table replacement + return to Float32Array invalidates masks,
               and WASM air-word path checks EMPTY in bq_mask for phase changes */
    [1, 23].forEach(function (rngState) {
      var runFracPressLen = function (useWasm) {
        var w = sim.load(1, { gw: 32 }), g = w.g, M = w.MAT, gw = 32, gh = 6, n = gw * gh;
        g.gw = gw; g.gh = gh;
        g.m = new Uint8Array(n); g.m.fill(M.STONE);
        g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
        g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
        g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
        g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
        g.pressList = new Int32Array(12); g.dmask = null; g.bg = null;
        for (var k = 0; k < 13; k++) { var c = 1 + k * 2; g.m[1 * gw + c] = M.EMPTY; g.m[2 * gw + c] = M.WATER; }
        g.hm.set(g.m);
        w.eval("SIM_WASM = " + useWasm + "; window.PLEASAND_RNG.state = " + rngState + "; PRESS_TRIES = 12.5;");
        w.sandStep(g);
        return { who: w.eval("simWho(g)"), pn: g.pressN, plen: g.pressList.length, list: Array.from(g.pressList) };
      };
      var fpj = runFracPressLen(false), fpw = runFracPressLen(true);
      var wantLen = rngState === 1 ? 12 : 13;
      check(fpw.who === "wasm", "fractional PRESS_TRIES=12.5 (state=" + rngState + ") did not run WASM");
      check(fpj.pn === 13 && fpw.pn === 13 && fpj.plen === wantLen && fpw.plen === fpj.plen &&
            JSON.stringify(fpw.list) === JSON.stringify(fpj.list),
        "fractional PRESS_TRIES=12.5 (state=" + rngState + ") pressList diverged: js=" + JSON.stringify(fpj) + " wasm=" + JSON.stringify(fpw));
    });

    var runArrayTable = function (mode) {
      var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 6, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = mode === "scalar" ? new Uint8Array(new ArrayBuffer(n + 4), 1, n) : new Uint8Array(n);
      g.m.fill(M.STONE);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = mode === "scalar" ? new Float32Array(new ArrayBuffer(n * 4 + 8), 4, n) : new Float32Array(n);
      g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      g.hm.set(g.m);
      w.eval("SIM_WASM = " + (mode === "wasm") + "; HEAT_KP.fill(0); HEAT_BK.fill(0);" +
        (mode === "scalar" ? " heatColdRow = function () { return 0; };" : ""));
      /* warm live WASM instance before switching to non-Float32 tables */
      w.heatStep(g);
      var warmWho = w.eval("simWho(g)");
      g.T[36] = 400;
      w.eval("HEAT_HI = Array.from(HEAT_HI); HEAT_HI[MAT.STONE] = 399.999999999; HEAT_HI_L[MAT.STONE] = 0;");
      w.heatStep(g);
      var m36 = g.m[36];
      /* round-trip Float64Array HEAT_BK=1e40 -> Float32Array (Infinity) must re-upload to the live WASM instance */
      g.m.fill(M.STONE); g.T.fill(20); g.lat.fill(0); g.hm.set(g.m);
      w.eval("HEAT_HI = new Float32Array(HEAT_HI); HEAT_HI[MAT.STONE] = 1200; HEAT_BK = new Float64Array(HEAT_BK); HEAT_BK[MAT.STONE] = 1e40;");
      w.heatStep(g);
      var f64Edge = g.T[0];
      w.eval("HEAT_BK = new Float32Array(HEAT_BK);");
      w.heatStep(g);
      return { warmWho: warmWho, m36: m36, lava: M.LAVA, f64Edge: f64Edge, edgeNaN: g.T[0] !== g.T[0], who: w.eval("simWho(g)") };
    };
    var ats = runArrayTable("scalar"), atj = runArrayTable("js"), atw = runArrayTable("wasm");
    check(atw.warmWho === "wasm" && atw.who === "wasm", "Float32 re-entry did not keep live WASM: " + JSON.stringify(atw));
    check(ats.m36 === ats.lava && atj.m36 === ats.m36 && atw.m36 === ats.m36 &&
          ats.f64Edge === 20 && atj.f64Edge === 20 && atw.f64Edge === 20 &&
          ats.edgeNaN && atj.edgeNaN && atw.edgeNaN,
      "non-Float32Array heat table / re-entry diverged: scalar=" + JSON.stringify(ats) + " js=" + JSON.stringify(atj) + " wasm=" + JSON.stringify(atw));

    /* Case S2: drawing with Float64 heat tables (both cold start AND warm round-trip) falls back without setting SIM_DEAD,
                and resumes WASM simDraw cleanly once Float32Array is restored */
    (function () {
      /* cold start: Float64 first, then restore Float32 */
      var w = sim.load(1, { gw: 16 }), g = w.g;
      w.eval("SIM_WASM = true; HEAT_HI = new Float64Array(HEAT_HI);");
      var dColdF64 = w.eval("simDraw(g, 0, g.gw, g.t, 0)");
      w.drawWorld(g, true);
      w.eval("HEAT_HI = new Float32Array(HEAT_HI);");
      var dColdF32 = w.eval("simDraw(g, 0, g.gw, g.t, 0)");
      w.heatStep(g);
      check(dColdF64 === -1 && dColdF32 >= 0 && w.eval("!SIM_DEAD && simWho(g) === 'wasm'"),
        "cold drawWorld with Float64 heat table failed round-trip: f64=" + dColdF64 + " f32=" + dColdF32);
      /* warm round-trip on the same live WASM instance: Float32 -> Float64 -> Float32 */
      var w2 = sim.load(1, { gw: 16 }), g2 = w2.g;
      w2.eval("SIM_WASM = true;");
      var r1 = w2.eval("simDraw(g, 0, g.gw, g.t, 0)"), inst1 = w2.eval("SIM");
      w2.eval("HEAT_HI = new Float64Array(HEAT_HI);");
      var r2 = w2.eval("simDraw(g, 0, g.gw, g.t, 0)");
      w2.eval("HEAT_HI = new Float32Array(HEAT_HI);");
      var r3 = w2.eval("simDraw(g, 0, g.gw, g.t, 0)");
      check(r1 >= 0 && r2 === -1 && r3 >= 0 && w2.eval("!SIM_DEAD && simWho(g) === 'wasm'") && w2.eval("SIM") === inst1,
        "warm simDraw Float32->Float64->Float32 round-trip failed: r1=" + r1 + " r2=" + r2 + " r3=" + r3);
    })();

    /* Case S3: LIQUID[MAT.PLANT] = 1 disables plant rest shortcuts in aligned JS and live WASM across both scan parities */
    [0, 1].forEach(function (startParity) {
      var runPlantLiq = function (mode) {
        var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 6, n = gw * gh;
        g.gw = gw; g.gh = gh;
        g.m = mode === "scalar" ? new Uint8Array(new ArrayBuffer(n + 4), 1, n) : new Uint8Array(n);
        g.m.fill(M.EMPTY);
        g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
        g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
        g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
        g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
        g.dmask = null; g.bg = null;
        g.hm.set(g.m);
        w.eval("SIM_WASM = " + (mode === "wasm") + ";");
        /* warm-bind WASM first while LIQUID[PLANT] === 0 so cached PLANT_WORD_OK must refresh */
        w.sandStep(g);
        var warmWho = w.eval("simWho(g)");
        g.m.fill(M.EMPTY); g.stamp.fill(0); g.vy.fill(0); g.aux.fill(0);
        for (var x = 4; x < 8; x++) g.m[2 * gw + x] = M.PLANT;
        g.hm.set(g.m);
        g.parity = startParity;
        w.eval("LIQUID[MAT.PLANT] = 1;");
        w.sandStep(g);
        return { warmWho: warmWho, who: w.eval("simWho(g)"), r2: Array.from(g.m.subarray(2 * gw + 4, 2 * gw + 8)), r3: Array.from(g.m.subarray(3 * gw + 4, 3 * gw + 8)), plant: M.PLANT };
      };
      var pls = runPlantLiq("scalar"), plj = runPlantLiq("js"), plw = runPlantLiq("wasm");
      check(plw.warmWho === "wasm" && plw.who === "wasm", "LIQUID[PLANT]=1 (parity=" + startParity + ") did not stay on live WASM");
      check(pls.r3.every(function (v) { return v === pls.plant; }) &&
            JSON.stringify(plj.r2) === JSON.stringify(pls.r2) && JSON.stringify(plj.r3) === JSON.stringify(pls.r3) &&
            JSON.stringify(plw.r2) === JSON.stringify(pls.r2) && JSON.stringify(plw.r3) === JSON.stringify(pls.r3),
        "LIQUID[PLANT]=1 (parity=" + startParity + ") plant rest shortcut diverged: scalar=" + JSON.stringify(pls) + " js=" + JSON.stringify(plj) + " wasm=" + JSON.stringify(plw));
    });

    /* Case T: WASM air-word path must still trigger Step 2 phase change when EMPTY is excluded from bq_mask */
    var runAirPhase = function (useWasm) {
      var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 6, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.m.fill(M.STONE);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      for (var x = 4; x < 8; x++) g.m[2 * gw + x] = M.EMPTY;
      g.T[2 * gw + 4] = 20.25; g.hm.set(g.m);
      w.eval("SIM_WASM = " + useWasm + "; HEAT_KP.fill(0); HEAT_BK.fill(0); HEAT_HI[MAT.EMPTY] = 19;");
      w.heatStep(g);
      return { who: w.eval("simWho(g)"), m: [g.m[2 * gw + 4], g.m[2 * gw + 5], g.m[2 * gw + 6], g.m[2 * gw + 7]], fire: M.FIRE };
    };
    var apj = runAirPhase(false), apw = runAirPhase(true);
    check(apw.who === "wasm", "air-word phase test did not run WASM");
    check(apj.m.every(function (v) { return v === apj.fire; }) && JSON.stringify(apw.m) === JSON.stringify(apj.m),
      "WASM air-word skipped Step 2 phase change: js=" + JSON.stringify(apj) + " wasm=" + JSON.stringify(apw));

    /* Case P: PRESS_TRIES = 2147483648 on heatStep, PRESS_TRIES = 0.5 on U-bend, and mid-step PRESS_TRIES 1 -> 13 */
    var runPressEdge = function (useWasm) {
      var w = sim.load(1, { gw: 32 }), g = w.g, M = w.MAT, gw = 32, gh = 6, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.m.fill(M.STONE);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.hm.set(g.m); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      w.eval("SIM_WASM = " + useWasm + ";");
      /* 1. PRESS_TRIES = 2147483648 during heatStep must not throw RangeError */
      w.eval("PRESS_TRIES = 2147483648;");
      w.heatStep(g);
      /* 2. PRESS_TRIES = 0.5 on U-bend leaves outlet dry */
      g.m.fill(M.STONE);
      g.m[1 * gw + 2] = M.EMPTY; g.m[2 * gw + 2] = M.WATER; g.m[3 * gw + 2] = M.WATER;
      g.m[3 * gw + 3] = M.WATER; g.m[3 * gw + 4] = M.WATER; g.m[2 * gw + 4] = M.EMPTY;
      g.hm.set(g.m);
      w.eval("PRESS_TRIES = 0.5;");
      w.sandStep(g);
      var who2 = w.eval("simWho(g)"), outHalf = g.m[2 * gw + 4];
      /* 3. mid-step PRESS_TRIES 1 -> 13 with 13 isolated water candidates runs all 13 searches */
      g.m.fill(M.STONE); g.vy.fill(0); g.stamp.fill(0); g.pgen = 0; g.pmark.fill(0);
      for (var k = 0; k < 13; k++) {
        var c = 1 + k * 2;
        g.m[1 * gw + c] = M.EMPTY; g.m[2 * gw + c] = M.WATER;
      }
      g.hm.set(g.m);
      w.eval("PRESS_TRIES = 1; window.PLEASAND_RNG = null; Math.random = function () { PRESS_TRIES = 13; return 0.99; };");
      w.sandStep(g);
      return { who: who2, outHalf: outHalf, pn: g.pressN, pgen: g.pgen };
    };
    var pej = runPressEdge(false), pew = runPressEdge(true);
    check(pew.who === "wasm", "PRESS_TRIES edge test did not run WASM");
    check(pej.outHalf === 0 && pew.outHalf === 0 && pej.pn === 13 && pew.pn === 13 && pej.pgen === 13 && pew.pgen === 13,
      "PRESS_TRIES edge cases diverged: js=" + JSON.stringify(pej) + " wasm=" + JSON.stringify(pew));
  });

  test("wasm: sandStep swap sNaN T/lat quieting parity and HEAT_BUSY exception recovery", function () {
    var sim = require("./sim.js");
    /* Case U: direct sandStep swap() sNaN T and lat quieting parity before heatStep runs (both cold and warmed) */
    var runSandSwapSnan = function (useWasm) {
      var w = sim.load(1, { gw: 12 }), g = w.g, M = w.MAT, gw = 12, gh = 5, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.m.fill(M.STONE);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      w.eval("SIM_WASM = " + useWasm + "; HEAT_KP.fill(0); HEAT_BK.fill(0);");
      var setup = function () {
        g.m[14] = M.SAND; g.m[26] = M.EMPTY; g.hm[14] = M.SAND; g.hm[26] = M.EMPTY;
        g.vy[14] = 0; g.vy[26] = 0; g.stamp[14] = 0; g.stamp[26] = 0;
        var t32 = new Uint32Array(g.T.buffer, g.T.byteOffset, n);
        var l32 = new Uint32Array(g.lat.buffer, g.lat.byteOffset, n);
        t32[14] = 0x7f801234; g.T[26] = 20;
        l32[14] = 0x7f805678; l32[26] = 0;
      };
      w.eval("window.__savedHeatStep = heatStep; heatStep = function () {};");
      try {
        setup();
        w.sandStep(g);
        var coldT = new Uint32Array(g.T.buffer, g.T.byteOffset, n)[26];
        var coldLat = new Uint32Array(g.lat.buffer, g.lat.byteOffset, n)[26];
        var coldWho = w.eval("simWho(g)"), coldM26 = g.m[26];
        for (var k = 0; k < 10000; k++) { setup(); w.sandStep(g); }
        var warmT = new Uint32Array(g.T.buffer, g.T.byteOffset, n)[26];
        var warmLat = new Uint32Array(g.lat.buffer, g.lat.byteOffset, n)[26];
        return { who: coldWho, m26: coldM26, sand: M.SAND, coldT: coldT, coldLat: coldLat, warmT: warmT, warmLat: warmLat };
      } finally {
        w.eval("heatStep = window.__savedHeatStep; delete window.__savedHeatStep;");
      }
    };
    var ssj = runSandSwapSnan(false), ssw = runSandSwapSnan(true);
    check(ssw.who === "wasm", "sandStep swap sNaN test did not run WASM");
    check(ssj.m26 === ssj.sand && ssw.m26 === ssj.sand &&
          ssj.coldT === 0x7fc01234 && ssw.coldT === 0x7fc01234 &&
          ssj.warmT === 0x7fc01234 && ssw.warmT === 0x7fc01234 &&
          ssj.coldLat === 0x7fc05678 && ssw.coldLat === 0x7fc05678 &&
          ssj.warmLat === 0x7fc05678 && ssw.warmLat === 0x7fc05678,
      "sandStep swap sNaN diverged: js=" + JSON.stringify(ssj) + " wasm=" + JSON.stringify(ssw));

    /* Case V: exception inside heatViews(g) must not leave HEAT_BUSY stuck true */
    (function () {
      var w = sim.load(1, { gw: 16 }), g = w.g;
      var savedM = g.m, threw = false;
      g.m = null;
      try { w.eval("SIM_WASM = false; heatStepJs(g);"); } catch (e) { threw = true; }
      g.m = savedM;
      check(threw && w.eval("HEAT_BUSY === false"), "heatViews exception left HEAT_BUSY stuck true");
    })();
  });

  test("wasm: fractional LIQUID truthiness and WebGL eviction/partial-redraw pixel preservation", function () {
    var sim = require("./sim.js");
    /* Case W: non-integer truthy LIQUID entries (e.g. Float32Array with 0.5 or 256) match JS truthiness in WASM */
    var runFracLiq = function (useWasm) {
      var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 6, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.m.fill(M.STONE);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.hm.set(g.m); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      g.T[1 * gw + 4] = 20; g.T[2 * gw + 4] = 80;
      w.eval("SIM_WASM = " + useWasm + "; HEAT_KP.fill(0); HEAT_BK.fill(0);");
      /* warm first so mutation triggers simSyncHeatTables */
      w.heatStep(g);
      g.T[1 * gw + 4] = 20; g.T[2 * gw + 4] = 80;
      w.eval("LIQUID = new Float32Array(LIQUID); LIQUID[MAT.STONE] = 0.5; window.PLEASAND_RNG.state = 0;");
      w.heatStep(g);
      return {
        who: w.eval("simWho(g)"),
        rng: w.eval("window.PLEASAND_RNG.state"),
        tTop: g.T[1 * gw + 4],
        tBot: g.T[2 * gw + 4]
      };
    };
    var flj = runFracLiq(false), flw = runFracLiq(true);
    check(flw.who === "wasm", "fractional LIQUID test did not run WASM");
    check(flj.rng !== 0 && flw.rng === flj.rng && flj.tTop === 80 && flw.tTop === flj.tTop && flw.tBot === flj.tBot,
      "fractional LIQUID=0.5 diverged: js=" + JSON.stringify(flj) + " wasm=" + JSON.stringify(flw));

    /* Case X: evicting a WebGL-bound 1088-wide world preserves px & gpx, and partial redraw after re-bind preserves untouched columns */
    var runGlEvict = function (useWasm) {
      var w = sim.load(1, { gw: 1088 }), g1 = w.g, M = w.MAT, gw = g1.gw, gh = g1.gh, n = gw * gh;
      var idx = 10 * gw + 10;
      g1.m[idx] = M.LAVA; g1.T[idx] = 1200; g1.hm[idx] = M.LAVA;
      w.eval("SIM_WASM = " + useWasm + "; GLR = {};");
      w.drawWorld(g1, true);
      var px0 = g1.px[idx], gpx0 = g1.gpx[idx];
      /* evict g1 by running a second world through the same WASM instance */
      var g2 = {
        gw: 16, gh: 5, tick: 0, parity: 0, pressN: 0, pgen: 0, score: 0, fx: { hiss: 0, whoosh: 0 },
        m: new Uint8Array(80), stamp: new Uint32Array(80), aux: new Uint8Array(80), sh: new Uint8Array(80), vy: new Uint8Array(80),
        T: new Float32Array(80), lat: new Float32Array(80), hm: new Uint8Array(80), ha: new Uint8Array(80), hs: new Uint8Array(80),
        pmark: new Uint32Array(80), pstack: new Int32Array(80), fastList: new Int32Array(80),
        pressList: new Int32Array(12), dmask: null, bg: null
      };
      g2.T.fill(20);
      w.heatStep(g2);
      var pxAfterEvict = g1.px[idx], gpxAfterEvict = g1.gpx[idx];
      /* partial redraw of columns 398..674 (column 10 untouched) with WebGL still active */
      g1.camI = 400;
      w.drawWorld(g1);
      var pxAfterPartial = g1.px[idx], gpxAfterPartial = g1.gpx[idx];
      var whoAfterPartial = w.eval("simWho(g)");
      /* also evict with a SAME-SIZE second world that overwrites V.px / V.gp at column 10, then partial-redraw g1 */
      var g3 = {
        gw: gw, gh: gh, tick: 0, parity: 0, pressN: 0, pgen: 0, score: 0, t: g1.t, camI: 0, thermal: false,
        stars: [], fx: { hiss: 0, whoosh: 0 },
        m: new Uint8Array(n), stamp: new Uint32Array(n), aux: new Uint8Array(n), sh: new Uint8Array(n), vy: new Uint8Array(n),
        T: new Float32Array(n), lat: new Float32Array(n), hm: new Uint8Array(n), ha: new Uint8Array(n), hs: new Uint8Array(n),
        pmark: new Uint32Array(n), pstack: new Int32Array(n), fastList: new Int32Array(n), pressList: new Int32Array(12),
        dmask: null, bg: new Uint32Array(n), px: new Uint32Array(n), gpx: new Uint32Array(n),
        wave: new Uint8Array(gw), haze: new Int8Array(gh), dep: new Uint8Array(gw)
      };
      g3.m.fill(M.STONE); g3.T.fill(20); g3.hm.set(g3.m); g3.bg.fill(0xff112233);
      w.simDraw(g3, 0, gw, g3.t, 0);
      w.drawWorld(g1);
      var pxAfterSame = g1.px[idx], gpxAfterSame = g1.gpx[idx];
      /* WebGL -> 2D fallback (GLR = null) followed by partial redraw must also preserve column 10 */
      w.eval("GLR = null;");
      w.drawWorld(g1);
      var pxAfter2d = g1.px[idx], gpxAfter2d = g1.gpx[idx];
      return {
        who: whoAfterPartial,
        px0: px0, gpx0: gpx0,
        pxAfterEvict: pxAfterEvict, gpxAfterEvict: gpxAfterEvict,
        pxAfterPartial: pxAfterPartial, gpxAfterPartial: gpxAfterPartial,
        pxAfterSame: pxAfterSame, gpxAfterSame: gpxAfterSame,
        pxAfter2d: pxAfter2d, gpxAfter2d: gpxAfter2d
      };
    };
    var glj = runGlEvict(false), glw = runGlEvict(true);
    check(glw.who === "wasm", "WebGL eviction test did not run WASM");
    check(glj.px0 !== 0 && glj.gpx0 !== 0 &&
          glw.px0 === glj.px0 && glw.gpx0 === glj.gpx0 &&
          glw.pxAfterEvict === glj.pxAfterEvict && glw.gpxAfterEvict === glj.gpxAfterEvict &&
          glw.pxAfterPartial === glj.pxAfterPartial && glw.gpxAfterPartial === glj.gpxAfterPartial &&
          glw.pxAfterSame === glj.pxAfterSame && glw.gpxAfterSame === glj.gpxAfterSame &&
          glw.pxAfter2d === glj.pxAfter2d && glw.gpxAfter2d === glj.gpxAfter2d,
      "WebGL eviction/partial-redraw diverged: js=" + JSON.stringify(glj) + " wasm=" + JSON.stringify(glw));
  });

  test("wasm: predicate table truthiness, swapped WebGL px/gpx, independent 2D gpx restore, and simDraw span bounds", function () {
    var sim = require("./sim.js");
    /* Case Y: SAND_CANT / SAND_NOFLOAT / SAND_NOFLOW truthy non-integer values match JS in WASM */
    var runPredFrac = function (useWasm) {
      var w = sim.load(1, { gw: 12 }), g = w.g, M = w.MAT, gw = 12, gh = 5, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.m.fill(M.STONE);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      g.m[1 * gw + 4] = M.SAND; g.m[2 * gw + 4] = M.EMPTY; g.hm.set(g.m);
      w.eval("SIM_WASM = " + useWasm + "; SAND_CANT = new Float32Array(SAND_CANT); SAND_CANT[(MAT.SAND << MAT_SHIFT) | MAT.EMPTY] = 0.5;");
      w.sandStep(g);
      return { who: w.eval("simWho(g)"), top: g.m[1 * gw + 4], bot: g.m[2 * gw + 4], sand: M.SAND };
    };
    var pfj = runPredFrac(false), pfw = runPredFrac(true);
    check(pfw.who === "wasm", "fractional SAND_CANT test did not run WASM");
    check(pfj.top === pfj.sand && pfw.top === pfj.top && pfw.bot === pfj.bot,
      "fractional SAND_CANT=0.5 diverged: js=" + JSON.stringify(pfj) + " wasm=" + JSON.stringify(pfw));

    /* Case Z1: swapping g.px and g.gpx on an already-bound WebGL world must not clobber the glow source on partial redraw */
    var runSwapPxGpx = function (useWasm) {
      var w = sim.load(1, { gw: 1088 }), g = w.g, gw = g.gw, idx = 10 * gw + 10;
      w.eval("SIM_WASM = " + useWasm + "; GLR = {};");
      w.drawWorld(g, true);
      g.px[idx] = 0xff112233; g.gpx[idx] = 0xff445566;
      var tmp = g.px; g.px = g.gpx; g.gpx = tmp;
      g.camI = 400;
      w.drawWorld(g);
      return { who: w.eval("simWho(g)"), px: g.px[idx], gpx: g.gpx[idx] };
    };
    var spj = runSwapPxGpx(false), spw = runSwapPxGpx(true);
    check(spw.who === "wasm", "swapped WebGL px/gpx test did not run WASM");
    check(spj.px === 0xff445566 && spj.gpx === 0xff112233 && spw.px === spj.px && spw.gpx === spj.gpx,
      "swapped WebGL px/gpx clobbered layer: js=" + JSON.stringify(spj) + " wasm=" + JSON.stringify(spw));

    /* Case Z2: 2D fallback restores g.gpx to g.gimg independently even when g.px already points at g.img */
    (function () {
      var w = sim.load(1, { gw: 1088 }), g = w.g, gw = g.gw, idx = 10 * gw + 10;
      w.eval("SIM_WASM = true; GLR = {};");
      w.drawWorld(g, true);
      g.gpx[idx] = 0xff778899;
      /* point g.px back to g.img while leaving g.gpx pointing at WASM memory */
      g.px = new Uint32Array(g.img.data.buffer, g.img.data.byteOffset, g.img.data.byteLength >>> 2);
      w.eval("GLR = null;");
      g.camI = 400;
      w.drawWorld(g);
      var imgGpx = new Uint32Array(g.gimg.data.buffer, g.gimg.data.byteOffset, g.gimg.data.byteLength >>> 2)[idx];
      check(g.gpx.buffer === g.gimg.data.buffer && g.gpx[idx] === 0xff778899 && imgGpx === 0xff778899,
        "2D fallback left g.gpx detached from g.gimg: sameBuf=" + (g.gpx.buffer === g.gimg.data.buffer) +
        " gpx=0x" + g.gpx[idx].toString(16) + " gimg=0x" + imgGpx.toString(16));
    })();

    /* Case Z3: invalid column spans & draw/grid dimension mismatch in simDraw and direct WASM sim_draw are rejected with -1 before writing memory */
    (function () {
      var w = sim.load(1, { gw: 32 }), g = w.g;
      w.eval("SIM_WASM = true;");
      check(w.simDraw(g, 0, g.gw, 0, 0) >= 0, "initial valid simDraw failed");
      w.eval("SIM.views.px.fill(0x12345678); SIM.views.gp.fill(0x87654321); SIM.views.wave[0] = 0xab;");
      check(w.simDraw(g, 0, g.gw + 1, 0, 0) === -1, "simDraw accepted X1 > gw");
      check(w.simDraw(g, -1, 4, 0, 0) === -1, "simDraw accepted X0 < 0");
      check(w.simDraw(g, 8, 4, 0, 0) === -1, "simDraw accepted X1 < X0");
      check(w.simDraw(g, 0.5, 4, 0, 0) === -1, "simDraw accepted fractional X0");
      check(w.eval("SIM.ex.sim_draw(0, g.gw + 1, 0, 0, 1)") === -1, "WASM sim_draw accepted x1 > gw");
      check(w.eval("SIM.ex.sim_draw(-1, 4, 0, 0, 1)") === -1, "WASM sim_draw accepted x0 < 0");
      check(w.eval("SIM.ex.sim_draw(8, 4, 0, 0, 1)") === -1, "WASM sim_draw accepted x1 < x0");
      /* draw/grid dimension mismatch must reject BOTH simDraw wrapper (even with swapped WebGL views) and raw sim_draw without touching px, gp, or wave */
      w.eval("SIM.ex.sim_bind_draw(SIM.views.px.byteOffset, SIM.views.gp.byteOffset, SIM.views.bg.byteOffset, SIM.views.wave.byteOffset, SIM.views.haze.byteOffset, SIM.views.wave.byteOffset, g.gw - 4, g.gh);");
      w.eval("GLR = {}; g.px = SIM.views.gp; g.gpx = SIM.views.px;");
      check(w.simDraw(g, 4, 8, 0, 0) === -1, "simDraw wrapper accepted draw/grid dimension mismatch");
      check(w.eval("SIM.ex.sim_draw(0, g.gw, 0, 0, 1)") === -1, "WASM sim_draw accepted draw/grid dimension mismatch");
      check(w.eval("SIM.views.wave[0]") === 0xab &&
            w.eval("SIM.views.px.every(function (v) { return v === 0x12345678; })") &&
            w.eval("SIM.views.gp.every(function (v) { return v === 0x87654321; })"),
        "invalid simDraw/sim_draw modified output buffers or wave[0]");
      /* rejected simDraw with a pending grid upload (new g.T) and g.px viewing V.T must not mutate V.T before rejecting */
      w.eval("g.px = new Uint32Array(SIM.mem.buffer, SIM.views.T.byteOffset, g.m.length); g.gpx = new Uint32Array(g.m.length);");
      var beforePx0 = g.px[0];
      g.T = new Float32Array(g.m.length); g.T.fill(42);
      check(w.simDraw(g, 4, 8, 0, 0) === -1 && g.px[0] === beforePx0,
        "rejected simDraw mutated V.T via simBind before checking sim_draw_ok: before=0x" + beforePx0.toString(16) + " after=0x" + g.px[0].toString(16));
    })();
  });

  test("wasm: haze OOB safety, aliased 2D draw fallback, physics-first relayout pixel rescue, and post-init sand/STILL2 table sync", function () {
    var sim = require("./sim.js");
    /* Case AA1: large negative haze offset at row 0 must not read OOB or trap, and must match JS blend32(bg[j], ...) */
    var runHazeOob = function (useWasm) {
      var w = sim.load(1, { gw: 32 }), g = w.g, M = w.MAT, gw = 32, gh = 5, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.m.fill(M.EMPTY);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.hm.set(g.m); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null;
      g.bg = new Uint32Array(n); g.bg.fill(0xff334455);
      g.px = new Uint32Array(n); g.gpx = new Uint32Array(n);
      g.wave = new Uint8Array(gw); g.haze = new Int8Array(gh); g.dep = new Uint8Array(gw);
      g.T[1] = 100; g.haze[0] = -128;
      w.eval("SIM_WASM = " + useWasm + "; GLR = null;");
      var ret = useWasm ? w.simDraw(g, 1, 2, 0, 0) : 0;
      if (!useWasm) {
        /* JS drawWorld haze formula on cell (1, 0) */
        g.px[1] = w.blend32(g.bg[1 + g.haze[0]], w.HAZE_TINT, (100 - 45) * 0.00066);
      }
      return { ret: ret, px1: g.px[1], who: w.eval("simWho(g)") };
    };
    var hzj = runHazeOob(false), hzw = runHazeOob(true);
    check(hzw.who === "wasm" && hzw.ret >= 0 && hzw.px1 === hzj.px1,
      "haze OOB offset diverged: js=" + JSON.stringify(hzj) + " wasm=" + JSON.stringify(hzw));

    /* Case AA2: partial 2D simDraw with aliased WASM views (g.px=V.gp, g.gpx=V.px) falls back without clobbering untouched columns */
    (function () {
      var w = sim.load(1, { gw: 32 }), g = w.g;
      w.eval("SIM_WASM = true; GLR = {};");
      check(w.simDraw(g, 0, g.gw, 0, 0) >= 0, "initial GL draw failed");
      w.eval("GLR = null; g.px = SIM.views.gp; g.gpx = SIM.views.px; g.px[3] = 0xff556677; g.gpx[3] = 0xffaabbcc;");
      var r = w.simDraw(g, 4, 8, 0, 0);
      check(r === -1 && g.px[3] === 0xff556677 && g.gpx[3] === 0xffaabbcc,
        "aliased 2D simDraw clobbered untouched column: r=" + r + " px3=0x" + g.px[3].toString(16) + " gpx3=0x" + g.gpx[3].toString(16));
    })();

    /* Case AA3: physics-first cross-game relayout rescues incoming game's WebGL pixel views before growing WASM memory */
    (function () {
      var w = sim.load(1, { gw: 16 }), g1 = w.g, M = w.MAT;
      g1.gw = 16; g1.gh = 8;
      var n = 128;
      g1.m = new Uint8Array(n); g1.m.fill(M.STONE);
      g1.stamp = new Uint32Array(n); g1.aux = new Uint8Array(n); g1.sh = new Uint8Array(n); g1.vy = new Uint8Array(n);
      g1.T = new Float32Array(n); g1.T.fill(20); g1.lat = new Float32Array(n);
      g1.hm = new Uint8Array(n); g1.hm.set(g1.m); g1.ha = new Uint8Array(n); g1.hs = new Uint8Array(n);
      g1.pmark = new Uint32Array(n); g1.pstack = new Int32Array(n); g1.fastList = new Int32Array(n);
      g1.dmask = null; g1.bg = new Uint32Array(n); g1.px = new Uint32Array(n); g1.gpx = new Uint32Array(n);
      g1.wave = new Uint8Array(16); g1.haze = new Int8Array(8); g1.dep = new Uint8Array(16);
      g1.img = null; g1.gimg = null;
      w.eval("SIM_WASM = true; GLR = {};");
      check(w.simDraw(g1, 0, 16, 0, 0) >= 0, "g1 WebGL draw failed");
      g1.px[5] = 0xff13579b; g1.gpx[5] = 0xff2468ac;
      var g2 = {
        gw: 32, gh: 4, tick: 0, parity: 0, pressN: 0, pgen: 0, score: 0, t: 0, thermal: false,
        fx: { hiss: 0, whoosh: 0 },
        m: new Uint8Array(n), stamp: new Uint32Array(n), aux: new Uint8Array(n), sh: new Uint8Array(n), vy: new Uint8Array(n),
        T: new Float32Array(n), lat: new Float32Array(n), hm: new Uint8Array(n), ha: new Uint8Array(n), hs: new Uint8Array(n),
        pmark: new Uint32Array(n), pstack: new Int32Array(n), fastList: new Int32Array(n), pressList: new Int32Array(12),
        dmask: null, bg: new Uint32Array(n), px: g1.px, gpx: g1.gpx,
        wave: new Uint8Array(32), haze: new Int8Array(4), dep: new Uint8Array(32)
      };
      g2.m.fill(M.STONE); g2.T.fill(20); g2.hm.set(g2.m);
      /* trigger relayout via heatStep BEFORE simDraw */
      w.heatStep(g2);
      check(g2.px.length === n && g2.gpx.length === n && g2.px[5] === 0xff13579b && g2.gpx[5] === 0xff2468ac,
        "physics-first relayout detached incoming g2 pixel views: pxLen=" + g2.px.length + " gpxLen=" + g2.gpx.length);
      check(w.simDraw(g2, 0, 32, 0, 0) >= 0, "simDraw(g2) failed after physics-first relayout");
    })();

    /* Case AA4: post-init mutation of SAND_CANT to Float32Array(0.5) refreshes WASM masks on next sandStep */
    var runPostCant = function (useWasm) {
      var w = sim.load(1, { gw: 12 }), g = w.g, M = w.MAT, gw = 12, gh = 5, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.m.fill(M.STONE);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      g.m[1 * gw + 4] = M.SAND; g.m[2 * gw + 4] = M.EMPTY; g.hm.set(g.m);
      w.eval("SIM_WASM = " + useWasm + ";");
      /* initialize WASM BEFORE mutating SAND_CANT */
      w.heatStep(g);
      w.eval("SAND_CANT = new Float32Array(SAND_CANT); SAND_CANT[(MAT.SAND << MAT_SHIFT) | MAT.EMPTY] = 0.5;");
      w.sandStep(g);
      return { who: w.eval("simWho(g)"), top: g.m[1 * gw + 4], bot: g.m[2 * gw + 4], sand: M.SAND };
    };
    var pcj = runPostCant(false), pcw = runPostCant(true);
    check(pcw.who === "wasm", "post-init SAND_CANT test did not run WASM");
    check(pcj.top === pcj.sand && pcw.top === pcj.top && pcw.bot === pcj.bot,
      "post-init SAND_CANT=0.5 diverged: js=" + JSON.stringify(pcj) + " wasm=" + JSON.stringify(pcw));

    /* Case AA5: mutating STILL2 independently of STILL (both pre-init and post-init) matches JS word-skip in WASM */
    [false, true].forEach(function (postInit) {
      var runStill2 = function (useWasm) {
        var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 5, n = gw * gh;
        g.gw = gw; g.gh = gh;
        g.m = new Uint8Array(n); g.m.fill(M.STONE);
        g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
        g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
        g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
        g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
        g.dmask = null; g.bg = null;
        for (var sx = 4; sx < 8; sx++) { g.m[1 * gw + sx] = M.SAND; g.m[2 * gw + sx] = M.EMPTY; }
        g.hm.set(g.m);
        w.eval("SIM_WASM = " + useWasm + ";");
        if (postInit) w.heatStep(g);
        w.eval("STILL2 = new Float32Array(STILL2); STILL2[MAT.SAND | (MAT.SAND << 8)] = 0.5;");
        w.sandStep(g);
        return { who: w.eval("simWho(g)"), top4: g.m[1 * gw + 4], bot4: g.m[2 * gw + 4], sand: M.SAND };
      };
      var s2j = runStill2(false), s2w = runStill2(true);
      check(s2w.who === "wasm", "STILL2 (postInit=" + postInit + ") test did not run WASM");
      check(s2j.top4 === s2j.sand && s2j.bot4 === 0 && s2w.top4 === s2j.top4 && s2w.bot4 === s2j.bot4,
        "STILL2 (postInit=" + postInit + ") diverged: js=" + JSON.stringify(s2j) + " wasm=" + JSON.stringify(s2w));
    });

    /* Case AB1: fractional REST_KIND=1.5 matches JS strict equality (=== 1/2/3) both pre-init and post-init */
    [false, true].forEach(function (postInit) {
      var runRestKindFrac = function (useWasm) {
        var w = sim.load(1, { gw: 12 }), g = w.g, M = w.MAT, gw = 12, gh = 5, n = gw * gh;
        g.gw = gw; g.gh = gh;
        g.m = new Uint8Array(n); g.m.fill(M.STONE);
        g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
        g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
        g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
        g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
        g.dmask = null; g.bg = null;
        g.m[2 * gw + 4] = M.WATER; g.hm.set(g.m);
        w.eval("SIM_WASM = " + useWasm + ";");
        if (postInit) w.heatStep(g);
        w.eval("REST_KIND = new Float32Array(REST_KIND); REST_KIND[MAT.WATER] = 1.5; window.PLEASAND_RNG.state = 1;");
        w.sandStep(g);
        return { who: w.eval("simWho(g)"), rng: w.eval("window.PLEASAND_RNG.state") };
      };
      var rkj = runRestKindFrac(false), rkw = runRestKindFrac(true);
      check(rkw.who === "wasm", "REST_KIND=1.5 (postInit=" + postInit + ") test did not run WASM");
      check(rkw.rng === rkj.rng,
        "REST_KIND=1.5 (postInit=" + postInit + ") RNG diverged: js=" + JSON.stringify(rkj) + " wasm=" + JSON.stringify(rkw));
    });

    /* Case AB2: WebGL partial simDraw with g.px overlapping V.wave stages source before writing wave/haze scratch */
    (function () {
      var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 4, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.m.fill(M.STONE);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.hm.set(g.m); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = new Uint32Array(n); g.px = new Uint32Array(n); g.gpx = new Uint32Array(n);
      g.wave = new Uint8Array(gw); g.haze = new Int8Array(gh); g.dep = new Uint8Array(gw);
      g.img = null; g.gimg = null;
      w.eval("SIM_WASM = true; GLR = {};");
      check(w.simDraw(g, 0, gw, 0, 0) >= 0, "initial 16x4 GL draw failed");
      /* place g.px so index 3 (column 3, outside [4, 8)) overlaps SIM.views.wave[0..3], with g.gpx disjoint */
      w.eval("g.gpx = new Uint32Array(64); g.px = new Uint32Array(SIM.mem.buffer, SIM.views.wave.byteOffset - 12, 64); g.px[3] = 0xffabcdef;");
      check(w.simDraw(g, 4, 8, 0, 0) >= 0, "overlapping wave partial GL draw failed");
      check(g.px[3] === 0xffabcdef,
        "WebGL partial simDraw overwrote pixel overlapping V.wave before staging: got 0x" + g.px[3].toString(16));
    })();

    /* Case AC1: live g.wave / g.haze aliasing WASM memory stay intact across simDraw and physics-first relayout */
    (function () {
      var w = sim.load(1, { gw: 16 }), g1 = w.g, M = w.MAT, n = 128;
      g1.gw = 16; g1.gh = 8;
      g1.m = new Uint8Array(n); g1.m.fill(M.STONE);
      g1.stamp = new Uint32Array(n); g1.aux = new Uint8Array(n); g1.sh = new Uint8Array(n); g1.vy = new Uint8Array(n);
      g1.T = new Float32Array(n); g1.T.fill(20); g1.lat = new Float32Array(n);
      g1.hm = new Uint8Array(n); g1.hm.set(g1.m); g1.ha = new Uint8Array(n); g1.hs = new Uint8Array(n);
      g1.pmark = new Uint32Array(n); g1.pstack = new Int32Array(n); g1.fastList = new Int32Array(n);
      g1.dmask = null; g1.bg = new Uint32Array(n); g1.px = new Uint32Array(n); g1.gpx = new Uint32Array(n);
      g1.wave = new Uint8Array(16); g1.haze = new Int8Array(8); g1.dep = new Uint8Array(16);
      g1.img = null; g1.gimg = null;
      w.eval("SIM_WASM = true; GLR = null;");
      check(w.simDraw(g1, 0, 16, 0, 0) >= 0, "initial AC1 draw failed");
      /* point g1.wave into SIM.views.px and verify simDraw preserves g1.wave[0] */
      w.eval("g.wave = new Uint8Array(SIM.mem.buffer, SIM.views.px.byteOffset, 16); g.wave[0] = 3;");
      check(w.simDraw(g1, 0, 16, 0, 0) >= 0 && g1.wave[0] === 3,
        "simDraw overwrote live g.wave viewing V.px: got " + g1.wave[0]);
      /* physics-first cross-game relayout with g2.wave and g2.haze viewing WASM memory must rescue both */
      var g2Wave = w.eval("new Uint8Array(SIM.mem.buffer, SIM.views.px.byteOffset, 32)");
      var g2Haze = w.eval("new Int8Array(SIM.mem.buffer, SIM.views.gp.byteOffset, 4)");
      g2Wave[0] = 3; g2Haze[0] = -1;
      var g2 = {
        gw: 32, gh: 4, tick: 0, parity: 0, pressN: 0, pgen: 0, score: 0, t: 0, thermal: false,
        fx: { hiss: 0, whoosh: 0 },
        m: new Uint8Array(n), stamp: new Uint32Array(n), aux: new Uint8Array(n), sh: new Uint8Array(n), vy: new Uint8Array(n),
        T: new Float32Array(n), lat: new Float32Array(n), hm: new Uint8Array(n), ha: new Uint8Array(n), hs: new Uint8Array(n),
        pmark: new Uint32Array(n), pstack: new Int32Array(n), fastList: new Int32Array(n), pressList: new Int32Array(12),
        dmask: null, bg: new Uint32Array(n), px: new Uint32Array(n), gpx: new Uint32Array(n),
        wave: g2Wave, haze: g2Haze, dep: new Uint8Array(32)
      };
      g2.m.fill(M.STONE); g2.T.fill(20); g2.hm.set(g2.m);
      w.heatStep(g2);
      check(g2.wave.length === 32 && g2.haze.length === 4 && g2.wave[0] === 3 && g2.haze[0] === -1,
        "physics-first relayout detached g2.wave/g2.haze: wLen=" + g2.wave.length + " hLen=" + g2.haze.length);
    })();

    /* Case AC2: evicting a world whose WASM-backed g.px would collide with g.gpx already in g.img.data keeps both layers separate */
    (function () {
      var w = sim.load(1, { gw: 32 }), g1 = w.g;
      w.eval("SIM_WASM = true; GLR = {};");
      w.drawWorld(g1, true);
      g1.px[0] = 0x12345678;
      g1.gpx = new Uint32Array(g1.img.data.buffer, g1.img.data.byteOffset, g1.img.data.byteLength >>> 2);
      g1.gpx[0] = 0x87654321;
      var g2 = {
        gw: 16, gh: 5, tick: 0, parity: 0, pressN: 0, pgen: 0, score: 0, fx: { hiss: 0, whoosh: 0 },
        m: new Uint8Array(80), stamp: new Uint32Array(80), aux: new Uint8Array(80), sh: new Uint8Array(80), vy: new Uint8Array(80),
        T: new Float32Array(80), lat: new Float32Array(80), hm: new Uint8Array(80), ha: new Uint8Array(80), hs: new Uint8Array(80),
        pmark: new Uint32Array(80), pstack: new Int32Array(80), fastList: new Int32Array(80), pressList: new Int32Array(12),
        dmask: null, bg: null
      };
      g2.T.fill(20);
      w.heatStep(g2);
      check(g1.px.buffer !== g1.gpx.buffer && g1.px[0] === 0x12345678 && g1.gpx[0] === 0x87654321,
        "eviction collapsed px and gpx into one buffer: sameBuf=" + (g1.px.buffer === g1.gpx.buffer) +
        " px0=0x" + g1.px[0].toString(16) + " gpx0=0x" + g1.gpx[0].toString(16));
      /* AC2b: reverse mixed eviction (g.gpx in WASM, g.px already in g.gimg.data) */
      var w2 = sim.load(1, { gw: 32 }), gr = w2.g;
      w2.eval("SIM_WASM = true; GLR = {};");
      w2.drawWorld(gr, true);
      gr.gpx[0] = 0x87654321;
      gr.px = new Uint32Array(gr.gimg.data.buffer, gr.gimg.data.byteOffset, gr.gimg.data.byteLength >>> 2);
      gr.px[0] = 0x12345678;
      w2.heatStep(g2);
      check(gr.px.buffer !== gr.gpx.buffer && gr.px[0] === 0x12345678 && gr.gpx[0] === 0x87654321,
        "reverse eviction collapsed px and gpx: sameBuf=" + (gr.px.buffer === gr.gpx.buffer) +
        " px0=0x" + gr.px[0].toString(16) + " gpx0=0x" + gr.gpx[0].toString(16));
      /* AC2c: shared ImageData buffer eviction (g.img and g.gimg share one ArrayBuffer) */
      var w3 = sim.load(1, { gw: 32 }), gs = w3.g;
      gs.gimg = { data: new Uint8ClampedArray(gs.img.data.buffer, gs.img.data.byteOffset, gs.img.data.byteLength), width: gs.gw, height: gs.gh };
      w3.eval("SIM_WASM = true; GLR = {};");
      w3.drawWorld(gs, true);
      gs.px[0] = 0x11112222; gs.gpx[0] = 0x33334444;
      w3.heatStep(g2);
      check(gs.px.buffer !== gs.gpx.buffer && gs.px[0] === 0x11112222 && gs.gpx[0] === 0x33334444,
        "shared-ImageData eviction collapsed px and gpx: sameBuf=" + (gs.px.buffer === gs.gpx.buffer) +
        " px0=0x" + gs.px[0].toString(16) + " gpx0=0x" + gs.gpx[0].toString(16));
      /* AC2d: 2D restoration when g.img and g.gimg share one ArrayBuffer and g.px already backs g.img must not clobber g.px */
      var w4 = sim.load(1, { gw: 1088 }), gd = w4.g;
      gd.gimg = { data: new Uint8ClampedArray(gd.img.data.buffer, gd.img.data.byteOffset, gd.img.data.byteLength), width: gd.gw, height: gd.gh };
      w4.eval("SIM_WASM = true; GLR = {};");
      w4.drawWorld(gd, true);
      gd.gpx[0] = 0xff445566;
      gd.px = new Uint32Array(gd.img.data.buffer, gd.img.data.byteOffset, gd.img.data.byteLength >>> 2);
      gd.px[0] = 0xff112233;
      w4.eval("GLR = null;");
      gd.camI = 100;
      w4.drawWorld(gd);
      check(gd.px.buffer !== gd.gpx.buffer && gd.px[0] === 0xff112233 && gd.gpx[0] === 0xff445566,
        "shared-ImageData 2D restore clobbered px: sameBuf=" + (gd.px.buffer === gd.gpx.buffer) +
        " px0=0x" + gd.px[0].toString(16) + " gpx0=0x" + gd.gpx[0].toString(16));
    })();

    /* Case AD1: unaligned g.m view with mutated REST_KIND[SAND]=3 matches JS scalar walk */
    var runUnalignedM = function (useWasm) {
      var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 5, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.m.fill(M.STONE);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      w.eval("SIM_WASM = " + useWasm + ";");
      w.heatStep(g);
      var raw = new ArrayBuffer(n + 1);
      g.m = new Uint8Array(raw, 1, n);
      g.m.fill(M.STONE);
      g.m[1 * gw + 4] = M.SAND; g.m[2 * gw + 4] = M.EMPTY; g.hm.set(g.m);
      w.eval("REST_KIND[MAT.SAND] = 3;");
      w.sandStep(g);
      return { top: g.m[1 * gw + 4], bot: g.m[2 * gw + 4], sand: M.SAND };
    };
    var umj = runUnalignedM(false), umw = runUnalignedM(true);
    check(umj.bot === umj.sand && umw.top === umj.top && umw.bot === umj.bot,
      "unaligned g.m with REST_KIND[SAND]=3 diverged: js=" + JSON.stringify(umj) + " wasm=" + JSON.stringify(umw));

    /* Case AD2: noncanonical Float64Array g.T is rejected by saveLoad AND agrees between JS and WASM if set directly */
    (function () {
      var w = sim.load(1, { gw: 272 }), g = w.g;
      var doc = w.saveDocument(g);
      var f64 = new Float64Array(g.gw * g.gh);
      f64.fill(20); f64[2 * g.gw + 5] = 2500;
      doc.state.T = w.saveEncode(f64, []);
      var threw = false;
      try { w.saveLoad(g, doc); } catch (e) { threw = true; }
      check(threw, "saveLoad accepted noncanonical Float64Array g.T");
      var runDirectF64 = function (useWasm) {
        var wd = sim.load(1, { gw: 16 }), gd = wd.g, M = wd.MAT, gw = 16, gh = 5, n = gw * gh;
        gd.gw = gw; gd.gh = gh;
        gd.m = new Uint8Array(n); gd.m.fill(M.STONE);
        gd.stamp = new Uint32Array(n); gd.aux = new Uint8Array(n); gd.sh = new Uint8Array(n); gd.vy = new Uint8Array(n);
        gd.T = new Float64Array(n); gd.T.fill(20); gd.T[2 * gw + 5] = 2500;
        gd.lat = new Float32Array(n);
        gd.hm = new Uint8Array(n); gd.hm.set(gd.m); gd.ha = new Uint8Array(n); gd.hs = new Uint8Array(n);
        gd.pmark = new Uint32Array(n); gd.pstack = new Int32Array(n); gd.fastList = new Int32Array(n);
        gd.dmask = null; gd.bg = null;
        wd.eval("SIM_WASM = " + useWasm + "; HEAT_KP.fill(0); HEAT_BK.fill(0);");
        wd.heatStep(gd);
        return { t: gd.T[2 * gw + 5], lat: gd.lat[2 * gw + 5], m: gd.m[2 * gw + 5] };
      };
      var f64j = runDirectF64(false), f64w = runDirectF64(true);
      check(f64j.lat > 0 && f64w.t === f64j.t && f64w.lat === f64j.lat && f64w.m === f64j.m,
        "direct Float64Array g.T diverged: js=" + JSON.stringify(f64j) + " wasm=" + JSON.stringify(f64w));
    })();

    /* Case AE1: shared-ImageData WebGL->2D switch uploads live ember pixels to BOTH vctx.putImageData and gctx.putImageData */
    (function () {
      var w = sim.load(1, { gw: 1088 }), g = w.g, M = w.MAT, gw = g.gw;
      g.gimg = { data: new Uint8ClampedArray(g.img.data.buffer, g.img.data.byteOffset, g.img.data.byteLength), width: gw, height: g.gh };
      w.eval("SIM_WASM = true; GLR = {};");
      w.drawWorld(g, true);
      g.px[0] = 0xff112233; g.gpx[0] = 0xff445566;
      var eIdx = 10 * gw + 120;
      g.m[eIdx] = M.EMBER; g.T[eIdx] = 900; g.hm[eIdx] = M.EMBER;
      g.camI = 100;
      var upV = null, upG = null;
      var origV = g.vctx.putImageData, origG = g.gctx.putImageData;
      g.vctx.putImageData = function (im) { upV = im; };
      g.gctx.putImageData = function (im) { upG = im; };
      try {
        w.eval("GLR = null;");
        w.gameDraw(g, w.ctx);
      } finally {
        g.vctx.putImageData = origV; g.gctx.putImageData = origG;
      }
      check(upV !== null && upG !== null && upV.data.buffer !== upG.data.buffer,
        "shared-ImageData gameDraw did not upload distinct ImageData buffers");
      var v32 = new Uint32Array(upV.data.buffer, upV.data.byteOffset, upV.data.byteLength >>> 2);
      var g32 = new Uint32Array(upG.data.buffer, upG.data.byteOffset, upG.data.byteLength >>> 2);
      check(v32[eIdx] !== 0 && g32[eIdx] !== 0 && v32[0] === 0xff112233 && g32[0] === 0xff445566,
        "shared-ImageData gameDraw uploaded stale pixels: vE=0x" + v32[eIdx].toString(16) +
        " gE=0x" + g32[eIdx].toString(16) + " v0=0x" + v32[0].toString(16) + " g0=0x" + g32[0].toString(16));
    })();

    /* Case AE2: unaligned ImageData (byteOffset = 1) must not throw RangeError on eviction or 2D drawWorld restore */
    (function () {
      var w = sim.load(1, { gw: 32 }), g = w.g, bytes = g.gw * g.gh * 4;
      g.img = { data: new Uint8ClampedArray(new ArrayBuffer(bytes + 1), 1, bytes), width: g.gw, height: g.gh };
      g.gimg = { data: new Uint8ClampedArray(new ArrayBuffer(bytes + 1), 1, bytes), width: g.gw, height: g.gh };
      w.eval("SIM_WASM = true; GLR = {};");
      w.drawWorld(g, true);
      g.px[0] = 0xff223344; g.gpx[0] = 0xff556677;
      var g2 = {
        gw: 16, gh: 5, tick: 0, parity: 0, pressN: 0, pgen: 0, score: 0, fx: { hiss: 0, whoosh: 0 },
        m: new Uint8Array(80), stamp: new Uint32Array(80), aux: new Uint8Array(80), sh: new Uint8Array(80), vy: new Uint8Array(80),
        T: new Float32Array(80), lat: new Float32Array(80), hm: new Uint8Array(80), ha: new Uint8Array(80), hs: new Uint8Array(80),
        pmark: new Uint32Array(80), pstack: new Int32Array(80), fastList: new Int32Array(80), pressList: new Int32Array(12),
        dmask: null, bg: null
      };
      g2.T.fill(20);
      w.heatStep(g2);
      check(g.px[0] === 0xff223344 && g.gpx[0] === 0xff556677, "unaligned ImageData eviction lost pixels");
      w.eval("GLR = null;");
      w.drawWorld(g);
      check((g.img.data.byteOffset & 3) === 0 && (g.gimg.data.byteOffset & 3) === 0 &&
            g.px.buffer === g.img.data.buffer && g.gpx.buffer === g.gimg.data.buffer,
        "unaligned ImageData 2D drawWorld did not restore aligned ImageData");
    })();

    /* Case AE3: drawWorld detaches overlapping g.haze / g.wave BEFORE populating them so untouched WebGL pixels stay intact */
    (function () {
      var w = sim.load(1, { gw: 1088 }), g = w.g;
      w.eval("SIM_WASM = true; GLR = {};");
      w.drawWorld(g, true);
      g.px[0] = 0xff112233;
      g.haze = new Int8Array(g.px.buffer, g.px.byteOffset, g.gh);
      g.camI = 100;
      w.drawWorld(g);
      check(g.px[0] === 0xff112233 && g.haze.buffer !== g.px.buffer,
        "drawWorld overwrote untouched pixel 0 via overlapping g.haze: px0=0x" + g.px[0].toString(16));
    })();

    /* Case AE4: overlapping canonical grid views (g.aux = g.sh) fall back to JS, while disjoint views of one buffer still run WASM */
    (function () {
      var runOverlap = function (useWasm, overlap) {
        var w = sim.load(1, { gw: 12 }), g = w.g, M = w.MAT, gw = 12, gh = 5, n = gw * gh;
        g.gw = gw; g.gh = gh;
        g.m = new Uint8Array(n); g.m.fill(M.STONE);
        g.stamp = new Uint32Array(n); g.vy = new Uint8Array(n);
        if (overlap) {
          g.sh = new Uint8Array(n); g.aux = g.sh;
        } else {
          var shared = new ArrayBuffer(n * 2);
          g.sh = new Uint8Array(shared, 0, n); g.aux = new Uint8Array(shared, n, n);
        }
        g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
        g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
        g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
        g.dmask = null; g.bg = null;
        g.m[14] = M.SAND; g.m[26] = M.EMPTY; g.hm.set(g.m);
        g.sh[14] = 77; g.sh[26] = 10;
        if (!overlap) { g.aux[14] = 77; g.aux[26] = 10; }
        w.eval("SIM_WASM = " + useWasm + ";");
        w.sandStep(g);
        return { who: w.eval("simWho(g)"), a14: g.aux[14], a26: g.aux[26], s14: g.sh[14], s26: g.sh[26] };
      };
      var ovj = runOverlap(false, true), ovw = runOverlap(true, true);
      check(ovj.a14 === 77 && ovj.a26 === 10 && ovw.a14 === ovj.a14 && ovw.a26 === ovj.a26 && ovw.s14 === ovj.s14 && ovw.s26 === ovj.s26,
        "overlapping g.aux=g.sh diverged: js=" + JSON.stringify(ovj) + " wasm=" + JSON.stringify(ovw));
      var dj = runOverlap(false, false), dw = runOverlap(true, false);
      check(dw.who === "wasm" && dj.a26 === 77 && dw.a14 === dj.a14 && dw.a26 === dj.a26 && dw.s14 === dj.s14 && dw.s26 === dj.s26,
        "disjoint shared-buffer views diverged: js=" + JSON.stringify(dj) + " wasm=" + JSON.stringify(dw));
    })();
  });

  test("wasm: pressList overlap, draw scratch/output isolation, ImageData stride validation, and short-layer partial redraw", function () {
    var sim = require("./sim.js");
    /* Case AF1: g.pressList overlapping g.stamp falls back to JS both before first bind and after initial WASM bind */
    [false, true].forEach(function (afterBind) {
      var runPressOverlap = function (useWasm) {
        var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 5, n = gw * gh;
        g.gw = gw; g.gh = gh;
        g.m = new Uint8Array(n); g.m.fill(M.STONE);
        g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
        g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
        g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
        g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
        g.dmask = null; g.bg = null;
        for (var k = 0; k < 10; k++) {
          var c = 1 + (k % 7) * 2, r = k < 7 ? 1 : 3;
          g.m[r * gw + c] = M.EMPTY; g.m[(r + 1) * gw + c] = M.WATER;
        }
        g.hm.set(g.m);
        w.eval("SIM_WASM = " + useWasm + ";");
        if (afterBind) w.heatStep(g);
        g.pressList = new Int32Array(g.stamp.buffer, g.stamp.byteOffset, 12);
        w.sandStep(g);
        return { who: w.eval("simWho(g)"), s0: g.stamp[0], pn: g.pressN };
      };
      var poj = runPressOverlap(false), pow = runPressOverlap(true);
      check(poj.s0 > 0 && pow.who === "js" && pow.s0 === poj.s0 && pow.pn === poj.pn,
        "g.pressList overlapping g.stamp (afterBind=" + afterBind + ") diverged: js=" + JSON.stringify(poj) + " wasm=" + JSON.stringify(pow));
    });

    /* Case AF2: drawWorld detaches g.wave overlapping g.sh before writing wave values */
    (function () {
      var w = sim.load(1, { gw: 32 }), g = w.g, M = w.MAT;
      g.m.fill(M.STONE); g.hm.set(g.m); g.sh[0] = 123;
      g.wave = g.sh.subarray(0, g.gw);
      w.eval("SIM_WASM = true; GLR = null;");
      w.drawWorld(g, true);
      check(g.sh[0] === 123 && g.wave.buffer !== g.sh.buffer,
        "drawWorld overwrote g.sh[0] via overlapping g.wave: sh0=" + g.sh[0]);
    })();

    /* Case AF3: drawWorld separates overlapping g.px/g.gpx (WebGL) and pixel/grid views (g.gpx over g.T) */
    (function () {
      var overlaps = function (a, b) {
        return a.buffer === b.buffer && a.byteOffset < b.byteOffset + b.byteLength && b.byteOffset < a.byteOffset + a.byteLength;
      };
      var w = sim.load(1, { gw: 32 }), g = w.g, M = w.MAT, n = g.m.length;
      g.m.fill(M.STONE); g.hm.set(g.m); g.T.fill(20);
      w.eval("SIM_WASM = true; GLR = {};");
      g.gpx = g.px;
      w.drawWorld(g, true);
      check(!overlaps(g.gpx, g.px) && g.gpx[0] === 0 && g.px[0] !== 0,
        "WebGL drawWorld leaked stone colour into aliased g.gpx: px0=0x" + g.px[0].toString(16) + " gpx0=0x" + g.gpx[0].toString(16));
      [false, true].forEach(function (useWasm) {
        var wt = sim.load(1, { gw: 32 }), gt = wt.g;
        gt.m.fill(M.STONE); gt.hm.set(gt.m); gt.T.fill(35);
        gt.gpx = new Uint32Array(gt.T.buffer, gt.T.byteOffset, n);
        wt.eval("SIM_WASM = " + useWasm + "; GLR = {};");
        wt.drawWorld(gt, true);
        check(gt.T[0] === 35 && !overlaps(gt.gpx, gt.T),
          "drawWorld (wasm=" + useWasm + ") cleared g.T via overlapping g.gpx: T0=" + gt.T[0]);
      });
    })();

    /* Case AF4: 2D restoration rejects ImageData with wrong width/height stride (e.g. 136x372 for 272x186) */
    (function () {
      var w = sim.load(1, { gw: 272 }), g = w.g, bytes = g.gw * g.gh * 4;
      g.img = { data: new Uint8ClampedArray(bytes), width: g.gw >> 1, height: g.gh << 1 };
      g.gimg = { data: new Uint8ClampedArray(bytes), width: g.gw >> 1, height: g.gh << 1 };
      w.eval("SIM_WASM = true; GLR = null;");
      w.drawWorld(g);
      check(g.img.width === g.gw && g.img.height === g.gh && g.gimg.width === g.gw && g.gimg.height === g.gh,
        "2D restore accepted wrong-stride ImageData: img=" + g.img.width + "x" + g.img.height + " gimg=" + g.gimg.width + "x" + g.gimg.height);
    })();

    /* Case AF5: repairing too-short g.px and g.gpx on partial redraw preserves valid pixels at untouched column 0 */
    (function () {
      var w = sim.load(1, { gw: 1088 }), g = w.g;
      g.px = new Uint32Array(64); g.px[0] = 0xff112233;
      g.gpx = new Uint32Array(64); g.gpx[0] = 0xff445566;
      w.eval("SIM_WASM = true; GLR = null;");
      g.camI = 400;
      w.drawWorld(g);
      check(g.px.length === g.gw * g.gh && g.gpx.length === g.gw * g.gh &&
            g.px[0] === 0xff112233 && g.gpx[0] === 0xff445566,
        "short-layer 2D repair erased untouched column 0: px0=0x" + g.px[0].toString(16) + " gpx0=0x" + g.gpx[0].toString(16));
    })();

    /* Case AG1: overlapping g.m inside g.T disables JS heat word shortcuts so JS matches pure scalar walk */
    (function () {
      var runOverlapHeat = function (disableWord) {
        var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 5, n = gw * gh;
        g.gw = gw; g.gh = gh;
        g.T = new Float32Array(n); g.T.fill(20);
        g.m = new Uint8Array(g.T.buffer, g.T.byteOffset + n * 4 - n, n);
        g.m.fill(M.STONE);
        g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
        g.lat = new Float32Array(n);
        g.hm = new Uint8Array(n); g.hm.set(g.m); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
        g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
        g.dmask = null; g.bg = null;
        /* warm cell adjacent to the overlapping region so conduction writes into T[60..79] which aliases m[0..79] */
        g.T[58] = 500; g.T[43] = 500;
        w.eval("SIM_WASM = true;");
        if (disableWord) w.eval("SIM_WASM = false; heatColdRow = function () { return 0; }; heatSolidWord = function () { throw new Error('word'); };");
        if (disableWord) {
          /* force scalar walk by making hm unaligned and overriding heatW check via nested flag or unaligned T?
             Instead compare against a clean non-word scalar step where heatW is forced false */
          var origViews = w.heatViews;
          w.eval("var __hv = heatViews; heatViews = function (gg) { __hv(gg); heatM32 = null; heatT32 = null; heatL32 = null; heatW = false; };");
        }
        w.heatStep(g);
        var t32 = new Uint32Array(g.T.buffer, g.T.byteOffset, n);
        return { who: w.eval("simWho(g)"), t59: t32[59], t60: t32[60], t58: t32[58] };
      };
      var ref = runOverlapHeat(true), got = runOverlapHeat(false);
      check(got.who === "js" && got.t59 === ref.t59 && got.t60 === ref.t60 && got.t58 === ref.t58,
        "overlapping g.m/g.T diverged from scalar heatStep: ref=" + JSON.stringify(ref) + " got=" + JSON.stringify(got));
    })();

    /* Case AG2: evicting a WebGL world must not write into g.img if g.img shares a buffer with live g.sh */
    (function () {
      var w = sim.load(1, { gw: 16 }), g1 = w.g, M = w.MAT, gw = 16, gh = 5, n = gw * gh;
      g1.gw = gw; g1.gh = gh;
      g1.m = new Uint8Array(n); g1.m.fill(M.STONE);
      g1.stamp = new Uint32Array(n); g1.aux = new Uint8Array(n); g1.vy = new Uint8Array(n);
      g1.T = new Float32Array(n); g1.T.fill(20); g1.lat = new Float32Array(n);
      g1.hm = new Uint8Array(n); g1.hm.set(g1.m); g1.ha = new Uint8Array(n); g1.hs = new Uint8Array(n);
      g1.pmark = new Uint32Array(n); g1.pstack = new Int32Array(n); g1.fastList = new Int32Array(n);
      g1.dmask = null; g1.bg = new Uint32Array(n); g1.px = new Uint32Array(n); g1.gpx = new Uint32Array(n);
      g1.wave = new Uint8Array(gw); g1.haze = new Int8Array(gh); g1.dep = new Uint8Array(gw);
      g1.sh = new Uint8Array(n); g1.sh[0] = 123;
      g1.img = { data: new Uint8ClampedArray(n * 4), width: gw, height: gh };
      g1.gimg = { data: new Uint8ClampedArray(n * 4), width: gw, height: gh };
      w.eval("SIM_WASM = true; GLR = {};");
      w.drawWorld(g1, true);
      var px0 = g1.px[0];
      /* after WebGL draw, point g1.img and g1.sh at one shared external buffer */
      var shared = new ArrayBuffer(n * 4);
      g1.img = { data: new Uint8ClampedArray(shared, 0, n * 4), width: gw, height: gh };
      g1.sh = new Uint8Array(shared, 0, n); g1.sh[0] = 123;
      var g2 = {
        gw: 32, gh: 4, tick: 0, parity: 0, pressN: 0, pgen: 0, score: 0, fx: { hiss: 0, whoosh: 0 },
        m: new Uint8Array(128), stamp: new Uint32Array(128), aux: new Uint8Array(128), sh: new Uint8Array(128), vy: new Uint8Array(128),
        T: new Float32Array(128), lat: new Float32Array(128), hm: new Uint8Array(128), ha: new Uint8Array(128), hs: new Uint8Array(128),
        pmark: new Uint32Array(128), pstack: new Int32Array(128), fastList: new Int32Array(128), pressList: new Int32Array(12),
        dmask: null, bg: null
      };
      g2.T.fill(20);
      w.heatStep(g2);
      check(g1.sh[0] === 123 && g1.px[0] === px0 && g1.px.buffer !== shared,
        "eviction overwrote live g1.sh via shared g1.img: sh0=" + g1.sh[0] + " px0=0x" + g1.px[0].toString(16));
    })();

    /* Case AG3: protected view inventory covers zmark in 2D drawWorld AND turfLo in direct 2D simDraw */
    (function () {
      var w = sim.load(1, { gw: 32 }), g = w.g, n = g.m.length;
      var zbuf = new ArrayBuffer(n * 4);
      g.zmark = new Uint32Array(zbuf, 0, n); g.zmark[0] = 123;
      g.gpx = new Uint32Array(zbuf, 0, n);
      w.eval("SIM_WASM = true; GLR = null;");
      w.drawWorld(g, true);
      check(g.zmark[0] === 123, "2D drawWorld cleared g.zmark[0] via overlapping g.gpx: got " + g.zmark[0]);
      var tbuf = new ArrayBuffer(n * 4);
      g.turfLo = new Int32Array(tbuf, 0, g.gh); g.turfLo[0] = 77;
      g.gpx = new Uint32Array(tbuf, 0, n);
      var r = w.simDraw(g, 0, g.gw, 0, 0);
      check(r === -1 && g.turfLo[0] === 77,
        "direct 2D simDraw overwrote g.turfLo[0] via overlapping g.gpx: r=" + r + " turfLo0=" + g.turfLo[0]);
    })();

    /* Case AG4: normalize short layers in WebGL AND Uint8Array layers over ImageData in 2D */
    (function () {
      var w = sim.load(1, { gw: 1088 }), g = w.g, n = g.gw * g.gh;
      g.px = new Uint32Array(64); g.px[0] = 0xff112233;
      g.gpx = new Uint32Array(64); g.gpx[0] = 0xff445566;
      w.eval("SIM_WASM = true; GLR = {};");
      g.camI = 400;
      w.drawWorld(g);
      check(g.px instanceof Uint32Array && g.px.length === n && g.gpx instanceof Uint32Array && g.gpx.length === n &&
            g.px[0] === 0xff112233 && g.gpx[0] === 0xff445566,
        "WebGL short-layer repair failed: pxLen=" + g.px.length + " gpxLen=" + g.gpx.length +
        " px0=0x" + g.px[0].toString(16) + " gpx0=0x" + g.gpx[0].toString(16));
      var w2 = sim.load(1, { gw: 32 }), g2 = w2.g, n2 = g2.gw * g2.gh;
      g2.m.fill(w2.MAT.STONE); g2.hm.set(g2.m);
      g2.px = new Uint8Array(g2.img.data.buffer, g2.img.data.byteOffset, g2.img.data.byteLength);
      w2.eval("SIM_WASM = true; GLR = null;");
      w2.drawWorld(g2, true);
      check(g2.px instanceof Uint32Array && g2.px.length === n2 && (g2.px[0] >>> 24) === 0xff,
        "2D drawWorld did not repair Uint8Array g.px over ImageData: ctor=" + g2.px.constructor.name + " px0=0x" + g2.px[0].toString(16));
    })();
  });

  test("wasm: internal WASM draw overlap, safe view cloning, short hm, missing pressList, RNG forgery, live crop/palette sync, browser table sync, and bNext pruning", function () {
    var sim = require("./sim.js");
    /* Case AH1: simDraw rejects when a protected view (g.zmark) overlaps WASM's internal V.px, even if caller px/gpx are disjoint */
    [null, {}].forEach(function (glMode) {
      var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 5, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.m.fill(M.STONE);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.hm.set(g.m); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n); g.pressList = new Int32Array(12);
      g.dmask = null; g.bg = new Uint32Array(n); g.px = new Uint32Array(n); g.gpx = new Uint32Array(n);
      g.wave = new Uint8Array(gw); g.haze = new Int8Array(gh); g.dep = new Uint8Array(gw);
      w.eval("SIM_WASM = true; GLR = null;");
      check(w.simDraw(g, 0, gw, 0, 0) >= 0, "AH1 initial draw failed");
      w.eval("g.zmark = new Uint32Array(SIM.mem.buffer, SIM.views.px.byteOffset, " + n + "); g.zmark[0] = 0xdeadbeef;");
      w.eval("GLR = " + (glMode ? "{}" : "null") + ";");
      var r = w.simDraw(g, 0, gw, 0, 0);
      check(r === -1 && g.zmark[0] === 0xdeadbeef,
        "simDraw (gl=" + !!glMode + ") overwrote g.zmark viewing V.px: r=" + r + " zmark0=0x" + g.zmark[0].toString(16));
    });

    /* Case AH2: rescuing DataView, Node Buffer, and WASM-backed g.zmark across eviction & memory growth */
    (function () {
      var w = sim.load(1, { gw: 16 }), g1 = w.g, M = w.MAT, n = 80;
      g1.gw = 16; g1.gh = 5;
      g1.m = new Uint8Array(n); g1.m.fill(M.STONE);
      g1.stamp = new Uint32Array(n); g1.aux = new Uint8Array(n); g1.sh = new Uint8Array(n); g1.vy = new Uint8Array(n);
      g1.T = new Float32Array(n); g1.T.fill(20); g1.lat = new Float32Array(n);
      g1.hm = new Uint8Array(n); g1.hm.set(g1.m); g1.ha = new Uint8Array(n); g1.hs = new Uint8Array(n);
      g1.pmark = new Uint32Array(n); g1.pstack = new Int32Array(n); g1.fastList = new Int32Array(n); g1.pressList = new Int32Array(12);
      g1.dmask = null; g1.bg = new Uint32Array(n); g1.px = new Uint32Array(n); g1.gpx = new Uint32Array(n);
      g1.wave = new Uint8Array(16); g1.haze = new Int8Array(5); g1.dep = new Uint8Array(16);
      w.eval("SIM_WASM = true; GLR = {};");
      check(w.simDraw(g1, 0, 16, 0, 0) >= 0, "AH2 initial draw failed");
      /* DataView in g1.px, Node Buffer in g1.gpx, and WASM-backed g1.zmark */
      w.eval("g.px = new DataView(SIM.mem.buffer, SIM.views.px.byteOffset, " + (n * 4) + "); g.px.setUint32(0, 0x11223344, true);");
      w.eval("g.gpx = Buffer.from(SIM.mem.buffer, SIM.views.gp.byteOffset, " + (n * 4) + "); g.gpx.writeUInt32LE(0x55667788, 0);");
      w.eval("g.zmark = new Uint32Array(SIM.mem.buffer, SIM.views.px.byteOffset, " + n + ");");
      var g2 = sim.load(1, { gw: 272 }).g;
      w.heatStep(g2);
      check(g1.px instanceof DataView && g1.px.byteLength === n * 4 && g1.px.getUint32(0, true) === 0x11223344,
        "DataView rescue failed across relayout");
      check(Buffer.isBuffer(g1.gpx) && g1.gpx.byteLength === n * 4 && g1.gpx.readUInt32LE(0) === 0x55667788,
        "Buffer rescue failed across relayout");
      check(g1.zmark instanceof Uint32Array && g1.zmark.length === n && g1.zmark[0] === 0x11223344,
        "WASM-backed g1.zmark detached across relayout: len=" + g1.zmark.length);
    })();

    /* Case AH3: short g.hm view must not throw RangeError in JS heatViews or WASM dispatch */
    [false, true].forEach(function (useWasm) {
      var w = sim.load(1, { gw: 8 }), g = w.g, M = w.MAT, gw = 8, gh = 4, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = new Uint8Array(n); g.m.fill(M.STONE);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(1); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n); g.pressList = new Int32Array(12);
      g.dmask = null; g.bg = null;
      w.eval("SIM_WASM = " + useWasm + ";");
      w.heatStep(g);
      check(g.T[0] === 20, "short g.hm heatStep (wasm=" + useWasm + ") failed");
    });

    /* Case AH4: missing g.pressList = null has identical outcome (throws) in JS and WASM */
    (function () {
      var runMissingPress = function (useWasm) {
        var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 5, n = gw * gh;
        g.gw = gw; g.gh = gh;
        g.m = new Uint8Array(n); g.m.fill(M.STONE);
        g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
        g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
        g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
        g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
        g.pressList = null; g.dmask = null; g.bg = null;
        g.m[1 * gw + 4] = M.EMPTY; g.m[2 * gw + 4] = M.WATER;
        g.m[1 * gw + 8] = M.EMPTY; g.m[2 * gw + 8] = M.WATER;
        g.hm.set(g.m);
        w.eval("SIM_WASM = " + useWasm + ";");
        try { w.sandStep(g); return "ok"; } catch (e) { return "threw"; }
      };
      var mpj = runMissingPress(false), mpw = runMissingPress(true);
      check(mpj === "threw" && mpw === "threw",
        "missing pressList diverged: js=" + mpj + " wasm=" + mpw);
    })();

    /* Case AH5: replacing both window.PLEASAND_RNG.random and Math.random with a custom callback falls back to JS */
    (function () {
      var runForgedRng = function (useWasm) {
        var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT;
        g.m.fill(M.STONE); g.m[2 * g.gw + 4] = M.FIRE; g.T[2 * g.gw + 4] = 800; g.hm.set(g.m);
        w.eval("SIM_WASM = " + useWasm + "; GLR = null; window.__calls = 0; var __cb = function () { window.__calls++; return 0.5; }; window.PLEASAND_RNG.random = __cb; Math.random = __cb;");
        w.drawWorld(g, true);
        return { calls: w.eval("window.__calls"), who: w.eval("simWho(g)") };
      };
      var frj = runForgedRng(false), frw = runForgedRng(true);
      check(frj.calls > 0 && frw.calls === frj.calls && frw.who === "js",
        "forged PLEASAND_RNG.random bypassed JS fallback: js=" + JSON.stringify(frj) + " wasm=" + JSON.stringify(frw));
    })();

    /* Case AH6: post-bind mutation of L_GROW (crop const) and SAND_PAL (palette) stays in sync in WASM */
    (function () {
      var runCropGrow = function (useWasm) {
        var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 6, n = gw * gh;
        g.gw = gw; g.gh = gh;
        g.m = new Uint8Array(n); g.m.fill(M.STONE);
        g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
        g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
        g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
        g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n); g.pressList = new Int32Array(12);
        g.dmask = null; g.bg = null;
        g.m[2 * gw + 4] = M.WATER; g.m[3 * gw + 4] = M.CROP; g.m[4 * gw + 4] = M.SOIL;
        g.hm.set(g.m);
        w.eval("SIM_WASM = " + useWasm + ";");
        w.heatStep(g);
        w.eval("L_GROW = 200; window.PLEASAND_RNG.state = 1;");
        w.sandStep(g);
        return { who: w.eval("simWho(g)"), rng: w.eval("window.PLEASAND_RNG.state"), cropAux: g.aux[3 * gw + 4], cropM: g.m[3 * gw + 4] };
      };
      var cgj = runCropGrow(false), cgw = runCropGrow(true);
      check(cgw.who === "wasm" && cgw.rng === cgj.rng && cgw.cropAux === cgj.cropAux && cgw.cropM === cgj.cropM,
        "post-bind L_GROW mutation diverged: js=" + JSON.stringify(cgj) + " wasm=" + JSON.stringify(cgw));
      var runPalMut = function (useWasm) {
        var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT;
        g.m.fill(M.STONE); g.sh.fill(0); g.T.fill(20); g.hm.set(g.m);
        w.eval("SIM_WASM = " + useWasm + "; GLR = null;");
        w.drawWorld(g, true);
        w.eval("SAND_PAL[MAT.STONE][0] = 0xff123456;");
        w.drawWorld(g, true);
        return { who: w.eval("simWho(g)"), px: g.px[2 * g.gw + 4] };
      };
      var pmj = runPalMut(false), pmw = runPalMut(true);
      check(pmw.who === "wasm" && pmj.px === 0xff123456 && pmw.px === pmj.px,
        "post-bind SAND_PAL mutation diverged: js=" + JSON.stringify(pmj) + " wasm=" + JSON.stringify(pmw));
    })();

    /* Case AH7: browser table-sync branch (SIM_BUF = null, no Node Buffer) detects post-bind sand table mutations */
    (function () {
      var runNoBuf = function (useWasm) {
        var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 5, n = gw * gh;
        g.gw = gw; g.gh = gh;
        g.m = new Uint8Array(n); g.m.fill(M.STONE);
        g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
        g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
        g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
        g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n); g.pressList = new Int32Array(12);
        g.dmask = null; g.bg = null;
        g.m[1 * gw + 4] = M.SAND; g.m[2 * gw + 4] = M.EMPTY; g.hm.set(g.m);
        w.eval("SIM_WASM = " + useWasm + "; SIM_BUF = null;");
        w.heatStep(g);
        w.eval("SAND_CANT[(MAT.SAND << MAT_SHIFT) | MAT.EMPTY] = 1;");
        w.sandStep(g);
        return { who: w.eval("simWho(g)"), top: g.m[1 * gw + 4], bot: g.m[2 * gw + 4], sand: M.SAND };
      };
      var nbj = runNoBuf(false), nbw = runNoBuf(true);
      check(nbw.who === "wasm" && nbj.top === nbj.sand && nbw.top === nbj.top && nbw.bot === nbj.bot,
        "browser table-sync (SIM_BUF=null) diverged: js=" + JSON.stringify(nbj) + " wasm=" + JSON.stringify(nbw));
    })();

    /* Case AH8: build.ts bNext candidate pruning matches unpruned reference on equal distances, farther-but-reachable, and random plans */
    (function () {
      var w = sim.load(1, { gw: 64 }), g = w.g, M = w.MAT, gw = g.gw, gh = g.gh;
      g.m.fill(M.EMPTY);
      for (var x = 0; x < gw; x++) g.m[(gh - 1) * gw + x] = M.STONE;
      g.hm.set(g.m);
      var bNextRef = function (s, p) {
        var P = s.plan, tick = g.tick, ph = 1e9, wantPay = !!(p && s.wonder), hasPay = false, donePh = false;
        var reachPay = null, bestPay = null, bestPayD = 1e9, reachAny = null, bestAny = null, bestAnyD = 1e9;
        var px = p ? p.x : 0, py = p ? p.y : 0, fy = p ? Math.floor(py) : 0;
        for (var k = 0; k < P.length; k++) {
          var e = P[k], eph = e.ph;
          if (eph > ph || (donePh && eph === ph)) continue;
          if (e.wait > tick || e.off > tick) continue;
          var c = g.m[e.i];
          if (!e.strip) {
            if (e.v !== M.EMPTY) { if (c === e.v || (e.v === M.CONCRETE && c === M.MORTAR)) continue; }
            else if (c === M.EMPTY || w.bOk(g, e)) continue;
          } else if (e.gone) continue;
          if (!w.bFree(g, e)) continue;
          if (eph < ph) { ph = eph; hasPay = false; donePh = false; reachPay = bestPay = reachAny = bestAny = null; bestPayD = bestAnyD = 1e9; }
          if (!w.bSupported(g, e)) continue;
          if (!p) { bestAny = e; donePh = true; continue; }
          var ex = e.i % gw, ey = (e.i / gw) | 0;
          var inReach = Math.abs(ex + 0.5 - px) <= (e.rx || w.B_REACH_X) && ey >= fy - (e.ru || w.B_REACH_UP) && ey <= fy + (e.rd || w.B_REACH_DOWN);
          if (wantPay && w.bCanPay(g, p, s, e)) {
            hasPay = true;
            if (inReach) { reachPay = e; donePh = true; }
            else { var dp = Math.abs(ex + 0.5 - px) + Math.abs(ey - py); if (dp < bestPayD) { bestPayD = dp; bestPay = e; } }
          } else if (!hasPay && !reachAny) {
            if (inReach) { reachAny = e; if (!wantPay) donePh = true; }
            else { var da = Math.abs(ex + 0.5 - px) + Math.abs(ey - py); if (da < bestAnyD) { bestAnyD = da; bestAny = e; } }
          }
        }
        if (ph === 1e9) return null;
        return hasPay ? (reachPay || bestPay) : (reachAny || bestAny);
      };
      var p = { x: 20.5, y: gh - 2, wood: 10, stone: 10, boards: 10, logs: 10, iron: 10 };
      /* 1. equal-distance tie breaking: (10, gh-2) and (30, gh-2) both at Manhattan distance 10 */
      var eL = { i: (gh - 2) * gw + 10, v: M.WOOD, ph: 1, wait: 0, off: 0 };
      var eR = { i: (gh - 2) * gw + 30, v: M.WOOD, ph: 1, wait: 0, off: 0 };
      var sEq = { plan: [eL, eR], wonder: false };
      check(w.bNext(g, sEq, p) === eL && bNextRef(sEq, p) === eL, "bNext equal-distance tie-break diverged");
      /* 2. farther candidate (dist 12) that IS within custom reach rx=15 beats closer out-of-reach candidate (dist 10) */
      var eFarReach = { i: (gh - 2) * gw + 32, v: M.WOOD, ph: 1, wait: 0, off: 0, rx: 15 };
      var sReach = { plan: [eL, eFarReach], wonder: false };
      check(w.bNext(g, sReach, p) === eFarReach && bNextRef(sReach, p) === eFarReach,
        "bNext pruned farther-but-reachable candidate");
      /* 3. randomized 40-plan differential sweep */
      var rs = 12345;
      var nr = function () { rs = (rs * 1664525 + 1013904223) >>> 0; return rs / 4294967296; };
      for (var t = 0; t < 40; t++) {
        var plan = [];
        for (var k = 0; k < 18; k++) {
          var cx = 4 + ((nr() * (gw - 8)) | 0), cy = gh - 2 - ((nr() * 3) | 0);
          var entry = { i: cy * gw + cx, v: M.WOOD, ph: 1 + ((nr() * 2) | 0), wait: 0, off: 0 };
          if (nr() < 0.25) entry.rx = 16;
          plan.push(entry);
        }
        var sr = { plan: plan, wonder: false };
        check(w.bNext(g, sr, p) === bNextRef(sr, p), "bNext random plan " + t + " diverged from unpruned reference");
      }
    })();

    /* Case AI1: g.zmark = g.m.subarray(0) preserves live alias both before bind and across eviction */
    (function () {
      var runAlias = function (useWasm) {
        var w = sim.load(1, { gw: 12 }), g = w.g, M = w.MAT, gw = 12, gh = 5, n = gw * gh;
        g.gw = gw; g.gh = gh;
        g.m = new Uint8Array(n); g.m.fill(M.STONE);
        g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
        g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
        g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
        g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n); g.pressList = new Int32Array(12);
        g.dmask = null; g.bg = null;
        g.m[14] = M.SAND; g.m[26] = M.EMPTY; g.hm.set(g.m);
        g.zmark = g.m.subarray(0);
        w.eval("SIM_WASM = " + useWasm + ";");
        w.sandStep(g);
        return { m26: g.m[26], z26: g.zmark[26], sand: M.SAND };
      };
      var alj = runAlias(false), alw = runAlias(true);
      check(alj.z26 === alj.sand && alw.m26 === alj.m26 && alw.z26 === alj.z26,
        "pre-bind g.zmark=g.m.subarray(0) alias diverged: js=" + JSON.stringify(alj) + " wasm=" + JSON.stringify(alw));
      /* post-bind alias preserved across eviction */
      var w2 = sim.load(1, { gw: 16 }), g1 = w2.g, g2 = sim.load(1, { gw: 272 }).g;
      w2.eval("SIM_WASM = true;");
      w2.heatStep(g1);
      g1.zmark = g1.m.subarray(0);
      w2.heatStep(g2);
      g1.m[0] = 99;
      check(g1.zmark[0] === 99, "eviction broke post-bind g.zmark=g.m.subarray(0) shared buffer: zmark0=" + g1.zmark[0]);
    })();

    /* Case AI2: drawWorld detaches Node Buffer g.wave aliasing g.sh without mutating g.sh */
    [false, true].forEach(function (useWasm) {
      var w = sim.load(1, { gw: 32 }), g = w.g, M = w.MAT;
      g.m.fill(M.STONE); g.hm.set(g.m); g.sh[0] = 123;
      g.wave = Buffer.from(g.sh.buffer, g.sh.byteOffset, g.gw);
      w.eval("SIM_WASM = " + useWasm + "; GLR = null;");
      w.drawWorld(g, true);
      check(g.sh[0] === 123 && g.wave.buffer !== g.sh.buffer,
        "drawWorld (wasm=" + useWasm + ") overwrote g.sh[0] via aliased Buffer g.wave: sh0=" + g.sh[0]);
    });

    /* Case AI3: lowering L_GROW = 0.2 post-bind does not suppress unpotashed crop growth in WASM */
    (function () {
      var runLowGrow = function (useWasm) {
        var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 6, n = gw * gh;
        g.gw = gw; g.gh = gh;
        g.m = new Uint8Array(n); g.m.fill(M.EMPTY);
        g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
        g.T = new Float32Array(n); g.T.fill(20); g.lat = new Float32Array(n);
        g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
        g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n); g.pressList = new Int32Array(12);
        g.dmask = null; g.bg = null;
        g.m[2 * gw + 4] = M.WHEAT; g.m[3 * gw + 4] = M.CROP; g.m[4 * gw + 4] = M.SOIL;
        g.hm.set(g.m);
        w.eval("SIM_WASM = " + useWasm + ";");
        w.heatStep(g);
        w.eval("L_GROW = 0.2; window.PLEASAND_RNG.state = 1982;");
        w.sandStep(g);
        return { who: w.eval("simWho(g)"), cropM: g.m[3 * gw + 4], wheat: M.WHEAT, rng: w.eval("window.PLEASAND_RNG.state") };
      };
      var lgj = runLowGrow(false), lgw = runLowGrow(true);
      check(lgw.who === "wasm" && lgj.cropM === lgj.wheat && lgw.cropM === lgj.cropM && lgw.rng === lgj.rng,
        "L_GROW=0.2 diverged on unpotashed crop: js=" + JSON.stringify(lgj) + " wasm=" + JSON.stringify(lgw));
    })();

    /* Case AI4: short SAND_PAL row clears stale shades AND >6 SAND_DEEP rows match JS */
    (function () {
      var runShortPal = function (useWasm) {
        var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT;
        g.m.fill(M.STONE); g.sh.fill(0); g.sh[2 * g.gw + 5] = 1; g.T.fill(20); g.hm.set(g.m);
        w.eval("SIM_WASM = " + useWasm + "; GLR = null;");
        w.drawWorld(g, true);
        w.eval("SAND_PAL[MAT.STONE] = new Uint32Array([0xff112233]);");
        w.drawWorld(g, true);
        return { px0: g.px[2 * g.gw + 4], px1: g.px[2 * g.gw + 5] };
      };
      var spj = runShortPal(false), spw = runShortPal(true);
      check(spj.px0 === 0xff112233 && spj.px1 === 0 && spw.px0 === spj.px0 && spw.px1 === spj.px1,
        "short SAND_PAL row retained stale shade in WASM: js=" + JSON.stringify(spj) + " wasm=" + JSON.stringify(spw));

      var runExtraDeep = function (useWasm) {
        var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT;
        g.m.fill(M.STONE); g.m[2 * g.gw + 4] = M.SALTWATER; g.sh.fill(0); g.T.fill(20); g.hm.set(g.m);
        w.eval("SIM_WASM = " + useWasm + "; GLR = null;");
        w.drawWorld(g, true);
        w.eval("SAND_DEEP[MAT.STONE] = new Uint32Array(17 * 256).fill(0xff123456);");
        w.drawWorld(g, true);
        return { saltPx: g.px[2 * g.gw + 4], stonePx: g.px[2 * g.gw + 5] };
      };
      var fdj = runExtraDeep(false), fdw = runExtraDeep(true);
      check(fdw.saltPx === fdj.saltPx && fdw.stonePx === fdj.stonePx && fdj.stonePx === 0xff123456,
        "7th SAND_DEEP row diverged: js=" + JSON.stringify(fdj) + " wasm=" + JSON.stringify(fdw));
    })();

    /* Case AI5: GLOW_STEP = 0 post-bind uses ToInt32(Infinity) === 0 in both JS and WASM */
    (function () {
      var runGlowZero = function (useWasm) {
        var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT;
        g.m.fill(M.STONE); g.sh.fill(0); g.T.fill(20); g.T[2 * g.gw + 4] = 1000; g.hm.set(g.m);
        w.eval("SIM_WASM = " + useWasm + "; GLR = null;");
        w.drawWorld(g, true);
        w.eval("GLOW_STEP = 0;");
        w.drawWorld(g, true);
        return { who: w.eval("simWho(g)"), px: g.px[2 * g.gw + 4] };
      };
      var gzj = runGlowZero(false), gzw = runGlowZero(true);
      check(gzw.who === "wasm" && gzw.px === gzj.px,
        "GLOW_STEP=0 glow index diverged: js=" + JSON.stringify(gzj) + " wasm=" + JSON.stringify(gzw));
    })();
  });
};
