/* Wild foliage. The saved aux byte of a live cell is zero when freshly placed,
   1–41 in a growing stalk tip, then an age starting at PLANT_MATURE.
   Wet shoots inherit age. Only germination starts a new generation. */
"use strict";

var PLANT_LIFE = true;   /* the harness replays older recordings under their original rules */
var PLANT_EVERY = 64, PLANT_REACH = 48;
var PLANT_MATURE = 64, PLANT_SHOOT_COST = 21, PLANT_WILT = 232, PLANT_STRESSED = 240;

function plantFoliage(v: number) { return v === MAT.PLANT || v === MAT.FLOWER; }
function plantTip(a: number) { return a > 0 && a < PLANT_MATURE; }
function plantAge(g: Game, i: number) { return g.aux[i] || PLANT_MATURE + (g.sh[i] >> 2); }

/* Saplings and timber carry a crown. Earth or rock under the foot of a stalk
   holds it up. Water feeds foliage but cannot anchor it. */
function plantRoot(g: Game, i: number, x: number) {
  var m = g.m, gw = g.gw, foot = i + gw, below = m[foot];
  if (below === MAT.SAND || below === MAT.ASH) {
    // A pocket of sand inside a floating hedge cannot hold that hedge up.
    while (foot < m.length && SOLID[m[foot]] && SAND_FREE[m[foot]]) foot += gw;
    if (foot >= m.length || (SOLID[m[foot]] && !LEAFY[m[foot]])) return true;
  }
  return i + gw >= m.length || below === MAT.SOIL || below === MAT.TURF || ROCK[below] ||
    WOODY[below] || below === MAT.BRICK || below === MAT.CONCRETE || below === MAT.SAPLING ||
    (x > 0 && m[i - 1] === MAT.WOOD) || (x + 1 < gw && m[i + 1] === MAT.WOOD) || m[i - gw] === MAT.WOOD;
}

/* Six cells of liquid against one face of a hedge, or a stack directly on top.
   A weed surrounded by the same water on both sides carries no lateral load. */
var PLANT_HEAD = 6;
function plantColumn(g: Game, i: number, liquidOnly: boolean) {
  if (i < (PLANT_HEAD - 1) * g.gw) return false;
  for (var k = 0; k < PLANT_HEAD; k++, i -= g.gw) {
    var v = g.m[i];
    if (!LIQUID[v] && (liquidOnly || !SOLID[v] || !SAND_FREE[v])) return false;
  }
  return true;
}
function plantLoaded(g: Game, i: number, x: number) {
  var m = g.m, gw = g.gw, left = x > 0 && LIQUID[m[i - 1]], right = x + 1 < gw && LIQUID[m[i + 1]];
  if (left && !right && plantColumn(g, i - 1, true)) return true;
  if (right && !left && plantColumn(g, i + 1, true)) return true;
  return !(left && right && LIQUID[m[i - gw]]) && plantColumn(g, i - gw, false);
}

/* Only asked when a wet shoot actually has a free cell to occupy. Checking
   strain here keeps an overloaded hedge from sealing its own breach. */
function plantShootAge(g: Game, i: number, x: number) {
  if (!PLANT_LIFE) return 0;
  var age = plantAge(g, i) + PLANT_SHOOT_COST;
  return age < PLANT_WILT && !plantLoaded(g, i, x) ? age : -1;
}

/* Scratch is rebuilt from the grid on each look, including after a cut or a
   load. The multi-source walk visits each reachable leaf once. A diagonal
   counts as one link, the way a growing stalk can step sideways as it rises. */
var plantDistance = new Uint8Array(0), plantQueue = new Int32Array(0);
function plantSupport(g: Game) {
  var m = g.m, gw = g.gw, i, x, tail = 0;
  if (plantDistance.length !== m.length) {
    plantDistance = new Uint8Array(m.length);
    plantQueue = new Int32Array(m.length);
  } else plantDistance.fill(0);
  for (i = 0; i < m.length; i++) {
    if (plantFoliage(m[i]) && plantRoot(g, i, i % gw)) {
      plantDistance[i] = 1;
      plantQueue[tail++] = i;
    }
  }
  for (var head = 0; head < tail; head++) {
    i = plantQueue[head];
    if (plantDistance[i] >= PLANT_REACH) continue;
    x = i % gw;
    var lo = x === 0 ? 0 : -1, hi = x === gw - 1 ? 0 : 1;
    for (var row = i >= gw ? i - gw : i; row <= Math.min(i + gw, m.length - 1); row += gw) {
      for (var dx = lo; dx <= hi; dx++) {
        var j = row + dx;
        if (!plantDistance[j] && plantFoliage(m[j])) {
          plantDistance[j] = plantDistance[i] + 1;
          plantQueue[tail++] = j;
        }
      }
    }
  }
}

/* A wilted leaf stays ochre on the stem for two or three looks. The ripe
   heart of a flower releases one seed. An occasional leaf that lived out
   its natural span does too, leaving the starting groves a seed bank. */
function plantStep(g: Game) {
  if (!PLANT_LIFE || g.tick % PLANT_EVERY !== 0) return;
  plantSupport(g);
  var m = g.m, aux = g.aux;
  for (var i = 0; i < m.length; i++) {
    var v = m[i];
    if (v === MAT.LITTER) {
      if (++aux[i] >= 5 + (g.sh[i] & 3)) heatVanish(g, i);
      continue;
    }
    if (!plantFoliage(v)) continue;
    var a = aux[i], stressed = !plantDistance[i] || plantLoaded(g, i, i % g.gw);
    if (a < PLANT_WILT) {
      if (stressed) aux[i] = PLANT_STRESSED;
      else if (!plantTip(a)) aux[i] = plantAge(g, i) + 1;
      continue;
    }
    if (stressed && a < PLANT_STRESSED) a = PLANT_STRESSED + a - PLANT_WILT;
    var start = a >= PLANT_STRESSED ? PLANT_STRESSED : PLANT_WILT;
    if (a + 1 - start < 2 + (g.sh[i] & 1)) aux[i] = a + 1;
    else {
      var seed = v === MAT.FLOWER ? g.sh[i] % 6 === 0 : start === PLANT_WILT && (g.sh[i] & 31) === 0;
      heatBecome(g, i, seed ? MAT.SEED : MAT.LITTER);
      g.vy[i] = 0;
    }
  }
}
