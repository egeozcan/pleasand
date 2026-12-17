/* Curios (curios.ts, docs/curios-plan.md): nine new materials, what they do to each other, and the chains they make.
   Every scene runs twice, once by the JS step and once by the WebAssembly one, and the two must end up the same, cell
   for cell and die for die. Peasants and ducks are cleared out; the scenes are walled in stone so the weather cannot
   reach them. */
"use strict";
var H = require("../harness");
var stateHash = require("../harness/snapshot").stateHash;

module.exports = function (test, check) {
  function bench(wasm, seed) {
    var h = H.open({ seed: seed || 7, gw: 272 });
    h.eval("SIM_WASM = " + wasm);
    h.key("c"); h.g.peasants = []; h.g.ducks = [];
    var g = h.g;
    h.count = function (x0, y0, x1, y1, v) {
      var n = 0;
      for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) n += g.m[y * g.gw + x] === h.mat[v] ? 1 : 0;
      return n;
    };
    h.box = function (x0, y0, w, ht, mat) {
      h.fill(x0, y0, w, 1, mat || "STONE"); h.fill(x0, y0 + ht - 1, w, 1, mat || "STONE");
      h.fill(x0, y0, 1, ht, mat || "STONE"); h.fill(x0 + w - 1, y0, 1, ht, mat || "STONE");
    };
    h.heat = function (x0, y0, w, ht, t) { for (var y = y0; y < y0 + ht; y++) g.T.fill(t, y * g.gw + x0, y * g.gw + x0 + w); };
    h.at = function (x, y) { return g.m[y * g.gw + x]; };
    return h;
  }
  /* run a scene in both engines; it returns what it measured, which must match too */
  function both(scene) {
    var out = [false, true].map(function (wasm) {
      var h = bench(wasm);
      var r = scene(h, h.g, h.mat);
      check(h.eval("simWho(g)") === (wasm ? "wasm" : "js"), "unexpected simulation backend");
      return { r: JSON.stringify(r), hash: stateHash(h.g).hash, rng: h.rng() };
    });
    check(out[0].hash === out[1].hash && out[0].rng === out[1].rng && out[0].r === out[1].r,
      "the JS and WebAssembly steps disagree: " + out[0].r + " / " + out[1].r);
    return JSON.parse(out[0].r);
  }

  test("curios: soap lathers fresh water into foam, not brine, and foam floats, pops and leaves a little water", function () {
    var r = both(function (h) {
      h.box(20, 30, 20, 16); h.fill(21, 40, 18, 5, "WATER");
      h.box(50, 30, 20, 16); h.fill(51, 40, 18, 5, "SALTWATER");
      for (var x = 24; x < 36; x += 2) { h.place(x, 33, "SOAP"); h.place(x + 30, 33, "SOAP"); }
      h.step(300);
      var a = { foam: h.count(21, 31, 38, 44, "FOAM"), water: h.count(21, 31, 38, 44, "WATER"), soap: h.count(21, 31, 38, 44, "SOAP"),
                brineFoam: h.count(51, 31, 68, 44, "FOAM"), brineSoap: h.count(51, 31, 68, 44, "SOAP") };
      /* the foam sits on top of the water: none of it has water over it */
      var under = 0;
      for (var x = 21; x < 39; x++) { var wet = false; for (var y = 31; y < 45; y++) { if (h.at(x, y) === h.mat.WATER) wet = true; else if (wet && h.at(x, y) === h.mat.FOAM) under++; } }
      a.under = under;
      h.step(2400);
      a.foamLater = h.count(21, 31, 38, 44, "FOAM"); a.waterLater = h.count(21, 31, 38, 44, "WATER");
      return a;
    });
    check(r.foam >= 15 && r.soap <= 3 && r.water + r.foam <= 96, "soap did not lather: " + JSON.stringify(r));
    check(r.brineFoam === 0 && r.brineSoap === 6, "brine lathered");
    check(r.under <= 2, "the foam did not float: " + JSON.stringify(r));
    check(r.foamLater < r.foam / 2 && r.waterLater >= r.water && r.waterLater < 90, "foam did not pop, or popped into too much water: " + JSON.stringify(r));
  });

  test("curios: ash sprinkled into hot oil turns to soap, cold oil leaves it ash, and so does CURIOS off", function () {
    var r = both(function (h, g) {
      h.box(20, 30, 14, 14); h.fill(21, 36, 12, 7, "OIL"); h.heat(21, 36, 12, 7, 120);
      h.box(50, 30, 14, 14); h.fill(51, 36, 12, 7, "OIL");
      for (var x = 23; x < 31; x++) { h.place(x, 32, "ASH"); h.place(x + 30, 32, "ASH"); }
      h.step(240);
      var a = { hotSoap: h.count(21, 31, 32, 42, "SOAP"), coldAsh: h.count(51, 31, 62, 42, "ASH") };
      h.eval("CURIOS = false");
      h.box(80, 30, 14, 14); h.fill(81, 36, 12, 7, "OIL"); h.heat(81, 36, 12, 7, 120);
      for (x = 83; x < 91; x++) h.place(x, 32, "ASH");
      h.step(240);
      a.offAsh = h.count(81, 31, 92, 42, "ASH"); a.offSoap = h.count(81, 31, 92, 42, "SOAP");
      h.eval("CURIOS = true");
      return a;
    });
    check(r.hotSoap === 8, "hot oil did not make soap: " + JSON.stringify(r));
    check(r.coldAsh === 8, "cold oil made soap");
    check(r.offAsh === 8 && r.offSoap === 0, "CURIOS off still made soap");
  });

  test("curios: foam and mud smother fire; foam over oil keeps it from catching; foam puts out embers", function () {
    var r = both(function (h) {
      h.box(20, 30, 14, 14); h.fill(21, 37, 12, 6, "OIL"); h.fill(21, 34, 12, 3, "FOAM"); h.fill(21, 31, 12, 1, "FIRE");
      /* three woodpiles, smouldering along the top: one left be, one foamed, one mudded */
      [50, 80, 110].forEach(function (x0) {
        h.box(x0, 30, 16, 14); h.fill(x0 + 1, 38, 14, 5, "WOOD"); h.fill(x0 + 1, 38, 14, 1, "EMBER"); h.heat(x0 + 1, 38, 14, 1, 700);
        h.fill(x0 + 1, 37, 14, 1, "FIRE");
      });
      h.step(20);
      h.fill(81, 31, 14, 4, "FOAM"); h.fill(111, 32, 14, 3, "MUD");
      /* the flames go out under the blanket and stay out (the embers underneath smoulder on: nothing stops a woodpile
         burning from inside), while the pile left be keeps on flaming */
      var flames = function (x0) { return h.count(x0 + 1, 31, x0 + 14, 42, "FIRE"); }, a = { open: 0, foam: 0, mud: 0 };
      h.step(120);
      for (var t = 0; t < 480; t++) { h.step(1); a.open += flames(50) ? 1 : 0; a.foam += flames(80) ? 1 : 0; a.mud += flames(110) ? 1 : 0; }
      a.oil = h.count(21, 31, 32, 42, "OIL"); a.oilFire = h.count(21, 31, 32, 42, "FIRE");
      return a;
    });
    check(r.oil === 72 && r.oilFire === 0, "foam did not keep the oil from catching: " + JSON.stringify(r));
    /* (ticks with a flame showing, out of 480: a woodpile mostly smoulders, and flames now and then) */
    check(r.open >= 30, "the open woodpile did not flame: " + JSON.stringify(r));
    check(r.foam <= r.open / 4 && r.mud <= r.open / 4, "foam or mud did not smother the flames: " + JSON.stringify(r));
  });

  test("curios: mud sinks in water, heaps steeper than sand, dries to sand at about 100 and steam, and acid eats it", function () {
    var r = both(function (h, g) {
      h.box(20, 30, 10, 14); h.fill(21, 34, 8, 9, "WATER"); h.place(24, 33, "MUD"); h.place(25, 33, "MUD");
      h.fill(40, 60, 60, 1, "STONE");
      for (var t = 0; t < 120; t++) { h.place(55, 40, "MUD"); h.place(85, 40, "SAND"); h.step(1); }
      h.step(120);
      var width = function (x0, x1, v) { var n = 0; for (var x = x0; x < x1; x++) if (h.at(x, 59) === h.mat[v]) n++; return n; };
      var a = { sunk: h.at(24, 42) === h.mat.MUD || h.at(25, 42) === h.mat.MUD, mudWide: width(40, 70, "MUD"), sandWide: width(70, 100, "SAND") };
      h.box(120, 30, 10, 10); h.place(124, 38, "MUD");
      var i = 38 * g.gw + 124, steam = false;
      for (t = 0; t < 600 && g.m[i] === h.mat.MUD; t++) { g.T[i] += 4; h.step(1); }
      a.dried = g.m[i] === h.mat.SAND; a.driedT = Math.round(g.T[i]); a.steam = h.count(121, 31, 128, 38, "STEAM") + h.count(121, 31, 128, 38, "WATER");
      h.box(140, 30, 10, 10); h.fill(141, 37, 8, 2, "MUD"); h.fill(141, 33, 8, 2, "ACID");
      h.step(600);
      a.mudLeft = h.count(141, 31, 148, 38, "MUD");
      return a;
    });
    check(r.sunk, "mud floated");
    check(r.mudWide < r.sandWide, "mud heaped no steeper than sand: " + JSON.stringify(r));
    check(r.dried && r.driedT >= 90 && r.driedT <= 120 && r.steam >= 1, "mud did not dry to warm sand and steam: " + JSON.stringify(r));
    check(r.mudLeft < 16, "acid did not eat mud");
  });

  test("curios: quicksilver sinks under water and lava, holds sand up, drinks gold and gives it back when torched", function () {
    var r = both(function (h, g) {
      h.fill(20, 30, 1, 10, "STONE"); h.fill(22, 30, 1, 10, "STONE"); h.fill(20, 40, 3, 1, "STONE");
      ["QUICKSILVER", "WATER", "HONEY", "SALTWATER"].forEach(function (v, k) { h.place(21, 34 + k, v); });
      h.fill(40, 40, 20, 1, "STONE"); h.fill(40, 34, 1, 6, "STONE"); h.fill(59, 34, 1, 6, "STONE"); h.fill(41, 37, 18, 3, "QUICKSILVER");
      h.place(45, 30, "SAND"); h.place(50, 30, "RUBBLE");
      h.box(80, 30, 14, 10); h.fill(81, 36, 12, 3, "QUICKSILVER"); h.fill(84, 35, 5, 1, "GOLD");
      h.step(200);
      var a = { bottom: h.at(21, 39) === h.mat.QUICKSILVER, sandOn: h.at(45, 36) === h.mat.SAND, rubbleOn: h.at(50, 36) === h.mat.RUBBLE };
      var amal = 0, qs0 = 0;
      for (var y = 31; y < 39; y++) for (var x = 81; x < 93; x++) { var i = y * g.gw + x; if (g.m[i] === h.mat.QUICKSILVER) { qs0++; if (g.aux[i]) amal++; } }
      a.goldLeft = h.count(81, 31, 92, 38, "GOLD"); a.amalgam = amal;
      /* torch the pool: the gold comes back where it was heated, glowing hot */
      for (y = 31; y < 39; y++) for (x = 81; x < 93; x++) { i = y * g.gw + x; if (g.m[i] === h.mat.QUICKSILVER) g.T[i] = 500; }
      h.step(2);
      a.goldBack = h.count(81, 31, 92, 38, "GOLD"); a.fumes = h.count(81, 31, 92, 38, "FUMES");
      var hot = 0; for (y = 31; y < 39; y++) for (x = 81; x < 93; x++) { i = y * g.gw + x; if (g.m[i] === h.mat.GOLD) hot = Math.max(hot, g.T[i]); }
      a.goldT = Math.round(hot);
      return a;
    });
    check(r.bottom, "quicksilver did not sink to the bottom");
    check(r.sandOn && r.rubbleOn, "sand or rubble sank into quicksilver: " + JSON.stringify(r));
    check(r.goldLeft === 0 && r.amalgam === 5, "quicksilver did not drink the gold: " + JSON.stringify(r));
    check(r.goldBack === 5 && r.fumes >= 20, "torching it did not give the gold back: " + JSON.stringify(r));
    check(r.goldT > 500 && r.goldT < 750, "the gold did not come out glowing hot: " + r.goldT);
  });

  test("curios: fumes rise, cool, and condense on a stone lid back into every drop of quicksilver; they wither plants", function () {
    var r = both(function (h, g) {
      h.box(20, 20, 12, 16); h.fill(21, 32, 10, 3, "QUICKSILVER"); h.heat(21, 32, 10, 3, 520);
      h.step(2);
      var a = { fumes: h.count(21, 21, 30, 34, "FUMES") };
      h.step(1500);
      a.qs = h.count(21, 21, 30, 34, "QUICKSILVER"); a.fumesLeft = h.count(21, 21, 30, 34, "FUMES");
      h.box(60, 20, 12, 8); h.fill(61, 26, 10, 1, "PLANT"); h.fill(61, 21, 10, 5, "FUMES");
      h.step(600);
      a.plant = h.count(61, 21, 70, 26, "PLANT"); a.litter = h.count(61, 21, 70, 26, "LITTER");
      return a;
    });
    check(r.fumes === 30, "the pool did not all boil: " + JSON.stringify(r));
    check(r.qs === 30 && r.fumesLeft === 0, "the fumes did not all come back down: " + JSON.stringify(r));
    check(r.plant < 10, "fumes did not wither the plants: " + JSON.stringify(r));
  });

  test("curios: a puffball bursts under a grain and in the heat; the spores flash at a torch; salt kills it", function () {
    var r = both(function (h, g) {
      h.fill(20, 60, 40, 1, "STONE"); h.place(25, 59, "PUFFBALL"); h.place(25, 57, "SAND");
      h.step(30);
      var a = { burst: h.at(25, 59) !== h.mat.PUFFBALL, spores: h.count(18, 50, 34, 59, "SPORES") };
      h.fill(60, 60, 40, 1, "STONE"); h.place(70, 59, "PUFFBALL"); h.place(70, 54, "TORCH"); h.place(69, 59, "GUNPOWDER"); h.place(71, 59, "GUNPOWDER");
      h.place(70, 58, "SAND");
      var fire = 0, gone = false;
      for (var t = 0; t < 120; t++) { h.step(1); fire = Math.max(fire, h.count(62, 45, 80, 59, "FIRE")); if (h.at(69, 59) !== h.mat.GUNPOWDER || h.at(71, 59) !== h.mat.GUNPOWDER) gone = true; }
      a.flash = fire; a.boom = gone;
      h.fill(100, 60, 20, 1, "STONE"); h.place(105, 59, "PUFFBALL"); g.T[59 * g.gw + 105] = 200;
      h.step(16); a.hot = h.at(105, 59) !== h.mat.PUFFBALL;
      h.fill(130, 60, 20, 1, "STONE"); h.place(135, 59, "PUFFBALL"); h.place(136, 59, "SALTWATER"); h.fill(134, 59, 1, 1, "STONE"); h.fill(137, 59, 1, 1, "STONE");
      h.step(16); a.salt = h.at(135, 59) === h.mat.ASH;
      return a;
    });
    check(r.burst && r.spores >= 8, "the puffball did not burst into spores: " + JSON.stringify(r));
    check(r.flash >= 4 && r.boom, "the spores did not flash and set off the powder: " + JSON.stringify(r));
    check(r.hot, "heat did not burst it");
    check(r.salt, "brine did not wither it");
  });

  test("curios: spores fade, and settle on damp mud into a new puffball, never two close together", function () {
    var r = both(function (h, g) {
      h.fill(20, 60, 60, 1, "STONE"); h.fill(20, 59, 60, 1, "MUD"); h.fill(20, 40, 60, 1, "STONE");
      h.fill(30, 50, 40, 9, "SPORES");
      h.step(1200);
      var balls = [];
      for (var x = 20; x < 80; x++) for (var y = 41; y < 59; y++) if (h.at(x, y) === h.mat.PUFFBALL) balls.push([x, y]);
      var close = balls.some(function (a, i) { return balls.some(function (b, j) { return j > i && Math.abs(a[0] - b[0]) <= 6 && Math.abs(a[1] - b[1]) <= 6; }); });
      return { left: h.count(20, 41, 79, 58, "SPORES"), balls: balls.length, close: close };
    });
    check(r.left < 20, "spores did not fade: " + JSON.stringify(r));
    check(r.balls >= 1 && !r.close, "spores did not settle, or settled in a clump: " + JSON.stringify(r));
  });

  test("curios: springmoss spreads along a wet bank as a carpet; glowcaps creep over damp wood under a roof; salt and fumes wither both", function () {
    var r = both(function (h, g) {
      h.fill(10, 60, 50, 2, "STONE"); h.fill(30, 58, 12, 2, "STONE"); h.fill(31, 58, 10, 1, "WATER");
      h.place(28, 59, "SPRINGMOSS");
      h.fill(70, 60, 50, 1, "STONE"); h.fill(70, 59, 50, 1, "WOOD"); h.fill(70, 48, 50, 1, "STONE");
      for (var x = 73; x < 120; x += 8) h.place(x, 58, "MUD");
      h.place(96, 58, "GLOWCAP");
      h.fill(130, 60, 50, 1, "STONE"); h.fill(130, 59, 50, 1, "WOOD");
      h.place(150, 58, "GLOWCAP"); for (x = 140; x < 165; x += 8) h.place(x, 58, "MUD");
      h.step(1800);
      var a = { moss: h.count(10, 50, 59, 59, "SPRINGMOSS"), mossStacked: 0, caps: h.count(70, 49, 119, 58, "GLOWCAP"), open: h.count(130, 40, 179, 58, "GLOWCAP") };
      for (x = 10; x < 60; x++) for (var y = 50; y < 59; y++) if (h.at(x, y) === h.mat.SPRINGMOSS && h.at(x, y + 1) === h.mat.SPRINGMOSS) a.mossStacked++;
      h.place(96, 57, "SALT"); h.fill(26, 56, 4, 3, "FUMES");
      h.step(120);
      a.ash = h.count(70, 49, 119, 58, "ASH") + h.count(10, 50, 59, 59, "ASH");
      return a;
    });
    check(r.moss >= 2 && r.mossStacked === 0, "moss did not spread as a carpet: " + JSON.stringify(r));
    check(r.caps >= 10 && r.open === 1, "glowcaps did not creep under the roof, or crept in the open: " + JSON.stringify(r));
    check(r.ash >= 2, "salt and fumes did not wither them");
  });

  test("curios: lightning runs through quicksilver; a cloner copies it; foam freezes to snow and boils to steam", function () {
    var r = both(function (h, g) {
      h.fill(20, 60, 30, 1, "STONE"); h.fill(20, 57, 1, 3, "STONE"); h.fill(49, 57, 1, 3, "STONE"); h.fill(21, 58, 28, 2, "QUICKSILVER");
      h.box(60, 40, 20, 21); h.place(70, 59, "CLONER"); h.place(70, 58, "QUICKSILVER");
      h.box(100, 30, 8, 8); h.fill(101, 35, 6, 2, "FOAM"); h.heat(101, 35, 3, 2, -250); h.heat(104, 35, 3, 2, 500);
      h.step(60);
      return { cloned: h.count(61, 41, 78, 59, "QUICKSILVER"), snow: h.count(101, 31, 106, 36, "SNOW") + h.count(101, 31, 106, 36, "ICE"),
               steam: h.count(101, 31, 106, 36, "STEAM") + h.count(101, 31, 106, 36, "WATER"), conducts: h.eval("CONDUCTS[MAT.QUICKSILVER]") };
    });
    check(r.cloned > 5, "the cloner did not copy quicksilver");
    check(r.snow >= 1 && r.steam >= 1, "foam did not freeze or boil: " + JSON.stringify(r));
    check(r.conducts === 1, "quicksilver does not conduct");
  });

  test("curios chain: burn wood to ash, ash into hot oil makes soap, water under the oil lathers it into foam that rises through", function () {
    var r = both(function (h, g) {
      h.box(20, 20, 14, 24); h.fill(21, 36, 12, 7, "OIL");
      h.box(44, 26, 20, 16); h.fill(45, 34, 18, 6, "PLANT"); h.fill(45, 33, 18, 1, "FIRE");
      var ash = 0;
      for (var t = 0; t < 2400 && ash < 6; t++) { h.step(1); ash = h.count(45, 27, 62, 40, "ASH"); }
      h.heat(21, 36, 12, 7, 80);
      /* the HAND's job, done by hand: lift the ash into the pot */
      var moved = 0;
      for (var y = 27; y <= 40 && moved < 6; y++) for (var x = 45; x <= 62 && moved < 6; x++) {
        var i = y * g.gw + x; if (g.m[i] !== h.mat.ASH) continue;
        h.game.heatVanish(g, i); h.place(23 + moved, 22, "ASH"); moved++;
      }
      h.step(240);
      var a = { ash: moved, soap: h.count(21, 21, 32, 42, "SOAP") };
      for (x = 21; x < 33; x++) { h.place(x, 21, "WATER"); h.place(x, 22, "WATER"); }
      a.foam = 0; a.foamAboveOil = 0;
      for (t = 0; t < 600; t++) {
        h.step(1);
        a.foam = Math.max(a.foam, h.count(21, 21, 32, 42, "FOAM"));
        var top = 0; for (x = 21; x < 33; x++) for (y = 21; y < 36; y++) if (h.at(x, y) === h.mat.FOAM) top++;
        a.foamAboveOil = Math.max(a.foamAboveOil, top);
      }
      return a;
    });
    check(r.ash >= 4 && r.soap >= r.ash - 1, "the ash did not turn to soap: " + JSON.stringify(r));
    check(r.foam >= 6 && r.foamAboveOil >= 3, "the soap did not lather up through the oil: " + JSON.stringify(r));
  });

  /* ---- the peasants ---- */
  function road(opts) {
    var h = H.open({ seed: 7, gw: 272 }), g = h.g, w = h.game;
    if (opts && opts.wasm != null) h.eval("SIM_WASM = " + opts.wasm);
    h.key("c"); g.peasants = []; g.ducks = [];
    h.fill(45, 80, 120, 2, "STONE");
    var p = w.peasantSpawn(g, 52.5, 79, true);
    p.dir = 1; p.hunger = 0;
    var card = function (q) { return w.curLines(g, { k: "p" }, q || p, 60).map(function (l) { return l.l + ":" + l.t; }).join("|"); };
    return { h: h, g: g, w: w, p: p, M: w.MAT, card: card };
  }
  /* what they look like, drawn: the pixels of their body */
  function drawn(r, q) {
    var g = r.g, out = [];
    r.w.drawWorld(g, true); r.w.peasantsDraw(g);
    var x = Math.floor(q.x), y = Math.floor(q.y);
    for (var dy = -8; dy <= 0; dy++) for (var dx = -2; dx <= 2; dx++) out.push({ px: g.px[(y + dy) * g.gw + x + dx], gp: g.gpx[(y + dy) * g.gw + x + dx], dx: dx, dy: dy });
    return out;
  }

  test("curios peasants: foam washes off honey, mud, acid and a sting, puts out a fire, and says so", function () {
    var r = road(), g = r.g, p = r.p;
    p.honeyUntil = g.tick + 400; p.mudUntil = g.tick + 400; p.acid = 20; p.stingUntil = g.tick + 400; p.fire = 10;
    r.h.fill(50, 70, 6, 9, "FOAM");
    g.tick++; r.w.pStep(g, p);
    check(!p.honeyUntil && !p.mudUntil && !p.acid && !p.stingUntil && !p.fire, "foam left them dirty or burning");
    check(r.w.P_SAY.squeaky.includes(p.say) && g.feed.some(function (f) { return /squeaky clean/.test(f.text); }), "no word or news of it");
    check(/CLEAN:squeaky clean/.test(r.card()), "no CLEAN line on the card: " + r.card());
  });

  test("curios peasants: mud clogs their boots brown and slows them, the CURSOR says so, and water or time washes it off", function () {
    var r = road(), g = r.g, p = r.p, M = r.M;
    r.h.place(52, 79, "MUD");
    g.tick++; r.w.pStep(g, p);
    check(p.mudUntil === g.tick + 480 && /BOOTS:clogged with mud/.test(r.card()), "no muddy boots on the card: " + r.card());
    check(r.w.curiosPace(g, p) === 0.6, "mud did not slow them");
    r.h.game.heatVanish(g, 79 * g.gw + 52);
    check(drawn(r, p).some(function (c) { return c.dy === 0 && c.px === r.w.CUR_MUD32; }), "the boots are not brown");
    r.h.place(Math.floor(p.x), Math.floor(p.y), "WATER"); g.tick++; r.w.pStep(g, p);
    check(!(p.mudUntil > g.tick), "water did not wash the mud off");
    p.mudUntil = g.tick + 480; g.tick += 481;
    check(!(p.mudUntil > g.tick) && !/BOOTS/.test(r.card()), "mud did not wear off");
  });

  test("curios peasants: a peckish villager eats a glowcap within reach and glows a minute, warmer in the cold; a full one leaves it", function () {
    var r = road(), g = r.g, p = r.p, M = r.M;
    r.h.place(53, 79, "GLOWCAP");
    g.tick++; r.w.pStep(g, p);
    check(g.m[79 * g.gw + 53] === M.GLOWCAP && !(p.glowUntil > g.tick), "a full villager ate it");
    p.hunger = 3000; g.tick++; r.w.pStep(g, p);
    check(g.m[79 * g.gw + 53] === M.EMPTY && p.hunger <= 2851 && p.glowUntil === g.tick + 3600, "no snack: " + p.hunger);
    check(/GLOW:ate a glowcap/.test(r.card()) && r.w.curiosWarm(g, p), "no glow on the card");
    var px = drawn(r, p);
    check(px.filter(function (c) { return c.gp !== 0 && (c.gp >>> 0) !== 0xff000000; }).length >= 8, "they do not glow");
    r.h.place(53, 79, "GLOWCAP"); p.hunger = 3000; g.tick++; r.w.pStep(g, p);
    check(g.m[79 * g.gw + 53] === M.GLOWCAP, "ate a second one straight away");
  });

  test("curios peasants: wet soap underfoot trips a walker, onto their back on the soap's own terms, and they get up", function () {
    var r = road(), g = r.g, p = r.p, h = r.h;
    h.fill(60, 79, 20, 1, "SOAP"); for (var x = 60; x < 80; x += 3) h.place(x, 78, "WATER");
    var slipped = false, tales = JSON.stringify(g.tales || null);
    p.x = 58.5; p.dir = 1; p.idle = 0;
    for (var t = 0; t < 900 && !slipped; t++) { h.step(1); if (p.slip > 0) slipped = true; }
    check(slipped, "nobody slipped on the soap");
    check(r.w.P_SAY.soapslip.includes(p.say) && g.feed.some(function (f) { return /slipped on the soap/.test(f.text); }), "no word or news of it");
    check(/SOAPED:/.test(r.card()), "no SOAPED line on the card");
    check(JSON.stringify(g.tales || null) === tales && !g.slips, "the soap told the ice's tale, or counted towards its idea");
    for (t = 0; t < 600 && p.slip > 0; t++) h.step(1);
    check(!p.slip && !p.dead, "they did not get up");
  });

  test("curios peasants: fumes make a villager woozy: green about the gills, slow, stopping now and then, and it passes", function () {
    var r = road(), g = r.g, p = r.p, h = r.h;
    h.fill(50, 71, 6, 4, "FUMES");
    g.tick++; r.w.pStep(g, p);
    check(p.woozyUntil === g.tick + 600 && /WOOZY:/.test(r.card()) && r.w.curiosPace(g, p) === 0.7, "not woozy: " + r.card());
    var pal = new Uint32Array(10); for (var c = 0; c < 10; c++) pal[c] = p.pal[c];
    r.w.curiosTint(g, p, pal);
    check(pal[2] !== p.pal[2], "no green tinge");
    h.fill(45, 60, 30, 19, "EMPTY");
    var stops = 0;
    for (var t = 0; t < 400; t++) { if (r.w.curiosHold(g, p)) stops++; g.tick++; p.anim++; }
    check(stops >= 20 && stops < 300, "woozy villagers should stop now and then, not always: " + stops);
    g.tick = p.woozyUntil + 1;
    check(!r.w.curiosHold(g, p) && r.w.curiosPace(g, p) === 1, "it did not pass");
  });

  test("curios peasants: spores give the giggles: they stand and shake, then go on, and cannot catch them again at once", function () {
    var r = road(), g = r.g, p = r.p, h = r.h;
    h.fill(50, 71, 6, 4, "SPORES");
    g.tick++; r.w.pStep(g, p);
    var len = p.giggleUntil - g.tick;
    check(len >= 180 && len < 300 && /GIGGLES:/.test(r.card()) && r.w.P_SAY.giggle.includes(p.say), "no giggles: " + r.card());
    h.fill(45, 60, 30, 19, "EMPTY");
    var x0 = p.x, shook = new Set();
    for (var t = 0; t < len - 5; t++) { h.step(1); shook.add(r.w.curiosJiggle(g, p)); }
    check(Math.abs(p.x - x0) < 0.01 && shook.size === 2, "they walked on while giggling, or did not shake");
    h.fill(50, 71, 6, 4, "SPORES"); g.tick++; r.w.pStep(g, p);
    check(!(p.giggleUntil > g.tick + 100), "caught the giggles again at once");
    p.fire = 30; p.giggleUntil = g.tick + 200;
    check(!r.w.curiosHold(g, p), "the giggles held a burning villager");
  });

  test("curios peasants: a villager walks across a pool of quicksilver, and one dropped in bobs up without swimming", function () {
    var r = road(), g = r.g, p = r.p, h = r.h;
    h.fill(60, 77, 20, 3, "EMPTY"); h.fill(60, 80, 20, 1, "STONE");
    h.fill(60, 77, 1, 3, "STONE"); h.fill(79, 77, 1, 3, "STONE"); h.fill(61, 77, 18, 3, "QUICKSILVER");
    h.fill(45, 79, 15, 1, "STONE"); h.fill(80, 79, 30, 1, "STONE");   /* (a road level with the top of the pool) */
    p.x = 55.5; p.y = 78; p.dir = 1;
    var minBreath = 1e9, swam = false;
    for (var t = 0; t < 1200 && p.x < 90; t++) {
      if (!p.task || p.task.kind !== "explore") p.task = { kind: "explore", x: 95, y: 78, t: 0, high: 0 };
      h.step(1); p.hunger = 0; minBreath = Math.min(minBreath, p.breath); if (p.swimming) swam = true;
    }
    check(p.x >= 85 && !swam && minBreath === r.w.P_BREATH, "did not walk across the top: x " + p.x.toFixed(1) + " swam " + swam);
    p.x = 70.5; p.y = 76; p.task = null; p.idle = 100; g.tick++; r.w.pStep(g, p);
    check(/AFLOAT:/.test(r.card()), "no AFLOAT line on the card");
    var q = r.w.peasantSpawn(g, 70.5, 79, true);
    for (t = 0; t < 10; t++) h.step(1);
    check(Math.floor(q.y) === 76 && !q.swimming && q.breath === r.w.P_BREATH, "dropped in, they did not bob up: y " + q.y);
  });

  test("curios peasants: thrown at springmoss they bounce, lower each time, unhurt; thrown at stone they do not live", function () {
    var out = [];
    for (var moss of [true, false]) {
      var r = road(), g = r.g, p = r.p, h = r.h;
      h.fill(80, 79, 30, 1, moss ? "SPRINGMOSS" : "STONE");
      p.x = 90; p.y = 40; p.state = "fly"; p.vx = 0; p.vy = 4.5; p.flyT = 0;
      p.chuteCD = 1e6;   /* (no parachute: after the first bounce they would float down under one) */
      var ys = [];
      for (var t = 0; t < 400 && !p.dead; t++) { h.step(1); ys.push(p.y); }
      var tops = [];
      for (var i = 2; i < ys.length; i++) if (ys[i - 1] < ys[i - 2] && ys[i] > ys[i - 1]) tops.push(ys[i - 1]);
      out.push({ dead: !!p.dead, tops: tops, stun: p.stun, news: g.feed.some(function (f) { return /bounced off the springmoss/.test(f.text); }),
                 card: /BOUNCED:/.test(r.card()) });
    }
    check(!out[0].dead && out[0].stun === 0 && out[0].news && out[0].card, "springmoss did not save them: " + JSON.stringify(out[0]));
    check(out[0].tops.length >= 2 && out[0].tops.every(function (y, k) { return k === 0 || y > out[0].tops[k - 1]; }), "the bounces did not get lower: " + JSON.stringify(out[0].tops));
    check(out[1].dead, "stone was as kind as moss");
  });

  test("curios peasants: walking off a ledge onto springmoss they bounce back up, a little less each time, and walk on unstunned", function () {
    var r = road(), g = r.g, p = r.p, h = r.h;
    h.fill(80, 79, 30, 1, "SPRINGMOSS");
    p.x = 95.5; p.y = 49; p.dir = 1;   /* (stepped off something high: in the air, on their feet) */
    var ys = [];
    for (var t = 0; t < 400 && !p.dead; t++) { h.step(1); ys.push(p.y); }
    var tops = [];
    for (var i = 2; i < ys.length; i++) if (ys[i - 1] < ys[i - 2] && ys[i] > ys[i - 1]) tops.push(ys[i - 1]);
    check(!p.dead && !p.stun && tops.length >= 2, "no bounce off the moss: " + JSON.stringify(tops));
    check(tops.every(function (y, k) { return k === 0 || y > tops[k - 1]; }), "a bounce went higher than the last");
  });

  /* ---- the hints, as a player would set them up: through the picker, in under thirty seconds of game ---- */
  function player(seed) {
    var h = H.open({ seed: seed || 7, gw: 272 }), g = h.g;
    h.key("c"); g.ducks = [];
    var t0 = g.tick;
    h.spent = function () { return g.tick - t0; };
    h.brush = function (name, size) { h.select(name); g.size = size || 2; return h; };
    h.count = function (x0, y0, x1, y1, v) {
      var n = 0;
      for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) n += g.m[y * g.gw + x] === h.mat[v] ? 1 : 0;
      return n;
    };
    return h;
  }

  test("curios hint: SOAP sprinkled on a pond froths up into foam", function () {
    var h = player(), g = h.g;
    h.brush("STONE", 1).drag(20, 60, 60, 60).drag(20, 50, 20, 60).drag(60, 50, 60, 60);
    h.brush("WATER", 3); for (var k = 0; k < 6; k++) h.drag(24, 52, 56, 52, { ticks: 30 });
    h.brush("SOAP", 2).drag(26, 40, 54, 40, { ticks: 20 });
    var foam = 0; while (h.spent() < 1800 && foam < 10) { h.step(30); foam = h.count(21, 30, 59, 59, "FOAM"); }
    check(foam >= 10 && h.spent() <= 1800, "no foam in thirty seconds: " + foam);
  });

  test("curios hint: MUD dropped on a fire puts it out; a TORCH to it leaves sand and steam; across a road, muddy boots", function () {
    var h = player(), g = h.g;
    h.brush("STONE", 1).drag(20, 61, 60, 61);
    h.brush("WOOD", 2).drag(22, 59, 58, 59);
    h.brush("FIRE", 2).drag(22, 57, 58, 57, { ticks: 20 });
    h.step(30);
    h.brush("MUD", 3); for (var k = 0; k < 3; k++) h.drag(22, 50, 58, 50, { ticks: 20 });
    h.step(120);
    var flames = 0; for (var t = 0; t < 240; t++) { h.step(1); flames += h.count(20, 40, 60, 60, "FIRE"); }
    check(flames < 60, "the mud did not put the fire out: " + flames);
    h.brush("STONE", 1).drag(80, 61, 100, 61);
    h.brush("MUD", 3); for (k = 0; k < 3; k++) h.drag(86, 50, 94, 50, { ticks: 20 });
    h.brush("TORCH", 1).tap(85, 60);
    var sand = 0; while (h.spent() < 1800 && sand < 3) { h.step(30); sand = h.count(80, 40, 100, 60, "SAND"); }
    check(sand >= 3, "the torch did not dry the mud to sand: " + sand);
    var p = g.peasants.find(function (q) { return !q.dead && q.state === "walk"; });
    check(p, "nobody about to get muddy boots");
    var x = Math.floor(p.x), y = Math.floor(p.y);
    h.brush("MUD", 2).drag(x - 2, y - 2, x + 2, y - 2, { ticks: 20 });
    for (t = 0; t < 60 && !(p.mudUntil > g.tick); t++) h.step(1);
    check(p.mudUntil > g.tick, "no muddy boots");
  });

  test("curios hint: QUICKSILVER drinks GOLD, and a TORCH under the pool gives the gold back", function () {
    var h = player(), g = h.g;
    h.brush("STONE", 1).drag(30, 62, 60, 62).drag(30, 50, 30, 62).drag(60, 50, 60, 62);
    h.brush("QUICKSILVER", 3); for (var k = 0; k < 5; k++) h.drag(33, 52, 57, 52, { ticks: 30 });
    h.brush("GOLD", 1).drag(40, 56, 50, 56);
    var amal = function () { var n = 0; for (var i = 0; i < g.m.length; i++) if (g.m[i] === h.mat.QUICKSILVER && g.aux[i]) n++; return n; };
    while (h.spent() < 1200 && amal() < 5) h.step(30);
    check(amal() >= 5, "the quicksilver did not drink the gold: " + amal());
    h.brush("TORCH", 1).drag(32, 63, 58, 63);
    var gold = 0; while (h.spent() < 1800 && gold < 3) { h.step(30); gold = h.count(31, 40, 59, 61, "GOLD"); }
    check(gold >= 3 && h.spent() <= 1800, "the gold did not come back in thirty seconds: " + gold);
  });

  test("curios hint: SPRINGMOSS: throw a peasant at it, boing", function () {
    var h = player(), g = h.g;
    h.brush("STONE", 1).drag(70, 101, 110, 101);
    h.brush("SPRINGMOSS", 1).drag(70, 100, 110, 100);
    h.brush("PEASANT", 1).tap(90, 40);
    var p = g.peasants[g.peasants.length - 1];
    h.mouse(p.x, p.y - 4); h.down(0); h.flick(0, 4.5); h.up();
    var bounced = false;
    for (var t = 0; t < 400 && !p.dead; t++) { h.step(1); if (p.state === "fly" && p.vy < -1 && p.y > 60) bounced = true; }
    check(!p.dead && bounced, "the thrown peasant did not bounce off the moss");
  });

  test("curios hint: GLOWCAP glows in a cave, and creeps over damp wood", function () {
    var h = player(), g = h.g;
    h.brush("STONE", 1).drag(20, 70, 70, 70).drag(20, 55, 70, 55);
    h.brush("WOOD", 1).drag(21, 69, 69, 69);
    h.brush("MUD", 1); for (var x = 24; x < 68; x += 8) h.tap(x, 68);
    h.brush("GLOWCAP", 1).tap(45, 68);
    h.game.drawWorld(g, true);
    var lit = 0; for (x = 21; x < 70; x++) if (g.m[68 * g.gw + x] === h.mat.GLOWCAP && g.gpx[68 * g.gw + x] && (g.gpx[68 * g.gw + x] >>> 0) !== 0xff000000) lit++;
    check(lit >= 1, "the glowcap does not glow");
    var caps = 0; while (h.spent() < 1800 && caps < 4) { h.step(30); caps = h.count(21, 56, 69, 68, "GLOWCAP"); }
    check(caps >= 4, "the glowcaps did not creep: " + caps);
  });

  test("curios hint: PUFFBALL: drop SAND on it for a puff of giggle spores; a TORCH by them makes a flash", function () {
    var h = player(), g = h.g;
    h.brush("STONE", 1).drag(20, 70, 60, 70);
    h.brush("PUFFBALL", 1).tap(40, 69);
    h.brush("TORCH", 1).tap(40, 63);
    h.brush("SAND", 1).tap(40, 60);
    var spores = 0, fire = 0;
    for (var t = 0; t < 240; t++) { h.step(1); spores = Math.max(spores, h.count(30, 55, 50, 69, "SPORES")); fire = Math.max(fire, h.count(30, 50, 50, 62, "FIRE")); }
    check(spores >= 6 && fire >= 4 && h.spent() <= 1800, "no puff, or no flash: " + spores + " " + fire);
  });

  test("curios: the quick and the slow looks at footing agree over quicksilver, mushrooms, mud and soap", function () {
    var h = H.open({ seed: 7, gw: 272 }), g = h.g, w = h.game, M = w.MAT, gw = g.gw, r = 4242;
    h.key("c"); g.peasants = []; g.ducks = [];
    var mats = [M.EMPTY, M.EMPTY, M.EMPTY, M.EMPTY, M.EMPTY, M.SAND, M.STONE, M.WATER, M.QUICKSILVER, M.QUICKSILVER, M.GLOWCAP, M.PUFFBALL,
                M.MUD, M.SOAP, M.SPRINGMOSS, M.PLANT, M.WOOD, M.FOAM];
    var rnd = function (n) { r = (r * 1664525 + 1013904223) >>> 0; return r % n; };
    for (var y = 20; y < 100; y++) for (var x = 2; x < 120; x++) if (!rnd(2)) g.m[y * gw + x] = mats[rnd(mats.length)];
    w.pGrate(g, 0);
    check(!w.P_SINK && w.pNoGr(g), "(the test wants nobody sinking and no grates)");
    var oa = [], ob = [], addA = function (a, b, c, m) { oa.push(a, b, c, m); }, addB = function (a, b, c, m) { ob.push(a, b, c, m); }, n = 0;
    for (y = w.P_JUMP + 20; y < 100; y++) for (x = 2; x < 118; x++) {
      var slow = w.pFoot(g, x - 1, y) || w.pFoot(g, x, y) || w.pFoot(g, x + 1, y);
      if (w.pGround(g, x, y) !== slow) throw new Error("pGround and pFoot disagree at " + x + "," + y);
      if (w.navGroundQ(g.m, gw, y * gw + x) !== slow) throw new Error("navGroundQ and pFoot disagree at " + x + "," + y);
      oa.length = 0; ob.length = 0;
      w.navSidesQ(g, x, y, addA); w.navSides(g, x, y, addB);
      if (oa.join() !== ob.join()) throw new Error("navSidesQ and navSides disagree at " + x + "," + y);
      if (g.m[(y + 1) * gw + x] === M.QUICKSILVER) n++;
    }
    var j = 60 * gw + 60;
    g.m[j] = M.QUICKSILVER; g.m[j - gw] = M.EMPTY; check(w.pFoot(g, 60, 59), "the top of a pool does not hold them");
    g.m[j - gw] = M.QUICKSILVER; check(!w.pFoot(g, 60, 59), "the inside of a pool holds them");
    /* drops caught in a bush, even a column of them on sand, and a drop in the air, hold nobody */
    g.m[j - gw] = M.EMPTY; g.m[j - 1] = g.m[j + 1] = M.PLANT; g.m[j + gw] = M.QUICKSILVER; g.m[j + 2 * gw] = M.SAND;
    check(!w.pFoot(g, 60, 59), "drops in a bush hold them");
    g.m[j - 1] = g.m[j + 1] = M.EMPTY; g.m[j + gw] = M.EMPTY;
    check(!w.pFoot(g, 60, 59), "a drop in the air holds them");
    check(n > 200, "too few looks over quicksilver: " + n);
  });

  test("curios: a house site with glowcaps, mud and puffballs painted in its plan is cleared and finished", function () {
    var h = H.open({ seed: 3 }), g = h.g, M = h.mat, s = null;
    for (var t = 0; t < 20000 && !s; t += 30) { h.step(30); s = g.sites.find(function (q) { return !q.done && q.kind === "house" && q.plan && q.plan.length > 40; }); }
    check(s, "no house planned");
    var n = 0;
    for (var e of s.plan) if (g.m[e.i] === M.EMPTY && n < 30) { h.game.sandPlace(g, e.i, [M.GLOWCAP, M.MUD, M.PUFFBALL][n % 3]); n++; }
    check(n >= 12, "too little painted in the plan");
    for (t = 0; t < 30000 && !s.done; t += 30) h.step(30);
    check(s.done && s.plan.every(function (q) { return g.m[q.i] < M.SOAP; }), "the site did not finish, or kept curios in it");
  });

  test("curios: fumes boiled off in the open rise to the top of the sky and rain back down, every drop", function () {
    var r = both(function (h, g) {
      h.fill(30, 81, 30, 1, "STONE"); h.fill(30, 75, 1, 6, "STONE"); h.fill(59, 75, 1, 6, "STONE");
      h.fill(31, 77, 28, 4, "QUICKSILVER"); h.heat(31, 77, 28, 4, 600);
      h.step(3);
      var count = function (v) { var n = 0; for (var i = 0; i < g.m.length; i++) if (g.m[i] === h.mat[v]) n++; return n; };
      var a = { fumes: count("FUMES"), qs0: 112 };
      h.step(6000);
      a.fumesLeft = count("FUMES"); a.qs = count("QUICKSILVER");
      return a;
    });
    check(r.fumes >= 100, "the pool did not boil: " + JSON.stringify(r));
    check(r.fumesLeft === 0 && r.qs === r.qs0, "the fumes did not all come back down: " + JSON.stringify(r));
  });

  test("curios peasants: a long fall onto quicksilver is a splash, not a death", function () {
    var r = road(), g = r.g, p = r.p, h = r.h;
    h.fill(50, 30, 40, 152, "EMPTY");   /* (a shaft down through the valley floor) */
    h.fill(50, 182, 40, 2, "STONE"); h.fill(59, 175, 1, 7, "STONE"); h.fill(80, 175, 1, 7, "STONE"); h.fill(60, 178, 20, 4, "QUICKSILVER");
    p.x = 70.5; p.y = 40; p.state = "walk"; p.chuteCD = 1e6; p.ropeCD = 1e6; p.catchCD = 1e6;   /* (no rope, no parachute: the whole fall) */
    var landed = null;
    for (var t = 0; t < 120 && !p.dead; t++) { h.step(1); if (landed == null && t > 5 && !p.falling) landed = Math.floor(p.y); }
    check(!p.dead && landed === 177 && !p.stun, "the fall onto quicksilver killed or stunned them, or they sank: landed " + landed + " dead " + p.dead);
  });

  test("curios peasants: a villager in a log or a glowcap lying over a film of quicksilver walks on, not caught bobbing", function () {
    for (var soft of ["WOOD", "GLOWCAP", "PLANT"]) {
      var r = road(), g = r.g, p = r.p, h = r.h;
      h.fill(61, 80, 18, 1, "QUICKSILVER"); h.fill(66, 79, 7, 1, soft);
      p.x = 69.5; p.y = 79;
      for (var t = 0; t < 1800 && p.x < 100; t++) {
        if (!p.task || p.task.kind !== "explore") p.task = { kind: "explore", x: 110, y: 79, t: 0, high: 0 };
        h.step(1); p.hunger = 0;
      }
      check(p.x >= 100 && !p.dead, "caught over quicksilver in " + soft + ": x " + p.x.toFixed(1) + "," + p.y.toFixed(1));
    }
  });

  test("curios: acid eats mud and foam without leaving the air they were in scalding (both engines)", function () {
    var r = both(function (h, g) {
      var a = {};
      [["MUD", 140], ["FOAM", 160], ["SAND", 180]].forEach(function (v) {
        var x0 = v[1];
        h.box(x0, 30, 10, 10); h.fill(x0 + 1, 37, 8, 2, v[0]); h.fill(x0 + 1, 33, 8, 2, "ACID");
      });
      var hot = { MUD: -1e9, FOAM: -1e9, SAND: -1e9 };
      for (var t = 0; t < 600; t++) {
        h.step(1);
        [["MUD", 140], ["FOAM", 160], ["SAND", 180]].forEach(function (v) {
          for (var y = 31; y < 39; y++) for (var x = v[1] + 1; x < v[1] + 9; x++) { var i = y * g.gw + x; if (g.m[i] === 0) hot[v[0]] = Math.max(hot[v[0]], g.T[i]); }
        });
      }
      a.mud = Math.round(hot.MUD); a.foam = Math.round(hot.FOAM); a.sand = Math.round(hot.SAND);
      a.mudLeft = h.count(141, 31, 148, 38, "MUD");
      return a;
    });
    check(r.mudLeft < 16 && r.mud < 80 && r.foam < 80, "eaten mud or foam left hot air behind: " + JSON.stringify(r));
  });

  test("curios: mud dug out by a builder takes its water's heat with it", function () {
    var h = H.open({ seed: 7, gw: 272 }), g = h.g, w = h.game;
    h.key("c"); g.peasants = []; g.ducks = [];
    h.place(100, 60, "MUD"); var j = 60 * g.gw + 100;
    w.heatVacate(g, j);
    w.heatSync(g, j);
    check(g.m[j] === h.mat.EMPTY && g.T[j] < 40, "digging out mud left hot air: " + g.T[j]);
  });
  test("curios peasants: quicksilver flooding a low gallery under a shaft is waded or swum, not a trap at the shaft", function () {
    [2, 3, 6].forEach(function (depth) {
      var h = H.open({ seed: 7, gw: 272 }), g = h.g, w = h.game;
      h.key("c"); g.peasants = []; g.ducks = [];
      h.fill(40, 55, 120, 35, "STONE"); h.fill(41, 70, 118, 10, "EMPTY"); h.fill(90, 56, 3, 14, "EMPTY");
      h.fill(41, 80 - depth, 118, depth, "QUICKSILVER");
      var p = w.peasantSpawn(g, 60.5, 79, true); p.dir = 1; p.hunger = 0;
      for (var t = 0; t < 2000 && p.x < 140; t++) {
        if (!p.task || p.task.kind !== "explore") p.task = { kind: "explore", x: 150, y: 79, t: 0, high: 0 };
        h.step(1); p.hunger = 0;
      }
      check(p.x >= 140 && !p.dead, "caught in a gallery " + depth + " deep in quicksilver: x " + p.x.toFixed(1) + "," + p.y.toFixed(1));
    });
  });

  test("curios: a blast turns foam to steam and mud to sand, as it does water, and sets neither alight", function () {
    var hot = {};
    ["WATER", "MUD", "FOAM"].forEach(function (mat) {
      var h = H.open({ seed: 7, gw: 272 }), g = h.g, w = h.game;
      h.key("c"); g.peasants = []; g.ducks = [];
      h.fill(100, 40, 30, 30, "STONE"); h.fill(101, 41, 28, 28, mat);
      w.sandBoom(g, 55 * g.gw + 115);
      var maxT = 0, fire = 0;
      for (var y = 41; y < 69; y++) for (var x = 101; x < 129; x++) {
        var i = y * g.gw + x; w.heatSync(g, i);
        if (g.m[i] === h.mat.FIRE) fire++; else maxT = Math.max(maxT, g.T[i]);
      }
      hot[mat] = { T: Math.round(maxT), fire: fire };
    });
    check(hot.MUD.fire <= hot.WATER.fire && hot.FOAM.fire <= hot.WATER.fire && hot.MUD.T <= hot.WATER.T && hot.FOAM.T <= hot.WATER.T,
      "a blast in mud or foam burns hotter than in water: " + JSON.stringify(hot));
  });
  test("curios peasants: dropped from the hand deep in quicksilver, they bob out of it, not stuck flying in it", function () {
    var h = H.open({ seed: 7, gw: 272 }), g = h.g, w = h.game;
    h.key("c"); g.peasants = []; g.ducks = [];
    h.fill(45, 80, 120, 2, "STONE"); h.fill(60, 50, 1, 30, "STONE"); h.fill(100, 50, 1, 30, "STONE");
    h.fill(61, 66, 39, 14, "QUICKSILVER");
    h.step(30);
    var p = w.peasantSpawn(g, 52.5, 79, true);
    h.step(5);
    w.peasantGrab(g, p, true);
    g.mx = (80.5 - (g.camI || 0)) * h.eval("CELL") + h.eval("PANEL"); g.my = (78 - 8) * h.eval("CELL") + h.eval("PLAY_Y");
    g.cvx = 0; g.cvy = 0;
    w.peasantThrow(g, p);
    var flying = 0;
    for (var t = 0; t < 600 && !p.dead; t++) { h.step(1); if (p.state === "fly") flying++; }
    var inIt = g.m[Math.floor(p.y) * g.gw + Math.floor(p.x)] === h.mat.QUICKSILVER;
    check(!p.dead && flying < 30 && !inIt, "dropped into quicksilver: dead " + !!p.dead + ", flying " + flying + " ticks, still in it " + inIt + " at y " + p.y.toFixed(1));
  });

  test("curios peasants: a film of quicksilver breaks a long fall no better than a puddle of water", function () {
    var r = road(), p = r.p, h = r.h;
    h.fill(50, 30, 40, 152, "EMPTY");
    h.fill(50, 182, 40, 2, "STONE"); h.fill(59, 175, 1, 7, "STONE"); h.fill(80, 175, 1, 7, "STONE"); h.fill(60, 181, 20, 1, "QUICKSILVER");
    p.x = 70.5; p.y = 40; p.state = "walk"; p.chuteCD = 1e6; p.ropeCD = 1e6; p.catchCD = 1e6;   /* (no rope, no parachute: the whole fall) */
    for (var t = 0; t < 200 && !p.dead; t++) h.step(1);
    check(p.dead, "a fall onto a film of quicksilver did them no harm");
  });

};
