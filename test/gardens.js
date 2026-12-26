/* A bare ledge with no trees, wheat or wild food. For the tower tests
   only the first deck and the house on it are given to the village. */
"use strict";
module.exports = function (test, check, sim) {
  function town(seed = 7, count = 1, sky = true) {
    var w = sim.load(seed), g = w.g, M = w.MAT;
    w.sandClear(g);
    g.ducks = []; g.peasants.length = count; g.arriveT = 1e9;
    g.know = sky ? { deck: "TEST", storey: "TEST" } : {}; g.wAny = sky;
    for (var x = 0; x < g.gw; x++) w.sandPlace(g, 112 * g.gw + x, M.STONE);
    var [p, q, z] = g.peasants;
    for (var a of g.peasants) Object.assign(a, { x: 65.5, y: 111, state: "walk", sleep: 0, tired: 0, hunger: 0,
      cold: 0, task: null, climb: null, rope: null, falling: false, idle: 0, jumping: false, vy: 0, taskCD: 0,
      loftRest: 0, nav: null, dead: false, home: 0, logs: 0, boards: 0, anim: 19 });
    function act(s, what) { w.curDo(g, "cur:" + what + ":s:" + s.id); }
    function finish(s) {
      act(s, "raise");
      check(s.done && w.curWhole(g, s), "unfinished " + s.id);
      return s;
    }
    function add(s) {
      g.sel = 0;
      w.curSelect(g, { k: "s", id: s.id });
      g.curCard = null; w.curStep(g);
      var button = g.curCard.btns.find(b => b.label === "+ GARDEN");
      check(button && !button.dim && button.y + button.h < w.PLAY_B, "no garden order");
      w.curDo(g, w.curActAt(g, button.x + 1, button.y + 1));
      var bed = w.loftAbove(g, s);
      check(bed?.garden && !bed.loft && !bed.cane, "wrong floor");
      return finish(bed);
    }
    var base;
    if (sky) {
      base = finish(w.plCommit(g, null, w.plPlan(g, 80, 19, -1, true, {}, 100)));
      finish(w.bSite(g, base.house));
      p.task = null;
    }
    g.tick = g.seasonStart = 6000;
    w.heatReset(g);
    return { w, g, M, p, q, z, base, act, finish, add };
  }
  function until(w, n, done) {
    for (var i = 0; i < n && !done(); i++) sim.step(w, 1);
    check(done(), "timed out at " + w.g.tick + " on " + w.g.peasants.map(p => [p.x | 0, p.y | 0, p.task?.kind, p.hunger]));
  }
  for (let seed of [7, 11]) test("gardens: real meals avert starvation on a bare ledge, seed " + seed, () => {
    function run(on) {
      var { w, g, M } = town(seed, 3, false);
      w.eval("GARDENS = " + on);
      var people = g.peasants.slice(), meals = [0, 0, 0], seen = new Set(), again = false;
      people.forEach((p, n) => { p.hunger = 14000; p.x += n * 26; });
      for (var t = 0; t < 9000; t++) {
        var before = people.map(p => [p.hunger, p.task?.kind, p.task?.x, p.task?.y]);
        sim.step(w, 1);
        people.forEach((p, n) => {
          var [h, kind, x, y] = before[n];
          if (p.hunger >= h) return;
          var i = (y + w.BERRY_HIGH) * g.gw + x;
          check(kind === "eat" && g.m[i] === M.BREADBERRY && g.aux[i] < w.BERRY_RIPE && g.m[y * g.gw + x] === M.EMPTY &&
            p.hunger === Math.max(0, h - 1800), "relief without picking a berry at " + t);
          meals[n]++;
          if (seen.has(i)) again = true;
          seen.add(i);
        });
      }
      if (on) check(again && meals.every(n => n >= 2) && !g.rip, "missing repeat harvests " + meals);
      return g.causes.starve || 0;
    }
    check(run(false) === 3 && run(true) === 0, "starvation comparison failed");
  });

  test("gardens: give the field a chance, then survive on berries when the harvest is out of reach", () => {
    var { w, g, M, p } = town(7, 1, false);
    var plan = [];
    for (var x = 95; x <= 105; x++) {
      w.sandPlace(g, 113 * g.gw + x, M.STONE);
      plan.push(w.bE(g, x, 112, M.SOIL, 0), w.bE(g, x, 111, M.CROP, 1));
    }
    var field = sim.build(w, w.bNew(g, "farm", null, plan, [95, 105, 105, 112], { free: true }));
    for (var y = 0; y < 112; y++) w.sandPlace(g, y * g.gw + 85, M.GLASS);
    p.hunger = 12500;
    var meals = 0, first = null;
    for (var t = 0; t < 8000; t++) {
      var h = p.hunger, k = p.task;
      if (k?.kind === "garden" && !first) first = h;
      sim.step(w, 1);
      if (p.hunger < h) {
        check(k.kind === "eat" && g.m[(k.y + w.BERRY_HIGH) * g.gw + k.x] === M.BREADBERRY, "another food source " + [t,h,k?.kind,k?.x,k?.y,first]);
        meals++;
      }
    }
    check(g.sites.includes(field) && field.done && first > w.P_STARVE * 0.75 && !p.dead && meals >= 2,
      "lost field or missed emergency berries " + [field.done, first, p.dead, meals]);
  });

  test("gardens: a fresh sting, a hand-grown cure and a cut before it opens", () => {
    for (var cut of [false, true]) {
      var { w, g, p, M } = town(7, 1, false);
      p.stingUntil = g.tick + 600; p.bored = 3000;
      until(w, 100, () => p.task?.tending);
      var i = p.task.y * g.gw + p.task.x;
      check(g.m[i] === M.BALM && g.aux[i] < w.BALM_OPEN && p.stingUntil > g.tick, "instant cure");
      if (cut) {
        w.sandPlace(g, i, M.EMPTY); sim.step(w, 1);
        check(!p.task && p.stingUntil > g.tick, "tended a missing flower");
      } else {
        until(w, 400, () => !p.stingUntil);
        check(p.thornSafe > g.tick && g.aux[i] < w.BALM_OPEN, "did not pick the flower");
      }
    }
  });

  test("gardens: blocked and claimed starts, fresh salt and frost", () => {
    var { w, g, p, q, M } = town(7, 2, false);
    var i = 111 * g.gw + 67;
    w.sandPlace(g, i, M.GLASS);
    p.hunger = q.hunger = 12000; p.eatCD = q.eatCD = 400;
    g.seasonStart -= w.SEASON_TICKS;
    check(!w.gardenPick(g, p), "planted in winter");
    g.seasonStart = g.tick;
    check(w.gardenPick(g, p) && p.task.x < 65, "no alternative around glass");
    check(!w.gardenPick(g, q), "two hands claimed a start");
    var j = p.task.y * g.gw + p.task.x;
    w.sandPlace(g, j + 1, M.SALT);
    w.gardenTask(g, p, p.task);
    check(!p.task && g.m[j] === M.EMPTY && g.m[i] === M.GLASS, "planted in salt or removed glass");
  });

  test("gardens: a finished field nearby defers planning until hunger is severe", () => {
    var { w, g, q, base } = town(7, 4);
    q.eatCD = 300;
    for (var field of [false, true]) {
      if (field) g.sites.push({ kind: "farm", done: true, cx: base.cx + 10 });
      q.hunger = field ? w.P_STARVE * 0.75 : 2 * w.P_HUNGRY;
      check(!w.gardenWanted(g, base), "planned too early");
      q.hunger++;
      check(w.gardenWanted(g, base), "missed food pressure");
    }
    q.eatCD = 0;
    check(!w.gardenWanted(g, base), "skipped looking for food");
  });

  test("gardens: a fed builder plans, pays for and tends an upstairs garden for a hungry neighbour", () => {
    var { w, g, p, q, z, base } = town(7, 3);
    base.loftAfter = g.tick; p.boards = 200;
    q.hunger = z.hunger = 6000; q.eatCD = z.eatCD = 300;
    w.skyStep(g);
    check(!w.loftAbove(g, base), "ignored the ordinary hunger pause");
    q.hunger = 13000; z.hunger = 11000; p.hunger = 5000;
    w.skyStep(g);
    check(!w.loftAbove(g, base), "no fed builder");
    p.hunger = 0; p.boards = 0;
    w.skyStep(g);
    check(!w.loftAbove(g, base), "opened a project without timber");
    p.boards = 200;
    w.skyStep(g);
    var bed = w.loftAbove(g, base);
    check(bed?.garden && !bed.commissioned && !bed.done && !w.plAnyHome(g), "no autonomous garden");
    var cost = w.bNeed(g, bed, "wood");
    until(w, 4000, () => bed.done);
    check(cost > 40 && p.boards <= 200 - cost + 0.001 && !bed.house && w.gardenAccess(g, bed), "free or broken garden");
    until(w, 4000, () => w.gardenPlots(bed).every(a => g.m[a.y * g.gw + a.x] === a.crop));
  });

  test("gardens: a supplied village builds and sows two floors with no orders", () => {
    var { w, g, M, p, q, base } = town(7, 5);
    for (var x = 0; x < g.gw; x++) w.sandPlace(g, 112 * g.gw + x, M.PLANK);
    base.loftAfter = g.tick;
    p.boards = q.boards = 200;
    for (var a of g.peasants.slice(2)) { a.hunger = 10500; a.eatCD = 300; }
    until(w, 7000, () => {
      var low = w.loftAbove(g, base), high = low && w.loftAbove(g, low);
      return high?.done && [low, high].every(b => b.garden && !b.commissioned && w.gardenAccess(g, b) &&
        w.gardenPlots(b).every(plot => w.gardenRoot(g, plot)));
    });
    check(!g.rip && p.boards + q.boards < 320, "both decks must be paid for");
  });

  test("gardens: two hands reaching the same berry get one meal", () => {
    var { w, g, p, q, base, add } = town(7, 2);
    var bed = add(base), berry = w.gardenPlots(bed)[0];
    until(w, 2400, () => w.gardenReady(g, berry));
    for (var worker of [p, q]) {
      Object.assign(worker, { x: berry.x + 1.5, y: berry.y + 1, hunger: 6000,
        task: { kind: "eat", x: berry.x, y: berry.y - w.BERRY_HIGH, act: 23, t: 1 } });
      w.pTask(g, worker);
    }
    check(p.hunger === 4200 && q.hunger === 6000 && !w.gardenReady(g, berry), "double harvest");
    check(p.driedBerries === 1 && !q.driedBerries, "dried one harvest twice");
  });

  test("gardens: a ripe raised plot feeds one winter visitor and bears again after thaw", () => {
    var { w, g, p, base, add } = town(), bed = add(base), berry = w.gardenPlots(bed)[0];
    until(w, 2400, () => w.gardenReady(g, berry));
    g.seasonStart = g.tick - w.SEASON_TICKS + 1;
    p.hunger = 0;
    sim.step(w, 360);
    check(w.gardenReady(g, berry), "lost a ripe berry in the cold");
    function pick() {
      Object.assign(p, { x: berry.x + 1.5, y: berry.y + 1, hunger: 6000,
        task: { kind: "eat", x: berry.x, y: berry.y - w.BERRY_HIGH, act: 23, t: 1 } });
      w.pTask(g, p);
      check(p.hunger === 4200 && !w.gardenReady(g, berry), "harvest failed");
    }
    pick();
    check(!p.driedBerries, "a winter harvest also filled a pocket");
    p.hunger = 0;
    sim.step(w, 1000);
    check(w.gardenRoot(g, berry) && !w.gardenReady(g, berry), "lost the plot or grew a second winter meal");
    g.seasonStart = g.tick - 2 * w.SEASON_TICKS + 1;
    until(w, 1800, () => w.gardenReady(g, berry));
    pick();
    check(p.driedBerries === 1, "summer picker went away empty-handed");
  });

  test("gardens: a hungry villager eats a dried berry without leaving a warm room", () => {
    var w = sim.load(3, { gw: 272 }), g = w.g, p = g.peasants[0];
    g.seasonStart = g.tick - w.SEASON_TICKS;
    sim.step(w, 1);
    var j = g.indoor.findIndex((v, i) => v && w.seasonRestSpot(g, i % g.gw, Math.floor(i / g.gw)));
    check(j >= 0, "missing shelter");
    var x = j % g.gw, y = Math.floor(j / g.gw);
    Object.assign(p, { x: x + 0.5, y: y + 0.5, idle: 0, hunger: 4000, cold: 100, anim: 19, driedBerries: 2,
      task: { kind: "shelter", x, y }, panic: 0, fire: 0 });
    sim.step(w, 20);
    check(p.task?.resting && p.cold < 100 && p.hunger === 2200 && p.driedBerries === 1,
      "lost shelter or missed the meal " + [p.task?.resting, p.cold, p.hunger, p.driedBerries]);
  });

  test("gardens: one summer's pickings last a winter without other food, including across a save", () => {
    var { w, g, p, base, add } = town(), bed = add(base), berry = w.gardenPlots(bed)[0];
    for (var n = 0; n < 4; n++) {
      p.hunger = 0;
      until(w, 2400, () => w.gardenReady(g, berry));
      Object.assign(p, { x: berry.x + 1.5, y: berry.y + 1, hunger: 6000,
        task: { kind: "eat", x: berry.x, y: berry.y - w.BERRY_HIGH, act: 23, t: 1 } });
      w.pTask(g, p);
      check(p.driedBerries === Math.min(3, n + 1), "wrong reserve at picking " + n);
    }
    check(w.curCarry(p).includes("3 dried berries"), "missing pocket count");
    // Run just the walker's hunger clock. No outside food, work or exposure.
    g.seasonStart = g.tick - w.SEASON_TICKS + 1;
    Object.assign(p, { hunger: 13000, idle: w.SEASON_TICKS + 1, task: null, sleep: 0, anim: 19 });
    function winter(v, ticks) {
      var world = v.g, worker = world.peasants[0];
      for (var k = 0; k < ticks && !worker.dead; k++) { world.tick++; v.pWalk(world, worker, 0); }
      return worker;
    }
    winter(w, 1);
    check(p.driedBerries === 2, "did not eat on the first cold day");
    var copy = sim.load(1);
    copy.saveLoad(copy.g, w.saveDocument(g));
    for (var v of [w, copy]) {
      var worker = winter(v, w.SEASON_TICKS - 1);
      check(!worker.dead && !worker.driedBerries && worker.hunger === 13600, "wrong winter balance " + worker.hunger);
    }
  });

  test("gardens: an empty patch on a cane deck is reserved for the next pole", () => {
    var { w, g, M, p, base, act, finish } = town();
    act(base, "up-cane");
    var bed = finish(w.loftAbove(g, base));
    w.caneKeep(g);
    var i = (bed.P - 2) * g.gw + bed.hx0 + 5;
    check(g.m[i] === M.FRAMECANE, "missing cane");
    w.sandPlace(g, i, M.EMPTY);
    Object.assign(p, { x: bed.hx0 + 3.5, y: bed.P - 2, hunger: 14000, eatCD: 400 });
    check(!w.gardenPick(g, p), "planted a berry in the cane");
    g.tick += 600;
    w.caneKeep(g);
    check(g.m[i] === M.FRAMECANE, "the cane did not return");
  });

  test("gardens: choose a builder with enough boards even when a homeless neighbour has one fewer", () => {
    var { w, g, p, q, z, base } = town(7, 3);
    base.loftAfter = g.tick;
    var home = w.bSite(g, base.house);
    p.home = home.id; home.owner = p.id;
    p.boards = 12; q.boards = 11;
    z.hunger = 15000; z.eatCD = 300;
    w.skyStep(g);
    check(w.loftAbove(g, base)?.garden, "overlooked the supplied builder");
  });

  test("gardens: two orders, six starts by ladder, live card, a save and meals upstairs", () => {
    var { w, g, p, base, act, add } = town();
    var low = add(base), high = add(low);
    act(base, "up-garden");
    check(g.sites.filter(s => s.garden).length === 2, "duplicate floor");
    var beds = [low, high], plots = beds.flatMap(w.gardenPlots), climbed = false;
    check(plots.every(a => !g.m[a.y * g.gw + a.x]), "free plants on FINISH");
    until(w, 3000, () => {
      if (p.climb && p.y < low.P) climbed = true;
      return plots.every(a => g.m[a.y * g.gw + a.x] === a.crop);
    });
    check(climbed && p.y < low.P && beds.every(s => !s.house), "missed the upper flight");
    var card = [];
    w.loftCard(g, high, card);
    check(card.some(a => a[0] === "BERRIES" && a[1] === "0 ripe · 2/2 planted"), "wrong growing count " + card);
    var copy = sim.load(1);
    var save = w.saveDocument(g, { rng: w.window.PLEASAND_RNG.state });
    copy.saveLoad(copy.g, save);
    copy.window.PLEASAND_RNG.state = save.rng;
    for (var v of [w, copy]) {
      var world = v.g, worker = world.peasants[0], top = v.bSite(world, high.id);
      check(top.garden && v.curSiteAt(world, top.hx0 + 5, top.P - 6) === top, "missing garden card");
      until(v, 1200, () => v.gardenPlots(top).every(a => v.gardenReady(world, a)));
      var ripe = [];
      v.loftCard(world, top, ripe);
      check(ripe.some(a => a[1] === "2 ripe · 2/2 planted") && ripe.some(a => a[1] === "open"), "wrong ripe count " + ripe);
      until(v, 4000, () => worker.task?.kind === "eat" && worker.task.y === top.P - 5 && worker.task.act > 0);
      var h = worker.hunger;
      until(v, 50, () => worker.hunger < h);
      check(v.curKind(world, top).some(a => a[1] === "1 ripe · 2/2 planted"), "card missed a cut");
    }
    check(copy.g.tick === g.tick && copy.g.peasants[0].hunger === p.hunger, "harvest changed on reload");
  });

  test("gardens: a starving neighbour climbing to a berry has first pick", () => {
    let { w, g, M, p, q, base, add } = town(7, 2), bed = add(base);
    let [a, , b] = w.gardenPlots(bed), y = a.y - w.BERRY_HIGH;
    until(w, 5000, () => w.gardenReady(g, a) && w.gardenReady(g, b));
    for (let walker of [p, q]) Object.assign(walker, { idle: 0, climb: null, rope: null, jumping: false,
      falling: false, vy: 0, taskCD: 0, eatCD: 0, sheaves: 0, nav: null });
    Object.assign(p, { x: 65.5, y: 111, hunger: 5 * w.P_HUNGRY, task: { kind: "eat", x: a.x, y } });
    Object.assign(q, { x: a.x + 1.5, y: a.y, hunger: 2 * w.P_HUNGRY, task: null });
    function choose() {
      q.task = null;
      check(w.pFoodTask(g, q) && q.task?.kind === "eat", "missed a ripe berry");
      return q.task.x;
    }
    w.eval("SKY_SAFETY = false");
    check(choose() === a.x, "old rules held the berry");
    w.eval("SKY_SAFETY = true");
    q.task.act = 23;
    w.pTask(g, q);
    check(!q.task && w.gardenReady(g, a), "finished picking after the climb began");
    check(choose() === b.x, "took the climber's berry");
    q.task = { kind: "eat", x: a.x + 1, y, t: 0, act: 0 };
    w.pTask(g, q);
    check(!q.task && g.m[y * g.gw + a.x] === M.BREADBERRY, "switched to the reserved berry");
    p.task = null;
    check(choose() === a.x, "kept holding a berry after the climber turned back");
    p.hunger = w.P_STARVE - 150;
    until(w, 500, () => p.dead || p.hunger < w.P_STARVE - 150);
    check(!p.dead && p.y < base.P && !w.gardenReady(g, a), "the climber never got a meal");
  });

  test("gardens: a broken lower ladder cancels a job, and an erased bed is replanted after repair", () => {
    var { w, g, M, p, base, add, finish } = town();
    var low = add(base), high = add(low), plot = w.gardenPlots(high)[0], i = plot.y * g.gw + plot.x;
    var rung = low.plan.find(e => e.v === M.LADDER);
    until(w, 2500, () => p.task?.bed === high.id);
    w.sandPlace(g, rung.i, M.EMPTY);
    sim.step(w, 1);
    check(!p.task && !w.gardenAccess(g, high) && !g.m[i] && w.loftWhy(g, high, "up-garden"), "worked through a gap");
    finish(low);
    until(w, 2500, () => w.gardenReady(g, plot));
    var head = i - w.BERRY_HIGH * g.gw;
    Object.assign(p, { x: plot.x + 1.5, y: plot.y, hunger: 6000, task: { kind: "eat", x: plot.x, y: plot.y - 3, act: 23, t: 1 } });
    w.sandPlace(g, rung.i, M.EMPTY);
    w.pTask(g, p);
    check(!p.task && p.hunger === 6000 && g.m[head] === M.BREADBERRY, "picked through a break");
    finish(low);
    w.meadowCut(g, i, 0);
    w.sandPlace(g, i, M.EMPTY); w.sandPlace(g, i + g.gw, M.EMPTY);
    high.handH = true;
    check(!w.gardenAccess(g, high), "a held bed was available");
    high.handH = false;
    p.hunger = 0;
    until(w, 3000, () => g.m[i] === M.BREADBERRY && g.m[i + g.gw] === M.SOIL);
  });

  test("gardens: replant in supported sand left after repairing a broken plank", () => {
    var { w, g, M, base, add, finish } = town();
    var bed = add(base), berry = w.gardenPlots(bed)[0], i = berry.y * g.gw + berry.x;
    until(w, 2400, () => w.gardenReady(g, berry));
    w.sandPlace(g, i + 2 * g.gw, M.EMPTY);
    sim.step(w, 1);
    check(g.m[i + g.gw] === M.SAND, "the soil did not come loose");
    finish(bed);
    w.meadowCut(g, i, 0);
    w.sandPlace(g, i, M.EMPTY);
    until(w, 3500, () => w.gardenReady(g, berry));
    check(g.m[i + g.gw] === M.SAND, "replaced the existing sand");
  });

  test("gardens: food pressure can add a second planted level but no third, even across a shared street", () => {
    var { w, g, p, q, base, finish } = town(7, 2);
    var link = finish(w.plCommit(g, null, w.plFindJoin(g, base.cx, {})));
    if (link.house) finish(w.bSite(g, link.house));
    p.boards = 12; q.hunger = 12000; q.eatCD = 300;
    link.loftAfter = g.tick; base.loftAfter = g.tick + 500;
    w.skyStep(g);
    var low = finish(w.loftAbove(g, link));
    check(low.garden && !w.gardenWanted(g, low), "expanded before planting");
    for (var a of w.gardenPlots(low)) {
      var i = a.y * g.gw + a.x;
      w.sandPlace(g, i + g.gw, w.MAT.SOIL); w.meadowStart(g, i, a.crop);
    }
    var plot = w.gardenPlots(low)[0], soil = (plot.y + 1) * g.gw + plot.x;
    w.sandPlace(g, soil, w.MAT.EMPTY);
    check(!w.gardenWanted(g, low) && w.curKind(g, low).some(a => a[1] === "0 ripe · 1/2 planted"), "counted an unsupported root");
    w.sandPlace(g, soil, w.MAT.SOIL);
    link.loftAfter = g.tick; p.task = null; p.boards = 12;
    w.skyStep(g);
    var high = finish(w.loftAbove(g, low));
    check(high.garden && !w.gardenWanted(g, high), "failed the two-bed limit");
    w.sandPlace(g, base.plan.find(e => e.v === w.MAT.LADDER).i, w.MAT.EMPTY);
    check(!w.gardenAccess(g, high), "lost the street's ladder");
  });

  test("gardens: where boards cover the ground both floors feed a hungry walker", () => {
    var { w, g, M, p, base, add } = town();
    for (var x = 0; x < g.gw; x++) w.sandPlace(g, 112 * g.gw + x, M.PLANK);
    var low = add(base), high = add(low);
    sim.step(w, 1800);
    Object.assign(p, { x: 65.5, y: 111, hunger: 15000, tired: 0, task: null, anim: 19, eatCD: 0, taskCD: 0,
      idle: 0, climb: null, rope: null, falling: false, jumping: false, vy: 0, nav: null });
    var rows = new Set();
    for (var t = 0; t < 6000; t++) {
      var h = p.hunger, y = p.task?.y;
      sim.step(w, 1);
      if (p.hunger < h) rows.add(y);
    }
    check(!p.dead && rows.size === 2 && rows.has(low.P - 5) && rows.has(high.P - 5), "meals at " + [...rows]);
  });

  test("gardens: an empty upstairs planter never becomes a ground plot, even midway through sowing", () => {
    var { w, g, M, p, base, add } = town();
    var bed = add(base), a = w.gardenPlots(bed)[1], i = a.y * g.gw + a.x;
    w.sandPlace(g, i + g.gw, M.SOIL);
    w.sandPlace(g, base.plan.find(e => e.v === M.LADDER).i, M.EMPTY);
    Object.assign(p, { x: a.x - 1.5, y: a.y + 1, hunger: 15000, eatCD: 400 });
    check(!w.gardenAccess(g, bed) && !w.gardenPick(g, p), "claimed a broken floor");
    p.task = { kind: "garden", x: a.x, y: a.y, crop: M.BREADBERRY, t: 0, act: 35 };
    w.pTask(g, p);
    check(!p.task && g.m[i] === M.EMPTY, "sowed a berry in the balm slot");
  });

  test("gardens: a hot, marked, salted or uprooted balm stops tending", () => {
    for (var danger of ["heat", "mark", "salt", "cut"]) {
      var { w, g, M, p } = town(7, 1, false);
      p.stingUntil = g.tick + 600;
      until(w, 100, () => p.task?.tending);
      var i = p.task.y * g.gw + p.task.x;
      if (danger === "heat") g.T[i] = w.P_SWEAT + 1;
      if (danger === "mark") g.bmark[i] = 1;
      if (danger === "salt") w.sandPlace(g, i + 1, M.SALT);
      if (danger === "cut") w.sandPlace(g, i + g.gw, M.EMPTY);
      w.pTask(g, p);
      check(!p.task && p.stingUntil > g.tick, "tended through " + danger);
    }
  });

  test("gardens: a starving walker plants a bare upper floor when there is no natural ground", () => {
    var { w, g, M, p, base, add } = town();
    for (var x = 0; x < g.gw; x++) w.sandPlace(g, 112 * g.gw + x, M.PLANK);
    var bed = add(base), meals = 0, bent = false;
    p.hunger = 14000;
    for (var t = 0; t < 6500; t++) {
      var h = p.hunger, y = p.task?.y;
      sim.step(w, 1);
      if (p.pose === "sow" && p.task?.bed === bed.id) bent = true;
      if (p.hunger < h && y === bed.P - 5) meals++;
    }
    check(bent && meals >= 2 && !p.dead, "no repeat meals from a bare deck");
  });

  test("gardens: no standing room beside one start leaves the other berry available", () => {
    var { w, g, M, p, base, add } = town();
    for (var x = 0; x < g.gw; x++) w.sandPlace(g, 112 * g.gw + x, M.PLANK);
    var bed = add(base), [left, , right] = w.gardenPlots(bed);
    for (var dx = -3; dx <= 3; dx++) w.sandPlace(g, (left.y - 5) * g.gw + left.x + dx, M.PLANK);
    p.hunger = 14000;
    sim.step(w, 6500);
    check(!p.dead && w.gardenRoot(g, right) && !w.gardenRoot(g, left), "went hungry beside a usable plot");
  });

  test("gardens: a sleeping neighbour on a bare planter leaves the other end available", () => {
    var { w, g, M, p, q, base, add } = town(7, 2);
    for (var x = 0; x < g.gw; x++) w.sandPlace(g, 112 * g.gw + x, M.PLANK);
    var bed = add(base), [left, , right] = w.gardenPlots(bed);
    Object.assign(p, { x: right.x + 0.5, y: right.y + 1, hunger: 16500, eatCD: 400 });
    Object.assign(q, { x: left.x + 0.5, y: left.y + 1, sleep: 900, inBed: false, hunger: 500 });
    check(w.gardenPick(g, p) && p.task.x === right.x, "chose the occupied planter");
    until(w, 1500, () => p.hunger < 16500);
    check(!p.dead && w.gardenRoot(g, right), "no meal from the free end");
  });

  test("gardens: a failed walk only delays sowing at that particular spot", () => {
    var { w, g, p, base, add } = town();
    var bed = add(base), [left, , right] = w.gardenPlots(bed);
    p.hunger = 7000; p.eatCD = 300;
    check(w.gardenPick(g, p) && p.task.x === left.x, "missing first job");
    p.task.t = 1200;
    w.pTask(g, p);
    check(!p.task && w.gardenPick(g, p) && p.task.x === right.x, "failed walk blocked the second berry");
    p.task = null;
    g.tick += 1800;
    check(w.gardenPick(g, p) && p.task.x === left.x, "a walk was ruled out forever");
  });

  test("gardens: a berry sealed behind glass does not rule out supper at the other end", () => {
    var { w, g, M, p, base, add } = town();
    for (var x = 0; x < g.gw; x++) w.sandPlace(g, 112 * g.gw + x, M.PLANK);
    var bed = add(base), [left, , right] = w.gardenPlots(bed);
    sim.step(w, 1200);
    check(w.gardenReady(g, left) && w.gardenReady(g, right), "both berries must be ripe");
    for (var dx = -2; dx <= 2; dx++) for (var dy = -4; dy <= 1; dy++)
      if (Math.abs(dx) === 2 || dy === -4) w.sandPlace(g, (left.y + dy) * g.gw + left.x + dx, M.GLASS);
    Object.assign(p, { x: left.x + 3.5, y: left.y + 1, hunger: 16300, tired: 0, task: null, anim: 19, eatCD: 0,
      taskCD: 0, idle: 0, climb: null, rope: null, falling: false, jumping: false, vy: 0, nav: null });
    until(w, 1500, () => p.hunger < 16300);
    check(w.gardenReady(g, left) && !w.gardenReady(g, right), "picked through glass");
  });

  test("gardens: a stung neighbour climbs two flights for the only open flower", () => {
    var { w, g, M, p, base, add } = town();
    var low = add(base), high = add(low), balm = w.gardenPlots(high)[1];
    until(w, 2400, () => w.gardenReady(g, balm));
    w.meadowCut(g, (low.P - 2) * g.gw + low.hx0 + 5, 2);
    Object.assign(p, { x: 65.5, y: 111, task: null, anim: 19, taskCD: 0, idle: 0, climb: null, rope: null,
      falling: false, jumping: false, vy: 0, nav: null, stingUntil: g.tick + 600 });
    sim.step(w, 1);
    check(p.task?.crop === M.BALM && p.task.y === balm.y - w.meadowHeight(M.BALM), "missed distant balm");
    until(w, 590, () => !p.stingUntil);
    check(p.y < low.P && p.thornSafe > g.tick && !w.gardenReady(g, balm), "no cure upstairs");
  });
};
