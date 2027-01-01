/* A pin is a world cell, never a screen coordinate. Only Build and
   Order commit a preview. Editing a line never paints the valley. */
"use strict";

interface LayerTool {
  layer: OuterLayer;
  mode: "pipe" | "walk" | "edit";
  bottom: boolean;
  pins: number[];
  liquid?: number;
  selected?: number;
  at?: number;
  tap?: number;   /* world cell of the last pick, for cycling nearby lines */
  confirm?: boolean;
}
interface Game {
  layerTool?: LayerTool;
  layerPress?: { mx: number; my: number; act: string; moved?: boolean };
  layerNote?: { message: string; until: number };
}
function layerOn(g: Game) { return curPick(g).tool === "layers"; }
function layerVisible(g: Game) {
  return layerOn(g) && !g.pop && !g.moreOpen && !(tuiOn() && (TUI.open || TUI.pan));
}
function layerView(g: Game): LayerTool {
  return g.layerTool || { layer: "background", mode: "pipe", bottom: false, pins: [] };
}
function layerClose(g: Game) {
  delete g.layerPress; delete g.layerTool; delete g.layerNote;
}
function layerMode(g: Game, layer: OuterLayer, mode: LayerTool["mode"]) {
  g.layerTool = { layer, mode, bottom: layerView(g).bottom, pins: [] };
  delete g.layerNote;
}
function layerEscape(g: Game, pressed = !!g.layerPress) {
  var t = layerView(g);
  if (t.pins.length || t.selected || pressed) {
    layerMode(g, t.layer, t.mode);
    delete g.layerPress;
  } else {
    g.sel = pickIdx("CURSOR"); layerClose(g);
  }
}
function layerBegin(g: Game, act?: string) {
  g.eaten = 1;
  if (g.btn || g.keys.alt) return;
  var a = act?.startsWith("layer:") ? act : layerHit(g, g.mx, g.my);
  g.layerPress = { mx: g.mx, my: g.my, act: a };
}
function layerReleaseAct(g: Game) {
  return g.layerPress && !g.layerPress.moved && layerVisible(g) && inPlay(g) ? g.layerPress.act : "layer:cancel";
}
function layerHit(g: Game, x: number, y: number) {
  if (!layerVisible(g)) return "layer:cancel";
  var bar = layerBar(g);
  if (x >= bar.x && x < bar.x + bar.w && y >= bar.y && y < bar.y + bar.h) {
    var b = bar.buttons.find(b => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
    return "layer:" + (b?.action || "cancel");
  }
  return "layer:pin:" + layerCellAt(g, x, y);
}
/* Lines and pins run through pixel centres. The entire painted pixel
   belongs to the same cell, even when two pipes are one cell apart. */
function layerCellAt(g: Game, x: number, y: number) {
  var col = clamp(Math.floor((x - PANEL) / CELL) + g.camI, g.camI, Math.min(g.camI + SCR_GW, g.gw) - 1);
  var row = clamp(Math.floor((y - PLAY_Y) / CELL), 0, g.gh - 1);
  return row * g.gw + col;
}
function layerNote(g: Game, message: string) { g.layerNote = { message, until: g.t + 2.8 }; }
function layerBank(g: Game, j: number, first?: number) {
  var best = 37, hit = -1;
  var x = j % g.gw, y = Math.floor((first ?? j) / g.gw);
  for (var dy = first == null ? -6 : 0; dy <= (first == null ? 6 : 0); dy++) {
    if (y + dy >= g.gh || y + dy < 10) continue;
    for (var dx = -6; dx <= 6; dx++) {
      var d = dx * dx + dy * dy, i = (y + dy) * g.gw + x + dx;
      if (d >= best || x + dx < 1 || x + dx >= g.gw - 1 || !walkBank(g, i)) continue;
      hit = i; best = d;
    }
  }
  return hit;
}
function layerTarget(g: Game, t: LayerTool, j: number) {
  if (t.mode === "walk") return layerBank(g, j, t.pins[0]);
  return t.pins.length ? j : pumpSample(g, j % g.gw, Math.floor(j / g.gw));
}
function layerPin(g: Game, t: LayerTool, j: number) {
  if (!Number.isInteger(j) || j < 0 || j >= g.m.length) return;
  if (t.mode === "edit") {
    var near: { id: number; d: number; at: number }[] = [];
    for (var w of g.works || []) {
      if (w.layer !== t.layer) continue;
      var best = 50, at = -1;
      w.cells.forEach((v, i) => {
        var d = pumpDistance(g, j, v);
        if (d < best) { best = d; at = i; }
      });
      if (at >= 0) near.push({ id: w.id, d: best, at });
    }
    near.sort((a, b) => a.d - b.d);
    var old = t.tap === j ? near.findIndex(hit => hit.id === t.selected) : -1;
    layerMode(g, t.layer, "edit");
    if (!near.length) return layerNote(g, "No line here · check the layer");
    var hit = near[(old + 1) % near.length];
    g.layerTool.selected = hit.id; g.layerTool.at = hit.at; g.layerTool.tap = j;
    if (near.length > 1) layerNote(g, "#" + hit.id + " · tap again to cycle lines");
    return;
  }
  var v = layerTarget(g, t, j);
  if (v < 0) return layerNote(g, t.mode === "pipe" ? "Tap liquid for the pump" :
    t.pins.length ? "Find a bank at the same height" : "Tap a bank with room above");
  if (t.pins.length >= PIN_LIMIT) return layerNote(g, "24 pins · undo or build");
  if (t.pins.at(-1) === v) return;
  var pins = t.mode === "walk" && t.pins.length ? [t.pins[0], v] : [...t.pins, v];
  var conflict = layerConflict(g, t.layer, layerRoute(g, pins));
  if (conflict) return layerNote(g, conflict);
  if (t.mode === "pipe" && !t.pins.length) t.liquid = g.m[v];
  t.pins = pins;
}
function layerProblem(g: Game, t: LayerTool, cells: number[]) {
  if ((g.works?.length || 0) >= WORK_LIMIT) return "24 lines · remove one first";
  if (cells.length < 5) return "Extend at least four cells";
  var conflict = layerConflict(g, t.layer, cells);
  if (conflict) return conflict;
  if (t.mode === "walk") {
    if (!walkBank(g, cells[0]) || !walkBank(g, cells.at(-1))) return "Walk needs two firm banks";
    if (!cells.every(j => walkClear(g, j))) return "Clear the way above the walk";
  } else {
    if (!LIQUID[t.liquid]) return "Start in liquid";
    if (g.m[cells.at(-1)] !== MAT.EMPTY) return "Pin the spout in empty air";
  }
  return "";
}
function layerBuild(g: Game, t: LayerTool, order: boolean) {
  var cells = layerRoute(g, t.pins), why = layerProblem(g, t, cells);
  if (why) return layerNote(g, why);
  var run = { id: (g.workSerial || 0) + 1, cells, built: order ? 0 : cells.length, mount: 0 };
  var work: LayerWork = t.mode === "walk" ? { ...run, layer: t.layer, kind: "walk" } :
    { ...run, layer: "background", kind: "pipe", liquid: t.liquid, shut: false, pulse: 0, cut: -1 };
  (g.works ||= []).push(work);
  g.workSerial = work.id;
  layerMode(g, t.layer, "edit");
  g.layerTool.selected = work.id;
  g.layerTool.at = Math.floor(cells.length / 2);
  if (order) layerNote(g, "Ordered · peasants need a foothold nearby");
}
function layerAct(g: Game, act: string) {
  if (!layerOn(g) || act === "layer:cancel") return;
  var [, action, arg] = act.split(":"), t = g.layerTool ||= layerView(g);
  delete g.layerNote;
  var w = layerWork(g, t.selected);
  if (action !== "remove") delete t.confirm;
  switch (action) {
    case "dock": t.bottom = !t.bottom; break;
    case "game": g.sel = pickIdx("CURSOR"); layerClose(g); break;
    case "background": case "foreground":
      if (t.layer !== action) layerMode(g, action, action === "foreground" && t.mode === "pipe" ? "walk" : t.mode);
      break;
    case "pipe": case "walk": case "edit":
      if (action !== t.mode) layerMode(g, action === "pipe" ? "background" : t.layer, action);
      break;
    case "pin": layerPin(g, t, Number(arg)); break;
    case "undo": t.pins.pop(); if (!t.pins.length) delete t.liquid; break;
    case "clear": layerMode(g, t.layer, t.mode); break;
    case "build": case "order":
      if (t.pins.length >= 2 && t.mode !== "edit") layerBuild(g, t, action === "order");
      break;
    case "finish":
      if (w && !layerComplete(w)) { w.built = w.cells.length; layerRelease(g, w); }
      break;
    case "valve":
      if (w?.kind === "pipe") w.shut = !w.shut;
      break;
    case "cut":
      if (w?.kind === "pipe" && layerComplete(w)) {
        if (w.cut >= 0) w.cut = -1;
        else if (t.at === 0 || t.at === w.cells.length - 1) layerNote(g, "Tap the pipe between the ends");
        else { w.cut = t.at; w.pulse = 0; }
      }
      break;
    case "remove":
      if (!w) break;
      if (!t.confirm) { t.confirm = true; break; }
      layerRelease(g, w);
      g.works.splice(g.works.indexOf(w), 1);
      if (!g.works.length) delete g.works;
      layerMode(g, t.layer, "edit");
      break;
  }
}
