/* =====================================================================
   PLEASAND  --  test/hill.js

   THE HILL (hill.ts, docs/hill-plan.md phase 2): the heap at the mine
   head, the idea, and the hill built out of it a stage at a time. one
   village played from the start to its first rise, watched as it goes;
   and the rest in a lab: a valley given the idea, a window found in it
   and the hill begun there by hand, its stages put up at once.
   required by test/run.js
   ===================================================================== */
"use strict";
var HN = require("../harness");

module.exports = function (test, check, sim) {
  var GW = 1088;
  /* a valley four screens wide, that knows digging, mining and the hill, with a heap of rubble off to one side of a
     window, and the hill begun there by the first peasant (who has the three logs for it) */
  function lab(seed, harness) {
    var h = harness ? HN.open({ seed: seed || 1, gw: GW }) : null, w = h ? h.game : sim.load(seed || 1, { gw: GW }), g = w.g, M = w.MAT, P = null, R;
    g.know.dig = g.know.mine = g.know.hill = "TEST";
    for (R = 3; R >= 0 && !P; R--) P = w.hlPlotR(g, R);
    check(P, "no window for the hill in valley " + (seed || 1));
    var hx = P.x0 > 200 ? P.x0 - 60 : P.x0 + P.W + 60, G = w.mGround(g, hx);
    while (G < 0 && hx > 1) G = w.mGround(g, --hx);
    check(G > 0, "no ground for the heap at " + hx);
    g.rubble = g.rubbleIn = 400; g.rubbleX = hx; g.rubbleY = G - 1; g.rubbleL = 3; g.rubbleDir = 1;
    var p = g.peasants[0]; p.logs = 3;
    w.hlBegin(g, P, p);
    return { w: w, g: g, M: M, H: g.hill, p: p, h: h };
  }
  /* cell e of a plan, as it should be */
  function put(L, e) {
    var w = L.w, g = L.g;
    if (e.v === L.M.EMPTY) { if (g.m[e.i] !== L.M.EMPTY) w.heatVanish(g, e.i); return; }
    w.sandSet(g, e.i, e.v); g.aux[e.i] = e.a; w.heatAccept(g, e.i);
  }
  /* the stage going up, all of it at once, and done with */
  function finish(L) {
    var s = L.w.bSite(L.g, L.H.stage);
    check(s && s.stage, "no stage going up");
    s.plan.forEach(function (e) { put(L, e); });
    L.w.hlDone(L.g, s, null);
    check(L.H.built === s.stage && !L.w.bSite(L.g, s.id), "stage " + s.stage + " was not taken as done");
  }
  function whole(L) { return L.w.hlWhole(L.g); }
  function feedHas(g, re) { return g.feed.some(function (f) { return re.test(f.text); }); }
  /* is the gate shut at the back: a column of it, from the back of the step out, with all nine of its rows a door */
  function gateShut(w, g, P, K) {
    var M = w.MAT;
    for (var u = 19; u <= w.hlExt(K, 0); u++) {
      var x = w.hlX(P, 3 + u), n = 0;
      for (var y = P.Y1 - 9; y <= P.Y1 - 1; y++) if (g.m[y * g.gw + x] === M.DOOR) n++;
      if (n === 9) return true;
    }
    return false;
  }

  /* Replay the original valley: its miners chose a hillside with room for a third storey. */
  test.recordedVillage("the hill: one valley from the first rubble to its first rise, in order, the heap a heap and nobody hungry on it", function () {
    var w = sim.load(3, { gw: GW }), g = w.g, M = w.MAT, P_H = w.P_HUNGRY, at = {}, over = {}, hauled = false, gate = 0;
    function first(k, ok) { if (ok && at[k] == null) at[k] = g.tick; }
    for (var t = 0; t < 170000 && !(g.hill && g.hill.built >= 3); t += 30) {
      sim.step(w, 30);
      var H = g.hill, k, p;
      first("rubble", g.rubble > 0); first("idea", !!g.know.hill); first("heap", g.rubbleSite != null);
      first("step", !!H); first("stepDone", H && H.built >= 1); first("crown", H && H.built >= 2); first("rise", H && H.stage && w.bSite(g, H.stage) && w.bSite(g, H.stage).stage === 3);
      check(!(g.rubble < 0), "the heap is " + g.rubble);
      if (!g.know.hill) {
        /* before the idea: a count and a spot, and nothing else */
        check(g.rubbleSite == null && !g.rubblePile && !g.hill, "a heap or a hill before the idea, at " + g.tick);
        check(!g.sites.some(function (s) { return s.hill || s.kind === "rubble"; }), "a hill site before the idea");
        check(!g.peasants.some(function (q) { return q.rubble || q.hlsand || (q.task && (q.task.kind === "rubble" || q.task.kind === "hlsand")); }),
              "somebody at the heap before the idea, at " + g.tick);
        check(w.bStoneToHand(g) === w.bStoneToHand(g, true), "the heap counted as stone to hand before the idea");
      } else {
        check(w.bStoneToHand(g) - w.bStoneToHand(g, true) <= 72 + 1e-6, "more than 72 of the heap counted as stone to hand");   /* (sums of fractional stone: a hair over) */
      }
      /* the mound: 150 stones at most, every one of them stone, and none over air */
      var pile = g.rubblePile || [];
      check(pile.length <= 150, pile.length + " stones in the mound");
      for (k = 0; k < pile.length; k++) {
        check(g.m[pile[k]] === M.RUBBLE, "a stone of the mound is not stone, at " + g.tick);
        check(!w.AIRY[g.m[pile[k] + g.gw]], "a stone of the mound over air, at " + g.tick);
      }
      for (k = 0; k < g.peasants.length; k++) {
        p = g.peasants[k];
        if (p.dead) continue;
        if (p.task && p.task.kind === "rubble") hauled = true;
        /* (swept every 600 ticks: hlStep) */
        if (g.tick % 600 === 0) check(!(p.rubble && !(p.stone >= 1)), p.name + " has the heap's stone in an empty pocket");
        var s = p.task && p.task.kind === "build" ? w.bSite(g, p.task.site) : null;
        over[p.id] = s && s.hill && p.hunger > 1.5 * P_H && !p.climb ? (over[p.id] || 0) + 30 : 0;
        check(over[p.id] <= 60, p.name + " stays on the hill hungry (" + Math.round(p.hunger) + "), at " + g.tick);
      }
      /* a rise going up: the gate is shut at the back all the while */
      if (H && H.stage && H.built >= 2) { gate++; check(gateShut(w, g, H, H.rise), "the gate is open at the back, at " + g.tick); }
    }
    var order = ["rubble", "idea", "heap", "step", "stepDone", "crown", "rise"];
    order.forEach(function (k) { check(at[k] != null, "never " + k + " (" + JSON.stringify(at) + ")"); });
    for (var j = 1; j < order.length; j++) check(at[order[j - 1]] <= at[order[j]], order[j - 1] + " after " + order[j] + ": " + JSON.stringify(at));
    check(at.rubble < at.idea && at.step < at.stepDone, "the idea with no rubble, or the step done when it began");
    check(hauled, "nobody hauled from the heap");
    check(gate > 0 && g.hill.built >= 3, "the first rise never went up");
    var W = w.hlWhole(g), stone = W.plan.filter(function (e) { return e.v === M.STONE && g.m[e.i] === M.STONE; }).length;
    check(stone > 100, "only " + stone + " of the hill's stone is in");
  });

  test("the hill: rubble sits on the floor beneath a canopy and settles when its footing is erased", function () {
    var w = sim.load(1), g = w.g, M = w.MAT, x = 120, floor = 110;
    g.know.hill = "TEST"; g.rubbleX = x; g.rubbleY = floor - 1; g.rubbleL = 4; g.rubble = 4;
    g.peasants = []; g.ducks = [];
    for (var xx = x - 1; xx <= x + 4; xx++) for (var y = 0; y <= floor + 1; y++) {
      w.sandPlace(g, y * g.gw + xx, y < floor ? M.EMPTY : M.INERT);
    }
    var leaf = (floor - 18) * g.gw + x + 3;
    w.sandPlace(g, leaf, M.PLANT);
    w.hlPileSync(g);
    var bottom = (floor - 1) * g.gw + x + 3;
    check(g.rubblePile.indexOf(bottom) >= 0 && g.rubblePile.indexOf(bottom - g.gw) >= 0, "the stack was laid on the canopy");
    w.sandPlace(g, leaf, M.EMPTY);
    w.sandPlace(g, bottom + g.gw, M.EMPTY);
    sim.step(w, 30);
    check(g.rubble === 4 && g.rubblePile.length === 4, "settling lost rubble");
    check(g.rubblePile.every(function (i) { return !w.AIRY[g.m[i + g.gw]]; }), "a stone remained suspended after its footing went");
  });

  test("the hill: no idea while the walk check refuses the window, and a refusal is news once the hill is thought of", function () {
    var w = sim.load(1, { gw: GW }), g = w.g, M = w.MAT, P = null, R;
    g.know.dig = g.know.mine = "TEST";
    for (R = 3; R >= 0 && !P; R--) P = w.hlPlotR(g, R);
    var hx = P.x0 > 200 ? P.x0 - 60 : P.x0 + P.W + 60;
    g.rubble = g.rubbleIn = 100; g.rubbleX = hx; g.rubbleY = w.mGround(g, hx) - 1;
    g.hillRoom = P; g.hillPoss = "heapfar"; g.hillPossT = g.tick + 30000;
    check(!w.hlReady(g), "ready, with the window refused");
    g.hillPoss = "ok";
    check(w.hlReady(g), "not ready, with a window that passed");
    /* everybody shut in a box of stone: nobody walks to the window */
    function shut(q) {
      var x = Math.floor(q.x), y = Math.floor(q.y), dx, dy;
      for (dy = -11; dy <= 1; dy++) for (dx = -2; dx <= 2; dx++) if (Math.abs(dx) === 2 || dy === -11 || dy === 1) w.sandPlace(g, (y + dy) * g.gw + x + dx, M.STONE);
    }
    g.peasants.forEach(shut);
    [false, true].forEach(function (known) {
      if (known) g.know.hill = "TEST";
      g.hillRoom = P; g.hillPossT = 0; g.feed.length = 0; delete g.hillNoWin;
      w.hlReady(g);
      check(g.hillWalk, "no walk check started");
      for (var n = 0; n < 40 && g.hillWalk; n++) w.hlWalkStep(g);
      check(!g.hillWalk && g.hillPoss !== "ok", "the walk check passed, or never finished: " + g.hillPoss);
      check(g.hillNoWin && g.hillNoWin[P.x0] > g.tick && g.hillRoom == null, "the window was not refused");
      check(!w.hlReady(g), "ready after the refusal");
      check(feedHas(g, /hill would go/) === known, known ? "no news of the refusal" : "news of a refusal before the idea");
    });
  });

  test("the hill: the walk check goes to the foot of ladder 1, where the first stage's builders stand, not only to the ground in front", function () {
    var w = sim.load(1, { gw: GW }), g = w.g, M = w.MAT, P = null, R;
    g.know.dig = g.know.mine = g.know.hill = "TEST";
    for (R = 3; R >= 0 && !P; R--) P = w.hlPlotR(g, R);
    var hx = P.x0 > 200 ? P.x0 - 60 : P.x0 + P.W + 60;
    g.rubble = g.rubbleIn = 100; g.rubbleX = hx; g.rubbleY = w.mGround(g, hx) - 1;
    function walk() {
      g.hillRoom = P; g.hillPossT = 0; delete g.hillNoWin; delete g.hillWalk;
      w.hlReady(g);
      for (var n = 0; n < 80 && g.hillWalk; n++) w.hlWalkStep(g);
      return g.hillPoss;
    }
    check(walk() === "ok", "the walk check refused an open window: " + g.hillPoss);
    /* the foot of ladder 1 boxed in with stone, the ground in front (column -2) left open */
    var fx = w.hlX(P, 1), fy = Math.min(w.hlG(P, 1), P.Y1 + 1) - 1, dx, dy;
    for (dy = -11; dy <= 1; dy++) for (dx = -2; dx <= 2; dx++) if (Math.abs(dx) === 2 || dy === -11 || dy === 1) w.sandPlace(g, (fy + dy) * g.gw + fx + dx, M.STONE);
    check(w.navStand(g, w.hlX(P, -3), w.hlGround(g, w.hlX(P, -3)) - 1) || w.navStand(g, w.hlX(P, -4), w.hlGround(g, w.hlX(P, -4)) - 1), "nowhere left to stand in front of the window");
    check(walk() !== "ok", "the walk check passed with the foot of ladder 1 walled off");
    check(g.hillNoWin && g.hillNoWin[P.x0] > g.tick, "the window was not refused");
  });

  test("the hill: a first stage given up three times over drops the window, the stone back on the heap, and another is looked for", function () {
    var L = lab(1), w = L.w, g = L.g, H = L.H, x0 = H.x0, R = H.R, pk = g.peasants[3];
    H.stone = 30; pk.stone = 4; pk.rubble = 1; var heap = g.rubble + 4;
    var po = g.peasants[4]; po.stone = 3; po.rubble = 1;   /* (hauling for somebody else's site: theirs to keep) */
    for (var n = 1; n <= 3; n++) {
      var s = w.bSite(g, H.stage);
      check(s && s.stage === 1, "no first stage to give up (time " + n + ")");
      s.last = s.t0 = g.tick - w.HL_STALL - 1;   /* (stalled: nothing laid on it a long while) */
      w.hlStep(g);
      pk.task = { kind: "rubble", site: 0, t: 0 }; po.task = { kind: "rubble", site: 0, t: 0, other: "house" };
      if (n < 3) {
        check(g.hill === H && !H.stage && H.s1Gone === n, "the first stage given up " + n + " times, and the hill not as it should be");
        H.stageT = g.tick - 3000; w.hlPlan(g, 1, L.p);
      }
    }
    check(!g.hill, "the hill still stands after its first stage was given up three times");
    check(!g.sites.some(function (z) { return z.hill; }), "the hill's sites outlast it");
    check(g.rubble === heap + 30, "the hill's stone not back on the heap: " + g.rubble + " for " + (heap + 30));
    check(g.hillNoWin && g.hillNoWin[x0] > g.tick + 60000, "the window not let be a long while");
    check(!w.hlPlotR(g, R, x0), "the dropped window found again");
    check(!g.hillGone, "taken as a ruin, with the wait after one");
    check(!pk.rubble && !(pk.stone >= 1), "stone for the hill still in a pocket after it was dropped");
    check(po.stone === 3, "stone hauled for another site taken back for the hill");
    check(g.hillDrops === 1, "the drop not counted");
    /* and nowhere else to go: the dropped window is better than none */
    var Wd = w.hlW(R);
    for (var x = 0; x < g.gw; x += 4) if (Math.abs(x - x0) >= Wd + 2) g.hillNoWin[x] = g.tick + 1e6;
    g.hillFind = { R: R };
    for (var k = 0; k < 400 && g.hillFind; k++) w.hlFindStep(g);
    check(!g.hillRoom, "the window just dropped taken straight back");
    g.tick += w.HL_DROPMIN;
    g.hillFind = { R: R };
    for (k = 0; k < 400 && g.hillFind; k++) w.hlFindStep(g);
    check(g.hillRoom && g.hillRoom.x0 === x0, "the dropped window not taken up again with nowhere else: " + JSON.stringify(g.hillRoom && g.hillRoom.x0));
  });

  test("the hill: a stage is planned by somebody free, fed and warm, never somebody eating or bailing; no window anywhere is news after the idea", function () {
    var L = lab(1), w = L.w, g = L.g, H = L.H, M = L.M;
    var s = w.bSite(g, H.stage);
    s.plan.forEach(function (e) { put(L, e); });
    w.hlDone(g, s, null);
    var W = whole(L); W.plan.forEach(function (e) { if (e.late) put(L, e); });
    if (w.hlStageDone(g, W)) w.hlDone(g, W, null);
    g.peasants.forEach(function (q) { q.task = { kind: "eat", x: 1, y: 1 }; q.logs = 3; q.hunger = 0; });
    H.stageT = g.tick - 20000; H.stage = 0;
    w.hlStep(g);
    check(!H.stage, "a stage planned by somebody who was eating");
    check(g.peasants.every(function (q) { return q.task && q.task.kind === "eat" || (q.task && q.task.kind === "chop"); }), "somebody's meal taken off them for the hill");
    g.peasants.forEach(function (q) { if (q.task && q.task.kind === "eat") q.task = null; });
    delete H.upNoT; w.hlStep(g);
    check(H.stage, "no stage planned with everybody free");
    /* no window anywhere: the walk check's last answer is let go, and once the hill is thought of, the valley hears */
    var g2 = w.g; delete g2.hill; g2.hillPoss = "ok"; g2.hillPossT = g2.tick + 30000; g2.feed.length = 0;
    g2.hillNoWin = {}; for (var x = 0; x < g2.gw; x += 4) g2.hillNoWin[x] = g2.tick + 1e6;
    g2.hillFind = { R: 0 };
    for (var n = 0; n < 1000 && g2.hillFind; n++) w.hlFindStep(g2);   /* (near the heap, then the whole valley) */
    check(!g2.hillFind && !g2.hillRoom && g2.hillPoss !== "ok", "the search found nothing, and the walk check's answer stands: " + g2.hillPoss);
    check(feedHas(g2, /no room for the hill/), "no news that the hill has no room");
  });

  test("the hill: rungs and doors let be after lost walks, the hill taken as done without them, are taken up again once let be no longer", function () {
    var L = lab(1), w = L.w, g = L.g, H = L.H, M = L.M, p = L.p;
    var s = w.bSite(g, H.stage);
    s.plan.forEach(function (e) { if (e.v !== M.LADDER && e.v !== M.DOOR) put(L, e); });
    w.hlDone(g, s, null);
    var W = whole(L), late = W.plan.filter(function (e) { return e.late; });
    check(late.length > 0 && w.hlLateLeft(g) > 0, "no rungs or doors left to come late");
    late.forEach(function (e) { for (var n = 0; n < 6; n++) w.hlFail(g, p, W, 900, "walk", { ei: e.i }); });
    w.hlDone(g, W, null);
    check(W.done, "the hill not taken as done with its rungs and doors let be");
    g.tick += 50000;
    for (var i = 0; i < 5; i++) w.bInspect(g, W, g.sites.indexOf(W));
    w.hlStep(g);
    check(!W.done && W.repair && w.bNext(g, W, null), "the hill not reopened for its rungs and doors");
    W.plan.forEach(function (e) { if (e.late) put(L, e); });
    check(w.hlLateLeft(g) === 0 && w.hlStageDone(g, W), "the rungs and doors put in, and the hill not done");
    w.hlDone(g, W, null); H.stageT = g.tick - 20000;
    p.task = null; p.hunger = 0; p.logs = 3;   /* (a planner, free, fed and with logs) */
    w.hlStep(g);
    check(H.stage && w.bSite(g, H.stage).stage === 2, "no next stage once the rungs and doors are in");
  });

  test("the hill: walks lost to the first stage count from the last cell laid on it, not over its whole life", function () {
    var L = lab(1), w = L.w, g = L.g, H = L.H, M = L.M, s = w.bSite(g, H.stage);
    for (var n = 0; n < 6; n++) {
      var q = g.peasants[n % g.peasants.length];
      q.x = 50 + n * 40; q.y = 100;
      w.hlFail(g, q, s, 1500, "walk", { ei: null });
      put(L, s.plan[n]); s.last = g.tick + n; g.tick += 10;   /* (a cell laid between each) */
    }
    g.tick = Math.ceil(g.tick / 600) * 600; s.last = g.tick;
    w.hlStep(g);
    check(g.hill === H, "the window dropped with a cell laid between every walk lost");
    /* six places with nothing laid, and a while since: dropped */
    for (n = 0; n < 6; n++) { q = g.peasants[n % g.peasants.length]; q.x = 50 + n * 40; q.y = 100; w.hlFail(g, q, s, 1500, "walk", { ei: null }); }
    g.tick += w.HL_S1QUIET + 600;
    w.hlStep(g);
    check(!g.hill, "six places with nothing laid, and the window not dropped");
  });

  test("the hill: a rung stopped up with stone does not hold the hill open for ever; a storey nobody gets at twice is let be, and said so", function () {
    var L = lab(1), w = L.w, g = L.g, H = L.H, M = L.M, s = w.bSite(g, H.stage);
    g.peasants.forEach(function (q) { q.logs = 3; q.hunger = 0; q.task = null; });
    s.plan.forEach(function (e) { put(L, e); });
    w.hlDone(g, s, null);
    var W = whole(L), late = W.plan.filter(function (e) { return e.v === M.LADDER; });
    late.forEach(function (e) { put(L, e); });
    w.sandSet(g, late[0].i, M.STONE); w.heatAccept(g, late[0].i);
    check(w.hlLateLeft(g) === 0, "a rung stopped up with stone still counted to come");
    if (w.bFinished(g, W) && !W.done) w.hlDone(g, W, null);
    H.stageT = g.tick - 20000; delete H.upNoT;
    w.hlStep(g);
    check(H.stage, "no next stage with a rung stopped up");
    /* the storey given up twice, nothing of it laid: no more for a long while, and news of it */
    g.feed.length = 0;
    for (var n = 0; n < 2; n++) {
      var cs = w.bSite(g, H.stage);
      check(cs && cs.stage === 2, "no storey to give up (time " + (n + 1) + ")");
      cs.last = cs.t0 = g.tick - w.HL_STALL - 1;
      w.hlStep(g);
      check(!H.stage, "the storey not given up");
      if (!n) { H.stageT = g.tick - 20000; g.peasants.forEach(function (q) { q.task = null; q.logs = 3; }); w.hlStep(g); }
    }
    check(H.upNoT > g.tick + 60000, "the storey planned again and again, nobody getting at it");
    check(feedHas(g, /next storey/), "no news that the hill stays as it is");
    check(g.hill === H, "a built hill dropped");
  });

  test("the hill: a hauler cut off from the heap never moves it, and is kept off hauling a while", function () {
    var L = lab(1), w = L.w, g = L.g, M = L.M, s = w.bSite(g, L.H.stage), q = g.peasants[1];
    var x = Math.floor(q.x), y = Math.floor(q.y), dx, dy;
    for (dy = -11; dy <= 1; dy++) for (dx = -2; dx <= 2; dx++) if (Math.abs(dx) === 2 || dy === -11 || dy === 1) w.sandPlace(g, (y + dy) * g.gw + x + dx, M.STONE);
    var rx = g.rubbleX;
    for (var n = 0; n < 4; n++) {
      q.haulCD = 0;
      q.task = { kind: "rubble", site: s.id, t: 0, best: null, t0: g.tick };
      for (var t = 0; t < 3200 && q.task; t++) { g.tick++; w.hlTaskRubble(g, q, q.task); }
      check(!q.task, "the haul never ended");
      check(q.haulCD >= g.tick + 29000, "kept off hauling only " + (q.haulCD - g.tick) + " ticks");
    }
    check(g.rubbleX === rx && !(g.rubbleFail > 0), "the heap moved (or counted a failure) for somebody who could never have got there");
  });

  test("the hill: a field on the terrace takes the hill's cells under it, and gives them back when it goes", function () {
    var L = lab(1), w = L.w, g = L.g, M = L.M, H = L.H;
    finish(L);
    check(!w.hlTreadAt(g, w.hlX(H, 5), w.hlZ(H, 1)) || H.top === 1, "the terrace is a terrace before the crown is up");
    if (H.top > 1) { w.hlPlan(g, 2, L.p); finish(L); }
    var Z1 = w.hlZ(H, 1), x0 = Math.min(w.hlX(H, 3), w.hlX(H, 13)), W = whole(L), n0 = W.plan.length;
    check(w.hlTreadAt(g, x0, Z1) && w.hlTread(g, x0, x0 + 10, Z1), "the tread is not the terrace");
    var r = w.iFarmPlot(g, x0, Z1 - 1);
    check(r, "no field plot on the terrace");
    var plan = [];
    for (var x = x0; x <= x0 + 10; x++) plan.push(w.bE(g, x, Z1, M.SOIL, 1));
    var f = w.bNew(g, "farm", L.p, plan, [x0, Z1 - 1, x0 + 10, Z1]);
    check(f.tread && f.ceded && f.ceded.length === 11, "the field did not take the tread's 11 cells: " + (f.ceded && f.ceded.length));
    check(W.plan.length === n0 - 11 && !W.plan.some(function (e) { return e.i >= Z1 * g.gw + x0 && e.i <= Z1 * g.gw + x0 + 10; }), "the hill still means to lay turf on the field");
    w.bRemove(g, g.sites.indexOf(f));
    check(W.plan.length === n0 && f.ceded == null, "the tread was not given back to the hill");
  });

  test("the hill: rungs burnt off are mended, not reported mended while one held off is not in, and all back when it is", function () {
    var L = lab(1), w = L.w, g = L.g, M = L.M;
    finish(L);
    var W = whole(L);
    check(W.done, "the hill is not done after its step");
    var rungs = W.plan.filter(function (e) { return e.v === M.LADDER; }).slice(0, 6);
    check(rungs.length === 6, "no rungs on the hill");
    rungs.forEach(function (e) { w.heatVanish(g, e.i); });
    w.bInspect(g, W, g.sites.indexOf(W));
    check(!W.done && W.repair && g.hill, "the burnt rungs did not open the hill for mending");
    g.feed.length = 0;
    rungs[0].off = g.tick + 6000;
    rungs.slice(1).forEach(function (e) { put(L, e); });
    w.hlDone(g, W, null);
    check(!W.done && !feedHas(g, /mended/), "reported mended with a rung held off and not in");
    put(L, rungs[0]);
    w.hlDone(g, W, null);
    check(W.done && W.plan.every(function (e) { return e.v !== M.LADDER || g.m[e.i] === M.LADDER; }), "the hill done with a rung not back");
  });

  test("the hill: sods burnt off the tread are laid again from the hill's sand", function () {
    var L = lab(1), w = L.w, g = L.g, M = L.M, H = L.H;
    finish(L);
    var W = whole(L), sods = W.plan.filter(function (e) { return e.part === "tread"; }).slice(2, 5);
    check(sods.length === 3, "no sods on the tread");
    sods.forEach(function (e) { w.heatBecome(g, e.i, M.SAND); });
    H.sand = 20;
    var p = L.p; p.hunger = 0; p.tired = 0;
    for (var t = 0; t < 30000 && !sods.every(function (e) { return g.m[e.i] === M.TURF; }); t += 300) {
      sim.step(w, 300);
      g.peasants.forEach(function (q) { q.hunger = Math.min(q.hunger, 1000); });
    }
    check(sods.every(function (e) { return g.m[e.i] === M.TURF; }), "the tread is still burnt after 30000 ticks");
  });

  test("the hill: most of it gone is a ruin, and the hill goes; less than that, it is mended", function () {
    [0.3, 0.65].forEach(function (cut) {
      var L = lab(1), w = L.w, g = L.g, M = L.M;
      finish(L);
      var W = whole(L), solid = W.plan.filter(function (e) { return e.v !== M.EMPTY; });
      solid.slice(0, Math.ceil(solid.length * cut)).forEach(function (e) { w.heatVanish(g, e.i); });
      w.bInspect(g, W, g.sites.indexOf(W));
      if (cut > 0.6) {
        check(!g.hill && g.hillGone === g.tick && !g.sites.some(function (s) { return s.hill; }), "a hill " + cut * 100 + "% gone is not a ruin");
        check(!w.hlReady(g), "another hill could be thought of at once");
      } else check(g.hill && !W.done && W.repair, "a hill " + cut * 100 + "% gone is not being mended");
    });
  });

  test("the hill: a builder on it who is very hungry goes to eat", function () {
    var L = lab(1), w = L.w, g = L.g, s = w.bSite(g, L.H.stage), p = L.p;
    p.task = { kind: "build", site: s.id, t: 0, act: 0, idle: 0, wait: 0 };
    p.climb = null; p.hunger = 1.6 * w.P_HUNGRY;
    w.bTaskBuild(g, p, p.task);
    check(!p.task, "a hungry builder stayed on the hill");
    p.hunger = 0; p.task = { kind: "build", site: s.id, t: 0, act: 0, idle: 0, wait: 0 };
    w.bTaskBuild(g, p, p.task);
    check(p.task && p.task.ei != null, "a fed builder left the hill, or does not know which cell they are making for");
  });

  /* ----- phase 3: living on it ----- */
  /* the lab's hill with its crown up (and, with rises, that many storeys on it): null if the window has no room */
  function upLab(seed, rises, harness) {
    var L = lab(seed, harness), w = L.w, g = L.g, H = L.H;
    finish(L);
    if (H.top < 2) return null;
    w.hlPlan(g, 2, L.p); finish(L);
    for (var K = 1; K <= (rises || 0); K++) {
      if (H.R < K) return null;
      H.rise = K; H.top = w.hlTop(H);
      w.hlBox(g, H, whole(L));
      w.hlPlan(g, 2 + K, L.p); finish(L);
    }
    g.peasants.forEach(function (q) { q.hunger = 0; q.tired = 0; q.sleep = 0; q.task = null; });
    return L;
  }
  function homeless(L, q) {
    q.home = 0; q.task = null;
    L.g.sites.forEach(function (s) { if (s.owner === q.id) s.owner = 0; });
  }

  test("the hill lived in: a room for a newcomer and not for somebody a storey could take, its window over the door and lit while they are in; a ruin takes it", function () {
    var L = upLab(1, 0); check(L, "no crown on the lab's hill");
    var w = L.w, g = L.g, M = L.M, H = L.H, p = g.peasants[1];
    homeless(L, p);
    /* (a house a storey could go on) */
    w.bNew(g, "house", null, [], [20, 20, 30, 30], {});
    var houses = w.bHouses(g);
    g.know.storey = "TEST"; delete g.noStoreyT; p.hlHomeT = g.tick; delete p.hlNewT;
    check(!w.hlDugWho(g, p) && !w.hlDugout(g, p), "a room for somebody homeless a moment, with a storey to be had");
    g.noStoreyT = g.tick;
    check(w.hlDugWho(g, p), "no room for somebody no storey can take");
    delete g.noStoreyT; p.hlNewT = g.tick;
    check(w.hlDugout(g, p), "no room for a newcomer");
    var d = g.sites.filter(function (s) { return s.dug; })[0], c = w.hlCell(H, 2);
    check(d && d.cell === 2 && d.owner === p.id && d.hut, "the room is not theirs, or not in the crown's cell");
    check(w.bHouses(g) === houses, "the room counted among the houses");
    check(d.win.length === 1 && d.win[0] === c.top * g.gw + c.xd, "the window is not the doorway's top cell");
    var we = d.plan.filter(function (e) { return e.i === d.win[0]; })[0];
    check(we && we.v === M.PLANK && we.a === 1, "the window is not a shutter");
    var doors = d.plan.filter(function (e) { return e.v === M.DOOR; });
    check(doors.length === 9 && doors.every(function (e) { var y = (e.i / g.gw) | 0; return e.i % g.gw === c.xd && y > c.top && y < c.base; }), "the doors are not the doorway under the window");
    check(!whole(L).plan.some(function (e) { return d.plan.some(function (f) { return f.i === e.i; }); }), "the hill still means to keep the doorway clear");
    var q = g.peasants[2]; homeless(L, q); q.hlNewT = g.tick;
    check(!w.hlDugout(g, q), "two rooms in one cell");
    d.plan.forEach(function (e) { put(L, e); });
    w.bFinish(g, d, p);
    check(d.done && p.home === d.id && w.bHome(g, p) === d && g.got.underhill, "the room done, and not their home");
    p.x = d.bed.x + 0.5; p.y = d.F - 1; p.state = "walk";
    check(w.bOccupied(g, d) && w.bDraw(g) >= 1 && g.px[d.win[0]] === w.B_WIN_LIT, "somebody in, and the window not lit");
    p.x = c.xd - 8; g.px[d.win[0]] = 0;
    w.bDraw(g);
    check(g.px[d.win[0]] !== w.B_WIN_LIT, "nobody in, and the window lit");
    /* most of the hill gone: a ruin, and the room with it */
    var W = whole(L), solid = W.plan.filter(function (e) { return e.v !== M.EMPTY; });
    solid.slice(0, Math.ceil(solid.length * 0.65)).forEach(function (e) { w.heatVanish(g, e.i); });
    w.bInspect(g, W, g.sites.indexOf(W));
    check(!g.hill && !g.sites.some(function (s) { return s.dug; }) && !p.home && !w.bHome(g, p), "the ruin left the room, or a home pointing at it");
  });

  test("the hill lived in: somebody housed far from their work moves into the hill, nearer it, and their house is let go", function () {
    var L = upLab(1, 0); check(L, "no crown on the lab's hill");
    var w = L.w, g = L.g, H = L.H, p = g.peasants[1], hx = w.hlX(H, 17);
    homeless(L, p);
    var x0 = hx > 500 ? hx - 400 : hx + 400;
    var h = w.bNew(g, "house", p, [], [x0, 20, x0 + 10, 30], {}); h.done = true; p.home = h.id;
    p.hlWorkX = x0 + 5;
    check(!w.hlDugWho(g, p), "a room in the hill for somebody who lives by their work");
    p.hlWorkX = hx;
    check(w.hlDugWho(g, p), "no room for somebody whose work is 400 columns from home, by the hill");
    check(w.hlDugout(g, p), "the room not planned");
    var d = g.sites.filter(function (s) { return s.dug; })[0];
    d.plan.forEach(function (e) { put(L, e); });
    w.bFinish(g, d, p);
    check(p.home === d.id && !h.owner, "the house they left is still theirs");
  });

  test("the hill lived in: a cell nobody lives in becomes a stone store with the heap running over, one cell left for a room; emptied down the ladder, it goes", function () {
    var L = upLab(1, 1); if (!L) { console.log("      (skipped: no room for a rise)"); return; }
    var w = L.w, g = L.g, M = L.M, H = L.H;
    g.rubble = 400;
    check(w.hlCells(g).length === 2, "the crown and the rise have " + w.hlCells(g).length + " cells");
    w.hlStorePoll(g);
    var st = g.sites.filter(function (s) { return s.store; })[0], c = w.hlCell(H, 3);
    check(st && st.cell === 3 && st.hill && !st.done, "no store in the top cell");
    check(st.plan.length === 27 && st.plan.every(function (e) { var x = e.i % g.gw, y = (e.i / g.gw) | 0; return e.v === M.RUBBLE && c.xs.indexOf(x) >= 0 && y < c.base && y >= c.base - 9; }), "the store is not the room, stacked");
    w.hlStorePoll(g);
    check(g.sites.filter(function (s) { return s.store; }).length === 1, "a second store, and no cell left for a room");
    check(w.hlOpen(g)[w.hlOpen(g).length - 1] === st, "the store is not last among the hill's open sites");
    st.plan.forEach(function (e) { put(L, e); });
    w.hlDone(g, st, null);
    check(st.done && w.hlStoreFull(g) === st && H.stored === 27, "the store is not done and full");
    /* somebody fetching for the hill's own site: a pocketful off the top, then the rest, and the store gone */
    var q = g.peasants[3], sp = w.hlStoreSpot(g, st), W = whole(L);
    for (var n = 0; n < 2; n++) {
      q.x = sp.x + 0.5; q.y = sp.y; q.stone = 0; q.rubble = 0;
      q.task = { kind: "rubble", site: W.id, t: 0, best: null, t0: g.tick, from: st.id };
      w.hlTaskRubble(g, q, q.task);
      check(q.stone === (n ? 3 : 24) && q.rubble === 1, "took " + q.stone + " stone out of the store");
    }
    check(g.sites.indexOf(st) < 0 && !st.plan.length && H.storeOut === 27, "the store is still there, empty");
    check(w.hlCells(g).every(function (cc) { return !w.hlCellSite(g, cc.s); }) && st.plan.every(function (e) { return !g.bmark[e.i]; }), "the cells not free again");
  });

  test("the hill lived in: the terrace sown by the hill, its wheat reaped into the granary (never over 30), and somebody hungry eats from it", function () {
    var L = upLab(1, 0); check(L, "no crown on the lab's hill");
    var w = L.w, g = L.g, M = L.M, H = L.H;
    g.know.farm = "TEST";
    w.hlTerrPlan(g);
    var F = w.hlTerrField(g);
    check(F && F.tread && F.ceded && F.ceded.length >= 11 && w.hlTread(g, F.x0, F.x1, w.hlZ(H, 1)), "no field planned on the terrace");
    F.plan.forEach(function (e) { put(L, e); });
    F.done = true;
    g.peasants.forEach(function (q) { q.task = null; });
    /* wheat on it, ripe, every other column */
    var Z1 = w.hlZ(H, 1), ears = 0;
    for (var x = F.x0; x <= F.x1; x += 2) { var j = (Z1 - 1) * g.gw + x; w.sandSet(g, j, M.CROP); w.sandSet(g, j - g.gw, M.CROP); w.sandSet(g, j - 2 * g.gw, M.WHEAT); ears++; }
    H.grain = 28;
    w.hlReapPoll(g);
    var r = g.peasants.filter(function (q) { return q.task && q.task.kind === "hlreap"; })[0];
    check(r, "nobody sent to reap");
    for (var t = 0; t < 12000 && r.task && r.task.kind === "hlreap"; t += 10) {
      sim.step(w, 10);
      check(H.grain <= 30 && H.grain >= 0, "the granary holds " + H.grain);
      g.peasants.forEach(function (q) { q.hunger = Math.min(q.hunger, 500); });
    }
    check(H.grain === 30 && H.reaped >= 1 && H.reapTrips === 1 && !(H.reapEmpty > 0), "the reaping came to nothing: " + JSON.stringify({ grain: H.grain, reaped: H.reaped, trips: H.reapTrips }));
    /* somebody hungry, with nothing else to eat about: to the granary */
    var q = g.peasants.filter(function (z) { return !z.dead && z !== r; })[0], G = w.hlGranXY(g);
    q.x = G.x + 6.5; q.y = w.mGround(g, G.x + 6) - 1; q.task = null; q.hunger = 1.5 * w.P_HUNGRY; q.eatCD = 0;
    check(w.hlGrainFor(g, q, null) && q.task.kind === "hlgrain", "a hungry peasant by the hall not sent to the granary");
    check(!w.hlGrainFor(g, g.peasants[0], { x: Math.floor(g.peasants[0].x) + 3, y: 0 }), "the granary over food right by them");
    var h0 = q.hunger;
    for (t = 0; t < 4000 && q.task && q.task.kind === "hlgrain"; t++) sim.step(w, 1);
    check(H.eaten >= 1 && H.grain < 30 && q.hunger < h0, "nothing eaten from the granary");
  });

  test("the hill lived in: somebody with no home and no deck sleeps on the hall's floor", function () {
    var L = lab(1), w = L.w, g = L.g, H = L.H;
    finish(L);
    var p = g.peasants[1];
    homeless(L, p); delete g.know.deck;
    var gx = w.hlX(H, -4); p.x = gx + 0.5; p.y = w.mGround(g, gx) - 1; p.tired = 0; p.hunger = 0;
    p.task = { kind: "sleep", t: 0 };
    for (var t = 0; t < 3000 && !(p.sleep > 0); t++) sim.step(w, 1);
    var c = Math.round((Math.floor(p.x) - w.hlX(H, 0)) * H.b);
    check(p.sleep > 0 && H.naps === 1 && c >= 6 && c <= 13 && Math.abs(Math.floor(p.y) - (H.Y1 - 1)) <= 1, "not asleep in the hall: column " + c + ", row " + (H.Y1 - Math.floor(p.y)));
  });

  test("the hill lived in: a rise with a tree in its way has it felled, and goes once it is down", function () {
    var L = upLab(1, 0); check(L, "no crown on the lab's hill");
    var w = L.w, g = L.g, M = L.M, H = L.H;
    if (!(H.R >= 1)) { console.log("      (skipped: no room for a rise)"); return; }
    check(w.hlRiseOk(g, H), "the rise refused before the tree: " + H.riseNo);
    var u = w.hlExt(0, 0) + 2, x = w.hlX(H, 3 + u), G = w.hlGx(g, H, 3 + u), y;
    for (y = G - 1; y >= G - 5; y--) w.sandPlace(g, y * g.gw + x, M.WOOD);
    check(!w.hlRiseOk(g, H) && /^woody/.test(H.riseNo), "a tree in the way of the rise, and it is not refused for it: " + H.riseNo);
    check(w.hlRiseClear(g, H), "nothing seen to fell");
    var c = g.peasants.filter(function (q) { return q.task && q.task.kind === "chop" && q.hlChop; });
    check(c.length === 1 && c[0].task.x === x && c[0].task.y === G - 1, "nobody sent to fell it from its foot");
    check(w.hlRiseClear(g, H) && g.peasants.filter(function (q) { return q.task && q.task.kind === "chop" && q.hlChop; }).length === 1, "two sent to fell one tree");
    for (y = G - 1; y >= G - 5; y--) w.heatVanish(g, y * g.gw + x);
    check(w.hlRiseOk(g, H), "the rise refused with the tree gone: " + H.riseNo);
  });

  /* ----- phase 4: the player's toys (docs/hill-plan.md 6) ----- */
  /* the lab's hill with its crown up, in the harness (for the brushes and the hand), its sods marked as a builder's
     are (world.ts turfAfterLoad) and the village kept fed while it plays */
  function toyLab() {
    var L = upLab(1, 0, true); check(L, "no crown on the lab's hill");
    L.w.turfAfterLoad(L.g);
    L.run = function (n, until) {
      for (var t = 0; t < n && !(until && until()); t += 60) { L.h.step(60); L.g.peasants.forEach(function (q) { q.hunger = Math.min(q.hunger, 1000); }); }
      return !until || until();
    };
    return L;
  }
  function xy(g, i) { return [i % g.gw, (i / g.gw) | 0]; }
  function tread(L) { return whole(L).plan.filter(function (e) { return e.part === "tread" && e.v === L.M.TURF; }); }

  test("the hill as a toy: salt on the terrace kills its sods, acid kills them and eats the sand, and they are laid again", function () {
    ["SALT", "ACID"].forEach(function (mat) {
      var L = toyLab(), w = L.w, g = L.g, M = L.M, T = tread(L), a = xy(g, T[4].i);
      g.ideaT = Infinity;   /* keep the repair crew working on the hill during the experiment */
      L.h.paintDisc(a[0], a[1] - 3, 2, mat);
      check(L.run(3000, function () { return T.some(function (e) { return g.m[e.i] !== M.TURF; }); }), mat + " killed no sod in 3000 ticks");
      if (mat === "ACID") check(L.run(3000, function () { return T.some(function (e) { return g.m[e.i] === M.EMPTY || g.m[e.i] === M.ACID; }); }), "the acid ate none of the sand");
      check(L.run(30000, function () { return T.every(function (e) { return g.m[e.i] === M.TURF; }) && whole(L).done; }), "the terrace not laid again after " + mat);
    });
  });

  test("the hill as a toy: water poured on brown sods greens them, and the ones it stands on soon", function () {
    var L = toyLab(), w = L.w, g = L.g, M = L.M, T = tread(L), a = xy(g, T[6].i), wet = T.map(function () { return 0; });
    T.forEach(function (e) { g.sh[e.i] |= 4; });
    /* (a brush of water held over the terrace: it runs off the front, so it is poured again and again) */
    for (var t = 0; t < 600; t++) {
      if (t % 20 === 0 && t < 400) L.h.paintDisc(a[0], a[1] - 3, 2, "WATER");
      L.h.step(1);
      T.forEach(function (e, k) { if (g.m[e.i] === M.TURF && w.turfWet(g, e.i)) wet[k]++; });
    }
    var soaked = T.filter(function (e, k) { return wet[k] >= 300; });
    check(soaked.length >= 3, "the water stood on " + soaked.length + " sods");
    check(soaked.every(function (e) { return !(g.sh[e.i] & 4); }), "a sod the water stood on is still brown after 600 ticks");
    var dry = T.filter(function (e, k) { return !wet[k]; });
    check(dry.length >= 3 && dry.some(function (e) { return g.sh[e.i] & 4; }), "every dry sod green in 600 ticks too: the water did nothing");
  });

  test("rubble: saves and their keyframes preserve loose stone, bedrock and a partially filled heap", function () {
    var h = HN.open({ seed: 3 }), w = h.game, g = h.g, M = w.MAT;
    var heap = 20 * g.gw + 40, store = heap + 10, rock = heap + 20;
    [heap, store, rock].forEach(function (i) { w.sandPlace(g, i, M.STONE); });
    w.heatAdd(g, heap, 50);
    var heat = w.heatQ(g, heap);
    g.rubble = 200; g.rubblePile = [heap];
    var cell = w.bE(g, 50, 20, M.STONE, 10); cell.part = "store";
    var s = w.bNew(g, "hill", null, [cell], [50, 20, 50, 20], { store: true });
    var q = w.partAdd(g, w.PK_DEBRIS, 32, 18, 0, 0, 40, 0, M.RUBBLE);
    g.pm[q] = M.STONE;
    h.checkpoint("old pile");
    var doc = h.saveDoc({ keyframes: 1 }); doc.version = 1;
    var r = HN.open({ seed: 5 });
    function converted() {
      var G = r.g;
      check(G.m[heap] === M.RUBBLE && G.hm[heap] === M.RUBBLE && r.game.heatQ(G, heap) === heat && G.rubble === 200, "legacy heap lost its material, heat or stock");
      check(G.m[store] === M.RUBBLE && r.game.bSite(G, s.id).plan[0].v === M.RUBBLE, "legacy store lost its contents or plan");
      check(G.m[rock] === M.STONE && G.pm[q] === M.RUBBLE, "legacy terrain and flying debris were misclassified");
    }
    r.load(doc); converted();
    r.restore("kf0"); converted();
    r.load(doc, { keyframe: 0 }); converted();
    r.game.sandPlace(r.g, heap, M.STONE);
    var modern = r.saveDoc({ keyframes: 0 });
    r.load(modern);
    check(r.g.m[heap] === M.STONE && r.g.m[store] === M.RUBBLE, "a modern save overwrote a newly placed stone with stale heap data");
  });

  test("the hill as a toy: a bite taken out of it by the hand is mended; a stone lifted off the heap is one fewer, and rubble poured onto it one more", function () {
    var L = toyLab(), h = L.h, w = L.w, g = L.g, M = L.M, W = whole(L);
    var core = W.plan.filter(function (e) { return e.v === M.STONE; }), c = xy(g, core[core.length >> 1].i);
    h.select("HAND"); g.size = 4; h.mouse(c[0] - 0.5, c[1] - 0.5); h.down(0);
    check(g.hand.held && g.hand.held.c.length >= 6 * 20, "the hand took no bite of the hill");
    h.mouse(c[0] + 40.5, c[1] - 30.5); h.step(10); h.up();
    for (var t = 0; t < 600 && g.hand.fly; t++) h.step(1);
    check(g.hill && W.plan.some(function (e) { return e.v !== M.EMPTY && g.m[e.i] !== e.v; }), "the bite did not show on the hill");
    check(L.run(30000, function () { return W.done && W.plan.every(function (e) { return e.v === M.EMPTY || e.clear || g.m[e.i] === e.v; }); }), "the bite not mended");
    /* the mound */
    w.hlPileClear(g); g.rubble = 60; g.rubbleL = 25; w.hlPileSync(g);
    var P = g.rubblePile, top = P[P.length - 1], pc = xy(g, top), r0 = g.rubble;
    check(P.length === 60, "the mound is " + P.length + " stones, not 60");
    h.select("HAND"); g.size = 1; h.mouse(pc[0] - 0.5, pc[1] - 0.5); h.down(0);
    var n = g.hand.held.c.filter(function (v, k) { return k % 6 === 2 && v === M.RUBBLE; }).length;
    h.mouse(pc[0] + 80.5, pc[1] - 20.5); h.step(5); h.up();
    for (t = 0; t < 600 && g.hand.fly; t++) h.step(1);
    w.hlPileSync(g);
    check(n >= 1 && g.rubble === r0 - n, "lifted " + n + " stones off the mound and the heap went from " + r0 + " to " + g.rubble);
    top = g.rubblePile[g.rubblePile.length - 1]; pc = xy(g, top); r0 = g.rubble;
    h.paintDisc(pc[0], pc[1] - 1, 0, "STONE");
    w.hlPileSync(g);
    check(g.rubble === r0 && g.m[top - g.gw] === M.STONE, "bedrock touching the heap was counted as loose stone");
    h.paintDisc(pc[0], pc[1] - 1, 0, "RUBBLE");
    w.hlPileSync(g);
    check(g.rubble === r0 + 1 && g.rubblePile.indexOf(top - g.gw) >= 0, "rubble deposited on the mound is missing from stock");
  });

  test("the hill as a toy: a nuke on the terrace makes a ruin of it, and the heap's undrawn stone is still counted", function () {
    var L = toyLab(), w = L.w, g = L.g, M = L.M, H = L.H, a = xy(g, tread(L)[6].i);
    g.rubbleL = 25; w.hlPileSync(g);
    var undrawn = g.rubble - g.rubblePile.length;
    w.sandPlace(g, (a[1] - 2) * g.gw + a[0], M.NUKE);
    check(L.run(20000, function () { return !g.hill; }), "the hill is not a ruin after a nuke on its terrace");
    check(g.hillGone && !g.sites.some(function (s) { return s.hill || s.dug; }), "the hill's sites outlived it");
    w.hlPileSync(g);
    check(g.rubble >= undrawn, "the heap's undrawn stone went with the nuke: " + g.rubble + " of " + undrawn);
  });

  test("the hill's idea is not in the rotation: it comes to the one it was put into, keeps their great work's spark, and leaves the gap before the next idea as it was", function () {
    var w = sim.load(3, { gw: GW }), g = w.g;
    g.know.dig = g.know.mine = "TEST";
    var p = g.peasants[0], q = g.peasants[1];
    /* (could be thought of: a heap, a window, the walk check passed) */
    g.rubble = 100; g.rubbleX = 50; g.rubbleY = 100;
    w.hlReady = (function (o) { return function () { return true; }; })(w.hlReady);
    w.eval("hlReady = function () { return true; }");
    p.wspark = "pyramid";
    w.hlRubble(g, { kind: "mine" }, p);
    check(p.wspark === "pyramid", "a stone let go put the hill over their great work's spark: " + p.wspark);
    check(g.hillMind === p.id, "the hill not put into the head of the one who let the stone go");
    g.ideaT = g.tick + 5000;
    check(!w.iEureka(g, q), "the hill came to somebody it was not put into");
    var t0 = g.ideaT;
    check(w.iEureka(g, p) && g.know.hill === p.name, "the hill not thought of by " + p.name + " (in the gap after the last idea)");
    check(g.ideaT === t0 && p.wspark === "pyramid" && !g.wAny, "the hill took a turn of the village's, or a spark, or woke the great works");
    check(!(g.readyT && g.readyT.hill), "the hill is in the rotation's books");
  });

  test("the hill gives way to the furnace: no hauling or building pulled off the mine while the village has smelting and next to no iron, or kiln orders with nobody at the kiln", function () {
    var L = lab(1), w = L.w, g = L.g;
    function Y() { g.tick++; return w.hlYield(g); }   /* (worked out once a tick: a tick on, after each change) */
    var q = g.peasants[2]; q.task = null; q.hunger = 0; q.stone = 0; q.sleep = 0; q.cold = 0;
    check(!Y(), "the hill gives way with nothing to give way to");
    g.know.smelt = "TEST"; g.iron = 3;
    check(!Y(), "the hill gives way to smelting with no furnace to smelt in");
    w.bNew(g, "furnace", null, [], [10, 10, 14, 14]);
    check(Y(), "the hill does not give way to smelting with 3 iron");
    check(!w.bPick(g, q) || !(q.task && (q.task.kind === "rubble" || (q.task.site && w.bSite(g, q.task.site) && w.bSite(g, q.task.site).hill))), "bPick sent somebody to the hill while it gives way");
    g.iron = 25;
    check(!Y(), "the hill still gives way with 25 iron");
    g.kiln = [{ r: "firebrick", n: 4, site: 1 }];
    check(Y(), "the hill does not give way to the kiln's orders");
    q.task = { kind: "kiln" };
    check(!Y(), "the hill gives way with somebody at the kiln");
    q.task = null; g.tick += 1000; check(Y(), "the kiln's orders, nobody at it again: the hill does not give way");
    g.tick += 30000; check(!Y(), "the hill still gives way after 30,000 ticks of it");
  });

  test("a rise whose core has lost the ground under it is propped, not given up as 'nothing'", function () {
    var L = upLab(1, 0); if (!L) { console.log("      (skipped: no crown)"); return; }
    var w = L.w, g = L.g, M = L.M, H = L.H;
    if (H.R < 1) { console.log("      (skipped: no room for a rise)"); return; }
    H.rise = 1; H.top = w.hlTop(H); w.hlBox(g, H, whole(L));
    var Es = w.hlStageCells(g, H, 3).filter(function (e) { return e.part === "core"; });
    check(Es.length > 0, "the rise has no core");
    /* (the ground about and under the deepest core cell washed out, three rows down) */
    var lo = Es.reduce(function (a, e) { return e.y > a.y ? e : a; });
    for (var y = lo.y; y <= lo.y + 3; y++) for (var dx = -2; dx <= 2; dx++) { var i = y * g.gw + lo.x + dx; if (!w.AIRY[g.m[i]]) w.heatVanish(g, i); }
    check(!w.bSupported(g, lo), "the core's deepest cell is still held up");
    var s = w.hlPlan(g, 3, L.p);
    var props = s.plan.filter(function (e) { return e.part === "core" && ((e.i / g.gw) | 0) > lo.y; });
    check(props.length >= 1 && props.every(function (e) { return e.v === M.STONE && e.ph < lo.ph; }), "no stone planned under the core, before it");
    /* (and seven turns of nothing: the stage is still there) */
    var p = g.peasants[1];
    for (var n = 0; n < 8; n++) { p.task = { kind: "build", site: s.id, t: 0 }; w.bFail(g, p, s, 1200, "nothing"); }
    check(w.bSite(g, s.id) === s, "the stage given up after eight turns of nothing");
  });

  test("sand at the feet of somebody in a room in the hill is kicked out before it buries them", function () {
    var L = upLab(1, 0); if (!L) { console.log("      (skipped: no crown)"); return; }
    var w = L.w, g = L.g, M = L.M, H = L.H, p = g.peasants[1];
    p.home = 0; p.task = null; delete p.hlNewT; p.hlHomeT = g.tick - 1e6;
    check(w.hlDugout(g, p), "no room made in the hill");
    var d = g.sites.filter(function (s) { return s.dug; })[0];
    d.plan.forEach(function (e) { put(L, e); });
    w.bFinish(g, d, p);
    var bx = d.bed.x, by = d.bed.y;
    p.x = bx + 0.5; p.y = by - 1; p.task = null; p.sleep = 0; p.hunger = 0;
    w.sandSet(g, (by - 1) * g.gw + bx, M.SAND);
    var s0 = H.sand;
    for (var t = 0; t < 400 && !p.dead; t++) sim.step(w, 1);
    check(!p.dead, p.name + " was buried in their room");
    check(g.m[(by - 1) * g.gw + bx] !== M.SAND || H.sand > s0, "the sand still in the room");
  });

  test("the window is looked for a stretch at a time, and found where the whole search finds it", function () {
    var w = sim.load(3, { gw: GW }), g = w.g;
    g.know.dig = g.know.mine = "TEST"; g.rubble = 100; g.rubbleX = 300; g.rubbleY = 100;
    var R, whole = null;
    for (R = 5; R >= 0 && !whole; R--) whole = w.hlPlotR(g, R);
    g.hillFind = { R: 5 };
    var n = 0;
    while (g.hillFind && n < 1000) { w.hlFindStep(g); n++; }
    check(n > 6, "the search took " + n + " calls");
    var a = g.hillRoom;
    check(!!a === !!whole && (!a || (a.x0 === whole.x0 && a.R === whole.R && a.b === whole.b)), "found " + JSON.stringify(a && [a.x0, a.R]) + ", the whole search " + JSON.stringify(whole && [whole.x0, whole.R]));
  });

  test("the hill: with no window near the heap, one anywhere in the valley will do, plotted again as such, and held from other great works while it waits", function () {
    var w = sim.load(3, { gw: GW }), g = w.g;
    g.know.dig = g.know.mine = "TEST"; g.rubble = 100; g.rubbleX = 300; g.rubbleY = 100;
    w.eval("HL_HEAPFAR = -2000; HL_HEAPFAR_R = 0");   /* (nothing is near enough the heap) */
    try {
      var R, near = null, whole = null;
      for (R = 5; R >= 0 && !near; R--) near = w.hlPlotR(g, R);
      check(!near, "a window found near the heap with none near enough");
      for (R = 5; R >= 0 && !whole; R--) whole = w.hlPlotR(g, R, undefined, undefined, true);
      if (!whole) { console.log("      (skipped: no window anywhere in the valley)"); return; }
      g.hillFind = { R: 5 };
      var n = 0;
      while (g.hillFind && n < 2000) { w.hlFindStep(g); n++; }
      var a = g.hillRoom;
      check(a && a.wide && a.x0 === whole.x0 && a.R === whole.R, "found " + JSON.stringify(a && [a.x0, a.R, a.wide]) + ", the whole valley's best " + JSON.stringify([whole.x0, whole.R]));
      if (!a) return;
      var P = w.hlPlotR(g, a.R, a.x0, undefined, a.wide);
      check(P && P.x0 === a.x0, "the window not found again when plotted alone, as the planner does");
      /* another great work, plotted over it: kept off it while it is held, and not otherwise */
      var o = { w: 10, sky: 12, rough: 20, pad: 0, lo: a.x0, hi: a.x0 + a.W, fit: function () { return { score: 0 }; } };
      check(!w.wPlot(g, o), "another great work plotted on the hill's window");
      g.hillRoom = null;
      check(!!w.wPlot(g, o), "nothing else fits on the window's stretch even with it not held");
    } finally { w.eval("HL_HEAPFAR = 250; HL_HEAPFAR_R = 90"); }
  });

  test("the hill: ground falling away behind the step is no reason not to build it, once nowhere else will do: stone steps go down from the back door, and the gate is walked through them both ways", function () {
    var w = sim.load(1, { gw: GW }), g = w.g, M = w.MAT;
    g.know.dig = g.know.mine = "TEST"; g.rubble = 100;
    var P = w.hlPlotR(g, 0);
    check(P, "no window for the hill");
    if (!P) return;
    g.rubbleX = P.x0; g.rubbleY = 100;
    var Y1 = P.Y1, c, x, y;
    /* a pit behind the step: the ground out of the back door ten rows down, for two columns */
    for (c = 23; c <= 24; c++) {
      x = w.hlX(P, c);
      for (y = w.hlGround(g, x); y < Y1 + 10; y++) if (g.m[y * g.gw + x] !== M.EMPTY) w.heatVanish(g, y * g.gw + x);
    }
    check(w.hlGround(g, w.hlX(P, 23)) >= Y1 + 10, "no pit dug");
    var G25 = w.hlGround(g, w.hlX(P, 25));
    if (!(G25 <= Y1 + 5)) { console.log("      (skipped: the ground past the pit is low already)"); return; }
    /* (near the heap, a window has a level back as ever; looked for over the whole valley, it may have steps) */
    check(!w.hlPlotR(g, 0, P.x0), "a window near the heap taken with its back falling away");
    var Q = w.hlPlotR(g, 0, P.x0, undefined, true);
    check(Q && Q.x0 === P.x0 && Q.b === P.b && Q.wide, "the window refused for the ground falling away behind it");
    if (!Q) return;
    var E = w.hlStep1(g, Q), st = E.filter(function (e) { return e.part === "stair"; });
    var tops = {};
    st.forEach(function (e) { tops[e.x] = Math.min(tops[e.x] == null ? 1e9 : tops[e.x], e.y); });
    check(tops[w.hlX(Q, 23)] === Y1 && tops[w.hlX(Q, 24)] === Y1 + 2 && tops[w.hlX(Q, 25)] == null,
      "the steps down from the back door: " + JSON.stringify(tops));
    check(st.every(function (e) { return e.v === M.STONE; }), "a step not of stone");
    /* built: through the gate and down the steps, and back up them and in */
    E.forEach(function (e) { if (e.v === M.EMPTY) { if (g.m[e.i] !== M.EMPTY) w.heatVanish(g, e.i); } else { w.sandSet(g, e.i, e.v); g.aux[e.i] = e.a; w.heatAccept(g, e.i); } });
    var hx = w.hlX(Q, 10), ox = w.hlX(Q, 27), oy = w.hlGround(g, ox) - 1;
    check(w.hlNav(g, hx, Y1 - 1, ox, oy), "nobody gets out of the hall down the back steps");
    check(w.hlNav(g, ox, oy, hx, Y1 - 1), "nobody gets up the back steps into the hall");
  });

  test("the hill's back steps: none where the ground out of the back door is 3 rows down at most, and none that would run past the window", function () {
    var w = sim.load(1, { gw: GW });
    function G(v) { return function (c) { return v[c] != null ? v[c] : v.rest; }; }
    check(JSON.stringify(w.hlStair(100, G({ rest: 103 }), 23, 26)) === "[]", "steps down a drop of 3");
    check(JSON.stringify(w.hlStair(100, G({ 23: 110, 24: 110, rest: 104 }), 23, 26)) === "[[23,100],[24,102]]", "the steps: " + JSON.stringify(w.hlStair(100, G({ 23: 110, 24: 110, rest: 104 }), 23, 26)));
    check(w.hlStair(100, G({ rest: 130 }), 23, 26) === null, "steps that run past the window's end");
  });

  test("the heap is stone to hand only while somebody has lately found they can get to it", function () {
    var L = lab(1), w = L.w, g = L.g;
    g.rubbleReachT = g.tick + 10;
    check(w.bStoneToHand(g) - w.bStoneToHand(g, true) === 72, "the heap not counted when it can be got to");
    g.rubbleReachT = g.tick - 1;
    check(w.bStoneToHand(g) === w.bStoneToHand(g, true), "the heap counted when nobody can get to it");
  });

  test("a hill gone to ruin leaves a field on its terrace a plain field: the next hill's terrace is its own, and nothing of the old hill goes into its plan", function () {
    var L = upLab(1, 0); if (!L) { console.log("      (skipped: no crown)"); return; }
    var w = L.w, g = L.g, M = L.M, H = L.H, p = L.p;
    var Z1 = w.hlZ(H, 1), x0 = Math.min(w.hlX(H, 3), w.hlX(H, 13)), plan = [];
    for (var x = x0; x <= x0 + 10; x++) plan.push(w.bE(g, x, Z1, M.SOIL, 1));
    var f = w.bNew(g, "farm", p, plan, [x0, Z1 - 1, x0 + 10, Z1]);
    check(f.ceded && f.ceded.length && f.tread, "no field ceded on the terrace");
    var W = whole(L);
    W.plan.filter(function (e) { return e.v !== M.EMPTY; }).forEach(function (e) { w.heatVanish(g, e.i); });
    w.bInspect(g, W, g.sites.indexOf(W));
    check(!g.hill && g.sites.indexOf(f) >= 0, "the hill not a ruin, or the field went with it");
    check(!f.ceded && !f.tread, "the field still holds the ruined hill's cells, or its terrace");
    check(w.hlTerrField(g) === null, "a field on a hill that is gone is the hill's terrace");
  });

  test("a scrape is on one side of the hill, and somebody can walk to it; a stage given up gives its wood back to the hill's pile", function () {
    var L = upLab(1, 0); if (!L) { console.log("      (skipped: no crown)"); return; }
    var w = L.w, g = L.g, H = L.H, W = whole(L), q = g.peasants[2];
    H.sand = -200;   /* (short of sand) */
    q.task = null; q.hunger = 0;
    if (w.hlScrape(g, q)) {
      var sc = w.hlScrapeOn(g);
      check(sc.x1 < W.x0 || sc.x0 > W.x1, "the scrape spans the hill: " + [sc.x0, sc.x1] + " over " + [W.x0, W.x1]);
    } else console.log("      (no sand to scrape here)");
    H.sand = 0;
    var st = w.hlPlan(g, H.built + 1 <= H.top ? H.built + 1 : 2, L.p), wood0 = (W.stock && W.stock.wood) || 0;
    st.stock = { wood: 2, stone: 5 };
    var s0 = H.stone;
    w.hlStockBack(g, st);
    check(W.stock.wood === wood0 + 2 && H.stone === s0 + 5, "the stage's pile not given back to the hill's");
  });

  /* ladder 1's foot, on the step as it is built: in at a walk from the gate, and from the ground in front of it, a row
     at a time at most, whichever way the hill faces */
  function stand(w, g, x, y) { while (y < g.gh - 1 && !w.navStand(g, x, y)) y++; return y; }
  test("the foot of the hill's first ladder is walked to, from the gate and from the ground in front, both ways the hill faces", function () {
    var seen = {}, seeds = [1, 3, 4, 5, 7, 9, 12], j;   /* (valleys with a window and ground for the heap: both ways) */
    for (j = 0; j < seeds.length; j++) {
      var seed = seeds[j], L = lab(seed), w = L.w, g = L.g, H = L.H;
      finish(L);
      var fx = w.hlX(H, 1), fy = -1, y;
      for (y = H.Y1 + 4; y > H.Y1 - 12; y--) if (g.m[y * g.gw + fx] === L.M.LADDER && !(g.m[(y + 1) * g.gw + fx] === L.M.LADDER)) { fy = y; break; }
      check(fy >= 0, "no foot to ladder 1 (seed " + seed + ")");
      /* (and nobody within two columns of its middle stands lower than its bottom rung: they would be put off it, the
         ladder's column solid where their body would be. build.ts bClimbStart) */
      for (var c = -1; c <= 3; c++) if (c !== 1) {
        var sy = stand(w, g, w.hlX(H, c), H.Y1 - 6);
        check(sy <= fy, "standing at column " + c + " lower than the foot of ladder 1 (seed " + seed + ", facing " + H.b + "): " + sy + " under " + fy);
      }
      [["the gate", w.hlX(H, 5), H.Y1 - 1], ["the ground in front", w.hlX(H, -1), stand(w, g, w.hlX(H, -1), H.Y1 - 6)]].forEach(function (f) {
        check(w.navStand(g, f[1], f[2]), "nowhere to stand at " + f[0] + " (seed " + seed + ")");
        var path = w.navFind(g, f[1], f[2], function (x, yy) { return x === fx && yy === fy; }, fx, fy, 20000), k, py = f[2];
        check(path, "no way from " + f[0] + " to the foot of ladder 1 (seed " + seed + ", facing " + H.b + ")");
        for (k = 0; k < path.length; k++) {
          check(path[k].m === 0 && Math.abs(path[k].y - py) <= 1, "not a walk from " + f[0] + " to the foot of ladder 1 (seed " + seed + ", facing " + H.b + "): " + JSON.stringify(path));
          py = path[k].y;
        }
      });
      seen[H.b] = seed;
    }
    check(seen[1] && seen[-1], "the hill faced only one way: " + JSON.stringify(seen));
  });

  test("the hill gives way to a great work short of hands, and a stage's cell nobody could get to is still let be when the stage is planned again", function () {
    var L = lab(1), w = L.w, g = L.g, H = L.H;
    function Y() { g.tick++; return w.hlYield(g); }
    check(!Y(), "the hill gives way with nothing to give way to");
    var ws = w.bNew(g, "theatre", null, [], [10, 10, 30, 20], { wonder: true });
    g.wAny = true;
    check(Y(), "the hill does not give way to a great work with nobody at it");
    var n = 0;
    g.peasants.forEach(function (q) { if (!q.dead && n < w.wCap(g)) { q.task = { kind: "build", site: ws.id }; n++; } });
    check(!Y(), "the hill still gives way to a great work with its crew full");
    g.peasants.forEach(function (q) { q.task = null; });
    w.bRemove(g, g.sites.indexOf(ws)); g.wAny = false; Y();
    /* a cell of stage 1 walked at and lost six times: let be; the stage given up and planned again: still let be */
    var s = w.bSite(g, H.stage), e = s.plan[0], p = g.peasants[1];
    for (var k = 0; k < 6; k++) { p.task = { kind: "build", site: s.id, ei: e.i }; w.bFail(g, p, s, 600, "walk"); }
    check(e.letBe > g.tick, "the cell not let be after six walks lost");
    check(p.hlNoStage > g.tick, "somebody who could not get to the stage is not kept off the stages");
    /* lost walks: three peasants stuck in the same pocket count once; from three places apart, three times */
    var px = [], qs = g.peasants.filter(function (q) { return !q.dead; }).slice(0, 3);
    s.hlLostBy = []; s.hlLost = 0; s.hlLostAt = s.last || 0;
    qs.forEach(function (q, i) { px.push([q.x, q.y]); q.x = 300 + i * 2; q.y = 140; q.task = { kind: "build", site: s.id, ei: s.plan[1].i }; w.bFail(g, q, s, 600, "walk"); });
    check(s.hlLost === 1, "walks lost in one pocket counted " + s.hlLost + " times, not once");
    qs.forEach(function (q, i) { q.x = 300 + i * 40; q.y = 140; q.task = { kind: "build", site: s.id, ei: s.plan[1].i }; w.bFail(g, q, s, 600, "walk"); });
    check(s.hlLost === 3, "walks lost from three places apart counted " + s.hlLost + " times, not three");
    qs.forEach(function (q, i) { q.x = px[i][0]; q.y = px[i][1]; });
    w.bRemove(g, g.sites.indexOf(s)); H.stage = 0;
    var s2 = w.hlPlan(g, 1, L.p), e2 = s2.plan.filter(function (c) { return c.i === e.i; })[0];
    check(e2 && e2.letBe > g.tick, "the cell nobody could get to is not let be once the stage is planned again");
    check(!(s2.hlLost >= 1), "one peasant's lost walks counted against the stage planned afresh");
  });
};
