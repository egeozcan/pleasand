"use strict";

/* getting through the winter (hardy.ts): laying in, a fire on the way, a room given up on, hearths on a slope,
   huddling, a bite brought, a drowned furrow sown and a ring for a freezing swimmer */
module.exports = function (test, check, sim) {
  /* bare stone at row 111, nobody but the folk asked for, in winter */
  function field(seed, count = 1, winter = true) {
    var w = sim.load(seed), g = w.g, M = w.MAT, folk = g.peasants.slice(0, count);
    w.sandClear(g); g.peasants = folk; g.ducks = []; g.tick = winter ? w.SEASON_TICKS : 0;
    for (var x = 0; x < g.gw; x++) w.sandPlace(g, 111 * g.gw + x, M.STONE);
    w.seasonRooms(g);
    folk.forEach((p, i) => Object.assign(p, { x: 100.5 + 21 * i, y: 110, dir: 1, home: 0, hunger: 0, cold: winter ? 82 : 0,
      anim: 29, task: null, logs: 0, coal: 0, kindling: 0, firewood: 0, sheaves: 0, fish: 0, idle: 0, state: "walk", sayT: 0 }));
    return w;
  }
  test("hardy: a winter hearth goes a row down a slope, where it used to find no place at all", function () {
    for (var on of [true, false]) {
      var w = field(5), g = w.g, M = w.MAT, p = g.peasants[0];
      w.eval("HARDY = " + on);
      /* a wall behind them, and the ground stepping down one row in front */
      for (var y = 60; y <= 110; y++) w.sandPlace(g, y * g.gw + 96, M.INERT);
      for (var x = 103; x < g.gw; x++) { w.sandPlace(g, 111 * g.gw + x, M.EMPTY); w.sandPlace(g, 112 * g.gw + x, M.STONE); }
      p.coal = 3;
      var camp = w.seasonLayFire(g, p, [{ x: 100, y: 110, c: 0 }]);
      if (on) check(camp && camp.y === 111 && (camp.x === 105 || camp.x === 106) && w.pCampGround(g, p, camp.x, camp.y, false, true),
        "no hearth a row down the slope: " + JSON.stringify(camp));
      else check(!camp, "the old rule found a hearth it never could");
    }
    w.eval("HARDY = true");
  });

  test("hardy: a winter hearth is never laid by a wooden wall, or four cells off", function () {
    var w = field(5), g = w.g, M = w.MAT, p = g.peasants[0];
    for (var y = 60; y <= 110; y++) { w.sandPlace(g, y * g.gw + 96, M.INERT); w.sandPlace(g, y * g.gw + 108, M.WOOD); }
    p.coal = 3;
    var camp = w.seasonLayFire(g, p, [{ x: 100, y: 110, c: 0 }]);
    check(!camp, "a hearth by the planks: " + JSON.stringify(camp));
    for (var x = 104; x <= 106; x++) for (y = 60; y <= 110; y++) w.sandPlace(g, y * g.gw + 108, M.EMPTY);
    camp = w.seasonLayFire(g, p, [{ x: 100, y: 110, c: 0 }]);
    check(camp && Math.abs(camp.x - 100) >= 5, "a hearth too close to strike from: " + JSON.stringify(camp));
  });

  test("hardy: out of fuel, with nowhere to go, two peasants huddle and chill half as fast, and a lone one still freezes", function () {
    var w = field(3, 2), g = w.g, [a, b] = g.peasants, met = false, mood = "", going = "", said = new Set();
    for (var t = 0; t < 1500; t++) {
      sim.step(w, 1);
      for (var q of [a, b]) {
        if (q.say) said.add(q.say);
        if (q.task?.kind === "huddle" && !q.task.resting) going = going || w.pMood(g, q);
      }
      if (a.huddleUntil > g.tick && b.huddleUntil > g.tick) { met = true; mood = mood || w.pMood(g, a.task?.kind === "huddle" ? a : b); }
    }
    check(met && /huddling with/.test(mood), "they never huddled: " + mood);
    /* (and the one huddled up to, busy with something else, says so too) */
    a.task = { kind: "huddle", who: b.id, resting: true, t: 0 }; b.task = { kind: "chop", x: 150, y: 110, t: 0, act: 0 };
    b.huddleUntil = g.tick + 2;
    check(w.pMood(g, b) === "is sharing warmth with " + a.short, "the partner gave no word of it: " + w.pMood(g, b));
    check(/going to huddle with .*no fire, no room/.test(going), "no word of the walk over: " + going);
    check([...said].some(s => w.P_SAY.huddle.includes(s)), "nothing said on huddling: " + [...said].join(" / "));
    var shared = Math.max(a.cold, b.cold);
    var w2 = field(3, 1), g2 = w2.g, c = g2.peasants[0];
    for (t = 0; t < 1500; t++) sim.step(w2, 1);
    check(shared < c.cold - 80, "huddling made no difference: " + Math.round(shared) + " against " + Math.round(c.cold) + " alone");
    for (t = 0; t < w2.SEASON_TICKS && !c.dead && w2.isWinter(g2); t++) sim.step(w2, 1);
    check(c.dead && g2.causes.freeze === 1, "a lone peasant with nothing to burn and nowhere to go lived through the winter");
    /* (and the two of them together only last longer: the cold still gets them before the thaw) */
    for (t = 0; t < w.SEASON_TICKS && !(a.dead && b.dead) && w.isWinter(g); t++) sim.step(w, 1);
    check(a.dead && b.dead && g.causes.freeze === 2 && g.tick > g2.tick, "huddling saw them through the winter, or did not help at all: " +
      g.tick + " against " + g2.tick);
  });

  test("hardy: a freezing peasant hurries to a fire or a room, and says so", function () {
    for (var on of [true, false]) {
      var w = field(5), g = w.g, M = w.MAT, p = g.peasants[0];
      w.eval("HARDY = " + on);
      w.sandPlace(g, 110 * g.gw + 250, M.WOOD);
      p.task = { kind: "chop", winterFire: true, x: 250, y: 110, t: 0, act: 0, n: 0 };
      var x0 = p.x;
      for (var t = 0; t < 100; t++) { sim.step(w, 1); p.cold = 300; }
      var went = p.x - x0;
      if (on) check(p.task?.winterFire && went > 14, "walked " + went.toFixed(1));
      else check(went < 11, "not slowed by the cold: " + went.toFixed(1));
    }
    w.eval("HARDY = true");
    check(/hurrying to get warm/.test(w.pMood(g, p)), "no word of the hurry to a fire: " + w.pMood(g, p));
    p.task = { kind: "shelter", x: 10, y: 10 }; p.cold = 300;
    check(/hurrying inside/.test(w.pMood(g, p)), "no word of the hurry: " + w.pMood(g, p));
  });

  test("hardy: a harsh forecast brings woodcutting forward, but a hungry villager still eats first", function () {
    for (const [seed, seconds] of [[0, 40], [5, 60], [2, 90]]) {
      const w = field(5, 1, false), g = w.g, p = g.peasants[0];
      g.weatherSeed = seed;
      w.sandPlace(g, 110 * g.gw + 105, w.MAT.WOOD);
      g.tick = w.SEASON_TICKS - seconds * 60 - 1;
      check(!w.hardyLayIn(g, p), "laid in before the forecast");
      g.tick++; p.hunger = w.P_HUNGRY + 1;
      check(!w.hardyLayIn(g, p), "went logging hungry");
      p.hunger = 0;
      check(w.hardyLayIn(g, p) && p.task.stock, "no woodcutting with " + seconds + " seconds left");
      for (let t = 0; t < 100 && !p.firewood; t++) w.pTask(g, p);
      check(p.firewood === 1, "failed to put by a log");
    }
  });

  test("hardy: winter ends an unfinished stockpiling trip without cutting another log", function () {
    const w = field(5, 1, false), g = w.g, p = g.peasants[0], tree = 110 * g.gw + 105;
    w.sandPlace(g, tree, w.MAT.WOOD);
    g.tick = w.SEASON_TICKS - 1;
    check(w.hardyLayIn(g, p) && p.task.stock, "no last trip for wood");
    g.tick++; w.pTask(g, p);
    check(!p.task && !p.firewood && g.m[tree] === w.MAT.WOOD, "stockpiling continued into winter");
  });

  test("hardy: at the end of summer the village lays in firewood and sheaves, and the builders leave the firewood be", function () {
    var w = sim.load(5), g = w.g, M = w.MAT;
    g.know.farm = "TEST";
    sim.step(w, 600);
    g.seasonStart = g.tick - (w.SEASON_TICKS - w.seasonWinter(g).layIn) - 2;
    var stock = new Set(), reaped = new Set(), mood = new Set(), said = new Set(), news = false;
    for (var t = 0; t < w.seasonWinter(g).layIn - 20; t++) {
      sim.step(w, 1);
      for (var p of g.peasants) {
        if (p.say) said.add(p.say);
        if (p.firewood > 0) stock.add(p.id);
        if (p.task?.kind === "layin") { reaped.add(p.id); mood.add(w.pMood(g, p)); }
        if (p.task?.stock) mood.add(w.pMood(g, p));
        check(!(p.firewood > 3), "more than three logs of firewood");
      }
      news = news || g.feed.some(f => f.text.includes("lay in some firewood"));
    }
    check(news, "nobody heard about laying in");
    check(stock.size >= 2, "only " + stock.size + " laid in firewood");
    check([...mood].some(m => m.includes("laying in firewood")), "no word of the firewood: " + [...mood].join(" / "));
    check([...said].some(x => w.P_SAY.layIn.includes(x)), "nobody said a word about the wood: " + [...said].join(" / "));
    var p = g.peasants.find(q => q.firewood > 0);
    check(w.curCarry(p).includes("of firewood"), "the pockets did not show the firewood");
    var logs = p.logs || 0, boards = p.boards || 0;
    p.logs = 0; p.boards = 0;
    check(w.bHas(p, "wood") === 0 && !w.bCarries(p), "firewood counted as building wood");
    p.logs = logs; p.boards = boards;
  });

  test("hardy: a winter fire is laid from firewood, and a summer sheaf is kept for the winter", function () {
    var w = field(5), g = w.g, p = g.peasants[0];
    p.firewood = 3;
    var laid = false;
    for (var t = 0; t < 400 && !laid; t++) {
      sim.step(w, 1);
      if (p.task?.kind === "camp" && p.task.act > 20) laid = true;
    }
    check(laid && p.firewood === 0, "no fire laid from the firewood");
    var w2 = field(5, 1, false), g2 = w2.g, q = g2.peasants[0];
    q.sheaves = 2; q.hunger = 4000;
    w2.pFoodTask(g2, q);
    check(q.sheaves === 2, "a sheaf put by for winter was eaten in summer at hunger 4000");
    g2.tick = w2.SEASON_TICKS + 10;
    w2.pFoodTask(g2, q);
    check(q.sheaves === 1 && q.hunger < 4000, "the sheaf was not eaten in winter");
  });

  test("hardy: a neighbour with a sheaf brings it to somebody starving who could not find food", function () {
    var w = field(5, 2, false), g = w.g, [helper, q] = g.peasants;
    helper.sheaves = 2; q.hunger = 9000; q.eatCD = 400; q.x = 130.5;
    var gave = false, mood = "", before = 0, said = new Set();
    for (var t = 0; t < 600 && !gave; t++) {
      if (!helper.task) w.pPickTask(g, helper);
      if (helper.task?.kind === "bite" && !mood) mood = w.pMood(g, helper);
      before = q.hunger;
      sim.step(w, 1);
      q.eatCD = Math.max(q.eatCD, 1); q.task = null;
      gave = helper.sheaves === 1;
      if (helper.say) said.add(helper.say); if (q.say) said.add(q.say);
    }
    check([...said].some(s => w.P_SAY.bring.includes(s)) && [...said].some(s => w.P_SAY.thanks.includes(s)), "nothing said over the sheaf: " + [...said].join(" / "));
    check(gave && q.hunger <= before - 850, "the sheaf never reached them: hunger " + before + " to " + q.hunger);
    check(/bringing something to eat to/.test(mood) && g.feed.some(f => f.text.includes("something to eat")), "nobody saw it: " + mood);
  });

  test("hardy: food is never handed over through a wall", function () {
    for (var wall of [true, false]) {
      var w = field(5, 2, false), g = w.g, M = w.MAT, [helper, q] = g.peasants;
      if (wall) for (var y = 0; y <= 110; y++) w.sandPlace(g, y * g.gw + 111, M.INERT);
      helper.x = 109.5; q.x = 112.5; q.y = helper.y;
      helper.sheaves = 2; q.hunger = 9000; q.eatCD = 400;
      helper.task = { kind: "bite", who: q.id, x: 112, y: Math.floor(q.y), t: 0 };
      w.hardyBiteTask(g, helper, helper.task);
      check(helper.sheaves === (wall ? 2 : 1), wall ? "a sheaf went through the wall" : "no sheaf handed over in the open");
    }
  });

  test("hardy: at the end of summer a sheaf or three is reaped off a ripe field, and the stalks are left standing", function () {
    var w = sim.load(7), g = w.g, M = w.MAT;
    w.sandClear(g); g.ducks = []; g.know.farm = "TEST";
    function set(x, y, v) { w.sandPlace(g, y * g.gw + x, v); }
    for (var x = 0; x < g.gw; x++) { for (var y = 80; y < 86; y++) set(x, y, M.SAND); set(x, 86, M.STONE); }
    var plan = [];
    for (x = 85; x <= 95; x++) { plan.push(w.bE(g, x, 80, M.SOIL, 0)); if ((x - 85) % 2 === 0) plan.push(w.bE(g, x, 79, M.CROP, 1)); }
    sim.build(w, w.bNew(g, "farm", null, plan, [85, 74, 95, 80], { free: true }));
    for (x = 85; x <= 95; x += 2) { set(x, 78, M.CROP); set(x, 77, M.WHEAT); }
    g.peasants = g.peasants.slice(0, 1);
    var p = g.peasants[0];
    Object.assign(p, { x: 70.5, y: 79, hunger: 0, cold: 0, task: null, firewood: 3, sheaves: 0, chopCD: 0 });
    g.seasonStart = g.tick - (w.SEASON_TICKS - w.seasonWinter(g).layIn) - 2;
    var mood = "", said = new Set();
    for (var t = 0; t < 1500 && p.sheaves < 3; t++) { sim.step(w, 1); if (p.task?.kind === "layin") mood = w.pMood(g, p); if (p.say) said.add(p.say); }
    check(p.sheaves === 3 && /reaping sheaves/.test(mood), "reaped " + p.sheaves + ": " + mood);
    check([...said].some(x => w.P_SAY.reap.includes(x)), "reaped without a word: " + [...said].join(" / "));
    var stalks = g.m.filter(v => v === M.CROP || v === M.WHEAT).length;
    check(stalks >= 12, "the stalks were pulled up with the ears: " + stalks + " cells of wheat left");
  });

  test("hardy: a furrow drowned in fresh water is sown again, and one in brine is not", function () {
    for (var mat of ["WATER", "SALTWATER"]) {
      var w = sim.load(7), g = w.g, M = w.MAT;
      w.sandClear(g); g.ducks = []; g.know.farm = "TEST";
      function set(x, y, v) { w.sandPlace(g, y * g.gw + x, v); }
      for (var x = 0; x < g.gw; x++) { for (var y = 80; y < 86; y++) set(x, y, M.SAND); set(x, 86, M.STONE); }
      var plan = [];
      for (x = 85; x <= 95; x++) { plan.push(w.bE(g, x, 80, M.SOIL, 0)); if ((x - 85) % 2 === 0) plan.push(w.bE(g, x, 79, M.CROP, 1)); }
      var s = sim.build(w, w.bNew(g, "farm", null, plan, [85, 74, 95, 80], { free: true }));
      /* a dam either side, and the near furrows under a puddle */
      set(84, 79, M.STONE); set(96, 79, M.STONE);
      for (x = 85; x <= 88; x++) { set(x, 79, M[mat]); set(x, 78, M.EMPTY); }
      g.peasants = g.peasants.slice(0, 1);
      Object.assign(g.peasants[0], { x: 90.5, y: 79, hunger: 0, cold: 0, task: null });
      var slot = 79 * g.gw + 85;
      if (mat === "SALTWATER") { check(!w.bFree(g, { i: slot, v: M.CROP }), "wheat to be sown in brine"); continue; }
      check(w.bFree(g, { i: slot, v: M.CROP }), "a drowned furrow not to be sown");
      var shown = "";
      for (var t = 0; t < 6000 && g.m[slot] !== M.CROP && g.m[slot] !== M.WHEAT; t++) {
        sim.step(w, 1);
        if (!s.done && s.sow) shown = shown || w.bWhy(g, s);
      }
      var sown = g.m[slot] === M.CROP || g.m[slot] === M.WHEAT;
      check(sown && g.m.includes(M.WATER), "the drowned furrow was not sown, or the water was lost");
      check(/SOWN\)/.test(shown), "the field never said it was to be sown: " + shown);
    }
  });

  test("hardy: a peasant freezing in the water gets the life ring from a chilly neighbour on the bank, task or no task, short of breath or not", function () {
    const H = require("../harness");
    /* (a swimmer kept freezing in a pool, with or without a task, at full breath or short of it; one villager on the bank,
       chilly. hardy: the ring comes every way. without the rules a chilly villager throws none) */
    function ring(task, short, hardy) {
      const h = H.open({ seed: 7 }), w = h.game, g = h.g;
      h.set("HARDY", hardy);
      h.key("c"); h.set("g.peasants", []); h.set("g.ducks", []);
      h.fill(20, 80, 71, 40, "STONE"); h.fill(91, 115, 60, 5, "STONE"); h.fill(151, 80, 80, 40, "STONE"); h.fill(91, 80, 60, 35, "WATER");
      h.key(" "); h.select("PEASANT"); h.tap(80, 71); h.tap(115, 96); h.key(" ");
      const [p, q] = g.peasants;
      g.seasonStart = g.tick - w.SEASON_TICKS;
      let thrown = false;
      for (let t = 0; t < 600 && !thrown; t++) {
        h.step(1);
        q.cold = 200; q.breath = short ? w.P_BREATH - 30 : w.P_BREATH; q.dunkUntil = 0;
        if (!q.rescue) { p.cold = 150; p.idle = 50; p.x = 80.5; }   /* (waiting on the bank, chilly) */
        if (task && !q.task) q.task = { kind: "shelter", x: 10, y: 10 };
        if (!task && !q.rescue) q.task = null;
        if (q.rescue && q.rescue.from === p.id) thrown = true;
      }
      if (!thrown || !hardy) return thrown;
      check(q.rescue.chill && /ring to |hauling /.test(w.pMood(g, p)) && /reaching for the ring|riding a life ring/.test(w.pMood(g, q)),
        "the throw does not show: " + w.pMood(g, p) + " / " + w.pMood(g, q));
      /* (and the chilly thrower keeps hold of the line and hauls them all the way in) */
      let held = 0;
      for (let t = 0; t < 1500 && q.rescue; t++) {
        h.step(1);
        p.cold = 150; q.cold = 200;
        if (q.rescue?.from === p.id) held++;
      }
      check(!q.swimming && g.feed.some(f => /hauled .* ashore/.test(f.text)),
        "not hauled ashore (task " + task + ", short of breath " + short + "): still swimming " + q.swimming + ", held " + held + " ticks");
      return thrown;
    }
    /* (who may throw it: a chilly villager on the way to warmth, not one at a fire or a tree, nor one resting) */
    {
      const h = H.open({ seed: 7 }), w = h.game, g = h.g;
      h.key("c"); h.set("g.peasants", []); h.set("g.ducks", []);
      h.fill(20, 80, 71, 40, "STONE"); h.fill(91, 115, 60, 5, "STONE"); h.fill(151, 80, 80, 40, "STONE"); h.fill(91, 80, 60, 35, "WATER");
      h.key(" "); h.select("PEASANT"); h.tap(80, 71); h.key(" ");
      const p = g.peasants[0];
      h.step(30); p.x = 80.5; p.cold = 150; p.stun = 0;   /* (set down a moment ago: not dizzy now) */
      for (const [k, ok] of [[{ kind: "shelter", x: 10, y: 10 }, true], [{ kind: "camp", winterFire: true, x: 70, y: 70, act: 0 }, true],
        [{ kind: "camp", winterFire: true, x: 70, y: 70, act: 30 }, false], [{ kind: "chop", winterFire: true, x: 70, y: 70, act: 2 }, false],
        [{ kind: "warm", winterFire: true, x: 70, y: 70, builder: 3 }, false], [{ kind: "shelter", x: 10, y: 10, resting: true }, false]]) {
        p.task = k; p.state = "walk";
        check(w.rescueFree(g, p, true) === ok, (ok ? "kept from throwing on " : "called away from ") + JSON.stringify(k));
        check(!w.rescueFree(g, p, false), "a chilly villager may throw under the old rule: " + JSON.stringify(k));
      }
    }
    for (const [task, short] of [[true, false], [true, true], [false, false], [false, true]]) {
      check(ring(task, short, true), "no ring to the freezing swimmer (task " + task + ", short of breath " + short + ")");
      check(!ring(task, short, false), "a chilly villager threw a ring without the rules (task " + task + ", short of breath " + short + ")");
    }
  });

  test("hardy: a room they cannot get to is let be, and the next search goes elsewhere", function () {
    var w = sim.load(5), g = w.g, p = g.peasants[0];
    w.seasonRooms(g);
    var k = { kind: "shelter", x: 0, y: 0 };
    check(!w.hardyStalled(g, p, k, 50), "stalled at once");
    g.tick += 300; check(!w.hardyStalled(g, p, k, 48), "stalled half way");
    g.tick += 300; check(w.hardyStalled(g, p, k, 47), "a walk that got no nearer in ten seconds was not given up");
    k = { kind: "shelter" }; w.hardyStalled(g, p, k, 400); g.tick += 600;
    check(!w.hardyStalled(g, p, k, 300), "a long walk that is getting there was given up");
    var spots = [];
    for (var j = 0; j < g.m.length; j++) if (g.indoor[j]) { var x = j % g.gw, y = (j / g.gw) | 0; if (w.seasonRestSpot(g, x, y)) spots.push({ x, y }); }
    check(spots.length > 0, "no rooms in the village");
    var one = spots[0], other = spots.find(s => Math.abs(s.x - one.x) > 10);
    w.hardyNoRoom(g, p, one.x, one.y);
    check(w.hardyShut(g, p, one.x, one.y) && w.hardyShut(g, p, one.x + 9, one.y), "a room given up on was not let be");
    check(!other || !w.hardyShut(g, p, other.x, other.y), "a room across the village was let be too");
    g.tick += 2401;
    check(!w.hardyShut(g, p, one.x, one.y), "a room was let be for ever");
  });

  test("hardy: version 19 recordings replay without the winter rules", function () {
    const H = require("../harness");
    const h = H.open({ seed: 5 });
    h.set("g.seasonStart", h.g.tick - (h.game.SEASON_TICKS - 1200));   /* the laying in, straight away */
    h.step(1500);
    const sc = h.scenario(), stocked = q => q.g.peasants.some(p => p.firewood > 0);
    check(sc.version >= 20 && stocked(h), "recorded as version " + sc.version + ", or nobody laid in");
    const r = H.open();
    check(r.replay(sc).matches && stocked(r), "the recording did not replay");
    r.replay({ ...sc, version: 19 });
    check(!stocked(r), "a version 19 replay laid in firewood");
    check(r.game.HARDY, "an old replay changed the next game's rules");
  });

  test("hardy: the same village laying in and wintering comes out the same twice", function () {
    const H = require("../harness");
    const run = () => { const h = H.open({ seed: 5, trail: false }); h.g.know.farm = "TEST"; h.g.seasonStart = h.g.tick - (h.game.SEASON_TICKS - 1500); h.step(4000); return h.hash(); };
    const a = run(), b = run();
    check(a === b, "two runs of one seed differ: " + a + " " + b);
  });

  test("hardy: a drowned furrow with nowhere for the water to go is let be, and a pocket handed over never overflows", function () {
    var w = sim.load(7), g = w.g, M = w.MAT;
    w.sandClear(g);
    function set(x, y, v) { w.sandPlace(g, y * g.gw + x, v); }
    for (var x = 80; x <= 90; x++) set(x, 81, M.SOIL);
    set(84, 80, M.WATER); set(83, 80, M.STONE); set(85, 80, M.STONE); set(84, 79, M.PLANT);
    var e = { i: 80 * g.gw + 84, v: M.CROP };
    check(!w.bFree(g, e), "a furrow sealed under a bush was to be sown");
    set(84, 79, M.EMPTY);
    check(w.bFree(g, e), "an open drowned furrow was not to be sown");
    check(w.hardyPocket("ash", 21, 5) === 12 && w.hardyPocket("ash", 9, 3) === 9 && w.hardyPocket("ash", 15, 14) === 14, "ash past the pocket");
    check(w.hardyPocket("firewood", 6, 2) === 3 && w.hardyPocket("stone", 40, 10) === 40, "firewood past three, or stone cut short");
  });

  /* a room at (x, 110) on the bare stone, as far as the room search and the rest are concerned */
  function roomAt(w, x) { w.eval("(function(){ var rs = seasonRestSpot; seasonRestSpot = function (g, a, b) { return (a === " + x + " && b === 110) || rs(g, a, b); }; })()"); }

  test("hardy: a room too far to walk to before freezing: a fire here first; a near one, the walk", function () {
    for (var cold of [600, 100]) {
      var w = field(5), g = w.g, p = g.peasants[0];
      roomAt(w, 250); p.cold = cold; p.logs = 3;
      w.seasonSeek(g, p);
      if (cold === 600) check(p.task?.kind === "camp" && p.task.far && /too far from a roof/.test(w.pMood(g, p)) && w.P_SAY.tooFar.includes(p.say),
        "walked for a far room: " + JSON.stringify(p.task) + " " + w.pMood(g, p) + " / " + p.say);
      else check(p.task?.kind === "shelter", "a fire when there was time to walk: " + JSON.stringify(p.task));
    }
  });

  test("hardy: a room they cannot get any nearer is given up, let be, and a fire looked for instead, and they say so", function () {
    var w = field(5), g = w.g, p = g.peasants[0], said = new Set(), mood = "";
    roomAt(w, 150); p.cold = 150; p.logs = 3;
    w.seasonSeek(g, p);
    check(p.task?.kind === "shelter", "no walk to the room");
    for (var t = 0; t < 900 && !(p.task?.locked); t++) {
      p.x = 100.5; p.cold = 150;   /* (stuck where they stand: a flooded shaft, a bank walked back and forth) */
      sim.step(w, 1);
      if (p.say) said.add(p.say);
    }
    mood = w.pMood(g, p);
    check(p.noRoom && w.hardyShut(g, p, 150, 110) && !w.hardyShut(g, p, 175, 110), "the room was not let be: " + JSON.stringify(p.noRoom));
    check(p.task?.winterFire && p.task.locked && /can't get into that room/.test(mood), "no fire looked for: " + JSON.stringify(p.task) + " " + mood);
    check([...said].some(s => w.P_SAY.noRoom.includes(s)), "they never said: " + [...said].join(" / "));
  });

  test("hardy: a peasant cutting firewood for a winter fire is not called away to a room every half second", function () {
    for (var on of [true, false]) {
      var w = field(5), g = w.g, M = w.MAT, p = g.peasants[0];
      w.eval("HARDY = " + on);
      roomAt(w, 110);
      w.sandPlace(g, 110 * g.gw + 130, M.WOOD);
      p.cold = 150; p.task = { kind: "chop", winterFire: true, x: 130, y: 110, t: 0, act: 0, n: 0 };
      sim.step(w, 60);
      if (on) check(p.task?.kind === "chop" && p.task.winterFire, "called away: " + JSON.stringify(p.task));
      else check(p.task?.kind === "shelter", "the old rule kept the chop: " + JSON.stringify(p.task));
    }
  });

  test("hardy: a village saved before the winter rules loads and lays in, and its pockets stay whole", function () {
    var w = sim.load(5), g = w.g;
    sim.step(w, 600);
    var save = JSON.parse(JSON.stringify(w.saveDocument(g)));
    /* (as the game saved it before hardy.ts: none of its fields) */
    delete save.state.layInNews;
    for (var q of save.state.peasants) { delete q.firewood; delete q.noRoom; delete q.huddleUntil; delete q.biteFrom; }
    w.saveLoad(g, save);
    g.seasonStart = g.tick - (w.SEASON_TICKS - w.seasonWinter(g).layIn) - 2;
    var laid = false;
    for (var t = 0; t < w.seasonWinter(g).layIn + 3000; t++) {
      sim.step(w, 1);
      if (g.peasants.some(q2 => q2.firewood > 0)) laid = true;
    }
    check(laid && g.layInNews != null, "the old village never laid in");
    var bad = g.peasants.filter(q2 => !(q2.firewood == null || (Number.isInteger(q2.firewood) && q2.firewood >= 0 && q2.firewood <= 3)) ||
      !isFinite(q2.cold) || !isFinite(q2.hunger));
    check(!bad.length, "bad pockets after the load: " + bad.map(q2 => q2.name + " " + q2.firewood + " " + q2.cold + " " + q2.hunger).join(", "));
    var fail = w.saveChecks(g).filter(c => !c.ok);
    check(!fail.length, "the loaded village fails its checks: " + JSON.stringify(fail));
  });

  test("hardy: two peasants with a wall between them never count as huddled", function () {
    var w = field(3, 2), g = w.g, M = w.MAT, [a, b] = g.peasants, met = false, tried = false;
    for (var y = 0; y <= 110; y++) w.sandPlace(g, y * g.gw + 111, M.INERT);
    w.seasonRooms(g);
    for (var t = 0; t < 1500; t++) {
      sim.step(w, 1);
      if (a.task?.kind === "huddle" || b.task?.kind === "huddle") tried = true;
      if (a.huddleUntil > g.tick || b.huddleUntil > g.tick) met = true;
    }
    check(tried && !met, tried ? "they huddled through the wall" : "nobody went to huddle at all");
    var w2 = field(3, 1), c = w2.g.peasants[0];
    sim.step(w2, 1500);
    check(Math.min(a.cold, b.cold) > c.cold - 40, "the wall kept the cold off: " + Math.round(a.cold) + "/" + Math.round(b.cold) + " against " + Math.round(c.cold) + " alone");
  });

  test("hardy: a swimmer short of breath in a cave pool ducks under a lip of rock to the air beyond, where they used to drown", function () {
    for (var on of [true, false]) {
      var w = field(5), g = w.g, M = w.MAT, p = g.peasants[0];
      w.eval("HARDY = " + on);
      function set(x, y, v) { w.sandPlace(g, y * g.gw + x, v); }
      /* a pool under a roof of rock, open to a laddered shaft on its right only low down, under a lip */
      for (var x = 84; x <= 107; x++) for (var y = 86; y <= 94; y++) set(x, y, M.STONE);
      for (y = 86; y <= 110; y++) for (x = 84; x <= 88; x++) set(x, y, M.STONE);
      for (x = 89; x <= 107; x++) for (y = 95; y <= 110; y++) set(x, y, x >= 105 && y <= 97 ? M.STONE : M.WATER);
      for (x = 108; x <= 110; x++) for (y = 80; y <= 110; y++) set(x, y, M.LADDER);
      Object.assign(p, { x: 97.5, y: 104, breath: w.P_BREATH - 100, cold: 0 });
      for (var t = 0; t < 900 && !p.dead && p.x < 108; t++) sim.step(w, 1);
      if (on) check(!p.dead && p.x >= 108, "never got out from under the lip: " + p.x.toFixed(1) + "," + p.y.toFixed(1) + " dead " + !!p.dead);
      else check(p.dead || p.x < 108, "the old swim found the way under the lip after all");
    }
    w.eval("HARDY = true");
  });

  test("hardy: a sheaf in the pocket in summer (one put by, or one on its way to a loft) is eaten only when really hungry", function () {
    for (var [winter, hunger, eats] of [[false, 4000, false], [false, 8000, true], [true, 4000, true]]) {
      var w = field(5, 1, winter), g = w.g, p = g.peasants[0];
      Object.assign(p, { sheaves: 2, hunger, cold: 0, eatCD: 0, task: null });
      w.pFoodTask(g, p);
      check((p.sheaves === 1) === eats, (winter ? "winter" : "summer") + " at hunger " + hunger + ": " + (eats ? "kept" : "ate") + " the sheaf");
    }
  });

  test("hardy: a room walk starts its count afresh after a rest in the room, and after a new route the long way round", function () {
    var w = field(5), g = w.g, p = g.peasants[0];
    roomAt(w, 100);
    p.cold = 150; p.task = { kind: "shelter", x: 100, y: 110 };
    sim.step(w, 700);   /* (resting in the room the while) */
    check(p.task?.kind === "shelter" && p.task.resting, "never settled in the room: " + JSON.stringify(p.task));
    p.x = 112.5;   /* (nudged out, and back they go) */
    sim.step(w, 3);
    check(!p.noRoom && p.task?.kind === "shelter", "their own room given up the moment they were nudged out of it: " + JSON.stringify(p.noRoom));
    /* a detour: a route found much the longer way round is a fresh start, a new one about as long is not */
    var k = {}, q = { nav: { at: "a" } };
    check(!w.hardyStalled(g, q, k, 50), "stalled at the first look");
    g.tick += 300; w.hardyStalled(g, q, k, 40);
    q.nav = { at: "b" };
    check(!w.hardyStalled(g, q, k, 80), "a new long way round counted against the old nearest");
    g.tick += 600;
    check(!w.hardyStalled(g, q, k, 60), "twenty cells nearer along the long way, and called stalled");
    q.nav = { at: "c" }; g.tick += 600;
    check(w.hardyStalled(g, q, k, 62), "a fresh route no longer, and no nearer, in ten seconds: not called stalled");
    check(!("navAt" in k) && !("best" in k), "the stall count wrote into pStuck's own fields on the task");
  });

  test("hardy: firewood is back in the bundle when no fire of logs comes of it, or the fire is let be before the logs are on", function () {
    /* no hearth to be had */
    var w = field(5), g = w.g, M = w.MAT, p = g.peasants[0];
    for (var y = 60; y <= 110; y++) { w.sandPlace(g, y * g.gw + 96, M.WOOD); w.sandPlace(g, y * g.gw + 104, M.WOOD); }
    p.firewood = 3;
    var camp = w.seasonCamp(g, p, [{ x: 100, y: 110, c: 0 }]);
    check(p.firewood === 3 && !(p.logs > 0), "no hearth, and the firewood went into the logs: " + p.firewood + "/" + p.logs + " " + JSON.stringify(camp));
    /* a coal fire chosen */
    w = field(5); g = w.g; p = g.peasants[0];
    p.firewood = 1; p.logs = 1; p.coal = 3;   /* (two logs all told: not enough for a fire of them) */
    camp = w.seasonCamp(g, p, [{ x: 100, y: 110, c: 0 }]);
    check(camp && camp.coal, "no coal fire laid: " + JSON.stringify(camp));
    check(p.firewood === 1 && p.logs === 1, "a coal fire kept the firewood as logs: " + p.firewood + "/" + p.logs);
    /* a log fire laid from it, then let be before the stack */
    w = field(5); g = w.g; p = g.peasants[0];
    p.firewood = 3; p.cold = 150;
    camp = w.seasonCamp(g, p, [{ x: 100, y: 110, c: 0 }]);
    check(camp && !camp.coal && !camp.rush && p.logs === 3 && p.firewood === 0, "no log fire from the firewood: " + JSON.stringify(camp));
    /* (a second fire planned before the first is let be: it takes the loan over, logs and all) */
    var again = w.seasonCamp(g, p, [{ x: 100, y: 110, c: 0 }]);
    check(again && p.logs === 3 && p.fwOut === 3 && p.fwStamp === again.fwStamp, "the second fire lost the loan: " + JSON.stringify(again) + " " + p.fwOut);
    p.task = again; sim.step(w, 2);
    check(p.logs === 3 && p.firewood === 0, "the logs were taken back from under the second fire: " + p.firewood + "/" + p.logs);
    p.task = { kind: "chop", x: 150, y: 110, t: 0, act: 0, n: 0 };
    sim.step(w, 2);
    check(p.firewood === 3 && p.logs === 0, "the logs stayed as building wood: " + p.firewood + "/" + p.logs);
    /* (the bundle never past three: logs chopped on top of a loan stay logs when it is paid back) */
    w = field(5); g = w.g; p = g.peasants[0];
    p.firewood = 3; p.cold = 150;
    camp = w.seasonCamp(g, p, [{ x: 100, y: 110, c: 0 }]);
    p.firewood = 2; p.logs = 5; p.cold = 0;   /* (more firewood laid in and logs chopped meanwhile; warm again, so no new fire) */
    p.task = { kind: "chop", x: 150, y: 110, t: 0, act: 0, n: 0 };
    sim.step(w, 2);
    check(p.firewood === 3 && p.logs === 4, "the bundle went past three, or logs were lost: " + p.firewood + "/" + p.logs);
    /* and one that is lit burns them */
    w = field(5); g = w.g; p = g.peasants[0];
    p.firewood = 3; p.cold = 150;
    p.task = w.seasonCamp(g, p, [{ x: 100, y: 110, c: 0 }]);
    for (var t = 0; t < 400 && !(p.task?.act > 20); t++) sim.step(w, 1);
    sim.step(w, 2);
    check(!p.fwOut && p.firewood === 0, "a fire of firewood left a loan behind: " + p.fwOut + " " + p.firewood);
  });

  test("hardy: what a site gives back, and what a leaver hands on, fills a pocket no further than it holds", function () {
    var w = field(5, 2), g = w.g, [p, q] = g.peasants, cap = w.L_POCKET.ash;
    p.ash = 5;
    w.bGiveBack({ stock: { ash: 30, stone: 40 } }, p);
    check(p.ash === cap && p.stone === 40, "a site's leftovers overfilled the pocket, or the stone was capped: " + p.ash + " " + p.stone);
    p.ash = cap + 5;   /* (more than a pocket holds already, from before: never taken away) */
    w.bGiveBack({ stock: { ash: 3 } }, p);
    check(p.ash === cap + 5, "a full pocket was emptied by a hand-back: " + p.ash);
    p.ash = 0; q.ash = cap + 8; q.firewood = 2; p.firewood = 3;
    w.sLeave(g, q);
    check(p.ash === cap && p.firewood === 3, "a leaver overfilled a neighbour's pocket: " + p.ash + " ash, " + p.firewood + " firewood");
  });

  test("hardy: a leaver and a furnace repair respect pockets with or without platforms", function () {
    for (var sky of [true, false]) for (var hardy of [true, false]) {
      var w = field(5, 2), g = w.g, [p, q] = g.peasants;
      w.eval("SKYWARD = " + sky + "; HARDY = " + hardy);
      p.sand = q.sand = 6; p.powder = 1.5; q.powder = 3;
      w.sLeave(g, q);
      check(!q.sand && !q.powder && p.sand === (hardy ? 6 : 12) && p.powder === (hardy ? 4 : 4.5),
        "pockets after leaving: " + p.sand + " sand, " + p.powder + " charges");
      var f = w.bNew(g, "furnace", null, [w.bE(g, 100, 111, w.MAT.STONE, 1)], [100, 111, 100, 111],
        { repair: true, stock: { salt: 8, ash: 15 } });
      p.salt = p.ash = 5;
      w.bFinish(g, f, p);
      check(f.done && !f.repair && !f.stock.salt && !f.stock.ash, "the repair did not finish and empty its pile");
      check(p.salt === (hardy ? 12 : 13) && p.ash === (hardy ? 12 : 20), "repair returned " + p.salt + " salt, " + p.ash + " ash");
    }
  });

  test("hardy: a hand-off during a trip to the furnace leaves the surplus in the store", function () {
    for (var [r, have, want, take] of [["salt", 11, 3, 1], ["ash", 12, 4, 0], ["glass", 10, 8, 2], ["iron", 20, 1.2, 1.2]]) {
      var w = field(5, 2), g = w.g, [p, q] = g.peasants;
      var f = w.bNew(g, "furnace", null, [w.bE(g, 100, 111, w.MAT.STONE, 1)], [100, 111, 100, 111],
        { done: true, sx: 100, sy: 110, stock: { [r]: 8 } });
      p[r] = 0; q[r] = have;
      p.task = { kind: "store", site: f.id, what: r, want, t: 0 };
      w.sLeave(g, q);
      check(p[r] === have, "the leaver did not hand over " + r);
      w.lTaskStore(g, p, p.task);
      check(!p.task && p[r] === have + take && f.stock[r] === 8 - take, r + ": " + p[r] + " carried, " + f.stock[r] + " stored");
    }
  });

  test("hardy: furnace trips recorded before version 27 use the old withdrawal", function () {
    var h = require("../harness").open({ seed: 5 }), p = h.g.peasants[0];
    var f = { id: 510, kind: "furnace", done: true, stock: { salt: 4 }, sx: Math.floor(p.x), sy: Math.floor(p.y), plan: [] };
    h.set("g.sites", [f]);
    h.set("g.peasants[0].task", { kind: "store", site: f.id, what: "salt", want: 3, t: 0 });
    h.set("g.peasants[0].salt", 11);
    h.set("g.peasants[0].y", h.game.mSpotRow(h.g, f));
    h.step(1);
    var sc = h.scenario();
    check(sc.version >= 27 && p.salt === 12, "new trip left " + p.salt + " salt, version " + sc.version);
    h.replay({ ...sc, version: 26 });
    check(h.g.peasants[0].salt === 14 && h.game.STORE_LIMITS, "old trip changed, or its rules leaked");
    check(h.replay(sc).matches && h.g.peasants[0].salt === 12, "new trip did not replay");
  });

  test("hardy: a room up a ledge only a jump reaches is a room for the warm, not for somebody chilled through", function () {
    for (var [cold, on] of [[100, true], [350, true], [450, true], [450, false]]) {
      var w = field(5), g = w.g, M = w.MAT, p = g.peasants[0];
      w.eval("HARDY = " + on);
      /* a step five rows up, a little way off, with the room on it; nothing to burn about */
      for (var x = 120; x < g.gw; x++) for (var y = 106; y <= 110; y++) w.sandPlace(g, y * g.gw + x, M.STONE);
      w.eval("(function(){ var rs = seasonRestSpot; seasonRestSpot = function (g, a, b) { return (a === 130 && b === 105) || rs(g, a, b); }; })()");
      p.cold = cold;
      w.seasonSeek(g, p);
      /* (350: chilly, but they still jump: the room. 450: they will not, so not the room. pTryJump stops at 400) */
      if (cold <= 350 || !on) check(p.task?.kind === "shelter" && p.task.x === 130, (on ? "a peasant who can still jump" : "the old rule") + " found no way up to the room: " + JSON.stringify(p.task));
      else check(!(p.task?.kind === "shelter" && p.task.x === 130), "a chilled peasant sent up a jump they will not make: " + JSON.stringify(p.task));
    }
    w.eval("HARDY = true");
  });

  test("hardy: the inspector says hurrying only on the way, and what they are at once they are at it, with why", function () {
    var w = field(5), g = w.g, p = g.peasants[0];
    p.cold = 300;
    var say = (task) => { p.task = task; return w.pMood(g, p); };
    check(/hurrying to get warm/.test(say({ kind: "chop", winterFire: true, x: 150, y: 110, act: 0 })), "no hurry on the way to the tree");
    check(say({ kind: "chop", winterFire: true, x: 150, y: 110, act: 30 }) === "is cutting firewood for the winter cold", "chopping hidden: " + w.pMood(g, p));
    check(say({ kind: "camp", winterFire: true, x: 105, y: 110, standX: 100, standY: 110, act: 40, damp: true }) === "is striking a light again. damp kindling",
      "striking a light hidden: " + w.pMood(g, p));
    check(say({ kind: "warm", winterFire: true, x: 105, y: 110, builder: 3 }) === "is waiting for the campfire to catch", "waiting hidden: " + w.pMood(g, p));
    check(say({ kind: "camp", winterFire: true, far: true, x: 105, y: 110, act: 0 }) === "is too far from a roof. warming up here first", "the far walk: " + w.pMood(g, p));
    check(say({ kind: "camp", winterFire: true, far: true, x: 105, y: 110, act: 30 }) === "is laying a winter campfire. too far from a roof", "the far fire: " + w.pMood(g, p));
    check(say({ kind: "chop", winterFire: true, locked: true, x: 150, y: 110, act: 30 }) === "is cutting firewood for the winter cold. can't get into that room",
      "the locked chop: " + w.pMood(g, p));
  });

  test("hardy: out in the cold between looks for warmth, nothing is taken up but what keeps them alive, and the looks come sooner", function () {
    var w = field(5), g = w.g, p = g.peasants[0];
    /* (the pick, stubbed: what pPickTask would have handed them) */
    w.eval("window.__pick = pPickTask; window.__give = null; pPickTask = function (g, p) { if (window.__give) p.task = Object.assign({}, window.__give); }");
    for (var [cold, kind, kept, job] of [[300, "fish", false], [300, "explore", false], [300, "chop", true], [300, "eat", true], [100, "fish", true],
      [300, "sleep", false], [300, "loft", true, "meal"], [300, "hlgrain", true], [300, "loft", false, "fill"]]) {
      p.cold = cold; p.task = null;
      w.eval("window.__give = { kind: '" + kind + "', x: 150, y: 110, t: 0, act: 0" + (job ? ", job: '" + job + "'" : "") + " }");
      w.hardyPick(g, p);
      check(!!p.task === kept, "cold " + cold + ", " + kind + (job ? " " + job : "") + ": " + (kept ? "dropped" : "taken up"));
    }
    /* (to bed, for somebody with a home to go to: home is warm) */
    w.eval("window.__home = bHome; bHome = function (g, p) { return { x0: 0 }; }");
    p.cold = 300; p.task = null; w.eval("window.__give = { kind: 'sleep', t: 0 }"); w.hardyPick(g, p);
    check(p.task?.kind === "sleep", "a cold peasant with a home was kept from going to bed");
    w.eval("bHome = window.__home; pPickTask = window.__pick");
    /* nowhere to go and nothing to burn, nobody to huddle with: the next look in 60 ticks that cold, 240 less so */
    for (var [c, gap] of [[300, 60], [100, 240]]) {
      p.cold = c; p.task = null; p.coal = p.logs = p.firewood = p.kindling = 0;
      w.seasonSeek(g, p);
      check(p.shelterRetry === g.tick + gap, "cold " + c + ": next look in " + (p.shelterRetry - g.tick) + ", not " + gap);
    }
  });

  test("hardy: a walk to warmth, that cold, is not broken off for a meal until the hunger is worse than the cold", function () {
    var w = field(5), g = w.g, p = g.peasants[0];
    p.task = { kind: "shelter", x: 150, y: 110 };
    for (var [cold, hunger, keep] of [[300, 11000, true], [300, w.P_STARVE * 0.8, false], [100, 11000, false]]) {
      p.cold = cold; p.hunger = hunger;
      check(w.hardyKeepWalking(p) === keep, "cold " + cold + ", hunger " + Math.round(hunger) + ": keep walking " + !keep);
    }
  });

  test("hardy: fuel that makes no fire here is no reason not to huddle", function () {
    var w = field(5, 2), g = w.g, M = w.MAT, [a, b] = g.peasants;
    /* coal in the pocket, but penned in a gap five cells wide: no hearth is ever laid four cells or nearer (seasonLayFire) */
    for (var y = 40; y <= 110; y++) { w.sandPlace(g, y * g.gw + 96, M.INERT); w.sandPlace(g, y * g.gw + 102, M.INERT); }
    a.coal = 12; a.cold = 300; b.cold = 300; a.x = 98.5; b.x = 100.5;
    w.seasonSeek(g, a);
    check(a.task?.kind === "huddle" && a.task.who === b.id, "the fire came to nothing and no huddle: " + JSON.stringify(a.task));
  });

  test("hardy: a huddle is given up for a fire once there is one to be had, and the inspector says when they are too cold to climb", function () {
    var w = field(5, 2), g = w.g, [a, b] = g.peasants;
    a.cold = b.cold = 300;
    w.seasonSeek(g, a);
    check(a.task?.kind === "huddle", "no huddle to begin with: " + JSON.stringify(a.task));
    w.seasonSeek(g, a);
    check(a.task?.kind === "huddle", "nothing turned up, and the huddle was dropped: " + JSON.stringify(a.task));
    a.logs = 3;   /* (wood to hand: a fire is to be had now) */
    w.seasonSeek(g, a);
    check(a.task?.kind === "camp" && a.task.winterFire, "huddled on with a fire's worth of logs: " + JSON.stringify(a.task));
    /* the tells: dropped everything for warmth; on the way, too cold to climb */
    a.task = null; a.cold = 300;
    check(w.pMood(g, a) === "is freezing. nothing else till they are warm", "no word of the wait: " + w.pMood(g, a));
    a.task = { kind: "shelter", x: 150, y: 110 }; a.cold = 450;
    check(w.pMood(g, a) === "is hurrying inside. too cold to climb now", "no word of the climbs: " + w.pMood(g, a));
    a.cold = 300;
    check(w.pMood(g, a) === "is hurrying inside. half frozen", "the climb word too soon: " + w.pMood(g, a));
  });

  test("hardy: a route search cut down for the cold proves no way to nowhere, and a route is looked for again only when a climb is ahead", function () {
    var w = field(5), g = w.g, M = w.MAT, p = g.peasants[0];
    for (var x = 120; x < g.gw; x++) for (var y = 106; y <= 110; y++) w.sandPlace(g, y * g.gw + x, M.STONE);
    var goal = (x2, y2) => x2 === 130 && y2 === 105;
    /* chilled through: no way up the ledge, twice, and still not proved no way at all (warmer, they can jump it) */
    p.cold = 450;
    w.pathGo(g, p, "ledge", 130, 105, goal); g.tick += 200; w.pathGo(g, p, "ledge", 130, 105, goal);
    check(!(p.nav && p.nav.proved > 0), "a cold-only search proved there was no way: " + JSON.stringify(p.nav && { proved: p.nav.proved, none: p.nav.none }));
    /* warm: the way up, with a jump in it */
    p.cold = 0; p.nav = null;
    check(w.pathGo(g, p, "ledge", 130, 105, goal) > 0 && p.nav.path.some(s => s.m === w.NAV_JUMP), "no jump route up the ledge warm");
    p.cold = 450;
    check(w.hardyReroute(p, p.nav), "chilled through with a jump ahead, and the route kept");
    p.nav.path = p.nav.path.filter(s => s.m !== w.NAV_JUMP);
    check(!w.hardyReroute(p, p.nav), "looked again with no climb ahead");
    p.cold = 0; p.nav.cold = true;
    check(!w.hardyReroute(p, p.nav), "a cold route looked for again on warming up");
  });
};
