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
  return { perHead: edible / living, stalks, ripe, resowing: fields.some(f => f.sow), bare: !ripe };
}

/* One observation every 30 ticks, including gate E's original tower work
   and location test. Retain the last observations even after a burial. */
function watch(onTower) {
  const lives = new Map(), food = { samples: 0, perHead: 0, stalks: 0, ripe: 0, resowing: 0, bare: 0 };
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
      const job = p.sleep > 0 ? "sleep" : task?.job || task?.kind || (p.idle ? "idle" : p.state);
      life.ring.push({ sky, job });
      if (life.ring.length > 100) life.ring.shift();
      const home = p.home && W.bSite(g, p.home);
      life.home = home && home.owner === p.id ? (home.deck ? "deck" : home.kind) : "none";
      life.distance = life.home !== "none" && fields.length ? Math.min(...fields.map(f => Math.abs(f.cx - home.cx))) : null;
      if (count && life.distance != null) { columns += life.distance; homes++; }
    }
    if (!count || !living) return;
    food.samples++;
    const now = survey(W, g, fields, living);
    for (const key of Object.keys(now)) food[key] += +now[key];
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
    const mean = { ...food, distance: homes ? columns / homes : null };
    for (const key of ["perHead", "stalks", "ripe"]) mean[key] = food.samples ? food[key] / food.samples : null;
    return { blame, starved, food: mean };
  }
  return { sample, finish };
}

function complete(r) {
  return r && !r.stop && !r.threw && !r.timeout && r.ticks === r.spec.ticks && !!r.causes;
}

function report(results) {
  const pairs = new Map(), lines = [];
  for (const r of results) {
    if (r.set !== "one") continue;
    const run = r.spec.seed + "/" + (r.spec.jitter + 1);
    if (!pairs.has(run)) pairs.set(run, {});
    pairs.get(run)[r.spec.on ? "on" : "off"] = r;
  }
  const metrics = r => {
    if (!complete(r) || !r.food?.samples) return "incomplete";
    const f = r.food;
    return [f.perHead.toFixed(2), f.stalks.toFixed(1), f.ripe.toFixed(1), f.resowing, f.bare,
      f.distance == null ? "-" : f.distance.toFixed(0)].join(" ");
  };
  lines.push("seed/run   edible cells per head, stalks, ripe ears, checks resowing, checks without ripe ears, columns from home to nearest field");
  lines.push("           SKYWARD off                  SKYWARD on");
  for (const [run, { off, on }] of pairs) {
    lines.push(run.padStart(8) + "   " + metrics(off).padEnd(29) + metrics(on));
    for (const r of [off, on]) for (const v of r?.starved || []) {
      const tasks = Object.entries(v.tasks).map(([job, n]) => job + " " + n).join(", ");
      lines.push("  " + (r.spec.on ? "on" : "off") + " " + v.name + " starved at " + v.tick + ", home " + v.home +
        ", field " + (v.distance == null ? "-" : v.distance) + " columns, tower " + v.sky + "/" + v.samples + " samples, " + tasks);
    }
  }
  return lines.join("\n");
}

module.exports = { watch, report, complete };
