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

  test("traders: a buyer crosses a puddle and gets hungry on the long walk to market", function () {
    var w = village(1088), g = w.g, p = g.peasants[0], t = shop(w), initial = t.stock.fish;
    p.x = t.x + 500;
    for (var x = p.x - 12; x <= p.x + 12; x++)
      for (var y = 63; y <= 64; y++) w.sandSet(g, y * g.gw + x, w.MAT.WATER);
    check(w.traderShop(g, p), "didn't leave enough time for a wide valley");
    var job = p.task, wet = false;
    for (var i = 0; i < 4000 && p.task === job; i++) {
      w.gameTick(g);
      if (p.wadeT && p.task === job) wet = true;
    }
    check(wet && p.hunger > w.P_HUNGRY && p.tradedWith === t.id, "lost the errand or didn't cross the water");
    check(p.logs === 1 && p.fish === 1 && t.takings.logs === 1 && t.stock.fish === initial - 1, "wrong receipt");
    w.traderLeave(t);
    while (g.trader) advance(w, 1);
    check(g.traderDue - g.tick === 3600, "missed the earlier return");
  });

  test("traders: struggling for breath ends a shopping trip", function () {
    var w = village(), g = w.g, p = g.peasants[0], t = shop(w);
    p.x = t.x + 30;
    check(w.traderShop(g, p), "no errand");
    p.breath = w.P_BREATH - 80;
    w.pWalk(g, p, 1);
    check(!p.task && p.logs === 2 && !t.takings.logs, "put a bargain before getting out of the water");
  });

  test("traders: a buyer who has to swim gives up the counter", function () {
    var w = village(), g = w.g, p = g.peasants[0], t = shop(w);
    var next = { ...p, id: p.id + 1, x: t.x + 3 };
    g.peasants.push(next);
    p.x = t.x + 30;
    check(w.traderShop(g, p) && !w.traderShop(g, next), "no queue");
    for (var y = 60; y <= 75; y++)
      for (var x = p.x - 6; x <= p.x + 6; x++) w.sandSet(g, y * g.gw + x, w.MAT.WATER);
    w.pStep(g, p);
    check(p.swimming && !p.task && w.traderShop(g, next), "the swimmer held the counter");
    check(p.logs === 2 && !t.takings.logs, "charged the swimmer");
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

  test("traders: a starving villager eats the ration in hand before accepting an invitation", function () {
    var w = village(1088), g = w.g, p = g.peasants[0], t = shop(w);
    Object.assign(p, { x: t.x + 500, fish: 1, hunger: w.P_STARVE - 30, anim: 19 });
    g.tick += 59 - g.tick % 60;
    w.gameTick(g);
    check(!p.fish && p.hunger < w.P_STARVE - 1000 && p.task?.kind !== "trade", "set out before eating");
    sim.step(w, 60);
    check(!p.dead, "starved with a fish to hand");
  });

  test("traders: a starving villager checks nearby food before walking to the cart", function () {
    for (var wheat of [true, false]) {
      var w = village(1088), g = w.g, p = g.peasants[0], t = shop(w);
      Object.assign(p, { x: t.x + 500, fish: 0, hunger: wheat ? w.P_STARVE - 30 : w.P_HUNGRY * 2 + 1, anim: 19 });
      g.tick += 59 - g.tick % 60;
      if (wheat) w.sandSet(g, 64 * g.gw + p.x + 1, w.MAT.WHEAT);
      w.gameTick(g);
      if (wheat) {
        check(p.task?.kind === "eat", "walked past the wheat");
        sim.step(w, 60);
        check(!p.dead && p.hunger < w.P_STARVE - 30, "starved next to food");
      } else {
        check(p.task?.kind === "trade" && p.task.ware === "fish" && p.eatCD, "didn't try the cart after looking for a meal");
      }
    }
  });

  test("traders: a fire alarm suspends sales even when there is no water to carry", function () {
    var w = village(), g = w.g, p = g.peasants[0], t = shop(w);
    p.x = t.x + 1;
    check(w.traderShop(g, p), "didn't start shopping");
    g.know.bucket = "TEST";
    g.blaze = [{ site: 1 }];
    w.traderTask(g, p, p.task);
    check(!p.task && !w.traderShop(g, p) && p.logs === 2 && !t.takings.logs, "ignored the alarm");
    g.blaze = [];
    check(w.traderShop(g, p), "the counter stayed shut");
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

  test("traders: ask empty-handed, chop for the return cart and spend the saved log after loading", function () {
    var w = village(), g = w.g, p = g.peasants[0], first = shop(w);
    Object.assign(p, { x: first.x + 1, logs: 0, boards: 0, task: null });
    w.traderInvite(g);
    check(p.task?.enquire && p.task.ware === "boards", "the homeless villager did not ask about boards");
    for (var i = 0; i < 24; i++) w.traderTask(g, p, p.task);
    check(p.market?.asked === "boards" && !p.tradedWith && !Object.keys(first.takings).length, "the price enquiry charged the villager");
    w.traderInvite(g); check(!p.task, "asked for the same price twice");
    w.traderLeave(first);
    while (g.trader) advance(w, 1);
    /* A house is finished and the villager has some time to themselves. Two trunks within axe reach. */
    var house = w.bNew(g, "house", p, [], [p.x + 20, 54, p.x + 28, 64], { done: true });
    Object.assign(p, { home: house.id, bored: 0, chopCD: 0, tired: 0, cold: 0 });
    var wood = Math.floor(p.y) * g.gw + Math.floor(p.x) + 2;
    w.sandSet(g, wood, w.MAT.WOOD); w.sandSet(g, wood + 1, w.MAT.WOOD);
    w.pPickTask(g, p);
    check(p.task?.marketChop, "no spare-time trip to earn barter");
    for (i = 0; i < 160 && !p.market.purse; i++) w.gameTick(g);
    check(p.market.purse === "logs" && p.market.want === "fish" && p.logs === 1, "did not earn and reserve exactly one of two logs");
    check(g.m[wood] !== w.MAT.WOOD && g.m[wood + 1] !== w.MAT.WOOD, "the wood was not cut");
    check(w.curLines(g, { k: "p" }, p, 45).some(l => l.t.includes("1 log saved for salt fish")), "inspector missed the saved payment");
    var site = { stock: {} }, plank = { res: "wood", cost: 4 };
    check(w.bPay(g, p, site, plank) && !w.bCanPay(g, p, site, plank), "the builder could spend the reserved log");

    p.task = null; g.tick = g.traderDue; w.traderStep(g);
    var next = shop(w);
    check(next.extra === "boards", "the peddler forgot what the villager actually asked for");
    p.x = next.x + 1; p.y = next.y;
    check(w.traderShop(g, p) && p.task.saved && p.task.ware === "fish", "the saved log could not buy a ration");
    var stock = next.stock.fish;
    for (i = 0; i < 23; i++) w.traderTask(g, p, p.task);
    var save = w.saveDocument(g);
    w.saveLoad(g, save); p = g.peasants[0]; next = g.trader;
    check(p.market.purse === "logs" && p.task.act === 23 && next.stock.fish === stock, "load paid early");
    w.traderTask(g, p, p.task);
    check(!p.market.purse && p.fish === 1 && p.logs === 0 && next.stock.fish === stock - 1 && next.takings.logs === 1, "return sale did not balance");
    check(g.feed.some(f => f.text === p.name + " used their savings to trade 1 log for 1 salt fish"), "no named return receipt");
    check(!w.traderShop(g, p), "repeat charge on the same visit");
  });

  test("traders: savings use surplus, prefer gold, and a spoiled handoff leaves that gold tied up", function () {
    var w = village(), g = w.g, p = g.peasants[0], t = shop(w);
    w.traderRequest(p, t, "boards");
    p.logs = 0;
    w.traderLeave(t); while (g.trader) advance(w, 1);
    Object.assign(p, { logs: 3, boards: 4, stone: 18, rubble: 1, salt: 4 });
    g.seasonStart = g.tick - w.SEASON_TICKS;
    advance(w, 60);
    check(!p.market.purse && p.logs === 3 && p.stone === 18, "saved winter fuel, working supplies or rubble");
    p.logs = 6; p.hlWood = 1; advance(w, 60);
    check(!p.market.purse && p.logs === 6, "set aside site timber");
    p.gold = 0.3; p.salt = 12; advance(w, 120);
    check(p.market.purse === "gold" && Math.abs(p.gold - 0.05) < 1e-8 && p.salt === 12, "didn't set aside just a quarter gold");
    g.tick = g.traderDue; w.traderStep(g); t = shop(w);
    p.logs = 0; p.boards = 0; p.x = t.x + 1; p.y = t.y;
    check(w.traderShop(g, p) && p.task.saved && p.task.ware === "boards", "ignored a still useful request");
    for (var i = 0; i < 23; i++) w.traderTask(g, p, p.task);
    t.stock.boards = 0; w.traderTask(g, p, p.task);
    check(!p.task && p.market.purse === "gold" && !t.takings.gold, "charged for goods that had sold out");
    check(w.traderShop(g, p) && p.task.ware === "fish", "no fallback for a sold-out request");
    p.panic = 1; w.traderTask(g, p, p.task);
    check(!p.task && p.market.purse === "gold" && !t.takings.gold, "lost savings on an interrupted errand");
  });

  test("traders: the previous trip changes one bundle, and a paying customer gets the invitation", function () {
    var w = village(), g = w.g, t = shop(w), p = g.peasants[0];
    var cart = { stock: { fish: 4, boards: 8, coal: 3, glass: 2 } };
    var votes = [ { market: { visit: 5, asked: "glass" } }, { market: { visit: 4, asked: "fish" } } ];
    w.traderPack(cart, votes, 6);
    check(!cart.extra, "a stale request changed the load");
    w.traderPack(cart, votes, 5);
    check(cart.extra === "glass" && cart.stock.glass === 3 && cart.stock.fish === 3 && cart.stock.boards === 8 && cart.stock.coal === 3, "the extra did not replace one full bundle");
    p.x = t.x + 2; p.logs = 0;
    var buyer = { ...p, id: p.id + 1, x: t.x + 10, logs: 2 };
    g.peasants.push(buyer); w.traderInvite(g);
    check(!p.task && buyer.task?.pay === "logs", "a price enquiry took the last counter from a buyer");
    w.traderInvite(g); check(!p.task, "two people were called to the counter at once");
    buyer.task = { kind: "wcool", was: buyer.task };
    w.traderInvite(g); check(!p.task, "lost the place at the counter while stepping back from heat");
  });

  test("traders: a hungry regular looks for fish, then the requested coal, and can open both pockets", function () {
    var w = village(), g = w.g, p = g.peasants[0], t = shop(w);
    w.bNew(g, "furnace", null, [], [t.x + 20, 54, t.x + 28, 64], { done: true });
    Object.assign(p, { logs: 0, boards: 0, fish: 0, hunger: w.P_HUNGRY + 1, gold: 0.75,
      market: { visit: t.id - 1, asked: "coal", want: "coal", purse: "gold" } });
    t.stock.fish = 0;
    check(w.traderOffer(g, t, p)?.ware === "coal", "went shopping for boards when the ration sold out");
    t.stock.fish = 3;
    exchange(w, t, p);
    check(p.fish === 3 && !p.market.purse && p.gold === 0.25 && t.takings.gold === 0.75, "a saved quarter reduced the size of the purchase");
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

  function smelters(w) {
    var g = w.g, p = g.peasants[0];
    g.know.mine = g.know.smelt = "TEST";
    w.bNew(g, "mine", p, [], [110, 66, 116, 92], { done: true, col: 113, B: 92, S: 66, flood: 2 });
    return w.bNew(g, "furnace", p, [], [90, 58, 97, 64], { done: true, G: 65, fx0: 92, fc: 92,
      mouth: -1, chim: 95, sx: 90, sy: 64, stock: { coal: 4 } });
  }
  test("minerals: ask an old cart for ore, buy from the next and smelt with the only mine flooded", function () {
    var w = village(), g = w.g, p = g.peasants[0], old = shop(w), f = smelters(w);
    Object.assign(p, { x: old.x + 1, logs: 2, fish: 2, task: null });
    check(old.stock.ore == null && !w.traderOffer(g, old, p), "sold ore the cart didn't carry");
    check(w.traderShop(g, p, true) && p.task.ware === "ore", "couldn't ask for iron ore");
    for (var n = 0; n < 24; n++) w.traderTask(g, p, p.task);
    w.traderLeave(old);
    while (g.trader) advance(w, 1);
    w.traderSave(g, p);
    check(p.market.purse === "logs" && p.logs === 1, "didn't save one log");
    g.tick = g.traderDue; w.traderStep(g);
    var t = shop(w);
    check(t.extra === "ore" && t.stock.ore === 3, "missing the requested bundle");
    var card = w.curLines(g, { k: "t" }, t, 45).map(l => l.t).join(" ");
    check(card.includes("3 iron ore") && card.includes("1 iron ore"), "ore or bundle missing from cart card");
    w.traderDraw(g);
    check(g.px[(t.y - 4) * g.gw + t.x] === w.CART_CARGO.ore, "no rusty cargo");
    f.stock.coal = 1; p.x = t.x + 1;
    check(w.traderShop(g, p) && p.task.ware === "ore" && w.pMood(g, p).includes("iron ore"), "missed the ore trip");
    for (n = 0; n < 23; n++) w.traderTask(g, p, p.task);
    var save = w.saveDocument(g);
    f.stock.ore = w.M_CORE;
    w.traderTask(g, p, p.task);
    check(t.stock.ore === 3 && !p.ore && p.market.purse && !t.takings.logs, "charged for an unwanted bundle");
    w.saveLoad(g, save); t = g.trader; p = g.peasants[0]; f = w.bSite(g, f.id);
    w.traderTask(g, p, p.task);
    check(!p.market.purse && p.logs === 1 && p.ore === 1 && t.stock.ore === 2 && t.takings.logs === 1, "unbalanced saved trade");
    check(!w.traderShop(g, p) && !g.found.ore && g.feed.some(l => l.text.includes("1 log for 1 iron ore")), "repeat sale, false discovery or missing receipt");
    check(w.mGoSmelt(g, p), "didn't take a single lump to the furnace");
    for (n = 0; n < 600 && !p.iron; n++) w.gameTick(g);
    check(p.iron === 1 && !p.ore && !f.stock.ore && !f.stock.coal, "the bought lump never became iron");
  });

  test("minerals: two customers buy opposite halves of a bar and neither waits for the other to deposit", function () {
    var w = village(), g = w.g, f = smelters(w), p = g.peasants[0];
    f.stock = {};
    g.trader = w.traderArrival(g);
    var t = shop(w), q = w.peasantSpawn(g, t.x + 1, t.y, true);
    for (var buyer of [p, q]) Object.assign(buyer, { task: null, logs: 1, hunger: 0, fish: 2 });
    exchange(w, t, p);
    check(p.coal === 1, "no first lump of fuel");
    exchange(w, t, q);
    check(q.ore === 1 && !q.coal && t.takings.logs === 2, "topped up fuel instead of buying the missing ore");
    check(w.mGoSmelt(g, p) && w.mGoSmelt(g, q), "the two small deliveries waited on each other");
    for (var carrier of [p, q]) { carrier.x = f.sx + 0.5; carrier.y = f.sy; w.pTask(g, carrier); }
    for (var n = 1; n < w.M_SMELT; n++) w.pTask(g, q);
    check(q.iron === 1 && !p.coal && !q.ore && !f.stock.ore && !f.stock.coal, "split purchase didn't make one bar");
    p.iron = w.I_POST_IRON;
    check(!w.tradeNeeds(g, q).ore, "bought more at the iron reserve");
    p.iron = 0; p.ore = 5;
    check(!w.tradeNeeds(g, q).ore, "ignored the neighbour's ore");
    w.pGiveUp(g, p, f.sx);
    check(!w.mGoSmelt(g, p) && w.tradeNeeds(g, q).ore, "counted a neighbour who couldn't get to the furnace");
    check(!w.tradeNeeds(g, p).ore, "the stranded neighbour asked to buy even more");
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
