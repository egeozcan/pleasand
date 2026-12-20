/* Painted charges and their two village jobs. The successful trips start with a
   loose cell on a path. Nobody is handed a charge or assigned the job. */
"use strict";

module.exports = function (test, check, sim) {
  function reload(w) {
    w.saveLoad(w.g, JSON.parse(JSON.stringify(w.saveDocument(w.g))), {});
  }
  function wait(w, limit, ready) {
    for (var t = 0; t < limit && !ready(); t++) sim.step(w, 1);
    check(ready(), "timed out at " + w.g.tick + " waiting for " + ready);
  }

  test("explosives: a dry popseed heaps up, then a drop makes a cold fountain, no fish or flame", function () {
    var w = sim.load(1), g = w.g, M = w.MAT, j = 40 * g.gw + 85;
    for (var x = -6; x <= 6; x++) w.sandPlace(g, j + g.gw + x, M.STONE);
    w.sandPlace(g, j - 20 * g.gw, M.POPSEED);
    sim.step(w, 50);
    check(g.m[j] === M.POPSEED && !g.aux[j] && /dry/.test(w.cellReadout(g, j)), "did not land dry");
    for (var dx of [-2, 2]) w.sandPlace(g, j + dx, M.INERT);
    w.sandPlace(g, j - 1, M.WATER);
    w.sandPlace(g, j + 1, M.WATER);
    sim.step(w, 1);
    check(g.aux[j] === w.SEED_FUSE, "no warning on contact");
    sim.step(w, w.SEED_FUSE);
    check(g.m[j] !== M.POPSEED && !g.got.bombfish && !g.m.includes(M.FIRE), "hot blast or unearned lunch");
    check(Array.from(g.pm.slice(0, g.np)).includes(M.WATER), "no water went up");
  });

  test("explosives: a dense dab at the edge burns once, erase cancels, ordinary powder leaves rock", function () {
    var w = sim.load(5), g = w.g, M = w.MAT;
    g.size = 3;
    w.sandDab(g, 0, 0, M.BLASTGUM, true);
    g.T[0] = 500;
    w.sandPlace(g, g.gw - 1, M.BLASTGUM);
    w.sandPlace(g, 80, M.BLASTGUM); w.sandPlace(g, 81, M.TORCH);
    sim.step(w, 1);
    check(g.aux[0] && g.aux[80], "heat or contact did not light gum");
    w.sandPlace(g, 80, M.EMPTY);
    var i = 50 * g.gw + 110;
    w.sandPlace(g, i, M.GUNPOWDER); w.sandPlace(g, i + 1, M.STONE); w.sandBoom(g, i);
    sim.step(w, 110);
    check(g.booms.length === 2 && g.m[i + 1] === M.STONE, "extra bangs or a hole from ordinary powder");
    check(g.m.filter(v => v === M.BLASTGUM).length === 1 && g.m[g.gw - 1] === M.BLASTGUM && !g.aux[g.gw - 1],
      "a blast wrapped at the edge or missed part of the dab");
  });

  test("explosives: passers-by skip hot supplies, unsafe neighbours and full pockets", function () {
    var w = sim.load(2), g = w.g, p = g.peasants[0], j = 40 * g.gw + 85;
    for (var name of ["blastgum", "popseed"]) {
      w.sandPlace(g, j, w.MAT[name.toUpperCase()]);
      p[name] = w.L_POCKET[name];
      check(!w.lPickable(g, p, 85, 40), "no room for " + name);
      p[name] = 0;
      check(w.lPickable(g, p, 85, 40), "skipped a cool, dry " + name);
      for (var v of [w.MAT.WATER, w.MAT.FIRE]) {
        w.sandPlace(g, j + 1, v);
        check(!w.lPickable(g, p, 85, 40), "unsafe pickup beside " + v);
      }
      w.sandPlace(g, j + 1, w.MAT.EMPTY);
      g.T[j] = 110;
      check(!w.lPickable(g, p, 85, 40), "picked up a hot " + name);
    }
  });

  test("explosives: villagers leave both supplies behind when they go over the hills", function () {
    var w = sim.load(1), g = w.g, p = g.peasants[0], q = w.pOther(g, p, 9999);
    p.blastgum = 1; p.popseed = 2;
    w.sLeave(g, p);
    check(!p.blastgum && !p.popseed && q.blastgum === 1 && q.popseed === 2, "lost supplies on departure");
    w.sandPlace(g, 40 * g.gw + 85, w.MAT.POPSEED);
    check(!w.lPickable(g, p, 85, 40), "picked up fresh supplies on the way out");
  });

  function trip(mine) {
    var w = sim.load(mine ? 2 : 1), g = w.g, M = w.MAT, p = g.peasants[0], x = 183, tunnel;
    if (mine) {
      g.know.mine = "TEST";
      for (var q of g.peasants) if (w.mPlanMine(g, q)) { p = q; break; }
      var shaft = sim.build(w, g.sites.find(s => s.kind === "mine"));
      p.task = null;
      check(w.mPlanTunnel(g, p), "no gallery");
      tunnel = g.sites.find(s => s.kind === "tunnel");
      for (var e of tunnel.plan) if (e.ph < 10 && w.ROCK[g.m[e.i]]) w.sandPlace(g, e.i, M.EMPTY);
      x = shaft.col + 10;
    } else g.know.fish = "TEST";
    for (var other of g.peasants) { other.task = null; other.taskCD = other.mineCD = 1e9; }
    var y = w.mGround(g, x) - 1;
    Object.assign(p, { x: x + 0.5, y, taskCD: 25, hunger: mine ? 0 : 1450, logs: 0, bored: 0,
      exploreCD: 500, idle: 22, climb: null, planCD: 1e6 });
    var name = mine ? "blastgum" : "popseed", j = y * g.gw + x + 1;
    w.sandPlace(g, j, M[name.toUpperCase()]);
    g.aux[j] = 5;
    check(!w.lPickable(g, p, x + 1, y), "picked up a live charge");
    g.aux[j] = 0;
    sim.step(w, 20);
    check(p[name] === 1 && g.m[j] === M.EMPTY && w.lPockets(p).includes(name), "no pickup on the path");
    wait(w, 100, () => p.task?.[name]);
    check(!g.know.powder && w.lMood(g, p).includes(name), "no independent job or missing mood");
    return { w, g, p, tunnel };
  }

  test("explosives: a miner collects blastgum, sets it, retreats and advances the gallery across a reload", function () {
    var { w, g, p, tunnel } = trip(true), id = p.id;
    var rock = () => tunnel.plan.filter(e => e.mine && w.ROCK[g.m[e.i]]).length;
    var before = rock();
    p.powder = 1;
    wait(w, 600, () => g.lcharges.length);
    check(!p.blastgum && p.powder === 1 && g.feed.some(f => /blastgum.*FIRE IN THE HOLE/.test(f.text)), "wrong charge");
    reload(w);
    p = w.lAlive(g, id);
    var c = g.lcharges[0];
    check(c.blastgum && p.task.blastgum, "lost the type on reload");
    wait(w, 500, () => g.got.blast);
    check(!p.dead && !p.stun && Math.abs(p.x - c.x) >= 8 && before - rock() >= 12, "unsafe or ineffective blast");
  });

  test("explosives: an occupied gallery fizzles and a cancelled trip keeps the gum", function () {
    var { w, g, p, tunnel } = trip(true);
    tunnel.done = true;
    w.lTaskBlast(g, p, p.task);
    check(p.blastgum === 1 && !g.lcharges.length, "spent gum on a finished tunnel");
    tunnel.done = false;
    var c = { id: ++g.sid, site: tunnel.id, x: Math.floor(p.x), y: Math.floor(p.y) - 4,
      fuse: 30, blastgum: true, dir: 1, who: p.id };
    g.lcharges.push(c);
    w.lChargesStep(g);
    check(c.fuse > 30, "no last-minute delay");
    for (var t = 0; t < 300; t++) w.lChargesStep(g);
    check(g.lfizzle[c.id] && !g.lcharges.length && !g.got.blast, "detonated with somebody in the way");
  });

  test("explosives: a wet gallery fuse fizzles before it can take any rock", function () {
    var { w, g } = trip(true);
    wait(w, 600, () => g.lcharges.length);
    var c = g.lcharges[0];
    w.sandPlace(g, c.y * g.gw + c.x - c.dir, w.MAT.WATER);
    w.lChargesStep(g);
    check(g.lfizzle[c.id] && !g.lcharges.length && !g.got.blast, "wet fuse still burning");
  });

  test("explosives: a fisher carries a popseed, throws it and eats after a save in flight", function () {
    var { w, g, p } = trip(false), id = p.id;
    p.powder = 1;
    reload(w);
    p = w.lAlive(g, id);
    check(p.popseed && p.task.popseed, "lost the pocket or job");
    wait(w, 700, () => g.lballs.some(b => b.popseed));
    var hunger = p.hunger;
    check(!p.popseed && p.powder === 1, "wrong payment for the throw");
    reload(w);
    wait(w, 40, () => g.got.bombfish);
    check(w.lAlive(g, id).hunger < hunger && g.feed.some(f => /popseed.*fish/.test(f.text)), "no meal or catch report");
  });

  test("explosives: a stray drop intercepts a fishing throw with a splash but no meal", function () {
    var w = sim.load(1), g = w.g, p = g.peasants[0];
    for (var y = 50; y <= 55; y++) for (var x = 95; x <= 110; x++) w.sandPlace(g, y * g.gw + x, w.MAT.WATER);
    Object.assign(p, { x: 91.5, y: 49, popseed: 1, hunger: 1400 });
    p.task = { kind: "bombfish", popseed: true, x: 100, y: 50, act: 47, t: 0 };
    w.lTaskBombFish(g, p, p.task);
    check(!p.popseed && g.lballs.length, "no throw toward the pond");
    w.sandPlace(g, 42 * g.gw + 93, w.MAT.SALTWATER);
    w.lBallsStep(g);
    check(!g.lballs.length && g.fx.splash && !g.got.bombfish && p.hunger === 1400, "caught fish from a drop");
  });

  test("explosives: no water, no throw, and an intercepted popseed lands dry", function () {
    var { w, g, p } = trip(false), k = p.task;
    /* Just as the fisher lifts their arm, a wall goes up at the water's edge. */
    p.x = k.x - 8; p.y = k.y - 1; k.act = 47;
    for (var y = k.y - 16; y <= k.y; y++) w.sandPlace(g, y * g.gw + k.x - 5, w.MAT.STONE);
    w.lTaskBombFish(g, p, k);
    check(k.shift === 1 && p.popseed === 1 && !g.lballs.length, "spent the seed on a blocked arc");
    w.sandPlace(g, k.y * g.gw + k.x, w.MAT.STONE);
    w.lTaskBombFish(g, p, k);
    check(!p.task && p.popseed === 1 && !g.lballs.length, "spent a seed after losing the target");
    w.sandPlace(g, 30 * g.gw + 100, w.MAT.STONE);
    g.lballs.push({ x: 99.5, y: 30.5, vx: 1, vy: 0, t: 0, from: p.id, kind: "bomb", popseed: true });
    w.lBallsStep(g);
    check(!g.got.bombfish && !g.booms.length && g.m[30 * g.gw + 99] === w.MAT.POPSEED, "dry seed went off");
  });
};
