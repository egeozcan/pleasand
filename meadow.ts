/* A meadow lives on the grid, even when the hand picks it up. A root's aux
   is its clock. Higher cells point back to the root by height and column.
   A cut can therefore be seen immediately, even halfway between beats. */
"use strict";

interface Peasant { stingUntil?: number; thornSafe?: number; kindling?: number; driedBerries?: number; }

var MEADOWS = true;   /* the harness can play valleys recorded before wild patches */
const MEADOW_BEAT = 15, MEADOW_STEM = 128, MEADOW_LEFT = 144, MEADOW_RIGHT = 160;
const MEADOW_SEEDLING = 1;   /* dark root until a sprouting seed reaches full height */
const BRIAR_TALL = 12, BRIAR_GENERATION = 96;  /* bits 5 and 6 in the root shade */
const BERRY_MEAL = 1800;
const BERRY_HIGH = 3, BERRY_RIPE = 48, BERRY_DROP = BERRY_RIPE + 60, BALM_OPEN = 20;
const RUSH_DRY = 24, RUSH_REACH = 6, CANE_TALL = 32, BELL_READY = 16, BELL_SPENT = BELL_READY + 48, BELL_RING = 96;
const CUP_HIGH = 5, CUP_OPEN = 4 * CUP_HIGH;

/* Bottom up, one row a second. Digits are colours in the plant's palette.
   * is a bud that changes colour. A raincup has a real hole for the drop. */
var MEADOW_SHAPE: Record<number, string[]> = {
  [MAT.BREADBERRY]: [".1.", "312", "***", ".*."],
  [MAT.BALM]:      [".1.", "312", ".*.", "*6*", ".*."],
  [MAT.BRIAR]:     [".1.", "532", ".46", ".7."],
  [MAT.MATCHRUSH]: [".1.", "21.", ".13", ".*.", "***", ".*."],
  [MAT.FRAMECANE]: [".1.", ".2.", "32.", ".4.", ".2.", ".23", ".4.", "62.", ".*."],
  [MAT.HONEYBELL]: [".1.", ".23", "32.", "***", ".**"],
  [MAT.RAINCUP]:   [".1.", "32.", ".2.", ".23", "*2*", "*.*"],
  [MAT.LEAPOD]:    [".1.", "32.", ".23", ".2.", "434", "5*5", ".*."],
  [MAT.SKIFF]:     [".1.", ".2.", "626", ".23", ".26", ".*."],
  [MAT.DUET]:      [".1.", ".23", "32.", ".2.", ".5.", "5*5", "6*6"],
  [MAT.SPLITCAP]:  [".1.", ".2.", ".3.", ".2.", "454", "6*6", ".*."]
};

function meadowGround(g: Game, i: number) {
  var below = g.m[i + g.gw];
  if (below === MAT.SAND || below === MAT.ASH) return plantRoot(g, i, i % g.gw);
  return below === MAT.TURF || below === MAT.SOIL || ROCK[below];
}
function meadowRoom(g: Game, i: number, v: number, gap: number) {
  var x = i % g.gw;
  for (var y = Math.max(0, Math.floor(i / g.gw) - 2); y <= Math.min(g.gh - 1, Math.floor(i / g.gw) + 2); y++) {
    for (var dx = Math.max(-gap + 1, -x); dx < gap && x + dx < g.gw; dx++) {
      var j = y * g.gw + x + dx;
      if (meadowPlant(g.m[j]) && g.aux[j] < MEADOW_STEM && (g.m[j] === v || Math.abs(dx) < 3)) return false;
    }
  }
  return true;
}
function meadowStart(g: Game, i: number, v: number, seedling = false) {
  heatBecome(g, i, v);
  g.vy[i] = 0; g.sh[i] = (g.sh[i] & 248) | (seedling ? MEADOW_SEEDLING : 2);
  if (v === MAT.BRIAR) g.sh[i] &= ~BRIAR_GENERATION;
  if (meadowSpecial(v)) g.sh[i] = 2;
  heatAccept(g, i);
}

/* Find the bank inside the brush, centre first, leaving water, soil and
   buildings alone. Two strokes along the same bank can interleave. */
function meadowOffset(d: number) { return d & 1 ? -(d + 1) / 2 : d / 2; }
function meadowDab(g: Game, x: number, y: number, r: number, v: number) {
  var bank = false, gap = v === MAT.DUET ? 8 : meadowSpecial(v) ? 14 :
    v === MAT.HONEYBELL || v === MAT.BREADBERRY ? 6 : 3;
  for (var d = 0; d <= 2 * r; d++) {
    var dx = meadowOffset(d);
    if (x + dx < 0 || x + dx >= g.gw) continue;
    for (var e = 0; e <= 2 * r; e++) {
      var dy = meadowOffset(e);
      if (dx * dx + dy * dy > r * (r + 1)) break;
      if (y + dy < 0 || y + dy >= g.gh) continue;
      var i = (y + dy) * g.gw + x + dx;
      if (!meadowGround(g, i)) continue;
      bank = true;
      /* A stationary stroke dabs twice. Stop at the start it already planted. */
      if (meadowPlant(g.m[i]) && g.aux[i] < MEADOW_STEM) break;
      if (meadowOpen(g, i) && meadowRoom(g, i, v, gap)) {
        meadowStart(g, i, v);
        break;
      }
    }
  }
  var j = y * g.gw + x;
  if (!bank && x >= 0 && x < g.gw && y >= 0 && y < g.gh && meadowOpen(g, j))
    meadowStart(g, j, v);
}

/* Pick high, dry ground for rushes and briars, hollows for cane and cups.
   Leave a clearing round each tree for woodcutters and their fires. Take
   no draws from the village's dice. The wild patches are already grown. */
function meadowWild(g: Game, top: number[], left: number, right: number, trees: number[]) {
  function grove(start: number, end: number, low: boolean, kinds: number[]) {
    var at = -1;
    for (var x = start; x + 3 * kinds.length < end; x++) {
      if (at >= 0 && (low ? top[x] <= top[at] : top[x] >= top[at])) continue;
      if (trees.some(t => t >= x - 25 && t < x + 3 * kinds.length + 25) ||
          g.peasants.some(p => p.x >= x - 3 && p.x < x + 3 * kinds.length + 3)) continue;
      var clear = true;
      for (var d = -1; clear && d < 3 * kinds.length; d++) {
        var y = top[x + d] - 1;
        if (Math.abs(y + 1 - top[x]) > 3 || g.m[y * g.gw + x + d] !== MAT.EMPTY ||
            bSiteAround(g, x + d, y, null, 8)) clear = false;
      }
      if (clear) at = x;
    }
    if (at < 0) return;
    kinds.forEach((v, k) => {
      var x = at + k * 3, i = (top[x] - 1) * g.gw + x;
      meadowStart(g, i, v);
      g.aux[i] = meadowGrow(g, i, meadowHeight(v) * 4);
    });
  }
  var orchard = [MAT.HONEYBELL, MAT.BREADBERRY, MAT.HONEYBELL, MAT.BALM];
  grove(left + 15, right - 15, false, orchard);
  for (var [start, end] of [[24, left - 12], [right + 12, g.gw - 24]]) {
    var size = Math.floor((end - start) / 3);
    grove(start, start + size, true, [MAT.RAINCUP, MAT.FRAMECANE, MAT.FRAMECANE, MAT.RAINCUP]);
    grove(start + size, start + 2 * size, false, [MAT.BRIAR, MAT.BRIAR, MAT.BALM, MAT.MATCHRUSH, MAT.MATCHRUSH]);
    grove(start + 2 * size, end, true, orchard);
  }
}

function meadowPart(row: number, dx: number) {
  return row + (dx < 0 ? MEADOW_LEFT : dx > 0 ? MEADOW_RIGHT : MEADOW_STEM);
}
function meadowRoot(g: Game, j: number) {
  var m = g.m, aux = g.aux, a = aux[j], v = m[j];
  if (!meadowPlant(v) || a >= PLANT_WILT) return -1;
  if (a < MEADOW_STEM) return j;
  var gw = g.gw, h = a & 15, dx = a >= MEADOW_RIGHT ? 1 : a >= MEADOW_LEFT ? -1 : 0, x = j % gw;
  if (!h || h >= MEADOW_SHAPE[v].length || x - dx < 0 || x - dx >= gw) return -1;
  var i = j + h * gw - dx;
  if (m[i] !== v || aux[i] >= MEADOW_STEM) return -1;
  if (v === MAT.RAINCUP && h === CUP_HIGH) {
    if (m[j + gw] !== v || aux[j + gw] !== a - 1) return -1;
    h--;
  }
  for (; h > 0; h--) {
    var n = i - h * gw;
    if (m[n] !== v || aux[n] !== MEADOW_STEM + h) return -1;
  }
  return i;
}
function meadowHeight(v: number) { return MEADOW_SHAPE[v].length - 1; }
function meadowStands(g: Game, i: number, v: number) {
  if (g.m[i] !== v || !meadowGround(g, i)) return false;
  var head = i - meadowHeight(v) * g.gw;
  /* The centre of a cup is a space for water. Trace the stem from the bowl. */
  if (v === MAT.RAINCUP) return meadowCradled(g, head) && meadowRoot(g, head + g.gw) === i;
  return meadowRoot(g, head) === i;
}
function meadowOpen(g: Game, i: number) { return g.m[i] === MAT.EMPTY && !g.bmark?.[i]; }

/* Trace a line between two cells, through leaves but never through a wall. */
function meadowClear(g: Game, from: number, to: number) {
  var x = from % g.gw, dx = to % g.gw - x, dy = Math.floor(to / g.gw) - Math.floor(from / g.gw);
  var steps = Math.max(Math.abs(dx), Math.abs(dy));
  for (var k = 1; k < steps; k++) {
    var c = g.m[from + Math.round(dx * k / steps) + Math.round(dy * k / steps) * g.gw];
    if (!AIRY[c] && !P_LEAF[c] && c !== MAT.WATER) return false;
  }
  return true;
}

/* Return a touching fresh drop anywhere up the stem or on a leaf. */
function meadowWater(g: Game, i: number) {
  var v = g.m[i], x = i % g.gw, y = Math.floor(i / g.gw);
  for (var h = 0; h < MEADOW_SHAPE[v].length && h <= y; h++) {
    var j = i - h * g.gw;
    if (g.m[j] === v && (h === 0 || g.aux[j] === MEADOW_STEM + h)) {
      var wet = sandHas(g, x, y - h, MAT.WATER);
      if (wet >= 0) return wet;
    }
    for (var dx = -1; dx <= 1; dx += 2) {
      if (x + dx < 0 || x + dx >= g.gw || g.m[j + dx] !== v || g.aux[j + dx] !== meadowPart(h, dx)) continue;
      var wet = sandHas(g, x + dx, y - h, MAT.WATER);
      if (wet >= 0) return wet;
    }
  }
  return -1;
}

/* The colour changes live in the cell, so both renderers, the hand, and
   a save taken on the bright beat see exactly the same thing. */
function meadowBud(v: number, age: number, dx: number, h: number) {
  if (v === MAT.HONEYBELL) return age >= BELL_RING ? 7 : age > BELL_READY ? 4 : h === 4 ? 6 : 5;
  if (v === MAT.BREADBERRY) return age < BERRY_RIPE ? 4 : h === BERRY_HIGH ? 6 : dx === -1 ? 5 : 0;
  if (v === MAT.BALM) return age >= BALM_OPEN ? 7 : 4;
  if (v === MAT.MATCHRUSH) return age < RUSH_DRY ? 3 : h + 1;
  if (v === MAT.RAINCUP) return age === CUP_OPEN + 1 ? (h === CUP_HIGH ? 7 : 5) : 3;
  return 7;
}
function meadowGrow(g: Game, i: number, age: number) {
  var v = g.m[i], rows = MEADOW_SHAPE[v], x = i % g.gw;
  var seedling = MIXED_SEEDS && (g.sh[i] & 7) === MEADOW_SEEDLING;
  var height = Math.min(rows.length - 1, age >> 2), spent = v === MAT.HONEYBELL && age > BELL_READY;
  /* A soaked sheaf still stands at full height while it dries. */
  if (v === MAT.MATCHRUSH && meadowStands(g, i, v)) height = meadowHeight(v);
  for (var h = 1; h <= height; h++) {
    var j = i - h * g.gw, row = rows[h];
    if (j < 0) return h * 4 - 1;
    for (var dx of [0, -1, 1]) {
      var mark = row[dx + 1], n = j + dx, a = meadowPart(h, dx);
      if (mark === "." || x + dx < 0 || x + dx >= g.gw) continue;
      if (v === MAT.RAINCUP && h === CUP_HIGH && (g.m[n + g.gw] !== v || g.aux[n + g.gw] !== a - 1)) continue;
      /* A broken stem has to grow back from the cut. A spent bell
         keeps its full recharge time, even if its stem is cut. */
      if (!dx && !spent && g.aux[i] >= h * 4 && (g.m[n] !== v || g.aux[n] !== a)) return (h - 1) * 4;
      /* Like a flowering stalk, a seedling can drink through the water above it. */
      if (seedling && !dx && !g.bmark?.[n] && plantMakeRoom(g, n) && g.m[n] === MAT.WATER) heatVanish(g, n);
      if (meadowOpen(g, n)) {
        heatBecome(g, n, v); g.aux[n] = a; g.vy[n] = 0;
      } else if (g.m[n] !== v || g.aux[n] !== a) {
        if (!dx) return spent ? age : Math.min(age, h * 4 - 1);
        continue;
      }
      var colour = mark === "*" ? meadowBud(v, age, dx, h) : +mark;
      if (mark === "*" && meadowSpecial(v)) colour = budSpent(g, i) ? 4 : age >= budReady(v) ? 7 : 5;
      g.sh[n] = (g.sh[n] & 248) | colour;
      heatAccept(g, n);
    }
  }
  if (seedling && height === rows.length - 1) {
    g.sh[i] = (g.sh[i] & 248) | 2;
    heatAccept(g, i);
  }
  return age;
}

/* Cut everything above a given joint, including the branches belonging
   to this stalk alone. Keep the root and its lower leaves for next time. */
function meadowCut(g: Game, i: number, keep: number) {
  var v = g.m[i], x = i % g.gw;
  for (var h = meadowHeight(v); h > keep; h--) {
    for (var dx = -1; dx <= 1; dx++) {
      var j = i - h * g.gw + dx;
      if (x + dx >= 0 && x + dx < g.gw && g.m[j] === v && g.aux[j] === meadowPart(h, dx)) heatVacate(g, j);
    }
  }
  g.aux[i] = keep * 4;
}

function meadowPip(g: Game, i: number) {
  if (++g.aux[i] >= 100) { heatBecome(g, i, MAT.LITTER); return; }
  var soil = g.m[i + g.gw];
  if (soil !== MAT.SAND && soil !== MAT.SOIL && soil !== MAT.TURF && soil !== MAT.ASH) return;
  if (g.T[i] > 0 && !g.bmark?.[i] && sandHas(g, i % g.gw, Math.floor(i / g.gw), MAT.WATER) >= 0 &&
      meadowRoom(g, i, MAT.BREADBERRY, 3)) meadowStart(g, i, MAT.BREADBERRY);
}
function meadowDrop(g: Game, i: number) {
  var head = i - BERRY_HIGH * g.gw, x = i % g.gw;
  var dir = g.sh[i] & 8 ? -1 : 1;
  for (var side of [dir, -dir]) {
    var j = head + side;
    if (x + side < 0 || x + side >= g.gw || !meadowOpen(g, j)) continue;
    var q = heatQ(g, head), paid = heatSpawn(g, head, j, MAT.PIP);
    heatSetQ(g, head, q - paid);
    sandFling(g, j, side * 0.6, -0.5);
    g.sh[i] ^= 8;
    break;
  }
  meadowCut(g, i, 1);
}

/* A branch can only make one daughter, up to three generations. Keeping
   the budget on the root also keeps a transplanted hedge in bounds. */
function meadowRunner(g: Game, i: number) {
  var x = i % g.gw, generation = (g.sh[i] >> 5) & 3;
  if (generation === 3) return;
  var dir = g.sh[i] & 8 ? -1 : 1;
  for (var side of [dir, -dir]) {
    var j = i + side * 3;
    if (x + side * 3 < 0 || x + side * 3 >= g.gw || !meadowOpen(g, j) || !meadowGround(g, j) ||
        !meadowRoom(g, j, MAT.BRIAR, 3) || !meadowClear(g, i, j)) continue;
    meadowStart(g, j, MAT.BRIAR);
    g.sh[j] = (g.sh[j] & ~BRIAR_GENERATION) | ((generation + 1) << 5);
    g.sh[i] |= BRIAR_GENERATION;
    break;
  }
}

/* Only bells already alight at the start of this beat can pass it on.
   A flower stays dark longer than a pulse can travel, even around a loop. */
function meadowRing(g: Game, i: number, hops: number) {
  g.aux[i] = BELL_RING + hops;
  meadowGrow(g, i, g.aux[i]);
  var x = i % g.gw, y = Math.floor(i / g.gw) - 3;
  sparks(g, x + 0.5, y, 4, 0.34, [0xff92ffff, 0xff22bbff], 9, 0.3, PK_GLINT);
  g.fx.bloom++;
  for (var side of [-1, 1]) {
    var lip = i - 3 * g.gw + side, j = lip + g.gw;
    if (x + side < 0 || x + side >= g.gw || meadowRoot(g, lip) !== i || !meadowOpen(g, j)) continue;
    var q = heatQ(g, lip), paid = heatSpawn(g, lip, j, MAT.HONEY);
    heatSetQ(g, lip, q - paid);
    break;
  }
}
function meadowEcho(g: Game, i: number, hops: number) {
  var gw = g.gw, x = i % gw, y = Math.floor(i / gw), head = i - 4 * gw;
  for (var row = Math.max(BERRY_HIGH, y - 7); row <= Math.min(g.gh - 1, y + 7); row++) {
    for (var col = Math.max(0, x - 7); col <= Math.min(gw - 1, x + 7); col++) {
      var j = row * gw + col, v = g.m[j], a = g.aux[j];
      if (v !== MAT.HONEYBELL && v !== MAT.BREADBERRY) continue;
      var h = meadowHeight(v);
      if ((col - x) ** 2 + (row - y) ** 2 > 49 || a < 16 || a >= BERRY_RIPE || g.T[j] <= 0 ||
          !meadowStands(g, j, v) || !meadowClear(g, head, j - h * gw)) continue;
      if (v === MAT.BREADBERRY) {
        g.aux[j] = BERRY_RIPE; meadowGrow(g, j, BERRY_RIPE);
      } else if (a === BELL_READY && hops > 0) meadowRing(g, j, hops - 1);
    }
  }
}

function meadowHeat(g: Game, from: number, radius: number, threshold: number) {
  var gw = g.gw, x = from % gw, best = radius * radius + 1, hot = -1;
  for (var dy = -radius; dy <= radius; dy++) for (var dx = -radius; dx <= radius; dx++) {
    var d = dx * dx + dy * dy, j = from + dy * gw + dx;
    if (d >= best || x + dx < 0 || x + dx >= gw || j < 0 || j >= g.m.length) continue;
    if ((HOT[g.m[j]] || g.T[j] >= threshold) && meadowClear(g, from, j)) { hot = j; best = d; }
  }
  return hot;
}

/* Water can arrive or a stem can break between growth beats. */
function meadowDryRush(g: Game, i: number) {
  return g.aux[i] === RUSH_DRY && meadowStands(g, i, MAT.MATCHRUSH) && meadowWater(g, i) < 0;
}

/* Measure from the root, just as a sheaf does when looking for a spark.
   Allow for the outer stick and two cells of drifting flame. A green
   stalk or a cut stump can dry out while the campfire is still burning. */
function meadowRushNearCamp(g: Game, x: number, y: number) {
  var margin = 1 + RUSH_REACH + 2;
  var left = Math.max(0, x - margin), right = Math.min(g.gw - 1, x + margin);
  for (var row = Math.max(0, y - 20); row <= Math.min(g.gh - 1, y + RUSH_REACH); row++) {
    for (var j = row * g.gw + left; j <= row * g.gw + right; j++)
      if (g.m[j] === MAT.MATCHRUSH && g.aux[j] < MEADOW_STEM) return true;
  }
  return false;
}

/* Dry stalks catch from a spark a short way away. Let the cups trip
   first, then light all the sheaves together so fire runs either way. */
function meadowBurn(g: Game, rushes: number[]) {
  var light: number[] = [];
  for (var i of rushes) {
    if (meadowDryRush(g, i) && meadowHeat(g, i, RUSH_REACH, HEAT_HI[MAT.MATCHRUSH]) >= 0) light.push(i);
  }
  for (var i of light) {
    heatBecome(g, i, MAT.EMBER);
    for (var h = 1; h <= meadowHeight(MAT.MATCHRUSH); h++) {
      var j = i - h * g.gw;
      heatBecome(g, j, MAT.FIRE);
      g.sh[j] &= 127;
    }
  }
}

/* One real drop, cradled between two lips. It can still freeze, boil or
   spill when a lip breaks. While cradled it is sheltered from evaporation. */
function meadowCradled(g: Game, j: number) {
  return j >= 0 && j % g.gw > 0 && j % g.gw < g.gw - 1 &&
    g.m[j - 1] === MAT.RAINCUP && g.m[j + 1] === MAT.RAINCUP && g.m[j + g.gw] === MAT.RAINCUP &&
    g.aux[j - 1] === MEADOW_LEFT + CUP_HIGH && g.aux[j + 1] === MEADOW_RIGHT + CUP_HIGH &&
    g.aux[j + g.gw] === MEADOW_STEM + CUP_HIGH - 1;
}
function meadowCup(g: Game, i: number, water: number) {
  var gw = g.gw, drop = i - CUP_HIGH * gw, x = i % gw, y = Math.floor(drop / gw);
  if (!meadowCradled(g, drop)) return;
  if (water >= 0 && meadowOpen(g, drop)) sandSwap(g, water, drop);
  if (g.m[drop] !== MAT.WATER) return;
  g.aux[i] = CUP_OPEN + 1;
  var hot = meadowHeat(g, drop, 5, 85);
  if (hot < 0) { if (!plantWinter(g)) meadowGrow(g, i, g.aux[i]); return; }
  var side = hot % gw < x ? -1 : 1;
  /* The splash greens nearby dry sheaves before the next spark can jump.
     Only the one drop in the cup falls to the ground. */
  for (var dx = -4; dx <= 4; dx++) for (var dy = -2; dy <= 2; dy++) {
    var root = i + dx + dy * gw;
    if (x + dx < 0 || x + dx >= gw || g.m[root] !== MAT.MATCHRUSH || g.aux[root] !== RUSH_DRY) continue;
    if (meadowClear(g, drop, root - 4 * gw)) {
      g.aux[root] = 0;
      meadowGrow(g, root, 0);
    }
  }
  meadowCut(g, i, 2);
  sandSwap(g, drop, drop + side);
  heatShare(g, drop + side, hot);
  if (g.m[hot] === MAT.FIRE) heatBecome(g, hot, MAT.SMOKE);
  sparks(g, x + 0.5, y, 6, 0.45, [0xffffed83, 0xffffb343], 8, 0.2, PK_GLINT);
  g.fx.hiss++;
}

function meadowWilt(g: Game, j: number) {
  if (g.aux[j] < PLANT_WILT) g.aux[j] = PLANT_WILT;
  else if (++g.aux[j] >= PLANT_WILT + 4) heatBecome(g, j, MAT.LITTER);
}
/* Duet must also check the partner that has yet to take its turn. */
function meadowStressed(g: Game, i: number, root: number) {
  var m = g.m, gw = g.gw, x = i % gw, y = (i / gw) | 0;
  var salty = (y > 0 && (m[i - gw] === MAT.SALT || m[i - gw] === MAT.SALTWATER)) ||
              (y + 1 < g.gh && (m[i + gw] === MAT.SALT || m[i + gw] === MAT.SALTWATER)) ||
              (x > 0 && (m[i - 1] === MAT.SALT || m[i - 1] === MAT.SALTWATER)) ||
              (x + 1 < gw && (m[i + 1] === MAT.SALT || m[i + 1] === MAT.SALTWATER));
  /* A seedling pushes a pour up out of its way as it climbs. Once
     established it carries the same load as a planted cutting. */
  var rising = SEASONAL_PLANTS && (g.sh[root] & 7) === MEADOW_SEEDLING && m[i - gw] === MAT.WATER;
  return salty || (!rising && plantLoaded(g, i, x));
}

var MEADOW_M32: Uint32Array = null, MEADOW_M32Of: Uint8Array = null;
function meadowStepCell(g: Game, i: number, echoes: number[], rushes: number[]) {
  var aux = g.aux, v = g.m[i];
  if (v < MAT.BREADBERRY) return;
  if (v === MAT.PIP) { if (!plantWinter(g)) meadowPip(g, i); return; }
  if (curiosIs(v)) { if (CURIOS) curiosNote(i); return; }   /* (their turn comes after: curios.ts) */
  if (tideIs(v)) { tideNote(i); return; }
  if (sundriesIs(v)) { if (SUNDRIES && !MEADOW_SKIP[v]) sundriesNote(i); return; }   /* (and so do these: sundries.ts) */
  if (!meadowPlant(v)) return;
  var age = aux[i], root = meadowRoot(g, i);
  if (root < 0 || (age < MEADOW_STEM && !meadowGround(g, i)) || meadowStressed(g, i, root)) {
    meadowWilt(g, i);
    return;
  }
  if (plantWinter(g)) {
    /* Supplies stand through winter. A ripe bush holds its last meal
       until picked. A cut stump cannot grow a second crop until thaw. */
    if (v === MAT.MATCHRUSH) {
      if (age === RUSH_DRY) rushes.push(i);
    } else if (v === MAT.RAINCUP) {
      if (age >= CUP_OPEN && age < MEADOW_STEM) meadowCup(g, i, -1);
    } else if (v !== MAT.FRAMECANE) {
      if (v === MAT.BREADBERRY) {
        if (aux[root] >= BERRY_RIPE && meadowStands(g, root, v)) return;
      }
      if (age >= MEADOW_STEM) meadowWilt(g, i);
      else aux[i] = 0;
    }
    return;
  }
  if (age >= MEADOW_STEM || g.T[i] <= 0) return;
  var water = meadowWater(g, i);
  if (meadowSpecial(v)) {
    budStep(g, i, water);
  } else if (v === MAT.HONEYBELL) {
    if (age >= BELL_RING) {
      if (meadowStands(g, i, v)) echoes.push(i, age - BELL_RING);
      age = BELL_SPENT;
    } else if (age > BELL_READY) {
      if (water < 0) age--;
    } else if (age === BELL_READY && water >= 0 && meadowStands(g, i, v)) {
      meadowRing(g, i, 16);
      return;
    } else age = Math.min(BELL_READY, age + 1);
  } else if (v === MAT.BREADBERRY) {
    age = Math.min(BERRY_DROP, age + (water >= 0 && age < BERRY_RIPE ? 2 : 1));
    if (age >= BERRY_DROP && meadowStands(g, i, v)) { meadowDrop(g, i); return; }
  } else if (v === MAT.BALM) age = Math.min(BALM_OPEN, age + (water >= 0 ? 2 : 1));
  else if (v === MAT.FRAMECANE) age = Math.min(CANE_TALL, age + (water >= 0 ? 3 : 1));
  else if (v === MAT.MATCHRUSH) age = Math.min(water >= 0 ? 20 : RUSH_DRY, age + 1);
  else if (v === MAT.RAINCUP) age = Math.min(CUP_OPEN, age + 1);
  else if (v === MAT.BRIAR) age = Math.min(BRIAR_TALL, age + 1);
  if (!meadowSpecial(v)) aux[i] = meadowGrow(g, i, age);
  if (v === MAT.MATCHRUSH && aux[i] === RUSH_DRY) rushes.push(i);
  if (v === MAT.RAINCUP && aux[i] === CUP_OPEN) meadowCup(g, i, water);
  if (v === MAT.BRIAR && aux[i] === BRIAR_TALL && water >= 0) meadowRunner(g, i);
  /* Give bells their full dry cooldown and cups their stored drop. */
  if (SEASONAL_PLANTS && water >= 0 && g.tick % (8 * MEADOW_BEAT) === 0 &&
      v !== MAT.RAINCUP && v !== MAT.SKIFF && v !== MAT.HONEYBELL) plantSip(g, i);
}
function meadowStep(g: Game) {
  var m = g.m, n = m.length, echoes: number[] = [], rushes: number[] = [];
  var scan = simScanner(m);
  if (scan) {
    for (var i = 0; i < n; i++) {
      if (m[i] < MAT.BREADBERRY || MEADOW_SKIP[m[i]]) {
        i = scan.sim_find(i + 1, SIM_FIND_MEADOW);
        if (i < 0) break;
      }
      meadowStepCell(g, i, echoes, rushes);
    }
  } else if ((m.byteOffset & 3) === 0 && n >= 4) {
    if (MEADOW_M32Of !== m || MEADOW_M32.buffer !== m.buffer) {
      MEADOW_M32 = new Uint32Array(m.buffer, m.byteOffset, n >> 2);
      MEADOW_M32Of = m;
    }
    var m32 = MEADOW_M32, nw = m32.length, q = 0;
    for (; q + 4 <= nw; q += 4) {
      if (((m32[q] | m32[q + 1] | m32[q + 2] | m32[q + 3]) & 0xC0C0C0C0) === 0) continue;
      for (var w = 0; w < 4; w++) {
        if ((m32[q + w] & 0xC0C0C0C0) === 0) continue;
        var base = (q + w) << 2;
        for (var c = 0; c < 4; c++) if (m[base + c] >= MAT.BREADBERRY && !MEADOW_SKIP[m[base + c]]) meadowStepCell(g, base + c, echoes, rushes);
      }
    }
    for (var i = q << 2; i < n; i++) if (m[i] >= MAT.BREADBERRY && !MEADOW_SKIP[m[i]]) meadowStepCell(g, i, echoes, rushes);
  } else {
    for (var i = 0; i < n; i++) if (m[i] >= MAT.BREADBERRY && !MEADOW_SKIP[m[i]]) meadowStepCell(g, i, echoes, rushes);
  }
  if (rushes.length) meadowBurn(g, rushes);
  for (var k = 0; k < echoes.length; k += 2) meadowEcho(g, echoes[k], echoes[k + 1]);
}

function meadowReadout(g: Game, j: number) {
  var i = meadowRoot(g, j), v = g.m[j], age = g.aux[i];
  if (i < 0 || !meadowGround(g, i)) return "withering";
  if (plantWinter(g)) {
    if (v === MAT.MATCHRUSH && meadowDryRush(g, i)) return "dry · winter kindling";
    if (v === MAT.FRAMECANE && age === CANE_TALL && meadowStands(g, i, v)) return "ready · four boards";
    if (v === MAT.BREADBERRY && age >= BERRY_RIPE && meadowStands(g, i, v)) return "ripe · last winter meal";
    if (v === MAT.RAINCUP && meadowCradled(g, i - CUP_HIGH * g.gw)) {
      var drop = g.m[i - CUP_HIGH * g.gw];
      if (drop === MAT.ICE) return "holding ice";
      if (drop === MAT.WATER) return "full · spills near fire";
    }
    return "dormant until summer";
  }
  if (g.T[i] <= 0) return "frozen";
  if (meadowSpecial(v)) return budHint(g, i);
  if (age >= 4 * meadowHeight(v) && !meadowStands(g, i, v)) return "regrowing";
  if (v === MAT.HONEYBELL) return age >= BELL_RING ? "ringing!" : age > BELL_READY ?
    "spent · needs " + Math.ceil((age - BELL_READY) / 4) + "s dry" : age === BELL_READY ? "ready · water to ring" : "budding";
  if (v === MAT.BREADBERRY) return age >= BERRY_RIPE ? "ripe · a meal or a pip" :
    age >= 16 ? "green · ring a honeybell" : "growing";
  if (v === MAT.BALM) return age >= BALM_OPEN ? "open · heals stings and burns" : "growing · likes water";
  if (v === MAT.MATCHRUSH) return meadowDryRush(g, i) ? "dry · winter kindling" : "green · needs dry air";
  if (v === MAT.FRAMECANE) return age >= CANE_TALL ? "ready · four boards" : "growing · likes water";
  if (v === MAT.RAINCUP) return age < CUP_OPEN ? "growing" :
    g.m[i - CUP_HIGH * g.gw] === MAT.WATER ? "full · spills near fire" : "empty · catches water";
  return age < BRIAR_TALL ? "growing · water spreads briars" : "thorns · balm soothes a sting";
}

/* Each harvest has exactly one target, the last joint of an intact stem.
   There is no reservation. Two villagers may set off for the same fruit. */
function meadowHarvestRoot(g: Game, j: number, v: number) {
  var h = meadowHeight(v);
  if (g.m[j] !== v || g.aux[j] !== MEADOW_STEM + h || g.T[j] > P_SWEAT) return -1;
  var i = j + h * g.gw;
  if (!meadowStands(g, i, v)) return -1;
  var a = g.aux[i];
  if (v === MAT.MATCHRUSH && !meadowDryRush(g, i)) return -1;
  if (v === MAT.FRAMECANE && a !== CANE_TALL) return -1;
  if (v === MAT.BALM && a !== BALM_OPEN) return -1;
  if (v === MAT.BREADBERRY && a < BERRY_RIPE) return -1;
  if (GARDENS && g.know.deck && (v === MAT.BREADBERRY || v === MAT.BALM)) {
    var bed = gardenAt(g, i);
    if (bed && !gardenAccess(g, bed)) return -1;
  }
  for (var n = j; n <= i; n += g.gw) if (g.bmark?.[n] || g.T[n] > P_SWEAT) return -1;
  return i;
}
var MEADOW_BALM = new Uint8Array(NMAT), MEADOW_CANE = new Uint8Array(NMAT);
MEADOW_BALM[MAT.BALM] = MEADOW_CANE[MAT.FRAMECANE] = 1;
function meadowFind(g: Game, p: Peasant, crop: number) {
  var cane = crop === MAT.FRAMECANE, set = cane ? MEADOW_CANE : MEADOW_BALM;
  var t = pFind(g, p, set, cane ? 65 : 38, (g, x, y) => !pAvoid(g, p, x) &&
    !(p.gardenAfter?.[y * g.gw + x] > g.tick) && meadowHarvestRoot(g, y * g.gw + x, crop) >= 0, 20);
  if (!t && !cane && GARDENS && g.know.deck) t = gardenHarvest(g, p, crop);
  if (!t || (cane && !g.sites.some(s => !s.done && !s.free && Math.abs(s.cx - t.x) <= 160 && bNeed(g, s, "wood") > 0)))
    return SKYWARD && cane && g.know.deck && caneFind(g, p);   /* (or a pole on a cane bed upstairs: skyward.ts) */
  p.task = { kind: "forage", crop, x: t.x, y: t.y, act: 0, t: 0 };
  return true;
}
function meadowSting(g: Game, p: Peasant, x: number, y: number) {
  if (p.thornSafe > g.tick || p.fire || p.panic || p.sleep || p.stun) return;
  for (var dy = 1; dy >= -3; dy--) {
    var j = (y + dy) * g.gw + x;
    if (g.m[j] !== MAT.BRIAR) continue;
    var root = meadowRoot(g, j);
    if (root < 0 || g.aux[root] < BRIAR_TALL) continue;
    p.stingUntil = g.tick + 600; p.thornSafe = p.stingUntil + 180;
    p.idle = 0;
    if (p.task?.kind === "explore") p.task = null;
    pSay(g, p, "thorn", true);
    sparks(g, p.x, p.y - 1, 4, 0.45, [0xff6244ff], 9, 0.4, PK_GLINT);
    return;
  }
}
function meadowTask(g: Game, p: Peasant, k: Task) {
  return SKYWARD && k.sky ? caneTask(g, p, k) : meadowTaskOne(g, p, k);   /* (a cutter sent up to a cane bed: skyward.ts) */
}
function meadowTaskOne(g: Game, p: Peasant, k: Task) {
  var v = k.crop || MAT.BREADBERRY, j = k.y * g.gw + k.x, i = meadowHarvestRoot(g, j, v);
  if (i < 0 || (k.winterFire && (!isWinter(g) || p.kindling >= 3)) ||
      (v === MAT.BALM && !(p.stingUntil > g.tick || p.acid > 0))) return iDone(p, true);
  var reach = pathNear(k.x, k.y, 3, 10, 2);
  var goal = (x, y) => reach(x, y) && meadowClear(g, (y - 4) * g.gw + x, j);
  if (!goal(Math.floor(p.x), Math.floor(p.y))) {
    if ((k.kind === "forage" && ++k.t > 720) || iWalk(g, p, k, "forage" + j, k.x, k.y, goal)) pGiveUp(g, p, k.x);
    return false;
  }
  var cut = v === MAT.FRAMECANE || v === MAT.MATCHRUSH;
  p.dir = k.x < p.x ? -1 : 1;
  p.pose = cut ? (k.act & 8 ? "chopB" : "chopA") : (k.act & 8 ? "eatB" : null);
  if (++k.act < (cut ? 36 : 24)) return true;

  meadowCut(g, i, v === MAT.FRAMECANE || v === MAT.BREADBERRY ? 1 : 2);
  pChips(g, k.x + 0.5, k.y + 0.5, 5, [SAND_PAL[v][0], SAND_PAL[v][6]]);
  p.bored = Math.max(0, p.bored - 100);
  iDone(p, true);
  if (v === MAT.BREADBERRY) {
    if (SEASONAL_PLANTS && !isWinter(g)) p.driedBerries = Math.min(3, (p.driedBerries || 0) + 1);
    p.hunger = Math.max(0, p.hunger - BERRY_MEAL);
    pSay(g, p, "berry", true);
  } else if (v === MAT.BALM) {
    p.stingUntil = p.acid = 0; p.thornSafe = g.tick + 900;
    pSay(g, p, "balm", true);
    sparks(g, p.x, p.y - 5, 5, 0.4, [0xffaaff70, 0xffffffff], 14, 0.4, PK_GLINT);
  } else if (v === MAT.FRAMECANE) {
    p.boards = (p.boards || 0) + 4; g.fx.saw++;
    pSay(g, p, "cane", true);
  } else {
    p.kindling = 3; g.fx.thud++;
    pSay(g, p, "rush", true);
    seasonSeek(g, p);
  }
  return true;
}
