/* A duck derby takes over only the birds' choice of heading. The pond,
   their feet, the food and anything that might scare them are still real. */
"use strict";

interface DerbyEntry {
  id: number; bib: number; boost: number; blocked: string; crossing?: number;
}
interface Derby {
  phase: "racing" | "gathering" | "result";
  start: number; flag: number; since: number; entries: DerbyEntry[];
  winner?: number; time?: number; multiple: boolean;
}
interface Game { derby?: Derby }
interface Duck { derbyLast?: string; derbyBest?: number }
var DERBY_LENGTH = 60, DERBY_RADIUS = 12;

function derbyValidate(g: Game) {
  var r = g.derby;
  if (!r || !["racing", "gathering", "result"].includes(r.phase) || !Array.isArray(r.entries) ||
      r.entries.length < 1 || r.entries.length > 4 || !Number.isInteger(r.since) ||
      ![r.start, r.flag].every(x => Number.isFinite(x) && x >= 1 && x <= g.gw - 2) ||
      Math.abs(Math.abs(r.start - r.flag) - DERBY_LENGTH) > 1e-8 ||
      r.entries.some(e => !Number.isInteger(e?.id) || !Number.isInteger(e.bib) || e.bib < 1 || e.bib > 4 ||
        typeof e.blocked !== "string" || !Number.isInteger(e.boost) ||
        (e.crossing != null && !(Number.isFinite(e.crossing) && e.crossing >= 0 && e.crossing <= 1))) ||
      new Set(r.entries.map(e => e.id)).size !== r.entries.length ||
      new Set(r.entries.map(e => e.bib)).size !== r.entries.length) throw Error("Invalid duck derby.");
}

function derbyActive(g: Game) { return g.derby && g.derby.phase !== "result"; }
function derbyEntry(g: Game, d: Duck) { return g.derby?.entries.find(e => e.id === d.id); }
function derbyDuck(g: Game, e: DerbyEntry) { return g.ducks.find(d => d.id === e.id && !d.dead); }
function derbySkill(d: Duck) { return d.id % 2 ? "paddler" : "runner"; }
function derbyDanger(g: Game, x: number, y: number) {
  for (var k = -2; k <= 1; k++) if (dNasty(g, x, y + k)) return true;
  return false;
}
function derbyWait(g: Game, d: Duck) {
  if (!d || d.dead) return "gone";
  if (d.baby) return "ducklings follow";
  if (d.ride || d.state === "held") return "in hand";
  if (d.x < 1 || d.x > g.gw - 2) return "move away from valley edge";
  if (d.fire) return "on fire";
  if (d.stuck || dBlocked(g, d.x, d.y)) return "buried";
  if (d.state !== "walk" && d.state !== "swim") return "wait for landing";
  var x = Math.floor(d.x), y = Math.floor(d.y);
  if (derbyDanger(g, x, y)) return "too hot or unsafe";
  if (!dGround(g, x, y) && !LIQUID[pCell(g, x, y)] && !LIQUID[pCell(g, x, y + 1)]) return "wait for landing";
  return "";
}
function derbyAtFlag(g: Game, d: Duck) { return d?.x === g.derby.flag && !derbyWait(g, d); }
function derbyGuests(g: Game, d: Duck) {
  function distance(q: Duck) { return (d.x - q.x) ** 2 + (d.y - q.y) ** 2; }
  var others = g.ducks.filter(q => q !== d && distance(q) <= DERBY_RADIUS ** 2 && !derbyWait(g, q));
  others.sort((a, b) => distance(a) - distance(b) || a.id - b.id);
  return [d, ...others.slice(0, 3)];
}
var DERBY_ACTIONS = new Map<string, (g: Game, d: Duck, what: string) => void>([
  ["raceL", derbyStart], ["raceR", derbyStart], ["rematch", derbyStart],
  ["newRace", g => derbyStop(g, "")], ["stopRace", g => derbyStop(g, "Race stopped.")]
]);
function derbyWhy(g: Game, d: Duck, what: string) {
  if (what === "stopRace") return derbyActive(g) ? null : "no race";
  if (what === "rematch" || what === "newRace")
    return g.derby?.phase === "result" && derbyEntry(g, d) ? null : "no result";
  if (derbyActive(g)) return "another race is on";
  var flag = d.x + (what === "raceL" ? -DERBY_LENGTH : DERBY_LENGTH);
  return derbyWait(g, d) || (flag < 1 || flag > g.gw - 2 ? "valley edge" : null);
}
function derbyStop(g: Game, message: string) {
  delete g.derby;
  g.curCard = null;
  if (message) feed(g, message, "#ffda85", "derby");
}
function derbyStart(g: Game, d: Duck, what: string) {
  var rematch = what === "rematch", old = g.derby;
  var birds = rematch ? old.entries.map(e => derbyDuck(g, e)) : derbyGuests(g, d);
  if (birds.some(q => derbyWait(g, q))) {
    derbyStop(g, "Cannot regroup. Pick a settled duck for a new race.");
    return;
  }
  var entries = birds.map((q, i) => {
    q.idle = q.dab = 0; q.seed = null;
    return { id: q.id, bib: rematch ? old.entries[i].bib : i + 1, boost: 0, blocked: "" };
  });
  g.derby = { phase: rematch ? "gathering" : "racing", entries, multiple: entries.length > 1, since: g.tick,
    start: rematch ? old.start : d.x, flag: rematch ? old.flag : d.x + (what === "raceL" ? -DERBY_LENGTH : DERBY_LENGTH) };
  g.curCard = null;
}
function derbyOut(g: Game, d: Duck, why: string) {
  if (!derbyActive(g)) return;
  var r = g.derby, e = derbyEntry(g, d);
  if (!e) return;
  if (r.phase === "gathering") { derbyStop(g, "Regroup failed. Pick a duck to try again."); return; }
  d.derbyLast = "#" + e.bib + " retired · " + why;
  r.entries.splice(r.entries.indexOf(e), 1);
  feed(g, d.derbyLast, "#ffd695", "retired" + e.bib, d);
  if (!r.entries.length) derbyStop(g, "No racers left. Try a new course.");
}

/* Called after falling or floating has had its say. Only a successful
   racing stride can cross the flag. Carrying a duck never wins a race. */
function derbyMove(g: Game, d: Duck) {
  var e = derbyEntry(g, d);
  if (!e) return false;
  e.blocked = "";
  dPeck(g, d);
  if (d.idle > 0) { d.idle--; return true; }
  var dx = g.derby.flag - d.x;
  if (!dx) return true;
  d.dir = Math.sign(dx);
  var preferred = (d.state === "swim") === (derbySkill(d) === "paddler");
  var speed = (preferred ? .21 : .13) * (e.boost > g.tick ? 1.5 : 1);
  var left = Math.abs(dx);
  if (dStepX(g, d, Math.min(speed, left), e) && left <= speed) {
    d.x = g.derby.flag;
    e.crossing = left / speed;
  }
  return true;
}
function derbySettle(g: Game) {
  var r = g.derby, first: DerbyEntry, ready = 0;
  /* Retirements can remove an entry, so walk backwards. */
  for (var i = r.entries.length - 1; i >= 0; i--) {
    var e = r.entries[i], d = derbyDuck(g, e);
    if (!d) { r.entries.splice(i, 1); if (r.phase === "gathering") return derbyStop(g, "Regroup failed. A racer is gone."); continue; }
    var why = d.fire ? "on fire" : d.stuck ? "buried" : d.state === "fly" ? "flew away" :
      d.state === "thrown" ? "thrown" : d.state === "held" || d.ride ? "in hand" : "";
    if (why) { derbyOut(g, d, why); if (!g.derby) return; continue; }
    if (r.phase === "gathering") {
      if (derbyDanger(g, Math.floor(d.x), Math.floor(d.y))) return derbyStop(g, "Regroup failed. Move the ducks to safety.");
      if (derbyAtFlag(g, d)) ready++;
    }
    if (e.crossing != null && (!first || e.crossing <= first.crossing)) first = e;
  }
  var age = g.tick - r.since;
  if (!r.entries.length) return derbyStop(g, "No racers left.");
  if (r.phase === "gathering") {
    if (ready === r.entries.length) {
      [r.start, r.flag] = [r.flag, r.start];
      r.phase = "racing"; r.since = g.tick;
      for (var e of r.entries) { e.boost = 0; delete e.crossing; }
      g.curCard = null;
    } else if (age >= 600) derbyStop(g, "Regroup failed. Clear a path to the flag.");
  } else if (first) {
    var winner = derbyDuck(g, first);
    r.phase = "result"; r.winner = first.bib; r.time = (age - 1 + first.crossing) / 60; r.since = g.tick;
    if (!r.multiple)
      winner.derbyBest = Math.min(winner.derbyBest || Infinity, r.time);
    var result = "#" + first.bib + " wins in " + r.time.toFixed(2) + "s";
    for (var e of r.entries) derbyDuck(g, e).derbyLast = result;
    feed(g, result + "! Pick a racer for REMATCH", "#ffda69", "derby", winner);
    g.curCard = null;
  } else if (age >= 900) derbyStop(g, "Time up! Clear a gap or try another course.");
}

/* Never put a + where a tap would grab another bird. */
function derbySpots(g: Game, d: Duck, count: number) {
  var spots: number[] = [];
  if (count >= 4 || g.ducks.length >= D_MAX || derbyWait(g, d)) return spots;
  var y = Math.floor(d.y);
  for (var x of [Math.floor(d.x) - 9, Math.floor(d.x) + 9]) {
    /* Include the four pixels on each side of the marker's centre. */
    if (x < 3 || x > g.gw - 4 || y < 4 || duckAt(g, x + .5, y - 2, 2 + 4 / CELL)) continue;
    if (!dBlocked(g, x, y) && !derbyDanger(g, x, y) &&
        (dGround(g, x, y) || LIQUID[pCell(g, x, y)] || LIQUID[pCell(g, x, y + 1)])) spots.push(x);
  }
  return spots;
}
/* A tap anywhere on the + puts the new duck's feet on the checked cell.
   Even half a cell too high would leave it ineligible while paused. */
function derbyRivalAct(g: Game, x: number, y: number) {
  if (g.cur?.k !== "d" || curPick(g).tool !== "duck" || derbyActive(g) || g.keys.alt ||
      x < PANEL || x >= VW || y < PLAY_Y || y >= PLAY_B || moreIn(g, x, y) || feedTabAt(g, x, y) ||
      (tuiOn() && (TUI.open || TUI.pan))) return null;
  var d = curGet(g);
  if (!d || Math.abs(y - scrY(Math.floor(d.y) - 2)) > 4.5) return null;
  for (var spot of derbySpots(g, d, derbyGuests(g, d).length))
    if (Math.abs(x - scrX(spot)) <= 4.5) return "cur:rival:d:" + d.id + ":" + spot;
  return null;
}
function derbyAddRival(g: Game, d: Duck, spot: number) {
  if (derbyActive(g) || !derbySpots(g, d, derbyGuests(g, d).length).includes(spot)) return;
  duckPlace(g, spot, Math.floor(d.y));
  g.curCard = null;
}
function derbyFold(g: Game, d: Duck) {
  if (d.baby) return dMood(d, g);
  if (derbyActive(g)) return derbyStatus(g, d);
  if (curPick(g).tool === "duck") {
    var count = derbyGuests(g, d).length;
    if (derbySpots(g, d, count).length) return "Tap + for a rival · " + count + " ready";
  }
  return "CURSOR opens race controls";
}
function derbyStatus(g: Game, d: Duck) {
  var r = g.derby, e = derbyEntry(g, d);
  if (r.phase === "gathering") {
    var n = r.entries.filter(q => derbyAtFlag(g, derbyDuck(g, q))).length;
    return "At flag " + n + "/" + r.entries.length + " · clear the way";
  }
  if (!e) return "Race underway · " + r.entries.length + " racing";
  return "#" + e.bib + " " + derbySkill(d) + " · " + (e.blocked || Math.ceil(Math.abs(d.x - r.flag)) + " left");
}
function derbyLines(g: Game, d: Duck, text) {
  var r = g.derby, e = derbyEntry(g, d), gold = "#ffda79";
  if (derbyActive(g)) {
    text(derbyStatus(g, d), gold);
    if (e?.boost > g.tick) text("Boost " + ((e.boost - g.tick) / 60).toFixed(1) + "s", "#7dffd0");
    else if (e?.blocked && r.phase === "gathering") text(e.blocked);
    else if (e && !e.blocked) text("FEED · a seed can boost speed");
  } else if (e) {
    text(d.derbyLast, gold);
    text("Regroup at flag · race back " + (r.flag > r.start ? "←" : "→"));
  } else {
    var why = derbyWait(g, d);
    if (why) text("Race · " + why);
    else {
      var n = derbyGuests(g, d).length;
      text("60 cells · " + derbySkill(d) + " · " + (n === 1 ? "solo" : n + " racers"), gold);
      text(n === 1 ? "Use DUCK nearby to add rivals" : "Seed can give a speed boost");
      if (derbyWhy(g, d, "raceL") || derbyWhy(g, d, "raceR")) text("Race away from the valley edge");
    }
    if (d.derbyLast) text(d.derbyLast);
  }
  if (Number.isFinite(d.derbyBest)) text("Solo best " + d.derbyBest.toFixed(2) + "s");
  if (g.paused) text("Paused · PLAY to run");
}
function derbyActs(g: Game, d: Duck) {
  if (derbyActive(g)) return [{ what: "stopRace", label: "STOP", full: "STOP  call off the derby" }];
  if (derbyEntry(g, d)) return [
    { what: "rematch", label: "REMATCH", full: "REMATCH  gather at the flag and race back" },
    { what: "newRace", label: "NEW RACE", full: "NEW RACE  choose a direction and invite nearby ducks" }
  ];
  return [
    { what: "raceL", label: "RACE ←", full: "RACE LEFT  nearby adults join in" },
    { what: "raceR", label: "RACE →", full: "RACE RIGHT  nearby adults join in" }
  ];
}

function drawDerby(g: Game, c: CanvasRenderingContext2D) {
  var r = g.derby, gold = "#ffda60";
  if (!derbyActive(g) && curPick(g).tool === "duck" && g.cur?.k === "d") {
    var host = curGet(g);
    if (host && !derbyWait(g, host)) {
      var guests = derbyGuests(g, host);
      c.strokeStyle = "#ffda6099";
      c.beginPath(); c.arc(scrX(host.x), scrY(host.y), DERBY_RADIUS * CELL, 0, Math.PI * 2); c.stroke();
      for (var q of guests) curBrackets(c, curScrBox(g, g.cur, q), gold);
      for (var spot of derbySpots(g, host, guests.length)) {
        var sx = scrX(spot), sy = scrY(Math.floor(host.y) - 2);
        rct(c, sx - 4, sy - 4, 9, 9, "#101826df");
        rct(c, sx - 3, sy, 7, 1, gold); rct(c, sx, sy - 3, 1, 7, gold);
      }
    }
  }
  if (!r || r.phase === "result" && g.tick - r.since >= 240) return;
  if (r.phase !== "result") {
    var flag = Math.round(scrX(r.flag)), edge = flag < PANEL || flag >= VW;
    let x = clamp(flag, PANEL + 1, VW - 2), y = PLAY_Y + 32;
    if (!edge) for (var j = PLAY_Y; j < PLAY_B; j += 5) rct(c, x, j, 1, 3, "#ffda6090");
    var left = x > VW - 16 ? x - 12 : x + 1;
    rct(c, left - 1, y - 1, 14, 11, "#101826");
    for (var i = 0; i < 12; i++) if ((i + (i >> 2)) % 2 === 0)
      rct(c, left + i % 4 * 3, y + (i >> 2) * 3, 3, 3, "#ffffff");
    if (edge) txt(c, flag < PANEL ? "←" : "→", left + 6, y + 19, 10, gold, "center", true);
  }
  var labels: { x: number; y: number }[] = [];
  for (var e of r.entries) {
    var d = derbyDuck(g, e);
    if (!d || d.x < g.camI - 5 || d.x > g.camI + SCR_GW + 5) continue;
    let x = clamp(Math.round(scrX(d.x)), PANEL + 6, VW - 7), feet = Math.round(scrY(d.y));
    var below = feet < PLAY_Y + 52;
    let y = below ? feet + 5 : feet - 21;
    if (r.phase === "result") {
      if (e.bib !== r.winner) continue;
      rct(c, x - 5, y - 1, 11, 11, "#302116");
      txt(c, "★", x, y + 8, 10, gold, "center", true);
      continue;
    }
    while (labels.some(p => Math.abs(x - p.x) < 14 && Math.abs(y - p.y) < 10)) y += below ? 10 : -10;
    labels.push({ x, y });
    var paddle = derbySkill(d) === "paddler", col = e.blocked ? "#ff8e79" : paddle ? "#82daff" : gold;
    rct(c, x - 6, y, 13, 9, "#081222");
    txt(c, e.bib, x - 2, y + 7, 7, col, "center", true);
    txt(c, e.blocked ? "!" : paddle ? "≈" : "»", x + 3, y + 7, 7, col, "center", true);
    if (e.boost > g.tick) for (var k = 0; k < 3; k++)
      rct(c, x - d.dir * (8 + ((g.tick + k) % 4)), scrY(d.y) - 2 * k, -5 * d.dir, 1, "#7dffd0");
  }
}
