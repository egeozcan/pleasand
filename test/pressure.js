/* =====================================================================
   PLEASAND  --  test/pressure.js

   steam shut in (pressure.ts): a pot over a fire rattles, strains and
   bursts, glass first and iron last, and concrete never; a burst makes
   no heat and loses none; what it throws comes down, and sinks in a
   pond; with no room in the air it waits. steam over water pushes it up
   a pipe and out, as a fountain, or up a standpipe into a pond; water
   does not level back in under it (world.ts sandPressure, and the same
   in wasm/src/lib.rs). a village that never shuts steam in never looks.
   played by the JS step and the WebAssembly one alike.
   required by test/run.js
   ===================================================================== */
"use strict";
var H = require("../harness"), snap = require("../harness/snapshot.js");

module.exports = function (test, check) {
  function open(seed, wasm) {
    var h = H.open({ seed: seed, gw: 272 });
    if (wasm != null) h.eval("SIM_WASM = " + (wasm ? "true" : "false"));
    return h;
  }
  function steamBursts(g) { return (g.booms || []).filter(function (b) { return b.steam; }); }
  /* a sealed pot of mat with 1-cell walls, W by D inside, D-1 rows of water, a row of heater under it and inert under
     that, high in a cleared sky: its inside's top left at (x0, y0) */
  function pot(h, x0, y0, mat, heater, W, D) {
    W = W || 6; D = D || 5;
    h.fill(x0 - 1, y0 - 1, W + 2, D + 2, mat); h.fill(x0, y0, W, D, "EMPTY"); h.fill(x0, y0 + 1, W, D - 1, "WATER");
    if (heater) h.fill(x0 - 1, y0 + D + 1, W + 2, 1, heater);
    h.fill(x0 - 1, y0 + D + 2, W + 2, 1, "INERT");
  }
  /* the fountain (ideas/steam-pressure.md §0.5): an 8 by 5 chamber of firebrick two thick, set in stone and full of water,
     a torch row under it, and a pipe out of its bottom right corner, run cells along and up to a basin bw wide at the
     ground (row 30): its mouth. the riser's column is returned */
  function fountain(h, run, bw, heater) {
    var cx = 80, cy = 50, W = 8, D = 5, px = cx + W + run, b0 = Math.max(4, px - (bw >> 1));
    h.fill(4, 0, 264, 30, "EMPTY"); h.fill(4, 30, 264, 40, "STONE");
    h.fill(cx - 2, cy - 2, W + 4, D + 4, "FIREBRICK"); h.fill(cx, cy, W, D, "WATER");
    if (heater !== null) h.fill(cx - 2, cy + D + 2, W + 4, 1, heater || "TORCH");
    h.fill(cx + W, cy + D - 1, run + 1, 1, "WATER"); h.fill(px, 32, 1, cy + D - 32, "WATER");
    h.fill(b0, 30, bw, 2, "EMPTY"); h.fill(b0, 31, bw, 1, "WATER");
    return px;
  }

  test("pressure: a plain village never looks at a pocket, and water levels as it did", function () {
    [[1, "plain"], [2, "plain"], [1, "leftovers"]].forEach(function (c) {
      var h = open(c[0], false);
      if (c[1] !== "plain") require("../harness/soak.js").applyPreset(h, c[1]);
      h.eval("var _pp = prPocket; g._pk = 0; prPocket = function (g, s) { g._pk++; return _pp(g, s); };" +
             "var _ph = prHeld; g._hd = 0; prHeld = function (g, j) { var r = _ph(g, j); if (r) g._hd++; return r; }");
      h.step(12000);
      check(h.g._pk === 0 && h.g._hd === 0, "seed " + c[0] + " (" + c[1] + "): " + h.g._pk + " pockets looked at, " + h.g._hd + " levellings refused");
    });
  });

  [false, true].forEach(function (wasm) {
    var by = wasm ? " (WebAssembly)" : " (JS)";
    test("pressure: an iron pot over a torch rattles, strains and loses the middle of its lid" + by, function () {
      var h = open(7, wasm), g = h.g, M = h.mat, x0 = 100, y0 = 30, rat = -1, burst = -1, out = -1, t, x;
      h.fill(x0 - 10, y0 - 20, 26, 30, "EMPTY");
      pot(h, x0, y0, "METAL", "TORCH");
      for (t = 1; t <= 300 && out < 0; t++) {
        h.step(1);
        if (rat < 0 && g.prHot) rat = t;
        if (burst < 0 && steamBursts(g).length) {
          burst = t;
          var b = steamBursts(g)[0], lid = [];
          for (x = x0 - 1; x <= x0 + 6; x++) if (g.m[(y0 - 1) * g.gw + x] !== M.METAL) lid.push(x);
          check(b.y === y0 - 1 && lid.length === 3 && lid[2] - lid[0] === 2 && lid[0] >= x0 + 1 && lid[2] <= x0 + 4,
                "it went at " + b.x + "," + b.y + ", and the lid is open at " + lid.join(","));
        }
        if (burst > 0) for (var j = 0; j < (y0 - 2) * g.gw; j++) if (g.m[j] === M.STEAM && j % g.gw >= x0 - 8 && j % g.gw <= x0 + 14) { out = t; break; }
      }
      check(rat > 0 && rat <= 60, "the first rattle came at " + rat);
      check(burst >= 90 && burst <= 140, "it burst at " + burst);
      check(out > 0 && out - burst <= 120, "no steam out over it " + (out - burst) + " ticks after");
    });
  });

  test("pressure: a burst makes and loses no heat, and its pieces land with it", function () {
    var h = open(7, false), g = h.g, x0 = 100, y0 = 30;
    h.fill(x0 - 14, y0 - 24, 34, 40, "EMPTY");
    pot(h, x0, y0, "METAL", "TORCH");
    for (var t = 0; t < 200 && !(g.prHot && g.prHot[0].strain > 0); t++) h.step(1);
    check(g.prHot && g.prHot[0].strain > 0, "it never strained");
    function total() {
      var s = 0, n = g.m.length, q;
      h.eval("for (var j = 0; j < g.m.length; j++) heatSync(g, j)");
      for (q = 0; q < n; q++) s += h.eval("heatQ")(g, q);
      for (q = 0; q < g.np; q++) if (g.pk[q] === 0) s += g.pt[q];
      return s;
    }
    var e = g.prHot[0], L = h.eval("PR_LAST"), np0 = g.np, q0 = total();
    check(h.eval("prBurst")(g, e.i, 0, e.R, L.P, L.n), "it would not burst");
    var q1 = total();
    check(g.np > np0, "nothing was thrown");
    check(Math.abs(q1 - q0) <= 1e-3 * Math.abs(q0), "the burst changed the heat from " + q0.toFixed(1) + " to " + q1.toFixed(1));
    var part = h.eval("partStep");
    for (t = 0; t < 300; t++) part(g);
    var q2 = total(), left = 0;
    for (var q = 0; q < g.np; q++) if (g.pk[q] === 0) left++;
    check(left === 0, left + " pieces still in the air");
    check(Math.abs(q2 - q0) <= 1e-3 * Math.abs(q0), "the pieces landing changed the heat from " + q0.toFixed(1) + " to " + q2.toFixed(1));
  });

  test("pressure: glass goes before stone, stone and brick before iron, and concrete never even strains", function () {
    var h = open(7, false), g = h.g, mats = ["GLASS", "STONE", "BRICK", "METAL", "CONCRETE"], at = {}, strained = false, k, t;
    h.fill(40, 10, 120, 30, "EMPTY");
    h.fill(49, 36, 5 * 11 + 2, 1, "TORCH");
    for (k = 0; k < 5; k++) pot(h, 50 + k * 11, 30, mats[k], null);
    h.fill(49, 37, 5 * 11 + 2, 1, "INERT");
    for (t = 1; t <= 1500; t++) {
      h.step(1);
      steamBursts(g).forEach(function (b) { var u = Math.round((b.x - 50) / 11); if (at[mats[u]] == null) at[mats[u]] = t; });
      (g.prHot || []).forEach(function (e) { if (e.x >= 50 + 4 * 11 - 1 && e.x <= 50 + 4 * 11 + 6) strained = true; });
    }
    check(at.GLASS < at.STONE && at.STONE < at.METAL && at.BRICK < at.METAL, "the order was " + JSON.stringify(at));
    check(at.CONCRETE == null && !strained, "the concrete pot rattled or went: " + JSON.stringify(at));
  });

  test("pressure: ten pots on one row of a wide valley all go together, none waiting for the ones to its left", function () {
    var h = H.open({ seed: 3, gw: 1088 }), g = h.g, at = [];
    h.eval("var _pb = prBurst; prBurst = function (g, b, d, R, P, n) { var r = _pb(g, b, d, R, P, n); if (r) (g._b = g._b || []).push(g.tick); return r; }");
    for (var k = 0; k < 10; k++) { h.fill(56 + k * 100, 10, 14, 20, "EMPTY"); pot(h, 60 + k * 100, 20, "METAL", "TORCH"); }
    h.step(300);
    at = g._b || [];
    check(at.length === 10 && Math.max.apply(null, at) - Math.min.apply(null, at) <= 20, "they went at " + at.join(", "));
  });

  test("pressure: a pot with a hole in it, three cells of steam in rock, and hot air under a pond never burst", function () {
    var h = open(7, false), g = h.g;
    h.fill(30, 4, 200, 50, "EMPTY");
    pot(h, 40, 30, "GLASS", "TORCH"); h.fill(42, 29, 1, 1, "EMPTY");           /* a hole in the lid */
    h.fill(70, 26, 12, 12, "STONE"); h.fill(74, 30, 3, 1, "STEAM");               /* three cells of steam shut in rock */
    h.fill(73, 31, 5, 1, "TORCH");
    h.fill(100, 24, 14, 12, "STONE"); h.fill(102, 24, 10, 4, "WATER");          /* a pond open to the sky, and air shut in under its bed */
    h.fill(103, 29, 8, 3, "EMPTY"); h.fill(103, 33, 8, 1, "TORCH");
    var hot = 0;
    for (var t = 0; t < 1500; t++) { h.step(1); if (g.prHot) hot++; }
    check(!g.got.pressure && !hot, "something rattled (" + hot + " looks) or burst");
  });

  test("pressure: a piece thrown at a ceiling comes down to the floor, one thrown into a pond sinks to its bed, and timber floats", function () {
    var h = open(7, false), g = h.g, M = h.mat, gw = g.gw, fling = h.eval("sandFling"), life = h.eval("PR_LIFE");
    h.fill(40, 4, 120, 50, "EMPTY");
    h.fill(40, 20, 40, 1, "STONE"); h.fill(40, 40, 40, 1, "STONE");                /* a ceiling and a floor */
    h.fill(100, 40, 30, 1, "STONE"); h.fill(100, 30, 1, 10, "STONE"); h.fill(129, 30, 1, 10, "STONE"); h.fill(101, 32, 28, 8, "WATER");
    function throwIt(x, y, v, vx, vy) { h.place(x, y, v); check(fling(g, y * gw + x, vx, vy), "could not throw it"); g.pl[g.np - 1] = life; }
    throwIt(60, 35, "METAL", 0, -3);
    throwIt(105, 20, "METAL", 0.6, -0.5);
    throwIt(120, 20, "PLANK", 0.3, -0.5);
    h.eval("var _p = partStep; for (var t = 0; t < 400; t++) partStep(g)");
    check(g.m[39 * gw + 60] === M.METAL && g.m[21 * gw + 60] !== M.METAL, "the iron thrown at the ceiling is not on the floor");
    var iron = -1, plank = -1;
    for (var y = 30; y < 40; y++) for (var x = 101; x < 129; x++) { if (g.m[y * gw + x] === M.METAL) iron = y; if (g.m[y * gw + x] === M.PLANK) plank = y; }
    check(iron === 39, "the iron in the pond is at row " + iron + ", not on its bed (39)");
    check(plank === 31, "the plank is at row " + plank + ", not on the water (31)");
  });

  test("pressure: with no room in the air for its pieces, a burst waits, and comes when there is room", function () {
    var h = open(7, false), g = h.g, x0 = 100, y0 = 30, PMAX = h.eval("PMAX"), add = h.eval("partAdd"), t;
    h.fill(x0 - 10, y0 - 20, 26, 30, "EMPTY");
    pot(h, x0, y0, "METAL", "TORCH");
    for (t = 0; t < 400; t++) {
      while (g.np < PMAX - 300) add(g, 3, 2, 2, 0, 0, 2, 0);
      h.step(1);
    }
    check(!steamBursts(g).length, "it burst with the air full");
    check(g.prHot && g.prHot[0].strain >= h.eval("PR_HOLD"), "it is not strained to the limit: " + JSON.stringify(g.prHot));
    for (t = 0; t < 30 && !steamBursts(g).length; t++) h.step(1);
    check(steamBursts(g).length === 1, "it did not burst once there was room");
  });

  test("pressure: a peasant on the lid when it goes is thrown and not set alight, and one twenty away runs", function () {
    var bad = [];
    [1, 2, 3, 4, 5].forEach(function (seed) {
      var h = open(seed, false), g = h.g, x0 = 100, y0 = 30;
      h.fill(x0 - 30, y0 - 20, 70, 30, "EMPTY");
      pot(h, x0, y0, "METAL", null);
      var P = g.peasants.filter(function (p) { return !p.dead; });
      if (P.length < 2) return;
      P.forEach(function (p, k) { p.x = x0 + 1 + (k % 4); p.y = y0 - 1; p.task = null; p.state = "walk"; p.fire = 0; });
      var far = P[P.length - 1]; far.x = x0 + 3 + 20; far.y = y0 + 6; far.panic = 0;
      h.eval("prBurst")(g, (y0 - 1) * g.gw + x0 + 3, 0, 9, 16, 24);
      P.forEach(function (p) { if (p === far) return; if (p.state !== "fly" || p.fire) bad.push("seed " + seed + ": " + p.name + " " + p.state + (p.fire ? " on fire" : "")); });
      if (!(far.panic > 0)) bad.push("seed " + seed + ": " + far.name + " twenty away did not run");
    });
    check(!bad.length, bad.join("; "));
  });

  test("pressure: a rattle is heard: everybody walking near it backs off, and the brave do not", function () {
    var h = open(1, false), g = h.g, x0 = 100, y0 = 30, t;
    h.fill(x0 - 30, y0 - 20, 70, 30, "EMPTY"); h.fill(x0 - 30, y0 + 6, 70, 2, "STONE");
    pot(h, x0, y0, "METAL", "TORCH");
    var P = g.peasants.filter(function (p) { return !p.dead; }).slice(0, 3);
    P.forEach(function (p, k) { p.x = x0 + 14 + k * 3; p.y = y0 + 6; p.task = null; p.state = "walk"; p.panic = 0; p.dir = -1; });
    for (t = 0; t < 200 && !g.prHot; t++) h.step(1);
    check(!!g.prHot && !g.got.pressure, "it never rattled");
    h.step(4);
    check(P[0].panic > 0 && P[1].panic > 0 && P[0].dir === 1, "the two near it: panic " + P[0].panic + ", " + P[1].panic + ", the first going " + P[0].dir);
    /* (somebody at work at something hot on purpose: the organist, minding her boiler) */
    P[2].panic = 0; P[2].state = "walk"; P[2].x = x0 + 10; P[2].y = y0 + 6; P[2].task = { kind: "organ", t: 0, act: 0, brave: true };
    h.eval("prWarn")(g, g.prHot[0]);
    check(!(P[2].panic > 0), "the brave one backed off too");
  });

  test("pressure: saved while straining and loaded, it goes on exactly as it would have", function () {
    var a = open(7), g = a.g, x0 = 100, y0 = 30;
    a.fill(x0 - 10, y0 - 20, 26, 30, "EMPTY");
    pot(a, x0, y0, "METAL", "TORCH");
    for (var t = 0; t < 400 && !(g.prHot && g.prHot[0].strain > 10); t++) a.step(1);
    check(g.prHot && g.prHot[0].strain > 10 && !g.got.pressure, "it never strained");
    var b = H.open({ seed: 1, gw: 272 }), r = b.load(JSON.parse(JSON.stringify(a.save())));
    check(r.deterministic, "the save did not load as deterministic");
    a.step(600); b.step(600);
    check(a.g.got.pressure && b.g.got.pressure, "it did not burst after the save");
    check(a.hash() === b.hash(), "the loaded village went another way");
  });

  test("pressure: water does not level in under steam, and does once it is gone", function () {
    /* a U-bend in a tank of inert: the left arm full, the right arm empty, steam held over the right arm's mouth */
    var h = open(1, false), g = h.g, M = h.mat, gw = g.gw, x0 = 100, y0 = 10, t, k;
    h.fill(x0 - 1, y0 - 4, 14, 20, "INERT");
    h.fill(x0, y0 - 4, 3, 15, "EMPTY"); h.fill(x0 + 9, y0 - 4, 3, 15, "EMPTY"); h.fill(x0, y0 + 11, 12, 3, "EMPTY");
    h.fill(x0, y0, 3, 14, "WATER"); h.fill(x0, y0 + 11, 12, 3, "WATER");
    function right() { var n = 0; for (var y = y0 - 4; y < y0 + 11; y++) for (var x = x0 + 9; x < x0 + 12; x++) if (g.m[y * gw + x] === M.WATER) n++; return n; }
    for (t = 0; t < 600; t++) { for (k = 0; k < 3; k++) h.place(x0 + 9 + k, y0 - 4, "STEAM"); h.step(1); }
    var held = right();
    h.step(900);
    var after = right();
    check(held <= 3, held + " cells of water levelled in under the steam");
    check(after >= 12, "only " + after + " cells levelled in once the steam was gone");
  });

  [1, 2, 3].forEach(function (seed) {
    test.clearSkies("pressure: a chamber with a pipe out of its bottom corner is a fountain, and bursts nothing (seed " + seed + ")", function () {
      var h = open(seed), g = h.g, thrown = 0;
      fountain(h, 4, 9);
      for (var t = 0; t < 6000; t++) {
        h.step(1);
        for (var q = 0; q < g.np; q++) if (g.pk[q] === 0 && g.pm[q] === h.mat.WATER && g.ppy[q] < 20) thrown++;
      }
      check(thrown >= 300, "water was thrown ten rows over the mouth only " + thrown + " times");
      check(!g.got.pressure, "it burst");
    });
  });

  test("pressure: a basin seventeen times the size does not change what the chamber's steam has to push", function () {
    /* the chamber two rows of steam over three of water, the pipe and the basin full, looked at at once */
    function look(bw) {
      var h = open(1, false), g = h.g, L = null;
      fountain(h, 4, bw, null);
      h.fill(80, 50, 8, 2, "STEAM");
      for (var t = 0; t < 8 && !(L && L.V); t++) { h.step(1); L = h.eval("PR_LAST"); }
      check(L && L.V, "the chamber was not looked at with a basin " + bw + " wide");
      return L;
    }
    var a = look(9), b = look(151);
    check(a.n === 16 && a.V === b.V && a.P === b.P, "with a basin 9 wide, n " + a.n + " V " + a.V + " P " + a.P.toFixed(2) + "; 151 wide, n " + b.n + " V " + b.V + " P " + b.P.toFixed(2));
  });

  test.clearSkies("pressure: a standpipe lifts the chamber's water thirty rows into a pond", function () {
    var h = open(1), g = h.g, M = h.mat, G0 = 30, top = G0 - 8, px = fountain(h, 4, 1), pond = 0;
    h.fill(px - 1, top, 1, G0 - top, "STONE"); h.fill(px + 1, top, 1, G0 - top, "STONE"); h.fill(px, 30, 1, 2, "WATER");
    h.fill(px + 2 + 14, G0 - 6, 1, 6, "STONE");
    h.step(6000);
    for (var y = G0 - 6; y < G0; y++) for (var x = px + 2; x < px + 16; x++) if (g.m[y * g.gw + x] === M.WATER) pond++;
    check(pond >= 15, "only " + pond + " cells in the pond");
    check(!g.got.pressure, "it burst");
  });

  /* a valved METAL pot: pot() with a SAFETY VALVE in the middle of its lid (and iron over that, for one with no air beyond).
     how many looks it vented in, the most P it vented at, and its water and steam when it is done */
  function valved(seed, heater, W, D, o) {
    o = o || {};
    var h = open(seed, o.wasm == null ? null : o.wasm), g = h.g, M = h.mat, x0 = 100, y0 = 30, vx = x0 + (W >> 1), r = { vents: 0, Pmax: 0, pitch: 0 };
    h.fill(x0 - 10, y0 - 20, W + 20, D + 30, "EMPTY");
    pot(h, x0, y0, "METAL", heater, W, D);
    h.fill(vx, y0 - 1, 1, 1, "VALVE");
    if (o.shut) h.fill(vx, y0 - 2, 1, 1, "METAL");
    if (o.faucet) h.fill(x0, y0, 1, 1, "FAUCET");
    h.eval("var _pv = prVent; prVent = function (g, P, V, gp, np) { var r = _pv(g, P, V, gp, np); if (r) { g._v = (g._v || 0) + 1; g._vt = g.tick; g._pm = Math.max(g._pm || 0, P); } return r; }");
    for (var t = 0; t < (o.ticks || 3000); t++) { h.step(1); if (g.prPitch && !r.pitch) r.pitch = g.prPitch; }
    r.vents = g._v || 0; r.last = g._vt || 0; r.Pmax = g._pm || 0; r.burst = !!g.got.pressure; r.h = h;
    r.water = 0; r.steam = 0;
    for (var y = y0; y < y0 + D; y++) for (var x = x0; x < x0 + W; x++) { var c = g.m[y * g.gw + x]; if (c === M.WATER) r.water++; else if (c === M.STEAM) r.steam++; }
    return r;
  }

  test("pressure: SAFETY VALVE is in MORE under BUILDING, with a colour, a name and a description", function () {
    var h = open(1), k = h.eval("PICK.findIndex(function (p) { return p.name === 'SAFETY VALVE'; })");
    var p = h.eval("PICK[" + k + "]"), M = h.mat;
    check(k > h.eval("PICK_N") && p.more === "build" && p.m === M.VALVE && p.desc.length > 20, "SAFETY VALVE's entry: " + JSON.stringify(p));
    check(h.eval("SAND_SHADES[MAT.VALVE].length") === 4 && h.eval("SOLID[MAT.VALVE] && STILL[MAT.VALVE] && CONDUCTS[MAT.VALVE]"), "no shades, or not solid, still and a conductor");
    check(h.eval("MORE_TOP") > h.eval("PLAY_Y"), "MORE's flyout runs up off the field");
  });

  test("pressure: a valved iron pot over a torch whistles and never bursts, and its water all goes up", function () {
    [1, 2].forEach(function (seed) {
      var r = valved(seed, "TORCH", 6, 5);
      check(r.vents > 0 && !r.burst && r.Pmax < 9, "seed " + seed + ": " + r.vents + " vents, P at most " + r.Pmax.toFixed(1) + (r.burst ? ", and it burst" : ""));
      check(r.water === 0 && r.steam <= 7, "seed " + seed + ": " + r.water + " water and " + r.steam + " steam left in it");
    });
    var e = valved(1, "EMBER", 10, 7);
    check(e.vents > 0 && !e.burst && e.Pmax < 6, "over embers: " + e.vents + " vents, P at most " + e.Pmax.toFixed(1));
  });

  test("pressure: a valved pot with a faucet in it is still whistling at 3,000, and a valve with no air beyond it is only iron", function () {
    var f = valved(1, "TORCH", 6, 5, { faucet: true });
    check(!f.burst && f.vents > 100 && f.last > 2900, "with a faucet: " + f.vents + " vents, the last at " + f.last + (f.burst ? ", and it burst" : ""));
    var s = valved(1, "TORCH", 6, 5, { shut: true, ticks: 400 });
    check(s.vents === 0 && s.burst, "shut in: " + s.vents + " vents, " + (s.burst ? "burst" : "did not burst"));
    var w = valved(1, "TORCH", 6, 5, { wasm: true, ticks: 600 });
    check(w.vents > 0 && !w.burst && w.h.eval("simWho(g)") === "wasm", "by the WebAssembly step: " + w.vents + " vents");
  });

  /* (within a few hertz: a bubble still down in the water is in neither the pocket nor its water, for a look or two) */
  test("pressure: pots of 30, 48 and 68 cells whistle at 880, 696 and 584", function () {
    [[6, 5, 880], [8, 6, 696], [17, 4, 584]].forEach(function (c) {
      var r = valved(1, "TORCH", c[0], c[1], { ticks: 400 });
      check(Math.abs(r.pitch - c[2]) <= c[2] * 0.03, c[0] + " by " + c[1] + ": " + r.pitch + " Hz");
    });
  });

  test.clearSkies("pressure: an eruption gets an ooh, a fountain gets watchers, and a duck on the mouth goes up", function () {
    [1, 2, 3].forEach(function (seed) {
      var h = open(seed), g = h.g, px = fountain(h, 4, 9), up = -1, watch = 0, t;
      g.peasants.filter(function (p) { return !p.dead; }).forEach(function (p, k) { p.x = px + 15 + (k % 6) * 4; p.y = 29; p.task = null; p.state = "walk"; p.vx = p.vy = 0; });
      h.eval("duckSpawn(g, " + px + ", 31)");
      var d = g.ducks[g.ducks.length - 1];
      h.eval("var _pr = peasantsReact; g._gy = 0; peasantsReact = function (g, k, x, y) { if (k === 'geyser') g._gy++; return _pr(g, k, x, y); }");
      for (t = 0; t < 6000; t++) {
        /* (the duck kept sat on the mouth, till it goes up) */
        if (up < 0 && d.state !== "thrown" && t % 5 === 0) { d.x = px + 0.5; d.y = 31; d.vx = d.vy = 0; d.state = "swim"; d.fire = 0; }
        h.step(1);
        if (up < 0 && d.state === "thrown" && d.vy < -1.5) up = t;
        watch = Math.max(watch, g.peasants.filter(function (p) { return !p.dead && p.task && p.task.of === "geyser"; }).length);
      }
      check(g._gy >= 1 && watch >= 2 && up > 0, "seed " + seed + ": " + g._gy + " eruptions, " + watch + " watching at once, the duck " + (up > 0 ? "up at " + up : "never went up"));
      check(h.eval("iTaskWatch.toString()").indexOf("baths") > 0, "a geyser watch sparks nothing");
    });
  });

  test("pressure: a pot bursting and a fountain playing go the same by the WebAssembly step as by the JS", function () {
    var a = open(3, false), b = open(3, true);
    [a, b].forEach(function (h) { fountain(h, 4, 9); h.fill(150, 4, 30, 24, "EMPTY"); pot(h, 160, 16, "GLASS", "TORCH"); });
    for (var t = 0; t < 3000; t += 250) {
      a.step(250); b.step(250);
      var ha = snap.stateHash(a.g), hb = snap.stateHash(b.g);
      if (ha.hash !== hb.hash) check(false, "update " + a.ticks + ": they differ in g." + Object.keys(ha.fields).filter(function (f) { return ha.fields[f] !== hb.fields[f]; }).join(", g."));
    }
    check(a.g.got.pressure, "the pot did not burst");
    check(a.eval("simWho(g)") === "js" && b.eval("simWho(g)") === "wasm", "not played by the steps asked for");
  });
};
