/* =====================================================================
   PLEASAND  --  test/run.js

   does it still work: villages played headless (test/sim.js), with
   some things forced, and checked. run them all, or the ones whose
   names have a word in them:

     node test/run.js
     node test/run.js lift
     node test/run.js -j1 lift      (one at a time, in this process)
     node test/run.js --shard=1/5   (one of five parts, as in CI)

   they run side by side, one process to a core (-jN for N of them),
   the longest first, as long as they took last time (test/.timings.json)
   ===================================================================== */
"use strict";
var ARGS = process.argv.slice(2), JOBS = 0, only, shard = 1, total = 1;
ARGS.forEach(function (a) {
  var m = /^-j(\d+)$/.exec(a);
  if (m) JOBS = +m[1];
  else if (a.startsWith("--shard")) {
    m = /^--shard=([1-9]\d*)\/([1-9]\d*)$/.exec(a);
    if (!m || +m[1] > +m[2] || !Number.isSafeInteger(+m[2])) throw new Error("expected --shard=I/N with 1 <= I <= N");
    shard = +m[1]; total = +m[2];
  } else only = a;
});
var sim = require("./sim.js"), tests = [];
function test(name, fn) { tests.push({ name: name, fn: fn }); }
/* Recorded villages and scripted fire spreads depend on the heat grid and
   random draws. Heat-transfer experiments isolate the heat source under test.
   Each test runs synchronously in its own game instances. */
function withFixture(name, fn, prepare, leafRoofs = false) {
  test(name, function () {
    var harness = require("../harness"), load = sim.load, open = harness.open;
    function fixed(w) { prepare(w); return w; }
    sim.load = (seed, opts) => fixed(load(seed, leafRoofs ? { ...opts, leafRoofs, meadows: false } : opts));
    harness.open = opts => fixed(open(leafRoofs ? { ...opts, leafRoofs, meadows: false } : opts));
    try { fn(); } finally { sim.load = load; harness.open = open; }
  });
}
test.fixedClimate = function (name, fn, recordedVillage) {
  withFixture(name, fn, function (w) {
    require("../harness/loader").useOriginalClimate(expr => w.eval(expr));
    if (recordedVillage) w.eval("PLANT_LIFE = false; TRADER_VISITS = false; SKYWARD = false; HARDY = false; CURIOS = false");
    w.eval("heatReset(g)");
  }, recordedVillage);
};
/* Closed water budgets and scripted village comparisons need the same dry
   ground throughout. Seasons, room heating and peasant jobs still run. */
test.clearSkies = function (name, fn) {
  withFixture(name, fn, w => w.eval("seasonShower = function () { return null; }; seasonEvaporate = function () {}"));
};
/* These regressions play villages recorded before wild plants aged and before peddlers visited. */
test.recordedVillage = function (name, fn) { test.fixedClimate(name, fn, true); };
function check(ok, what) { if (!ok) throw new Error(what); }
function know(g, list) { list.forEach(function (k) { g.know[k] = "TEST"; }); }
function sites(g, kind) { return g.sites.filter(function (s) { return s.kind === kind; }); }
/* n ticks, watching: nobody may spend more than 2500 ticks running on one ladder, or die */
function watch(w, n) {
  var g = w.g, on = {}, rip = g.rip;
  for (var t = 0; t < n; t++) {
    sim.step(w, 1);
    g.peasants.forEach(function (p) {
      on[p.id] = p.climb ? (on[p.id] || 0) + 1 : 0;
      check(on[p.id] < 2500, p.name + " has been on the ladder at " + Math.floor(p.x) + "," + Math.floor(p.y) + " for 2500 ticks");
    });
  }
  check(g.rip === rip, (g.rip - rip) + " died");
}

/* a build task, as bPick makes one */
function btask(site) { return { kind: "build", site: site, t: 0, act: 0, idle: 0, wait: 0 }; }
/* a quiet flat column, its air cleared, for a site built by hand in a test */
function clearSpot(w, at) {
  var g = w.g, x = at, gy = -1, d, xx, y;
  for (d = 0; d < 30 && gy < 30; d++) {
    for (var sd = -1; sd <= 1; sd += 2) {
      x = at + d * sd; if (x < 6 || x >= g.gw - 6) continue;
      gy = w.mGround(g, x); if (gy > 30) break;
    }
  }
  check(gy > 30, "no ground near " + at);
  for (y = gy - 26; y < gy; y++) for (xx = x - 4; xx <= x + 4; xx++) {
    if (xx < 0 || xx >= g.gw || y < 0) continue;
    w.sandPlace(g, y * g.gw + xx, w.MAT.EMPTY);
  }
  return { x: x, gy: gy };
}
test("the soak observer catches duck and peasant cycles without flagging productive work", function () {
  require("./stuck.js").run();
});

test("ducks escape ash on water without getting stuck or dying", function () {
  var ducks = require("../harness/playtests/check.js");
  ducks.ashCycle(false);
  ducks.ashCycle(true);
});

test("ducks trapped below a ceiling time out, but ducks that can surface survive", function () {
  var ducks = require("../harness/playtests/check.js");
  ducks.submergedCeiling(false);
  ducks.submergedCeiling(true);
  ducks.surfacingResetsTimeout();
});

test("a porch light is put up even when the builder is standing under it", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0], spot = clearSpot(w, 200), x = spot.x, gy = spot.gy;
  /* a wall to hang the bracket off, and a lamp in the same column the builder stands in */
  w.sandPlace(g, (gy - 13) * g.gw + x + 1, w.MAT.STONE);
  w.sandPlace(g, (gy - 12) * g.gw + x + 1, w.MAT.STONE);
  var s = w.bNew(g, "lamp", p, [w.bE(g, x, gy - 13, w.MAT.PLANK, 1), w.bE(g, x, gy - 12, w.MAT.LAMP, 2)],
                 [x, gy - 13, x, gy - 12], { side: -1 });
  p.x = x + 0.5; p.y = gy - 1; p.dir = 1; p.boards = 4; p.logs = 0;
  p.task = btask(s.id);
  for (var t = 0; t < 200 && !s.done; t++) w.bTaskBuild(g, p, p.task);
  check(s.done, "the lamp was never built (side " + s.side + ", dir " + p.dir + ", act " + (p.task && p.task.act) + ")");
  check(g.m[(gy - 12) * g.gw + x] === w.MAT.LAMP, "no lantern in the bracket");
});

test("an abseiler hung up on a slab between their body's sample rows pays out no slack and unties, not a rope sagging down through the rock for 900 ticks", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0], spot = clearSpot(w, 210), x = spot.x, gy = spot.gy, Y = gy - 3, t, r, d, worst = 0;
  /* a two-row slab at their middle (pBlocked looks at rows fy, fy-4, fy-7): no lower, and nothing under their feet */
  w.sandPlace(g, (Y - 6) * g.gw + x, w.MAT.STONE);
  w.sandPlace(g, (Y - 5) * g.gw + x, w.MAT.STONE);
  w.sandPlace(g, (Y - 22) * g.gw + x, w.MAT.STONE);
  p.x = x + 0.5; p.y = Y + 0.5; p.vx = p.vy = 0; p.task = null; p.climb = null; p.jumping = false; p.falling = false;
  w.pRopeThrow(g, p, "abseil", x + 0.5, Y - 21, x, Y - 22, 0, true);
  check(p.rope && p.rope.on, "(the test wants them on the rope)");
  for (t = 0; t < 300 && p.rope; t++) {
    r = p.rope; w.pRopeStep(g, p);
    d = Math.sqrt((p.x - r.ax) * (p.x - r.ax) + (p.y - 6 - r.ay) * (p.y - 6 - r.ay));
    worst = Math.max(worst, r.len - d);
  }
  check(Math.floor(p.y) === Y, "(the test wants them held where they are: at " + p.y + ", not " + Y + ")");
  check(!p.rope, "still on the rope after 300 ticks, not getting any lower (" + (p.rope && p.rope.len.toFixed(1)) + " of it paid out)");
  check(worst <= 2, "paid out " + worst.toFixed(1) + " of slack, hanging there");
});

test("great works: a spadeful dug out from under ash right over both shoulders of the hole is not flung into that ash and back into the hole, over and over", function () {
  var w = sim.load(1), g = w.g, M = w.MAT, spot = clearSpot(w, 220), x = spot.x, y = spot.gy - 3, xx, yy;
  g.wAny = true;
  /* (open air all round, for as far as a spadeful flies, and dry stone for it to come down on: not the pond nearby) */
  for (yy = y - 30; yy <= y; yy++) for (xx = x - 40; xx <= x + 40; xx++) w.sandPlace(g, yy * g.gw + xx, M.EMPTY);
  for (xx = x - 40; xx <= x + 40; xx++) w.sandPlace(g, (y + 1) * g.gw + xx, M.STONE);
  w.sandPlace(g, y * g.gw + x, M.ASH);
  w.sandPlace(g, (y - 1) * g.gw + x - 1, M.ASH);
  w.sandPlace(g, (y - 1) * g.gw + x + 1, M.ASH);
  var np = g.np;
  check(!w.bToss(g, y * g.gw + x, 1), "thrown, into the ash over the hole");
  check(g.np === np && g.m[y * g.gw + x] === M.ASH, "(nothing thrown, and the spadeful still where it was)");
  /* (and with the shoulders clear, it flies) */
  w.sandPlace(g, (y - 1) * g.gw + x + 1, M.EMPTY);
  check(w.bToss(g, y * g.gw + x, 1), "not thrown, with the way out clear");
});

test("great works: a slab two rows thick through somebody's middle is in their way (pBlocked, pStiffAt), not slipped between the rows looked at", function () {
  var w = sim.load(1), g = w.g, M = w.MAT, spot = clearSpot(w, 230), x = spot.x, Y = spot.gy - 3;
  g.wAny = true;
  w.sandPlace(g, (Y - 6) * g.gw + x, M.STONE);
  w.sandPlace(g, (Y - 5) * g.gw + x, M.STONE);
  check(w.pBlocked(g, x + 0.5, Y + 0.5), "pBlocked: a slab at rows fy-6 and fy-5 not in the way");
  check(w.pStiffAt(g, x + 0.5, Y + 0.5), "pStiffAt: a slab at rows fy-6 and fy-5 not in the way");
  check(!w.pBlocked(g, x + 0.5, Y - 7.5) && !w.pStiffAt(g, x + 0.5, Y - 7.5), "(standing on it, nothing in the way)");
});

test("a capped ladder is still climbed when the work is within reach of the top", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0], spot = clearSpot(w, 230), x = spot.x, gy = spot.gy, y;
  for (y = gy - 6; y <= gy - 1; y++) { w.sandPlace(g, y * g.gw + x, w.MAT.LADDER); g.aux[y * g.gw + x] = 1; }
  w.sandPlace(g, (gy - 7) * g.gw + x, w.MAT.STONE);
  check(!w.bLadderGoes(g, x, gy - 1), "(the test wants a ladder that goes nowhere)");
  w.sandPlace(g, (gy - 15) * g.gw + x + 1, w.MAT.STONE);
  var s = w.bNew(g, "tower", p, [w.bE(g, x, gy - 15, w.MAT.PLANK, 1)], [x, gy - 15, x, gy - 15], {});
  p.x = x + 0.5; p.y = gy - 1; p.boards = 4;
  p.task = btask(s.id);
  check(w.bReach(g, p, s.plan[0]) === false, "(the test wants the work out of reach on foot)");
  check(w.bLadderReaches(g, x, gy - 1, gy - 15), "(the test wants the ladder to reach the work)");
  w.bTaskBuild(g, p, p.task);
  check(!!p.climb, "the builder would not climb a capped ladder that reaches the work");
});

test("a builder climbs the ladder its own site is still putting up", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0], spot = clearSpot(w, 240), x = spot.x, gy = spot.gy, y;
  for (y = gy - 6; y <= gy - 1; y++) { w.sandPlace(g, y * g.gw + x, w.MAT.LADDER); g.aux[y * g.gw + x] = 1; }
  w.sandPlace(g, (gy - 7) * g.gw + x, w.MAT.STONE);
  w.sandPlace(g, (gy - 20) * g.gw + x + 1, w.MAT.STONE);
  var s = w.bNew(g, "tower", p, [
    w.bE(g, x, gy - 2, w.MAT.LADDER, 1),       /* its own ladder: already placed, and it goes nowhere yet */
    w.bE(g, x, gy - 20, w.MAT.PLANK, 2)
  ], [x, gy - 20, x, gy - 20], {});
  p.x = x + 0.5; p.y = gy - 1; p.boards = 4;
  p.task = btask(s.id);
  check(!w.bLadderGoes(g, x, gy - 1), "(the test wants a ladder that goes nowhere)");
  check(!w.bLadderReaches(g, x, gy - 1, gy - 20), "(the test wants the work out of its reach)");
  w.bTaskBuild(g, p, p.task);
  check(!!p.climb, "the builder would not climb a ladder its own site is putting up");
});

test("a builder climbs past a lower landing to lay turf on the terrace above", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0], M = w.MAT, spot = clearSpot(w, 200), x = spot.x, gy = spot.gy;
  for (var xx = x - 4; xx <= x + 3; xx++) w.sandPlace(g, gy * g.gw + xx, M.STONE);
  for (var y = gy - 12; y < gy; y++) for (xx = x - 1; xx <= x + 1; xx++) {
    var i = y * g.gw + xx;
    w.sandPlace(g, i, M.LADDER); g.aux[i] = xx - (x - 1);
  }
  for (xx = x - 4; xx <= x - 2; xx++) w.sandPlace(g, (gy - 11) * g.gw + xx, M.STONE);
  var e = w.bE(g, x - 2, gy - 12, M.TURF, 1);
  e.ru = 2; e.res = "sand"; e.cost = 1;
  var s = w.bNew(g, "step", p, [e], [x - 2, gy - 12, x - 2, gy - 12], { hill: true });
  s.stock = { sand: 1 };
  p.x = x + 0.5; p.y = gy - 1; p.dir = -1; p.task = btask(s.id);
  check(w.bStepOff(g, x, gy - 1, -1), "the lower landing must be open");
  for (var t = 0; t < 300 && g.m[e.i] !== M.TURF; t++) sim.step(w, 1);
  check(g.m[e.i] === M.TURF, "the builder kept stepping off at the foot of the ladder");
});

test("a route down through a bush is not started from a row too high", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0], spot = clearSpot(w, 220), x = spot.x, gy = spot.gy, y;
  for (y = gy - 4; y <= gy - 1; y++) w.sandPlace(g, y * g.gw + x, w.MAT.PLANT);
  var top = gy - 5, dn = w.navSink(g, x, top);
  check(dn >= 0, "(the test wants a bush to go down through)");
  p.x = x + 0.5; p.y = gy - 7;   /* a couple of rows above the top of it */
  p.nav = { key: "down" + x, path: [{ x: x, y: top, m: 0 }, { x: x, y: dn, m: 8 }], i: 0, t: g.tick, off: 0 };
  var left = w.pathGo(g, p, "down" + x, x, dn, w.pathNear(x, dn, 2, 13, 2));
  check(p.nav.t !== -1e9, "the route was thrown away before they were on top of the bush");
  check(p.nav.i === 0 && left === 2, "the wrong waypoint: " + p.nav.i + " of " + left);
});

test("got on a ladder off a heap a rung or two under the top of it, they step off at the top, not up, stuck and down again for ever", function () {
  var w = sim.load(1), g = w.g, M = w.MAT, p = g.peasants[0], spot = clearSpot(w, 200), x = spot.x, gy = spot.gy, y, xx;
  for (y = gy - 30; y < gy; y++) for (xx = x - 12; xx <= x + 10; xx++) w.sandSet(g, y * g.gw + xx, M.EMPTY);
  for (xx = x - 12; xx <= x + 10; xx++) w.sandSet(g, gy * g.gw + xx, M.STONE);
  /* a ladder twelve up to an upper floor on its left, level with its top rung; a heap of stone on its right, its top two
     rows under the ladder's (a storey's outside ladder with ash heaped against it, in a player's village) */
  for (y = gy - 12; y < gy; y++) for (xx = x - 1; xx <= x + 1; xx++) { w.sandSet(g, y * g.gw + xx, M.LADDER); g.aux[y * g.gw + xx] = xx - (x - 1); }
  for (xx = x - 12; xx <= x - 2; xx++) w.sandSet(g, (gy - 12) * g.gw + xx, M.STONE);
  for (y = gy - 10; y < gy; y++) for (xx = x + 2; xx <= x + 6; xx++) w.sandSet(g, y * g.gw + xx, M.STONE);
  p.x = x + 0.5; p.y = gy - 11; p.dir = 1; p.task = null;
  check(w.bClimbStart(g, p, x, -1), "(the test wants them on the ladder)");
  var t, down = false;
  for (t = 0; t < 400 && p.climb; t++) { w.bClimbStep(g, p); if (p.climb && p.climb.dir > 0) down = true; }
  check(!p.climb && !down, "turned back down (" + t + " ticks, at " + p.x.toFixed(1) + "," + p.y.toFixed(1) + ")");
  check(Math.floor(p.x) === x - 2 && Math.floor(p.y) <= gy - 13, "not off onto the upper floor: at " + p.x.toFixed(1) + "," + p.y.toFixed(1));
});

test("a builder level with work they cannot step off the ladder to looks a few times, rides on to the far end, and the second time gives it up as no way there", function () {
  var w = sim.load(1), g = w.g, M = w.MAT, p = g.peasants[0], spot = clearSpot(w, 200), x = spot.x, gy = spot.gy, y, xx;
  for (y = gy - 40; y < gy; y++) for (xx = x - 4; xx <= x + 10; xx++) w.sandSet(g, y * g.gw + xx, M.EMPTY);
  for (xx = x - 4; xx <= x + 10; xx++) w.sandSet(g, gy * g.gw + xx, M.STONE);
  for (y = gy - 30; y < gy; y++) for (xx = x - 1; xx <= x + 1; xx++) { w.sandSet(g, y * g.gw + xx, M.LADDER); g.aux[y * g.gw + xx] = xx - (x - 1); }
  /* the work: six across from the ladder, held up by a stone, with nothing to stand on between (a gallery whose floor
     has fallen into the cavern under it) */
  w.sandSet(g, (gy - 20) * g.gw + x + 7, M.STONE);
  var s = w.bNew(g, "lamp", p, [w.bE(g, x + 6, gy - 20, M.PLANK, 1)], [x + 6, gy - 20, x + 6, gy - 20], {});
  p.x = x + 0.5; p.y = gy - 1; p.dir = 1; p.boards = 4; p.logs = 0;
  p.task = btask(s.id);
  check(w.bClimbStart(g, p, x, -1), "(the test wants them on the ladder)");
  var t, turns = 0, d = p.climb.dir, held = 0, top = gy;
  /* (the whole of it, as the game plays it: off the ladder at the end of it, and on again, until they give it up) */
  for (t = 0; t < 3000 && p.task; t++) {
    if (p.climb) { w.bClimbStep(g, p); if (p.climb) { held = Math.max(held, p.climb.t); top = Math.min(top, p.y); if (p.climb.dir !== d) { turns++; d = p.climb.dir; } } }
    else { w.bTaskBuild(g, p, p.task); d = p.climb ? p.climb.dir : d; }
  }
  check(!p.task && p.failSite === s.id && s.unreached >= 1, "never gave it up as no way there (turned " + turns + " times, " + t + " ticks)");
  check(held < 1500 && turns <= 10, "on the ladder " + held + " ticks at a go, turning " + turns + " times");
  check(top < gy - 29, "never rode on to the top of it, to look for a way round from there (highest row " + Math.floor(top) + ")");
  /* (and a way off, cleared while they were looking, is taken: a floor put in under the work) */
  for (; t < 14000 && p.climb; t++) w.bClimbStep(g, p);
  p.task = btask(s.id); p.failSite = 0; p.x = x + 0.5; p.y = gy - 1;
  for (xx = x + 2; xx <= x + 6; xx++) w.sandSet(g, (gy - 19) * g.gw + xx, M.STONE);
  check(w.bClimbStart(g, p, x, -1), "(the test wants them on the ladder again)");
  for (t = 0; t < 2500 && p.climb; t++) w.bClimbStep(g, p);
  check(!p.climb && Math.floor(p.y) === gy - 20 && p.x > x + 1, "with a floor to step off onto, they did not (at " + p.x.toFixed(1) + "," + p.y.toFixed(1) + ")");
});

test("a builder does not climb a ladder that goes nowhere", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0], spot = clearSpot(w, 210), x = spot.x, gy = spot.gy, y;
  /* a ladder up into a stone ceiling: no way off at the top */
  for (y = gy - 6; y <= gy - 1; y++) { w.sandPlace(g, y * g.gw + x, w.MAT.LADDER); g.aux[y * g.gw + x] = 1; }  /* (a 1-wide ladder: its middle column) */
  w.sandPlace(g, (gy - 7) * g.gw + x, w.MAT.STONE);
  check(!w.bLadderGoes(g, x, gy - 1), "(the test wants a ladder that goes nowhere)");
  /* something to build, far above, in the same column */
  w.sandPlace(g, (gy - 20) * g.gw + x + 1, w.MAT.STONE);
  var s = w.bNew(g, "tower", p, [w.bE(g, x, gy - 20, w.MAT.PLANK, 1)], [x, gy - 20, x, gy - 20], {});
  p.x = x + 0.5; p.y = gy - 1; p.boards = 4;
  p.task = btask(s.id);
  check(w.bReach(g, p, s.plan[0]) === false, "(the test wants the work out of reach)");
  check(w.bSupported(g, s.plan[0]), "(the test wants a cell that can go in)");
  w.bTaskBuild(g, p, p.task);
  check(!p.climb, "the builder climbed the dead-end ladder at " + x + "," + (gy - 1));
});

test("a ladder that gets them nowhere (its next piece over their heads) is let be a while: not up, stuck, down and up it again for ever", function () {
  var w = sim.load(1), g = w.g, M = w.MAT, G = 170, x = 150, xx, y;
  w.sandClear(g);
  for (xx = 0; xx < g.gw; xx++) for (y = G; y < g.gh; y++) w.sandPlace(g, y * g.gw + xx, M.STONE);
  g.arriveT = 1e9; g.helloT = 0; g.ideaT = 1e9; g.peasants = g.peasants.slice(0, 1); g.ducks = [];
  var p = g.peasants[0];
  /* a ledge nine high, a ladder up the face of it, and a piece of something (stone) over the ladder at head height: a
     great work's ladder, not finished, with a piece of it already in over the top of it (37/0, the organ) */
  for (xx = x + 2; xx < x + 40; xx++) for (y = G - 9; y < G; y++) w.sandPlace(g, y * g.gw + xx, M.STONE);
  for (y = G - 9; y < G; y++) for (xx = x - 1; xx <= x + 1; xx++) { w.sandPlace(g, y * g.gw + xx, M.LADDER); g.aux[y * g.gw + xx] = xx - x + 1; }
  w.sandPlace(g, (G - 10) * g.gw + x, M.STONE);
  check(w.bLadderGoes(g, x, G - 1), "(the test wants a ladder that looks as if it goes somewhere)");
  p.x = x + 0.5; p.y = G - 1; p.dir = 1; p.task = null; p.ladNo = null;
  /* walking into the face of the ledge: up the ladder (pStepX) */
  check(w.bLadderUp(g, p, x, G - 1), "(the test wants them up the ladder)");
  var t;
  for (t = 0; t < 400 && p.climb; t++) w.bClimbStep(g, p);
  check(!p.climb && Math.floor(p.y) === G - 1, "(the test wants them stuck, and back down: at " + p.y.toFixed(1) + ")");
  check(p.ladNo && p.ladNo[x] > g.tick, "the ladder that got them nowhere is not let be: " + JSON.stringify(p.ladNo));
  check(!w.bLadderUp(g, p, x, G - 1), "straight back up the ladder that got them nowhere");
  /* (and after a while, another go: somebody may have moved the piece since) */
  g.tick = p.ladNo[x] + 1;
  check(w.bLadderUp(g, p, x, G - 1), "the ladder is let be for ever");
  p.climb = null;
  /* (held up a while on the way up a ladder, and then on up it: that hold-up is not counted against the next one) */
  w.sandPlace(g, (G - 10) * g.gw + x, M.EMPTY); p.x = x + 0.5; p.y = G - 1; p.ladNo = null;
  check(w.bClimbStart(g, p, x, -1), "(the test wants them on the ladder)");
  p.climb.stuck = 50; w.bClimbStep(g, p);
  check(p.climb && p.climb.stuck === 0, "on up the ladder, and the hold-up still counted: " + (p.climb && p.climb.stuck));
  p.climb = null;
});

test("great works: a builder going up a shaft for work off one side is not let off at a landing on the other side partway up, to walk back over the shaft and fall down it", function () {
  var w = sim.load(1), g = w.g, M = w.MAT, G = 170, x = 150, L = G - 12, xx, y;
  w.sandClear(g);
  g.wAny = true;
  for (xx = 0; xx < g.gw; xx++) for (y = G; y < g.gh; y++) w.sandPlace(g, y * g.gw + xx, M.STONE);
  g.arriveT = 1e9; g.helloT = 0; g.ideaT = 1e9; g.peasants = g.peasants.slice(0, 1); g.ducks = [];
  /* a shaft up from the floor, a landing on the left at L, and the gallery on the right a row higher, its floor at L */
  for (y = G - 30; y < G; y++) for (xx = x - 1; xx <= x + 1; xx++) { w.sandPlace(g, y * g.gw + xx, M.LADDER); g.aux[y * g.gw + xx] = xx - x + 1; }
  for (y = L + 1; y < G; y++) for (xx = x - 12; xx <= x - 2; xx++) w.sandPlace(g, y * g.gw + xx, M.STONE);
  for (y = L; y < G; y++) for (xx = x + 2; xx <= x + 12; xx++) w.sandPlace(g, y * g.gw + xx, M.STONE);
  check(w.bStepOff(g, x, L, -1) && !w.bStepOff(g, x, L, 1) && w.bStepOff(g, x, L - 1, 1), "(the test wants a landing on the left at L, and the right one row up)");
  var p = g.peasants[0];
  function on(side) { p.x = x + 0.5; p.y = L + 0.5; p.dir = -1; p.task = { kind: "build" }; p.climb = { x: x, dir: -1, t: 0, y0: G - 1, stuck: 0, side: side }; }
  on(1);
  check(!w.bClimbOffTop(g, p, x, L) && p.climb, "off at the landing on the far side from the work, partway up: " + p.x);
  check(w.bClimbOffTop(g, p, x, L - 1) && Math.floor(p.x) === x + 2, "not off on the work's side a row up: " + p.x);
  /* (riding on past the work, or no work to one side: off at the first landing, as before) */
  on(1); p.climb.ride = true;
  check(w.bClimbOffTop(g, p, x, L) && Math.floor(p.x) === x - 2, "riding on, and not off at the landing");
  on(0);
  check(w.bClimbOffTop(g, p, x, L) && Math.floor(p.x) === x - 2, "no work to one side, and not off at the landing");
  /* (at the top of it, nowhere further up: off either side) */
  on(1); w.sandPlace(g, (L - 9) * g.gw + x, M.STONE);
  check(w.bClimbOffTop(g, p, x, L) && Math.floor(p.x) === x - 2, "at the top of the ladder, and not off it");
  /* (a plain village gets off as it always has) */
  w.sandPlace(g, (L - 9) * g.gw + x, M.LADDER); g.aux[(L - 9) * g.gw + x] = 1;
  on(1); g.wAny = false;
  check(w.bClimbOffTop(g, p, x, L) && Math.floor(p.x) === x - 2, "a plain village kept on the ladder");
});

test("great works: a leap is not tried, or routed, under something hard hanging over the gap (a lamp's bracket over a door): it stops them every time", function () {
  var w = sim.load(1), g = w.g, M = w.MAT, G = 170, x = 150, xx, y;
  w.sandClear(g);
  g.wAny = true;
  for (xx = 0; xx < g.gw; xx++) for (y = G; y < g.gh; y++) w.sandPlace(g, y * g.gw + xx, M.STONE);
  g.arriveT = 1e9; g.helloT = 0; g.ideaT = 1e9; g.peasants = g.peasants.slice(0, 1); g.ducks = [];
  /* a pit three wide and deep, the far side level with this one, and a plank over it, eight up from their feet. they
     leap from its lip, x (a foot on the edge of it holds them up there) */
  for (y = G; y < G + 12; y++) for (xx = x + 1; xx <= x + 3; xx++) w.sandPlace(g, y * g.gw + xx, M.EMPTY);
  x++;
  var plank = (G - 9) * g.gw + x + 1;
  w.sandPlace(g, plank, M.PLANK);
  var p = g.peasants[0];
  function leaps() {
    var out = [];
    w.navEdges(g, x, G - 1, function (ex, ey, c, m) { if (m === w.NAV_LEAP) out.push(ex + "," + ey); });
    return out;
  }
  function tries() { p.x = x + 0.5; p.y = G - 1; p.dir = 1; p.jumping = false; p.vy = 0; p.fire = 0; p.cold = 0; return w.pTryLeap(g, p, x, G - 1); }
  check(!tries(), "leapt at the gap with the plank over it");
  check(!leaps().length, "a route leaps under the plank: " + leaps());
  w.sandPlace(g, plank, M.EMPTY);
  check(tries(), "(the test wants a leap over the gap with nothing over it)");
  check(leaps().length, "(the test wants a route over the gap with nothing over it)");
  /* (a plain village leaps as it always has) */
  w.sandPlace(g, plank, M.PLANK); g.wAny = false;
  check(tries(), "a plain village no longer leaps it");
});

test("water washing through a broken bridge does not announce repairs that never happened", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0], x = 30, y = 30, plan = [];
  for (var d = 0; d < 5; d++) plan.push(w.bE(g, x + d, y, w.MAT.PLANK, 2));
  var s = sim.build(w, w.bNew(g, "bridge", p, plan, [x, y, x + 4, y], {})), hole = plan[2];
  g.feed = [];
  w.sandSet(g, hole.i, w.MAT.EMPTY);
  w.bInspect(g, s, g.sites.indexOf(s));
  check(s.repair && !s.done, "the broken bridge was not reopened");
  for (var wave = 0; wave < 3; wave++) {
    w.sandSet(g, hole.i, w.MAT.WATER);
    p.task = { kind: "build", site: s.id, t: 0, idle: 0 };
    w.bTaskBuild(g, p, p.task);
    check(!s.done && s.repair, "water alone finished the repair on wave " + wave);
    check(!g.feed.some(function (f) { return /as good as new/.test(f.text); }), "announced a repair without replacing the missing plank");
    w.sandSet(g, hole.i, w.MAT.EMPTY);
    if (s.done) w.bInspect(g, s, g.sites.indexOf(s));
  }
  p.boards = 1;
  w.bPlace(g, s, hole, p);
  w.bTaskBuild(g, p, p.task);
  check(s.done && !s.repair, "replacing the plank did not finish the repair");
  check(g.feed.filter(function (f) { return /as good as new/.test(f.text); }).length === 1, "the real repair was not announced once");
});

test("construction waits for liquids and fire, but leaves permanent obstacles and underwater digging alone", function () {
  var w = sim.load(1), g = w.g, e = w.bE(g, 30, 30, w.MAT.PLANK, 2), s = { plan: [e] };
  [w.MAT.WATER, w.MAT.SALTWATER, w.MAT.OIL, w.MAT.ACID, w.MAT.LAVA, w.MAT.FIRE, w.MAT.EMBER].forEach(function (v) {
    w.sandSet(g, e.i, v);
    check(!w.bFinished(g, s), "temporary material " + v + " finished construction");
  });
  w.sandSet(g, e.i, w.MAT.STONE);
  check(w.bFinished(g, s), "builders should leave permanent rock alone");
  w.sandSet(g, e.i, w.MAT.PLANK);
  check(w.bFinished(g, s), "the finished plank was not recognised");
  e.v = w.MAT.EMPTY; e.dry = true;
  w.sandSet(g, e.i, w.MAT.SAND);
  w.sandSet(g, e.i - g.gw, w.MAT.WATER);
  check(w.bFinished(g, s), "builders should not dig up an underwater pond floor");
});

test("water standing where a board goes is waited on, then shoved aside; water shut in is let be, and the rest finishes", function () {
  var w = sim.load(1), g = w.g, M = w.MAT, p = g.peasants[0], x = 30, y = 30, dx, dy, k;
  function waterAbout() { var n = 0; for (var yy = y - 6; yy <= y + 6; yy++) for (var xx = x - 6; xx <= x + 6; xx++) if (g.m[yy * g.gw + xx] === M.WATER) n++; return n; }
  for (dy = -6; dy <= 6; dy++) for (dx = -6; dx <= 6; dx++) w.sandSet(g, (y + dy) * g.gw + x + dx, M.EMPTY);
  /* a cell of water in a stone cup, open at the top, where a plank goes */
  [[-1, 0], [1, 0], [0, 1], [-1, 1], [1, 1]].forEach(function (d) { w.sandSet(g, (y + d[1]) * g.gw + x + d[0], M.STONE); });
  var e = w.bE(g, x, y, M.PLANK, 2), s = w.bNew(g, "bridge", p, [e], [x, y, x, y], {});
  w.sandSet(g, e.i, M.WATER);
  var before = waterAbout();
  check(!w.bFree(g, e) && !w.bFinished(g, s), "a board went in where water stands, without waiting");
  check(w.bSoak(g, s), "water where a board goes is not being waited on");
  g.tick += w.B_SOAK + 1;
  w.bSoak(g, s);
  check(w.bFree(g, e), "after the wait, the board still cannot go in");
  /* (run off before anybody came, and back: waited on afresh) */
  w.sandSet(g, e.i, M.EMPTY); w.bSoak(g, s);
  check(!e.wet && !e.soak, "a wait that had run its course was kept after the water ran off");
  w.sandSet(g, e.i, M.WATER); w.bSoak(g, s);
  check(!w.bFree(g, e), "water come back is not waited on afresh");
  g.tick += w.B_SOAK + 1; w.bSoak(g, s);
  p.boards = 1;
  w.bPlace(g, s, e, p);
  check(g.m[e.i] === M.PLANK, "the board did not go in where the water was");
  check(waterAbout() === before, "the water was lost, not shoved aside (" + before + " before, " + waterAbout() + " after)");
  check(!e.wet && !e.soak, "the wait is not started afresh for next time");
  /* the same, shut in: stone all round it */
  w.sandSet(g, e.i, M.WATER);
  w.sandSet(g, e.i - g.gw, M.STONE);
  for (k = 0; k < 2; k++) { w.bSoak(g, s); g.tick += w.B_SOAK; }
  w.bSoak(g, s);
  p.boards = 1;
  w.bPlace(g, s, e, p);
  check(g.m[e.i] === M.WATER, "water shut in was shoved somewhere");
  check(w.bFinished(g, s), "a site with nothing left but a cell of water shut in is not finished");
  check(!w.bOk(g, e), "the cell left under water is counted as built");
  check(!w.bSoak(g, s), "water shut in, and let be, is still being waited on");
  /* oil, a slick on a pond under a bridge: the same. lava: never (it would only set the board alight) */
  var e2 = w.bE(g, x + 3, y, M.PLANK, 2), s2 = w.bNew(g, "bridge", p, [e2], [x + 3, y, x + 3, y], {});
  w.sandSet(g, e2.i, M.OIL); w.sandSet(g, e2.i - g.gw, M.EMPTY);
  w.bSoak(g, s2); g.tick += w.B_SOAK + 1; w.bSoak(g, s2);
  p.boards = 1;
  w.bPlace(g, s2, e2, p);
  check(g.m[e2.i] === M.PLANK, "the board did not go in where the oil was");
  w.sandSet(g, e2.i, M.LAVA);
  check(!w.bSoak(g, s2), "lava where a board goes is waited on to be shoved aside");
});

test("a site is stuck only when nothing has changed: a stroke that moves nothing is not progress", function () {
  var w = sim.load(1), g = w.g, M = w.MAT, p = g.peasants[0], spot = clearSpot(w, 200), x = spot.x, gy = spot.gy;
  /* a cell of water shut in with stone, where a plank goes, flagged to go in under water: the water has nowhere to go */
  var j = (gy - 1) * g.gw + x + 2;
  [j - 1, j + 1, j - g.gw, j + g.gw].forEach(function (i) { w.sandSet(g, i, M.STONE); });
  w.sandSet(g, j, M.WATER);
  var e = w.bE(g, x + 2, gy - 1, M.PLANK, 1), s = w.bNew(g, "lamp", p, [e], [x + 2, gy - 1, x + 2, gy - 1], {});
  e.wet = true;
  p.x = x + 0.5; p.y = gy - 1; p.dir = 1; p.logs = 0; p.boards = 4;
  s.nothing = 5;
  p.task = btask(s.id);
  for (var t = 0; t < 60 && !e.wait; t++) w.bTaskBuild(g, p, p.task);
  check(e.wait > g.tick, "(the test wants a stroke at water with nowhere to go)");
  check(s.nothing === 5, "a stroke that put nothing in counted as progress");
  w.sandSet(g, j, M.EMPTY); e.wait = 0;
  p.task = btask(s.id);
  for (t = 0; t < 200 && !s.done; t++) w.bTaskBuild(g, p, p.task);
  check(s.done && s.nothing === 0, "a site built at last still counts its old stalls against it (" + s.nothing + ")");
});

test("a house taken as done with some of it never up is let be a while: no news of it, then another go, quietly", function () {
  var w = sim.load(1), g = w.g, M = w.MAT, p = g.peasants[0], x = 30, y = 30, k, plan = [];
  g.peasants.forEach(function (q) { q.task = null; });
  for (k = 0; k < 6; k++) plan.push(w.bE(g, x + k, y, M.PLANK, 1));
  var s = sim.build(w, w.bNew(g, "house", p, plan, [x, y, x + 5, y], { F: y + 1, ix0: x + 1, ix1: x + 4, iy0: y - 9 }));
  w.sandSet(g, plan[5].i, M.EMPTY);   /* (never put up) */
  s.done = false; s.last = g.tick - 30000;
  g.tick = Math.ceil((g.tick + 1) / 120) * 120;
  w.buildStep(g);
  check(s.done && plan[5].letBe > g.tick, "a house mostly up, untouched for ages, was not taken as done with the rest let be");
  g.feed = [];
  w.bInspect(g, s, g.sites.indexOf(s));
  check(s.done && !g.feed.some(function (f) { return /fixing/.test(f.text); }), "taken as done, and straight away opened again for what was never up");
  g.tick = plan[5].letBe + 1;
  w.bInspect(g, s, g.sites.indexOf(s));
  check(s.repair && s.quiet, "when the while was up, what was never up was not gone back to, quietly");
  check(!g.feed.some(function (f) { return /fixing/.test(f.text); }), "going back to what was never up was news");
  /* (but a wall knocked out of it as well is news) */
  s.done = true; s.repair = s.quiet = false;
  w.sandSet(g, plan[2].i, M.EMPTY);
  w.bInspect(g, s, g.sites.indexOf(s));
  check(s.repair && !s.quiet && g.feed.some(function (f) { return /fixing/.test(f.text); }), "real damage on top of it was not news");
  /* (a quiet go at it, given up on again, and then real damage: that is news, and so is the end of it) */
  s.quiet = true; s.last = g.tick - 30000;
  g.tick = Math.ceil((g.tick + 1) / 120) * 120;
  w.buildStep(g);
  check(s.done && !s.quiet, "taken as done again, still quiet");
  /* (and once it is up after all, it is an ordinary cell again) */
  p.boards = 4;
  w.bPlace(g, s, plan[5], p);
  /* (a field taken as done is not let be: it is sown again as it always was) */
  var c = w.bE(g, x, y + 8, M.CROP, 1), f = w.bNew(g, "farm", p, [w.bE(g, x, y + 9, M.SOIL, 0), c], [x, y + 8, x, y + 9], { free: true });
  f.repair = f.sow = true; f.last = g.tick - 30000;
  g.tick = Math.ceil((g.tick + 1) / 120) * 120;
  w.buildStep(g);
  check(f.done && !c.letBe, "a field taken as done had its wheat let be, unsown, for a good long while");
});

test("a house mended in stone takes only as much stone as there is, and gives up waiting for stone that never comes", function () {
  var w = sim.load(1), g = w.g, M = w.MAT, p = g.peasants[0], q = g.peasants[1], x = 30, y = 30, k, plan = [];
  know(g, ["masonry"]);
  g.peasants.forEach(function (o) { o.stone = 0; o.task = null; });
  for (k = 0; k < 40; k++) plan.push(w.bE(g, x + k, y, M.PLANK, 1));
  var s = sim.build(w, w.bNew(g, "house", p, plan, [x, y, x + 39, y], { F: y + 1, ix0: x + 1, ix1: x + 38, iy0: y - 9 }));
  q.stone = 6;   /* (twelve cells' worth) */
  for (k = 0; k < 20; k++) w.sandSet(g, plan[k].i, M.EMPTY);
  w.bInspect(g, s, g.sites.indexOf(s));
  var bricks = plan.filter(function (e) { return e.v === M.BRICK; }).length;
  check(s.repair && bricks === 12, bricks + " cells to go back in stone, with stone in hand for 12");
  /* a builder with wood, and the next cell stone: turned away, time after time, while the stone stays in q's pocket */
  p.boards = 40; p.logs = 0; p.stone = 0;
  plan.forEach(function (e) { if (e.v === M.PLANK) w.sandSet(g, e.i, M.PLANK); });   /* (the wood is up: only the stone is to come) */
  for (k = 0; k <= w.B_NOSTONE && plan.some(function (e) { return e.v === M.BRICK; }); k++) {
    p.failSite = 0; p.task = btask(s.id); p.task.dep = true;
    w.bTaskBuild(g, p, p.task);
  }
  check(!plan.some(function (e) { return e.v === M.BRICK && !w.bOk(g, e); }), "the rest never went over to wood, with the stone never coming");
  check(q.stone === 6, "(the test wants the stone left where it was)");
});

test("paying for a cell: half on the pile and half in the pocket pays for it, as it reckons it can", function () {
  var w = sim.load(1), g = w.g, M = w.MAT, p = g.peasants[0];
  var e = w.bE(g, 30, 30, M.PLANK, 1), s = w.bNew(g, "bridge", p, [e], [30, 30, 30, 30], {});
  s.stock = { wood: 0.5 }; p.boards = 0.5; p.logs = 0;
  check(w.bCanPay(g, p, s, e), "(the test wants it affordable, the two together)");
  check(w.bPay(g, p, s, e), "affordable, the pile and the pocket together, and not paid for");
  check(s.stock.wood === 0 && p.boards === 0, "paid wrong: pile " + s.stock.wood + ", pocket " + p.boards);
  s.stock = { wood: 0.25 }; p.boards = 0.25;
  check(!w.bCanPay(g, p, s, e) && !w.bPay(g, p, s, e) && s.stock.wood === 0.25 && p.boards === 0.25, "short, and paid for anyway, or something taken");
  /* (and nobody says "noplate": there are words for being short of it) */
  check(w.P_SAY.noplate && w.P_SAY.nobell, "nothing to say when short of plate or a bell");
});

test("the readout says nobody can get to a site only when somebody has tried and could not", function () {
  var w = sim.load(1), g = w.g, M = w.MAT, p = g.peasants[0];
  g.peasants.forEach(function (o) { o.task = null; o.boards = 0; o.logs = 0; });
  var e = w.bE(g, 30, 30, M.PLANK, 1), s = w.bNew(g, "bridge", p, [e], [30, 30, 30, 30], {});
  w.sandSet(g, e.i + g.gw, M.STONE);
  g.peasants[2].boards = 4;
  check(/WAITING FOR WOOD/.test(w.bWhy(g, s)), "somebody with wood somewhere else is \"" + w.bWhy(g, s) + "\"");
  s.unreached = 1;
  check(/NOBODY CAN GET TO IT/.test(w.bWhy(g, s)), "tried, and could not get there, is \"" + w.bWhy(g, s) + "\"");
  g.peasants[2].boards = 0; s.stock = { wood: 1 };
  check(/NOBODY CAN GET TO IT/.test(w.bWhy(g, s)), "everything it needs on its pile, and nobody can get to it, is \"" + w.bWhy(g, s) + "\"");
});

test("stairs, a ladder or a bridge are not planned through a cell somebody else's plan has still to fill", function () {
  var w = sim.load(1), g = w.g, M = w.MAT, p = g.peasants[0];
  var a = w.bE(g, 30, 30, M.PLANK, 1);
  w.bNew(g, "house", p, [a], [30, 30, 30, 30], {});
  check(w.bPlanClash(g, [w.bE(g, 30, 30, M.STAIRS, 1)]), "a stair planned into a house's wall still to go up");
  check(!w.bPlanClash(g, [w.bE(g, 31, 30, M.STAIRS, 1)]), "a stair beside it is a clash");
  /* (a mark left behind by a plan that let the cell go is nobody's) */
  g.bmark[30 * g.gw + 33] = 1;
  check(!w.bPlanClash(g, [w.bE(g, 33, 30, M.STAIRS, 1)]), "a mark nobody's plan has a cell under is a clash");
});

test("a scarecrow by a field at the very edge of the valley keeps its arms in the valley", function () {
  var w = sim.load(1), g = w.g, M = w.MAT, p = g.peasants[0], G = 60, x, y;
  for (x = 0; x <= 14; x++) { for (y = G - 10; y < G; y++) w.sandSet(g, y * g.gw + x, M.EMPTY); w.sandSet(g, G * g.gw + x, M.SAND); }
  var f = w.bNew(g, "farm", p, [w.bE(g, 4, G, M.SOIL, 0), w.bE(g, 5, G, M.SOIL, 0)], [4, G - 1, 5, G], { free: true, G: G });
  p.x = 8.5; p.y = G - 1; p.boards = 0; p.logs = 0;
  check(w.iPlanScarecrow(g, p), "(the test wants a scarecrow planned by the field)");
  var s = g.sites.filter(function (q) { return q.kind === "scarecrow"; })[0];
  s.plan.forEach(function (e) { var ex = e.i % g.gw; check(Math.abs(ex - s.px) <= 2, "a cell of the scarecrow at column " + ex + ", its post at " + s.px); });
  check(f, "");
});

test("a field dug up for something takes the whole stalk with it, and stray wheat where a ladder goes is pulled up", function () {
  var w = sim.load(1), g = w.g, M = w.MAT, p = g.peasants[0], x = 40, y = 40, k;
  for (var dy = -12; dy <= 2; dy++) for (var dx = -2; dx <= 4; dx++) w.sandSet(g, (y + dy) * g.gw + x + dx, M.EMPTY);
  w.sandSet(g, (y + 1) * g.gw + x, M.SOIL);
  for (k = 0; k < 6; k++) w.sandSet(g, (y - k) * g.gw + x, M.WHEAT);
  w.sandSet(g, (y - 2) * g.gw + x, M.EMPTY);   /* (a gap in it) */
  var f = w.bNew(g, "farm", p, [w.bE(g, x, y + 1, M.SOIL, 0), w.bE(g, x, y, M.CROP, 1)], [x, y, x, y + 1], { free: true });
  w.mDigUpFields(g, x - 1, x + 1, "");
  check(g.sites.indexOf(f) < 0, "(the field is not dug up)");
  for (k = 0; k < 6; k++) check(g.m[(y - k) * g.gw + x] !== M.WHEAT, "wheat left standing " + k + " up, after the field went");
  /* and a stalk where a ladder goes, in nobody's field: in the way, and pulled up */
  w.sandSet(g, (y - 4) * g.gw + x + 2, M.WHEAT);
  var e = w.bE(g, x + 2, y - 4, M.LADDER, 1);
  check(w.bFree(g, e), "stray wheat where a ladder goes is not cleared");
  var s = w.bNew(g, "ladder", p, [e], [x + 2, y - 4, x + 2, y - 4], {});
  w.bDig(g, s, e, p);
  check(g.m[e.i] !== M.WHEAT, "the stray wheat was not pulled up");
  /* but wheat in a field is the field's */
  var f2 = w.bNew(g, "farm", p, [w.bE(g, x + 3, y + 1, M.SOIL, 0), w.bE(g, x + 3, y, M.CROP, 1)], [x + 3, y - 8, x + 3, y + 1], { free: true });
  w.sandSet(g, (y - 1) * g.gw + x + 3, M.WHEAT);
  check(!w.bFree(g, w.bE(g, x + 3, y - 1, M.LADDER, 1)), "wheat in a field was pulled up for somebody's ladder");
  check(f2, "");
});

test("a village that knows how sinks a mine, digs it out, and can climb out of it", function () {
  var w = sim.load(1), g = w.g;
  know(g, ["farm", "dig", "mine"]);
  watch(w, 6000);
  var m = sites(g, "mine")[0];
  check(m && m.done, "no mine dug in 6000 ticks");
  check(g.found.stone > 50, "only " + g.found.stone + " stone came up");
  for (var y = m.S; y <= m.B; y++) check(g.m[y * g.gw + m.col] === w.MAT.LADDER, "no ladder at row " + y + " of the shaft");
});

test("galleries go out from the bottom of the shaft, and what is in the rock comes up", function () {
  var w = sim.load(2), g = w.g;
  know(g, ["farm", "dig", "mine"]);
  watch(w, 16000);
  check(sites(g, "tunnel").length >= 2, "only " + sites(g, "tunnel").length + " galleries");
  check(g.found.coal + g.found.ore + g.found.gold > 0, "nothing but stone came up: " + JSON.stringify(g.found));
});

test("a mine worked out along the bottom opens an upper level, dug from the ladder by somebody from a way off", function () {
  var w = sim.load(1), g = w.g, p = null, k;
  know(g, ["farm", "dig", "mine", "lift"]);
  for (k = 0; k < g.peasants.length && !sites(g, "mine").length; k++) { p = g.peasants[k]; w.mPlanMine(g, p); }
  var m = sim.build(w, sites(g, "mine")[0]);
  check(w.mUpper(m), "(the test wants a shaft deep enough for an upper level)");
  p.iron = 9;
  check(w.mPlanLift(g, p), "no lift on the mine");
  sim.build(w, sites(g, "lift")[0]);
  m.out = { "1": true, "-1": true };
  check(!w.mWorkedOut(m), "a mine with an upper level still to come counted as worked out");
  p.task = null;
  check(w.mPlanTunnel(g, p), "no gallery planned on the upper level");
  var t = sites(g, "tunnel")[0];
  check(t.lv === 1 && t.B === m.B - w.M_LEVEL, "the gallery is not on the upper level");
  p.x = m.col + 40.5; p.y = w.mGround(g, Math.floor(p.x)) - 1; p.climb = null;
  for (k = 0; k < 3000 && !t.done; k++) {
    sim.step(w, 1);
    if (!p.task || p.task.site !== t.id) { p.task = btask(t.id); p.failSite = 0; }
  }
  check(t.done, "the upper gallery was never dug (" + t.plan.filter(function (e) { return !w.bOk(g, e); }).length + " cells left)");
  m.out = { "1": true, "-1": true };
  check(w.mWorkedOut(m), "a mine worked out on both levels still counts as being worked");
});

test("a builder who cannot find a way to an upper gallery from its shaft, nor from the foot of it, gives it up after a lap or two of the ladder, in a village with great works going on; a plain village's rides on", function () {
  function run(wAny) {
    var w = sim.load(1), g = w.g, p = null, k, x, y;
    know(g, ["farm", "dig", "mine", "lift"]);
    for (k = 0; k < g.peasants.length && !sites(g, "mine").length; k++) { p = g.peasants[k]; w.mPlanMine(g, p); }
    var m = sim.build(w, sites(g, "mine")[0]);
    p.iron = 9; w.mPlanLift(g, p); sim.build(w, sites(g, "lift")[0]);
    m.out = { "1": true, "-1": true }; p.task = null;
    check(w.mPlanTunnel(g, p), "(the test wants a gallery on the upper level)");
    var t = sites(g, "tunnel")[0], dir = t.x0 > m.col ? 1 : -1, far = dir > 0 ? t.x1 : t.x0;
    /* all but the top of the far end of it dug out, and the floor under it gone, down to the foot of the shaft: what is
       left is out of reach of the ladder, and of anywhere to stand (an upper gallery whose floor the one under it dug away) */
    for (x = m.col + 2 * dir; x !== far; x += dir) for (y = t.y0; y <= m.B; y++) w.sandSet(g, y * g.gw + x, w.MAT.EMPTY);
    for (y = t.B - 6; y <= m.B; y++) w.sandSet(g, y * g.gw + far, w.MAT.EMPTY);
    for (k = 0; k < g.peasants.length; k++) if (g.peasants[k] !== p) { g.peasants[k].x = 5; g.peasants[k].y = w.mGround(g, 5) - 1; }
    p.x = m.col + 0.5; p.y = m.S - 1; p.climb = null; p.task = btask(t.id); p.failSite = 0;
    var laps = 0, end = 0;
    for (k = 0; k < 6000 && p.task && p.task.site === t.id; k++) {
      p.hunger = 0; g.wAny = wAny; sim.step(w, 1);   /* (wAny: as if a great work were going on, or not. wonders.ts wStep) */
      for (var q = 0; q < g.peasants.length; q++) if (g.peasants[q] !== p) { g.peasants[q].task = null; g.peasants[q].taskCD = 999; }
      var e = p.y >= m.B - 1 ? 1 : p.y <= m.S ? -1 : 0;
      if (e && e !== end) { if (end === 1) laps++; end = e; }
    }
    return { gaveUp: p.failSite === t.id, ticks: k, laps: laps };
  }
  var a = run(true), b = run(false);
  check(a.gaveUp && a.laps <= 3, "never gave it up as no way there: " + JSON.stringify(a));
  check(a.ticks * 2 < b.ticks, "no sooner than a plain village: " + JSON.stringify(a) + " against " + JSON.stringify(b));
});

test("a peasant who could not plan a mine tries again later", function () {
  var w = sim.load(3), g = w.g, p = g.peasants[0];
  p.mineCD = 1500;
  sim.step(w, 1600);
  check(!p.mineCD, "mineCD is still " + p.mineCD);
});

test("the furnace makes iron from what is on its pile, for anybody who comes", function () {
  var w = sim.load(1), g = w.g;
  know(g, ["farm", "dig", "mine", "smelt"]);
  var p = g.peasants[0];
  check(w.mPlanFurnace(g, p), "nowhere for a furnace");
  var f = sim.build(w, sites(g, "furnace")[0]);
  f.stock = { ore: 6, coal: 6 };
  /* (nobody off down a mine, bringing more: this is about the pile) */
  g.peasants.forEach(function (q) { q.ore = q.coal = 0; q.task = null; q.mineCD = 1e9; });
  watch(w, 8000);
  check(g.iron >= 1, "no iron made");
  check(f.stock.ore < 6 || f.stock.coal < 6, "the pile was not used: " + JSON.stringify(f.stock));
});

test("a site with what it needs on its pile gets built by whoever is about, empty-handed or not", function () {
  var w = sim.load(1), g = w.g;
  know(g, ["farm", "masonry"]);
  check(w.mPlanTower(g, g.peasants[0]), "nowhere for a tower");
  var T = sites(g, "tower")[0];
  T.stock = { stone: 60, wood: 80 };
  g.peasants.forEach(function (q) { q.task = null; q.logs = q.boards = q.stone = 0; });
  watch(w, 6000);
  check(w.bShare(g, T) > 0.5, "only " + Math.round(w.bShare(g, T) * 100) + "% of it is up");
});

test("the last girder of a lift, paid for on its pile, is somebody's job", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0];
  know(g, ["farm", "masonry", "lift"]);
  check(w.mPlanTower(g, p), "nowhere for a tower");
  sim.build(w, sites(g, "tower")[0]);
  p.iron = 10; p.planCD = 0;
  check(w.mPlanLift(g, p), "could not plan a lift");
  var L = sites(g, "lift")[0], last = L.plan[L.plan.length - 1];
  L.plan.forEach(function (e) { if (e !== last) { w.sandSet(g, e.i, e.v); w.heatAccept(g, e.i); } });
  L.stock = { iron: 0.2 };
  p.iron = p.logs = p.boards = p.stone = 0; p.task = null;
  check(w.bNearestSite(g, p, 9999, true) === L, "nobody would take on the last girder");
});

test("a lift carries them up a tower a good deal faster than the ladder", function () {
  var w = sim.load(1), g = w.g;
  know(g, ["farm", "dig", "mine", "masonry", "lift"]);
  var p = g.peasants[0];
  check(w.mPlanTower(g, p), "nowhere for a tower");
  var T = sim.build(w, sites(g, "tower")[0]);
  function up() {
    p.task = null; p.idle = 0; p.x = T.lad + 0.5; p.y = T.F - 1; p.state = "walk"; p.climb = null; p.sleep = 0; p.stun = 0;
    w.bClimbStart(g, p, T.lad, -1);
    for (var t = 0; t < 600 && p.climb; t++) sim.step(w, 1);
    check(!p.climb && Math.floor(p.y) === T.T - 1, "did not get to the top (" + p.x.toFixed(1) + "," + p.y.toFixed(1) + ")");
    return t;
  }
  var climb = up();
  p.iron = 10; p.planCD = 0;
  check(w.mPlanLift(g, p), "could not plan a lift on the tower");
  sim.build(w, sites(g, "lift")[0]);
  var ride = up();
  check(ride < climb * 0.7, "the lift took " + ride + " ticks, the ladder " + climb);
  check(g.got.lift, "nobody noticed riding the lift");
});

/* navEdges as it was at 74a8b7a, before its quick looks (paths.ts navSidesQ) and the lifts' list for a search (navLift):
   every way on from a place, by the slow looks alone. (and, since, down a rope off a long drop, and over a gap on one:
   navAbseil, navSwingAdd, the same for both) */
var NAV_EDGES_WAS = "(function (g, x, y, add) {\n" +
"  var s, nx, k, d, dy, ny, j, top, c;\n" +
"  for (s = -1; s <= 1; s += 2) {\n" +
"    nx = x + s;\n" +
"    if (nx < 1 || nx > g.gw - 2) continue;\n" +
"    k = pStepUp(g, nx, y);\n" +
"    if (k <= 3) {\n" +
"      ny = y - k;\n" +
"      if (!pGround(g, nx, ny)) for (d = 1; d <= 2; d++) if (pGround(g, nx, ny + d) && pRoom(g, nx, ny + d)) { ny += d; break; }\n" +
"      c = navStand(g, nx, ny);\n" +
"      if (c) { add(nx, ny, c === 2 ? 3 : 1, NAV_WALK); continue; }\n" +
"      for (d = 1; d <= NAV_ABSEIL_MAX; d++) {\n" +
"        if (ny + d >= g.gh || pBody(g, nx, ny + d - 1)) { d = 999; break; }\n" +
"        if (navStand(g, nx, ny + d)) break;\n" +
"      }\n" +
"      if (d <= 76) {\n" +
"        if (d <= 6) add(nx, ny + d, 1 + d * 0.2, NAV_WALK);\n" +
"        else add(nx, ny + d, 3 + d * 0.25 + (d > 34 ? 40 : 0), NAV_DROP);\n" +
"      }\n" +
"      if (d > 30 && d <= NAV_ABSEIL_MAX && ny === y) navAbseil(g, x, y, s, d, add);\n" +
"      var hit = false;\n" +
"      if (d > 6 && !NAV_NOLEAP && navCanLeap(g, x, y) && pLeapOver(g, x + s, y) && pLeapOver(g, x + 2 * s, y)) {\n" +
"        for (j = 3; j <= P_GAP; j++) {\n" +
"          var lx = x + s * j;\n" +
"          if (lx < 1 || lx > g.gw - 2 || pBody(g, lx, y - 9) || pBody(g, lx, y - 12)) break;\n" +
"          for (dy = -3; dy <= 3; dy++) if (pGround(g, lx, y + dy) && pRoom(g, lx, y + dy)) {\n" +
"            if (navStand(g, lx, y + dy)) add(lx, y + dy, 3 + j, NAV_LEAP);\n" +
"            hit = true; break;\n" +
"          }\n" +
"          if (hit || !pLeapOver(g, lx, y)) break;\n" +
"        }\n" +
"      }\n" +
"      if (d > 6 && ny === y && !hit) navSwingAdd(g, x, y, s, add);\n" +
"      continue;\n" +
"    }\n" +
"    var dn = pDuckUnder(g, nx, y);\n" +
"    if (dn && navStand(g, nx, y + dn)) { add(nx, y + dn, 1 + dn * 0.2, NAV_WALK); continue; }\n" +
"    var room = true;\n" +
"    for (j = 9; j < 12; j++) if (pBody(g, x, y - j)) room = false;\n" +
"    if (room) for (k = 4; k <= P_JUMP; k++) {\n" +
"      if (pBody(g, x, y - k - 8)) break;\n" +
"      if (pRoom(g, nx, y - k)) { if (navStand(g, nx, y - k)) add(nx, y - k, 4, NAV_JUMP); break; }\n" +
"    }\n" +
"    for (k = 4; k <= P_ROPE; k++) if (pRoom(g, nx, y - k)) break;\n" +
"    if (k > P_JUMP && k <= P_ROPE) {\n" +
"      for (j = 9; j <= k + 9 && !pBody(g, x, y - j); j++);\n" +
"      top = y - k + 1;\n" +
"      if (!NAV_NOROPE && j > k + 9 && pSolid(g, nx, top) && pCell(g, nx, top) !== MAT.INERT && navStand(g, nx, y - k)) add(nx, y - k, 25 + k * 0.6, NAV_ROPE);\n" +
"    }\n" +
"  }\n" +
"  for (s = -1; s <= 1 && !NAV_NOROPE; s += 2) {\n" +
"    var hk = pHookGeom(g, x, y, s);\n" +
"    if (hk && navStand(g, x + s, hk.stand)) add(x + s, hk.stand, 25 + hk.h * 0.6, NAV_HOOK);\n" +
"  }\n" +
"  var up = navUp(g, x, y);\n" +
"  if (up >= 0 && (y - up <= P_JUMP || !NAV_NOROPE)) add(x, up, y - up <= P_JUMP ? 4 + (y - up) * 0.3 : 25 + (y - up) * 0.6, NAV_UP);\n" +
"  var dn = navSink(g, x, y);\n" +
"  if (dn >= 0) add(x, dn, 2 + (dn - y) * 0.25 + (dn - y > 34 ? 40 : 0), NAV_DOWN);\n" +
"  var cx = NAV_NOLEAP ? -1 : bLadderNear(g, x, y);\n" +
"  if (cx >= 0 && NAV_LADNO && NAV_LADNO[cx] > g.tick) cx = -1;\n" +
"  if (cx >= 0 && g.know.storey && sOnLadder(g, cx, y) && sLadderHot(g, cx)) cx = -1;\n" +
"  if (cx >= 0) {\n" +
"    for (j = y; j > 0 && pCell(g, cx, j) === MAT.LADDER && !pBody(g, cx, j - 9); j--);\n" +
"    if (pCell(g, cx, j) === MAT.LADDER) j = y;\n" +
"    var rate = mLiftAt(g, cx, y) ? 0.3 : 1.2;\n" +
"    for (s = -1; s <= 1; s += 2) if (j < y - 3 && bStepOff(g, cx, j, s) && navStand(g, cx + 2 * s, j)) add(cx + 2 * s, j, 2 + (y - j) * rate, NAV_LADDER, cx);\n" +
"  }\n" +
"  for (s = -1; s <= 1 && !NAV_NOLEAP; s += 2) {\n" +
"    cx = bLadderMid(g, x + s, y + 1);\n" +
"    if (cx < 0 || (NAV_LADNO && NAV_LADNO[cx] > g.tick)) continue;\n" +
"    for (j = y; pCell(g, cx, j + 1) === MAT.LADDER && j < g.gh; j++);\n" +
"    if (j > y + 3 && navStand(g, cx, j)) add(cx, j, 2 + (j - y) * (mLiftAt(g, cx, j) ? 0.3 : 1.2), NAV_LADDER, cx);\n" +
"  }\n" +
"})";

test("a route's quick looks, either side of a place and down a ladder beside it, are the slow ones, place by place", function () {
  /* a village with a patch of everything a route looks at scattered at random over half the valley, ladders and all,
     looked at from every place in it (the world is not run after: nothing need make sense, only be looked at), with
     and without great works and the rope and the leap, against navEdges as it was */
  var w = sim.load(5), g = w.g, gw = g.gw, gh = g.gh, M = w.MAT, r = 12345, x, y, i, k;
  sim.step(w, 300);
  var mats = [M.EMPTY, M.EMPTY, M.EMPTY, M.EMPTY, M.EMPTY, M.EMPTY, M.EMPTY, M.EMPTY, M.SAND, M.STONE, M.WATER, M.PLANT,
              M.WOOD, M.SAPLING, M.LADDER, M.LADDER, M.DOOR, M.PLANK, M.INERT, M.BRICK, M.FLOWER, M.WHEAT, M.FIRE, M.ACID];
  function rnd(n) { r = (r * 1664525 + 1013904223) >>> 0; return r % n; }
  know(g, ["farm", "masonry", "lift"]);
  var p = g.peasants[0];
  check(w.mPlanTower(g, p), "nowhere for a tower");
  var T = sim.build(w, sites(g, "tower")[0]);
  p.iron = 10; p.planCD = 0;
  check(w.mPlanLift(g, p), "could not plan a lift on the tower");
  sim.build(w, sites(g, "lift")[0]);
  for (y = 0; y < gh; y++) for (x = 0; x < (gw >> 1); x++) {
    if (rnd(3) || Math.abs(x - T.lad) < 16) continue;   /* (two in three cells as they were, and the tower as it is) */
    i = y * gw + x; g.m[i] = mats[rnd(mats.length)]; g.aux[i] = rnd(6);
  }
  /* (and whole ladders in it, three wide, with air either side of the top of each) */
  for (x = 6; x < (gw >> 1) - 6; x += 9) {
    if (Math.abs(x - T.lad) < 20) continue;
    var y0 = 20 + rnd(gh - 80), h = 5 + rnd(40);
    for (y = y0; y < y0 + h && y < gh - 2; y++) for (k = -1; k <= 1; k++) { g.m[y * gw + x + k] = M.LADDER; g.aux[y * gw + x + k] = k + 1; }
    for (y = y0 - 10; y < y0; y++) for (k = -3; k <= 3; k++) g.m[y * gw + x + k] = M.EMPTY;
    g.m[y0 * gw + x - 2] = g.m[y0 * gw + x + 2] = M.STONE;
  }
  var was = w.eval(NAV_EDGES_WAS), now = w.navEdges, P_SINK = w.P_SINK, NAV_LADDER = w.NAV_LADDER, looked = 0, climbs = 0, lifts = 0;
  check(!P_SINK && !w.NAV_SG, "(the test wants nobody sinking, and no search going on)");
  var oa = [], ob = [], curY = 0;
  function addA(a, b, c, m, lc) { oa.push(a, b, c, m, lc == null ? -9 : lc); }
  function addB(a, b, c, m, lc) {
    ob.push(a, b, c, m, lc == null ? -9 : lc);
    if (m === NAV_LADDER) { climbs++; if (lc === T.lad && c < 2 + Math.abs(b - curY) * 1.2 - 1e-9) lifts++; }
  }
  [[false, false, false], [true, false, false], [false, true, false], [false, false, true]].forEach(function (v) {
    w.eval("NAV_NOROPE = " + v[0] + "; NAV_NOLEAP = " + v[1]);
    g.wAny = v[2];
    if (v[2]) w.pGrate(g, 0);   /* (great works, and no grates: pGrate's cache good and empty for the tick) */
    check(w.pNoGr(g), "(the test wants no grates)");
    for (y = 0; y < gh; y++) {
      curY = y;
      for (x = 0; x < gw; x++) {
        oa.length = 0; ob.length = 0;
        was(g, x, y, addA); now(g, x, y, addB);
        var eq = oa.length === ob.length;
        if (eq) for (k = 0; k < oa.length; k++) if (oa[k] !== ob[k]) { eq = false; break; }
        if (!eq) throw new Error("at " + x + "," + y + " " + JSON.stringify(v) + ": was " + oa.join(",") + ", now " + ob.join(","));
        if (oa.length) looked++;
      }
    }
  });
  w.eval("NAV_NOROPE = false; NAV_NOLEAP = false");
  check(looked > 5000, "only " + looked + " places had a way on from them");
  check(climbs > 100 && lifts > 4, "only " + climbs + " ways up or down a ladder, " + lifts + " of them by the lift");
});

test("a route up a ladder knows a lift is on it for as long as it is, from one search to the next in the same tick", function () {
  var w = sim.load(1), g = w.g;
  know(g, ["farm", "dig", "mine", "masonry", "lift"]);
  var p = g.peasants[0];
  check(w.mPlanTower(g, p), "nowhere for a tower");
  var T = sim.build(w, sites(g, "tower")[0]), gw = g.gw;
  function cost() {
    var path = w.navFind(g, T.lad - 3, T.F - 1, function (x, y) { return y === T.T - 1; }, T.lad, T.T - 1, 20000);
    check(path && path.length, "no route up the tower");
    var e = path[path.length - 1];
    return g.navCost[e.y * gw + e.x];
  }
  /* (navLift against mLiftAt, row by row up the ladder and past both ends of it, in a search and out of one) */
  function same(what) {
    var bad = [], asked = 0;
    function look(x, inside) {
      for (var y = T.T - 4; y <= T.F + 4; y++) if (w.navLift(g, x, y) !== !!w.mLiftAt(g, x, y)) bad.push((inside ? "in " : "out ") + x + "," + y);
    }
    look(T.lad, false); look(T.lad + 1, false);
    w.navFind(g, T.lad - 3, T.F - 1, function () { asked++; look(T.lad, true); look(T.lad + 1, true); return true; }, T.lad, T.T - 1);
    check(asked === 1 && !bad.length, what + ": navLift and mLiftAt disagree at " + bad.slice(0, 6).join(" "));
  }
  var climb = cost();
  same("no lift");
  p.iron = 10; p.planCD = 0;
  check(w.mPlanLift(g, p), "could not plan a lift on the tower");
  var L = sites(g, "lift")[0], tick = g.tick;
  check(cost() === climb, "a lift not yet built made the climb cheaper");
  sim.build(w, L);
  var ride = cost();
  same("a lift");
  check(ride < climb, "the route up costs " + ride + " with a lift, " + climb + " without");
  L.done = false;
  check(cost() === climb, "a lift no longer standing still made the climb cheaper (" + climb + " without one)");
  same("a lift taken down");
  L.done = true;
  check(cost() === ride, "the lift put back did not make it cheaper again");
  g.sites.splice(g.sites.indexOf(L), 1);
  check(cost() === climb, "a lift gone from the sites still made the climb cheaper");
  check(g.tick === tick, "(the test wants every search in the one tick)");
});

test("the bell wakes the whole valley for a fire, buckets or no buckets", function () {
  var w = sim.load(1), g = w.g;
  know(g, ["farm", "dig", "mine", "masonry", "bell"]);
  var p = g.peasants[0];
  check(w.mPlanTower(g, p), "nowhere for a tower");
  sim.build(w, sites(g, "tower")[0]);
  p.gold = 5;
  check(w.mPlanBell(g, p), "nowhere for a bell");
  sim.build(w, sites(g, "bell")[0]);
  var hut = sites(g, "house")[0], cell = hut.plan.filter(function (e) { return e.v === w.MAT.WOOD; })[0];
  var far = g.peasants.filter(function (q) { return Math.abs(q.x - hut.cx) > 60; })[0] || g.peasants[1];
  far.task = null; far.sleep = 5000; far.inBed = false;
  w.pIgniteCell(g, cell.i);
  sim.step(w, 120);
  check(!g.know.bucket, "(the test wants a village with no buckets)");
  check(w.mRinging(g), "the bell is not ringing");
  check(!far.sleep, far.name + " slept through it");
});

/* (a village with not a drop of water in it: every pond, puddle and bucket's worth taken out) */
function dryUp(w) { var g = w.g; for (var i = 0; i < g.m.length; i++) if (w.WET[g.m[i]]) w.sandPlace(g, i, w.MAT.EMPTY); }
test("on fire, with no water to be had, they stop, drop and roll, and it goes out", function () {
  var w = sim.load(1), g = w.g;
  know(g, ["farm", "dig", "bucket"]);
  dryUp(w);
  var at = clearSpot(w, 60), p = w.peasantSpawn(g, at.x + 0.5, at.gy - 1, true), rolled = 0;
  sim.step(w, 30);
  check(!p.dead && p.state === "walk", "(the test wants " + p.name + " on their feet)");
  p.task = null; w.pIgnite(g, p);
  for (var t = 0; t < 400 && p.fire && !p.dead; t++) { sim.step(w, 1); rolled = Math.max(rolled, p.roll || 0); }
  check(rolled > 0, p.name + " never rolled");
  check(!p.dead && !p.fire, p.name + " is " + (p.dead ? "dead" : "still burning") + " after " + t + " ticks");
});
test("a crowd round a burning hut in a dry valley: whoever catches rolls in the dirt, and the rest keep clear of them", function () {
  /* (seed 2: ten more about the hut, and not a drop of water in the valley. running about on fire, the way they used to,
     the flames went from one to the next, and seventeen died) */
  var w = sim.load(2), g = w.g;
  know(g, ["farm", "dig", "mine", "masonry", "bucket", "lamp"]);
  dryUp(w);
  var hut = sites(g, "house")[0];
  for (var n = 0; n < 10; n++) { var x = hut.cx + (n - 5) * 3; w.peasantSpawn(g, x, w.mGround(g, Math.floor(x)), true); }
  sim.step(w, 60);
  var lit = 0, rolled = {}, cell = hut.plan.filter(function (e) { return e.v === w.MAT.WOOD; })[0];
  w.pIgniteCell(g, cell.i);
  for (var t = 0; t < 4000; t++) {
    sim.step(w, 1);
    g.peasants.forEach(function (p) { if (p.roll) rolled[p.id] = 1; });
    if (g.peasants.some(function (p) { return p.fire && !p.dead; })) lit++;
  }
  check(lit > 0, "(the test wants somebody to catch)");
  check(Object.keys(rolled).length > 0, "nobody rolled");
  check((g.causes.fire || 0) <= 2, (g.causes.fire || 0) + " burned to death");
});

/* (a player's village, after a fire: half of it cut off from the fields and the bushes it had been eating from. looking for
   the nearest food as the crow flies, across the gap they could not get over, every time, they gave each up in turn, and
   starved with food on their own side) */
test("really hungry, they go for the nearest food they can walk to, not the nearest across a wall they cannot get over", function () {
  var w = sim.load(1), g = w.g, M = w.MAT, G = 170, x, y;
  w.sandClear(g);
  for (x = 0; x < g.gw; x++) for (y = G; y < g.gh; y++) w.sandPlace(g, y * g.gw + x, M.STONE);
  for (x = 70; x <= 72; x++) for (y = 0; y < G; y++) w.sandPlace(g, y * g.gw + x, M.STONE);   /* (sky to floor: no way over it) */
  for (x = 85; x <= 88; x++) for (y = G - 3; y < G; y++) w.sandPlace(g, y * g.gw + x, M.PLANT);   /* across it, 30 off */
  for (x = 15; x <= 18; x++) for (y = G - 3; y < G; y++) w.sandPlace(g, y * g.gw + x, M.PLANT);   /* this side, 40 off */
  g.arriveT = 1e9; g.helloT = 0; g.ideaT = 1e9;
  var p = g.peasants[0]; g.peasants = [p]; g.ducks = [];
  p.x = 55.5; p.y = G - 1; p.task = null; p.nav = null; p.eatCD = 0; p.hunger = 3 * w.P_HUNGRY; p.ropeCD = 0; p.panic = 0; p.sleep = 0;
  check(w.pFoodTask(g, p) && p.task && p.task.kind === "eat", "no food found");
  check(p.task.x < 70, "went for the food at " + p.task.x + ", over the wall");
  var h0 = p.hunger;
  for (var t = 0; t < 1500 && p.hunger >= h0 - 100; t++) sim.step(w, 1);
  check(p.hunger < h0 - 100, p.name + " did not eat");
});

test("peasants slip on ice, and slide when they are thrown onto it", function () {
  var w = sim.load(1), g = w.g, x, y, k, j;
  for (x = 20; x < g.gw - 20; x++) for (y = 0; y < g.gh; y++) {
    if (g.m[y * g.gw + x] === w.MAT.SAND) { for (k = 0; k < 2; k++) { j = (y + k) * g.gw + x; if (g.m[j] === w.MAT.SAND) w.sandPlace(g, j, w.MAT.ICE); } break; }
    if (g.m[y * g.gw + x] && !w.P_LEAF[g.m[y * g.gw + x]]) break;
  }
  watch(w, 4000);
  check(g.slips > 0, "nobody slipped");
  /* The summer rain can thaw or cover the original ice. Give the throw
     its own clear landing strip once the first walkers have slipped. */
  var p = g.peasants[0], gx = 120, gy = 64;
  for (x = gx; x < gx + 20; x++) w.sandPlace(g, gy * g.gw + x, w.MAT.ICE);
  p.state = "fly"; p.x = gx + 0.5; p.y = gy - 3; p.vx = 1.4; p.vy = 0.3; p.flyT = 20; p.immune = 10; p.slip = 0;
  for (k = 0; k < 120 && p.state === "fly"; k++) sim.step(w, 1);
  check(p.slip > 0 && Math.abs(p.ivx) > 0.1, "thrown onto the ice, and did not slide (slip " + p.slip + ", ivx " + p.ivx + ")");
});

test("iron ore, melted, sets as iron", function () {
  var w = sim.load(1), g = w.g, j = -1, t;
  for (var i = g.m.length - 3 * g.gw; i > 0 && j < 0; i--) if (g.m[i] === w.MAT.STONE) j = i;
  w.sandPlace(g, j, w.MAT.ORE);
  for (t = 0; t < 400 && g.m[j] === w.MAT.ORE; t++) { w.heatAdd(g, j, 300); sim.step(w, 1); }
  check(g.m[j] === w.MAT.LAVA && g.aux[j] === w.MAT.METAL, "ore heated did not run as molten metal (" + g.m[j] + ")");
  g.T[j] = 900;
  sim.step(w, 2);
  check(g.m[j] === w.MAT.METAL, "molten iron cooled did not set as iron (" + g.m[j] + ")");
});

test("a village with everything draws, reads out and describes itself without falling over", function () {
  var w = sim.load(4), g = w.g;
  know(g, ["farm", "dig", "mine", "masonry", "smelt", "lift", "bell", "oil", "rocket"]);
  g.iron = 6; g.barrels = 12;
  for (var n = 0; n < 12; n++) {
    watch(w, 1000);
    w.gameDraw(g, w.ctx);
    g.peasants.forEach(function (p) { var s = w.pMood(g, p); check(!/undefined|NaN/.test(s), "mood: " + s); });
    g.sites.forEach(function (s) { s.plan.forEach(function (e, k) { if (k % 5 === 0) { var r = w.cellReadout(g, e.i); check(!/undefined|NaN/.test(r), "readout: " + r); } }); });
    check(!/undefined/.test(w.iSummary(g)), "summary: " + w.iSummary(g));
  }
});

test("there is oil in the rock, and a mine can smell it", function () {
  var w = sim.load(2), g = w.g, p = g.peasants[0];
  know(g, ["farm", "dig", "mine"]);
  check(w.oOilInRock(g) > 100, "only " + w.oOilInRock(g) + " cells of oil in the rock");
  check(w.mPlanMine(g, p), "nowhere for a mine");
  sim.build(w, sites(g, "mine")[0]);
  w.oSmell(g);
  check(g.oilSeen && g.found.oil, "the mine did not smell the oil");
  g.iron = 1;
  var idea = w.IDEAS.filter(function (I) { return I.id === "oil"; })[0];
  check(idea && idea.ready(g), "nobody thought of an oil well");
});

/* a shelf of rock right across the valley, high over everybody's heads, too thin to sink a shaft in: the ground under
   open sky is on top of it, and everything worth having is under the valley floor, under it */
function shelf(w) {
  var g = w.g, x, y, hi = 1e9;
  for (x = 0; x < g.gw; x++) { y = w.mSurface(g, x, false, 0); if (y >= 0) hi = Math.min(hi, y); }
  var y0 = hi - 40, y1 = hi - 28;
  check(y0 > 0, "(the test wants room over the valley for a shelf)");
  for (y = y0; y <= y1; y++) for (x = 0; x < g.gw; x++) if (g.m[y * g.gw + x] === w.MAT.EMPTY) w.sandPlace(g, y * g.gw + x, w.MAT.STONE);
  return y1;
}
test("a shelf of rock over the valley: the mine and the well go in on the floor under it", function () {
  var w = sim.load(2), g = w.g, x, k, p;
  know(g, ["farm", "dig", "mine"]);
  var under = shelf(w);
  /* (nowhere on top of the shelf: it is too thin. the old way, from the sky down, found nothing) */
  for (x = 24; x < g.gw - 24; x++) check(!w.mMinePlot(g, x), "a mine plot on top of a shelf too thin for a shaft, at " + x);
  check(w.mFloors(g, 60, true).length >= 2, "the shelf and the floor under it are not two floors");
  for (k = 0; k < g.peasants.length && !sites(g, "mine").length; k++) { p = g.peasants[k]; w.mPlanMine(g, p); }
  var m = sites(g, "mine")[0];
  check(m, "nowhere for a mine under the shelf");
  check(m.y0 > under && m.ref > under, "the mine went in on the shelf, not under it");
  sim.build(w, m);
  w.oSmell(g);
  check(g.oilSeen, "the mine under the shelf did not smell the oil");
  g.know.oil = "TEST"; g.iron = 5;
  p = g.peasants.find(function (q) { return w.oPlanWell(g, q); });
  check(p, "nowhere under the shelf for a well");
  var s = sites(g, "well")[0];
  check(s.T > under && s.pump.y > under, "the derrick went up on top of the shelf");
});

function planOilWell(w) {
  var g = w.g;
  g.know.oil = "TEST"; g.iron = 5;
  var p = g.peasants.find(function (q) { return w.oPlanWell(g, q); });
  check(p, "nowhere to sink a well");
  return { p: p, s: sites(g, "well")[0] };
}
function clearOil(w, keep) {
  var g = w.g;
  for (var j = 0; j < g.m.length; j++) if (j !== keep && g.m[j] === w.MAT.OIL) w.sandPlace(g, j, w.MAT.EMPTY);
}
function standAtPump(p, s) {
  p.x = s.pump.x + 0.5; p.y = s.pump.y; p.state = "walk"; p.task = null;
}

test("an oil well is planned over a pool, and its pump brings the oil up", function () {
  var w = sim.load(7), g = w.g, well = planOilWell(w), p = well.p, s = well.s, i;
  check(s.plan.some(function (e) { return e.v === w.MAT.GIRDER; }), "the derrick has no iron in it");
  check(s.plan.some(function (e) { return e.v === w.MAT.LADDER; }), "the derrick has no ladder in it");
  /* the oil the pump can reach, exactly as oFindOil sees it */
  function poolOil() {
    var n = 0;
    for (var y = s.G + 4; y < Math.min(g.gh - 1, s.G + 90); y++)
      for (var x = Math.max(1, s.col - w.O_SLANT); x <= Math.min(g.gw - 2, s.col + w.O_SLANT); x++)
        if (g.m[y * g.gw + x] === w.MAT.OIL) n++;
    return n;
  }
  var before = poolOil();
  sim.build(w, s);
  w.bFinish(g, s, p);
  check(g.barrels === before - poolOil(), "the gusher made oil out of nothing");
  standAtPump(p, s);
  var made = g.barrels, left = poolOil();
  check(w.oGoPump(g, p), "nobody would take a shift at the pump");
  for (i = 0; i < 1200 && p.task; i++) w.oTask(g, p, p.task);
  check(!p.task && g.barrels - made === w.O_STROKE_N, "the shift did not pump " + w.O_STROKE_N + " barrels");
  check(poolOil() === left - (g.barrels - made), "the pump was not drawing from the pool (" + left + " -> " + poolOil() + ")");
  check(s.tank > 0 && s.tank <= 5, "the tank holds " + s.tank + " barrels");
  check(w.oSumpCount(g, s) > 0, "nothing overflowed into the sump");
  check(!s.dry, "the well went dry at once");
  w.gameDraw(g, w.ctx);
  /* work the pool out, and the well knows it */
  made = g.barrels;
  clearOil(w);
  g.tick += w.O_PUMP;
  w.oStep(g);
  check(s.dry, "the well did not run dry");
  check(!w.oGoPump(g, p) && g.barrels === made, "a dry well was still giving oil");
});

test("an oil well needs ground beneath it, not a floating stone deck", function () {
  var w = sim.load(7), g = w.g, p = g.peasants[0], col = 100, ground = g.gh - 30, deck = ground - 35;
  w.sandClear(g);
  g.m.fill(w.MAT.STONE, (ground + 3) * g.gw);
  g.m.fill(w.MAT.SAND, ground * g.gw, (ground + 3) * g.gw);
  var oil = (ground + 12) * g.gw + col;
  w.sandPlace(g, oil, w.MAT.OIL);
  g.aux[oil] = w.O_RESERVOIR;
  g.know.oil = "TEST"; g.iron = 5;
  p.x = col + 0.5; p.y = ground - 1;
  check(w.oPlanWell(g, p) && g.sites[0].G === ground, "the well would not use solid ground over the pool");
  w.bRemove(g, 0);
  g.m.fill(w.MAT.STONE, deck * g.gw + col - 8, deck * g.gw + col + 9);
  p.y = deck - 1;
  /* (they may still find a spot on the real ground beside it, reaching the pool with a turned bore: never on the deck) */
  check(!w.oPlanWell(g, p) || g.sites[0].G === ground, "the well was planned on a floating deck, with its bore hanging in the air");
});

test("painted oil is neither a mine discovery nor a derrick plot", function () {
  var w = sim.load(7), g = w.g, well = planOilWell(w), s = well.s, p = well.p;
  w.bRemove(g, g.sites.indexOf(s));
  clearOil(w);
  w.sandPlace(g, s.oilY * g.gw + s.col, w.MAT.OIL);
  g.know.mine = "TEST";
  check(w.mPlanMine(g, p), "nowhere for a mine");
  sim.build(w, sites(g, "mine")[0]);
  w.oSmell(g);
  check(!g.oilSeen && !g.found.oil, "the mine discovered painted oil");
  w.bRemove(g, g.sites.indexOf(sites(g, "mine")[0]));
  check(!w.oWellPlot(g, s.dx0, s.G - 1), "painted oil qualified as a derrick plot");
});

test("a derrick cannot pump its own overflow back up", function () {
  var w = sim.load(7), g = w.g, well = planOilWell(w), s = well.s, p = well.p;
  sim.build(w, s);
  standAtPump(p, s);
  clearOil(w);
  s.tank = w.O_TANK;
  check(w.oSpill(g, s), "no oil spilled at the spout");
  var from = s.spill.y * g.gw + s.spill.x, to = (s.G + 5) * g.gw + s.spill.x;
  check(g.m[from] === w.MAT.OIL, "the spout wasn't clear");
  w.sandPlace(g, to, w.MAT.EMPTY);
  w.sandSwap(g, from, to);   /* the spill reached a hole below the derrick */
  check(w.oGoPump(g, p), "the pump was not staffed");
  p.task.act = w.O_PUMP - 1;
  w.oTask(g, p, p.task);
  check(s.dry && g.barrels === 0 && g.m[to] === w.MAT.OIL, "the well counted its own overflow as a new barrel");
});

test("a derrick runs dry even if its last barrel fills the sump", function () {
  var w = sim.load(7), g = w.g, well = planOilWell(w), s = well.s, p = well.p;
  sim.build(w, s);
  standAtPump(p, s);
  var last = w.oFindOil(g, s);
  check(last >= 0, "the well has no reservoir");
  clearOil(w, last);
  s.tank = w.O_TANK;
  for (var dx = -8, n = 0; n < w.O_SPILL_MAX - 1; dx++) if (Math.abs(dx) > 2) {
    w.sandPlace(g, (s.spill.y - 5) * g.gw + s.spill.x + dx, w.MAT.OIL);
    n++;
  }
  check(w.oGoPump(g, p), "the pump was not staffed");
  p.task.act = w.O_PUMP - 1; p.task.n = w.O_STROKE_N - 1;
  w.oTask(g, p, p.task);
  check(!p.task && g.barrels === 1 && w.oSumpCount(g, s) === w.O_SPILL_MAX, "the final barrel did not fill the sump");
  check(!w.oGoPump(g, p), "somebody took another shift at the full well");
  g.tick += w.O_PUMP;
  w.oStep(g);
  check(s.dry, "the full well was never marked dry");
  check(s.note.indexOf("dry") >= 0 && s.note.indexOf(w.O_TANK + " barrels") >= 0, "the readout hid the dry well's remaining stock");
  g.know.rocket = "TEST"; p.iron = 1;
  check(w.oGoPack(g, p), "the dry well's tank could not be used for a pack");
});

test("a derrick gives reservoir oil time to flow back under the drill", function () {
  var w = sim.load(7), g = w.g, s = planOilWell(w).s;
  sim.build(w, s);
  var cell = w.oFindOil(g, s), edge = ((cell / g.gw) | 0) * g.gw + s.col + w.O_SLANT;
  check(cell >= 0 && cell !== edge, "the test needs oil away from the edge of the drill's reach");
  clearOil(w, cell);
  w.sandPlace(g, edge + 1, w.MAT.EMPTY);
  w.sandSwap(g, cell, edge + 1);
  check(w.oFindOil(g, s) < 0, "the test oil is still in reach");
  w.oStep(g);
  check(!s.dry, "the derrick was marked dry before the remaining oil could settle");
  w.sandPlace(g, edge, w.MAT.EMPTY);
  w.sandSwap(g, edge + 1, edge);
  g.tick += w.O_PUMP;
  w.oStep(g);
  check(!s.dry && w.oFindOil(g, s) === edge, "the remaining oil did not stay drillable after moving");
});

test("derrick workers respect the cooldown after giving up on a route", function () {
  var w = sim.load(7), g = w.g, well = planOilWell(w), s = well.s, p = well.p;
  sim.build(w, s);
  g.know.rocket = "TEST"; p.iron = 1; s.tank = w.O_PACK_OIL;
  check(w.oGoPump(g, p), "no shift at the pump");
  w.pGiveUp(g, p, s.pump.x);
  check(!w.oGoPump(g, p) && !w.oGoPack(g, p), "the worker immediately retried the unreachable well");
  g.tick = p.avoidT;
  check(w.oGoPack(g, p), "the worker did not retry after the cooldown");
});

test("a derrick can be pumped even if a pack maker got there first", function () {
  var w = sim.load(7), g = w.g, well = planOilWell(w), s = well.s, p = well.p;
  var q = g.peasants.find(function (other) { return other !== p; });
  sim.build(w, s);
  g.know.rocket = "TEST"; p.iron = 1; s.tank = w.O_PACK_OIL;
  check(w.oGoPack(g, p), "no shift making a pack");
  check(w.oGoPump(g, q), "the pack maker blocked the pump shift");
  p.task = null;
  check(!w.oGoPump(g, p) && w.oGoPack(g, p), "the pump should take one worker and not block pack making");
});

test("a derrick on uneven ground stands its posts under its own legs", function () {
  var w = sim.load(7), g = w.g, p = null, s = null, k, x0, gy, j, r, cols = {};
  g.know.oil = "TEST"; g.iron = 5;
  for (k = 0; k < g.peasants.length && !s; k++) {
    p = g.peasants[k];
    if (w.oPlanWell(g, p)) s = g.sites[g.sites.length - 1];
  }
  check(s && s.kind === "well", "nowhere to sink a well");
  x0 = s.dx0;
  w.bRemove(g, g.sites.indexOf(s));
  gy = w.bGround(g, x0, s.G - 1);
  check(gy > 0 && g.m[(gy + 2) * g.gw + x0] !== w.MAT.EMPTY, "(the test wants two cells of ground to take away)");
  for (k = 0; k < 2; k++) { j = (gy + k) * g.gw + x0; g.m[j] = w.MAT.EMPTY; w.heatSync(g, j); }
  r = w.oWellPlot(g, x0, s.G - 1);
  check(r, "the lowered plot is no longer a plot");
  check(r.fill.length > 0, "nothing was planned under the low leg");
  r.fill.forEach(function (f) { cols[f[0]] = 1; });
  check(cols[x0] === 1, "the posts were not put under the leg at " + x0 + " (" + Object.keys(cols).join(",") + ")");
});

test("a derrick that is stocked with iron goes up without being forced", function () {
  var w = sim.load(8), g = w.g, p = null, s = null, k, t;
  g.know.oil = "TEST"; g.iron = 8;
  for (k = 0; k < g.peasants.length && !s; k++) {
    p = g.peasants[k];
    if (w.oPlanWell(g, p)) s = g.sites[g.sites.length - 1];
  }
  check(s && s.kind === "well", "nowhere to sink a well");
  s.stock = { iron: 40 };
  g.peasants.forEach(function (q) { q.task = null; });
  g.peasants.slice(0, 3).forEach(function (q) { w.bJoin(g, q, s); });
  for (t = 0; t < 6000 && !s.done; t++) {
    sim.step(w, 1);
    if (t % 1000 === 999) g.peasants.forEach(function (q) { if (!q.task) w.bJoin(g, q, s); });
  }
  check(s.done, "the derrick did not go up (" + Math.round(w.bShare(g, s) * 100) + "%)");
});

test("with oil in the tank, a peasant builds a rocket pack and flies it", function () {
  var w = sim.load(7), g = w.g, p = null, s = null, k, i, x;
  g.know.oil = "TEST"; g.know.rocket = "TEST"; g.iron = 5; g.barrels = 12;
  for (k = 0; k < g.peasants.length && !s; k++) {
    p = g.peasants[k];
    if (w.oPlanWell(g, p)) s = g.sites[g.sites.length - 1];
  }
  check(s && s.kind === "well", "nowhere to sink a well");
  var idea = w.IDEAS.filter(function (I) { return I.id === "rocket"; })[0];
  check(idea && idea.ready(g), "nobody thought of rocket packs");
  sim.build(w, s);
  s.tank = 6; p.iron = 1; p.pack = 0; p.task = null;
  p.x = s.pump.x + 0.5; p.y = s.pump.y; p.state = "walk";
  k = { kind: "pack", site: s.id, t: 0, act: 0 };
  for (i = 0; i < 400 && !p.pack; i++) w.oTaskPack(g, p, k);
  check(p.pack, "no rocket pack was built");
  check(s.tank === 6 - w.O_PACK_OIL, "the pack did not take its oil (" + s.tank + ")");
  check(p.iron === 0, "the pack did not take its iron (" + p.iron + ")");
  w.gameDraw(g, w.ctx);   /* (the tank on their back) */
  /* open ground, and up */
  for (x = 20; x < g.gw - 20; x++) { var gy = w.mGround(g, x); if (gy > 20) break; }
  p.x = x + 0.5; p.y = gy - 1; p.state = "walk"; p.task = null; p.idle = 0; p.chute = null; p.climb = null;
  check(w.oLaunch(g, p), "would not launch");
  check(p.state === "fly" && p.immune > 0, "the launch went nowhere");
  w.gameDraw(g, w.ctx);   /* (the flame under it) */
  for (i = 0; i < 1600 && p.state === "fly"; i++) sim.step(w, 1);
  check(!p.dead, "the rocket pack killed them");
  check(p.state === "walk", "still up there");
  sim.step(w, 2);
  check(!p.launch, "the pack is still burning after landing");
});

test("a rocket pack burns oil, is filled up again at the well, points away from the edge, and bowls nobody over", function () {
  var w = sim.load(7), g = w.g, well = planOilWell(w), s = well.s, p = well.p, q, i, gy;
  sim.build(w, s);
  g.know.rocket = "TEST";
  p.pack = 1; p.fuel = 1;
  /* near the left edge of the world, facing it */
  for (var x = 30; x < 90; x++) { gy = w.mGround(g, x); if (gy > 30 && w.pRoom(g, x, gy - 1)) break; }
  p.x = x + 0.5; p.y = gy - 1; p.dir = -1; p.state = "walk"; p.task = null; p.climb = null; p.chute = null;
  /* and somebody standing right beside them */
  q = g.peasants.find(function (o) { return o !== p; });
  q.x = p.x + 1; q.y = p.y; q.state = "walk"; q.task = null; q.climb = null;
  check(w.oLaunch(g, p), "would not launch");
  check(p.vx > 0, "launched at the edge of the world (vx " + p.vx + ")");
  check(p.fuel === 0, "the flight burned no oil");
  for (i = 0; i < 1600 && p.state === "fly"; i++) sim.step(w, 1);
  check(!p.dead && g.peasants.indexOf(p) >= 0, "the rocket pack lost them");
  check(!q.dead && q.state !== "fly", "the take-off knocked their neighbour flying");
  p.state = "walk"; p.launch = 0;
  check(!w.oLaunch(g, p), "an empty pack took off");
  s.tank = w.O_TANK;
  check(w.oGoRefuel(g, p), "nobody went to fill up the empty pack");
  standAtPump(p, s); p.task = { kind: "refuel", site: s.id, t: 0, act: 0 };
  for (i = 0; i < 200 && p.task; i++) w.oTask(g, p, p.task);
  check(p.fuel === w.O_PACK_FUEL && s.tank === w.O_TANK - w.O_PACK_OIL, "the pack was not filled from the tank (" + p.fuel + ", " + s.tank + ")");
});

test("whoever went for wood and found none thinks of forestry, and plants a tree where it has room", function () {
  var w = sim.load(3), g = w.g, p = g.peasants[0], i;
  know(g, ["farm"]);
  g.ideaT = 0; g.tick = 10000;
  w.iTreeless(g, p);
  check(g.treeless === 1 && p.spark === "forest", "nobody noticed the trees were gone");
  p.muse = w.I_MUSE;
  check(w.iEureka(g, p) && g.know.forest === p.name, "the one who went looking did not think of forestry");
  /* clear every tree away, then plant */
  for (var j = 0; j < g.m.length; j++) if ((g.m[j] === w.MAT.WOOD || g.m[j] === w.MAT.SAPLING) && !w.bMarked(g, j % g.gw, (j / g.gw) | 0)) w.sandPlace(g, j, w.MAT.EMPTY);
  p.plantCD = 0; p.task = null;
  check(w.iGoPlant(g, p), "a forester with no woods about them did not go and plant one");
  var k = p.task;
  check(w.bPlantOk(g, k.x, k.y, true) && !w.bSiteAround(g, k.x, k.y, "house", 10), "the sapling spot is no good");
  p.hunger = 0; p.tired = 0;
  /* (somebody else may get a sapling in close by first, which is as good) */
  for (i = 0; i < 1500 && !w.iWoods(g, k.x, 8, 1); i++) { sim.step(w, 1); if (!p.task) p.task = k; }
  check(w.iWoods(g, k.x, 8, 1), "no sapling went in near " + k.x + "," + k.y);
  check(g.got.grove, "nobody noticed the woods were being planted");
  /* and nobody chops down a tree that is still growing */
  var spot = clearSpot(w, 150), tx = spot.x, ty = spot.gy - 1;
  w.sandPlace(g, ty * g.gw + tx, w.MAT.WOOD); w.sandPlace(g, (ty - 1) * g.gw + tx, w.MAT.WOOD); w.sandPlace(g, (ty - 2) * g.gw + tx, w.MAT.SAPLING);
  check(!w.pChoppable(g, tx, ty), "a growing tree was fair game for the axe");
  w.sandPlace(g, (ty - 2) * g.gw + tx, w.MAT.WOOD);
  check(w.pChoppable(g, tx, ty), "a grown tree could not be chopped");
});

test("the one who strikes the ore thinks of smelting, and the next idea is mostly the one on their minds longest", function () {
  var w = sim.load(2), g = w.g, p = g.peasants[0], q = g.peasants[1];
  know(g, ["farm", "dig", "mine"]);
  g.found.coal = g.found.ore = 2; g.found.stone = 30; g.tick = 20000; g.ideaT = 0;
  w.iSpark(g, q, "smelt");
  q.muse = w.I_MUSE;
  check(w.iEureka(g, q) && g.know.smelt === q.name, "the finder thought of " + JSON.stringify(g.know));
  /* masonry has been ready since long ago; the lift only now: the old one wins, more often than not */
  var wins = 0;
  w.eval("mLadders = function () { return 1; }");   /* (so that the lift is ready too) */
  for (var n = 0; n < 40; n++) {
    delete g.know.masonry; delete g.know.lift; g.ideaT = 0; g.iron = 3;
    g.readyT = { masonry: 100, lift: 19990 };
    p.spark = null; p.muse = w.I_MUSE;
    w.iEureka(g, p);
    if (g.know.masonry) wins++;
  }
  check(wins > 20, "the longest-standing idea came first only " + wins + " times in 40");
});

test("a fireworks show goes up well away from anything that burns, and the watchers stand clear of the sparks", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0];
  know(g, ["farm", "festival"]);
  g.festT = 0; p.festCD = 0;
  check(w.iPlanFestival(g, p), "nowhere for a show");
  var k = p.task, x, y;
  for (y = Math.max(0, k.y - 15); y <= k.y + 2; y++) for (x = k.x - w.I_FEST_CLEAR; x <= k.x + w.I_FEST_CLEAR; x++)
    check(!w.P_FLAM[w.pCell(g, x, y)], "something that burns at " + x + "," + y + ", under the sparks");
  /* and a rocket's trail, once it is well up, lights nothing: a hedge either side of its climb, 25 up, is safe */
  var spot = clearSpot(w, 120), hx = spot.x, hy = spot.gy - 25, j0 = (spot.gy - 1) * g.gw + hx, i;
  for (x = hx - 8; x <= hx + 8; x++) if (Math.abs(x - hx) >= 3) w.sandPlace(g, hy * g.gw + x, w.MAT.PLANT);
  w.sandPlace(g, j0, w.MAT.FIREWORK); w.sandLaunch(g, j0);
  for (i = 0; i < 200; i++) sim.step(w, 1);
  for (x = hx - 8; x <= hx + 8; x++) for (y = hy - 2; y <= hy + 2; y++) check(g.m[y * g.gw + x] !== w.MAT.FIRE && g.m[y * g.gw + x] !== w.MAT.EMBER, "the trail set the hedge alight at " + x + "," + y);
});

test("with masonry, a house that burned is put back in stone, and a new one goes up in it", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0], h, k, n = 0;
  p.logs = 20;
  check(w.bPlanHouse(g, p), "(the test wants somewhere for a house)");
  h = sites(g, "house").filter(function (s) { return !s.hut; })[0];
  check(!h.plan.some(function (e) { return e.v === w.MAT.BRICK; }), "a village that knows no masonry built in stone");
  sim.build(w, h);
  know(g, ["farm", "masonry"]);
  g.peasants.forEach(function (q) { q.stone = 24; });
  /* and the next one, with stone to spare, goes up in it */
  var q2 = g.peasants[1]; q2.logs = 20; q2.home = 0;
  if (w.bPlanHouse(g, q2)) {
    var h2 = sites(g, "house").filter(function (s) { return !s.hut && s !== h; })[0];
    check(h2.stone && h2.plan.some(function (e) { return e.v === w.MAT.BRICK; }), "the new house is not of stone");
    check(h2.plan.some(function (e) { return e.v === w.MAT.PLANK && e.a === 1; }), "the new house has no window");
    w.bRemove(g, g.sites.indexOf(h2));
  }
  /* the roof burns away */
  h.plan.forEach(function (e) { if (e.v === w.MAT.PLANK && e.a !== 1 && n < 6) { w.sandPlace(g, e.i, w.MAT.EMPTY); n++; } });
  w.bInspect(g, h, g.sites.indexOf(h));
  check(h.repair && h.stone, "the burned house was not to be rebuilt in stone");
  var bricks = h.plan.filter(function (e) { return e.v === w.MAT.BRICK; }).length;
  check(bricks === n, bricks + " cells of stone planned for " + n + " burned");
  check(h.plan.some(function (e) { return e.v === w.MAT.PLANK && e.a === 1; }), "the window went in as stone");
  for (k = 0; k < 800 && !h.done; k++) { p.task = p.task && p.task.site === h.id ? p.task : btask(h.id); w.bTaskBuild(g, p, p.task); sim.step(w, 1); }
  check(h.done, "the house was never rebuilt");
  check(g.got.stonehouse, "nobody noticed it was stone now");
});

test("the greatest mind gets a statue, and the bored go and stand in front of it", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0], q = g.peasants[1], i;
  know(g, ["farm", "dig", "mine", "masonry"]);
  ["lamp", "fish", "smelt"].forEach(function (k) { g.know[k] = q.name; });
  g.found.gold = 3;
  var idea = w.IDEAS.filter(function (I) { return I.id === "statue"; })[0];
  check(idea.ready(g, p), "nobody thought of a statue");
  g.know.statue = q.name;
  p.stone = 24; p.gold = 1; p.planCD = 0;
  check(w.iPlanStatue(g, p), "nowhere for a statue");
  var s = sim.build(w, sites(g, "statue")[0]);
  check(s.of === w.iShort(q.name), "the statue is of " + s.of + ", not " + q.name);
  w.iFinish(g, s, p);
  check(g.got.statue, "nobody noticed the statue");
  w.gameDraw(g, w.ctx);
  p.task = null; p.bored = 900;
  check(w.iGoAdmire(g, p), "nobody went to look at it");
  for (i = 0; i < 2400 && p.task && p.task.kind === "admire"; i++) sim.step(w, 1);
  check(p.task === null || p.task.kind !== "admire", "still admiring it");
  check(!/undefined|NaN/.test(w.iSummary(g)) && /statue/i.test(w.bLabel(s)), "the statue reads out wrong: " + w.bLabel(s));
});

test("an old wooden house is done over in stone, board by board, and the boards go in a pocket", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0], h, k;
  p.logs = 20;
  check(w.bPlanHouse(g, p), "(the test wants somewhere for a house)");
  h = sim.build(w, sites(g, "house").filter(function (s) { return !s.hut; })[0]);
  know(g, ["farm", "masonry"]);
  g.peasants.forEach(function (q) { q.stone = 24; });
  p.planCD = 0; p.task = null; g.renoT = 0;
  check(w.mRenovate(g, p) && h.redo && !h.done, "the wooden house was not done over");
  var boards = p.boards || 0;
  for (k = 0; k < 6000 && !h.done; k++) { if (!p.task || p.task.site !== h.id) { p.task = btask(h.id); p.failSite = 0; } p.hunger = 0; p.tired = 0; sim.step(w, 1); }
  check(h.done, "the house was never finished in stone");
  check(!h.plan.some(function (e) { return g.m[e.i] === w.MAT.PLANK && e.a !== 1; }), "planks left in a stone house");
  check(h.plan.some(function (e) { return e.a === 1 && g.m[e.i] === w.MAT.PLANK; }), "the window went");
  check((p.boards || 0) > boards, "the old boards went nowhere");
  check(!w.mRenovate(g, p), "the same house was done over twice");
});

test("a peasant with coal and no logs makes a fire of it, and it smoulders", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0], i, ground = g.gh - 30, spot = { x: 100, gy: ground };
  w.sandClear(g);
  g.m.fill(w.MAT.SAND, ground * g.gw);
  g.peasants.forEach(function (q) { if (q !== p) { q.x = 20.5; q.y = ground - 1; } });
  p.x = spot.x + 0.5; p.y = spot.gy - 1; p.logs = 0; p.coal = 5; p.dir = 1; p.task = null; p.state = "walk";
  var cx = -1;
  for (var d = 3; d <= 5 && cx < 0; d++) if (w.pCampOk(g, p, spot.x + d, spot.gy - 1)) cx = spot.x + d;
  check(cx >= 0, "(the test wants room for a fire)");
  p.task = { kind: "camp", x: cx, y: spot.gy - 1, t: 0, act: 0, coal: true };
  for (i = 0; i < 200 && p.task; i++) sim.step(w, 1);
  var lit = 0;
  for (var x = cx - 1; x <= cx + 1; x++) for (var y = spot.gy - 2; y <= spot.gy - 1; y++) if (g.m[y * g.gw + x] === w.MAT.EMBER || g.m[y * g.gw + x] === w.MAT.COAL) lit++;
  check(p.coal < 5 && lit > 0, "no coal fire (" + p.coal + " coal left, " + lit + " cells)");
});

test("oil is smelled by a mine whose workings come near it, and a dry field puts buckets in their heads", function () {
  var w = sim.load(2), g = w.g, p = g.peasants[0];
  know(g, ["farm", "dig", "mine"]);
  check(w.mPlanMine(g, p), "nowhere for a mine");
  var m = sim.build(w, sites(g, "mine")[0]);
  /* every pool of oil out of reach of it: nothing */
  var moved = 0;
  for (var j = 0; j < g.m.length; j++) if (w.oReservoirOil(g, j) && Math.abs(j % g.gw - m.col) < w.O_SNIFF + 10) { w.sandPlace(g, j, w.MAT.STONE); moved++; }
  w.oSmell(g);
  check(!g.oilSeen, "a mine smelled oil from across the valley");
  var near = (m.B - 2) * g.gw + m.x1 + 10;
  w.sandPlace(g, near, w.MAT.OIL); g.aux[near] = w.O_RESERVOIR;
  w.oSmell(g);
  check(g.oilSeen, "the mine did not smell the oil next to it");
  var bucket = w.IDEAS.filter(function (I) { return I.id === "bucket"; })[0];
  g.burnt = false;
  check(!bucket.ready(g, p) || sites(g, "farm").length, "buckets came out of nowhere");
  g.sites.push({ kind: "farm", id: 999, plan: [], x0: 0, x1: 0, y0: 0, y1: 0, cx: 0, cy: 0 });
  check(bucket.ready(g, p), "a village with a field and a spade did not think of buckets");
});

test("a bucket thrown from inside a bush wets the bush, it does not set fire to it", function () {
  var w = sim.load(1), g = w.g, spot = clearSpot(w, 200), x = spot.x, y = spot.gy - 6, k, j = y * g.gw + x;
  for (k = -1; k <= 1; k++) w.sandPlace(g, y * g.gw + x + k, w.MAT.PLANT);
  var water = function () { var n = 0; for (var i = 0; i < g.m.length; i++) if (g.m[i] === w.MAT.WATER) n++; return n; }, n0 = water();
  var q = w.partAdd(g, w.PK_DEBRIS, x + 0.5, y + 0.5, 0.5, -0.2, 240, 0, w.MAT.WATER);
  g.pt[q] = 854;   /* (a bucketful of warm water: as much heat as the thrower in seed 3 carried) */
  sim.step(w, 1);
  var landed = 0;
  for (var dy = -3; dy <= 3; dy++) for (var dx = -3; dx <= 3; dx++) if (g.m[(y + dy) * g.gw + x + dx] === w.MAT.WATER) landed++;
  check(landed > 0, "the bucketful never landed as water by the bush");
  for (k = 1; k < 40; k++) sim.step(w, 1);
  for (k = -1; k <= 1; k++) check(g.T[y * g.gw + x + k] < 120, "the bush went to " + g.T[y * g.gw + x + k].toFixed(0) + " degrees");
  /* (it landed as water, wherever it has run off to since: it did not boil away) */
  var steam = 0;
  for (var i = 0; i < g.m.length; i++) if (g.m[i] === w.MAT.STEAM && Math.abs(i % g.gw - x) < 10) steam++;
  check(water() >= n0 && !steam, "the water vanished (" + n0 + " -> " + water() + ", " + steam + " steam)");
});

test("iron is forged into tools at the furnace, which go faster and wear out", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0], i;
  know(g, ["farm", "dig", "mine", "smelt", "forge"]);
  check(w.mPlanFurnace(g, p), "nowhere for a furnace");
  var f = sim.build(w, sites(g, "furnace")[0]);
  p.iron = 2; p.tools = 0; p.task = null;
  check(w.mGoForge(g, p), "nobody went to forge tools");
  p.x = f.sx + 0.5; p.y = w.mGround(g, f.sx) - 1;
  for (i = 0; i < 400 && p.task; i++) w.mTask(g, p, p.task);
  check(p.tools && p.iron === 1, "no tools forged (" + p.tools + ", " + p.iron + " iron)");
  check(g.got.forge, "nobody noticed the first tools");
  for (i = 0; i < w.M_WEAR; i++) w.mWear(g, p);
  check(!p.tools, "the tools never wore out");
});

test("with no tower to hang it from, the bell goes on the beam of a lift", function () {
  var w = sim.load(1), g = w.g, p = null, k;
  know(g, ["farm", "dig", "mine", "lift", "bell"]);
  for (k = 0; k < g.peasants.length && !sites(g, "mine").length; k++) { p = g.peasants[k]; w.mPlanMine(g, p); }
  sim.build(w, sites(g, "mine")[0]);
  p.iron = 9;
  check(w.mPlanLift(g, p), "no lift");
  sim.build(w, sites(g, "lift")[0]);
  g.found.gold = 2;
  var idea = w.IDEAS.filter(function (I) { return I.id === "bell"; })[0];
  check(idea.ready(g, p), "a village with a lift and gold did not think of a bell");
  p.gold = 3;
  check(w.mPlanBell(g, p), "nowhere on the lift for the bell");
  var b = sim.build(w, sites(g, "bell")[0]);
  w.mFinish(g, b, p);
  check(w.mRing(g, 1), "the bell does not ring");
  w.gameDraw(g, w.ctx);
});

test("the village chips in coal and gold for a bigger fireworks show, with a golden finale", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0], q = g.peasants[1], i;
  know(g, ["farm", "festival"]);
  g.festT = 0; p.festCD = 0; q.coal = 5; q.gold = 2;
  check(w.iPlanFestival(g, p), "nowhere for a show");
  var k = p.task, n0 = k.n;
  for (i = 0; i < 2000 && !k.on; i++) { sim.step(w, 1); if (p.task !== k) p.task = k; }
  check(k.on && k.gold && k.n === n0 + 3, "the show did not take the coal and gold (" + k.n + "/" + n0 + ", gold " + k.gold + ")");
  check(q.coal === 2 && q.gold === 1, "nothing came out of the pockets (" + q.coal + ", " + q.gold + ")");
});

test("a gallery goes on through the rock for the stone once there is nothing better ahead", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0], k;
  know(g, ["farm", "dig", "mine"]);
  for (k = 0; k < g.peasants.length && !sites(g, "mine").length; k++) { p = g.peasants[k]; w.mPlanMine(g, p); }
  var m = sim.build(w, sites(g, "mine")[0]);
  /* nothing worth having anywhere in the rock */
  for (var j = 0; j < g.m.length; j++) if (g.m[j] === w.MAT.COAL || g.m[j] === w.MAT.ORE || g.m[j] === w.MAT.GOLD || g.m[j] === w.MAT.ROCKSALT) g.m[j] = w.MAT.STONE;
  var r = w.mTunnelPlot(g, m, 1) || w.mTunnelPlot(g, m, -1);
  check(r && r.plan.length > 0 && !r.ore, "no gallery for the stone");
});

test("a bucket spilled down the head of a mine is bailed out, not swum in for ever", function () {
  var w = sim.load(1), g = w.g, p = null, k;
  know(g, ["farm", "dig", "mine"]);
  for (k = 0; k < g.peasants.length && !sites(g, "mine").length; k++) { p = g.peasants[k]; w.mPlanMine(g, p); }
  var m = sim.build(w, sites(g, "mine")[0]);
  var j1 = (m.S - 1) * g.gw + m.col, j2 = j1 + 1;
  w.sandPlace(g, j1, w.MAT.WATER); w.sandPlace(g, j2, w.MAT.WATER);
  w.bInspect(g, m, g.sites.indexOf(m));
  check(m.repair, "a puddle on the ladder did not reopen the mine");
  for (k = 0; k < 3000 && !m.done; k++) { if (!p.task || p.task.site !== m.id) { p.task = btask(m.id); p.failSite = 0; } p.hunger = 0; p.tired = 0; sim.step(w, 1); }
  check(m.done, "the puddle was never bailed out");
  check(!m.plan.some(function (e) { return w.LIQUID[g.m[e.i]]; }), "water left in the mine");
});

test("peasants grow old and go quietly, and somebody new walks into the valley", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0], i;
  sim.step(w, 120);
  var n = g.peasants.filter(function (q) { return !q.dead; }).length, rip = g.rip;
  check(g.popGoal === n, "the valley does not know how many it holds (" + g.popGoal + ")");
  /* very old, and asleep */
  p.born = g.tick - w.pLifespan(p) - 10; p.sleep = 100; p.task = null;
  for (i = 0; i < 120; i++) sim.step(w, 1);
  check(p.dead && g.rip === rip + 1, "old age did not take them");
  check(g.dead.length && /old|life|peaceful|nodded/.test(g.dead[g.dead.length - 1].note), "the cross would not say how: " + JSON.stringify(g.dead));
  g.arriveT = 0;
  for (i = 0; i < 400 && g.peasants.filter(function (q) { return !q.dead; }).length < n; i++) sim.step(w, 1);
  check(g.peasants.filter(function (q) { return !q.dead; }).length === n, "nobody new came");
  check(g.got.arrive, "nobody noticed the newcomer");
});

/* a valley whose first villagers reached their time a few hundred ticks apart, for years: each going put the next
   newcomer off again, and nobody new came at all until they had nearly all gone */
test("each villager who goes of old age is owed somebody new, and the next one going does not put that off", function () {
  var w = sim.load(1), g = w.g;
  sim.step(w, 120);
  function alive() { return g.peasants.filter(function (q) { return !q.dead; }).length; }
  function old(p) { p.born = g.tick - w.pLifespan(p) - 10; p.sleep = 100; p.task = null; p.state = "walk"; p.climb = null; p.fire = 0; p.panic = 0; }
  var n = alive(), L = g.peasants.filter(function (q) { return !q.dead; }), a = L[0], b = L[1];
  check(n >= 3 && g.popGoal === n, "(the test wants a village of three or more: " + n + ")");
  g.arriveT = 0;
  old(a); w.pLife(g);
  check(a.dead && g.arriveDue && g.arriveDue.length === 1, "the first did not go, or nobody is owed for them");
  var due = g.arriveDue[0];
  check(due > g.tick, "somebody new is due the same day");
  /* the second goes a little before the first one's newcomer is due */
  g.tick = due - 200; old(b); w.pLife(g);
  check(b.dead && g.arriveT > due, "(the test wants the second going to put the next newcomer off)");
  g.tick = due; w.pLife(g);
  check(alive() === n - 1, "the first one's newcomer did not come when due: " + alive() + " of " + n);
  g.tick = g.arriveDue[0]; w.pLife(g);
  check(alive() === n && !g.arriveDue.length, "the second one's did not come: " + alive() + " of " + n);
  /* (and a village made up some other way owes nobody) */
  old(L[2]); w.pLife(g);
  g.popGoal = alive(); w.pLife(g);
  check(!g.arriveDue.length, "a village at its count still owes " + g.arriveDue.length);
});

test("one graveyard, never more than ten crosses: the oldest weathers away, and nobody puts it back", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0], k, L;
  know(g, ["grave"]);
  function owe(n) { g.dead.push({ name: "TEST " + n, note: "rest easy", site: 0 }); }
  for (k = 0; k < 14; k++) {
    owe(k);
    check(w.iPlanGrave(g, p), "no cross for the " + (k + 1) + "th");
    sim.build(w, sites(g, "grave").filter(function (s) { return !s.done; })[0]);
    L = sites(g, "grave");
    check(L.length <= w.I_GRAVE_MAX, L.length + " crosses standing");
  }
  check(L.length === w.I_GRAVE_MAX, "only " + L.length + " crosses");
  var xs = L.map(function (s) { return s.cx; }), lo = Math.min.apply(null, xs), hi = Math.max.apply(null, xs);
  check(hi - lo <= w.I_GRAVE_GAP * (w.I_GRAVE_MAX + 2), "crosses all over the valley: " + xs.join(","));
  check(!w.iGraveDue(g), "a cross that weathered away is owed again");
  /* an old village, with crosses everywhere: they go, one at a time, down to ten */
  var at = L[0];
  for (k = 0; k < 3; k++) w.bNew(g, "grave", p, [], [at.x0 + 60 + k * 9, at.y0, at.x1 + 60 + k * 9, at.y1], { of: "OLD " + k, done: true });
  for (k = 0; k < 4; k++) w.iGraveyardStep(g);
  check(sites(g, "grave").length === w.I_GRAVE_MAX, sites(g, "grave").length + " crosses after weathering");
});

test("a peasant you make yourself raises the count the valley keeps up, and a new valley counts again", function () {
  var w = sim.load(2), g = w.g, i;
  sim.step(w, 120);
  var n = g.popGoal;
  check(n > 0, "(the test wants a village)");
  g.sel = w.PICK.findIndex(function (k) { return k.tool === "peasant"; });
  g.cx = 60; g.cy = 20; g.btn = 0; g.keys = {};
  g.mx = w.PANEL + g.cx * w.CELL; g.my = w.PLAY_Y + g.cy * w.CELL;
  w.gameTap(g, g.mx, g.my);
  check(g.popGoal === n + 1, "making a peasant did not raise the count (" + n + " -> " + g.popGoal + ")");
  w.sandLandscape(g);
  check(g.popGoal == null, "a new valley kept the old one's count");
  sim.step(w, 120);
  check(g.popGoal === g.peasants.filter(function (q) { return !q.dead; }).length, "the new valley did not count its own");
});

test("now and then a duck walks into the valley, but not into a valley full of ducks", function () {
  var w = sim.load(3), g = w.g, i;
  sim.step(w, 120);
  var n = g.ducks.length;
  g.duckArriveT = g.tick;
  for (i = 0; i < 61; i++) sim.step(w, 1);
  check(g.ducks.length > n, "no duck walked in");
  var d = g.ducks[g.ducks.length - 1];
  check(d.x < 40 || d.x > g.gw - 40, "the newcomer did not come from the edge (x " + d.x + ")");
  for (i = 0; i < 240; i++) sim.step(w, 1);
  check(!d.dead, "the newcomer died on arrival");
  /* and a full pond gets nobody new */
  while (g.ducks.filter(function (q) { return !q.baby; }).length < w.D_ARRIVE_UPTO) w.duckWalkIn(g, 0);
  n = g.ducks.length; g.duckArriveT = g.tick;
  for (i = 0; i < 61; i++) sim.step(w, 1);
  check(g.ducks.length <= n, "ducks kept coming into a full valley");
  /* and a family brings its ducklings along behind it */
  var mom = w.duckWalkIn(g, 4), kids = g.ducks.filter(function (q) { return q.baby && q.lead; });
  check(mom && kids.length >= 1, "the mother came without her ducklings");
});

test("with nowhere else for a mine, one of two fields is dug up for it, and never the last", function () {
  var w = sim.load(4), g = w.g, p = g.peasants[0], k, f;
  know(g, ["farm", "dig", "mine"]);
  /* two fields, then every other plot in the valley ruled out by a mine already there */
  for (k = 0; k < 2; k++) { p.planCD = 0; check(w.iPlanFarm(g, p), "(the test wants two fields)"); sim.build(w, sites(g, "farm")[k]); }
  w.eval("var __mp = mMinePlot; mMinePlot = function (g, cx, ref) { var r = M_FARMOK ? __mp(g, cx, ref) : null; return r && mFieldsUnder(g, cx - r.hw - 2, cx + r.hw + 2) ? r : null; }");
  var fields = sites(g, "farm").length, ok = w.mPlanMine(g, p);
  if (ok) {
    check(sites(g, "farm").length === fields - 1, "the mine went in without digging up exactly one field");
    check(sites(g, "mine").length === 1, "no mine");
  }
  /* and with one field left, it stays */
  g.sites.filter(function (s) { return s.kind === "mine"; }).forEach(function (s) { w.bRemove(g, g.sites.indexOf(s)); });
  while (sites(g, "farm").length > 1) w.bRemove(g, g.sites.indexOf(sites(g, "farm")[0]));
  check(!w.mPlanMine(g, p) && sites(g, "farm").length === 1, "the last field was dug up for a mine");
});

test("the next greatest mind gets a statue of their own, but not the same one twice", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0], q = g.peasants[1], r = g.peasants[2];
  know(g, ["farm", "dig", "mine", "masonry"]);
  ["lamp", "fish", "smelt"].forEach(function (k) { g.know[k] = q.name; });
  ["bucket", "grave"].forEach(function (k) { g.know[k] = r.name; });
  g.know.statue = q.name; g.found.gold = 5; p.stone = 24; p.gold = 2; p.planCD = 0;
  check(w.iPlanStatue(g, p), "no first statue");
  sim.build(w, sites(g, "statue")[0]);
  p.planCD = 0;
  check(w.iPlanStatue(g, p), "no second statue");
  var two = sites(g, "statue");
  check(two.length === 2 && two[0].of !== two[1].of, "the same mind got two statues: " + two.map(function (s) { return s.of; }));
});

test("a bell on a house goes up on the ridge, out of everybody's way, and leaves the doors clear", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0];
  p.logs = 20;
  check(w.bPlanHouse(g, p), "(the test wants a house)");
  var h = sim.build(w, sites(g, "house").filter(function (s) { return !s.hut; })[0]);
  know(g, ["farm", "bell"]); g.found.gold = 3; p.gold = 3;
  check(w.mPlanBell(g, p), "nowhere for the bell");
  var b = sites(g, "bell")[0], y, k;
  check(w.bSite(g, b.on) === h, "the bell is not on the house");
  b.plan.forEach(function (e) { check(((e.i / g.gw) | 0) < h.F - 14, "a piece of the belfry at row " + ((e.i / g.gw) | 0) + ", below the ridge (" + (h.F - 14) + ")"); });
  /* the doors, and a cell either side of them, still have a peasant's height of room */
  for (k = -1; k <= 1; k++) for (y = h.F - 9; y < h.F; y++) {
    check(!b.plan.some(function (e) { return e.i === y * g.gw + h.x0 + k || e.i === y * g.gw + h.x1 + k; }), "the bell is in a doorway");
  }
});

test("a peasant who never eats at all starves in the end, and a newcomer does not walk in the same day", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0], i;
  sim.step(w, 120);
  p.hunger = w.P_STARVE - 5;
  /* (on the ground, not halfway up a rope: a rope is no place to notice you are hungry) */
  p.rope = null; p.climb = null; p.jumping = false; p.task = null; p.y = w.mGround(g, Math.floor(p.x)) - 1;
  for (i = 0; i < 20 && !p.dead; i++) sim.step(w, 1);
  check(p.dead, "nobody ever starves");
  var q = g.peasants[1];
  q.born = g.tick - w.pLifespan(q) - 10; q.sleep = 100; q.task = null; g.arriveT = 0;
  for (i = 0; i < 70 && !q.dead; i++) sim.step(w, 1);
  check(q.dead && g.arriveT > g.tick + 1000, "a newcomer is due the moment somebody dies (" + (g.arriveT - g.tick) + ")");
});

/* a shelf of stone drawn in the sky over the left of the valley, filled to the brim with a lake, and a pillar at its
   right-hand end leaning out over the water (as somebody drew it in a village where everybody ended up in it) */
function skyLake(w) {
  var g = w.g, x, y;
  function put(x, y, v) { w.sandPlace(g, y * g.gw + x, v); }
  [[26, 117, 120], [27, 116, 121], [28, 116, 121], [29, 116, 122], [30, 117, 122], [31, 117, 123], [32, 117, 123], [33, 118, 124],
   [34, 118, 125], [35, 119, 125], [36, 119, 125], [37, 120, 125], [38, 120, 125], [39, 120, 126], [40, 121, 127], [41, 120, 128],
   [42, 120, 129], [43, 120, 129], [44, 120, 129], [45, 120, 129], [46, 120, 129]]
    .forEach(function (r) { for (x = r[1]; x <= r[2]; x++) put(x, r[0], w.MAT.STONE); });
  for (y = 47; y < 56; y++) for (x = 0; x <= 129; x++) put(x, y, w.MAT.STONE);
  for (y = 36; y < 47; y++) for (x = 0; x < 120; x++) if (!w.SOLID[g.m[y * g.gw + x]]) put(x, y, w.MAT.WATER);
}

test("a peasant swimming in a lake whose only bank leans out over the water ropes up it, and gets out", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0], t, rip = g.rip;
  sim.step(w, 120);
  skyLake(w);
  p.x = 100.5; p.y = 41; p.task = null; p.rope = null; p.climb = null; p.jumping = false; p.falling = false; p.nav = null;
  for (t = 0; t < 6000 && (p.swimming || p.rope || p.y > 36 && p.y < 47); t++) sim.step(w, 1);
  check(!p.swimming && !p.dead && g.rip === rip, "still in the lake after 6000 ticks, at " + Math.floor(p.x) + "," + Math.floor(p.y));
});

/* (from a player's save: half a dozen of them by a lighthouse, round and round for good between two weeds in a pool. into
   the stalk, down it, breathing all the way; up off the bottom and back. their way out went along the bottom of it) */
test("great works: a stalk of weed up through a lake is water to a swimmer, not air to fall down through, and no way goes along the bottom", function () {
  var w = sim.load(1, { leafRoofs: true }), g = w.g, p = g.peasants[0], M = w.MAT, t, x, y, rip = g.rip;
  know(g, ["concrete"]);
  sim.step(w, 120);
  skyLake(w);
  for (y = 30; y < 47; y++) for (x = 90; x <= 91; x++) w.sandPlace(g, y * g.gw + x, M.PLANT);
  g.wAny = true;
  check(w.navStand(g, 70, 46) === 0, "the bottom of the lake, head under, is somewhere to stand on a way");
  check(w.navStand(g, 70, 35) === 2, "(the test wants the top of the lake swum along)");
  /* in the stalk, a good way under: swimming, short of breath, and up, not falling down it */
  p.x = 90.5; p.y = 44; p.task = null; p.rope = null; p.climb = null; p.jumping = false; p.falling = false; p.nav = null; p.breath = w.P_BREATH;
  sim.step(w, 1);
  check(p.swimming && !p.falling, "in the weed under the water they are " + (p.falling ? "falling" : "not swimming"));
  check(p.breath < w.P_BREATH, "in the weed under the water they breathe");
  for (t = 0; t < 40; t++) sim.step(w, 1);
  check(p.y < 44, "in the weed under the water they went down, to " + Math.floor(p.y));
  /* and out of the lake, as from any other */
  for (t = 0; t < 6000 && (p.swimming || p.rope || p.y > 36 && p.y < 47); t++) sim.step(w, 1);
  check(!p.swimming && !p.dead && g.rip === rip, "still in the lake after 6000 ticks, at " + Math.floor(p.x) + "," + Math.floor(p.y));
});

test("somebody new walks in on the ground the village lives on, not onto a shelf or a pond in the sky", function () {
  var w = sim.load(1), g = w.g, i, x, y;
  sim.step(w, 120);
  g.sites.forEach(function (s) { sim.build(w, s); });
  check(g.sites.some(function (s) { return s.done; }), "(the test wants something built)");
  skyLake(w);
  /* and a dry shelf over the right-hand edge */
  for (y = 45; y < 52; y++) for (x = 200; x < g.gw; x++) w.sandPlace(g, y * g.gw + x, w.MAT.STONE);
  var floor = function (x) { for (var y = 60; y < g.gh; y++) if (!w.AIRY[g.m[y * g.gw + x]]) return y; return -1; };
  /* under the lake on the left, and under the dry shelf on the right: the valley floor, not the top of either */
  [8, 226].forEach(function (x) {
    var y = w.pArriveY(g, x);
    check(y > 60 && Math.abs(y - floor(x)) < 3, "at column " + x + " they would walk in at " + y + ", not on the valley floor (" + floor(x) + ")");
  });
  var n = g.peasants.length;
  g.popGoal = g.peasants.filter(function (q) { return !q.dead; }).length + 1; g.arriveT = 0;
  for (i = 0; i < 60 && g.peasants.length === n; i++) sim.step(w, 1);
  check(g.peasants.length > n, "nobody new came");
  var q = g.peasants[g.peasants.length - 1];
  check(q.y > 60 && !q.swimming, q.name + " walked in at " + Math.floor(q.x) + "," + Math.floor(q.y) + ", up in the sky");
});

test("gold to spare is left at the foot of a statue, for luck", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0], q = g.peasants[1], i, n0 = 0, n1 = 0;
  know(g, ["farm", "dig", "mine", "masonry"]);
  ["lamp", "fish", "smelt"].forEach(function (k) { g.know[k] = q.name; });
  g.know.statue = q.name; g.found.gold = 3; p.stone = 24; p.gold = 1; p.planCD = 0;
  check(w.iPlanStatue(g, p), "nowhere for a statue");
  var s = sim.build(w, sites(g, "statue")[0]);
  for (i = 0; i < g.m.length; i++) if (g.m[i] === w.MAT.GOLD) n0++;
  p.gold = 5;
  for (var tries = 0; tries < 12 && p.gold === 5; tries++) {
    p.task = { kind: "admire", site: s.id, side: 1, t: 0, act: 0 };
    p.x = s.px + 4.5; p.y = s.G - 1;
    for (i = 0; i < 400 && p.task; i++) w.iTask(g, p, p.task);
  }
  for (i = 0; i < g.m.length; i++) if (g.m[i] === w.MAT.GOLD) n1++;
  check(p.gold === 4 && n1 === n0 + 1, "no offering (" + p.gold + " gold, " + n0 + " -> " + n1 + " cells)");
});

test("a tree grown up at the mouth of the furnace is felled, and the iron comes out again", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0], k;
  know(g, ["farm", "dig", "mine", "smelt"]);
  check(w.mPlanFurnace(g, p), "nowhere for a furnace");
  var f = sim.build(w, sites(g, "furnace")[0]);
  check(f.plan.some(function (e) { return e.clear; }), "the furnace keeps no place clear to stand at its mouth");
  /* a trunk right where the smelter stands */
  var tx = f.sx, ty = w.mGround(g, tx) - 1;
  for (k = 0; k < 6; k++) w.sandPlace(g, (ty - k) * g.gw + tx, w.MAT.WOOD);
  w.bInspect(g, f, g.sites.indexOf(f));
  check(f.repair, "the blocked mouth did not reopen the furnace");
  g.peasants.forEach(function (q) { q.mineCD = 1e9; });
  for (k = 0; k < 4000 && !f.done; k++) { if (!p.task || p.task.site !== f.id) { p.task = btask(f.id); p.failSite = 0; } p.hunger = 0; p.tired = 0; sim.step(w, 1); }
  check(f.done, "the tree was never cleared");
  f.stock = { ore: 3, coal: 3 }; var iron = g.iron;
  g.peasants.forEach(function (q) { q.ore = q.coal = 0; });
  watch(w, 6000);
  check(g.iron > iron, "no iron after the mouth was cleared");
});

test("sand slid in over the furnace's mouth after it was built is dug out, and the iron comes out again", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0], k, X, Y;
  know(g, ["farm", "dig", "mine", "smelt"]);
  check(w.mPlanFurnace(g, p), "nowhere for a furnace");
  var f = sim.build(w, sites(g, "furnace")[0]), o = f.spots[0], n = f.plan.length;
  /* A crown above this particular furnace drops into the mouth when the tree
     is felled. Keep this repair about the sand slide. */
  for (X = f.x0 - 8; X <= f.x1 + 8; X++) for (Y = 0; Y < f.G; Y++) {
    var j = Y * g.gw + X;
    if (g.m[j] === w.MAT.PLANT || (g.m[j] === w.MAT.WOOD && !g.bmark[j])) w.heatVanish(g, j);
  }
  /* a heap of sand, four deep, over where the smelter stands (deeper than anything planned clear there) */
  for (X = o.x - 1; X <= o.x + 1; X++) { if (X >= o.a && X <= o.b) continue; for (Y = o.y; Y > o.y - 4; Y--) w.sandPlace(g, Y * g.gw + X, w.MAT.SAND); }
  w.bInspect(g, f, g.sites.indexOf(f));
  check(f.repair, "the buried mouth did not reopen the furnace");
  g.peasants.forEach(function (q) { q.mineCD = 1e9; });
  for (k = 0; k < 6000 && !f.done; k++) { if (!p.task || p.task.site !== f.id) { p.task = btask(f.id); p.failSite = 0; } p.hunger = 0; p.tired = 0; sim.step(w, 1); }
  check(f.done, "the sand was never cleared");
  check(w.mGround(g, o.x) >= o.y, "sand still heaped over the mouth");
  f.stock = { ore: 3, coal: 3 }; var iron = g.iron;
  g.peasants.forEach(function (q) { q.ore = q.coal = 0; });
  watch(w, 6000);
  check(g.iron > iron, "no iron after the mouth was cleared");
});

test("sand heaped against a watchtower's door, so nobody can walk in, is dug away", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0], k, X;
  know(g, ["farm", "dig", "masonry"]);
  check(w.mPlanTower(g, p), "nowhere for a tower");
  var t = sim.build(w, sites(g, "tower")[0]), o = t.spots[1];
  check(w.mDoorOpen(g, o), "the new tower's door cannot be walked into");
  /* a bank of sand three high across the way in, under the lintel (a step or two they duck under: three, no) */
  for (X = o.door + 1; X <= o.door + 3; X++) for (var Y = w.mGround(g, X) - 1; Y >= t.F - 3; Y--) w.sandPlace(g, Y * g.gw + X, w.MAT.SAND);
  check(!w.mDoorOpen(g, o), "a bank three high up to the door, under its lintel, is still walkable");
  w.bInspect(g, t, g.sites.indexOf(t)); g.tick += 600; w.bInspect(g, t, g.sites.indexOf(t));   /* (blocked twice running) */
  check(t.repair, "the blocked door did not reopen the tower");
  for (k = 0; k < 6000 && !t.done; k++) { if (!p.task || p.task.site !== t.id) { p.task = btask(t.id); p.failSite = 0; } p.hunger = 0; p.tired = 0; sim.step(w, 1); }
  check(t.done && w.mDoorOpen(g, o), "the way in was never dug out");
});

test("a really hungry peasant goes for the wheat in a field, however far, rather than down the mine", function () {
  var w = sim.load(1), g = w.g, k, f = null;
  for (k = 0; k < 40 && !f; k++) {
    sim.step(w, 1000);
    f = sites(g, "farm").filter(function (s) { return s.plan.some(function (e) { return g.m[e.i] === w.MAT.WHEAT; }); })[0];
  }
  check(f, "no field ever had wheat in it");
  var p = g.peasants.filter(function (q) { return !q.dead; }).sort(function (a, b) { return Math.abs(b.x - f.cx) - Math.abs(a.x - f.cx); })[0];
  p.hunger = w.P_HUNGRY * 3; p.task = null; p.eatCD = 0; p.avoidT = 0; p.boards = p.logs = 0;
  w.pPickTask(g, p);
  check(p.task && p.task.kind === "eat", "a starving peasant did not go for food: " + (p.task && p.task.kind));
  check(g.m[p.task.y * g.gw + p.task.x] === w.MAT.WHEAT, "they went for something other than the field's wheat");
  check(p.task.want, "no long walk allowed for it");
});

test("with iron to spare, a village puts up an iron street lamp between the houses, and it is lit", function () {
  var w = sim.load(1), g = w.g, k, h = null;
  for (k = 0; k < 30 && !h; k++) { sim.step(w, 1000); h = sites(g, "house").filter(function (s) { return s.done; })[0]; }
  check(h, "no house ever went up");
  know(g, ["lamp", "mine", "smelt", "forge"]);
  var p = g.peasants.filter(function (q) { return !q.dead; })[0];
  g.peasants.forEach(function (q) { q.iron = 0; }); p.iron = 20;
  check(w.IDEAS.filter(function (I) { return I.id === "post"; })[0].ready(g), "nobody thought of street lamps with 20 iron to hand");
  g.know.post = "TEST";
  check(w.iPlanPost(g, p), "nowhere for a street lamp");
  var s = sites(g, "post")[0];
  sim.build(w, s);
  check(s.done && g.m[s.plan[s.plan.length - 1].i] === w.MAT.LAMP, "the lamp is not up on its post");
  /* (a post is iron: nobody has to walk round it) */
  check(w.P_PASS[w.MAT.GIRDER], "the post is in everybody's way");
  w.gameDraw(g, w.ctx);
});

test("a peasant with a rocket pack under a roof walks out to open sky, and flies from there", function () {
  var w = sim.load(7), g = w.g, k, x, p = g.peasants[0];
  g.know.oil = "TEST"; g.know.rocket = "TEST";
  /* stood under a stone slab, with open ground about */
  for (x = 60; x < g.gw - 60; x++) { var gy = w.mGround(g, x); if (gy > 40 && w.oSkyOk(g, x, gy - 1)) break; }
  for (k = -2; k <= 2; k++) w.sandPlace(g, (gy - 12) * g.gw + x + k, w.MAT.STONE);
  g.peasants.forEach(function (q) { if (q !== p) q.x = 5; });
  p.x = x + 0.5; p.y = gy - 1; p.state = "walk"; p.task = null; p.pack = 1; p.fuel = 2; p.bored = 2000; p.hunger = 0;
  check(!w.oLaunch(g, p), "launched straight up into the stone");
  check(w.oGoLaunch(g, p), "found nowhere with open sky");
  for (k = 0; k < 2000 && p.state !== "fly"; k++) { p.hunger = 0; p.tired = 0; sim.step(w, 1); }
  check(p.state === "fly", "never got off the ground");
});

test("a site nobody can ever walk to is given up after enough tries, and a furnace's standing row is the one over the ground", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0], k;
  know(g, ["farm", "dig", "mine", "smelt", "masonry"]);
  check(w.mPlanFurnace(g, p), "nowhere for a furnace");
  var f = sites(g, "furnace")[0];
  check(f.sy === w.mGround(g, f.sx) - 1, "the furnace's standing row is " + f.sy + ", the ground under it at " + w.mGround(g, f.sx));
  check(w.mPlanTower(g, p), "nowhere for a tower");
  var t = sites(g, "tower")[0];
  for (k = 0; k < 30 && g.sites.indexOf(t) >= 0; k++) w.bFail(g, p, t, 10, "walk");
  check(g.sites.indexOf(t) < 0, "a tower nobody could get to " + k + " times is still planned (lost " + t.lost + ")");
});

/* -------------------------------------------------------------------
   what is left over (leftovers.ts)
   ------------------------------------------------------------------- */
/* a layer of v, n deep, over the top of the ground from x0 to x1 */
function coat(w, x0, x1, v, n) {
  var g = w.g;
  for (var x = x0; x <= x1; x++) {
    var G = w.mGround(g, x);
    if (G < 2) continue;
    for (var k = 1; k <= n; k++) { var j = (G - k) * g.gw + x; if (w.AIRY[g.m[j]]) w.sandPlace(g, j, v); }
  }
}
function count(w, v) { var n = 0; for (var i = 0; i < w.g.m.length; i++) if (w.g.m[i] === v) n++; return n; }

test("loose ash and salt lying about are picked up, and the ash puts potash into a farmer's head", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0], x = Math.floor(p.x);
  know(g, ["farm"]);
  w.iPlanFarm(g, p, true); sim.build(w, sites(g, "farm")[0]);
  coat(w, x + 6, x + 12, w.MAT.ASH, 1);
  p.task = null; p.bored = 800; p.lGatherT = 0;
  check(w.lGoGather(g, p) && p.task.kind === "gather", "nobody went to pick up the ash");
  for (var k = 0; k < 2000 && p.task && p.task.kind === "gather"; k++) sim.step(w, 1);
  check((p.ash || 0) >= 3 && g.found.ash >= 3, "only " + (p.ash || 0) + " ash in their pockets");
  check(p.spark === "potash" || g.know.potash, "sweeping ash by a field put nothing in their head (" + p.spark + ")");
  /* (a lump of glass the lightning left is a find; a glass window is not) */
  var G = w.mGround(g, x + 30);
  for (var dx = 0; dx < 20; dx++) w.sandPlace(g, (G - 1) * g.gw + x + 20 + dx, w.MAT.GLASS);
  check(!w.lPickable(g, p, x + 25, G - 1), "they would take a glass wall to pieces");
});

test("with snow on the ground, the bored throw snowballs at each other, and it spreads", function () {
  var w = sim.load(1), g = w.g, x = Math.floor(g.peasants[0].x), most = 0;
  coat(w, x - 40, x + 40, w.MAT.SNOW, 2);
  g.peasants.forEach(function (q) { q.bored = 800; q.hunger = 0; q.lSnowT = 1e9; });   /* (no snowmen: this is about the fight) */
  for (var t = 0; t < 5000; t++) {
    sim.step(w, 1);
    most = Math.max(most, g.peasants.filter(function (q) { return q.task && q.task.kind === "snowball"; }).length);
  }
  check(g.lfights >= 1, "nobody ever threw one back");
  check(most >= 3 && g.got.snowball, "at most " + most + " in a snowball fight");
});

test("a snowman is built out of the snow about, with a name, and melts in the end", function () {
  var w = sim.load(2), g = w.g, p = g.peasants[0], x = Math.floor(p.x), k, m = null;
  coat(w, x - 50, x + 50, w.MAT.SNOW, 2);
  g.peasants.forEach(function (q) { q.x = 5; q.task = null; });   /* (out of the way) */
  p.x = x + 0.5; p.y = w.mGround(g, x) - 1; p.bored = 800; p.hunger = 0; p.task = null;
  var snow = w.pFind(g, p, w.P_SNOW, 40, w.lSnowy, 10);
  check(w.lGoSnowman(g, p, snow), "nowhere for a snowman");
  for (k = 0; k < 3000 && !(m = g.lsnowmen.filter(function (s) { return s.up; })[0]); k++) { sim.step(w, 1); if (!p.task) p.task = { kind: "snowman", man: g.lsnowmen[0].id, t: 0, act: 0, hand: 0 }; }
  check(m, "no snowman finished in 3000 ticks");
  var his = w.L_SNOWMAN.filter(function (c) { return w.pCell(g, m.x + c[1], m.G - 1 - c[0]) === w.MAT.PACKSNOW; }).length;
  check(his === w.L_SNOWMAN.length, his + " cells of packed snow, for a snowman of " + w.L_SNOWMAN.length);
  check(g.feed.some(function (f) { return f.text.indexOf("snowman") >= 0 && f.text.indexOf(w.iName(m.name)) >= 0; }), "the snowman has no name in the news");
  /* the thaw: packed snow melts like snow does, and he is mourned */
  for (var i = 0; i < g.m.length; i++) if (g.m[i] === w.MAT.PACKSNOW) { g.T[i] = 10; g.lat[i] = 2000; }
  sim.step(w, 300);
  check(g.lsnowmen.indexOf(m) < 0 && count(w, w.MAT.PACKSNOW) === 0, "the snowman did not melt");
  check(g.feed.some(function (f) { return f.text.indexOf("has melted") >= 0; }), "nobody noticed he melted");
});

test("a bored peasant goes skating on a stretch of ice, on purpose, back and forth", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0], x = Math.floor(p.x), xx, laps = 0;
  for (xx = x - 30; xx <= x + 30; xx++) w.sandPlace(g, w.mGround(g, xx) * g.gw + xx, w.MAT.ICE);
  p.task = null; p.bored = 800; p.hunger = 0; p.lSkateT = 0;
  check(w.lGoSkate(g, p), "no ice to skate on");
  for (var t = 0; t < 2000 && p.task && p.task.kind === "skate"; t++) { sim.step(w, 1); laps = Math.max(laps, p.task ? p.task.laps : 0); }
  check(g.got.skate, "they never got onto the ice");
  check(laps >= 1, "they never turned round on it");
});

test("salt is flung on the ice where somebody slipped, and melts it into brine", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0], x = Math.floor(p.x) + 12, xx, y = 0;
  know(g, ["salt"]);
  /* ice a good few cells thick, so it does not just melt on its own */
  for (xx = x - 6; xx <= x + 6; xx++) { y = w.mGround(g, xx); for (var d = 0; d < 4; d++) w.sandPlace(g, (y + d) * g.gw + xx, w.MAT.ICE); }
  g.lslip.push({ x: x, y: w.mGround(g, x), t: g.tick });
  g.peasants.forEach(function (q) { q.x = 5; q.task = null; });
  p.x = x - 14.5; p.y = w.mGround(g, x - 15) - 1; p.salt = 6; p.task = null; p.lGritT = 0;
  check(w.lGoGrit(g, p), "nobody went to salt the ice");
  var ice0 = count(w, w.MAT.ICE);
  for (var t = 0; t < 2500; t++) sim.step(w, 1);
  check(p.salt <= 4 && g.got.grit, "only " + (6 - p.salt) + " handfuls of salt flung");
  check(count(w, w.MAT.ICE) < ice0 - 4 && count(w, w.MAT.SALTWATER) > 0, "the ice did not melt (" + ice0 + " -> " + count(w, w.MAT.ICE) + ")");
});

test("a fish caught on a full stomach is salted and kept, and eaten when they are hungry", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0];
  know(g, ["salt", "fish"]);
  p.salt = 2; p.hunger = 0;
  check(w.lSaltFish(g, p) && p.fish === 1 && p.salt === 1, "the fish was not salted");
  p.hunger = w.P_HUNGRY * 3; p.task = null; p.eatCD = 0;
  w.pPickTask(g, p);
  check(p.fish === 0 && p.hunger === w.P_HUNGRY * 3 - 1400 && g.got.saltfish, "the salt fish was not eaten");
});

test("potash makes the wheat grow faster, on its own field only, and frost stops it", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0];
  know(g, ["farm", "potash"]);
  w.iPlanFarm(g, p, true);
  var f = sim.build(w, sites(g, "farm")[0]), i = f.plan.filter(function (e) { return e.v === w.MAT.CROP; })[0].i, x = i % g.gw;
  g.lboost = new Uint8Array(g.gw); g.lboostY = new Int16Array(g.gw);
  check(w.lGrowth(g, i, x) === 1, "plain wheat grows at " + w.lGrowth(g, i, x));
  g.peasants.forEach(function (q) { q.x = 5; q.task = null; });
  p.x = f.cx; p.y = f.G - 1; p.ash = 3; p.task = null;
  check(w.lGoPotash(g, p), "nobody went to rake ash into the field");
  for (var t = 0; t < 1500 && p.task; t++) sim.step(w, 1);
  sim.step(w, 20);
  check(f.potash > g.tick && w.lGrowth(g, i, x) === w.L_GROW, "potash did not speed it up (" + w.lGrowth(g, i, x) + ")");
  g.T[i] = -5;
  check(w.lGrowth(g, i, x) === 0, "frozen wheat still grows");
  /* (the boost is the field's own: a bush in the same columns, well up a cliff over it, gets none of it) */
  check(w.lBoost(g, x, f.G - 1) & 1 && !w.lBoost(g, x, f.G - 40), "the potash reaches up the whole column");
});

test("coal, salt and ash are ground into black powder, never by a fire", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0];
  know(g, ["mine", "powder"]);
  p.coal = 2; p.salt = 2; p.ash = 4; p.hunger = 0; p.task = { kind: "grind", t: 0, act: 0, away: 0 };
  /* a torch burning a few steps off: they walk off from it first */
  var fx = Math.floor(p.x) + 9, fy = Math.floor(p.y) - 2;
  w.sandPlace(g, fy * g.gw + fx, w.MAT.TORCH);
  for (var t = 0; t < 1200 && p.task && p.task.kind === "grind"; t++) sim.step(w, 1);
  check(p.powder === 1 && p.coal === 1 && p.salt === 1 && p.ash === 2, "no powder made: " + w.mPockets(p));
  check(Math.abs(p.x - fx) > 10, "they ground it right next to the torch");
});

test("a charge set in a gallery takes the face out a few columns at once, and whoever lit it stands well back", function () {
  var w = sim.load(2), g = w.g, p = null, k;
  know(g, ["farm", "dig", "mine", "powder"]);
  for (k = 0; k < g.peasants.length && !sites(g, "mine").length; k++) { p = g.peasants[k]; w.mPlanMine(g, p); }
  sim.build(w, sites(g, "mine")[0]);
  p.task = null;
  check(w.mPlanTunnel(g, p), "no gallery");
  var tn = sites(g, "tunnel")[0], rock = function () { return tn.plan.filter(function (e) { return w.ROCK[g.m[e.i]]; }).length; };
  check(!w.lFace(g, tn), "a charge would go in right by the shaft, with nowhere to stand back to");
  /* (the first stretch dug by hand) */
  tn.plan.forEach(function (e) { if (e.ph < 10 && w.ROCK[g.m[e.i]]) w.sandPlace(g, e.i, w.MAT.EMPTY); });
  var r0 = rock();
  g.peasants.forEach(function (q) { if (q !== p) { q.task = null; q.mineCD = 1e9; q.x = 5; } });
  p.powder = 1; p.hunger = 0; p.x = tn.xa + 0.5; p.y = tn.B; p.climb = null; p.task = null;
  check(w.lGoBlast(g, p), "no charge set");
  var far = 0;
  g.peasants.forEach(function (q) { if (q !== p) q.taskCD = 1e9; });   /* (nobody else down there with a pick) */
  for (var t = 0; t < 2000 && !g.got.blast; t++) { sim.step(w, 1); if (g.lcharges.length) far = Math.abs(p.x - g.lcharges[0].x); }
  check(r0 - rock() >= 12, "the charge took out " + (r0 - rock()) + " cells");
  check(far >= 8, "they were " + far.toFixed(1) + " from it when it went off");
  check(!(p.stun > 0), "whoever lit it flattened themselves");
  check(g.got.blast && !p.dead, "no blast, or it killed them");
});

test("a charge thrown in the pond brings up fish for whoever is on the bank, and puts the ducks up", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0];
  know(g, ["fish", "powder"]);
  g.peasants.forEach(function (q) { q.task = null; q.taskCD = 1e9; });
  p.taskCD = 0; p.powder = 1; p.hunger = 2000; p.bored = 1000; p.lBombT = 0;
  check(w.lGoBombFish(g, p), "no pond to throw it in");
  var h0 = 0;
  for (var t = 0; t < 4000 && !g.got.bombfish; t++) { sim.step(w, 1); if (p.task && p.task.kind === "bombfish") h0 = p.hunger; }
  check(g.got.bombfish && p.powder === 0, "the charge never went in the pond");
  check(p.hunger < h0, "whoever threw it did not eat");
});

test("glass is made at the furnace out of sand and coal, and a glasshouse goes up over a field", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0];
  know(g, ["farm", "dig", "mine", "smelt", "glass"]);
  check(w.mPlanFurnace(g, p), "nowhere for a furnace");
  var fu = sim.build(w, sites(g, "furnace")[0]);
  fu.stock = { coal: 10 };
  w.iPlanFarm(g, p, true);
  var f = sim.build(w, sites(g, "farm")[0]);   /* (a field wanting a roof: that is what the glass is for) */
  g.peasants.forEach(function (q) { q.task = null; q.mineCD = 1e9; });
  p.task = { kind: "glassblow", site: fu.id, t: 0, act: 0, n: 0 }; p.hunger = 0;
  for (var t = 0; t < 3600 && p.task && p.task.kind === "glassblow"; t++) sim.step(w, 1);
  check((p.glass || 0) >= 2 && g.got.glass, "no glass made: " + w.mPockets(p));
  p.glass = 14; p.iron = 6; p.task = null; p.planCD = 0;
  check(w.lPlanGlasshouse(g, p), "no glasshouse planned");
  var gh = sites(g, "glasshouse")[0];
  check(gh.plan.every(function (e) { return e.v !== w.MAT.GLASS || ((e.i / g.gw) | 0) === f.G - w.L_ROOF; }), "the roof is not over the field");
  check(w.P_PASS[w.MAT.GIRDER], "the posts are in everybody's way");
  for (t = 0; t < 6000 && !gh.done; t++) sim.step(w, 1);
  sim.step(w, 20);
  check(gh.done && g.lboost[f.x0] & 2, "the glasshouse never went up (" + Math.round(w.bShare(g, gh) * 100) + "%)");
  check(!w.iThirsty(g, f), "a field under glass still wants watering");
  /* the glass keeps the warmth in: chill the field hard, and under the roof it comes back up, a little at a time */
  var crop = f.plan.filter(function (e) { return e.v === w.MAT.CROP; }).map(function (e) { return e.i; });
  crop.forEach(function (i) { g.T[i] = -6; });
  check(crop.every(function (i) { return w.lGrowth(g, i, i % g.gw) === 0; }), "chilled wheat under glass still grows");
  sim.step(w, 1200);
  var warm = crop.filter(function (i) { return g.T[i] > w.L_FROST; }).length;
  check(warm >= crop.length - 1, "only " + warm + " of " + crop.length + " stalks warmed back up under the glass");
});

test("a snowman is nobody's to dig up, and packed snow melts, dissolves and blows apart like snow", function () {
  var w = sim.load(2), g = w.g, p = g.peasants[0], x = Math.floor(p.x), k;
  coat(w, x - 50, x + 50, w.MAT.SNOW, 2);
  var snow = w.pFind(g, p, w.P_SNOW, 40, w.lSnowy, 10);
  check(w.lGoSnowman(g, p, snow), "nowhere for a snowman");
  var m = g.lsnowmen[0];
  check(w.bMarked(g, m.x, m.G - 3) && w.bMarked(g, m.x, m.G), "a snowman's spot is not marked as anybody's");
  /* a site given up elsewhere re-marks the plans: the snowman stays marked */
  know(g, ["farm"]); w.iPlanFarm(g, g.peasants[3], true);
  var fi = g.sites.indexOf(sites(g, "farm")[0]); w.bRemove(g, fi);
  check(w.bMarked(g, m.x, m.G - 3), "removing a site unmarked the snowman");
  w.lDropMan(g, m);
  check(!w.bMarked(g, m.x, m.G - 3), "a snowman given up still holds his spot");
  /* packed snow: a bang melts it, it does not set it on fire */
  var spot = clearSpot(w, 120), X = spot.x, Y = spot.gy - 6, dx, dy;
  for (dy = 0; dy < 3; dy++) for (dx = 0; dx < 3; dx++) w.sandPlace(g, (Y + dy) * g.gw + X + dx, w.MAT.PACKSNOW);
  w.sandBoom(g, (Y + 1) * g.gw + X - 2, 3, 1);
  for (dy = 0; dy < 3; dy++) for (dx = 0; dx < 3; dx++) check(g.m[(Y + dy) * g.gw + X + dx] !== w.MAT.FIRE, "a bang set packed snow on fire");
  /* and salt melts it, as it melts snow */
  var s2 = clearSpot(w, 200), j = (s2.gy - 1) * g.gw + s2.x;
  [j - 1, j + 1].forEach(i => w.sandPlace(g, i, w.MAT.STONE));
  w.sandPlace(g, j, w.MAT.PACKSNOW); g.T[j] = -15; w.sandPlace(g, j - g.gw, w.MAT.SALT);
  for (k = 0; k < 200 && g.m[j] === w.MAT.PACKSNOW; k++) { g.T[j] = -15; sim.step(w, 1); }
  check(g.m[j] !== w.MAT.PACKSNOW, "salt does not melt packed snow");
});

test("full pockets of ash go into the store by the furnace, and the makings of a charge are fetched back out", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0];
  know(g, ["farm", "dig", "mine", "smelt", "powder"]);
  check(w.mPlanFurnace(g, p), "nowhere for a furnace");
  var f = sim.build(w, sites(g, "furnace")[0]);
  g.peasants.forEach(function (q) { q.task = null; q.taskCD = 1e9; q.mineCD = 1e9; });
  p.taskCD = 0; p.ash = 12; p.lStoreT = 0; p.hunger = 0;
  check(w.lGoStore(g, p) && p.task.put, "full pockets of ash went nowhere");
  for (var t = 0; t < 2400 && p.task && p.task.kind === "store"; t++) sim.step(w, 1);
  check(p.ash === w.L_KEEP && f.stock.ash === 12 - w.L_KEEP, "the ash did not go in the store: " + p.ash + " in hand, " + f.stock.ash + " stored");
  /* coal and salt, and no ash (and the village has charges enough, so this is a fetch, not a grind): the ash is fetched */
  p.ash = 0; p.coal = 2; p.salt = 2; p.powder = 1; g.peasants[1].powder = 2; p.task = null; p.lStoreT = 0;
  check(w.lGoStore(g, p) && !p.task.put && p.task.what === "ash", "nobody went to the store for ash");
  for (t = 0; t < 2400 && p.task && p.task.kind === "store"; t++) sim.step(w, 1);
  check(p.ash >= 2, "no ash fetched out of the store (" + p.ash + ")");
});

test("a village short of salt boils a bucket of brine down at the furnace", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0];
  know(g, ["farm", "dig", "mine", "smelt", "salt", "bucket"]);
  check(w.mPlanFurnace(g, p), "nowhere for a furnace");
  var fu = sim.build(w, sites(g, "furnace")[0]);
  fu.stock = { coal: 1 };   /* (a lump of coal to boil it on) */
  /* a little pool of brine in the ground a way off: stone round it, so it stays put */
  var x0 = fu.x1 + 20, G = w.mGround(g, x0), x, y;
  for (x = x0 - 1; x <= x0 + 6; x++) for (y = G; y <= G + 3; y++) w.sandPlace(g, y * g.gw + x, x === x0 - 1 || x === x0 + 6 || y === G + 3 ? w.MAT.STONE : w.MAT.SALTWATER);
  g.peasants.forEach(function (q) { q.task = null; q.taskCD = 1e9; q.mineCD = 1e9; q.salt = 0; });
  p.taskCD = 0; p.hunger = 0; p.lBrineT = 0; p.x = x0 - 5.5; p.y = w.mGround(g, x0 - 6) - 1; p.wade = false;
  check(w.lGoBrine(g, p), "nobody went for brine");
  for (var t = 0; t < 3600 && p.task && p.task.kind === "brine"; t++) sim.step(w, 1);
  check((p.salt || 0) >= 1 && g.brineT, "no salt out of the brine (" + p.salt + ")");
  check(fu.stock.coal === 0, "boiling it burned no coal");
});

test("a glasshouse keeps the wheat warmer than the open field through a cold snap", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0];
  know(g, ["farm", "dig", "mine", "smelt", "glass"]);
  w.iPlanFarm(g, p, true); var f = sim.build(w, sites(g, "farm")[0]);
  w.iPlanFarm(g, g.peasants[5], true); var f2 = sim.build(w, sites(g, "farm").filter(function (s) { return s !== f; })[0]);
  p.glass = 14; p.iron = 6; p.planCD = 0;
  check(w.lPlanGlasshouse(g, p), "no glasshouse");
  var gh = sim.build(w, sites(g, "glasshouse")[0]);
  g.peasants = [];   /* keep the control field in the open for the entire cold snap */
  function avg(F) { var c = F.plan.filter(function (e) { return e.v === w.MAT.CROP; }); return c.reduce(function (a, e) { return a + g.T[e.i]; }, 0) / c.length; }
  function inside(x, y) { return x >= gh.x0 && x <= gh.x1 && y > gh.R && y <= f.G; }
  for (var t = 0; t < 1000; t++) {
    for (var y = 0; y < g.gh; y++) for (var x = 0; x < g.gw; x++) { var j = y * g.gw + x; if (g.m[j] === w.MAT.EMPTY && !inside(x, y)) g.T[j] = -15; }
    sim.step(w, 1);
  }
  check(avg(f) > w.L_FROST && avg(f2) < w.L_FROST, "under glass " + avg(f).toFixed(1) + ", in the open " + avg(f2).toFixed(1));
});

test("with coal, salt and ash on the furnace's pile, somebody fetches the makings and grinds a charge", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0];
  know(g, ["farm", "dig", "mine", "smelt", "powder", "salt"]);
  check(w.mPlanFurnace(g, p), "nowhere for a furnace");
  var f = sim.build(w, sites(g, "furnace")[0]);
  f.stock = { coal: 4, salt: 4, ash: 8 };
  g.peasants.forEach(function (q) { q.task = null; q.taskCD = 1e9; q.mineCD = 1e9; q.coal = q.salt = q.ash = q.powder = 0; });
  p.taskCD = 0; p.hunger = 0;
  for (var k = 0; k < 40 && !(p.task && p.task.kind === "store" && p.task.want < 0); k++) { p.task = null; p.lStoreT = 0; w.lGoStore(g, p); }
  check(p.task && p.task.kind === "store" && p.task.want < 0, "nobody went to the pile for the makings of a charge");
  for (var t = 0; t < 3000 && !(p.powder >= 1); t++) sim.step(w, 1);
  check(p.powder >= 1, "no charge ground out of the pile: " + w.mPockets(p) + ", pile " + JSON.stringify(f.stock));
});

test("a snowman blown apart by a bang is not said to have melted", function () {
  var w = sim.load(2), g = w.g, p = g.peasants[0], x = Math.floor(p.x), k, m = null;
  coat(w, x - 50, x + 50, w.MAT.SNOW, 2);
  g.peasants.forEach(function (q) { q.x = 5; q.task = null; });
  p.x = x + 0.5; p.y = w.mGround(g, x) - 1; p.bored = 800; p.hunger = 0; p.task = null;
  check(w.lGoSnowman(g, p, w.pFind(g, p, w.P_SNOW, 40, w.lSnowy, 10)), "nowhere for a snowman");
  for (k = 0; k < 3000 && !(m = g.lsnowmen.filter(function (s) { return s.up; })[0]); k++) { sim.step(w, 1); if (!p.task && g.lsnowmen[0]) p.task = { kind: "snowman", man: g.lsnowmen[0].id, t: 0, act: 0, hand: 0 }; }
  check(m, "no snowman");
  p.x = 5;
  w.sandBoom(g, (m.G - 3) * g.gw + m.x, 5, 1.2);
  sim.step(w, 60);
  check(g.lsnowmen.indexOf(m) < 0, "he survived the bang");
  check(g.feed.some(function (f) { return f.text.indexOf("nobody saw what happened") >= 0; }), "the bang was reported as a thaw");
});

test("a blast through half-molten rock leaves no impossibly hot air, and nobody works a gallery with a lit fuse in it", function () {
  var w = sim.load(2), g = w.g, p = null, k;
  know(g, ["farm", "dig", "mine", "powder"]);
  for (k = 0; k < g.peasants.length && !sites(g, "mine").length; k++) { p = g.peasants[k]; w.mPlanMine(g, p); }
  sim.build(w, sites(g, "mine")[0]);
  p.task = null;
  check(w.mPlanTunnel(g, p), "no gallery");
  var tn = sites(g, "tunnel")[0];
  tn.plan.forEach(function (e) { if (e.ph < 10 && w.ROCK[g.m[e.i]]) w.sandPlace(g, e.i, w.MAT.EMPTY); });
  var f = w.lFace(g, tn);
  check(f, "no face to blast");
  tn.plan.forEach(function (e) { if (e.ph >= f.ph && w.ROCK[g.m[e.i]]) { g.T[e.i] = 1150; g.lat[e.i] = 4400; } });
  g.lcharges.push({ x: f.x, y: tn.B - 3, site: tn.id, ph: f.ph, who: p.id, fuse: 50 });
  /* a builder sent to it while the fuse burns: off again */
  var q = g.peasants.filter(function (o) { return o !== p; })[0];
  q.task = { kind: "build", site: tn.id, t: 0, act: 0, idle: 0, wait: 0 };
  w.bTaskBuild(g, q, q.task);
  check(!q.task, "somebody went on digging with a lit fuse in the gallery");
  check(!w.iFieldWork(g, q, 400, "tunnel"), "a gallery with a lit fuse in it is offered as work");
  for (k = 0; k < 60; k++) sim.step(w, 1);
  var hot = 0;
  for (var i = 0; i < g.m.length; i++) if (g.T[i] > 3000) hot++;
  check(hot === 0, hot + " cells over 3000 degrees after the blast");
});

test("a hard frost kills ripe wheat too, from the top of the stalk down", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0];
  know(g, ["farm"]);
  w.iPlanFarm(g, p, true);
  var f = sim.build(w, sites(g, "farm")[0]), i = f.plan.filter(function (e) { return e.v === w.MAT.CROP; })[0].i;
  w.sandPlace(g, i, w.MAT.CROP); w.sandPlace(g, i - g.gw, w.MAT.WHEAT);   /* (a stalk with a ripe ear on it) */
  for (var k = 0; k < 60 && g.m[i - g.gw] === w.MAT.WHEAT; k++) { g.T[i] = g.T[i - g.gw] = -30; w.lFrostKill(g); }
  check(g.m[i - g.gw] !== w.MAT.WHEAT, "the ripe ear shrugged off a hard frost");
});

test("a glasshouse past mending is let go, and a new one goes up over what is left of it", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0];
  know(g, ["farm", "dig", "mine", "smelt", "glass"]);
  w.iPlanFarm(g, p, true); var f = sim.build(w, sites(g, "farm")[0]);
  p.glass = 14; p.iron = 6; p.planCD = 0;
  check(w.lPlanGlasshouse(g, p), "no glasshouse");
  var gh = sim.build(w, sites(g, "glasshouse")[0]), panes = gh.plan.filter(function (e) { return e.v === w.MAT.GLASS; });
  w.lFinish(g, gh, p);
  panes.slice(0, 11).forEach(function (e) { w.sandPlace(g, e.i, w.MAT.STONE); });
  gh.badT = g.tick - 10000; gh.repair = false;
  w.lStep(g);
  check(sites(g, "glasshouse").length === 0, "a roof past mending is still somebody's job");
  panes.slice(0, 11).forEach(function (e) { w.sandPlace(g, e.i, w.MAT.EMPTY); });
  p.planCD = 0;
  check(w.lPlanGlasshouse(g, p), "what was left of the old glasshouse stops a new one going up");
});

test("a miner on the far side of the gallery stands back for a lit fuse too", function () {
  var w = sim.load(2), g = w.g, p = null, k;
  know(g, ["farm", "dig", "mine", "powder"]);
  for (k = 0; k < g.peasants.length && !sites(g, "mine").length; k++) { p = g.peasants[k]; w.mPlanMine(g, p); }
  sim.build(w, sites(g, "mine")[0]);
  p.task = null;
  check(w.mPlanTunnel(g, p), "no gallery");
  var tn = sites(g, "tunnel")[0];
  tn.plan.forEach(function (e) { if (e.ph < 10 && w.ROCK[g.m[e.i]]) w.sandPlace(g, e.i, w.MAT.EMPTY); });
  var q = g.peasants.filter(function (o) { return o !== p; })[0];
  q.task = { kind: "build", site: tn.id, t: 0, act: 0, idle: 0, wait: 0 }; q.x = 3; q.y = w.mGround(g, 3) - 1;   /* (a long way off, on their way) */
  p.powder = 1; p.x = w.lFace(g, tn).x - tn.dir * 3 + 0.5; p.y = tn.B; p.climb = null;
  check(w.lGoBlast(g, p), "no charge");
  for (k = 0; k < 200 && !g.lcharges.length; k++) sim.step(w, 1);
  check(g.lcharges.length, "the charge was never set");
  check(q.task && q.task.kind === "standback", "a miner on their way to the face was not told: " + (q.task && q.task.kind));
});

test("somebody who comes down into a gallery after the fuse is lit is sent back too", function () {
  var w = sim.load(2), g = w.g, p = null, k;
  know(g, ["farm", "dig", "mine", "powder"]);
  for (k = 0; k < g.peasants.length && !sites(g, "mine").length; k++) { p = g.peasants[k]; w.mPlanMine(g, p); }
  sim.build(w, sites(g, "mine")[0]);
  p.task = null;
  check(w.mPlanTunnel(g, p), "no gallery");
  var tn = sites(g, "tunnel")[0];
  tn.plan.forEach(function (e) { if (e.ph < 10 && w.ROCK[g.m[e.i]]) w.sandPlace(g, e.i, w.MAT.EMPTY); });
  var fx = w.lFace(g, tn).x;
  g.lcharges.push({ x: fx, y: tn.B - 3, site: tn.id, ph: 0, who: p.id, fuse: 200 });
  var q = g.peasants.filter(function (o) { return o !== p; })[0];
  q.x = fx - tn.dir * 3 + 0.5; q.y = tn.B; q.climb = null; q.task = null; q.state = "walk"; q.sleep = 900;   /* (having a nap down there, even) */
  for (k = 0; k < 10; k++) sim.step(w, 1);
  check(q.task && q.task.kind === "standback", "a late arrival by the face was not sent back: " + (q.task && q.task.kind));
  for (k = 0; k < 190 && g.lcharges.length; k++) sim.step(w, 1);
  check(!(q.stun > 0), "the late arrival was flattened by the blast, at " + q.x.toFixed(1) + " (face " + fx + ")");
});

test("clearing the world takes the charges, snowballs and snowmen with it", function () {
  var w = sim.load(1), g = w.g;
  g.lcharges.push({ x: 50, y: 50, site: 1, ph: 0, who: 1, fuse: 30 });
  g.lballs.push({ x: 50, y: 50, vx: 0, vy: 0, from: 1, kind: "snow", t: 0 });
  g.lsnowmen.push({ id: 99, x: 60, G: 100, n: 0, up: true, name: "TEST", who: "X" });
  w.sandClear(g);
  check(!g.lcharges.length && !g.lballs.length && !g.lsnowmen.length, "something of ours outlived the clear");
});

test("something lying right at their feet goes in a pocket in passing, on any errand", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0], fx = Math.floor(p.x), G = w.mGround(g, fx + 1);
  w.sandPlace(g, (G - 1) * g.gw + fx + 1, w.MAT.ASH);
  p.task = { kind: "explore", x: fx + 60, y: G - 1, t: 0 };
  for (var t = 0; t < 40 && !(p.ash >= 1); t++) { w.lPassBy(g, p); }
  check(p.ash === 1 && g.found.ash === 1, "the ash at their feet was left lying");
});

test("rubble at a villager's feet goes into the stone pocket, up to its usual limit", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0], x = Math.floor(p.x) + 1, y = w.mGround(g, x) - 1;
  var i = y * g.gw + x;
  p.stone = w.M_POCKET.stone - 1;
  w.sandPlace(g, i, w.MAT.RUBBLE);
  w.lPassBy(g, p);
  check(g.m[i] === w.MAT.EMPTY && p.stone === w.M_POCKET.stone, "loose stone did not go into the stone pocket");
  w.sandPlace(g, i, w.MAT.RUBBLE);
  w.lPassBy(g, p);
  check(g.m[i] === w.MAT.RUBBLE && p.stone === w.M_POCKET.stone, "a full pocket consumed another stone");
});

test("rock salt in the rock comes up out of a mine as salt", function () {
  var w = sim.load(2), g = w.g, p = g.peasants[0], j;
  check(count(w, w.MAT.ROCKSALT) > 40, "no rock salt in the valley");
  for (j = 0; j < g.m.length && g.m[j] !== w.MAT.ROCKSALT; j++);
  var s = { plan: [], last: 0 };
  w.mMine(g, s, { i: j }, p);
  check(g.m[j] === w.MAT.EMPTY && p.salt === 1 && g.found.salt === 1 && g.got.salt, "rock salt did not come up as salt");
  /* and hot enough, it cracks out of the rock as salt */
  for (j = 0; j < g.m.length && g.m[j] !== w.MAT.ROCKSALT; j++);
  for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) g.T[j + dy * g.gw + dx] = 1500;
  sim.step(w, 2);
  check(g.m[j] === w.MAT.SALT || g.m[j] === w.MAT.EMPTY, "rock salt at 900 is still " + w.MAT_NAME[g.m[j]]);
});

test("a peasant on fire with black powder in their pockets goes off", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0];
  p.powder = 2; w.pIgnite(g, p);
  for (var t = 0; t < 400 && !g.got.pockets; t++) sim.step(w, 1);
  check(g.got.pockets && !(p.powder > 0), "their pockets never went off");
});

test("a peasant a step above a doorway's floor ducks under the lintel and walks in", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0], k;
  know(g, ["farm", "dig", "masonry"]);
  check(w.mPlanTower(g, p), "nowhere for a tower");
  var t = sim.build(w, sites(g, "tower")[0]), o = t.spots[1], X;
  /* a ridge a step high outside the door, nothing under the lintel inside */
  for (X = o.door + 1; X <= o.door + 3; X++) for (var Y = w.mGround(g, X) - 1; Y >= t.F - 1; Y--) w.sandPlace(g, Y * g.gw + X, w.MAT.SAND);
  check(w.mDoorOpen(g, o), "the route finder will not duck under a lintel a step down");
  g.peasants.forEach(function (q) { q.x = 5; });
  p.x = o.door + 3.5; p.y = t.F - 2; p.state = "walk"; p.task = null; p.dir = -1; p.idle = 0;
  for (k = 0; k < 60; k++) w.pStepX(g, p, 0.18);
  check(p.x < o.door + 0.9, "they walked into the lintel and stopped, at " + p.x.toFixed(1) + "," + p.y);
});

test("a save loads into another village and carries on exactly as the first would have", function () {
  var open = require("../harness").open, a = open({ seed: 14 });
  a.give(["farm", "bucket", "dig", "mine"]);
  a.step(2500);
  var doc = JSON.parse(JSON.stringify(a.saveDoc()));   /* through a real round of json, as a file would be */
  var at = a.hash();
  a.step(600);
  var b = open({ seed: 99 }), r = b.load(doc);
  check(r.deterministic && r.hash === at, "loaded hash " + r.hash + ", saved at " + at);
  b.step(600);
  check(b.hash() === a.hash(), "after 600 more ticks they differ: " + b.hash() + " vs " + a.hash());
  check(!doc.checksFailed.length, "a healthy village failed checks: " + doc.checksFailed.join(", "));
  /* who is who survives: hats are the game's own hats, and a pointer to a peasant is that peasant */
  var g = b.g, hats = b.P_HATS;
  check(g.peasants.every(function (p) { return !p.hat || hats.indexOf(p.hat) >= 0; }), "a hat is a copy, not one of P_HATS");
  check(!g.helloP || g.peasants.indexOf(g.helloP) >= 0 || g.ghosts.indexOf(g.helloP) >= 0 || g.helloP.dead, "g.helloP is not one of the peasants any more");
});

test("the fingerprint sees two small differences in one field, not just one", function () {
  /* same.js trusts stateHash to tell two worlds apart. two temperatures a last bit off (what reordering a sum does),
     or two numbers with their signs flipped, must not cancel out */
  var sh = require("../harness/snapshot.js").stateHash, U = new Uint32Array(1), F = new Float32Array(U.buffer);
  function ulp(v) { F[0] = v; U[0] += 1; return F[0]; }
  var a = new Float32Array(2000), s = 1, t, i, j, same = 0, flipped = 0;
  for (i = 0; i < a.length; i++) { s = (Math.imul(s, 1103515245) + 12345) >>> 0; a[i] = 20 + 5 * (s / 4294967296); }
  var h0 = sh({ T: a }).fields.T;
  for (t = 0; t < 400; t++) {
    var b = a.slice();
    i = (t * 7919) % a.length; j = (t * 104729 + 13) % a.length; if (i === j) j = (j + 1) % a.length;
    b[i] = ulp(b[i]); b[j] = ulp(b[j]);
    if (sh({ T: b }).fields.T === h0) same++;
    b = a.slice(); b[i] = -b[i]; b[j] = -b[j];
    if (sh({ T: b }).fields.T === h0) flipped++;
  }
  check(!same, "two temperatures a last bit off went unseen " + same + " times in 400");
  check(!flipped, "two temperatures with their signs flipped went unseen " + flipped + " times in 400");
  var A = sh({ parts: [{ vx: 0.37 }, { vx: -0.81 }], T: new Float32Array([21.5, 20, -3.75, 20]) });
  var B = sh({ parts: [{ vx: -0.37 }, { vx: 0.81 }], T: new Float32Array([-21.5, 20, 3.75, 20]) });
  check(A.fields.parts !== B.fields.parts && A.fields.T !== B.fields.T && A.hash !== B.hash, "two sign flips in a field cancel out");
  /* and a typed array is hashed by its bits: a NaN that is not the usual NaN is not the usual NaN */
  var n1 = new Float32Array([1, NaN, 2]), n2 = n1.slice(), u2 = new Uint32Array(n2.buffer);
  u2[1] ^= 1;
  check(sh({ T: n1 }).fields.T !== sh({ T: n2 }).fields.T, "two NaNs of different bits hash the same");
});

test("the sand step's shortcuts play the world as the plain cell-by-cell walk does, at the row's ends too", function () {
  /* sandStep, on a width that is a multiple of four, passes over runs of still words and sees heaps, ponds and dry plants
     at rest itself (world.ts). the plain walk it stands in for hands every cell that is not still and has not had its turn
     to sandTurn, row by row from the bottom, the way the row's parity says. two villages, the same dice, one of them made
     to take that walk: cell for cell, temperature for temperature and die for die, the same after every tick */
  /* (and the walk the WebAssembly step takes, simwasm.ts, against the same plain walk: the heat step is whichever the
     village has, the same in both) */
  var snap = require("../harness/snapshot.js");
  [[272, false], [1088, false], [272, true], [1088, true]].forEach(function (gwW) {
    var gw = gwW[0], a = sim.load(11, { gw: gw }), b = sim.load(11, { gw: gw }), M = a.MAT;
    a.eval("SIM_WASM = " + gwW[1]); b.eval("SIM_WASM = " + gwW[1]);
    b.eval("sandStep = function (g) {\n" +
      "  var gw = g.gw, gh = g.gh, m = g.m, st = g.stamp, T = ++g.tick, y, xi, x, i, v, k, row, flip;\n" +
      "  g.parity ^= 1; g.pressN = 0;\n" +
      "  if (gw > VIEW_GW && T % 300 === 0) vRangeSet(g);\n" +
      "  for (y = gh - 1; y >= 0; y--) {\n" +
      "    flip = ((y + g.parity) & 1) === 1; row = y * gw;\n" +
      "    for (xi = 0; xi < gw; xi++) { x = flip ? gw - 1 - xi : xi; i = row + x; v = m[i];\n" +
      "      if (STILL[v] || st[i] === T) continue; sandTurn(g, i, x, y, v); }\n" +
      "  }\n" +
      "  for (k = Math.min(g.pressN, PRESS_TRIES) - 1; k >= 0; k--) {\n" +
      "    i = g.pressList[k]; v = m[i];\n" +
      "    if (LIQUID[v] && v !== MAT.LAVA && i >= gw && m[i - gw] === MAT.EMPTY) sandPressure(g, i);\n" +
      "  }\n" +
      "  heatStep(g);\n" +
      "}");
    /* the same paint on both: the sky's top rows strewn with stone, glass and things that rest or move, lone movers at
       the very ends of rows of stone, plants wet and dry, growing and not. (a die of its own, not the game's) */
    var s = 99, gh = a.g.gh;
    function r() { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; }
    var kinds = [M.STONE, M.STONE, M.GLASS, M.WOOD, M.SAND, M.ASH, M.SNOW, M.WATER, M.OIL, M.PLANT, M.PLANT, M.EMPTY];
    function paint(i, v, aux) { [a, b].forEach(function (w) { w.sandPlace(w.g, i, v); if (aux) w.g.aux[i] = aux; }); }
    for (var y = 4; y < 40; y++) {
      var row = y * gw, band = y % 6;
      for (var x = 0; x < gw; x++) {
        if (band === 0) paint(row + x, M.STONE);
        else if (band === 1) paint(row + x, x === 0 || x === gw - 1 ? kinds[4 + (y >> 1) % 7] : M.STONE);
        else if (band === 2) paint(row + x, (x & 15) === 7 ? kinds[4 + (x >> 4) % 7] : M.EMPTY);
        else if (r() < 0.45) { var v = kinds[(r() * kinds.length) | 0]; paint(row + x, v, v === M.PLANT && r() < 0.3 ? 1 + ((r() * 20) | 0) : 0); }
      }
    }
    check(gw % 4 === 0 && gh > 40, "the test wants a width that is a multiple of four");
    for (var t = 0; t < 240; t++) {
      a.gameUpdate(a.g, 1 / 60); b.gameUpdate(b.g, 1 / 60);
      ["m", "vy", "aux", "stamp", "T"].forEach(function (k) {
        check(Buffer.compare(Buffer.from(a.g[k].buffer, a.g[k].byteOffset, a.g[k].byteLength), Buffer.from(b.g[k].buffer, b.g[k].byteOffset, b.g[k].byteLength)) === 0,
              gw + " wide, tick " + t + ": g." + k + " differs from the plain walk's");
      });
      check(a.eval("Math.random()") === b.eval("Math.random()"), gw + " wide, tick " + t + ": the dice differ from the plain walk's");
    }
    check(snap.stateHash(a.g).hash === snap.stateHash(b.g).hash, gw + " wide: the whole state differs from the plain walk's after 240 ticks");
    check(a.eval("simWho(g)") === (gwW[1] ? "wasm" : "js"), gw + " wide: the step played is not the one asked for");
  });
});

test("pHeat interior fast path ignores NaN samples and honours the -1e9 sentinel", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0], gw = g.gw;
  p.x = 20; p.y = 30; p.state = "walk"; p.fire = 0; p.warm = 0; p.cold = 0; p.task = null;
  var fx = 20, fy = 30, j = fy * gw + fx;
  g.T[j] = 300; g.T[j - 4 * gw] = 20; g.T[j - 7 * gw] = NaN; g.T[j + gw] = 20;
  w.pHeat(g, p, fx, fy);
  check(p.fire === 1, "NaN sample suppressed ignition from 300° sample");

  p.fire = 0; p.warm = 5; p.cold = 50; p.byFire = false;
  g.T[j] = NaN; g.T[j - 4 * gw] = NaN; g.T[j - 7 * gw] = NaN; g.T[j + gw] = 20;
  check(w.pHeat(g, p, fx, fy) === false, "all-NaN pHeat should return false");
  check(p.warm === 5 && p.cold === 50, "all-NaN pHeat did not return early at -1e9 sentinel (warm=" + p.warm + ", cold=" + p.cold + ")");
});

test("organ grate column cache matches linear cell map on wrapped and wide columns", function () {
  var w = sim.load(1, { gw: 272 }), g = w.g;
  g.wAny = true;
  g.sites = [{ id: 1, kind: "organ", done: true, x0: 270, G: 30, plan: [] }];
  g.tick++;
  var lid = w.pOLid(30), px = w.pOPipeX(g.sites[0], 0), idx = lid * g.gw + px;
  g.m[idx] = w.MAT.EMPTY;
  check(w.pGrate(g, idx) === true, "wrapped organ valve was not marked as a grate");
  check(w.P_GRATE.c[idx % g.gw] === 1, "wrapped organ valve column bit missing at col " + (idx % g.gw));
  check(w.pFoot(g, idx % g.gw, Math.floor(idx / g.gw) - 1) === true, "pFoot disagreed with pGrate on wrapped organ valve");

  /* wide grid: column >= 32768 must clear cleanly after organ removal */
  var w2 = sim.load(1, { gw: 32800 }), g2 = w2.g;
  g2.sites = [{ id: 2, kind: "organ", done: true, x0: 32768, G: 40, plan: [] }];
  g2.tick++;
  var lid2 = w2.pOLid(40), px2 = w2.pOPipeX(g2.sites[0], 0), idx2 = lid2 * g2.gw + px2, col2 = idx2 % g2.gw;
  check(col2 >= 32768, "expected organ pipe column >= 32768, got " + col2);
  check(w2.pGrate(g2, idx2) === true && w2.P_GRATE.c[col2] === 1, "wide organ column bit not set");
  g2.sites = [];
  g2.tick++;
  check(w2.pGrate(g2, idx2) === false && w2.P_GRATE.c[col2] === 0, "stale column bit remained at col " + col2 + " after removal");

  /* pGround over three empty cells returns boolean false even when g.wAny is absent (older save) */
  delete g.wAny;
  for (var gx = 19; gx <= 21; gx++) g.m[21 * g.gw + gx] = w.MAT.EMPTY;
  check(w.pGround(g, 20, 20) === false, "pGround returned " + w.pGround(g, 20, 20) + " instead of false");
});

test("pBuilt query during pFell callback does not corrupt in-progress felling queue", function () {
  var w = sim.load(1, { gw: 16 }), g = w.g, M = w.MAT, gw = 16, gh = 7, n = gw * gh;
  g.gw = gw; g.gh = gh;
  g.m = new Uint8Array(n); g.T = new Float32Array(n); g.T.fill(20);
  g.lat = new Float32Array(n); g.aux = new Uint8Array(n); g.sh = new Uint8Array(n);
  g.vy = new Uint8Array(n); g.stamp = new Uint32Array(n);
  g.hm = new Uint8Array(n); g.ha = new Uint8Array(n); g.hs = new Uint8Array(n);
  g.m[3 * gw + 4] = M.WOOD; g.m[4 * gw + 4] = M.WOOD;
  g.m[2 * gw + 10] = M.WOOD; g.m[3 * gw + 10] = M.WOOD;
  g.hm.set(g.m);
  w.eval("window._called = false; Math.random = function () { if (!window._called) { window._called = true; pBuilt(g, 10, 2); } return 0.5; };");
  w.pFell(g, { dir: 1, x: 4, y: 5, sayT: 10 }, 4, 5);
  check(g.m[3 * gw + 4] === M.EMPTY && g.m[4 * gw + 4] === M.EMPTY, "pFell left chopped tree cells standing");
  check(g.m[2 * gw + 10] === M.WOOD && g.m[3 * gw + 10] === M.WOOD, "pFell corrupted unrelated wood via shared P_FQ");

  /* nested pFell on a second suspended 2-cell tree on the SAME 16x7 grid must not corrupt active P_FQ */
  g.m.fill(M.EMPTY); g.hm.fill(M.EMPTY);
  g.m[3 * gw + 4] = M.WOOD; g.m[4 * gw + 4] = M.WOOD;
  g.m[2 * gw + 10] = M.WOOD; g.m[3 * gw + 10] = M.WOOD;
  g.hm.set(g.m);
  w.eval("window._nestedSame = false; Math.random = function () { if (!window._nestedSame) { window._nestedSame = true; pFell(g, { dir: 1, x: 10, y: 4, sayT: 10 }, 10, 4); } return 0.5; };");
  w.pFell(g, { dir: 1, x: 4, y: 5, sayT: 10 }, 4, 5);
  check(g.m[3 * gw + 4] === M.EMPTY && g.m[4 * gw + 4] === M.EMPTY &&
        g.m[2 * gw + 10] === M.EMPTY && g.m[3 * gw + 10] === M.EMPTY,
    "nested same-grid pFell corrupted outer cut's active queue");

  /* nested pFell on a 1x1 grid during piece 1's RNG callback must not corrupt piece 2 of the outer cut */
  g.m.fill(M.EMPTY); g.hm.fill(M.EMPTY);
  g.m[4 * gw + 4] = M.WOOD; g.m[5 * gw + 5] = M.WOOD; g.m[5 * gw + 6] = M.WOOD;
  g.hm.set(g.m);
  w.eval("window._nested = false; Math.random = function () { if (!window._nested) { window._nested = true; pFell({ gw: 1, gh: 1, m: new Uint8Array(1), T: new Float32Array(1), lat: new Float32Array(1), aux: new Uint8Array(1), sh: new Uint8Array(1), vy: new Uint8Array(1), stamp: new Uint32Array(1), hm: new Uint8Array(1), ha: new Uint8Array(1), hs: new Uint8Array(1), np: 0, fx: { thud: 0 }, shake: 0 }, { dir: 1, x: 0, y: 0, sayT: 10 }, 0, 0); } return 0.5; };");
  w.pFell(g, { dir: 1, x: 4, y: 5, sayT: 10 }, 4, 5);
  check(g.m[4 * gw + 4] === M.EMPTY && g.m[5 * gw + 5] === M.EMPTY && g.m[5 * gw + 6] === M.EMPTY,
    "nested pFell corrupted outer cut's second piece");
});

test("the save skips what the harness's snapshots skip", function () {
  var skip = require("../harness/snapshot.js").SKIP, h = require("../harness").open({ seed: 1 });
  var mine = h.eval("SAVE_SKIP");
  check(mine.length === skip.size && mine.every(function (k) { return skip.has(k); }), "SAVE_SKIP and snapshot.js SKIP differ");
});

test("a browser save keeps a journal, keyframes and errors, and loads with fresh dice", function () {
  var h = require("../harness").open({ seed: 5 }), g = h.g;
  h.eval("SAVE_J.on = true; saveJournalStart(g)");
  h.step(2000);
  h.tap(300, 150); h.key("t"); h.key("t");
  h.g.peasants[0].vx = NaN;                       /* something an agent should spot */
  h.eval("saveError(g, new Error('test error'), 'update')");
  var doc = JSON.parse(JSON.stringify(h.eval("saveDocument(g)")));
  h.eval("SAVE_J.on = false");
  check(doc.meta.source === "browser" && !doc.meta.deterministic, "not marked as a browser save");
  check(doc.history.trail.length >= 10, "only " + doc.history.trail.length + " trail samples");
  check(doc.history.inputs.some(function (e) { return e.kind === "tap"; }) && doc.history.inputs.some(function (e) { return e.kind === "key" && e.k === "t"; }), "inputs not journalled");
  check(doc.history.events.some(function (e) { return e.kind === "feed"; }), "no events journalled");
  check(doc.history.errors.length === 1 && /test error/.test(doc.history.errors[0].message) && doc.history.errors[0].stack, "error not journalled");
  check(doc.keyframes.length >= 2, "only " + doc.keyframes.length + " keyframes");
  check(doc.keyframes.some(function (k) { return /first error/.test(k.why); }), "no keyframe at the first error");
  check(doc.checksFailed.indexOf("peasants finite") >= 0, "the NaN was not caught by the checks");
  var b = require("../harness").open({ seed: 1 }), r = b.load(doc, { seed: 3 });
  check(!r.deterministic && Number.isNaN(b.g.peasants[0].vx), "the NaN did not survive the trip");
  check(r.keyframes.length >= 2, "keyframes did not become checkpoints");
  b.restore("kf0"); b.step(60);
  var info = require("../harness/saveinfo.js").text(doc);
  check(/FAILED peasants finite/.test(info) && /test error/.test(info), "save-info does not show what went wrong");
});

test("the browser's dice are the harness's dice, and a browser save carries them", function () {
  var open = require("../harness").open, mk = require("../harness/loader.js").makeRng;
  var a = open({ seed: 2 }), mine = a.eval("rngMake")(12345), theirs = mk(12345), i;
  for (i = 0; i < 1000; i++) check(mine.random() === theirs.random(), "rngMake and makeRng differ at draw " + i);
  check(mine.state === theirs.state, "their states differ");
  /* play the browser: the game owns its dice, and draws a picture between ticks (on the side dice) */
  a.eval("RNG = rngMake(777); Math.random = RNG.random");
  var upd = a.eval("gameUpdate"), draw = a.eval("gameDrawSide"), ctx = a.eval("cv.getContext('2d')"), g = a.g;
  function play(h, n, drawing) { for (var k = 0; k < n; k++) { if (drawing) upd(h.g, 1 / 60); else h.step(1); if (drawing && k % 2) draw(h.g, ctx); } }
  function print(gg) {
    var sum = 0, k;
    for (k = 0; k < gg.m.length; k++) sum = (sum * 31 + gg.m[k] + Math.round(gg.T[k] * 16)) >>> 0;
    return sum + " " + gg.peasants.map(function (p) { return p.id + "@" + p.x.toFixed(3) + "," + p.y.toFixed(3) + p.state; }).join(" ");
  }
  play(a, 1500, true);
  var doc = JSON.parse(JSON.stringify(a.eval("saveDocument(g)")));
  check(doc.meta.deterministic && doc.rng === a.eval("RNG.state"), "the browser save did not carry its dice");
  play(a, 600, true);
  var b = open({ seed: 9 }), r = b.load(doc);
  check(r.deterministic, "the harness did not take the save's dice");
  play(b, 600, false);
  check(print(b.g) === print(g), "the harness went another way than the browser would have");
});

/* the old huts finished and a village that knows landscaping and the bucket: for the tidying tests */
function tidyVillage(seed) {
  var w = sim.load(seed || 1), g = w.g;
  sim.step(w, 120);
  know(g, ["dig", "bucket", "farm"]);
  sites(g, "house").forEach(function (s) { sim.build(w, s); });
  sim.step(w, 30);
  return w;
}
/* a pond, dug, beside house h (and the water in it, if full) */
function pondBy(w, h, full) {
  var g = w.g, p = g.peasants[0], s, k, y;
  w.eval("globalThis.__pf = iPondFor; iPondFor = function (g, p) { return g.sites.filter(function (s) { return s.kind === 'house'; })[" + g.sites.filter(function (q) { return q.kind === "house"; }).indexOf(h) + "]; }");
  var ok = w.iPlanPond(g, p);
  w.eval("iPondFor = globalThis.__pf");
  if (!ok) return null;
  s = sites(g, "pond")[sites(g, "pond").length - 1];
  sim.build(w, s);
  if (full) for (k = 0; k < w.I_POND_W; k++) for (y = s.L; y < s.S[k]; y++) w.sandPlace(g, y * g.gw + s.px0 + k, w.MAT.WATER);
  p.task = null;
  return s;
}

test("a pond is filled from real water, never out of another pond (which would have them carrying it back and forth for ever)", function () {
  var w = tidyVillage(1), g = w.g, hs = sites(g, "house");
  var full = pondBy(w, hs[0], true), empty = pondBy(w, hs[0], false) || pondBy(w, hs[1], false);
  check(full && empty && full !== empty, "(the test wants two ponds)");
  check(w.iPondNeed(g, full) === 0 && w.iPondNeed(g, empty) > w.I_POND_KEEP, "(the test wants one pond full and one empty)");
  /* standing on the bank of the full one: filling the empty one, its water is not to be had; watering the wheat, it is */
  var bank = { x: full.px0 - 1, y: full.L - 1 };
  check(!w.iFindWater(g, bank, 20, null, true, w.iBarred(g, empty), true), "the full pond was fetched from to fill the empty one");
  check(w.iFindWater(g, bank, 20, null, true, w.iBarred(g, null), true), "a full pond was not there to water the wheat from");
  check(w.iBarred(g, null).indexOf(empty) >= 0, "a pond still being filled was fetched from for the wheat");
});

test("water sealed in a cave under a house is no use to a bucket: it does not count as water near it", function () {
  var w = tidyVillage(1), g = w.g, h = sites(g, "house")[0], x, y;
  /* (no other water near it: what water there is, far off on the other side of the valley) */
  check(!w.iWaterNear(g, { x: h.cx, y: h.y1 - 1 }, w.I_POND_NEAR, false), "(the test wants a house a long way from water)");
  /* a sealed pocket of water in the rock, right under it */
  for (y = h.y1 + 6; y < h.y1 + 10; y++) for (x = Math.floor(h.cx) - 3; x <= Math.floor(h.cx) + 3; x++) w.sandPlace(g, y * g.gw + x, w.MAT.WATER);
  for (x = Math.floor(h.cx) - 4; x <= Math.floor(h.cx) + 4; x++) w.sandPlace(g, (h.y1 + 5) * g.gw + x, w.MAT.STONE);
  check(!w.iWaterNear(g, { x: h.cx, y: h.y1 - 1 }, w.I_POND_NEAR, false), "the water sealed under the floor counted as water near the house");
  /* (and the same water, opened up to the sky, does count) */
  for (x = Math.floor(h.cx) - 4; x <= Math.floor(h.cx) + 4; x++) for (y = h.y1 - 12; y <= h.y1 + 5; y++) if (!w.AIRY[g.m[y * g.gw + x]] || y >= h.y1) w.sandSet(g, y * g.gw + x, w.MAT.EMPTY);
  check(w.iWaterNear(g, { x: h.cx, y: h.y1 - 1 }, w.I_POND_NEAR, false), "a pool of water with the sky over it did not count as water near the house");
  /* and a broad shallow stream is water near it too (a bucket fills from it as well as from a pond), a puddle is not */
  var sx = h.x1 + 12, sg = w.bGround(g, sx, h.y1);
  for (x = sx; x < sx + 20; x++) for (y = sg - 12; y < sg + 3; y++) w.sandSet(g, y * g.gw + x, y < sg ? w.MAT.EMPTY : w.MAT.STONE);
  for (x = sx + 1; x < sx + 19; x++) for (y = sg - 2; y < sg; y++) w.sandPlace(g, y * g.gw + x, w.MAT.WATER);
  for (x = sx; x < sx + 20; x += 19) for (y = sg - 3; y < sg; y++) w.sandSet(g, y * g.gw + x, w.MAT.STONE);
  var at = { x: sx + 10, y: sg - 3 };
  check(w.iWaterNear(g, at, 15, false), "a stream two deep and eighteen across did not count as water near");
  for (x = sx + 1; x < sx + 19; x++) for (y = sg - 2; y < sg; y++) w.sandSet(g, y * g.gw + x, w.MAT.EMPTY);
  for (x = sx + 9; x < sx + 12; x++) w.sandPlace(g, (sg - 1) * g.gw + x, w.MAT.WATER);
  check(!w.iWaterNear(g, at, 15, false), "a puddle of three counted as water near");
});

test("a pond nobody can get to while it is first being dug is given up, and not planned there again; one that was dug once is mended", function () {
  var w = tidyVillage(1), g = w.g, p = g.peasants[0], h = sites(g, "house")[0];
  w.eval("globalThis.__pf = iPondFor; iPondFor = function (g, p) { return g.sites.filter(function (s) { return s.kind === 'house'; })[0]; }");
  check(w.iPlanPond(g, p), "(the test wants a pond)");
  var s = sites(g, "pond")[0], k;
  for (k = 0; k < 30 && g.sites.indexOf(s) >= 0; k++) w.bFail(g, p, s, 10, "walk");
  check(g.sites.indexOf(s) < 0, "a pond nobody could get to was never given up, and no other pond could be planned");
  var again = w.iPlanPond(g, p), s2 = sites(g, "pond")[0];
  check(!again || s2.x1 < s.x0 || s2.x0 > s.x1, "the pond was planned again right where they had just given it up");
  if (!again) { g.pondNo = {}; check(w.iPlanPond(g, p), "(the test wants another pond)"); }
  w.eval("iPondFor = globalThis.__pf");
  s = sites(g, "pond")[0]; sim.build(w, s); s.done = false; s.repair = true;
  for (k = 0; k < 30; k++) w.bFail(g, p, s, 10, "walk");
  check(g.sites.indexOf(s) >= 0, "a pond being mended was given up");
});

test.clearSkies("a puddle on a hut floor is bailed out, a bucket at a time, and carried off to real water", function () {
  var w = tidyVillage(2), g = w.g, h = sites(g, "house")[0], dx, t, rip = g.rip;
  function lake() { var n = 0; for (var j = 0; j < g.m.length; j++) if (g.m[j] === w.MAT.WATER && (j % g.gw < h.x0 || j % g.gw > h.x1)) n++; return n; }
  var water0 = lake();
  var fl = h.y1 - 2;   /* (the hut floor is the row over the ground) */
  for (; fl > h.y0 && !w.AIRY[g.m[fl * g.gw + Math.floor(h.cx)]]; fl--);
  for (; fl < h.y1 && w.AIRY[g.m[(fl + 1) * g.gw + Math.floor(h.cx)]]; fl++);
  for (dx = -3; dx <= 3; dx++) w.sandPlace(g, fl * g.gw + Math.floor(h.cx) + dx, w.MAT.WATER);
  function wet() { var n = 0; for (var y = h.y0; y <= h.y1; y++) for (var x = h.x0; x <= h.x1; x++) if (g.m[y * g.gw + x] === w.MAT.WATER) n++; return n; }
  check(wet() === 7, "(the test wants a puddle in the hut)");
  var p = g.peasants.filter(function (q) { return !q.dead; })[0];
  nearHouse(w, p, h); g.bailT = 0;
  check(w.tGoBail(g, p), "nobody went to bail out the puddle in the hut");
  check(p.task.src && p.task.of === h.id && p.task.dump, "the bailing job did not know where the puddle was, or where it was going");
  for (t = 0; t < 5000 && p.task && p.task.src; t++) sim.step(w, 1);
  check(wet() === 0, wet() + " cells of the puddle still on the hut floor");
  sim.step(w, 120);   /* (the last bucketful, still in the air) */
  check(lake() >= water0 + 6, "the water out of the hut did not end up in the water outside (" + (lake() - water0) + " more)");
  check(g.bailed >= 1 && g.feed.some(function (f) { return /bailed out a puddle/.test(f.text); }), "the first puddle bailed was not news");
  check(g.rip === rip, "somebody died bailing");
});

test("a puddle in a field or a pond is theirs, and salt water and a pond's worth of water are not puddles", function () {
  var w = tidyVillage(2), g = w.g, p = g.peasants[0], x, y;
  check(w.iPlanFarm(g, p, true), "(the test wants a field)");
  var f = sites(g, "farm")[0]; sim.build(w, f);
  var e = f.plan.filter(function (q) { return q.v === w.MAT.SOIL; })[0], ex = e.i % g.gw, ey = (e.i / g.gw) | 0;
  w.sandPlace(g, (ey - 1) * g.gw + ex, w.MAT.WATER);
  var c = w.tPuddleOf(g, ex, ey - 1);
  check(c && w.tOwned(g, c), "a puddle on the field was not the field's own");
  /* a big body of water, away from everything: no puddle */
  for (y = 20; y < 26; y++) for (x = 120; x < 126; x++) w.sandPlace(g, y * g.gw + x, w.MAT.WATER);
  check(!w.tPuddleOf(g, 122, 20), "thirty-six cells of water counted as a puddle");
  /* a splash on the bank of a pond is the pond's */
  var pond = pondBy(w, sites(g, "house")[1], true) || pondBy(w, sites(g, "house")[0], true);
  check(pond, "(the test wants a pond)");
  w.sandPlace(g, (pond.L - 2) * g.gw + pond.x0 - 1, w.MAT.WATER);
  var bank = w.tPuddleOf(g, pond.x0 - 1, pond.L - 2);
  check(!bank || w.tOwned(g, bank), "a splash on the pond's bank was nobody's");
  /* and salt water on a hut floor is left well alone */
  var h = sites(g, "house")[0], cx = Math.floor(h.cx), fl = h.y1 - 2;
  for (; fl > h.y0 && !w.AIRY[g.m[fl * g.gw + cx]]; fl--);
  for (; fl < h.y1 && w.AIRY[g.m[(fl + 1) * g.gw + cx]]; fl++);
  for (x = cx - 3; x <= cx + 3; x++) w.sandPlace(g, fl * g.gw + x, w.MAT.SALTWATER);
  var q = g.peasants.filter(function (r) { return !r.dead; })[0];
  g.bailT = 0; q.task = null;
  check(!w.tHousePuddle(g, h), "salt water on the hut floor counted as water to bail");
  check(!w.tGoBail(g, q) || q.task.of !== h.id, "salt water on the hut floor was bailed (into the pond, where it would kill the wheat)");
});

test("sand on a roof is swept off and tipped out of everybody's way; ash on it goes in a pocket", function () {
  var w = tidyVillage(1), g = w.g, h = sites(g, "house")[0], x, y, n = 0, rip = g.rip;
  for (x = h.x0; x <= h.x1; x++) {
    for (y = h.y0 - 10; y < h.y1 && w.AIRY[w.pCell(g, x, y)]; y++);
    if (y < h.y1 - 5) { w.sandPlace(g, (y - 1) * g.gw + x, x % 3 ? w.MAT.SAND : w.MAT.ASH); n++; }
  }
  function litter() { var c = 0; for (var x = h.x0 - 1; x <= h.x1 + 1; x++) for (var y = h.y0 - 12; y < h.y1; y++) if (w.tLitterAt(g, x, y)) c++; return c; }
  var before = litter();
  check(before >= 10, "(the test wants sand on the roof: " + before + ")");
  var p = g.peasants.filter(function (q) { return !q.dead; })[0], heap = null;
  g.tidyT = 0; p.task = null;
  check(w.tGoTidy(g, p), "nobody went to sweep the roof");
  for (var t = 0; t < 8000 && p.task && p.task.kind === "tidy"; t++) { sim.step(w, 1); if (p.task && p.task.heap && !heap) { heap = p.task.heap; heap.near = g.sites.filter(function (s) { return s.kind !== "heap" && heap.x >= s.x0 - w.TD_HEAP_PAD + 1 && heap.x <= s.x1 + w.TD_HEAP_PAD - 1 && heap.y >= s.y0 - w.TD_HEAP_PAD + 1 && heap.y <= s.y1 + w.TD_HEAP_PAD - 1; })[0]; } }   /* (the village's heap is a site of its own) */
  check(litter() <= 2, "the roof is still covered: " + litter() + " of " + before);
  check(g.tidied >= 1, "the sweeping was never tipped anywhere");
  check((p.ash || 0) >= 1, "the ash off the roof did not go in a pocket");
  if (!litter()) check(g.cleanNewsT > 0, "a roof swept clean was not news");
  check(heap && !heap.near, "the sand was tipped next to somebody's site" + (heap && heap.near ? ": " + heap.near.kind : ""));
  check(g.rip === rip, "somebody died sweeping the roof");
});

test("sand on a field, or on a grave, is not litter; sand on a bridge or a stair is", function () {
  var w = tidyVillage(2), g = w.g, p = g.peasants[0];
  check(w.iPlanFarm(g, p, true), "(the test wants a field)");
  var f = sites(g, "farm")[0]; sim.build(w, f);
  var e = f.plan.filter(function (q) { return q.v === w.MAT.SOIL; })[0], ex = e.i % g.gw, ey = (e.i / g.gw) | 0;
  for (var y = ey - 1; y > ey - 8 && !w.AIRY[g.m[y * g.gw + ex]]; y--) w.sandSet(g, y * g.gw + ex, w.MAT.EMPTY);
  w.sandPlace(g, (ey - 1) * g.gw + ex, w.MAT.SAND);
  check(!w.tLitterAt(g, ex, ey - 1), "sand on the field was swept up as litter");
  /* a board of somebody's, made by hand, with sand on it */
  var at = clearSpot(w, 140), s = w.bNew(g, "bridge", p, [w.bE(g, at.x, at.gy - 4, w.MAT.PLANK, 0)], [at.x, at.gy - 4, at.x, at.gy - 4], {});
  sim.build(w, s);
  w.sandPlace(g, (at.gy - 5) * g.gw + at.x, w.MAT.SAND);
  check(w.tLitterAt(g, at.x, at.gy - 5) === s, "sand on a bridge deck was not litter");
  s.kind = "grave";
  check(!w.tLitterAt(g, at.x, at.gy - 5), "a grave was swept");
});

/* stand p by house h (off any rope, with no route in mind): a bailer is whoever is about, not anybody in the valley */
function nearHouse(w, p, h) { p.x = h.x0 + 2.5; p.y = w.tFloor(w.g, h) - 1; p.rope = null; p.nav = null; p.vx = p.vy = 0; p.task = null; }
/* a puddle on the floor of the first hut: its row, and the hut */
function hutPuddle(w, n) {
  var g = w.g, h = sites(g, "house")[0], cx = Math.floor(h.cx), fl = h.y1 - 2, dx;
  for (; fl > h.y0 && !w.AIRY[g.m[fl * g.gw + cx]]; fl--);
  for (; fl < h.y1 && w.AIRY[g.m[(fl + 1) * g.gw + cx]]; fl++);
  for (dx = -(n >> 1); dx < n - (n >> 1); dx++) w.sandPlace(g, fl * g.gw + cx + dx, w.MAT.WATER);
  return h;
}

test("tidying needs landscaping, and a bailer needs the bucket too", function () {
  var w = tidyVillage(2), g = w.g, p = g.peasants[0], k;
  hutPuddle(w, 7);
  g.know = { farm: "TEST" };
  w.eval("globalThis.__tp = tPick; globalThis.__tpHit = false; tPick = function () { globalThis.__tpHit = true; return false; }");
  for (k = 0; k < 200; k++) { p.task = null; p.planCD = 0; w.iPick(g, p); }
  var hit = w.eval("globalThis.__tpHit");
  w.eval("tPick = globalThis.__tp");
  check(!hit, "a village that does not know landscaping went tidying");
  g.know = { dig: "TEST" };
  for (k = 0; k < 200; k++) { p.task = null; g.bailT = 0; w.tPick(g, p, false); check(!(p.task && p.task.src), "a village with no buckets bailed a puddle"); }
  g.know = { dig: "TEST", bucket: "TEST" };
  nearHouse(w, p, sites(g, "house")[0]);
  for (k = 0; k < 200 && !(p.task && p.task.src); k++) { p.task = null; g.bailT = 0; w.tPick(g, p, false); }
  check(p.task && p.task.src, "(and with buckets, they do)");
});

test("an armful of sweepings is put down, not lost, when something else comes up", function () {
  var w = tidyVillage(1), g = w.g, p = g.peasants.filter(function (q) { return !q.dead; })[0];
  function sand() { var n = 0; for (var j = 0; j < g.m.length; j++) if (g.m[j] === w.MAT.SAND) n++; return n; }
  /* (the top of the nearest sand, a handful at a time) */
  function top() { for (var d = 0; d < 60; d++) for (var y = 1; y < g.gh; y++) { var x = Math.floor(p.x) + d; if (g.m[y * g.gw + x] === w.MAT.SAND && w.AIRY[g.m[(y - 1) * g.gw + x]]) return [x, y]; } }
  var x = Math.floor(p.x), y = Math.floor(p.y), before = sand(), t;
  for (var k = 0; k < 4; k++) { t = top(); w.tSweep(g, p, { n: 0 }, t[0], t[1]); }
  check(sand() === before - 4 && w.tHeld(p) === 4, "(the test wants four handfuls in their arms)");
  /* (the next tick of theirs puts it down: tCarry, from pWalk. the rest of the village goes on digging and tilling round
     them, so the sand is counted as it is put down) */
  p.task = { kind: "eat", x: x, y: y, t: 0 };
  w.tCarry(g, p);
  check(w.tHeld(p) === 0 && sand() === before, "the sweepings went missing when the job changed: " + (before - sand()) + " cells gone");
  for (k = 0; k < 4; k++) { t = top(); w.tSweep(g, p, { n: 0 }, t[0], t[1]); }
  for (k = 0; k < 120 && w.tHeld(p); k++) sim.step(w, 1);
  check(w.tHeld(p) === 0, "a peasant kept an armful of sweepings with no sweeping job");
  before = sand();
  /* and on dying */
  for (k = 0; k < 3; k++) { t = top(); w.tSweep(g, p, { n: 0 }, t[0], t[1]); }
  p.task = { kind: "tidy", site: 0, x: 0, y: 0, t: 0, act: 0, n: 0, tipping: true };
  w.pDie(g, p, "old");
  check(w.tHeld(p) === 0 && sand() === before, "the sweepings went missing with whoever died carrying them");
});

test("a puddle in nobody's way with no real water to go to is let be, and the edge of a river is not a puddle", function () {
  var w = tidyVillage(1), g = w.g, j, x, y;
  for (j = 0; j < g.m.length; j++) if (g.m[j] === w.MAT.WATER) w.sandSet(g, j, w.MAT.EMPTY);
  /* a puddle out in the open, in nobody's way, and no pond or field that wants it, nor water to tip it in */
  var h = sites(g, "house")[0], ox = h.x1 + 30, og = w.bGround(g, ox, h.y1), p = g.peasants.filter(function (q) { return !q.dead; })[0];
  for (x = ox - 3; x <= ox + 3; x++) for (y = og - 6; y < og + 2; y++) w.sandSet(g, y * g.gw + x, y < og ? w.MAT.EMPTY : w.MAT.STONE);
  for (x = ox - 2; x <= ox + 2; x++) w.sandPlace(g, (og - 1) * g.gw + x, w.MAT.WATER);
  check(!w.bSiteAround(g, ox, og, null, 2), "(the test wants open ground)");
  g.bailT = 0; p.task = null;
  check(!w.tGoBail(g, p), "a puddle in nobody's way was bailed with nowhere at all to carry it (it would only be poured out again)");
  /* a body of water, and a cell off its corner: the river's */
  for (y = 30; y < 36; y++) for (x = 120; x < 126; x++) w.sandPlace(g, y * g.gw + x, w.MAT.WATER);
  w.sandPlace(g, 29 * g.gw + 126, w.MAT.WATER);
  check(!w.tPuddleOf(g, 126, 29), "a cell at the corner of a pond was a puddle");
  w.sandPlace(g, 28 * g.gw + 128, w.MAT.WATER);
  check(!w.tPuddleOf(g, 128, 28), "a splash a cell off the pond was a puddle");
});

test("a bailer whose pond fills up on the way takes the rest of the puddle to real water, not back where it was", function () {
  var w = tidyVillage(2), g = w.g, h = sites(g, "house")[0], pond = pondBy(w, h, false);
  check(pond, "(the test wants a pond)");
  hutPuddle(w, 9);
  var p = g.peasants.filter(function (q) { return !q.dead; })[0];
  nearHouse(w, p, h); g.bailT = 0;
  check(w.tGoBail(g, p) && p.task.pond === pond.id, "the puddle was not taken to the pond that wanted it");
  /* the pond fills up before they get going */
  for (var k = 0; k < w.I_POND_W; k++) for (var y = pond.L; y < pond.S[k]; y++) w.sandPlace(g, y * g.gw + pond.px0 + k, w.MAT.WATER);
  check(!w.iPondThirst(g, pond), "(the test wants the pond full)");
  var job = p.task;
  w.tBailScoop(g, p, job);
  /* (the full pond is no longer where it goes: the real water it found to fall back on is) */
  check(p.task === job && job.dump && w.tBailTarget(g, job) === job.dump, "the job did not go on to somewhere else real for the water: " + JSON.stringify({ same: p.task === job, pond: job.pond, dump: job.dump }));
  check(job.dump.x < h.x0 - 3 || job.dump.x > h.x1 + 3, "the water was to be tipped back in the hut");
});

test("a drop or two is let dry, and a crack outside the hut wall nobody can get a bucket into is not bailed for ever", function () {
  var w = tidyVillage(2), g = w.g, h = hutPuddle(w, 2), p = g.peasants.filter(function (q) { return !q.dead; })[0], k, jobs = new Set();
  g.bailT = 0; p.task = null;
  check(!w.tGoBail(g, p), "two cells of water on the floor got a bucket");
  /* a crack a cell wide, just outside the wall, with water in the bottom of it, and a puddle on the floor inside */
  var gy = w.bGround(g, h.x0 - 1, h.y1), cx = h.x0 - 1;
  hutPuddle(w, 6);
  for (var y = gy; y < gy + 4; y++) w.sandSet(g, y * g.gw + cx, w.MAT.EMPTY);
  w.sandPlace(g, (gy + 3) * g.gw + cx, w.MAT.WATER);
  for (k = 0; k < 15000; k++) {
    sim.step(w, 1);
    for (var q of g.peasants) {
      var job = q.task;
      if (job && job.src && (job.of === h.id || (job.at.x === cx && job.at.y === gy + 3))) jobs.add(job);
    }
  }
  check(jobs.size <= 4, jobs.size + " bailing jobs, round and round, for a crack and a floor");
});

test("sweepings are tipped in a hole in the ground, and fill it in", function () {
  var w = tidyVillage(1), g = w.g, h = sites(g, "house")[0], p = g.peasants.filter(function (q) { return !q.dead; })[0], x, y, t;
  /* a level stretch of rock well away from everything, with a hole in it five wide and three deep */
  var hx = h.x1 + 40, Gf = w.bGround(g, hx, h.y1);
  check(Gf > 0 && !w.bSiteAround(g, hx, Gf, null, 22), "(the test wants open ground)");
  for (x = hx - 14; x <= hx + 14; x++) for (y = Gf - 24; y <= Gf + 6; y++) w.sandSet(g, y * g.gw + x, y < Gf ? w.MAT.EMPTY : w.MAT.STONE);
  for (x = hx - 2; x <= hx + 2; x++) for (y = Gf; y < Gf + 3; y++) w.sandSet(g, y * g.gw + x, w.MAT.EMPTY);
  p.x = hx - 9.5; p.y = Gf - 1; p.task = null;
  var spot = w.tHeapSpot(g, p, Gf - 1);
  check(spot && spot.dip && Math.abs(spot.x - hx) <= 2, "the hole was not where the sweepings were to go: " + JSON.stringify(spot));
  /* an armful, off a roof (sand made up on the spot, away up in the air), and off to tip it */
  for (x = 0; x < 6; x++) { w.sandPlace(g, 20 * g.gw + 20 + x, w.MAT.SAND); w.tSweep(g, p, { n: 0 }, 20 + x, 20); }
  check(w.tHeld(p) === 6, "(the test wants an armful)");
  /* standing on the rim, with the armful, the job picks its own spot and tips it */
  p.x = spot.x - 2.5; p.y = Gf - 1; p.rope = null; p.nav = null; p.vx = p.vy = 0;   /* (off the rope they were exploring on) */
  var k = { kind: "tidy", site: h.id, x: 0, y: 0, t: 0, act: 0, n: 6, trips: 9, tipping: true };
  p.task = k;
  for (t = 0; t < 1500 && p.task === k; t++) sim.step(w, 1);
  check(k.heap && k.heap.dip, "the job did not pick the hole to tip in: " + JSON.stringify(k.heap));
  check(!w.tHeld(p), "the armful would not go in the hole");
  var sand = 0;
  for (x = hx - 2; x <= hx + 2; x++) for (y = Gf - 2; y < Gf + 3; y++) if (g.m[y * g.gw + x] === w.MAT.SAND) sand++;
  check(sand >= 5, "the hole has " + sand + " of the six handfuls in it");
  check(g.filled >= 1, "filling the hole was not counted");
});

test("sweepings are not tipped into a bush, and the job only says it tipped what it tipped", function () {
  var w = tidyVillage(1), g = w.g, h = sites(g, "house")[0], x, y;
  var hx = h.x1 + 40, Gf = w.bGround(g, hx, h.y1);
  for (x = hx - 14; x <= hx + 14; x++) for (y = Gf - 24; y <= Gf + 6; y++) w.sandSet(g, y * g.gw + x, y < Gf ? w.MAT.EMPTY : w.MAT.STONE);
  check(w.tHeapOk(g, hx, Gf, w.TD_HEAP_PAD), "(the test wants open level ground)");
  for (x = hx - 14; x <= hx + 14; x++) w.sandPlace(g, (Gf - 1) * g.gw + x, w.MAT.PLANT);
  check(!w.tHeapOk(g, hx, Gf, w.TD_HEAP_PAD), "a bush was somewhere to tip sweepings");
  var p = g.peasants.filter(function (q) { return !q.dead; })[0], tidied = g.tidied || 0;
  p.sweep = [{ m: w.MAT.SAND, sh: 3, q: 0 }];
  var k = { kind: "tidy", site: h.id, x: 0, y: 0, t: 0, act: 0, n: 1, tipping: true, heap: { x: hx, y: Gf, dip: false } };
  p.task = k; p.x = hx - 2.5; p.y = Gf - 2;
  for (var t = 0; t < 40 && p.task === k; t++) w.tTaskTip(g, p, k);
  /* (nowhere to put it on the bush: nothing tipped, so nothing counted, and no news of a heap) */
  check(!k.tipped, "a handful went into the bush");
  check((g.tidied || 0) === tidied, "a job that tipped nothing was counted as tidying");
  check(!g.feed.some(function (f) { return /tipped it/.test(f.text); }), "a job that tipped nothing said it had");
});

test("a puddle on a hut floor with no water near is poured out over a bush, from inside the hut, a full bucket at a time", function () {
  var w = tidyVillage(1), g = w.g, h = sites(g, "house")[0], t, rip = g.rip;
  check(!w.iFindWater(g, { x: h.cx, y: h.y1 - 1 }, w.TD_CARRY, null, true, null, true), "(the test wants a hut a long way from water)");
  hutPuddle(w, 10);
  function wet() { var n = 0; for (var y = h.y0; y <= h.y1; y++) for (var x = h.x0; x <= h.x1; x++) if (g.m[y * g.gw + x] === w.MAT.WATER) n++; return n; }
  var p = g.peasants.filter(function (q) { return !q.dead; })[0], outside = 0, loads = [];
  g.bailT = 0; p.task = null;
  check(w.tGoBail(g, p) && p.task.dump, "nobody bailed a puddle with no water near enough to tip it in");
  var job = p.task, had = 0;
  w.eval("globalThis.__sc2 = tScoopCells; tScoopCells = function (g, c, x, y, r) { if ((x <= " + h.x0 + " || x >= " + h.x1 + ") && !tAtDoor(g, bSite(g, " + h.id + "), x, y)) globalThis.__out = (globalThis.__out || 0) + 1; return globalThis.__sc2(g, c, x, y, r); }");
  for (t = 0; t < 8000 && p.task === job; t++) {
    sim.step(w, 1);
    if (p.pail && !had) loads.push(0);
    if (p.pail) loads[loads.length - 1] = p.pail.length;
    had = p.pail ? 1 : 0;
  }
  outside = w.eval("globalThis.__out || 0");
  w.eval("tScoopCells = globalThis.__sc2");
  check(wet() === 0, wet() + " cells of the puddle still on the floor");
  check(!outside, "they bailed from outside the hut, through the wall");   /* (from the doorway is from the doorway) */
  check(loads.length <= 3, loads.length + " trips for ten cells of water: " + loads.join(","));
  check(/bush|yard/.test(job.into), "the water went to " + job.into);
  check(g.rip === rip, "somebody died bailing");
});

test("nobody waters the wheat (or bails a puddle) by throwing the bucket through the wall of a hut", function () {
  var w = tidyVillage(2), g = w.g, h = sites(g, "house")[1], x, y;
  /* standing on the floor just inside the west wall, throwing at a spot well outside it */
  var fy = h.y1 - 1;
  for (; fy > h.y0 && !w.AIRY[g.m[fy * g.gw + h.x0 + 2]]; fy--);
  for (; fy < h.y1 && w.AIRY[g.m[(fy + 1) * g.gw + h.x0 + 2]]; fy++);
  var t = { x: h.x0 - 10, y: fy };
  check(w.iThrowFrom(g, h.x0 + 2, fy, t), "(the test wants a throw in range)");
  check(!w.iClearArc(g, h.x0 + 2, fy, t), "a bucket thrown from inside the hut cleared its wall");
  check(!w.iClearArc(g, h.x0 + 1, fy, t), "a bucket thrown from right inside the door went out through it");
});

test("a roof nobody can climb onto does not hide the puddle on the floor under it, and is let be after a couple of tries", function () {
  var w = tidyVillage(2), g = w.g, h = sites(g, "house")[0], x;
  hutPuddle(w, 7);
  for (x = h.x0 - 2; x <= h.x1 + 2; x++) w.tNoGo(g, x);   /* (every sweeper who tried the roof gave up) */
  check(w.tPuddleNear(g, { of: h.id }), "the roof's give-ups hid the puddle on the floor");
  var p = g.peasants.filter(function (q) { return !q.dead; })[0];
  nearHouse(w, p, h); g.bailT = 0;
  check(w.tGoBail(g, p) && p.task.of === h.id, "nobody bailed the floor under a roof nobody could get onto");
  w.tGaveUp(g, h, "tidy");
  check(!(h.tidyRest > g.tick), "one try was enough to give the roof up");
  w.tGaveUp(g, h, "tidy");
  check(h.tidyRest > g.tick, "a roof nobody could get onto, twice running, was not let be");
  w.sandPlace(g, (h.y0 - 1) * g.gw + Math.floor(h.cx), w.MAT.SAND);
  check(!w.tFindLitter(g, p, 300, h), "a roof being let be was swept anyway");
});

test("sand on a roof swept clean is swept again, unless it keeps coming back", function () {
  var w = tidyVillage(1), g = w.g, h = sites(g, "house")[0], p = g.peasants.filter(function (q) { return !q.dead; })[0];
  var k = { kind: "tidy", site: h.id, n: 5 };
  /* (nothing left on it: the old huts may have a drift at a door of their own, which is not this test's business) */
  w.eval("globalThis.__fl = tFindLitter; tFindLitter = function () { return null; }");
  p.task = k; w.tSwept(g, p, k);
  check(!(h.sweptT > g.tick), "a roof swept clean once was let be");
  g.tick += 100; p.task = k; w.tSwept(g, p, k);
  var rest = h.sweptT > g.tick;
  w.eval("tFindLitter = globalThis.__fl");
  check(rest, "a roof swept clean twice in a row (sand coming back) was not let be");
});

test("their own floor and their own roof, they see to themselves", function () {
  var w = tidyVillage(2), g = w.g, h = sites(g, "house")[0];
  var o = g.peasants.filter(function (q) { return !q.dead && w.bHome(g, q) === h; })[0] || g.peasants.filter(function (q) { return !q.dead; })[0];
  o.home = h.id; h.owner = o.id;
  hutPuddle(w, 7);
  o.task = null; o.homeT = 0; g.bailT = 1e9;   /* (the village is not looking for puddles just now: only the owner) */
  check(w.tHome(g, o) && o.task.src && o.task.of === h.id, "the owner did not see to the puddle on their own floor");
  o.task = null; o.homeT = 0;
  var x, y; for (x = h.x0; x <= h.x1; x++) for (y = h.y0; y <= h.y1; y++) if (g.m[y * g.gw + x] === w.MAT.WATER) w.sandSet(g, y * g.gw + x, w.MAT.EMPTY);
  for (x = h.x0 + 2; x <= h.x1 - 2; x++) { for (y = h.y0 - 10; y < h.y1 && w.AIRY[w.pCell(g, x, y)]; y++); if (y < h.y1 - 5) w.sandPlace(g, (y - 1) * g.gw + x, w.MAT.SAND); }
  check(w.tHome(g, o) && o.task.kind === "tidy" && o.task.site === h.id, "the owner did not sweep their own roof");
});

test("sand drifted up against a hut's door is dug away, before the roof", function () {
  var w = tidyVillage(1), g = w.g, h = sites(g, "house")[0], p = g.peasants.filter(function (q) { return !q.dead; })[0];
  var d = w.tDoors(g, h).filter(function (q) { return q.side > 0; })[0], x, y;
  check(d, "(the test wants a door on the east side)");
  /* (the old huts' walls are wood, which a peasant pushes through, door or no door: a plank lintel over it, as a
     house the village built has) */
  for (y = d.top - 4; y < d.top; y++) w.sandSet(g, y * g.gw + d.x, w.MAT.PLANK);
  for (x = d.x + 1; x <= d.x + 3; x++) for (y = d.bot - 4; y <= d.bot; y++) if (w.AIRY[g.m[y * g.gw + x]]) w.sandPlace(g, y * g.gw + x, w.MAT.SAND);
  check(w.tBlocked(g, d), "(the test wants the door drifted shut)");
  p.home = h.id;   /* (their own door: the one they use) */
  w.sandPlace(g, (h.y0 - 1) * g.gw + Math.floor(h.cx), w.MAT.SAND);
  var t = w.tFindLitter(g, p, 300, h);
  check(t && t.drift, "sand against the door was not seen to: " + JSON.stringify(t));
  g.tidyT = 0; p.task = null; p.rope = null;
  check(w.tGoTidy(g, p) && p.task.drift, "nobody went to dig out the door");
  for (var k = 0; k < 6000 && p.task && p.task.kind === "tidy"; k++) sim.step(w, 1);
  check(!w.tBlocked(g, d), "the door is still drifted shut");
});

test("a door with a lantern by it is still dug out when it is drifted shut; a back door against a dune, with the front open, is let be", function () {
  var w = tidyVillage(1), g = w.g, h = sites(g, "house")[0], p = g.peasants.filter(function (q) { return !q.dead; })[0], x, y;
  var ds = w.tDoors(g, h), e = ds.filter(function (q) { return q.side > 0; })[0], o = ds.filter(function (q) { return q.side < 0; })[0];
  [e, o].forEach(function (d) { for (y = d.top - 4; y < d.top; y++) w.sandSet(g, y * g.gw + d.x, w.MAT.PLANK); });   /* (plank lintels: see above) */
  /* (and the west door's way in clear, whatever the dunes have done to it) */
  for (x = o.x - 3; x <= o.x - 1; x++) for (y = o.top - 4; y <= o.bot; y++) if (!w.bMarked(g, x, y)) w.sandSet(g, y * g.gw + x, w.MAT.EMPTY);
  /* the east door drifted shut, with a lantern over the drift */
  for (x = e.x + 1; x <= e.x + 3; x++) for (y = e.top - 2; y <= e.bot; y++) if (w.AIRY[g.m[y * g.gw + x]]) w.sandPlace(g, y * g.gw + x, w.MAT.SAND);
  w.bNew(g, "lamp", p, [w.bE(g, e.x + 1, e.top - 4, w.MAT.LAMP, 0)], [e.x + 1, e.top - 4, e.x + 1, e.top - 4], {});
  w.sandSet(g, (e.top - 4) * g.gw + e.x + 1, w.MAT.LAMP);
  check(w.tBlocked(g, e) && !w.tShut(g, h), "(the test wants the east door shut, the west open): " + w.tBlocked(g, e) + " " + w.tBlocked(g, o));
  var q = g.peasants.filter(function (r) { return !r.dead && r !== p; })[0] || p;
  q.home = 0; p.home = h.id;
  check(!w.tFindLitter(g, q, 300, h) || !w.tFindLitter(g, q, 300, h).drift, "a back door against a dune was dug out while the front was open");
  var t = w.tFindLitter(g, p, 300, h);
  check(t && t.drift, "the owner's own door, drifted shut under a lantern, was not seen to");
  /* both doors shut: anybody digs */
  for (x = o.x - 3; x <= o.x - 1; x++) for (y = o.top - 2; y <= o.bot; y++) if (w.AIRY[g.m[y * g.gw + x]]) w.sandPlace(g, y * g.gw + x, w.MAT.SAND);
  check(w.tShut(g, h), "(the test wants both doors shut)");
  t = w.tFindLitter(g, q, 300, h);
  check(t && t.drift, "a house drifted shut all round was not dug out");
});

test("a door dug out and drifted shut again, and again, is let be a while (the other door is not)", function () {
  var w = tidyVillage(1), g = w.g, h = sites(g, "house")[0], p = g.peasants.filter(function (q) { return !q.dead; })[0], x, y;
  var ds = w.tDoors(g, h), e = ds.filter(function (q) { return q.side > 0; })[0], o = ds.filter(function (q) { return q.side < 0; })[0];
  [e, o].forEach(function (d) { for (y = d.top - 4; y < d.top; y++) w.sandSet(g, y * g.gw + d.x, w.MAT.PLANK); });   /* (plank lintels) */
  function drift(d) { for (var dd = 1; dd <= 3; dd++) { x = d.x + d.side * dd; for (y = d.bot - 4; y <= d.bot; y++) if (w.AIRY[g.m[y * g.gw + x]] && !w.bMarked(g, x, y)) w.sandPlace(g, y * g.gw + x, w.MAT.SAND); } }
  function clear(d) { for (var dd = 1; dd <= 3; dd++) { x = d.x + d.side * dd; for (y = d.top - 4; y <= d.bot; y++) if (w.TD_LITTER[g.m[y * g.gw + x]]) w.sandSet(g, y * g.gw + x, w.MAT.EMPTY); } }
  p.home = h.id;
  drift(e); drift(o); g.tick += 100;
  check(w.tShut(g, h), "(the test wants both doors drifted shut)");
  /* the east door dug clear, and drifted shut again: once is a drift, and it is dug out again */
  clear(e); w.tDoorDug(g, h, { drift: true, n: 8, trips: 0, door: e.x });
  drift(e); g.tick += 1000;
  var t = w.tFindLitter(g, p, 300, h);
  check(t && t.drift, "a door drifted shut a second time was not dug out again");
  /* dug clear again, inside a little while: a dune. the east door is let be, and nobody is sent to it */
  clear(e); w.tDoorDug(g, h, { drift: true, n: 8, trips: 0, door: e.x });
  drift(e); g.tick += 1000;
  check(w.tDuneDoor(g, h, e) && !w.tDuneDoor(g, h, o), "the door the sand keeps coming back to was not let be (or the other one was)");
  for (y = e.top - 4; y <= e.bot; y++) for (x = e.x + 1; x <= e.x + 3; x++) check(!w.tDriftAt(g, h, x, y), "sand against a door let be was dug at " + x + "," + y);
  t = w.tFindLitter(g, p, 300, h);
  check(t && t.drift && (t.x - o.x) * o.side >= 1, "the other door, drifted shut, was not dug out: " + JSON.stringify(t));
  /* and, long after, it is gone back to */
  g.tick += w.TD_LETBE + 1;
  check(!w.tDuneDoor(g, h, e), "a door at the foot of a dune was let be for ever");
  /* a door dug out now and then, a long while apart, is no dune */
  clear(e); w.tDoorDug(g, h, { drift: true, n: 8, trips: 0, door: e.x }); g.tick += w.TD_DUNE + 1;
  clear(e); w.tDoorDug(g, h, { drift: true, n: 8, trips: 0, door: e.x }); g.tick += w.TD_DUNE + 1;
  clear(e); w.tDoorDug(g, h, { drift: true, n: 8, trips: 0, door: e.x });
  check(!w.tDuneDoor(g, h, e), "a door dug out every now and then, a long while apart, was let be");
  /* left still shut by two jobs running: a dune too */
  drift(e); w.tDoorDug(g, h, { drift: true, n: 8, trips: 0, door: e.x }); g.tick += 500;
  check(!w.tDuneDoor(g, h, e), "one job that left the door shut was enough to let it be");
  w.tDoorDug(g, h, { drift: true, n: 8, trips: 0, door: e.x });
  check(w.tDuneDoor(g, h, e), "a door two jobs running could not dig clear was not let be");
});

test("a puddle that dries up before the bailer gets there is let be a while, not walked to all day", function () {
  var w = tidyVillage(2), g = w.g, h = hutPuddle(w, 4), p = g.peasants.filter(function (q) { return !q.dead; })[0];
  nearHouse(w, p, h); g.bailT = 0;
  check(w.tGoBail(g, p), "(the test wants a bailer)");
  var k = p.task, x, y;
  /* half of it gone (soaked away, say) before they get there */
  var cells = w.tPuddleNear(g, { of: h.id });
  w.sandSet(g, cells[0], w.MAT.EMPTY); w.sandSet(g, cells[1], w.MAT.EMPTY);
  w.tBailScoop(g, p, k);
  check(p.task !== k, "(the test wants the job over)");
  g.bailT = 0; p.task = null;
  check(!w.tGoBail(g, p) || p.task.of !== h.id, "the same drop was gone after again straight away");
});

test("a big spill on a hut floor is bailed, however much of it there is, and a bailer gone astray holds nobody else up", function () {
  /* (a hut whose floor holds water: one with the ground washed out from under a door lets it run away outside, and
     which hut that is, if any, is up to the dice) */
  var w, g, h, x, y, n, cells, tried = [];
  [2, 1, 3, 4].some(function (seed) {
    return sites((w = tidyVillage(seed)).g, "house").some(function (hh, k) {
      if (k > 0) w = tidyVillage(seed);
      g = w.g; h = sites(g, "house")[k]; n = 0;
      var cx = Math.floor(h.cx), fl = h.y1 - 2;
      for (; fl > h.y0 && !w.AIRY[g.m[fl * g.gw + cx]]; fl--);
      for (; fl < h.y1 && w.AIRY[g.m[(fl + 1) * g.gw + cx]]; fl++);
      for (y = fl; y > fl - 3; y--) for (x = h.x0 + 3; x <= h.x1 - 3; x++) if (w.AIRY[g.m[y * g.gw + x]]) { w.sandPlace(g, y * g.gw + x, w.MAT.WATER); n++; }
      sim.step(w, 30);
      cells = w.tHousePuddle(g, h);
      tried.push(seed + "/" + k + ": " + (cells && cells.length));
      return n > 20 && cells && cells.length > w.TD_PUDDLE;
    });
  });
  check(n > 20 && cells && cells.length > w.TD_PUDDLE, "(the test wants more than a puddle's worth on a floor: " + tried.join(", ") + ")");
  var p = g.peasants.filter(function (q) { return !q.dead; })[0], q = g.peasants.filter(function (r) { return !r.dead && r !== p; })[0];
  nearHouse(w, p, h); nearHouse(w, q, h); g.bailT = 0;
  check(w.tGoBail(g, p) && p.task.of === h.id, "a floor with " + cells.length + " cells of water on it was not bailed");
  /* the bailer is gone a long while (swimming the lake, say): somebody else may have the floor */
  p.task.t0 = g.tick - w.TD_LONG - 10;
  g.bailT = 0; q.task = null;
  check(w.tGoBail(g, q) && q.task.of === h.id, "a bailing job gone on for ever kept everybody else off the floor");
});

test("a sweep that swept nothing does not count the roof as clean", function () {
  var w = tidyVillage(1), g = w.g, h = sites(g, "house")[0], p = g.peasants.filter(function (q) { return !q.dead; })[0];
  w.eval("globalThis.__fl2 = tFindLitter; tFindLitter = function () { return null; }");
  var k = { kind: "tidy", site: h.id, n: 0 };
  p.task = k; w.tSwept(g, p, k); g.tick += 50; p.task = k; w.tSwept(g, p, k);
  var rest = h.sweptT > g.tick, clean = h.cleanT;
  w.eval("tFindLitter = globalThis.__fl2");
  check(!rest && !clean, "two empty sweeps put the roof to rest as if sand kept coming back to it");
});

test("a flooded floor is separate from water outside until the lake actually comes through the door", function () {
  var w = tidyVillage(2), g = w.g, h = sites(g, "house")[0], x, y, n = 0;
  var cx = Math.floor(h.cx), fl = h.y1 - 2;
  for (; fl > h.y0 && !w.AIRY[g.m[fl * g.gw + cx]]; fl--);
  for (; fl < h.y1 && w.AIRY[g.m[(fl + 1) * g.gw + cx]]; fl++);
  for (y = fl; y > fl - 3; y--) for (x = h.x0 + 1; x <= h.x1 - 1; x++) if (w.AIRY[g.m[y * g.gw + x]]) { w.sandPlace(g, y * g.gw + x, w.MAT.WATER); n++; }
  /* two drops on the step outside the east door */
  var G = w.mGroundNear(g, h.x1 + 1, false, fl);
  w.sandPlace(g, (G - 1) * g.gw + h.x1 + 1, w.MAT.WATER); w.sandPlace(g, (G - 1) * g.gw + h.x1 + 2, w.MAT.WATER);
  var c = w.tHousePuddle(g, h);
  check(c && c.length >= n - 2, "a flooded floor with two drops outside it was taken for the lake come in: " + (c && c.length) + " of " + n);
  /* Even a lake cannot refill the room through an intact door. */
  for (x = h.x1 + 1; x <= h.x1 + 16; x++) for (y = fl - 3; y <= G + 1; y++) w.sandPlace(g, y * g.gw + x, y <= fl ? w.MAT.WATER : w.MAT.STONE);
  check(w.tHousePuddle(g, h)?.length === c.length, "the lake outside a closed door hid the flooded floor");
  w.sandPlace(g, fl * g.gw + h.x1, w.MAT.WATER);
  check(!w.tHousePuddle(g, h), "the lake come in at the door was bailed");
});

test("indoor flooding: a dropped bucket on a wet doorstep stays outside, and a throw cannot cross the last door", function () {
  var w = tidyVillage(1), g = w.g, h = sites(g, "house")[0], p = g.peasants[0], y = h.F - 1;
  for (var x = h.x1 + 1; x <= h.x1 + 4; x++) for (var dy = 0; dy < 4; dy++)
    w.sandPlace(g, (y - dy) * g.gw + x, w.MAT.WATER);
  p.x = h.x1 + 1.5; p.y = y; p.dir = -1;
  p.pail = [{ m: w.MAT.WATER, sh: 0, q: 0 }];
  w.iSpill(g, p);
  check(!w.tHousePuddle(g, h, true), "water was spilled through the door");
  check(!p.pail && w.pCell(g, h.x1 + 1, y - 4) === w.MAT.WATER, "the drop was lost instead of landing on the water");
  check(!w.iClearArc(g, h.x0 + 13, y, { x: h.x0 - 2, y: y - 2 }, true), "the last part of the throw went through the door");
});

test("indoor flooding: rain trapped when the hut doors go in is carried out of the hollow", function () {
  var w = sim.load(38), g = w.g, h = sites(g, "house")[1];
  sim.step(w, 3000);
  function water() {
    var n = 0;
    for (var y = h.iy0; y < h.F; y++) for (var x = h.x0 + 1; x < h.x1; x++) if (w.pCell(g, x, y) === w.MAT.WATER) n++;
    return n;
  }
  check(h.done && water() > w.TD_FLOOD, "the summer shower missed the hut");
  var scooped = false;
  for (var t = 0; t < 14000 && water() > 2; t += 10) {
    sim.step(w, 10);
    if (g.peasants.some(p => p.task?.of === h.id && p.pail)) scooped = true;
  }
  check(scooped && water() <= 2, water() + " cells left in the hut after the rain, scooped " + scooped);
});

test("indoor flooding: bailers go round a head-deep hut with their full buckets", function () {
  var w = tidyVillage(1), g = w.g, h = sites(g, "house")[0], cells = [];
  for (var y = h.F - 1; y >= h.F - 11; y--) for (var x = h.x0 + 1; x < h.x1; x++) {
    var j = y * g.gw + x;
    if (g.m[j] === w.MAT.EMPTY) { w.sandPlace(g, j, w.MAT.WATER); cells.push(j); }
  }
  function wet() { return cells.filter(j => g.m[j] === w.MAT.WATER).length; }
  check(wet() > 200, "the hut should be flooded above head height");
  for (var t = 0; t < 15000 && wet() > 2; t += 10) sim.step(w, 10);
  check(wet() <= 2 && !g.rip, wet() + " cells still on the floor, " + g.rip + " deaths");
});

test("indoor flooding: a watchtower is bailed from beside the ladder", function () {
  var w = sim.load(1), g = w.g;
  know(g, ["farm", "masonry", "bucket", "dig"]);
  check(w.mPlanTower(g, g.peasants[0]), "nowhere for a tower");
  var s = sim.build(w, sites(g, "tower")[0]), cells = [];
  for (var y = s.F - 12; y < s.F; y++) for (var x = s.x0 + 4; x <= s.x0 + 5; x++) {
    var j = y * g.gw + x;
    w.sandPlace(g, j, w.MAT.WATER); cells.push(j);
  }
  function wet() { return cells.filter(j => g.m[j] === w.MAT.WATER).length; }
  var scooped = false;
  for (var t = 0; t < 6000 && wet() > 2; t += 10) {
    sim.step(w, 10);
    if (g.peasants.some(p => p.task?.of === s.id && p.pail)) scooped = true;
  }
  check(scooped && wet() <= 2 && !g.rip, wet() + " cells left in the tower, scooped " + scooped);
});

test("a bailer who ends up swimming gives it up, and water uphill of a puddle is not where it goes", function () {
  var w = tidyVillage(2), g = w.g, h = hutPuddle(w, 7), p = g.peasants.filter(function (q) { return !q.dead; })[0];
  nearHouse(w, p, h); g.bailT = 0;
  check(w.tGoBail(g, p), "(the test wants a bailer)");
  var k = p.task;
  p.swimming = 1;
  for (var t = 0; t < 400; t += 20) { g.tick += 20; p.swimming = 1; w.tStep(g); }
  check(p.task !== k, "a bailer swimming the lake kept the job");
  /* and a sweeper the same */
  var sk = { kind: "tidy", site: h.id, x: h.x0 + 3, y: h.y0, t: 0, t0: g.tick, act: 0, n: 0, trips: 0 };
  p.task = sk;
  for (t = 0; t < 400; t += 20) { g.tick += 20; p.swimming = 1; w.tStep(g); }
  check(p.task !== sk && w.tNo(g, h.x0 + 3), "a sweeper treading water kept the job, or will make for the same spot again");
  p.swimming = 0;
  /* a pool a little way up the slope from a puddle, and nothing else: no destination */
  var cells = w.tHousePuddle(g, h), top = w.tTop(g, cells, cells[0] % g.gw);
  var fake = w.eval("(function (cells, x, y) { var r = iFindWater; iFindWater = function () { return { x: x, y: y - 1 }; }; var d = tBailDest(g, cells, g.sites.filter(function (s) { return s.kind === 'house'; })[0]); iFindWater = r; return d; })");
  var up = fake(cells, top.x + 6, top.y - 4);
  check(!up || up.dump.x !== top.x + 6, "water uphill of the puddle, close by, was chosen to tip it in");
  var level = fake(cells, top.x + 30, top.y);
  check(level && level.dump.x === top.x + 30, "(water level with it, further off, is somewhere to tip it: the test checks the uphill rule, not nothing)");
});

test("a bailer is not sent across the lake, water on a roof is bailed too, and a swim gives up on where it was going, not the floor", function () {
  var w = tidyVillage(2), g = w.g, hs = sites(g, "house"), h = hs[0], far = hs[1];
  check(Math.abs(far.cx - h.cx) > w.TD_CARRY + 30, "(the test wants two houses a long way apart)");
  hutPuddle(w, 7);
  var p = g.peasants.filter(function (q) { return !q.dead; })[0];
  p.x = far.cx; p.y = far.y1 - 1; p.rope = null; p.task = null; g.bailT = 0;
  /* (a flooded floor is anybody's business, from anywhere they can walk there from with dry feet: not across the lake) */
  var sent = w.tGoBail(g, p);
  check(!sent || w.tCanGet(g, p, p.task.src.x, p.task.src.y, 5), "somebody at the far end of the valley was sent to bail a floor at the other, with no dry way there");
  p.task = null;
  /* water on the roof of the far house: a puddle in its way */
  var x, y, top = far.iy0, done = 0;
  for (x = far.x0 + 2; x <= far.x1 - 2 && done < 5; x++) {
    for (y = far.y0 - 10; y < top && w.AIRY[w.pCell(g, x, y)]; y++);
    if (y < top && w.AIRY[w.pCell(g, x, y - 1)]) { w.sandPlace(g, (y - 1) * g.gw + x, w.MAT.WATER); done++; }
  }
  g.bailT = 0;
  var ok = w.tGoBail(g, p);
  check(ok && p.task.src.y < top, "water on a roof was never bailed" + (ok ? " (" + JSON.stringify(p.task.src) + ")" : ""));
  /* the far house's floor job, swimming to a pond it wanted: the pond is written off, not the floor */
  var job = { kind: "bucket", src: { x: h.x0 + 3, y: h.y1 - 2 }, at: { x: h.x0 + 3, y: h.y1 - 2 }, of: h.id, pond: 0, field: 0, dump: { x: h.x1 + 40, y: h.y1 }, n: 1, t0: g.tick };
  p.task = job; p.pail = [{ m: w.MAT.WATER, sh: 0, q: 0 }];
  for (var t = 0; t < 400; t += 20) { g.tick += 20; p.swimming = 1; w.tStep(g); }
  check(p.task !== job && !w.tNo(g, h.x0 + 3, true) && w.tNo(g, h.x1 + 40, true), "a swim on the way to the water blamed the floor, not where it was going");
  p.swimming = 0; p.pail = null;
});

test("water poured out of a house goes nowhere near anybody's site, and a pond too far off is not where a puddle goes", function () {
  /* (every house in a few villages: wherever tOutside would pour its floor out, it is clear of everybody's site) */
  [1, 2, 3, 4].forEach(function (seed) {
    var w = tidyVillage(seed), g = w.g;
    sites(g, "house").forEach(function (h) {
      var o = w.tOutside(g, h);
      if (!o) return;
      var near = g.sites.filter(function (s) { return s !== h && o.x >= s.x0 - 1 && o.x <= s.x1 + 1 && o.y + 1 >= s.y0 - 1 && o.y + 1 <= s.y1 + 1; })[0];
      check(!near, "seed " + seed + ": the floor of " + w.bLabel(h) + " would be poured out into " + (near && w.bLabel(near)));
      for (var y = o.y - 2; y <= o.y + 2; y++) for (var x = o.x - 2; x <= o.x + 2; x++) check(!w.HOT[w.pCell(g, x, y)], "poured out onto something hot");
    });
  });
  /* a thirsty pond at the far end of the valley: the puddle goes out of the door instead */
  var w = tidyVillage(1), g = w.g, hs = sites(g, "house"), far = hs.slice().sort(function (a, b) { return Math.abs(b.cx - hs[0].cx) - Math.abs(a.cx - hs[0].cx); })[0];
  var pd = pondBy(w, far, false);
  check(pd && Math.abs(pd.cx - hs[0].cx) > w.TD_CARRY + 40, "(the test wants a pond a long way off)");
  check(w.iPondThirst(g, pd), "(the test wants the pond thirsty)");
  hutPuddle(w, 7);
  var d = w.tBailDest(g, w.tHousePuddle(g, hs[0]), hs[0]);
  check(d && !d.pond, "a puddle was sent " + Math.round(Math.abs(pd.cx - hs[0].cx)) + " columns to a pond");
});

test("a flood on a hut floor is bailed out in a few minutes, not a quarter of an hour", function () {
  var w = tidyVillage(1), g = w.g, h = hutPuddle(w, 1), k, n0;
  /* (the whole floor, a few cells deep) */
  var top = h.iy0, fl = w.tFloor(g, h);
  for (var y = fl - 1; y >= fl - 4 && y >= top; y--) for (var x = h.x0 + 1; x <= h.x1 - 1; x++) if (w.AIRY[g.m[y * g.gw + x]] && !w.bMarked(g, x, y)) w.sandPlace(g, y * g.gw + x, w.MAT.WATER);
  n0 = (w.tHousePuddle(g, h, true) || []).length;
  check(n0 >= 40, "(the test wants a flood: " + n0 + ")");
  for (k = 0; k < 15000 && (w.tHousePuddle(g, h, true) || []).length > 2; k += 50) sim.step(w, 50);
  var left = (w.tHousePuddle(g, h, true) || []).length;
  check(left <= 2, n0 + " cells of water on the floor, and " + left + " still there after " + k + " ticks");
});

test("a grain on its way past is not litter; a roof nobody can get onto is let be, however well the rest of it went", function () {
  var w = tidyVillage(1), g = w.g, h = sites(g, "house")[0], x = Math.floor(h.cx), y;
  for (y = h.y0 - 12; y < h.y1 && w.AIRY[w.pCell(g, x, y)]; y++);
  var j = (y - 1) * g.gw + x;
  w.sandPlace(g, j, w.MAT.SAND);
  g.stamp[j] = g.tick;
  check(!w.tLitterAt(g, x, y - 1), "a grain that has only just landed on the roof is litter already");
  g.stamp[j] = g.tick - 100;
  check(w.tLitterAt(g, x, y - 1) === h, "a grain lying on the roof a while is not litter");
  /* two give-ups, with a good sweep in between: still let be */
  w.tGaveUp(g, h, "tidy");
  w.tSwept(g, g.peasants[0], { kind: "tidy", site: h.id, n: 3, trips: 0 });
  w.tGaveUp(g, h, "tidy");
  check(h.tidyRest > g.tick, "a roof given up on twice was not let be, because a sweep in between went well");
});

test.clearSkies("a pile of sand tipped out beside a hut is carried off, onto the village's heap, until the ground is level; the lie of the land is let be", function () {
  var w = tidyVillage(3), g = w.g, h = sites(g, "house")[0], X = -1, d, sd, x, G, r, dx, put = 0;
  sim.step(w, 600);   /* (the ground as it was, looked at) */
  check(g.tGround, "nobody looked at the ground");
  check(!g.tLumps.length, "the valley as it was, before anybody tipped anything, has piles in it: " + JSON.stringify(g.tLumps));
  for (d = 6; d < 40 && X < 0; d++) for (sd = 1; sd >= -1 && X < 0; sd -= 2) {
    x = Math.round(sd > 0 ? h.x1 + d : h.x0 - d); G = w.mGround(g, x);
    if (G > 0 && !w.tGroundBusy(g, x - 6, G) && !w.tGroundBusy(g, x, G) && !w.tGroundBusy(g, x + 6, G) && w.tVillage(g, x)) X = x;
  }
  check(X > 0, "(the test wants open ground by the hut)");
  for (r = 0; put < 50 && r < 12; r++) for (dx = -(6 - r); dx <= 6 - r && put < 50; dx++) {
    G = w.mGround(g, X + dx);
    if (G > 1 && w.AIRY[g.m[(G - 1) * g.gw + X + dx]]) { w.sandPlace(g, (G - 1) * g.gw + X + dx, w.MAT.SAND); put++; }
  }
  sim.step(w, 400);
  check(g.tLumps.some(function (L) { return L.x0 <= X && L.x1 >= X; }), "a pile of " + put + " handfuls by the hut is not a pile: " + JSON.stringify(g.tLumps));
  var lev = function () { var n = 0; for (var q = X - 8; q <= X + 8; q++) n += Math.max(0, g.tGround[q] - w.mGround(g, q)); return n; };
  for (var t = 0; t < 20000 && lev() > 2; t += 100) sim.step(w, 100);
  check(lev() <= 2, "the pile is still there: " + lev() + " handfuls over the ground as it was");
  check(g.tidied >= 3, "the ground went level by itself, not by anybody carrying it off");
  var heap = g.tip && w.bSite(g, g.tip.site);
  check(heap && heap.kind === "heap" && w.bLabel(heap) === "the village heap", "the village's heap is not somewhere of its own");
  check(Math.abs(g.tip.x - X) > 12, "the heap is where the pile was");
});

test("a pile in a village with a mine is still a pile: only where the spoil goes is the spoil heap's", function () {
  var w = tidyVillage(1), g = w.g, p = g.peasants.filter(function (q) { return !q.dead; })[0];
  know(g, ["farm", "dig", "bucket", "mine"]);
  for (var k = 0; k < g.peasants.length && !sites(g, "mine").length; k++) w.mPlanMine(g, g.peasants[k]);
  check(sites(g, "mine").length, "(the test wants a mine)");
  var m = sites(g, "mine")[0], col = m.col != null ? m.col : Math.round(m.cx), x, G, busy = 0, looked = 0;
  /* (the ground round about the mine, outside its box, is nobody's yet) */
  for (x = col - 40; x <= col + 40; x++) {
    if (x >= m.x0 - 4 && x <= m.x1 + 4) continue;
    G = w.mGround(g, x);
    if (G < 0 || g.sites.some(function (s) { return x >= s.x0 - 3 && x <= s.x1 + 3 && G >= s.y0 - 8 && G <= s.y1 + 4; })) continue;
    looked++;
    if (w.tGroundBusy(g, x, G)) busy++;
  }
  check(looked > 10 && !busy, busy + " of " + looked + " columns round a mine were let off being tidied, with no spoil on them");
  /* (a spadeful of spoil carried up and tipped: where it went is the spoil heap's) */
  var j = -1;
  for (var q = 0; q < m.plan.length && j < 0; q++) if (g.m[m.plan[q].i] === w.MAT.SAND) j = m.plan[q].i;
  check(j >= 0, "(the test wants sand in the mine's way)");
  var before = {}; for (x = 0; x < g.gw; x++) before[x] = w.mGround(g, x);
  check(w.mSpoil(g, m, j), "(the spoil went nowhere)");
  var landed = -1; for (x = 0; x < g.gw && landed < 0; x++) if (w.mGround(g, x) !== before[x]) landed = x;
  check(landed >= 0 && w.tGroundBusy(g, landed, w.mGround(g, landed)), "the spoil heap at column " + landed + " is a pile to be tidied away");
});

test("a bush grown up in a doorway is cut back, and a bucket for a puddle is not thrown through a bush", function () {
  var w = tidyVillage(1), g = w.g, h = sites(g, "house").filter(function (s) { return !s.hut; })[0] || sites(g, "house")[0];
  var d = w.tDoors(g, h)[0], y, x = d.x + 2 * d.side, put = 0;
  for (y = d.bot - 4; y <= d.bot; y++) if (w.AIRY[w.pCell(g, x, y)]) { w.sandPlace(g, y * g.gw + x, w.MAT.PLANT); put++; }
  check(put >= 3, "(the test wants room for a bush on the step)");
  var p = g.peasants.filter(function (q) { return !q.dead; })[0];
  nearHouse(w, p, h);
  check(w.tGoWeed(g, p) && p.task.weed && p.task.site === h.id, "nobody went to cut back the bush in the doorway");
  for (var t = 0; t < 3000 && p.task && p.task.weed; t++) sim.step(w, 1);
  var left = 0; for (y = d.top - 1; y <= d.bot; y++) for (var a = 0; a <= 3; a++) if (w.tWeedAt(g, h, d.x + a * d.side, y)) left++;
  check(left === 0, left + " cells of bush still in the doorway");
  check(h.weedT > g.tick, "a doorway just cut back is not let be a while");
  /* (a throw over a bush: a fire does not care, a puddle does) */
  var fy = w.tFloor(g, h) - 1, tx = x + 12 * d.side, ty = fy;
  for (var k = 0; k < 60 && w.iClearArc(g, x, fy, { x: tx, y: ty }); k++) {
    var X = x + d.side * (3 + (k % 6)), Y = fy - 9 - ((k / 6) | 0);
    if (w.AIRY[w.pCell(g, X, Y)]) w.sandPlace(g, Y * g.gw + X, w.MAT.PLANT);
  }
  check(!w.iClearArc(g, x, fy, { x: tx, y: ty }, true), "a bucket for a puddle is thrown through a bush");
});

test("a roof somebody is already sweeping sends the next one to the next roof; the heap is not started under a bush; a flood gets two buckets", function () {
  var w = tidyVillage(1), g = w.g, hs = sites(g, "house"), ps = g.peasants.filter(function (q) { return !q.dead; });
  function sand(h) {
    for (var x = h.x0 + 1; x <= h.x1 - 1; x++) { for (var y = h.y0 - 12; y < h.y1 && w.AIRY[w.pCell(g, x, y)]; y++); if (y < h.y1) { w.sandPlace(g, (y - 1) * g.gw + x, w.MAT.SAND); g.stamp[(y - 1) * g.gw + x] = 0; } }
  }
  sand(hs[0]); sand(hs[1]);
  var p = ps[0], q = ps[1];
  nearHouse(w, p, hs[0]);
  q.task = { kind: "tidy", site: hs[0].id, x: hs[0].x0, y: hs[0].y0, t: 0, t0: g.tick, act: 0, n: 0, trips: 0 };
  var t = w.tFindLitter(g, p, w.TD_LOOK);
  check(t && t.site === hs[1].id, "with somebody on the nearest roof, the next one in looked no further: " + JSON.stringify(t));
  q.task = null;
  /* (a bush hanging over a bit of open ground: no place for a heap. the ground found by looking out from 30 east of the
     first house, since what grows where is up to the dice) */
  function open(x) { var gg = x > 8 && x < g.gw - 8 ? w.mGround(g, x) : -1; return gg > 8 && w.tHeapOk(g, x, gg, 0) ? gg : -1; }
  var x0 = -1, G = -1, d, at = Math.floor(hs[0].x1) + 30;
  for (d = 0; d < 60 && G < 0; d++) if ((G = open(x0 = at + d)) < 0) G = open(x0 = at - d);
  check(G > 0, "(the test wants open ground for a heap)");
  w.sandPlace(g, (G - 4) * g.gw + x0, w.MAT.PLANT);
  check(!w.tHeapOk(g, x0, G, 0), "the heap would be started under a bush");
  /* (a flood: two on it, a puddle: one) */
  check(w.tBailCrew({ length: 40 }) === 2 && w.tBailCrew({ length: 8 }) === 1, "a flood and a puddle get the same number of buckets");
});

test("a pool more than a puddle, standing against a hut by its door (run off the roof), is bailed; one out in the open is a pond", function () {
  var w = tidyVillage(1), g = w.g, h = sites(g, "house")[0], d = w.tDoors(g, h)[0], p = g.peasants.filter(function (q) { return !q.dead; })[0];
  var n = 0, x, y, G;
  for (x = d.x + d.side; Math.abs(x - d.x) <= 8 && n < 26; x += d.side) {
    G = w.mGroundNear(g, x, false, h.F - 1);
    for (y = G - 1; y >= G - 3 && n < 26; y--) if (w.AIRY[g.m[y * g.gw + x]]) { w.sandPlace(g, y * g.gw + x, w.MAT.WATER); n++; }
  }
  check(n > w.TD_PUDDLE, "(the test wants a pool bigger than a puddle: " + n + ")");
  nearHouse(w, p, h); g.bailT = 0;
  check(w.tGoBail(g, p) && p.task.src && Math.abs(p.task.src.x - d.x) <= 10, "a pool against the door of the hut was let be as a pond");
});

test("nothing is tipped on top of a buried house, and a swim into a flooded floor counts against it", function () {
  var w = tidyVillage(1), g = w.g, h = sites(g, "house")[0];
  check(!w.tHeapOk(g, Math.floor(h.cx), h.y0 - 8, 2) && !w.tHeapOk(g, Math.floor(h.cx), h.y0 - 8, 5, true), "sand heaped over a buried roof is somewhere to tip more");
  var p = g.peasants.filter(function (q) { return !q.dead; })[0];
  p.task = { kind: "bucket", src: { x: h.x0 + 3, y: h.y1 - 2 }, at: { x: h.x0 + 3, y: h.y1 - 2 }, of: h.id, n: 0, t0: g.tick };
  for (var t = 0; t < 400; t += 20) { g.tick += 20; p.swimming = 1; w.tStep(g); }
  p.swimming = 0;
  check(h.bailFail === 1, "a bailer who swam in the flood and gave up was not counted");
});

test("a pond is not planned on a pile of loose sand somebody tipped out", function () {
  var w = tidyVillage(1), g = w.g, x0, r = null, fy = 0;
  sites(g, "house").forEach(function (h) { for (var d = 3; d < 40 && !r; d++) for (var sd = -1; sd <= 1 && !r; sd += 2) { x0 = sd > 0 ? Math.floor(h.x1) + d : Math.floor(h.x0) - d - w.I_POND_W; fy = Math.floor(h.y1); r = w.iPondPlot(g, x0, fy); } });
  x0++;
  check(r, "(the test wants somewhere for a pond)");
  x0--;
  g.tLumps = [{ x0: x0 + 4, x1: x0 + 8, lev: fy }];
  check(!w.iPondPlot(g, x0, fy), "a pond was planned on a pile");
  g.tLumps = [];
});

test("a door buried over its lintel is shut, and the heap is full by its height over where it was started", function () {
  var w = tidyVillage(1), g = w.g, h = sites(g, "house")[0], d = w.tDoors(g, h)[0], x = d.x + d.side, y;
  for (y = d.top - 6; y <= d.bot; y++) if (w.AIRY[g.m[y * g.gw + x]]) w.sandSet(g, y * g.gw + x, w.MAT.SAND);
  check(w.tBlocked(g, d), "a door with sand heaped up over its lintel reads as open");
  var X = Math.floor(h.x1) + 40, G = w.mGround(g, X);
  g.tip = { x: X, y: G, site: 0, n: 3 };
  for (y = G - 1; y >= G - w.TD_HEAP_HIGH - 1; y--) w.sandSet(g, y * g.gw + X, w.MAT.SAND);
  for (y = G - 1; y >= G - w.TD_HEAP_HIGH - 1; y--) { w.sandSet(g, y * g.gw + X - 6, w.MAT.SAND); w.sandSet(g, y * g.gw + X + 6, w.MAT.SAND); }
  check(w.tTipFull(g), "a heap as high again as a heap goes over its own ground is not full, because the sand beside it went up too");
  g.tip = null;
});

test("the village's looks over the whole valley, a row at a time, find the ground and the wet columns a look down each column finds", function () {
  [[3, 1088], [7, 1088], [1, 272]].forEach(function (sw) {
    var w = sim.load(sw[0], { gw: sw[1] }), g = w.g, M = w.MAT, gw = g.gw, gh = g.gh, x, y, bad = [];
    sim.step(w, 300);
    know(g, ["dig", "bucket", "farm"]);
    sites(g, "house").forEach(function (s) { sim.build(w, s); });
    if (!g.bmark || g.bmark.length !== g.m.length) g.bmark = new Uint8Array(g.m.length);
    /* (and the odd ones: water in the top row (not looked at) and in the bottom one, a lone drop in the sky, a bush, a
       tree, smoke, a marked cell, water and oil as the first thing down, a column of air all the way down, and the
       first and last columns) */
    function put(x, y, c) { if (x >= 0 && x < gw && y >= 0 && y < gh) g.m[y * gw + x] = c; }
    var X = [1, 5, 6, 9, 13, 17, 21, 22, 30, 31, 40, gw - 1, 0, gw - 2, Math.floor(gw / 2) + 3];
    put(X[0], 0, M.WATER); put(X[1], gh - 1, M.WATER); put(X[2], 20, M.WATER); put(X[2] + 1, 20, M.WATER);
    put(X[3], 30, M.PLANT); put(X[3], 31, M.FLOWER); put(X[4], 25, M.WOOD); put(X[5], 10, M.SMOKE); put(X[5], 11, M.STEAM);
    put(X[6], 40, M.SAND); g.bmark[40 * gw + X[6]] = 1; put(X[7], 35, M.WATER); put(X[8], 35, M.OIL);
    for (y = 0; y < gh; y++) put(X[9], y, M.EMPTY);
    put(X[10], 0, M.STONE); put(X[11], 50, M.GLASS); put(X[12], 60, M.WATER); put(X[13], 1, M.WATER); put(X[14], 70, M.SAND);
    function compare(what) {
      var out = new Int16Array(gw), wet = w.tWetCols(g);
      w.mGroundAll(g, out);
      for (x = 0; x < gw; x++) {
        var G = w.mGround(g, x), hw = 0;
        if (out[x] !== G) bad.push(what + " column " + x + ": ground " + out[x] + ", looked down " + G);
        for (y = 1; y < gh; y++) if (g.m[y * gw + x] === M.WATER) hw = 1;
        if (wet && wet[x] !== hw) bad.push(what + " column " + x + ": wet " + wet[x] + ", looked down " + hw);
      }
    }
    compare(sw + "");
    /* (with a field that can be dug up as ground, cell by cell, as ever) */
    w.eval("M_FARMOK = true");
    try { compare(sw + " fields"); } finally { w.eval("M_FARMOK = false"); }
    /* (and a new grid: NEW) */
    w.gameNew(g);
    g = w.g;
    if (g.gw === gw) { gh = g.gh; compare(sw + " new"); }
    check(!bad.length, bad.slice(0, 6).join("; "));
  });
});

/* a save from the browser (tick 826645): the baths' wall, a stone pillar a cell wide, jumped onto by every route east,
   carried them over it and down the far side, and they turned back for it, and jumped back over, until the errand was
   given up. the village starved with ripe wheat beyond it */
test("a jump onto a pillar a cell wide that carries them over it: on along the route from where they come down, or a route from there, not back over it", function () {
  var w = sim.load(1), g = w.g, M = w.MAT, p = g.peasants[0], x, y;
  w.sandClear(g); g.peasants = [p]; g.ducks = []; g.wAny = true;
  for (x = 1; x < g.gw - 1; x++) w.sandPlace(g, 150 * g.gw + x, M.STONE);
  for (y = 142; y < 150; y++) w.sandPlace(g, y * g.gw + 100, M.STONE);   /* (the pillar: its top to stand on at 141) */
  var goal = function (X, Y) { return X >= 118 && Y === 149; }, path = [], q;
  for (q = 95; q <= 99; q++) path.push({ x: q, y: 149, m: w.NAV_WALK });
  path.push({ x: 100, y: 141, m: w.NAV_JUMP }, { x: 101, y: 149, m: w.NAV_DROP });
  for (q = 102; q <= 118; q++) path.push({ x: q, y: 149, m: w.NAV_WALK });
  /* come down on the route, past the pillar: on from there */
  Object.assign(p, { landT: g.tick - 5, overJ: { x: 100, y: 141, t: g.tick - 300, key: "east" }, x: 104.5, y: 149, vx: 0, vy: 0, jumping: false, climb: null, rope: null, swimming: 0, fire: 0, dir: -1, task: null });
  p.nav = { key: "east", path: path, i: 5, t: g.tick - 10, off: 0 };
  w.pathGo(g, p, "east", 118, 149, goal);
  check(p.nav.path === path && path[p.nav.i].x > 104 && p.dir === 1, "came down past the pillar, on the route, and went back for it: i " + p.nav.i + ", dir " + p.dir);
  /* come down off it, somewhere the route does not go (the route went on over the top of something): a route from there */
  var high = path.slice(0, 7).concat(path.slice(7).map(function (s) { return { x: s.x, y: 130, m: s.m }; }));
  Object.assign(p, { x: 104.5, y: 149, dir: -1, landT: g.tick - 5, overJ: { x: 100, y: 141, t: g.tick - 300, key: "east" } });
  p.nav = { key: "east", path: high, i: 5, t: g.tick - 10, off: 0 };
  w.pathGo(g, p, "east", 118, 149, goal);
  check(p.nav.path !== high && p.nav.t === g.tick && p.dir === 1, "came down off the route past the pillar, and went back for it: dir " + p.dir + ", " + (p.nav.path === high ? "the old route" : "a new one"));
  /* (and a jump that fell short, back where it started: the jump again, not a route from there) */
  Object.assign(p, { x: 98.5, y: 149, dir: 1 });
  p.nav = { key: "east", path: path, i: 5, t: g.tick - 10, off: 0 };
  w.pathGo(g, p, "east", 118, 149, goal);
  check(p.nav.path === path && p.nav.i === 5, "a jump that fell short is not the route given up: i " + p.nav.i);
  /* (and the first time over it, going back for it is how it goes: only the second time running is it a loop) */
  Object.assign(p, { x: 104.5, y: 149, dir: -1, landT: g.tick - 5, overJ: null });
  p.nav = { key: "east", path: path, i: 5, t: g.tick - 10, off: 0 };
  w.pathGo(g, p, "east", 118, 149, goal);
  check(p.nav.path === path && p.nav.i === 5 && p.overJ && p.overJ.x === 100, "the first time over the pillar, the route was not let be: i " + p.nav.i);
  g.tick++;
  w.pathGo(g, p, "east", 118, 149, goal);
  check(p.nav.i === 5, "a second tick after the same landing was counted as a second jump");
  p.landT = g.tick - 1;
  p.nav.key = "new errand";
  w.pathGo(g, p, "new errand", 118, 149, goal);
  check(p.nav.i > 5, "the first landing exactly on a later waypoint did not continue from it");
  g.tick += 20;
  p.landT = g.tick - 5;
  p.nav.i = 5; p.nav.key = "another errand";
  w.pathGo(g, p, "another errand", 118, 149, goal);
  check(p.nav.i === 5, "a jump on another errand was counted toward a repeat");
});

/* the same save: a bush at the bottom of a flooded shaft, under a girder cap, that no way goes to. the hungriest, a walk
   across the valley off, went back for it every time they had stopped avoiding it, a couple of thousand ticks on */
test("a bush they could not get to is not gone back for, a good while, in a village with great works going on", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0];
  g.wAny = true;
  p.task = { kind: "eat", x: 200, y: 140, t: 0, act: 0, n: 0, want: true };
  w.pGiveUp(g, p, 200);
  check(!p.task && w.pNoField(g, p, 200, 140) && w.pNoField(g, p, 203, 120), "a bush they gave up on is gone back for at once");
  check(!w.pNoField(g, p, 230, 140), "everything round about is let be, not just that bush");
  g.tick += 6001;
  check(!w.pNoField(g, p, 200, 140), "a bush given up on is never looked at again");
  /* (a plain village, as it always was: avoided a while, as pAvoid has it, and no more) */
  var w2 = sim.load(1), g2 = w2.g, p2 = g2.peasants[0];
  g2.wAny = false; p2.task = { kind: "eat", x: 200, y: 140, t: 0, act: 0, n: 0, want: true };
  w2.pGiveUp(g2, p2, 200);
  check(!p2.noFood && !w2.pNoField(g2, p2, 200, 140), "a plain village remembers bushes it gave up on");
});

/* the same save: a platform's timbers burned, and their ash heaped up on its footings and the field under it, a cell or two
   at a time, each taken as the ground going up. it buried the field and shut the way under the platform's deck */
test("ash heaped up deep where it lies on somebody's site is a pile, in a village with great works going on; sand there is the site's", function () {
  var w = tidyVillage(3), g = w.g, M = w.MAT, h = sites(g, "house")[0];
  sim.step(w, 600);
  var x = Math.round(h.x1 + 3), G = w.mGround(g, x), y, q, Gq = {};
  check(G > 10 && w.tGroundBusy(g, x, G) && w.tVillage(g, x), "(the test wants ground by the hut, the hut's)");
  function heap(c) { for (q = x; q <= x + 2; q++) { Gq[q] = Gq[q] || w.mGround(g, q); for (y = Gq[q] - 1; y >= Gq[q] - 5; y--) w.sandPlace(g, y * g.gw + q, c); } }
  heap(M.SAND);
  check(w.tGroundBusy(g, x, G - 5, 5), "sand heaped by a hut is taken for a pile: the hut's ground goes up and down as it is built");
  heap(M.ASH);
  g.wAny = false;
  check(w.tGroundBusy(g, x, G - 5, 5), "ash heaped by a hut in a plain village is taken for a pile");
  g.wAny = true;
  check(!w.tGroundBusy(g, x, G - 5, 5), "ash heaped by a hut, five deep, is taken for the hut's ground");
  check(w.tGroundBusy(g, x, G - 2, 2), "a cell or two of ash by a hut is taken for a pile");
  /* (the ground under it is the ground, whatever the village made of it as the ash came down a cell or two at a time) */
  for (q = x; q <= x + 2; q++) g.tGround[q] = Gq[q] - 5;
  w.tGroundKeep(g);
  check(g.tGround[x] >= G && g.tLumps.some(function (L) { return L.x0 <= x && L.x1 >= x; }),
    "the ash, five deep, is the ground as it was, not a pile: ground " + g.tGround[x] + ", the ash on " + G + ", piles " + JSON.stringify(g.tLumps));
  /* (and a cell of it, on top, to be shovelled off, with nobody's plan in it) */
  var L = g.tLumps.filter(function (L) { return L.x0 <= x && L.x1 >= x; })[0], top = w.mGround(g, x);
  g.stamp[top * g.gw + x] = 0;
  check(w.tLumpCell(g, L, x, top), "the top of the ash by the hut is not to be shovelled off");
  /* (and the village's heap, or a mine's, keeps its ash) */
  check(w.tAshKeeps({ kind: "heap" }) && w.tAshKeeps({ kind: "tunnel" }) && !w.tAshKeeps(h), "the heap's ash is taken for a pile, or the hut's is kept");
});

/* the same save: the woods never grew back. the valley had grown over with bushes twenty high, and a sapling wants the
   open, so the forester found nowhere to plant: the graves, the platforms and the houses waited on wood until given up */
test("a forester in a village with great works going on cuts back the bushes to plant a tree; a plain village's does not", function () {
  var w = sim.load(1), g = w.g, M = w.MAT, p = g.peasants[0], x, y;
  w.sandClear(g); g.peasants = [p]; g.ducks = []; g.sites = [];
  for (x = 1; x < g.gw - 1; x++) { w.sandPlace(g, 150 * g.gw + x, M.STONE); w.sandPlace(g, 149 * g.gw + x, M.SAND); }
  for (x = 60; x < 180; x++) for (y = 130; y < 149; y++) w.sandPlace(g, y * g.gw + x, M.PLANT);   /* (bushes, nineteen high) */
  Object.assign(p, { x: 120.5, y: 148, vx: 0, vy: 0, task: null, climb: null, rope: null, swimming: 0 });   /* (in among them: they walk through bushes) */
  g.wAny = false;
  check(!w.bPlantSpot(g, p, 40, true), "a plain village's forester planted in among the bushes");
  g.wAny = true;
  var t = w.bPlantSpot(g, p, 40, true);
  check(t && t.y === 148 && g.m[149 * g.gw + t.x] === M.SAND, "nowhere to plant in among the bushes: " + JSON.stringify(t));
  /* (planted: the bushes over it, and two either side, cut back first) */
  var k = { kind: "plant", x: t.x, y: t.y, t: 0, act: 49, loose: true };
  Object.assign(p, { x: t.x - 1.5, y: t.y, task: k });
  w.bTaskPlant(g, p, k);
  check(g.m[t.y * g.gw + t.x] === M.SAPLING, "no sapling went in");
  var left = 0;
  for (x = t.x - 2; x <= t.x + 2; x++) for (y = t.y - 20; y < t.y; y++) if (g.m[y * g.gw + x] === M.PLANT) left++;
  check(left === 0, left + " cells of bush left over the sapling");
});

/* flat ground for the wood tests: sand on stone, nobody but the first peasant, no sites */
function woodFlat(seed) {
  var w = sim.load(seed || 1), g = w.g, M = w.MAT, x;
  w.sandClear(g); g.ducks = []; g.sites = [];
  for (x = 1; x < g.gw - 1; x++) { w.sandPlace(g, 150 * g.gw + x, M.STONE); w.sandPlace(g, 149 * g.gw + x, M.SAND); }
  return { w: w, g: g, M: M };
}
/* a trunk h high standing on the sand at column x, with a leaf on top: its top row */
function woodTrunk(F, x, h) {
  for (var y = 148; y > 148 - h; y--) F.w.sandPlace(F.g, y * F.g.gw + x, F.M.WOOD);
  F.w.sandPlace(F.g, (148 - h) * F.g.gw + x, F.M.PLANT);
  return 149 - h;
}
test("a tree grown in a village with great works going on comes up two trunks thick where there is room beside it, through its own leaves; a stump stays as it is", function () {
  var F = woodFlat(), w = F.w, g = F.g, M = F.M, y;
  function col(x, y0) { var n = 0; for (var yy = y0; yy <= 148; yy++) if (g.m[yy * g.gw + x] === M.WOOD) n++; return n; }
  /* (room either side: the right first. a leaf of its crown in the way is grown through) */
  var t1 = woodTrunk(F, 100, 6);
  w.sandPlace(g, (t1 + 1) * g.gw + 101, M.PLANT);
  w.bThicken(g, 100, t1);
  check(col(101, t1) === 6 && col(99, t1) === 0, "a six high trunk thickened to " + col(101, t1) + " on the right, " + col(99, t1) + " on the left");
  /* (a stone against it on the right: the left, then) */
  var t2 = woodTrunk(F, 140, 6);
  w.sandPlace(g, (t2 + 3) * g.gw + 141, M.STONE);
  w.bThicken(g, 140, t2);
  check(col(139, t2) === 6 && g.m[(t2 + 3) * g.gw + 141] === M.STONE, "a trunk with a stone on its right thickened to " + col(139, t2) + " on its left");
  /* (three high: a stump, not a tree) */
  var t3 = woodTrunk(F, 180, 3);
  w.bThicken(g, 180, t3);
  check(col(179, t3) === 0 && col(181, t3) === 0, "a stump three high was thickened");
});
test("short of wood for its sites, with nobody holding any, a village with great works going on sends one to cut it, however far off it grows; none when there is wood enough, and never more than one in six", function () {
  var F = woodFlat(), w = F.w, g = F.g, M = F.M, p = g.peasants[0];
  g.wAny = true;
  g.peasants.forEach(function (q, k) { Object.assign(q, { x: 30.5 + k, y: 148, vx: 0, vy: 0, task: null, climb: null, rope: null, logs: 0, boards: 0, chopCD: 0, hunger: 0 }); });
  woodTrunk(F, 240, 8);   /* (over 200 columns off: further than anybody looks for a log on the way) */
  /* (enough wood in somebody's pocket: no need) */
  var s = w.bNew(g, "house", p, [w.bE(g, 60, 140, M.PLANK, 0), w.bE(g, 61, 140, M.PLANK, 0), w.bE(g, 62, 140, M.PLANK, 0)], [58, 136, 64, 148], {});
  g.peasants[1].logs = 6;
  check(w.pWoodShort(g) <= 0 && !w.pGoCut(g, p), "sent to cut wood with " + g.peasants[1].logs + " logs in a pocket and " + w.bNeed(g, s, "wood") + " wanted");
  g.peasants[1].logs = 0; g.tick += 400;   /* (the shortage is looked at again every 200 ticks) */
  check(w.pWoodShort(g) > 0, "no shortage seen, with nobody holding wood and the site wanting " + w.bNeed(g, s, "wood"));
  check(w.pGoCut(g, p) && p.task && p.task.kind === "chop" && p.task.want && p.task.x === 240, "nobody sent to the tree 200 columns off: " + JSON.stringify(p.task));
  /* (eight of them: one at a time) */
  var q = g.peasants[2];
  check(!w.pGoCut(g, q), "a second sent to cut with only " + g.peasants.length + " in the village");
});
test("brush: what is left hanging of a felled tree, held up by nothing, is cleared away, its wood pocketed; a rooted bush, a standing trunk and a sapling's young trunk are let be", function () {
  var F = woodFlat(), w = F.w, g = F.g, M = F.M, p = g.peasants[0], x, y, k;
  g.wAny = true; g.peasants = [p];
  /* (a crown left in the air over a stone shelf's end, and its two logs: held up by nothing) */
  for (x = 70; x <= 74; x++) w.sandPlace(g, 140 * g.gw + x, M.STONE);
  var hang = [];
  for (x = 76; x <= 80; x++) for (y = 136; y <= 138; y++) { w.sandPlace(g, y * g.gw + x, M.PLANT); hang.push(y * g.gw + x); }
  w.sandPlace(g, 139 * g.gw + 78, M.WOOD); w.sandPlace(g, 140 * g.gw + 78, M.WOOD); hang.push(139 * g.gw + 78, 140 * g.gw + 78);
  /* (a bush on the ground, a tree, and a sapling two high) */
  var keep = [];
  for (x = 90; x <= 92; x++) for (y = 146; y <= 148; y++) { w.sandPlace(g, y * g.gw + x, M.PLANT); keep.push(y * g.gw + x); }
  woodTrunk(F, 100, 6); for (y = 143; y <= 148; y++) keep.push(y * g.gw + 100);
  w.sandPlace(g, 148 * g.gw + 110, M.WOOD); w.sandPlace(g, 147 * g.gw + 110, M.WOOD); w.sandPlace(g, 146 * g.gw + 110, M.SAPLING); keep.push(148 * g.gw + 110, 147 * g.gw + 110);
  var H = w.tHanging(g);
  check(hang.every(function (i) { return H[i] === 1; }), "the crown in the air not taken for brush");
  check(keep.every(function (i) { return H[i] === 0; }), "a bush, a tree or a sapling taken for brush");
  Object.assign(p, { x: 84.5, y: 148, vx: 0, vy: 0, task: null, climb: null, rope: null, logs: 0, hunger: 0, brushT: 0 });
  check(w.tGoBrush(g, p, 80) && p.task && p.task.kind === "brush", "nobody went to clear the brush: " + JSON.stringify(p.task));
  for (k = 0; k < 3000 && p.task && p.task.kind === "brush"; k++) { p.hunger = 0; sim.step(w, 1); }
  var left = hang.filter(function (i) { return g.m[i] !== M.EMPTY; }).length;
  check(left === 0, left + " cells of the hanging crown left, " + p.name + " at " + p.x.toFixed(1) + "," + p.y.toFixed(1) + " " + JSON.stringify(p.task));
  check(p.logs >= 2, "the logs of it not pocketed: " + p.logs);
  var gone = keep.filter(function (i) { return g.m[i] !== M.PLANT && g.m[i] !== M.WOOD; }).length;
  check(gone === 0, gone + " cells of the bush, the tree or the sapling cleared");
});
test("scalded where they stand with nothing to do, in a village with great works going on: off the cooler way; and a drop into air no hotter than where they are is no reason to stay", function () {
  var F = woodFlat(), w = F.w, g = F.g, M = F.M, p = g.peasants[0], x, y;
  g.peasants = [p];
  /* (hot air over them, and hotter to the west) */
  for (x = 85; x <= 101; x++) for (y = 136; y <= 148; y++) g.T[y * g.gw + x] = x <= 99 ? 140 : 95;
  Object.assign(p, { x: 100.5, y: 148, vx: 0, vy: 0, dir: -1, state: "walk", task: null, climb: null, rope: null, panic: 0, fire: 0, hunger: 0 });
  g.wAny = false; w.pHeat(g, p, 100, 148);
  check(p.dir === -1, "a plain village's scalded villager turned about");
  g.wAny = true; p.panic = 0; w.pHeat(g, p, 100, 148);
  check(p.panic > 0 && p.dir === 1, "scalded, and not off the cooler way: dir " + p.dir + ", panic " + p.panic);
  /* (where they land as hot as where they stand: no worse) */
  check(w.pLandBad(g, p, 99, 147), "landing in air hotter than where they are is not bad");
  for (y = 136; y <= 149; y++) g.T[y * g.gw + 99] = 95;
  check(!w.pLandBad(g, p, 99, 147), "landing in air no hotter than where they stand is bad");
  g.wAny = false;
  check(w.pLandBad(g, p, 99, 147), "a plain village lands in hot air");
});

/* the same save: a field under a burned deck, ten rows of ash over its furrows. it was being mended, and fields are never
   given up for nobody getting to them: a builder walked to it, and back, and to it, for good */
function field(w) {
  var g = w.g, x = 300, y = w.mGround(g, x);
  return w.bNew(g, "farm", g.peasants[0], [w.bE(g, x, y, w.MAT.SOIL, 0)], [x, y, x + 1, y], {});
}
test("a field being mended that nobody can get to, two dozen times running, is let go and sown somewhere else, in a village with great works going on", function () {
  [false, true].forEach(function (wAny) {
    var w = sim.load(1), g = w.g, p = g.peasants[0], s = field(w);
    g.wAny = wAny; s.repair = true; s.unreached = 24; g.resow = 0;
    p.task = { kind: "build", site: s.id, t: 0, act: 0, idle: 0, wait: 0 };
    w.bFail(g, p, s, 600, "walk");
    var gone = g.sites.indexOf(s) < 0;
    check(gone === wAny && !!g.resow === wAny, (wAny ? "a buried field was kept, " : "a plain village gave up a field, ") + "unreached " + s.unreached);
  });
  /* (one somebody got to, in between, is no field nobody can get to) */
  var w2 = sim.load(1), g2 = w2.g, s2 = field(w2);
  g2.wAny = true; s2.repair = true; s2.unreached = 3;
  w2.bFail(g2, g2.peasants[0], s2, 600, "walk");
  check(g2.sites.indexOf(s2) >= 0, "a field was given up the fourth time nobody got to it");
});

/* the same save: the foundry and the duck palace took every log there was, nearer to everybody with any; a homeless
   peasant's house and the crosses waited untouched until they were given up */
test("a homeless peasant's house, or a cross, waiting a good while for wood, has it brought before nearer work, in a village with great works going on", function () {
  var w = sim.load(1), g = w.g, p = g.peasants[0];
  p.home = 0; g.wAny = true;
  var s = { kind: "house", repair: false, last: g.tick - 9000, owner: p.id };
  check(w.bHouseWaits(g, s), "a homeless peasant's house, untouched nine thousand ticks, is not brought wood first");
  s.last = g.tick - 100;
  check(!w.bHouseWaits(g, s), "a house just started is brought wood first");
  s.last = g.tick - 9000;
  check(w.bHouseWaits(g, { kind: "grave", repair: false, last: g.tick - 9000 }), "a cross waiting for wood is not brought it first");
  check(!w.bHouseWaits(g, { kind: "deck", repair: false, last: g.tick - 9000 }), "anything at all waiting is brought wood first");
  g.wAny = false;
  check(!w.bHouseWaits(g, s), "a plain village brings wood to a waiting house first");
});

/* the same save: an alley between two houses, the back door of one facing the front of the next, filled ten deep with
   the fire's ash. the house's other door was open, so only somebody living there dug at it: and the man who lived there
   had starved. it was the only way through the village, west */
test("a back door drifted shut, the front open, is dug out by anybody, in a village with great works going on", function () {
  var w = tidyVillage(1), g = w.g, h = sites(g, "house")[0], p = g.peasants.filter(function (q) { return !q.dead; })[0], x, y;
  var ds = w.tDoors(g, h), e = ds.filter(function (q) { return q.side > 0; })[0], o = ds.filter(function (q) { return q.side < 0; })[0];
  [e, o].forEach(function (d) { for (y = d.top - 4; y < d.top; y++) w.sandSet(g, y * g.gw + d.x, w.MAT.PLANK); });   /* (plank lintels) */
  for (x = o.x - 3; x <= o.x - 1; x++) for (y = o.top - 4; y <= o.bot; y++) if (!w.bMarked(g, x, y)) w.sandSet(g, y * g.gw + x, w.MAT.EMPTY);
  for (x = e.x + 1; x <= e.x + 3; x++) for (y = e.top - 2; y <= e.bot; y++) if (w.AIRY[g.m[y * g.gw + x]]) w.sandPlace(g, y * g.gw + x, w.MAT.ASH);
  check(w.tBlocked(g, e) && !w.tShut(g, h), "(the test wants the east door shut, the west open)");
  p.home = 0;
  g.wAny = false;
  check(!w.tFindLitter(g, p, 300, h) || !w.tFindLitter(g, p, 300, h).drift, "a plain village dug out a back door with the front open");
  g.wAny = true;
  var t = w.tFindLitter(g, p, 300, h);
  check(t && t.drift, "the back door, drifted shut, was not dug out by somebody who does not live there");
});

/* the same save: the crosses waited on wood that the great works took, the one peasant with a log in their pocket the
   far end of the valley, and were given up untouched. there was stone in every pocket */
test("a cross waited on a good while, and not a log within a walk of it, goes up in stone, in a village with great works going on; a plain village's waits on wood", function () {
  function cross(wAny, woodNear) {
    var w = sim.load(1), g = w.g, M = w.MAT, p = g.peasants[0], x = 200, G = w.mGround(g, x);
    g.know.masonry = "TEST"; g.wAny = wAny;
    g.peasants.forEach(function (q) { q.logs = 0; q.boards = 0; q.stone = 0; q.x = 600.5; });
    p.stone = 10;
    if (woodNear) { g.peasants[1].logs = 2; g.peasants[1].x = x + 50.5; }
    var s = w.bNew(g, "grave", p, [w.bE(g, x, G - 1, M.WOOD, 10), w.bE(g, x, G - 2, M.WOOD, 11), w.bE(g, x, G - 3, M.WOOD, 12)], [x - 1, G - 4, x + 1, G - 1], { of: "TEST" });
    s.last = g.tick - 9000;
    w.bStoneCross(g, s);
    return { w: w, s: s, stone: s.plan.every(function (e) { return e.v === M.BRICK; }) };
  }
  var a = cross(true, false);
  check(a.stone && a.s.last === a.w.g.tick, "the cross, with no wood to be had, did not go up in stone");
  check(!cross(false, false).stone, "a plain village's cross went up in stone");
  check(!cross(true, true).stone, "a cross went up in stone with somebody with a log in their pocket close by");
  /* (and a cross in stone weathers away, stone and all) */
  var g = a.w.g;
  a.s.plan.forEach(function (e) { a.w.sandSet(g, e.i, a.w.MAT.BRICK); });
  a.w.iWeather(g, a.s, false);
  check(a.s.plan.every(function (e) { return g.m[e.i] !== a.w.MAT.BRICK; }), "a cross in stone stood on after it weathered away");
});

/* the same save: a deck's timbers burned, and their ash came down under its floor, a slope of it over the field there,
   ten deep and more. the ground was under the boards, out of the sky's sight, and the village never saw it */
test.clearSkies("ash lying deep under a deck is shovelled off, in a village with great works going on; a plain village's is let be", function () {
  function under(wAny) {
    var w = sim.load(1), g = w.g, M = w.MAT, p = g.peasants[0], x, y, n0 = 0, n = 0;
    w.sandClear(g); g.peasants = [p]; g.ducks = []; g.sites = [];
    for (x = 1; x < g.gw - 1; x++) for (y = 150; y < g.gh; y++) w.sandPlace(g, y * g.gw + x, M.STONE);
    for (x = 100; x <= 130; x++) w.sandPlace(g, 120 * g.gw + x, M.BRICK);   /* (the deck's floor, row 120) */
    for (x = 106; x <= 124; x++) for (y = 144; y < 150; y++) w.sandPlace(g, y * g.gw + x, M.ASH);   /* (and six deep of ash under it) */
    var d = w.bNew(g, "deck", p, [], [100, 120, 130, 149], { P: 120, xa: 100, xb: 130 });
    d.done = true;
    if (wAny) g.know.storey = "TEST";   /* (a village with great works going on: wonders.ts wStep) */
    Object.assign(p, { x: 80.5, y: 149, vx: 0, vy: 0, task: null, home: 0, hunger: 0 });
    sim.step(w, 120);
    for (x = 100; x <= 130; x++) for (y = 121; y < 150; y++) if (g.m[y * g.gw + x] === M.ASH) n0++;
    w.tGroundKeep(g); w.tGroundKeep(g);
    var t = w.tFindLump(g, p);
    for (var k = 0; k < 3000; k++) {
      p.hunger = 0; p.tired = 0; p.cold = 0;
      if (!p.task || p.task.kind !== "tidy") { g.tidyT = 0; w.tGoTidy(g, p); }
      sim.step(w, 1);
    }
    for (x = 100; x <= 130; x++) for (y = 121; y < 150; y++) if (g.m[y * g.gw + x] === M.ASH) n++;
    return { found: !!(t && t.lump && t.lump.under === 121), before: n0, after: n };
  }
  var a = under(true), b = under(false);
  check(a.found, "the ash under the deck was not taken for a pile: " + JSON.stringify(a));
  check(a.after <= a.before - 20, "the ash under the deck was not shovelled off: " + JSON.stringify(a));
  check(!b.found && b.after === b.before, "a plain village shovelled the ash out from under a deck: " + JSON.stringify(b));
});

/* a player's village: bushes grew up the side of a lighthouse, across the door that the way through the valley went in
   at. the village had litter for ever, and the weeding never came round */
test("a bush grown up across the door of a lighthouse (or anything not a house) is cut back before the litter, in a village with great works going on", function () {
  function weed(wAny) {
    var w = sim.load(1), g = w.g, M = w.MAT, p = g.peasants[0], x = 180, G = w.mGround(g, x), y;
    for (y = G - 12; y < G; y++) for (var xx = x - 4; xx <= x + 8; xx++) w.sandSet(g, y * g.gw + xx, M.EMPTY);
    var plan = [];
    for (y = G - 4; y < G; y++) plan.push(w.bE(g, x, y, M.DOOR, 0));
    var s = w.bNew(g, "tower", p, plan, [x - 3, G - 10, x, G - 1], {});
    plan.forEach(function (e) { w.sandSet(g, e.i, M.DOOR); });
    s.done = true;
    for (y = G - 4; y < G; y++) for (xx = x + 1; xx <= x + 2; xx++) w.sandSet(g, y * g.gw + xx, M.PLANT);   /* (the bush, across the door) */
    g.wAny = wAny; g.tidyT = 0; p.task = null; p.x = x + 10.5; p.y = G - 1;
    w.tGoTidy(g, p);
    return !!(p.task && p.task.weed && p.task.site === s.id);
  }
  check(weed(true), "the bush across the lighthouse's door was not cut back");
  check(!weed(false), "a plain village cut back the bush across something not a house first");
});

/* the great works: the framework (wonders.ts), the ones in stone (monuments.ts), and the ones for enjoying (pleasures.ts) */
require("./wonders.js")(test, check, sim);
require("./monuments.js")(test, check, sim);
require("./pleasures.js")(test, check, sim);
require("./heavens.js")(test, check, sim);
/* a crowded valley: storeys on the houses (storeys.ts) */
require("./storeys.js")(test, check, sim);
/* and when the roofs will take no more: platforms on trestle legs (platforms.ts) */
require("./platforms.js")(test, check, sim);
require("./raised-buildings.js")(test, check, sim);
require("./lofts.js")(test, check, sim);
require("./skyward.js")(test, check, sim);
/* turf: sand held together by roots (world.ts turfStep, docs/hill-plan.md section 2) */
require("./turf.js")(test, check, sim);
require("./plants.js")(test, check);
require("./blossoms.js")(test, check);
require("./meadow.js")(test, check);
require("./gardens.js")(test, check, sim);
/* getting through the winter: laying in, huddling, a bite brought, a drowned furrow sown (hardy.ts) */
require("./hardy.js")(test, check, sim);
/* the hill: the heap at the mine head, and a stepped green hill built out of it (hill.ts, docs/hill-plan.md phase 2) */
require("./geom.js")(test, check, sim);
require("./hill.js")(test, check, sim);
/* the valley, four screens wide, and the view along it (docs/wide-valley-spec.md) */
require("./valley.js")(test, check, sim);
/* the picker's MORE row, and its flyout */
require("./picker.js")(test, check, sim);
require("./blueprints.js")(test, check);
/* and the hand, under MORE: a lump of the valley lifted, carried and put down (hand.ts) */
require("./hand.js")(test, check, sim);
require("./cursor.js")(test, check, sim);
require("./derby.js")(test, check);
require("./traders.js")(test, check, sim);
require("./pastimes.js")(test, check, sim);
require("./minerals.js")(test, check, sim);
/* the heat step's walk by words, against its walk by cells (heat.ts) */
require("./heat.js")(test, check, sim);
require("./seasons.js")(test, check, sim);
require("./drains.js")(test, check, sim);
require("./irrigation.js")(test, check, sim);
/* the WebAssembly step against the JS, a village at a time (wasm.js) */
require("./wasm.js")(test, check, sim);
/* liquids and gases sorting themselves out by weight (world.ts) */
require("./fluids.js")(test, check, sim);
require("./fizz.js")(test, check);
require("./curios.js")(test, check);
require("./sundries.js")(test, check);
require("./tidepool.js")(test, check);
require("./explosives.js")(test, check, sim);
require("./honey-boots.js")(test, check, sim);
require("./rescue.js")(test, check);
require("./pressure.js")(test, check, sim);
/* escaping caves with an axe (peasants.ts) */
require("./tunnel.js")(test, check, sim);
/* the obstacle course: finding the way, and making one (paths.ts) */
require("./nav.js")(test, check, sim);
require("./pumps.js")(test, check);
require("./layers.js")(test, check);

/* one test, its console.log kept rather than printed (so tests side by side do not interleave) */
function runOne(t) {
  var out = [], log = console.log, t1 = Date.now(), err = null;
  console.log = function () { out.push(Array.prototype.join.call(arguments, " ")); };
  try { t.fn(); } catch (e) { err = String(e && e.message); } finally { console.log = log; }
  return { ok: !err, err: err, ms: Date.now() - t1, out: out };
}
function report(t, r) {
  var s = r.ok ? "ok    " + t.name + "  (" + (r.ms / 1000).toFixed(1) + "s)" : "FAIL  " + t.name + "\n      " + r.err;
  console.log((r.out.length ? r.out.join("\n") + "\n" : "") + s);
}

if (process.env.PLEASAND_TEST_WORKER) {
  /* a worker: the parent hands it tests by number, and it hands back how they went */
  process.on("message", function (i) {
    if (i < 0) return process.disconnect();
    process.send({ i: i, r: runOne(tests[i]) });
  });
} else {
  var fs = require("fs"), path = require("path"), cp = require("child_process"), os = require("os");
  var TIMINGS = path.join(__dirname, ".timings.json"), last = {};
  try { last = JSON.parse(fs.readFileSync(TIMINGS, "utf8")); } catch (e) { /* none yet: registration order */ }
  var picked = [], failed = 0, failures = [], took = {}, t0 = Date.now();
  /* Assign by name before sorting. Each runner can have a different timing cache, or none. */
  var crc32 = require("node:zlib").crc32;
  tests.forEach(function (t, i) {
    if (only && t.name.indexOf(only) < 0) return;
    if (total === 1 || crc32(t.name) % total === shard - 1) picked.push(i);
  });
  /* the longest first, so no long one is left to start at the end on its own */
  picked.sort(function (a, b) { return (last[tests[b].name] || 0) - (last[tests[a].name] || 0) || a - b; });
  var jobs = Math.max(1, Math.min(JOBS || (os.availableParallelism ? os.availableParallelism() : os.cpus().length), picked.length));
  var done = function (i, r) {
    took[tests[i].name] = r.ms;
    if (!r.ok) { failed++; failures.push(tests[i].name); }
    report(tests[i], r);
  };
  var finish = function () {
    var all = {}; Object.keys(last).forEach(function (k) { all[k] = last[k]; });
    Object.keys(took).forEach(function (k) { all[k] = took[k]; });
    try { fs.writeFileSync(TIMINGS, JSON.stringify(all, null, 1)); } catch (e) { /* read-only: no matter */ }
    if (failures.length > 1) console.log("\nfailed:\n" + failures.map(function (n) { return "  " + n; }).join("\n"));
    console.log((failed ? failed + " failed" : "all passed") + " (" + picked.length + " tests, " + jobs + " at a time) in " +
                ((Date.now() - t0) / 1000).toFixed(1) + "s");
    process.exit(failed ? 1 : 0);
  };
  if (jobs === 1) {
    picked.sort(function (a, b) { return a - b; }).forEach(function (i) { done(i, runOne(tests[i])); });
    finish();
  } else {
    var next = 0, live = 0;
    var spawn = function () {
      var c = cp.fork(__filename, [], { env: Object.assign({}, process.env, { PLEASAND_TEST_WORKER: "1" }) }), at = -1;
      live++;
      var feed = function () { at = next < picked.length ? picked[next++] : -1; c.send(at); };
      c.on("message", function (m) { at = -1; done(m.i, m.r); feed(); });
      c.on("exit", function (code) {
        live--;
        /* it died in the middle of one: that one failed, and a fresh worker takes up the rest */
        if (at >= 0) { done(at, { ok: false, err: "the worker died (exit " + code + ")", ms: 0, out: [] }); at = -1; if (next < picked.length) spawn(); }
        if (!live) finish();
      });
      feed();
    };
    for (var k = 0; k < jobs; k++) spawn();
  }
}
