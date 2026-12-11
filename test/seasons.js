"use strict";

module.exports = function (test, check, sim) {
  test("seasons: summer, winter and thaw follow simulation time across pause, speed and load", function () {
    var w = sim.load(2), g = w.g, air = 20 * g.gw + 50;
    check(!w.isWinter(g), "a new valley should begin in summer");
    var fiveMinutes = 5 * 60 * 60;
    g.tick = fiveMinutes - 1;
    g.paused = true;
    sim.step(w, 6);
    check(!w.isWinter(g), "winter arrived while paused");
    w.gameKey(g, ".");
    check(w.isWinter(g), "a single step did not carry the valley into winter");
    g.speed = 4; g.paused = false;
    sim.step(w, 125);
    check(g.tick === w.SEASON_TICKS + 500 && g.T[air] < 0, "the open air did not cool at 4x");
    var save = w.saveDocument(g), tick = g.tick, cold = g.peasants[0].cold;
    w.gameNew(g);
    check(!w.isWinter(g), "NEW kept the previous winter");
    w.saveLoad(g, save);
    check(g.tick === tick && w.isWinter(g) && g.peasants[0].cold === cold, "loading lost the winter or the peasant’s warmth");
    g.tick = fiveMinutes * 2 - 1;
    check(w.isWinter(g), "winter ended before five minutes had passed");
    sim.step(w, 125);
    check(!w.isWinter(g) && g.T[air] > 15, "the summer air did not thaw");
    delete save.state.seasonTicks;
    save.state.seasonStart = save.state.tick - 13500;   /* halfway through the old winter */
    w.saveLoad(g, save);
    check(w.isWinter(g) && g.tick - g.seasonStart === fiveMinutes * 1.5, "the older winter lost its progress");
    delete save.state.seasonStart;
    w.saveLoad(g, save);
    check(g.seasonStart === g.tick && !w.isWinter(g), "a pre-season save did not get a full first summer");
  });

  test("seasons: roofed rooms heat to 21, hotter air stays hot and the roof itself is outside", function () {
    var w = sim.load(1), g = w.g, h = g.sites.find(s => s.hut), x = h.ix0 + 3;
    var inside = (h.F - 5) * g.gw + x, outside = (h.y0 - 1) * g.gw + x;
    g.T[inside] = -12; g.T[inside + 1] = 45; g.T[outside] = -12;
    w.seasonRooms(g);
    check(g.T[inside] === 21 && g.T[inside + 1] === 45 && g.T[outside] === -12, "thermostat heated the wrong cells");
    for (var y = h.y0; y < h.F; y++) w.sandPlace(g, y * g.gw + x, w.MAT.EMPTY);
    g.T[inside] = -12; w.seasonRooms(g);
    check(g.T[inside] === -12 && !w.seasonInside(g, x, h.F - 1), "the erased roof still offered shelter");
  });

  test("seasons: a cold worker reaches a public glasshouse and leaves fully warm", function () {
    var w = sim.load(3), g = w.g, p = g.peasants[0], floor = 130, x0 = 50;
    w.sandClear(g);
    g.peasants = [p]; g.ducks = []; g.tick = w.SEASON_TICKS;
    for (var x = 0; x < g.gw; x++) w.sandPlace(g, floor * g.gw + x, w.MAT.STONE);
    function glasshouse(left) {
      var plan = [];
      for (var x = left; x <= left + 12; x++) plan.push(w.bE(g, x, floor - 12, w.MAT.GLASS, 1));
      return sim.build(w, w.bNew(g, "glasshouse", null, plan, [left, floor - 12, left + 12, floor - 1], {R: floor - 12}));
    }
    var near = glasshouse(x0);
    glasshouse(110); w.seasonRooms(g);
    Object.assign(p, { x: 80.5, y: floor - 1, dir: 1, home: 0, idle: 0, hunger: 0, cold: 85, anim: 29,
                       task: {kind: "explore", x: 150, y: floor - 1, t: 0} });
    var rested = false;
    for (var t = 0; t < 800; t++) {
      g.tick++; w.pStep(g, p);
      if (t === 0) {
        check(p.task && p.task.kind === "shelter" && p.task.x < 80, "did not choose the nearest reachable warm room");
        near.burning = true; w.seasonRooms(g);
      }
      if (p.task && p.task.resting) {
        check(p.x > 110, "rested in the burning glasshouse");
        rested = true;
      }
      if (rested && !p.task) break;
    }
    check(rested && p.cold === 0 && !p.task && !p.dead, "did not finish warming up in the public building");
  });

  test("seasons: a village works, warms up and gets back to work through a whole winter", function () {
    var w = sim.load(5), g = w.g, villagers = g.peasants.slice();
    var rested = new Set(), backAtWork = new Set();
    g.tick = w.SEASON_TICKS;
    for (var t = 0; t < w.SEASON_TICKS; t++) {
      sim.step(w, 1);
      for (var p of villagers) {
        if (p.task && p.task.kind === "shelter" && p.task.resting) rested.add(p.id);
        else if (rested.has(p.id) && p.task && p.task.kind !== "shelter" && p.task.kind !== "sleep" &&
                 !w.seasonInside(g, Math.floor(p.x), Math.floor(p.y))) backAtWork.add(p.id);
      }
    }
    check(!g.causes.freeze && backAtWork.size === villagers.length, backAtWork.size + " of " + villagers.length + " worked outside after a warming break");
  });

  test("seasons: an unsheltered peasant has a work interval and can freeze before the thaw", function () {
    var w = sim.load(3), g = w.g, p = g.peasants[0], x = 50, y = 100;
    w.sandClear(g); w.seasonRooms(g); g.tick = w.SEASON_TICKS;
    p.x = x + 0.5; p.y = y; p.cold = 0; p.sayT = 10000;
    for (var t = 0; t < w.SEASON_TICKS && !p.dead; t++) {
      w.pHeat(g, p, x, y);
      if (t === 2999) check(p.cold < w.SHELTER_COLD, "needed a warming break before 50 seconds of work");
      g.tick++;
    }
    check(t > 7000 && t < w.SEASON_TICKS && g.causes.freeze === 1, "winter exposure killed at tick " + t);
  });
};
