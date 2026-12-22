/* =====================================================================
   PLEASAND  --  test/nav.js

   the obstacle course: hand-built bits of valley, one peasant sent
   across each of them on an errand (an explore task, which walks by
   paths.ts pathGo and gives up by pStuck), and how it went: there,
   gave up, or dead, and how long it took. the course is for finding
   the way (paths.ts) and for the ropes, ladders and axes that make a
   way where there is none.

     node test/nav.js          the scores, as a table
     node test/run.js nav:     as tests (required by test/run.js)
   ===================================================================== */
"use strict";

/* a flat stone valley floor at row G, open sky, one calm peasant (or n of them) at x */
function arena(sim, n, seed) {
  var w = sim.load(seed || 1), g = w.g, M = w.MAT, G = 170, x, y;
  w.eval("seasonShower = function () { return null; }");  /* keep the obstacle course as laid out */
  w.sandClear(g);
  for (x = 0; x < g.gw; x++) for (y = G; y < g.gh; y++) w.sandPlace(g, y * g.gw + x, M.STONE);
  g.arriveT = 1e9; g.helloT = 0; g.ideaT = 1e9;
  var ps = g.peasants.slice(0, n || 1);
  g.peasants = ps; g.ducks = [];
  ps.forEach(function (p) { calm(p); p.tools = 0; p.logs = 0; p.ropeCD = 0; p.ropeTries = 0; p.nav = null; p.x = 40.5; p.y = G - 1; });
  return { sim: sim, w: w, g: g, M: M, G: G, p: ps[0], ps: ps };
}
function calm(p) { p.hunger = 0; p.tired = 0; p.bored = 0; p.cold = 0; p.idle = 0; p.sleep = 0; p.panic = 0; p.chat = 1e9; }
/* fill a box of cells [x0, x1] x [y0, y1] with v */
function fill(A, x0, x1, y0, y1, v) {
  for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) A.w.sandPlace(A.g, y * A.g.gw + x, v);
}

/* send p to (tx, ty) (feet within two across and three up or down of it) and watch for at most T ticks. each(t) is
   called every tick, before the step. { how: "there" | "gaveup" | "dead" | "timeout", t, x, y } */
function go(A, p, tx, ty, T, each) {
  var w = A.w, t, moves = {}, jumps = 0;
  p.task = { kind: "explore", x: tx, y: ty, t: 0, high: 0 };
  p.taskCD = 0;
  for (t = 0; t < T; t++) {
    if (each) each(t);
    A.ps.forEach(calm);
    var wasJumping = p.jumping;
    A.sim.step(w, 1);
    if (p.jumping && !wasJumping) jumps++;
    if (p.navMove) moves[p.navMove] = 1;
    if (p.dead) return res("dead");
    if (Math.abs(Math.floor(p.x) - tx) <= 2 && Math.abs(Math.floor(p.y) - ty) <= 3 && !p.rope && !p.jumping && !p.climb) return res("there");
    if (!p.task || p.task.kind !== "explore") return res("gaveup");
  }
  return res("timeout");
  function res(how) { return { how: how, t: t, x: +p.x.toFixed(1), y: +p.y.toFixed(1), moves: moves, jumps: jumps }; }
}

/* (the burned deck, as it was in a player's village: % ash, B stonework, X trestle, H ladder, D door, E girder, p bush) */
var DECK_ASH = [
".....HHHB..................B...................",
".....HHHB..................B......%%%..........",
".....HHHB.....%%%%.........BBBBBBBBBBB.........",
".....HHHBBBBBBBBBBB........B.........B.........",
".....HHHB.........B............................",
".....HHHD......................................",
".....HHHD......................................",
".....HHHD......................................",
".....HHHD......................................",
".....HHHD........%.............................",
".....HHHD.......%%%............................",
".....HHHD......%%%%%...........................",
".....HHHD.....%%%%%%%..........................",
".....HHHD....%%%%%%%%%.........................",
".HHHBBBBBBBBBBBBBBBBBBB........................",
".HHH.................XX........................",
".HHH.................XX........................",
".HHH.................XX%.......................",
".HHH.................XX%%......................",
".HHH.................XX%%%.....................",
".HHH................%XX%%%%....................",
".HHH...............%%XX%%%%%...................",
".HHH..............%%%XX%%%%%%..................",
".HHH.............%%%%XX%%%%%%%.................",
".HHH............%%%%%XX%%%%%%%%................",
".HHH...........%%%%%%XX%%%%E%%%E...............",
".HHH..........%%%%%%%XX%%%%EEEEE...............",
".HHH%%...p..%%%%%%%%%XX%%%%EHHHE%..............",
".HHH%%%....%%%%%%%%%%XX%%%%EHHHE%%.............",
".HHH%%%%..%%%%%%%%%%%XX%%%%EHHHE%%%............",
"%HHH%%%%%%%%%%%%%%%%%XX%%%%EHHHE%%%%....X......",
"%HHH%%%%%%%%%%%%%%%%%XX%%%%EHHHE%%%%%...X......",
"%HH%%%%%%%%%%%%%%%%%%X%%%%%EHHHE%%%%%%..X......",
"%%%%%%%%%%%%%%%%%%%%%X%%%%%EHHHE%%%%%%%........",
"%%%%%%%%%%%%%%%%%%%%%%%%%%%EHHHE%%%%%%%%%......",
"%%%%%%%%%%%%%%%%%%%%%%%%%%%EHHHE%%%%%%%%%%.....",
"%%%%%%%%%%%%%%%%%%%%%%%%%%%EHHHE%%%%%%%%%%%....",
"%%%%%%%%%%%%%%%%%%%%%%%%%%%%EEE%%%%%%%%%%%%%...",
"%%%%%%%%%%%%%%%%%%%%%%%%%%%%EEE%%%%%%%%%%%%%%.."];
/* a player's village, after a fire: the foot of a hill, a step three rows up onto stone, and a broken brick wall hanging
   over the top of the step. the route goes up the step and hooks the brick from there; counted at the top of the step from
   the foot of it, they were sent back under it to throw from where the step's top is, turned again, and back, until the
   errand was given up. the hungry starved on the near side of it, their food all beyond it (paths.ts pathGo) */
var STEP_HOOK = [
".........................................",
".........................................",
"..........................B..............",
".......................BBBB..............",
".......................BBB...............",
"..................#....BBB............:::",
"..................#.B..B.B........:::::::",
".................BBBB..B.B....:::::::::::",
".................BBB...B.B...::::::::::::",
"..................BB..BBBBB.:::::::::::::",
"...................B..BBBBB:::::::#######",
"...................B..BB.:::::###########",
"...................B..B.:::##############",
"...................BB..::################",
"...................BB.:##################",
".....................####################",
"....................#####################",
"..................#######################",
".................########################",
"............:....########################",
"............::...########################",
"........:::.::::#########################",
".......::::.:::##########################"];
/* the course. each: name, build(A) -> { tx, ty } (and puts the peasant where it starts), want ("there" or "gaveup"),
   T (ticks it may take at most) */
var COURSE = [
  { name: "flat walk", want: "there", T: 1500, build: function (A) {
    A.p.x = 40.5; return { tx: 200, ty: A.G - 1 };
  } },
  { name: "jump across a low freestanding wall and keep going", want: "there", T: 800, build: function (A) {
    fill(A, 140, 142, A.G - 4, A.G - 1, A.M.STONE);
    A.p.x = 109.5; return { tx: 173, ty: A.G - 1 };
  }, ok: function (r) { return r.jumps === 1; } },
  { name: "jump across a narrow stone pillar and keep going", want: "there", T: 800, build: function (A) {
    fill(A, 140, 140, A.G - 8, A.G - 1, A.M.STONE);
    A.p.x = 109.5; return { tx: 173, ty: A.G - 1 };
  }, ok: function (r) { return r.jumps === 1; } },
  { name: "rope up a wall", want: "there", T: 2000, build: function (A) {
    fill(A, 150, A.g.gw - 1, A.G - 30, A.G - 1, A.M.STONE);
    A.p.x = 110.5; return { tx: 170, ty: A.G - 31 };
  } },
  { name: "a chain of rope climbs", want: "there", T: 3000, build: function (A) {
    var M = A.M, G = A.G;
    fill(A, 120, A.g.gw - 1, G - 25, G - 1, M.STONE);
    fill(A, 150, A.g.gw - 1, G - 50, G - 26, M.STONE);
    fill(A, 180, A.g.gw - 1, G - 75, G - 51, M.STONE);
    fill(A, 210, A.g.gw - 1, G - 100, G - 76, M.STONE);
    A.p.x = 100.5; return { tx: 230, ty: G - 101 };
  } },
  { name: "hook onto a floating island", want: "there", T: 2000, build: function (A) {
    fill(A, 150, 175, A.G - 35, A.G - 32, A.M.STONE);
    A.p.x = 110.5; return { tx: 162, ty: A.G - 36 };
  } },
  { name: "abseil down a cliff too high to jump off", want: "there", T: 3000, build: function (A) {
    fill(A, 0, 149, A.G - 100, A.G - 1, A.M.STONE);
    A.p.x = 120.5; A.p.y = A.G - 101; return { tx: 190, ty: A.G - 1 };
  }, ok: function (r) { return r.moves.abseil; } },
  { name: "abseil down a slippery cliff face with a cap of rock to tie to", want: "there", T: 3000, build: function (A) {
    fill(A, 0, 149, A.G - 115, A.G - 1, A.M.INERT);
    fill(A, 0, 149, A.G - 115, A.G - 114, A.M.STONE);
    A.p.x = 120.5; A.p.y = A.G - 116; return { tx: 190, ty: A.G - 1 };
  }, ok: function (r) { return r.moves.abseil; } },
  { name: "swing over a gap too wide to leap", want: "there", T: 3000, build: function (A) {
    var M = A.M, G = A.G;
    fill(A, 0, 139, G - 60, G - 1, M.STONE);
    fill(A, 160, A.g.gw - 1, G - 60, G - 1, M.STONE);
    fill(A, 143, 156, G - 100, G - 97, M.STONE);   /* a bar overhead to hook, out over the gap: nothing to hook and climb onto */
    A.p.x = 110.5; A.p.y = G - 61; return { tx: 200, ty: G - 61 };
  }, ok: function (r) { return r.moves.swing; } },
  { name: "abseil through a hole in the floor, the way they are going shut", want: "there", T: 3000, build: function (A) {
    var M = A.M, G = A.G;
    /* a slab a hundred up, with a hole in it, and a wall on it too high and too slippery to rope between them and where
       they are going: down the hole, and back along under the slab */
    fill(A, 0, 149, G - 100, G - 91, M.STONE);
    fill(A, 50, 69, G - 100, G - 91, M.EMPTY);
    fill(A, 140, 149, G - 160, G - 101, M.INERT);
    A.p.x = 110.5; A.p.y = G - 101; return { tx: 190, ty: G - 1 };
  }, ok: function (r) { return r.moves.abseil; } },
  { name: "a way blocked in front of them: the long way round", want: "there", T: 3000, build: function (A) {
    var M = A.M, G = A.G, j;
    /* a tunnel under the floor, in at a hole on the left and out up some steps on the right */
    fill(A, 50, 225, G + 2, G + 12, M.EMPTY);
    fill(A, 50, 57, G, G + 1, M.EMPTY);
    fill(A, 216, 223, G, G + 1, M.EMPTY);
    for (j = 0; j < 7; j++) fill(A, 216 + j, 216 + j, G + 12 - 2 * j, G + 12, M.STONE);
    fill(A, 223, 225, G - 0, G + 12, M.STONE);
    A.p.x = 130.5;
    /* and, with them halfway there, a wall across the floor too high to rope, and slippery at the top */
    A.block = function (t) { if (t === 300) fill(A, 188, 190, G - 60, G - 1, M.INERT); };
    return { tx: 205, ty: G - 1 };
  } },
  { name: "a drop further than any route goes down, onto open ground: they walk off it, as they always did", want: "there", T: 2000, build: function (A) {
    /* (eighty rows of slippery rock: past what a route drops (76), short of what kills (85); nothing to tie a rope to.
       a search that looks everywhere finds no way: walking straight at it does) */
    fill(A, 0, 149, A.G - 80, A.G - 1, A.M.INERT);
    A.p.x = 120.5; A.p.y = A.G - 81; return { tx: 190, ty: A.G - 1 };
  } },
  /* (from pi's reviews: with no way there they walk straight at it, and that must not take them where no route would) */
  { name: "a drain flush with the ground: they stop before its suction reaches them", want: "gaveup", T: 1500, build: function (A) {
    fill(A, 140, 140, A.G, A.G, A.M.DRAIN);
    A.p.x = 101.5; return { tx: 180, ty: A.G - 1 };
  } },
  { name: "a drain flush with the ground: a wandering villager turns back", want: "there", T: 60, build: function (A) {
    fill(A, 140, 140, A.G, A.G, A.M.DRAIN);
    A.p.x = 138.95; A.p.dir = 1; A.p.task = null; A.p.taskCD = 300;
  }, done: function (A) { return A.p.x < 138; } },
  { name: "a drain flush with the ground below a bridge: they cross by the bridge", want: "there", T: 1500, build: function (A) {
    fill(A, 140, 140, A.G, A.G, A.M.DRAIN);
    fill(A, 125, 155, A.G - 20, A.G - 20, A.M.STONE);
    A.p.x = 101.5; return { tx: 180, ty: A.G - 1 };
  }, ok: function (r) { return r.moves.hook; } },
  { name: "a wall with drains along its top, and no way round: they do not jump up onto them, and give it up alive", want: "gaveup", T: 1500, build: function (A) {
    var M = A.M, G = A.G;
    fill(A, 140, 175, G - 8, G - 1, M.INERT);
    fill(A, 140, 175, G - 9, G - 9, M.DRAIN);
    A.p.x = 100.5; return { tx: 200, ty: G - 1 };
  } },
  { name: "a gap with drains along its far side, too wide to leap past them: they do not leap onto them, and give it up alive", want: "gaveup", T: 1500, build: function (A) {
    var M = A.M, G = A.G;
    fill(A, 0, 149, G - 20, G - 1, M.INERT);
    fill(A, 158, 240, G - 20, G - 1, M.INERT);
    fill(A, 158, 185, G - 21, G - 21, M.DRAIN);
    fill(A, 150, 157, G - 1, G - 1, M.DRAIN);
    A.p.x = 120.5; A.p.y = G - 21; return { tx: 210, ty: G - 21 };
  } },
  { name: "a drop further than any route goes down, with a drain where they would land: they do not walk off it", want: "gaveup", T: 1500, build: function (A) {
    fill(A, 0, 149, A.G - 80, A.G - 1, A.M.INERT);
    fill(A, 150, 152, A.G, A.G, A.M.DRAIN);
    A.p.x = 120.5; A.p.y = A.G - 81; return { tx: 190, ty: A.G - 1 };
  } },
  { name: "a step to jump, with a drain hanging high over the top of it: they jump it all the same", want: "there", T: 1500, build: function (A) {
    var M = A.M, G = A.G;
    fill(A, 140, 175, G - 8, G - 1, M.INERT);
    fill(A, 140, 140, G - 16, G - 16, M.DRAIN);
    A.p.x = 100.5; return { tx: 160, ty: G - 9 };
  } },
  { name: "sealed in: no way there at all", want: "gaveup", T: 1200, build: function (A) {
    var M = A.M, G = A.G;
    fill(A, 190, 210, G - 20, G - 1, M.INERT);
    fill(A, 193, 207, G - 17, G - 1, M.EMPTY);
    A.p.x = 100.5; return { tx: 200, ty: G - 1 };
    /* (no route: they walk straight at it, to the wall, as a route search is careful and walking can find more. there,
       no nearer, the next search gives up: the walk is 500 ticks, and master waited 320 more at the wall) */
  }, ok: function (r) { return r.t < 700; } },
  { name: "a crowd sent where nobody can get: each finds out, without each searching the valley over and over", want: "gaveup", T: 1200, n: 6,
    build: function (A) {
    var M = A.M, G = A.G;
    fill(A, 190, 210, G - 20, G - 1, M.INERT);
    fill(A, 193, 207, G - 17, G - 1, M.EMPTY);
    return { tx: 200, ty: G - 1 };
  }, run: function (A, at) {
    var w = A.w, g = A.g, calls = 0, t, x0 = [];
    w.eval("(function () { var f = navFind1; navFind1 = function () { NAV_PROBE.n++; return f.apply(null, arguments); }; })()".replace("NAV_PROBE", "globalThis.__navProbe"));
    globalThis.__navProbe = { n: 0 };
    A.ps.forEach(function (p, k) { p.x = 90.5 + k * 4; p.task = { kind: "explore", x: at.tx, y: at.ty, t: 0, high: 0 }; p.taskCD = 0; });
    for (t = 0; t < 1200 && A.ps.some(function (p) { return p.task && p.task.kind === "explore"; }); t++) { A.ps.forEach(calm); A.sim.step(w, 1); }
    calls = globalThis.__navProbe.n;
    var left = A.ps.filter(function (p) { return p.task && p.task.kind === "explore"; }).length;
    return { how: left ? "timeout" : "gaveup", t: t, x: calls, y: left, note: calls + " searches" };
  }, ok: function (r) { return r.t < 700 && r.x <= 7 * 6; } },
  /* a player's village: a deck burned and came down in ash against the trestle it stands on, the ash slope going up under
     the edge of its floor, and a girder ladder on the far side of the slope. the route has them off the top of the slope
     into the trestle's column, ducking under the floor, and a hook thrown up onto the ash on the deck from there; the
     ground beside held them up a row short, every time, and a hook thrown from a row short never went (paths.ts pathGo).
     in a village with great works going on (and a plain village's finds its way as it always did) */
  { name: "up onto a burned deck from the ash heaped under the edge of it, in a village with great works going on", want: "there", T: 4000, build: function (A) {
    var g = A.g, M = A.M, X0 = 100, Y0 = A.G - DECK_ASH.length, V = { "%": M.ASH, B: M.BRICK, X: M.TRESTLE, H: M.LADDER, D: M.DOOR, E: M.GIRDER, p: M.PLANT };
    DECK_ASH.forEach(function (r, i) {
      for (var c = 0, a = 0; c < r.length; c++) {
        var v = V[r[c]], j = (Y0 + i) * g.gw + X0 + c;
        a = r[c] === "H" ? a + 1 : 0;
        if (v != null) { A.w.sandPlace(g, j, v); if (v === M.LADDER) g.aux[j] = a - 1; }
      }
    });
    g.know.storey = "TEST";   /* (a village with great works going on: wonders.ts wStep) */
    A.p.x = X0 + 44.5; A.p.y = Y0 + DECK_ASH.length - 3;
    return { tx: X0 + 10, ty: Y0 + 13 };
  } },
  { name: "up a step three rows high, and a hook thrown from the top of it, in a village with great works going on", want: "there", T: 3000, build: function (A) {
    var g = A.g, M = A.M, X0 = 100, Y0 = A.G - STEP_HOOK.length, V = { "#": M.STONE, B: M.BRICK, ":": M.SAND };
    STEP_HOOK.forEach(function (r, i) { for (var c = 0; c < r.length; c++) if (V[r[c]] != null) A.w.sandPlace(g, (Y0 + i) * g.gw + X0 + c, V[r[c]]); });
    g.know.storey = "TEST";   /* (a village with great works going on: wonders.ts wStep) */
    A.p.x = X0 + 1.5; A.p.y = A.G - 1;
    return { tx: X0 + 38, ty: Y0 + 4 };
  } },
  { name: "trapped in a pit too deep to climb and too wide to call a shaft", want: "there", T: 9000, build: function (A) {
    var M = A.M, G = A.G;
    fill(A, 90, 99, G - 60, G - 1, M.STONE);
    fill(A, 136, 145, G - 60, G - 1, M.STONE);
    A.p.x = 117.5; A.p.task = null; return null;
  }, done: function (A) { return A.p.x < 88 || A.p.x > 147; } },
  { name: "pReachFind evaluates its predicate at most once per cell", want: "ok", T: 1, build: function (A) {
    var M = A.M, G = A.G;
    fill(A, 60, 120, G - 1, G - 1, M.SAND);
    return { tx: 90, ty: G - 1 };
  }, run: function (A) {
    var w = A.w, g = A.g, p = A.p;
    p.x = 90.5; p.y = A.G - 1;
    var counts = new Uint32Array(g.gw * g.gh), maxSeen = 0, total = 0;
    w.pReachFind(g, p, null, 24, function (gg, x, y) {
      var idx = y * gg.gw + x;
      var c = ++counts[idx];
      if (c > maxSeen) maxSeen = c;
      total++;
      return false;
    }, 3, 2, 200);
    return { how: (total > 0 && maxSeen === 1) ? "ok" : "dup", t: 0, x: maxSeen, y: total, note: "max=" + maxSeen + " total=" + total };
  } },
  { name: "tHeapSpot stops after one exhaustive unreachable search when walled in", want: "ok", T: 1, build: function (A) {
    var M = A.M, G = A.G;
    /* wall the peasant inside a small stone chamber so no heap spot outside is reachable */
    fill(A, 118, 120, G - 40, G - 1, M.INERT);
    fill(A, 150, 152, G - 40, G - 1, M.INERT);
    fill(A, 118, 152, G - 42, G - 40, M.INERT);
    return { tx: 134, ty: G - 1 };
  }, run: function (A) {
    var w = A.w, g = A.g, p = A.p;
    p.x = 134.5; p.y = A.G - 1;
    p.task = { kind: "tidy", lump: true };
    w.eval("globalThis.__heapProbe = { n: 0 }; var _nfh = navFind1; navFind1 = function () { __heapProbe.n++; return _nfh.apply(null, arguments); };");
    w.tHeapSpot(g, p, A.G - 1, false);
    var calls = w.eval("__heapProbe.n");
    return { how: calls <= 2 ? "ok" : "too_many", t: 0, x: calls, y: 0, note: calls + " searches" };
  } }
];

/* one bit of the course, from scratch */
function runOne(sim, c, seed) {
  var A = arena(sim, c.n, seed), at = c.build(A), r;
  if (c.run) r = c.run(A, at);
  else if (c.done) r = watch(A, c.T, c.done);
  else r = go(A, A.p, at.tx, at.ty, c.T, A.block);
  r.name = c.name; r.want = c.want; r.ok = r.how === c.want && (!c.ok || c.ok(r));
  return r;
}
/* no errand: let them be for at most T ticks, and see whether done(A) comes true */
function watch(A, T, done) {
  var p = A.p, t;
  for (t = 0; t < T; t++) {
    A.ps.forEach(calm);
    A.sim.step(A.w, 1);
    if (p.dead) break;
    if (done(A)) return { how: "there", t: t, x: +p.x.toFixed(1), y: +p.y.toFixed(1) };
  }
  return { how: p.dead ? "dead" : "timeout", t: t, x: +p.x.toFixed(1), y: +p.y.toFixed(1) };
}
var SEEDS = [1, 2, 3];

module.exports = function (test, check, sim) {
  COURSE.forEach(function (c) {
    test("nav: " + c.name, function () {
      SEEDS.forEach(function (seed) {
        var r = runOne(sim, c, seed);
        check(r.ok, c.name + " (seed " + seed + "): wanted " + c.want + ", got " + r.how + " at tick " + r.t + " (" + r.x + ", " + r.y + ")" + (r.note ? " " + r.note : "") + (r.moves ? " moves " + Object.keys(r.moves) : ""));
      });
    });
  });
};
module.exports.COURSE = COURSE; module.exports.arena = arena; module.exports.go = go; module.exports.fill = fill; module.exports.runOne = runOne;

if (require.main === module) {
  var sim = require("./sim.js"), only = process.argv[2], bad = 0, seeds = +process.argv[3] || 5, k;
  COURSE.forEach(function (c) {
    if (only && only !== "-" && c.name.indexOf(only) < 0) return;
    var t0 = Date.now(), rs = [], ok = 0, ts = [];
    for (k = 1; k <= seeds; k++) { var r = runOne(sim, c, k); rs.push(r); if (r.ok) { ok++; ts.push(r.t); } }
    if (ok < seeds) bad++;
    var avg = ts.length ? Math.round(ts.reduce(function (a, b) { return a + b; }, 0) / ts.length) : "-";
    var miss = rs.filter(function (r) { return !r.ok; }).map(function (r) { return r.how + "@" + r.t + "(" + r.x + "," + r.y + ")" + (r.moves ? "{" + Object.keys(r.moves) + "}" : ""); });
    console.log((ok === seeds ? "ok    " : "MISS  ") + ok + "/" + seeds + ("      " + avg).slice(-6) + " ticks avg  " + c.name +
                (rs[0].note ? "  [" + rs.map(function (r) { return r.note; }).join(", ") + "]" : "") +
                (miss.length ? "  misses: " + miss.join(" ") : "") + "  [" + (Date.now() - t0) + "ms]");
  });
  console.log(bad ? bad + " missed" : "all made it");
}
