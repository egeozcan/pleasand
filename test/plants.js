"use strict";

var harness = require("../harness");
var path = require("path");

module.exports = function (test, check) {
  function lab() {
    var h = harness.open({ seed: 5, gw: 272 });
    h.key("c");
    return h;
  }

  // Advance only the slow lifecycle clock for the long natural-age checks.
  function ageLeaves(h, looks) {
    for (var k = 0; k < looks; k++) {
      h.g.tick += h.game.PLANT_EVERY - h.g.tick % h.game.PLANT_EVERY;
      h.game.plantStep(h.g);
    }
  }

  test("plants: a wet shoot inherits a finite reach even with fresh water at every cell", function () {
    var h = lab(), w = h.game, g = h.g, M = h.mat, start = 40 * g.gw + 30;
    h.fill(29, 39, 20, 1, "STONE");
    h.fill(29, 40, 1, 1, "STONE");
    h.fill(30, 40, 1, 1, "PLANT");
    g.sh[start] = 0;
    var span = 0;
    // Leave just one way to grow. Replenish the channel as often as it drinks.
    for (var x = 30; x < 48 && g.m[start + span] === M.PLANT; x++) {
      var i = start + span;
      for (var t = 0; t < 400 && g.m[i + 1] === M.EMPTY; t++) {
        w.sandPlace(g, i + g.gw, M.WATER);
        w.sandStatic(g, i, x, 40);
      }
      if (g.m[i + 1] !== M.PLANT) break;
      check(g.aux[i + 1] === w.plantAge(g, i) + w.PLANT_SHOOT_COST, "shoot started with fresh growth");
      span++;
    }
    check(span === 7, "a fresh parent with continuous water spread " + span + " cells");
  });

  test("plants: a rooted double hedge leaks under a deep pond while a shallow bank holds", function () {
    var h = lab(), M = h.mat, g = h.g;
    h.fill(20, 100, 145, 1, "STONE");
    h.fill(35, 83, 1, 17, "STONE");
    h.fill(36, 84, 16, 16, "WATER");
    h.fill(52, 83, 2, 17, "PLANT");
    h.fill(115, 96, 1, 4, "STONE");
    h.fill(116, 97, 8, 3, "WATER");
    h.fill(124, 96, 1, 4, "PLANT");
    var deep = 99 * g.gw + 52, shallow = 99 * g.gw + 124;
    h.step(64);
    check(g.m[deep] === M.PLANT && /WITHERING/.test(h.game.cellReadout(g, deep)), "overloaded face gave no warning");
    check(g.aux[shallow] < h.game.PLANT_WILT, "shallow bank came under strain");
    h.step(640);
    var spilled = false;
    for (var x = 54; x < 110; x++) if (g.m[99 * g.gw + x] === M.WATER) spilled = true;
    check(spilled, "the double hedge still held the deep water");
    check(g.m[shallow] === M.PLANT && g.aux[shallow] < h.game.PLANT_WILT, "shallow bank failed");
  });

  test("plants: a deep sand load wilts a leafy branch while an unloaded branch stays green", function () {
    var h = lab(), g = h.g, M = h.mat;
    h.fill(70, 54, 20, 1, "STONE");
    h.fill(88, 50, 1, 4, "WOOD");
    h.fill(70, 49, 20, 1, "PLANT");
    h.fill(70, 39, 12, 10, "SAND");
    // Contain the sides of the heap so the branch bears six full rows.
    h.fill(69, 38, 1, 12, "STONE"); h.fill(82, 38, 1, 12, "STONE");
    h.step(64);
    check(g.aux[49 * g.gw + 76] >= h.game.PLANT_WILT, "the heap put no strain on the leaves");
    check(g.aux[49 * g.gw + 88] < h.game.PLANT_WILT, "the clear end of the branch wilted too");
    h.step(320);
    check(g.m[52 * g.gw + 76] === M.SAND, "the heap never fell through the branch");
  });

  test("plants: an airborne pocket of sand and ash cannot anchor the leaves holding it up", function () {
    var h = lab(), g = h.g, M = h.mat;
    h.fill(30, 40, 9, 6, "PLANT");
    h.fill(33, 42, 3, 1, "SAND");
    h.fill(33, 43, 3, 1, "ASH");
    h.fill(60, 40, 3, 1, "PLANT");
    h.fill(59, 41, 5, 2, "SAND");
    h.fill(58, 43, 7, 1, "STONE");
    h.step(384);
    check(g.m[40 * g.gw + 34] === M.EMPTY, "the floating hedge rooted in its own load");
    check(g.m[40 * g.gw + 61] === M.PLANT, "sand resting on rock failed to anchor a leaf");
  });

  test("plants: a severed diagonal stem withers, drops real litter, and resumes mid-wilt from a save", function () {
    var h = lab(), g = h.g, w = h.game, M = h.mat, x = 80, y = 40, tip = y * g.gw + x;
    h.fill(x - 15, y + 22, 32, 1, "STONE");
    h.fill(x + 1, y + 8, 1, 1, "WOOD");
    for (var dy = 0; dy < 8; dy++) h.fill(x + dy % 2, y + dy, 1, 1, "PLANT");
    h.step(64);
    check(g.m[tip] === M.PLANT && g.aux[tip] < w.PLANT_WILT, "diagonal links failed to carry the tip");
    h.fill(x + 1, y + 8, 1, 1, "EMPTY");
    h.step(64);
    check(g.aux[tip] >= w.PLANT_WILT && g.m[tip] === M.PLANT, "cut foliage failed to wilt in place");
    var restored = harness.open({ seed: 91 });
    restored.load(h.saveDoc({ keyframes: 0 }));
    h.step(256); restored.step(256);
    check(!g.m.includes(M.PLANT) && !g.m.includes(M.SEED), "severed leaves survived or scattered seed");
    var fallen = g.m.slice((y + 14) * g.gw, (y + 22) * g.gw);
    check(fallen.includes(M.LITTER), "no physical leaf landed below its former stem");
    check(h.hash() === restored.hash(), "falling diverged across save/load");
    h.step(600);
    check(!g.m.includes(M.LITTER), "old litter never broke down");
  });

  test("plants: wet earth grows a flowering stalk, ripe centers shed seed, and seed on foliage stays seed", function () {
    var h = lab(), g = h.g, w = h.game, M = h.mat;
    h.fill(30, 120, 35, 1, "STONE");
    h.fill(42, 119, 8, 1, "SAND");
    h.fill(43, 118, 1, 1, "STONE");
    h.fill(46, 118, 1, 1, "STONE");
    h.fill(44, 118, 1, 1, "SEED");
    h.fill(45, 118, 1, 1, "WATER");
    h.step(800);
    check(g.got.bloom && g.m.includes(M.FLOWER), "seed failed to complete a supported flowering stalk");
    var hearts = 0;
    for (var i = 0; i < g.m.length; i++) if (g.m[i] === M.FLOWER) {
      if (g.sh[i] % 6 === 0) hearts++;
      g.aux[i] = w.PLANT_WILT;
    }
    // Stop immediately after release so the seeds cannot be eaten or germinate.
    ageLeaves(h, 3);
    check(hearts > 0 && g.m.filter(v => v === M.SEED).length === hearts, "flower heads failed to give one seed each");
    var pot = 80 * g.gw + 160;
    h.fill(159, 81, 3, 1, "PLANT");
    h.fill(160, 80, 1, 1, "SEED");
    h.fill(161, 80, 1, 1, "WATER");
    for (var k = 0; k < 800; k++) w.sandPowder(g, pot, 160, 80);
    check(g.m[pot] === M.SEED, "seed grew a second stalk on a plant");
  });

  test("plants: foliage in an old valley save enters the lifecycle and a grove leaves seed at old age", function () {
    var h = harness.open({ seed: 10 });
    h.load(path.join(__dirname, "fixtures", "valley-272.json"));
    var g = h.g, w = h.game, M = h.mat;
    var oldLeaves = g.m.filter(v => v === M.PLANT).length;
    check(oldLeaves > 100, "expected the old valley's foliage");
    ageLeaves(h, 180);
    check(!g.m.includes(M.PLANT) && g.m.includes(M.SEED), "old foliage failed to shed and leave seeds");
    var wood = g.m.filter(v => v === M.WOOD).length;
    h.step(300);
    check(wood && g.m.includes(M.WOOD) && g.m.includes(M.SEED), "seed bank or wood disappeared after shedding");
  });
};
