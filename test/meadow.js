/* A garden on a stone ledge. Brush strokes and village jobs go through
   the game. Stop between beats to inspect a single hop or a single drop. */
"use strict";
var H = require("../harness");
module.exports = function (test, check) {
  function garden() {
    var h = H.open({ seed: 5, gw: 272 });
    h.key("c"); h.g.peasants.length = h.g.ducks.length = 0; h.g.arriveT = 1e9;
    h.fill(0, 111, 272, 4, "STONE");
    return h;
  }
  function at(h, x, y = 110) { return y * h.g.gw + x; }
  function count(h, v) { return h.g.m.filter(m => m === h.mat[v]).length; }
  function roots(h, name) {
    var out = [], g = h.g;
    for (var j = 0; j < g.m.length; j++) if (g.m[j] === h.mat[name] && g.aux[j] < 128) out.push(j);
    return out;
  }
  function beat(h, n = 1) {
    for (var t = 0; t < n; t++) { h.g.tick += h.game.MEADOW_BEAT; h.game.meadowStep(h.g); }
  }
  function visitor(h, x, hunger = 0) {
    var p = h.game.peasantSpawn(h.g, x + 0.5, 110, true);
    return Object.assign(p, { home: 0, hunger, logs: 0, boards: 0, dir: 1, coal: 0, idle: 0, anim: 29, task: null, taskCD: 0, cold: 0, tired: 0 });
  }

  test("meadow: two ordinary strokes in either order, one pour, a golden wave and a save in flight", function () {
    for (var first of ["HONEYBELL", "BREADBERRY"]) {
      var h = H.open({ seed: 6, gw: 272 }), g = h.g, w = h.game;
      h.key("c"); h.fill(0, 100, 272, 4, "STONE");
      for (var name of [first, first === "HONEYBELL" ? "BREADBERRY" : "HONEYBELL"]) {
        h.select(name); h.drag(50, 99, 94, 99, { ticks: 8 });
      }
      var berries = roots(h, "BREADBERRY"), bells = roots(h, "HONEYBELL");
      check(berries.length >= 7 && bells.length >= 7 && bells.every((j, k) => !k || j - bells[k - 1] === 6), first + " left no space for the second stroke");
      h.step(320 - g.tick);
      check(berries.every(j => w.cellReadout(g, j).includes("green")) && bells.every(j => w.cellReadout(g, j).includes("ready")), "the orchard was not ready at five seconds");
      h.select("WATER"); h.drag(54, 91, 54, 91, { ticks: 2 }); h.step(45);
      check(bells.some(j => g.aux[j] >= w.BELL_RING) && g.aux[bells.at(-1)] === w.BELL_READY, "no moving front from the pour");
      var copy = H.open({ seed: 20 });
      copy.load(h.saveDoc({ keyframes: 0 }));
      h.step(120); copy.step(120);
      check(copy.hash() === h.hash(), "a saved blossom changed the wave");
      check(berries.every(j => g.aux[j] >= w.BERRY_RIPE) && count(h, "HONEY") >= 4, "the wave didn't ripen the row and pay honey");
      check(H.open().replay(h.scenario()).matches, "the two strokes and pour did not replay");
    }
  });

  test("meadow: a dab under a low ledge prefers the ground under the pointer", function () {
    var h = garden();
    h.place(100, 107, "STONE");
    h.select("BALM"); h.tap(99.5, 109.5);   /* sandDab rounds the cursor to 100,110 */
    check(h.g.m[at(h, 100)] === h.mat.BALM && !h.g.m[at(h, 100, 106)], "the cutting went on top of the ledge");
  });

  test("meadow: a bell spends its flower once, rings one hop a beat and stops at walls and gaps", function () {
    var h = garden(), g = h.g, w = h.game;
    for (var x of [30, 36, 42, 48, 60, 66, 72]) h.place(x, 110, "HONEYBELL");
    for (var x of [33, 39]) { h.place(x, 105, "STONE"); h.place(x, 104, "HONEYBELL"); }
    h.fill(45, 98, 1, 13, "GLASS");
    beat(h, 16); h.place(29, 110, "WATER"); beat(h);
    function ringing(x) { return g.aux[at(h, x)] >= w.BELL_RING; }
    check(ringing(30) && !ringing(36) && !ringing(42), "the first hop happened too soon");
    beat(h); check(!ringing(30) && ringing(36) && !ringing(42), "two hops in a beat");
    beat(h); check(ringing(42) && !ringing(48), "missed the third bell");
    beat(h, 60);
    check(count(h, "HONEY") === 5 && g.aux[at(h, 30)] === w.BELL_SPENT && g.aux[at(h, 48)] === w.BELL_READY, "a closed loop, standing water, glass or a gap leaked a pulse");
    h.place(29, 110, "EMPTY"); beat(h, 47);
    check(g.aux[at(h, 30)] > w.BELL_READY, "flower recharged early");
    beat(h); check(g.aux[at(h, 30)] === w.BELL_READY, "flower did not come back");
    var line = garden();
    for (var k = 0; k < 22; k++) line.place(10 + k * 6, 110, "HONEYBELL");
    beat(line, 16); line.place(9, 110, "WATER"); beat(line, 25);
    check(count(line, "HONEY") === 17, "wave went on past sixteen hops");
  });

  test("meadow: a lost stalk cannot pay, broken branches fall, marked sites and frost hold growth back", function () {
    var h = garden(), w = h.game, g = h.g, M = h.mat;
    h.place(60, 110, "FRAMECANE"); h.place(80, 110, "BALM"); h.place(90, 110, "HONEYBELL");
    h.place(100, 110, "BRIAR"); h.place(101, 110, "SALT");
    h.place(120, 110, "BREADBERRY"); h.fill(120, 104, 1, 6, "SAND");
    g.bmark[at(h, 80, 108)] = 1; g.T[at(h, 90)] = -2; beat(h, 32);
    check(!g.m[at(h, 80, 108)] && g.aux[at(h, 90)] === 0 && !count(h, "BRIAR") && !count(h, "BREADBERRY"), "growth ignored a plan, frost, salt or a load");
    var i = at(h, 60), j = at(h, 60, 102);
    check(w.meadowHarvestRoot(g, j, M.FRAMECANE) === i, "the uncut pole wasn't ready");
    h.place(60, 106, "EMPTY");
    check(w.meadowHarvestRoot(g, j, M.FRAMECANE) < 0 && w.cellReadout(g, j).includes("withering"), "a floating pole could still pay");
    beat(h, 5);
    check(g.m[j] === M.LITTER && g.aux[i] < w.CANE_TALL, "a broken cane repaired itself instantly");
    g.bmark[at(h, 80, 108)] = 0; g.T[at(h, 90)] = 10;
    beat(h, 20); check(g.aux[at(h, 80)] === w.BALM_OPEN && g.aux[at(h, 90)] === w.BELL_READY, "the plants did not resume growing");
  });

  test("meadow: a cut changes the readout immediately, even while paused", function () {
    var h = garden(), g = h.g, w = h.game;
    var names = ["BREADBERRY", "BALM", "FRAMECANE", "HONEYBELL", "MATCHRUSH", "RAINCUP", "BRIAR"];
    names.forEach((name, k) => h.place(60 + k * 6, 110, name));
    beat(h, 50); g.paused = 1;
    names.forEach(function (name, k) {
      var x = 60 + k * 6, i = at(h, x);
      check(!w.cellReadout(g, i).includes("regrowing"), name + " did not grow");
      h.place(x, 108, "EMPTY");
      check(w.cellReadout(g, i).includes("regrowing"), name + " still offers its missing head");
    });
  });

  test.clearSkies("meadow: a ripe fruit flies off as a pip and roots only after a drink on soil", function () {
    var h = garden(), g = h.g;
    h.fill(20, 111, 100, 1, "SAND"); h.place(50, 110, "BREADBERRY"); h.step(1605);
    check(count(h, "PIP") === 0 && g.aux[at(h, 50)] >= 48, "the berry dropped too soon");
    h.step(75);
    var j = g.m.indexOf(h.mat.PIP), x = j % g.gw;
    check(count(h, "PIP") === 1 && j === at(h, x) && Math.abs(x - 50) >= 3 && roots(h, "BREADBERRY").length === 1, "the fruit never reached fresh ground");
    h.place(x - 1, 110, "WATER"); beat(h);
    check(roots(h, "BREADBERRY").length === 2 && g.m[j] === h.mat.BREADBERRY, "the pip did not found a second bush");
    h.place(x + 1, 110, "PIP"); h.place(x + 2, 110, "WATER"); beat(h, 100);
    check(g.m[j + 1] === h.mat.LITTER, "a crowded pip survived indefinitely");
  });

  test("meadow: a watered briar sends out a single line of at most three daughters", function () {
    var h = garden();
    h.place(100, 110, "BRIAR");
    for (var k = 0; k < 12; k++) {
      for (var j of roots(h, "BRIAR")) h.place(j % h.g.gw, 106, "WATER");
      beat(h, 15);
    }
    check(roots(h, "BRIAR").length === 4, "the hedge stopped early or ran away");
  });
  test("meadow: a raincup cradles a real drop, a wall screens it, and one spill spends the head", function () {
    var h = garden(), g = h.g, w = h.game, M = h.mat, drop = at(h, 100, 105);
    h.place(100, 110, "RAINCUP"); beat(h, 20); h.place(99, 110, "WATER"); beat(h);
    check(count(h, "WATER") === 1 && g.m[drop] === M.WATER && !w.evaporationSurface(g, drop), "a drop was created, lost or left exposed");
    h.step(150);
    h.fill(102, 97, 1, 14, "GLASS"); h.place(103, 105, "FIRE"); beat(h);
    check(g.m[drop] === M.WATER && g.m[drop + 3] === M.FIRE, "cup tripped through glass");
    h.place(102, 105, "EMPTY"); beat(h);
    check(g.m[drop + 1] === M.WATER && count(h, "WATER") === 1 && g.m[drop + 3] === M.SMOKE && g.aux[at(h, 100)] === 8, "one drop did not put out one spark");
    h.place(103, 105, "FIRE"); beat(h);
    check(g.m[drop + 3] === M.FIRE, "the spent head got a second splash");
  });

  test("meadow: the same fire runs down a dry bank and stops at a charged cup", function () {
    for (var wet of [false, true]) {
      var h = garden(), g = h.g;
      h.place(100, 110, "RAINCUP");
      for (var x of [91, 94, 97, 103, 106, 109]) h.place(x, 110, "MATCHRUSH");
      h.step(401);
      if (wet) h.place(100, 105, "WATER");
      h.step(70); h.paintDisc(88, 106, 2, "FIRE"); h.step(180);
      check(roots(h, "MATCHRUSH").length < 6 && (g.m[at(h, 109)] === h.mat.MATCHRUSH) === wet, "wrong side of the firebreak burnt, wet=" + wet);
    }
  });

  test("meadow: a villager picks a meal once, the bush bears again and a second picker gets no fruit", function () {
    var h = garden(), g = h.g, w = h.game, root = at(h, 115);
    h.place(115, 110, "BREADBERRY"); h.step(735);
    var p = visitor(h, 100, 4000), other = visitor(h, 130, 4000);
    other.dir = -1;
    h.step(225);
    check([p, other].filter(q => q.hunger < 3000).length === 1 && g.aux[root] < 16 && !count(h, "PIP"), "two meals or a seed from one berry");
    g.peasants.length = 0; g.arriveT = 1e9;
    h.step(680);
    check(g.aux[root] >= w.BERRY_RIPE && w.pEdible(g, 115, 107) && !w.pEdible(g, 115, 110), "a stem was eaten or the bush never bore again");
  });

  test("meadow: a sting slows a walk until a single balm dose, with a respite on the return", function () {
    var h = garden(), w = h.game, g = h.g;
    h.place(100, 110, "BRIAR"); h.place(115, 110, "BALM"); h.step(735);
    var p = visitor(h, 100);
    h.step(30);
    check(p.stingUntil > g.tick && p.hunger === 60 && p.x < 105 && p.task?.crop === h.mat.BALM, "no limp or nobody going for balm");
    var copy = H.open(); copy.load(h.saveDoc({ keyframes: 0 }));
    h.step(116); copy.step(116);
    check(h.hash() === copy.hash() && !p.stingUntil && p.thornSafe > g.tick + 800 && g.aux[at(h, 115)] < w.BALM_OPEN, "lost the sting or took no dose");
    w.meadowSting(g, p, 100, 110); check(!p.stingUntil, "the way back hurt again");
    p.thornSafe = 0; w.meadowSting(g, p, 100, 110);
    h.place(115, 110, "EMPTY"); h.step(610);
    check(p.stingUntil <= g.tick && !p.dead, "a sting away from balm lasted forever");
  });

  test("meadow: the outer thorn can catch an ankle before the walker reaches the stem", function () {
    var h = garden();
    h.place(100, 110, "BRIAR"); beat(h, 12);
    var p = visitor(h, 99);
    h.step(1);
    check(p.stingUntil > h.g.tick && p.x < 100, "the thorn against the walker's ankle did nothing");
  });

  test("meadow: a wall stops a peasant reaching balm for an acid burn until the way opens", function () {
    var h = garden(), g = h.g, w = h.game;
    h.place(115, 110, "BALM"); h.step(330);
    var p = visitor(h, 112);
    p.acid = 85;
    h.fill(113, 0, 1, 111, "GLASS");
    h.step(36);   /* one full dose in reach, before they give up on the route */
    check(p.task?.crop === h.mat.BALM && p.acid > 60 && g.aux[at(h, 115)] === w.BALM_OPEN, "a bloom was picked through glass");
    h.fill(113, 90, 1, 21, "EMPTY"); h.step(100);
    check(!p.acid && p.thornSafe > g.tick, "did not use the balm after the wall opened");
  });

  test("meadow: framecane pays four boards into an actual bridge, and only from a standing pole", function () {
    var h = garden(), w = h.game, g = h.g, M = h.mat;
    h.place(115, 110, "FRAMECANE"); h.step(735);
    var p = visitor(h, 100), s = w.bNew(g, "bridge", p, [w.bE(g, 95, 110, M.PLANK, 1)], [95, 110, 95, 110], {});
    h.step(60); check(p.task?.crop === M.FRAMECANE && !p.boards && !s.done, "the pole paid too early");
    var copy = H.open(); copy.load(h.saveDoc({ keyframes: 0 }));
    copy.place(115, 106, "EMPTY"); copy.step(180);
    check(!copy.g.peasants[0].boards && copy.g.m[at(h, 95)] !== M.PLANK, "cutting a pole in half still earned boards");
    h.step(185);
    check(s.done && g.m[at(h, 95)] === M.PLANK && p.boards === 3 && !p.logs && g.aux[at(h, 115)] < 32, "the builder did not spend one of four boards");
  });

  test("meadow: three rush sticks warm a stranded traveller, paid once even if the fire is interrupted", function () {
    var h = garden(), w = h.game, g = h.g, M = h.mat;
    h.place(115, 110, "MATCHRUSH"); h.step(735);
    var p = visitor(h, 100); p.cold = 84; g.seasonStart = g.tick - w.SEASON_TICKS;
    h.step(40);
    check(p.task?.crop === M.MATCHRUSH && !p.kindling, "no walk to dry rushes");
    var damp = H.open(); damp.load(h.saveDoc({ keyframes: 0 }));
    damp.place(115, 104, "WATER");
    check(!damp.game.cellReadout(damp.g, at(damp, 115)).includes("winter kindling"), "wet rush still advertised as fuel");
    damp.game.pTask(damp.g, damp.g.peasants[0]);
    check(!damp.g.peasants[0].kindling && !damp.g.peasants[0].task, "a wet sheaf paid");
    for (var t = 0; t < 180 && !p.kindling; t++) h.step(1);
    check(p.kindling === 3 && p.task?.rush && !p.logs, "three sticks were not carried to the camp");
    for (var t = 0; t < 60 && p.kindling; t++) h.step(1);   /* walk clear of the stump, then stack */
    check(count(h, "KINDLING") === 3 && !p.kindling && !count(h, "WOOD"), "the stack was free or made logs");
    var stop = H.open(); stop.load(h.saveDoc({ keyframes: 0 }));
    var q = stop.g.peasants[0], k = q.task;
    stop.place(Math.floor((k.x + q.x) / 2), k.y - 2, "GLASS");
    stop.step(41);
    check(count(stop, "KINDLING") === 3 && !q.logs && !q.kindling && !w.P_WOOD[M.KINDLING] && !count(stop, "EMBER"), "interruption refunded the stack or made logs");
    h.step(40);   /* strike, then allow one eight-tick check for warmth */
    for (var t = 0; t < 8 && !p.byFire; t++) h.step(1);
    check(count(h, "EMBER") > 0 && p.byFire && !p.logs && !p.kindling, "there was no real fire");
    for (var t = 0; t < 450 && p.cold > 0; t++) h.step(1);
    check(!p.dead && p.cold === 0, "the fire did not warm the traveller");
  });

  test("meadow: a winter camp beside matchrush warms its builder without lighting the bank", function () {
    for (var fuel of ["logs", "kindling", "coal"]) {
      var h = garden(), g = h.g, w = h.game, root = at(h, 98);
      h.place(98, 110, "MATCHRUSH"); h.step(390);
      var p = visitor(h, 100), warmed = false;
      p.cold = 84; p[fuel] = 3; g.seasonStart = g.tick - w.SEASON_TICKS;
      for (var t = 0; t < 460; t++) {
        h.step(1);
        check(!p.dead && !p.fire && g.m[root] === h.mat.MATCHRUSH, fuel + " camp set the bank or its builder alight at tick " + t);
        if (p.byFire && !p.cold) warmed = true;
      }
      check(warmed, fuel + " camp failed to warm the traveller");
    }
  });

  test("meadow: matchrush moved beside a paid stack stops the final strike", function () {
    var h = garden(), g = h.g, w = h.game, p = visitor(h, 100);
    p.cold = 84; p.kindling = 3; g.seasonStart = g.tick - w.SEASON_TICKS;
    for (var t = 0; t < 90 && p.kindling; t++) h.step(1);
    check(count(h, "KINDLING") === 3 && p.task?.kind === "camp", "no paid stack");
    var x = p.task.x + 7, root = at(h, x);
    h.place(x, 110, "MATCHRUSH"); g.aux[root] = w.meadowGrow(g, root, w.RUSH_DRY);
    h.step(41);
    check(!p.kindling && count(h, "KINDLING") === 3 && !count(h, "EMBER"), "lit or refunded a stack within reach of the rushes");
  });

  test("meadow: wild plants appear in a new valley, old scenarios and old brush names survive", function () {
    var h = H.open({ seed: 3, gw: 1088 }), w = h.game, g = h.g;
    check(w.SEED_MEADOW.every(v => g.m.includes(v)), "the wide valley lacks some wild plants");
    check(g.m.every((v, j) => !w.meadowPlant(v) || (!g.bmark[j] && w.meadowRoot(g, j) >= 0)), "wild plants started on a house or detached");
    h.step(60);
    check(h.scenario().version >= 14 && H.open().replay(h.scenario()).matches, "the new valley did not replay");
    var old = H.open({ seed: 3, gw: 1088, meadows: false });
    var sim = require("./sim").load(3, { gw: 1088, meadows: false });
    for (var world of [old.game, sim])
      check(!world.MEADOWS && !world.RESCUES && !world.MINERAL_SUPPLY, "a pre-meadow valley gained newer rules");
    old.select("ERASE"); old.step(60);
    var sc = old.scenario(); sc.picks = sc.picks.filter(n => !w.meadowPlant(h.mat[n]));
    check(sc.version === 13 && h.replay(sc).matches && !h.g.m.some(v => w.meadowPlant(v)), "an old valley gained a meadow");
    var doc = old.saveDoc({ keyframes: 0 }); doc.version = 3; doc.ui.picks = sc.picks;
    h.load(doc);
    check(h.pick[h.g.sel].name === "ERASE" && !h.g.m.some(v => w.meadowPlant(v)), "loading a pre-meadow save changed the village or selection");
  });
};
