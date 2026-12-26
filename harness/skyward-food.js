/* Hunger and field cycles in the paired SKYWARD soak. Read the grid and the
   plan, without calling bHome (repairs stale claims) or asking for a route. */
"use strict";

function survey(W, g, fields, living) {
  const M = W.MAT, gw = g.gw, food = W.P_FOOD;
  let edible = 0, stalks = 0, ripe = 0;
  for (let i = 0; i < g.m.length; i++) {
    if (food[g.m[i]] && W.pEdible(g, i % gw, Math.floor(i / gw))) edible++;
  }
  /* A three-cell stalk is still one plant. pFieldFood looks at the ear. */
  for (const field of fields) for (const cell of field.plan) {
    if (cell.v !== M.CROP) continue;
    let i = cell.i;
    if (g.m[i] !== M.CROP && g.m[i] !== M.WHEAT) continue;
    stalks++;
    while (i >= gw && (g.m[i - gw] === M.CROP || g.m[i - gw] === M.WHEAT)) i -= gw;
    if (g.m[i] === M.WHEAT && W.pEdible(g, i % gw, Math.floor(i / gw))) ripe++;
  }
  const stocks = { grain: g.hill?.grain || 0, sheaves: 0, fish: 0, berries: 0 };
  for (const s of g.sites) if (s.loft === "pantry") stocks.grain += s.bins?.grain || 0;
  for (const p of g.peasants) if (!p.dead) {
    stocks.sheaves += p.sheaves || 0;
    stocks.fish += p.fish || 0;
    stocks.berries += p.driedBerries || 0;
  }
  return { tick: g.tick, perHead: edible / living, stalks, ripe, resowing: +fields.some(f => f.sow), noRipeEars: +!ripe, ...stocks };
}

/* One observation every 30 ticks, including gate E's original tower work
   and location test. Retain the last observations even after a burial. */
function watch(onTower) {
  const lives = new Map(), history = [];
  let columns = 0, homes = 0;
  function sample(W, g) {
    const fields = g.sites.filter(s => s.kind === "farm");
    const count = g.tick % 1200 === 0;
    let living = 0;
    for (const p of g.peasants) {
      if (p.dead) continue;
      living++;
      if (!lives.has(p.id)) lives.set(p.id, { ring: [] });
      const life = lives.get(p.id), task = p.task;
      const sky = !!(task && (task.sky || (task.site != null && W.bSite(g, task.site)?.kind === "deck"))) || onTower(W, g, p.x, p.y);
      const cane = task?.kind === "forage" && task.crop === W.MAT.FRAMECANE;
      const job = p.sleep > 0 ? "sleep" : cane ? "cane" : task?.job || task?.kind || (p.idle ? "idle" : p.state);
      life.ring.push({ sky, job });
      if (life.ring.length > 100) life.ring.shift();
      const home = p.home && W.bSite(g, p.home);
      life.home = home && home.owner === p.id ? (home.deck ? "deck" : home.kind) : "none";
      life.distance = life.home !== "none" && fields.length ? Math.min(...fields.map(f => Math.abs(f.cx - home.cx))) : null;
      if (count && life.distance != null) { columns += life.distance; homes++; }
    }
    if (count && living) history.push(survey(W, g, fields, living));
  }
  function finish(events) {
    const blame = [], starved = [];
    for (const { id, name, tick, cause } of events) {
      if (cause !== "freeze" && cause !== "starve") continue;
      const { ring, home, distance } = lives.get(id) || { ring: [] };
      const sky = ring.filter(s => s.sky).length;
      blame.push(ring.length ? sky / ring.length : 0);
      if (cause !== "starve") continue;
      const tasks = {};
      for (const { job } of ring) tasks[job] = (tasks[job] || 0) + 1;
      starved.push({ id, name, tick, home, distance, tasks, sky, samples: ring.length });
    }
    const food = { history, samples: history.length, distance: homes ? columns / homes : null };
    const total = key => history.reduce((sum, point) => sum + point[key], 0);
    for (const key of ["perHead", "stalks", "ripe", "grain", "sheaves", "fish", "berries"])
      food[key] = history.length ? total(key) / history.length : null;
    food.resowing = total("resowing");
    food.noRipeEars = total("noRipeEars");
    return { blame, starved, food };
  }
  return { sample, finish };
}

/* Use the same pairs for the printed table and the pass/fail decision.
   Duplicate rows invalidate their side of the comparison. */
function runKey(s) { return s.seed + "/" + ((s.jitter ?? 0) + 1); }
function pairs(results, set = "one") {
  const runs = new Map();
  for (const r of results) {
    if ((r.set || r.specSet) !== set) continue;
    const run = runKey(r.spec), side = r.spec.on ? "on" : "off";
    if (!runs.has(run)) runs.set(run, {});
    const pair = runs.get(run);
    pair[side] = side in pair ? null : r;
  }
  return runs;
}

function complete(r, { gw = 272, preset = "plain", teach = 0, ticks } = {}) {
  if (!r?.spec || r.stop || r.threw || r.timeout || r.ticks !== r.spec.ticks || (ticks != null && r.ticks !== ticks)) return false;
  const s = r.spec;
  return typeof s.on === "boolean" && Number.isInteger(s.seed) && Number.isInteger(s.jitter) &&
    s.gw === gw && s.teach === teach && s.preset === preset && r.causes && r.deaths &&
    r.deaths.length === r.state?.rip && Object.values(r.causes).reduce((a, b) => a + b, 0) === r.state.rip;
}

function matched(results, expected, set = "one") {
  const runs = pairs(results, set), specs = expected.filter(s => s.set === set && s.on);
  return runs.size === specs.length && specs.every(s => {
    const pair = runs.get(runKey(s));
    return pair && [pair.on, pair.off].every(r => complete(r, s));
  });
}

function metrics(f) {
  if (!f) return "incomplete";
  return [f.perHead.toFixed(2), f.stalks.toFixed(1), f.ripe.toFixed(1), f.resowing, f.noRipeEars,
    ...[f.grain, f.sheaves, f.fish, f.berries].map(n => n.toFixed(1)),
    f.distance == null ? "-" : f.distance.toFixed(0)].join(" ");
}

function report(results) {
  const lines = [
    "seed/run   edible cells per head, stalks, ripe ears, checks resowing, checks without ripe ears, stored grain, carried sheaves, fish, dried berries, home to field (columns)",
    "           SKYWARD off                                      SKYWARD on"
  ];
  for (const [run, { off, on }] of pairs(results)) {
    const rows = [off, on].map(r => complete(r) && r.food?.samples ? r.food : null);
    const line = (label, points) => lines.push(label.padStart(8) + "   " + metrics(points[0]).padEnd(49) + metrics(points[1]));
    line(run, rows);
    const ticks = new Set();
    for (const r of [off, on]) for (const v of r?.starved || []) {
      const tasks = Object.entries(v.tasks).map(([job, n]) => job + " " + n).join(", ");
      lines.push("  " + (r.spec.on ? "on" : "off") + " " + v.name + " starved at " + v.tick + ", home " + v.home +
        ", field " + (v.distance == null ? "-" : v.distance) + " columns, tower " + v.sky + "/" + v.samples + " samples, " + tasks);
      for (const f of rows) for (const point of f?.history || [])
        if (point.tick < v.tick && point.tick >= v.tick - 3000) ticks.add(point.tick);
    }
    for (const tick of [...ticks].sort((a, b) => a - b)) line("@" + tick, rows.map(f => f?.history.find(p => p.tick === tick)));
  }
  return lines.join("\n");
}

module.exports = { watch, report, matched };
