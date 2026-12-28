/* The tide pool, including the three blueprints in the README. Play every
   experiment with both sand steps, checking the whole world and the dice. */
"use strict";
var H = require("../harness");
var stateHash = require("../harness/snapshot").stateHash;
var fs = require("fs"), path = require("path");

module.exports = function (test, check) {
  function pool(wasm) {
    var h = H.open({ seed: 7, gw: 272 }), g = h.g;
    h.eval("SIM_WASM = " + wasm);
    h.key("c"); g.peasants = []; g.ducks = [];
    h.i = (x, y) => y * g.gw + x;
    h.count = v => g.m.reduce((n, m) => n + (m === v), 0);
    h.at = (x, y) => g.m[h.i(x, y)];
    h.read = (x, y) => h.game.cellReadout(g, h.i(x, y));
    h.plan = function (name, x, y) {
      var file = path.join(__dirname, "../docs/tide-pool", name + ".blueprint.json");
      var b = h.game.blueprintImport(fs.readFileSync(file, "utf8"));
      check(!h.game.blueprintStamp(g, h.game.blueprintInk(b), { x, y }, true), "stamp rejected for " + name);
    };
    return h;
  }
  function experiment(name, scene) {
    test("tidepool: " + name + " (wasm)", function () {
      var [a, b] = [false, true].map(wasm => {
        var h = pool(wasm);
        scene(h, h.g, h.mat, h.game);
        check(h.eval("simWho(g)") === (wasm ? "wasm" : "js"), "unexpected engine");
        return { hash: stateHash(h.g).hash, rng: h.rng() };
      });
      check(a.hash === b.hash && a.rng === b.rng, "the two engines disagree on " + name);
    });
  }

  experiment("coral grows twice-forked arms in brine, stops at twelve and does not regrow cut stems", (h, g, M) => {
    h.fill(19, 29, 43, 22, "GLASS");
    h.fill(20, 30, 20, 20, "SALTWATER"); h.fill(41, 30, 20, 20, "WATER");
    for (var x of [30, 51, 72]) h.place(x, 49, "CORAL");
    check(g.m.every((v, i) => v !== M.CORAL || (g.sh[i] & 4)), "a newly painted tip looked spent");
    h.step(29);
    check(h.count(M.CORAL) === 3, "a tip grew too soon");
    h.step(61);
    check(h.at(29, 46) === M.CORAL && h.at(31, 46) === M.CORAL && /growing/.test(h.read(30, 46)), "no fork");
    check(/stem/.test(h.read(30, 49)) && !(g.sh[h.i(30, 49)] & 4) && (g.sh[h.i(30, 46)] & 7) === 7,
          "tips are not distinct from stems");
    h.step(300);
    var size = h.count(M.CORAL);
    check(h.at(29, 42) === M.CORAL && h.at(31, 42) === M.CORAL, "second fork missing");
    check(/fully grown/.test(h.read(30, 37)) && h.at(30, 36) === M.SALTWATER, "height limit");
    check(h.at(51, 48) === M.WATER && h.at(72, 48) === M.EMPTY, "grew in fresh water or air");
    h.place(30, 37, "SALTWATER"); h.step(180);
    check(h.count(M.CORAL) === size - 1 && h.count(M.SALTWATER) === 400 - (size - 3), "grew back or lost brine");
    check(h.game.sandFling(g, h.i(30, 49), 0.5, -1) && g.pm[g.np - 1] === M.RUBBLE, "loose stem became a new tip");
  });

  experiment("coral respects elbows, occupied cells, phase changes and both map edges", (h, g, M, w) => {
    h.step(30);
    for (var x of [0, g.gw - 1]) {
      h.place(x, 1, "CORAL"); h.place(x, 0, "SALTWATER");
      g.aux[h.i(x, 1)] = 2;
      w.tideCoral(g, h.i(x, 1));
      check(h.at(x, 0) === M.CORAL, "edge tip failed");
    }
    h.place(0, 9, "CORAL"); h.place(0, 8, "SALTWATER"); h.place(g.gw - 1, 7, "SALTWATER");
    h.place(1, 8, "GLASS"); h.place(1, 7, "SALTWATER");
    g.aux[h.i(0, 9)] = 2; w.tideCoral(g, h.i(0, 9));
    check(h.at(g.gw - 1, 7) === M.SALTWATER && h.at(1, 7) === M.SALTWATER, "wrapped or reached around a corner");
    var tip = h.i(20, 7), j = tip - g.gw;
    h.place(20, 7, "CORAL"); h.place(20, 6, "SALTWATER");
    g.peasants = [{ x: 20, y: 10 }]; w.tideCoral(g, tip); g.peasants = [];
    g.ducks = [{ x: 20, y: 8 }]; w.tideCoral(g, tip); g.ducks = [];
    g.lat[j] = -20; w.tideCoral(g, tip); g.lat[j] = 0;
    g.T[j] = 104; w.tideCoral(g, tip);
    check(g.m[j] === M.SALTWATER, "grew in a body or a changing drop");
    g.T[j] = 26; w.tideCoral(g, tip);
    check(g.m[j] === M.CORAL && g.T[j] === 26 && w.heatQ(g, j) < 100, "did not use just the liquid drop");
  });

  experiment("oysters need eight wet beats on real sand, flash once and recover", (h, g, M) => {
    h.fill(18, 30, 18, 9, "GLASS");
    for (var x of [20, 25, 30]) {
      h.place(x, 37, "OYSTER");
      h.fill(x, 34, 1, 3, "SAND");
    }
    h.place(25, 33, "SAND"); h.place(25, 32, "WATER"); h.place(30, 33, "SALTWATER");
    h.step(105);
    var i = h.i(30, 37);
    check(!h.count(M.PEARL) && /7\/8/.test(h.read(30, 37)) && !g.aux[h.i(25, 37)], "timing or sand depth");
    h.place(30, 33, "EMPTY"); h.step(15);
    check(!g.aux[i], "dry interval kept its charge");
    h.place(30, 33, "WATER"); h.step(120);
    check(h.count(M.PEARL) === 1 && h.count(M.SAND) === 9 && h.at(30, 36) === M.PEARL, "wrong yield");
    check(/pearl!/.test(h.read(30, 37)) && (g.sh[i] & 7) === 7, "missing flash");
    h.place(30, 36, "EMPTY"); h.step(15);
    check(/resting/.test(h.read(30, 37)), "no rest");
    h.step(165);
    check(h.at(30, 36) === M.PEARL && h.count(M.SAND) === 8, "no second harvest or dry shell harvested");
  });

  experiment("a pearl sinks, takes a drop of ink, carries its colour and washes white", (h, g, M, w) => {
    h.fill(20, 20, 3, 25, "STONE"); h.fill(21, 21, 1, 23, "WATER"); h.place(21, 21, "PEARL");
    h.step(60);
    var i = h.i(21, 43);
    check(g.m[i] === M.PEARL && !(g.sh[i] & 7), "new grain did not sink white");
    h.place(21, 42, "INK");
    g.aux[i - g.gw] = 6 | (5 << 3);
    h.step(15);
    check(/purple/.test(h.read(21, 43)) && h.at(21, 42) === M.WATER && h.count(M.INK) === 0, "purple ink not used");
    h.fill(20, 44, 3, 6, "STONE"); h.fill(21, 44, 1, 5, "EMPTY"); h.step(30);
    check(/purple/.test(h.read(21, 48)), "dye did not move with the grain");
    /* Soap floats in the filled tube. Drain it first so they stay in contact. */
    h.fill(21, 21, 1, 27, "EMPTY"); h.place(21, 47, "SOAP"); h.step(15);
    check(/white/.test(h.read(21, 48)), "soap failed to wash");
    var p = h.i(21, 48);
    for (var col = 1; col <= 6; col++) {
      h.place(21, 47, "INK"); g.aux[p - g.gw] = col | 8;
      w.tidePearl(g, p, 21, 48);
      check((g.sh[p] & 7) === col && h.at(21, 47) === M.WATER, "wrong dye " + col);
      h.place(21, 47, "FOAM"); w.tidePearl(g, p, 21, 48);
      check(!(g.sh[p] & 7), "foam failed to wash");
    }
  });

  experiment("sea glass sends colour one cell per beat in every direction and goes dark even in a loop", (h, g, M, w) => {
    var mid = h.i(70, 60);
    h.fill(36, 60, 69, 1, "SEAGLASS"); h.fill(70, 60, 1, 35, "SEAGLASS");
    h.place(70, 59, "PEARL"); g.sh[mid - g.gw] |= 5;
    h.fill(55, 60, 1, 16, "SEAGLASS"); h.fill(55, 75, 16, 1, "SEAGLASS");
    h.fill(105, 61, 8, 1, "SEAGLASS");  /* a diagonal cannot carry the light */
    h.step(15);
    check(/lit green/.test(h.read(70, 60)) && !g.aux[mid - 1] && !g.aux[mid + 1], "the first pulse jumped");
    h.place(70, 59, "EMPTY");
    for (var n = 1; n <= 31; n++) {
      h.step(15);
      for (var d of [-1, 1, g.gw]) {
        var i = mid + n * d;
        check(g.aux[i] === 32 - n && (g.sh[i] & 7) === 5 && !g.aux[i + d], "wrong wave at " + n + " in " + d);
      }
      if (n === 3) check(/resting/.test(h.read(70, 60)), "no resting period");
    }
    h.step(210);
    check(g.m.every((v, i) => v !== M.SEAGLASS || !g.aux[i]), "the loop kept itself alive");
  });

  experiment("two colours arriving together use the same neighbour order in both engines", (h, g, M, w) => {
    h.fill(115, 59, 13, 3, "STONE");
    h.fill(117, 60, 9, 1, "SEAGLASS");
    h.place(116, 60, "PEARL"); g.sh[h.i(116, 60)] |= 2;
    h.place(126, 60, "PEARL"); g.sh[h.i(126, 60)] |= 6;
    h.step(75);
    check(/lit yellow/.test(h.read(120, 60)) && /lit purple/.test(h.read(122, 60)), "missing front");
    check(/lit yellow/.test(h.read(121, 60)) && g.aux[h.i(121, 60)] === 28, "left front should win the tie");
    h.place(116, 60, "EMPTY"); h.place(126, 60, "EMPTY"); h.step(180);
    check(g.m.every((v, i) => v !== M.SEAGLASS || !g.aux[i]), "the collision restarted a wave");
  });

  experiment("ink lights a strand directly, a cut stops it and a standing source repeats", (h, g, M, w) => {
    h.fill(42, 60, 13, 1, "SEAGLASS"); h.place(45, 60, "EMPTY");
    h.place(45, 61, "SEAGLASS"); h.place(44, 59, "STONE"); h.place(42, 59, "STONE");
    h.place(43, 59, "INK");
    h.step(15);
    check(/lit red/.test(h.read(43, 60)) && h.at(43, 59) === M.INK, "ink was used up or ignored");
    h.place(43, 59, "PEARL"); h.step(75);
    check(!g.aux[h.i(45, 61)] && !g.aux[h.i(46, 60)], "light crossed a cut diagonally");
    h.step(105);
    check(/lit white/.test(h.read(43, 60)), "a standing pearl did not start a new wave");
    h.place(45, 60, "SEAGLASS"); h.step(45);
    check(/lit white/.test(h.read(46, 60)), "a repaired strand did not light");
  });

  experiment("a sponge stores one drop, refuses brine and squeezes through a thick pad only with a clear outlet", (h, g, M, w) => {
    h.fill(17, 26, 7, 4, "GLASS"); h.fill(17, 30, 7, 16, "SPONGE");
    h.fill(20, 27, 1, 3, "WATER"); h.place(18, 29, "SALTWATER");
    h.place(20, 46, "GLASS");
    var imports = w.showerAllowance(g);
    h.step(30);
    check(h.count(M.WETSPONGE) === 1 && h.count(M.WATER) === 2 && h.at(18, 29) === M.SALTWATER, "wrong intake");
    check(imports > 0 && w.showerAllowance(g) === imports, "stored water made room for extra rain");
    check(/blocked/.test(h.read(20, 30)), "blocked outlet not reported");
    h.place(20, 27, "SAND"); h.step(30);
    check(h.count(M.WETSPONGE) === 1 && h.at(20, 46) === M.GLASS, "squeezed into a wall");
    h.place(20, 46, "EMPTY"); h.step(15);
    check(h.at(20, 46) === M.WATER && /squeezed/.test(h.read(20, 30)), "no drop under the load");
    check(w.showerAllowance(g) === imports, "the same drop counted twice after release");
    h.step(45);
    check(!h.count(M.WETSPONGE) && h.count(M.WATER) === 3, "refilled under load or lost water");
    h.place(20, 29, "EMPTY"); h.step(45);
    check(h.at(20, 30) === M.WETSPONGE, "did not refill");
  });

  experiment("sponge uptake and hot release conserve heat and shade, even with cold air below", (h, g, M, w) => {
    h.step(1);
    var i = h.i(20, 44), j = i + 1, out = i + g.gw;
    h.place(20, 44, "SPONGE"); h.place(21, 44, "WATER"); h.place(20, 45, "WATER");
    g.T[i] = 2; g.T[j] = 37; g.lat[j] = -60;
    w.tideSponge(g, i, 20, 44);
    check(g.m[i] === M.SPONGE, "took a freezing drop or drank from below");
    g.lat[j] = 0;
    var shade = g.sh[j], q = w.heatQ(g, i) + w.heatQ(g, j);
    w.tideSponge(g, i, 20, 44);
    check(g.m[i] === M.WETSPONGE && g.m[j] === M.EMPTY && g.sh[i] === shade, "lost the drop's shade");
    check(Math.abs(w.heatQ(g, i) + w.heatQ(g, j) - q) < 0.001 && g.T[i] === g.T[j], "heat created in capture");
    h.place(20, 45, "EMPTY"); g.T[out] = -10; g.T[i] = 49;
    w.tideSponge(g, i, 20, 44);
    check(g.m[i] === M.WETSPONGE, "squeezed too cold");
    g.T[i] = 50; q = w.heatQ(g, i) + w.heatQ(g, out);
    w.tideSponge(g, i, 20, 44);
    check(g.m[out] === M.WATER && g.sh[out] === shade && g.m[i] === M.SPONGE, "wrong release");
    check(Math.abs(w.heatQ(g, i) + w.heatQ(g, out) - q) < 0.001 && g.T[i] === g.T[out], "heat created in release");
    h.fill(30, 30, 1, 17, "SPONGE");
    check(w.tideOutlet(g, h.i(30, 30)) < 0 && w.tideOutlet(g, h.i(30, g.gh - 1)) < 0, "outlet out of range");
  });

  experiment("kelp can relay a drop across a one-cell gap but stops at a wider gap, a lid, brine or a seventeenth cell", (h, g, M) => {
    for (var x of [21, 31, 41, 51, 61, 71]) {
      h.fill(x - 1, 39, 3, 19, "GLASS");
      h.fill(x, 40, 1, 16, "KELP"); h.place(x, 39, "EMPTY"); h.place(x, 56, "WATER");
    }
    h.place(31, 48, "EMPTY"); h.place(41, 39, "STONE");
    h.place(51, 56, "SALTWATER"); h.place(61, 39, "KELP");
    h.fill(71, 48, 1, 2, "EMPTY");
    var relayShade = g.sh[h.i(31, 56)];
    h.step(45);
    var src = h.i(21, 56), dest = h.i(21, 39), shade = g.sh[src];
    check(/3\/4/.test(h.read(21, 40)) && (g.sh[h.i(21, 46)] & 4), "missing upward pulse");
    check(/blocked/.test(h.read(41, 40)) && /too tall/.test(h.read(61, 39)), "no hint for a stalled wick");
    h.step(15);
    check(h.at(21, 56) === M.EMPTY && g.m[dest] === M.WATER && g.sh[dest] === shade, "the wrong drop arrived");
    /* Each lower stem leaves its drop in the gap. Only one touches the upper stem. */
    check(h.count(M.WATER) === 5 && h.at(31, 48) === M.WATER && h.at(71, 49) === M.WATER && h.at(41, 56) === M.WATER &&
          h.at(51, 56) === M.SALTWATER && h.at(61, 56) === M.WATER, "crossed a barrier or took brine");
    h.step(60);
    check(h.at(31, 39) === M.WATER && g.sh[h.i(31, 39)] === relayShade && h.at(31, 48) === M.EMPTY, "lost the relayed drop");
    check(h.count(M.WATER) === 5 && h.at(71, 49) === M.WATER && !g.aux[h.i(21, 40)], "pumped an empty base");
  });

  experiment("a blowhole flashes, lofts honey, turns fizz back to water and cannot jet through a roof", (h, g, M) => {
    h.fill(20, 34, 3, 37, "STONE"); h.fill(21, 35, 1, 34, "EMPTY");
    h.place(21, 70, "BLOWHOLE"); h.place(21, 69, "WATER");
    h.fill(30, 34, 3, 37, "STONE"); h.fill(31, 35, 1, 34, "EMPTY");
    h.place(31, 70, "BLOWHOLE"); h.place(31, 69, "WATER");
    h.fill(40, 68, 6, 3, "STONE"); h.place(41, 70, "BLOWHOLE"); h.place(41, 69, "WATER");
    h.place(44, 70, "BLOWHOLE"); h.place(44, 69, "SALTWATER");
    h.step(59);
    check(!h.count(M.FIZZ) && /3\/4/.test(h.read(21, 70)), "fired early or did not charge");
    h.step(1);
    check(h.at(21, 69) === M.FIZZ && /ripple/.test(h.read(21, 69)) && /spray/.test(h.read(21, 70)), "unprimed jet");
    h.place(31, 68, "HONEY"); h.step(34);
    check(h.at(21, 38) === M.FIZZ && h.at(41, 69) === M.FIZZ && h.at(44, 69) === M.SALTWATER, "wrong rise or crossed roof");
    check(g.m.indexOf(M.HONEY) < h.i(0, 42), "no honey in the air");
    h.step(15);
    check(!h.count(M.FIZZ) && h.count(M.WATER) === 3 && h.count(M.HONEY) === 1, "the fountain made or lost drops");
  });

  experiment("a cloud counts a blowhole's spray as water but leaves painted fizz alone", (h, g, M, w) => {
    g.seasonStart = g.tick - 1140; /* the first cloud arrives with the burst */
    h.fill(0, 49, g.gw, 5, "GLASS");
    h.fill(0, 50, g.gw, 1, "WATER"); h.fill(0, 52, g.gw, 1, "WATER");
    h.fill(0, 51, g.gw, 1, "BLOWHOLE");
    h.step(60);
    check(h.count(M.FIZZ) === g.gw && g.shower.imports === 0, "spray made room for extra rain");
    w.drawWorld(g, true);
    check(g.gpx[h.i(0, 50)] === 0xffffffff, "the first ripple did not flash");
    h.place(0, 52, "FIZZ"); w.sandPrimeFizz(g, h.i(0, 52));
    h.step(10);
    check(w.showerAllowance(g) === 1 && /rising/.test(h.read(0, 50)), "charged painted fizz counted as rainwater");
    w.drawWorld(g, true);
    check(!g.gpx[h.i(0, 50)], "the spray kept flashing after the ripple ended");
    var other = pool(h.eval("!SIM_WASM"));
    other.load(JSON.stringify(h.saveDoc()));
    check(other.game.showerAllowance(other.g) === 1, "loading a burst lost the source of the drops");
    h.step(28);
    check(w.showerAllowance(g) === 1 && /hanging/.test(h.read(0, 50)), "lost the spray before it fell");
    h.step(8);
    check(!h.count(M.FIZZ) && h.count(M.WATER) === 2 * g.gw && !w.showerAllowance(g), "fizz did not settle into water");
  });

  experiment("Pearl Mill makes pearls, lights the dispenser and kneads dough only across an intact strand", (h, g, M, w) => {
    h.plan("pearl-mill", 85, 75); h.plan("pearl-mill", 155, 75);
    h.place(155, 71, "EMPTY");  /* break the second strand */
    h.step(105);
    check(h.count(M.WETSPONGE) === 8 && h.count(M.SAND) === 8 && !h.count(M.PEARL), "bad start");
    h.step(15);
    check(h.count(M.PEARL) === 8 && !h.count(M.SAND) && !h.count(M.DOUGH), "wrong pearl yield");
    h.step(90);
    check(w.tideLit(g.aux[h.i(84, 71)]) && !h.count(M.DOUGH), "the pearl did not light its strand");
    h.step(120);
    check(h.count(M.WETSPONGE) < 8, "no water released");
    h.step(390);
    check(h.count(M.DOUGH) > 0 && g.m.every((v, i) => v !== M.DOUGH || i % g.gw < 120), "dough despite cut, or none at all");
    for (var x = 161; x <= 167; x += 2) check(h.at(x, 71) === M.WETSPONGE, "disconnected dispenser lost a drop");
  });

  experiment("warm pumice and oil keep their heat when they turn to rubble and tar", (h, g, M, w) => {
    h.step(1);
    h.place(20, 25, "PUMICE"); h.place(21, 25, "OIL");
    var i = h.i(20, 25), j = i + 1;
    g.T[i] = 60; g.T[j] = 70;
    var q = w.heatQ(g, i) + w.heatQ(g, j);
    w.meadowStep(g); w.tidePoolStep(g);
    check(g.m[i] === M.RUBBLE && g.m[j] === M.TAR && g.T[j] > 70, "expected warmer tar after the change in heat capacity");
    check(Math.abs(w.heatQ(g, i) + w.heatQ(g, j) - q) < 0.001, "heat changed during the oil reaction");
  });

  experiment("Pumice Roadworks floats, trades one drop of oil for tar and paves the hot bed", (h, g, M) => {
    h.plan("pumice-roadworks", 85, 75); h.step(90);
    var grains = h.count(M.PUMICE);
    check(grains === 7 && !h.count(M.TAR) && !h.count(M.RUBBLE), "changed without oil");
    check(g.m.every((v, i) => v !== M.PUMICE || g.m[i + g.gw] === M.WATER), "sank in fresh water");
    h.fill(75, 67, 20, 1, "OIL"); h.step(150);
    check(!h.count(M.PUMICE) && h.count(M.RUBBLE) === grains && h.count(M.TAR) === grains && h.count(M.OIL) === 20 - grains,
          "expected one drop per grain");
    check(!h.count(M.ROAD) && g.m.every((v, i) => v !== M.RUBBLE || g.m[i + g.gw] === M.SAND), "floated or paved before heating");
    var sand = h.count(M.SAND);
    g.size = 15; h.select("HEAT"); h.mouse(85, 79); h.down(0); h.step(9); h.up(); h.step(120);
    var made = grains - h.count(M.TAR);
    check(made > 0 && h.count(M.ROAD) === 2 * made && h.count(M.SAND) === sand - made, "warm tar and sand did not set");
  });

  experiment("the three plans keep working without the meadow scan", (h, g, M) => {
    h.eval("MEADOWS = false");
    h.plan("pearl-mill", 68, 75); h.plan("fountain-garden", 105, 75); h.plan("pumice-roadworks", 142, 75);
    h.step(120);
    check(h.count(M.PEARL) === 4 && h.count(M.WETSPONGE) === 4 && h.count(M.CORAL) > 10, "missed a bed or pad");
    h.fill(132, 67, 20, 1, "OIL"); h.step(450);
    check(h.count(M.DOUGH) > 0 && h.count(M.TAR) === 7 && !h.count(M.PUMICE), "missed a pulse or raft");
  });

  experiment("wet sponge, charging wick, dye, shell and moving light survive a save and switch of engines", (h, g, M, w) => {
    h.plan("pearl-mill", 85, 75); h.plan("fountain-garden", 125, 75);
    h.fill(158, 60, 16, 1, "SEAGLASS"); h.place(159, 59, "PEARL");
    h.fill(158, 58, 1, 2, "STONE"); h.fill(160, 58, 1, 2, "STONE"); h.place(159, 58, "INK");
    h.select("SEA GLASS"); h.step(150);
    /* One more shell has just begun. */
    h.fill(190, 60, 3, 5, "STONE"); h.place(191, 63, "OYSTER"); h.place(191, 62, "SAND"); h.place(191, 61, "WATER");
    h.step(15);
    check(h.count(M.WETSPONGE) > 0 && /1\/8/.test(h.read(191, 63)) && /red/.test(h.read(159, 59)), "save setup");
    check(g.m.some((v, i) => v === M.SEAGLASS && w.tideLit(g.aux[i])) && g.m.some((v, i) => v === M.KELP && g.aux[i]), "no pulse in flight");
    var other = pool(h.eval("!SIM_WASM"));
    other.load(JSON.stringify(h.saveDoc()));
    check(other.pick[other.g.sel].name === "SEA GLASS", "wrong restored brush");
    /* A load releases the pointer. Everything else, down to the float bits, should match. */
    var opts = { skip: new Set(["svx", "curArm", "eaten"]) };
    for (var n of [0, 15, 135, 360]) {
      if (n) { h.step(n); other.step(n); }
      check(stateHash(g, opts).hash === stateHash(other.g, opts).hash && h.rng() === other.rng(), "save diverged at " + g.tick);
    }
    check(h.count(M.DOUGH) && h.count(M.CORAL) > 50 && h.count(M.PEARL) === 6, "unfinished after reload");
  });

  experiment("a passing wave and a changing vent leave partial melting and the heat of the melt alone", (h, g, M, w) => {
    h.fill(15, 30, 6, 3, "INERT"); h.place(16, 31, "PEARL"); h.fill(17, 31, 3, 1, "SEAGLASS");
    h.step(15); h.place(16, 31, "INERT");
    h.fill(28, 30, 3, 3, "INERT"); h.place(29, 31, "BLOWHOLE");
    var glass = h.i(18, 31), vent = h.i(29, 31);
    g.T[glass - 1] = g.T[glass + 1] = w.HEAT_HI[M.SEAGLASS];
    var cells = [glass, vent].map(i => {
      var v = g.m[i], high = w.HEAT_HI[v];
      g.sh[i] = 63; g.T[i] = high;
      var needed = w.heatLat(g, i, w.HEAT_HI_L[v]);
      g.lat[i] = 0.99 * needed;
      return { i, v, high, needed };
    });
    h.step(15);
    check(w.tideLit(g.aux[glass]) && !(g.sh[glass] & 7) && (g.sh[vent] & 7) < 4, "no animation");
    h.place(17, 31, "INERT"); h.place(19, 31, "INERT");
    for (var { i, v, high, needed } of cells) {
      check(w.heatLat(g, i, w.HEAT_HI_L[v]) === needed, "the animation changed the threshold");
      g.T[i] = high + 0.005 * needed / w.HEAT_C[v];
      w.heatStep(g);
      check(g.m[i] === v && g.lat[i] > 0.99 * needed, "the animation melted the lid early");
      g.T[i] = high + 0.01 * needed / w.HEAT_C[v];
      var before = w.heatQ(g, i);
      w.heatStep(g);
      check(g.m[i] === M.LAVA && w.heatLat(g, i, w.HEAT_HI_L[v]) === needed, "the melt lost its original shade");
      check(Math.abs(w.heatQ(g, i) - before) < 0.01, "the melt changed the total heat");
    }
  });

  experiment("melting, burning, bleaching and clearing wet material all keep the right heat books", (h, g, M, w) => {
    var changes = [
      ["CORAL", M.STONE], ["OYSTER", M.STONE], ["PEARL", M.GLASS], ["SEAGLASS", M.LAVA],
      ["SPONGE", M.FIRE], ["KELP", M.FIRE], ["BLOWHOLE", M.LAVA], ["PUMICE", M.LAVA]
    ];
    changes.forEach(([name], k) => {
      var x = 20 + k * 5, j = h.i(x, 30);
      h.fill(x - 1, 29, 3, 3, "INERT"); h.place(x, 30, name);
      g.T[j] = w.HEAT_HI[M[name]] + 30;
      g.lat[j] = w.heatLat(g, j, w.HEAT_HI_L[M[name]]);
    });
    h.place(100, 30, "WETSPONGE"); h.place(120, 30, "WETSPONGE");
    w.heatVacate(g, h.i(100, 30)); w.heatStep(g);
    changes.forEach(([name, v], k) => check(h.at(20 + k * 5, 30) === v, "wrong transition for " + name));
    check(g.aux[h.i(35, 30)] === M.GLASS && !g.aux[h.i(50, 30)], "wrong molten material");
    for (var [x, solid] of [[35, M.GLASS], [50, M.STONE], [55, M.STONE]]) {
      var j = h.i(x, 30);
      g.T[j] = w.LAVA_LO[solid];
      g.lat[j] = -w.heatLat(g, j, w.HEAT_HI_L[solid]) / 2;
      check(/setting 50%/.test(h.read(x, 30)), "wrong cooling progress for " + h.read(x, 30));
    }
    check(h.at(100, 30) === M.EMPTY && g.T[h.i(100, 30)] < 30, "wet pad left a burn");
    w.sandBoom(g, h.i(119, 30), 3, 1);
    check(h.at(120, 30) === M.STEAM, "blast left the stored water in the books");
  });

  test("tidepool: villagers keep fires clear of kelp and dry sponge, and the cursor agrees", function () {
    var h = pool(false), g = h.g, w = h.game, p = { x: 35, y: 70 };
    h.place(40, 70, "WOOD");
    for (var v of ["KELP", "SPONGE", "WETSPONGE"]) {
      h.fill(41, 70, w.P_LIGHT_MAX, 1, v);
      h.fill(130, 71, 21, 1, v);
      var burns = v !== "WETSPONGE";
      check(!!w.pSafeToLight(g, p, 40, 70) === !burns, "wrong fire clearance beside " + v);
      check(w.pCampGround(g, { x: 135, y: 70 }, 140, 70, false, true) === !burns, "wrong camp clearance on " + v);
      check(!!w.curBurnable(g, { plan: [{ i: h.i(41, 70) }] }).length === burns, "wrong burn option on " + v);
    }
  });

  experiment("a steam burst sends the drops in a wet lid flying with the sponge", (h, g, M, w) => {
    h.fill(19, 30, 9, 7, "INERT"); h.fill(20, 31, 7, 5, "STEAM"); h.fill(20, 30, 7, 1, "WETSPONGE");
    for (var y = 31; y < 36; y++) for (var x = 20; x < 27; x++) g.T[h.i(x, y)] = 550;
    var lid = h.i(20, 30), shades = Array.from(g.sh.slice(lid, lid + 7)), left = [];
    for (var t = 0; t < 30 && !g.booms?.some(b => b.steam); t++) h.step(1);
    for (var k = 0; k < g.np; k++) if (g.pk[k] === w.PK_DEBRIS && g.pm[k] === M.WETSPONGE) {
      check(g.pt[k] >= w.heatH0(M.WETSPONGE, 0, g.ps[k]), "a flying pad lost the drop's melting heat");
      left.push(g.ps[k]);
    }
    check(left.length && g.booms.some(b => b.steam), "the lid did not burst");
    for (var i = lid; i < lid + 7; i++) if (g.m[i] === M.WETSPONGE) left.push(g.sh[i]);
    check(left.sort().join() === shades.sort().join(), "the burst lost or duplicated a drop");
  });

  experiment("the hand carries the glow and a real drop, and debris carries a pearl's dye", (h, g, M, w) => {
    h.fill(35, 51, 15, 2, "STONE");
    h.place(39, 50, "PEARL"); h.place(40, 50, "SEAGLASS"); h.place(41, 50, "WETSPONGE");
    var left = h.i(39, 50), sh = g.sh[left + 2];
    g.sh[left] |= 3;
    h.step(15);
    g.cx = 40; g.cy = 50; g.size = 1;
    w.handLift(g);
    check(g.hand.held && !h.count(M.WETSPONGE), "could not lift the pad");
    g.gpx.fill(0); w.handDraw(g, 0, g.gw);
    check(g.gpx[left + 1] && g.gpx[left + 1] === g.px[left + 1], "held glass went dark");
    w.handLetGo(g, [0, 0]); h.step(4);
    check(h.at(41, 50) === M.WETSPONGE && g.sh[left + 2] === sh, "drop lost in the hand");
    check(w.sandFling(g, left, -0.1, -0.4) && (g.ps[g.np - 1] & 7) === 3, "lost the dye in flight");
  });

  experiment("cloners copy loose grains, with white pearls, and cannot copy a dispenser", (h, g, M, w) => {
    [M.PEARL, M.PUMICE, M.WETSPONGE, M.BLOWHOLE].forEach((v, n) => {
      var x = 20 + 20 * n;
      h.fill(x - 2, 60, 5, 1, "GLASS"); h.place(x, 60, "CLONER"); h.place(x, 59, v);
    });
    var cloner = h.i(20, 60);
    g.sh[cloner] = 44;   /* orange if mistaken for dye */
    g.sh[h.i(20, 59)] |= 6; h.step(90);
    check(h.count(M.PEARL) > 1 && h.count(M.PUMICE) > 1, "missing loose grains");
    check(g.m.every((v, i) => v !== M.PEARL || i === h.i(20, 59) || !(g.sh[i] & 7)), "the cloner made free dye");
    check(!g.aux[h.i(60, 60)] && !g.aux[h.i(80, 60)], "the cloner learned a machine");
    g.t = 0.125; w.drawWorld(g, true);   /* checkerboard showing the output */
    check(g.px[cloner] === w.SAND_PAL[M.PEARL][g.sh[cloner] & ~7], "the cloner promised a coloured pearl");
  });

  test("tidepool: both pictures agree on the glint, travelling colour, fading light and rest (wasm)", function () {
    var h = pool(false), g = h.g, w = h.game, M = h.mat;
    h.fill(20, 50, 64, 1, "SEAGLASS"); h.fill(20, 49, 64, 1, "PEARL");
    var row = h.i(20, 50);
    for (var k = 0; k < 64; k++) {
      var j = row + k;
      g.aux[j] = [32, 1, 42, 41, 40, 0][k % 6];
      g.sh[j] = g.sh[j - g.gw] = (k % 7) + 32;
    }
    for (var t of [0, 0.125, 3.25]) {
      g.t = t; h.eval("SIM_WASM = false"); w.drawWorld(g, true);
      var px = g.px.slice(), glow = g.gpx.slice();
      for (var k = 0; k < 64; k++) check(!!glow[row + k] === (k % 6 < 4), "wrong glow interval");
      h.eval("SIM_WASM = true");
      check(w.simDraw(g, 20, 84, t, t * 8) >= 0, "could not draw the band in wasm");
      for (var y of [49, 50]) for (var x = 20; x < 84; x++) {
        var i = h.i(x, y);
        check(px[i] === g.px[i] && glow[i] === g.gpx[i], "different light at " + x + "," + y);
      }
    }
  });

  test("tidepool: all eight paint, have recipes, replay by name and can be picked up again", function () {
    var h = H.open({ seed: 5, gw: 272 }), w = h.game, g = h.g;
    var names = ["CORAL", "OYSTER", "PEARL", "SEA GLASS", "SPONGE", "KELP", "BLOWHOLE", "PUMICE"];
    var triggers = ["SALT WATER", "SAND", "INK", "PEARL", "WATER", "WATER", "WATER", "OIL"];
    h.key("c"); h.key(" ");
    for (var k = 0; k < 4; k++) h.wheel(1);
    check(g.size === 1, "expected the smallest brush");
    names.forEach((name, k) => {
      h.select(name); var p = h.pick[g.sel];
      check(w.BRUSH_ICONS.has[p.m] && p.desc.includes(triggers[k]) && w.BP_PALETTE.includes(p.m), "no recipe or icon for " + name);
      h.drag(20 + k * 28, 55, 28 + k * 28, 55, { ticks: 10 });
      var i = g.m.indexOf(p.m);
      check(i >= 0 && w.cellReadout(g, i).includes(name), "no readout for " + name);
    });
    var replay = H.open({ seed: 5, gw: 272 });
    check(replay.replay(h.scenario()).matches && replay.pick[replay.g.sel].name === "PUMICE", "brush recording diverged");
    h.place(20, 70, "WETSPONGE");
    for (var v of [...w.TIDE_POOL, w.MAT.WETSPONGE]) {
      var i = g.m.indexOf(v);
      g.cx = i % g.gw; g.cy = (i / g.gw) | 0;
      w.sandEyedrop(g);
      check(h.pick[g.sel].m === (v === w.MAT.WETSPONGE ? w.MAT.SPONGE : v), "eyedropper " + v);
    }
    check(!w.BP_PALETTE.includes(w.MAT.WETSPONGE), "could stamp an already full pad");
  });

  test("tidepool: ready setups give useful feedback even before the first beat", function () {
    var h = pool(false);
    h.place(30, 30, "KELP"); h.place(30, 31, "WATER");
    h.place(40, 30, "BLOWHOLE"); h.place(40, 29, "WATER");
    h.place(50, 30, "SPONGE"); h.place(51, 30, "WATER");
    h.place(60, 30, "OYSTER"); h.place(60, 29, "SAND"); h.place(60, 28, "SALTWATER");
    h.place(70, 30, "SEAGLASS"); h.place(71, 30, "PEARL");
    for (var x of [30, 40, 50, 60, 70]) check(/ready/.test(h.read(x, 30)), h.read(x, 30));
    h.place(30, 31, "SALTWATER"); h.place(40, 29, "EMPTY"); h.place(50, 29, "SAND");
    h.place(60, 28, "GLASS"); h.place(71, 30, "EMPTY");
    for (var x of [30, 40, 50, 60, 70]) check(!/ready/.test(h.read(x, 30)), h.read(x, 30));
  });

  test("tidepool: the live condition fits beside the weather icon on a narrow phone", function () {
    var h = pool(false), g = h.g, w = h.game, lines = [], c = h._eval("cv.getContext('2d')");
    h._eval("TOUCH_UI = true"); w.layoutFit(320, 936);
    g.weatherSeed = 2; g.tick = w.SEASON_TICKS - 5400;
    g.mx = 40; g.my = 80; g.cx = g.camI + 20; g.cy = 33;
    var i = w.cellAt(g);
    w.sandPlace(g, i, w.MAT.WETSPONGE); w.sandPlace(g, i + g.gw, w.MAT.GLASS);
    c.fillText = (s, x, y) => { if (y === w.BAR_Y + 10) lines.push(s); };
    w.drawPanel(g, c);
    check(lines.includes(w.cellReadout(g, i)) && lines.some(s => s.includes("blocked below")), "hidden condition: " + lines);
    for (var v of [w.MAT.WETSPONGE, w.MAT.BLOWHOLE, w.MAT.SEAGLASS]) {
      w.sandPlace(g, i, v); g.prHot = [{ i, strain: w.PR_HOLD / 4 }];
      lines.length = 0; w.drawPanel(g, c);
      check(lines.some(s => /strain(ing)? 25%/.test(s)), "a recipe hid the pressure: " + lines);
      delete g.prHot;
    }
    for (var shade of [0, 63]) for (var v of [w.MAT.PUMICE, w.MAT.BLOWHOLE, w.MAT.SEAGLASS]) {
      w.sandPlace(g, i, v); g.T[i] = w.HEAT_HI[v]; g.sh[i] = shade;
      g.lat[i] = w.heatLat(g, i, w.HEAT_HI_L[v]) / 2;
      lines.length = 0; w.drawPanel(g, c);
      check(lines.some(s => s.includes("melting 50%")), "missing or wrong melt progress: " + lines);
      g.prHot = [{ i, strain: w.PR_HOLD / 4 }];
      lines.length = 0; w.drawPanel(g, c);
      check(lines.some(s => /strain(ing)? 25% +melt(ing)? 50%/.test(s)), "hidden lid progress: " + lines);
      delete g.prHot;
    }
    w.sandPlace(g, i, w.MAT.EMPTY); lines.length = 0; w.drawPanel(g, c);
    check(lines.includes("SUMMER > HARSH WINTER"), "did not restore the forecast");
  });

  test("tidepool: a building plan leaves the sponge hint visible on a narrow phone", function () {
    var h = H.open({ seed: 3, gw: 272 }), g = h.g, w = h.game, lines = [], c = h._eval("cv.getContext('2d')");
    h._eval("TOUCH_UI = true"); w.layoutFit(320, 936);
    var i = g.sites.find(s => s.kind === "house").plan[0].i;
    g.mx = 40; g.my = 80; g.cx = i % g.gw; g.cy = (i / g.gw) | 0; g.size = 1;
    w.sandDab(g, g.cx, g.cy, w.MAT.SPONGE, true);
    check(w.cellReadout(g, i).includes("PLANNED"), "expected a site label");
    c.fillText = (s, x, y) => { if (y === w.BAR_Y + 10) lines.push(s); };
    w.drawPanel(g, c);
    check(lines.some(s => s.includes("dry · add water")), "the site hid the condition: " + lines);
  });

  test("tidepool: the terminal map distinguishes all eight brushes and a wet sponge", function () {
    var h = pool(false), ids = [...h.game.TIDE_POOL, h.mat.WETSPONGE];
    ids.forEach((v, k) => h.place(12 + k, 10, v));
    h.place(10, 10, "FRAMECANE"); h.place(11, 10, "SPRINGMOSS");
    var map = h.map({ x: 10, y: 10, w: ids.length + 2, h: 1, overlay: false });
    var row = map.split("\n")[1].trim().split(/\s+/)[1].slice(2);
    check(new Set(row).size === ids.length && !row.includes("?"), map);
    check(map.includes("FRAMECANE") && map.includes("SPRINGMOSS"), "hid a material sharing a glyph: " + map);
    ids.forEach((v, k) => check(map.includes(row[k] + " " + h.matName[v]), "missing map key for " + h.matName[v]));
  });

  test("tidepool: old saves and recordings keep their brush with or without a picker list", function () {
    var h = pool(false), replay = pool(false);
    h.select("HAND");
    var doc = h.saveDoc();
    doc.version = 8; doc.ui.picks = doc.ui.picks.filter(n => !h.game.tideIs(h.pick[h.game.pickIdx(n)].m));
    doc.state.sel = doc.ui.picks.indexOf("HAND"); delete doc.ui.sel;
    replay.load(doc);
    check(replay.pick[replay.g.sel].name === "HAND", "old named list");
    delete doc.ui.picks; doc.state.sel = 32; /* ERASE after wet concrete, before picker names */
    replay.load(doc);
    check(replay.pick[replay.g.sel].name === "ERASE", "old unlabelled save");
    var sc = h.scenario();
    delete sc.picks;
    sc.ops = [{ at: 0, op: "select", args: { sel: 31 } }]; /* ERASE before wet concrete */
    replay.replay(sc);
    check(replay.pick[replay.g.sel].name === "ERASE", "old unlabelled recording");
  });

  experiment("size one strokes make a working oyster dispenser without a blueprint", (h, g, M) => {
    function line(name, x, y, X, Y) {
      h.select(name); h.drag(x, y, X, Y, { ticks: 32 });
    }
    function dab(name, x, y, taps) {
      h.select(name);
      for (var k = 0; k < taps; k++) h.tap(x, y);
    }
    g.size = 1; h.key(" ");
    for (var x of [15, 23]) line("GLASS", x, 47, x, 61);
    for (var x of [36, 42]) line("GLASS", x, 54, x, 72);
    line("GLASS", 36, 72, 42, 72);
    line("SEA GLASS", 15, 61, 42, 61);
    dab("OYSTER", 18, 60, 1); dab("SPONGE", 39, 61, 1);
    dab("FLOUR", 39, 69, 5); dab("WATER", 39, 58, 4); dab("SAND", 21, 58, 1);
    h.key(" "); h.step(135);
    check(h.count(M.WETSPONGE) === 3 && !h.count(M.PEARL) && !h.count(M.DOUGH), "dry bed set it off");
    dab("WATER", 19, 54, 6); h.step(570);
    check(h.count(M.PEARL) && h.count(M.DOUGH), "the smallest strokes did not work");
  });
};
