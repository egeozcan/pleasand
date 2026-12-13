"use strict";

const H = require("../harness");
module.exports = function (test, check) {
  function bank(gw = 272, seed = 7) {
    const h = H.open({ seed, gw }), w = h.game, g = h.g;
    h.key("c"); h.set("g.peasants", []); h.set("g.ducks", []);
    h.fill(20, 80, 71, 40, "STONE");
    h.fill(91, 115, 60, 5, "STONE");
    h.fill(151, 80, 80, 40, "STONE");
    h.fill(91, 80, 60, 35, "WATER");
    return { h, g, w };
  }
  function launch(gw, seed) {
    const { h, g, w } = bank(gw, seed);
    h.key(" "); h.select("PEASANT"); h.tap(80, 71); h.tap(115, 96); h.key(" ");
    return { h, g, w, p: g.peasants[0], q: g.peasants[1] };
  }
  function pixels(h, col) {
    const w = h.game, g = h.g, before = h.hash();
    g.px.fill(0);
    w.rngSide(w.peasantsDraw)(g);
    check(h.hash() === before, "drawing changed the simulation");
    return g.px.filter(c => c === col).length;
  }
  function replay(h, ticks) {
    const save = JSON.stringify(h.saveDoc({ keyframes: 0 })), start = h.hash();
    h.step(ticks);
    const end = h.hash();
    check(!h.load(save).checksFailed.length && start === h.hash(), "save lost the scene");
    h.step(ticks);
    check(end === h.hash(), "a different outcome after loading");
  }

  test("rescue: two PEASANT clicks, a cast, a pull and a life saved in each direction", function () {
    for (const gw of [272, 1088]) {
      const { h, g, w, p, q } = launch(gw);
      let wind = 0, flight = 0, stroke = 0, reached = 0;
      const water = () => g.m.filter(c => c === w.MAT.WATER).length + (g.airMoisture || 0), drops = water();
      for (let t = 0; t < 270 && !q.waveUntil; t++) {
        h.step(1);
        if (!q.rescue) continue;
        check(q.rescue.from === p.id && p.task?.who === q.id && p.x < 91 && !p.swimming, "lost the end on the bank");
        if (p.pose === "cast") wind++;
        if (p.pose === "heave") stroke++;
        if (p.pose === "handsOut" && q.rescue.pulled) reached++;
        if (g.tick - q.rescue.start === 21) {
          flight = pixels(h, w.R_RED);
          check(flight > 4 && g.px.includes(w.R_GOLD) && w.pMood(g, p).includes(q.short), "invisible ring or no target on the card");
        }
      }
      check(wind >= 8 && flight && stroke > 12 && reached > 12 && q.waveUntil && g.feed.some(f => f.key === "lifeline"), "missing a beat of the rescue");
      check(!q.swimming && q.x < 91 && q.y === 79 && q.breath === w.P_BREATH && !p.task && !q.rescue, "the ring did not bring the swimmer ashore");
      check(water() === drops && pixels(h, w.R_BLUE) && w.curLines(g, { k: "p" }, q, 40).some(l => l.l === "SCARF"), "the scarf took water or was invisible");
      w.curDo(g, "cur:burn:p:" + p.id);
      h.step(5);
      check(p.fire && p.rescue?.from === q.id && !p.rescue.ring, "the swimmer did not return the favour");
      for (let t = 0; t < 19 && p.fire; t++) h.step(1);
      check(!p.fire && !p.roll && !p.fireTo && p.wrappedUntil > g.tick && !q.soakedUntil && !q.task, "a scarf must smother once and let go");
      check(g.feed.some(f => f.key === "scarf") && pixels(h, w.R_BLUE), "no payoff for the second save");
    }
  });

  test("rescue: put a torch on the bank instead and the swimmer dries their scarf", function () {
    const { h, g, w, p, q } = launch();
    for (let t = 0; t < 270 && !q.waveUntil; t++) h.step(1);
    check(q.waveUntil && q.soakedUntil > g.tick, "no wet swimmer on the bank");
    h.key(" "); h.select("TORCH");
    for (let i = 0; i < 4; i++) h.key("[");
    h.tap(73, 74); h.key(" ");
    for (let t = 0; t < 150 && !q.snugUntil; t++) h.step(1);
    check(q.snugUntil > g.tick && !p.fire && !q.fire && !q.soakedUntil && pixels(h, w.R_GOLD), "the torch brush did not dry the scarf");
  });

  test("rescue: the save remembers a cast, a tow and a scarf in flight", function () {
    for (const tick of [80, 125]) {
      const { h, q, g } = launch();
      h.step(tick);
      check(q.rescue && !!q.rescue.pulled === (tick === 125), "wrong phase to save");
      replay(h, 185 - tick);
      const [a, b] = g.peasants;
      check(b.x < 91 && b.waveUntil && b.soakedUntil > g.tick, "did not land wet");
      if (tick === 125) {
        h.game.curBurnP(g, a); h.step(6);
        check(a.rescue?.from === b.id && !a.rescue.ring, "no flying scarf");
        replay(h, 15);
        check(g.peasants[0].wrappedUntil > g.tick && !g.peasants[1].soakedUntil, "loaded scarf lost or spent twice");
      }
    }
  });

  test("rescue: glass, a missing bank, the hand and an emptied pond all cut the line", function () {
    for (const change of ["glass", "drain", "bank", "helper", "swimmer", "pond", "ice", "hot", "timeout"]) {
      const { h, g, w, p, q } = launch();
      h.step(change === "glass" ? 80 : 122);
      check(q.rescue?.from === p.id, "no line before " + change);
      const x = Math.floor(q.x), y = Math.floor(q.y);
      if (change === "glass") h.fill(99, 50, 1, 50, "GLASS");
      if (change === "drain") h.place(x - 1, y + 1, "DRAIN");
      if (change === "bank") h.fill(75, 80, 11, 40, "EMPTY");
      if (change === "helper") w.peasantGrab(g, p, false);
      if (change === "swimmer") w.peasantGrab(g, q, false);
      if (change === "pond") h.fill(91, 80, 60, 35, "EMPTY");
      if (change === "ice") h.fill(91, 79, 60, 1, "ICE");
      if (change === "hot") h.place(Math.floor(p.x), 80, "TORCH");
      if (change === "timeout") q.rescue.start -= 250;
      h.step(1);
      check(!q.rescue && p.task?.kind !== "rescue" && !g.feed.some(f => f.key === "lifeline"), change + " left them attached or claimed a rescue");
      if (change === "glass" || change === "helper") check(q.swimming && !q.dead, "did not go back to swimming");
    }
  });

  test("rescue: drop the line before stepping down onto a submerged hazard", function () {
    for (const drop of [1, 2]) {
      const { h, g, w, p, q } = launch();
      h.step(121);
      const x = Math.floor(q.x) - 1, y = Math.floor(q.y);
      h.place(x, y + drop + 1, "TORCH");
      check(q.rescue?.pulled && !w.navHazard(g, x, y) && w.navHazard(g, x, y + drop), "expected a hazard below the next stroke");
      h.step(1);
      check(Math.floor(q.x) > x && !q.rescue && !p.task, "towed a swimmer down onto a torch");
    }
  });

  test("rescue: the ring will not lift a swimmer into the reach of a drain", function () {
    const { h, g, w, p, q } = launch();
    h.step(111);
    h.key(" "); h.select("DRAIN");
    for (let i = 0; i < 4; i++) h.key("[");
    h.tap(110, 81); h.key(" ");
    const x = Math.floor(q.x), y = Math.floor(q.y);
    check(q.rescue?.pulled && !w.navHazard(g, x, y) && w.navHazard(g, x, y - 1), "expected a drain just above the swimmer");
    h.step(4);
    check(!q.dead && !q.rescue && !p.task && !w.navHazard(g, Math.floor(q.x), Math.floor(q.y)), "lifted into a drain");
    h.step(25);
    check(!q.dead && q.swimming && q.x < x, "did not swim clear after release");
  });

  test("rescue: a stung neighbour waits until the limp wears off", function () {
    const { h, g, p, q } = launch();
    p.stingUntil = 84;
    h.step(80);
    check(q.swimming && !q.rescue && p.task?.kind !== "rescue", "a limping neighbour cast the ring");
    h.step(8);
    check(g.tick > p.stingUntil && q.rescue?.from === p.id, "still limping after recovery");
  });

  test("rescue: one available pair, never a busy neighbour, broken sightline or a casual dip", function () {
    const { h, w, g } = bank();
    function onBank(x) { const p = w.peasantSpawn(g, x, 79, true); p.idle = 200; return p; }
    const busy = onBank(89), laden = onBank(87), hungry = onBank(85), near = onBank(80), far = onBank(76);
    const a = w.peasantSpawn(g, 106, 105, true), b = w.peasantSpawn(g, 110, 106, true);
    busy.task = { kind: "build", site: 42 }; laden.barrel = 1; hungry.hunger = w.P_HUNGRY * 4 + 1;
    h.fill(96, 60, 1, 20, "GLASS"); h.step(30);
    check(!a.rescue && !b.rescue, "cast through glass");
    h.fill(96, 60, 1, 20, "EMPTY"); h.step(4);
    check(laden.barrel && !laden.task, "a neighbour still holding an oil barrel cast the ring");
    check(a.rescue?.from === near.id && b.rescue?.from === far.id && busy.task.kind === "build" && !hungry.task, "bad choice of helpers");
    check(near.task.who === a.id && far.task.who === b.id, "two ends on one ring");
    w.pIgnite(g, near); h.step(1);
    check(!a.rescue && b.rescue?.from === far.id, "a burning rescuer kept hauling, or cut both lines");
    const quiet = bank();
    const p = quiet.w.peasantSpawn(quiet.g, 85, 79, true); p.idle = 120;
    const q = quiet.w.peasantSpawn(quiet.g, 110, 85, true);
    quiet.h.step(90);
    check(q.swimming && !q.rescue && !p.task, "a casual swimmer was dragged out");
    q.swimT = 305; quiet.h.step(5);
    check(q.rescue?.from === p.id, "ignored a tiring swimmer");
  });

  test("rescue: burst kicks beat ordinary paddling, a lid still costs a life, and a fire dive calls for help", function () {
    function surface(fast, lid) {
      const { h, w, g } = bank();
      if (!fast) h.eval("RESCUES = false");
      if (lid) h.fill(91, 76, 60, 4, "GLASS");
      const q = w.peasantSpawn(g, 120, 113, true);
      let kick = false;
      for (let t = 0; t < 330 && !q.dead; t++) {
        h.step(1);
        if (fast && !lid && !kick && w.rescueKick(g, q)) {
          kick = true;
          check(pixels(h, w.R_FOAM) && q.breath === w.P_BREATH - g.tick, "no bubbles, or a free breath");
        }
        if (q.breath > w.P_BREATH - g.tick) break;
      }
      if (lid) check(q.dead && g.causes.drown === 1, "breathed under a sealed lid");
      else check(!q.dead && (!fast || kick), "the lone swimmer never kicked up for air");
      return g.tick;
    }
    check(surface(true, false) + 10 < surface(false, false), "burst kicks had no useful effect");
    surface(true, true);
    const { h, g, w } = bank(), p = w.peasantSpawn(g, 82, 79, true), q = w.peasantSpawn(g, 109, 85, true);
    p.idle = 120; w.pIgnite(g, q); h.step(5);
    check(!q.fire && q.breath === w.P_BREATH && q.rescue?.from === p.id, "they missed somebody taking a dip to put out a fire");
  });

  function road() {
    const { h, w, g } = bank();
    h.fill(91, 80, 60, 35, "STONE");
    const p = w.peasantSpawn(g, 61.5, 79, true);
    p.idle = 220; p.hunger = 0;
    return { h, g, w, p };
  }
  function dunk(h, p, mat = "WATER", hot = false) {
    const x = Math.floor(p.x), y = Math.floor(p.y);
    h.fill(x, y - 4, 1, 5, mat);
    if (hot) h.setTemp(x, y - 2, 95);
    h.game.pStep(h.g, p);
    h.fill(x, y - 4, 1, 5, "EMPTY");
  }
  test("rescue: a wet scarf works on yourself exactly once, including while rolling", function () {
    for (const mat of ["WATER", "SALTWATER", "OIL", "ACID", "HONEY", "hot"]) {
      const { h, g, w, p } = road();
      dunk(h, p, mat === "hot" ? "WATER" : mat, mat === "hot");
      if (mat !== "WATER" && mat !== "SALTWATER") { check(!p.soakedUntil, "wet scarf from " + mat); continue; }
      check(p.soakedUntil, "no scarf from " + mat);
      w.pIgnite(g, p); p.roll = 1; h.step(10);
      check(p.fire && p.roll && pixels(h, w.R_BLUE), "the rolling wrap was invisible");
      h.step(9);
      check(!p.fire && !p.roll && !p.soakedUntil && p.wrappedUntil, "did not smother self");
      w.pIgnite(g, p); h.step(2);
      check(p.fire && !p.soakedUntil, "the scarf made them fireproof");
    }
    const { h, g, w, p } = road();
    h.place(61, 72, "WATER"); w.pStep(g, p);
    check(!p.soakedUntil, "a wet hat charged the scarf");
    p.soakedUntil = g.tick + 1; w.pIgnite(g, p); h.step(18);
    check(!p.wrappedUntil, "an expired scarf was used");
  });

  test("rescue: a wall, a bucket or a splash saves the helper's scarf", function () {
    for (const change of ["wall", "bucket", "splash", "range"]) {
      const { h, w, g, p } = road(), q = w.peasantSpawn(g, 74, 79, true);
      dunk(h, p); q.dir = -1; w.pIgnite(g, q); q.roll = 1;
      h.step(6);
      check(q.rescue?.from === p.id && !q.rescue.ring, "no scarf in flight");
      if (change === "wall") h.fill(67, 55, 1, 25, "GLASS");
      if (change === "range") q.x += 20;
      if (change === "splash") { h.place(74, 79, "WATER"); w.pStep(g, q); }
      if (change === "bucket") {
        const b = w.peasantSpawn(g, 76, 79, true);
        b.pail = [{ m: w.MAT.WATER, sh: 0, q: 0 }]; w.iDouse(g, b, q);
      }
      h.step(2);
      check(!q.rescue && !q.wrappedUntil && p.soakedUntil > g.tick && p.task?.kind !== "rescue", "spent a scarf despite " + change);
      check(!!q.fire === (change === "wall" || change === "range"), "wrong fire outcome after " + change);
    }
  });

  test("rescue: a real torch dries a wet scarf, saving half the cold until the next dunk or expiry", function () {
    const { h, g, w, p } = road();
    dunk(h, p); h.place(49, 79, "TORCH");
    for (let i = 0; i < 160 && !(p.task?.act >= 25); i++) h.step(1);
    check(p.x < 61 && p.task?.kind === "toast" && p.task.act >= 25 && p.pose === "handsOut", "did not come over to the flame");
    check(w.pMood(g, p).includes("scarf") && pixels(h, w.R_GOLD), "no sign of the scarf warming up");
    replay(h, 40);
    const q = g.peasants[0];
    check(q.snugUntil > g.tick && !q.soakedUntil && pixels(h, w.R_GOLD), "no wearable warmth");
    g.seasonStart = g.tick - w.SEASON_TICKS;
    q.x = 130; q.cold = 0;
    w.pHeat(g, q, 130, 79);
    check(q.cold === w.WINTER_LOSS / 2, "a warm scarf failed to insulate");
    g.tick = q.snugUntil; q.cold = 0; w.pHeat(g, q, 130, 79);
    check(q.cold === w.WINTER_LOSS, "still insulated after expiry");
    q.snugUntil = g.tick + 500;
    dunk(h, q);
    check(!q.snugUntil && q.soakedUntil > g.tick, "re-wetting kept the warmth");
  });

  test("rescue: a lost flame, blocked hearth, hunger or injury interrupts drying", function () {
    for (const change of ["fire", "wall", "hungry", "sting", "rescue"]) {
      const { h, w, g, p } = road();
      dunk(h, p); h.place(54, 79, "TORCH"); h.step(28);
      check(p.task?.kind === "toast" && p.task.act, "not drying before " + change);
      if (change === "fire") h.fill(40, 45, 20, 35, "EMPTY");
      if (change === "wall") h.fill(58, 60, 1, 20, "GLASS");
      if (change === "hungry") p.hunger = w.P_HUNGRY * 4;
      if (change === "sting") p.stingUntil = g.tick + 600;
      if (change === "rescue") { const q = w.peasantSpawn(g, 74, 79, true); w.pIgnite(g, q); q.roll = 1; }
      h.step(6);
      check(p.task?.kind !== "toast" && !p.snugUntil && p.soakedUntil > g.tick, "dried despite " + change);
      if (change === "rescue") check(p.task?.kind === "rescue", "let the neighbour burn");
    }
  });

  test("rescue: drying starts over after a retreat from hot work", function () {
    const { h, w, g, p } = road();
    Object.assign(p, { soakedUntil: 720, anim: 0 });
    g.wAny = true;
    w.bNew(g, "foundry", p, [], [61, 79, 66, 84], { wonder: true });
    h.place(67, 75, "EMBER");
    /* Step just the walker so the ember stays put until we take it away. */
    function walk(ticks) {
      for (let i = 0; i < ticks; i++) { g.tick++; w.pStep(g, p); w.rescueStep(g); }
    }
    walk(70);
    check(p.task?.kind === "toast" && p.task.act === w.SCARF_DRY - 1, "not about to finish drying");
    h.setTemp(61, 77, 900); walk(1);
    check(p.task?.kind === "wcool", "did not step back from the heat");
    h.setTemp(61, 77, 20); h.place(67, 75, "EMPTY"); walk(120);
    h.place(67, 75, "EMBER"); walk(40);
    check(!p.snugUntil && p.soakedUntil > g.tick, "returned to a relit fire with the old drying time");
    walk(80);
    check(p.snugUntil > g.tick, "could not dry the scarf again");
  });

  test("rescue: new scenarios replay the ring, old ones keep the original swim", function () {
    const { h } = launch(); h.step(130);
    const sc = h.scenario(), replay = H.open();
    check(sc.version >= 15 && replay.replay(sc).matches && replay.g.peasants[1].rescue?.pulled, "new rescue did not replay");
    const ring = { ...sc, version: 15, hash: "46075da4" };   /* recorded at 6850b25 */
    check(replay.replay(ring).matches && replay.g.peasants[1].rescue?.pulled, "version 15 lost the ring");
    const old = launch(); old.h.eval("RESCUES = false; MINERAL_SUPPLY = false"); old.h.step(130);
    const before = old.h.scenario();
    check(before.version === 14 && replay.replay(before).matches && !replay.g.peasants[1].soakedUntil && replay.game.RESCUES, "old swim changed or affected a later game");
  });
};
