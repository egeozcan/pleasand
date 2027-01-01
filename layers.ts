/* The valley still owns the material at every cell. Each outer layer
   has its own sparse set of fixtures, addressed in the same coordinates.
   Only the two ports and a walker choosing a crossing reach across. */
"use strict";

type WorldLayer = "background" | "game" | "foreground";
type OuterLayer = Exclude<WorldLayer, "game">;
interface LayerRun {
  id: number;
  layer: OuterLayer;
  cells: number[];
  built: number;
  mount: number;
}
interface PipeRun extends LayerRun {
  kind: "pipe";
  layer: "background";
  liquid: number;
  pulse: number;
  last?: number;   /* last successful delivery, for the gauge */
  shut: boolean;
  cut: number;   /* index along the run, or -1 */
}
interface WalkRun extends LayerRun { kind: "walk" }
type LayerWork = PipeRun | WalkRun;
interface Game {
  works?: LayerWork[];
  workSerial?: number;
}
interface Peasant {
  crossing?: { id: number; dir: number };
  workRetry?: number;
}
var WORK_LIMIT = 24, RUN_LIMIT = 2048, PIN_LIMIT = 24, INSTALL_TIMEOUT = 1200, INSTALL_RETRY = 180;

function layerWork(g: Game, id: number) { return g.works?.find(w => w.id === id); }
function layerComplete(w: LayerWork) { return w.built === w.cells.length; }
function layerRelease(g: Game, w: LayerWork) {
  for (var p of g.peasants) {
    var k = pReservedTask(p);
    if (k?.kind === "install" && k.work === w.id) { p.task = null; pathStale(p); }
    if (p.crossing?.id === w.id) { delete p.crossing; pathStale(p); }
    if (p.nav?.path?.some(step => step.walk === w.id)) pathStale(p);
  }
}
function layerReset(g: Game) {
  if (g.workSerial) {
    for (var w of g.works || []) layerRelease(g, w);
    for (var p of g.peasants) delete p.workRetry;
  }
  delete g.works; delete g.workSerial;
  layerClose(g);
}

/* Pin to pin, along then up or down. The path is stored in full so a
   cut, a mounting point and a travelling pulse all address the same cell. */
function layerRoute(g: Game, pins: number[]) {
  if (!pins.length) return [];
  var cells = [pins[0]], j = pins[0];
  for (var b of pins.slice(1)) {
    var corner = j - j % g.gw + b % g.gw;
    while (j !== corner && cells.length <= RUN_LIMIT) cells.push(j += Math.sign(corner - j));
    while (j !== b && cells.length <= RUN_LIMIT) cells.push(j += Math.sign(b - j) * g.gw);
  }
  return cells;
}
function layerConflict(g: Game, layer: OuterLayer, cells: number[]) {
  if (cells.length > RUN_LIMIT) return "Too long · undo a pin";
  var taken = new Set(cells);
  if (taken.size !== cells.length) return "Route doubles back · undo a pin";
  for (var w of g.works || []) if (w.layer === layer && w.cells.some(j => taken.has(j)))
    return "Already built here · choose another path";
  return "";
}

function pipeStop(g: Game, w: PipeRun) {
  if (!layerComplete(w)) return "Under construction";
  if (w.cut >= 0) return "Broken · mend the pipe";
  if (w.shut) return "Valve shut · open to pump";
  var j = w.cells[0];
  if (g.m[j] !== w.liquid || sandBusy(g, j)) return "Dry · needs " + MAT_NAME[w.liquid];
  if (g.m[w.cells.at(-1)] !== MAT.EMPTY) return "Blocked · clear spout";
  return "";
}
function layerStep(g: Game) {
  /* Pressure, never inventory. Even a valley-wide pipe delivers within
     24 running ticks. A blocked pump holds its stroke until it can finish. */
  for (var w of g.works) {
    if (w.kind !== "pipe" || pipeStop(g, w)) continue;
    var n = w.cells.length;
    w.pulse += Math.max(4, Math.ceil(n / 24));
    if (w.pulse >= n) {
      sandSwap(g, w.cells[0], w.cells[n - 1]);
      w.pulse = 0;
      w.last = g.tick;
    }
  }
}

/* A kit unreels from a mount in hammer reach. Find a reachable place
   anywhere along a pipe or on either bank of a walk. Index columns only
   for the duration of a route search, never in the saved village. */
function layerWorker(g: Game, w: LayerWork) {
  return g.peasants.find(p => {
    var k = pReservedTask(p);
    return !p.dead && k?.kind === "install" && k.work === w.id;
  });
}
function layerPick(g: Game, p: Peasant) {
  if (p.workRetry > g.tick || !g.works.some(w => !layerComplete(w)) || !pCanPause(g, p)) return false;
  /* Search once for the nearest reachable mount among all unclaimed orders. */
  var cols = new Map<number, { work: LayerWork; i: number }[]>();
  for (var w of g.works) {
    if (layerComplete(w) || layerWorker(g, w)) continue;
    for (var i = 0; i < w.cells.length; i++) {
      if (w.kind === "walk" && i && i !== w.cells.length - 1) continue;
      var x = w.cells[i] % g.gw;
      if (!cols.has(x)) cols.set(x, []);
      cols.get(x).push({ work: w, i });
    }
  }
  var job: LayerWork, mount: number;
  function reach(x: number, y: number) {
    if (navStand(g, x, y) !== 1 || LIQUID[pCell(g, x, y)]) return false;
    for (var col = x - 4; col <= x + 4; col++) {
      for (var { work, i } of cols.get(col) || []) {
        var row = Math.floor(work.cells[i] / g.gw);
        if (row >= y - B_REACH_UP && row <= y + B_REACH_DOWN) { job = work; mount = i; return true; }
      }
    }
    return false;
  }
  var px = Math.floor(p.x), py = Math.floor(p.y);
  if (!cols.size || (!reach(px, py) && !navFind(g, px, py, reach, null, null, 600))) {
    p.workRetry = g.tick + INSTALL_RETRY;
    return false;
  }
  var j = job.cells[mount];
  p.task = { kind: "install", work: job.id, mount, x: j % g.gw, y: Math.floor(j / g.gw), t: 0, act: 0 };
  return true;
}
function layerInstall(g: Game, p: Peasant, k: Task) {
  var w = layerWork(g, k.work);
  if (!w || layerComplete(w)) return iDone(p, true);
  var j = w.cells[k.mount];
  if (++k.t > INSTALL_TIMEOUT || !pCanPause(g, p)) { p.workRetry = g.tick + INSTALL_RETRY; return iDone(p, false); }
  if (!bReach(g, p, { i: j })) {
    var left = pathGo(g, p, "install" + w.id + "/" + k.mount, k.x, k.y, (x, y) =>
      Math.abs(k.x - x) <= 4 && k.y >= y - B_REACH_UP && k.y <= y + B_REACH_DOWN &&
      navStand(g, x, y) === 1 && !LIQUID[pCell(g, x, y)]);
    if (left < 0) { p.workRetry = g.tick + INSTALL_RETRY; return iDone(p, false); }
    return false;
  }
  p.hold = true; p.dir = k.x + .5 < p.x ? -1 : 1;
  p.pose = ++k.act % 14 < 7 ? "hammerA" : "hammerB";
  if (k.act % 14 === 7) {
    /* A replacement can crank the kit from either end. The laid section
       stays attached to its original mount. */
    if (!w.built) w.mount = k.mount;
    w.built = Math.min(w.cells.length, w.built + Math.max(2, Math.ceil(w.cells.length / 16)));
    g.fx.hammer++;
    if (layerComplete(w)) return iDone(p, true);
  }
  return false;
}

/* Footboards are a deliberate bank-to-bank move. They never enter
   pGround, so a falling peasant, a swimmer or a duck passes right through. */
function walkClear(g: Game, j: number) {
  var x = j % g.gw, y = Math.floor(j / g.gw) - 1;
  if (x < 1 || x >= g.gw - 1 || y < 9 || navHazard(g, x, y)) return false;
  /* Isolated drops of rain or spray pass through. A pool closes the crossing. */
  var wet = false;
  for (var h = 0; h <= 8; h++) {
    var c = pCell(g, x, y - h);
    if (pBody(g, x, y - h) || navBad(c) || pHotAt(g, x, y - h)) return false;
    if (LIQUID[c] && (!WET[c] || wet)) return false;
    wet = !!WET[c];
  }
  return true;
}
function walkBank(g: Game, j: number) {
  return walkClear(g, j) && pFoot(g, j % g.gw, Math.floor(j / g.gw) - 1);
}
function walkReady(g: Game, w: LayerWork): w is WalkRun {
  return w.kind === "walk" && layerComplete(w) && walkBank(g, w.cells[0]) &&
    walkBank(g, w.cells.at(-1)) && w.cells.every(j => walkClear(g, j));
}
function walkOther(w: LayerWork, j: number) {
  return w.cells[0] === j ? w.cells.at(-1) : w.cells.at(-1) === j ? w.cells[0] : -1;
}
function walkEdges(g: Game, x: number, y: number, add) {
  var j = (y + 1) * g.gw + x;
  for (var w of g.works) {
    var end = walkOther(w, j);
    if (end >= 0 && walkReady(g, w)) add(end % g.gw, y, w.cells.length - 1, NAV_CROSS);
  }
}
function walkAhead(g: Game, x: number, y: number, ahead: number) {
  /* A drain far under a sound span isn't in the way. A fire on top is. */
  return g.works.some(w => {
    var row = Math.floor(w.cells[0] / g.gw);
    if (w.kind !== "walk" || Math.abs(row - 1 - y) > 3 || !w.cells.includes(row * g.gw + ahead)) return false;
    var start = ahead > x ? Math.min(w.cells[0], w.cells.at(-1)) : Math.max(w.cells[0], w.cells.at(-1));
    return (start % g.gw - x) * (ahead - x) >= 0 && walkReady(g, w);
  });
}
function walkEnter(g: Game, p: Peasant, x: number, y: number) {
  if (p.falling || p.jumping || p.swimming || p.sink || p.slip) return false;
  var step: PathStep = p.navMove === "cross" && p.nav?.path[p.nav.i];
  if (!step && (p.fire || p.navMove || p.task)) return false;
  for (var w of g.works) {
    if (w.kind !== "walk" || (step && w.id !== step.walk)) continue;
    /* pGround can still be holding them up on the previous column.
       Step down onto the actual bank, within the usual three-cell stride. */
    var bank = Math.floor(w.cells[0] / g.gw) - 1, j = (bank + 1) * g.gw + x;
    var end = walkOther(w, j);
    if (bank < y || bank > y + 3 || end < 0 || Math.sign(end - j) !== p.dir || !walkReady(g, w)) continue;
    if (!step && !w.cells.some(i => !pFoot(g, i % g.gw, bank))) continue;
    p.crossing = { id: w.id, dir: p.dir };
    p.y = bank; p.ivx = 0; p.idle = 0;
    return true;
  }
  return false;
}
function walkAcross(g: Game, p: Peasant, x: number, y: number) {
  var ride = p.crossing, w = layerWork(g, ride.id), j = (y + 1) * g.gw + x;
  function leave() { delete p.crossing; pathStale(p); return false; }
  if (w?.kind !== "walk" || !layerComplete(w) || !walkClear(g, j)) return leave();
  var a = w.cells[0], b = w.cells.at(-1);
  if (j < Math.min(a, b) || j > Math.max(a, b)) return leave();
  function safe(dir: number) {
    var end = dir > 0 ? Math.max(a, b) : Math.min(a, b);
    if (!walkBank(g, end)) return false;
    return j === end || walkClear(g, j + dir);
  }
  if (!safe(ride.dir)) {
    /* Only turn around for a way all the way home. Never pace between
       two new walls, or walk through an obstacle that wasn't there. */
    if (!safe(-ride.dir)) return leave();
    var home = ride.dir > 0 ? Math.min(a, b) : Math.max(a, b);
    for (var i = j; i !== home; i -= ride.dir) if (!walkClear(g, i - ride.dir)) return leave();
    ride.dir *= -1; pathStale(p);
  }
  p.dir = ride.dir;
  if (MEADOWS) meadowSting(g, p, x, y);
  if (pWalkHeld(g, p)) return true;
  var scared = p.fire || p.panic > 0;
  if (p.panic > 0) p.panic--;
  p.x += p.dir * pWalkPace(g, p, 0, scared);
  p.fallY = p.y; p.vy = 0;
  var end = p.dir > 0 ? Math.max(a, b) : Math.min(a, b);
  if ((p.x - end % g.gw - .5) * p.dir >= 0) {
    p.x = end % g.gw + .5;
    delete p.crossing;
  }
  pWalkClocks(g, p, 0, scared);
  return true;
}

/* Check geometry independently of today's terrain. A dry inlet or a
   vanished bank in a saved valley is an ordinary stalled line. */
function layerValidate(g: Game) {
  function invalid() { throw Error("Invalid layer plan."); }
  function cell(j: number) { return Number.isInteger(j) && j >= 0 && j < g.m.length; }
  function index(i: number, w: LayerWork) { return Number.isInteger(i) && i >= 0 && i < w.cells.length; }
  function walkCell(j: number) { return j % g.gw >= 1 && j % g.gw < g.gw - 1 && j >= 10 * g.gw; }
  function fluid(v: number) { return Number.isInteger(v) && !!LIQUID[v]; }
  function side(l: string) { return l === "background" || l === "foreground"; }
  if (g.workSerial !== undefined && (!Number.isSafeInteger(g.workSerial) || g.workSerial < 1 || g.workSerial >= Number.MAX_SAFE_INTEGER)) invalid();
  if (g.works !== undefined && (!Array.isArray(g.works) || !g.works.length || g.works.length > WORK_LIMIT || !g.workSerial)) invalid();
  var taken = { background: new Set<number>(), foreground: new Set<number>() }, id = 0;
  for (var w of g.works || []) {
    if (!Number.isInteger(w?.id) || w.id <= id || w.id > g.workSerial || !side(w.layer) ||
        !Array.isArray(w.cells) || w.cells.length < 5 || w.cells.length > RUN_LIMIT ||
        !Number.isInteger(w.built) || w.built < 0 || w.built > w.cells.length || !index(w.mount, w)) invalid();
    id = w.id;
    if (w.kind === "pipe") {
      if (w.layer !== "background" || !fluid(w.liquid) || typeof w.shut !== "boolean" || !index(w.pulse, w) ||
          (!layerComplete(w) && (w.pulse || w.last !== undefined)) ||
          (w.last !== undefined && (!Number.isInteger(w.last) || w.last < 0 || w.last > g.tick)) ||
          (w.cut !== -1 && (!index(w.cut, w) || !w.cut || w.cut === w.cells.length - 1 || w.pulse || !layerComplete(w)))) invalid();
    } else if (w.kind !== "walk" || (w.mount !== 0 && w.mount !== w.cells.length - 1)) invalid();
    for (var [i, j] of w.cells.entries()) {
      if (!cell(j) || taken[w.layer].has(j) || (i && pumpDistance(g, w.cells[i - 1], j) !== 1)) invalid();
      if (w.kind === "walk" && (!walkCell(j) ||
          Math.floor(j / g.gw) !== Math.floor(w.cells[0] / g.gw))) invalid();
      taken[w.layer].add(j);
    }
  }
  var t = g.layerTool;
  if (t !== undefined) {
    if (!side(t?.layer) || !["walk", "pipe", "edit"].includes(t.mode) || typeof t.bottom !== "boolean" ||
        (t.tap !== undefined && (!cell(t.tap) || t.selected === undefined)) ||
        (t.confirm !== undefined && typeof t.confirm !== "boolean") ||
        !Array.isArray(t.pins) || t.pins.length > PIN_LIMIT || !t.pins.every(cell) ||
        (t.mode === "edit" && t.pins.length) || (t.mode === "walk" && (t.pins.length > 2 || !t.pins.every(walkCell))) ||
        (t.mode === "pipe" && (t.layer !== "background" || (t.pins.length && !fluid(t.liquid)))) ||
        layerConflict(g, t.layer, layerRoute(g, t.pins))) invalid();
    if (t.mode === "walk" && t.pins.length === 2 && Math.floor(t.pins[0] / g.gw) !== Math.floor(t.pins[1] / g.gw)) invalid();
    if (t.selected !== undefined) {
      var chosen = layerWork(g, t.selected);
      if (t.mode !== "edit" || chosen?.layer !== t.layer || !index(t.at, chosen)) invalid();
    }
  }
  var claimed = new Set<number>();
  for (var p of g.peasants) {
    if (p.workRetry !== undefined && (!Number.isInteger(p.workRetry) || p.workRetry < 0 || p.workRetry > g.tick + INSTALL_RETRY)) invalid();
    if (p.crossing !== undefined) {
      var span = layerWork(g, p.crossing?.id);
      if (span?.kind !== "walk" || !layerComplete(span) || ![1, -1].includes(p.crossing.dir)) invalid();
    }
    var k = pReservedTask(p);
    if (k?.kind === "install") {
      var job = layerWork(g, k.work);
      if (!job || layerComplete(job) || claimed.has(job.id) || !index(k.mount, job) ||
          (job.kind === "walk" && k.mount !== 0 && k.mount !== job.cells.length - 1) ||
          k.x !== job.cells[k.mount] % g.gw || k.y !== Math.floor(job.cells[k.mount] / g.gw) ||
          !Number.isInteger(k.t) || k.t > INSTALL_TIMEOUT || !Number.isInteger(k.act) || k.act < 0 || k.act > k.t) invalid();
      claimed.add(job.id);
    }
  }
}
