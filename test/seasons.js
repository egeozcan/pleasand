"use strict";

module.exports = function (test, check, sim) {
  test("seasons: a summer shower waters exposed wheat and leaves the roofed room dry", function () {
    var w = sim.load(7), g = w.g, M = w.MAT, roof = 26, floor = 43, wall = g.gw >> 1;
    w.sandClear(g); g.peasants = []; g.ducks = [];
    for (var x = 0; x < g.gw; x++) {
      w.sandPlace(g, (floor + 1) * g.gw + x, M.INERT);
      w.sandPlace(g, floor * g.gw + x, x < wall ? M.INERT : M.SOIL);
      if (x < wall) w.sandPlace(g, roof * g.gw + x, M.INERT);
      else w.sandPlace(g, (floor - 1) * g.gw + x, M.CROP);
    }
    for (var y = roof; y < floor; y++) w.sandPlace(g, y * g.gw + wall, M.INERT);
    g.tick = 1199;
    check(!w.seasonShower(g), "the opening was wet");
    var landed = false, drank = false;
    for (var t = 0; t < 800; t++) {
      w.gameTick(g);
      if (!landed) landed = g.m.subarray((roof - 1) * g.gw, (roof - 1) * g.gw + wall).includes(M.WATER);
      if (drank) continue;
      for (y = floor - 6; y < floor; y++) for (x = wall + 1; x < g.gw; x++) {
        var j = y * g.gw + x;
        if (g.m[j] !== M.CROP || g.m[j - g.gw] !== M.WATER) continue;
        w.cropGrow(g, j, x, y, 0.015);  /* a roll that only grows a stalk with rain on its tip */
        if (g.m[j - g.gw] === M.CROP) drank = true;
      }
    }
    check(landed && drank && !w.seasonShower(g), "the shower never watered the exposed roof and crop, or never cleared");
    for (y = roof + 1; y < floor; y++)
      check(!g.m.subarray(y * g.gw, y * g.gw + wall).includes(M.WATER), "rain spawned inside the room");
  });

  test("seasons: a passing snow cloud leaves a bounded drift that melts in the thaw", function () {
    var w = sim.load(7), g = w.g, M = w.MAT;
    w.sandClear(g); g.peasants = []; g.ducks = [];
    for (var x = 0; x < g.gw; x++) w.sandPlace(g, 50 * g.gw + x, M.STONE);
    g.tick = w.SEASON_TICKS;
    while (!w.seasonShower(g)) w.gameTick(g);
    var start = g.tick, shower = w.seasonShower(g);
    while (g.tick < start + shower.duration + 120) w.gameTick(g);
    function count(v) { return g.m.reduce((n, m) => n + (v === m), 0); }
    var snow = count(M.SNOW);
    check(snow > g.gw / 3 && snow <= Math.ceil(g.gw / 2), "snow cloud left " + snow + " cells");
    check(g.m.subarray(48 * g.gw, 50 * g.gw).includes(M.SNOW), "snow never settled");
    g.tick = w.SEASON_TICKS * 2 - 1;
    for (var t = 0; t < 1450; t++) w.gameTick(g);
    check(count(M.SNOW) < snow && count(M.WATER) + (g.airMoisture || 0) >= snow - count(M.SNOW), "thaw failed to return melting snow as fresh water");
  });

  test("seasons: cold brine, cool water and warm water evaporate between showers", function () {
    var w = sim.load(12), g = w.g, M = w.MAT, gw = g.gw, row = 56 * gw;
    function sample(material, temperature) {
      w.sandClear(g);
      for (var j = row; j < row + 2 * gw; j++) {
        w.sandPlace(g, j, material); g.T[j] = temperature;
      }
      for (j = row + 2 * gw; j < row + 3 * gw; j++) w.sandPlace(g, j, M.INERT);
      for (var tick = 0; tick < 1024; tick += 32) {
        g.tick = tick;
        check(!w.seasonShower(g), "unexpected shower during the clear opening");
        w.seasonStep(g);
      }
      var left = g.m.reduce((n, m) => n + (m === material), 0);
      check(2 * gw - left === g.airMoisture && g.airMoisture > 0, "lost the evaporated water at " + temperature);
      check(g.T.subarray(row + gw, row + 2 * gw).some(t => t < temperature), "the remaining water never cooled");
      if (material === M.SALTWATER)
        check(g.m.reduce((n, m) => n + (m === M.SALT), 0) === g.airMoisture, "evaporating brine lost its salt");
      return g.airMoisture;
    }
    var brine = sample(M.SALTWATER, -10), cool = sample(M.WATER, 5), room = sample(M.WATER, 20), hot = sample(M.WATER, 75);
    check(hot > room && room > cool && cool > brine, "evaporation counts " + [brine, cool, room, hot]);
    g.paused = true; sim.step(w, 60);
    check(g.airMoisture === hot, "evaporation continued while paused");
    w.gameNew(g); check(!g.airMoisture, "NEW kept the previous valley's atmospheric water");
  });

  test("seasons: an open grate admits some air, a capped sump keeps water, and opening a side vent dries it", function () {
    var w = sim.load(3), g = w.g, M = w.MAT, gw = g.gw;
    function sump(full, roof) {
      w.sandClear(g);
      var floor = full ? 52 : 56;
      for (var x = 70; x <= 100; x++) {
        w.sandPlace(g, 50 * gw + x, M.GRATE); w.sandPlace(g, (floor - 1) * gw + x, M.WATER);
        w.sandPlace(g, floor * gw + x, M.INERT);
        if (roof) w.sandPlace(g, 49 * gw + x, M.INERT);
      }
      for (var y = 50; y <= floor; y++) {
        w.sandPlace(g, y * gw + 69, M.INERT); w.sandPlace(g, y * gw + 101, M.INERT);
      }
      return (floor - 1) * gw + 84;
    }
    function dry() { for (var k = 0; k < 512; k++, g.tick += 32) w.seasonEvaporate(g); }
    for (var full of [true, false]) {
      var probe = sump(full, true);
      check(w.cellReadout(g, probe).includes("saturated"), "capped grate exposed water");
      dry(); check(!g.airMoisture, "the capped sump leaked vapor");
      probe = sump(full, false);
      check(w.cellReadout(g, probe).includes("evaporating slowly"), "slats failed to ventilate water");
      dry(); check(g.airMoisture > 0, "no vapor passed through the slats");
    }
    probe = sump(false, true);
    w.sandPlace(g, 52 * gw + 101, M.EMPTY);
    check(w.cellReadout(g, probe).endsWith("evaporating"), "a side vent did not admit free air");
    dry(); check(g.airMoisture > 0, "air through the vent did not dry the sump");
    var moisture = g.airMoisture; w.sandPlace(g, 52 * gw + 101, M.INERT);
    dry(); check(g.airMoisture === moisture, "resealing the vent left a stale path out");
  });

  test("seasons: vapor saved before a shower returns as snow without importing extra water", function () {
    var w = sim.load(12), g = w.g, M = w.MAT, gw = g.gw;
    w.sandClear(g); g.peasants = [];
    for (var x = 0; x < gw; x++) {
      w.sandPlace(g, 50 * gw + x, M.WATER); w.sandPlace(g, 51 * gw + x, M.WATER);
      w.sandPlace(g, 52 * gw + x, M.INERT);
    }
    for (g.tick = 0; g.tick < 4096; g.tick += 32) w.seasonEvaporate(g);
    var before = g.airMoisture, doc = w.saveDocument(g);
    check(before > 10 && w.showerAllowance(g) === 0, "evaporated water opened room for extra rain");
    w.sandClear(g); check(!g.airMoisture, "clearing the valley left its old vapor in the sky");
    w.saveLoad(g, doc); check(g.airMoisture === before, "loading lost the vapor");
    g.tick = w.SEASON_TICKS;
    while (!w.seasonShower(g)) g.tick++;
    var duration = w.seasonShower(g).duration;
    for (var t = 0; t <= duration; t++, g.tick++) w.seasonPrecipitate(g, true);
    var water = g.m.reduce((n, m) => n + (m === M.WATER), 0);
    var snow = g.m.reduce((n, m) => n + (m === M.SNOW), 0);
    check(snow > 0 && snow === before - g.airMoisture && snow + g.airMoisture + water === 2 * gw,
          "the cloud created water or lost vapor");
    check(!g.shower, "spent shower persisted");
  });

  test("seasons: the last drop of an odd-width cloud lands over the edge column in either direction", function () {
    var w = sim.load(7, { gw: 273 }), g = w.g, M = w.MAT;
    w.eval("Math.random = function () { return 0.99; }");
    function crossing(pass, roof) {
      w.sandClear(g); g.peasants = [];
      if (roof) for (var x = 0; x < g.gw; x++) w.sandPlace(g, x, M.INERT);
      g.tick = pass * w.SEASON_TICKS / 2;
      while (!w.seasonShower(g)) g.tick++;
      var duration = w.seasonShower(g).duration;
      for (var t = 0; t <= duration; t++, g.tick++) w.seasonPrecipitate(g, false);
      return g.m.reduce((n, m) => n + (m === M.WATER), 0);
    }
    for (var pass = 0; pass <= 1; pass++) {
      check(crossing(pass, true) === 0, "a drop wrapped underneath a roof");
      check(crossing(pass, false) === Math.ceil(g.gw / 2), "the unpaired edge column missed its drop");
    }
  });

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

  test("seasons: winter reaches the middle of a wide open-sided roof", function () {
    var w = sim.load(2), g = w.g;
    for (var x = 70; x <= 190; x++) w.sandPlace(g, 45 * g.gw + x, w.MAT.INERT);
    g.tick = w.SEASON_TICKS - 1;
    sim.step(w, 640);
    var under = g.T[60 * g.gw + 130], beside = g.T[60 * g.gw + 55];
    check(under < 5 && Math.abs(under - beside) < 6, "air under the roof " + under + "°C, beside it " + beside + "°C");
  });

  test("seasons: a side opening admits weather around a bend until it is sealed", function () {
    var w = sim.load(2), g = w.g, M = w.MAT;
    w.sandClear(g);
    function wall(x, y) { w.sandPlace(g, y * g.gw + x, M.INERT); }
    for (var x = 0; x < g.gw; x++) wall(x, 20);   /* only the valley's side edges are open below this roof */
    for (x = 50; x <= 150; x++) { wall(x, 35); wall(x, 70); }
    for (var y = 35; y <= 70; y++) { wall(50, y); wall(150, y); }
    for (y = 35; y < 65; y++) wall(100, y);
    var probe = 45 * g.gw + 65, vent = 48 * g.gw + 150;
    function weather() { for (var t = 0; t < 480; t++, g.tick++) w.seasonStep(g); }
    g.tick = w.SEASON_TICKS;
    weather();
    check(g.T[probe] === w.AMBIENT, "winter blew through a sealed wall");
    w.sandPlace(g, vent, M.EMPTY);
    weather();
    check(g.T[probe] === w.WINTER_AIR, "the open side did not cool the far side of the partition");
    wall(150, 48);
    g.tick = 2 * w.SEASON_TICKS;
    weather();
    check(g.T[probe] === w.WINTER_AIR, "the thaw blew through the repaired wall");
    w.sandPlace(g, vent, M.EMPTY);
    weather();
    check(g.T[probe] === w.AMBIENT, "the reopened side did not admit summer air");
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
    var chilly = new Set(), warmAgain = new Set(), backAtWork = new Set(), tookBreak = false;
    g.tick = w.SEASON_TICKS;
    for (var t = 0; t < w.SEASON_TICKS; t++) {
      sim.step(w, 1);
      for (var p of villagers) {
        var inside = w.seasonInside(g, Math.floor(p.x), Math.floor(p.y));
        if (p.cold > 0) chilly.add(p.id);
        else if (inside && chilly.has(p.id)) warmAgain.add(p.id);
        if (p.task && p.task.kind === "shelter" && p.task.resting) tookBreak = true;
        if (!inside && warmAgain.has(p.id) && p.task && p.task.kind !== "shelter" && p.task.kind !== "sleep") backAtWork.add(p.id);
      }
    }
    check(tookBreak, "nobody sought shelter through a whole winter");
    check(!g.causes.freeze && backAtWork.size === villagers.length, backAtWork.size + " of " + villagers.length + " worked outside after warming indoors");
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

  test("seasons: a cloud crossing a valley with all its water sealed up passes dry", function () {
    var w = sim.load(2), g = w.g, gw = g.gw, M = w.MAT;
    w.sandClear(g);
    for (var x = 0; x < gw; x++) {
      w.sandPlace(g, 50 * gw + x, M.INERT);
      w.sandPlace(g, 51 * gw + x, M.WATER);
      w.sandPlace(g, 52 * gw + x, M.WATER);
      w.sandPlace(g, 53 * gw + x, M.INERT);
    }
    g.tick = 1200;
    while (w.seasonShower(g)) {
      w.seasonPrecipitate(g, false);
      check(w.seasonStatus(g).name === "SUMMER CLOUD" && !g.shower?.spoken, "a dry cloud was announced as rain");
      g.tick++;
    }
    check(g.feed.some(line => line.text === "the cloud passed over. the sky is clear"), "no dry ending");
    check(g.m.reduce((n, m) => n + (m === M.WATER), 0) === 2 * gw, "the dry pass made it rain");
  });
};
