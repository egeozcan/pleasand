"use strict";

module.exports = function (test, check, sim) {
  const H = require("../harness");
  const plans = { tower: "mPlanTower", furnace: "mPlanFurnace", statue: "iPlanStatue", observatory: "hPlanObs", theatre: "mPlanTheatre" };

  /* A plank every five columns breaks up all the plots. Four columns
     of dry turf between boards are still enough for a ladder. */
  function valley(w, crowded = true, floor = 140) {
    const g = w.g, M = w.MAT;
    while (g.sites.length) w.bRemove(g, 0);
    g.ducks = [];
    g.know = { deck: "BEN", masonry: "BEN", storey: "BEN" };
    for (let x = 0; x < g.gw; x++) {
      for (let y = 0; y < g.gh; y++)
        w.sandPlace(g, y * g.gw + x, y < floor ? M.EMPTY : y === floor ? M.TURF : y < floor + 6 ? M.SAND : M.STONE);
      if (crowded && x % 5 === 0) w.sandPlace(g, floor * g.gw + x, M.PLANK);
    }
    g.peasants.forEach((p, k) => Object.assign(p, { x: 135.5 + 2 * k, y: floor - 1, vx: 0, vy: 0, home: 0,
      hunger: 0, tired: 0, planCD: 1e6, mineCD: 1e6, task: null, logs: 0, boards: 88, stone: 88,
      gold: 3, iron: 7, glass: 5, state: "walk" }));
    return g.peasants[0];
  }

  function project(w, kind) {
    const g = w.g, p = valley(w);
    g.wAny = kind === "theatre" || kind === "observatory";
    check(w[plans[kind]](g, p), "no plan for " + kind);
    const s = g.sites[0];
    check(s.kind === kind && s.platform && g.sites.length === 1, "wrong or split site for " + kind);
    return s;
  }

  test("raised buildings: ordinary plots win for all five, including a tower for the dome", () => {
    for (const [kind, plan] of Object.entries(plans)) {
      const w = sim.load(1), g = w.g, p = valley(w, false);
      check(w[plan](g, p) && !g.sites[0].platform, "skipped ground for " + kind);
      if (kind === "tower") {
        const tower = sim.build(w, g.sites[0]);
        check(w.hPlanObs(g, p) && g.sites[1].tower === tower.id, "skipped tower");
      }
    }
  });

  test("raised buildings: missing ideas, routing failures, winter and unsafe sites leave no platform", () => {
    const w = sim.load(1), g = w.g;
    let p = valley(w);
    delete g.know.deck;
    check(!w.mPlanTower(g, p), "unknown platform");
    g.know.deck = "BEN";
    g.seasonStart = g.tick - w.SEASON_TICKS;
    check(!w.mPlanTower(g, p), "started in frost");
    g.seasonStart = g.tick;
    g.know = { deck: "BEN" };
    check(!w.iPlanStatue(g, p), "nobody yet merits a statue");
    p = valley(w, true, 48);
    check(!w.mPlanTower(g, p), "no headroom over the lookout");
    p = valley(w);
    for (const mat of [w.MAT.ICE, w.MAT.POPSEED, w.MAT.PIP]) {
      for (let x = 0; x < g.gw; x++) if (x % 5) w.sandPlace(g, 140 * g.gw + x, mat);
      check(!w.mPlanFurnace(g, p), "stood on ice or a seed");
    }
    p = valley(w);
    for (let y = 0; y < 140; y++) for (const x of [133, 137]) w.sandPlace(g, y * g.gw + x, w.MAT.STONE);
    check(!w.mPlanTower(g, p), "unreachable ladder");
    p = valley(w, false);
    w.eval("mReachable = () => false");
    check(!w.mPlanFurnace(g, p) && Object.keys(g.furnaceNo).length === 12, "travel budget became a land shortage");
    check(!g.sites.length, "failed search left a reservation");
  });

  test("raised buildings: fire and gas rule out an otherwise clear plot", () => {
    for (const [kind, hazard, dy] of [["tower", "FIRE", -25], ["statue", "GAS", -3], ["furnace", "GAS", 1]]) {
      const w = sim.load(1), g = w.g, p = valley(w);
      const r = w.plBuilding(g, p, kind);
      check(r, "expected a safe plot");
      for (let x = 0; x < g.gw; x++) w.sandPlace(g, (r.P + dy) * g.gw + x, w.MAT[hazard]);
      check(!w[plans[kind]](g, p) && !g.sites.length, kind + " planned through " + hazard);
    }
  });

  for (const kind of Object.keys(plans)) test.clearSkies("raised buildings: crew builds and uses the " + kind, () => {
    const w = sim.load(1), g = w.g, s = project(w, kind), f = s.platform;
    const frame = s.plan.slice(0, f.count), upper = s.plan.slice(f.count);
    check(s.plan.every(e => e.v === w.MAT.EMPTY || g.bmark[e.i]), "unreserved cell");
    check(new Set(s.plan.map(e => e.i)).size === s.plan.length, "billed for a cell twice");
    check(w.curSiteAt(g, f.lad, f.fy) === s && w.sOnLadder(g, f.lad, f.fy), "missing ladder");
    check(!w.plAnyHome(g), "reserved as housing");
    if (s.wonder) check(w.wNear(g, s, 2)(f.lad, f.fy), "nowhere to deliver before the ladder");
    if (kind === "furnace") check(frame.every(e => (e.i / g.gw | 0) !== f.F || e.v === w.MAT.LADDER ||
      e.v === w.MAT.BRICK), "flammable hearth");
    if (!s.wonder) check(!w[plans[kind]](g, g.peasants[1]), "second plan during construction");
    /* No further orders, materials or instant building. */
    for (let t = 0; t < 6000 && !s.done; t++) {
      sim.step(w, 1);
      if (!w.plStanding(g, s)) check(!upper.some(e => e.v && w.bOk(g, e)), "built in midair");
    }
    check(s.done && s.plan.every(e => w.bOk(g, e)), "unfinished after " + g.tick);
    check(s.platform.feet.every(i => g.m[i] === w.MAT.TURF), "changed the ground");

    /* Everyone starts their visit on the ground. Keep the spare-home
       planner from calling our lookout away during their shift. */
    w.eval("SKY_EVERY = 100000");
    g.peasants.forEach((q, k) => Object.assign(q, { x: 118.5 + k, y: 139, vx: 0, vy: 0, nav: null, climb: null,
      rope: null, task: null, taskCD: 0, bored: 900, hunger: 0, tired: 0, state: "walk", sleep: 0, iron: 0, logs: 0 }));
    const p = g.peasants[0];
    if (kind === "theatre") {
      g.tales = [];
      w.wTale(g, "space", g.peasants[3]);
      s.playT = 0;
      w.mTheatreStep(g, s);
      let seated = false;
      for (let t = 0; t < 4000 && s.play; t++) {
        sim.step(w, 1);
        if (s.play?.on && g.peasants.some(q => q.task?.sat)) seated = true;
      }
      check(g.got.play && seated, "no performance with an audience");
      const mark = w.mMark(s, 0);
      check(w.navPlain(g, mark.x, mark.y, (x, y) => x === f.lad && y === f.fy, f.lad, f.fy), "no way back");
      return;
    }
    if (kind === "tower") check(w.mGoLookout(g, p), "no lookout");
    if (kind === "statue") check(w.iGoAdmire(g, p), "no visitor");
    if (kind === "furnace") { p.ore = 2; p.coal = 3; check(w.mGoSmelt(g, p), "no smith"); }
    if (kind === "observatory") p.task = { kind: "observe", site: s.id, t: 0, act: 0 };
    const job = p.task;
    for (let t = 0; t < 4000 && p.task === job; t++) sim.step(w, 1);
    check(kind === "tower" ? g.looks > 0 : kind === "statue" ? job.act > 300 :
      kind === "furnace" ? p.iron > 0 : s.looks > 0, "could not use " + kind);
  });

  test("raised buildings: a watchtower clears a house and reserves its own landing", () => {
    const w = sim.load(1), g = w.g, p = valley(w);
    const home = sim.build(w, w.bHousePlan(g, g.peasants[5], 141, 140, [], []));
    check(w.mPlanTower(g, p), "no tower over the roofs");
    const tower = g.sites.at(-1), f = tower.platform;
    check(f.xa < home.x0 && f.xb > home.cx && f.F <= home.y0 - w.PL_OVER_SITE, "clipped the house");
    const occupied = new Set(home.plan.map(e => e.i));
    check(tower.plan.every(e => !occupied.has(e.i)), "overlapping plans");
    check(!w.plTop(g, f.lad, 10) && !w.bPlot(g, f.lad - 2, 139), "another plot took the ladder");
    for (let t = 0; t < 3000 && !tower.done; t++) sim.step(w, 1);
    check(tower.done && home.plan.every(e => w.bOk(g, e)), "damaged the house");
  });

  test("raised buildings: a quarry and a ladder never share the same footing in either planning order", () => {
    for (const quarryFirst of [true, false]) {
      const w = sim.load(1), g = w.g, p = valley(w);
      for (let x = 0; x < g.gw; x++) for (let y = x % 5 ? 140 : 141; y < 146; y++)
        w.sandPlace(g, y * g.gw + x, w.MAT.STONE);
      const quarry = () => w.wPlanQuarry(g, g.peasants[2], w.wQuarryPlot(g, 137, p));
      let pit = quarryFirst && quarry();
      check(w.mPlanTower(g, p), "no alternative ladder");
      const f = g.sites.at(-1).platform;
      if (!quarryFirst) pit = quarry();
      check(!pit.plan.some(e => f.feet.includes(e.i)), "quarry will dig up a support");
    }
  });

  test("raised buildings: drains, sand scrapes and mine galleries spare the ladder footing", () => {
    const w = sim.load(1), g = w.g;
    let p = valley(w);
    g.know.bucket = g.know.dig = "BEN";
    w.sandPlace(g, 140 * g.gw + 134, w.MAT.PLANK);
    w.sandPlace(g, 140 * g.gw + 135, w.MAT.TURF);
    sim.build(w, w.bHousePlan(g, g.peasants[5], 141, 140, [], []));
    check(w.tDrainPlot(g, 137, 140) && w.mPlanTower(g, p), "expected a potential drain and a tower");
    const wet = 139 * g.gw + 137;
    w.sandPlace(g, wet, w.MAT.WATER);
    check(!w.tPlanDrain(g, g.peasants[2], [wet]), "drain under the ladder");

    p = valley(w);
    for (let x = 0; x < g.gw; x++) if (x % 5) w.sandPlace(g, 140 * g.gw + x, w.MAT.SAND);
    check(w.mPlanTower(g, p), "no tower on sand");
    const f = g.sites[0].platform, pit = w.hlScrapeSide(g, f.lad, 1, 6);
    check(pit && !pit.plan.some(e => f.feet.includes(e.i)), "scraped up the ladder base");

    p = valley(w);
    for (let x = 0; x < g.gw; x++) for (let y = x % 5 ? 140 : 141; y < 146; y++)
      w.sandPlace(g, y * g.gw + x, w.MAT.ORE);
    check(w.mBore(g, 137, 152) && w.mPlanTower(g, p), "expected a potential gallery and a tower");
    check(!w.mBore(g, g.sites[0].platform.lad, 152), "mine would take the seam under the ladder");
  });

  test("raised buildings: a fire beside the climb rules out the flight", () => {
    const w = sim.load(1), g = w.g, p = valley(w);
    sim.build(w, w.bHousePlan(g, g.peasants[5], 141, 140, [], []));
    const r = w.plBuilding(g, p, "tower");
    check(r && r.fy - r.P >= 12, "expected a long climb");
    w.sandPlace(g, (r.P + 2) * g.gw + r.lad - 2 * r.d, w.MAT.FIRE);
    check(w.mPlanTower(g, p), "no alternative flight");
    const tower = g.sites.at(-1);
    check(!w.sLadderHot(g, tower.platform.lad), "planned a ladder nobody would climb");
  });

  test("raised buildings: bells and lifts come down with their tower", () => {
    for (const raze of [false, true]) {
      const w = sim.load(1), g = w.g, tower = sim.build(w, project(w, "tower"));
      check(w.mPlanLift(g, g.peasants[2]), "no lift");
      const lift = sim.build(w, g.sites.at(-1));
      check(w.mPlanBell(g, g.peasants[3]), "no bell");
      const bell = sim.build(w, g.sites.at(-1));
      check(lift.on === tower.id && bell.on === tower.id, "attached elsewhere");
      if (raze) w.curRaze(g, tower);
      else {
        w.sandPlace(g, tower.platform.feet[0], w.MAT.EMPTY);
        w.bInspect(g, tower, g.sites.indexOf(tower));
        g.peasants.forEach(p => { p.task = null; });
        g.tick = 20010;
        w.buildStep(g);
      }
      check(!g.sites.includes(tower) && !w.iCount(g, "lift") && !w.mRing(g, 1), "left a working attachment");
      check([...bell.plan, ...lift.plan].every(e => !g.bmark[e.i] && g.m[e.i] !== e.v), "left hanging cells");
    }
  });

  test("raised buildings: the cursor picks the actual wall or post when a platform spans a house", () => {
    for (const kind of ["tower", "furnace"]) {
      const w = sim.load(1), g = w.g, p = valley(w);
      const home = sim.build(w, w.bHousePlan(g, g.peasants[5], 140, 140, [], []));
      check(w[plans[kind]](g, p), "no raised " + kind);
      const top = sim.build(w, g.sites.at(-1));
      for (const s of [home, top]) for (const e of s.plan) if (e.v !== w.MAT.EMPTY)
        check(w.curSiteAt(g, e.i % g.gw, Math.floor(e.i / g.gw)) === s, "wrong target for " + s.kind);
    }
  });

  test("raised buildings: tower doors are kept clear on both ends of a platform", () => {
    for (const side of [0, 1]) {
      const w = sim.load(1), g = w.g, tower = sim.build(w, project(w, "tower")), o = tower.spots[side];
      for (let x = o.x - 1; x <= o.x + 1; x++) for (let y = o.y - 3; y <= o.y; y++)
        w.sandPlace(g, y * g.gw + x, w.MAT.PACKSNOW);
      w.bInspect(g, tower, g.sites.indexOf(tower));
      g.tick += 900;
      w.bInspect(g, tower, g.sites.indexOf(tower));
      check(tower.repair && tower.plan.filter(e => e.silt).length === 12, "missed blocked entrance");
    }
  });

  test("raised buildings: a platform above a watchtower rules out a dome below it", () => {
    const w = sim.load(1), g = w.g, p = valley(w, false);
    check(w.mPlanTower(g, p), "no ground tower");
    const tower = sim.build(w, g.sites[0]);
    sim.build(w, w.bHousePlan(g, g.peasants[5], 143, 140, [], []));
    for (let x = 0; x < g.gw; x += 5) if (!w.bMarked(g, x, 140)) w.sandPlace(g, 140 * g.gw + x, w.MAT.PLANK);
    check(w.iPlanStatue(g, p), "no statue");
    const f = g.sites.at(-1).platform;
    check(f && f.xa <= tower.x0 && f.xb >= tower.x1 && f.F < tower.T, "expected a deck above the tower");
    check(!w.hTowerFree(g, tower), "telescope would look at the deck");
  });

  test("raised buildings: a theatre ladder fire during a play raises the alarm immediately", () => {
    const w = sim.load(1), g = w.g, s = sim.build(w, project(w, "theatre")), f = s.platform;
    s.play = { on: true };
    const rung = f.fy * g.gw + f.lad;
    g.tick = 20;
    w.sandPlace(g, rung, w.MAT.FIRE);
    w.ideasStep(g);
    check(g.blaze.some(b => b.site === s.id && b.cells.includes(rung)), "applauded a burning ladder");
    w.bInspect(g, s, g.sites.indexOf(s));
    check(!s.repair, "started repairs during the fire");
  });

  test("raised buildings: stage marks stay on the planks with either ladder orientation", () => {
    for (const d of [-1, 1]) {
      const w = sim.load(1), g = w.g, p = valley(w);
      p.x = d < 0 ? 20.5 : g.gw - 20.5;
      check(w.mPlanTheatre(g, p), "no theatre");
      const s = sim.build(w, g.sites[0]), f = s.platform;
      check(f.d === d && s.d === d, "wrong ladder side");
      for (const role of [0, 1, 2]) {
        const m = w.mMark(s, role);
        check(w.pCell(g, m.x, m.y + 1) === w.MAT.PLANK, "actor off stage");
        check(w.navPlain(g, f.lad, f.fy, (x, y) => x === m.x && y === m.y, m.x, m.y), "no way to stage");
      }
    }
  });

  test("raised buildings: a saved crew finishes after losing its planner, and repairs the flight", () => {
    const h = H.open({ seed: 1, gw: 272 }), s = project(h.game, "tower");
    h.step(120);
    check(!s.done && h.game.bShare(h.g, s) > 0, "wanted work in progress");
    h.g.peasants = h.g.peasants.filter(p => p.id !== s.owner);
    const copy = H.open({ seed: 1, gw: 272 });
    copy.load(h.saveDoc());
    h.step(1200); copy.step(1200);
    const g = copy.g, w = copy.game, built = w.bSite(g, s.id);
    check(h.hash() === copy.hash() && built.done && !built.owner && w.iCount(g, "tower") === 1, "crew lost the project");
    const f = built.platform, foot = f.feet.at(-1), rung = f.fy * g.gw + f.lad;
    w.sandPlace(g, rung, w.MAT.FIRE);
    check(w.sLadderHot(g, f.lad), "climbers ignored the fire");
    w.ideasStep(g);
    check(g.blaze.some(b => b.site === built.id && b.cells.includes(rung)), "no fire alarm for the ladder");
    w.sandPlace(g, rung, w.MAT.EMPTY);
    w.bInspect(g, built, g.sites.indexOf(built));
    check(built.repair, "no repair");
    copy.step(1500);
    check(built.done && g.m[rung] === w.MAT.LADDER, "ladder never mended");
    w.sandPlace(g, foot, w.MAT.EMPTY);
    w.bInspect(g, built, g.sites.indexOf(built));
    check(built.repair && !w.bFinished(g, built), "unsupported platform still open");
    w.sandPlace(g, foot, w.MAT.STONE);
    copy.step(30);
    check(built.done, "still blocked after regaining footing");
  });

  test("raised buildings: a finished wonder can wait through a long interruption to repairs", () => {
    for (const kind of ["observatory", "theatre"]) {
      const w = sim.load(1), g = w.g, s = project(w, kind);
      for (let t = 0; t < 6000 && !s.done; t++) sim.step(w, 1);
      check(s.done && g.wDone[kind], "wonder never opened");
      const foot = s.platform.feet.at(-1);
      w.sandPlace(g, foot, w.MAT.EMPTY);
      w.bInspect(g, s, g.sites.indexOf(s));
      g.peasants.forEach(p => { p.task = null; });
      g.tick = Math.ceil((g.tick + 20001) / 30) * 30;
      w.buildStep(g);
      check(s.repair && g.sites.includes(s), "lost " + kind + " while awaiting repairs");
      w.sandPlace(g, foot, w.MAT.STONE);
      g.tick += 30;
      w.buildStep(g);
      check(s.done && !s.repair, "failed to reopen " + kind);
    }
  });

  test.clearSkies("raised buildings: the dome waits for its watchtower and protects it during repairs", () => {
    const w = sim.load(1), g = w.g, tower = project(w, "tower"), f = tower.platform;
    for (let t = 0; t < 3000 && !tower.done; t++) sim.step(w, 1);
    g.wAny = true;
    check(tower.done && w.hPlanObs(g, g.peasants[0]), "no observatory");
    const dome = g.sites.at(-1), foot = f.feet.at(-1);
    check(dome.tower === tower.id, "skipped the raised tower");
    w.sandPlace(g, foot, w.MAT.FLOWER);
    check(!w.bNext(g, dome, null) && !w.bFinished(g, dome), "built on a flower");
    w.curRaise(g, dome);
    sim.step(w, 180);
    check(!dome.done && !w.bShare(g, dome), "built without support");
    w.sandPlace(g, foot, w.MAT.STONE);
    for (let t = 0; t < 4000 && !dome.done; t++) sim.step(w, 1);
    check(dome.done && tower.done && w.plCarries(g, tower), "did not finish after repair");

    w.sandPlace(g, foot, w.MAT.EMPTY);
    w.bInspect(g, tower, g.sites.indexOf(tower));
    w.bInspect(g, dome, g.sites.indexOf(dome));
    g.peasants.forEach(p => { p.task = null; });
    g.tick = Math.ceil((g.tick + 20001) / 30) * 30;
    w.buildStep(g);
    check(tower.repair && dome.repair && g.sites.includes(tower) && g.sites.includes(dome), "stranded dome");
    w.sandPlace(g, foot, w.MAT.STONE);
    sim.step(w, 90);
    check(tower.done && dome.done && w.navPlain(g, f.lad, f.fy,
      (x, y) => Math.abs(x - dome.spot) <= 1 && y === dome.F - 1, dome.spot, dome.F - 1), "no way to the telescope");
  });

  test("raised buildings: a lost tower releases the unfinished dome and its supplies", () => {
    const w = sim.load(1), g = w.g, tower = sim.build(w, project(w, "tower"));
    g.wAny = true;
    check(w.hPlanObs(g, g.peasants[1]), "no dome");
    const dome = g.sites.at(-1), cell = dome.plan.find(e => e.v === w.MAT.BRICK);
    check(dome.tower === tower.id, "expected the dome on this tower");
    w.sandPlace(g, cell.i, cell.v);
    dome.stock = { wood: 3 };
    const boards = g.peasants.reduce((n, q) => n + q.boards, 0);
    w.sandPlace(g, tower.platform.feet[0], w.MAT.EMPTY);
    w.bInspect(g, tower, g.sites.indexOf(tower));
    g.peasants.forEach(q => { q.task = null; });
    g.tick = 20010;
    w.buildStep(g);
    check(!g.sites.includes(tower) && !w.iCount(g, "observatory") && !g.wDone.observatory, "orphaned dome");
    check(dome.plan.every(e => !g.bmark[e.i]) && g.m[cell.i] !== cell.v, "left the dome in the sky");
    check(g.peasants.reduce((n, q) => n + q.boards, 0) === boards + 3, "lost the dome's stock");
  });

  test("raised buildings: running out of gold cannot reopen an unsupported dome", () => {
    const w = sim.load(1), g = w.g, p = valley(w);
    g.peasants.forEach(q => { q.gold = 0; });
    g.wAny = true;
    check(w.hPlanObs(g, p), "no dome");
    const s = g.sites[0];
    for (let t = 0; t < 6000 && !s.done; t++) sim.step(w, 1);
    p.gold = 3;
    w.wRegild(g, s);
    check(s.gilding && s.repair, "gilding never began");
    p.gold = 0;
    w.sandPlace(g, s.platform.feet.at(-1), w.MAT.EMPTY);
    g.tick += 3100;
    w.wRegild(g, s);
    check(!s.done && s.repair, "gilding bypassed the missing support");
  });

  test("raised buildings: an obstruction stops both builders and FINISH, then releases a stalled wonder", () => {
    const w = sim.load(1), g = w.g, s = project(w, "observatory"), f = s.platform;
    g.peasants.forEach(p => { p.task = null; p.x = 100.5; });
    g.tick = 20010;
    w.buildStep(g);
    check(g.sites.includes(s), "a mere shortage cancelled a wonder");
    const block = s.plan[0].i;
    w.sandPlace(g, block, w.MAT.INERT);
    w.curRaise(g, s);
    check(!s.done && !w.bNext(g, s, null) && !w.bFinished(g, s), "built over a blocked rung");
    check(s.plan.slice(f.count).every(e => !e.v || !w.bOk(g, e)), "FINISH skipped the foundation");
    check(g.feed.some(msg => msg.text.includes("could not finish the platform")), "announced a finished wonder");
    s.stock = { wood: 3 };
    const boards = g.peasants.reduce((n, p) => n + p.boards, 0);
    g.tick += 20010;
    w.buildStep(g);
    check(!g.sites.includes(s) && s.plan.every(e => !g.bmark[e.i]) && g.m[block] === w.MAT.INERT, "left a reservation or crushed the obstruction");
    check(g.peasants.reduce((n, p) => n + p.boards, 0) === boards + 3, "lost the stock");
  });

  test("raised buildings: a late abandonment brings down the telescope and its lens", () => {
    const w = sim.load(1), g = w.g, s = project(w, "observatory");
    const lens = () => s.plan.some(e => e.v === w.MAT.GLASS && w.bOk(g, e));
    for (let t = 0; t < 4000 && !lens(); t++) sim.step(w, 1);
    const parts = s.plan.filter(e => (e.v === w.MAT.GLASS || e.v === w.MAT.GIRDER) && w.bOk(g, e));
    check(!s.done && lens() && parts.some(e => e.v === w.MAT.GIRDER), "wanted a partially built telescope");
    w.sandPlace(g, s.platform.feet[0], w.MAT.EMPTY);
    g.peasants.forEach(p => { p.task = null; });
    g.tick = Math.ceil((g.tick + 20001) / 30) * 30;
    w.buildStep(g);
    check(!g.sites.includes(s) && parts.every(e => !g.bmark[e.i]), "abandoned dome still reserved");
    sim.step(w, 200);
    check(parts.every(e => g.m[e.i] === w.MAT.EMPTY), "floating telescope");
  });

  test("raised buildings: early abandonment returns supplies and clears only the site's own pieces", () => {
    for (const why of ["walk", "nothing"]) {
      const w = sim.load(1), g = w.g, s = project(w, "furnace"), p = g.peasants[0];
      const rung = s.plan[0].i, air = s.plan.find(e => !e.v).i;
      w.sandPlace(g, rung, w.MAT.LADDER);
      s.stock = { wood: 2 };
      const before = p.boards;
      for (let n = 0; n < (why === "walk" ? 25 : 7); n++) w.bFail(g, p, s, 120, why);
      check(!g.sites.includes(s) && p.boards === before + 2, "plan or materials left behind");
      check(!g.bmark[rung] && g.m[rung] !== w.MAT.LADDER && !g.m[air], "left rungs or filled the mouth");
    }
  });

  function village() {
    const h = H.open({ seed: 1, gw: 272 });
    h.key("c"); h.set("g.peasants", []); h.fill(0, 140, 272, 46, "STONE");
    for (let x = 0; x < 272; x += 6) h.fill(x, 140, 1, 1, "PLANK");
    h.give(["mine", "masonry", "deck", "storey"]);
    for (let i = 0; i < 5; i++) {
      h.spawnPeasant(135 + i, 139);
      for (const [k, v] of Object.entries({ mineCD: 1e6, stone: 35, boards: 30, logs: 0 })) h.set("g.peasants[" + i + "]." + k, v);
    }
    return h;
  }

  test("raised buildings: mixed recording rules and mid-run changes replay at the right tick", () => {
    for (const raised of [true, false]) {
      const h = village();
      h.eval("SEASONAL_PLANTS = false; RAISED_BUILDINGS = " + raised);
      h.step(50);
      h.set("RAISED_BUILDINGS", !raised);
      h.step(1450);
      const sc = h.scenario();
      check(sc.version === 23 && !!sc.raisedBuildings === raised, "forgot the starting rule");
      check(h.replay(sc).matches && h.game.RAISED_BUILDINGS === !raised, "mixed rules diverged or leaked");
    }
  });

  test("raised buildings: a village starts its own watchtower and old recordings keep their rules", () => {
    const h = village();
    h.step(1500);
    const sc = h.scenario(), built = () => h.g.sites.some(s => s.kind === "tower" && s.platform && s.done);
    check(sc.version >= 25 && built(), "no autonomous tower");
    h.replay({ ...sc, version: 24 });
    check(!h.g.sites.some(s => s.platform) && h.game.RAISED_BUILDINGS, "old rules or restoration broke");
    check(h.replay(sc).matches && built(), "new recording diverged");
  });
};
