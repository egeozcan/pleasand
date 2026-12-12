/* =====================================================================
   PLEASAND  --  test/cursor.js

   CURSOR (cursor.ts, docs/cursor-plan.md): the tool at the top of the
   list. a click picks somebody or something and a card says how they
   are; a drag looks along the valley; the card's buttons strike, burn,
   bless, put up and knock down. required by test/run.js
   ===================================================================== */
"use strict";
var H = require("../harness");

module.exports = function (test, check, sim) {
  function sites(g, kind) { return g.sites.filter(function (s) { return s.kind === kind; }); }
  function counts(g) { var c = {}; for (var j = 0; j < g.m.length; j++) c[g.m[j]] = (c[g.m[j]] || 0) + 1; return c; }
  /* a calm peasant in the open, nothing on fire, nobody carried */
  function calm(h) {
    var g = h.g;
    for (var k = 0; k < g.peasants.length; k++) { var p = g.peasants[k]; if (!p.dead && p.state === "walk" && !p.fire && !p.ride && !p.aboard) return p; }
    return null;
  }
  /* a finished house of the first peasant's (seed 6), put up at once */
  function housed(seed, done) {
    var h = H.open({ seed: seed || 6 }), w = h.game, g = h.g, p = g.peasants[0];
    p.logs = 20;
    check(w.bPlanHouse(g, p), "(the test wants a house)");
    var s = sites(g, "house").filter(function (q) { return !q.hut && q.owner === p.id; })[0];
    if (done !== false) { sim.build(w, s); w.bFinish(g, s, p); }
    g.peasants.forEach(function (o) { if (o.task && o.task.kind === "build") o.task = null; });
    return { h: h, w: w, g: g, p: p, s: s, M: w.MAT };
  }
  function act(h, a) { h.game.curDo(h.g, a); h.step(1); }

  test("cursor: CURSOR is at the top of the list, above PEASANT, and paints nothing", function () {
    var h = H.open({ seed: 3 }), g = h.g, w = h.game;
    check(w.PICK[0].name === "CURSOR" && w.PICK[1].name === "PEASANT", "CURSOR is not first, above PEASANT: " + w.PICK[0].name + ", " + w.PICK[1].name);
    h.select("CURSOR");
    check(w.curOn(g), "selecting CURSOR does not make it the brush");
    var before = counts(g), n = g.peasants.length;
    h.drag(100, 30, 140, 30, { ticks: 6 });
    h.drag(100, 30, 140, 30, { ticks: 6, btn: 2 });
    var after = counts(g);
    /* (the valley goes on meanwhile: what matters is that nothing came out of the brush) */
    check(g.peasants.length === n, "a drag with CURSOR made peasants");
    check((after[w.MAT.SAND] || 0) <= (before[w.MAT.SAND] || 0) + 2 && !(after[w.MAT.EMPTY] > before[w.MAT.EMPTY] + 40), "a drag with CURSOR painted, or erased");
  });

  test("cursor: a click on a peasant selects them; on a house, the house; on nothing, nothing; the right button lets go", function () {
    var C = housed(6), h = C.h, g = C.g, w = C.w, p = calm(h);
    h.select("CURSOR");
    h.tap(Math.floor(p.x), Math.floor(p.y) - 2);
    check(g.cur && g.cur.k === "p" && g.cur.id === p.id, "a click on a peasant did not select them: " + JSON.stringify(g.cur));
    h.step(1);
    check(g.curCard && g.curCard.title === p.name, "the card does not name them: " + (g.curCard && g.curCard.title));
    var s = C.s, x = (s.x0 + s.x1) >> 1, y = s.y1 - 1;
    g.peasants.forEach(function (q) { if (Math.abs(q.x - x) < 4) q.x = 2; });
    h.tap(x, y);
    check(g.cur && g.cur.k === "s" && g.cur.id === s.id, "a click on a house did not select it: " + JSON.stringify(g.cur));
    h.step(1);
    check(g.curCard && /HOUSE/.test(g.curCard.title), "the card does not say it is a house: " + (g.curCard && g.curCard.title));
    h.tap(x, 2);
    check(!g.cur, "a click on the empty sky kept the selection");
    h.tap(x, y);
    h.mouse(x, 2); h.down(2); h.up();
    check(!g.cur, "the right button did not let go of the selection");
  });

  test("cursor: a drag with CURSOR moves the view along the valley, and a fling glides on", function () {
    var h = H.open({ seed: 2, gw: 816 }), g = h.g, w = h.game;
    check(w.camMax(g) > 0, "(the test wants a valley wider than the screen)");
    h.cam(200);
    h.select("CURSOR");
    var was = g.camX;
    h.drag(250, 20, 200, 20, { ticks: 10 });
    check(g.camX > was + 30, "dragging left did not move the view right: " + was + " -> " + g.camX);
    check(!g.cur, "a drag selected something");
    var c2 = g.camX;
    h.step(60);
    check(g.camX > c2 + 5, "a fast drag let go did not glide on: " + c2 + " -> " + g.camX);
  });

  test("cursor: SMITE: down they go, struck from above; those near panic and think less of the sky", function () {
    var h = H.open({ seed: 4 }), g = h.g, w = h.game, p = calm(h);
    var near = g.peasants.filter(function (q) { return q !== p && !q.dead && Math.abs(q.x - p.x) < 20 && Math.abs(q.y - p.y) < 20; });
    near.forEach(function (q) { q.sleep = 0; q.feel = 0; });
    h.select("CURSOR");
    w.curDo(g, "cur:sel:p:" + p.id);
    act(h, "cur:smite:p:" + p.id);
    check(p.dead, "smitten, and not dead");
    check(g.dead.some(function (d) { return d.name === p.name; }), "no grave for the smitten");
    near.forEach(function (q) { check(q.dead || q.feel < 0, q.name + " saw it and thinks no less of the sky: " + q.feel); });
    h.step(10);
    check(!g.cur && g.curGone && /HERE LIES/.test(g.curGone.title), "the card did not turn into an epitaph: " + JSON.stringify(g.curGone));
  });

  test("cursor: FEED: fed, put out, warmed; the sky booked once for five, and thanked", function () {
    var h = H.open({ seed: 4 }), g = h.g, w = h.game, p = calm(h);
    p.hunger = 9999; p.cold = 50; p.panic = 30; p.feel = 0;
    act(h, "cur:feed:p:" + p.id);
    check(p.hunger < 100 && !p.cold && !p.panic, "fed, and still hungry, cold or in a panic: " + [p.hunger, p.cold, p.panic]);
    check(p.feel > 0, "fed, and no fonder of the sky: " + p.feel);
    var kind = g.hand.kind, feel = p.feel;
    for (var k = 0; k < 4; k++) { p.hunger = 9999; act(h, "cur:feed:p:" + p.id); }
    check(g.hand.kind === kind && p.feel === feel, "five feedings in a row booked as five kindnesses: " + [kind, g.hand.kind, feel, p.feel]);
    check(p.owed > 0, "fed, and nothing owed the sky");
    check(w.curWhyNot(g, { k: "p", id: p.id }, p, "feed"), "a peasant with nothing wrong could still be fed");
  });

  test("cursor: BURN a peasant sets them alight; not one in the water", function () {
    var h = H.open({ seed: 4 }), g = h.g, w = h.game, p = calm(h);
    act(h, "cur:burn:p:" + p.id);
    check(p.fire || p.dead, "burned, and not on fire");
    var q = g.peasants.filter(function (o) { return o !== p && !o.dead; })[0];
    q.swimming = 1;
    check(w.curWhyNot(g, { k: "p", id: q.id }, q, "burn") === "under water", "a swimmer could be burned");
  });

  test("cursor: COMPLETE a house going up: all at once, finished, and news that says so", function () {
    var C = housed(6, false), h = C.h, g = C.g, w = C.w, s = C.s;
    check(!s.done, "(the test wants a house not yet up)");
    g.feed = [];
    act(h, "cur:raise:s:" + s.id);
    check(s.done, "COMPLETE did not finish the house");
    check(w.curWhole(g, s), "COMPLETE left cells of it not as planned");
    check(g.feed.some(function (f) { return /all at once/.test(f.text); }), "no news of a house going up all at once: " + JSON.stringify(g.feed.map(function (f) { return f.text; })));
    check(!g.feed.some(function (f) { return /built a/.test(f.text); }), "the ordinary news of a house built came too");
    check(w.curWhyNot(g, { k: "s", id: s.id }, s, "raise") === "already finished", "a finished house can still be completed");
  });

  test("cursor: RESTOCK a house going up: all it wants on its pile, and built from it without anybody fetching", function () {
    var C = housed(6, false), h = C.h, g = C.g, w = C.w, s = C.s, c = { k: "s", id: s.id };
    var need = w.bNeed(g, s, "wood");
    check(need > 1 && !w.curWhyNot(g, c, s, "stock"), "(the test wants a house wanting wood)");
    g.feed = [];
    act(h, "cur:stock:s:" + s.id);
    check(w.bNeed(g, s, "wood") <= 1e-6 && s.stock.wood >= need - 1e-6, "RESTOCK left it wanting wood: " + w.bNeed(g, s, "wood"));
    check(g.feed.some(function (f) { return /the sky left/.test(f.text); }), "no news of what the sky left");
    check(w.curWhyNot(g, c, s, "stock") === "it wants nothing brought", "a house with all it wants could be restocked again");
    /* (and nobody carrying a thing: they build it off the pile) */
    g.peasants.forEach(function (o) { o.logs = 0; o.boards = 0; o.stone = 0; });
    h.step(6000);
    check(s.done || w.bShare(g, s) > 0.5, "a house with all it wants on its pile did not get built: " + Math.round(w.bShare(g, s) * 100) + "%");
  });

  test("cursor: RESTOCK a built furnace: ore and coal on its pile; a finished house wants for nothing", function () {
    var C = housed(6), g = C.g, w = C.w, s = C.s;
    check(w.curWhyNot(g, { k: "s", id: s.id }, s, "stock") === "built, and wants for nothing", "a finished house could be restocked");
    var f = { kind: "furnace", done: true, stock: { ore: 3 }, plan: [], id: 9999 };
    var W = w.curStockWants(g, f);
    check(W.ore === 9 && W.coal === 12, "a furnace does not want its ore and coal: " + JSON.stringify(W));
  });

  test("cursor: PRIORITY pulls hands to a site: the empty-handed build off its pile, carriers bring there first", function () {
    var C = housed(6, false), h = C.h, g = C.g, w = C.w, s = C.s, c = { k: "s", id: s.id };
    check(!w.curWhyNot(g, c, s, "prio"), "a house going up cannot be put first");
    act(h, "cur:prio:s:" + s.id);
    check(s.prio === true, "PRIORITY did not mark it");
    w.curDo(g, "cur:sel:s:" + s.id); h.select("CURSOR"); h.step(1);
    var b = g.curCard.btns.filter(function (x) { return x.act === "cur:prio:s:" + s.id; })[0];
    check(b && b.on, "the PRIORITY button does not show it on");
    /* an empty-handed peasant, with the pile paying for the next cell: off to it */
    act(h, "cur:stock:s:" + s.id);
    var q = g.peasants.filter(function (o) { return !o.dead && o.id !== C.p.id; })[0] || C.p;
    q.logs = 0; q.boards = 0; q.task = null;
    check(w.bPrioSite(g, q) === s, "an empty-handed peasant is not sent to the site put first");
    /* a carrier, with another site nearer to them: the one put first all the same */
    var far = s.cx + 300 < g.gw ? s.cx + 300 : s.cx - 300;
    q.x = far; q.logs = 5;
    var near = { kind: "house", cx: far + 5, cy: s.cy, plan: s.plan, stock: {}, helped: {}, id: 9998 };
    g.sites.push(near);
    var got = w.bNearestSite(g, q, 170);
    g.sites.pop();
    check(got === s, "a carrier went to the nearer site, not the one put first: " + (got && got.id));
    act(h, "cur:prio:s:" + s.id);
    check(!s.prio, "a second PRIORITY did not let it off");
    sim.build(w, s); w.bFinish(g, s, C.p); s.prio = true; w.bFinish(g, s, C.p);
    check(!s.prio && w.curWhyNot(g, c, s, "prio") === "built. nothing to see to", "a finished house is still put first");
  });

  test("cursor: DESTROY a house: down in grains, the site gone, the owner told", function () {
    var C = housed(6), h = C.h, g = C.g, w = C.w, s = C.s, M = C.M, id = s.id;
    var L = w.curStanding(g, s).length;
    check(L > 20, "(the test wants a house standing)");
    var np = g.np;
    w.curDo(g, "cur:sel:s:" + id);
    act(h, "cur:raze:s:" + id);
    check(g.np > np + L / 2, "a house knocked down threw up no grains: " + np + " -> " + g.np);
    check(!w.bSite(g, id), "a house knocked down is still a site");
    check(g.feed.some(function (f) { return /knocked down/.test(f.text); }), "no news of the sky knocking it down");
    h.step(300);
    var planks = 0;
    for (var j = 0; j < g.m.length; j++) if (g.m[j] === M.PLANK) planks++;
    check(planks < L / 4, "the house's planks are still standing: " + planks);
    h.step(10);
    check(!g.cur, "the card did not shut on a house that is gone");
  });

  test("cursor: BURN a house lights it at its door and somewhere else", function () {
    var C = housed(6), g = C.g, w = C.w, s = C.s, M = C.M;
    w.curDo(g, "cur:burn:s:" + s.id);
    var lit = 0;
    s.plan.forEach(function (e) { if (g.m[e.i] === M.EMBER || g.m[e.i] === M.FIRE) lit++; });
    check(lit === 2, "a house set on fire is alight at " + lit + " places, not two");
  });

  test("cursor: a press on the card does its button, and never reaches the field", function () {
    var h = H.open({ seed: 4 }), g = h.g, w = h.game, p = calm(h);
    h.select("CURSOR");
    w.curDo(g, "cur:sel:p:" + p.id);
    h.step(1);
    var C = g.curCard;
    check(C && C.btns.length >= 3, "a selected peasant's card has no buttons");
    var b = C.btns.filter(function (q) { return /feed/.test(q.act) || /FEED|HEAL/.test(q.label || ""); })[0];
    check(b, "no FEED on a peasant's card: " + C.btns.map(function (q) { return q.act; }));
    p.hunger = 9999;
    var mx = b.x + b.w / 2, my = b.y + b.h / 2, a = w.curActAt(g, mx, my);
    check(a === "cur:eat" || /cur:feed/.test(a), "a press on FEED is " + a);
    /* (anywhere else on the card: nothing, but not the field either) */
    check(w.curActAt(g, C.x + 1, C.y + 1) === "cur:eat", "a press on the card's edge is not eaten");
  });

  test("cursor: DESTROY of a house with somebody in it wants a second press, while it waits", function () {
    var C = housed(6), h = C.h, g = C.g, w = C.w, s = C.s, p = C.p;
    p.x = (s.ix0 + s.ix1 + 1) / 2; p.y = s.F - 1; p.idle = 999;
    check(w.bOccupied(g, s), "(the test wants somebody at home)");
    h.select("CURSOR");
    w.curDo(g, "cur:sel:s:" + s.id);
    h.step(1);
    var b = g.curCard.btns.filter(function (q) { return /raze|arm/.test(q.act); })[0];
    check(b && /arm/.test(b.act), "DESTROY goes at the first press: " + (b && b.act));
    w.curDo(g, b.act);
    h.step(1);
    b = g.curCard.btns.filter(function (q) { return /raze|arm/.test(q.act); })[0];
    check(b && /cur:raze/.test(b.act), "armed, DESTROY does not knock it down: " + (b && b.act));
    g.t += 3;
    h.step(1);
    b = g.curCard.btns.filter(function (q) { return /raze|arm/.test(q.act); })[0];
    check(b && /arm/.test(b.act), "armed DESTROY did not go back to waiting");
  });

  test("cursor: a valley picked, struck and dragged with CURSOR replays to the same valley", function () {
    var h = H.open({ seed: 4 }), g = h.g, p = calm(h);
    h.select("CURSOR");
    h.tap(Math.floor(p.x), Math.floor(p.y) - 2);
    h.step(2);
    var b = g.curCard && g.curCard.btns.filter(function (q) { return /smite/.test(q.act); })[0];
    check(b, "no SMITE button");
    h.tap((b.x + b.w / 2 - h.PANEL) / h.CELL - 0.5 + (g.camI || 0), (b.y + b.h / 2 - h.PLAY_Y) / h.CELL - 0.5);
    h.step(30);
    check(p.dead, "a press on SMITE did not strike them down");
    h.drag(100, 30, 60, 30, { ticks: 6 });
    h.step(60);
    var sc = h.scenario(), r = H.open({ seed: sc.seed });
    r.replay(sc);
    check(r.hash() === sc.hash, "a CURSOR scenario replays to another valley");
  });

  test("cursor: an old save, from before CURSOR, loads with the brush it had", function () {
    var w = H.open({ seed: 1 }).game;
    check(w.PICK[w.saveSelOf({}, { sel: 7, tales: 1 }, false)].name === "SAND", "an old save's SAND shifted");
    check(w.PICK[w.saveSelOf({}, { sel: 32, tales: 1 }, false)].name === "ERASE", "an old save's ERASE shifted");
    check(w.PICK[w.saveSelOf({}, { sel: 31 }, false)].name === "ERASE", "ERASE shifted in a save from before wet concrete");
  });

  test("cursor: Q in a recording from before CURSOR picked nothing, and replays so", function () {
    var h = H.open({ seed: 3 });
    h.select("SAND"); h.key("q"); h.tap(100, 30); h.step(30);
    var sc = h.scenario();
    sc.picks = sc.picks.filter(function (n) { return n !== "CURSOR"; });
    var r = H.open({ seed: 3 });
    r.replay(sc);
    check(r.pick[r.g.sel].name === "SAND", "an old Q picked CURSOR on replay: " + r.pick[r.g.sel].name);
  });

  test("cursor: a drag let go before the update that would have seen it moving is a drag, not a click", function () {
    var h = H.open({ seed: 2, gw: 816 }), g = h.g, w = h.game, p = calm(h);
    h.cam(200); h.select("CURSOR");
    h.mouse(Math.floor(p.x), Math.floor(p.y) - 2); h.down(0);
    h.mouse(Math.floor(p.x) - 20, Math.floor(p.y) - 2); h.up();
    check(!g.cur, "a fast drag selected what it began on");
    void w;
  });

  test("cursor: a right press on SMITE is used up, and smites nobody", function () {
    var h = H.open({ seed: 4 }), g = h.g, w = h.game, p = calm(h);
    h.select("CURSOR"); w.curDo(g, "cur:sel:p:" + p.id); h.step(1);
    var b = g.curCard.btns.filter(function (q) { return /smite/.test(q.act); })[0];
    h.mouse((b.x + b.w / 2 - h.PANEL) / h.CELL - 0.5 + (g.camI || 0), (b.y + b.h / 2 - h.PLAY_Y) / h.CELL - 0.5);
    h.down(2); h.up(); h.step(2);
    check(!p.dead, "a right press on SMITE smote");
  });

  test("cursor: a great work put up by the sky counts for what comes after it, and its achievement waits for one the village builds", function () {
    var h = H.open({ seed: 4 }), g = h.g, w = h.game, p = calm(h);
    var s = { kind: "foundry", sky: 1, plan: [] };
    check(w.wOf("foundry"), "(the test wants a foundry)");
    g.tick = 100;
    w.wFinish(g, s, p);
    check(g.wDone.foundry, "a sky-built foundry does not count for the rocket");
    check(!g.got.foundry && g.got.skyown, "a sky-built foundry won the village's own achievement, or not the sky's");
    s.sky = 0;
    w.wFinish(g, s, p);
    check(g.got.foundry, "the village's own foundry, after the sky's, is not counted as its first");
  });

  test("cursor: a let-go recorded with its pick picks, even with the press lost (a replay from a keyframe taken while held)", function () {
    var h = H.open({ seed: 4 }), g = h.g, w = h.game, p = calm(h);
    h.select("CURSOR");
    g.curGrab = null;
    w.sandRelease(g, "cur:sel:p:" + p.id);
    check(g.cur && g.cur.id === p.id, "a recorded pick with no press to go with it did nothing");
  });

  test("cursor: out and back between two updates is a drag, and picks nothing", function () {
    var h = H.open({ seed: 4 }), g = h.g, p = calm(h), x = Math.floor(p.x), y = Math.floor(p.y) - 2;
    h.select("CURSOR");
    h.mouse(x, y); h.down(0); h.mouse(x - 10, y); h.mouse(x, y); h.up();
    check(!g.cur, "out and back picked what it began on");
  });

  test("cursor: a brush picked by its key while CURSOR is dragging paints nothing till let go", function () {
    var h = H.open({ seed: 2, gw: 816 }), g = h.g, w = h.game, M = w.MAT;
    h.cam(200); h.select("CURSOR");
    var n0 = 0, n1 = 0, j;
    for (j = 0; j < g.m.length; j++) if (g.m[j] === M.SAND) n0++;
    h.mouse(260, 20); h.down(0); h.mouse(250, 20); h.step(1);
    h.key("1"); h.select("SAND");
    for (var k = 0; k < 6; k++) { h.mouse(250 - k * 3, 20); h.step(1); }
    h.up();
    for (j = 0; j < g.m.length; j++) if (g.m[j] === M.SAND) n1++;
    check(n1 <= n0 + 2, "SAND picked mid-drag painted " + (n1 - n0) + " cells");
  });

  test("cursor: COMPLETE on a house standing but knocked about mends it, and does not finish it again", function () {
    var C = housed(6), h = C.h, g = C.g, w = C.w, s = C.s, M = C.M;
    var e = s.plan.filter(function (q) { return q.v === M.PLANK; })[0];
    w.sandSet(g, e.i, M.EMPTY);
    g.feed = [];
    act(h, "cur:raise:s:" + s.id);
    check(g.m[e.i] === M.PLANK, "the missing plank was not put back");
    check(g.feed.some(function (f) { return /mended/.test(f.text); }), "no news of the house mended: " + JSON.stringify(g.feed.map(function (f) { return f.text; })));
  });

  test("cursor: DESTROY of a site going up with nobody left alive spills what was brought to it", function () {
    var C = housed(6, false), h = C.h, g = C.g, w = C.w, s = C.s, M = C.M;
    s.plan.slice(0, 4).forEach(function (e) { if (e.v !== M.EMPTY) w.sandSet(g, e.i, e.v); });   /* (some of it up) */
    s.stock = { wood: 12 };
    g.peasants.forEach(function (p) { p.dead = true; });
    var np = g.np;
    act(h, "cur:raze:s:" + s.id);
    check(!w.bSite(g, s.id), "(the test wants the site knocked down)");
    check(g.np - np >= 12, "the stock went nowhere: " + (g.np - np) + " grains");
    void M;
  });

  test("cursor: Escape replayed from a keyframe shuts what it shut, not what CURSOR has selected", function () {
    var h = H.open({ seed: 4 }), g = h.g, w = h.game, p = calm(h);
    h.select("CURSOR"); w.curDo(g, "cur:sel:p:" + p.id);
    g.pop = "pop"; h.key("escape");
    check(g.cur && !g.pop, "Escape with a popup open did not shut just the popup");
    var op = h.ops[h.ops.length - 1];
    check(op.op === "key" && op.args.esc === "ui", "Escape kept no word of what it shut: " + JSON.stringify(op));
    /* (as from a keyframe: the popup gone, the selection kept) */
    g.pop = null; h._doKey("escape", undefined, "ui");
    check(g.cur, "a replayed Escape that shut a popup let go of the selection");
  });

  test("cursor: a right press with CURSOR, then a brush by its key, erases nothing", function () {
    var h = H.open({ seed: 4 }), g = h.g;
    h.select("CURSOR"); h.mouse(100, 60); h.down(2);
    h.select("SAND");
    check(g.eaten, "the right press with CURSOR is not used up");
    h.up();
  });

  test("cursor: a field gone to ripe wheat is finished, and COMPLETE does not take it back to sprouts", function () {
    var h = H.open({ seed: 4 }), g = h.g, w = h.game, M = w.MAT;
    var e = { i: 50 * g.gw + 40, v: M.CROP };
    w.sandSet(g, e.i, M.WHEAT);
    check(w.curOk(g, e), "ripe wheat does not count as the crop planned there");
  });

  test("cursor: a press on a popup, replayed with the popup gone, is used up all the same", function () {
    var h = H.open({ seed: 4 }), g = h.g, p = calm(h), x = Math.floor(p.x), y = Math.floor(p.y) - 2;
    h.select("CURSOR");
    var sx = h.PANEL + (x - (g.camI || 0) + 0.5) * h.CELL, sy = h.PLAY_Y + (y + 0.5) * h.CELL;
    g.pop = "pop"; g.popRect = { x: sx - 20, y: sy - 20, w: 40, h: 40 };
    h.mouse(x, y); h.down(0);
    var op = h.ops[h.ops.length - 1];
    check(op.args.act === "pop:eat", "a press on the popup is not journalled as one: " + JSON.stringify(op));
    h.up();
    check(!g.cur && !g.pop, "a press on a popup picked somebody, or left it open");
    g.pop = null; g.popRect = null;
    h._doDown(0, "pop:eat"); h._doUp();
    check(!g.cur, "a press on a popup, replayed without one, picked somebody");
  });

  test("cursor: a brush picked between the press and the let-go picks nobody", function () {
    var h = H.open({ seed: 4 }), g = h.g, p = calm(h);
    h.select("CURSOR"); h.mouse(Math.floor(p.x), Math.floor(p.y) - 2); h.down(0);
    h.select("SAND"); h.up();
    check(!g.cur, "CURSOR's press, let go with SAND picked, picked somebody");
  });

  test("cursor: a click on the one followed keeps following", function () {
    var h = H.open({ seed: 2, gw: 816 }), g = h.g, w = h.game, p = calm(h);
    h.select("CURSOR"); w.curDo(g, "cur:sel:p:" + p.id); w.curDo(g, "cur:follow"); h.step(5);
    h.tap(Math.floor(p.x), Math.floor(p.y) - 2); h.step(2);
    check(g.cur && g.cur.id === p.id && g.curFollow, "a click on the one followed stopped following");
  });

  test("cursor: a house planned and not begun can be called off", function () {
    var C = housed(6, false), h = C.h, g = C.g, w = C.w, s = C.s;
    check(!w.curStanding(g, s).length, "(the test wants nothing of it up)");
    check(!w.curWhyNot(g, { k: "s", id: s.id }, s, "raze"), "DESTROY is refused on a house not begun");
    g.feed = [];
    act(h, "cur:raze:s:" + s.id);
    check(!w.bSite(g, s.id) && g.feed.some(function (f) { return /called off/.test(f.text); }), "a house not begun was not called off");
  });

  test("cursor: Home, the strip or an arrow key lets go of FOLLOW, even with the view already there", function () {
    var h = H.open({ seed: 2, gw: 816 }), g = h.g, w = h.game, p = calm(h);
    h.cam(0); h.select("CURSOR"); w.curDo(g, "cur:sel:p:" + p.id); w.curDo(g, "cur:follow");
    h.key("home");
    check(!g.curFollow, "Home left FOLLOW on");
  });

  test("cursor: a tap on the field with CURSOR is journalled as the field's, not hit-tested against a card again", function () {
    var h = H.open({ seed: 4 }), p = calm(h);
    h.select("CURSOR"); h.tap(Math.floor(p.x), Math.floor(p.y) - 2);
    var op = h.ops[h.ops.length - 1];
    check(op.op === "tap" && op.args.act === "", "a field tap kept no word that it was the field's: " + JSON.stringify(op));
  });
};
