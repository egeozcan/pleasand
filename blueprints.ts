/* A blueprint keeps material IDs only. Zero is transparent. The editor, its undo
   stack and the ghost over the valley never go into the village or keyframes. */
"use strict";

interface Blueprint { name: string; cells: number[] }
interface Game { blueprints?: Blueprint[] }
var BP_SIDE = 32, BP_LIMIT = 32;
/* What a blueprint may hold, in the editor's sections: every brush the stamp places as the brush would. Not the
   meadow plants (the brush plants those whole: meadowDab), nor the nuke, nor the tools. */
var BP_GROUPS: [string, number[]][] = [
  ["Building", [MAT.WOOD, MAT.STONE, MAT.BRICK, MAT.METAL, MAT.GLASS, MAT.STAINED, MAT.CONCRETE, MAT.FIREBRICK,
    MAT.VALVE, MAT.TRESTLE, MAT.TURF, MAT.ROAD, MAT.INERT]],
  ["Rock & ore", [MAT.COAL, MAT.ORE, MAT.GOLD, MAT.ROCKSALT, MAT.RUBBLE, MAT.RIMESTONE]],
  ["Powders", [MAT.SAND, MAT.GUNPOWDER, MAT.BLASTGUM, MAT.POPSEED, MAT.ASH, MAT.SALT, MAT.SOAP, MAT.MUD, MAT.SNOW,
    MAT.SULFUR, MAT.THERMITE, MAT.FLOUR, MAT.SUGAR, MAT.PEPPER]],
  ["Fluids", [MAT.WATER, MAT.OIL, MAT.SALTWATER, MAT.HONEY, MAT.FIZZ, MAT.ACID, MAT.QUICKSILVER, MAT.MORTAR, MAT.GAS,
    MAT.INK, MAT.TAR]],
  ["Heat & cold", [MAT.TORCH, MAT.FIRE, MAT.LAVA, MAT.ICE, MAT.FIREWORK]],
  ["Growing", [MAT.PLANT, MAT.SEED, MAT.SPRINGMOSS, MAT.GLOWCAP, MAT.PUFFBALL]],
  ["Tide pool", TIDE_POOL],
  ["Utilities", [MAT.FAUCET, MAT.DRAIN, MAT.CLONER]]
];
var BP_PALETTE = BP_GROUPS.flatMap(group => group[1]);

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

/* The example is an ordinary, editable link. The blast travels only as far
   as the next fuse it can reach, just as if the player painted the cups. */
function blueprintRelay() {
  var plan = blueprintNew("Steam relay");
  for (var y = 10; y < 15; y++) for (var x = 14; x <= 18; x++)
    plan.cells[y * BP_SIDE + x] = y === 14 || x === 14 || x === 18 ? MAT.STONE : MAT.WATER;
  plan.cells[15 * BP_SIDE + 16] = MAT.BLASTGUM;
  return plan;
}

interface BlueprintChainSettings { copies: number; gap: number; spark: boolean }
function blueprintChain(plan: Blueprint, { copies, gap, spark }: BlueprintChainSettings) {
  var link = blueprintInk(plan), ink: typeof link = [];
  var left = 0, right = 0, bottom = 0;
  for (var p of link) {
    left = Math.min(left, p.x); right = Math.max(right, p.x); bottom = Math.max(bottom, p.y);
  }
  var stride = right - left + 1 + gap, span = (copies - 1) * stride;
  var first = -Math.floor((left + right + span) / 2);
  for (var i = 0; i < copies; i++) {
    for (var p of link) ink.push({ ...p, x: p.x + first + i * stride });
  }
  if (spark && link.length) ink.push({ x: first, y: bottom + 1, v: MAT.FIRE });
  return { ink, width: link.length ? right - left + 1 + span : 0 };
}

function blueprintStamp(g: Game, ink: ReturnType<typeof blueprintInk>, at: BlueprintPoint, commit: boolean,
                        preview?: { occupied: number; blocked: BlueprintPoint[] }) {
  if (!ink.length) return "Draw something first.";
  var reason = "";
  for (var p of ink) {
    var x = at.x + p.x, y = at.y + p.y;
    var outside = x < g.camI || x >= g.camI + SCR_GW || x < 0 || x >= g.gw || y < 0 || y >= g.gh;
    if (outside || g.m[y * g.gw + x] === MAT.INERT) {
      reason = outside ? "Move the whole design into view." : "Inert blocks the stamp.";
      if (!preview) return reason;
      preview.blocked.push(p);
    } else if (preview && g.m[y * g.gw + x]) preview.occupied++;
  }
  if (reason) return reason;
  if (commit) {
    for (var p of ink) {
      var j = (at.y + p.y) * g.gw + at.x + p.x;
      sandPlace(g, j, p.v);
      if (p.v === MAT.STAINED) g.aux[j] = irnd(3);   /* (a pane of its own colour, as the brush paints it: sandDab) */
    }
    saveInput(g, "stamp", { x: at.x, y: at.y, cells: ink.length });
  }
  return "";
}
