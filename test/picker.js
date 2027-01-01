/* =====================================================================
   PLEASAND  --  test/picker.js

   the picker, touch palette and replay of the retired MORE flyout.
   required by test/run.js
   ===================================================================== */
"use strict";
var H = require("../harness");

/* Only field coordinates move with the camera. Negative x addresses the sidebar directly. */
function screenPoint(h, sx, sy) {
  var cam = sx < h.PANEL ? 0 : h.g.camI || 0;
  return { x: (sx - h.PANEL) / h.CELL - 0.5 + cam, y: (sy - h.PLAY_Y) / h.CELL - 0.5 };
}

module.exports = function (test, check) {
  function open(seed) {
    var h = H.open({ seed: seed == null ? 5 : seed }), w = h.game;
    h.at = (sx, sy) => screenPoint(h, sx, sy);
    h.idx = function (name) { for (var k = 0; k < h.pick.length; k++) if (h.pick[k].name === name) return k; return -1; };
    h.tapScreen = function (sx, sy) { var c = h.at(sx, sy); return h.tap(c.x, c.y); };
    h.moreRow = function () { tapLegacyMore(h); };
    /* the screen point of a brush's row on the flyout */
    h.flyRow = function (name) {
      var k = h.idx(name), R = w.MORE_ROWS.filter(function (r) { return r.k === k; })[0];
      return { sx: w.MORE_X + 20, sy: w.MORE_TOP + R.y + 5 };
    };
    return h;
  }
  var NEW = ["COAL", "IRON ORE", "GOLD", "ROCK SALT", "STONEWORK", "CONCRETE", "FIREBRICK", "STAINED GLASS", "TRESTLE", "TURF", "SAFETY VALVE", "RUBBLE", "RIMESTONE", "PUMP", "HAND", "PIPES"];

  test("picker: each brush has one home and takes at most two clicks, above the fixed controls", function () {
    var h = open(), w = h.game, g = h.g, seen = [], bottom = w.ROW0, sections = [];
    for (var row of w.BRUSH_MENU) {
      check(row.y >= bottom && row.h >= w.ROWH, "short or overlapping row at " + row.y);
      if (row.section) {
        sections.push([row.section]);
        check(!w.brushRowAt(12, row.y - 5), "brush under " + row.section);
      }
      bottom = row.y + row.h;
      check(w.brushRowAt(12, row.y) === row && w.brushRowAt(12, bottom - 1) === row, "wrong hit area at " + row.y);
      if (!row.group) {
        check(w.panelAt(12, row.y + 2) === "row:" + row.k, "wrong brush at " + row.y);
        h.tapScreen(12, row.y + 2);
        check(!g.moreOpen && g.sel === row.k, "missed " + h.pick[row.k].name);
        sections.at(-1).push(h.pick[row.k].name);
        seen.push(row.k);
        continue;
      }
      var group = w.BRUSH_GROUPS[row.group];
      sections.at(-1).push(group.title + "(" + group.picks.map(k => h.pick[k].name).join() + ")");
      check(group.top >= h.PLAY_Y && group.top + group.h <= w.PLAY_B, "bad flyout for " + group.title);
      for (var r of group.rows) {
        if (r.head) {   /* (a sub-header picks nothing) */
          h.tapScreen(12, row.y + 2);
          check(w.moreAt(g, w.MORE_X + 12, group.top + r.y + 4) === -1, "a brush under the " + r.head + " sub-header");
          h.tapScreen(12, row.y + 2);
          continue;
        }
        var before = g.sel, name = h.pick[r.k].name;
        h.tapScreen(12, row.y + 2);
        check(g.moreOpen === row.group && g.sel === before, "opening " + group.title + " changed the brush");
        var y = group.top + r.y + group.step / 2, k = w.moreAt(g, w.MORE_X + 12, y);
        check(k === r.k && w.brushSelected(row, k), "wrong item in " + group.title);
        h.tapScreen(w.MORE_X + 12, y);
        check(!g.moreOpen && g.sel === k, "missed " + name);
        seen.push(k);
      }
    }
    var expected = [
      "TOOLS|CURSOR|HAND|ERASE",
      "LIFE|PEASANT|DUCK|PLANTS(PLANT,SEED,BREADBERRY,BALM,BRIAR,MATCHRUSH,FRAMECANE,HONEYBELL,RAINCUP,SPRINGMOSS,GLOWCAP,PUFFBALL,LEAPOD,SKIFF,DUET,SPLITCAP)|" +
        "TIDE POOL(CORAL,OYSTER,PEARL,SEA GLASS,SPONGE,KELP,BLOWHOLE,PUMICE)",
      "ELEMENTS|SAND|WATER|POWDERS(GUNPOWDER,BLASTGUM,POPSEED,ASH,SALT,SOAP,MUD,SULFUR,THERMITE,FLOUR,SUGAR,PEPPER)|FLUIDS(OIL,SALT WATER,HONEY,FIZZ,ACID,GAS,WET CONCRETE,QUICKSILVER,INK,TAR)|" +
        "HEAT & COLD(HEAT,COOL,FIRE,LAVA,TORCH,ICE,SNOW)|DISASTERS(LIGHTNING,FIREWORK,NUKE)",
      "BUILD & MINE|WOOD|STONE|GLASS|METAL|ROCK & ORE(COAL,IRON ORE,GOLD,ROCK SALT,RUBBLE,RIMESTONE)|" +
        "BUILDING(STONEWORK,CONCRETE,FIREBRICK,STAINED GLASS,TRESTLE,TURF,SAFETY VALVE,ROAD)",
      "UTILITIES|FAUCET|DRAIN|CLONER|INERT|PUMP|PIPES"
    ];
    check(sections.length === expected.length, "wrong section count");
    sections.forEach((section, i) => check(section.join("|") === expected[i], "wrong brushes in " + section.join("|")));
    check(bottom <= w.SIZE_Y && w.panelAt(48, w.SIZE_Y) === "size-" && w.panelAt(80, w.BTN3_Y) === "hush", "controls moved");
    check(seen.sort((a, b) => a - b).join() === h.pick.map((p, i) => i).join(), "a brush is missing or duplicated");
    for (var [k, pk] of h.pick.entries()) {
      if (pk.key) { h.key(pk.key.toLowerCase()); check(g.sel === k, "wrong shortcut for " + pk.name); }
      var home = w.brushRowAt(12, w.rowY(k));
      check(w.brushSelected(home, k), "wrong row for " + pk.name);
    }
    var replay = open();
    check(replay.replay(h.scenario()).matches && replay.g.sel === g.sel, "picker scenario diverged");
    for (var brush of ["HAND", "IRON ORE", "STAINED GLASS"]) {
      h.select(brush); replay.load(h.saveDoc());
      check(replay.g.sel === h.idx(brush) && !replay.g.moreOpen, "wrong brush on load for " + brush);
    }
  });

  test("picker: every brush fits and takes at most two taps from All Brushes in both orientations", function () {
    var h = open(), w = h.game, g = h.g;
    h._eval("TOUCH_UI = true");
    function tap(tile) { w.tuiTap(g, tile.x + tile.w / 2, tile.y + tile.h / 2); }
    var c = h._eval("cv.getContext('2d')"), hint = [];
    c.fillText = (text, x, y) => {
      if (x === w.PANEL + 9 && y >= w.PLAY_Y && y < w.PLAY_B) {
        check(x + text.length * 5.5 <= w.VW, "touch hint overflow: " + text);
        hint.push(text);
      }
    };
    for (var [width, height] of [[320, 568], [390, 844], [844, 390], [320, 960]]) {
      w.layoutFit(width, height - 24);
      var toggle = w.TP.btns.find(b => b.id === "brush");
      for (var [k, pk] of h.pick.entries()) {
        tap(toggle);
        var p = w.palLayout();
        check(p.headings.map(h => h.title).join() === w.BRUSH_MENU.filter(r => r.section).map(r => r.section).join(), "missing section");
        check(p.headings.every(h => !w.palAt(p.x + 8, h.y)), "tapping a heading selects a brush");
        var tile = p.tiles.find(t => w.brushSelected(t, k));
        check(p.y + p.h <= w.PLAY_B && tile && !w.palAt(tile.x - 1, tile.y + 2), "palette bounds or gap for " + pk.name);
        tap(tile);
        if (tile.group) {
          var group = w.palLayout(), child = group.tiles.find(t => t.k === k);
          check(group.y + group.h <= w.PLAY_B && child, "missing " + pk.name + " on touch");
          tap(child);
        }
        check(!w.TUI.open && g.sel === k && w.tpSlots(g).includes(k), "could not tap " + pk.name + " at " + width);
        if (w.tideIs(pk.m)) {
          hint.length = 0; w.drawPanel(g, c);
          check(hint.join(" ") === pk.desc, "missing recipe for " + pk.name + " at " + width);
          w.tuiTap(g, w.PANEL + 10, w.PLAY_Y + 10);
          hint.length = 0; w.drawPanel(g, c);
          check(!hint.length, "hint stayed over the field while drawing");
        }
      }
    }
  });

  test("picker: groups switch and toggle, wheel within the group, and record a choice by name without painting", function () {
    var h = open(), w = h.game, g = h.g;
    function tab(name) { h.tapScreen(20, w.rowY(h.idx(name)) + 5); }
    tab("LIGHTNING");
    check(w.BRUSH_GROUPS[g.moreOpen].title === "DISASTERS" && g.sel === h.idx("SAND"), "opening disasters changed the brush");
    tab("HEAT");
    var heat = w.BRUSH_GROUPS[g.moreOpen];
    check(heat.title === "HEAT & COLD", "one click did not switch groups");
    tab("COOL"); check(!g.moreOpen, "the open group did not toggle closed");
    tab("OIL"); h.key("escape"); check(!g.moreOpen, "escape left fluids open");
    tab("ASH"); h.key("h"); check(!g.moreOpen && g.sel === h.idx("HEAT"), "shortcut did not pick heat");
    tab("HEAT");
    var lava = heat.rows.find(r => r.k === h.idx("LAVA")), c = h.at(w.MORE_X + 20, heat.top + lava.y + 5);
    h.mouse(c.x, c.y); h.wheel(-1);
    check(g.sel === h.idx("SNOW") && !w.inPlay(g), "wheel left heat and cold");
    h.down(0); h.mouse(c.x + 120, c.y); h.step(3); h.up();
    check(!g.moreOpen && g.sel === h.idx("LAVA") && !g.m.includes(w.MAT.LAVA), "a drag out of the flyout painted or missed lava");
    var sc = h.scenario(), replay = open();
    check(sc.ops.some(o => o.args.act === "sel:LAVA"), "lava was not recorded by name");
    check(replay.replay(sc).matches && replay.g.sel === h.idx("LAVA"), "the group choice replayed differently");
  });

  test("picker: a full brush list replays wheels at the recorded flyout edges, then restores the current layout", function () {
    var h = H.open({ seed: 7, gw: 272 }), w = h.game, sc = h.scenario();
    var fluids = w.BRUSH_GROUPS.find(gr => gr && gr.title === "FLUIDS");
    /* y=200 is in the new Fluids flyout only, y=330 in the original one only. */
    delete sc.flyoutTabs;
    sc.ops = [
      { at: 0, op: "tap", args: { x: -38.5, y: 123, act: "group:FLUIDS" } },
      { at: 0, op: "mouse", args: { x: 10, y: 92.5 } }, { at: 0, op: "wheel", args: { d: 1 } },
      { at: 0, op: "mouse", args: { x: 10, y: 157.5 } }, { at: 0, op: "wheel", args: { d: 1, sel: "OIL" } }
    ];
    h.replay(sc);
    check(h.g.size === 4 && h.pick[h.g.sel].name === "OIL", "the old flyout consumed a field wheel or missed a selection");
    check(w.BRUSH_GROUPS[h.g.moreOpen] === fluids && w.moreIn(h.g, 116, 200) && !w.moreIn(h.g, 116, 330), "layout was not restored");
  });

  test("picker: old recordings still hit the padding and field below the original five Fluids rows", function () {
    for (var wheel of [false, true]) {
      var h = H.open({ seed: 7, gw: 272 }), sc = h.scenario();
      delete sc.flyoutTabs;
      sc.picks = sc.picks.filter(n => n !== "HONEY" && n !== "FIZZ" && n !== "QUICKSILVER" && n !== "INK" && n !== "TAR");
      sc.ops = [{ at: 0, op: "tap", args: { x: -38.5, y: 123, act: "group:FLUIDS" } }];
      if (wheel) sc.ops.push({ at: 0, op: "mouse", args: { x: 10, y: 172 } }, { at: 0, op: "wheel", args: { d: 1 } });
      else sc.ops.push({ at: 0, op: "tap", args: { x: 10, y: 164, act: "more:eat" } });
      sc.ops.push({ at: 0, op: "tap", args: { x: 100, y: 50, act: "" } });
      h.replay(sc);
      check(h.pick[h.g.sel].name === "SAND" && h.g.size === (wheel ? 4 : 5), "the taller flyout changed an old " + (wheel ? "wheel" : "tap"));
      var fluids = h.game.BRUSH_GROUPS.find(gr => gr && gr.title === "FLUIDS");
      check(fluids.picks.length === 10 && fluids.rows.length === 10 && fluids.h === 159, "the current flyout wasn't restored");
    }
  });

  test("picker: touch groups have a way back, reopen at the root and put the selection in recent brushes", function () {
    var h = open(), g = h.g, w = h.game, ui = w.TUI;
    h._eval("TOUCH_UI = true; layoutFit(390, 844)");
    function toggle() {
      var b = w.TP.btns.find(b => b.id === "brush");
      w.tuiTap(g, b.x + b.w / 2, b.y + b.h / 2);
    }
    function tap(find) {
      var p = w.palLayout(), tile = p.tiles.find(find);
      check(tile && p.y + p.h <= w.PLAY_B, "touch item missing or palette too tall");
      w.tuiTap(g, tile.x + tile.w / 2, tile.y + tile.h / 2);
    }
    toggle(); tap(t => t.group && w.brushSelected(t, h.idx("NUKE")));
    check(ui.open && ui.group && g.sel === h.idx("SAND"), "touch group selected a brush");
    tap(t => t.k < 0);
    check(ui.open && !ui.group, "back did not restore the main palette");
    tap(t => t.group && w.brushSelected(t, h.idx("ICE")));
    h._eval("layoutFit(844, 390)");
    tap(t => t.k === h.idx("ICE"));
    check(!ui.open && g.sel === h.idx("ICE") && w.tpSlots(g).includes(g.sel), "ice missing after rotation");
    toggle(); check(ui.open && !ui.group, "palette reopened in a group");
    tap(t => !t.group && t.k === h.idx("HAND"));
    check(!ui.open && g.sel === h.idx("HAND") && w.tpSlots(g).includes(g.sel), "Hand was not a direct choice");
    for (var name of ["HONEY", "FIZZ", "BALM", "HONEYBELL", "FRAMECANE"]) {
      toggle(); tap(t => t.group && w.brushSelected(t, h.idx(name)));
      tap(t => t.k === h.idx(name));
      check(!ui.open && g.sel === h.idx(name) && w.tpSlots(g).includes(g.sel), name + " missing from recent touch brushes");
    }
  });

  test("meadow: the Plants group has its own row, all sixteen brushes and a working eyedropper", function () {
    var h = open(), w = h.game, g = h.g;
    h.key("c");
    h.key("5"); check(g.sel === h.idx("PLANT"), "the old plant key changed");
    h.tapScreen(12, w.rowY(g.sel) + 4);
    var group = w.BRUSH_GROUPS[g.moreOpen];
    check(group.title === "PLANTS" && group.picks.length === 16, "no Plants category");
    h.key("escape");
    for (var name of ["BREADBERRY", "BALM", "BRIAR", "MATCHRUSH", "FRAMECANE", "HONEYBELL", "RAINCUP", "LEAPOD", "SKIFF", "DUET", "SPLITCAP"]) {
      var k = h.idx(name);
      check(group.picks.includes(k), "missing " + name);
      h.place(100, 110, name); h.mouse(99.5, 109.5); h.down(1); h.up();
      check(g.sel === k && w.cellReadout(g, 110 * g.gw + 100).includes(name), "could not sample " + name);
    }
  });

  test("picker: the Fluids flyout pours honey and fizz and records both brushes by name", function () {
    var h = open(), w = h.game, g = h.g;
    h.key("c");
    for (var name of ["HONEY", "FIZZ"]) {
      h.tapScreen(20, w.rowY(h.idx("OIL")) + 5);
      var group = w.BRUSH_GROUPS[g.moreOpen], row = group.rows.find(r => r.k === h.idx(name));
      check(group.title === "FLUIDS" && row && w.BRUSH_ICONS.has[h.mat[name]], "missing Fluids icon or row for " + name);
      h.tapScreen(w.MORE_X + 20, group.top + row.y + group.step / 2);
      check(!g.moreOpen && g.sel === row.k && !g.m.includes(h.mat[name]), "the flyout painted or missed " + name);
      var x = name === "HONEY" ? 65 : 110;
      h.drag(x, 20, x, 26, { ticks: 4 });
      check(g.m.includes(h.mat[name]), "no " + name + " poured");
    }
    var sc = h.scenario();
    check(["HONEY", "FIZZ"].every(name => sc.ops.some(o => o.args.act === "sel:" + name)) && open().replay(sc).matches,
          "the Fluids choices did not replay by name");
  });

  test("picker: honey and fizz show the ripple, lift and pause in the readout and both renderers (wasm)", function () {
    var h = open(), w = h.game, g = h.g, j = 20 * g.gw + 60;
    h.key("c");
    h.fill(60, 20, 4, 1, "HONEY"); h.fill(64, 20, 32, 3, "FIZZ");
    g.T[j] = 0; g.T[j + 1] = 60;
    g.aux.set([w.FIZZ_RISE, 1, w.FIZZ_RISE + 1, w.FIZZ_RISE, 1], j + 2);
    g.lat[j + 7] = -250;
    ["thick", "runny", "rising", "hanging", "ripple", "rising", "hanging", "freezing"].forEach((word, i) => {
      check(w.cellReadout(g, j + i).includes(word), "drop missing " + word + " in its readout");
    });
    var last;
    for (var t of [0, 0.125]) {
      g.t = t; h.eval("SIM_WASM = false"); w.drawWorld(g, true);
      var px = g.px.slice(j, j + 36), gp = g.gpx.slice(j, j + 36), bubbles = g.px.slice(j + g.gw + 4, j + g.gw + 36);
      check(px[4] === 0xffffffff && gp[4] === px[4] && px[2] !== px[3] && px[5] !== px[6], "no bright front or fading lift");
      if (last) check(last.some((c, i) => c !== bubbles[i]), "the bubbles in still fizz never moved");
      last = bubbles;
      h.eval("SIM_WASM = true");
      check(w.simDraw(g, 60, 96, t, t * 8) >= 0, "WebAssembly could not draw both new palettes");
      check(px.every((c, i) => c === g.px[j + i] && gp[i] === g.gpx[j + i]) &&
            bubbles.every((c, i) => c === g.px[j + g.gw + 4 + i]), "the renderers disagree on the spray or bubbles");
    }
  });

  test("village menus: the header keeps empty pages, counts only live ducks and flags people in space", function () {
    var h = open(), w = h.game, g = h.g, c = h._eval("cv.getContext('2d')"), labels = [];
    c.fillText = (text, x, y) => { if (y < w.PLAY_Y) labels.push(text); };
    g.peasants = g.peasants.slice(0, 3);
    g.peasants[1].state = "space"; g.peasants[2].dead = 1;
    g.ducks = [{ dead: 1 }]; g.sites = []; g.mx = g.my = -1;
    w.drawPanel(g, c);
    check(labels.includes("PEASANTS 1 ↑1") && labels.includes("DUCKS 0") && labels.includes("HOUSES 0"), "empty header " + labels);
    check(!w.popRows(g, "houses").some(row => row.value === "0/0"), "invalid empty occupancy");
    labels.length = 0;
    g.ducks.push({ baby: true }); g.sites.push({ kind: "house", done: true }, { kind: "house" });
    w.drawPanel(g, c);
    check(labels.includes("DUCKS 1") && labels.includes("HOUSES 1"), "counts did not update " + labels);
    g.rip = 12345;
    h._eval("TOUCH_UI = true");
    for (var [width, height] of [[390, 820], [640, 536]]) {
      w.layoutFit(width, height);
      w.drawPanel(g, c);
      check(g.hdrHit.length === 7 && g.hdrHit.every((r, i) => r.x0 >= 0 && r.x1 <= w.VW &&
        (!i || r.x0 >= g.hdrHit[i - 1].x1)), "village counts overlap or leave the canvas at " + width);
      for (var hit of g.hdrHit) {
        w.gameTap(g, (hit.x0 + hit.x1) / 2, w.PLAY_Y / 2);
        check(g.pop === hit.key, "missed " + hit.key + " at " + width);
      }
    }
  });

  test("village menus: Needs counts people in the valley and materials still owed on site", function () {
    var h = open(), w = h.game, g = h.g, [hungry, away, dead] = g.peasants;
    g.peasants = [hungry, away, dead];
    g.peasants.forEach(p => { p.hunger = w.P_HUNGRY + 1; });
    away.state = "space"; dead.dead = 1;
    var plan = [0, 1, 2].map(i => ({ i: i, v: w.MAT.GIRDER }));
    plan.forEach(e => { g.m[e.i] = w.MAT.EMPTY; });
    var site = { id: 8, kind: "bridge", plan: plan, stock: { iron: 0.2 } };
    g.sites = [site, Object.assign({}, site, { id: 9, done: true }), Object.assign({}, site, { id: 10, free: true })];
    var rows = w.popRows(g, "needs"), food = rows.find(r => r.key === "food"), iron = rows.find(r => r.key === "material-iron");
    check(food.value === "1 hungry" && food.target.id === hungry.id, "wrong food count or villager");
    check(iron.value === "0.4 needed" && iron.target.id === site.id, "stock or inactive sites counted incorrectly");
    hungry.hunger = 0; site.stock.iron = 1;
    rows = w.popRows(g, "needs");
    check(!rows.find(r => r.key === "food").target && rows.some(r => r.key === "supplied"), "fulfilled needs still request a delivery or point at a villager");
    g.peasants = []; g.ducks = [];
    check(w.popRows(g, "peasants").some(r => r.page === "ducks" && r.value === "0"), "empty flock cannot be opened");
  });

  test("village menus: visiting an entity selects it by ID and centres the view with the current brush", function () {
    var h = H.open({ seed: 5, gw: 816 }), w = h.game, g = h.g, duck = w.duckSpawn(g, g.gw - 12, 40);
    h.select("SAND");
    var brush = g.sel, act = "cur:visit:d:" + duck.id;
    g.pop = "ducks";
    w.gameTap(g, 0, 0, act);
    check(!g.pop && w.curGet(g) === duck && g.sel === brush, "visit lost the target or switched brushes");
    check(g.camT === w.clamp(duck.x - w.SCR_GW / 2, 0, w.camMax(g)), "camera missed the duck");
    duck.dead = 1; g.cur = null; g.camT = 0;
    w.curDo(g, act);
    check(!g.cur && !g.camT, "visiting a vanished duck moved the camera");
  });

  test("picker: the rock and the building stone are in the picker, after ERASE, each with a colour, a name and a description", function () {
    var h = open(), w = h.game, P = h.pick, e = h.idx("ERASE");
    check(e === w.PICK_N - 1, "ERASE is at " + e + ", the panel has " + w.PICK_N + " rows");
    check(P.slice(w.PICK_N).map(function (q) { return q.name; }).join() === NEW.join(), "after ERASE: " + P.slice(w.PICK_N).map(function (q) { return q.name; }));
    P.slice(w.PICK_N).forEach(function (q) {
      /* (a tool, the hand, has an icon instead of a colour, and is no material) */
      check(q.more && q.desc && (q.tool ? w.ICONS[q.tool] : w.SAND_SHADES[q.m] && h.matName[q.m] === q.name), q.name + " is missing something");
    });
    check(w.MORE_ROWS.filter(function (r) { return r.k != null; }).length === NEW.length, "the flyout has the wrong rows");
    check(w.MORE_TOP > h.PLAY_Y && w.MORE_Y + w.ROWH <= w.SIZE_Y && w.BTN3_Y + h._eval("BTN_H") <= h._eval("VH"), "the panel does not fit");
  });

  test("picker: the recorded MORE action opens, remembers the last choice and toggles closed", function () {
    var h = open(), w = h.game, g = h.g;
    check(w.panelAt(20, w.MORE_Y + 5, { ...w.PANEL_LAYOUT, n: 34 }) === "more", "missing legacy MORE action");
    h.moreRow();
    check(g.moreOpen, "the flyout did not open");
    var r = h.flyRow("COAL");
    h.tapScreen(r.sx, r.sy);
    check(h.pick[g.sel].name === "COAL" && !g.moreOpen, "picked " + h.pick[g.sel].name + ", open " + g.moreOpen);
    h.select("SAND");
    check(w.moreSlot(g) === h.idx("COAL"), "the row does not show COAL, with SAND picked");
    h.moreRow();   /* (the row picks what it shows, and opens) */
    check(h.pick[g.sel].name === "COAL" && g.moreOpen, "the row picked " + h.pick[g.sel].name + ", open " + g.moreOpen);
    h.moreRow();
    check(!g.moreOpen && h.pick[g.sel].name === "COAL", "a click on the open row left it open, or changed the brush");
    h.moreRow(); h.key("escape");
    check(!g.moreOpen, "Esc did not shut it");
    /* (an extra reached by the arrows, with nothing drawn and no update between: the row remembers it all the same) */
    h.select("ERASE"); h.key("arrowdown"); h.key("arrowdown"); h.select("SAND"); h.moreRow();
    check(h.pick[g.sel].name === "IRON ORE", "the row picked " + h.pick[g.sel].name + " after the arrows went to IRON ORE");
    h.moreRow();
    /* (a press on MORE's row, dragged out into the field, paints nothing) */
    var m0 = Array.prototype.slice.call(g.m), c = h.at(20, w.MORE_Y + 5);
    h.mouse(c.x, c.y); h._doDown(0, "more");
    for (var i = 1; i <= 12; i++) { h.mouse(c.x + 8 * i, c.y - 20); h.step(1); }
    h.up();
    var n = 0;
    for (var j = 0; j < m0.length; j++) if (g.m[j] !== m0[j] && g.m[j] === w.MAT.ORE) n++;
    check(n === 0, n + " cells of ore painted by a press on MORE's row");
  });

  test("picker: a press on the flyout paints nothing, held still or dragged out into the field", function () {
    var h = open(), w = h.game, g = h.g;
    function snap() { return Array.prototype.slice.call(g.m); }
    function same(a) { for (var j = 0; j < a.length; j++) if (a[j] !== g.m[j] && (a[j] === w.MAT.COAL || g.m[j] === w.MAT.COAL || g.m[j] === w.MAT.ORE)) return false; return true; }
    h.select("COAL"); h.moreRow();
    var r = h.flyRow("IRON ORE"), c = h.at(r.sx, r.sy), m0 = snap();
    h.mouse(c.x, c.y); h.down(0);
    for (var i = 0; i < 10; i++) h.step(1);
    h.up();
    check(h.pick[g.sel].name === "IRON ORE" && !g.moreOpen, "picked " + h.pick[g.sel].name + ", open " + g.moreOpen);
    check(same(m0), "a held press on the flyout painted");
    h.moreRow();
    r = h.flyRow("COAL"); c = h.at(r.sx, r.sy);
    var cam = g.camX; m0 = snap();
    h.mouse(c.x, c.y); h.down(0);
    for (i = 1; i <= 10; i++) { h.mouse(c.x + 2 * i, c.y); h.step(1); }
    h.up();
    check(h.pick[g.sel].name === "COAL", "picked " + h.pick[g.sel].name);
    check(same(m0), "a press on the flyout, dragged out into the field, painted");
    check(g.camX === cam, "the view moved from " + cam + " to " + g.camX);
  });

  test("picker: with the flyout open, the field under it is not the field; a click in the field outside shuts it and paints", function () {
    var h = open(), w = h.game, g = h.g;
    h.select("SAND"); h.moreRow(); h.select("GOLD");
    var r = h.flyRow("GOLD"), c = h.at(r.sx, r.sy);
    h.mouse(c.x, c.y);
    check(!w.inPlay(g), "the field is under the flyout");
    /* (somewhere in the sky, clear of it) */
    var sx = w.MORE_X + w.MORE_W + 60, sy = h.PLAY_Y + 30, p = h.at(sx, sy), j = Math.round(p.y + 0.5) * g.gw + Math.round(p.x + 0.5);
    h.tapScreen(sx, sy);
    check(!g.moreOpen, "a click in the field left it open");
    var n = 0;
    for (var dy = -3; dy <= 3; dy++) for (var dx = -3; dx <= 3; dx++) if (g.m[j + dy * g.gw + dx] === w.MAT.GOLD) n++;
    check(n > 0, "the click that shut it did not paint");
    h.moreRow();
    g.hdrHit = [{ key: "peasants", x0: 290, x1: 330 }];   /* (where the header drew its count: the harness draws nothing) */
    h.tapScreen(300, 8);   /* (a count's popup, along the top: one at a time) */
    check(!g.moreOpen && g.pop === "peasants", "a click on a count left the flyout open, or opened no popup: " + g.moreOpen + ", " + g.pop);
    h.moreRow();
    check(g.moreOpen && !g.pop, "opening MORE left the count's popup up");
  });

  test("picker: the wheel over the flyout goes round MORE's brushes only, and the arrows go on past ERASE into them", function () {
    var h = open(), w = h.game, g = h.g, s0 = g.size;
    h.select("SAND"); h.moreRow();
    var r = h.flyRow("GOLD"), c = h.at(r.sx, r.sy);
    h.mouse(c.x, c.y);
    h.wheel(1);
    check(h.pick[g.sel].name === "COAL", "the first step down landed on " + h.pick[g.sel].name);
    h.wheel(-1);
    check(h.pick[g.sel].name === "HAND", "a step up from COAL went to " + h.pick[g.sel].name);
    check(g.size === s0 && g.moreOpen, "the wheel changed the brush size, or shut it");
    var cam = g.camX;
    w.gameWheelXY(g, 40, 0, 0, false, 1000, 1);
    check(g.camX === cam && g.camT === cam, "a sideways swipe over the flyout panned");
    h.key("escape"); h.select("ERASE"); h.key("arrowdown");
    check(h.pick[g.sel].name === "COAL", "down from ERASE is " + h.pick[g.sel].name);
    h.select("TRESTLE"); h.key("arrowdown");
    check(h.pick[g.sel].name === "TURF", "down from TRESTLE is " + h.pick[g.sel].name);
    h.key("arrowdown");
    check(h.pick[g.sel].name === "SAFETY VALVE", "down from TURF is " + h.pick[g.sel].name);
    h.key("arrowdown");
    check(h.pick[g.sel].name === "RUBBLE", "down from SAFETY VALVE is " + h.pick[g.sel].name);
    h.key("arrowdown");
    check(h.pick[g.sel].name === "RIMESTONE", "down from RUBBLE is " + h.pick[g.sel].name);
    h.key("arrowdown");
    check(h.pick[g.sel].name === "PUMP", "down from RIMESTONE is " + h.pick[g.sel].name);
    h.key("arrowdown");
    check(h.pick[g.sel].name === "HAND", "down from PUMP is " + h.pick[g.sel].name);
    h.key("arrowdown");
    check(h.pick[g.sel].name === "PIPES", "down from HAND is " + h.pick[g.sel].name);
    h.key("arrowdown");
    check(h.pick[g.sel].name === "CURSOR", "down from PIPES (round to the top of the list) is " + h.pick[g.sel].name);
  });

  test("picker: painted stained glass comes in its three colours, and a held brush does not shuffle them", function () {
    var h = open(), w = h.game, g = h.g;
    h.select("STAINED GLASS");
    h.drag(60, 30, 80, 30, { ticks: 8 });
    var tints = {}, cells = [];
    for (var j = 0; j < g.m.length; j++) if (g.m[j] === w.MAT.STAINED) { tints[g.aux[j] % 3] = 1; cells.push([j, g.aux[j]]); }
    check(Object.keys(tints).length === 3, "tints: " + Object.keys(tints));
    h.drag(60, 30, 80, 30, { ticks: 8 });
    check(cells.every(function (q) { return g.m[q[0]] !== w.MAT.STAINED || g.aux[q[0]] === q[1]; }), "painting over it shuffled the panes");
  });

  test("picker: the eyedropper picks up coal; and a scenario that picks from the flyout replays to the same brush", function () {
    var h = open(), w = h.game, g = h.g;
    h.select("COAL"); h.drag(60, 30, 70, 30, { ticks: 4 });
    h.select("SAND"); h.mouse(65, 30); w.sandEyedrop(g);
    check(h.pick[g.sel].name === "COAL", "the eyedropper picked " + h.pick[g.sel].name);
    var h2 = open(6);
    h2.moreRow(); var r = h2.flyRow("FIREBRICK"); h2.tapScreen(r.sx, r.sy);
    var sc = h2.scenario();
    check(sc.ops.some(function (o) { return o.op === "tap" && o.args.act === "sel:FIREBRICK"; }), "the flyout's click was not kept by name: " + JSON.stringify(sc.ops));
    var h3 = open(6); h3.replay(sc);
    check(h3.pick[h3.g.sel].name === "FIREBRICK", "replayed to " + h3.pick[h3.g.sel].name);
    /* A recording with only the click coordinates, from before the rock group gained a row.
       BUILDING stays the same distance from the bottom of the flyout. */
    sc.picks = sc.picks.filter(n => n !== "RIMESTONE");
    delete sc.ops.find(o => o.args.act === "sel:FIREBRICK").args.act;
    h3.replay(sc);
    check(h3.pick[h3.g.sel].name === "FIREBRICK", "the old FIREBRICK row replayed to " + h3.pick[h3.g.sel].name);
  });
};

/* A pre-reorganization press at the foot of the sidebar included this named action. */
function tapLegacyMore(h) {
  var a = { ...screenPoint(h, 20, h.game.MORE_Y + 5), act: "more" };
  h._op("tap", a);
  h._doTap(a.x, a.y, a.act);
}
module.exports.tapLegacyMore = tapLegacyMore;
