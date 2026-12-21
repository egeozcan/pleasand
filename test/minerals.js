"use strict";

module.exports = function (test, check, sim) {
  /* A real shaft and furnace, with neither another mine plot nor a cart to
     bail them out. Leave all the work on the lift to the village. */
  function depleted(width, seed = 1, hardy = false) {
    var w = sim.load(seed, { gw: width }), g = w.g, p = g.peasants[0];
    for (var id of ["farm", "dig", "mine", "masonry", "smelt", "lift"]) g.know[id] = "TEST";
    g.found.ore = 36; g.found.coal = 45; g.iron = 20;
    check(w.mPlanMine(g, p), "no mine plot");
    var m = sim.build(w, g.sites.find(s => s.kind === "mine"));
    m.sunk = true; m.out = { 1: true, "-1": true }; m.lv = 1;
    check(w.mWorkedOut(m) && w.mPlanFurnace(g, p), "no furnace by the old mine");
    var f = sim.build(w, g.sites.find(s => s.kind === "furnace"));
    f.stock = {};
    check(w.mPlanLift(g, p), "no lift plan");
    var lift = g.sites.find(s => s.kind === "lift");
    for (var q of g.peasants) Object.assign(q, { ore: 0, coal: 0, iron: 0, task: null, mineCD: 1e9 });
    /* (the lift's iron comes from one run of ore finds, as it fell before the winter rules: a furrow sown again after a
       shower, or a sheaf put by, and the village goes another way. hardy.ts. hardy: with them, for the test that wants it) */
    w.eval("TRADER_VISITS = false" + (hardy ? "" : "; HARDY = false"));
    return { w, g, p, m, f, lift };
  }

  function buildLift(width, seed, hardy, historical = false) {
    var { w, g, m, f, lift } = depleted(width, seed, hardy), down = 0, up = 0;
    if (historical) w.eval("SEASONAL_PLANTS = false");
    // The same mine now takes a full summer. Keep the original deadline
    // under the rules that produced that run, too.
    var limit = hardy && !historical ? w.SEASON_TICKS : 12000;
    check(w.bNeed(g, lift, "iron") > 4 && !w.bShare(g, lift), "the lift was already paid for");
    for (var i = 0; i < limit && !lift.done; i++) {
      sim.step(w, 1);
      var crew = g.peasants.filter(q => q.task?.kind === "auger");
      check(crew.length <= 1, "two people on one auger");
      var q = crew[0];
      if (q?.task.act === 1) {
        check(g.tick >= w.M_SHORT && Math.floor(q.y) === m.B && Math.abs(Math.floor(q.x) - m.col) <= 1, "worked away from the floor");
        down++;
      }
      var carrier = g.peasants.find(q => q.climb && q.task?.kind === "smelt" && q.coreCoal > 0 && q.y < m.B - 10);
      if (carrier && !up) {
        check(w.pMood(g, carrier).includes("iron ore and 3 coal"), "no haul shown on the climb");
        w.drawWorld(g, true);
        up++;
      }
    }
    check(down >= 2 && up && g.iron >= 25 && lift.done, "stalled lift " + JSON.stringify({ down, up, iron: g.iron, stock: f.stock, upTo: w.bShare(g, lift) }));
    check(w.pCell(g, m.col, m.B) === w.MAT.LADDER && w.ROCK[w.pCell(g, m.col, m.B + 1)], "lost the foot of the shaft");
    check(g.found.ore - 36 >= 5 && g.found.coal - 45 >= 5 && !g.rip && !g.trader, "missing finds, dead miner or outside help");
    console.log("width " + width + ", lift up at " + g.tick + " with " + (g.iron - 20) + " new bars");
  }
  test("minerals: a worked-out mine supplies a lift from empty pockets and an empty furnace", () => buildLift(272));
  /* (and under the winter rules too: the same work, another valley's ore. seed 1's finds, as recorded, go another way with
     them; seeds 2, 5, 6 and 7 stall with or without them, so it is the valley, not the rules) */
  test("minerals: a worked-out mine supplies a lift under the winter rules too", () => buildLift(272, 3, true, true));
  test("minerals: the same mine with seasonal foliage supplies a lift before winter", () => buildLift(272, 3, true));
  test.clearSkies("minerals: the lift gets its iron in a wide valley when the shaft stays dry", () => buildLift(1088));

  test.clearSkies("minerals: after quarrying, the auger goes down to the new foot of the ladder", function () {
    var { w, g, p, m, lift } = depleted();
    m.out = {}; m.lv = 0;
    check(w.mPlanTunnel(g, p), "no lower gallery");
    sim.build(w, g.sites.find(s => s.kind === "tunnel"));
    var plot = w.wQuarryPlot(g, m.col, p);
    check(plot?.shaft === m.col, "no bench by the shaft");
    var bench = sim.build(w, w.wPlanQuarry(g, p, plot));
    w.wBenched(g, bench);
    m.out = { 1: true, "-1": true }; m.lv = 1; p.task = null;
    var floor = w.wFloorAt(g, m.col, m.B), down = 0;
    check(floor > m.B, "the quarry did not lower the floor");
    for (var i = 0; i < 12000 && !lift.done; i++) {
      sim.step(w, 1);
      if (g.peasants.some(q => q.task?.kind === "auger" && q.task.act === 1 && Math.floor(q.y) === floor)) down++;
    }
    check(down >= 2 && g.iron >= 25 && lift.done, "the extended ladder went unused");
  });

  test.clearSkies("minerals: delivery attempts from beyond a wall cannot keep restarting the wait for an active mine", function () {
    var { w, g, m, lift } = depleted();
    m.out = {};
    for (var y = 0; y < g.gh; y++) w.sandSet(g, y * g.gw + 93, w.MAT.INERT);
    var far = g.peasants.filter(q => q.x > 93), tried = false;
    for (var q of far) q.ore = q.coal = 3;
    for (var i = 0; i < 18000 && !lift.done; i++) {
      sim.step(w, 1);
      if (far.some(q => q.task?.kind === "smelt")) tried = true;
    }
    check(tried && far.every(q => q.ore === 3 && q.coal === 3), "the far side did not try or got through");
    check(g.iron >= 25 && lift.done, "failed deliveries kept the auger waiting");
  });

  test.clearSkies("minerals: iron beyond the builders' range cannot block a nearby lift in a wide valley", function () {
    var { w, g, lift } = depleted(1088);
    for (var y = 0; y < g.gh; y++) w.sandSet(g, y * g.gw + 600, w.MAT.INERT);
    g.iron = 80;
    for (var q of g.peasants) if (q.x > 600 && q.id !== lift.owner) q.iron = 10;
    check(w.mIronToHand(g) > w.I_POST_IRON, "no distant reserve");
    for (var i = 0; i < 16000 && !lift.done; i++) sim.step(w, 1);
    check(lift.done && g.iron >= 85 && g.iron <= 86, "did not cover just the local shortfall");
  });

  function ready() {
    var v = depleted(), { g, w, p, m, f } = v;
    Object.assign(p, { x: m.col + 0.5, y: m.B, hunger: 0, cold: 0, idle: 0 });
    g.tick = 60; w.mStep(g); g.tick += w.M_SHORT;
    check(f.shortSince === 60, "the shortage went unnoticed");
    return v;
  }
  test("minerals: discoveries, an ordinary gallery, the pile, incoming deliveries and iron to spare come first", function () {
    var { w, g, p, m, f, lift } = ready(), q = g.peasants[1];
    delete g.know.smelt; w.mStep(g);
    check(!w.mPick(g, p, false) || p.task?.kind !== "auger", "bypassed smelting discovery");
    p.task = null; g.know.smelt = "TEST"; w.mStep(g);
    check(!w.mGoAuger(g, p), "didn't wait for the ordinary miners");
    g.tick += w.M_SHORT; m.out = {};
    check(!w.mGoAuger(g, p), "sent a driller into a new mine too soon");
    g.tick += 2 * w.M_SHORT;
    check(w.mGoAuger(g, p), "a stalled gallery blocked recovery forever");
    p.task = null; g.tick += 600;
    q.ore = q.coal = 3; q.task = { kind: "smelt", site: f.id };
    check(!w.mGoAuger(g, p), "ignored a delivery");
    q.task = null; q.ore = q.coal = 0; f.stock = { ore: 12, coal: 12 };
    check(!w.mGoAuger(g, p), "ignored the pile");
    f.stock = {}; p.iron = w.I_POST_IRON;
    check(!w.mGoAuger(g, p), "already enough iron");
    for (var y = 0; y < g.gh; y++) w.sandSet(g, y * g.gw + 93, w.MAT.INERT);
    p.iron = 0; q.iron = w.I_POST_IRON;
    w.bFail(g, q, lift, 1500, "walk");
    check(w.mCoreOrder(g, f).ore && w.tradeNeeds(g, p).ore, "counted bars nobody could bring to the lift");
    lift.unreached = 0;
    check(!w.mCoreOrder(g, f).ore, "kept discounting bars after work resumed");
    q.iron = 0; p.ore = p.coal = 12;
    check(!w.mGoAuger(g, p), "took full pockets down");
    p.ore = p.coal = 0; p.hunger = w.P_HUNGRY + 1;
    check(!w.mGoAuger(g, p), "sent a hungry miner");
    p.hunger = 0;
    check(w.mGoAuger(g, p), "didn't start when short");
    g.tick += 240;
    check(!w.mGoAuger(g, g.peasants[6]), "sent a second miner");
    p.task.act = w.M_AUGER - 1; f.stock = { ore: 1, coal: 1 };
    w.mTask(g, p, p.task);
    check(!p.task && !p.ore && !p.coal && g.found.ore === 36, "paid after another delivery solved the shortage");
  });

  test("minerals: the miner keeps the only auger while stepping back from hot work", function () {
    var { w, g, p, m } = ready(), q = g.peasants[1];
    check(w.mGoAuger(g, p), "no miner");
    var task = p.task;
    p.x = q.x; p.y = q.y;
    var x = Math.floor(p.x), y = Math.floor(p.y), j = y * g.gw + x;
    w.bNew(g, "foundry", p, [], [x, y, x + 5, y + 5], { wonder: true });
    g.T[j] = 900; w.wHeatGuard(g, p);
    check(p.task?.kind === "wcool" && p.task.was === task, "did not step back");
    g.tick += 240;
    q.x = m.col + 0.5; q.y = m.B;
    check(!w.mGoAuger(g, q), "sent somebody for a second auger");
    g.T[j] = 20; w.wTask(g, p, p.task);
    check(p.task === task, "did not resume the same trip");
    p.task = null;
    check(w.mGoAuger(g, q), "the auger was not free after the trip ended");
  });

  test("minerals: a hot, flooded, abandoned or cut-off shaft is left alone and an open one retried", function () {
    var { w, g, p, m, f } = ready(), j = m.B * g.gw + m.col;
    m.flood = 2;
    check(!w.mGoAuger(g, p), "used an abandoned shaft");
    g.tick += 600; m.flood = 0; g.T[j + g.gw] = 900;
    check(!w.mGoAuger(g, p), "used hot rock");
    g.tick += 600; g.T[j + g.gw] = 20;
    for (var n = 1; n <= 6; n++) w.sandSet(g, j - n * g.gw, w.MAT.WATER);
    check(!w.mGoAuger(g, p), "used a flooded shaft");
    g.tick += 600;
    for (n = 1; n <= 6; n++) w.sandSet(g, j - n * g.gw, w.MAT.LADDER);
    for (var dx = -1; dx <= 1; dx++) w.sandSet(g, j + dx - 11 * g.gw, w.MAT.STONE);
    check(!w.mGoAuger(g, p), "no way back with the ore");
    for (dx = -1; dx <= 1; dx++) w.sandSet(g, j + dx - 11 * g.gw, w.MAT.LADDER);
    g.tick += 2 * w.M_SHORT;
    check(w.mGoAuger(g, p), "didn't retry after a clear route");
    p.task.act = w.M_AUGER - 1; f.repair = true;
    w.mTask(g, p, p.task);
    check(!p.task && !p.ore && !p.coal, "credited a broken furnace");
  });

  function alarm(w, g, p, m) {
    g.know.bucket = "TEST"; p.pail = 1;
    var house = w.bNew(g, "house", null, [], [m.col + 9, m.B - 9, m.col + 15, m.B], { done: true });
    w.sandSet(g, (m.B - 5) * g.gw + house.x0, w.MAT.EMBER);
    g.tick += 20 - g.tick % 20; w.ideasStep(g);
    check(p.task?.kind === "bucket", "ignored the fire alarm");
  }

  test("minerals: save either side of the final stroke, get one core, see it and deliver it after an alarm", function () {
    var { w, g, p, m, f } = ready();
    check(w.mGoAuger(g, p) && w.pMood(g, p).includes("auger"), "no trip announced");
    for (var n = 1; n < w.M_AUGER; n++) { g.tick++; w.pTask(g, p); }
    check(p.task.act === w.M_AUGER - 1 && !p.coal && !p.ore && w.pMood(g, p).includes("99%"), "paid early or progress unclear");
    check(p.pose.startsWith("auger") && w.P_BODY[p.pose] && g.fx.pick, "no visible work");
    var before = w.saveDocument(g);
    alarm(w, g, p, m);
    check(!p.ore && !p.coal && g.found.ore === 36, "interrupted work produced a core");
    w.saveLoad(g, before); p = g.peasants[0];
    w.pTask(g, p);
    check(p.task.kind === "smelt" && p.ore === 3 && p.coal === 3 && g.found.ore === 39 && g.found.coal === 48, "missed the last turn");
    check(w.pMood(g, p).includes("3 iron ore and 3 coal") && g.feed.some(l => l.key === "auger" && l.pid === p.id && l.text.includes("3 coal")), "unclear haul");
    var after = w.saveDocument(g);
    w.iChipIn(g, "coal", 2);
    check(w.pMood(g, p).includes("3 iron ore and 1 coal"), "still reporting fuel someone else has used");
    for (var flag of ["handH", "handD", "handX"]) {
      w.saveLoad(g, after); p = g.peasants[0]; f = w.bSite(g, f.id);
      f[flag] = 1; p.x = f.sx + 0.5; p.y = f.sy; w.pTask(g, p);
      check(!p.task && p.ore === 3 && p.coal === 3 && !f.stock.ore, "delivered to an unavailable furnace " + flag);
    }
    w.saveLoad(g, after); p = g.peasants[0]; f = w.bSite(g, f.id);
    check(p.task.kind === "smelt" && p.coreCoal === 3 && !f.stock.ore, "load duplicated the delivery");
    alarm(w, g, p, m);
    check(p.ore === 3 && p.coal === 3, "lost the haul to the alarm");
    p.task = null;
    check(w.mGoSmelt(g, p), "no return trip after the interruption");
    p.x = f.sx + 0.5; p.y = f.sy;
    for (n = 0; n < w.M_SMELT; n++) w.pTask(g, p);
    check(!p.ore && !p.coal && f.stock.ore === 2 && f.stock.coal === 2 && p.iron === 1 && g.found.ore === 39, "one core did not balance");
  });

  test("minerals: coal for the furnace survives an alarm or a full crew, even with a partial load", function () {
    for (var busy of [false, true]) {
      var { w, g, p, m, f } = ready();
      g.wAny = true; g.kiln = [{ r: "firebrick", n: 4 }];
      f.stock = { ore: 3, coal: 2 };
      check(w.mGoAuger(g, p), "no trip for coal");
      if (busy) for (var q of g.peasants.slice(1, 3)) q.task = { kind: "smelt", site: f.id };
      p.task.act = w.M_AUGER - 1;
      w.pTask(g, p);
      check(p.coal === 3 && !p.ore, "wrong load at the foot of the shaft");
      if (busy) {
        check(!p.task, "joined a full furnace crew");
        w.iChipIn(g, "coal", 2);
      } else alarm(w, g, p, m);
      w.saveLoad(g, w.saveDocument(g)); p = g.peasants[0]; f = w.bSite(g, f.id);
      for (var worker of g.peasants) worker.task = null;
      check(w.mGoSmelt(g, p), "mistook undelivered coal for personal fuel");
      var load = busy ? 1 : 3;
      check(w.mFurnaceSupply(g, f, false).coal === 2 + load, "miscounted coal on the way");
      p.x = f.sx + 0.5; p.y = f.sy; w.pTask(g, p);
      check(!p.coal && f.stock.coal === 2 + load, "lost or duplicated coal");
      p.task = null; p.coal = 1;
      check(!w.mCoalLoad(f, p), "the next personal lump was still owed to the furnace");
    }
  });

  test("minerals: deliver coal above the kiln reserve, keep personal fuel and stop at one foundry charge", function () {
    var { w, g, p, f } = ready();
    g.wAny = true; g.kiln = [{ r: "firebrick", n: 4 }];
    f.stock = { ore: 3, coal: 2 }; p.coal = 2;
    check(w.mGoAuger(g, p) && p.task.ore === 0 && p.task.coal === 3, "reserved coal hid a shortage");
    p.task.act = w.M_AUGER - 1;
    w.pTask(g, p);
    check(p.coal === 5 && !p.ore, "the core wasn't just coal");
    p.climb = {};
    check(w.pMood(g, p).includes("with 3 coal"), "the ladder counted personal fuel in the delivery");
    p.climb = null;
    check(w.pMood(g, p).includes("taking 3 coal"), "the walk counted personal fuel in the delivery");
    p.x = f.sx + 0.5; p.y = f.sy;
    for (var n = 0; n < w.M_SMELT * 3; n++) w.pTask(g, p);
    check(p.coal === 2 && p.iron === 3 && f.stock.coal === 2, "burnt the reserve or kept back the delivery");
    p.task = null; p.coal = 0; p.iron = 12;
    var foundry = w.bNew(g, "foundry", p, [], [60, 144, 80, 154], { wonder: true, done: true, cells: [], coalWait: true });
    f.stock.coal += w.hCastCoal(foundry) - 1;
    var order = w.mCoreOrder(g, f);
    check(w.hSmeltHold(g) > 1e6 && !order.ore && order.coal === 1, "treated the whole-pile hold as a quantity");
    f.stock.coal++;
    check(!w.mCoreOrder(g, f).coal, "kept boring for a paid-up cast");
    p.iron = w.I_POST_IRON;
    check(!w.mCoreOrder(g, f).ore && !w.tradeNeeds(g, p).ore, "ignored the reserve");
    w.wBackoff(g, p, foundry.id);
    check(!w.mCoreOrder(g, f).ore && !w.tradeNeeds(g, p).ore, "discounted bars right by the furnace");
    for (var y = 0; y < g.gh; y++) w.sandSet(g, y * g.gw + 93, w.MAT.INERT);
    var q = g.peasants[1];
    p.iron = 0; q.iron = w.I_POST_IRON;
    w.wBackoff(g, q, foundry.id);
    check(w.mCoreOrder(g, f).ore && w.tradeNeeds(g, p).ore, "counted bars stranded away from the foundry");
  });
};
