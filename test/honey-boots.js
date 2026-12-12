"use strict";

var H = require("../harness");

module.exports = function (test, check) {
  function road() {
    var h = H.open({ seed: 7, gw: 272 }), g = h.g, w = h.game;
    h.key("c"); g.peasants = []; g.ducks = [];
    h.fill(45, 80, 76, 2, "STONE");
    var p = w.peasantSpawn(g, 52.5, 79, true);
    p.dir = 1; p.hunger = 0;
    return { h, g, w, p, M: w.MAT, foot: 79 * g.gw + 52 };
  }

  test("honey boots: one real bite per coating, a rinse and a wait before the next", function () {
    var { h, g, w, p, M, foot } = road();
    p.hunger = 4000; p.idle = 100;
    function tread(mat) {
      w.sandPlace(g, foot, mat);
      g.tick++; w.pStep(g, p);
    }
    tread(M.HONEY);
    check(p.hunger === 3301 && g.m[foot] === M.EMPTY && g.hm[foot] === M.EMPTY &&
      g.T[foot] === w.AMBIENT && w.P_SAY.honey.includes(p.say), "a bite must take a cool drop and feed the walker");
    check(p.honeyUntil === g.tick + 480 && w.curLines(g, { k: "p" }, p, 40).some(l => l.l === "BOOTS" && l.t.includes("honey")), "no sticky boots on the card");
    w.peasantsDraw(g);
    check(g.px[foot - 1] === w.P_HONEY_GOLD && g.px[foot + 1] === w.P_HONEY_GOLD, "the boots are invisible");
    g.tick += 470; tread(M.HONEY);
    g.tick += 25; tread(M.HONEY);
    check(g.m[foot] === M.HONEY, "ate twice in one long coating");
    tread(M.SALTWATER);
    check(!p.honeyUntil && w.P_SAY.rinse.includes(p.say), "brine left the boots sticky");
    tread(M.HONEY);
    check(g.m[foot] === M.EMPTY, "could not eat after a rinse and a wait");
    tread(M.WATER); tread(M.HONEY);
    check(g.m[foot] === M.HONEY, "a rinse alone reset the bite cooldown");
    g.tick = p.honeyUntil;
    tread(M.FIZZ);
    check(!g.aux[foot] && !p.jumping && !g.bootFizz, "expired coating set off the fizz");
  });

  test("honey boots: no bites from hot or flying honey, in deep liquid, in a panic or on fire", function () {
    for (var why of ["hot", "rising", "deep", "panic", "fire"]) {
      var { h, g, w, p, M, foot } = road();
      p.hunger = 3000;
      h.place(52, 79, "HONEY");
      if (why === "hot") g.T[foot] = 65;
      if (why === "rising") g.aux[foot] = w.FIZZ_RISE;
      if (why === "deep") h.fill(52, 72, 1, 7, "HONEY");
      if (why === "panic") p.panic = 60;
      if (why === "fire") p.fire = 30;
      g.tick++; w.pStep(g, p);
      check(g.m[foot] === M.HONEY && p.hunger >= 3000, "ate when " + why);
      if (why === "deep") check(p.swimming && p.breath < w.P_BREATH, "a vat of honey gave them air");
      if (why === "fire") check(p.fire > 30, "honey put out the fire");
    }
  });

  test("honey boots: a woodcutter finishes the job with or without a rinse, only sticky boots start a shower", function () {
    for (var rinse of [false, true]) {
      var { h, g, w, p, M } = road();
      h.fill(60, 80, 4, 1, "HONEY");
      if (rinse) h.fill(72, 80, 4, 1, "WATER");
      h.fill(84, 80, 4, 1, "FIZZ");
      h.place(105, 79, "WOOD");
      var job = p.task = { kind: "chop", x: 105, y: 79, t: 0, act: 0, n: 0 };
      h.step(75);
      check(p.task === job && p.honeyUntil > g.tick && g.m.filter(c => c === M.HONEY).length === 4, "a well-fed woodcutter lost the job, ate or missed the honey");
      /* Another pool already bursting when we save. */
      h.fill(110, 80, 6, 1, "FIZZ"); h.place(110, 79, "SALT");
      h.step(5);
      var until = p.honeyUntil, ripple = g.aux.findIndex((a, i) => a && g.m[i] === M.FIZZ);
      check(ripple >= 0, "missing the second pool's ripple");
      var save = JSON.stringify(h.saveDoc()), hops = 0, top = p.y;
      for (var t = 0; t < 250; t++) {
        var jumping = p.jumping;
        h.step(1);
        if (!jumping && p.jumping) hops++;
        top = Math.min(top, p.y);
        check(!p.dead && (p.task === job || p.logs === 1), "lost the job crossing the puddles");
      }
      check(p.logs === 1 && !p.jumping && !p.honeyUntil && hops === (rinse ? 0 : 1), "wrong number of hops or unfinished work");
      var news = g.feed.filter(f => f.key === "bootFizz" && f.pid === p.id);
      if (rinse) check(!news.length && g.m.includes(M.FIZZ), "a rinse failed to stop the reaction");
      else check(news.length === 1 && top < 76 && !g.m.includes(M.FIZZ), "no visible hop, shower or village news");
      var hash = h.hash();
      h.load(save);
      check(g.peasants[0].honeyUntil === until && g.aux[ripple] > 0, "lost the coating or the ripple in the save");
      h.step(250);
      check(h.hash() === hash && g.peasants[0].logs === 1, "a different journey after loading");
    }
  });

  test("honey boots: a walker sets off the fizz but won't hop into a drain beside the path", function () {
    var { h, g, p } = road();
    p.honeyUntil = g.tick + 480; p.idle = 100;
    h.fill(50, 79, 5, 1, "FIZZ"); h.place(53, 76, "DRAIN");
    h.step(20);
    check(g.bootFizz && !p.dead && !p.jumping && !p.fizzHopT, "missed the ripple or hopped into a side drain");
  });

  test("honey boots: a salt ripple also startles a walker, once, only with headroom", function () {
    var { g, w, p, M, foot } = road();
    p.idle = 100;
    function burst() {
      w.sandPlace(g, foot, M.FIZZ); w.sandPrimeFizz(g, foot);
      g.tick++; w.pStep(g, p);
    }
    w.sandPlace(g, foot - 11 * g.gw, M.GLASS); burst();
    check(!p.jumping, "jump through a ceiling");
    w.sandPlace(g, foot - 11 * g.gw, M.EMPTY);
    p.sleep = 10; burst(); check(!p.jumping, "jump while asleep");
    p.sleep = 0; p.stun = 2; burst(); check(!p.jumping, "jump while stunned");
    p.stun = 0; burst();
    check(p.jumping && !g.bootFizz && w.P_SAY.fizz.includes(p.say), "the ripple passed underfoot without a surprise");
    w.sandPlace(g, foot, M.EMPTY);
    for (var t = 0; t < 40 && p.jumping; t++) { g.tick++; w.pStep(g, p); }
    check(!p.jumping && p.y === 79, "failed to land");
    burst(); check(!p.jumping, "hopped twice in a row");
  });
};
