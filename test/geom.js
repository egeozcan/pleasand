/* =====================================================================
   PLEASAND  --  test/geom.js

   the hill's shape (hill.ts, docs/hill-plan.md 3.2), on ground made for
   it: flat, and lumpy. how many cells each stage lays, that they are the
   cells the prototype the plan was measured with laid (docs/hill/
   geom14.js), the ladders' columns, and the gate shut at the back at
   every cell of every rise.
   required by test/run.js
   ===================================================================== */
"use strict";
var fs = require("fs"), path = require("path");

module.exports = function (test, check, sim) {
  /* a valley of stone under row F (or the lumps gy over a window at x0), air over it, no sites */
  function ground(w, x0, gy, F) {
    var g = w.g, M = w.MAT, x, y;
    for (y = 0; y < g.gh; y++) for (x = 0; x < g.gw; x++) {
      var c = x - x0, G = c >= 0 && c < gy.length ? gy[c] : F;
      g.m[y * g.gw + x] = y >= G ? M.STONE : M.EMPTY;
    }
    g.sites = []; if (g.bmark) g.bmark.fill(0);
  }
  function lumps(W, F, rough) {
    var gy = [];
    for (var c = 0; c < W; c++) gy.push(!rough || c < 3 || (c * 7) % 5 === 0 ? F : c > 25 ? F + (c * 3) % 9 : c < 23 ? F + (c * 5) % 4 : F);
    return gy;
  }
  function window(w, b, R, rough) {
    var W = w.hlW(R), gy = lumps(W, 170, rough);
    if (b < 0) gy.reverse();
    ground(w, 300, gy, 170);
    return { x0: 300, W: W, gy: gy, b: b, Y1: 170, R: R, rise: 0, cl: [], n: 1 };
  }
  function lay(w, E) { E.forEach(function (e) { w.g.m[e.i] = e.v; }); }

  test("geom: the stages lay 105, 56, then 136, 180, 228 and 276 cells on flat ground, and the summit is the fourth rise", function () {
    var w = sim.load(1, { gw: 1088 }), g = w.g, P = window(w, 1, 4, false), n = [], E;
    E = w.hlStageCells(g, P, 1); n.push(E.length); lay(w, E);
    E = w.hlStageCells(g, P, 2); n.push(E.length); lay(w, E);
    for (var K = 1; K <= 4; K++) { P.rise = K; E = w.hlStageCells(g, P, 2 + K); n.push(E.length); lay(w, E); }
    check(n.join(" ") === "105 56 136 180 228 276", "stages lay " + n.join(" · "));
    check(w.hlTop(P) === 6, "the summit is stage " + w.hlTop(P));
    /* (and with the stage already in, nothing to lay) */
    check(w.hlStageCells(g, P, 6).length === 0, "a stage laid in full still has cells to lay");
  });

  test("geom: the cells are the prototype's (docs/hill/geom14.js), but for raw sods laid with their six generations, both ways about", function () {
    var file = path.join(__dirname, "..", "docs", "hill", "geom14.js");
    if (!fs.existsSync(file)) { console.log("      (skipped: no docs/hill/geom14.js)"); return; }
    [[1, false], [1, true], [-1, true]].forEach(function (v) {
      var w = sim.load(1, { gw: 1088 }), g = w.g, M = w.MAT, P = window(w, v[0], 4, v[1]);
      w.eval(require(file));
      var HL = w.eval("g.__HL");
      function key(e) { return [e.i, e.v, e.v === M.TURF ? 6 : e.a || 0, e.ph, e.rd || 0, e.rx || 0, e.ru || 0].join(":"); }
      for (var s = 1; s <= 6; s++) {
        if (s > 2) P.rise = s - 2;
        var A = w.hlStageCells(g, P, s).map(key).sort(), B = HL.stage(P, s).map(key).sort();
        check(A.join(",") === B.join(","), "stage " + s + " (" + (v[0] > 0 ? "front left" : "front right") + (v[1] ? ", lumpy" : "") + "): " + A.length + " cells, the prototype's " + B.length);
        lay(w, w.hlStageCells(g, P, s));
      }
    });
  });

  test("geom: a ladder's rungs say which of its three columns they are in, left to right, either way about", function () {
    [1, -1].forEach(function (b) {
      var w = sim.load(1, { gw: 1088 }), g = w.g, M = w.MAT, P = window(w, b, 2, false);
      for (var s = 1; s <= 4; s++) {
        if (s > 2) P.rise = s - 2;
        var E = w.hlStageCells(g, P, s), L = E.filter(function (e) { return e.v === M.LADDER; });
        check(L.length >= 36, "stage " + s + " has " + L.length + " rungs");
        var xl = Math.min.apply(null, L.map(function (e) { return e.x; }));
        check(L.every(function (e) { return e.a === e.x - xl && e.a >= 0 && e.a <= 2; }), "stage " + s + ": a rung's aux is not its column less the ladder's left");
        lay(w, E);
      }
    });
  });

  test("geom: at every cell of every rise, laid in its order, the gate is shut at the back by a door", function () {
    var w = sim.load(1, { gw: 1088 }), g = w.g, M = w.MAT, P = window(w, 1, 4, true);
    function shut(K) {
      for (var u = 19; u <= w.hlExt(K, 0); u++) {
        var x = w.hlX(P, 3 + u), n = 0;
        for (var y = P.Y1 - 9; y <= P.Y1 - 1; y++) if (g.m[y * g.gw + x] === M.DOOR) n++;
        if (n === 9) return true;
      }
      return false;
    }
    lay(w, w.hlStageCells(g, P, 1)); lay(w, w.hlStageCells(g, P, 2));
    check(shut(0), "the step's gate has no back door");
    for (var K = 1; K <= 4; K++) {
      P.rise = K;
      var E = w.hlStageCells(g, P, 2 + K);
      for (var k = 0; k < E.length; k++) {
        g.m[E[k].i] = E[k].v;
        check(shut(K), "rise " + K + ": the gate open at the back after cell " + k + " (" + E[k].part + ")");
      }
      check(g.m[(P.Y1 - 1) * g.gw + w.hlX(P, 3 + w.hlExt(K - 1, 0))] === M.EMPTY, "rise " + K + ": the old back door is still in");
    }
  });

  /* phase 3: the scripted roll (docs/hill-plan.md 0.5). the hill of four rises laid on flat ground, one peasant on its
     summit sent rolling off the back: down it, a ledge at a time, onto the ground behind, never stunned, never "slipped";
     and with somebody standing on the ledge below, a roller who stops on a ledge stays there */
  function rollHill(w, b) {
    var g = w.g, P = window(w, b, 4, false);
    for (var s = 1; s <= 6; s++) { if (s > 2) P.rise = s - 2; lay(w, w.hlStageCells(g, P, s)); }
    P.built = 6; P.top = 6; g.hill = P;
    return P;
  }
  function roller(w, x, y) {
    var g = w.g, p = g.peasants[0];
    g.peasants = [p];
    p.x = x + 0.5; p.y = y; p.task = null; p.sleep = 0; p.hunger = 0; p.tired = 0; p.state = "walk"; p.stun = 0; p.slip = 0; p.ivx = 0;
    p.vy = 0; p.falling = false; p.climb = null; p.taskCD = 100000;
    return p;
  }
  test("geom: rolled off the summit, they go down the back a ledge at a time to the ground, never stunned, never slipped", function () {
    [1, -1].forEach(function (b) {
      var w = sim.load(1, { gw: 1088 }), g = w.g, P = rollHill(w, b);
      var p = roller(w, w.hlX(P, 18), w.hlZ(P, 6) - 1), slipped = w.P_SAY.slipped, said = [], stun = 0;
      w.hlRollGo(g, p, 0);
      for (var t = 0; t < 4000 && (p.hlRoll || p.slip > 0 || p.falling); t++) {
        sim.step(w, 1);
        stun = Math.max(stun, p.stun || 0);
        if (p.say && said.indexOf(p.say) < 0) said.push(p.say);
        p.taskCD = 100000; p.task = null;
      }
      check(!p.hlRoll && Math.floor(p.y) >= P.Y1 - 2, "never got to the ground: stopped at row " + (P.Y1 - Math.floor(p.y)) + " over the gate's floor (" + (b > 0 ? "front left" : "front right") + ")");
      check(P.rollDown === 1 && P.rollLedges >= 2 && P.rollLedges < 8, "rolled on from " + P.rollLedges + " ledges");
      check(!stun && !P.rollStun, "stunned");
      check(!said.some(function (s) { return slipped.indexOf(s) >= 0; }), "said they slipped: " + said.join(" / "));
      var c = Math.round((Math.floor(p.x) - w.hlX(P, 0)) * P.b);
      check(c > w.hlExt(4, 0) + 3, "at the bottom, not behind the hill: column " + c);
    });
  });
  test("geom: a roller who stops on a ledge with somebody on the ledge below stays on it", function () {
    var w = sim.load(1, { gw: 1088 }), g = w.g, P = rollHill(w, 1);
    var p = roller(w, w.hlX(P, 18), w.hlZ(P, 6) - 1);
    /* (somebody standing on the third level's ledge: under the fourth's, three columns out) */
    var w2 = sim.load(2, { gw: 1088 }), o = w2.g.peasants[0], ox = w.hlX(P, 3 + w.hlExt(4, 3) - 1) + 0.5;
    o.id = 9999; o.x = ox; o.y = w.hlZ(P, 4) - 1; o.task = null; o.taskCD = 100000; o.state = "walk";
    g.peasants.push(o);
    w.hlRollGo(g, p, 0);
    for (var t = 0; t < 2000 && (p.hlRoll || p.slip > 0 || p.falling); t++) { sim.step(w, 1); p.task = null; p.taskCD = 100000; o.task = null; o.taskCD = 100000; o.x = ox; }
    check(!p.hlRoll && Math.floor(p.y) === w.hlZ(P, 5) - 1, "rolled on onto somebody, or never got to the ledge over them: row " + (P.Y1 - Math.floor(p.y)) + ", " + (P.rollLedges || 0) + " rolls on");
  });
};
