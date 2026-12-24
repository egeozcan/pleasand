"use strict";
var H = require("../harness");
module.exports = function (test, check) {
  /* The harness adds half a cell to pointer positions. Target the coordinates
     that the brushes and material readout round to. */
  function tap(h, x, y) {
    if (x === 0) h.cam(0);
    h.tap(x - .5, y - .5);
  }
  function empty(gw = 272) {
    var h = H.open({ seed: 6, gw });
    h.key("c"); h.set("g.ducks", []); h.set("g.peasants", []); h.set("g.popGoal", 0);
    h.select("PUMP");
    return h;
  }
  test("pumps: a closed waterfall, a glass plug and an identical return from a save in both engines", function () {
    var hashes = [];
    for (var wasm of [true, false]) {
      var h = empty(), g = h.g, w = h.game;
      if (!wasm) h.eval("SIM_WASM = false");
      h.fill(40, 100, 80, 2, "GLASS"); h.fill(40, 70, 2, 30, "GLASS"); h.fill(118, 70, 2, 30, "GLASS");
      h.fill(42, 89, 76, 11, "WATER");
      h.key("p"); tap(h, 80, 98); tap(h, 80, 34);
      var p = g.pumps[0], count = () => g.m.filter(m => m === w.MAT.WATER).length;
      h.step(5); check(g.m[p.inlet] && !g.m[p.outlet], "pumped while paused");
      h.key("."); check(!g.m[p.inlet] && g.m[p.outlet] === w.MAT.WATER, "no single step");
      h.key("p"); h.step(80);
      check(p.last === g.tick && count() === 836 && g.m.slice(0, 80 * g.gw).includes(w.MAT.WATER), "lost water or no flow");
      h.place(80, 34, "GLASS"); var n = count(), last = p.last;
      h.step(20); check(p.last === last && count() === n && g.m[p.outlet] === w.MAT.GLASS, "plug leaked");
      h.place(80, 34, "EMPTY");
      var copy = empty(); copy.load(h.saveDoc());
      h.step(45); copy.step(45);
      check(p.last === g.tick && h.hash() === copy.hash() && n === count(), "failed to restart or to load");
      hashes.push(h.hash());
      if (wasm) check(H.open().replay(h.scenario()).matches, "pump scenario diverged");
    }
    check(hashes[0] === hashes[1], "the two steppers disagree");
  });
  test("pumps: an intake filters the actual liquid, respects occupied and busy cells and carries the whole drop", function () {
    var h = empty(), w = h.game, g = h.g, M = w.MAT;
    h.place(80, 70, "OIL"); h.place(80, 71, "WATER"); tap(h, 80, 70); tap(h, 92, 70);
    var p = g.pumps[0];
    h.place(80, 70, "WATER"); w.pumpStep(g);
    check(!g.m[p.outlet], "pumped through a different layer");
    h.place(80, 70, "OIL"); w.pumpStep(g);
    check(g.m[p.outlet] === M.OIL && g.m[p.inlet + g.gw] === M.WATER, "skimmer failed");
    for (var v of [M.INK, M.MORTAR, M.FIZZ, M.WATER]) {
      tap(h, 92, 70); w.sandPlace(g, p.inlet, v); w.sandPlace(g, p.outlet, M.EMPTY);
      tap(h, 80, 70); tap(h, 92, 70);
      if (v === M.MORTAR || v === M.FIZZ) {
        g.aux[p.inlet] = v === M.MORTAR ? 128 : 1; w.pumpStep(g);
        check(!g.m[p.outlet], "lifted a held or rising cell");
        g.aux[p.inlet] = 0;
      }
      if (v === M.WATER) {
        w.sandPlace(g, p.inlet, M.ICE); w.pumpStep(g);
        check(!g.m[p.outlet], "took ice");
        w.sandPlace(g, p.inlet, M.WATER);
      }
      g.T[p.inlet] = 48; g.vy[p.inlet] = 7; g.lat[p.inlet] = 2.5;
      var keys = ["m", "T", "lat", "sh", "aux", "vy", "hm", "ha", "hs"];
      var values = keys.map(k => g[k][p.inlet]), dice = h.rng();
      w.pumpStep(g);
      check(!g.m[p.inlet] && keys.every((k, i) => g[k][p.outlet] === values[i]) && h.rng() === dice, "drop changed in the pipe");
    }
  });
  test("pumps: the readout and intake agree at the boundary between two liquids", function () {
    var h = empty(), w = h.game, g = h.g;
    h.place(80, 60, "OIL"); h.place(81, 61, "WATER");
    h.mouse(80.25, 60.25);
    var j = w.cellAt(g);
    h.down(0); h.up();
    check(g.pumpDraft.inlet === j && g.pumpDraft.liquid === g.m[j], "sampled a neighbour");
    tap(h, 81, 0); h.select("GLASS");
    var arrows = [];
    w.ctx.fillRect = function (x, y) { if (this.fillStyle === "#ffda69") arrows.push(y); };
    w.drawPumps(g, w.ctx);
    check(arrows.length === 4 && arrows.every(y => y >= w.PLAY_Y), "top outlet hidden by field clip");
  });
  test("pumps: snapping, spacing, removal, camera edges, validation, capacity and reset", function () {
    var h = empty(1088), w = h.game, g = h.g;
    h.place(0, 40, "WATER"); h.place(1087, 39, "OIL"); tap(h, 0, 37);
    check(g.pumpDraft.inlet === 40 * g.gw, "snap wrapped around the edge");
    tap(h, 11, 40); check(!g.pumps && g.pumpDraft, "ends too near");
    tap(h, 1087, 39); check(!g.pumps && g.pumpDraft, "occupied spout");
    tap(h, 1087, 10); check(g.pumps[0].outlet === 11 * g.gw - 1, "wrong world column");
    for (var x of [30, 60, 90, 120]) {
      h.place(x, 40, "WATER"); tap(h, x, 40);
      if (x === 30) { tap(h, 0, 40); check(g.pumps.length === 1 && g.pumpDraft, "draft removed a pair"); }
      tap(h, x, 10);
    }
    check(g.pumps.length === 4 && !g.pumpDraft, "limit ignored");
    var bad = h.saveDoc();
    bad.state.pumps[2].outlet = bad.state.pumps[1].inlet;
    var rejected = false;
    try { h.load(bad); } catch { rejected = true; }
    check(rejected && g.pumps.length === 4, "overlap accepted");
    tap(h, 33, 40); check(g.pumps.length === 3 && !g.pumps.some(p => p.number === 2), "wrong pair removed");
    tap(h, 60, 10); check(g.pumps.length === 2, "outlet did not disconnect");
    h.key("c"); check(!g.pumps, "clear kept hoses");
    h.place(50, 40, "WATER"); tap(h, 50, 40); tap(h, 50, 10);
    h.key("r"); check(!g.pumps && !g.pumpDraft, "new kept hoses");
  });
  test("pumps: drag, gesture cancellation, Escape, switch, keyframe and explicit release replay", function () {
    var h = empty(), w = h.game, g = h.g;
    h.place(80, 60, "WATER"); tap(h, 80, 60); h.key("escape");
    check(!g.pumpDraft, "escape left draft");
    tap(h, 80, 60); h.key("1"); h.select("PUMP"); check(!g.pumpDraft, "switch left draft");
    tap(h, 80, 60); h.mouse(79.5, 19.5); h.down(0); h.mouse(130, 20); h.mouse(79.5, 19.5); h.up();
    check(g.pumpDraft && !g.pumps, "out-and-back drag placed an outlet");
    h.down(0); var doc = h.saveDoc();
    check(!g.pumps, "committed on down");
    h.up();
    var sc = h.scenario(), ops = sc.ops.filter(o => o.op === "up");
    check(ops[0].args.act === "pump:cancel" && ops[1].args.act === "pump:80:20" && H.open().replay(sc).matches, "wrong release journal");
    var copy = empty(); copy.load(doc); copy.game.sandRelease(copy.g, ops[1].args.act);
    check(copy.hash() === h.hash(), "keyframe missed the action");
    w.saveLoad(g, doc, { keepPointer: true });
    check(!g.pumpPress && !g.pumpDraft, "browser load left a draft");
  });
  test("pumps: real pointer handlers cancel two-finger pans, blur and lost touches on a narrow phone", function () {
    var h = empty(1088), w = h.game, g = h.g, events = {};
    h.eval("TOUCH_UI = true; layoutFit(320, 544)");
    var cv = h.eval("cv");
    cv.addEventListener = h.loaded.window.addEventListener = (name, fn) => { events[name] = fn; };
    cv.getBoundingClientRect = () => ({ left: 0, top: 0, width: w.VW, height: w.VH });
    w.initInput();
    function touch(type, id, y) {
      events[type]({ type, pointerId: id, pointerType: "touch", clientX: 100 + id * 3, clientY: w.PLAY_Y + 2 * y, preventDefault() {} });
    }
    function pan(y) {
      touch("pointerdown", 1, y); touch("pointerdown", 2, y + 1);
      touch("pointerup", 2, y + 1); touch("pointerup", 1, y);
    }
    function checkCaption() {
      var before = h.hash(), captions = [];
      w.ctx.fillText = function (s, x, y) {
        if (this.fillStyle !== "#ffda69" || !this.font.includes("9px")) return;
        check(x >= w.PANEL && x + s.length * 5.5 <= w.VW && y < w.PLAY_B - (g.thermal ? 19 : 0), "caption clipped");
        captions.push(s);
      };
      w.gameDrawSide(g, w.ctx);
      check(captions.join(" ") === w.pumpPrompt(g), "missing pump prompt");
      check(h.hash() === before, "drawing changed the simulation");
    }
    h.place(g.camI + 52, 90, "MORTAR");
    h.mouse(g.camI + 51.5, 89.5);
    checkCaption();
    touch("pointerdown", 1, 90); touch("pointerup", 1, 90);
    check(g.pumpDraft && w.pumpPrompt(g).includes("spout"), "no prompt on lift");
    h.key("t");
    checkCaption();
    pan(20);
    touch("pointerdown", 1, 20); touch("pointercancel", 1, 20);
    check(!g.pumps && g.pumpDraft, "pan or cancellation committed the outlet");
    touch("pointerdown", 1, 20); touch("pointerup", 1, 20);
    pan(90);
    touch("pointerdown", 1, 20); events.blur();
    check(g.pumps?.length === 1 && !g.pumpPress, "pan or blur deleted the pair");
    checkCaption();
    touch("pointerdown", 3, 20); touch("pointerup", 3, 20);
    check(!g.pumps, "the lost touch swallowed the first tap after focus returned");
  });
};
