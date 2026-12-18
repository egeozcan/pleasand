"use strict";

module.exports = function (test, check, sim) {
  /* Weather seeds with a mild, ordinary and harsh first winter respectively. */
  const mild = 0, ordinary = 5, harsh = 2;

  test("seasons: each valley shuffles winters and later summers without rolling the village dice", function () {
    const H = require("../harness"), orders = new Set();
    for (const seed of [2, 5, 11]) {
      const h = H.open({ seed }), w = h.game, g = h.g, dice = h.loaded.rng.state;
      check(w.seasonStatus(g).name === "SUMMER", "lost the gentle opening");
      const winters = [], summers = [], blocks = new Set();
      for (let i = 1; i <= 24; i++) {
        g.tick = g.seasonStart + i * w.SEASON_TICKS;
        const weather = w.seasonWeather(g);
        (i % 2 ? winters : summers).push(weather.air);
        g.tick += w.SEASON_TICKS - 1;
        check(w.seasonWeather(g) === weather, "changed within season " + i);
        if (i % 6 === 0) {
          blocks.add(winters.join());
          if (i === 6) orders.add(winters.join());
          check(winters.sort().join() === "-2,-6,-8" && summers.sort().join() === "16,20,32", "missing weather");
          winters.length = summers.length = 0;
        }
      }
      check(blocks.size > 1, "same winter order every three years");
      check(h.loaded.rng.state === dice, "forecast used simulation dice");
    }
    check(orders.size > 1, "every valley got the same winter sequence");
  });

  test("seasons: harsh air freezes a pond sooner than mild air", function () {
    function ice(seed) {
      const w = sim.load(5), g = w.g, M = w.MAT;
      w.sandClear(g); g.weatherSeed = seed; g.tick = w.SEASON_TICKS; g.peasants = []; g.ducks = [];
      for (let j = 80 * g.gw; j < 81 * g.gw; j++) {
        w.sandPlace(g, j + g.gw, M.INERT);
        w.sandPlace(g, j, M.WATER);
        /* The same 35 units of heat left to lose before each cell freezes. */
        g.T[j] = 0; g.lat[j] = 35 - w.heatLat(g, j, w.HEAT_LO_L[M.WATER]);
      }
      sim.step(w, 1000);
      return g.m.filter(m => m === M.ICE).length;
    }
    check(ice(harsh) > ice(mild) + 100, "little difference in ice cover");
  });

  test("seasons: forecast, dry cloud and snowfall agree through a save, an old save and NEW", function () {
    const w = sim.load(3), g = w.g, ticks = w.SEASON_TICKS;
    g.weatherSeed = harsh; g.peasants = []; g.tick = ticks - 5400;
    w.seasonStep(g);
    const line = g.feed.find(f => f.key === "layin");
    check(line?.text.includes("harsh winter") && w.seasonStatus(g).name === "SUMMER > HARSH WINTER", "missing forecast");
    g.tick++; w.seasonStep(g);
    check(g.feed.includes(line), "repeated forecast");
    const save = w.saveDocument(g);
    w.gameNew(g);
    check(!g.feed.some(f => f.key === "layin"), "NEW kept the previous forecast");
    w.saveLoad(g, save);
    check(w.seasonStatus(g).name === "SUMMER > HARSH WINTER", "lost forecast");
    g.tick = ticks; w.seasonStep(g);
    check(w.seasonStatus(g).name === "HARSH WINTER" && g.feed.some(f => f.text.includes("come in often")), "forecast missed");
    while (!w.seasonShower(g)) g.tick++;
    check(w.seasonStatus(g).name === "HARSH WINTER CLOUD", "dry cloud called snow");
    g.shower = { start: g.tick, imports: 0, spoken: false, lastDrop: g.tick };
    check(w.seasonStatus(g).name === "HARSH WINTER SNOW", "lost snow or harsh winter");
    const old = w.saveDocument(g);
    delete old.state.weatherSeed;
    w.saveLoad(g, old);
    check(w.seasonStatus(g).name === "WINTER SNOW", "changed old winter midstream");
    g.tick = 2 * ticks;
    const summers = new Set();
    for (let n = 0; n < 3; n++, g.tick += 2 * ticks) summers.add(w.seasonWeather(g).air);
    check(summers.size === 3, "old valley never got varied summers");
    w.gameNew(g);
    check(g.weatherFrom == null && !w.isWinter(g) && !g.feed.some(f => f.text.includes("winter")), "NEW kept the old winter");
  });

  test("seasons: old villages of the same width get distinct repeatable weather seeds", function () {
    const seeds = new Set();
    for (const seed of [2, 5, 11]) {
      const w = sim.load(seed), g = w.g, old = w.saveDocument(g);
      delete old.state.weatherSeed;
      w.saveLoad(g, old);
      const first = g.weatherSeed;
      w.gameNew(g); w.saveLoad(g, old);
      check(g.weatherSeed === first, "reloading changed the old valley's seed");
      seeds.add(first);
    }
    check(seeds.size === 3, "different old valleys shared one weather seed");
  });

  test("seasons: a village loaded during preparations keeps the same winter, work and warmth", function () {
    const H = require("../harness");
    const live = H.open({ seed: 11 }), loaded = H.open({ seed: 3 });
    live.g.seasonStart = 100 - live.game.SEASON_TICKS;
    live.step(10);
    loaded.load(live.saveDoc());
    for (const ticks of [200, 300]) {
      live.step(ticks); loaded.step(ticks);
      check(live.hash() === loaded.hash() && loaded.g.peasants.every((p, i) => p.cold === live.g.peasants[i].cold),
        "saved winter drifted at " + live.g.tick);
    }
  });

  test("seasons: replay detects a changed forecast before the weather reaches the grid", function () {
    const h = require("../harness").open({ seed: 11 });
    h.set("g.seasonStart", -15900); h.set("g.weatherSeed", mild);
    const sc = JSON.parse(JSON.stringify(h.scenario()));
    check(h.replay(sc).matches, "the recorded forecast did not replay");
    sc.ops[1].args.value = harsh;
    check(h.replay(sc).matches === false, "replay accepted a different winter");
  });

  test("seasons: replay keeps the initial climate with other rules off or a midwinter switch", function () {
    for (const mixed of [true, false]) {
      const h = require("../harness").open({ seed: 11 });
      if (mixed) h.set("CURIOS", false);
      h.set("g.seasonStart", -17999); h.step(480);
      if (!mixed) h.set("VARIED_SEASONS", false);
      const sc = h.scenario();
      check(h.replay(sc).matches, "lost the starting climate in version " + sc.version);
    }
  });

  test("seasons: a version 21 winter plays with its original weather and a new recording repeats", function () {
    const h = require("../harness").open({ seed: 7 });
    h.set("g.seasonStart", -17999);
    h.set("g.weatherSeed", harsh); h.step(480);
    const sc = h.scenario(), old = { ...sc, ops: sc.ops.slice(0, 1), version: 21, hash: "25bb4bbe" };  /* recorded at ef95494 */
    check(sc.version >= 22 && sc.hash !== old.hash && h.replay(old).matches && h.game.VARIED_SEASONS, "old winter changed or leaked");
    check(h.replay(sc).matches, "new winter diverged");
  });

  test("seasons: the same peasant goes for warmth sooner in a harsher winter", function () {
    for (const [seed, ticks] of [[mild, 5000], [ordinary, 3200], [harsh, 2000]]) {
      const w = winterCamp(5), g = w.g, p = g.peasants[0];
      g.weatherSeed = seed; p.cold = 0; p.idle = 6000; p.coal = 3;
      let t = 0;
      while (!p.task && t < ticks + 35) { g.tick++; t++; w.pStep(g, p); }
      check(p.task?.winterFire && t >= ticks && t <= ticks + 31, "warmth sought at " + t + " instead of " + ticks);
    }
  });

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
    w.sandClear(g);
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
    const winterAir = w.seasonWeather(g).air;
    weather();
    check(g.T[probe] === w.AMBIENT, "winter blew through a sealed wall");
    w.sandPlace(g, vent, M.EMPTY);
    weather();
    check(g.T[probe] === winterAir, "the open side did not cool the far side of the partition");
    wall(150, 48);
    g.tick = 2 * w.SEASON_TICKS;
    weather();
    check(g.T[probe] === winterAir, "the thaw blew through the repaired wall");
    w.sandPlace(g, vent, M.EMPTY);
    weather();
    check(g.T[probe] === w.seasonWeather(g).air, "the reopened side did not admit summer air");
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

  function winterCamp(seed, count = 1, snow = false) {
    var w = sim.load(seed), g = w.g, M = w.MAT, folk = g.peasants.slice(0, count);
    w.sandClear(g); g.peasants = folk; g.ducks = []; g.tick = w.SEASON_TICKS;
    for (var x = 0; x < g.gw; x++) w.sandPlace(g, 111 * g.gw + x, snow ? M.PACKSNOW : M.STONE);
    w.seasonRooms(g);
    folk.forEach((p, i) => Object.assign(p, { x: 100.5 + 21 * i, y: 110, dir: 1, home: 0, hunger: 0, cold: 82,
      anim: 29, task: null, logs: 0, coal: 0, idle: 0, state: "walk" }));
    return w;
  }

  test("winter camp: a stranded woodcutter cuts three logs, lights them and recovers outdoors", function () {
    var w = winterCamp(5), g = w.g, p = g.peasants[0], M = w.MAT;
    g.weatherSeed = harsh;
    for (var x = 115; x < 120; x++) w.sandPlace(g, 110 * g.gw + x, M.WOOD);
    var cut = false, laid = false, warmAt = -1;
    for (var t = 0; t < 650; t++) {
      sim.step(w, 1);
      if (p.task?.winterFire && p.task.kind === "chop") cut = true;
      if (p.task?.kind === "camp" && p.task.act === 20) {
        laid = p.logs === 0 && g.m.filter(v => v === M.WOOD).length === 5;
      }
      if (warmAt < 0 && p.byFire && p.pose === "handsOut") warmAt = t;
      if (warmAt >= 0 && p.cold === 0) break;
    }
    check(cut && laid && warmAt >= 0 && p.cold === 0 && !p.dead, "did not turn local timber into a warming break");
    check(t - warmAt > 120 && t - warmAt < 300 && !p.task?.winterFire, "unexpected warming break of " + (t - warmAt) + " ticks");
  });

  test("winter camp: a stranded woodcutter works around a thick trunk in a generated valley", function () {
    var w = sim.load(5, { gw: 1088 }), g = w.g, p = g.peasants[0], x = 825, y = 9;
    /* The eastern tree and slope are the village's own. Seal the way west to the huts. */
    for (var row = 0; row < g.gh; row++) w.sandPlace(g, row * g.gw + 750, w.MAT.INERT);
    while (y < g.gh && w.navStand(g, x, y) !== 1) y++;
    Object.assign(p, { x: x + 0.5, y, logs: 0, coal: 0, cold: 84, hunger: 0, tired: 0, task: null, anim: 29, idle: 0 });
    g.seasonStart = g.tick - w.SEASON_TICKS;  /* start in winter without skipping a market day */
    var enough = false, recovering = false;
    for (var t = 0; t < 900 && !recovering; t++) {
      sim.step(w, 1);
      if (p.task?.winterFire && p.task.kind === "camp" && p.logs >= 3) enough = true;
      if (p.pose === "handsOut" && p.byFire && p.cold < 50) recovering = true;
    }
    check(enough && recovering && p.x > 750, "gave up on an exposed tree or never warmed at its fire");
  });

  test("winter camp: two cold neighbours wait for and share a single coal fire", function () {
    var w = winterCamp(3, 2), g = w.g, [builder, guest] = g.peasants;
    builder.coal = 4; guest.logs = 4;
    var waited = false, together = false, recovered = new Set();
    for (var t = 0; t < 600 && recovered.size < 2; t++) {
      sim.step(w, 1);
      if (guest.task?.builder === builder.id) waited = true;
      if (builder.pose === "handsOut" && builder.byFire && guest.pose === "handsOut" && guest.byFire) together = true;
      for (var p of [builder, guest]) if (p.cold === 0) recovered.add(p.id);
    }
    check(waited && together && recovered.size === 2, "the travellers did not share the warming break");
    check(builder.coal === 0 && guest.logs === 4 && g.feed.filter(f => f.text.includes("fire of coal")).length === 1,
      "the guest paid for a second fire or the coal was never lit");
  });

  test("winter camp: an exposed traveller survives to the thaw with fuel and freezes without it", function () {
    for (var fuel of [0, 3]) {
      var w = winterCamp(7), g = w.g, p = g.peasants[0];
      g.tick = 2 * w.SEASON_TICKS - 650; p.cold = 820; p.coal = fuel;
      var warmed = false;
      for (var t = 0; t <= 650 && !p.dead; t++) {
        sim.step(w, 1);
        if (p.byFire && p.cold < 820) warmed = true;
      }
      if (fuel) check(!p.dead && !w.isWinter(g) && warmed && p.coal === 0, "the fire did not carry them to the thaw");
      else check(p.dead && g.causes.freeze === 1 && w.isWinter(g), "survived the same cold on bare rock without fuel");
    }
  });

  test("winter camp: choose nearby bare ground, then retry damp kindling after a save", function () {
    var w = winterCamp(4, 1, true), g = w.g, M = w.MAT, p = g.peasants[0];
    p.logs = 4;
    for (var x = 108; x <= 110; x++) w.sandPlace(g, 111 * g.gw + x, M.STONE);
    w.seasonSeek(g, p);
    check(p.task?.kind === "camp" && p.task.x === 109, "ignored the bare patch a few footsteps off");
    for (x = 108; x <= 110; x++) w.sandPlace(g, 111 * g.gw + x, M.PACKSNOW);
    p.task = null; w.seasonSeek(g, p);
    /* Keep this patch frozen through the first strike. Pick the wet-kindling outcome. */
    for (var n = 0; n < 59; n++) w.pTask(g, p);
    w.eval("(() => { var dice = Math.random; try { Math.random = () => 0.1; pTask(g, g.peasants[0]); } finally { Math.random = dice; } })()");
    check(p.task?.damp && w.P_SAY.dampKindling.includes(p.say) && !p.logs, "the first strike did not hiss out");
    check(g.m.filter(v => v === M.WOOD).length === 4 && !g.m.includes(M.EMBER), "damp fuel vanished or caught on the first strike");
    var save = w.saveDocument(g); w.saveLoad(g, save); p = g.peasants[0];
    for (n = 0; n < 45 && p.task?.kind === "camp"; n++) w.pTask(g, p);
    check(n > 30 && p.task?.kind === "warm" && g.m.includes(M.EMBER) && !p.logs, "did not relight the paid stack after loading");
  });

  test("winter camp: a wall blocks firelight and dousing the embers ends a warming break", function () {
    var w = winterCamp(6), g = w.g, M = w.MAT, p = g.peasants[0], ember = 110 * g.gw + 106;
    p.anim = 32; w.sandPlace(g, ember, M.EMBER);
    w.seasonSeek(g, p); w.pTask(g, p); w.pHeat(g, p, 100, 110);
    check(p.byFire && p.cold < 82, "no heat beside an open fire");
    for (var y = 0; y <= 110; y++) w.sandPlace(g, y * g.gw + 103, M.INERT);
    var before = p.cold; w.pHeat(g, p, 100, 110);
    check(!p.byFire && p.cold > before, "cached heat came through the wall");
    p.task = null; p.coal = 3; w.seasonSeek(g, p);
    check(p.task?.kind === "camp" && p.task.x < 103, "went for a fire behind a sealed wall");
    for (y = 0; y <= 110; y++) w.sandPlace(g, y * g.gw + 103, M.EMPTY);
    p.task = null; w.seasonSeek(g, p); w.pTask(g, p);
    check(p.task?.kind === "warm", "opening the wall did not give access to the fire");
    w.sandPlace(g, ember + 1, M.WATER);
    w.sandTurn(g, ember, 106, 110, M.EMBER);
    check(g.m[ember] !== M.EMBER, "water did not douse the ember");
    for (var n = 0; n < 15 && p.task?.kind === "warm"; n++) w.pTask(g, p);
    check(w.P_SAY.fireOut.includes(p.say) && p.task?.kind === "camp", "missed the loss of the fire or failed to seek warmth again");
  });

  test("winter camp: a sealed tree stays out of axe reach even if the wall appears during the swing", function () {
    var w = winterCamp(5), g = w.g, p = g.peasants[0], M = w.MAT;
    for (var x = 104; x <= 107; x++) w.sandPlace(g, 110 * g.gw + x, M.WOOD);
    w.seasonSeek(g, p);
    check(p.task?.kind === "chop", "no winter woodcutter");
    for (var y = 0; y <= 110; y++) w.sandPlace(g, y * g.gw + 103, M.INERT);
    p.task.act = 11;
    w.pTask(g, p);
    check(p.logs === 0 && g.m[110 * g.gw + 104] === M.WOOD, "the axe reached through the new wall");
    p.task = null; w.seasonSeek(g, p);
    check(!p.task, "a sealed tree was selected for firewood");
    sim.step(w, 120);
    check(p.logs === 0 && g.m.filter(v => v === M.WOOD).length === 4, "ordinary work cut the inaccessible firewood");
  });

  test("winter camp: a blocked stack costs no logs and a wall can interrupt either stroke", function () {
    for (var obstacle of ["smoke", "wall before stacking", "wall before lighting"]) {
      var w = winterCamp(5), g = w.g, p = g.peasants[0], M = w.MAT;
      p.logs = 3; w.seasonSeek(g, p);
      var k = p.task, j = k.y * g.gw + k.x, paid = obstacle === "wall before lighting";
      while (k.act < (paid ? 59 : 19)) w.pTask(g, p);
      if (obstacle === "smoke") {
        for (var slot of [j - 1, j + 1, j - g.gw]) w.sandPlace(g, slot, M.SMOKE);
      } else {
        for (var y = 0; y <= 110; y++) w.sandPlace(g, y * g.gw + 102, M.INERT);
      }
      w.pTask(g, p);
      check(!p.task && p.logs === (paid ? 0 : 3) && g.m.filter(v => v === M.WOOD).length === (paid ? 3 : 0) &&
        !g.m.includes(M.EMBER), "incorrect payment or ignition with " + obstacle);
    }
  });

  test("winter camp: a chilled villager still warms quickly by an indoor fire", function () {
    var w = sim.load(1), g = w.g, p = g.peasants[0], hut = g.sites.find(s => s.hut);
    var x = hut.ix0 + 2, y = hut.F - 1;
    g.tick = w.SEASON_TICKS; w.seasonRooms(g);
    w.sandPlace(g, (y - 4) * g.gw + x + 3, w.MAT.EMBER);
    p.anim = 32; p.cold = 85; w.pHeat(g, p, x, y);
    check(w.seasonInside(g, x, y) && p.cold === 77, "indoor fireside warmth changed");
    w.sandPlace(g, (y - 4) * g.gw + x + 1, w.MAT.STONE);
    w.pHeat(g, p, x, y);
    check(!p.byFire && Math.abs(p.cold - 76.4) < 1e-8, "lost ordinary room warmth or warmed through the wall");
  });

  test("winter camp: an interrupted builder leaves paid fuel and releases the waiting traveller", function () {
    var w = winterCamp(3, 2), g = w.g, [builder, guest] = g.peasants;
    builder.logs = guest.logs = 3;
    sim.step(w, 25);
    check(!builder.logs && guest.task?.builder === builder.id, "no paid stack to interrupt");
    w.peasantGrab(g, builder, true); w.pHeld(g, builder);
    for (var n = 0; n < 16 && guest.task?.builder != null; n++) w.pTask(g, guest);
    check(!builder.task && guest.task?.builder == null && guest.logs === 3 && g.m.filter(v => v === w.MAT.WOOD).length === 3,
      "lost the stack or left the neighbour waiting for the missing builder");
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
    Object.assign(p, { x: 80.5, y: floor - 1, dir: 1, home: 0, idle: 0, hunger: 0, logs: 4, cold: 85, anim: 29,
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
    g.weatherSeed = harsh;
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
    g.weatherSeed = ordinary;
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
