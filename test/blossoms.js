"use strict";

const H = require("../harness");
module.exports = function (test, check) {
  function bank() {
    const h = H.open({ seed: 3, gw: 272 });
    h.key("c");
    h.set("RAIN_WORKS", false);
    h.set("g.size", 1);
    h.fill(0, 111, 272, 5, "STONE");
    return h;
  }
  function at(h, x, y = 110) { return y * h.g.gw + x; }
  function tap(h, name, x, y = 110) { h.select(name); h.tap(x - 0.5, y - 0.5); }
  function roots(h, name) {
    const g = h.g, xs = [];
    for (let i = 0; i < g.m.length; i++) if (g.m[i] === h.mat[name] && g.aux[i] < 128) xs.push(i % g.gw);
    return xs.join();
  }
  function resume(h) {
    const other = H.open({ seed: 1 });
    other.load(h.saveDoc({ keyframes: 0 }));
    other.eval("SIM_WASM = false; RAIN_WORKS = false");
    return other;
  }

  test("blossoms: four live brushes, four journeys, a save in flight and matching full-grown children", () => {
    const h = bank(), w = h.game, g = h.g;
    h.fill(45, 107, 1, 4, "GLASS");
    h.fill(81, 111, 9, 3, "WATER");
    tap(h, "LEAPOD", 40); tap(h, "DUET", 130); tap(h, "DUET", 144); tap(h, "SPLITCAP", 200);
    h.step(60); tap(h, "SKIFF", 80);
    for (const [x, hint] of [[40, "9 cells"], [80, "sail"], [130, "pair"], [200, "wait for gold"]])
      check(w.cellReadout(g, at(h, x)).includes(hint), "no recipe at " + x);
    h.step(300);
    check(w.cellReadout(g, at(h, 200, 104)).includes("ERASE"), "no cue at the ripe cap");
    tap(h, "ERASE", 200, 104);
    h.step(45);
    for (const [x, cue] of [[40, "leaping"], [80, "sailing"], [130, "singing"], [144, "singing"], [200, "rolling"]])
      check(w.cellReadout(g, at(h, x)).includes(cue), "missing " + cue + " at " + x);
    check(g.np >= 6, "no visible journeys");
    const copy = resume(h);
    h.step(420); copy.step(420);
    check(h.hash() === copy.hash(), "a saved journey changed engines badly");
    for (const [name, xs] of [["LEAPOD", [49]], ["SKIFF", [90]], ["DUET", [137]], ["SPLITCAP", [195, 205]]])
      for (const x of xs) check(w.meadowStands(g, at(h, x), h.mat[name]), "missing grown " + name + " at " + x);
    check(roots(h, "DUET") === "130,137,144" && roots(h, "SKIFF") === "80,90", "wrong partners or landing");
    check(g.m.filter(v => v === h.mat.WATER).length === 27 && g.m[at(h, 45, 107)] === h.mat.GLASS, "lost pool or fence");
    const sc = h.scenario();
    check(sc.version === 24 && copy.replay(sc).matches, "the four brush strokes diverged on replay");
    h.step(1100);
    check(roots(h, "LEAPOD") === "40,49,58", "an unbounded line of pods");
  });

  test("blossoms: cuts, walls, marks, edges and a change of waterline interrupt real routes", () => {
    const h = bank(), g = h.g;
    h.place(0, 110, "LEAPOD"); h.place(10, 110, "DUET"); h.place(20, 110, "DUET");
    h.place(51, 110, "SKIFF"); h.fill(45, 111, 6, 2, "WATER");
    h.place(70, 110, "SPLITCAP"); h.place(120, 110, "SPLITCAP");
    h.place(150, 110, "LEAPOD"); h.place(150, 103, "GLASS");
    h.place(271, 110, "SPLITCAP");
    h.step(330);
    h.place(48, 111, "GLASS"); h.step(60);
    tap(h, "ERASE", 70, 104); tap(h, "ERASE", 271, 104);
    h.place(73, 110, "GLASS"); h.place(267, 110, "GLASS");
    h.place(4, 99, "GLASS");
    g.bmark[at(h, 15)] = 1;
    h.step(120);
    h.place(73, 110, "EMPTY"); h.step(500);
    check(roots(h, "LEAPOD") === "0,150", "leapt through ceiling or out of bounds");
    check(roots(h, "SKIFF") === "51", "sailed through dam");
    check(roots(h, "DUET") === "10,20", "planted on a marked site");
    check(roots(h, "SPLITCAP") === "65,70,120,271", "untriggered split or wall crossed");
    tap(h, "ERASE", 70, 104); h.step(420);
    check(roots(h, "SPLITCAP") === "65,70,120,271", "a spent half grew again");
    g.bmark[at(h, 15)] = 0;
    h.step(30); h.place(20, 110, "EMPTY"); h.step(150);
    check(roots(h, "DUET") === "10", "a lost partner still sang");
  });

  test("blossoms: salt at either Duet root interrupts even the last beat", () => {
    for (const salt of [19, 35]) {
      const h = bank(), g = h.g, w = h.game, survivor = at(h, salt === 19 ? 34 : 20);
      for (const x of [20, 34]) h.place(x, 110, "DUET");
      h.step(449);
      check(w.cellReadout(g, survivor).includes("singing"), "pair did not start");
      h.place(salt, 110, "SALT");
      h.step(1);
      check(g.m[at(h, 27)] === h.mat.EMPTY && !w.budSpent(g, survivor) && g.aux[survivor] === w.budReady(h.mat.DUET),
        "salt at " + salt + " let a wilting partner finish");
    }
  });

  test("blossoms: the first pair in a trio rests over winter and makes only one child after thaw", () => {
    const h = bank(), w = h.game, g = h.g;
    for (const x of [70, 80, 90]) tap(h, "DUET", x);
    h.step(405);
    check(w.cellReadout(g, at(h, 80)).includes("singing") && !w.cellReadout(g, at(h, 90)).includes("singing"), "partner double booked");
    h.set("g.seasonStart", g.tick - w.SEASON_TICKS + 1);
    h.step(90);
    check(roots(h, "DUET") === "70,80,90" && g.m.includes(h.mat.LITTER), "winter didn't shed the heads");
    check(w.cellReadout(g, at(h, 70)).includes("dormant"), "root did not sleep");
    const copy = resume(h);
    for (const t of [h, copy]) {
      t.step(500);
      check(t.g.m.filter(v => v === t.mat.DUET).length === 3, "regrew midwinter");
      t.set("g.seasonStart", t.g.tick - 2 * w.SEASON_TICKS + 1);
      t.step(900);
      check(roots(t, "DUET") === "70,75,80,90", "missing or duplicated partner on thaw");
    }
    check(h.hash() === copy.hash() && copy.replay(h.scenario()).matches, "winter changed on replay");
  });

  test("blossoms: a full particle pool cannot stop a landing and a second summer cannot renew it", () => {
    const h = bank(), w = h.game, g = h.g;
    h.place(120, 110, "LEAPOD");
    g.np = w.PMAX;
    function beats(n) { for (let k = 0; k < n; k++) { g.tick += 15; w.meadowStep(g); } }
    beats(110);
    check(roots(h, "LEAPOD") === "120,129,138", "particle pool swallowed the pod");
    g.seasonStart = g.tick - w.SEASON_TICKS; beats(8);
    g.seasonStart = g.tick; beats(120);
    check(roots(h, "LEAPOD") === "120,129,138" && w.cellReadout(g, at(h, 120)).includes("spent"), "winter refilled spent pods");
  });

  test("blossoms: dry launch, a two-drop crossing, a close duet and the last generation of twins", () => {
    const h = bank(), w = h.game, g = h.g;
    tap(h, "LEAPOD", 30); h.place(31, 110, "WATER"); g.bmark[at(h, 31)] = 1;
    tap(h, "SKIFF", 88); h.fill(86, 111, 2, 1, "WATER");
    tap(h, "DUET", 125); tap(h, "DUET", 133);
    tap(h, "SPLITCAP", 195);
    function grow() { for (let k = 0; k < 36; k++) { g.tick += 15; w.meadowStep(g); } }
    grow();
    check(roots(h, "LEAPOD") === "30" && w.cellReadout(g, at(h, 30)).includes("wet"), "a wet pod jumped");
    check(roots(h, "SKIFF") === "85,88" && roots(h, "DUET") === "125,129,133", "shortest routes failed");
    g.bmark[at(h, 31)] = 0; h.place(31, 110, "EMPTY");
    tap(h, "ERASE", 195, 104); grow();
    check(roots(h, "LEAPOD") === "30,39,48" && roots(h, "SPLITCAP") === "190,195,200", "dry launch or first split failed");
    for (const x of [190, 200]) tap(h, "ERASE", x, 104);
    grow();
    for (const x of [185, 190, 195, 200, 205]) tap(h, "ERASE", x, 104);
    grow();
    check(roots(h, "SPLITCAP") === "185,190,195,200,205", "clipping renewed a spent family");
  });

  test("blossoms: annual ages wait for late summer, winter kills tips and seeds wait for thaw", () => {
    const h = bank(), w = h.game, g = h.g, M = h.mat;
    for (const x of [55, 85]) h.place(x, 110, "PLANT");
    g.sh[at(h, 55)] = 255; g.sh[at(h, 85)] = 0;
    for (let t = 0; t < 244; t++) { g.tick += w.PLANT_EVERY; w.plantStep(g); }
    check(g.aux[at(h, 55)] < w.PLANT_WILT, "oldest fresh leaf fell before late summer");
    for (let t = 0; t < 10; t++) { g.tick += w.PLANT_EVERY; w.plantStep(g); }
    check(g.m[at(h, 55)] !== M.PLANT && g.m[at(h, 85)] === M.PLANT, "shade no longer staggers wilt");
    h.place(130, 110, "PLANT"); g.aux[at(h, 130)] = 30;
    h.fill(181, 111, 3, 1, "SOIL"); h.place(180, 110, "STONE"); h.place(183, 110, "STONE");
    h.place(181, 110, "SEED"); h.place(182, 110, "WATER");
    g.seasonStart = g.tick - w.SEASON_TICKS + 1;
    const copy = resume(h);
    for (const t of [h, copy]) {
      t.step(64);
      check(t.g.aux[at(t, 130)] >= w.PLANT_WILT && t.g.m[at(t, 130, 109)] === M.EMPTY, "winter tip grew");
      t.step(1100);
      check(t.g.m[at(t, 85)] !== M.PLANT && t.g.m[at(t, 181)] === M.SEED, "winter germination or missing wilt");
      t.g.seasonStart = t.g.tick;
      t.step(400);
      check(t.g.m[at(t, 181)] !== M.SEED, "wet seed did not germinate at thaw");
    }
    check(copy.hash() === h.hash(), "winter growth differs in JS");
  });

  test("blossoms: roots drink a puddle into the air, leave a lake and stop for winter", () => {
    const h = bank(), g = h.g, w = h.game;
    for (const x of [30, 35, 100, 114, 160, 162]) tap(h, "BALM", x);
    h.fill(31, 110, 4, 1, "WATER");
    h.fill(101, 110, 13, 1, "WATER");
    h.step(150);
    function drops(t) { return t.g.m.filter(v => v === t.mat.WATER).length; }
    check(drops(h) === 15 && g.airMoisture === 2, "wrong first sip " + drops(h) + "/" + g.airMoisture);
    const copy = resume(h);
    for (const t of [h, copy]) {
      t.step(600);
      check(drops(t) === 13 && t.g.airMoisture === 4 && t.g.m[at(t, 101)] === t.mat.WATER, "puddle left or lake depleted");
      t.set("g.seasonStart", t.g.tick - w.SEASON_TICKS);
      t.place(161, 110, "WATER"); t.place(162, 110, "STONE");
      t.step(240);
      check(t.g.airMoisture === 4 && t.g.m[at(t, 161)] === t.mat.WATER, "a sleeping root drank");
      t.place(160, 111, "EMPTY"); t.step(120);
      check(t.g.m[at(t, 160)] !== t.mat.BALM, "a floating root slept through winter");
    }
    check(h.hash() === copy.hash() && copy.replay(h.scenario()).matches, "drinking changed on reload or replay");
  });

  test("blossoms: even a diagonal inlet counts, and a cup, a building and brine keep their drops", () => {
    const h = bank(), g = h.g, w = h.game, M = h.mat;
    h.place(10, 110, "PLANT");
    h.place(11, 110, "WATER"); h.fill(12, 109, 12, 1, "WATER");
    g.tick = 128; w.plantStep(g);
    check(g.m[at(h, 11)] === M.WATER && !g.airMoisture, "drank through a thin neck");
    h.place(23, 109, "EMPTY");
    g.tick += 128; w.plantStep(g);
    check(g.m[at(h, 11)] === M.EMPTY && g.airMoisture === 1, "ordinary root didn't drink at the threshold");
    h.place(60, 110, "RAINCUP");
    g.aux[at(h, 60)] = w.meadowGrow(g, at(h, 60), w.CUP_OPEN);
    h.place(60, 105, "WATER"); h.place(80, 110, "WATER"); h.place(90, 110, "SALTWATER");
    g.bmark[at(h, 80)] = 1;
    check(w.meadowCradled(g, at(h, 60, 105)) && !w.plantMakeRoom(g, at(h, 60, 105)) &&
      !w.plantMakeRoom(g, at(h, 80)) && !w.plantDrink(g, at(h, 90)) && g.airMoisture === 1, "drank a protected drop");
  });

  test("blossoms: a submerged stalk and meadow seedling displace lake water without loss in either engine", () => {
    const h = bank(), g = h.g, w = h.game;
    h.fill(39, 101, 1, 10, "GLASS"); h.fill(70, 101, 1, 10, "GLASS");
    h.fill(40, 107, 30, 4, "WATER");
    h.place(50, 110, "PLANT"); g.aux[at(h, 50)] = 12;
    h.place(60, 110, "SEED");
    w.meadowStart(g, at(h, 60), h.mat.BALM, true);
    const copy = resume(h);
    for (const t of [h, copy]) {
      t.step(340);
      check(t.g.m.filter(v => v === t.mat.WATER).length === 118 && !t.g.airMoisture, "lost lake water during growth");
      check(t.g.m.includes(t.mat.FLOWER) && t.game.meadowStands(t.g, at(t, 60), t.mat.BALM), "stuck underwater");
    }
    check(copy.hash() === h.hash(), "underwater growth diverged");
  });

  test("blossoms: a version 23 garden still plays with the pre-seasonal leaf clock", () => {
    const h = H.open({ seed: 3, gw: 272 });
    h.key("c"); h.fill(10, 101, 70, 2, "STONE"); h.place(20, 100, "BALM"); h.place(40, 100, "PLANT");
    h.step(300); h.set("g.seasonStart", -17700); h.step(300);
    const sc = h.scenario();
    check(sc.hash !== "fa462d71", "new season made no difference");
    check(h.replay({ ...sc, version: 23, hash: "fa462d71" }).matches && h.game.SEASONAL_PLANTS, "old replay or flag restore failed");
  });
};
