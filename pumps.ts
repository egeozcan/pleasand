/* A hose has two fixed ends in the valley. It carries a whole cell at
   a time, including its heat and colour, and stores nothing in between. */
"use strict";

interface PumpIntake { inlet: number; liquid: number }
interface Pump extends PumpIntake { outlet: number; number: number; last: number }
interface Game {
  pumps?: Pump[];
  pumpDraft?: PumpIntake;
  pumpPress?: { x: number; y: number; mx: number; my: number; moved: boolean };
  pumpNote?: { message: string; until: number };
}
var PUMP_LIMIT = 4, PUMP_SPACE = 12, PUMP_HIT = 6, PUMP_SNAP = 4;

function pumpDistance(g: Game, a: number, b: number) {
  return (a % g.gw - b % g.gw) ** 2 + (Math.floor(a / g.gw) - Math.floor(b / g.gw)) ** 2;
}
function pumpValidate(g: Game) {
  var ends: number[] = [], ids = new Set<number>();
  function end(j: number) {
    if (!Number.isInteger(j) || j < 0 || j >= g.m.length || ends.some(i => pumpDistance(g, i, j) < PUMP_SPACE ** 2))
      throw Error("Invalid pump endpoint.");
    ends.push(j);
  }
  function intake(p: PumpIntake) {
    if (!Number.isInteger(p?.liquid) || !LIQUID[p.liquid]) throw Error("Invalid pump liquid.");
    end(p.inlet);
  }
  if (g.pumps !== undefined) {
    if (!Array.isArray(g.pumps) || g.pumps.length > PUMP_LIMIT) throw Error("Invalid pump list.");
    for (var p of g.pumps) {
      intake(p); end(p.outlet);
      if (!Number.isInteger(p.number) || p.number < 1 || p.number > PUMP_LIMIT || ids.has(p.number) ||
          !Number.isInteger(p.last)) throw Error("Invalid pump.");
      ids.add(p.number);
    }
  }
  if (g.pumpDraft) {
    if (ids.size >= PUMP_LIMIT) throw Error("Too many pumps.");
    intake(g.pumpDraft);
  }
}
function pumpStep(g: Game) {
  for (var p of g.pumps) {
    if (g.m[p.outlet] !== MAT.EMPTY || g.m[p.inlet] !== p.liquid || sandBusy(g, p.inlet)) continue;
    sandSwap(g, p.inlet, p.outlet);
    p.last = g.tick;
  }
}

function pumpCancel(g: Game) {
  delete g.pumpPress; delete g.pumpDraft; delete g.pumpNote;
}
function pumpBegin(g: Game) {
  var j = cellAt(g);
  g.pumpPress = { x: j % g.gw, y: Math.floor(j / g.gw), mx: g.mx, my: g.my, moved: false };
  g.eaten = 1;
}
function pumpReleaseAct(g: Game) {
  var p = g.pumpPress;
  return p && !p.moved && curPick(g).tool === "pump" && inPlay(g) ? "pump:" + p.x + ":" + p.y : "pump:cancel";
}
function pumpNearby(g: Game, j: number, limitSquared: number) {
  var hit: Pump, best = limitSquared;
  for (var p of g.pumps || []) {
    var distance = Math.min(pumpDistance(g, j, p.inlet), pumpDistance(g, j, p.outlet));
    if (distance <= best && (!hit || distance < best)) { hit = p; best = distance; }
  }
  return hit;
}
function pumpSample(g: Game, x: number, y: number) {
  var nearest = -1, best = PUMP_SNAP ** 2 + 1;
  for (var row = Math.max(0, y - PUMP_SNAP); row <= Math.min(g.gh - 1, y + PUMP_SNAP); row++)
    for (var col = Math.max(0, x - PUMP_SNAP); col <= Math.min(g.gw - 1, x + PUMP_SNAP); col++) {
      var j = row * g.gw + col, distance = (row - y) ** 2 + (col - x) ** 2;
      if (distance < best && LIQUID[g.m[j]] && !sandBusy(g, j)) { nearest = j; best = distance; }
    }
  return nearest;
}
function pumpTap(g: Game, act: string) {
  if (act === "pump:cancel") return;
  var [, x, y] = act.split(":").map(Number);
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x >= g.gw || y < 0 || y >= g.gh) return;
  var j = y * g.gw + x, draft = g.pumpDraft, pumps = g.pumps || [];
  function note(message: string) { g.pumpNote = { message, until: g.t + 2.5 }; }
  function crowded(end: number) {
    if ((draft && pumpDistance(g, draft.inlet, end) < PUMP_SPACE ** 2) || pumpNearby(g, end, PUMP_SPACE ** 2 - 1)) {
      note("Too close · leave " + PUMP_SPACE + " cells between ends");
      return true;
    }
    return false;
  }
  delete g.pumpNote;
  if (draft) {
    if (pumpDistance(g, draft.inlet, j) <= PUMP_HIT ** 2) { pumpCancel(g); return; }
    if (crowded(j)) return;
    if (g.m[j] !== MAT.EMPTY) return note("Tap empty air for the spout");
    var number = 1;
    while (pumps.some(p => p.number === number)) number++;
    pumps.push({ ...draft, number, outlet: j, last: -100 });
    g.pumps = pumps;
    delete g.pumpDraft;
    note(g.paused ? "Paused · PLAY to pump" : "Plug the arrow with GLASS · erase to restart");
    return;
  }
  var hit = pumpNearby(g, j, PUMP_HIT ** 2);
  if (hit) {
    pumps.splice(pumps.indexOf(hit), 1);
    if (!pumps.length) delete g.pumps;
    return note("Removed " + MAT_NAME[hit.liquid] + " pump");
  }
  if (pumps.length >= PUMP_LIMIT) return note("Four pumps · tap an end to remove one");
  var inlet = pumpSample(g, x, y);
  if (inlet < 0) return note("Pour WATER first · then tap the pool");
  if (crowded(inlet)) return;
  g.pumpDraft = { inlet, liquid: g.m[inlet] };
}
function pumpPrompt(g: Game) {
  if (g.pumpNote?.until > g.t) return g.pumpNote.message;
  if (g.pumpDraft) return MAT_NAME[g.pumpDraft.liquid] + " · tap sky for spout or intake to cancel";
  if (g.pumps?.length === PUMP_LIMIT) return "Four pumps · tap an end to remove one";
  if (g.pumps?.length) return "Tap liquid to add · tap an end to remove";
  return "Tap a pond, then sky to make a waterfall";
}

function pumpGuides(g: Game) {
  return curPick(g).tool === "pump" && !g.moreOpen && !g.pop && !(tuiOn() && (TUI.open || TUI.pan));
}
function drawPumps(g: Game, c: CanvasRenderingContext2D) {
  var selected = pumpGuides(g), gold = "#ffda69", dark = "#080f1c";
  var labels: { x: number; y: number; width: number }[] = [];
  function point(j: number) { return { x: scrX(j % g.gw), y: scrY(Math.floor(j / g.gw) + .5) }; }
  function mark(j: number, inlet: boolean, colour: string, label: string, problem: boolean) {
    var { x, y } = point(j);
    if (x < PANEL || x >= VW) return;
    if (inlet) {
      box(c, x - 5, y - 4, 10, 8, dark);
      box(c, x - 4, y - 3, 8, 6, colour);
      for (var k = -2; k <= 2; k += 2) rct(c, x + k, y + 2, 1, 2, colour);
    } else {
      /* Point up from below when the spout is against the ceiling. */
      var dir = y < PLAY_Y + 7 ? 1 : -1;
      rct(c, x - 4, y + dir * 6 - 1, 9, 3, dark);
      rct(c, x - 3, y + dir * 6, 7, 1, colour);
      for (var i = 0; i < 3; i++) rct(c, x - 2 + i, y + dir * (4 - i), 5 - 2 * i, 1, colour);
    }
    if (!selected) return;
    if (problem) {
      for (var n = -3; n <= 3; n++) {
        rct(c, x - n, y + n, 2, 1, "#ff8074");
        if (!inlet) rct(c, x + n, y + n, 2, 1, "#ff8074");
      }
    }
    c.font = "bold 7px " + UI_FONT;
    var width = Math.ceil(c.measureText(label).width) + 6, tx = clamp(x - width / 2, PANEL + 2, VW - width - 2);
    var top = y > PLAY_Y + 90;
    var ty = top ? y - 20 : y + 8;
    while (labels.some(l => tx < l.x + l.width && tx + width > l.x && Math.abs(ty - l.y) < 11))
      ty += top ? -11 : 11;
    labels.push({ x: tx, y: ty, width });
    rct(c, tx, ty, width, 10, "#080f1ced");
    txt(c, label, tx + 3, ty + 8, 7, problem ? "#ff9f91" : gold, "left", true);
  }
  c.save();
  if (selected) {
    c.setLineDash([3, 3]); c.lineWidth = 1;
    for (var p of g.pumps || []) {
      var a = point(p.inlet), b = point(p.outlet);
      c.strokeStyle = "#b5dfff99";
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
      if (g.tick - p.last < 10) {
        var t = (g.tick % 32) / 32;
        var x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
        rct(c, x - 2, y - 2, 4, 4, "#e1f4ff"); rct(c, x - 1, y - 1, 2, 2, SAND_SHADES[p.liquid][0]);
      }
    }
    if (g.pumpDraft && inPlay(g)) {
      var a = point(g.pumpDraft.inlet);
      c.strokeStyle = gold; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(g.mx, g.my); c.stroke();
    }
    c.setLineDash([]);
  }
  for (var p of g.pumps || []) {
    var recent = g.tick - p.last < 10;
    var blocked = !recent && g.m[p.outlet] !== MAT.EMPTY;
    var dry = !recent && (g.m[p.inlet] !== p.liquid || sandBusy(g, p.inlet));
    mark(p.inlet, true, "#8de1ff", p.number + (dry ? " · waiting for " + MAT_NAME[p.liquid] : ""), dry);
    mark(p.outlet, false, gold, p.number + (blocked ? " · clear outlet" : ""), blocked);
  }
  if (selected && g.pumpDraft) mark(g.pumpDraft.inlet, true, gold, MAT_NAME[g.pumpDraft.liquid], false);
  c.restore();
}
