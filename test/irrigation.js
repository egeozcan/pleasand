"use strict";

module.exports = function (test, check, sim) {
  /* A six-stalk row, with the bank of a spring on either side. */
  function plot(east = false) {
    var w = sim.load(7), g = w.g, M = w.MAT;
    w.sandClear(g); g.peasants = []; g.ducks = []; g.know.bucket = "IVY";
    function set(x, y, mat) { w.sandPlace(g, y * g.gw + x, mat); }
    for (var x = 0; x < g.gw; x++) {
      for (var y = 80; y < 86; y++) set(x, y, M.SAND);
      set(x, 86, M.STONE);
    }
    function farm(x0) {
      var plan = [];
      for (var x = x0; x <= x0 + 10; x++) {
        plan.push(w.bE(g, x, 80, M.SOIL, 0));
        if ((x - x0) % 2 === 0) plan.push(w.bE(g, x, 79, M.CROP, 1));
      }
      return sim.build(w, w.bNew(g, "farm", null, plan, [x0, 74, x0 + 10, 80], { free: true }));
    }
    var bank = east ? 120 : 60;
    function spring(mat) {
      for (var d = 1; d <= 5; d++) for (var y = 80; y < 83; y++) set(bank + (east ? d : -d), y, mat);
    }
    spring(M.WATER);
    var s = farm(85), p = w.peasantSpawn(g, bank + 0.5, 79, true);
    return { w, g, M, s, p, set, farm, spring };
  }
  function dip(w, p) {
    check(w.iGoWater(w.g, p), "nobody went to water the wheat");
    for (var i = 0; i < 16; i++) w.iTaskBucket(w.g, p, p.task);
    check(p.pail, "empty bucket");
  }
  function count(g, mat) { return g.m.reduce((n, c) => n + (c === mat), 0); }

  test("irrigation: three drops serve six stalks from either end and the farmer crosses the wet row", function () {
    for (var east of [false, true]) {
      var { w, g, s, p, M } = plot(east);
      dip(w, p);
      var k = p.task;
      check(p.pail.length === 3 && count(g, M.WATER) === 12, "lifted more than the row needs");
      check(w.cellReadout(g, s.plan[0].i).includes("6 DRY · BUCKET COMING"), "no field status");
      var walked = false, first = null;
      for (var t = 0; t < 500 && p.task; t++) {
        sim.step(w, 1);
        if (k.poured && !first) first = k.pour.x;
        if (k.poured && w.pCell(g, Math.floor(p.x), Math.floor(p.y)) === M.WATER) walked = true;
      }
      check(first === (east ? 94 : 86) && walked && k.poured === 3 && !p.pail && !p.task, "failed to finish the row from " + first);
      check([86, 90, 94].every(x => w.pCell(g, x, 79) === M.WATER) && !w.irDry(g, s).length, "missed a root");
      check(g.feed.filter(f => f.text.includes("between the stalks")).length === 1, "wrong number of announcements");
    }
  });

  test("irrigation: a partly wet field gets a smaller dip, with each drop's shade and heat, and grows faster", function () {
    var { w, g, M, s, p, set } = plot();
    set(86, 79, M.WATER);
    check(w.irDry(g, s).length === 4, "one drink hid the other four");
    for (var j = 0; j < g.m.length; j++) if (g.m[j] === M.WATER) g.T[j] = 37;
    dip(w, p);
    check(p.pail.length === 2, "wrong dose");
    var drops = p.pail.slice();
    for (var x of [90, 94]) {
      var i = 79 * g.gw + x, drop = drops.shift(), q = w.heatQ(g, i);
      p.x = x - 2.5;
      for (var n = 0; n < 18; n++) w.iTaskBucket(g, p, p.task);
      check(g.m[i] === M.WATER && g.sh[i] === drop.sh && Math.abs(w.heatQ(g, i) - q - drop.q) < 0.001, "changed heat or shade");
    }
    check(count(g, M.WATER) === 16 && !p.pail, "created or lost a drop");
    var control = plot();
    for (var v of [{ w, g }, control]) v.w.cropGrow(v.g, 79 * g.gw + 95, 95, 79, 0.005);
    check(w.pCell(g, 95, 78) === M.CROP && control.w.pCell(control.g, 95, 78) === M.EMPTY, "wet roots made no difference");
  });

  test("irrigation: choose the driest row, respect bailers, frozen crops, crew and rest limits", function () {
    var { w, g, M, s, p, set, farm } = plot(), other = farm(125), last = farm(160);
    set(90, 79, M.WATER);
    var a = w.peasantSpawn(g, 60.5, 79, true), b = w.peasantSpawn(g, 60.5, 79, true);
    check(w.iGoWater(g, p) && p.task.field === other.id, "did not use dryness then distance");
    a.task = { kind: "bucket", src: { x: 15, y: 76 }, field: last.id };
    check(w.iGoWater(g, b) && b.task.field === s.id, "duplicated the bailer's work");
    a.task = null;
    check(!w.iGoWater(g, a), "took a third irrigator");
    p.task = null;
    for (var e of last.plan) if (e.v === M.CROP) g.T[e.i] = w.L_FROST - 1;
    check(!w.iGoWater(g, a), "sent a bucket to a resting, frozen or busy row");
    g.tick += w.IR_REST;
    check(w.iGoWater(g, a) && a.task.field === other.id, "never tried again");
  });

  test("irrigation: change banks when a spring freezes, avoid a sealed source and leave hot or salty water", function () {
    var { w, g, M, s, p, set, spring } = plot();
    check(w.iGoWater(g, p), "no trip");
    spring(M.ICE);
    set(68, 80, M.SALTWATER); set(69, 80, M.WATER); g.T[80 * g.gw + 69] = 75;
    for (var y = 0; y <= 80; y++) set(49, y, M.GLASS);
    set(47, 80, M.WATER); set(110, 80, M.WATER);
    w.iTaskBucket(g, p, p.task);
    check(p.task && p.task.w.x >= 107, "missed the reachable, safe spring");
    set(110, 80, M.EMPTY);
    w.iTaskBucket(g, p, p.task);
    check(!p.task && !p.pail && w.bReadout(g, s.plan[0].i).includes("NO WATER ROUTE"), "didn't end the failed trip");
    g.tick += w.IR_REST;
    check(!w.iGoWater(g, p), "saw usable water behind glass, in ice, hot or salty");
  });

  test("irrigation: neither the neighbouring dip cells nor the target can steal protected water", function () {
    var { w, g, M, p, set, spring } = plot();
    spring(M.STONE);
    for (var x = 45; x <= 57; x++) set(x, 80, M.EMPTY);
    var pond = w.bNew(g, "pond", null, [], [45, 80, 57, 83],
      { L: 80, S: Array(13).fill(83), px0: 45, done: true });
    set(57, 80, M.WATER); set(58, 80, M.WATER); set(59, 80, M.WATER); set(86, 79, M.WATER);
    check(w.iBarred(g, null).includes(pond), "need a fire reserve");
    dip(w, p);
    check(p.pail.length === 1 && w.pCell(g, 57, 80) === M.WATER && w.pCell(g, 58, 80) === M.WATER, "the edge of the scoop stole the reserve");
    p.task = null; p.pail = null; g.tick += w.IR_REST;
    check(!w.iGoWater(g, p), "stole the reserve or the field's own water");
  });

  test("irrigation: one accessible drop never draws water across a wall or out of a sealed pocket", function () {
    var { w, g, M, p, set, spring } = plot();
    spring(M.GLASS);
    for (var [x, y] of [[59, 80], [57, 80], [59, 82], [58, 81]]) set(x, y, M.WATER);
    dip(w, p);
    check(p.pail.length === 1 && count(g, M.WATER) === 3 && w.pCell(g, 59, 80) === M.EMPTY, "the dip went through glass");
  });

  test("irrigation: skip covered gaps and uprooted wheat, even after dispatch", function () {
    var { w, g, M, s, p, set } = plot();
    set(86, 71, M.GLASS);  /* exactly level with the raised bucket */
    dip(w, p);
    w.iTaskBucket(g, p, p.task);
    check(p.task.pour.x === 88, "the covered first gap hid the rest of the row");
    for (var x = 85; x <= 95; x += 2) set(x, 80, M.STONE);
    w.iTaskBucket(g, p, p.task);
    check(!p.task && !w.irDry(g, s).length && count(g, M.WATER) === 15, "watering uprooted stalks");
  });

  test("irrigation: don't commit a bucket to a return trip across a lake", function () {
    var { w, g, M, p, set } = plot();
    for (var y = 80; y <= 93; y++) for (var x = 60; x <= 83; x++)
      set(x, y, x === 60 || x === 83 || y === 93 ? M.STONE : M.WATER);
    check(!w.iGoWater(g, p), "promised to swim back with the water");
  });

  test("irrigation: a sealed spring doesn't keep a dry field from getting a drain", function () {
    var { w, g, M, p, spring, set } = plot();
    g.know.dig = "IVY"; p.boards = 16; spring(M.SAND);
    set(69, 79, M.GLASS); set(71, 79, M.GLASS); set(70, 78, M.GLASS);
    set(70, 80, M.WATER);
    check(!w.iGoWater(g, p) && w.tPlanFieldDrain(g, p), "a sealed drop counted as ready water");
  });

  test("irrigation: halfway down a row the same pours survive a save, or stop when rain gets there first", function () {
    var { w, g, M, p, set } = plot();
    dip(w, p);
    for (var i = 0; i < 250 && !p.task?.poured; i++) sim.step(w, 1);
    check(p.pail?.length === 2, "need a partly empty bucket");
    /* test/sim supplies its own dice. Include their state like a browser save. */
    var dice = w.eval("RNG = window.PLEASAND_RNG");
    var save = w.saveDocument(g, { rng: dice.state });
    sim.step(w, 130);
    var cells = g.m.slice();
    w.saveLoad(g, save);
    check(g.peasants[0].pail.length === 2 && g.peasants[0].task.poured === 1, "lost the delivery in progress");
    sim.step(w, 130);
    check(cells.every((m, j) => m === g.m[j]) && !g.peasants[0].pail, "resumed down a different row");
    w.saveLoad(g, save); p = g.peasants[0];
    set(90, 79, M.WATER); set(94, 79, M.WATER);
    var n = count(g, M.WATER);
    w.iTaskBucket(g, p, p.task);
    check(!p.task && !p.pail && count(g, M.WATER) === n + 2, "lost or duplicated the surplus");
  });

  test("irrigation: a blocked pour cannot cross glass, and somebody on fire gets the water first", function () {
    var { w, g, p, M, set } = plot();
    dip(w, p);
    p.x = 83.5;
    for (var i = 0; i < 17; i++) w.iTaskBucket(g, p, p.task);
    set(86, 75, M.GLASS);
    w.iTaskBucket(g, p, p.task);
    check(p.pail.length === 3 && w.pCell(g, 86, 79) === M.EMPTY && w.pCell(g, 86, 75) === M.GLASS, "poured through the obstruction");
    var neighbour = w.peasantSpawn(g, 84.5, 79, true);
    neighbour.fire = 50;
    w.iTaskBucket(g, p, p.task);
    check(!p.pail && !neighbour.fire && count(g, M.WATER) === 15 && !g.irrigated, "missed the rescue");
    w.iTaskBucket(g, p, p.task);
    check(!p.task, "went back for a second bucket");
  });

  test("irrigation: a fire alarm diverts the farmer with the same full bucket", function () {
    var { w, g, p, M, set } = plot();
    dip(w, p);
    var load = p.pail;
    var house = w.bNew(g, "house", null, [w.bE(g, 120, 79, M.WOOD, 0)], [116, 71, 125, 80], { done: true });
    set(120, 79, M.FIRE);
    g.tick = 20;
    w.ideasStep(g);
    check(p.task?.site === house.id && !p.task.field && p.pail === load, "abandoned a full bucket or ignored the fire");
  });

  test("irrigation: a crowded bed without a furrow still gets a real bucket thrown in an arc", function () {
    var { w, g, p, s, M, set } = plot();
    for (var x = 86; x < 95; x += 2) set(x, 79, M.CROP);
    dip(w, p);
    var k = p.task;
    check(k.cast, "no throw planned");
    p.x = 80.5;
    for (var i = 0; i < 14; i++) w.iTaskBucket(g, p, k);
    check(k.threw && g.np === w.I_LOAD && !p.pail, "water did not fly");
    w.iTaskBucket(g, p, k);
    check(!p.task && !w.iGoWater(g, p), "didn't rest after the throw");
  });

  test("irrigation: save the last drain slot and the boards for the houses", function () {
    var { w, g, p, spring, M } = plot();
    g.know.dig = "IVY"; spring(M.SAND);
    p.logs = 0; p.boards = 15;
    check(!w.tPlanFieldDrain(g, p), "planned without enough wood");
    g.tick += 1200; p.boards = 16;
    for (var x of [20, 200]) w.bNew(g, "rain drain", null, [], [x, 80, x + 4, 84], { done: true });
    check(!w.tPlanFieldDrain(g, p), "took the last slot");
    w.bRemove(g, g.sites.length - 1);
    check(w.tPlanFieldDrain(g, p), "left a dry field with no catchment");
    g.tick += 1200;
    check(!w.tPlanFieldDrain(g, p), "planned twice");
  });

  test("irrigation: a generated village saves a summer shower and carries it to its own wheat", function () {
    var w = sim.load(7), g = w.g, drain, paid = false, built = false, rained = false, job;
    g.know.bucket = g.know.dig = g.know.farm = "HELEN";
    for (var p of g.peasants) p.boards = 8;
    for (var tick = 0; tick < 5400; tick++) {
      sim.step(w, 1);
      rained ||= !!w.seasonShower(g);
      drain ||= g.sites.find(s => s.kind === "rain drain" && s.serves);
      if (!drain) continue;
      paid ||= drain.stock?.wood > 0;
      built ||= !rained && g.peasants.some(q => q.task?.kind === "build" && q.task.site === drain.id);
      if (job?.poured) break;
      for (var q of g.peasants) if (q.task?.rain && q.task.field === drain.serves && q.pail) job = q.task;
    }
    check(built && paid && rained && drain.done && drain.rainCaught, "missing the work, payment or catch");
    check(job?.poured && w.pCell(g, job.pour.x, job.pour.y) === w.MAT.WATER, "the rain never reached the furrow");
    check(!g.sites.some(s => s.kind === "pond" && s.serves === drain.serves), "competing pond for the same field");
  });
};
