/* =====================================================================
   PLEASAND  --  test/heat.js

   the heat step walks the valley by words where it can (four cells at a
   time: cold words, idle words, steady words, air), and cell by cell
   where it cannot. the two walks must come to the same world, bit for
   bit, dice and all. two games of one seed are given the same cells; in
   the second the temperatures are moved four bytes off a double, so the
   step cannot walk it by words (heat.ts heatViews) and goes cell by
   cell, as it was first written. then both are stepped, and compared
   after every step. required by test/run.js
   ===================================================================== */
"use strict";

module.exports = function (test, check, sim) {
  /* both walks are played twice: the JS's by words against the JS's by cells, and the WebAssembly step (simwasm.ts, which
     walks by words) against the JS's by cells. the dice are test/sim.js's LCG (rolled natively in mode 2) */
  [false, true].forEach(function (wasm) { suite(test, check, sim, wasm); });
};

function suite(test, check, sim, wasm) {
  var test0 = test;
  test = function (name, fn) { test0(name + (wasm ? " (WebAssembly against the JS)" : ""), fn); };
  /* a (by words) and b (zero-skip cell-by-cell reference: disables word walk, band scan, AND cold-row skips), gw wide */
  function pair(gw) {
    var a = sim.load(5, { gw: gw }), b = sim.load(5, { gw: gw }), gb = b.g, n = gb.T.length;
    var T = new Float32Array(new ArrayBuffer(n * 4 + 8), 4, n);
    T.set(gb.T); gb.T = T;
    var m = new Uint8Array(new ArrayBuffer(n + 4), 1, n);
    m.set(gb.m); gb.m = m;
    a.eval("SIM_WASM = " + wasm); b.eval("SIM_WASM = false; heatColdRow = function () { return 0; };");
    if (wasm) check(a.eval("SIM_MOD !== null && !SIM_DEAD"), "the WebAssembly step did not load (is simwasm-bin.js built? wasm/build.sh)");
    return { a: a, b: b };
  }
  /* every cell the same in both, and counted as it is */
  function fill(p, fn) {
    var ga = p.a.g, gb = p.b.g, n = ga.m.length, gw = ga.gw, i, c;
    for (i = 0; i < n; i++) {
      c = fn(i % gw, (i / gw) | 0, i, ga);
      ga.m[i] = gb.m[i] = c.v; ga.T[i] = gb.T[i] = c.t; ga.lat[i] = gb.lat[i] = c.l === undefined ? 0 : c.l;
      ga.aux[i] = gb.aux[i] = c.a || 0; ga.sh[i] = gb.sh[i] = c.s || 0; ga.vy[i] = gb.vy[i] = 0;
    }
    ga.hm.set(ga.m); gb.hm.set(gb.m); ga.ha.set(ga.aux); gb.ha.set(gb.aux); ga.hs.set(ga.sh); gb.hs.set(gb.sh);
  }
  /* one heat step in each; null if they agree, else where they part.
     exact bits by default; allowNanPayload is passed only by the fuzzer that combines multiple NaNs/infinities
     (documented two-NaN payload policy: wasm/src/lib.rs, at the top. it holds for the JS against itself too: V8 compiles
     the two walks apart and may swap a sum's sides in one, and x86 makes a fresh NaN with its sign set where arm does not,
     so on CI's x86 the walks part on a NaN's sign bit alone) */
  function stepBoth(p, allowNanPayload) {
    var ga = p.a.g, gb = p.b.g, n = ga.m.length, i;
    p.a.heatStep(ga); p.b.heatStep(gb);
    if (wasm) check(p.a.eval("simWho(g)") === "wasm", "the WebAssembly step did not play it");
    ga = p.a.g;   /* (its arrays are views of the module's memory now: simwasm.ts simBind) */
    var Ta = new Int32Array(ga.T.buffer, ga.T.byteOffset, n), Tb = new Int32Array(gb.T.buffer, gb.T.byteOffset, n);
    var La = new Int32Array(ga.lat.buffer, ga.lat.byteOffset, n), Lb = new Int32Array(gb.lat.buffer, gb.lat.byteOffset, n);
    var nan = function (A, B) { return allowNanPayload && A[i] !== A[i] && B[i] !== B[i]; };
    for (i = 0; i < n; i++)
      if ((Ta[i] !== Tb[i] && !nan(ga.T, gb.T)) || (La[i] !== Lb[i] && !nan(ga.lat, gb.lat)) ||
          ga.m[i] !== gb.m[i] || ga.aux[i] !== gb.aux[i] ||
          ga.hm[i] !== gb.hm[i] || ga.ha[i] !== gb.ha[i] || ga.hs[i] !== gb.hs[i])
        return "cell " + (i % ga.gw) + "," + ((i / ga.gw) | 0) + " (" + ga.m[i] + "/" + gb.m[i] + "): T " + ga.T[i] + " / " + gb.T[i] +
               ", lat " + ga.lat[i] + " / " + gb.lat[i] + ", hm " + ga.hm[i] + "/" + gb.hm[i] +
               " (bits " + (Ta[i] >>> 0).toString(16) + " / " + (Tb[i] >>> 0).toString(16) + ")";
    var ra = p.a.eval("Math.random()"), rb = p.b.eval("Math.random()");
    return ra === rb ? null : "the dice: " + ra + " / " + rb;
  }

  test("heat: a word that looks cold but has something soaked up is not passed over in step 2, and a cold word a liquid under it churns into is looked at again", function () {
    var p = pair(272), M = p.a.MAT, x, k, sites = [];
    /* stone at room temperature, with here and there a cell of it partway to melting at 20: its own word and all round it
       are at 20, so step 1 passes it by, but step 2 has heat to give back */
    /* and pools of oil, two deep, at 20: the lower row's cells with heat soaked up, and hot stone to the left of the lower
       row. step 1 passes the upper row by cold; the hot stone warms the lower row's first cell, which churns up into it */
    for (k = 0; k < 20; k++) sites.push(12 * k + 12);
    fill(p, function (x, y) {
      var c = { v: M.STONE, t: 20 };
      if (y === 30 && x % 16 === 9) c.l = 40;
      if ((y === 60 || y === 61) && sites.indexOf(x & ~3) >= 0) { c.v = M.OIL; if (y === 61) c.l = 50; }
      if (y === 61 && sites.indexOf(x + 1) >= 0) c.t = 600;
      return c;
    });
    for (var s = 0; s < 3; s++) { var d = stepBoth(p); check(d === null, "step " + s + ": the walks part at " + d); }
    /* (and the cases were there: the soaked-up stone gave its heat back, and oil churned up into a word passed by cold) */
    var gb = p.b.g, gw = gb.gw, churned = 0;
    check(gb.lat[30 * gw + 9] === 0 && gb.T[30 * gw + 9] !== 20, "the soaked-up stone did not give its heat back");
    for (k = 0; k < sites.length; k++) for (x = sites[k]; x < sites[k] + 4; x++) if (gb.T[60 * gw + x] !== 20) churned++;
    check(churned > 0, "no oil churned up into the row over it");
  });

  test("heat: the walk by words and the walk by cells come to the same valley, on terraces of heat a hair either side of every threshold", function () {
    [272, 1088].forEach(function (gw) {
      var p = pair(gw), M = p.a.MAT, s = 99, f32 = new Float32Array(1), i32 = new Int32Array(f32.buffer);
      var rnd = function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
      var mats = [M.EMPTY, M.EMPTY, M.EMPTY, M.EMPTY, M.EMPTY, M.STONE, M.STONE, M.SAND, M.WATER, M.WATER, M.OIL, M.LAVA, M.METAL,
                  M.FIRE, M.TORCH, M.SNOW, M.ICE, M.STEAM, M.WOOD, M.INERT, M.SALTWATER, M.GLASS, M.EMBER, M.ASH, M.SALT];
      var calmM = [M.EMPTY, M.EMPTY, M.EMPTY, M.STONE, M.SAND, M.WATER, M.WATER, M.OIL, M.SALTWATER, M.GLASS, M.WOOD, M.INERT];
      var steps = [0, 0, 0, 0.05, 0.05, 0.5, 1, 1, 2, -0.05, -1, -1, -0.5];
      /* a temperature near base: on it, 0.05 or 0.5 off, an ulp past 0.05, a little off, -0 and +0, now and then a NaN or
         an infinity */
      var ulp = function (t) { f32[0] = t; i32[0] += rnd() < 0.5 ? 1 : -1; return f32[0]; };
      var near = function (base, allowNonFinite) {
        var r = rnd();
        if (r < 0.3) return base;
        if (r < 0.4) return base + 0.05;
        if (r < 0.45) return ulp(base + 0.05);
        if (r < 0.55) return base + (rnd() < 0.5 ? 0.5 : -0.5);
        if (r < 0.6) return base + (rnd() < 0.5 ? 0.0500001 : -0.0499999);
        if (r < 0.7) return base + (rnd() - 0.5) * 0.1;
        if (r < 0.8) return base + (rnd() - 0.5) * 2;
        if (r < 0.82) return rnd() < 0.5 ? 0 : -0;
        if (allowNonFinite && r < 0.83) return NaN;
        if (allowNonFinite && r < 0.835) return rnd() < 0.5 ? Infinity : -Infinity;
        if (r < 0.9) return 20;
        return base + (rnd() - 0.5) * 40;
      };
      var cases = gw === 272 ? 60 : 12;
      for (var c = 0; c < cases; c++) {
        var allowNonFinite = (c & 1) !== 0;
        var base = [20, 20, 0, -10, 99.95, 100, 250, 1000][Math.floor(rnd() * 8)], dens = rnd();
        /* half of them in terraces of rows, each a step off the one over it, things laid in columns (so a cell often has
           the same thing over it); half of those only calm things at room temperature or near it, so step 2 stays still */
        var lay = rnd() < 0.5, calm = lay && rnd() < 0.5, rowT = 0, latP = calm ? 0.02 : 0.03, ga = p.a.g;
        fill(p, function (x, y, i) {
          var v, t, L;
          if (lay) {
            if (x === 0 && (i === 0 || rnd() < 0.3)) {
              rowT = i === 0 ? (calm && rnd() < 0.5 ? 20 : base) : rowT + steps[Math.floor(rnd() * steps.length)];
              if (rnd() < 0.15) rowT = ulp(rowT);
              if (calm && rnd() < 0.3) rowT = 20;
            }
            var pool = calm ? calmM : mats, r = rnd();
            v = y > 0 && rnd() < 0.75 ? ga.m[i - gw] : pool[Math.floor(rnd() * pool.length)];
            if ((i & 3) !== 0 && rnd() < 0.5) v = ga.m[i - 1];
            t = r < 0.8 ? rowT : r < 0.9 ? rowT + (rnd() < 0.5 ? 0.05 : -0.05) : r < 0.95 ? near(rowT, allowNonFinite) : rowT + (rnd() - 0.5) * 0.1;
          } else {
            if (rnd() > dens) { v = M.EMPTY; t = rnd() < 0.5 ? 20 : near(base, allowNonFinite); }
            else { v = mats[Math.floor(rnd() * mats.length)]; t = near(base, allowNonFinite); }
            /* (blocks of one thing at one temperature, so words come out whole) */
            if ((i & 3) !== 0 && rnd() < 0.7) { v = ga.m[i - 1]; t = rnd() < 0.6 ? ga.T[i - 1] : near(ga.T[i - 1], allowNonFinite); }
          }
          L = rnd() < latP ? (rnd() - 0.5) * 100 : (rnd() < 0.01 ? -0 : 0);
          return { v: v, t: t, l: L, a: v === M.LAVA ? [0, M.GLASS, M.METAL][Math.floor(rnd() * 3)] : 0, s: Math.floor(rnd() * 256) };
        });
        var gb = p.b.g, n = ga.m.length, j, q, d;
        /* some cells changed since they were last counted: step 0 recounts them */
        for (j = 0; j < n; j++) if (rnd() < (calm ? 0.0005 : 0.02)) ga.hm[j] = gb.hm[j] = mats[Math.floor(rnd() * mats.length)];
        for (var k = 0; k < 6; k++) {
          d = stepBoth(p, allowNonFinite);
          check(d === null, gw + " wide, case " + c + (lay ? (calm ? " (calm terraces)" : " (terraces)") : "") + ", step " + k + ": the walks part at " + d);
          /* and a little disturbance between steps, as the world gives: a cell warmed, a few painted */
          j = Math.floor(rnd() * n); ga.T[j] = gb.T[j] = near(ga.T[j], allowNonFinite);
          for (q = 0; q < (calm ? 3 : 20); q++) { j = Math.floor(rnd() * n); ga.m[j] = gb.m[j] = (calm ? calmM : mats)[Math.floor(rnd() * (calm ? calmM : mats).length)]; }
        }
      }
    });
  });

  test("heat: open-sky air fast path rejects negative conductivity", function () {
    var p = pair(272), M = p.a.MAT;
    [p.a, p.b].forEach(function (w) {
      /* keep recognized pure RNG so JS heatAirWord and WASM air_word_sl actually execute */
      w.eval("HEAT_KP[0] = -20; HEAT_IC[0] = 1; window.PLEASAND_RNG.state = 1;");
    });
    fill(p, function (x, y) {
      var t = 20;
      if ((y === 0 && x === 4) || (y === 1 && x === 3) || (y === 2 && x === 4)) t = 20.02;
      else if (y === 1 && x === 4) t = 20.06;
      return { v: M.EMPTY, t: t };
    });
    /* check simulation draws directly before any trailing Math.random() probe */
    p.a.heatStep(p.a.g); p.b.heatStep(p.b.g);
    if (wasm) check(p.a.eval("simWho(g)") === "wasm", "negative conductivity did not run WASM");
    var sa = p.a.eval("window.PLEASAND_RNG.state"), sb = p.b.eval("window.PLEASAND_RNG.state");
    check(sa !== 1 && sa === sb, "negative conductivity RNG state diverged or skipped convection: " + sa + " / " + sb);
    var ga = p.a.g, gb = p.b.g, n = ga.m.length;
    var Ta = new Int32Array(ga.T.buffer, ga.T.byteOffset, n), Tb = new Int32Array(gb.T.buffer, gb.T.byteOffset, n);
    for (var i = 0; i < n; i++) check(Ta[i] === Tb[i], "negative conductivity T diverged at " + i + ": " + ga.T[i] + " / " + gb.T[i]);
  });

  test("heat: single NaN payload bits are preserved when no two NaNs are combined", function () {
    var p = pair(272), M = p.a.MAT;
    fill(p, function () { return { v: M.STONE, t: 20 }; });
    var idx = 2 * 272 + 5;
    new Uint32Array(p.a.g.T.buffer, p.a.g.T.byteOffset, p.a.g.T.length)[idx] = 0x7fc01234;
    new Uint32Array(p.b.g.T.buffer, p.b.g.T.byteOffset, p.b.g.T.length)[idx] = 0x7fc01234;
    var d = stepBoth(p);
    check(d === null, "single NaN payload diverged: " + d);
    var got = new Uint32Array(p.a.g.T.buffer, p.a.g.T.byteOffset, p.a.g.T.length)[idx];
    check(got === 0x7fc01234, "expected 0x7fc01234, got 0x" + got.toString(16));
    /* single-NaN latent-heat arithmetic: ice above melting point with NaN lat preserves exact NaN payload bits */
    var p2 = pair(272);
    [p2.a, p2.b].forEach(function (w) { w.eval("HEAT_KP.fill(0); HEAT_BK.fill(0);"); });
    fill(p2, function (x, y) { return x === 5 && y === 2 ? { v: M.ICE, t: 20 } : { v: M.STONE, t: 20 }; });
    new Uint32Array(p2.a.g.lat.buffer, p2.a.g.lat.byteOffset, p2.a.g.lat.length)[idx] = 0x7fc01234;
    new Uint32Array(p2.b.g.lat.buffer, p2.b.g.lat.byteOffset, p2.b.g.lat.length)[idx] = 0x7fc01234;
    var d2 = stepBoth(p2);
    check(d2 === null, "single NaN latent arithmetic diverged: " + d2);
    var gotLat = new Uint32Array(p2.a.g.lat.buffer, p2.a.g.lat.byteOffset, p2.a.g.lat.length)[idx];
    check(gotLat === 0x7fc01234, "expected latent 0x7fc01234, got 0x" + gotLat.toString(16));
    /* single-sNaN liquid-convection swap: JS and WASM must agree both cold AND after JIT warmup (20,000 steps) */
    var p3 = pair(12);
    [p3.a, p3.b].forEach(function (w, idx) {
      var g = w.g, gw = 12, gh = 5, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = idx === 1 ? new Uint8Array(new ArrayBuffer(n + 4), 1, n) : new Uint8Array(n);
      g.m.fill(M.STONE);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = idx === 1 ? new Float32Array(new ArrayBuffer(n * 4 + 8), 4, n) : new Float32Array(n);
      g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      g.m[2] = M.WATER; g.m[14] = M.WATER; g.hm.set(g.m);
      w.eval("HEAT_KP.fill(0); HEAT_BK.fill(0);");
    });
    p3.b.eval("heatSolidWord = function () { throw new Error('ref entered heatSolidWord'); }; heatAirWord = function () { throw new Error('ref entered heatAirWord'); };");
    var resetSwap = function (w) {
      var g = w.g, u32 = new Uint32Array(g.lat.buffer, g.lat.byteOffset, g.lat.length);
      g.T[2] = 20; g.T[14] = 30; u32[2] = 0x7f801234; u32[14] = 0;
      w.eval("window.PLEASAND_RNG.state = 0;");
    };
    resetSwap(p3.a); resetSwap(p3.b);
    var d3 = stepBoth(p3);
    check(d3 === null, "single sNaN liquid-convection swap (cold) diverged: " + d3);
    check(p3.b.eval("heatW === false && heatM32 === null"), "p3.b reference did not stay in scalar mode");
    var gotSwap = new Uint32Array(p3.a.g.lat.buffer, p3.a.g.lat.byteOffset, p3.a.g.lat.length)[14];
    check(gotSwap === 0x7fc01234, "expected quieted sNaN 0x7fc01234 at lat[14] (cold), got 0x" + gotSwap.toString(16));
    /* warm up V8 TurboFan over 20,000 steps and verify sNaN swap stays identical */
    for (var wk = 0; wk < 20000; wk++) {
      resetSwap(p3.a); resetSwap(p3.b);
      p3.a.heatStep(p3.a.g); p3.b.heatStep(p3.b.g);
    }
    var la = new Uint32Array(p3.a.g.lat.buffer, p3.a.g.lat.byteOffset, p3.a.g.lat.length)[14];
    var lb = new Uint32Array(p3.b.g.lat.buffer, p3.b.g.lat.byteOffset, p3.b.g.lat.length)[14];
    check(la === 0x7fc01234 && lb === 0x7fc01234,
      "single sNaN liquid-convection swap diverged after warmup: a=0x" + la.toString(16) + " b=0x" + lb.toString(16));
    /* single-NaN interior air-word fast path (heatAirWord / air_word_sl): exact payload bits preserved */
    var p4 = pair(272);
    fill(p4, function (x, y) { return { v: M.EMPTY, t: x === 4 && y === 2 ? 25 : 20 }; });
    new Uint32Array(p4.a.g.T.buffer, p4.a.g.T.byteOffset, p4.a.g.T.length)[idx] = 0x7fc01234;
    new Uint32Array(p4.b.g.T.buffer, p4.b.g.T.byteOffset, p4.b.g.T.length)[idx] = 0x7fc01234;
    var d4 = stepBoth(p4);
    check(d4 === null, "single NaN interior air-word diverged: " + d4);
    var gotAirA = new Uint32Array(p4.a.g.T.buffer, p4.a.g.T.byteOffset, p4.a.g.T.length)[idx];
    var gotAirB = new Uint32Array(p4.b.g.T.buffer, p4.b.g.T.byteOffset, p4.b.g.T.length)[idx];
    check(gotAirA === 0x7fc01234 && gotAirB === 0x7fc01234,
      "expected air-word 0x7fc01234, got a=0x" + gotAirA.toString(16) + " b=0x" + gotAirB.toString(16));
    /* single-sNaN interior solid-word (heatSolidWord / solid_word_sl): warmed JIT must quiet sNaN identically */
    var p5 = pair(16);
    [p5.a, p5.b].forEach(function (w, idx) {
      var g = w.g, gw = 16, gh = 5, n = gw * gh;
      g.gw = gw; g.gh = gh;
      g.m = idx === 1 ? new Uint8Array(new ArrayBuffer(n + 4), 1, n) : new Uint8Array(n);
      g.m.fill(M.STONE);
      g.stamp = new Uint32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n); g.vy = new Uint8Array(n);
      g.T = idx === 1 ? new Float32Array(new ArrayBuffer(n * 4 + 8), 4, n) : new Float32Array(n);
      g.T.fill(20); g.lat = new Float32Array(n);
      g.hm = new Uint8Array(n); g.hm.set(g.m); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
      g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.fastList = new Int32Array(n);
      g.dmask = null; g.bg = null;
      w.eval("HEAT_KP.fill(0); HEAT_BK.fill(0);");
    });
    p5.b.eval("heatSolidWord = function () { throw new Error('ref entered heatSolidWord'); }; heatAirWord = function () { throw new Error('ref entered heatAirWord'); };");
    var sIdx = 2 * 16 + 5;
    var resetSolid = function (w) {
      var g = w.g;
      g.T[2 * 16 + 4] = 30;
      new Uint32Array(g.T.buffer, g.T.byteOffset, g.T.length)[sIdx] = 0x7f801234;
    };
    resetSolid(p5.a); resetSolid(p5.b);
    var d5 = stepBoth(p5);
    check(d5 === null, "single sNaN solid-word (cold) diverged: " + d5);
    check(p5.b.eval("heatW === false && heatM32 === null"), "p5.b reference did not stay in scalar mode");
    for (var swk = 0; swk < 20000; swk++) {
      resetSolid(p5.a); resetSolid(p5.b);
      p5.a.heatStep(p5.a.g); p5.b.heatStep(p5.b.g);
    }
    var saBits = new Uint32Array(p5.a.g.T.buffer, p5.a.g.T.byteOffset, p5.a.g.T.length)[sIdx];
    var sbBits = new Uint32Array(p5.b.g.T.buffer, p5.b.g.T.byteOffset, p5.b.g.T.length)[sIdx];
    check(saBits === 0x7fc01234 && sbBits === 0x7fc01234,
      "single sNaN solid-word diverged after warmup: a=0x" + saBits.toString(16) + " b=0x" + sbBits.toString(16));
  });

  if (!wasm) {
    test("heat: JS heat shortcuts revalidate mutable HEAT_HI and LIQUID tables after warming", function () {
      /* 1a. warm phase band cache, then lower HEAT_HI[0] to 200 with zero air conductivity on T=400 all-air grid */
      var p1 = pair(272), M = p1.a.MAT;
      fill(p1, function () { return { v: M.EMPTY, t: 20 }; });
      check(stepBoth(p1) === null, "warmup failed");
      [p1.a, p1.b].forEach(function (w) { w.eval("HEAT_HI[0] = 200; HEAT_KP[0] = 0;"); });
      fill(p1, function () { return { v: M.EMPTY, t: 400 }; });
      var d1 = stepBoth(p1);
      check(d1 === null, "mutated HEAT_HI[0]=200 diverged: " + d1);
      check(p1.a.g.m[2 * 272 + 4] !== M.EMPTY, "mutated HEAT_HI[0]=200 failed to phase-change air at 400");

      /* 1b. warm phase band cache, then lower HEAT_HI[0] to 40 (below old 100° BQ2 ceiling) on T=50 all-air grid */
      var p1b = pair(272);
      fill(p1b, function () { return { v: M.EMPTY, t: 20 }; });
      check(stepBoth(p1b) === null, "warmup 1b failed");
      [p1b.a, p1b.b].forEach(function (w) { w.eval("HEAT_HI[0] = 40; HEAT_KP[0] = 0; HEAT_BK[0] = 0;"); });
      fill(p1b, function () { return { v: M.EMPTY, t: 50 }; });
      var d1b = stepBoth(p1b);
      check(d1b === null, "mutated HEAT_HI[0]=40 diverged: " + d1b);
      check(p1b.a.g.m[2 * 272 + 4] !== M.EMPTY, "mutated HEAT_HI[0]=40 left T=50 air unchanged via stale BQ2");

      /* 2. warm idle/solid tables, then mark STONE as LIQUID and step hot stone under cooler stone */
      var p2 = pair(272);
      fill(p2, function () { return { v: M.STONE, t: 20 }; });
      check(stepBoth(p2) === null, "stone warmup failed");
      [p2.a, p2.b].forEach(function (w) { w.eval("LIQUID[MAT.STONE] = 1;"); });
      fill(p2, function (x, y) { return { v: M.STONE, t: y === 3 ? 30 : 20 }; });
      var d2 = stepBoth(p2);
      check(d2 === null, "mutated LIQUID[STONE] diverged: " + d2);
    });
  }
}
