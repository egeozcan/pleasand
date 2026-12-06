/* =====================================================================
   PLEASAND  --  test/tunnel.js

   escaping caves with an axe (peasants.ts): material strengths,
   impossible materials (inert, metal), gunpowder sparks, sloped underground tunnels,
   routing around stronger or undiggable walls, ceiling breakout,
   hazard avoidance, houses/mines left alone, and save/load mid-dig.
   required by test/run.js
   ===================================================================== */
"use strict";
var H = require("../harness");

module.exports = function (test, check, sim) {
  /* flat valley floor at row G (sand over stone, open sky above), one calm peasant at x */
  function arena(seed, G) {
    var w = sim.load(seed || 1), g = w.g, M = w.MAT, x, y;
    G = G || 150;
    w.sandClear(g);
    for (x = 0; x < g.gw; x++) {
      for (y = G; y < g.gh; y++) w.sandPlace(g, y * g.gw + x, M.STONE);
    }
    g.arriveT = 1e9; g.helloT = 0; g.ideaT = 1e9;
    var p = g.peasants[0];
    g.peasants = [p];
    g.ducks = [];
    p.task = null; p.hunger = 0; p.tired = 0; p.bored = 0; p.idle = 0; p.sleep = 0; p.tools = 0;
    return { w: w, g: g, M: M, p: p, G: G };
  }

  /* build a rectangular cave on floor G: interior x in [x0, x1], y in [G - h, G - 1],
     walls of thickness t on left/right/roof with specified materials */
  function box(A, x0, x1, h, t, leftMat, rightMat, roofMat) {
    var g = A.g, w = A.w, G = A.G, x, y;
    rightMat = rightMat == null ? leftMat : rightMat;
    roofMat = roofMat == null ? leftMat : roofMat;
    for (y = G - h - t; y < G; y++) {
      for (x = x0 - t; x < x0; x++) w.sandPlace(g, y * g.gw + x, leftMat);
      for (x = x1 + 1; x <= x1 + t; x++) w.sandPlace(g, y * g.gw + x, rightMat);
    }
    for (y = G - h - t; y < G - h; y++) {
      for (x = x0; x <= x1; x++) w.sandPlace(g, y * g.gw + x, roofMat);
    }
    for (y = G - h; y < G; y++) {
      for (x = x0; x <= x1; x++) w.sandPlace(g, y * g.gw + x, A.M.EMPTY);
    }
  }

  test("tunnel: material strength table grades materials and marks metal/inert impossible", function () {
    var w = sim.load(1), M = w.MAT, S = w.P_DIG_STR;
    check(S && S.length === w.NMAT, "P_DIG_STR table missing");
    check(S[M.SAND] > 0 && S[M.ICE] > S[M.SAND], "ice should be stronger than sand");
    check(S[M.STONE] > S[M.ICE], "stone should be stronger than ice");
    check(S[M.BRICK] > S[M.STONE], "brick should be stronger than stone");
    check(S[M.CONCRETE] > S[M.BRICK], "concrete should be stronger than brick");
    check(S[M.FIREBRICK] > S[M.CONCRETE], "firebrick should be stronger than concrete");
    check(S[M.GUNPOWDER] > 0, "gunpowder should be diggable");
    [M.INERT, M.METAL, M.CLONER, M.FAUCET, M.DRAIN, M.TORCH, M.EMBER, M.FIREWORK, M.NUKE].forEach(function (mat) {
      check(S[mat] === 0, "material " + mat + " should be impossible to dig through");
    });
  });

  test("tunnel: peasant digs out of a stone cave with an axe", function () {
    var A = arena(1, 150), w = A.w, g = A.g, M = A.M, p = A.p;
    box(A, 130, 140, 12, 2, M.STONE);
    p.x = 135.5; p.y = A.G - 1;
    var sawAxe = false, sawDigOut = false, escapedAt = -1;
    for (var t = 0; t < 3500; t++) {
      sim.step(w, 1);
      if (p.task && p.task.kind === "digout") sawDigOut = true;
      if (p.pose === "chopA" || p.pose === "chopB") sawAxe = true;
      if (p.x < 127 || p.x > 143) { escapedAt = t; break; }
    }
    check(!p.dead, "peasant died in the cave");
    check(sawDigOut, "peasant never started digging a tunnel");
    check(sawAxe, "peasant never swung an axe (chopA/chopB)");
    check(escapedAt >= 0, "peasant never escaped the stone cave (at x=" + p.x.toFixed(1) + ", y=" + p.y.toFixed(1) + ")");
  });

  test("tunnel: stronger materials take longer to dig through, and iron tools speed it up", function () {
    function timeToEscape(mat, tools) {
      var A = arena(1, 150), w = A.w, M = A.M, p = A.p;
      box(A, 130, 138, 12, 2, mat, mat, M.INERT);
      p.x = 134.5; p.y = A.G - 1; p.tools = tools ? 1 : 0;
      for (var t = 0; t < 6000; t++) {
        sim.step(w, 1);
        if (p.x < 127 || p.x > 141) return t;
      }
      return -1;
    }
    var M = sim.load(1).MAT;
    var tIce = timeToEscape(M.ICE, false);
    var tStone = timeToEscape(M.STONE, false);
    var tStoneIron = timeToEscape(M.STONE, true);
    var tConcrete = timeToEscape(M.CONCRETE, false);
    check(tIce > 0 && tStone > 0 && tStoneIron > 0 && tConcrete > 0,
      "failed to escape: ice=" + tIce + " stone=" + tStone + " iron=" + tStoneIron + " concrete=" + tConcrete);
    check(tIce < tStone, "ice (" + tIce + ") should be faster than stone (" + tStone + ")");
    check(tStone < tConcrete, "stone (" + tStone + ") should be faster than concrete (" + tConcrete + ")");
    check(tStoneIron < tStone, "iron tools (" + tStoneIron + ") should dig stone faster than plain axe (" + tStone + ")");
  });

  test("tunnel: peasant escapes a cave sealed by falling sand", function () {
    var A = arena(1, 150), w = A.w, M = A.M, p = A.p;
    /* stone ceiling with sand walls on both sides */
    box(A, 130, 138, 12, 3, M.SAND, M.SAND, M.STONE);
    p.x = 134.5; p.y = A.G - 1;
    var escaped = false;
    for (var t = 0; t < 2500; t++) {
      sim.step(w, 1);
      if (p.x < 126 || p.x > 142) { escaped = true; break; }
    }
    check(!p.dead && escaped, "peasant did not escape sand-walled cave (dead=" + p.dead + ", x=" + p.x.toFixed(1) + ")");
  });

  /* a cave whose only way out is east, through a seam of gunpowder packed into a stone wall
     (inert to the west and overhead, so the powder has nowhere to slump and there is nothing else to dig) */
  function powderCave(A) {
    var g = A.g, w = A.w, M = A.M, G = A.G, x, y;
    for (y = G - 15; y < G; y++) for (x = 126; x <= 144; x++) {
      var v = M.STONE;
      if (y < G - 12 || x < 130) v = M.INERT;
      else if (x <= 138) v = M.EMPTY;
      else if (x <= 141) v = M.GUNPOWDER;
      w.sandPlace(g, y * g.gw + x, v);
    }
    A.p.x = 134.5; A.p.y = G - 1;
  }
  function count(g, v) { for (var i = 0, n = 0; i < g.m.length; i++) if (g.m[i] === v) n++; return n; }

  test("tunnel: gunpowder digs like sand when no spark is struck", function () {
    var A = arena(1, 150), w = A.w, g = A.g, M = A.M, p = A.p;
    w.eval("P_DIG_SPARK = 0");
    powderCave(A);
    var powder = count(g, M.GUNPOWDER), escaped = false, banged = false, sawDig = false;
    for (var t = 0; t < 5000; t++) {
      sim.step(w, 1);
      if (p.task && p.task.kind === "digout") sawDig = true;
      if (p.say && w.P_SAY.digoutBang.indexOf(p.say) >= 0) banged = true;
      if (p.x > 146) { escaped = true; break; }
    }
    check(sawDig, "peasant never started digging");
    check(!banged, "a spark was struck with P_DIG_SPARK = 0");
    check(count(g, M.GUNPOWDER) < powder, "no gunpowder was dug");
    check(!p.dead && escaped, "peasant did not dig out through the gunpowder (dead=" + p.dead + ", x=" + p.x.toFixed(1) + ")");
  });

  test("tunnel: a spark struck on gunpowder sets the seam off", function () {
    var A = arena(1, 150), w = A.w, g = A.g, M = A.M, p = A.p;
    w.eval("P_DIG_SPARK = 1");
    powderCave(A);
    var banged = false, fire = false;
    for (var t = 0; t < 4000 && !banged; t++) {
      sim.step(w, 1);
      if (p.say && w.P_SAY.digoutBang.indexOf(p.say) >= 0) banged = true;
    }
    fire = count(g, M.FIRE) > 0;
    check(banged, "peasant never struck a spark on the gunpowder");
    check(fire, "the spark did not set the gunpowder off");
  });

  test("tunnel: impossible materials (inert and metal) cannot be dug through", function () {
    [sim.load(1).MAT.INERT, sim.load(1).MAT.METAL].forEach(function (mat) {
      var A = arena(1, 150), w = A.w, g = A.g, p = A.p, x, y;
      box(A, 130, 138, 12, 2, mat);
      for (y = A.G; y < A.G + 2; y++) for (x = 128; x <= 140; x++) w.sandPlace(g, y * g.gw + x, mat);
      var before = 0;
      for (var i = 0; i < g.m.length; i++) if (g.m[i] === mat) before++;
      p.x = 134.5; p.y = A.G - 1;
      var saidNo = false;
      for (var t = 0; t < 1500; t++) {
        sim.step(w, 1);
        if (p.say && w.P_SAY.digoutNo && w.P_SAY.digoutNo.indexOf(p.say) >= 0) saidNo = true;
      }
      var after = 0;
      for (var j = 0; j < g.m.length; j++) if (g.m[j] === mat) after++;
      check(after === before, "impossible material " + mat + " lost cells: " + before + " -> " + after);
      check(p.x >= 130 && p.x <= 139, "peasant escaped an impossible box of mat " + mat + " (x=" + p.x.toFixed(1) + ")");
      check(saidNo, "peasant never complained about impossible material " + mat);
    });
  });

  test("tunnel: peasant picks the weaker wall and routes around metal/inert", function () {
    /* concrete on left, ice on right, inert roof: should go right through ice */
    var A = arena(1, 150), w = A.w, M = A.M, p = A.p;
    box(A, 130, 138, 12, 2, M.CONCRETE, M.ICE, M.INERT);
    p.x = 134.5; p.y = A.G - 1;
    var escapedRight = false;
    for (var t = 0; t < 2500; t++) {
      sim.step(w, 1);
      if (p.x > 141) { escapedRight = true; break; }
      check(p.x > 128, "peasant dug through concrete instead of ice");
    }
    check(escapedRight, "peasant did not escape through the weaker ice wall (x=" + p.x.toFixed(1) + ")");

    /* metal on left & roof, stone on right: should go right through stone */
    var B = arena(2, 150);
    box(B, 130, 138, 12, 2, B.M.METAL, B.M.STONE, B.M.METAL);
    B.p.x = 132.5; B.p.y = B.G - 1;   /* even standing closer to the metal wall */
    var outB = false;
    for (var t2 = 0; t2 < 3500; t2++) {
      sim.step(B.w, 1);
      if (B.p.x > 141) { outB = true; break; }
    }
    check(outB, "peasant did not route around metal wall to dig through stone (x=" + B.p.x.toFixed(1) + ")");
  });

  test("tunnel: peasant digs a sloped upward tunnel out of an underground cave", function () {
    var A = arena(1, 120), w = A.w, g = A.g, M = A.M, p = A.p, x, y;
    /* deep underground: surface at y=120, cave floor at y=144, ceiling at y=132 (12 cells of stone overhead) */
    for (x = 0; x < g.gw; x++) for (y = 120; y < g.gh; y++) w.sandPlace(g, y * g.gw + x, M.STONE);
    for (x = 125; x <= 145; x++) for (y = 132; y <= 143; y++) w.sandPlace(g, y * g.gw + x, M.EMPTY);
    p.x = 135.5; p.y = 143;
    var escaped = false;
    for (var t = 0; t < 9000; t++) {
      sim.step(w, 1);
      if (p.y <= 122 && w.pHasSky(g, Math.floor(p.x), Math.floor(p.y))) { escaped = true; break; }
    }
    check(!p.dead && escaped, "peasant did not tunnel up to surface (dead=" + p.dead + ", x=" + p.x.toFixed(1) + ", y=" + p.y.toFixed(1) + ")");
  });

  test("tunnel: metal side walls with thin stone roof lets peasant break out through the ceiling", function () {
    var A = arena(1, 150), w = A.w, g = A.g, M = A.M, p = A.p;
    box(A, 130, 138, 10, 2, M.METAL, M.METAL, M.STONE);
    p.x = 134.5; p.y = A.G - 1;
    var escaped = false;
    for (var t = 0; t < 3500; t++) {
      sim.step(w, 1);
      if (p.y <= A.G - 11 && w.pOpenSkyAt(g, Math.floor(p.x), Math.floor(p.y))) { escaped = true; break; }
    }
    check(!p.dead && escaped, "peasant did not break out through the stone ceiling (dead=" + p.dead + ", x=" + p.x.toFixed(1) + ", y=" + p.y.toFixed(1) + ")");
  });

  test("tunnel: a ceiling with loose sand over it is not dug up into: the way out is through the bare roof beside it", function () {
    var A = arena(1, 150), w = A.w, g = A.g, M = A.M, p = A.p, G = A.G, x, y;
    /* a cave walled in metal; over most of it a roof of one stone with sand heaped over that (held in by metal), and over
       the rest a roof of three stone with the sky over it. the sand way is cheaper to dig, and buries whoever digs it */
    box(A, 130, 140, 10, 3, M.METAL, M.METAL, M.STONE);
    for (x = 130; x <= 140; x++) for (y = G - 16; y <= G - 11; y++) w.sandPlace(g, y * g.gw + x, M.EMPTY);
    for (x = 130; x <= 136; x++) { w.sandPlace(g, (G - 11) * g.gw + x, M.STONE); for (y = G - 14; y <= G - 12; y++) w.sandPlace(g, y * g.gw + x, M.SAND); }
    for (y = G - 16; y <= G - 12; y++) { w.sandPlace(g, y * g.gw + 137, M.METAL); w.sandPlace(g, y * g.gw + 129, M.METAL); }
    for (x = 137; x <= 140; x++) for (y = G - 13; y <= G - 11; y++) w.sandPlace(g, y * g.gw + x, M.STONE);
    p.x = 133.5; p.y = G - 1;
    var plan = w.pTunnelPlan(g, 133, G - 1);
    check(plan && plan.ceil && plan.steps[0].x >= 137, "the way out is up into the sand: " + JSON.stringify(plan));
    var out = false;
    for (var t = 0; t < 5000 && !p.dead && !out; t++) { sim.step(w, 1); out = p.y <= G - 14 && w.pOpenSkyAt(g, Math.floor(p.x), Math.floor(p.y)); }
    check(!p.dead && out, "did not get out (dead=" + p.dead + ", at " + p.x.toFixed(1) + "," + p.y.toFixed(1) + ")");
  });

  test("tunnel: a stone roof under a few rows of sand, and no bare roof anywhere: up through it all the same, and out", function () {
    [1, 2, 3].forEach(function (H) {
      var A = arena(1, 150), w = A.w, g = A.g, M = A.M, p = A.p, G = A.G, x, y;
      for (y = G - 10 - 1 - H - 2; y < G; y++) { for (x = 127; x < 130; x++) w.sandPlace(g, y * g.gw + x, M.METAL); for (x = 141; x <= 143; x++) w.sandPlace(g, y * g.gw + x, M.METAL); }
      for (x = 130; x <= 140; x++) { w.sandPlace(g, (G - 11) * g.gw + x, M.STONE); for (y = G - 11 - H; y < G - 11; y++) w.sandPlace(g, y * g.gw + x, M.SAND); for (y = G - 10; y < G; y++) w.sandPlace(g, y * g.gw + x, M.EMPTY); }
      p.x = 135.5; p.y = G - 1;
      check(w.pTunnelPlan(g, 135, G - 1), "no way out planned under " + H + " rows of sand");
      var out = false;
      for (var t = 0; t < 8000 && !p.dead && !out; t++) { sim.step(w, 1); out = p.y <= G - 12 && w.pOpenSkyAt(g, Math.floor(p.x), Math.floor(p.y)); }
      check(!p.dead && out, "under " + H + " rows of sand: not out in 8000 ticks (dead=" + p.dead + ", at " + p.x.toFixed(1) + "," + p.y.toFixed(1) + ")");
    });
  });

  test("tunnel: buried under a stone roof by the edge of the world, they are not pushed off it", function () {
    var A = arena(1, 150), w = A.w, g = A.g, M = A.M, p = A.p, G = A.G, x, y;
    for (x = 0; x <= 40; x++) for (y = G - 40; y < G; y++) w.sandPlace(g, y * g.gw + x, M.STONE);
    for (x = 0; x <= 20; x++) for (y = G - 9; y < G; y++) w.sandPlace(g, y * g.gw + x, M.EMPTY);
    for (x = 0; x <= 20; x++) for (y = G - 3; y < G; y++) w.sandPlace(g, y * g.gw + x, M.ASH);
    p.x = 3.5; p.y = G - 1;
    var lo = 99;
    for (var t = 0; t < 3000 && !p.dead; t++) { sim.step(w, 1); lo = Math.min(lo, p.x); }
    check(lo >= 1, "pushed off the edge of the world: x " + lo.toFixed(2));
  });

  test("tunnel: buried in ash under a gallery's stone roof, they push along through it to the open shaft and climb out", function () {
    var A = arena(1, 150), w = A.w, g = A.g, M = A.M, p = A.p, G = A.G, x, y;
    /* solid stone, a gallery nine high from 120 to 150, and a shaft up out of it at 130..132 to the sky */
    for (x = 100; x <= 170; x++) for (y = G - 40; y < G; y++) w.sandPlace(g, y * g.gw + x, M.STONE);
    for (x = 120; x <= 150; x++) for (y = G - 9; y < G; y++) w.sandPlace(g, y * g.gw + x, M.EMPTY);
    for (x = 130; x <= 132; x++) for (y = G - 40; y < G - 9; y++) w.sandPlace(g, y * g.gw + x, M.EMPTY);
    /* ash heaped on the floor where they stand, after a fire: no room left to stand up under the roof */
    for (x = 133; x <= 150; x++) for (y = G - 3; y < G; y++) w.sandPlace(g, y * g.gw + x, M.ASH);
    p.x = 138.5; p.y = G - 1;
    check(w.pBuriedIn(g.m[(G - 1) * g.gw + 136]), "(the test wants them buried in the ash)");
    for (var t = 0; t < 600 && !p.dead; t++) sim.step(w, 1);
    check(!p.dead, "died buried in the ash (" + (p.x).toFixed(1) + "," + p.y.toFixed(1) + ")");
    check(!w.pBuriedIn(w.pCell(g, Math.floor(p.x), Math.floor(p.y))), "still buried at " + p.x.toFixed(1) + "," + p.y.toFixed(1));
  });

  test("tunnel: peasant avoids breaching into acid/lava and tunnels safely out the other side", function () {
    var A = arena(1, 150), w = A.w, g = A.g, M = A.M, p = A.p, x, y;
    /* left wall is thin 1-cell glass holding back a tank of acid (softer than right wall, but lethal!);
       right wall is 2-cell stone to open air: peasant must not breach into acid and must dig out right */
    box(A, 130, 138, 12, 2, M.GLASS, M.STONE, M.INERT);
    for (x = 124; x <= 128; x++) for (y = A.G - 12; y < A.G; y++) w.sandPlace(g, y * g.gw + x, M.ACID);
    for (y = A.G - 14; y < A.G; y++) w.sandPlace(g, y * g.gw + 123, M.INERT);
    for (x = 123; x <= 129; x++) w.sandPlace(g, (A.G - 13) * g.gw + x, M.INERT);
    p.x = 133.5; p.y = A.G - 1;
    var escapedRight = false;
    for (var t = 0; t < 3500; t++) {
      sim.step(w, 1);
      if (p.x > 141) { escapedRight = true; break; }
    }
    check(!p.dead && escapedRight, "peasant failed to avoid acid and escape right (dead=" + p.dead + ", x=" + p.x.toFixed(1) + ")");
  });

  test("tunnel: inert painted in front of a tunneling peasant causes them to re-plan out the other side", function () {
    var A = arena(1, 150), w = A.w, g = A.g, M = A.M, p = A.p, y;
    box(A, 130, 138, 12, 2, M.STONE, M.STONE, M.INERT);
    p.x = 137.5; p.y = A.G - 1;
    var blocked = false, escapedLeft = false;
    for (var t = 0; t < 5000; t++) {
      sim.step(w, 1);
      if (!blocked && p.task && p.task.kind === "digout" && p.task.dug >= 1) {
        /* seal the right side with INERT right after they start digging it */
        for (y = A.G - 14; y < A.G; y++) w.sandPlace(g, y * g.gw + 140, M.INERT);
        blocked = true;
      }
      if (p.x < 127) { escapedLeft = true; break; }
    }
    check(blocked, "peasant never started digging right before we painted inert");
    check(!p.dead && escapedLeft, "peasant did not re-plan to the left after inert blocked the right (x=" + p.x.toFixed(1) + ")");
  });

  test("tunnel: peasant inside a normal house with open doors does not dig through the walls", function () {
    var w = sim.load(1), g = w.g, p = g.peasants[0];
    /* build a real house */
    p.logs = 12;
    check(w.bPlanHouse(g, p), "(the test wants a house)");
    var h = sim.build(w, g.sites[g.sites.length - 1]);
    p.x = h.cx + 0.5; p.y = h.F - 1; p.task = null; p.idle = 0; p.sleep = 0; p.tired = 0; p.hunger = 0;
    var dug = false;
    for (var t = 0; t < 600; t++) {
      sim.step(w, 1);
      if (p.task && p.task.kind === "digout") dug = true;
    }
    check(!dug, "peasant started digging out of an open house");
  });

  test("tunnel: save and load mid-tunnel finishes escaping identically", function () {
    var h1 = H.open({ seed: 1 }), g = h1.g, M = h1.game.MAT, G = 150, x, y;
    h1.game.sandClear(g);
    for (x = 0; x < g.gw; x++) for (y = G; y < g.gh; y++) h1.game.sandPlace(g, y * g.gw + x, M.STONE);
    g.arriveT = 1e9; g.helloT = 0; g.ideaT = 1e9;
    var p = g.peasants[0];
    g.peasants = [p]; g.ducks = [];
    for (y = G - 14; y < G; y++) {
      for (x = 128; x <= 129; x++) h1.game.sandPlace(g, y * g.gw + x, M.STONE);
      for (x = 139; x <= 140; x++) h1.game.sandPlace(g, y * g.gw + x, M.STONE);
    }
    for (y = G - 14; y < G - 12; y++) for (x = 130; x <= 138; x++) h1.game.sandPlace(g, y * g.gw + x, M.INERT);
    p.x = 134.5; p.y = G - 1; p.task = null; p.hunger = 0; p.tired = 0; p.bored = 0; p.idle = 0;
    var saved = null;
    for (var t = 0; t < 1500; t++) {
      h1.step(1);
      if (p.task && p.task.kind === "digout" && p.task.dug >= 2) { saved = h1.saveDoc(); break; }
    }
    check(!!saved, "peasant never reached mid-tunnel to save");
    var h2 = H.open({ seed: 2 });
    h2.load(saved);
    h1.step(2000);
    h2.step(2000);
    check(h1.hash() === h2.hash(), "loaded mid-tunnel diverged: " + h2.hash() + " vs " + h1.hash());
    var q = h2.g.peasants[0];
    check(h2.game.pOpenSkyAt(h2.g, Math.floor(q.x), Math.floor(q.y)), "loaded peasant did not finish escaping (at " + q.x.toFixed(1) + "," + q.y.toFixed(1) + ")");
  });
};
