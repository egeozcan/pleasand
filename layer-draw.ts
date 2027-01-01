/* Back ironwork sits behind the material pixels and the villagers.
   A cutaway in the PIPES tool shows even the buried elbows. */
"use strict";

function drawLayerPixels(g: Game, layer: OuterLayer, x0: number, x1: number) {
  function pixel(j: number, col: number) {
    if (j >= 0 && j < g.m.length && j % g.gw >= x0 && j % g.gw < x1 &&
        (layer === "foreground" || g.m[j] === MAT.EMPTY)) g.px[j] = col;
  }
  var shadow = hex32("#352838"), brass = hex32("#ffcc7c"), copper = hex32("#b46943"), light = hex32("#a4edff");
  var iron = hex32("#506679"), board = hex32("#8fb0bd");
  for (var w of g.works) {
    if (w.layer !== layer) continue;
    var fluid = w.kind === "pipe" ? hex32(SAND_SHADES[w.liquid][0], 1.4) : light;
    var cells = w.cells, lo = clamp(w.mount - (w.built >> 1), 0, cells.length - w.built);
    for (var i = 0; i < cells.length; i++) {
      var j = cells[i], x = j % g.gw;
      if (x < x0 || x >= x1) continue;
      if (i < lo || i >= lo + w.built) { if (i % 3 === 0) pixel(j, light); continue; }
      if (w.kind === "walk") {
        pixel(j, i % 6 === 0 ? shadow : layer === "background" ? board : brass);
        pixel(j + g.gw, i % 6 === 0 ? brass : shadow);
        if (i % 6 === 0) pixel(j + 2 * g.gw, copper);
        continue;
      }
      if (w.cut >= 0 && Math.abs(i - w.cut) <= 1) continue;
      var side = Math.abs((cells[i + 1] ?? cells[i - 1]) - j) === 1 ? g.gw : 1;
      if (side > 1 || x) pixel(j - side, i % 10 ? copper : brass);
      if (side > 1 || x < g.gw - 1) pixel(j + side, shadow);
      pixel(j, w.pulse && i === w.pulse ? light : w.pulse && Math.abs(w.pulse - i) < 4 ? fluid : i % 10 === 0 ? brass : iron);
    }
  }
}

function pipeStatus(g: Game, w: PipeRun) {
  /* Right after a stroke the empty inlet and full spout are evidence of flow. */
  if (w.last === g.tick && !w.shut && w.cut === -1 && !g.m[w.cells[0]] && g.m[w.cells.at(-1)] === w.liquid) return "";
  return pipeStop(g, w);
}
function layerPrompt(g: Game, t: LayerTool) {
  if (g.layerNote?.until > g.t) return g.layerNote.message;
  var w = layerWork(g, t.selected);
  if (w) {
    var tag = "#" + w.id + " " + (w.kind === "pipe" ? MAT_NAME[w.liquid] : "WALK") + " · ";
    if (t.confirm) return "Remove " + tag + "tap Confirm";
    if (!layerComplete(w)) {
      var worker = layerWorker(g, w);
      return tag + (g.paused ? "Paused" : worker ? worker.name + " · " + Math.floor(w.built * 100 / w.cells.length) + "%" :
        "Waiting for a builder in reach");
    }
    if (w.kind === "walk") return tag + (walkReady(g, w) ? "Open for crossing" : "Check banks and headroom");
    return tag + (pipeStatus(g, w) || (g.paused ? "Paused · play to pump" : "Pumping →"));
  }
  if (t.mode === "edit") return "Tap a line to inspect · tap again to cycle";
  if (t.pins.length >= 2) {
    var problem = layerProblem(g, t, layerRoute(g, t.pins));
    if (problem) return problem;
    return t.mode === "pipe" ? "Last pin = spout · tap to extend · Order sends a peasant" : "Build now or order from a peasant";
  }
  if (t.mode === "walk") return t.pins.length ? "Tap the other bank at this height" : "Tap a bank to start a footway";
  return t.pins.length ? MAT_NAME[t.liquid] + " · tap bends or an empty spout" : "Tap liquid to place the pump";
}

interface LayerButton { action: string; label: string; active?: boolean; x: number; y: number; w: number; h: number }
function layerBar(g: Game) {
  var t = layerView(g), work = layerWork(g, t.selected), touch = tuiOn();
  var w = Math.min(VW - PANEL - 10, touch ? 490 : 408), h = touch ? 31 : 19;
  var narrow = w < (touch ? 408 : 330), x = Math.floor((VW + PANEL - w) / 2);
  type Button = [string, string, boolean?];
  var layers: Button[] = [["background", narrow ? "Back" : "Background", t.layer === "background"], ["game", "Game"],
    ["foreground", narrow ? "Front" : "Foreground", t.layer === "foreground"]];
  var tools: Button[] = [["pipe", "Pipe", t.mode === "pipe"], ["walk", "Walk", t.mode === "walk"], ["edit", "Edit", t.mode === "edit"]];
  var dock: Button = ["dock", t.bottom ? "Bar ↑" : "Bar ↓"];
  var rows: Button[][] = narrow ? [[...layers, dock], tools] : [[...layers, ...tools, dock]];
  var actions: Button[] = [];
  if (t.pins.length) {
    if (t.pins.length > 1) actions.push(["build", "Build"], ["order", "Order"]);
    actions.push(["undo", "Undo"], ["clear", "Cancel"]);
  } else if (work) {
    if (!layerComplete(work)) actions.push(["finish", "Build"]);
    else if (work.kind === "pipe") actions.push(["valve", work.shut ? "Open" : "Shut"], ["cut", work.cut < 0 ? "Cut" : "Mend"]);
    actions.push(["remove", t.confirm ? "Confirm" : "Remove"], ["clear", "Done"]);
  }
  if (actions.length) rows.push(actions);
  var font = touch ? 10 : 9, lines = curWrap(layerPrompt(g, t), Math.floor((w - 14) / (.63 * font)), 2);
  var height = rows.length * h + Math.max(lines.length, narrow ? 2 : 1) * 13 + 10;
  var y = t.bottom ? PLAY_B - height - 5 : PLAY_Y + 5, buttons: LayerButton[] = [];
  rows.forEach((row, r) => row.forEach(([action, label, active], i) => {
    var step = (w - 6) / row.length;
    buttons.push({ action, label, active, x: x + 4 + Math.round(i * step), y: y + 4 + r * h, w: Math.floor(step) - 2, h: h - 2 });
  }));
  return { buttons, x, y, w, h: height, font, lines, caption: y + rows.length * h + 15 };
}

/* A strainer with a rotating crank and a down-facing spout. Both are
   anchored on the real port cell, even at the edge of a wide valley. */
function drawPipeEnds(g: Game, c: CanvasRenderingContext2D, cells: number[], running: boolean, colour: string) {
  var a = cells[0], b = cells.at(-1), x = scrX(a % g.gw), y = scrY(Math.floor(a / g.gw) + .5);
  var dark = "#141c2c", brass = "#ffd181";
  rct(c, x - 6, y - 5, 13, 11, dark); rct(c, x - 5, y - 4, 11, 9, brass);
  rct(c, x - 4, y - 3, 9, 7, "#734634"); rct(c, x - 3, y - 2, 7, 5, colour);
  for (var d = -3; d <= 3; d += 3) rct(c, x + d, y + 4, 1, 3, brass);
  var k = running ? (g.tick >> 2) % 4 : 0;
  rct(c, x - 1 + [0, 3, 0, -3][k], y - 1 + [-2, 0, 2, 0][k], 3, 3, dark);
  if (cells.length < 2) return;
  x = scrX(b % g.gw); y = scrY(Math.floor(b / g.gw) + .5);
  var s = y < PLAY_Y + 12 ? 1 : -1;
  rct(c, x - 5, y + s * 7 - 2, 11, 5, dark); rct(c, x - 4, y + s * 7 - 1, 9, 3, brass);
  for (var i = 0; i < 4; i++) rct(c, x - i, y + s * (i + 1), i * 2 + 1, 1, colour);
}
function drawPipePorts(g: Game, c: CanvasRenderingContext2D) {
  for (var w of g.works) if (w.kind === "pipe" && layerComplete(w)) {
    var stop = pipeStatus(g, w);
    drawPipeEnds(g, c, w.cells, !stop, stop ? "#f69477" : "#79ecff");
  }
}

function drawLayerTool(g: Game, c: CanvasRenderingContext2D) {
  var t = layerView(g), bar = layerBar(g), gold = "#ffd378", aqua = "#81edff", ink = "#091323";
  var accent = t.layer === "foreground" ? gold : aqua;
  function x(j: number) { return scrX(j % g.gw); }
  function y(j: number) { return scrY(Math.floor(j / g.gw) + .5); }
  function line(cells: number[], colour: string, width: number, dashed = false) {
    if (cells.length < 2) return;
    c.lineJoin = "round"; c.strokeStyle = colour; c.lineWidth = width;
    if (dashed) c.setLineDash([4, 3]);
    c.beginPath(); c.moveTo(x(cells[0]), y(cells[0]));
    for (var i = 1; i < cells.length; i++) {
      if (i + 1 === cells.length || cells[i] - cells[i - 1] !== cells[i + 1] - cells[i]) c.lineTo(x(cells[i]), y(cells[i]));
    }
    c.stroke();
    if (dashed) c.setLineDash([]);
  }
  function pin(j: number, colour: string) {
    rct(c, x(j) - 3, y(j) - 3, 7, 7, ink);
    box(c, x(j) - 2, y(j) - 2, 5, 5, colour);
  }
  c.save();
  c.beginPath(); c.rect(PANEL, PLAY_Y, VW - PANEL, PLAY_H); c.clip();
  rct(c, PANEL, PLAY_Y, VW - PANEL, PLAY_H, "#07102536");
  for (var w of g.works || []) {
    if (w.layer !== t.layer) continue;
    var selected = w.id === t.selected, cells = w.cells;
    var colour = selected ? accent : "#a8bcd1";
    line(cells, ink, selected ? 7 : 5);
    line(cells, colour, selected ? 5 : 3, !layerComplete(w));
    if (!layerComplete(w) && w.built) {
      var lo = clamp(w.mount - (w.built >> 1), 0, cells.length - w.built);
      line(cells.slice(lo, lo + w.built), gold, 5);
    }
    if (w.kind === "pipe") {
      var stop = pipeStatus(g, w);
      if (layerComplete(w)) line(cells, stop ? "#733f3a" : "#285671", selected ? 3 : 1);
      if (!stop && w.pulse) {
        line(cells.slice(Math.max(0, w.pulse - 9), w.pulse + 1), SAND_SHADES[w.liquid][0], 3);
        line(cells.slice(w.pulse - 3, w.pulse + 1), "#ffffff", 2);
      }
      if (w.cut >= 0) {
        var j = cells[w.cut];
        rct(c, x(j) - 5, y(j) - 5, 11, 11, ink);
        for (var n = -3; n <= 3; n++) {
          rct(c, x(j) + n, y(j) + n, 1, 1, "#ff8c76"); rct(c, x(j) - n, y(j) + n, 1, 1, "#ff8c76");
        }
      }
      drawPipeEnds(g, c, cells, !stop, stop ? "#ff947d" : aqua);
      if (selected && layerComplete(w) && w.cut === -1) {
        var target = cells[t.at];
        c.beginPath(); c.strokeStyle = gold; c.lineWidth = 1.5;
        c.arc(x(target), y(target), 7, 0, Math.PI * 2); c.stroke();
      }
    } else {
      for (var i = 3; i < cells.length - 2; i += 5) rct(c, x(cells[i]), y(cells[i]) - 2, 2, 5, "#643e35");
      pin(cells[0], colour); pin(cells.at(-1), colour);
    }
  }
  if (t.mode !== "edit") {
    var draft = layerRoute(g, t.pins);
    if (draft.length) {
      line(draft, ink, 5); line(draft, gold, 3, true);
      for (var j of t.pins) pin(j, gold);
      if (t.mode === "pipe") drawPipeEnds(g, c, draft, false, gold);
    }
    if (inPlay(g) && layerHit(g, g.mx, g.my).startsWith("layer:pin:")) {
      var hit = layerTarget(g, t, cellAt(g));
      if (hit >= 0) {
        var pins = t.mode === "walk" && t.pins.length ? [t.pins[0], hit] : [...t.pins, hit];
        var preview = layerRoute(g, pins);
        var col = layerConflict(g, t.layer, preview) ? "#ff8e74" : aqua;
        if (draft.length) line(layerRoute(g, [pins.at(-2), hit]), col, 2, true);
        pin(hit, col);
      }
    }
  }
  var b = bar;
  rct(c, b.x, b.y, b.w, b.h, "#07101ff5"); box(c, b.x, b.y, b.w, b.h, "#57728d");
  for (var bt of b.buttons) {
    var hover = g.mx >= bt.x && g.mx < bt.x + bt.w && g.my >= bt.y && g.my < bt.y + bt.h;
    var danger = bt.action === "remove" || bt.label === "Cut";
    var primary = bt.action === "build" || bt.action === "finish";
    var fill = bt.active ? accent : primary ? gold : hover ? "#415d7a" : "#1a2e47";
    rct(c, bt.x, bt.y, bt.w, bt.h, fill);
    txt(c, bt.label, bt.x + bt.w / 2, bt.y + bt.h / 2 + 3, b.font, bt.active || primary ? ink : danger ? "#ffac95" : "#e4eeff", "center", true, bt.w - 3);
  }
  b.lines.forEach((s, i) => txt(c, s, b.x + b.w / 2, b.caption + i * 13, b.font, gold, "center", true, b.w - 8));
  c.restore();
}
