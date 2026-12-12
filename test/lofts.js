"use strict";

const H = require("../harness");
module.exports = function (test, check, sim) {
  function act(w, s, what) { w.curDo(w.g, "cur:" + what + ":s:" + s.id); }
  function finish(w, s) {
    act(w, s, "raise");
    check(s.done && w.curWhole(w.g, s), "unfinished " + s.id + " " + s.kind);
    return s;
  }
  function above(w, d, kind, build = true) {
    let g = w.g;
    act(w, d, "up-" + kind);
    let s = w.curGet(g);
    check(s && s.below === d.id, "no " + kind + " above " + d.P + " · " + w.PL_WHY);
    return build ? finish(w, s) : s;
  }
  function stand(p, x, y) {
    Object.assign(p, { x: x + 0.5, y, state: "walk", sleep: 0, tired: 0, hunger: 0, cold: 0, task: null,
      climb: null, rope: null, falling: false, idle: 0, jumping: false, vy: 0, taskCD: 0, loftRest: 0, nav: null });
  }
  /* A flat valley with the first deck at row 100. Its only resident
     takes the first house, leaving subsequent plots empty. */
  function town(d = -1, width = 19) {
    let w = sim.load(7), g = w.g, M = w.MAT;
    w.sandClear(g);
    let [p, q, z] = g.peasants;
    g.ducks = []; g.peasants = [p]; g.know = { deck: "TEST", storey: "TEST" }; g.wAny = true;
    for (let x = 0; x < g.gw; x++) w.sandPlace(g, 112 * g.gw + x, M.STONE);
    for (let a of [p, q, z]) { stand(a, 65, 111); a.home = 0; a.logs = 0; a.boards = 0; }
    let base = finish(w, w.plCommit(g, null, w.plPlan(g, 80, width, d, true, {}, 100)));
    let house = finish(w, w.bSite(g, base.house));
    p.task = null;
    return { w, g, M, p, q, z, base, house };
  }
  function run(w, p, job, limit = 2600) {
    let t = 0;
    for (; t < limit && p.task === job; t++) sim.step(w, 1);
    check(t < limit, "stuck on " + job.job + " at " + [p.x, p.y]);
  }
  function call(w, p, job) {
    check(w.loftPick(w.g, p) && p.task?.job === job, "wanted " + job + ", got " + p.task?.job);
    let k = p.task;
    run(w, p, k);
    return k;
  }
  function gutter(w, s, count) {
    for (let i = 0; i < count; i++) {
      w.sandPlace(w.g, (s.P - 12) * w.g.gw + s.hx0 + 5, w.MAT.WATER);
      w.loftRain(w.g);
    }
  }

  test("sky street: start from a hut with CURSOR, select, build and visit all the way to row one at both widths", () => {
    for (let gw of [272, 1088]) {
      let w = sim.load(1, { gw }), g = w.g, hut = g.sites.find(s => s.hut);
      g.sel = 0;
      w.curSelect(g, { k: "s", id: hut.id });
      function click(what) {
        g.curCard = null; w.curStep(g);
        let c = g.curCard, b = c.btns.find(b => b.act.startsWith("cur:" + what + ":"));
        check(b && !b.dim && b.y + b.h < w.PLAY_B, "bad " + what + " button " + JSON.stringify(b));
        w.curDo(g, w.curActAt(g, b.x + 1, b.y + 1));
      }
      click("platform");
      check(g.know.deck && !g.know.storey && w.curGet(g).kind === "deck", "could not start a deck");
      click("raise");
      let base = w.curGet(g);
      click("tenant"); click("raise");
      let t = w.curGet(g), rooms = ["pantry", "stone", "timber", "cistern"], count = 0;
      while (!t.summit && count < 12) {
        click("up-" + rooms[count++ % 4]); click("raise");
        t = w.curGet(g);
        check(!t.house && t.bins && w.curSiteAt(g, t.hx0 + 5, t.P - 3) === t, "picked the wrong store");
      }
      check(count >= 5 && t.summit && g.got.skyStreet && t.y0 === 1, "stopped short of the sky");
      check(g.sites.every(s => s.plan.every(e => e.i >= gw && e.i < g.m.length)), "off the map");
      check(!w.loftPlan(g, t, "pantry") && !w.loftPlan(g, base, "stone"), "duplicate or out-of-bounds flight");
      click("lower"); click("higher");
      check(w.curGet(g) === t && w.curKind(g, t).some(r => r[1].includes("twice as fast")), "lost the summit");
      let pantry = g.sites.find(s => s.loft === "pantry");
      check(w.curWhyNot(g, { k: "s" }, pantry, "supper").includes("wheat"), "no supply hint");
      w.bDraw(g); let i = (pantry.P - 2) * gw + pantry.hx0 + 2, empty = g.px[i];
      pantry.bins.grain++; w.bDraw(g);
      check(g.px[i] !== empty && g.m[i] === w.MAT.EMPTY, "the sheaf is invisible or blocks the walk");
    }
  });

  test.clearSkies("sky street: the switchback leaves a late tenant a house and a route to bed both ways", () => {
    for (let d of [1, -1]) {
      let { w, g, p, q, base, house } = town(d);
      let yard = above(w, base, "stone"), home = above(w, yard, "home"), pantry = above(w, home, "pantry");
      let cottage = above(w, pantry, "home"), top = above(w, cottage, "cistern");
      check(top.summit && top.y0 === 1 && !home.house && !cottage.house && w.plAnyHome(g), "lost a house plot");
      g.peasants.push(q);
      g.tick = 600; w.plStep(g);
      check(!yard.house && !pantry.house && !top.house && cottage.house, "a store got a tenant");
      let h = finish(w, w.bSite(g, cottage.house));
      check(q.home === h.id && p.home === house.id && w.bHouses(g) === 2, "wrong tenants");
      stand(q, base.hx0 + 2, base.P - 1); q.task = { kind: "sleep", t: 0 };
      for (let i = 0; i < 2000 && !q.sleep; i++) sim.step(w, 1);
      check(q.inBed && w.bInside(h, q), "failed to get home at " + [q.x, q.y]);
      q.sleep = 0; q.inBed = false; q.task = { kind: "explore", x: 65, y: 111, high: 0, t: 0 };
      for (let i = 0; i < 2000 && q.y < 110; i++) sim.step(w, 1);
      check(q.y >= 110 && !q.dead, "failed to get down");
    }
  });

  test.clearSkies("sky street: builders pay for the last flight and finish it with their own hands", () => {
    let { w, g, p, q, z, base } = town();
    let top = base;
    while (top.P > 40) top = above(w, top, "pantry");
    let site = above(w, top, "timber", false);
    check(site.summit && site.P === 12, "not the top store");
    g.peasants.push(q, z);
    for (let a of g.peasants) { a.boards = 100; stand(a, 85, 99); a.planCD = 4000; }
    check(w.bNearestSite(g, p, 170) === site, "too high to draw a builder");
    let cost = w.bNeed(g, site, "wood");
    for (let i = 0; i < 6000 && !site.done; i++) sim.step(w, 1);
    check(site.done && w.curWhole(g, site), "only built " + Math.floor(100 * w.bShare(g, site)) + "%");
    let paid = 300 - g.peasants.reduce((n, a) => n + a.boards, 0);
    check(cost > 40 && Math.abs(paid - cost) < 0.001 && !site.stock.wood, "paid " + paid + " for a " + cost + " board store");
  });

  test("sky street: no double plans, no stranded upper store after a fire or losing a house, no building through an obstruction", () => {
    let { w, g, M, p, base, house } = town();
    let block = 90 * g.gw + 97;
    w.sandPlace(g, block, M.INERT);
    act(w, base, "up-stone"); check(!w.loftAbove(g, base), "ladder through a wall");
    w.sandPlace(g, block, M.EMPTY);
    let a = above(w, base, "stone"), b = above(w, a, "pantry");
    act(w, base, "up-cistern"); act(w, a, "raze");
    check(w.loftAbove(g, base) === a && w.loftAbove(g, a) === b, "a stale click damaged the street");
    act(w, house, "raze");
    check(!w.bSite(g, house.id) && w.plCarries(g, base), "lost a supporting deck");
    for (let e of a.plan) w.sandPlace(g, e.i, M.EMPTY);
    w.bInspect(g, a, g.sites.indexOf(a));
    check(a.repair && !w.loftFree(g, b), "the basket crossed a burnt landing");
    for (let i = 0; i < 30; i++) w.bFail(g, p, a, 300, "walk");
    finish(w, a);
    check(w.loftFree(g, b), "the repaired street never reopened");
    act(w, b, "raze");
    check(!w.bSite(g, b.id), "the last store cannot come down");
  });

  test("sky street: a mixed high street keeps its way up and grows without an order", () => {
    let { w, g, p, q, base } = town();
    let run = w.plJoin(g, base, 19, {});
    check(run && run.join === base.id, "no high street");
    let d = finish(w, w.plCommit(g, null, run));
    p.stone = 18; p.logs = 4; g.tick = 4200;
    w.plStep(g);
    let s = g.sites.find(t => t.loft);
    check(s?.loft === "stone" && !s.commissioned && p.task?.site === s.id, "no autonomous store");
    finish(w, s);
    let next = above(w, d, "timber");
    check(w.plCarries(g, d) && w.plCarries(g, base) && next.below === d.id, "lost a high street link");
    g.peasants.push(q);
    let h = w.plHouseOn(g, d); finish(w, h);
    check(!w.plAnyHome(g), "stores counted as a vacant plot");
  });

  test("sky street: crowded out of a street with no more length, a neighbour starts an upstairs home", () => {
    let { w, g, M, q, base } = town();
    for (let y = 1; y < 111; y++) w.sandPlace(g, y * g.gw + base.xb + 2, M.INERT);
    g.peasants.push(q);
    q.planCD = 0; q.logs = 3; g.noPlotT = g.tick;
    check(!w.plFindJoin(g, q.x | 0), "the street still has room");
    check(w.bPick(g, q), "no housing job");
    let home = w.loftAbove(g, base);
    check(home && !home.loft && !home.commissioned && q.task.site === home.id, "no new housing floor");
    finish(w, home);
    let house = finish(w, w.bSite(g, home.house));
    check(house.owner === q.id && q.home === house.id, "the builder has no bed");
  });

  test("sky street: fire on a high flight leaves the lower flight in the same column safe", () => {
    let { w, g, M, base } = town();
    let low = above(w, base, "pantry");
    let high = above(w, above(w, low, "timber"), "cistern");
    check(low.lad === high.lad, "expected a switchback");
    w.sandPlace(g, (high.P + 4) * g.gw + high.lad, M.FIRE);
    check(w.sLadderHot(g, high.lad, high.fy), "missing fire on the upper ladder");
    check(!w.sLadderHot(g, low.lad, low.fy) && !w.sLadderHot(g, low.lad, low.P - 1), "safe ladder was closed");
  });

  test("sky street: a wide old platform with a flat keeps its ladder and gets an upstairs pantry", () => {
    for (let d of [-1, 1]) for (let side of [-1, 1]) {
      let { w, g, q, base, house } = town(d, 31);
      g.peasants.push(q);
      let r = w.sPlan(g, house, house, side, 2);
      check(r, "no flat");
      let flat = finish(w, w.sCommit(g, q, house, house, r));
      let pantry = above(w, base, "pantry");
      check(w.curWhole(g, flat) && pantry.P < flat.y0 - 2, "damaged the flat");
      let x = house.x0 + 2, y = base.P - 1, Y = pantry.P - 1;
      function route(a, b) { return w.navFind(g, x, a, (xx, yy) => xx === x && yy === b, x, b, 4000); }
      check(route(y, Y) && route(Y, y), "no route past the flat");
    }
  });

  test("sky street: when builders give up, the abandoned rungs fall and the landing below stays put", () => {
    let { w, g, M, base, p } = town();
    let next = above(w, base, "pantry", false);
    for (let e of next.plan.slice(0, 15)) w.sandPlace(g, e.i, e.v);
    let foreign = next.plan[15].i;
    w.sandPlace(g, foreign, M.INERT);
    for (let i = 0; i < 25; i++) w.bFail(g, p, next, 300, "walk");
    check(!w.loftAbove(g, base) && w.loftSound(g, base), "abandonment broke the landing");
    check(!next.plan.some(e => g.m[e.i] === M.LADDER) && g.m[foreign] === M.INERT, "left an orphan ladder or erased a wall");
  });

  test("sky street: abandoning the very first commissioned platform clears its half-built ladder", () => {
    let w = sim.load(1), g = w.g;
    act(w, g.sites.find(s => s.hut), "platform");
    let deck = w.curGet(g);
    for (let e of deck.plan.slice(0, 15)) w.sandPlace(g, e.i, e.v);
    for (let i = 0; i < 25; i++) w.bFail(g, g.peasants[0], deck, 300, "walk");
    check(!w.bSite(g, deck.id) && !deck.plan.some(e => g.m[e.i] === w.MAT.LADDER), "orphan rungs from the first platform");
  });

  test.clearSkies("sky street: spare stone, iron and boards go upstairs, then back down into real work", () => {
    let { w, g, M, p, base } = town();
    let yard = above(w, base, "stone"), loft = above(w, yard, "timber");
    p.stone = 14; p.iron = 5; p.logs = 3;
    for (let r of ["stone", "iron", "wood"]) {
      p.loftRest = 0;
      check(call(w, p, "put").good === r, "wrong delivery for " + r);
    }
    check(yard.bins.stone === 8 && p.stone === 6 && yard.bins.iron === 3 && p.iron === 2, "wrong minerals");
    check(loft.bins.wood === 8 && p.logs === 1 && !p.boards, "wrong boards");
    p.stone = p.iron = p.logs = 0;
    for (let [r, m, s] of [["stone", M.BRICK, yard], ["iron", M.GIRDER, yard], ["wood", M.PLANK, loft]]) {
      let x = 70 + (r === "wood" ? 6 : r === "iron" ? 3 : 0);
      let site = w.bNew(g, "bridge", null, [w.bE(g, x, 111, m, 1)], [x, 111, x, 111]);
      let price = w.bNeed(g, site, r), before = s.bins[r] + w.bHas(p, r);
      p.loftRest = 0;
      check(call(w, p, "fetch").work === site.id && p.task?.site === site.id, "did not carry " + r + " on");
      for (let i = 0; i < 1600 && !site.done; i++) sim.step(w, 1);
      check(site.done && g.m[111 * g.gw + x] === m, "unfinished " + r);
      check(Math.abs(before - s.bins[r] - w.bHas(p, r) - price) < 0.0001, r + " spent twice");
    }
  });

  test("sky street: a reservation ends on interruption and last-minute need, spare and capacity checks keep goods with their owner", () => {
    let { w, g, M, p, base, q } = town();
    let yard = above(w, base, "stone"), wood = above(w, yard, "timber");
    stand(p, 86, 99); p.stone = 20; p.rubble = 1;
    check(!w.loftPick(g, p), "offered the hill's stone");
    p.rubble = 0;
    check(w.loftPick(g, p) && !w.loftFree(g, yard), "no reservation");
    w.loftTask(g, p, p.task);
    p.task = null;
    check(w.loftFree(g, yard) && p.stone === 20 && !yard.bins.stone, "interruption lost goods");
    yard.bins.stone = 23; w.loftPick(g, p);
    check(p.task?.loft === yard.id, "no rebooking");
    for (let k = p.task; p.task === k;) w.loftTask(g, p, k);
    check(p.stone === 19 && yard.bins.stone === 24, "overfilled");
    let site = w.bNew(g, "bridge", null, [w.bE(g, 67, 111, M.BRICK, 1)], [67, 111, 67, 111]);
    stand(q, 86, 99); g.peasants.push(q);
    check(w.loftPick(g, q) && q.task.job === "fetch", "no call for stone");
    site.stock = { stone: 1 };
    for (let k = q.task; q.task === k;) w.loftTask(g, q, k);
    check(!q.stone && yard.bins.stone === 24, "a second delivery for a paid order");
    p.logs = 3; g.seasonStart = g.tick - w.SEASON_TICKS;
    check(!w.loftOffer(g, p, wood, "wood"), "put away the winter fuel");
    p.logs = 8; p.hlWood = 1;
    check(!w.loftOffer(g, p, wood, "wood"), "put away project timber");
    let all = () => g.peasants.reduce((n, a) => n + (a.stone || 0), 0);
    let n0 = all();
    act(w, wood, "raze"); act(w, yard, "raze"); act(w, yard, "raze");
    check(all() === n0 + 24 && !w.bSite(g, yard.id), "knocking it down duplicated or lost the stone");
  });

  test.clearSkies("sky street: wheat to pantry, an ordinary meal, then a supper at the summit with a broken flight on the way", () => {
    let { w, g, M, p, q, base } = town();
    let pantry = above(w, base, "pantry");
    let plan = [];
    for (let x = 52; x <= 62; x++) {
      w.sandPlace(g, 113 * g.gw + x, M.STONE);
      plan.push(w.bE(g, x, 112, M.SOIL, 0));
      if (x % 2 === 0) plan.push(w.bE(g, x, 111, M.CROP, 1));
    }
    let field = sim.build(w, w.bNew(g, "farm", null, plan, [52, 105, 62, 112], { free: true }));
    for (let e of plan) if (e.v === M.CROP) w.sandPlace(g, e.i, M.WHEAT);
    call(w, p, "reap");
    check(pantry.bins.grain === 3 && !p.sheaves && w.hlEars(g, field, p.x).length === 3, "lost the harvest");
    p.hunger = 3500; p.loftRest = 0;
    check(w.pFoodTask(g, p) && p.task.job === "meal", "ignored a meal at hand");
    run(w, p, p.task);
    check(p.hunger < 2800 && pantry.bins.grain === 2, "did not eat once");
    let m = above(w, pantry, "stone"), top = above(w, m, "timber");
    while (!top.summit) top = above(w, top, "pantry");
    g.peasants.push(q); stand(q, 86, 99); q.hunger = 850; q.bored = 900;
    act(w, pantry, "supper");
    check(w.loftPick(g, q) && q.task.stop === top.id, "no summit invitation");
    let k = q.task;
    for (let i = 0; i < 1600 && q.task === k && !k.pull; i++) sim.step(w, 1);
    check(k.pull && k.pull === 24 + pantry.P - top.P, "the wind wheel didn't help");
    w.sandPlace(g, m.plan[0].i, M.EMPTY);
    w.loftTask(g, q, k);
    check(!q.task && pantry.bins.grain === 2, "ate through a broken floor");
    finish(w, m);
    q.loftRest = 0; q.hunger = 1100;
    call(w, q, "supper");
    check(q.hunger < 500 && q.bored < 30 && pantry.bins.grain === 1, "no second supper");
    check(pantry.bins.supper.diners.length === 1 && pantry.bins.supper.diners[0] === q.id, "wrong diner");
    q.loftRest = 0; q.hunger = 800;
    check(!w.loftPick(g, q) || q.task.job !== "supper", "ate twice");
  });

  test("sky street: rain, a hot drop, brine, overflow, the brigade, a blocked spout and a last spill", () => {
    let { w, g, M, p, base } = town();
    let s = above(w, base, "cistern"), j = (s.P - 12) * g.gw + s.hx0 + 5;
    let original = w.showerAllowance(g);
    w.sandPlace(g, j, M.SALTWATER); w.loftRain(g);
    check(g.m[j] === M.SALTWATER && !s.bins.drops.length, "turned brine fresh");
    w.sandPlace(g, j, M.WATER); g.T[j] = 77; w.loftRain(g);
    check(g.m[j] === M.WATER, "stored scalding water");
    g.T[j] = 31; let heat = w.heatQ(g, j);
    w.loftRain(g); gutter(w, s, 20);
    check(s.bins.drops.length === 20 && g.m[j] === M.WATER && w.showerAllowance(g) === original - 21, "water gained or lost");
    check(s.bins.drops[0].q === heat, "lost heat");
    w.sandPlace(g, j, M.EMPTY);
    stand(p, 86, 99); g.know.bucket = "TEST";
    let bridge = sim.build(w, w.bNew(g, "bridge", null, [w.bE(g, 65, 110, M.PLANK, 1)], [65, 110, 65, 110]));
    w.sandPlace(g, bridge.plan[0].i, M.FIRE);
    g.tick = 20; w.ideasStep(g);
    check(p.task?.job === "fire" && p.task.site === bridge.id, "no water source for fire");
    for (let k = 0; k < 100 && !p.pail; k++) w.bTask(g, p, p.task);
    check(p.pail?.length === 5 && p.pail[0].q === heat && s.bins.drops.length === 15 && p.task.kind === "bucket", "bad fire pail");
    let spout = (s.P - 3) * g.gw + s.xa - 1, other = spout + 20;
    for (let i of [spout, other]) w.sandPlace(g, i, M.INERT);
    act(w, s, "shower"); check(!s.pouring && s.bins.drops.length === 15, "poured through stone");
    w.sandPlace(g, spout, M.EMPTY);
    act(w, s, "shower");
    check(g.m[spout] === M.WATER && g.m[other] === M.INERT && s.bins.drops.length === 14, "bad shower");
    g.tick = 240; w.loftRain(g);
    check(!s.pouring && s.bins.drops.length === 14, "the blocked shower kept the brigade out");
    w.bRemove(g, g.sites.indexOf(s));
    check(g.m.filter(c => c === M.WATER).length === 15 && !s.bins.drops.length, "a drop was lost with the tank");
  });

  test.clearSkies("sky street: a covered cistern fills from a deep pond and conserves water", () => {
    let { w, g, M, p, base } = town();
    let s = above(w, base, "cistern");
    above(w, s, "pantry"); g.know.bucket = "TEST";
    for (let x = 53; x <= 61; x++) {
      for (let y = 112; y < 116; y++) w.sandPlace(g, y * g.gw + x, x === 53 || x === 61 || y === 115 ? M.STONE : M.WATER);
    }
    let k = call(w, p, "fill");
    check(k.pull && !p.pail && s.bins.drops.length === 4 && g.m.filter(c => c === M.WATER).length === 17, "bad refill");
  });

  test("sky street: room service waits for a stocked room to reopen if the first rain falls during repairs", () => {
    let { w, g, M, p, base } = town();
    let yard = above(w, base, "stone"), pantry = above(w, yard, "pantry"), tank = above(w, pantry, "cistern");
    yard.bins.iron = 2; w.loftSupplied(g, yard, p);
    pantry.bins.grain = 1; w.loftSupplied(g, pantry, p);
    w.sandPlace(g, yard.plan[0].i, M.EMPTY);
    w.bInspect(g, yard, g.sites.indexOf(yard));
    gutter(w, tank, 1);
    check(yard.repair && !g.got.roomService, "counted a closed room");
    finish(w, yard);
    check(g.got.roomService && yard.bins.iron === 2, "missed the three stores on reopening");
  });

  test("sky street: saved mid-pull with food and water upstairs, the two runs agree exactly", () => {
    let h = H.open({ seed: 1 }), g = h.g, w = h.game, p = g.peasants[0];
    act(w, g.sites[0], "platform");
    let base = finish(w, w.curGet(g)); finish(w, w.bSite(g, base.house));
    let cistern = above(w, base, "cistern"); gutter(w, cistern, 7);
    let pantry = above(w, cistern, "pantry"); pantry.bins.grain = 3; w.loftSupplied(g, pantry, p);
    let yard = above(w, pantry, "stone");
    stand(p, base.hx0 + 2, base.P - 1); p.stone = 18;
    check(w.loftPick(g, p) && p.task.loft === yard.id, "no mineral run");
    h.step(15);
    check(p.task?.pull && !yard.bins.stone, "nothing in the air");
    let copy = H.open({ seed: 3 }); copy.load(h.saveDoc());
    copy.step(300); h.step(300);
    let other = copy.g.sites.find(s => s.id === yard.id);
    check(g.got.roomService && yard.bins.stone && JSON.stringify(yard.bins) === JSON.stringify(other.bins), "lost or copied stock");
    check(h.hash() === copy.hash(), "diverged after loading");
  });
};
