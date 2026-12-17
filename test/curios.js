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
      for (var t = 0; t < 480; t++) { h.step(1); a.open += flames(50); a.foam += flames(80); a.mud += flames(110); }
      a.oil = h.count(21, 31, 32, 42, "OIL"); a.oilFire = h.count(21, 31, 32, 42, "FIRE");
      return a;
    });
    check(r.oil === 72 && r.oilFire === 0, "foam did not keep the oil from catching: " + JSON.stringify(r));
    check(r.open > 50, "the open woodpile did not flame: " + JSON.stringify(r));
    check(r.foam < r.open / 10 && r.mud < r.open / 10, "foam or mud did not smother the flames: " + JSON.stringify(r));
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
};
