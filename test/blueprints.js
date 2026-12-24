"use strict";
var H = require("../harness");
module.exports = function (test, check) {
  function rejects(fn) {
    try { fn(); } catch { return; }
    throw Error("expected invalid blueprint to be rejected");
  }
  test("blueprints: one pixel, continuous strokes and branching undo history", function () {
    var w = H.open({ seed: 3 }).game, p = w.blueprintNew("Roof"), history = new w.BlueprintHistory();
    var start = { x: 31, y: 0 }, before = p.cells.slice();
    w.blueprintStroke(p, start, start, w.MAT.GLASS);
    history.record(p, before);
    check(p.cells[31] === w.MAT.GLASS && p.cells.filter(Boolean).length === 1, "hit a neighbour");
    before = p.cells.slice();
    w.blueprintStroke(p, start, { x: 0, y: 31 }, w.MAT.STONE);
    history.record(p, before);
    check(p.cells.filter(Boolean).length === 32 && p.cells[31 * 32] === w.MAT.STONE, "gaps in diagonal");
    history.apply(p, false);
    check(p.cells.join() === before.join(), "partial undo");
    history.apply(p, true);
    check(p.cells[31] === w.MAT.STONE, "redo");
    history.apply(p, false);
    before = p.cells.slice();
    w.blueprintStroke(p, start, start, 0);
    history.record(p, before);
    check(!p.cells.some(Boolean) && !history.redo.length, "erase kept a stale redo");
    history.apply(p, false);
    check(p.cells[31] === w.MAT.GLASS, "undo erase");
  });

  test("blueprints: preview and repeat at a camera offset, holes and atomic rejection", function () {
    var h = H.open({ seed: 3, gw: 1088 }), w = h.game, g = h.g, p = w.blueprintNew("Spout");
    p.cells[8] = w.MAT.GLASS; p.cells[10] = w.MAT.WATER;
    var ink = w.blueprintInk(p), left = g.camI, at = { x: left + 10, y: 8 };
    check(left > 0, "test needs an offset camera");
    for (var x of [left + 10, left + 80]) {
      at.x = x;
      var j = at.y * g.gw + x;
      w.sandPlace(g, j, w.MAT.INERT);
      w.sandPlace(g, j + 1, w.MAT.LAVA);
      g.vy[j + 1] = 9; g.aux[j + 1] = 10;
      check(!w.blueprintStamp(g, ink, at, false) && g.m[j + 1] === w.MAT.LAVA, "preview wrote the world");
      check(!w.blueprintStamp(g, ink, at, true), "stamp rejected");
      check(g.m[j - 1] === w.MAT.GLASS && g.m[j] === w.MAT.INERT && g.m[j + 1] === w.MAT.WATER, "wrong cells");
      check(!g.vy[j + 1] && !g.aux[j + 1] && g.T[j + 1] === w.HEAT_T0[w.MAT.WATER], "stale material state");
    }
    var before = g.m.slice();
    for (var x of [left, left + w.SCR_GW - 1, at.x - 1]) {
      check(w.blueprintStamp(g, ink, { x, y: 8 }, true), "placed out of view or over inert");
    }
    check(g.m.every((v, i) => v === before[i]), "partial stamp");
  });

  test("blueprints: a chain centers its ink and validates all links and the spark before stamping", function () {
    var h = H.open({ seed: 3, gw: 1088 }), w = h.game, g = h.g, p = w.blueprintNew("Two posts");
    check(!w.blueprintChain(p, { copies: 8, gap: 12, spark: true }).ink.length, "empty plan made fire");
    p.cells[0] = p.cells[3] = w.MAT.GLASS;
    check(JSON.stringify(w.blueprintChain(p, { copies: 1, gap: 10, spark: false }).ink) === JSON.stringify(w.blueprintInk(p)), "single moved");
    var at = { x: g.camI + 30, y: 30 }, j = at.y * g.gw + at.x;
    var { ink, width } = w.blueprintChain(p, { copies: 2, gap: 3, spark: true });
    check(width === 11 && ink.map(p => p.x).join() === "-5,-2,2,5,-4" && ink[4].y === 1, "wrong stride or spark");
    w.sandPlace(g, j, w.MAT.INERT);
    for (var block of [j + 5, j - 4 + g.gw]) {
      w.sandPlace(g, block, w.MAT.INERT);
      var before = h.hash(), details = { occupied: 0, blocked: [] };
      check(w.blueprintStamp(g, ink, at, false, details) && details.blocked.length === 1, "missing blocked mark");
      check(w.blueprintStamp(g, ink, at, true) && h.hash() === before, "partial chain");
      w.sandPlace(g, block, w.MAT.EMPTY);
    }
    check(w.blueprintStamp(g, ink, { ...at, x: g.camI + 4 }, true), "stamp crossed camera");
    check(w.blueprintStamp(g, ink, { ...at, y: g.gh - 1 }, true), "lost spark below valley");
    var rng = h.snapshot().rng;
    check(!w.blueprintStamp(g, ink, at, false) && rng === h.snapshot().rng, "preview rolled the dice");
    check(!w.blueprintStamp(g, ink, at, true) && g.m[j] === w.MAT.INERT && g.m[j - 4 + g.gw] === w.MAT.FIRE, "gap filled or spark missing");
    p.cells[31] = w.MAT.WOOD;
    check(w.blueprintStamp(g, w.blueprintChain(p, { copies: 8, gap: 12, spark: false }).ink, at, true), "oversized chain stamped");
  });

  test("blueprints: the steam relay crosses a small gap, stops at a wide one and survives a mid-fuse load", function () {
    for (var gap of [1, 9]) {
      var h = H.open({ seed: 3, gw: 272 }), w = h.game, g = h.g;
      h.key("c");
      var chain = w.blueprintChain(w.blueprintRelay(), { copies: 6, gap, spark: true });
      check(!w.blueprintStamp(g, chain.ink, { x: 136, y: 36 }, true), "relay refused");
      h.step(105);
      check(g.m.includes(w.MAT.STEAM) && g.m.includes(w.MAT.BLASTGUM), "missing steam or fuses");
      var again = H.open({ seed: 3, gw: 272 });
      again.load(h.saveDoc());
      h.step(125); again.step(125);
      check(h.hash() === again.hash(), "changed after load");
      check(g.m.filter(v => v === w.MAT.BLASTGUM).length === (gap === 1 ? 0 : 5), "wrong chain at gap " + gap);
    }
  });

  test("blueprints: saves, keyframes, legacy villages and reset", function () {
    var h = H.open({ seed: 4 }), w = h.game, g = h.g, old = h.saveDoc();
    g.blueprints = [w.blueprintNew("Arch"), w.blueprintNew("Arch")];
    g.blueprints[0].cells[1023] = w.MAT.WOOD;
    var earlier = w.saveClone(g);
    g.blueprints[0].cells[1023] = w.MAT.FAUCET;
    var doc = JSON.parse(JSON.stringify(h.saveDoc()));
    doc.keyframes = [{ state: w.saveEncode(earlier, []) }];
    w.saveLoad(g, doc, { keyframe: 0 });
    check(g.blueprints[0].cells[1023] === w.MAT.WOOD, "keyframe shared later edits");
    w.saveLoad(g, doc, {});
    check(g.blueprints.length === 2 && g.blueprints[0].name === "Arch" &&
      g.blueprints[0].cells[1023] === w.MAT.FAUCET && !g.blueprints[1].cells.some(Boolean), "save changed designs");
    doc.keyframes[0].state.blueprints[0].cells[0] = w.MAT.NUKE;
    rejects(() => w.saveLoad(g, doc, { keyframe: 0 }));
    check(!h.load(doc).keyframes.length, "harness offered an invalid blueprint checkpoint");
    var previous = g.blueprints, grid = g.m;
    doc.state.blueprints[0].cells[0] = w.MAT.NUKE;
    rejects(() => w.saveLoad(g, doc, {}));
    check(g.blueprints === previous && grid === g.m, "bad save displaced live village");
    w.sandClear(g);
    check(g.blueprints === previous, "clear forgot library");
    w.saveLoad(g, old, {});
    check(!g.blueprints, "old save kept a different village's designs");
    g.blueprints = previous;
    w.gameNew(g);
    check(!g.blueprints, "new village inherited library");
  });

  test("blueprints: portable JSON and library limits reject malformed data", function () {
    var w = H.open({ seed: 4 }).game, p = w.blueprintNew("L'écluse 🌊"), file = w.blueprintFile(p);
    w.BP_PALETTE.forEach((v, i) => p.cells[i] = v);
    var copy = w.blueprintImport(JSON.stringify(file));
    check(JSON.stringify(copy) === JSON.stringify(p) && copy.cells !== p.cells, "round trip");
    for (var bad of [null, { ...file, version: 2 }, { ...file, format: "pleasand-save" }])
      rejects(() => w.blueprintImport(JSON.stringify(bad)));
    rejects(() => w.blueprintImport("{"));
    for (var name of ["", " ", "a\nb", "a\u0085b", "x".repeat(41), 5]) rejects(() => w.blueprintRead({ ...p, name }));
    for (var cells of [null, [], p.cells.slice(1), [...p.cells, 1]]) rejects(() => w.blueprintRead({ ...p, cells }));
    for (var v of [null, false, "1", 1.25, -1, 200, w.MAT.DOOR]) {
      copy.cells[10] = v;
      rejects(() => w.blueprintImport(JSON.stringify(w.blueprintFile(copy))));
    }
    check(w.blueprintLibrary(Array(32).fill(p)).length === 32, "full library rejected");
    rejects(() => w.blueprintLibrary(Array(33).fill(p)));
  });

  test("blueprints: every brush a stamp can place as the brush does is in the palette, and stamps as itself", function () {
    var h = H.open({ seed: 5, gw: 1088 }), w = h.game, g = h.g, M = w.MAT;
    var palette = new Set(w.BP_PALETTE), groups = w.BP_GROUPS.flatMap(group => group[1]);
    check(palette.size === groups.length && w.BP_PALETTE.join() === groups.join(), "a material in two sections");
    /* a new brush has to be put in the palette or here, on purpose: the safety valve was once missed */
    var left = w.PICK.filter(p => !p.tool && p.m !== M.EMPTY && !palette.has(p.m)).map(p => p.name);
    var kept = w.PICK.filter(p => !p.tool && p.m !== M.NUKE && !w.meadowPlant(p.m)).map(p => p.m);
    check(left.every(n => w.PICK.some(p => p.name === n && (p.m === M.NUKE || w.meadowPlant(p.m)))),
      "brushes left out of the palette: " + left.join(", "));
    check(w.BP_PALETTE.every(v => kept.includes(v)), "a palette material no brush paints, or one the brush plants whole");
    var plan = w.blueprintNew("Everything");
    w.BP_PALETTE.forEach((v, i) => plan.cells[(i >> 3) * 2 * 32 + (i & 7) * 2] = v);
    var ink = w.blueprintInk(plan), at = { x: g.camI + 60, y: 30 };
    h.fill(at.x - 20, at.y - 20, 40, 40, "EMPTY");
    check(!w.blueprintStamp(g, ink, at, true), "stamp refused");
    for (var p of ink) {
      var j = (at.y + p.y) * g.gw + at.x + p.x;
      check(g.m[j] === p.v && g.T[j] === w.HEAT_T0[p.v], w.MAT_NAME[p.v] + " stamped as " + w.MAT_NAME[g.m[j]]);
    }
  });

  test("blueprints: stamped stained glass comes in its three colours", function () {
    var h = H.open({ seed: 6, gw: 1088 }), w = h.game, g = h.g, plan = w.blueprintNew("Window"), seen = new Set();
    for (var i = 0; i < 64; i++) plan.cells[i] = w.MAT.STAINED;
    var ink = w.blueprintInk(plan), at = { x: g.camI + 60, y: 30 };
    check(!w.blueprintStamp(g, ink, at, true), "stamp refused");
    for (var p of ink) seen.add(g.aux[(at.y + p.y) * g.gw + at.x + p.x]);
    check(seen.size === 3 && [...seen].every(c => c >= 0 && c < 3), "pane colours " + [...seen].join());
  });

  test("blueprints: a valved steam pot stamped into the sky whistles and holds, and under sand it is only iron", function () {
    function pot(w) {
      var M = w.MAT, plan = w.blueprintNew("Valved steam pot");
      for (var y = 0; y < 12; y++) for (var x = 0; x < 16; x++)
        plan.cells[y * 32 + x] = y === 0 || y === 11 || x === 0 || x === 15 ? M.METAL : M.WATER;
      plan.cells[8] = M.VALVE;
      for (var x = 0; x < 16; x++) plan.cells[12 * 32 + x] = M.TORCH;
      return w.blueprintImport(JSON.stringify(w.blueprintFile(plan)));
    }
    function play(buried) {
      var h = H.open({ seed: 1, gw: 1088 }), w = h.game, g = h.g, at = { x: g.camI + 60, y: 40 };
      h.fill(at.x - 12, at.y - 20, 24, 28, "EMPTY");
      check(!w.blueprintStamp(g, w.blueprintInk(pot(w)), at, true), "stamp refused");
      if (buried) h.fill(at.x - 8, at.y - 8, 16, 2, "SAND");   /* (sand on the lid: no air past the valve) */
      h.eval("var _pv = prVent; prVent = function (g, P, V, gp, np) { var r = _pv(g, P, V, gp, np); g._vented = (g._vented || 0) + r; return r; }");
      h.step(600);
      return { vented: g._vented || 0, burst: !!g.got.pressure };
    }
    var sky = play(false), ground = play(true);
    check(sky.vented > 20 && !sky.burst, "in the sky: " + JSON.stringify(sky));
    check(ground.vented === 0 && ground.burst, "under sand: " + JSON.stringify(ground));
  });
};
