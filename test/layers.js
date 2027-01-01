"use strict";
var H = require("../harness");
module.exports = function (test, check) {
  function valley(gw = 272) {
    var h = H.open({ seed: 17, gw });
    h.key("c"); h.set("g.ducks", []); h.set("g.peasants", []); h.set("g.popGoal", 0);
    h.select("PIPES");
    h.i = (x, y) => y * h.g.gw + x;
    h.at = (x, y) => h.g.m[h.i(x, y)];
    h.count = m => h.g.m.filter(v => v === m).length;
    return h;
  }
  function tap(h, x, y) { h.tap(x, y); }
  function button(h, action) {
    var w = h.game, b = w.layerBar(h.g).buttons.find(b => b.action === action);
    check(b, "missing " + action + " in " + JSON.stringify(h.g.layerTool));
    tap(h, (b.x + b.w / 2 - w.PANEL) / 2 + h.g.camI - .5, (b.y + b.h / 2 - w.PLAY_Y) / 2 - .5);
  }
  function pool(h) {
    h.fill(40, 120, 80, 2, "GLASS"); h.fill(40, 92, 2, 28, "GLASS"); h.fill(118, 92, 2, 28, "GLASS");
    h.fill(42, 105, 76, 15, "WATER");
    tap(h, 80, 116); tap(h, 62, 70); tap(h, 92, 52);
    button(h, "build");
    return h.g.works[0];
  }
  test("layers: routed waterfall through glass, pressure, pause, edit, save and replay in both engines", function () {
    var hashes = [];
    for (var wasm of [true, false]) {
      var h = valley(), g = h.g, w = h.game;
      if (!wasm) h.eval("SIM_WASM = false");
      h.key("p"); h.fill(50, 80, 20, 2, "GLASS");
      var line = pool(h), outlet = h.i(92, 52);
      check(line.layer === "background" && line.cells.at(-1) === outlet && line.cells.includes(h.i(62, 81)), "wrong elbows");
      h.step(4); check(!line.pulse, "advanced while paused");
      h.key("."); check(line.pulse > 0 && !g.m[outlet], "no pressure delay");
      button(h, "valve"); var pulse = line.pulse;
      h.key("p"); h.step(60);
      check(line.pulse === pulse && !g.m[outlet], "shut valve leaked");
      button(h, "valve"); h.step(8);
      var copy = valley(); copy.load(h.saveDoc()); copy.step(90); h.step(90);
      check(h.hash() === copy.hash() && h.count(w.MAT.WATER) + (g.airMoisture || 0) === 1140 && g.m.slice(0, 85 * g.gw).includes(w.MAT.WATER), "lost water or diverged");
      tap(h, 62, 80); button(h, "cut"); h.step(50);
      check(line.cells[line.cut] === h.i(62, 80) && !line.pulse && h.at(62, 80) === w.MAT.GLASS, "cut edited the wrong cell");
      check(w.layerPrompt(g, g.layerTool).includes("Broken"), "missing diagnosis");
      button(h, "cut"); h.step(4);
      check(line.pulse > 0 && line.cut === -1, "failed to mend");
      hashes.push(h.hash());
      if (wasm) check(H.open().replay(h.scenario()).matches, "pipe taps diverged");
    }
    check(hashes[0] === hashes[1], "engine mismatch");
  });
  test("layers: a short pump reports delivery on the tick it empties the inlet", function () {
    var h = valley(), g = h.g, w = h.game;
    h.fill(42, 105, 76, 15, "WATER");
    tap(h, 80, 108); tap(h, 80, 101); button(h, "build");
    var run = g.works[0];
    h.step(2);
    check(!h.at(80, 108) && h.at(80, 101) === w.MAT.WATER, "no delivery");
    check(/Pumping/.test(w.layerPrompt(g, g.layerTool)), "flashed dry after delivery");
    var copy = valley(); copy.load(h.saveDoc());
    check(/Pumping/.test(copy.game.layerPrompt(copy.g, copy.g.layerTool)), "lost delivery on load");
    button(h, "valve");
    check(/Valve shut/.test(w.layerPrompt(g, g.layerTool)), "delivery hid a closed valve");
    button(h, "valve");
    h.fill(42, 105, 76, 15, "EMPTY"); h.step(1);
    check(!run.pulse && /Dry/.test(w.layerPrompt(g, g.layerTool)), "no warning on actual starvation");
  });
  test("layers: a dry, busy, frozen or plugged final stroke waits, then delivers all of one drop", function () {
    for (var name of ["WATER", "OIL", "INK", "WET CONCRETE", "HONEY", "FIZZ", "LAVA"]) {
      var h = valley(), g = h.g, w = h.game, m = name === "WET CONCRETE" ? w.MAT.MORTAR : w.MAT[name];
      var a = h.i(50, 90), b = h.i(130, 45);
      w.sandPlace(g, a, m); tap(h, 50, 90); tap(h, 130, 45); button(h, "build");
      var run = g.works[0], last = run.pulse = run.cells.length - 1;
      w.sandPlace(g, b, w.MAT.GLASS); w.layerStep(g);
      check(g.m[b] === w.MAT.GLASS && run.pulse === last && /Blocked/.test(w.pipeStop(g, run)), "overwrote a plug");
      w.sandPlace(g, b, 0); w.sandPlace(g, a, w.MAT.ICE); w.layerStep(g);
      w.sandPlace(g, a, m === w.MAT.OIL ? w.MAT.WATER : w.MAT.OIL); w.layerStep(g);
      check(!g.m[b] && run.pulse === last && /Dry/.test(w.pipeStop(g, run)), "lost filter");
      w.sandPlace(g, a, m);
      if (["WET CONCRETE", "FIZZ", "HONEY"].includes(name)) {
        g.aux[a] = 128; w.layerStep(g); check(!g.m[b], "moved a held cell"); g.aux[a] = 0;
      }
      g.T[a] = 58.25; g.lat[a] = -3; g.vy[a] = 7; if (name === "INK") g.aux[a] = 4;
      var keys = ["m", "T", "lat", "sh", "aux", "vy", "hm", "ha", "hs"], dice = h.rng(), before = keys.map(k => g[k][a]);
      w.layerStep(g);
      check(!g.m[a] && keys.every((k, i) => g[k][b] === before[i]) && h.rng() === dice, "changed " + name);
    }
  });
  test("layers: two pumps at the same inlet take one drop, loop first", function () {
    var h = valley(), w = h.game, g = h.g;
    h.fill(70, 100, 8, 8, "GLASS"); h.place(73, 103, "WATER");
    h.select("PUMP"); h.tap(72.5, 102.5); h.tap(57.5, 59.5);
    h.select("PIPES"); tap(h, 73, 103); tap(h, 100, 50); button(h, "build");
    var line = g.works[0]; line.pulse = line.cells.length - 1;
    h.step(1);
    check(!g.m[line.cells.at(-1)] && g.m[g.pumps[0].outlet] === w.MAT.WATER && h.count(w.MAT.WATER) === 1, "fought over the intake");
    h.key("c"); check(!g.works && !g.pumps && !g.layerTool, "clear left fixtures");
  });
  function gap() {
    var h = valley();
    h.fill(0, 125, 272, 4, "STONE"); h.fill(1, 100, 60, 25, "STONE"); h.fill(110, 100, 100, 25, "STONE");
    return h;
  }
  function walk(h, side, order = false, a = 60, b = 110) {
    button(h, side); button(h, "walk"); tap(h, a, 100); tap(h, b, 100);
    button(h, order ? "order" : "build");
    return h.g.works.at(-1);
  }
  function person(h, x, y = 99) {
    var p = h.game.peasantSpawn(h.g, x + .5, y, true);
    p.dir = 1; p.idle = p.tired = p.hunger = 0;
    return p;
  }
  test("layers: order both layers, save at the hammer and on a real errand across a long walk", function () {
    var h = gap(), g = h.g, w = h.game, p = person(h, 42);
    var back = walk(h, "background", true);
    h.step(130);
    check(p.task?.kind === "install" && back.built > 0 && !w.layerComplete(back) && !w.walkReady(g, back), "no real work");
    var copy = valley(); copy.load(h.saveDoc());
    h.step(130); copy.step(130);
    check(h.hash() === copy.hash() && w.layerComplete(back), "construction diverged");
    var front = walk(h, "foreground", true, 132, 162);
    h.step(150);
    check(p.crossing?.id === back.id && p.task?.work === front.id && p.y === 99 && p.state === "walk", "errand did not use the crossing");
    copy.load(h.saveDoc()); check(copy.g.peasants[0].crossing.id === back.id, "lost foothold");
    h.step(560); copy.step(560);
    check(h.hash() === copy.hash() && w.layerComplete(front) && p.x >= 110 && !p.crossing, "never built the far end");
  });
  test("layers: refuse duplicate workers, invalid job clocks and mid-span walk mounts", function () {
    var h = gap(), w = h.game, p = person(h, 55);
    walk(h, "background", true);
    check(w.layerPick(h.g, p), "no order");
    person(h, 25);
    for (var change of [
      (k, s) => s.peasants[1].task = { ...k }, k => k.t = -1, k => k.act = 42, k => k.t = 1201,
      (k, s) => s.peasants[0].workRetry = Number.MAX_SAFE_INTEGER, (k, s) => s.works[0].mount = 10,
      (k, s) => s.layerTool = { layer: "foreground", mode: "walk", pins: [0, 1], bottom: false },
      k => { k.mount = 1; k.x = 61; }, (k, s) => s.works[0].built = s.works[0].cells.length
    ]) {
      var doc = h.saveDoc(), rejected = false;
      change(doc.state.peasants[0].task, doc.state);
      try { h.load(doc); } catch { rejected = true; }
      check(rejected, "loaded invalid installer");
    }
  });
  test("layers: a worker can step off an icy bank, and thorns still sting on a walk", function () {
    var h = gap(), g = h.g, w = h.game;
    h.fill(1, 100, 60, 25, "ICE");
    g.m.forEach((v, i) => { if (v === w.MAT.ICE) g.T[i] = -30; });
    w.heatAcceptAll(g);
    var p = person(h, 46), span = walk(h, "background"), far = walk(h, "foreground", true, 132, 162);
    h.step(200);
    check(p.crossing?.id === span.id, "skated past the entrance");
    h.step(600);
    check(w.layerComplete(far), "never reached the far order");
    h.fill(80, 100, 1, 25, "STONE"); h.place(80, 99, "BRIAR");
    g.aux[h.i(80, 99)] = 12;
    var rider = person(h, 80);
    rider.crossing = { id: span.id, dir: 1 };
    w.pStep(g, rider);
    check(rider.stingUntil === g.tick + 600 && rider.x > 80.5 && rider.x < 80.5 + w.P_WALK_SPEED, "rode through thorns unscathed");
  });
  test("layers: a villager installs a pump, an abandoned order waits for help", function () {
    var h = gap(), w = h.game, g = h.g;
    h.place(37, 100, "WATER"); tap(h, 37, 100); tap(h, 78, 70); button(h, "order");
    var line = g.works[0];
    h.step(25); check(!line.built, "no worker");
    var p = person(h, 30); h.step(75);
    check(line.built && p.task?.kind === "install", "no pipe builder");
    var before = line.built;
    w.peasantGrab(g, p, false); h.step(50);
    check(line.built === before, "the hand built the pipe");
    person(h, 35); h.step(300);
    check(w.layerComplete(line), "no replacement builder");
  });
  test("layers: same cell in three layers, intentional steps, walking below, falling through and removing support", function () {
    var h = gap(), w = h.game, g = h.g;
    var back = walk(h, "background"), front = walk(h, "foreground");
    var j = h.i(85, 100);
    check(back.cells.includes(j) && front.cells.includes(j) && !g.m[j] && !w.pGround(g, 85, 99), "became terrain");
    h.place(85, 100, "STONE");
    w.drawWorld(g); var top = g.px[j];
    button(h, "remove"); check(g.works.length === 2, "removed without confirmation");
    button(h, "remove"); w.drawWorld(g);
    check(g.works[0] === back && g.works.length === 1 && g.px[j] !== top && h.at(85, 100) === w.MAT.STONE, "cross-layer edit");
    h.place(85, 100, "EMPTY");
    var upper = person(h, 54), lower = person(h, 68, 124), drop = person(h, 90, 75);
    for (var p of [upper, lower, drop]) p.taskCD = 1000;
    h.step(90);
    check(upper.crossing?.id === back.id && upper.y === 99 && lower.y === 124 && lower.x > 78 && drop.y > 105, "selective footing failed");
    button(h, "background"); tap(h, 80, 100); button(h, "remove"); button(h, "remove"); h.step(20);
    check(!g.works && !upper.crossing && upper.y > 105, "still walking on air");
  });
  test("layers: step down from a sloping approach onto either end of a chosen walk", function () {
    for (var dir of [1, -1]) for (var drop of [1, 3]) {
      var h = gap(), w = h.game, g = h.g;
      h.fill(dir === 1 ? 1 : 111, 100 - drop, 59, drop, "STONE");
      var span = walk(h, "background");
      var order = dir === 1 ? walk(h, "foreground", true, 132, 162) : walk(h, "foreground", true, 10, 40);
      var p = person(h, dir === 1 ? 42 : 128, 99 - drop);
      p.dir = dir;
      h.step(170);
      check(p.crossing?.id === span.id && p.y === 99, "paced at lip " + dir + " step " + drop);
      h.step(650);
      check(w.layerComplete(order), "could not finish the far order");
      var idle = person(h, dir === 1 ? 60 : 110, 99 - drop);
      idle.dir = dir; idle.taskCD = 500;
      h.step(1);
      check(idle.crossing?.id === span.id && idle.y === 99, "missed a step down on a stroll");
    }
  });
  test("layers: a raised bank still offers a way over a drain far below the walk", function () {
    for (var dir of [1, -1]) for (var rise of [1, 3]) {
      var h = gap(), w = h.game, g = h.g;
      h.fill(61, 124, 49, 1, "DRAIN");
      h.fill(dir === 1 ? 1 : 111, 100, 59, rise, "EMPTY");
      var span = walk(h, "background");
      var order = dir === 1 ? walk(h, "foreground", true, 132, 162) : walk(h, "foreground", true, 10, 40);
      var p = person(h, dir === 1 ? 42 : 128, 99 + rise);
      p.dir = dir;
      h.step(1000);
      check(w.layerComplete(order), "turned away at a raised entrance " + dir + " step " + rise);
      h.place(63, 99, "FIRE");
      check(!w.walkReady(g, span) && !w.walkAhead(g, 59, 99, 63), "ignored a fire on the boards");
    }
  });
  test("layers: a rider retreats from a hot beam at head height", function () {
    var h = gap(), w = h.game, g = h.g, span = walk(h, "background");
    var p = person(h, 80);
    p.x = 80.91; p.crossing = { id: span.id, dir: 1 };
    h.place(81, 92, "WOOD");
    check(w.walkReady(g, span), "ordinary branches blocked the walk");
    h.setTemp(81, 92, 270);
    check(!w.walkReady(g, span), "offered a scalding crossing");
    h.step(2);
    check(!p.fire && p.crossing?.dir === -1 && p.x < 80.91, "walked into the hot beam");
  });
  test("layers: a partial route keeps its completed span when the worker is sinking through wood", function () {
    var h = valley(1088), w = h.game, g = h.g;
    h.fill(1, 100, 60, 78, "STONE");
    for (var y = 100; y <= 172; y += 12) h.fill(110, y, 978, 1, "WOOD");
    h.fill(39, 100, 3, 6, "WOOD");
    var span = walk(h, "background"), order = walk(h, "foreground", true, 145, 185);
    var p = person(h, 40);
    check(w.layerPick(g, p) && p.task.work === order.id && w.pTrySink(g, p, 40, 99, 10), "missing errand or sink");
    h.fill(39, 100, 3, 6, "STONE");
    h.fill(139, 82, 13, 36, "STONE");
    h.step(1);
    check(p.nav?.part && p.nav.path.some(step => step.walk === span.id), "lost partial route across wood");
  });
  test("layers: spray passes through the boards without dropping the rider, deep water closes the walk", function () {
    var h = gap(), w = h.game, g = h.g, span = walk(h, "background");
    var p = person(h, 80);
    p.crossing = { id: span.id, dir: 1 };
    h.place(80, 93, "WATER");
    w.pStep(g, p);
    check(p.crossing?.id === span.id && p.x > 80.5 && p.y === 99 && !p.falling, "a raindrop caused a fall");
    var before = p.x, sparks = g.np;
    p.sneezeT = p.sunT = g.tick + 1;
    w.pStep(g, p);
    check(p.x === before && g.np > sparks && p.crossing, "missed a sneeze");
    h.fill(84, 92, 1, 8, "WATER");
    check(!w.walkReady(g, span), "underwater crossing offered");
    h.fill(84, 92, 1, 8, "EMPTY"); h.place(84, 93, "ACID");
    check(!w.walkReady(g, span), "acid treated as rain");
  });
  test("layers: a flyout dismissal cannot activate the hidden confirmation or enter a draft", function () {
    var h = gap(), w = h.game, g = h.g, span = walk(h, "background");
    button(h, "remove");
    var b = w.layerBar(g).buttons.find(b => b.action === "remove");
    var x = b.x + b.w / 2, y = b.y + b.h / 2;
    w.panelDo(g, "group:FLUIDS");
    check(g.moreOpen && !w.moreIn(g, x, y), "need a field click outside the menu");
    g.mx = x; g.my = y; g.btn = 0;
    w.gameTap(g, x, y); w.sandRelease(g);
    check(!g.moreOpen && g.works?.[0] === span, "hidden Confirm removed a walk");
    button(h, "pipe");
    h.place(175, 75, "WATER");
    w.panelDo(g, "group:FLUIDS");
    var saved = h.saveDoc();
    tap(h, 175, 75);
    check(!g.moreOpen && !g.layerTool.pins.length, "dismissal placed a pump");
    var copy = valley();
    copy.load(saved); copy._apply(h.scenario().ops.at(-1));
    check(!copy.g.layerTool.pins.length, "replayed dismissal placed a pump");
  });
  test("layers: a new wall turns the walker back and a removed span never reassigns its rider", function () {
    var h = gap(), w = h.game, g = h.g, back = walk(h, "background"), front = walk(h, "foreground");
    var p = person(h, 60); p.taskCD = 1000;
    h.step(70); check(p.crossing?.id === back.id, "unstable tie break");
    h.fill(75, 92, 1, 8, "STONE"); h.step(15);
    check(p.crossing.dir === -1, "walked into a wall");
    h.step(95); check(!p.crossing && p.x < 61, "did not return to bank");
    h.fill(75, 92, 1, 8, "EMPTY"); p.x = 60.5; p.dir = 1; p.idle = 0; h.step(70);
    button(h, "background"); tap(h, 80, 100); button(h, "remove"); button(h, "remove");
    check(g.works[0] === front && !p.crossing, "silently transferred to another layer");
    h.step(10); check(p.y > 100 && !p.crossing, "caught by another layer");
  });
  test("layers: preview, gesture cancellation, split release, old picker replay and atomic save validation", function () {
    var h = valley(), g = h.g, w = h.game;
    h.place(80, 80, "WATER"); tap(h, 80, 80); tap(h, 70, 60); button(h, "undo");
    h.mouse(120, 49); h.down(0); h.mouse(110, 55); h.mouse(120, 49); h.up();
    check(g.layerTool.pins.length === 1, "drag placed a pin");
    h.down(0); var doc = h.saveDoc(); h.up();
    var sc = h.scenario(), up = sc.ops.filter(o => o.op === "up").at(-1);
    var copy = valley(); copy.load(doc); copy.game.sandRelease(copy.g, up.args.act);
    check(!copy.g.layerPress && copy.hash() === h.hash() && H.open().replay(sc).matches, "keyframe release");
    button(h, "build");
    for (var corrupt of [s => s.works[0].cells[2]++, s => s.works[0].liquid = 0, s => s.works[0].layer = "game",
      s => { s.works[0].built = 0; s.works[0].pulse = 1; },
      s => s.works[0].pulse = -1, s => s.layerTool.selected = 10, s => s.works[0].cells = [271, 272, 273, 274, 275]]) {
      var bad = h.saveDoc(), rejected = false, before = h.hash();
      corrupt(bad.state);
      try { h.load(bad); } catch { rejected = true; }
      check(rejected && before === h.hash(), "accepted or partially loaded a bad line");
    }
    var damaged = h.saveDoc(), doc = h.saveDoc();
    damaged.state.works[0].cells[1] += 5;
    doc.keyframes = [{ state: damaged.state }, { state: doc.state }];
    copy.load(doc);
    check(!copy.checkpointList.some(c => c.id === "kf0") && copy.checkpointList.some(c => c.id === "kf1"), "offered a broken checkpoint");
    button(h, "remove");
    w.saveLoad(g, h.saveDoc(), { keepPointer: true });
    button(h, "remove");
    check(g.works?.length === 1 && g.layerTool.confirm, "browser loaded an armed removal");
    h.key("escape"); h.key("escape"); check(!g.layerTool && w.curOn(g), "Escape didn't return to Game");
    var old = H.open(); old.select("HAND"); old.key("arrowdown");
    var prior = old.scenario(); prior.picks.pop(); delete prior.ops.at(-1).args.sel;
    var play = H.open(); play.replay(prior);
    check(play.pick[play.g.sel].name === "CURSOR", "old list wrapped to PIPES");
  });
  test("layers: replaying a cancelled first press and a pre-Pipes picker step preserves tool state", function () {
    var h = valley();
    h.mouse(100, 100); h.down(0);
    var saved = h.saveDoc();
    h.key("escape"); h.up();
    var copy = valley();
    copy.load(saved);
    for (var op of h.scenario().ops.slice(-2)) copy._apply(op);
    check(h.game.layerOn(h.g) && copy.hash() === h.hash(), "Escape exited instead of cancelling the press");
    for (var wheel of [true, false]) {
      var old = H.open({ seed: 6, gw: 1088 });
      old.pick.pop(); old.select("CURSOR"); old.set("g.cur", { k: "p", id: 1 }); old.set("g.curFollow", true);
      old.mouse(-20, 50);
      if (wheel) old.wheel(-1); else old.key("arrowup");
      old.step(5);
      var play = H.open();
      check(play.replay(old.scenario()).matches && play.pick[play.g.sel].name === "HAND" &&
        play.g.cur?.id === 1 && play.g.curFollow, "a brush absent from the recording interrupted Follow");
    }
  });
  test("layers: full-length pressure, offscreen pins, adjacent routes and targeted editing", function () {
    var h = valley(1088), w = h.game, g = h.g;
    h.key("p"); h.place(10, 140, "WATER");
    tap(h, 10, 140); tap(h, 1010, 100); tap(h, 3, 100); button(h, "build");
    var line = g.works[0];
    check(line.cells.length === 2048 && line.cells.at(-1) === h.i(3, 100), "wrong column or length");
    for (var i = 0; i < 24; i++) w.layerStep(g);
    check(h.at(3, 100) === w.MAT.WATER && !h.at(10, 140), "long route stalled");
    button(h, "pipe"); h.place(10, 130, "OIL"); tap(h, 10, 130);
    tap(h, 100, 95); check(g.layerTool.pins.length === 1 && g.layerNote, "crossed another line");
    tap(h, 100, 130); button(h, "build");
    tap(h, 50, 135); var first = g.layerTool.selected;
    tap(h, 50, 135); check(first !== g.layerTool.selected, "could not cycle parallel lines");
    h.select("GLASS"); h.select("PIPES"); check(!g.layerTool, "kept old selection");
    h.key("r"); check(!g.works && !g.workSerial, "new valley inherited lines");
  });
  test("layers: a fresh tap cuts the nearest parallel pipe, only a repeated tap cycles", function () {
    var h = valley(), g = h.g;
    for (var y of [65, 66, 67]) {
      button(h, "pipe");
      h.place(10, y, "WATER"); tap(h, 10, y); tap(h, 70, y); button(h, "build");
    }
    button(h, "clear");
    h.tap(40, 65); h.tap(40, 66);   /* exact centres of the painted pixels */
    button(h, "cut");
    check(g.works[1].cut === 30 && g.works[2].cut === -1, "cut a neighbour");
    var copy = valley(); copy.load(h.saveDoc());
    copy.tap(40, 66);
    check(copy.g.layerTool.selected !== g.works[1].id, "lost cycle on restore");
  });
  test("layers: one route search considers all open orders and skips claimed jobs", function () {
    var h = gap(), w = h.game, g = h.g;
    for (var y of [40, 50, 60, 99]) {
      button(h, "pipe");
      h.place(42, y, "WATER"); tap(h, 42, y); tap(h, 65, y); button(h, "order");
    }
    var a = person(h, 12), b = person(h, 21);
    var count = h.eval("var searches = 0, realSearch = navFind; navFind = function(...args) { searches++; return realSearch(...args); }; () => searches");
    check(w.layerPick(g, a) && a.task.work === g.works[3].id && !w.layerPick(g, b), "wrong job or duplicate");
    check(count() === 2, "repeated a search for each order");
    a.task.t = w.INSTALL_TIMEOUT;
    w.layerInstall(g, a, a.task);
    check(!a.task && !w.layerWorker(g, g.works[3]) && a.workRetry > g.tick && !w.layerPick(g, a), "no timeout or backoff");
    g.tick = a.workRetry;
    check(w.layerPick(g, a), "never retried the timed out order");
  });
  test("layers: touch toolbar moves off a high outlet, cancelled gestures, pan and right button never paint", function () {
    var h = valley(1088), w = h.game, g = h.g, events = {};
    h.eval("TOUCH_UI = true; layoutFit(320, 544)");
    h.cam(75); h.place(120, 110, "WATER");
    var cv = h.eval("cv");
    cv.addEventListener = h.loaded.window.addEventListener = (name, fn) => { events[name] = fn; };
    cv.getBoundingClientRect = () => ({ left: 0, top: 0, width: w.VW, height: w.VH });
    w.initInput();
    function press(type, x, y, id = 1, btn = 0) {
      events[type]({ type, pointerId: id, pointerType: btn ? "mouse" : "touch", button: btn, clientX: x, clientY: y, preventDefault() {} });
    }
    function click(x, y, button = 0) { press("pointerdown", x, y, 1, button); press("pointerup", x, y, 1, button); }
    function control(action) {
      var bar = w.layerBar(g), b = bar.buttons.find(b => b.action === action);
      check(b && b.w >= 40 && b.h >= 28 && b.x >= 0 && b.x + b.w <= w.VW && bar.y + bar.h < w.PLAY_B, "bad control " + action);
      click(b.x + b.w / 2, b.y + b.h / 2);
    }
    var x = 90, y = 110 * 2 + w.PLAY_Y;
    click(x, y, 2); check(h.at(120, 110) && !g.layerTool, "right button edited Game");
    press("pointerdown", x, y); press("pointercancel", x, y);
    press("pointerdown", x, y); press("pointerdown", x + 5, y, 2);
    press("pointerup", x, y); press("pointerup", x + 5, y, 2);
    press("pointerdown", x, y); events.blur();
    check(!g.layerTool && !g.layerPress, "cancel left a pin");
    click(x, y); control("dock"); click(120, w.PLAY_Y + 16); control("build");
    check(g.works[0].cells.at(-1) === h.i(135, 8), "toolbar swallowed the outlet");
    control("cut"); check(g.works[0].cut >= 0, "could not cut");
    var hash = h.hash();
    for (var [width, height] of [[320, 544], [390, 820], [844, 366]]) {
      w.layoutFit(width, height); w.gameDraw(g, w.ctx);
      check(h.hash() === hash, "drawing changed state");
    }
    control("cut"); control("game"); check(w.curOn(g), "Game didn't leave the editor");
  });
};
