/* A blueprint keeps material IDs only. Zero is transparent. The editor, its undo
   stack and the ghost over the valley never go into the village or keyframes. */
"use strict";

interface Blueprint { name: string; cells: number[] }
interface Game { blueprints?: Blueprint[] }
var BP_SIDE = 32, BP_LIMIT = 32;
var BP_PALETTE = [MAT.WOOD, MAT.STONE, MAT.BRICK, MAT.METAL, MAT.GLASS, MAT.CONCRETE,
  MAT.FIREBRICK, MAT.TURF, MAT.INERT, MAT.SAND, MAT.WATER, MAT.ICE, MAT.TORCH, MAT.FAUCET, MAT.DRAIN, MAT.CLONER];

function blueprintNew(name: string): Blueprint {
  return { name, cells: Array(BP_SIDE * BP_SIDE).fill(0) };
}
function blueprintName(name: unknown): name is string {
  return typeof name === "string" && name.length > 0 && name.length <= 40 && name === name.trim() && !/[\x00-\x1f\x7f-\x9f]/.test(name);
}
function blueprintRead(value: any): Blueprint {
  if (!blueprintName(value?.name)) throw Error("A blueprint needs a name of 1–40 characters.");
  if (!Array.isArray(value.cells) || value.cells.length !== BP_SIDE * BP_SIDE)
    throw Error("Expected a 32 × 32 blueprint.");
  for (var v of value.cells) if (v !== MAT.EMPTY && !BP_PALETTE.includes(v))
    throw Error("Unknown blueprint material.");
  return { name: value.name, cells: value.cells.slice() };
}
function blueprintLibrary(value: unknown): Blueprint[] {
  if (!Array.isArray(value) || value.length > BP_LIMIT) throw Error("Invalid blueprint library.");
  return value.map(blueprintRead);
}
function blueprintFile(plan: Blueprint) {
  return { format: "pleasand-blueprint", version: 1, blueprint: plan };
}
function blueprintImport(text: string): Blueprint {
  var doc;
  try { doc = JSON.parse(text); } catch { throw Error("Could not read blueprint JSON."); }
  if (doc?.format !== "pleasand-blueprint" || doc.version !== 1) throw Error("Choose a Pleasand blueprint (version 1).");
  return blueprintRead(doc.blueprint);
}

/* One history entry for the whole drag, including gaps between pointer events. */
class BlueprintHistory {
  undo: number[][] = [];
  redo: number[][] = [];
  record(plan: Blueprint, before: number[]) {
    if (before.every((v, i) => v === plan.cells[i])) return;
    this.undo.push(before);
    if (this.undo.length > 50) this.undo.shift();
    this.redo.length = 0;
  }
  apply(plan: Blueprint, redo: boolean) {
    var from = redo ? this.redo : this.undo, to = redo ? this.undo : this.redo;
    if (!from.length) return;
    to.push(plan.cells);
    plan.cells = from.pop();
  }
}
interface BlueprintPoint { x: number; y: number }
function blueprintStroke(plan: Blueprint, a: BlueprintPoint, b: BlueprintPoint, v: number) {
  var dx = b.x - a.x, dy = b.y - a.y, steps = Math.max(1, Math.abs(dx), Math.abs(dy));
  for (var i = 0; i <= steps; i++) {
    var x = a.x + Math.round(dx * i / steps), y = a.y + Math.round(dy * i / steps);
    plan.cells[y * BP_SIDE + x] = v;
  }
}

/* Center the ink, so a single dot lands under the finger wherever it was drawn. */
function blueprintInk(plan: Blueprint) {
  var ink: { x: number; y: number; v: number }[] = [];
  var left = BP_SIDE, top = BP_SIDE, right = 0, bottom = 0;
  plan.cells.forEach((v, i) => {
    if (!v) return;
    var x = i % BP_SIDE, y = Math.floor(i / BP_SIDE);
    left = Math.min(left, x); right = Math.max(right, x);
    top = Math.min(top, y); bottom = Math.max(bottom, y);
    ink.push({ x, y, v });
  });
  for (var p of ink) {
    p.x -= Math.floor((left + right) / 2);
    p.y -= Math.floor((top + bottom) / 2);
  }
  return ink;
}
function blueprintStamp(g: Game, ink: ReturnType<typeof blueprintInk>, at: BlueprintPoint, commit: boolean) {
  if (!ink.length) return "Draw something first.";
  for (var p of ink) {
    var x = at.x + p.x, y = at.y + p.y;
    if (x < g.camI || x >= g.camI + SCR_GW || x < 0 || x >= g.gw || y < 0 || y >= g.gh)
      return "Move the whole design into view.";
    if (g.m[y * g.gw + x] === MAT.INERT) return "Inert blocks the stamp.";
  }
  if (commit) {
    for (var p of ink) sandPlace(g, (at.y + p.y) * g.gw + at.x + p.x, p.v);
    saveInput(g, "stamp", { x: at.x, y: at.y, cells: ink.length });
  }
  return "";
}
