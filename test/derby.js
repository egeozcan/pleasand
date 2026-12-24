"use strict";
var H = require("../harness");
module.exports = function (test, check) {
  function course(n = 2, x = 100) {
    var h = H.open({ seed: 6, gw: 272 });
    h.key("c"); h.key("p");
    h.set("g.ducks", []); h.set("g.peasants", []); h.set("g.popGoal", 0); h.set("g.did", 0);
    h.fill(0, 100, 272, 5, "STONE");
    for (var i = 0; i < n; i++) h.spawnDuck(x, 99, { kind: i });
    h.select("CURSOR"); h.tap(x, 97); h.step(1);
    return h;
  }
  function press(h, name) {
    var b = h.g.curCard.btns.find(b => b.act.startsWith("cur:" + name + ":"));
    check(b && !b.dim, "could not tap " + name);
    h.tap((b.x + b.w / 2 - h.PANEL) / h.CELL - .5, (b.y + b.h / 2 - h.PLAY_Y) / h.CELL - .5);
  }
  test("derby: card starts a race, rematch regroups the straggler, save and replay keep the return leg", function () {
    var h = course(), g = h.g;
    press(h, "raceR"); h.step(5);
    check(g.derby.flag === 160 && g.derby.entries.length === 2 && g.ducks[0].x === 100, "paused start");
    h.key("p"); h.step(287);
    check(g.derby.winner === 2 && g.ducks[0].x < 140 && !g.ducks[1].derbyBest, "runner did not win");
    press(h, "rematch"); h.step(60);
    check(g.derby.phase === "gathering" && g.ducks[1].x === 160, "did not wait for paddler");
    var other = H.open({ seed: 3, gw: 272 });
    other.load(h.saveDoc());
    h.step(120); other.step(120);
    check(other.hash() === h.hash() && g.derby.phase === "racing" && g.derby.flag === 100, "regroup lost on load");
    h.step(290);
    check(g.derby.winner === 2 && g.ducks.every(d => d.derbyLast.includes("#2")), "no return result");
    press(h, "newRace");
    check(!g.derby && H.open().replay(h.scenario()).matches, "derby replay diverged");
  });
  test("derby: a flooded course changes the winner, a real seed gives a temporary boost", function () {
    var h = course(), g = h.g;
    press(h, "raceL"); h.key("p"); h.step(30);
    check(g.ducks[0].x > g.ducks[1].x, "runner was not leading");
    h.fill(0, 97, 272, 3, "WATER"); h.step(300);
    check(g.derby.winner === 1, "the faster swimmer never overtook the runner");
    h = course(1); g = h.g;
    press(h, "raceR"); h.key("p"); h.step(1); press(h, "feed");
    var seeds = () => g.m.filter(m => m === h.mat.SEED).length;
    check(seeds() > 0, "feed dropped nothing");
    h.step(35);
    var racer = g.derby.entries[0];
    check(racer.boost > g.tick && seeds() < 4, "no seed eaten");
    h.step(130);
    check(racer.boost <= g.tick, "permanent boost");
    h.step(300);
    check(g.ducks[0].derbyBest < 60 / .13 / 60, "boost did not improve solo time");
  });
  test("derby: the course retries after a wall or hot step, times out and releases on STOP or CLEAR", function () {
    var h = course(1), g = h.g, w = h.game;
    h.fill(105, 90, 1, 10, "STONE"); press(h, "raceR"); h.key("p"); h.step(90);
    check(g.derby.entries[0].blocked.includes("wall") && g.ducks[0].x < 105, "flew through the wall");
    var lines = [];
    w.derbyLines(g, g.ducks[0], s => lines.push(s));
    check(lines.filter(s => s.includes("wall")).length === 1, "wall hint missing or repeated");
    h.fill(105, 90, 1, 8, "EMPTY"); h.place(105, 98, "TORCH");
    w.derbyMove(g, g.ducks[0]);
    check(g.derby.entries[0].blocked.includes("unsafe"), "missed heat on the step");
    h.fill(105, 90, 1, 10, "EMPTY"); h.step(460);
    check(g.derby.phase === "result", "could not resume after repair");
    w.curDo(g, "cur:rematch:d:1"); w.curDo(g, "cur:stopRace:d:1");
    check(!g.derby, "stop left a race");
    h = course(1); g = h.g; h.fill(105, 90, 1, 10, "STONE");
    press(h, "raceR"); h.key("p"); h.key("a"); h.key("a"); h.step(225);
    check(!g.derby && g.feed.some(f => /Time up/.test(f.text)), "no 4x timeout");
    h.game.curDo(g, "cur:raceL:d:1"); check(g.derby, "no new race");
    h.key("c"); check(!g.derby, "clear kept the race");
  });
  test("derby: touch card, visit, folded invitation, bad save and regroup timeout", function () {
    var h = course(), w = h.game, g = h.g;
    g.ducks[0].state = "fly";
    var target = w.duckRows(g).find(r => r.key === "adult").target;
    check(target.id === 2, "visit chose an airborne bird");
    w.curDo(g, "cur:visit:d:2"); h.select("DUCK"); h.step(1);
    check(g.curCard.fold && g.curCard.lines[0].t.includes("+"), "no rival hint");
    g.ducks[0].state = "walk"; h.select("CURSOR"); h.eval("TOUCH_UI = true");
    for (var [width, height] of [[320, 544], [844, 366]]) {
      w.layoutFit(width, height); g.curCard = null; h.step(1);
      var c = g.curCard, b = c.btns.find(b => b.label === "RACE →");
      check(c.x >= w.PANEL && c.x + c.w <= w.VW && c.y + c.h <= w.PLAY_B && b.h >= 20, "bad touch card");
      check(w.curActAt(g, b.x + b.w / 2, b.y + b.h / 2) === "cur:raceR:d:2", "wrong tap action");
    }
    w.curDo(g, "cur:raceR:d:2"); h.key("p"); h.step(286);
    var doc = h.saveDoc(), rejected = false;
    doc.state.derby.entries[1].id = 2;
    try { h.load(doc); } catch { rejected = true; }
    check(rejected && g.derby.winner === 1, "bad race displaced the world");
    w.curDo(g, "cur:rematch:d:2"); h.fill(145, 90, 2, 10, "STONE"); h.step(600);
    check(!g.derby && g.feed.some(f => f.text.includes("Regroup failed")), "stuck regroup never released");
  });
  test("derby: tapping either side of a + while paused adds a ready rival and replays the invitation", function () {
    for (var offset of [-1, 2]) {
      var h = course(1), g = h.g, w = h.game;
      h.select("DUCK"); h.step(1);
      h.tap(109, 96.5 + offset / h.CELL);
      check(g.ducks[1].y === 99 && !w.derbyWait(g, g.ducks[1]), "tap missed the bank");
      h.select("CURSOR"); h.step(1); press(h, "raceR");
      check(g.derby.entries.length === 2, "rival left behind");
      var sc = h.scenario();
      check(sc.ops.some(o => o.args.act === "cur:rival:d:1:109") && H.open().replay(sc).matches, "invitation did not replay");
    }
  });
  test("derby: bibs and the winner stay in view when the track is near the ceiling", function () {
    var h = course(), w = h.game, g = h.g, seen = [];
    h.fill(0, 7, 272, 2, "STONE");
    for (var d of g.ducks) d.y = 6;
    press(h, "raceR");
    w.ctx.fillText = (s, x, y) => { if ([1, 2, "★"].includes(s)) seen.push(y); };
    w.drawDerby(g, w.ctx);
    check(seen.length === 2 && Math.abs(seen[0] - seen[1]) >= 10, "bibs overlapped");
    h.key("p"); h.step(286); w.drawDerby(g, w.ctx);
    check(seen.length === 3 && seen.every(y => y >= w.PLAY_Y + 7 && y < w.PLAY_B), "clipped label");
  });
  test("derby: an edge swimmer cannot start an invalid course or join another duck", function () {
    var h = course(1, 3), w = h.game, g = h.g;
    h.fill(0, 95, 10, 5, "WATER");
    h.select("DUCK"); h.mouse(3, 96.5); h.down(0); h.step(1); h.mouse(1, 96.5); h.up(); h.key(".");
    check(g.ducks[0].x < 1 && g.ducks[0].state === "swim", "throw missed the edge");
    w.curDo(g, "cur:raceR:d:1");
    check(!g.derby, "allowed an invalid start");
    h.spawnDuck(8, 95);
    check(w.derbyGuests(g, g.ducks[1]).length === 1, "invited an edge swimmer");
    h.load(h.saveDoc());
  });
  test("derby: invitations avoid grabs and a frightened swimmer retires even on immediate landing", function () {
    var h = course(1), w = h.game, g = h.g, d = g.ducks[0];
    h.spawnDuck(113.75, 99);
    check(w.derbySpots(g, d, 1).join() === "91", "right + would grab another duck");
    press(h, "raceR");
    h.fill(0, 94, 272, 6, "WATER"); d.y = 95.64; d.state = "swim";
    w.ducksScare(g, 100, 95, 5); w.ducksStep(g);
    check(!g.derby && d.derbyLast.includes("retired"), "scared swimmer stayed in race");
  });
  test("derby: changing a waiting finalist's footing counts only safe arrivals and ends an unsafe regroup", function () {
    var h = course(1), w = h.game, g = h.g;
    press(h, "raceR"); h.key("p"); h.step(462); w.curDo(g, "cur:rematch:d:1");
    h.place(160, 100, "TORCH");
    check(w.derbyStatus(g, g.ducks[0]).includes("0/1"), "unsafe arrival counted");
    h.step(1);
    check(!g.derby && g.feed.some(f => f.text.includes("Regroup failed")), "unsafe rematch continued");
  });
  test("derby: guests, ties, invitations and retirements obey the same rules in both directions", function () {
    var h = course(1, 61), w = h.game, g = h.g, d = g.ducks[0];
    check(!w.derbyWhy(g, d, "raceL") && w.derbySpots(g, d, 1).length === 2, "cannot finish at the boundary");
    h.spawnDuck(69, 99); h.spawnDuck(61, 99); h.spawnDuck(55, 99); h.spawnDuck(64, 99); h.spawnDuck(45, 99);
    var birds = g.ducks;
    birds[4].baby = true;
    check(w.derbyWhy(g, birds[4], "raceR") && w.derbySpots(g, d, 3).length === 0, "baby raced or invitation grabs a bird");
    press(h, "raceL");
    check(g.derby.entries.map(e => e.id).join() === "1,3,4,2", "wrong bib order");
    w.duckGrab(g, birds[1]); w.dTakeOff(g, birds[3], true);
    h.key("p"); h.step(462);
    check(g.derby.entries.length === 2 && g.derby.winner === 1 && d.x === 1, "tie, edge or retirement failed");
    check(w.derbyWhy(g, d, "raceL"), "off-map start allowed");
    w.curDo(g, "cur:rematch:d:1");
    w.dDie(g, d, "zap"); check(!g.derby, "lost a finalist but rematch continued");
  });
};
