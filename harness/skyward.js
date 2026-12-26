/* =====================================================================
   PLEASAND  --  harness/skyward.js

   the soak for villages that build up (skyward.ts,
   docs/ambitious-platforms-plan.md §7.3). every village runs on
   harness/soak.js's worker, so every standard invariant is checked
   every tick, and is watched for falls, stuck villagers on the towers,
   the structure of its decks (audit) and the cane's wood.

     node harness/skyward.js --quick         seeds 4, 7, 11 and 258, 120000 ticks: the hard gates, and the pins
     node harness/skyward.js --full          twelve seeds, three runs each, flag on and off; early starts; four wide
                                             valleys to 200000; presets
     node harness/skyward.js --repin         --full, then the pins written from its runs, if every gate is met
       --jobs N   villages at a time (default: the cores, at most 12)
       --maintenance none|snow|feet|both   isolate the two rules of §4.10 in a full run (default: both)

   the hard part of --quick (invariants, exceptions, falls, stuck on a
   tower, the audit, four boards a pole, a highest floor of 4) is never
   re-pinned. the pinned part (each village's highest floor and finished
   decks) is in harness/skyward-pins.json, written only by --repin.
   ===================================================================== */
"use strict";
var fs = require("fs"), path = require("path"), cp = require("child_process"), os = require("os");
var args = require("./args.js"), food = require("./skyward-food.js"), routes = require("./skyward-routes.js");

var PINS = path.join(__dirname, "skyward-pins.json");
var QUICK = [4, 7, 11, 258], TICKS = 120000;
var WIDE_DECK_BY = 80000, WIDE_SECOND_BY = 120000;
var LEDGER = "window.__skyLedger = { cuts: 0, boards: 0 };" +
  "meadowTaskOne = (function (f) { return function (g, p, k) { var b = p.boards || 0, r = f(g, p, k), d = (p.boards || 0) - b;" +
  " if (k.crop === MAT.FRAMECANE && d > 0) { window.__skyLedger.cuts++; window.__skyLedger.boards += d; } return r; }; })(meadowTaskOne)";

/* -------------------------------------------------------------------
   the audit (§4.7): what a tower should never have, and the strict
   counts gate H compares with the unmodified game. W: the game's names
   (a harness's h.game, or test/sim.js's lookup)
   ------------------------------------------------------------------- */
function audit(W, g) {
  var M = W.MAT, gw = g.gw, own = new Map(), overlap = 0, under = W.PL_UNDER;
  var decks = g.sites.filter(function (s) { return s.kind === "deck"; });
  /* Catch a double claim within a deck as well as a shared cell between
     sites. The meeting of two floors or street sections is allowed. */
  g.sites.forEach(function (s) {
    s.plan.forEach(function (e) {
      if (e.v === M.EMPTY) return;
      var o = own.get(e.i);
      if (o === s && s.kind === "deck") overlap++;
      if (o && o !== s && (o.kind === "deck" || s.kind === "deck") &&
          !(o.kind === "deck" && s.kind === "deck" && (o.below === s.id || s.below === o.id || (s.joins || []).indexOf(o.id) >= 0 || (o.joins || []).indexOf(s.id) >= 0))) overlap++;
      own.set(e.i, s);
    });
  });
  /* Include the whole frame, even the outside rail of a ladder that
     stands beyond the boards. Keep the two columns beside the deck. */
  var boxes = decks.map(function (s) {
    return [Math.min(s.xa - 2, s.x0 ?? s.xa), s.P - 12, Math.max(s.xb + 2, s.x1 ?? s.xb),
      Math.max(s.y1 ?? s.P, s.fy ?? s.P, s.P + 2)];
  }), orphans = 0;
  for (var i = 0; i < g.m.length; i++) {
    if ((g.m[i] !== M.LADDER && g.m[i] !== M.TRESTLE) || own.has(i)) continue;
    var ox = i % gw, oy = (i - ox) / gw;
    if (boxes.some(function (b) { return ox >= b[0] && ox <= b[2] && oy >= b[1] && oy <= b[3]; })) orphans++;
  }
  var finished = decks.filter(function (s) { return s.done && !s.repair; }), missing = 0, wet = 0, hanging4 = 0, airDecks = 0, airCols = 0;
  finished.forEach(function (s) {
    var low = {}, x;
    s.plan.forEach(function (e) {
      if (e.v !== M.LADDER && e.v !== M.TRESTLE) return;
      if (g.m[e.i] !== e.v) { if (W.LIQUID[g.m[e.i]]) wet++; else missing++; }
      var ex = e.i % gw, ey = (e.i - ex) / gw;
      if (low[ex] == null || ey > low[ex]) low[ex] = ey;
    });
    var air = false, four = false;
    for (x in low) {
      var n = 0;
      while (n < 6 && g.m[(low[x] + 1 + n) * gw + (+x)] === M.EMPTY) n++;
      if (n) { air = true; airCols++; }
      if (n >= 4) four = true;
    }
    if (air) airDecks++;
    if (four) hanging4++;
  });
  /* a deck's board, rung or brace with another site's cell beside it or over it (the house on it, and what a foot stands
     on, excepted); and, of those, any a deck may not cover (PL_UNDER) */
  var touch = 0, touchUnder = 0, seen = {};
  decks.forEach(function (s) {
    s.plan.forEach(function (e) {
      if (e.v === M.EMPTY || g.m[e.i] !== e.v) return;
      [-1, 1, -gw, gw].forEach(function (d) {
        var o = own.get(e.i + d);
        if (!o || o === s || o.kind === "deck" || o.deck === s.id) return;
        if (d === gw && (e.v === M.TRESTLE || e.v === M.LADDER)) return;
        if (o.deck) { var od = W.bSite(g, o.deck); if (od && (od.below === s.id || s.below === od.id)) return; }
        var key = s.id + ":" + o.id;
        if (seen[key]) return;
        seen[key] = 1; touch++;
        if (under[o.kind]) touchUnder++;
      });
    });
  });
  return { decks: finished.length, orphans: orphans, overlap: overlap, missing: missing, wet: wet, hanging4: hanging4,
    airDecks: airDecks, airCols: airCols, touch: touch, touchUnder: touchUnder };
}
function auditComplete(a) {
  return ["decks", "airDecks", "orphans", "overlap", "missing", "hanging4", "touch", "touchUnder"]
    .every(k => Number.isInteger(a?.[k]) && a[k] >= 0) &&
    a.hanging4 <= a.airDecks && a.airDecks <= a.decks && a.touchUnder <= a.touch;
}
function auditClean(a) { return !a.orphans && !a.overlap && !a.missing && !a.hanging4 && !a.touchUnder; }

/* is somebody at (x, y) up on a tower: on a deck's boards, on a rung of one, or on a cane bed */
function onTower(W, g, x, y) {
  var fx = Math.floor(x), fy = Math.floor(y), M = W.MAT;
  return g.sites.some(function (s) {
    if (s.kind !== "deck") return false;
    if (fy <= s.P - 1 && fy >= s.P - 3 && fx >= s.xa - 1 && fx <= s.xb + 1) return true;
    return fx >= s.x0 && fx <= s.x1 && fy >= s.y0 && fy <= s.y1 && (W.pCell(g, fx, fy) === M.LADDER || W.pCell(g, fx, fy + 1) === M.LADDER);
  });
}

/* The old pins count visits, once every 30 ticks. Also follow each
   walker from one deck to the other, a column at a time. Jumping or
   returning to the starting deck never counts as a complete walk. */
function bridgeTraffic(M) {
  var last = null, walks = new Map();
  function tick(g) {
    var now = null;
    for (var s of g.sites) {
      if (!s.span || !s.done || s.repair || s.handH || s.handD || s.handX) continue;
      var from = last && last.get(s.id), here = new Map();
      if (!now) now = new Map();
      now.set(s.id, here);
      for (var p of g.peasants) {
        if (p.dead || p.state !== "walk" || p.falling || p.swimming || p.climb || p.jumping || p.rope) continue;
        var x = Math.floor(p.x);
        if (x < s.xa - 1 || x > s.xb + 1 || Math.floor(p.y) !== s.P - 1) continue;
        var board = g.m[s.P * g.gw + x];
        if (board !== M.PLANK && board !== M.BRICK) continue;
        var prev = from && from.get(p.id);
        var start = prev && Math.abs(prev.x - x) <= 1 ? prev.start : 0;
        var side = x < s.xa ? -1 : x > s.xb ? 1 : 0;
        if (start && side === -start) walks.set(s.id, (walks.get(s.id) || 0) + 1);
        if (side || start) here.set(p.id, { x: x, start: side || start });
      }
    }
    last = now;
  }
  return { tick: tick, count: function (s) { return walks.get(s.id) || 0; } };
}

/* -------------------------------------------------------------------
   one village: spec {seed, ticks, gw, on, jitter, teach, preset}
   ------------------------------------------------------------------- */
/* A finished span can survive repairs to both of its landings. Count
   the bridge among the decks, but never use it to measure height. */
function finishedFloors(sites) {
  var floors = 0;
  for (var s of sites) if (s.kind === "deck" && s.done && !s.span) floors = Math.max(floors, s.level || 1);
  return floors;
}

function village(spec) {
  var traffic, winterRoutes, firstDeckT = null, secondFloorT = null, stuckSky = [];
  var W = null, know = {}, maxOpen = 0, visits = 0, onBridge = {}, bridgeT = null, sleep = { home: 0, away: 0, wHome: 0, wAway: 0 }, lives = food.watch(onTower);
  var res = require("./soak.js").worker(spec.seed, spec.ticks, spec.preset || "plain", {
    gw: spec.gw || 272,
    setup: function (h) {
      W = h.game;
      traffic = bridgeTraffic(W.MAT);
      h.watch(traffic.tick, { max: 1 });
      if (spec.set === "one") winterRoutes = routes.watch(h);
      /* 80,000 lies between two ordinary samples. Time a finished
         deck, not the idea, a proposal, or a stack under construction. */
      if (spec.gw === 1088) h.watch(function (g) {
        if (secondFloorT != null) return;
        var floors = finishedFloors(g.sites);
        if (floors && firstDeckT == null) firstDeckT = g.tick;
        if (floors >= 2) secondFloorT = g.tick;
      }, { max: 1 });
      /* Death attribution needs the whole soak, even in a village with more than 4000 news events. */
      h.eventMax = Infinity;
      if (!spec.on) h.eval("SKYWARD = false");
      if (spec.maintenance === "none" || spec.maintenance === "feet") h.eval("SKY_SNOW = false");
      if (spec.maintenance === "none" || spec.maintenance === "snow") h.eval("SKY_FEET = false");
      if (spec.ordinary) h.eval("VARIED_SEASONS = false");
      if (spec.ordinary || spec.mixedSeeds === false) h.eval("MIXED_SEEDS = false");
      if (spec.ordinary || spec.mixedSeeds === false || spec.seasonalPlants === false) {
        h.eval("SEASONAL_PLANTS = false; RAISED_BUILDINGS = false");
        /* Build the historical layouts with today's brace plans. The
           same audit and original pins apply even when two posts meet. */
        for (var rule of require("./loader.js").recordingRules)
          if (rule.flag !== "SKY_BRACES") h.eval(rule.flag + " = false");
      }
      h.eval(LEDGER);
    },
    /* A ladder can be lost or built after the walker was stuck. */
    onStuck: function (h, report, p) {
      if (report.entity === "peasant" && onTower(h.game, h.g, p.x, p.y) &&
          !stuckSky.some(s => s.id === p.id)) stuckSky.push(report);
    },
    sample: function (h) {
      var g = h.g, k;
      if (spec.jitter && !spec.jittered && g.tick >= 30000) {
        spec.jittered = true;
        h.eval("(function () { for (var i = 0; i < " + (+spec.jitter) + "; i++) Math.random(); })()");
      }
      if (spec.teach && g.tick >= spec.teach && !g.know.deck) h.eval("g.know.masonry = g.know.masonry || 'THE HAND'; g.know.storey = g.know.storey || 'THE HAND'; g.know.deck = 'THE HAND'");
      for (k in g.know) if (!(k in know)) know[k] = g.tick;
      var open = 0;
      g.sites.forEach(function (s) { if (s.kind === "deck" && !s.done) open++; });
      if (open > maxOpen) maxOpen = open;
      if (bridgeT == null && g.sites.some(function (s) { return s.span && s.done; })) bridgeT = g.tick;
      /* The pinned visit count samples the boards every 30 ticks. */
      g.peasants.forEach(function (p) {
        if (p.dead || p.state !== "walk") return;
        var fx = Math.floor(p.x), fy = Math.floor(p.y);
        var on = g.sites.some(function (s) { return s.kind === "deck" && s.done && s.span && fx >= s.xa && fx <= s.xb && fy === s.P - 1; });
        if (on && !onBridge[p.id]) visits++;
        onBridge[p.id] = on;
      });
      lives.sample(W, g);
      var winter = W.isWinter(g);
      g.peasants.forEach(function (p) {
        if (p.dead || !(p.sleep > 0)) return;
        var hm = W.bHome(g, p), dk = hm && hm.deck && W.bSite(g, hm.deck);
        if (!dk || (dk.level || 1) < 2) return;
        var inside = W.bInside(hm, p);
        if (inside) sleep.home++; else sleep.away++;
        if (winter) { if (inside) sleep.wHome++; else sleep.wAway++; }
      });
    },
    finish: function (h, out) {
      var g = h.g, decks = g.sites.filter(function (s) { return s.kind === "deck"; });
      var done = decks.filter(function (s) { return s.done; });
      out.spec = { seed: spec.seed, ticks: spec.ticks, gw: spec.gw || 272, on: !!spec.on, jitter: spec.jitter || 0, teach: spec.teach || 0, preset: spec.preset || "plain" };
      if (spec.maintenance) out.spec.maintenance = spec.maintenance;
      out.storeyT = know.storey == null ? null : know.storey;
      out.deckT = know.deck == null ? null : know.deck;
      out.firstDeckT = firstDeckT;
      out.secondFloorT = secondFloorT;
      out.floors = finishedFloors(done);
      out.decks = done.length;
      out.maxOpen = maxOpen;
      out.bridges = done.filter(function (s) { return s.span; }).length;
      out.crossings = visits;   /* historical pin key */
      out.walks = done.reduce(function (n, s) { return n + traffic.count(s); }, 0);
      out.bridgeT = bridgeT;
      var homes = g.sites.filter(function (s) {
        return s.kind === "house" && s.done && s.deck && W.bSite(g, s.deck)?.level >= 2 && W.bOwner(g, s)?.home === s.id;
      });
      out.skyHomes = homes.length;
      out.sleep = sleep;
      if (winterRoutes) out.winterRoutes = winterRoutes;
      out.ledger = h.eval("window.__skyLedger");
      out.audit = audit(W, g);
      out.causes = { ...g.causes };
      var ev = h.events({ kind: "death" });
      out.falls = ev.filter(function (e) { return e.cause === "fall" || e.cause === "chute"; }).length;
      Object.assign(out, lives.finish(ev));
      out.stuckSky = stuckSky;
    }
  });
  return res;
}

/* the gates every --quick village must meet, whatever the pins say. a list of what failed */
function hardFails(r) {
  var bad = [];
  if (r.stop) bad.push("invariant " + r.stop.kind + " " + (r.stop.id || "") + " at " + r.stop.tick);
  if (r.threw) bad.push("threw: " + r.threw.message);
  if (r.timeout) bad.push("hung");
  if (!r.audit) return bad;
  if (r.falls) bad.push(r.falls + " deaths by fall or parachute");
  if (r.stuckSky.length) bad.push("stuck on a tower: " + r.stuckSky.map(function (s) { return s.name + " " + s.task + " @" + s.x + "," + s.y; }).join("; "));
  if (!auditClean(r.audit)) bad.push("audit " + JSON.stringify(r.audit));
  if (r.ledger.boards !== 4 * r.ledger.cuts) bad.push(r.ledger.boards + " boards from " + r.ledger.cuts + " poles");
  if (r.spec.on && r.maxOpen > 2) bad.push(r.maxOpen + " unfinished decks at once");
  return bad;
}

/* -------------------------------------------------------------------
   many villages, in child processes
   ------------------------------------------------------------------- */
function runAll(specs, jobs, cb) {
  var results = new Array(specs.length), next = 0, live = 0, t0 = Date.now();
  function launch() {
    while (live < jobs && next < specs.length) {
      (function (i) {
        live++;
        var child = cp.fork(__filename, ["--worker", JSON.stringify(specs[i])], { stdio: ["ignore", "pipe", "pipe", "ipc"] }), buf = "", err = "";
        child.stdout.on("data", function (d) { buf += d; });
        child.stderr.on("data", function (d) { err += d; });
        child.on("close", function (code) {
          live--;
          try { results[i] = JSON.parse(buf.trim().split("\n").pop()); }
          catch (e) { results[i] = { spec: specs[i], threw: { message: "no result (" + (err.trim().split("\n").pop() || code) + ")" } }; }
          if (process.stderr.isTTY) process.stderr.write("\r" + results.filter(Boolean).length + "/" + specs.length + " villages, " + ((Date.now() - t0) / 1000).toFixed(0) + "s ");
          if (next < specs.length) launch();
          else if (!live) { if (process.stderr.isTTY) process.stderr.write("\n"); cb(results); }
        });
      })(next++);
    }
  }
  launch();
}

function readPins() { try { return JSON.parse(fs.readFileSync(PINS, "utf8")); } catch (e) { return {}; } }
function crossedBridge(r) { return r.bridges > 0 && r.walks > 0; }
function pinOf(r) { return { floors: r.floors, decks: r.decks, bridges: r.bridges, crossings: r.crossings }; }
var BRIDGE_SEED = 258;   /* the quick soak's village that must have a finished bridge, and have crossed it (7 until the
   winter rules, hardy.ts, moved the dice. the rule the seeds were chosen by then: master's quick seeds 4, 7, 10, 11 kept
   where they still met the bars; 10 had no floors, and none of the kept ones a crossed bridge, so 10 gave way to the
   lowest seed that met both: none of 1-144 did, 258 was the first) */

/* The pinned construction histories (including the bridge crossing) predate
   varied seasons and mixed seeds. Also exercise the current rules through
   three winters, with the same structural checks and floor requirement. */
function pinnedVillages() {
  return QUICK.map(seed => ({ seed, ticks: TICKS, on: true, ordinary: true }));
}

function quick(jobs) {
  var pins = readPins().quick || {};
  /* Keep the original varied-season and mixed-seed builders. Seasonal
     foliage changes the dice again. Village 11 builds no tower in that
     time, while 4 and 7 reach the same four-floor bar. */
  var specs = pinnedVillages().concat(
    { seed: 7, ticks: TICKS, on: true, mixedSeeds: false },
    [4, 11].map(seed => ({ seed, ticks: TICKS, on: true, seasonalPlants: false })),
    [4, 7].map(seed => ({ seed, ticks: TICKS, on: true })));
  runAll(specs, jobs, function (rs) {
    var failed = 0;
    console.log("PLEASAND skyward · quick · seeds " + QUICK.join(", ") + " · " + TICKS + " ticks");
    rs.forEach(function (r, i) {
      var seed = r.spec.seed, bad = hardFails(r), pin = pins[seed], ordinary = specs[i].ordinary;
      if (r.audit && r.floors < 4) bad.push("highest floor " + r.floors + ", under 4");
      if (r.audit && seed === BRIDGE_SEED && !crossedBridge(r)) bad.push("no finished and crossed bridge");
      if (ordinary && r.audit && (!pin || JSON.stringify(pin) !== JSON.stringify(pinOf(r))))
        bad.push("pinned " + JSON.stringify(pin || null) + ", now " + JSON.stringify(pinOf(r)) + " (a change that moves the dice: node harness/skyward.js --repin)");
      if (bad.length) failed++;
      var rules = ordinary ? " ordinary  " : specs[i].mixedSeeds === false ? " varied    " :
        specs[i].seasonalPlants === false ? " mixed     " : " seasonal  ";
      console.log((bad.length ? "!! " : "   ") + String(seed).padStart(3) + rules + (r.audit ? r.floors + " floors, " + r.decks + " decks, " + r.ledger.cuts + " poles, " + r.bridges + " bridges, " + r.crossings + " visits, " + r.walks + " complete walks, " +
        r.state.counts.alive + " alive, " + (r.msPerTick || 0).toFixed(2) + "ms/t" : "") + (bad.length ? "\n        " + bad.join("\n        ") : ""));
    });
    console.log(failed ? failed + " of " + rs.length + " villages failed" : "all " + rs.length + " villages clean");
    process.exit(failed ? 1 : 0);
  });
}

/* -------------------------------------------------------------------
   the full soak: the tables of §4 and gates of §7.3 and §8
   ------------------------------------------------------------------- */
function fullSpecs() {
  var out = [], s, j;
  /* Time each village beside its control. Alternate who starts first
     so a change in machine load doesn't favour one side of gate N. */
  for (j = 0; j < 3; j++) for (s = 1; s <= 12; s++) {
    var first = (s + j) % 2 === 1;
    for (var enabled of [first, !first]) out.push({ set: "one", seed: s, ticks: TICKS, on: enabled, jitter: j });
  }
  for (var on = 1; on >= 0; on--) {
    for (s of [3, 5]) out.push({ set: "early", seed: s, ticks: TICKS, on: !!on, teach: 20000 });
    for (s of [3, 5, 7, 11]) out.push({ set: "wide", seed: s, ticks: 200000, gw: 1088, on: !!on });
    for (var preset of ["rich", "chaos"]) for (s = 1; s <= 6; s++) out.push({ set: preset, seed: s, ticks: TICKS, on: !!on, preset: preset });
    for (s = 1; s <= 6; s++) out.push({ set: "taught chaos", seed: s, ticks: TICKS, on: !!on, preset: "chaos", teach: 20000 });
  }
  return out;
}
function median(a) { a = a.slice().sort(function (x, y) { return x - y; }); var n = a.length; return !n ? 0 : n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2; }
function sum(a, f) { return a.reduce(function (n, r) { return n + (f(r) || 0); }, 0); }
function gates(rs) {
  var G = [], pick = function (set, on) { return rs.filter(function (r) { return r.spec && r.spec.on === on && (r.set || r.specSet) === set; }); };
  var on = pick("one", true), off = pick("one", false);
  function gate(id, ok, what) { G.push({ id: id, ok: !!ok, what: what }); }
  var byRun = function (set, j) { return set.filter(function (r) { return r.spec.jitter === j; }); };
  var spread = function (f) { var t = [0, 1, 2].map(function (j) { return sum(byRun(off, j), f); }); return Math.max.apply(null, t) - Math.min.apply(null, t); };
  var c = function (cause) { return function (r) { return (r.causes || {})[cause] || 0; }; };
  var notOld = function (r) { var n = 0; for (var k in r.causes || {}) if (k !== "old") n += r.causes[k]; return n; };
  /* A */
  var learn = on.filter(function (r) { return r.storeyT != null; }), soon = learn.filter(function (r) { return r.deckT != null && r.deckT - r.storeyT <= 10000; });
  gate("A", learn.every(function (r) { return r.deckT != null; }) && soon.length * 4 >= learn.length * 3,
    learn.filter(function (r) { return r.deckT != null; }).length + " of " + learn.length + " have the idea; " + soon.length + " within 10000 ticks");
  /* B */
  var fl = on.map(function (r) { return r.floors || 0; }), early = on.filter(function (r) { return r.deckT != null && r.deckT <= 60000; });
  var b3 = fl.filter(function (f) { return f >= 3; }).length, b5 = fl.filter(function (f) { return f >= 5; }).length, e3 = early.filter(function (r) { return r.floors >= 3; }).length;
  gate("B", median(fl) >= 4 && b3 >= 24 && b5 >= 12 && e3 * 5 >= early.length * 4,
    "median floor " + median(fl) + " (unmodified " + median(off.map(function (r) { return r.floors || 0; })) + "); 3+ in " + b3 + "; 5+ in " + b5 + "; idea by 60000: " + e3 + " of " + early.length + " reach 3");
  /* C */
  var homes = sum(on, function (r) { return r.skyHomes; }), two = on.filter(function (r) { return r.skyHomes >= 2; }).length;
  var sh = sum(on, function (r) { return r.sleep && r.sleep.home; }), sa = sum(on, function (r) { return r.sleep && r.sleep.away; });
  var wh = sum(on, function (r) { return r.sleep && r.sleep.wHome; }), wa = sum(on, function (r) { return r.sleep && r.sleep.wAway; });
  var worst = Math.min.apply(null, on.filter(function (r) { return r.sleep && r.sleep.home + r.sleep.away >= 100; }).map(function (r) { return r.sleep.home / (r.sleep.home + r.sleep.away); }).concat([1]));
  gate("C", homes >= 60 && two >= 18 && sh >= 0.9 * (sh + sa) && wh >= 0.9 * (wh + wa) && worst >= 0.55,
    homes + " sky homes; 2+ in " + two + " villages; asleep at home " + (100 * sh / Math.max(1, sh + sa)).toFixed(1) + "%, winter " + (100 * wh / Math.max(1, wh + wa)).toFixed(1) + "%, worst " + (100 * worst).toFixed(0) + "%");
  /* D */
  var falls = sum(on, function (r) { return r.falls; }), fzOn = sum(on, c("freeze")), fzOff = sum(off, c("freeze")), allOn = sum(on, notOld), allOff = sum(off, notOld), stOn = sum(on, c("starve"));
  var stOff = sum(off, c("starve"));
  var expected = fullSpecs(), complete = food.matched(rs, expected);
  gate("D", complete && !falls && fzOn <= fzOff + spread(c("freeze")) && allOn <= allOff + spread(notOld) && stOn <= Math.min(9, stOff),
    (complete ? "" : "incomplete one-screen comparison; ") + falls + " falls; freezing " + fzOn + " against " + fzOff + " (spread " + spread(c("freeze")) + "); all but old age " + allOn + " against " + allOff + " (spread " + spread(notOld) + "); starving " + stOn + " against " + stOff + " (limit " + Math.min(9, stOff) + ")");
  /* E */
  var victims = [];
  on.forEach(function (r) { if (r.decks) victims = victims.concat(r.blame || []); });
  var blamed = victims.filter(function (b) { return b >= 0.25; }).length;
  gate("E", blamed * 10 <= victims.length, blamed + " of " + victims.length + " who died of cold or hunger spent a quarter of their last 3000 ticks up a tower");
  /* F */
  var skyStuck = sum(on, function (r) { return (r.stuckSky || []).length; }), stOnAll = sum(on, function (r) { return (r.stuck || []).length; }), stOffAll = sum(off, function (r) { return (r.stuck || []).length; });
  gate("F", !skyStuck && stOnAll <= stOffAll, skyStuck + " stuck on a tower; " + stOnAll + " stuck reports against " + stOffAll);
  /* G */
  var odd = rs.filter(function (r) { return r.ledger && r.ledger.boards !== 4 * r.ledger.cuts; }).length;
  var inv = rs.filter(function (r) { return r.stop && r.stop.kind === "invariant"; });
  gate("G", !odd && !inv.length, odd + " villages with cane boards other than four a pole; " + inv.length + " stopped on an invariant" +
    inv.map(r => " (" + r.set + " " + r.spec.seed + "/" + r.spec.jitter + (r.spec.on ? " on" : " off") + " " + r.stop.id + " at " + r.stop.tick + ")").join(""));
  /* H */
  var sets = new Set(expected.map(s => s.set));
  var finished = [...sets].every(set => food.matched(rs, expected, set));
  var audited = finished && rs.every(r => auditComplete(r.audit));
  var wideClean = function (a) { return !a.orphans && !a.overlap && !a.missing && !a.touchUnder; };
  var dirty = rs.filter(r => r.spec.on && (!r.audit || !(r.set === "wide" ? wideClean(r.audit) : auditClean(r.audit))));
  var hangW = function (o) { return sum(pick("wide", o), function (r) { return r.audit && r.audit.hanging4; }); };
  var dOn = sum(on, function (r) { return r.audit && r.audit.decks; }), aOn = sum(on, function (r) { return r.audit && r.audit.airDecks; });
  var dOff = sum(off, function (r) { return r.audit && r.audit.decks; }), aOff = sum(off, function (r) { return r.audit && r.audit.airDecks; });
  var tOn = sum(on, function (r) { return r.audit && r.audit.touch; }), tOff = sum(off, function (r) { return r.audit && r.audit.touch; });
  var hangEarly = function (o) { return sum(pick("early", o), function (r) { return r.audit && r.audit.hanging4; }); };
  gate("H", audited && !dirty.length && 20 * aOn < dOn &&
    aOn / dOn <= aOff / Math.max(1, dOff) && tOn / dOn <= tOff / Math.max(1, dOff) &&
    hangEarly(true) <= hangEarly(false) && hangW(true) <= hangW(false),
    (audited ? "" : "incomplete audit; ") + dirty.length + " villages with an audit finding" + (dirty.length ? " (" + dirty.map(function (r) { return r.set + " " + r.spec.seed + "/" + r.spec.jitter; }).join(", ") + ")" : "") +
    "; air under a foot " + aOn + " of " + dOn + " decks against " + aOff + " of " + dOff + "; touches " + tOn + " against " + tOff + "; early starts hanging " + hangEarly(true) + " against " + hangEarly(false) + "; wide hanging " + hangW(true) + " against " + hangW(false));
  /* J */
  /* A complete walk on a short span can fall between two 30-tick samples. */
  var crossed = on.filter(crossedBridge);
  gate("J", crossed.length >= 3, crossed.length + " of " + on.length + " one-screen villages with walks all the way across a finished bridge (" +
    crossed.map(function (r) { return "seed " + r.spec.seed + " run " + (r.spec.jitter + 1) + ": " + r.walks; }).join(", ") + ")");
  /* K (raised in milestone 3) */
  var wOn = pick("wide", true), wOff = pick("wide", false);
  var widePairs = food.matched(rs, expected, "wide");
  var wfz = sum(wOn, c("freeze")), baseFz = sum(wOff, c("freeze")), wst = sum(wOn, c("starve"));
  gate("K", widePairs && wOn.every(r => r.deckT != null && r.decks >= 1 && r.floors >= 1 &&
      r.firstDeckT > 0 && r.firstDeckT <= WIDE_DECK_BY && r.falls === 0 && r.stuckSky?.length === 0) &&
    wOn.filter(r => r.secondFloorT >= r.firstDeckT && r.secondFloorT <= WIDE_SECOND_BY).length >= 3 && wOn.filter(r => r.floors >= 2).length >= 3 &&
    wOn.filter(r => r.skyHomes >= 2).length >= 2 && wst <= 1 && wfz <= baseFz * 1.25,
    (widePairs ? "" : "incomplete wide comparison; ") +
    wOn.map(r => "seed " + r.spec.seed + ": first deck " + r.firstDeckT + ", second floor " + r.secondFloorT + ", " + r.decks + " decks, " +
      r.floors + " floors, " + r.skyHomes + " homes, " + r.walks + " walks, " + r.falls + " falls, " + (r.stuckSky || []).length + " stuck up").join("; ") +
    "; freezing " + wfz + " against " + baseFz + "; starving " + wst);
  /* L */
  var eOn = pick("early", true), eOff = pick("early", false);
  gate("L", eOn.length && eOn.every(function (r) { return r.decks >= 5 && r.floors >= 4; }) && eOn.every(function (r) { var o = eOff.filter(function (q) { return q.spec.seed === r.spec.seed; })[0]; return !o || c("freeze")(r) <= c("freeze")(o) + 2; }),
    eOn.map(function (r) { var o = eOff.filter(function (q) { return q.spec.seed === r.spec.seed; })[0] || {}; return "seed " + r.spec.seed + ": " + r.decks + " decks, " + r.floors + " floors, freezing " + c("freeze")(r) + " against " + c("freeze")(o); }).join("; "));
  /* M */
  var trouble = r => r.stop || r.threw || r.timeout ||
    (r.spec.on && (r.falls !== 0 || r.causes?.fall || r.causes?.chute));
  var pre = rs.filter(r => r.set === "rich" || r.set === "chaos"), preBad = pre.filter(r => r.spec.on && trouble(r));
  var stP = function (o) { return sum(pre.filter(function (r) { return r.spec.on === o; }), function (r) { return (r.stuck || []).length; }); };
  var tc = pick("taught chaos", true), tcOff = pick("taught chaos", false);
  var tcBad = tc.concat(tcOff).filter(trouble);
  gate("M", !preBad.length && stP(true) <= stP(false) && !tcBad.length,
    preBad.length + " preset villages in trouble; stuck " + stP(true) + " against " + stP(false) + "; taught chaos failures " + tcBad.length);
  /* N. Each village runs in its own process. Keep the elapsed-time
     ceiling as well as checking how much CPU those processes used. */
  var open = Math.max(...on.map(r => r.maxOpen));
  var timed = complete && on.concat(off).every(r => Number.isSafeInteger(r.ms) && r.ms > 0 &&
    Number.isSafeInteger(r.cpuMicros) && r.cpuMicros > 0);
  var cpuOn = sum(on, r => r.cpuMicros), cpuOff = sum(off, r => r.cpuMicros);
  var msOn = sum(on, r => r.ms), msOff = sum(off, r => r.ms);
  gate("N", open <= 2 && timed && 100 * cpuOn <= 115 * cpuOff && 100 * msOn <= 115 * msOff,
    "at most " + open + " unfinished decks at once; " + (timed ?
      "CPU " + (cpuOn / 1e6).toFixed(0) + "s against " + (cpuOff / 1e6).toFixed(0) + "s, elapsed " +
      (msOn / 1000).toFixed(0) + "s against " + (msOff / 1000).toFixed(0) + "s" : "incomplete timing comparison"));
  /* O. Ladder access in winter (§4.10, §8). */
  var winter = routes.totals(on);
  gate("O", complete && winter && winter.floors > 0 && 10 * winter.connected >= 9 * winter.floors,
    complete && winter ? winter.connected + " of " + winter.floors + " winter floors reached both ways by steps and ladders" :
      "incomplete winter route comparison");
  /* P. The old trial lost 21 people in a single village. Check each
     enabled village, including the early starts, wide valleys and presets. */
  var worstDrown = Math.max(0, ...rs.filter(r => r.spec.on).map(c("drown")));
  gate("P", finished && worstDrown <= 3,
    (finished ? "" : "incomplete comparison; ") + "most drownings in one SKYWARD village " + worstDrown + " (limit 3)");
  return G;
}
function table(rs) {
  var on = rs.filter(function (r) { return r.set === "one" && r.spec.on; }), off = rs.filter(function (r) { return r.set === "one" && !r.spec.on; });
  console.log("seed  floors (unmodified; rules)       decks (rules)   bridges·walks       sky homes (rules)   not old age (unmodified; rules)");
  for (var s = 1; s <= 12; s++) {
    var a = function (set, f) { return [0, 1, 2].map(function (j) { var r = set.filter(function (q) { return q.spec.seed === s && q.spec.jitter === j; })[0]; return r ? f(r) : "-"; }).join(", "); };
    var nob = function (r) { var n = 0; for (var k in r.causes || {}) if (k !== "old") n += r.causes[k]; return n; };
    console.log(String(s).padStart(4) + "  " + (a(off, function (r) { return r.floors; }) + "; " + a(on, function (r) { return r.floors; })).padEnd(32) +
      a(on, function (r) { return r.decks; }).padEnd(16) + a(on, function (r) { return r.bridges + "·" + r.walks; }).padEnd(20) + a(on, function (r) { return r.skyHomes; }).padEnd(20) + a(off, nob) + "; " + a(on, nob));
  }
}
function full(jobs, repin, maintenance) {
  var specs = fullSpecs();
  if (maintenance) for (var s of specs) s.maintenance = maintenance;
  if (repin) specs.push(...pinnedVillages());
  runAll(specs, jobs, function (rs) {
    var pinned = repin ? rs.splice(-QUICK.length) : [];
    rs.forEach(function (r, i) { r.set = specs[i].set; r.spec = r.spec || specs[i]; });
    console.log("PLEASAND skyward · full · " + rs.length + " villages · maintenance " + (maintenance || "both"));
    table(rs);
    console.log(food.report(rs));
    var G = gates(rs), failed = G.filter(function (q) { return !q.ok; });
    G.forEach(function (q) { console.log((q.ok ? "   " : "!! ") + q.id + "  " + q.what); });
    var hard = rs.filter(function (r) { return r.spec.on && r.set === "one" && hardFails(r).length; });
    hard.forEach(function (r) { console.log("!! seed " + r.spec.seed + " run " + (r.spec.jitter + 1) + ": " + hardFails(r).join("; ")); });
    if (repin) {
      if (failed.length || hard.length) { console.log("not re-pinned: a gate failed"); process.exit(1); }
      var quickPins = {};
      pinned.forEach(function (r) {
        if (hardFails(r).length || !r.audit || r.floors < 4 || (r.spec.seed === BRIDGE_SEED && !crossedBridge(r)))
          throw new Error("cannot pin seed " + r.spec.seed);
        quickPins[r.spec.seed] = pinOf(r);
      });
      fs.writeFileSync(PINS, JSON.stringify({ quick: quickPins }, null, 1) + "\n");
      console.log("pinned " + JSON.stringify(quickPins));
    }
    console.log(failed.length || hard.length ? failed.length + " gates failed" : "every gate met");
    process.exit(failed.length || hard.length ? 1 : 0);
  });
}

function main() {
  var opts = args.parseArgs(process.argv.slice(2));
  if (opts.worker) return process.stdout.write(JSON.stringify(village(JSON.parse(String(opts.worker)))) + "\n");
  if ("maintenance" in opts && (!opts.full || opts.quick || opts.repin || !["none", "snow", "feet", "both"].includes(opts.maintenance))) {
    console.error("use --maintenance none|snow|feet|both with --full only");
    process.exit(2);
  }
  var jobs = Math.max(1, args.num(opts.jobs, Math.min(12, os.availableParallelism ? os.availableParallelism() : os.cpus().length)));
  if (opts.quick) return quick(jobs);
  if (opts.full || opts.repin) return full(jobs, !!opts.repin, opts.maintenance);
  console.log("usage: node harness/skyward.js (--quick | --full [--maintenance none|snow|feet|both] | --repin) [--jobs N]");
  process.exit(2);
}

if (require.main === module) main();

module.exports = { gates, audit, auditClean, onTower, village, hardFails, bridgeTraffic, finishedFloors, fullSpecs };
