"use strict";

module.exports = function (test, check, sim) {
  function village(width) {
    var w = sim.load(7, { gw: width || 272 }), g = w.g;
    w.sandClear(g);
    g.peasants.length = 1; g.ducks.length = 0;
    for (var x = 0; x < g.gw; x++) w.sandSet(g, 65 * g.gw + x, w.MAT.INERT);
    Object.assign(g.peasants[0], { x: 82.5, y: 64, task: null, hunger: 0, logs: 2, home: 0, idle: 0 });
    g.tick = w.TRADER_FIRST;
    w.traderStep(g);
    check(g.trader && g.trader.x <= 1, "the visit did not start at the near edge");
    return w;
  }
  function advance(w, ticks) {
    for (var i = 0; i < ticks; i++) { w.g.tick++; w.traderStep(w.g); }
  }
  function shop(w) {
    while (w.g.trader.phase === "arriving") advance(w, 1);
    check(w.g.trader.phase === "open", "the cart never stopped");
    return w.g.trader;
  }
  function wall(w, x, material) {
    for (var y = 36; y < 65; y++) w.sandSet(w.g, y * w.g.gw + x, material);
  }
  function exchange(w, t, p) {
    p.x = t.x + 1; p.y = t.y;
    check(w.traderShop(w.g, p), "did not choose the available offer");
    for (var i = 0; i < 24; i++) w.traderTask(w.g, p, p.task);
  }

  test("traders: a peasant walks to the cart, barters a log, then eats the ration", function () {
    var w = village(), g = w.g, p = g.peasants[0], t = shop(w), initial = t.stock.fish;
    p.x = t.x + 36; p.task = null;
    check(w.traderShop(g, p), "no errand for a provision");
    var walking = false;
    for (var k = 0; k < 900 && !p.fish; k++) {
      w.gameTick(g);
      walking ||= p.task?.kind === "trade" && p.x < t.x + 33;
      if (Math.abs(t.x - p.x) > 5.9) check(p.logs === 2, "paid before reaching the cart");
    }
    check(walking && p.fish === 1 && p.logs === 1 && t.takings.logs === 1 && t.stock.fish === initial - 1, "handoff missing");
    check(g.feed.some(f => f.text.includes(p.name + " traded 1 log for 1 salt fish")), "no receipt");
    p.hunger = w.P_HUNGRY + 500;
    check(w.lSnack(g, p) && !p.fish && p.hunger < w.P_HUNGRY, "the bought fish wasn't food");
    check(!w.traderShop(g, p), "the same customer immediately emptied the cart");
  });

  test("traders: gold buys four bundles, stone buys one for eight, only full bundles change hands", function () {
    var w = village(), g = w.g, t = shop(w), p = g.peasants[0];
    Object.assign(p, { gold: 1.1, logs: 0, stone: 16, boards: 0 });
    t.stock.boards = 8; exchange(w, t, p);
    check(p.boards === 8 && Math.abs(p.gold - 0.1) < 1e-8 && t.takings.gold === 1 && t.stock.boards === 0 && p.stone === 16, "gold price or change wrong");
    p.hunger = w.P_HUNGRY + 10; p.tradedWith = null; t.stock.fish = 2;
    exchange(w, t, p);
    check(p.stone === 8 && p.fish === 1 && t.takings.stone === 8 && t.stock.fish === 1, "stone price or conservation wrong");
    p.gold = 1; p.fish = 2; p.tradedWith = null;
    exchange(w, t, p);
    check(p.fish === 3 && p.gold === 0.75 && t.stock.fish === 0, "paid too much for the last fish");
    p.tradedWith = null; p.gold = 0; p.stone = 7; p.rubble = 1; p.boards = 3;
    check(!w.traderOffer(g, t, p), "accepted short change");
    p.stone = 24;
    check(!w.tradePayment(p, "fish"), "spent stone entrusted to the hauler");
    p.logs = 1; p.hlWood = 1;
    check(!w.tradePayment(p, "fish"), "spent site timber");
    p.hlWood = 0; p.rubble = 0; p.stone = 0; p.boards = 4;
    check(!w.tradePayment(p, "boards"), "traded lumber for lumber");
    p.logs = 0; p.boards = 0; p.salt = 4;
    check(w.tradePayment(p, "coal") === "salt", "salt couldn't buy fuel");
  });

  test("traders: a shopper puts the bargain aside and takes a bucket to a burning building", function () {
    var w = village(), g = w.g, p = g.peasants[0], t = shop(w);
    p.x = t.x + 30; p.task = null;
    check(w.traderShop(g, p), "did not set off to shop");
    var s = w.bNew(g, "house", null, [], [t.x - 25, 55, t.x - 15, 65], { done: true });
    g.know.bucket = "TEST"; p.pail = 1;
    w.sandSet(g, 58 * g.gw + s.x0, w.MAT.EMBER);
    g.tick += 20 - g.tick % 20; w.ideasStep(g);
    check(p.task?.kind === "bucket" && p.task.site === s.id && p.logs === 2, "kept shopping during the fire alarm");
  });

  test("traders: the road under a shelf at either entrance gets the cart closer to its customer", function () {
    var w = village(), g = w.g;
    for (var x = 0; x < 20; x++) {
      w.sandSet(g, 35 * g.gw + x, w.MAT.PLANK);
      w.sandSet(g, 35 * g.gw + g.gw - 1 - x, w.MAT.PLANK);
    }
    var t = w.traderArrival(g);
    check(t && t.y === 64 && Math.abs(t.stop - g.peasants[0].x) < 9, "parked on a rooftop far from the village");
  });

  test("traders: a wall, an interrupted meeting or another customer taking the last fish keeps the purse intact", function () {
    var w = village(), g = w.g, p = g.peasants[0], t = shop(w);
    p.x = t.x + 5; p.y = t.y;
    check(w.traderShop(g, p), "no offer");
    wall(w, t.x + 4, w.MAT.INERT);
    for (var n = 0; n < 30 && p.task; n++) w.traderTask(g, p, p.task);
    check(p.logs === 2 && !p.fish && !t.takings.logs, "traded through a wall");
    wall(w, t.x + 4, w.MAT.EMPTY);
    p.x = t.x + 1; p.task = null;
    check(w.traderShop(g, p), "meeting could not resume");
    for (n = 0; n < 23; n++) w.traderTask(g, p, p.task);
    t.stock.fish = 0;
    w.traderTask(g, p, p.task);
    check(!p.task && p.logs === 2 && !t.takings.logs, "overbooked the last fish");
    t.stock.fish = 1; w.traderShop(g, p); w.traderLeave(t); w.traderTask(g, p, p.task);
    check(!p.task && t.stock.fish === 1 && p.logs === 2, "visit closed in the middle of a sale");
  });

  test("traders: wheels stop at a pond, cross its bridge and leave by the other edge when the road home closes", function () {
    var w = village(1088), g = w.g, t = g.trader;
    for (var x = 28; x < 42; x++) {
      w.sandSet(g, 65 * g.gw + x, w.MAT.WATER);
      for (var y = 66; y < 73; y++) w.sandSet(g, y * g.gw + x, w.MAT.WATER);
      w.sandSet(g, 73 * g.gw + x, w.MAT.INERT);
    }
    var y = t.y;
    check(!w.traderCanExit(g, t, 1), "drove into deep water");
    for (x = 28; x < 42; x++) w.sandSet(g, 64 * g.gw + x, w.MAT.PLANK);
    check(w.traderCanExit(g, t, 1) && w.cartRoad(g, 35, y) === 63, "could not use a bridge");
    t = shop(w); check(t.x > 45, "cart never crossed the bridge");
    wall(w, 20, w.MAT.INERT);
    w.traderLeave(t); advance(w, 3600);
    check(!g.trader && g.feed.some(f => f.text.includes("rolled out") && f.x === g.gw - 1), "missed the open exit");
    check(g.traderDue > g.tick, "returned without a breather");
    g.tick = g.traderDue; w.traderStep(g); check(g.trader && g.trader.id !== t.id, "no return visit");
  });

  test("traders: two blocked roads wait fifteen seconds, progress buys a fresh wait, and a reopened road gets used", function () {
    var w = village(), g = w.g, t = shop(w), x = t.x;
    wall(w, x - 5, w.MAT.INERT); wall(w, x + 7, w.MAT.INERT);
    w.traderLeave(t);
    advance(w, 300);
    check(g.trader && t.blockedAt >= 0, "forgot the stranded cart");
    wall(w, x - 5, w.MAT.EMPTY); advance(w, 24);
    check(t.x < x - 5 && t.blockedAt < 0, "did not resume on a repaired road");
    wall(w, t.x - 6, w.MAT.INERT);
    while (t.blockedAt < 0) advance(w, 1);
    advance(w, w.TRADER_STRANDED - 1);
    check(g.trader === t, "vanished early");
    advance(w, 1);
    check(!g.trader && g.feed.some(f => f.text.includes("road stayed blocked")), "cart stayed trapped forever");
  });

  test("traders: a road reopened on the final tick of the grace period still saves the cart", function () {
    var w = village(), g = w.g, t = shop(w), right = t.x + 7;
    wall(w, t.x - 5, w.MAT.INERT); wall(w, right, w.MAT.INERT);
    w.traderLeave(t);
    while (t.blockedAt < 0) advance(w, 1);
    advance(w, w.TRADER_STRANDED - 1);
    check((g.tick + 1) % 60 !== 0, "test landed on the ordinary road check");
    wall(w, right, w.MAT.EMPTY); advance(w, 1);
    check(g.trader === t && t.dir === 1, "disappeared with a clear road");
  });

  test("traders: visitors survive hazards and do not enter the census, death book or destructive cursor actions", function () {
    var w = village(), g = w.g, t = shop(w), c = { k: "t", id: t.id };
    g.peasants = []; g.ducks = []; var rip = g.rip;
    check(w.curHit(g, t.x, t.y - 5).k === "t" && w.curActs(g, c, t).every(a => a.what === "follow"), "cursor could not inspect the visitor safely");
    w.curDo(g, "cur:burn:t:" + t.id); w.curDo(g, "cur:smite:t:" + t.id);
    w.sandLightning(g, t.x); w.sandNuke(g, t.y * g.gw + t.x);
    w.sandSet(g, t.y * g.gw + t.x, w.MAT.LAVA); w.peasantsZapNear(g, t.x, t.y, 100);
    advance(w, 60);
    check(g.trader === t && g.rip === rip && g.peasants.length === 0, "visitor died or joined the census");
  });

  test("traders: a saved stall or blocked departure resumes, old saves get a first visit, clear and new reset it", function () {
    var w = village(), g = w.g, t = shop(w), p = g.peasants[0];
    exchange(w, t, p);
    var save = w.saveDocument(g), state = JSON.stringify(t);
    w.gameNew(g); check(!g.trader && g.traderDue === g.tick + w.TRADER_FIRST, "new kept a visitor");
    w.saveLoad(g, save);
    check(JSON.stringify(g.trader) === state && g.peasants[0].tradedWith === t.id, "lost a bargain on load");
    t = g.trader; wall(w, t.x - 6, w.MAT.INERT); wall(w, t.x + 6, w.MAT.INERT);
    w.traderLeave(t); advance(w, 300);
    save = w.saveDocument(g);
    advance(w, 650); check(!g.trader, "first departure missed");
    var due = g.traderDue;
    w.saveLoad(g, save); advance(w, 650);
    check(!g.trader && g.traderDue === due, "loaded cart got a different wait");
    delete save.state.trader; delete save.state.traderDue; delete save.state.traderLastSide;
    w.saveLoad(g, save); w.traderStep(g);
    check(!g.trader && g.traderDue === g.tick + w.TRADER_FIRST, "old save never scheduled a visit");
    w.sandClear(g); check(!g.trader && g.traderDue > g.tick, "clear kept the cart");
  });
};
