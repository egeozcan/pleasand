/* =====================================================================
   PLEASAND  --  harness/harness.js

   a steering wheel for a game with no screen.

   one object that loads the game headless, steps it a tick at a time,
   paints, throws peasants, reads the whole world back, and — when you
   are chasing something — traces values, stops on a condition, rewinds,
   profiles, checks invariants and hands you a reproducible scenario.

     var h = open({ seed: 7 });
     h.until("g.rip > 0");          // play until somebody dies
     h.describe();                   // what, where, who
     h.back(10);                     // ten ticks before it happened
     h.watch("g.rip"); h.step(20); h.traceReport();   // and watch it again

   nothing here renders. there is no canvas, no audio, and the clock only
   moves when the harness says so, which is what makes a run repeatable.
   ===================================================================== */
"use strict";
var fs = require("fs");
var loader = require("./loader.js");
var snap = require("./snapshot.js");
var view = require("./inspect.js");
var png = require("./png.js");

var PHASES = ["sandPaint", "toolHold", "sandStep", "partStep", "turfStep", "plantStep", "peasantsStep", "ducksStep", "heatStep"];
var TICK_MS = 1000 / 60;
var DEFAULT_HISTORY = 24;
var EVENT_MAX = 4000;

function open(opts) { return new Harness(opts); }

function Harness(opts) {
  opts = opts || {};
  this.host = {};
  this.gw = opts.gw || (typeof process !== "undefined" && +process.env.PLEASAND_GW) || 272;   /* (PLEASAND_GW=1088: every harness wide) */
  /* (opts.root: another checkout's game, run by this harness: bench.js, same.js) */
  this.loaded = loader.loadGame({ seed: opts.seed == null ? 1 : opts.seed, startTime: opts.startTime || 0, host: this.host, gw: this.gw, root: opts.root });
  this._eval = this.loaded.eval;
  if (opts.leafRoofs) this._eval("HUT_THATCH = false");
  if (opts.meadows === false) loader.usePreMeadowRules(this._eval);
  if (!this.loaded.boot()) throw new Error("harness: the game did not boot (no DOMContentLoaded handler)");
  this.g = this._eval("g");
  this._eval("SAVE_J.on = false");   /* the browser's save journal: the harness keeps its own log */
  this.origin = null;                /* set when the village came from a save file */
  this.seed = this.loaded.seed;
  this.ticks = 0;
  this.recording = opts.record !== false;
  this.ops = [];
  this.eventLog = [];
  this.eventMax = EVENT_MAX;
  this.achSeen = Object.create(null);
  this.watches = [];
  this.breaks = [];
  this.invariants = [];
  this.checkpointList = [];
  this.lastError = null;
  this._replaying = false;
  this._profOn = false;
  this._profTotals = {};
  this._profStart = 0;
  this._hist = { on: false, every: 1, max: 0, frames: [] };
  this.trail = [];
  this._trailOn = opts.trail !== false;
  this._trailTick = -1;
  this._refresh();

  var self = this;
  this.host.onHook = function (tag, args) { self._onHook(tag, args); };
  this.host.cpu = function () { return Number(process.hrtime.bigint()) / 1e6; };
  this.host.prof = { add: function (name, ms) {
    var t = self._profTotals[name] || (self._profTotals[name] = { ms: 0, calls: 0 });
    t.ms += ms; t.calls++;
  } };
  this.host.profWrap = function (orig, name) {
    return function () {
      var t0 = self.host.cpu();
      var r = orig.apply(null, arguments);
      self.host.prof.add(name, self.host.cpu() - t0);
      return r;
    };
  };
  this.host.orig = {};

  this._hookEvents();

  var ev = this._eval;
  this.game = new Proxy({}, {
    get: function (t, k) {
      if (typeof k === "symbol" || k === "then" || k === "toJSON" || k === "inspect") return undefined;
      return ev(String(k));
    },
    has: function () { return true; }
  });
}

/* -------------------------------------------------------------------
   1. THE BASICS: names, expressions, the dice, the clock
   ------------------------------------------------------------------- */
Harness.prototype._refresh = function () {
  this._update = this._eval("gameUpdate");
  this._trailRow = this._eval("saveTrailRow");
  this.mat = this._eval("MAT");
  this.matName = this._eval("MAT_NAME");
  this.pick = this._eval("PICK");
  this.P_HATS = this._eval("P_HATS");
  this.IDEAS = this._eval("IDEAS");
  this.VW = this._eval("VW");
  this.PANEL = this._eval("PANEL");
  this.CELL = this._eval("CELL");
  this.PLAY_Y = this._eval("PLAY_Y");
  this.NMAT = this._eval("NMAT");
  this._matTable = null;
  return this;
};

/* anything in any script, by name: h.fn("mPlanMine") */
Harness.prototype.fn = function (name) { return this._eval(name); };
Harness.prototype.api = Harness.prototype.fn;

/* an expression, evaluated in the game's own scope: h.eval("g.rip") */
Harness.prototype.eval = function (expr) { return this._eval(String(expr)); };

/* an expression as a reusable function of (g, harness, tick) */
Harness.prototype.compile = function (expr) {
  return this._eval("(function (g, h, tick) { return (" + String(expr) + "); })");
};

Harness.prototype.get = function (path) { return this._eval(String(path)); };
Harness.prototype.set = function (path, value) {
  var args = { path: String(path), value: value };
  if (args.path === "VARIED_SEASONS" || args.path === "MIXED_SEEDS" || args.path === "SEASONAL_PLANTS" ||
      args.path === "RAISED_BUILDINGS" || loader.recordingRules.some(r => r.flag === args.path)) args.before = this._eval(args.path);
  this._op("set", args);
  return this._doSet(path, value);
};
Harness.prototype._doSet = function (path, value) {
  this._eval(String(path) + " = " + JSON.stringify(value));
  return this;
};

Harness.prototype.rng = function () { return this.loaded.rng.state; };
Harness.prototype.setRng = function (state) { this.loaded.rng.state = state; return this; };

Harness.prototype.time = function () { return this.g.t; };
Harness.prototype.sandTick = function () { return this.g.tick; };

/* an exact fingerprint of the simulation: the grid, the dice, the people.
   two runs that lead to the same hash are the same run (~3ms) */
Harness.prototype.hash = function () {
  var g = this.g, h = 0x811c9dc5;
  function mix(x) { h = Math.imul(h ^ (x | 0), 16777619) >>> 0; }
  function mixArr(a) { for (var i = 0; i < a.length; i++) mix(a[i]); }
  function mixF(a) { mixArr(new Uint32Array(a.buffer, a.byteOffset, a.length)); }
  function mixStr(s) { for (var i = 0; i < s.length; i++) mix(s.charCodeAt(i)); }
  mixArr(g.m); mixArr(g.aux); mixArr(g.sh); mixArr(g.vy); mixArr(g.stamp); mixF(g.T); mixF(g.lat);
  if (g.bmark) mixArr(g.bmark);
  mix(g.tick); mix(Math.round(g.t * 1e6)); mix(this.loaded.rng.state);
  if (g.nextCamp != null) mix(g.nextCamp);
  (g.peasants || []).forEach(function (p) {
    mix(p.id); mix(p.dead ? -1 : 1); mix(Math.round(p.x * 4096)); mix(Math.round(p.y * 4096));
    mixStr(String(p.state)); mix(p.task ? 1 : 0); if (p.task) mixStr(String(p.task.kind));
    if (p.market) mixStr(JSON.stringify(p.market));
    if (p.campRetry != null) mix(p.campRetry);
    var job = p.task?.kind === "wcool" ? p.task.was : p.task;
    if (job?.visitCamp || (job?.kind === "camp" && job.social)) mixStr(JSON.stringify(job));
    if (p.coreCoal != null) { mix(p.coreCoal); mix(p.coal); mix(p.ore); }
    if (p.task?.kind === "auger") mixStr(JSON.stringify(p.task));
    if (p.task && p.task.loft) mixStr(JSON.stringify(p.task));
    if (p.driedBerries) mix(p.driedBerries);
    if (p.sheaves || p.loftRest) { mix(p.sheaves); mix(p.loftRest); }
    if (p.stingUntil || p.thornSafe || p.kindling) { mix(p.stingUntil); mix(p.thornSafe); mix(p.kindling); }
    if (p.honeyUntil || p.honeyBiteT || p.fizzHopT) { mix(p.honeyUntil); mix(p.honeyBiteT); mix(p.fizzHopT); }
    if (p.soakedUntil || p.snugUntil || p.wrappedUntil || p.dunkUntil || p.waveUntil || p.nextRescue) {
      mix(p.soakedUntil); mix(p.snugUntil); mix(p.wrappedUntil); mix(p.dunkUntil); mix(p.waveUntil); mix(p.nextRescue);
    }
    if (p.crossing) mixStr(JSON.stringify(p.crossing));
    if (p.workRetry) mix(p.workRetry);
    if (job?.kind === "install") mixStr(JSON.stringify(job));
    if (p.rescue) mixStr(JSON.stringify(p.rescue));
    if (p.task && (p.task.kind === "rescue" || p.task.kind === "toast")) mixStr(JSON.stringify(p.task));
  });
  (g.ducks || []).forEach(function (d) {
    mix(d.id); mix(d.dead ? -1 : 1); mix(Math.round(d.x * 4096)); mix(Math.round(d.y * 4096)); mixStr(String(d.state));
    if (d.derbyBest) mixStr(String(d.derbyBest));
    if (d.derbyLast) mixStr(d.derbyLast);
  });
  if (g.derby) mixStr(JSON.stringify(g.derby));
  if (g.works) mixStr(JSON.stringify(g.works));
  if (g.workSerial) mix(g.workSerial);
  if (g.layerTool) mixStr(JSON.stringify(g.layerTool));
  if (g.pumps) mixStr(JSON.stringify(g.pumps));
  if (g.pumpDraft) mixStr(JSON.stringify(g.pumpDraft));
  (g.sites || []).forEach(function (s) {
    mix(s.id); mix(s.done ? 1 : 0); mix(s.repair ? 1 : 0);
    if (s.platform) { mixStr(s.kind); mixStr(JSON.stringify(s.platform)); }
    if (s.below) { mix(s.below); mix(s.level); mix(s.summit ? 1 : 0); }
    if (s.bins) { mixStr(s.loft); mixStr(JSON.stringify(s.bins)); mix(s.pouring); mix(s.fillAfter); }
  });
  mix(g.np); mix(g.rip); mix((g.peasants || []).length); mix((g.ducks || []).length);
  /* (the hand, once there is one: a lump in it or in the air, off the grid and as much the world as what is on it, and
     what it remembers. all of it, as it saves: hand.ts) */
  if (g.trader) mixStr(JSON.stringify(g.trader));
  if (g.hand) mixStr(JSON.stringify(g.hand));
  if (g.shower) { mix(g.shower.start); mix(g.shower.imports); mix(g.shower.spoken ? 1 : 0); mix(g.shower.lastDrop || 0); }
  if (g.airMoisture) mix(g.airMoisture);
  return ("00000000" + h.toString(16)).slice(-8);
};

/* -------------------------------------------------------------------
   2. TIME: stepping, running, stopping on a condition
   ------------------------------------------------------------------- */
Harness.prototype._tick = function () {
  this.ticks++;
  this.loaded.clock.t += TICK_MS;
  this._update(this.g, 1 / 60);
};

Harness.prototype._loop = function (n, opts) {
  opts = opts || {};
  var from = this.ticks, e0 = this.eventLog.length, t0 = Date.now(), i = 0;
  var stopped = null, error = null;
  n = Math.max(0, Math.floor(n || 0));
  for (; i < n; i++) {
    try { this._tick(); } catch (e) { error = e; break; }
    var s = this._afterTick();
    if (s) { stopped = s; i++; break; }
    if (opts.cond) {
      var hit;
      try { hit = opts.cond(this.g, this, this.ticks); } catch (e) { error = e; break; }
      if (hit) { stopped = { kind: "condition", tick: this.ticks, value: hit === true ? true : hit }; i++; break; }
    }
  }
  var evs = this.eventLog.slice(e0), truncated = evs.length > 24;
  if (truncated) evs = evs.slice(-24);
  var report = {
    from: from, to: this.ticks, ticks: this.ticks - from,
    tick: this.ticks, sandTick: this.g.tick, time: view.round(this.g.t, 2),
    ms: Date.now() - t0, stopped: stopped, events: evs, eventsTruncated: truncated
  };
  if (error) {
    this._recordError(error);
    error.harness = this.lastError.report;
    throw error;
  }
  if (stopped) stopped.context = this._context();
  return report;
};

/* n ticks. returns what happened (the report, not the world) */
Harness.prototype.step = function (n) { return this._loop(n == null ? 1 : n); };
Harness.prototype.run = Harness.prototype.step;

/* play until the expression is true (checked after each tick) */
Harness.prototype.until = function (expr, opts) {
  opts = opts || {};
  var max = opts.max == null ? 20000 : opts.max;
  var test = typeof expr === "function" ? expr : this.compile(expr);
  var report = this._loop(max, { cond: test });
  if (report.stopped && report.stopped.kind === "condition") { report.hit = true; report.expr = String(expr); }
  else if (!report.stopped) { report.hit = false; report.timeout = true; }
  else report.hit = false;
  return report;
};

/* one tick that is never interrupted by breakpoints or invariants */
Harness.prototype.tickRaw = function () { this._tick(); this._afterTick(); return this; };

/* a tick that records traces and history but does not consult the debugger.
   a drag uses this so a breakpoint cannot cut a stroke in half and then be
   swallowed unnoticed; the next explicit step will still find it */
Harness.prototype._tickQuiet = function () {
  this._tick();
  this._sample();
  this._trailStep();
  if (this._hist.on && this.ticks % this._hist.every === 0) this._pushFrame();
};

Harness.prototype.pause = function (on) { this.g.paused = on === false ? 0 : 1; return this; };
/* slow motion is the slowest speed; off is normal speed */
Harness.prototype.slow = function (on) { this.g.speed = on === false ? this._eval("SPEED_1") : 0; this.g.speedAcc = 0; return this; };
Harness.prototype.speed = function (i) { this.g.speed = i; this.g.speedAcc = 0; return this; };

/* fresh village. same seed, same people, same hills */
/* the width the next new valley (reset, NEW) is: 272, one screen, or the browser's 1088 */
Harness.prototype.setWidth = function (w) { this.gw = w; this.loaded.window.PLEASAND_GW = w; if (this.g) this.g.bootW = w; return this; };
Harness.prototype.reset = function (seed) {
  if (seed != null) { this.seed = seed >>> 0; }
  this.loaded.rng.reseed(this.seed);
  for (var d = 0; d < this.loaded.preBootCalls; d++) this.loaded.rng.random();
  this.loaded.clock.t = 0;
  this._eval("g = newGame(); gameInit(g);");
  this.g = this._eval("g");
  this.ticks = 0;
  this.eventLog.length = 0;
  this.achSeen = Object.create(null);
  this.ops.length = 0;
  this.watches.forEach(function (w) { w.rows.length = 0; });
  this.breaks.forEach(function (b) { b.has = false; b.prev = undefined; b.v = undefined; });
  this._hist.frames.length = 0;
  this.trail.length = 0; this._trailTick = -1;
  this.lastError = null;
  this.origin = null;
  this._refresh();
  return this;
};

/* -------------------------------------------------------------------
   3. WHAT JUST HAPPENED: the event log, stop context, crashes
   ------------------------------------------------------------------- */
Harness.prototype._hookEvents = function () {
  var self = this;
  function wrap(name, tag) {
    self._eval(name + " = (function (orig) { return function () { var r = orig.apply(null, arguments); __h.onHook(" +
      JSON.stringify(tag) + ", arguments); return r; }; })(" + name + ");");
  }
  wrap("feed", "feed");
  wrap("pDie", "death");
  wrap("achieve", "achieve");
  wrap("banner", "banner");
};

Harness.prototype._onHook = function (tag, args) {
  var e = { tick: this.ticks, t: view.round(this.g.t, 2), kind: tag }, a;
  if (tag === "feed") { e.text = String(args[1]); e.col = args[2]; if (args[3]) e.key = args[3]; }
  else if (tag === "death") { a = args[1]; e.name = a && a.name; e.id = a && a.id; e.cause = args[2]; }
  else if (tag === "achieve") {
    /* the game calls achieve() every time somebody finishes a wall, and it
       returns early once it is got; only the first one is news */
    if (this.achSeen[args[1]]) return;
    this.achSeen[args[1]] = 1;
    e.key = args[1];
  }
  else if (tag === "banner") { e.title = args[1]; e.sub = args[2]; }
  this.eventLog.push(e);
  if (this.eventLog.length > this.eventMax) this.eventLog.splice(0, this.eventLog.length - this.eventMax);
};

Harness.prototype.events = function (opts) {
  opts = opts || {};
  var out = this.eventLog, i;
  var since = opts.since == null ? 0 : opts.since, kinds = opts.kind ? [].concat(opts.kind) : null;
  var list = [];
  for (i = 0; i < out.length; i++) {
    if (out[i].tick < since) continue;
    if (kinds && kinds.indexOf(out[i].kind) < 0) continue;
    list.push(out[i]);
  }
  if (opts.limit) list = list.slice(-opts.limit);
  return list;
};
Harness.prototype.clearEvents = function () { this.eventLog.length = 0; return this; };

Harness.prototype._context = function () {
  return {
    tick: this.ticks, sandTick: this.g.tick, time: view.round(this.g.t, 2),
    peasants: view.peasants(this), ducks: view.ducks(this), sites: view.sites(this),
    events: this.eventLog.slice(-8), feed: (this.g.feed || []).map(function (f) { return f.text; })
  };
};

Harness.prototype._recordError = function (err) {
  var report = {
    tick: this.ticks, sandTick: this.g.tick, time: view.round(this.g.t, 2),
    error: String(err && err.message || err), stack: err && err.stack,
    recentOps: this.ops.slice(-12), events: this.eventLog.slice(-12)
  };
  /* a crash report must never be the thing that crashes */
  try { report.state = view.stateOf(this); } catch (e) { report.stateError = String(e.message || e); }
  try { report.map = view.map(this, { w: 72, h: 36 }); } catch (e) { report.mapError = String(e.message || e); }
  try { report.scenario = this.scenario(); } catch (e) { report.scenarioError = String(e.message || e); }
  this.lastError = { error: err, tick: this.ticks, report: report };
  return report;
};
Harness.prototype.crashReport = function () {
  return this.lastError ? this.lastError.report : null;
};

/* -------------------------------------------------------------------
   4. SNAPSHOTS AND TIME TRAVEL
   ------------------------------------------------------------------- */
Harness.prototype._keep = function () {
  if (!this._keepSet) this._keepSet = snap.constantRefs(this._eval);
  return this._keepSet;
};

Harness.prototype.snapshot = function () {
  return snap.capture(this.g, {
    seed: this.seed, ticks: this.ticks, rng: this.loaded.rng.state, clock: this.loaded.clock.t
  }, this._keep());
};

Harness.prototype.restore = function (s) {
  if (typeof s === "string") {
    var found = null;
    for (var i = 0; i < this.checkpointList.length; i++) if (this.checkpointList[i].id === s) found = this.checkpointList[i];
    if (!found) throw new Error("no checkpoint called " + s);
    s = found.snap;
  }
  if (!s || !s.state) throw new Error("restore wants a snapshot or a checkpoint id");
  /* a save's keyframe goes in exactly as loading it would put it in (save.ts saveApplyState: what a save does not keep is
     left be, nobody is touching anything, a save from before the speed selector plays at 1x): one way in, not two */
  /* (a snapshot of a valley another width: the game is made that wide first, and the view put back in it after) */
  var sw = s.state && typeof s.state.gw === "number" ? s.state.gw : this.g.gw;
  if (sw !== this.g.gw) this._eval("gameResize")(this.g, sw);
  if (s.save) { this._eval("saveApplyState")(this.g, snap.clone(s.state, this._keep()), false); this._eval("camLoaded")(this.g); }   /* (as loading it would: the view, and no gesture left over) */
  else snap.apply(s, this.g, this._keep());
  this._eval("camClamp")(this.g);
  /* the pathfinder's scratch is not state, but it is marked with generations:
     clear the marks so a restored generation cannot collide with a stale one */
  if (this.g.navSeen) { this.g.navSeen.fill(0); this.g.navShut.fill(0); }
  this._eval("saveScratchReset")();   /* (and whatever is cached outside g for the tick: save.ts SAVE_GEN) */
  this.loaded.rng.state = s.rng;
  this.loaded.clock.t = s.clock;
  this.ticks = s.ticks;
  this.seed = s.seed;
  this.ops = this.ops.filter(function (o) { return o.at <= this.ticks; }, this);
  var st = this.g.tick;
  this.trail = this.trail.filter(function (r) { return r.tick <= st; });
  this._trailTick = -1;
  return this;
};

Harness.prototype.dropCheckpoint = function (id) {
  this.checkpointList = this.checkpointList.filter(function (c) { return c.id !== id; });
  return this;
};
Harness.prototype.checkpoint = function (label) {
  var id = label || ("cp" + (this.checkpointList.length + 1));
  this.checkpointList.push({ id: id, tick: this.ticks, snap: this.snapshot() });
  return id;
};
Harness.prototype.clearCheckpoints = function () { this.checkpointList.length = 0; return this; };
Harness.prototype.checkpoints = function () {
  return this.checkpointList.map(function (c) { return { id: c.id, tick: c.tick }; });
};

/* keep the last n tick-states, so h.back(k) is always available. off by default */
Harness.prototype.history = function (n, opts) {
  opts = opts || {};
  n = n == null ? DEFAULT_HISTORY : (n | 0);
  this._hist = { on: n > 0, every: opts.every || 1, max: n, frames: [] };
  if (n > 0) this._pushFrame();
  return this._hist;
};
Harness.prototype.historyOff = function () { this._hist.on = false; this._hist.frames.length = 0; return this; };
Harness.prototype._pushFrame = function () {
  var H = this._hist;
  H.frames.push({ tick: this.ticks, snap: this.snapshot() });
  while (H.frames.length > H.max) H.frames.shift();
};

/* step back n ticks (history must be on) */
Harness.prototype.back = function (n) {
  var H = this._hist;
  if (!H.on || !H.frames.length) throw new Error("history is off: call h.history(" + DEFAULT_HISTORY + ") before stepping");
  n = Math.max(1, (n | 0) || 1);
  var idx = H.frames.length - 1 - n;
  if (idx < 0) throw new Error("only " + H.frames.length + " frames of history are kept");
  var f = H.frames[idx];
  this.restore(f.snap);
  H.frames.length = idx + 1;
  return { tick: this.ticks, from: f.tick };
};
Harness.prototype.frames = function () { return this._hist.frames.map(function (f) { return f.tick; }); };

/* what changed between two snapshots (or checkpoint ids, or a checkpoint
   and now). scalars, people, ducks, sites, the census of the grid, and the
   lines that appeared in the ticker */
Harness.prototype.diff = function (before, after) {
  var self = this;
  function get(s, what) {
    if (typeof s === "string") {
      var cp = self.checkpointList.filter(function (c) { return c.id === s; })[0];
      if (!cp) throw new Error("no checkpoint called " + s);
      return cp.snap;
    }
    if (!s || !s.state) throw new Error(what + " wants a snapshot or a checkpoint id");
    return s;
  }
  var A = get(before, "before"), B = get(after == null ? this.snapshot() : after, "after");
  var sa = A.state, sb = B.state, out = {
    ticks: { from: A.ticks, to: B.ticks },
    scalar: {}, peasants: { added: [], removed: [], changed: [] },
    ducks: { added: [], removed: [], changed: [] },
    sites: { added: [], removed: [], changed: [] },
    materials: [], feed: [], rngChanged: A.rng !== B.rng
  };
  var k;
  for (k in sb) {
    var va = sa[k], vb = sb[k], ta = typeof va, tb = typeof vb;
    if (ta !== tb || (tb !== "number" && tb !== "string" && tb !== "boolean")) continue;
    if (va === vb) continue;
    out.scalar[k] = tb === "number" ? [view.round(va, 2), view.round(vb, 2)] : [va, vb];
  }
  function keyed(list) { var m = {}; (list || []).forEach(function (e) { m[e.id] = e; }); return m; }
  function cmp(listA, listB, fields, bucket) {
    var ma = keyed(listA), mb = keyed(listB), id;
    for (id in mb) if (!ma[id]) bucket.added.push(summarise(mb[id], fields));
    for (id in ma) {
      if (!mb[id]) { bucket.removed.push(summarise(ma[id], fields)); continue; }
      var ch = {}, any = false;
      fields.forEach(function (f) {
        var x = read(ma[id], f), y = read(mb[id], f);
        if (x !== y) { ch[f] = [x, y]; any = true; }
      });
      if (any) bucket.changed.push({ id: Number(id), name: (mb[id].name || ""), changes: ch });
    }
  }
  function read(o, path) {
    var parts = String(path).split("."), v = o, i;
    for (i = 0; i < parts.length; i++) { v = v == null ? v : v[parts[i]]; }
    if (typeof v === "number") v = view.round(v, 2);
    return v === undefined ? null : v;
  }
  function summarise(o, fields) {
    var r = { id: o.id, name: o.name };
    fields.forEach(function (f) { r[f] = read(o, f); });
    return r;
  }
  cmp(sa.peasants, sb.peasants, ["x", "y", "state", "dead", "fire", "sleep", "home", "task.kind", "hunger", "driedBerries", "bored", "logs", "boards", "stone", "iron", "pack"], out.peasants);
  cmp(sa.ducks, sb.ducks, ["x", "y", "state", "dead", "baby", "fire"], out.ducks);
  cmp(sa.sites, sb.sites, ["done", "repair"], out.sites);

  /* the grid, by material */
  var na = new Array(self.NMAT).fill(0), nb = new Array(self.NMAT).fill(0), i;
  for (i = 0; i < sa.m.length; i++) na[sa.m[i]]++;
  for (i = 0; i < sb.m.length; i++) nb[sb.m[i]]++;
  for (i = 0; i < self.NMAT; i++) if (na[i] !== nb[i]) out.materials.push({ id: i, name: view.matName(self, i), from: na[i], to: nb[i], delta: nb[i] - na[i] });

  /* lines that were not there before */
  var old = {}, feed = sb.feed || [];
  (sa.feed || []).forEach(function (f) { old[f.text] = (old[f.text] || 0) + 1; });
  feed.forEach(function (f) {
    if (old[f.text]) { old[f.text]--; return; }
    out.feed.push(f.text);
  });
  return out;
};

/* -------------------------------------------------------------------
   5. TRACING: values per tick, and what changed
   ------------------------------------------------------------------- */
Harness.prototype.watch = function (expr, opts) {
  opts = opts || {};
  var id = opts.id || ("w" + (this.watches.length + 1));
  var w = {
    id: id, expr: String(expr), fn: typeof expr === "function" ? expr : this.compile(expr),
    every: Math.max(1, opts.every | 0 || 1), max: opts.max || 20000, rows: []
  };
  this.watches.push(w);
  return id;
};
Harness.prototype.trace = function (exprs, opts) {
  opts = opts || {};
  if (opts.clear !== false) this.clearTrace();
  var self = this, ids = [];
  if (Array.isArray(exprs)) exprs.forEach(function (e) { ids.push(self.watch(e, opts)); });
  else Object.keys(exprs).forEach(function (k) { ids.push(self.watch(exprs[k], Object.assign({}, opts, { id: k }))); });
  return ids;
};
Harness.prototype.unwatch = function (id) {
  this.watches = this.watches.filter(function (w) { return w.id !== id; });
  return this;
};
Harness.prototype.clearTrace = function () {
  this.watches.forEach(function (w) { w.rows.length = 0; });
  return this;
};
Harness.prototype.traceRows = function () {
  var byTick = {}, out = [];
  this.watches.forEach(function (w) {
    w.rows.forEach(function (r) {
      var o = byTick[r[0]] || (byTick[r[0]] = { tick: r[0] });
      o[w.id] = r[1];
    });
  });
  Object.keys(byTick).forEach(function (t) { out.push(byTick[t]); });
  out.sort(function (a, b) { return a.tick - b.tick; });
  return out;
};
Harness.prototype.traceReport = function () {
  var out = [];
  this.watches.forEach(function (w) {
    var rows = w.rows, changes = [], i, v, prev, has = false, min = null, max = null, nan = 0;
    for (i = 0; i < rows.length; i++) {
      v = rows[i][1];
      if (typeof v === "number" && !isFinite(v)) nan++;
      if (typeof v === "number") { if (min === null || v < min) min = v; if (max === null || v > max) max = v; }
      if (!has) { prev = v; has = true; }
      else if (v !== prev) { if (changes.length < 40) changes.push({ tick: rows[i][0], from: prev, to: v }); prev = v; }
    }
    out.push({
      id: w.id, expr: w.expr, every: w.every, samples: rows.length,
      first: rows.length ? rows[0][1] : null, last: rows.length ? rows[rows.length - 1][1] : null,
      min: min, max: max, nonFinite: nan, changes: changes
    });
  });
  return out;
};
Harness.prototype.traceCSV = function () {
  var rows = this.traceRows(), cols = ["tick"];
  this.watches.forEach(function (w) { if (cols.indexOf(w.id) < 0) cols.push(w.id); });
  var out = [cols.join(",")];
  rows.forEach(function (r) {
    out.push(cols.map(function (c) {
      var v = r[c];
      if (v == null) return "";
      if (typeof v === "object") v = JSON.stringify(v);
      return String(v).replace(/,/g, ";");
    }).join(","));
  });
  return out.join("\n");
};

/* -------------------------------------------------------------------
   6. BREAKPOINTS AND INVARIANTS
   ------------------------------------------------------------------- */
Harness.prototype.breakOn = function (expr, opts) {
  opts = opts || {};
  var id = opts.id || ("b" + (this.breaks.length + 1));
  this.breaks = this.breaks.filter(function (b) { return b.id !== id; });
  this.breaks.push({
    id: id, expr: String(expr), fn: typeof expr === "function" ? expr : this.compile(expr),
    once: opts.once !== false, hits: 0, has: false, prev: undefined, change: false
  });
  return id;
};
/* fires when the expression's value (a string or a number) changes */
Harness.prototype.breakOnChange = function (expr, opts) {
  var id = this.breakOn(expr, opts);
  this.breaks[this.breaks.length - 1].change = true;
  return id;
};
Harness.prototype.clearBreaks = function () { this.breaks.length = 0; return this; };

Harness.prototype.invariant = function (id, expr, opts) {
  opts = opts || {};
  id = id || ("inv" + (this.invariants.length + 1));
  this.invariants = this.invariants.filter(function (x) { return x.id !== id; });
  this.invariants.push({
    id: id, expr: String(expr),
    fn: typeof expr === "function" ? expr : this.compile(expr), every: Math.max(1, opts.every | 0 || 1)
  });
  return this;
};
Harness.prototype.clearInvariants = function () { this.invariants.length = 0; return this; };

/* the things that should always be true. cheap checks every tick, the whole
   grid every so often */
Harness.prototype.standardInvariants = function (opts) {
  opts = opts || {};
  var every = opts.every || 1, grid = opts.grid || 60;
  this.invariant("std:peasants",
    "(function(){var L=g.peasants;for(var i=0;i<L.length;i++){var p=L[i];if(!Number.isFinite(p.x)||!Number.isFinite(p.y)||!Number.isFinite(p.vx)||!Number.isFinite(p.vy))return false;}return true;})()",
    { every: every });
  this.invariant("std:ducks",
    "(function(){var L=g.ducks;for(var i=0;i<L.length;i++){var d=L[i];if(!Number.isFinite(d.x)||!Number.isFinite(d.y))return false;}return true;})()", { every: every });
  this.invariant("std:temps", "(function(){var a=g.T;for(var i=0,n=a.length;i<n;i++)if(!Number.isFinite(a[i]))return false;return true;})()", { every: opts.temps || 30 });
  this.invariant("std:latent", "(function(){var a=g.lat;for(var i=0,n=a.length;i<n;i++)if(!Number.isFinite(a[i]))return false;return true;})()", { every: opts.temps || 30 });
  this.invariant("std:materials", "(function(){var a=g.m;for(var i=0,n=a.length;i<n;i++)if(!(a[i]>=0&&a[i]<NMAT))return false;return true;})()", { every: grid });
  this.invariant("std:counts", "g.peasants.length <= P_MAX && g.ducks.length <= D_MAX && g.np >= 0 && g.np <= PMAX", { every: 30 });
  this.invariant("std:grid", "g.m.length === g.gw * g.gh && g.T.length === g.m.length && g.lat.length === g.m.length", { every: grid });
  return this;
};

Harness.prototype._sample = function () {
  for (var i = 0; i < this.watches.length; i++) {
    var w = this.watches[i];
    if (w.every > 1 && this.ticks % w.every !== 0) continue;
    var v;
    try { v = w.fn(this.g, this, this.ticks); } catch (e) { v = "ERR: " + e.message; }
    if (v && typeof v === "object") v = JSON.stringify(v);
    w.rows.push([this.ticks, v]);
    if (w.rows.length > w.max) w.rows.shift();
  }
};

/* the save trail: every 120 sand ticks, where everybody is (it goes in h.save()) */
Harness.prototype._trailStep = function () {
  if (!this._trailOn) return;
  var g = this.g;
  if (g.tick % 120 !== 0 || g.tick === this._trailTick) return;
  this._trailTick = g.tick;
  this.trail.push(this._trailRow(g));
  if (this.trail.length > 450) this.trail.splice(0, this.trail.length - 450);
};

Harness.prototype._afterTick = function () {
  this._sample();
  this._trailStep();
  if (this._hist.on && this.ticks % this._hist.every === 0) this._pushFrame();
  if (this._replaying) return null;
  var i, x, v;
  for (i = 0; i < this.invariants.length; i++) {
    x = this.invariants[i];
    if (x.every > 1 && this.ticks % x.every !== 0) continue;
    delete x.error;
    try { v = x.fn(this.g, this, this.ticks); } catch (e) { v = false; x.error = e.message; }
    if (!v) return { kind: "invariant", id: x.id, expr: x.expr, tick: this.ticks, error: x.error };
  }
  for (i = 0; i < this.breaks.length; i++) {
    x = this.breaks[i];
    var val;
    try { val = x.fn(this.g, this, this.ticks); } catch (e) { val = false; }
    if (x.change) {
      if (!x.has) { x.has = true; x.prev = val; continue; }
      if (val !== x.prev) {
        var from = x.prev; x.prev = val; x.hits++;
        if (x.once) this.breaks.splice(i, 1);
        return { kind: "breakpoint", id: x.id, expr: x.expr, value: val, previous: from, tick: this.ticks, change: true };
      }
    } else if (val) {
      x.hits++;
      if (x.once) this.breaks.splice(i, 1);
      return { kind: "breakpoint", id: x.id, expr: x.expr, value: val, tick: this.ticks };
    }
  }
  return null;
};

/* -------------------------------------------------------------------
   7. PROFILING
   ------------------------------------------------------------------- */
Harness.prototype.profiler = function (on) {
  on = on !== false;
  if (on === this._profOn) return this;
  var self = this, i;
  if (on) {
    this._profTotals = {};
    this._profStart = this.host.cpu();
    for (i = 0; i < PHASES.length; i++) {
      if (this._eval("typeof " + PHASES[i]) !== "function") continue;   /* profiling an older checkout */
      this.host.orig[PHASES[i]] = this._eval(PHASES[i]);
      this._eval(PHASES[i] + " = __h.profWrap(" + PHASES[i] + ", " + JSON.stringify(PHASES[i]) + ");");
    }
    this._profOn = true;
  } else {
    for (i = 0; i < PHASES.length; i++) {
      if (this.host.orig[PHASES[i]]) this._eval(PHASES[i] + " = __h.orig[" + JSON.stringify(PHASES[i]) + "];");
    }
    this._profOn = false;
  }
  this._refresh();
  return this;
};
Harness.prototype.profile = function () {
  var totals = this._profTotals, out = [], sum = 0, k;
  for (k in totals) { sum += totals[k].ms; }
  for (k in totals) {
    out.push({ phase: k, ms: view.round(totals[k].ms, 1), calls: totals[k].calls, pct: sum ? view.round(totals[k].ms / sum * 100, 1) : 0 });
  }
  out.sort(function (a, b) { return b.ms - a.ms; });
  return {
    on: this._profOn, updates: this.ticks,
    wallMs: this._profOn ? view.round(this.host.cpu() - this._profStart, 1) : null,
    msPerTick: this._profOn && this.ticks ? view.round((this.host.cpu() - this._profStart) / this.ticks, 3) : null,
    phases: out, note: "heatStep runs inside sandStep, so the shares overlap"
  };
};
Harness.prototype.clearProfile = function () { this._profTotals = {}; this._profStart = this.host.cpu(); return this; };

/* -------------------------------------------------------------------
   8. LOOKING AT IT
   ------------------------------------------------------------------- */
Harness.prototype.state = function (opts) { return view.stateOf(this, opts); };
Harness.prototype.histogram = function (opts) { return view.histogram(this, opts); };
Harness.prototype.peasants = function (opts) { return view.peasants(this, opts); };
Harness.prototype.peasant = function (sel) {
  var p = view.pickPeasant(this, sel);
  return p ? view.peasantJson(this, p, true) : null;
};
Harness.prototype.ducks = function () { return view.ducks(this); };
Harness.prototype.duck = function (sel) {
  var d = view.pickDuck(this, sel);
  return d ? view.duckJson(this, d) : null;
};
Harness.prototype.sites = function () { return view.sites(this); };
Harness.prototype.cell = function (x, y) { return view.cell(this, x, y); };
Harness.prototype.find = function (name, opts) { return view.find(this, name, opts); };
Harness.prototype.map = function (opts) { return view.map(this, opts); };
Harness.prototype.png = function (file, opts) { return png.exportPng(this, file, opts); };
Harness.prototype.describe = function (opts) { return view.describe(this, opts); };
Harness.prototype.why = function (sel) { return view.why(this, sel); };
Harness.prototype.matId = function (name) { return view.matId(this, name); };
Harness.prototype.entities = function () {
  return { peasants: this.peasants(), ducks: this.ducks(), sites: this.sites() };
};

/* -------------------------------------------------------------------
   9. DOING THINGS: painting, heat, fire, people
   ------------------------------------------------------------------- */
/* a number, or a complaint an agent can act on */
function numArg(v, what) {
  var n = Number(v);
  if (!isFinite(n)) throw new Error((what || "argument") + " must be a number, got " + JSON.stringify(v));
  return n;
}

Harness.prototype._op = function (kind, args) {
  if (this.recording) this.ops.push({ at: this.ticks, op: kind, args: args });
};

Harness.prototype.place = function (x, y, mat) {
  var a = { x: x, y: y, mat: mat };
  this._op("place", a); return this._doPlace(a);
};
Harness.prototype._doPlace = function (a) {
  var g = this.g, x = Math.round(numArg(a.x, "x")), y = Math.round(numArg(a.y, "y"));
  if (x < 0 || y < 0 || x >= g.gw || y >= g.gh) return this;
  var id = view.matId(this, a.mat);
  this._inkStroke(id);
  this.game.sandPlace(g, y * g.gw + x, id);
  return this;
};

Harness.prototype.fill = function (x, y, w, h, mat) {
  var a = { x: x, y: y, w: w, h: h, mat: mat };
  this._op("fill", a); return this._doFill(a);
};
Harness.prototype._doFill = function (a) {
  var g = this.g, id = view.matId(this, a.mat), x, y;
  var ax = numArg(a.x, "x"), ay = numArg(a.y, "y"), aw = numArg(a.w == null ? 1 : a.w, "w"), ah = numArg(a.h == null ? 1 : a.h, "h");
  var x0 = Math.max(0, Math.round(ax)), y0 = Math.max(0, Math.round(ay));
  var x1 = Math.min(g.gw - 1, Math.round(ax + aw - 1));
  var y1 = Math.min(g.gh - 1, Math.round(ay + ah - 1));
  this._inkStroke(id);
  for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++) this.game.sandPlace(g, y * g.gw + x, id);
  return this;
};

/* a stroke of ink is the next colour, as one in the game is (sundries.ts inkPress) */
Harness.prototype._inkStroke = function (id) {
  if (this._eval("typeof MAT !== 'undefined' && MAT.INK") === id && this._eval("typeof inkPress === 'function'")) this.game.inkPress(this.g);
};
Harness.prototype.paintLine = function (x0, y0, x1, y1, mat) {
  var a = { x0: x0, y0: y0, x1: x1, y1: y1, mat: mat };
  this._op("paintLine", a); return this._doPaintLine(a);
};
Harness.prototype._doPaintLine = function (a) {
  var g = this.g, id = view.matId(this, a.mat);
  var ax = Math.round(numArg(a.x0, "x0")), ay = Math.round(numArg(a.y0, "y0"));
  var bx = Math.round(numArg(a.x1, "x1")), by = Math.round(numArg(a.y1, "y1"));
  var dx = Math.abs(bx - ax), dy = Math.abs(by - ay), sx = ax < bx ? 1 : -1, sy = ay < by ? 1 : -1, err = dx - dy, e2;
  this._inkStroke(id);
  for (;;) {
    if (ax >= 0 && ay >= 0 && ax < g.gw && ay < g.gh) this.game.sandPlace(g, ay * g.gw + ax, id);
    if (ax === bx && ay === by) break;
    e2 = 2 * err;
    if (e2 > -dy) { err -= dy; ax += sx; }
    if (e2 < dx) { err += dx; ay += sy; }
  }
  return this;
};

Harness.prototype.paintDisc = function (cx, cy, r, mat) {
  var a = { cx: cx, cy: cy, r: r, mat: mat };
  this._op("paintDisc", a); return this._doPaintDisc(a);
};
Harness.prototype._doPaintDisc = function (a) {
  var g = this.g, id = view.matId(this, a.mat), r = Math.max(0, numArg(a.r, "r"));
  var ix = Math.round(numArg(a.cx, "cx")), iy = Math.round(numArg(a.cy, "cy"));
  this._inkStroke(id);
  for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) {
    if (dx * dx + dy * dy > r * r + r) continue;
    var x = ix + dx, y = iy + dy;
    if (x >= 0 && y >= 0 && x < g.gw && y < g.gh) this.game.sandPlace(g, y * g.gw + x, id);
  }
  return this;
};

Harness.prototype.erase = function (x, y, w, h) { return this.fill(x, y, w, h, "EMPTY"); };

Harness.prototype.ignite = function (x, y, opts) {
  var a = { x: x, y: y, spread: !opts || opts.spread !== false };
  this._op("ignite", a); return this._doIgnite(a);
};
Harness.prototype._doIgnite = function (a) {
  var g = this.g, x = Math.round(numArg(a.x, "x")), y = Math.round(numArg(a.y, "y"));
  if (x < 0 || y < 0 || x >= g.gw || y >= g.gh) return this;
  this.game.pIgniteCell(g, y * g.gw + x, a.spread);
  return this;
};

Harness.prototype.addHeat = function (x, y, delta) {
  var a = { x: x, y: y, delta: delta };
  this._op("addHeat", a); return this._doAddHeat(a);
};
Harness.prototype._doAddHeat = function (a) {
  var g = this.g, x = Math.round(numArg(a.x, "x")), y = Math.round(numArg(a.y, "y"));
  if (x < 0 || y < 0 || x >= g.gw || y >= g.gh) return this;
  this.game.heatAdd(g, y * g.gw + x, a.delta);
  return this;
};

Harness.prototype.setTemp = function (x, y, t) {
  var a = { x: x, y: y, t: t };
  this._op("setTemp", a); return this._doSetTemp(a);
};
Harness.prototype._doSetTemp = function (a) {
  var g = this.g, j = Math.round(numArg(a.y, "y")) * g.gw + Math.round(numArg(a.x, "x"));
  if (j >= 0 && j < g.T.length) g.T[j] = numArg(a.t, "t");
  return this;
};

/* the HEAT/COOL brush: same code the cursor uses, around a cell */
Harness.prototype.heatBrush = function (x, y, dir, size) {
  var a = { x: x, y: y, dir: dir, size: size };
  this._op("heatBrush", a); return this._doHeatBrush(a);
};
Harness.prototype._doHeatBrush = function (a) {
  var g = this.g, old = g.size;
  a.x = numArg(a.x, "x"); a.y = numArg(a.y, "y");
  if (a.size) g.size = a.size;
  this.game.heatBrush(g, a.x, a.y, a.dir >= 0 ? 1 : -1);
  g.size = old;
  return this;
};

Harness.prototype.spawnPeasant = function (x, y, opts) {
  var a = { x: x, y: y, quiet: !!(opts && opts.quiet) };
  this._op("spawnPeasant", a);
  var p = this.game.peasantSpawn(this.g, Math.round(numArg(a.x, "x")), Math.round(numArg(a.y, "y")), a.quiet);
  return p ? view.peasantJson(this, p, true) : null;
};
Harness.prototype._doSpawnPeasant = function (a) {
  this.game.peasantSpawn(this.g, Math.round(numArg(a.x, "x")), Math.round(numArg(a.y, "y")), a.quiet);
  return this;
};

Harness.prototype.spawnDuck = function (x, y, opts) {
  var a = { x: x, y: y, kind: opts && opts.kind };
  this._op("spawnDuck", a);
  var kind = a.kind == null ? null : this.game.D_KINDS[Number(a.kind) || 0];
  var d = this.game.duckSpawn(this.g, Math.round(numArg(a.x, "x")), Math.round(numArg(a.y, "y")), kind);
  return d ? view.duckJson(this, d) : null;
};
Harness.prototype._doSpawnDuck = function (a) {
  var kind = a.kind == null ? null : this.game.D_KINDS[Number(a.kind) || 0];
  this.game.duckSpawn(this.g, Math.round(numArg(a.x, "x")), Math.round(numArg(a.y, "y")), kind);
  return this;
};

/* teach the village something: h.give(["farm", "mine"]) */
Harness.prototype.give = function (ideas) {
  var a = { ideas: [].concat(ideas) };
  this._op("give", a); return this._doGive(a);
};
Harness.prototype._doGive = function (a) {
  var g = this.g, ids = this.IDEAS.map(function (I) { return I.id; }), i;
  for (i = 0; i < a.ideas.length; i++) {
    if (ids.indexOf(a.ideas[i]) < 0) throw new Error("no idea called " + a.ideas[i] + " (ideas: " + ids.join(", ") + ")");
  }
  /* the game keeps the discoverer's name here, and reads it as a string: a
     tick number is 0 at the start (falsy: the idea is not known) and a number
     later (iSummary calls .split on it). a name is the right shape */
  for (i = 0; i < a.ideas.length; i++) g.know[a.ideas[i]] = "HARNESS";
  return this;
};

/* -------------------------------------------------------------------
   10. THE HAND: mouse, keys, clicks, drags, throws
   ------------------------------------------------------------------- */
/* a world cell, as the screen point over it. in a valley wider than the screen, the view is moved first if the cell is
   out of it, or so near its edge that a drag would carry the view along (game.ts camStep): centred on it, at once. the
   same every time, so a scenario replays to the same village */
Harness.prototype._screen = function (x, y, margin) {
  var g = this.g, V = this._eval("VIEW_GW"), c = g.camI || 0, M = margin || 0;
  if (x < 0) c = 0;   /* (left of the field is the picker, in the screen's own terms) */
  /* (the smallest move that puts it in view: a cell in view is left be. a drag asks for a margin, eight columns in from
     the side, clear of where a drag carries the view along) */
  else if (g.gw > V && x < g.gw && (x < c + M || x >= c + V - M)) {
    g.camX = g.camT = x < c + M ? x - M : x - V + 1 + M; this._eval("camClamp")(g); c = g.camI;
  }
  return { mx: this.PANEL + (x - c + 0.5) * this.CELL, my: this.PLAY_Y + (y + 0.5) * this.CELL };
};
/* the view, by hand: its left edge at column x (clamped to the valley) */
Harness.prototype.cam = function (x) { var a = { x: numArg(x, "x") }; this._op("cam", a); return this._doCam(a.x); };
Harness.prototype._doCam = function (x) {
  var g = this.g;
  g.camX = g.camT = x; this._eval("camClamp")(g);
  g.cx = (g.mx - this.PANEL) / this.CELL + g.camI;   /* (the pointer is where it was on the screen: over another cell now) */
  return this;
};

Harness.prototype.mouse = function (x, y) { this._op("mouse", { x: x, y: y }); return this._doMouse(x, y); };
Harness.prototype._doMouse = function (x, y, margin) {
  var g = this.g, nx = numArg(x, "x"), ny = numArg(y, "y"), s = this._screen(nx, ny, margin);
  g.mx = s.mx; g.my = s.my; g.cx = nx + 0.5; g.cy = ny + 0.5;
  this.game.cursorSample(g);
  return this;
};

/* (recorded by its name, not its place in the list: the list changes, and a scenario recorded with one replays with
   another. a scenario recorded by place is read against the list it was recorded with: sc.picks, or, from before that
   was kept, the list as it was then, before wet concrete went into it) */
Harness.prototype.select = function (sel) {
  this._doSelect(sel);
  this._op("select", { sel: this.pick[this.g.sel].name });
  return this;
};
Harness.prototype._doSelect = function (sel) {
  var PICK = this.pick, i;
  if (typeof sel === "number") {
    if (this._replaying && this._scPicks) {
      var nm = this._scPicks[sel];
      if (nm == null) throw new Error("picker index out of range, in the list the scenario was recorded with: " + sel);
      return this._doSelect(nm);
    }
    if (sel < 0 || sel >= PICK.length) throw new Error("picker index out of range: " + sel);
    this.g.sel = sel; this.game.moreNote(this.g); return this;
  }
  var s = String(sel).toUpperCase();
  for (i = 0; i < PICK.length; i++) {
    if ((PICK[i].name || "").toUpperCase() === s || (PICK[i].key && PICK[i].key.toUpperCase() === s)) { this.g.sel = i; this.game.moreNote(this.g); return this; }
  }
  throw new Error("nothing in the picker called " + sel);
};

/* the arrow keys and the wheel over the list go up and down the list: kept with the brush they came to, by name (sel),
   so that they replay as that brush whatever the list is by then. one recorded without (from before that was kept) goes
   up and down the list it was recorded with (sc.picks, or master's) */
Harness.prototype._stepSel = function (d) {
  var L = this._scPicks, nm = this.pick[this.g.sel].name, i = L ? L.indexOf(nm) : -1;
  if (i < 0) return false;
  this._doSelect(L[(i + L.length + d) % L.length]);
  return true;
};
Harness.prototype.key = function (k) {
  var a = { k: k }, kk = String(k).toLowerCase();
  /* (Escape shuts one thing: a popup, MORE's flyout or the box of brushes (none of which a save keeps), else what CURSOR
     has selected. which, kept with it, so that a replay from a keyframe shuts the same) */
  if (kk === "escape") a.esc = this._escWhat();
  this._doKey(k, undefined, a.esc);
  if (kk === "arrowup" || kk === "arrowdown") a.sel = this.pick[this.g.sel].name;
  this._op("key", a);
  return this;
};
Harness.prototype._escWhat = function () {
  var g = this.g, tui = false;
  try { tui = !!this._eval("TUI").open; } catch (e) {}
  return g.moreOpen || g.pop || tui ? "ui" : this.pick[g.sel]?.tool === "layers" ? "layers" : g.pumpDraft || g.pumpPress ? "pump" : g.cur ? "cur" : "";
};
Harness.prototype._doKey = function (k, sel, esc) {
  var g = this.g, kk = String(k).toLowerCase();
  if (kk === "escape" && esc != null && this._hasCur()) {
    this.game.moreNote(g);
    if (esc === "ui") { this.game.moreClose(g); g.pop = null; try { this._eval("TUI").open = false; } catch (e) {} }
    else if (esc === "cur") this.game.curDo(g, "cur:close");
    else if (esc === "layers") this.game.layerEscape(g);
    else if (esc === "pump") this.game.pumpCancel(g);
    return this;
  }
  this.game.moreNote(g);   /* (as gameKey does first: what was picked since the last tick is remembered) */
  var was = g.sel, wasMore = g.moreLast;   /* (and what MORE's row remembered) */
  this.game.gameKey(g, kk);
  /* (Q, recorded before CURSOR was in the list: then it picked nothing) */
  if (this._replaying && this._scPicks && g.sel !== was && this.pick[g.sel].name === "CURSOR" && this._scPicks.indexOf("CURSOR") < 0) { g.sel = was; g.moreLast = wasMore; }
  if (kk !== "arrowup" && kk !== "arrowdown") return this;
  if (sel != null) { g.moreLast = wasMore; this._doSelect(sel); }   /* (and MORE's row remembers what it did then, not where the list's step came to now) */
  else if (this._replaying && this._scPicks) { g.sel = was; g.moreLast = wasMore; if (!this._stepSel(kk === "arrowup" ? -1 : 1)) this.game.gameKey(g, kk); }
  return this;
};

Harness.prototype.wheel = function (d) {
  var a = { d: d }, over = this.g.mx < this.PANEL || this.game.moreIn(this.g, this.g.mx, this.g.my);
  this._doWheel(d);
  if (over) a.sel = this.pick[this.g.sel].name;
  this._op("wheel", a);
  return this;
};
Harness.prototype._doWheel = function (d, sel) {
  var g = this.g, over = g.mx < this.PANEL || this.game.moreIn(g, g.mx, g.my);
  this.game.moreNote(g);   /* (as gameWheel does first) */
  var was = g.sel, wasMore = g.moreLast;
  this.game.gameWheel(g, d);
  if (!over) return this;
  if (sel != null) { g.moreLast = wasMore; this._doSelect(sel); }
  else if (this._replaying && this._scPicks) { g.sel = was; g.moreLast = wasMore; if (!this._stepSel(d)) this.game.gameWheel(g, d); }
  return this;
};

/* the side panel, under the pointer, as what a click there does ("sel:<NAME>", "clear", "size+": game.ts panelAt).
   recorded with the click, so that it replays as that whatever the panel is by then. a click recorded without it (from
   before that was kept) is read against the panel as it was when it was recorded: the list it was recorded with, and
   the buttons under it where they were (master's, below a list without wet concrete: _scLayout) */
Harness.prototype._panelAct = function (btn) {
  var g = this.g, a, L = this._replaying ? this._scLayout : null;
  /* (a brush on MORE's flyout, over the field: by name, too) */
  if (g.mx >= this.PANEL) {
    var mk = this.game.moreAt(g, g.mx, g.my);
    if (mk >= 0) return "sel:" + this.pick[mk].name;
    /* (anywhere else on the flyout: used up, kept so for a replay from a keyframe, which has it shut. as recorded only) */
    if (!this._replaying && this._hasCur() && this.game.moreIn(g, g.mx, g.my)) return "more:eat";
    /* (CURSOR's card, over the field: what the press does there, as an act; any but the left button's is used up, as
       gameTap has it, before anything else. cursor.ts, in a checkout that has it) */
    if (this._hasCur() && this.game.curIn(g, g.mx, g.my)) return btn || (g.keys && g.keys.alt) ? "cur:eat" : this.game.curActAt(g, g.mx, g.my);
    /* (a press on a count's popup is used up: kept so, for a replay from a keyframe, which has no popup. game.ts. as it is
       recorded, not worked out again in a replay: one recorded before this was kept is replayed as it went then) */
    if (!this._replaying && this._popIn(g.mx, g.my)) return "pop:eat";
    /* (a news line's arrow, drawn, so not there in a replay without a screen: where it pointed, kept) */
    if (!this._replaying && this._hasCur() && !btn) { var ft = this.game.feedTabAt(g, g.mx, g.my); if (ft) return "feed:" + this.game.feedX(g, ft); }
    return null;
  }
  a = this.game.panelAt(g.mx, g.my, L || undefined);
  if (a.slice(0, 4) !== "row:") return a;
  var names = L && this._scPicks ? this._scPicks : this.pick.map(function (q) { return q.name; }), nm = names[+a.slice(4)];
  return nm == null ? "" : "sel:" + nm;
};
/* one pointer at a time, as the shell's pointer handler leaves it */
/* (a checkout from before CURSOR, opened with root: none of it to ask) */
Harness.prototype._popIn = function (x, y) {
  var g = this.g, r = g.popRect;
  return !!(this._hasCur() && g.pop && r && x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
};
Harness.prototype._hasCur = function () {
  if (this._curOk == null) { try { this._curOk = typeof this.game.curIn === "function"; } catch (e) { this._curOk = false; } }
  return this._curOk;
};
Harness.prototype._press = function (btn, act) {
  var g = this.g;
  if (act == null) act = this._panelAct(btn);
  g.down = 1; g.btn = btn == null ? 0 : btn; g.ptr = 1;
  /* (as the shell's pointer-down: what the cursor did before the press is not a throw. a scenario from before version 3
     was recorded with the harness's own press, which kept it) */
  if (!this._replaying || !(this._scVersion < 3)) { g.samp.length = 0; this.game.cursorSample(g); }
  this.game.gameTap(g, g.mx, g.my, act == null ? undefined : act);
  return act;
};
Harness.prototype._release = function (act) {
  var g = this.g;
  /* (and as its pointer-up, a sample where the cursor is let go: a hand that stopped before it let go lets go still) */
  if (!this._replaying || !(this._scVersion < 3)) this.game.cursorSample(g);
  g.down = 0; this.game.sandRelease(g, act == null ? undefined : act); g.btn = 0; g.ptr = null;
  return this;
};
/* (a press on the field, in a checkout with CURSOR: kept as "" (the field's), so that a replay never finds CURSOR's card,
   or a popup, under it where it was not) */
Harness.prototype._fieldAct = function (mx, my, btn) {
  if (mx < this.PANEL || !this._hasCur()) return undefined;
  if (this.pick[this.g.sel]?.tool === "layers" && my >= this.PLAY_Y && my < this.game.PLAY_B)
    return btn ? "layer:cancel" : this.game.layerHit(this.g, mx, my);
  if (!btn && this.g.cur?.k === "d" && this._eval("typeof derbyRivalAct === 'function'"))
    return this.game.derbyRivalAct(this.g, mx, my) || "";
  return "";
};
Harness.prototype.down = function (btn) {
  var a = { btn: btn }, act = this._panelAct(btn);
  if (act == null) act = this._fieldAct(this.g.mx, this.g.my, btn);
  if (act != null) a.act = act;
  this._op("down", a); return this._doDown(btn, a.act);
};
Harness.prototype._doDown = function (btn, act) { this._press(btn, act); return this; };
/* (what CURSOR's press comes to, let go, kept with it as an act: a pick replays as that pick. cursor.ts) */
Harness.prototype.up = function () {
  var a = {}, act = this.g.curGrab && this._hasCur() ? this.game.curReleaseAct(this.g) : "";
  if (this.g.pumpPress) act = this.game.pumpReleaseAct(this.g);
  if (this.g.layerPress) act = this.game.layerReleaseAct(this.g);
  if (act) a.act = act;
  this._op("up", a); return this._doUp(a.act);
};
Harness.prototype._doUp = function (act) { return this._release(act); };

/* a click: down, the real tap handler, one frame of painting, up */
Harness.prototype.tap = function (x, y) {
  var a = { x: x, y: y }, s = this._screen(numArg(x, "x"), numArg(y, "y"));
  if (s.mx < this.PANEL || this.game.moreIn(this.g, s.mx, s.my) || (this._hasCur() && (this.game.curIn(this.g, s.mx, s.my) || this.game.feedTabAt(this.g, s.mx, s.my))) || this._popIn(s.mx, s.my)) {   /* (the panel, MORE's flyout over the field, or CURSOR's card) */
    var g = this.g, mx = g.mx, my = g.my;
    g.mx = s.mx; g.my = s.my; a.act = this._panelAct(); g.mx = mx; g.my = my;
    if (a.act == null) delete a.act;
  }
  if (a.act == null) {
    var act = this._fieldAct(s.mx, s.my);
    if (act != null) a.act = act;
  }
  this._op("tap", a); return this._doTap(x, y, a.act);
};
Harness.prototype._doTap = function (x, y, act) {
  this._doMouse(x, y);
  this.g.lx = null;
  this._press(0, act);
  this.game.sandPaint(this.g);
  return this._release();
};

/* drag across the grid, painting as the real loop would, one tick per step */
Harness.prototype.drag = function (x0, y0, x1, y1, opts) {
  opts = opts || {};
  var a = { x0: x0, y0: y0, x1: x1, y1: y1, ticks: opts.ticks || 8, btn: opts.btn || 0 }, s = this._screen(numArg(x0, "x0"), numArg(y0, "y0"));
  if (s.mx < this.PANEL || this.game.moreIn(this.g, s.mx, s.my) || (this._hasCur() && (this.game.curIn(this.g, s.mx, s.my) || this.game.feedTabAt(this.g, s.mx, s.my))) || this._popIn(s.mx, s.my)) {   /* (the panel, MORE's flyout over the field, or CURSOR's card) */
    var g = this.g, mx = g.mx, my = g.my;
    g.mx = s.mx; g.my = s.my; a.act = this._panelAct(a.btn); g.mx = mx; g.my = my;
    if (a.act == null) delete a.act;
  }
  if (a.act == null) {
    var act = this._fieldAct(s.mx, s.my, a.btn);
    if (act != null) a.act = act;
  }
  this._op("drag", a); return this._doDrag(a);
};
Harness.prototype._doDrag = function (a) {
  var i, t = Math.max(1, a.ticks | 0);
  this._doMouse(a.x0, a.y0, 8);
  this.g.lx = null;
  this._press(a.btn, a.act);
  for (i = 1; i <= t; i++) {
    this._doMouse(a.x0 + (a.x1 - a.x0) * i / t, a.y0 + (a.y1 - a.y0) * i / t, 8);
    this._tickQuiet();
  }
  return this._release();
};

/* a throw, without the arm: set the cursor's recent speed in cells/tick */
Harness.prototype.flick = function (vx, vy) {
  var a = { vx: numArg(vx, "vx"), vy: numArg(vy, "vy") };
  this._op("flick", a);
  return this._doFlick(a.vx, a.vy);
};
Harness.prototype._doFlick = function (vx, vy) {
  var g = this.g, t = this.loaded.clock.t;
  g.samp.length = 0;
  var sx = g.cx - (g.camI || 0);   /* (the samples are in the screen's cells: game.ts cursorSample) */
  g.samp.push([t - 5 * TICK_MS, sx - vx * 5, g.cy - vy * 5]);
  g.samp.push([t, sx, g.cy]);
  return this;
};

/* the whole hand at once: h.input({ mouse: [x,y], key: "t" }) */
Harness.prototype.input = function (o) {
  if (!o) return this;
  if (o.mouse) this.mouse(o.mouse[0], o.mouse[1]);
  if (o.select != null) this.select(o.select);
  if (o.key != null) this.key(o.key);
  if (o.wheel != null) this.wheel(o.wheel);
  if (o.tap) this.tap(o.tap[0], o.tap[1]);
  if (o.flick) this.flick(o.flick[0], o.flick[1]);
  if (o.down) this.down(o.btn);
  if (o.up) this.up();
  if (o.cam != null) this.cam(o.cam);
  return this;
};
/* the browser's journal (a save's history.inputs): its camera rows, as cam ops at the updates they happened at (a row's
   u: sixty a second since the village began, paused or not, which is the harness's own count from a new village). origin:
   {u, ticks}, when replaying from somewhere else, such as a save: its update and this harness's tick count there. the
   rest of the journal is for reading (save-info); the camera is what a later click needs to land where it did */
Harness.prototype.journalCams = function (rows, origin) {
  var o = origin || { u: 0, ticks: 0 };
  return (Array.isArray(rows) ? rows : []).filter(function (r) { return r && r.kind === "cam" && Number.isFinite(r.x) && Number.isFinite(r.u); })
    .map(function (r) { return { at: r.u - o.u + o.ticks, op: "cam", args: { x: r.x } }; });
};

/* -------------------------------------------------------------------
   11. REPRODUCING: the seed and every hand laid on the world
   ------------------------------------------------------------------- */
Harness.prototype.scenario = function () {
  var thatch = this._eval("typeof HUT_THATCH === 'undefined' || HUT_THATCH");
  var version = this._eval("typeof TRADER_REQUESTS !== 'undefined' && TRADER_REQUESTS") ? 12 : (thatch ? 11 : 10);
  if (version === 12 && this._eval("typeof IRRIGATION !== 'undefined' && IRRIGATION")) version = 13;
  if (version === 13 && this._eval("typeof MEADOWS !== 'undefined' && MEADOWS")) version = 14;
  if (version === 14 && this._eval("typeof RESCUES !== 'undefined' && RESCUES")) version = 15;
  if (version === 15 && this._eval("typeof MINERAL_SUPPLY !== 'undefined' && MINERAL_SUPPLY")) version = 16;
  if (version === 16 && this._eval("typeof VILLAGE_PASTIMES !== 'undefined' && VILLAGE_PASTIMES")) version = 17;
  if (version === 17 && this._eval("typeof SKYWARD !== 'undefined' && SKYWARD")) version = 18;
  if (version === 18 && this._eval("typeof GARDENS !== 'undefined' && GARDENS")) version = 19;
  if (version === 19 && this._eval("typeof HARDY !== 'undefined' && HARDY")) version = 20;
  if (version === 20 && this._eval("typeof CURIOS !== 'undefined' && CURIOS")) version = 21;
  /* A recorded change of rules is applied at its own tick. Start with
     the rule in effect before the first change, even in a mixed ruleset. */
  var switchWeather = this.ops.find(o => o.op === "set" && o.args.path === "VARIED_SEASONS");
  var varied = switchWeather ? switchWeather.args.before : this._eval("typeof VARIED_SEASONS !== 'undefined' && VARIED_SEASONS");
  if (version === 21 && varied) version = 22;
  var switchSeeds = this.ops.find(o => o.op === "set" && o.args.path === "MIXED_SEEDS");
  var mixed = switchSeeds ? switchSeeds.args.before : this._eval("typeof MIXED_SEEDS !== 'undefined' && MIXED_SEEDS");
  if (version === 22 && mixed) version = 23;
  var switchPlants = this.ops.find(o => o.op === "set" && o.args.path === "SEASONAL_PLANTS");
  var seasonal = switchPlants ? switchPlants.args.before : this._eval("typeof SEASONAL_PLANTS !== 'undefined' && SEASONAL_PLANTS");
  if (version === 23 && seasonal) version = 24;
  var switchBuildings = this.ops.find(o => o.op === "set" && o.args.path === "RAISED_BUILDINGS");
  var raised = switchBuildings ? switchBuildings.args.before : this._eval("typeof RAISED_BUILDINGS !== 'undefined' && RAISED_BUILDINGS");
  if (version === 24 && raised) version = 25;
  var sundries = this._eval("typeof SUNDRIES !== 'undefined' && SUNDRIES");
  if (version === 25 && sundries) version = 26;
  var extra = {};
  for (var rule of loader.recordingRules) {
    var change = this.ops.find(o => o.op === "set" && o.args.path === rule.flag);
    var enabled = change ? change.args.before : this._eval("typeof " + rule.flag + " !== 'undefined' && " + rule.flag);
    if (!enabled) continue;
    if (version === rule.version - 1) version = rule.version;
    else extra[rule.key] = true;
  }
  var sc = { version: version, ...extra, seed: this.seed, gw: this.gw, ticks: this.ticks, hash: this.hash(), ops: this.ops.slice(), picks: this.pick.map(function (q) { return q.name; }) };
  if (version < 25 && raised) sc.raisedBuildings = true;
  if (version < 26 && sundries) sc.sundries = true;
  if (version < 24 && seasonal) sc.seasonalPlants = true;
  if (version >= 14 && version < 23 && mixed) sc.mixedSeeds = true;
  /* The historical grid hash cannot see a changed forecast until it affects
     the village. Compare the weather clock separately to keep old pins valid. */
  if (version < 22 && (varied || switchWeather)) sc.variedSeasons = !!varied;
  if (varied || switchWeather) sc.weather = { seed: this.g.weatherSeed, from: this.g.weatherFrom, start: this.g.seasonStart };
  /* Flyouts cover part of the field. Keep their positions separate from the simulation version. */
  var groups = this._eval("typeof BRUSH_GROUPS !== 'undefined' && BRUSH_GROUPS");
  if (groups) sc.flyoutTabs = Object.fromEntries(groups.slice(2).map(gr => [gr.title, gr.tab]));
  if (version >= 12 && !thatch) sc.leafRoofs = true;
  /* a village loaded from a file replays from that file, not from the seed */
  if (this.origin && this.origin.path) sc.from = { path: this.origin.path, keyframe: this.origin.keyframe, atTick: this.origin.ticks };
  return sc;
};

Harness.prototype._runTo = function (tick) {
  var n = tick - this.ticks;
  if (n > 0) this._advanceRaw(n);
};

Harness.prototype._advanceRaw = function (n) {
  var was = this._replaying;
  this._replaying = true;
  try {
    for (var i = 0; i < n; i++) this._tickQuiet();
  } finally { this._replaying = was; }
};

Harness.prototype._apply = function (op) {
  var a = op.args || {};
  /* (a row of the browser's own journal, save.ts saveInput, where it is one the harness can act on: the camera) */
  if (op.op == null && op.kind === "cam") return this._doCam(numArg(op.x, "x"));
  switch (op.op) {
    case "place": return this._doPlace(a);
    case "fill": return this._doFill(a);
    case "paintLine": return this._doPaintLine(a);
    case "paintDisc": return this._doPaintDisc(a);
    case "ignite": return this._doIgnite(a);
    case "addHeat": return this._doAddHeat(a);
    case "setTemp": return this._doSetTemp(a);
    case "heatBrush": return this._doHeatBrush(a);
    case "spawnPeasant": return this._doSpawnPeasant(a);
    case "spawnDuck": return this._doSpawnDuck(a);
    case "give": return this._doGive(a);
    case "set": return this._doSet(a.path, a.value);
    case "select": return this._doSelect(a.sel);
    case "key": return this._doKey(a.k, a.sel, a.esc);
    case "wheel": return this._doWheel(a.d, a.sel);
    case "mouse": return this._doMouse(a.x, a.y);
    case "cam": return this._doCam(a.x);
    case "tap": return this._doTap(a.x, a.y, a.act);
    case "down": return this._doDown(a.btn, a.act);
    case "up": return this._doUp(a.act);
    case "flick": return this._doFlick(a.vx, a.vy);
    case "drag": return this._doDrag(a);
    default: throw new Error("unknown scenario op: " + op.op);
  }
};

/* play a scenario back from its seed. returns the new hash, and whether it
   matches the one it was recorded with */
Harness.prototype.replay = function (sc, opts) {
  opts = opts || {};
  if (!sc || typeof sc.seed !== "number") throw new Error("replay wants a scenario");
  var was = this.recording, wasReplay = this._replaying;
  var ops = (sc.ops || []).slice().sort(function (a, b) { return a.at - b.at; });
  this.recording = false;
  this._replaying = true;
  var wasPicks = this._scPicks, wasLayout = this._scLayout, wasVersion = this._scVersion;
  this._scVersion = sc.version || 1;
  this._scPicks = sc.picks || this.pick.filter(this._eval("q => !q.more && (typeof meadowPlant === 'undefined' || !meadowPlant(q.m)) && (typeof curiosIs === 'undefined' || !curiosIs(q.m)) && (typeof sundriesIs === 'undefined' || !sundriesIs(q.m)) && (typeof tideIs === 'undefined' || !tideIs(q.m))")).map(function (q) { return q.name; }).filter(function (n) {
    return n !== "WET CONCRETE" && n !== "CURSOR" && n !== "HONEY" && n !== "FIZZ" && n !== "BLASTGUM" && n !== "POPSEED";
  });
  /* (a list recorded with MORE's brushes in it: the panel's rows are the ones before them, and MORE's row is under) */
  var more = this.pick.filter(function (q) { return q.more; }).map(function (q) { return q.name; });
  var rows = sc.picks ? sc.picks.filter(function (n) { return more.indexOf(n) < 0; }).length : 0;
  /* (and one recorded before CURSOR went in at the top of the list: the gap under the toys a row higher, MORE's row and
     its flyout 10 higher, and the buttons 12 apart, from 361) */
  var preCur = this._hasCur() && (!sc.picks || sc.picks.indexOf("CURSOR") < 0), rowh0 = this._eval("ROWH");
  this._scLayout = sc.picks && rows < sc.picks.length ? (preCur ? { n: rows, more: true, SIZE_Y: 361, BTN_Y: 373, BTN2_Y: 385, BTN3_Y: 397, fun: 7, moreY: this._eval("MORE_Y") - rowh0 }
                                                                : { n: rows, more: true, SIZE_Y: this.game.SIZE_Y, BTN_Y: this.game.BTN_Y, BTN2_Y: this.game.BTN2_Y, BTN3_Y: this.game.BTN3_Y, BH: this._hasCur() ? this._eval("BTN_H") : undefined })
                  : sc.picks ? { n: rows, SIZE_Y: 351, BTN_Y: 363, BTN2_Y: 375, BTN3_Y: 387, fun: 7 }   /* (the panel before MORE) */
                            : { n: this._scPicks.length, SIZE_Y: 341, BTN_Y: 354, BTN2_Y: 367, BTN3_Y: 380, fun: 7 };   /* (master's panel) */
  var moreAt0 = [this._eval("MORE_Y"), this._eval("MORE_TOP")];
  if (preCur && sc.picks && rows < sc.picks.length) this._eval("(function (d) { MORE_Y -= d; MORE_TOP -= d; })")(rowh0);
  /* Rebuild the recorded flyout. Adding a brush to FROM THE ROCK shifts the BUILDING rows below it. */
  var flyout = null;
  if (sc.picks && rows < sc.picks.length) {
    var PK = this.pick, H0 = this._eval("MORE_TITLE"), gap = this._eval("MORE_GAP"), head = this._eval("MORE_HEAD"), rowh = this._eval("ROWH"), recordedRows = [];
    var brushes = sc.picks.map(name => PK.findIndex(q => q.name === name)).filter(k => k >= 0);
    this._eval("MORE_GROUPS").forEach(function (gr) {
      var group = brushes.filter(k => PK[k].more === gr[0]);
      if (!group.length) return;
      if (recordedRows.length) H0 += gap;
      recordedRows.push({ head: gr[1], y: H0 }); H0 += head;
      group.forEach(function (k) { recordedRows.push({ k: k, y: H0 }); H0 += rowh; });
    });
    H0 += this._eval("MORE_PAD");
    var H1 = this._eval("MORE_H");
    if (H0 !== H1) {
      var MR = this._eval("MORE_ROWS");
      flyout = [this._eval("MORE_TOP"), H1, MR.slice()];
      this._eval("(function (d) { MORE_TOP += d; MORE_H -= d; })")(H1 - H0);
      MR.length = 0; recordedRows.forEach(function (r) { MR.push(r); });
    }
  }
  /* The other flyouts also cover the field. Keep the old edges and padding
     so a wheel over bare ground doesn't become a brush selection. */
  var groups = this._eval("typeof BRUSH_GROUPS !== 'undefined' && BRUSH_GROUPS"), restoredGroups = [];
  if (groups && sc.picks) {
    var tabs = sc.flyoutTabs || { DISASTERS: 74, "HEAT & COLD": 92, PLANTS: 168, POWDERS: 238, FLUIDS: 256 };
    for (var index = 2; index < groups.length; index++) {
      var gr = groups[index], picks = gr.picks.filter(k => sc.picks.includes(this.pick[k].name));
      var tab = tabs[gr.title] ?? gr.tab;
      if (tab === gr.tab && picks.length === gr.picks.length) continue;
      restoredGroups.push([index, gr]);
      /* (a sub-header whose brushes were all left out goes with them) */
      var rows = [], cut = 0;
      for (var r = 0; r < gr.rows.length; r++) {
        var R = gr.rows[r];
        if (R.head) {
          var under = [];
          for (var u = r + 1; u < gr.rows.length && !gr.rows[u].head; u++) under.push(gr.rows[u].k);
          if (!under.some(k => picks.includes(k))) { cut += gr.headH || 0; continue; }
          rows.push({ head: R.head, y: R.y - cut });
        } else if (picks.includes(R.k)) rows.push({ k: R.k, y: R.y - cut });
        else cut += gr.step;
      }
      var height = gr.h - cut;
      groups[index] = { ...gr, picks, tab, h: height, top: Math.min(tab, this.game.PLAY_B - height), rows };
    }
  }
  /* Pre-season recordings have neither winter nor room heaters. Both would
     change convection and the random draws even before the first winter. */
  var restoreClimate = this._scVersion < 8 ? loader.useOriginalClimate(this._eval, this._scVersion) : null;
  var oldPlants = this._scVersion < 7 && this._eval("typeof PLANT_LIFE !== 'undefined' && PLANT_LIFE");
  if (oldPlants) this._eval("PLANT_LIFE = false");
  var oldSeeds = this._scVersion < 9 && this._eval("typeof PLANT_SCATTER !== 'undefined' && PLANT_SCATTER");
  if (oldSeeds) this._eval("PLANT_SCATTER = false");
  var thatch = this._eval("typeof HUT_THATCH !== 'undefined' ? HUT_THATCH : null");
  if (thatch != null) this._eval("HUT_THATCH = " + (this._scVersion >= 11 && !sc.leafRoofs));
  var requests = this._eval("typeof TRADER_REQUESTS !== 'undefined' ? TRADER_REQUESTS : null");
  if (requests != null) this._eval("TRADER_REQUESTS = " + (this._scVersion >= 12));
  var irrigation = this._eval("typeof IRRIGATION !== 'undefined' ? IRRIGATION : null");
  if (irrigation != null) this._eval("IRRIGATION = " + (this._scVersion >= 13));
  var meadows = this._eval("typeof MEADOWS !== 'undefined' ? MEADOWS : null");
  if (meadows != null) this._eval("MEADOWS = " + (this._scVersion >= 14));
  var rescues = this._eval("typeof RESCUES !== 'undefined' ? RESCUES : null");
  if (rescues != null) this._eval("RESCUES = " + (this._scVersion >= 15));
  var minerals = this._eval("typeof MINERAL_SUPPLY !== 'undefined' ? MINERAL_SUPPLY : null");
  if (minerals != null) this._eval("MINERAL_SUPPLY = " + (this._scVersion >= 16));
  var pastimes = this._eval("typeof VILLAGE_PASTIMES !== 'undefined' ? VILLAGE_PASTIMES : null");
  if (pastimes != null) this._eval("VILLAGE_PASTIMES = " + (this._scVersion >= 17));
  var skyward = this._eval("typeof SKYWARD !== 'undefined' ? SKYWARD : null");
  if (skyward != null) this._eval("SKYWARD = " + (this._scVersion >= 18));
  var gardens = this._eval("typeof GARDENS !== 'undefined' ? GARDENS : null");
  if (gardens != null) this._eval("GARDENS = " + (this._scVersion >= 19));
  var hardy = this._eval("typeof HARDY !== 'undefined' ? HARDY : null");
  if (hardy != null) this._eval("HARDY = " + (this._scVersion >= 20));
  var curios = this._eval("typeof CURIOS !== 'undefined' ? CURIOS : null");
  if (curios != null) this._eval("CURIOS = " + (this._scVersion >= 21));
  var varied = this._eval("typeof VARIED_SEASONS !== 'undefined' ? VARIED_SEASONS : null");
  if (varied != null) this._eval("VARIED_SEASONS = " + (this._scVersion >= 22 || sc.variedSeasons === true));
  var mixed = this._eval("typeof MIXED_SEEDS !== 'undefined' ? MIXED_SEEDS : null");
  if (mixed != null) this._eval("MIXED_SEEDS = " + (this._scVersion >= 23 || sc.mixedSeeds === true));
  var seasonal = this._eval("typeof SEASONAL_PLANTS !== 'undefined' ? SEASONAL_PLANTS : null");
  if (seasonal != null) this._eval("SEASONAL_PLANTS = " + (this._scVersion >= 24 || sc.seasonalPlants === true));
  var raised = this._eval("typeof RAISED_BUILDINGS !== 'undefined' ? RAISED_BUILDINGS : null");
  if (raised != null) this._eval("RAISED_BUILDINGS = " + (this._scVersion >= 25 || sc.raisedBuildings === true));
  var sundriesOn = this._eval("typeof SUNDRIES !== 'undefined' ? SUNDRIES : null");
  if (sundriesOn != null) this._eval("SUNDRIES = " + (this._scVersion >= 26 || sc.sundries === true));
  var restoreRules = [];
  for (var rule of loader.recordingRules) {
    var saved = this._eval("typeof " + rule.flag + " !== 'undefined' ? " + rule.flag + " : null");
    if (saved == null) continue;
    restoreRules.push([rule.flag, saved]);
    this._eval(rule.flag + " = " + (this._scVersion >= rule.version || sc[rule.key] === true));
  }
  var oldRoad = this._scVersion < 10 && this._eval("typeof TRADER_VISITS !== 'undefined' && TRADER_VISITS");
  if (oldRoad) this._eval("TRADER_VISITS = false");
  try {
    this.setWidth(sc.gw || 272);   /* (a scenario from before there were wide valleys is one screen wide) */
    if (sc.from && sc.from.path) this.load(sc.from.path, { keyframe: sc.from.keyframe, seed: sc.seed });
    else this.reset(sc.seed);
    for (var i = 0; i < ops.length; i++) {
      if (ops[i].at > this.ticks) this._runTo(ops[i].at);
      this._apply(ops[i]);
    }
    var target = opts.ticks == null ? sc.ticks : opts.ticks;
    if (target > this.ticks) this._runTo(target);
  } finally {
    for (var [index, gr] of restoredGroups) groups[index] = gr;
    if (thatch != null) this._eval("HUT_THATCH = " + thatch);
    if (requests != null) this._eval("TRADER_REQUESTS = " + requests);
    if (irrigation != null) this._eval("IRRIGATION = " + irrigation);
    if (meadows != null) this._eval("MEADOWS = " + meadows);
    if (rescues != null) this._eval("RESCUES = " + rescues);
    if (minerals != null) this._eval("MINERAL_SUPPLY = " + minerals);
    if (pastimes != null) this._eval("VILLAGE_PASTIMES = " + pastimes);
    if (raised != null) this._eval("RAISED_BUILDINGS = " + raised);
    if (skyward != null) this._eval("SKYWARD = " + skyward);
    if (gardens != null) this._eval("GARDENS = " + gardens);
    if (hardy != null) this._eval("HARDY = " + hardy);
    if (curios != null) this._eval("CURIOS = " + curios);
    if (sundriesOn != null) this._eval("SUNDRIES = " + sundriesOn);
    for (var [flag, saved] of restoreRules) this._eval(flag + " = " + saved);
    if (varied != null) this._eval("VARIED_SEASONS = " + varied);
    if (mixed != null) this._eval("MIXED_SEEDS = " + mixed);
    if (seasonal != null) this._eval("SEASONAL_PLANTS = " + seasonal);
    if (oldRoad) this._eval("TRADER_VISITS = true");
    if (oldSeeds) this._eval("PLANT_SCATTER = true");
    if (oldPlants) this._eval("PLANT_LIFE = true");
    if (restoreClimate) {
      restoreClimate();
      if (this._eval("typeof seasonRestoreClock === 'function'")) this._eval("seasonRestoreClock(g)");
      else if (this._scVersion < 4) this.g.seasonStart = this.g.tick;
    }
    this.recording = was; this._replaying = wasReplay; this._scPicks = wasPicks; this._scLayout = wasLayout; this._scVersion = wasVersion;
    this._eval("(function (y, t) { MORE_Y = y; MORE_TOP = t; })")(moreAt0[0], moreAt0[1]);
    if (flyout) {
      this._eval("(function (h) { MORE_H = h; })")(flyout[1]);   /* (MORE_TOP: put back with MORE_Y, above) */
      var MR2 = this._eval("MORE_ROWS"); MR2.length = 0; flyout[2].forEach(function (r) { MR2.push(r); });
    }
  }
  var hash = this.hash(), weather = (sc.version >= 22 || sc.variedSeasons != null) && sc.weather;
  var weatherMatches = !weather || (weather.seed === this.g.weatherSeed && weather.from === this.g.weatherFrom && weather.start === this.g.seasonStart);
  return { ticks: this.ticks, hash: hash, expected: sc.hash || null, matches: sc.hash ? hash === sc.hash && weatherMatches : null };
};

/* -------------------------------------------------------------------
   12. SAVE FILES: the game's own format (save.ts), written and read here
   ------------------------------------------------------------------- */
/* the save as an object. opts.keyframes: how many history frames (or
   checkpoints, if there is no history) to put in as keyframes (default 3) */
Harness.prototype.saveDoc = function (opts) {
  opts = opts || {};
  var self = this, want = opts.keyframes == null ? 3 : opts.keyframes, pool, keys = [], i, step;
  pool = this._hist.frames.length > 1 ? this._hist.frames.slice(0, -1).map(function (f) { return { why: "history frame", tick: f.tick, snap: f.snap }; })
    : this.checkpointList.map(function (c) { return { why: "checkpoint " + c.id, tick: c.tick, snap: c.snap }; });
  if (want > 0 && pool.length) {
    /* spread out across what is kept, oldest first */
    step = Math.max(1, Math.floor(pool.length / want));
    for (i = pool.length - 1; i >= 0 && keys.length < want; i -= step) keys.unshift(pool[i]);
  }
  var crash = this.crashReport();
  return this._eval("saveDocument")(this.g, {
    source: "harness", seed: this.seed, updates: this.ticks, rng: this.loaded.rng.state,
    loadedFrom: this.origin,
    history: {
      events: this.eventLog.slice(-500),
      errors: crash ? [{ tick: crash.tick, message: crash.error, stack: crash.stack, where: "harness" }] : [],
      inputs: this.ops.slice(-600),
      trail: opts.trail || this.trail.slice()
    },
    keyframes: keys.map(function (k) { return { why: k.why, tick: k.snap.sandTick, t: view.round(k.snap.time, 2), updates: k.tick, rng: k.snap.rng, state: k.snap.state }; }),
    extra: { scenario: this.scenario(), traces: this.watches.length ? this.traceReport() : null, checkpoints: this.checkpoints(), crash: crash || null, note: opts.note || null }
  });
};

/* write the save to a file (or just return it, with no path) */
Harness.prototype.save = function (path, opts) {
  var doc = this.saveDoc(opts);
  if (!path) return doc;
  var text = JSON.stringify(doc);
  fs.writeFileSync(String(path), text);
  return { path: String(path), bytes: text.length, tick: this.ticks, sandTick: this.g.tick, keyframes: doc.keyframes.length, checksFailed: doc.checksFailed };
};

/* load a save: a path, json text or the parsed object. opts.keyframe loads
   one of its keyframes instead. the dice: a save (and each keyframe)
   carries its own, from the browser or the harness alike, so what follows
   is what would have followed. one without them, or opts.reseed, gets fresh
   dice from opts.seed (or the save's seed, or this harness's).
   the save's keyframes become checkpoints ("kf0", "kf1", ...), and the
   loaded state itself is checkpoint "save" */
Harness.prototype.load = function (src, opts) {
  opts = opts || {};
  var doc = src, path = null;
  if (typeof src === "string") {
    if (/^\s*\{/.test(src)) doc = JSON.parse(src);
    else { path = src; doc = JSON.parse(fs.readFileSync(src, "utf8")); }
  }
  var meta = doc && doc.meta || {};
  var from = this._eval("saveLoad")(this.g, doc, { keyframe: opts.keyframe, file: path });
  var kf = opts.keyframe != null ? doc.keyframes[opts.keyframe] : null;
  this.seed = (opts.seed != null ? opts.seed : (meta.seed != null ? meta.seed : this.seed)) >>> 0;
  /* the dice: the save's own (or the keyframe's) if it has them, otherwise fresh from the seed */
  var dice = kf ? kf.rng : doc.rng;
  if (dice != null && !opts.reseed) this.loaded.rng.state = dice;
  else this.loaded.rng.reseed(this.seed);
  /* harness ticks carry on from the save's; a browser save counts in sand ticks */
  this.ticks = kf ? (kf.updates != null ? kf.updates : kf.tick || 0) : (meta.updates != null ? meta.updates : meta.tick || 0);
  this.loaded.clock.t = this.ticks * TICK_MS;
  this.ops.length = 0;
  this.eventLog.length = 0;
  this.achSeen = Object.create(null);
  for (var k in (this.g.got || {})) this.achSeen[k] = 1;
  this.watches.forEach(function (w) { w.rows.length = 0; });
  this.breaks.forEach(function (b) { b.has = false; b.prev = undefined; b.v = undefined; });
  this._hist.frames.length = 0;
  if (this._hist.on) this._pushFrame();
  var tr = (doc.history || {}).trail;
  this.trail = (Array.isArray(tr) ? tr : []).filter(function (r) { return r && Number.isFinite(r.tick) && r.tick <= this.g.tick; }, this);
  this._trailTick = -1;
  this.lastError = null;
  this.origin = { path: path, savedAt: meta.savedAt || null, source: meta.source || null, tick: meta.tick, keyframe: opts.keyframe == null ? null : opts.keyframe, ticks: this.ticks };
  this._refresh();
  /* checkpoints: the loaded state, and each keyframe */
  this.checkpointList = this.checkpointList.filter(function (c) { return !/^(save|kf\d+)$/.test(c.id); });
  this.checkpointList.push({ id: "save", tick: this.ticks, snap: this.snapshot() });
  var decode = this._eval("saveDecodeWorld"), self = this, ids = [];
  (Array.isArray(doc.keyframes) ? doc.keyframes : []).forEach(function (f, i) {
    if (kf && i === opts.keyframe) return;
    var st;
    try { st = f && decode(f.state, doc.version); } catch (e) { return; }
    /* (a keyframe that is not a whole world is not offered: the grids a village cannot go on without, save.ts) */
    var n = (st && st.gw || 0) * (st && st.gh || 0);
    if (!st || typeof st !== "object" || !n || self._eval("SAVE_GRID").some(function (k) { return !st[k] || st[k].length !== n; })) return;
    var ns = self._eval("saveSelOf")(doc, st, false);   /* (its brush, by name: save.ts) */
    if (ns != null) st.sel = ns;
    self.checkpointList.push({ id: "kf" + i, tick: f.updates != null ? f.updates : -1, snap: {
      version: 1, seed: self.seed, ticks: f.updates != null ? f.updates : self.ticks, sandTick: f.tick, time: f.t,
      rng: f.rng != null ? f.rng : self.loaded.rng.state, clock: self.loaded.clock.t, state: st,
      /* (a save's: restored as a save's keyframe is loaded, by the game's own saveApplyState, defaults and all) */
      save: true } });
    ids.push({ id: "kf" + i, tick: f.tick, why: f.why });
  });
  return {
    loaded: from, tick: this.ticks, sandTick: this.g.tick, time: view.round(this.g.t, 2), hash: this.hash(),
    deterministic: dice != null && !opts.reseed, keyframes: ids,
    checksFailed: doc.checksFailed || [], errors: ((doc.history || {}).errors || []).length
  };
};

module.exports = { open: open, Harness: Harness, view: view, png: png, PHASES: PHASES, TICK_MS: TICK_MS };
