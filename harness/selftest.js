/* =====================================================================
   PLEASAND  --  harness/selftest.js

   does the harness still tell the truth: determinism, snapshots, rewinds,
   tracing, breakpoints, invariants, profiling, painting, replay, and the
   two front doors (library and cli).

     node harness/cli.js selftest
   ===================================================================== */
"use strict";
var path = require("path");
var cp = require("child_process");
var lib = require("./harness.js");
var open = lib.open;

var tests = [], failed = 0, only = null;

function test(name, fn) { tests.push({ name: name, fn: fn }); }
function check(ok, what) { if (!ok) throw new Error(what); }
function eq(a, b, what) { if (a !== b) throw new Error(what + " (got " + JSON.stringify(a) + ", wanted " + JSON.stringify(b) + ")"); }

/* --- the simulation is the simulation ------------------------------- */
test("loads the game with no browser, no canvas and no sound", function () {
  var h = open({ seed: 1 });
  check(h.g && h.g.gw > 100 && h.g.gh > 100, "no grid");
  check(h.g.peasants.length > 0, "no peasants");
  check(typeof h.fn("sandStep") === "function", "no sandStep");
  check(h.state().counts.alive > 0, "state has nobody alive");
});

test("the same seed is the same village, twice over", function () {
  var a = open({ seed: 42 }), b = open({ seed: 42 }), c = open({ seed: 43 });
  a.step(240); b.step(240); c.step(240);
  eq(a.hash(), b.hash(), "two runs of seed 42 drifted");
  check(a.hash() !== c.hash(), "seed 43 played out the same as seed 42");
});

test("debugging does not change the game", function () {
  var a = open({ seed: 9 }), b = open({ seed: 9 });
  b.watch("g.rip"); b.breakOn("false"); b.invariant("always", "true"); b.standardInvariants();
  a.step(180); b.step(180);
  eq(a.hash(), b.hash(), "hooks changed the run");
});

test("giving the village an idea teaches it, at any tick, and only real ones", function () {
  var h = open({ seed: 2 });
  h.give(["bucket", "farm"]);
  check(h.g.know.bucket && typeof h.g.know.bucket === "string", "no bucket at tick 0: " + JSON.stringify(h.g.know.bucket));
  check(h.g.know.farm && typeof h.g.know.farm === "string", "no farm at tick 0");
  h.step(10);
  h.give(["lamp"]);
  check(h.g.know.lamp, "no lamp after a tick");
  try { h.game.iSummary(h.g); } catch (e) { throw new Error("iSummary broke on a granted idea: " + e.message); }
  var rejected = false;
  try { h.give(["fireworks"]); } catch (e) { rejected = true; }
  check(rejected, "an idea that does not exist was accepted");
});

/* --- time travel ---------------------------------------------------- */
test("a snapshot restored carries on exactly as it would have", function () {
  var h = open({ seed: 5 });
  h.step(90);
  var s = h.snapshot(), tick = h.ticks, rng = h.rng();
  h.step(60);
  var expected = h.hash();
  h.restore(s);
  eq(h.ticks, tick, "tick not restored");
  eq(h.rng(), rng, "dice not restored");
  h.step(60);
  eq(h.hash(), expected, "restored run diverged");
});

test("history rewinds tick-exactly", function () {
  var h = open({ seed: 5 });
  h.history(16);
  h.step(10);
  var h10 = h.hash();
  h.step(4);
  check(h.hash() !== h10, "(the test needs the run to move)");
  h.back(4);
  eq(h.ticks, 10, "back(4) landed on the wrong tick");
  eq(h.hash(), h10, "back(4) restored the wrong world");
  h.step(1);
  eq(h.ticks, 11, "could not step on after a rewind");
});

/* --- stopping ------------------------------------------------------- */
test("until stops on the tick an expression comes true", function () {
  var h = open({ seed: 2 });
  var r = h.until("g.tick >= 25", { max: 100 });
  check(r.hit, "never hit");
  eq(r.tick, 25, "stopped on the wrong tick");
});

test("a breakpoint stops the run, once", function () {
  var h = open({ seed: 2 });
  h.breakOn("g.tick === 12", { id: "twelve" });
  var r = h.run(100);
  check(r.stopped && r.stopped.kind === "breakpoint", "no breakpoint: " + JSON.stringify(r.stopped));
  eq(r.stopped.id, "twelve", "wrong breakpoint");
  eq(r.tick, 12, "wrong tick");
  check(r.stopped.context && r.stopped.context.peasants.length > 0, "no context at the stop");
  r = h.run(20);
  check(!r.stopped, "the once-only breakpoint fired again");
});

test("break-on-change reports both values", function () {
  var h = open({ seed: 2 });
  h.breakOnChange("Math.round(g.peasants[0].x)", { id: "walk" });
  var r = h.run(400);
  check(r.stopped && r.stopped.change, "no change: " + JSON.stringify(r.stopped));
  check(r.stopped.previous !== r.stopped.value, "same value on both sides");
});

test("an invariant stops on a broken world", function () {
  var h = open({ seed: 2 });
  h.standardInvariants({ temps: 1 });
  h.step(5);
  h.g.T[1234] = NaN;
  var r = h.run(10);
  check(r.stopped && r.stopped.kind === "invariant", "no invariant stop");
  eq(r.stopped.id, "std:temps", "wrong invariant");
});

test("the soak accepts piles and the hill while its first stage is under construction", function () {
  var h = open({ seed: 1, gw: 1088 }), w = h.game, g = h.g;
  var validSites = require("./soak.js").validSites;
  g.know.dig = g.know.mine = g.know.hill = "TEST";
  var plot;
  for (var rises = 3; rises >= 0 && !plot; rises--) plot = w.hlPlotR(g, rises);
  check(plot, "no hill plot");
  g.rubbleX = plot.x0 > 200 ? plot.x0 - 60 : plot.x0 + plot.W + 60;
  g.rubbleY = w.mGround(g, g.rubbleX) - 1;
  g.rubble = g.rubbleIn = 400;
  w.hlPileSync(g);
  check(validSites(g), "the rubble pile stopped the soak");
  w.hlBegin(g, plot, g.peasants[0]);
  check(validSites(g), "the whole hill stopped the soak before the first stage was built");

  var pile = w.bSite(g, g.rubbleSite);
  pile.stock = { stone: -1 };
  check(!validSites(g), "negative stock on a pile went undetected");
  pile.stock = {};
  pile.plan.push({ i: g.m.length });
  check(!validSites(g), "out-of-grid cell on a pile went undetected");
  pile.plan = [];
  pile.kind = "house";
  check(!validSites(g), "a house without a plan went undetected");
});

test("invariants reject NaN materials and stringified numeric fields", function () {
  var h1 = open({ seed: 2 });
  h1.eval("SIM_WASM = false");
  h1.standardInvariants({ grid: 1, temps: 60 });
  var m = new Float32Array(h1.g.m.length); m.set(h1.g.m); m[10] = NaN; h1.g.m = m;
  var r1 = h1.run(1);
  check(r1.stopped && r1.stopped.kind === "invariant" && r1.stopped.id === "std:materials",
    "std:materials failed to reject NaN in Float32Array g.m: " + JSON.stringify(r1.stopped));

  var h2 = open({ seed: 2 });
  h2.eval("SIM_WASM = false");
  h2.standardInvariants({ temps: 1, grid: 60 });
  var t = Array.from(h2.g.T); t[10 * h2.g.gw + 10] = "20"; h2.g.T = t;
  var r2 = h2.run(1);
  check(r2.stopped && r2.stopped.kind === "invariant" && r2.stopped.id === "std:temps",
    "std:temps failed to reject string '20' in g.T: " + JSON.stringify(r2.stopped));

  var invExpr = require("./soak.js").INVENTORY_EXPR;
  check(typeof invExpr === "string" && invExpr.length > 0, "missing INVENTORY_EXPR export in soak.js");
  var h3 = open({ seed: 2 });
  h3.invariant("inventory", invExpr, { every: 1 });
  h3.g.peasants[0].ash = "1";
  var r3 = h3.run(1);
  check(r3.stopped && r3.stopped.kind === "invariant" && r3.stopped.id === "inventory",
    "soak inventory failed to reject string ash='1': " + JSON.stringify(r3.stopped));
});

/* --- tracing and profiling ------------------------------------------ */
test("a trace samples by interval and reports the changes", function () {
  var h = open({ seed: 2 });
  h.trace({ tick: "g.tick", people: "g.peasants.length" }, { every: 5 });
  h.step(50);
  var rep = h.traceReport();
  eq(rep.length, 2, "two series expected");
  eq(rep[0].samples, 10, "sampled the wrong number of times");
  eq(rep[0].first, 5, "first sample should be tick 5");
  eq(rep[0].last, 50, "last sample should be tick 50");
  var rows = h.traceRows();
  eq(rows.length, 10, "rows not merged by tick");
  check(h.traceCSV().indexOf("tick,people") >= 0, "csv header");
});

test("the profiler sees the phases of a tick", function () {
  var h = open({ seed: 2 });
  h.profiler(true);
  h.step(30);
  var prof = h.profile();
  h.profiler(false);
  var sand = prof.phases.filter(function (p) { return p.phase === "sandStep"; })[0];
  var people = prof.phases.filter(function (p) { return p.phase === "peasantsStep"; })[0];
  check(sand && sand.calls === 30, "sandStep calls: " + (sand && sand.calls));
  check(people && people.calls === 30, "peasantsStep calls");
  check(prof.msPerTick > 0, "no time per tick");
});

/* --- events and inspection ----------------------------------------- */
test("events come out of the ticker, deaths and discoveries", function () {
  var h = open({ seed: 2 });
  h.give("bucket");
  h.game.feed(h.g, "hello from the harness", "#fff");
  h.game.pDie(h.g, h.g.peasants[0], "fire");
  h.game.achieve(h.g, "ninja");
  var evs = h.events();
  check(evs.some(function (e) { return e.kind === "feed" && /hello from the harness/.test(e.text); }), "no feed event");
  check(evs.some(function (e) { return e.kind === "death" && e.cause === "fire"; }), "no death event");
  check(evs.some(function (e) { return e.kind === "achieve" && e.key === "ninja"; }), "no achievement event");
  h.game.achieve(h.g, "ninja");
  eq(h.events({ kind: "achieve" }).length, 1, "an achievement already got was announced twice");
});

test("the census, a cell, a search and a map", function () {
  var h = open({ seed: 2 });
  h.step(1);
  var hist = h.histogram({ limit: 4 });
  check(hist.length === 4 && hist[0].count > 0, "no histogram");
  var stone = h.find("stone", { limit: 5 });
  eq(stone.length, 5, "find did not find");
  var c = h.cell(stone[0].x, stone[0].y);
  eq(c.mat, h.mat.STONE, "the cell found is not stone");
  check(/STONE/.test(c.readout), "readout: " + c.readout);
  var m = h.map({ x: 0, y: 100, w: 48, h: 12 });
  check(m.indexOf("seed 2") >= 0, "map has no header");
  check(m.indexOf("key") >= 0, "map has no key");
  check(h.describe({ map: false }).indexOf("people") >= 0, "describe");
});

test("painting puts things in the grid, and finding them finds them", function () {
  var h = open({ seed: 2 });
  h.fill(120, 20, 8, 4, "WOOD");
  eq(h.cell(120, 20).mat, h.mat.WOOD, "fill missed");
  eq(h.find("wood", { limit: 40, x: 120, w: 8, y: 20, h: 4 }).length, 32, "fill was the wrong size");
  h.paintDisc(140, 30, 3, "GOLD");
  check(h.find("gold", { limit: 100, x: 137, w: 7, y: 27, h: 7 }).length > 10, "disc missed");
  h.place(1, 1, "SALTWATER");
  eq(h.cell(1, 1).mat, h.mat.SALTWATER, "place missed");
  h.erase(120, 20, 8, 4);
  eq(h.cell(120, 20).mat, 0, "erase missed");
});

test("the picker, the keys and a drag go through the real input code", function () {
  var h = open({ seed: 2 });
  h.select("WOOD");
  eq(h.pick[h.g.sel].name, "WOOD", "select did not select");
  h.mouse(100, 40);
  h.down(0);
  h.drag(100, 40, 140, 40, { ticks: 4 });
  check(h.find("wood", { limit: 1, x: 100, w: 40, y: 38, h: 4 }).length > 0, "drag painted nothing");
  h.key("t");
  check(h.g.thermal, "T did not turn on thermal");
  h.key(" ");
  check(h.g.paused, "space did not pause");
});

/* --- reproducing ---------------------------------------------------- */
test("a scenario replays to the same hash", function () {
  var h = open({ seed: 11 });
  h.fill(150, 30, 12, 6, "SAND");
  h.spawnPeasant(150, 30);
  h.step(30);
  h.setTemp(152, 33, 900);
  h.tap(155, 35);
  h.select("WOOD");
  h.mouse(150, 28); h.down(0);
  h.drag(150, 28, 156, 28, { ticks: 3 });
  h.key("]");
  h.step(45);
  var sc = h.scenario(), hash = h.hash();
  check(sc.ops.length >= 4, "scenario recorded nothing");
  var r = h.replay(sc);
  eq(r.ticks, sc.ticks, "replay stopped at the wrong tick");
  eq(r.hash, hash, "replay drifted");
  check(r.matches, "replay did not match its own recorded hash");
});

test("a version 4 recording enters winter on its original clock and keeps that winter after replay", function () {
  var h = open({ seed: 2 });
  var sc = h.scenario();
  sc.version = 4;
  sc.ops = [{ at: 0, op: "set", args: { path: "g.tick", value: 8999 } }];
  sc.ticks = 60;
  sc.hash = "31d240bc";   /* recorded with the original 9000-tick seasons */
  check(h.replay(sc).matches, "the recorded winter diverged");
  check(h.game.isWinter(h.g), "restoring the current clock changed the season");
  eq(h.g.tick - h.g.seasonStart, 18000 + 118, "lost the elapsed fraction of winter");
});

test("a version 5 recording keeps its roof shadow and resumes with open-sided weather", function () {
  var h = open({ seed: 2 });
  h.fill(70, 45, 121, 1, "INERT");
  h.set("g.tick", 17999);
  var sc = h.scenario();
  sc.version = 5; sc.ticks = 640; sc.hash = "d5bd338f";   /* recorded with weather from above */
  check(h.replay(sc).matches, "the covered valley diverged during replay");
  h.step(640);
  check(h.g.T[60 * h.g.gw + 130] < 0, "the old weather persisted after replay");
});

test("a version 6 recording plays its original wet plant wall, then the wall starts to wilt", function () {
  var h = open({ seed: 4 });
  h.fill(25, 20, 10, 1, "PLANT"); h.fill(25, 18, 8, 2, "WATER");
  var sc = h.scenario();
  sc.version = 6; sc.ticks = 480; sc.hash = "1ab6830d";   /* recorded at 455b296 */
  check(h.replay(sc).matches, "the version 6 plant wall diverged");
  h.step(320);
  check(h.g.m[20 * h.g.gw + 25] !== h.mat.PLANT, "old plant rules persisted after replay");
});

test("a version 7 recording keeps its dry sky and a new recording carries its shower", function () {
  var h = open({ seed: 4 });
  h.set("g.tick", 1199);
  h.step(180);
  var wet = h.scenario(), dry = Object.assign({}, wet, { version: 7, hash: "0a3e19d8" });
  check(wet.hash !== dry.hash && h.replay(dry).matches, "the original dry village diverged");
  check(h.replay(wet).matches, "the new shower diverged after replaying the old climate");
  var loaded = open({ seed: 7 });
  loaded.load(JSON.parse(JSON.stringify(h.saveDoc())));
  h.step(230); loaded.step(230);
  eq(loaded.hash(), h.hash(), "loading partway through the shower changed its course");
});

test("a version 8 recording holds its seed until death and a new recording scatters it", function () {
  var h = open({ seed: 5, gw: 272 });
  h.key("c"); h.fill(26, 42, 16, 1, "STONE"); h.place(32, 41, "FLOWER");
  h.set("g.aux[41 * g.gw + 32]", 232); h.set("g.sh[41 * g.gw + 32]", 0);
  h.step(100);
  var sc = h.scenario(), old = Object.assign({}, sc, { version: 8, hash: "7dc9a6ab" });   /* recorded at 84e48ab */
  check(sc.hash !== old.hash && h.replay(old).matches, "the version 8 flower diverged");
  check(h.replay(sc).matches, "the new flower diverged after replaying the old one");
});

test("a version 9 recording has no peddler and the same new recording brings the cart back", function () {
  var h = open({ seed: 7 });
  h.set("g.tick", 3599); h.step(12);
  var sc = h.scenario(), cart = JSON.stringify(h.g.trader);
  check(cart && sc.version >= 10, "new recording missed the visit");
  h.replay(Object.assign({}, sc, { version: 9 }));
  check(!h.g.trader, "an older recording spawned a cart");
  check(h.replay(sc).matches && JSON.stringify(h.g.trader) === cart, "the newer recording lost its cart");
});

test("a version 10 village replays with its original roof and a new recording keeps its thatch", function () {
  var h = open({ seed: 5 });
  h.step(180);
  var sc = h.scenario(), old = Object.assign({}, sc, { version: 10, hash: "aeed3865" });  /* recorded at 3ac03ba */
  check(sc.version >= 11 && old.hash !== sc.hash && h.replay(old).matches, "the leaf-roofed village diverged");
  check(h.replay(sc).matches && h.g.m.includes(h.mat.THATCH), "the new recording lost its thatch");
});

test("the peddler replays the version 11 visit and remembers requests in a new recording", function () {
  var h = open({ seed: 7, gw: 272 });
  h.set("g.tick", 3599); h.step(600);
  var sc = h.scenario(), old = Object.assign({}, sc, { version: 11, hash: "c3a525dc" }); /* recorded at 5253d34 */
  check(sc.version >= 12 && sc.hash !== old.hash && h.replay(old).matches, "the old visit diverged");
  check(h.replay(sc).matches && h.g.peasants.some(p => p.market), "the new visit lost the shopping plans");
});

test("a version 12 village still uses the old bucket and a new recording waters the row", function () {
  var h = open({ seed: 6, gw: 272 });
  h.give(["farm", "dig", "bucket"]);
  for (var i = 0; i < h.g.peasants.length; i++) h.set("g.peasants[" + i + "].boards", 8);
  h.step(1700);
  var sc = h.scenario(), old = Object.assign({}, sc, { version: 12, hash: "1f5d261f" }); /* recorded at a3c13c7 */
  check(sc.version >= 13 && h.g.irrigated, "the farmer never watered the row");
  check(h.replay(old).matches && !h.g.irrigated, "the old bucket recording diverged");
  check(h.replay(sc).matches && h.g.irrigated, "the new watering trip diverged");
});

test("the ore cart replays alongside version 14 and 15 visits without ore", function () {
  var h = open({ seed: 7, gw: 272 });
  h.give(["mine", "smelt"]);
  h.set("g.sites", [{ id: 1, kind: "furnace", done: true, plan: [], cx: 80, cy: 70, x0: 77, x1: 84, y0: 65, y1: 73,
    G: 74, sx: 78, sy: 73, stock: { coal: 5 } }]);
  h.set("g.tick", 3599); h.step(1);
  var sc = h.scenario();
  check(sc.version >= 16 && h.g.trader.stock.ore === 2, "the new visit lacked ore");
  for (var version of [14, 15]) {
    var old = { ...sc, version, hash: "507499f0" }; /* recorded at e8f9dd7 and 6850b25 */
    check(h.replay(old).matches && h.g.trader.stock.ore == null, "the version " + version + " cart changed");
    check(h.game.RESCUES && h.game.MINERAL_SUPPLY, "an older replay changed the next game's rules");
  }
  check(h.replay(sc).matches && h.g.trader.stock.ore === 2, "the new cargo didn't replay");
});

test("winter reserves change the village hash and replay with the picker", function () {
  var h = open({ seed: 7, gw: 272 }), before = h.hash();
  h.set("g.peasants[0].driedBerries", 2);
  check(h.hash() !== before, "missing dried berries");
  var sc = h.scenario();
  check(h.replay(sc).matches && h.g.peasants[0].driedBerries === 2, "lost reserves");
});

test("the village hash includes campfire timers, the paid stack and the guest", function () {
  var h = open({ seed: 7, gw: 272 }), p = h.g.peasants[0];
  var before = h.hash();
  p.campRetry = 600;
  check(h.hash() !== before, "builder's cooldown missing");
  p.task = { kind: "camp", social: true, act: 19 };
  before = h.hash(); p.task.act++;
  check(h.hash() !== before, "paid stack missing");
  before = h.hash(); h.g.nextCamp = 2700;
  check(h.hash() !== before, "village cooldown missing");
  p.task = { kind: "warm", visitCamp: true };
  before = h.hash(); p.task.resting = true;
  check(h.hash() !== before, "guest's arrival missing");
});

test("the return cart keeps its old date in version 16, and new errands replay", function () {
  var h = open({ seed: 7, gw: 272 });
  h.step(12100);
  var sc = h.scenario(), visit = h.g.trader?.id;
  check(sc.version >= 17, "missing new village rules");
  var old = { ...sc, version: 16, hash: "d1ece9da" };  /* recorded at 7a6205d */
  check(h.replay(old).matches && h.g.trader?.id === 11784, "version 16 market day moved");
  check(h.game.VILLAGE_PASTIMES && h.replay(sc).matches && h.g.trader?.id === visit, "new errands didn't replay");
});

test("a version 17 village plans no platform of its own, and a version 18 one replays its first", function () {
  var h = open({ seed: 3, gw: 272 });
  h.give(["masonry", "storey", "deck", "forest"]);
  h.step(3000);
  var decks = function () { return h.g.sites.filter(function (s) { return s.kind === "deck"; }).length; };
  var sc = h.scenario();
  check(sc.version >= 18 && decks() === 1, "the skyward village planned no platform");
  var old = { ...sc, version: 17, hash: "f9c8bc35" };  /* recorded at 1c9c650 */
  check(h.replay(old).matches && decks() === 0, "the version 17 village changed");
  check(h.game.SKYWARD, "an older replay changed the next game's rules");
  check(sc.version >= 30, "missing paired tower rules");
  var single = { ...sc, version: 29, hash: "46deb6fe" };  /* recorded at 266a267 */
  check(h.replay(single).matches && decks() === 1, "the first ladder moved in the version 29 village");
  check(h.game.SKY_TOWERS, "an older replay changed the way the next village plans its towers");
  check(h.replay(sc).matches && decks() === 1, "the skyward village didn't replay");
});

test("a housed village plans a first wide platform from version 32 on", function () {
  var h = open({ seed: 3, gw: 1088 });
  h.set("g.peasants", h.g.peasants.filter(p => p.home));
  h.give(["masonry", "storey", "deck"]);
  h.step(1200);
  var sc = h.scenario(), planned = () => h.g.sites.some(s => s.kind === "deck");
  check(sc.version >= 32 && planned(), "the village missed its spare plot");
  var old = { ...sc, version: 31, hash: "fca5d26a" };  /* recorded at 89d4783 */
  check(h.replay(old).matches && !planned(), "an old valley planned a spare plot");
  check(h.game.SKY_WIDE && h.replay(sc).matches && planned(), "the new wide village didn't replay");
});

/* A finished platform just before a village look. The recording includes
   the ground, rungs and boards as well as the plan the builders keep. */
function recordedDeck() {
  var h = open({ seed: 7, gw: 272, trail: false }), M = h.game.MAT, plan = [];
  h.key("c");
  h.give(["masonry", "storey", "deck"]);
  h.fill(0, 112, 272, 1, "STONE");
  h.fill(39, 100, 3, 12, "LADDER");
  h.fill(42, 100, 19, 1, "PLANK");
  for (let y = 100; y <= 111; y++) for (let a = 0; a < 3; a++)
    plan.push({ i: y * 272 + 39 + a, v: M.LADDER, ph: 121 - y, a });
  for (let x = 42; x <= 60; x++) plan.push({ i: 100 * 272 + x, v: M.PLANK, ph: 200, a: 0 });
  h.set("g.sites", [{ id: 1, kind: "deck", done: true, plan, x0: 39, y0: 100, x1: 60, y1: 111, cx: 51, cy: 106,
    P: 100, F: 100, xa: 42, xb: 60, lad: 40, fy: 111, d: -1, hx0: 46, last: 0 }]);
  h.set("g.sid", 1);
  return h;
}

test("the village clears snow at the hatch from version 33 on", function () {
  var h = recordedDeck(), snowy = () => h.game.pCell(h.g, 42, 99) === h.game.MAT.SNOW;
  h.place(42, 99, "SNOW");
  h.set("g.tick", 299);
  h.step(1);
  var sc = h.scenario(), old = { ...sc, version: 32, hash: "6bf9802d" };  /* recorded at 5270c14 */
  check(sc.version >= 33 && !snowy(), "snow left on the landing");
  check(h.replay(old).matches && snowy(), "swept the old landing");
  check(h.game.SKY_SNOW && h.replay(sc).matches && !snowy(), "the new landing did not replay");
});

test("a bank that has slipped opens a repair from version 34 on, also across a save", function () {
  var h = recordedDeck(), deck = () => h.g.sites[0], n = deck().plan.length;
  h.fill(39, 112, 3, 1, "EMPTY");
  h.fill(39, 114, 3, 1, "STONE");
  h.set("g.tick", 599);
  h.step(1);
  var sc = h.scenario(), old = { ...sc, version: 33, hash: "68024e23" };  /* recorded at 419cc13 */
  check(sc.version >= 34 && deck().repair && deck().fy === 113, "missed the bank");
  check(h.replay(old).matches && !deck().repair && deck().fy === 111, "extended the old ladder");
  check(h.game.SKY_FEET && h.replay(sc).matches && deck().repair, "the repair did not replay");
  var a = open({ seed: 1, gw: 272, trail: false });
  a.load(h.saveDoc());
  var s = a.g.sites[0], add = s.plan.slice(n);
  check(s.repair && s.fy === 113 && add.length === 6 && add.every(e => a.g.bmark[e.i] && !a.g.m[e.i]),
    "the save lost work or built the rungs");
});

test("a falling flake by a high house stops counting as arrival ground in version 35", function () {
  var h = open({ seed: 7, gw: 272, trail: false });
  h.key("c");
  h.give(["masonry", "storey", "deck"]);
  h.fill(0, 112, 272, 1, "STONE");
  h.set("g.peasants", []);
  h.set("g.popGoal", 1);
  h.set("g.hadPeasants", true);
  h.set("g.arriveT", 60);
  h.set("g.sites", [{ id: 1, kind: "house", done: true, plan: [], x0: 90, y0: 28, x1: 110, y1: 46, cx: 100, cy: 37 }]);
  h.set("g.sid", 1);
  h.place(4, 22, "SNOW");
  h.set("g.tick", 59);
  h.step(1);
  var sc = h.scenario(), old = { ...sc, version: 34, hash: "90f30252" };
  check(sc.version >= 35 && h.g.peasants[0].y === 111, "walked in on the flake");
  check(h.replay(old).matches && h.g.peasants[0].y === 22, "lost the old arrival");
  check(h.game.SKY_SAFETY && h.replay(sc).matches && h.g.peasants[0].y === 111, "lost the new arrival");
});

test("a replay from an old save combines shared braces only from version 36 on", function () {
  var h = recordedDeck(), v = h.game.MAT.TRESTLE, i = 101 * h.g.gw + 60;
  h.place(60, 101, "TRESTLE");
  h.g.sites[0].plan.push({ i, v, a: 0, ph: 400 }, { i, v, a: 1, ph: 400 });
  var source = JSON.stringify(h.saveDoc());
  h.load(source);
  var sc = h.scenario(), braces = () => h.g.sites[0].plan.filter(e => e.i === i).length;
  /* The grid hash alone cannot tell how many times a cell was ordered.
     Use the same saved starting point for both replays. */
  sc.from = { path: source };
  check(sc.version >= 36 && braces() === 1, "did not combine the shared post");
  check(h.replay({ ...sc, version: 35 }).matches && braces() === 2, "changed the old plan");
  check(h.game.SKY_BRACES && h.replay(sc).matches && braces() === 1, "lost the new rule after replay");
});

test("a version 18 walker leaves the ledge bare and a new recording replays the planting", function () {
  var h = open({ seed: 7, gw: 272 });
  h.key("c"); h.set("g.peasants", []); h.fill(0, 112, 272, 1, "STONE");
  h.spawnPeasant(65, 111, { quiet: true });
  h.set("g.peasants[0].hunger", 14000);
  h.step(150);
  var sc = h.scenario(), old = { ...sc, version: 18, hash: "e9c2d227" };
  check(sc.version >= 19 && h.g.m.includes(h.mat.BREADBERRY), "the ledge stayed bare");
  check(h.replay(old).matches && !h.g.m.includes(h.mat.BREADBERRY), "version 18 gained a garden");
  check(h.game.GARDENS && h.replay(sc).matches, "the new start did not replay");
});

test("a crash keeps the run that caused it", function () {
  var h = open({ seed: 2 });
  h.step(5);
  h.set("sandStep", null);
  var err = null;
  try { h.run(10); } catch (e) { err = e; }
  check(err, "no error");
  var rep = h.crashReport();
  check(rep && rep.tick === 6, "crash tick: " + (rep && rep.tick));
  check(rep.recentOps && rep.recentOps.length > 0, "no recent ops");
  check(rep.scenario && rep.scenario.seed === 2, "no scenario in the crash report");
  check(rep.map && rep.map.length > 0, "no map in the crash report");
});

test("a diff names what moved, what died and what got hot", function () {
  var h = open({ seed: 6 });
  var a = h.snapshot();
  h.fill(150, 40, 6, 6, "LAVA");
  h.step(40);
  var d = h.diff(a);
  check(d.ticks.from === 0 && d.ticks.to === 40, "wrong tick span: " + JSON.stringify(d.ticks));
  check(d.scalar.tick, "tick not in the scalar diff");
  check(d.materials.some(function (m) { return m.name === "LAVA" && m.delta > 0; }), "lava not in the material diff");
  check(d.peasants.changed.length > 0, "nobody moved");
  var cp = h.checkpoint("later");
  check(h.diff(a, cp).ticks.to === h.ticks, "diff by checkpoint id");
});

test("a drag does not swallow a breakpoint", function () {
  var h = open({ seed: 2 });
  h.breakOn("g.tick >= 2", { id: "two" });
  h.select("WOOD");
  h.mouse(120, 40); h.down(0);
  h.drag(120, 40, 126, 40, { ticks: 4 });
  var r = h.step(1);
  check(r.stopped && r.stopped.id === "two", "the breakpoint was lost inside the drag");
});

/* --- the front doors ------------------------------------------------ */
test("the cli runs a village and answers in json", function () {
  var out = cp.execFileSync(process.execPath, [path.join(__dirname, "cli.js"), "run", "--seed", "3", "--ticks", "40", "--json"], { encoding: "utf8" });
  var o = JSON.parse(out);
  check(o.ok && o.report.tick === 40, "bad run report: " + out.slice(0, 200));
  check(o.state && o.state.hash, "no state hash");
});

test("the cli maps, traces and replays", function () {
  var dir = require("fs").mkdtempSync(path.join(require("os").tmpdir(), "pleasand-"));
  var sc = path.join(dir, "scenario.json");
  var csv = path.join(dir, "trace.csv");
  cp.execFileSync(process.execPath, [path.join(__dirname, "cli.js"), "run", "--seed", "4", "--ticks", "30",
    "--watch", "people=g.peasants.length", "--every", "10", "--trace-out", csv, "--scenario-out", sc,
    "--map", "40x12", "--json"], { encoding: "utf8" });
  check(require("fs").readFileSync(csv, "utf8").indexOf("tick,people") >= 0, "no trace file");
  var out = cp.execFileSync(process.execPath, [path.join(__dirname, "cli.js"), "replay", sc, "--json"], { encoding: "utf8" });
  var o = JSON.parse(out);
  check(o.ok && o.report.replay, "replay did not run");
  check(o.report.ticks === 30, "replay tick count");
});

test("serve takes json lines and keeps the village between them", function () {
  var input = [
    JSON.stringify({ id: 1, cmd: "step", n: 10 }),
    JSON.stringify({ id: 2, cmd: "eval", expr: "g.tick" }),
    JSON.stringify({ id: 3, cmd: "fill", x: 130, y: 30, w: 4, h: 4, mat: "WOOD" }),
    JSON.stringify({ id: 4, cmd: "cell", x: 130, y: 30 }),
    JSON.stringify({ id: 5, cmd: "map", x: 128, y: 28, w: 12, h: 6 }),
    JSON.stringify({ id: 6, cmd: "state" })
  ].join("\n") + "\n";
  var out = cp.execFileSync(process.execPath, [path.join(__dirname, "cli.js"), "serve", "--seed", "2"], { input: input, encoding: "utf8" });
  var lines = out.trim().split("\n").map(function (l) { return JSON.parse(l); });
  eq(lines.length, 6, "expected six replies");
  eq(lines[1].result, 10, "the village did not keep its tick");
  eq(lines[3].result.name, "WOOD", "the fill did not survive to the next command");
  check(lines[4].result.indexOf("W") >= 0, "no wood on the map");
  check(lines[5].result.counts.alive > 0, "no people");
});

test("until can see the harness itself, not just the game", function () {
  var h = open({ seed: 2 });
  var r = h.until("h.ticks >= 12 && g.tick >= 12", { max: 50 });
  check(r.hit, "no hit");
  eq(r.tick, 12, "wrong tick");
});

test("serve covers the debugging surface, not just stepping", function () {
  var script = [
    { id: 1, cmd: "step", n: 20 },
    { id: 2, cmd: "checkpoint", label: "a" },
    { id: 3, cmd: "fill", x: 140, y: 40, w: 5, h: 5, mat: "WOOD" },
    { id: 4, cmd: "step", n: 10 },
    { id: 5, cmd: "back", n: 5 },
    { id: 6, cmd: "restore", id: "a" },
    { id: 7, cmd: "trace", exprs: { rip: "g.rip" }, every: 2 },
    { id: 8, cmd: "step", n: 10 },
    { id: 9, cmd: "traceReport" },
    { id: 10, cmd: "breakOn", expr: "g.tick > 100", id: "late" },
    { id: 11, cmd: "run", n: 200 },
    { id: 12, cmd: "standardInvariants" },
    { id: 13, cmd: "profiler", on: true },
    { id: 14, cmd: "step", n: 4 },
    { id: 15, cmd: "profile" },
    { id: 16, cmd: "map", x: 130, y: 35, w: 20, h: 8, mode: "heat" },
    { id: 17, cmd: "find", mat: "stone", limit: 3 },
    { id: 18, cmd: "why", id: 1 },
    { id: 19, cmd: "describe", map: false },
    { id: 20, cmd: "scenario" },
    { id: 21, cmd: "state" },
    { id: 22, cmd: "diff", from: "a" }
  ].map(function (r) { return JSON.stringify(r); }).join("\n") + "\n";
  var out = cp.execFileSync(process.execPath, [path.join(__dirname, "cli.js"), "serve", "--seed", "4", "--history", "24"],
    { input: script, encoding: "utf8" });
  var lines = out.trim().split("\n").map(function (l) { return JSON.parse(l); });
  lines.forEach(function (l) {
    check(l.ok, "command " + l.id + " failed: " + JSON.stringify(l.error || l));
  });
  eq(lines[4].result.tick, 25, "back landed on the wrong tick");
  eq(lines[5].result.tick, 20, "restore lost its tick");
  check(lines[8].result.length === 1 && lines[8].result[0].samples === 5, "trace report");
  check(lines[10].result.stopped && lines[10].result.stopped.id === "late", "breakpoint over serve");
  check(lines[14].result.phases.length > 0, "profile over serve");
  check(lines[15].result.indexOf("heat ") >= 0, "heat map key");
  eq(lines[16].result.length, 3, "find limit");
  check(lines[17].result.peasant && lines[17].result.around, "why");
  check(lines[19].result && lines[19].result.ops, "scenario");
  eq(lines[21].result.ticks.from, 20, "diff over serve lost its checkpoint");
  check(lines[21].result.ticks.to >= 20 && lines[21].result.scalar.tick, "diff over serve said nothing");
});

test("png export renders the valley without touching simulation state, and works via cli and serve", function () {
  var fs = require("fs"), os = require("os"), zlib = require("zlib");
  var snap = require("./snapshot.js");
  var sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  function checkPng(buf, wantW, wantH, label) {
    check(Buffer.isBuffer(buf) && buf.length > 40, label + ": not a png buffer");
    check(buf.subarray(0, 8).equals(sig), label + ": bad png signature");
    eq(buf.subarray(12, 16).toString("ascii"), "IHDR", label + ": missing IHDR");
    eq(buf.readUInt32BE(16), wantW, label + ": wrong width");
    eq(buf.readUInt32BE(20), wantH, label + ": wrong height");
    /* walk chunks and inflate IDAT to verify framing and compressed payload */
    var off = 8, idats = [], seenEnd = false;
    while (off < buf.length) {
      var len = buf.readUInt32BE(off);
      var type = buf.subarray(off + 4, off + 8).toString("ascii");
      var data = buf.subarray(off + 8, off + 8 + len);
      if (type === "IDAT") idats.push(data);
      if (type === "IEND") seenEnd = true;
      off += 12 + len;
    }
    check(seenEnd && idats.length > 0, label + ": missing IDAT or IEND");
    var raw = zlib.inflateSync(Buffer.concat(idats));
    eq(raw.length, (wantW * 3 + 1) * wantH, label + ": inflated scanline length mismatch");
  }

  var a = open({ seed: 7 }), b = open({ seed: 7 });
  a.step(60); b.step(60);
  a.paintDisc(80, 60, 4, "LAVA"); b.paintDisc(80, 60, 4, "LAVA");
  a.step(10); b.step(10);

  var beforeHash = a.hash(), beforeState = snap.stateHash(a.g).hash;
  var beforeRng = a.rng(), beforeSide = a.eval("RNG_SIDE.state"), beforeOps = a.ops.length;

  var bufGlow = a.png();
  var bufRaw = a.png({ glow: false });
  var bufHeat = a.png({ thermal: true });
  var bufCrop = a.png({ x: 60, y: 40, w: 40, h: 40, scale: 3 });

  checkPng(bufGlow, a.g.gw * 2, a.g.gh * 2, "default png");
  checkPng(bufRaw, a.g.gw * 2, a.g.gh * 2, "no-glow png");
  checkPng(bufHeat, a.g.gw * 2, a.g.gh * 2, "thermal png");
  checkPng(bufCrop, 120, 120, "cropped png");
  check(!bufGlow.equals(bufRaw), "glow made no difference around lava");
  check(!bufGlow.equals(bufHeat), "thermal mode rendered the same image as normal mode");

  eq(a.hash(), beforeHash, "png changed hash");
  eq(snap.stateHash(a.g).hash, beforeState, "png changed stateHash");
  eq(a.rng(), beforeRng, "png moved village rng");
  eq(a.eval("RNG_SIDE.state"), beforeSide, "png moved side rng");
  eq(a.ops.length, beforeOps, "png recorded an op");

  a.step(60); b.step(60);
  eq(a.hash(), b.hash(), "village drifted after png export");
  eq(snap.stateHash(a.g).hash, snap.stateHash(b.g).hash, "stateHash drifted after png export");

  /* wide valley viewport export */
  var w = open({ seed: 7, gw: 1088 });
  w.cam(200);
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), "pleasand-png-"));
  var viewFile = path.join(dir, "view.png");
  var meta = w.png(viewFile, { view: true, scale: 1 });
  eq(meta.crop.x, 200, "view crop x");
  eq(meta.width, 272, "view width");
  eq(meta.height, w.g.gh, "view height");
  checkPng(fs.readFileSync(viewFile), 272, w.g.gh, "wide view file");

  /* cli run --png-out, cli png subcommand, and serve */
  var cliFile = path.join(dir, "cli.png");
  var cliOut = JSON.parse(cp.execFileSync(process.execPath, [
    path.join(__dirname, "cli.js"), "run", "--seed", "3", "--ticks", "20",
    "--png-out", cliFile, "--png-scale", "1", "--png-crop", "10,20,50,30", "--no-glow", "--json"
  ], { encoding: "utf8" }));
  check(cliOut.ok && cliOut.png && cliOut.png.path === cliFile, "cli --png-out report");
  checkPng(fs.readFileSync(cliFile), 50, 30, "cli --png-out file");

  var subFile = path.join(dir, "sub.png");
  var subOut = JSON.parse(cp.execFileSync(process.execPath, [
    path.join(__dirname, "cli.js"), "png", subFile, "--seed", "3", "--ticks", "10", "--thermal", "--json"
  ], { encoding: "utf8" }));
  check(subOut.ok && subOut.png && subOut.png.thermal === true, "cli png subcommand report");
  checkPng(fs.readFileSync(subFile), 544, 372, "cli png subcommand file");

  var serveFile = path.join(dir, "serve.png");
  var serveIn = [
    JSON.stringify({ id: 1, cmd: "step", n: 10 }),
    JSON.stringify({ id: 2, cmd: "png", path: serveFile, scale: 1, crop: [0, 0, 32, 24] }),
    JSON.stringify({ id: 3, cmd: "png", scale: 1, x: 0, y: 0, w: 32, h: 24, glow: false })
  ].join("\n") + "\n";
  var serveLines = cp.execFileSync(process.execPath, [path.join(__dirname, "cli.js"), "serve", "--seed", "3"], {
    input: serveIn, encoding: "utf8"
  }).trim().split("\n").map(function (l) { return JSON.parse(l); });
  check(serveLines[1].ok && serveLines[1].result.path === serveFile, "serve png to file");
  checkPng(fs.readFileSync(serveFile), 32, 24, "serve png file");
  check(serveLines[2].ok && typeof serveLines[2].result.base64 === "string", "serve png base64");
  checkPng(Buffer.from(serveLines[2].result.base64, "base64"), 32, 24, "serve png base64 payload");

  fs.rmSync(dir, { recursive: true, force: true });
});

/* --- go ------------------------------------------------------------- */
function run(opts) {
  opts = opts || {};
  only = opts.only || (opts._ && opts._[0]) || null;
  var t0 = Date.now();
  console.log("harness selftest · " + path.join(__dirname, ".."));
  tests.forEach(function (t) {
    if (only && t.name.indexOf(only) < 0) return;
    var t1 = Date.now();
    try {
      t.fn();
      console.log("ok    " + t.name + "  (" + ((Date.now() - t1) / 1000).toFixed(1) + "s)");
    } catch (e) {
      failed++;
      console.log("FAIL  " + t.name + "\n      " + (e && e.message));
      if (opts.verbose && e && e.stack) console.log(e.stack);
    }
  });
  console.log((failed ? failed + " failed" : "all " + tests.length + " passed") + " in " + ((Date.now() - t0) / 1000).toFixed(0) + "s");
  if (require.main === module) process.exit(failed ? 1 : 0);
  return failed;
}

module.exports = { run: run, tests: tests };

if (require.main === module) run();
