"use strict";

module.exports = function (test, check, sim) {
  function clearing(width = 272) {
    var w = sim.load(7, { gw: width }), g = w.g;
    w.sandClear(g);
    g.tick = 2000; g.ducks = []; g.peasants.length = 2;
    for (var x = 0; x < g.gw; x++) w.sandSet(g, 65 * g.gw + x, w.MAT.INERT);
    var [p, q] = g.peasants;
    Object.assign(p, { x: 100.5, y: 64, dir: 1, hunger: 0, tired: 0, bored: 1000, logs: 6, planCD: 3000, exploreCD: 3000 });
    Object.assign(q, { x: 72.5, y: 64, hunger: 0, tired: 0, idle: 600 });
    return { w, g, p, q };
  }

  test("pastimes: a hot summer saves the wood for winter", function () {
    const { w, g, p } = clearing();
    g.tick += 2 * w.SEASON_TICKS;
    g.weatherSeed = 0;
    check(w.seasonWeather(g).air === 32 && !w.pGoCamp(g, p) && p.logs === 6 && !p.campRetry, "made a hot summer fire");
    g.weatherSeed = 4;
    check(w.seasonWeather(g).air === 16 && w.pGoCamp(g, p) && p.task.social, "no cool summer fire");
  });

  test("pastimes: walk to a clearing, save the stack, then light it and welcome a neighbour", function () {
    var { w, g, p, q } = clearing();
    /* No fire on turf. The builder must take a walk to bare ground. */
    for (var x = 90; x < 111; x++) w.sandSet(g, 65 * g.gw + x, w.MAT.TURF);
    w.pPickTask(g, p);
    var camp = p.task;
    check(camp?.kind === "camp" && camp.social && Math.abs(camp.x - 100) > 15 && camp.standX !== 100, "didn't find the clearing");
    for (var n = 0; n < 300 && camp.act < 20; n++) w.gameTick(g);
    check(camp.act === 20 && p.logs === 3 && Math.floor(p.x) === camp.standX, "didn't stack just three logs in person");
    var doc = w.saveDocument(g);
    w.saveLoad(g, doc);
    [p, q] = g.peasants;
    check(p.campRetry > g.tick && p.task?.social && p.task.act === 20, "forgot the paid stack");
    for (n = 0; n < 60 && !g.nextCamp; n++) w.gameTick(g);
    check(p.logs === 3 && g.nextCamp > g.tick && w.bHotNear(g, camp.x, camp.y, 2), "no fire or paid twice");
    check(g.feed.some(f => f.pid === p.id && f.text.includes("made a campfire")), "missing builder");
    for (n = 0; n < 400 && !q.task?.resting; n++) w.gameTick(g);
    check(q.task?.visitCamp && q.pose === "handsOut" && w.seasonFireAt(g, Math.floor(q.x), Math.floor(q.y), true) >= 0,
      "the guest never reached the flames");
    var due = g.nextCamp;
    w.saveLoad(g, w.saveDocument(g));
    [p, q] = g.peasants;
    check(g.nextCamp === due && q.task?.resting, "lost the gathering or its cooldown");
    q.x -= 7;
    w.gameTick(g);
    check(q.task?.visitCamp && !q.task.resting && w.pMood(g, q).includes("heading"), "a displaced guest was still warming up");
    q.hunger = w.P_HUNGRY + 1;
    w.gameTick(g);
    check(!q.task?.visitCamp, "a hungry guest stayed");
    p.logs = 6; p.campRetry = 0; p.x = 212;
    check(!w.pGoCamp(g, p), "another camp straight away");
    w.gameNew(g);
    check(!g.nextCamp, "a new village inherited a wait");
  });

  test("pastimes: neighbours take separate sides of the fire", function () {
    var { w, g, p, q } = clearing();
    q.x = 86.5;
    var far = { ...q, id: 100, x: 78.5 }, right = { ...q, id: 101, x: 124.5 };
    g.peasants.push(far, right);
    check(w.pGoCamp(g, p), "didn't find a spot");
    var x = p.task.x;
    for (var n = 0; n < 350 && !(q.task?.resting && right.task?.resting); n++) w.gameTick(g);
    check(q.task?.resting && right.task?.resting && q.x < x && right.x > x, "guests didn't take opposite sides");
    check(!far.task?.visitCamp, "a third neighbour piled on");
  });

  test("pastimes: cold, hunger, errands and working timber come before a social fire", function () {
    for (var opts of [{ logs: 3 }, { hlChop: 1 }, { coreCoal: 1 }, { hunger: 3000 }, { cold: 80 }, { tired: 30000 }]) {
      var { w, g, p } = clearing();
      Object.assign(p, opts);
      w.pPickTask(g, p);
      check(!p.task?.social, "took a break with " + JSON.stringify(opts));
    }
    var { w, g, p, q } = clearing();
    w.pPickTask(g, p);
    check(p.task?.kind === "camp", "no camp");
    q.logs = 6;
    check(!w.pGoCamp(g, q), "two builders");
    w.sandSet(g, 63 * g.gw + p.task.x + 3, w.MAT.WOOD);
    sim.step(w, 22);
    check(!p.task?.social && p.logs === 6 && !g.nextCamp, "ignored the new hazard or charged for a failed attempt");
    g.seasonStart = g.tick - w.SEASON_TICKS; p.campRetry = 0;
    check(!w.pGoCamp(g, p), "a summer break in winter");
  });

  test("pastimes: a guest leaves when the ground becomes dangerous", function () {
    var { w, g, p, q } = clearing();
    check(w.pGoCamp(g, p), "didn't find a spot");
    for (var n = 0; n < 350 && !q.task?.resting; n++) w.gameTick(g);
    check(q.task?.resting, "guest didn't arrive");
    var x = Math.floor(q.x);
    for (var i = -3; i <= 3; i++) w.sandSet(g, 64 * g.gw + x + i, Math.abs(i) < 3 ? w.MAT.ACID : w.MAT.INERT);
    w.gameTick(g);
    check(q.acid > 0 && !q.task?.visitCamp, "kept warming up in acid");
    sim.step(w, 120);
    check(!q.dead && Math.abs(q.x - x) > 2, "didn't escape the puddle");
  });

  test("pastimes: only a local shower puts off stacking a summer fire", function () {
    var { w, g, p } = clearing(1088);
    g.tick = 1800;
    var cloud = w.seasonShower(g);
    p.x = cloud.center + 0.5;
    check(w.pGoCamp(g, p), "no dry hearth");
    var camp = p.task;
    g.shower = { start: g.tick - cloud.age, lastDrop: g.tick, imports: 1 };
    check(!w.pCampGround(g, p, camp.x, camp.y, false, true), "chose ground under rain");
    camp.act = 19; w.pTask(g, p);
    check(!p.task && p.logs === 6 && !g.nextCamp, "spent logs after the cloud arrived");
    p.x = 100.5; p.campRetry = 0;
    check(w.pGoCamp(g, p), "rain across the valley stopped a dry camp");
  });

  test("pastimes: the builder walks past a fallen thatch roof", function () {
    var { w, g, p } = clearing();
    for (var x = 95; x <= 111; x++) w.sandSet(g, 65 * g.gw + x, w.MAT.THATCH);
    check(w.pGoCamp(g, p) && (p.task.x < 90 || p.task.x > 116), "chose a hearth on or beside thatch");
  });

  test("pastimes: nobody chops or tidies a paid stack, even while the builder steps back", function () {
    var { w, g, p } = clearing();
    check(w.pGoCamp(g, p), "didn't find a spot");
    var { x, y } = p.task, j = y * g.gw + x;
    sim.step(w, 20);
    check(p.logs === 3 && g.m[j] === w.MAT.WOOD && !w.tClumpSmall(g, j), "treated the stack as brush");
    w.bNew(g, "foundry", p, [], [90, 58, 98, 64], { done: true, wonder: true });
    g.T[64 * g.gw + 100] = 170; w.wHeatGuard(g, p);
    check(p.task?.kind === "wcool" && !w.pChoppable(g, x, y) && !w.tClumpSmall(g, j), "lost the stack while cooling");
    p.task = null;
    check(w.pChoppable(g, x, y) && w.tClumpSmall(g, j) === 3, "held an abandoned pile forever");
  });

  test("pastimes: miners can share spare coal until the smith needs it", function () {
    var { w, g, p } = clearing();
    Object.assign(p, { logs: 0, coal: 6 });
    g.know.smelt = "TEST";
    check(!w.pGoCamp(g, p), "promised the smith's coal to the neighbours");
    delete g.know.smelt;
    check(w.pGoCamp(g, p) && p.task.coal, "overlooked the spare coal");
    sim.step(w, 60);
    check(p.coal === 3 && g.nextCamp > g.tick, "didn't light a fire and keep half the load");
  });

  test("pastimes: one volunteer crafts a scarce charge before mining, only after the discovery", function () {
    var { w, g, p, q } = clearing();
    g.know.mine = "TEST";
    for (var v of [p, q]) Object.assign(v, { logs: 0, coal: 1, salt: 1, ash: 2 });
    check(!w.lMakePowder(g, p), "skipped the idea");
    g.know.powder = "TEST";
    w.pPickTask(g, p);
    check(p.task?.kind === "grind" && !w.lMakePowder(g, q), "didn't share the bowl");
    sim.step(w, w.L_GRIND - 1);
    check(!p.powder && p.coal === 1 && p.salt === 1 && p.ash === 2, "early payment");
    w.gameTick(g);
    check(p.powder === 1 && !p.coal && !p.salt && !p.ash && g.feed.some(f => f.key === "powder" && f.pid === p.id),
      "missing payment, charge or named maker");
    p.powder = 3;
    check(!w.lMakePowder(g, q), "already stocked");
    p.powder = 0; q.ash = 1;
    check(!w.lMakePowder(g, q), "invented missing supplies");
    q.ash = 2; q.coreCoal = 1;
    check(!w.lMakePowder(g, q), "spent a delivery");
    delete q.coreCoal; g.blaze = [{ site: 1 }];
    check(!w.lMakePowder(g, q), "ignored the fire alarm");
  });

  test("pastimes: finding enough loose powder during the job saves the supplies", function () {
    var { w, g, p } = clearing();
    g.know.mine = g.know.powder = "TEST";
    Object.assign(p, { coal: 1, salt: 1, ash: 2, powder: 2.5 });
    w.pPickTask(g, p);
    check(p.task?.kind === "grind", "didn't set to work");
    for (var x of [98, 99, 101, 102]) w.sandSet(g, 64 * g.gw + x, w.MAT.GUNPOWDER);
    sim.step(w, w.L_GRIND);
    check(p.powder >= 3 && p.powder <= w.L_POCKET.powder && p.coal === 1 && p.salt === 1 && p.ash === 2,
      "crafted after a pickup met the village's needs");
  });

  test("pastimes: a volunteer who steps back from the foundry keeps the job", function () {
    for (var kind of ["camp", "grind"]) {
      var { w, g, p, q } = clearing();
      q.x = 219.5;
      g.know.mine = g.know.powder = "TEST";
      for (var v of [p, q]) Object.assign(v, { logs: 6, coal: 1, salt: 1, ash: 2 });
      var start = kind === "camp" ? w.pGoCamp : w.lMakePowder;
      check(start(g, p), "no " + kind);
      var task = p.task, j = 64 * g.gw + 100;
      w.bNew(g, "foundry", p, [], [90, 58, 98, 64], { done: true, wonder: true });
      g.T[j] = 170; w.wHeatGuard(g, p);
      check(p.task?.kind === "wcool" && p.task.was === task, "didn't pause " + kind);
      check(!start(g, q), "another volunteer took the paused " + kind);
      g.tick += 120; g.T[j] = 20; w.wTask(g, p, p.task);
      check(p.task === task, "didn't resume " + kind);
      p.task = null;
      check(start(g, q), "didn't release " + kind);
    }
  });

  test("pastimes: a trip to the store leaves the volunteer's order together", function () {
    var { w, g, p, q } = clearing();
    g.know.mine = g.know.powder = g.know.smelt = "TEST";
    var f = w.bNew(g, "furnace", null, [], [110, 58, 117, 64], { done: true, G: 65, sx: 110, sy: 64,
      stock: { ash: 0, salt: 1, coal: 2 } });
    q.coal = 1;
    check(w.lGoStore(g, q) && q.task.what === "salt", "no ordinary supply trip");
    f.stock.ash = 2;
    check(w.lMakePowder(g, p) && p.task.want < 0, "no complete order");
    q.x = f.sx + 0.5;
    w.lTaskStore(g, q, q.task);
    check(!q.salt && f.stock.salt === 1, "an earlier trip took the last salt");
    q.lStoreT = 0;
    check(!w.lGoStore(g, q), "sent somebody else for part of the order");
    q.lStoreT = 0; f.stock.salt++;
    check(w.lGoStore(g, q), "the spare salt was unavailable");
    w.lTaskStore(g, q, q.task);
    check(q.salt === 1 && f.stock.salt === 1, "didn't leave exactly the reserved amount");
    p.x = f.sx + 0.5;
    w.lTaskStore(g, p, p.task);
    check(p.task?.kind === "grind" && !f.stock.salt && !f.stock.ash && f.stock.coal === 1, "lost the order on arrival");
  });

  test("pastimes: the smith's delivery keeps its fuel even if the volunteer arrives first", function () {
    for (var alreadyWalking of [false, true]) {
      var { w, g, p, q } = clearing();
      g.know.mine = g.know.powder = g.know.smelt = "TEST";
      var f = w.bNew(g, "furnace", null, [], [110, 58, 117, 64], { done: true, G: 65, sx: 110, sy: 64,
        mouth: 1, stock: { ash: 2, salt: 1, coal: 1 } });
      if (alreadyWalking) check(w.lMakePowder(g, p), "didn't start for the store");
      q.ore = 1;
      check(w.mGoSmelt(g, q), "no delivery");
      if (alreadyWalking) {
        p.x = f.sx + 0.5;
        w.lTaskStore(g, p, p.task);
        check(!p.task && f.stock.ash === 2 && f.stock.salt === 1 && f.stock.coal === 1, "spent the delivery's fuel");
      } else {
        check(!w.lMakePowder(g, p), "overlooked the incoming ore");
        q.task = { kind: "wcool", was: q.task };
        check(!w.lMakePowder(g, p), "overlooked a paused delivery");
        q.task = q.task.was;
      }
      q.x = f.sx + 0.5;
      w.mTaskSmelt(g, q, q.task);
      check(q.task?.act === 1 && f.stock.ore === 1 && f.stock.coal === 1, "smith couldn't start work");
    }
  });

  test("pastimes: a paused visit counts towards the store's two-person limit", function () {
    var { w, g, p, q } = clearing();
    g.know.mine = g.know.powder = g.know.smelt = "TEST";
    var f = w.bNew(g, "furnace", null, [], [110, 58, 117, 64], { done: true, G: 65, sx: 110, sy: 64,
      stock: { ash: 2, salt: 1, coal: 1 } });
    q.task = { kind: "store", site: f.id, put: true, what: "ash" };
    var paused = { ...q, id: 100, task: { kind: "wcool", was: { ...q.task } } };
    g.peasants.push(paused);
    check(!w.lMakePowder(g, p), "a third trip while someone stepped back");
    paused.task = null; p.lStoreT = 0;
    check(w.lMakePowder(g, p), "the opening went unused");
  });

  test("pastimes: a swimmer frees the camp and the store for a dry volunteer", function () {
    for (var kind of ["camp", "store"]) {
      var { w, g, p, q } = clearing();
      q.x = 210.5; q.logs = 6;
      g.know.mine = g.know.powder = g.know.smelt = "TEST";
      w.bNew(g, "furnace", null, [], [170, 58, 177, 64], { done: true, G: 65, sx: 170, sy: 64,
        stock: { ash: 2, salt: 1, coal: 2 } });
      var start = kind === "camp" ? w.pGoCamp : w.lMakePowder;
      check(start(g, p) && p.task.kind === kind && !start(g, q), "no reservation for " + kind);
      for (var y = 60; y <= 75; y++)
        for (var x = 94; x <= 106; x++) w.sandSet(g, y * g.gw + x, w.MAT.WATER);
      w.pStep(g, p);
      check(p.swimming && !p.task && start(g, q), "a swimmer still held the " + kind);
    }
  });

  test("pastimes: a hungry volunteer releases the order before reaching the store", function () {
    var { w, g, p, q } = clearing();
    g.know.mine = g.know.powder = g.know.smelt = "TEST";
    var f = w.bNew(g, "furnace", null, [], [170, 58, 177, 64], { done: true, G: 65, sx: 170, sy: 64,
      stock: { ash: 2, salt: 1, coal: 2 } });
    Object.assign(p, { hunger: w.P_HUNGRY - 1, fish: 1 });
    check(w.lMakePowder(g, p) && p.task?.want < 0, "didn't set out");
    sim.step(w, 3);
    check(p.task?.kind !== "store" && f.stock.salt === 1 && w.lMakePowder(g, q), "held an unwanted reservation");
  });

  test("pastimes: an interrupted store trip leaves the smith's stock intact", function () {
    var { w, g, p } = clearing();
    g.know.mine = g.know.powder = g.know.smelt = "TEST";
    var f = w.bNew(g, "furnace", null, [], [110, 58, 117, 64], { done: true, G: 65, sx: 110, sy: 64,
      stock: { ash: 2, salt: 1, coal: 1, ore: 1 } });
    check(!w.lMakePowder(g, p), "took the smith's last lump");
    f.stock.coal++;
    check(w.lMakePowder(g, p) && p.task?.kind === "store" && f.stock.coal === 2, "missed the trip or collected remotely");
    p.x = f.sx + 0.5;
    f.stock.salt = 0;
    w.lTaskStore(g, p, p.task);
    check(!p.task && !p.ash && !p.coal && f.stock.ash === 2 && f.stock.coal === 2, "took half an order");
  });
};
