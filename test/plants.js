"use strict";

var harness = require("../harness");
var path = require("path");

module.exports = function (test, check) {
  function lab(seed = 5) {
    var h = harness.open({ seed, gw: 272 });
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

  test("plants: a starter hut keeps its thatch past a full leaf lifespan", function () {
    var h = harness.open({ seed: 5, gw: 272 }), g = h.g, w = h.game, hut = g.sites.find(s => s.hut);
    var roof = [];
    for (var y = hut.y0; y < hut.iy0 - 1; y++) {
      for (var x = hut.x0 - 2; x <= hut.x1 + 2; x++) {
        var i = y * g.gw + x;
        if (g.m[i] !== h.mat.EMPTY) roof.push(i);
      }
    }
    ageLeaves(h, 200);
    var standing = roof.filter(i => w.SOLID[g.m[i]]).length;
    check(roof.length === 162 && standing === roof.length, standing + " of " + roof.length + " roof cells still standing");
    check(roof.every(i => g.m[i] === h.mat.THATCH && g.bmark[i]), "the roof is missing from the hut's plan");
    var ridge = hut.y0 * g.gw + hut.cx;
    check(/THATCH/.test(w.cellReadout(g, ridge)), "the readout did not identify the roofing");
    w.heatAdd(g, ridge, 500);
    w.heatStep(g);
    check(g.m[ridge] === h.mat.FIRE, "dry thatch failed to catch fire");
  });

  test("plants: loading an old hut preserves the surviving thatch and a villager patches a bare ridge", function () {
    var old = harness.open({ seed: 5, leafRoofs: true }), g = old.g, M = old.mat, w = old.game;
    var hut = g.sites.find(s => s.hut), ridge = hut.y0 * g.gw + hut.cx;
    hut.plan.forEach(e => w.sandSet(g, e.i, e.v));
    hut.done = true;
    w.sandPlace(g, ridge, M.EMPTY);
    w.sandPlace(g, ridge - 1, M.STONE);
    w.sandPlace(g, ridge - g.gw, M.PLANT);
    g.aux[ridge + 1] = w.PLANT_WILT;
    old.checkpoint("worn roof");
    var doc = old.saveDoc({ keyframes: 1 }); doc.version = 2;
    var h = harness.open({ seed: 19 });
    for (var opts of [{ keyframe: 0 }, {}]) {
      h.load(doc, opts);
      g = h.g; hut = g.sites.find(s => s.hut);
      check(g.m[ridge + 1] === M.THATCH && !g.aux[ridge + 1] && g.hm[ridge + 1] === M.THATCH, "a surviving patch still withers");
      check(g.m[ridge] === M.EMPTY && g.bmark[ridge], "the gap was lost from the repair plan");
      check(g.m[ridge - 1] === M.STONE && !g.bmark[ridge - 1] && g.m[ridge - g.gw] === M.PLANT, "migration claimed the replacement stone or the plant above it");
    }
    var p = g.peasants.find(p => p.id === hut.owner);
    h.game.bInspect(g, hut, g.sites.indexOf(hut));
    check(hut.repair && h.game.bNext(g, hut, p).i === ridge, "the bare ridge did not reopen the hut for repair");
    p.x = hut.cx + 1.5; p.y = hut.y0 - 1;
    h.game.bJoin(g, p, hut);
    for (var t = 0; t < 300 && g.m[ridge] !== M.THATCH; t++) h.step(1);
    check(g.m[ridge] === M.THATCH, "a builder on the roof could not patch it");
    h.game.sandPlace(g, ridge, M.PLANT);
    h.load(h.saveDoc({ keyframes: 0 }));
    check(h.g.m[ridge] === M.PLANT, "loading a current save replaced a plant painted on the roof");
  });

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
    // The stalk stays in place while the seed clears the live petals.
    ageLeaves(h, 1);
    check(hearts > 0 && g.pm.slice(0, g.np).filter(v => v === M.SEED).length === hearts, "flower heads failed to scatter one seed each");
    check(g.m.includes(M.FLOWER), "the flowers disappeared before release");
    ageLeaves(h, 2);
    check(!g.m.includes(M.FLOWER) && !g.m.includes(M.SEED) && g.np === hearts, "a spent flower dropped a second seed");
    var pot = 80 * g.gw + 160;
    h.fill(159, 81, 3, 1, "PLANT");
    h.fill(160, 80, 1, 1, "SEED");
    h.fill(161, 80, 1, 1, "WATER");
    for (var k = 0; k < 800; k++) w.sandPowder(g, pot, 160, 80);
    check(g.m[pot] === M.SEED, "seed grew a second stalk on a plant");
  });

  test("plants: one sowing grows flowers and all seven meadow plants, and replays on either engine", function () {
    var h = lab(3), g = h.g, w = h.game, M = h.mat, roots = [];
    h.fill(0, 111, g.gw, 1, "STONE"); h.fill(0, 110, g.gw, 1, "SAND");
    for (var x = 10; x < g.gw - 8; x += 10) {
      h.place(x - 1, 109, "STONE"); h.place(x + 2, 109, "STONE");
      h.place(x, 109, "SEED"); h.place(x + 1, 109, "WATER");
      roots.push(109 * g.gw + x);
    }
    h.step(480);
    check(g.got.bloom && roots.some(i => g.m[i] === M.PLANT), "no flowering stalks");
    for (var v of w.SEED_MEADOW) {
      check(roots.some(i => w.meadowStands(g, i, v)), "no full-grown " + w.MAT_NAME[v]);
    }
    var sc = h.scenario(), old = { ...sc, version: 22, hash: "e089b053" };  /* recorded at a74754b */
    check(sc.version >= 23 && h.replay(old).matches && w.MIXED_SEEDS, "old seeds changed or their rules leaked");
    h.eval("SIM_WASM = false");
    check(h.replay(sc).matches, "the JS step grew a different garden");
  });

  test("plants: a meadow seed beside another root grows a stalk without spending an extra roll", function () {
    var h = lab(), g = h.g, w = h.game, M = h.mat, i = 80 * g.gw + 100;
    h.fill(96, 81, 10, 1, "SOIL");
    h.place(98, 80, "BALM"); h.place(100, 80, "SEED"); h.place(101, 80, "WATER");
    g.sh[i] = 0;
    var dice = h.rng(), score = g.score, height = 12 + w.irnd(30), after = h.rng();
    h.setRng(dice);
    w.plantSprout(g, i);
    check(h.rng() === after, "a crowded seed rolled twice");
    check(g.m[i] === M.PLANT && g.aux[i] === height && g.score === score + 1, "crowded seed did not get its ordinary stalk");
    check(g.m[i - 2] === M.BALM && g.m[i + 1] === M.WATER, "sprouting disturbed its neighbours");
  });

  test("plants: a sweep of the seed and water brushes grows a mixed bank across a save", function () {
    var h = lab(17), g = h.g, w = h.game;
    h.fill(0, 142, g.gw, 4, "STONE"); h.fill(0, 140, g.gw, 2, "SAND");
    h.select("SEED"); h.drag(40, 115, 230, 115, { ticks: 30 }); h.step(80);
    h.select("WATER"); h.drag(30, 120, 240, 120, { ticks: 35 });
    var copy = lab();
    copy.load(h.saveDoc({ keyframes: 0 }));
    copy.eval("SIM_WASM = false");
    h.step(700); copy.step(700);
    check(h.hash() === copy.hash(), "a saved seedling grew differently on the JS step");
    check(g.got.bloom && g.m.some((v, i) => w.meadowPlant(v) && w.meadowStands(g, i, v)), "only one kind of plant grew through the pour");
  });

  test("plants: a scattered seed waits on dry sand or ash, then grows a flower or meadow plant after watering", function () {
    for (var bed of ["SAND", "ASH"]) for (var shade of [31, 159]) {
      var h = lab(), g = h.g, M = h.mat, gw = g.gw, i = 70 * gw + 130;
      h.fill(0, 81, gw, 1, "STONE"); h.fill(0, 80, gw, 1, bed);
      h.fill(130, 71, 1, 6, "WOOD"); h.place(130, 70, "PLANT");
      g.seasonStart = g.tick - h.game.SEASON_TICKS / 2;
      g.sh[i] = shade; g.aux[i] = h.game.PLANT_WILT - 1;
      h.step(128);
      check(g.m[i] === M.PLANT && g.np === 1 && g.pm[0] === M.SEED, "no seed in flight from the live parent");
      var restored = harness.open({ seed: 91 });
      restored.load(h.saveDoc({ keyframes: 0 }));
      restored.eval("SIM_WASM = false");
      h.step(160); restored.step(160);
      check(h.hash() === restored.hash(), "resuming the airborne seed in the JS path changed the landing");
      var at = g.m.indexOf(M.SEED), x = at % gw, y = Math.floor(at / gw);
      check(g.m[i] !== M.PLANT && at >= 0 && g.m.lastIndexOf(M.SEED) === at && x !== 130 && g.m[at + gw] === M[bed],
        "expected one dormant seed on dry " + bed);
      // Keep one drop over the seed. Loose ash beside an uncontained drop floats out of the way.
      h.fill(x - 1, y - 1, 1, 2, "STONE"); h.fill(x + 1, y - 1, 1, 2, "STONE"); h.place(x, y - 1, "WATER");
      g.seasonStart = g.tick - 2 * h.game.SEASON_TICKS + 100;
      h.step(99);
      check(g.m[at] === M.SEED, "a scattered seed woke before thaw on " + bed);
      h.step(800);
      if (shade === 159) check(g.m[at] === M.PLANT && g.m.includes(M.FLOWER), "the seed on watered " + bed + " failed to flower");
      else check(h.game.meadowPlant(g.m[at]) && h.game.meadowStands(g, at, g.m[at]), "the meadow stem on " + bed + " failed to grow through its drop");
    }
  });

  test("plants: seeds from equally high plants land at different distances on both sides", function () {
    var h = lab(), g = h.g, M = h.mat, xs = [23, 68, 113, 158, 203, 248];
    h.fill(0, 81, g.gw, 1, "STONE");
    xs.forEach(function (x) {
      h.fill(x, 74, 1, 7, "WOOD"); h.place(x, 73, "PLANT");
      g.aux[73 * g.gw + x] = h.game.PLANT_WILT;
    });
    h.step(120);
    var landed = [];
    for (var x = 0; x < g.gw; x++) if (g.m[80 * g.gw + x] === M.SEED) landed.push(x);
    check(landed.length === xs.length, "lost a seed on the open shelf");
    var dx = landed.map((x, k) => x - xs[k]);
    check(dx.some(d => d < 0) && dx.some(d => d > 0) && new Set(dx.map(Math.abs)).size >= 3, "landing offsets: " + dx);
  });

  test("plants: a flower can shed through its top petals; a sealed heart keeps a single seed", function () {
    var h = lab(), w = h.game, g = h.g, M = h.mat, gw = g.gw;
    // One head touches the left edge. The other sits in a stone pocket with a roof.
    [0, 80].forEach(function (x) {
      h.fill(x - 1, 38, 3, 4, "STONE");
      h.fill(x, 38, 1, 3, "FLOWER");
      var i = 40 * gw + x;
      g.sh[i] = 0; g.aux[i] = w.PLANT_WILT;
      g.sh[i - gw] = g.sh[i - 2 * gw] = 1;
    });
    h.place(80, 37, "STONE");
    ageLeaves(h, 1);
    check(g.np === 1 && g.pm[0] === M.SEED && g.ppx[0] === 0.5 && g.ppy[0] === 37.5 && g.pvy[0] < 0,
      "the seed wrapped the edge, crossed a wall, or missed the open sky");
    var restored = harness.open({ seed: 91 });
    restored.load(h.saveDoc({ keyframes: 0 }));
    ageLeaves(h, 1);
    check(g.np === 1 && g.m[40 * gw] === M.LITTER && g.m[40 * gw + 80] === M.SEED, "the enclosed heart lost or duplicated its seed");
    restored.place(80, 37, "EMPTY"); ageLeaves(restored, 1);
    check(restored.g.np === 2 && restored.g.m[40 * gw + 80] === M.LITTER, "a saved heart failed to release when the roof opened");
  });

  test("plants: particle capacity leaves a physical seed beside the still-living plant", function () {
    var h = lab(), g = h.g, M = h.mat, i = 40 * g.gw + 60;
    h.place(60, 41, "STONE"); h.place(60, 40, "PLANT");
    g.aux[i] = h.game.PLANT_WILT; g.np = h.game.PMAX;
    ageLeaves(h, 1);
    check(g.m[i] === M.PLANT && (g.m[i - 1] === M.SEED || g.m[i + 1] === M.SEED), "full pool swallowed the seed");
    ageLeaves(h, 2);
    check(g.m[i] === M.LITTER && g.m.filter(v => v === M.SEED).length === 1, "full pool duplicated the seed");
  });

  test("plants: scattered seed settles at the bottom of a cleared valley", function () {
    var h = lab(), g = h.g, floor = (g.gh - 1) * g.gw, parent = floor + 130;
    h.place(130, g.gh - 1, "PLANT"); g.aux[parent] = h.game.PLANT_WILT;
    h.step(64);
    check(g.np === 1 && g.pm[0] === h.mat.SEED, "the plant at the bottom never released its seed");
    h.step(90);
    check(!g.np && g.m.slice(floor).includes(h.mat.SEED), "the seed fell through the bottom of the grid");
  });

  test("plants: felling a spent flower scatters its husk and cannot produce another seed", function () {
    [false, true].forEach(function (works) {
      var h = lab(), g = h.g, w = h.game, M = h.mat, i = 40 * g.gw + 80;
      h.place(80, 41, "WOOD"); h.place(80, 40, "FLOWER");
      g.sh[i] = 0; g.aux[i] = w.PLANT_WILT;
      ageLeaves(h, 1);
      check(g.np === 1 && g.pm[0] === M.SEED, "expected the heart to have shed");
      h.place(80, 41, "EMPTY"); g.wAny = works;
      w.pFell(g, { dir: 1, sayT: 100 }, 80, 41);
      check(g.np === 2 && g.pm[1] === M.LITTER, "the felled heart produced fresh foliage or a second seed");
    });
  });

  test("plants: a naturally aging hedge and a dense grove produce a sparse seed bank", function () {
    [[200, 1], [32, 6]].forEach(function (size) {
      var h = lab(), g = h.g, M = h.mat, width = size[0], height = size[1];
      h.fill(0, 91, g.gw, 1, "STONE"); h.fill(30, 91 - height, width, height, "PLANT");
      ageLeaves(h, 300);
      var seeds = g.m.filter(v => v === M.SEED).length + g.pm.slice(0, g.np).filter(v => v === M.SEED).length;
      check(!g.m.includes(M.PLANT) && seeds > 0 && seeds < width * height / 8, size + " stand produced " + seeds + " seeds");
    });
  });

  test("plants: foliage in an old valley save enters the lifecycle and a grove leaves seed at old age", function () {
    var h = harness.open({ seed: 10 });
    h.load(path.join(__dirname, "fixtures", "valley-272.json"));
    var g = h.g, w = h.game, M = h.mat;
    var oldLeaves = g.m.filter(v => v === M.PLANT).length;
    check(oldLeaves > 100, "expected the old valley's foliage");
    ageLeaves(h, 300);
    check(!g.m.includes(M.PLANT) && g.m.includes(M.SEED), "old foliage failed to shed and leave seeds");
    var wood = g.m.filter(v => v === M.WOOD).length;
    h.step(300);
    check(wood && g.m.includes(M.WOOD) && g.m.includes(M.SEED), "seed bank or wood disappeared after shedding");
  });
};
