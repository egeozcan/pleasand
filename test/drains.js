"use strict";

module.exports = function (test, check, sim) {
  function village(seed) {
    var w = sim.load(seed), g = w.g;
    g.know.bucket = g.know.dig = "HEDDA";
    for (var p of g.peasants) p.boards = 8;
    return w;
  }
  /* Seed 2 has a shelf of sand just west of the eastern hut. Two turf lips
     and a small WATER spill hold a puddle there, as the player can do. */
  function wetLane() {
    var w = village(2), g = w.g, top = 150;
    for (var x = 137; x <= 143; x++) w.sandPlace(g, (top - 1) * g.gw + x,
      x === 137 || x === 143 ? w.MAT.TURF : w.MAT.WATER);
    return w;
  }
  function drain(g) { return g.sites.find(s => s.kind === "rain drain"); }

  test("rain drains: a natural summer shower supplies a village's first catch", function () {
    var w = village(38), g = w.g, site, shower = false;
    for (var t = 0; t < 5000; t++) {
      sim.step(w, 1);
      if (w.seasonShower(g)) shower = true;
      site = drain(g);
      check(!site || shower, "a drain appeared before the rain");
      if (site && site.rainCaught) break;
    }
    check(site && site.done && site.rainCaught, "the rain never supplied a functioning village drain");
    check(site.plan.some(e => e.v === w.MAT.EMPTY && g.m[e.i] === w.MAT.WATER), "the first catch is empty");
  });

  test("rain drains: a generated village chooses, pays for and builds a working drain under its puddle", function () {
    var w = wetLane(), g = w.g, site, sawWork = false, delivered = false;
    for (var tick = 0; tick < 2400; tick++) {
      sim.step(w, 1);
      site = drain(g);
      if (!site) continue;
      if (!site.done && g.peasants.some(p => p.task && p.task.kind === "build" && p.task.site === site.id)) sawWork = true;
      if (site.stock && site.stock.wood > 0) delivered = true;
      if (site.done && site.rainCaught) break;
    }
    check(site && site.done && sawWork && delivered, "the workers did not plan and finish their own drain");
    check(site.x0 >= 136 && site.x1 <= 144 && site.y0 === 150, "the intake missed the puddle");
    check(site.rainCaught && site.plan.some(e => e.v === w.MAT.EMPTY && g.m[e.i] === w.MAT.WATER), "no water caught");
    check(site.plan.every(e => e.v === w.MAT.EMPTY || g.m[e.i] === e.v), "the grate or lining was left unfinished");
    var grates = site.plan.filter(e => e.v === w.MAT.GRATE);
    check(grates.length === 3 && grates.every(e => w.bPrice(e).n === 1), "the slats were not built from boards");
    check(w.tOwned(g, [grates[0].i + g.gw]), "a puddle worker can bail the sump dry");

    /* Open the lower plug into a covered side channel. Catch the actual water
       on the far side of the lining, then give the outfall a stone stopper. */
    var plug = (site.y1 - 1) * g.gw + site.x0, other = (site.y0 + 1) * g.gw + site.x1;
    for (var dx = 1; dx <= 3; dx++) {
      w.sandPlace(g, plug - dx - g.gw, w.MAT.STONE);
      w.sandPlace(g, plug - dx, w.MAT.EMPTY);
    }
    w.sandPlace(g, plug, w.MAT.EMPTY);
    check(w.tDrainReadout(g, site).endsWith("OUTLET OPEN"), "the open outlet looked like a sound lining");
    var flowed = false;
    for (var n = 0; n < 180 && !flowed; n++) {
      sim.step(w, 1);
      flowed = g.m[plug - 1] === w.MAT.WATER || g.m[plug - 2] === w.MAT.WATER;
    }
    check(flowed, "the stored water could not run out through the opened plug");
    w.sandPlace(g, plug, w.MAT.STONE); w.sandPlace(g, other, w.MAT.EMPTY);
    check(w.tDrainReadout(g, site).endsWith("LINING OPEN"), "the damaged lining looked like a deliberate outfall");
    w.sandPlace(g, grates[0].i, w.MAT.EMPTY);
    check(w.tDrainReadout(g, site).endsWith("MISSING SLAT"), "the uncovered hole was reported as a walking surface");
    w.sandPlace(g, grates[0].i, w.MAT.GRATE);
    var brine = site.plan.find(e => e.v === w.MAT.EMPTY).i;
    w.sandPlace(g, brine, w.MAT.SALTWATER);
    w.bInspect(g, site, g.sites.indexOf(site));
    check(site.repair && w.bNext(g, site, null).i === other, "the player's stopper went on the repair list");
    g.T[brine] = 80;
    check(!w.tDrainWorkSafe(g, site), "someone would repair a scalding sump");
    g.T[brine] = 20;
    var carpenter = g.peasants.find(p => !p.dead);
    Object.assign(carpenter, { x: site.x1 + 0.5, y: site.y0 - 1, boards: 1 });
    w.bJoin(g, carpenter, site);
    for (n = 0; n < 30 && carpenter.task; n++) w.bTaskBuild(g, carpenter, carpenter.task);
    check(site.done && g.m[other] === w.MAT.PLANK && g.m[plug] === w.MAT.STONE, "the repair failed or replaced the stopper");
    check(g.m[brine] === w.MAT.SALTWATER, "the carpenter lost the brine during the repair");
  });

  test("rain drains: a dangerous change to a blueprint cancels work and returns its boards", function () {
    var w = wetLane(), g = w.g, p = g.peasants[6];
    check(w.tGoBail(g, p) && drain(g), "the wet lane did not qualify");
    var s = drain(g), stake = s.plan[0].i, boards = p.boards;
    w.bDeposit(g, p, s);
    check(s.stock.wood && p.boards < boards, "the test needs delivered timber");
    w.sandPlace(g, stake, w.MAT.DRAIN);
    w.bTaskBuild(g, p, p.task);
    check(!drain(g) && !p.task && !g.bmark[stake] && g.m[stake] === w.MAT.DRAIN && p.boards === boards,
      "the worker kept an unsafe claim, lost timber or dug up the player's drain");
  });

  test("rain drains: a pond or another site's earth is never taken for a drain", function () {
    var w = wetLane(), g = w.g, p = g.peasants[6];
    var intake = 149 * g.gw + 140, farm = w.bNew(g, "farm", null, [], [136, 150, 144, 151]);
    w.tGoBail(g, p);
    check(!drain(g), "a drain was dug into the farm");
    w.bRemove(g, g.sites.indexOf(farm)); g.bailT = 0;
    for (var row = 144; row < 149; row++) for (var x = 137; x <= 143; x++) w.sandPlace(g, row * g.gw + x, w.MAT.WATER);
    check(w.tPuddleOf(g, 140, 149, null, null, w.TD_LAKE).length > w.TD_PUDDLE, "the test needs a pond");
    w.tGoBail(g, p);
    check(!drain(g) && g.m[intake] === w.MAT.WATER, "the village tried to drain a pond");
  });
};
