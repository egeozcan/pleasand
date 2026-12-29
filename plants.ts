/* Wild foliage. The saved aux byte of a live cell is zero when freshly placed,
   1–41 in a growing stalk tip, then an age starting at PLANT_MATURE.
   Wet shoots inherit age. Only germination starts a new generation. */
"use strict";

var PLANT_LIFE = true;   /* the harness replays older recordings under their original rules */
var PLANT_SCATTER = true;
var MIXED_SEEDS = true;
var SEASONAL_PLANTS = true;   /* harness scenarios before version 24 use the old age clock */
function plantWinter(g: Game) { return SEASONAL_PLANTS && isWinter(g); }
var PLANT_EVERY = 64, PLANT_REACH = 48;
var PLANT_MATURE = 64, PLANT_SHOOT_COST = 21, PLANT_WILT = 232, PLANT_STRESSED = 240;
var PLANT_HOLDING = 244, PLANT_SPENT = 248;   /* low two bits count looks since wilting */
var PLANT_SEED_SPACE = 6;   /* a short toss separates a lone plant from a thinning hedge */

/* A tiny flood from the actual drop, including diagonal connections. A
   one-cell inlet still belongs to the lake. Stop at the thirteenth drop.
   Call only when the caller will immediately consume the water on success. */
const PLANT_PUDDLE = 12;
var plantPool = new Int32Array(PLANT_PUDDLE);
function plantDrink(g: Game, i: number) {
  if (g.m[i] !== MAT.WATER) return false;
  if (!SEASONAL_PLANTS) return true;
  if (plantWinter(g) || g.bmark?.[i] || meadowCradled(g, i)) return false;
  var gw = g.gw, count = 1;
  plantPool[0] = i;
  for (var k = 0; k < count; k++) {
    var j = plantPool[k], x = j % gw;
    for (var dy = -1; dy <= 1; dy++) {
      for (var dx = x ? -1 : 0; dx <= (x + 1 < gw ? 1 : 0); dx++) {
        var next = j + dy * gw + dx;
        if (g.m[next] !== MAT.WATER) continue;
        var seen = 0;
        while (seen < count && plantPool[seen] !== next) seen++;
        if (seen < count) continue;
        if (count === PLANT_PUDDLE) return false;
        plantPool[count++] = next;
      }
    }
  }
  g.airMoisture = (g.airMoisture || 0) + 1;
  return true;
}

/* Roots draw from standing puddles. Leave falling rain for the ground,
   and give irrigation channels and cradled drops a chance to work. */
function plantSip(g: Game, i: number) {
  var x = i % g.gw;
  for (var side of [-1, 1]) {
    var j = i + side;
    if (x + side < 0 || x + side >= g.gw || g.m[j] !== MAT.WATER || !SOLID[g.m[j + g.gw]]) continue;
    if (plantDrink(g, j)) { heatVanish(g, j); return; }
  }
}

/* A stalk can also grow through a deeper pour. Lift the displaced
   drop to the free surface of the same column, keeping its heat. */
function plantMakeRoom(g: Game, i: number) {
  if (g.m[i] !== MAT.WATER) return false;
  if (plantDrink(g, i)) return true;
  if (plantWinter(g)) return false;
  var top = i;
  while (g.m[top] === MAT.WATER) {
    if (g.bmark?.[top] || meadowCradled(g, top)) return false;
    top -= g.gw;
  }
  if (!meadowOpen(g, top)) return false;
  sandSwap(g, i, top);
  return true;
}

function plantFoliage(v: number) { return v === MAT.PLANT || v === MAT.FLOWER; }
function plantTip(a: number) { return a > 0 && a < PLANT_MATURE; }
function plantAge(g: Game, i: number) { return g.aux[i] || PLANT_MATURE + (g.sh[i] >> 2); }

/* A seed carries its shade through a fall, a flight or a save. Half the
   shades try a meadow plant. The same roll chooses its kind or, on a
   crowded bank, the height of the flowering stalk that grows instead. */
function plantSprout(g: Game, i: number) {
  var roll = Math.random();
  g.score++;
  if (MIXED_SEEDS && MEADOWS && g.sh[i] < 128 && !g.bmark?.[i] && meadowGround(g, i)) {
    var v = SEED_MEADOW[Math.floor(roll * SEED_MEADOW.length)], above = i - g.gw;
    if ((g.m[above] === MAT.EMPTY || g.m[above] === MAT.WATER) && !g.bmark?.[above] && meadowRoom(g, i, v, 3)) {
      meadowStart(g, i, v, true);
      g.aux[i] = meadowGrow(g, i, 4);   /* put out the first leaves before neighbouring vines close over it */
      return;
    }
  }
  g.m[i] = MAT.PLANT;
  g.aux[i] = 12 + Math.floor(roll * 30);
}

/* A loose grain carries no plant age. When the husk breaks, only its
   remaining contents can fall, even if somebody shook the tree. */
function plantFragment(v: number, age: number) {
  if (meadowPlant(v)) return MAT.LITTER;   /* a loose leaf has lost its stem */
  if (!plantFoliage(v) || age < PLANT_HOLDING) return v;
  return age >= PLANT_SPENT ? MAT.LITTER : MAT.SEED;
}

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
  if (plantWinter(g)) return -1;
  if (!PLANT_LIFE) return 0;
  var age = plantAge(g, i) + PLANT_SHOOT_COST;
  return age < PLANT_WILT && !plantLoaded(g, i, x) ? age : -1;
}

/* Scratch is rebuilt from the grid on each look, including after a cut or a
   load. The multi-source walk visits each reachable leaf once. A diagonal
   counts as one link, the way a growing stalk can step sideways as it rises. */
var plantDistance = new Uint8Array(0), plantQueue = new Int32Array(0), plantTail = 0;
var PLANT_M32: Uint32Array = null, PLANT_M32Of: Uint8Array = null;
function plantM32(m: Uint8Array): Uint32Array | null {
  if ((m.byteOffset & 3) !== 0 || m.length < 4) return null;
  if (PLANT_M32Of !== m || PLANT_M32.buffer !== m.buffer) {
    PLANT_M32 = new Uint32Array(m.buffer, m.byteOffset, m.length >> 2);
    PLANT_M32Of = m;
  }
  return PLANT_M32;
}
function plantSupport(g: Game) {
  var m = g.m, n = m.length, gw = g.gw, i, x, tail = 0;
  if (plantDistance.length !== n) {
    plantDistance = new Uint8Array(n);
    plantQueue = new Int32Array(n);
    plantTail = 0;
  } else {
    for (i = 0; i < plantTail; i++) plantDistance[plantQueue[i]] = 0;
  }
  var scan = simScanner(m);
  if (scan) {
    for (i = 0; i < n; i++) {
      if (!plantFoliage(m[i])) {
        i = scan.sim_find(i + 1, SIM_FIND_FOLIAGE);
        if (i < 0) break;
      }
      if (plantFoliage(m[i]) && plantRoot(g, i, i % gw)) {
        plantDistance[i] = 1;
        plantQueue[tail++] = i;
      }
    }
  } else {
    var m32 = plantM32(m);
    if (m32) {
      var nw = m32.length, q = 0;
      for (; q + 4 <= nw; q += 4) {
        if ((m32[q] | m32[q + 1] | m32[q + 2] | m32[q + 3]) === 0) continue;
        for (var w = 0; w < 4; w++) {
          if (m32[q + w] === 0) continue;
          var base = (q + w) << 2;
          for (var c = 0; c < 4; c++) {
            i = base + c;
            if (plantFoliage(m[i]) && plantRoot(g, i, i % gw)) {
              plantDistance[i] = 1;
              plantQueue[tail++] = i;
            }
          }
        }
      }
      for (i = q << 2; i < n; i++) {
        if (plantFoliage(m[i]) && plantRoot(g, i, i % gw)) {
          plantDistance[i] = 1;
          plantQueue[tail++] = i;
        }
      }
    } else {
      for (i = 0; i < n; i++) {
        if (plantFoliage(m[i]) && plantRoot(g, i, i % gw)) {
          plantDistance[i] = 1;
          plantQueue[tail++] = i;
        }
      }
    }
  }
  for (var head = 0; head < tail; head++) {
    i = plantQueue[head];
    if (plantDistance[i] >= PLANT_REACH) continue;
    x = i % gw;
    var lo = x === 0 ? 0 : -1, hi = x === gw - 1 ? 0 : 1;
    for (var row = i >= gw ? i - gw : i; row <= Math.min(i + gw, n - 1); row += gw) {
      for (var dx = lo; dx <= hi; dx++) {
        var j = row + dx;
        if (!plantDistance[j] && plantFoliage(m[j])) {
          plantDistance[j] = plantDistance[i] + 1;
          plantQueue[tail++] = j;
        }
      }
    }
  }
  plantTail = tail;
}

/* A whole bloom has one golden heart. In a grove only an occasional leaf
   bears seed, but a lone plant that lived out its span gets one of its own. */
function plantBearsSeed(g: Game, i: number, stage: number) {
  if (g.m[i] === MAT.FLOWER) return g.sh[i] % 6 === 0;
  if (stage !== PLANT_WILT) return false;
  if ((g.sh[i] & 31) === 0) return true;
  if (!PLANT_SCATTER) return false;
  var x = i % g.gw, y = Math.floor(i / g.gw);
  var left = Math.max(0, x - PLANT_SEED_SPACE), right = Math.min(g.gw - 1, x + PLANT_SEED_SPACE);
  var top = Math.max(0, y - PLANT_SEED_SPACE), bottom = Math.min(g.gh - 1, y + PLANT_SEED_SPACE);
  for (var row = top; row <= bottom; row++) {
    for (var j = row * g.gw + left; j <= row * g.gw + right; j++) if (j !== i && plantFoliage(g.m[j])) return false;
  }
  return true;
}

/* Find air at the rim of the head made by sandBloom. Only petals lie
   between the heart and the rim, one to either side or below, two above. */
function plantShed(g: Game, i: number) {
  var gw = g.gw, x = i % gw, side = Math.random() < 0.5 ? -1 : 1;
  for (var k = 0; k < 4; k++) {
    var dx = k === 0 ? side : k === 1 ? -side : 0;
    var dy = k === 2 ? -1 : k === 3 ? 1 : 0;
    var petals = g.m[i] === MAT.FLOWER ? (dy === -1 ? 2 : 1) : 0;
    for (var n = 1; n <= petals + 1; n++) {
      var j = i + n * (dx + dy * gw);
      if (x + n * dx < 0 || x + n * dx >= gw || j < 0 || j >= g.m.length) break;
      if (g.m[j] === MAT.EMPTY) {
        heatSync(g, i);
        var q = heatQ(g, i), paid = heatSpawn(g, i, j, MAT.SEED);
        heatSetQ(g, i, q - paid);
        var vx = dx ? dx * (0.25 + 0.55 * Math.random()) : (Math.random() - 0.5) * 0.4;
        var vy = dy === 1 ? 0.2 : -0.5 - Math.random() * 0.55;
        sandFling(g, j, vx, vy);   /* a full particle pool leaves the grain on the grid */
        return true;
      }
      if (g.m[j] !== MAT.FLOWER || g.sh[j] % 6 === 0) break;
    }
  }
  return false;
}

/* A wilted leaf stays ochre on the stem for two or three looks. Remember
   its seed in its saved age byte until it gets out or the husk drops. */
function plantStepCell(g: Game, i: number) {
  var m = g.m, aux = g.aux, v = m[i];
  if (v === MAT.LITTER) {
    if (++aux[i] >= 5 + (g.sh[i] & 3)) heatVanish(g, i);
    return;
  }
  if (!plantFoliage(v)) return;
  var a = aux[i], stressed = !plantDistance[i] || plantLoaded(g, i, i % g.gw);
  if (a < PLANT_WILT) {
    /* Tall flowering stalks and extending tips drink as they grow.
       Give low ground cover a regular sip even without room to spread. */
    if (SEASONAL_PLANTS && !stressed && v === MAT.PLANT && g.tick % (2 * PLANT_EVERY) === 0 &&
        plantDistance[i] === 1 && !plantTip(a) && !plantFoliage(m[i - g.gw]) && meadowGround(g, i)) plantSip(g, i);
    if (stressed) aux[i] = PLANT_STRESSED;
    else if (plantWinter(g)) aux[i] = PLANT_WILT;
    /* In high summer a shoot spends only its inherited reach. Even the
       oldest fresh shade then lasts well into the second half of summer. */
    else if (!plantTip(a) && (!SEASONAL_PLANTS || !isFinite(SEASON_TICKS) ||
             (g.tick - g.seasonStart) % SEASON_TICKS >= SEASON_TICKS / 2)) aux[i] = plantAge(g, i) + 1;
    return;
  }
  /* A cold snap colours a whole canopy at once. Let the individual
     leaves fall in waves, leaving a few seconds to see the change. */
  if (a === PLANT_WILT && !stressed && plantWinter(g) &&
      (g.tick - g.seasonStart) % SEASON_TICKS < (6 + (g.sh[i] & 7)) * PLANT_EVERY) return;
  var looks = a & 3, stage = a - looks;
  if (stage === PLANT_WILT && stressed) stage = PLANT_STRESSED;
  if (PLANT_SCATTER && (stage === PLANT_WILT || stage === PLANT_STRESSED)) {
    stage = plantBearsSeed(g, i, stage) ? PLANT_HOLDING : PLANT_SPENT;
  }
  if (stage === PLANT_HOLDING && plantShed(g, i)) stage = PLANT_SPENT;
  if (++looks < 2 + (g.sh[i] & 1)) aux[i] = stage + looks;
  else {
    var seed = stage === PLANT_HOLDING || (!PLANT_SCATTER && plantBearsSeed(g, i, stage));
    heatBecome(g, i, seed ? MAT.SEED : MAT.LITTER);
    g.vy[i] = 0;
  }
}
function plantStep(g: Game) {
  if (g.tick % MEADOW_BEAT === 0) {
    if (MEADOWS) meadowStep(g);
    if (CURIOS) curiosStep(g);
    tidePoolStep(g);
    if (SUNDRIES) sundriesStep(g);
  }
  if (!PLANT_LIFE || g.tick % PLANT_EVERY !== 0) return;
  plantSupport(g);
  var m = g.m, n = m.length, scan = simScanner(m);
  if (scan) {
    for (var i = 0; i < n; i++) {
      if (!plantFoliage(m[i]) && m[i] !== MAT.LITTER) {
        i = scan.sim_find(i + 1, SIM_FIND_FOLIAGE);
        if (i < 0) break;
      }
      plantStepCell(g, i);
    }
  } else {
    var m32 = plantM32(m);
    if (m32) {
      var nw = m32.length, q = 0;
      for (; q + 4 <= nw; q += 4) {
        if ((m32[q] | m32[q + 1] | m32[q + 2] | m32[q + 3]) === 0) continue;
        for (var w = 0; w < 4; w++) {
          if (m32[q + w] === 0) continue;
          var base = (q + w) << 2;
          for (var c = 0; c < 4; c++) if (m[base + c] !== 0) plantStepCell(g, base + c);
        }
      }
      for (var i = q << 2; i < n; i++) if (m[i] !== 0) plantStepCell(g, i);
    } else {
      for (var i = 0; i < n; i++) if (m[i] !== 0) plantStepCell(g, i);
    }
  }
}
