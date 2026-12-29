/* =====================================================================
   PLEASAND  --  tidepool.ts

   Once a quarter second, in either engine, meadowStep lists the cells
   here. All lasting state travels on the cells. In particular a sponge
   in the hand keeps its water and a save halfway along a strand of
   glass keeps the front of the wave.
   ===================================================================== */
"use strict";

var TIDE_LIST = new Int32Array(256), TIDE_NEXT = new Uint16Array(256), TIDE_N = 0;
function tideNote(i: number) {
  if (TIDE_N === TIDE_LIST.length) {
    var a = new Int32Array(TIDE_N * 2);
    a.set(TIDE_LIST); TIDE_LIST = a;
    TIDE_NEXT = new Uint16Array(a.length);
  }
  TIDE_LIST[TIDE_N++] = i;
}

function tidePoolStep(g: Game) {
  var m = g.m;
  if (!MEADOWS) {
    TIDE_N = 0;
    for (var i = 0; i < m.length; i++) if (tideIs(m[i])) tideNote(i);
  }
  var n = TIDE_N;
  TIDE_N = 0;
  /* Take a simultaneous reading. Neither a newly dyed pearl nor the
     order of the scan can send a pulse two places in a single beat. */
  for (var k = 0; k < n; k++) {
    var i = TIDE_LIST[k];
    if (m[i] === MAT.SEAGLASS) TIDE_NEXT[k] = tideNext(g, i);
    if (m[i] === MAT.KELP) g.sh[i] &= ~4;
  }
  for (var k = 0; k < n; k++) {
    var i = TIDE_LIST[k], x = i % g.gw, y = (i / g.gw) | 0;
    switch (m[i]) {
      case MAT.CORAL: tideCoral(g, i); break;
      case MAT.OYSTER: tideOyster(g, i, x, y); break;
      case MAT.PEARL: tidePearl(g, i, x, y); break;
      case MAT.SPONGE: case MAT.WETSPONGE: tideSponge(g, i, x, y); break;
      case MAT.KELP: tideKelp(g, i); break;
      case MAT.BLOWHOLE: tideVent(g, i); break;
      case MAT.PUMICE:
        var oil = sandHas(g, x, y, MAT.OIL);
        if (oil >= 0) {
          heatBecome(g, i, MAT.RUBBLE);
          heatBecome(g, oil, MAT.TAR);
          g.vy[i] = g.vy[oil] = 0;
        }
        break;
    }
  }
  /* Sponges saw only the light that was already on. */
  for (var k = 0; k < n; k++) {
    var i = TIDE_LIST[k];
    if (m[i] !== MAT.SEAGLASS) continue;
    var next = TIDE_NEXT[k], a = next & 255;
    g.aux[i] = a;
    if (a && a <= TIDE_REACH) g.sh[i] = (g.sh[i] & ~7) | (next >> 8);
  }
}

/* A tip knows its height (low four bits) and which way its arm bends.
   Spent cells never grow again, even if the player cuts off the tip. */
const REEF_LEFT = 16, REEF_RIGHT = 32, REEF_STEM = 64, REEF_HEIGHT = 12;
function tideRoom(g: Game, i: number) {
  if (g.m[i] !== MAT.SALTWATER || g.lat[i] || g.bmark?.[i]) return false;
  if (g.T[i] <= HEAT_LO[MAT.SALTWATER] || g.T[i] >= HEAT_HI[MAT.SALTWATER]) return false;
  var x = i % g.gw, y = (i / g.gw) | 0;
  return !peasantAt(g, x, y, 1) && !duckAt(g, x, y, 1);
}
function tideGrow(g: Game, i: number, age: number) {
  if (!tideRoom(g, i)) return false;
  /* As when a plant drinks, the drop takes its melting heat with it.
     The skeleton forms at the temperature of the surrounding brine. */
  g.m[i] = MAT.CORAL; g.vy[i] = 0; g.aux[i] = age;
  g.sh[i] = (g.sh[i] & ~7) | 7;
  heatAccept(g, i);
  return true;
}
function tideStem(g: Game, i: number) {
  g.aux[i] = REEF_STEM;
  g.sh[i] = (g.sh[i] & ~7) | ((g.sh[i] >> 3) & 3);
}
function tideCoral(g: Game, i: number) {
  var a = g.aux[i], height = a & 15, arm = a & (REEF_LEFT | REEF_RIGHT);
  if (a >= REEF_STEM || height >= REEF_HEIGHT || g.tick % (2 * MEADOW_BEAT) || i < g.gw) return;
  var up = i - g.gw, x = i % g.gw;
  if (!tideGrow(g, up, a + 1)) return;
  tideStem(g, i);
  /* Grow the elbow first, so even a one-cell partition stops a fork. */
  if (!arm && (height === 2 || height === 6)) {
    if (x > 0) tideGrow(g, up - 1, REEF_LEFT | (height + 1));
    if (x + 1 < g.gw) tideGrow(g, up + 1, REEF_RIGHT | (height + 1));
  } else if (arm && (height & 1)) {
    var dx = arm === REEF_LEFT ? -1 : 1;
    if (x + dx >= 0 && x + dx < g.gw && tideGrow(g, up + dx, a + 1)) tideStem(g, up);
  }
}

/* A thin dressing of sand on a submerged bed shouldn't seal it off.
   Water can reach the mouth through up to three grains directly above. */
function tideOysterWet(g: Game, i: number, x: number, y: number) {
  if (sandWet(g, x, y) >= 0) return true;
  var j = i - g.gw;
  for (var k = 0; k < 3 && j >= 0 && g.m[j] === MAT.SAND; k++) j -= g.gw;
  return j >= 0 && !!WET[g.m[j]];
}
const OYSTER_READY = 8, OYSTER_REST = 4;
function tideOyster(g: Game, i: number, x: number, y: number) {
  var a = g.aux[i], base = g.sh[i] & ~7;
  if (a >= OYSTER_READY) {
    a = a + 1 >= OYSTER_READY + OYSTER_REST ? 0 : a + 1;
  } else {
    var grain = sandHas(g, x, y, MAT.SAND);
    a = grain >= 0 && tideOysterWet(g, i, x, y) ? a + 1 : 0;
    if (a === OYSTER_READY) {
      heatBecome(g, grain, MAT.PEARL);
      g.sh[grain] &= ~7; g.vy[grain] = 0;
    }
  }
  g.aux[i] = a;
  var tint = (base >> 3) & 3;
  if (a === OYSTER_READY) tint = 7;
  else if (a && a < OYSTER_READY) tint = 4 + Math.floor((a - 1) / 3);
  g.sh[i] = base | tint;
}

/* The colour is in the shade, so it travels even on a flying grain
   (sandFling keeps no aux byte). Ink is water with the same heat books. */
function tidePearl(g: Game, i: number, x: number, y: number) {
  if (g.sh[i] & 7) {
    if (sandHas(g, x, y, MAT.SOAP) >= 0 || sandHas(g, x, y, MAT.FOAM) >= 0) g.sh[i] &= ~7;
    return;
  }
  var j = sandHas(g, x, y, MAT.INK);
  if (j < 0) return;
  var col = inkCol(g.aux[j]);
  if (col < 1 || col > 6) return;
  g.sh[i] |= col;
  sandFlat(g, j);
}

/* On glass, aux 1..32 is the travelling front's remaining reach.
   The next ten beats are a rest (42 down to 33), the first two still
   luminous. Only a front passes the light on. Even a ring goes dark.
   Keep the incoming colour in the high byte of the pending change. */
const TIDE_REACH = 32, TIDE_REST = 42;
function tideLit(a: number) { return a > 0 && (a <= TIDE_REACH || a >= TIDE_REST - 1); }
function tideLight(a: number, sh: number) {
  var light = SAND_LIT[MAT.PEARL][sh];
  return a <= TIDE_REACH ? light : blend32(SAND_PAL[MAT.SEAGLASS][sh], light, a === TIDE_REST ? 0.7 : 0.35);
}
function tideNext(g: Game, i: number) {
  var a = g.aux[i];
  if (a) return a <= TIDE_REACH ? TIDE_REST : a === TIDE_REACH + 1 ? 0 : a - 1;
  var x = i % g.gw, y = (i / g.gw) | 0, best = 0;
  for (var k = 0; k < 4; k++) {
    var j = sandNb(g, x, y, k);
    if (j < 0) continue;
    var v = g.m[j], b = g.aux[j];
    if (v === MAT.PEARL) return TIDE_REACH | ((g.sh[j] & 7) << 8);
    if (v === MAT.INK && inkCol(b) >= 1 && inkCol(b) <= 6) return TIDE_REACH | (inkCol(b) << 8);
    if (v === MAT.SEAGLASS && b <= TIDE_REACH && b - 1 > (best & 255)) best = (b - 1) | ((g.sh[j] & 7) << 8);
  }
  return best;
}

/* A pad can be several cells thick. A drop comes out of the bottom
   of its own column, or stays in the pad if there's nowhere to go. */
const TIDE_LIFT = 16;
function tideOutlet(g: Game, i: number) {
  for (var k = 0; k < TIDE_LIFT; k++) {
    i += g.gw;
    var v = g.m[i];
    if (v !== MAT.SPONGE && v !== MAT.WETSPONGE) return v === MAT.EMPTY ? i : -1;
  }
  return -1;
}
function tideSqueezed(g: Game, i: number, x: number, y: number) {
  if (g.T[i] >= 50 || g.m[i - g.gw] === MAT.SAND) return true;
  for (var k = 0; k < 4; k++) {
    var j = sandNb(g, x, y, k);
    if (j >= 0 && g.m[j] === MAT.SEAGLASS && tideLit(g.aux[j])) return true;
  }
  return false;
}
function tideIntake(g: Game, x: number, y: number) {
  for (var k = 0; k < 4; k++) {
    if (k === 1) continue;  /* don't drink back the drop below */
    var p = sandNb(g, x, y, k);
    if (p >= 0 && g.m[p] === MAT.WATER && !g.lat[p]) return p;
  }
  return -1;
}
function tideSponge(g: Game, i: number, x: number, y: number) {
  var wet = g.m[i] === MAT.WETSPONGE;
  if (tideSqueezed(g, i, x, y) !== wet) return;   /* dry under a load, or full and at rest */
  var j = wet ? tideOutlet(g, i) : tideIntake(g, x, y);
  if (j < 0) return;
  /* Wet pad + air has the same capacity as dry pad + water. The
     melting heat depends on the drop's shade, so carry it both ways. */
  heatShare(g, i, j);
  if (wet) g.sh[j] = g.sh[i]; else g.sh[i] = g.sh[j];
  g.m[i] = wet ? MAT.SPONGE : MAT.WETSPONGE;
  g.m[j] = wet ? MAT.WATER : MAT.EMPTY;
  g.aux[i] = g.aux[j] = g.vy[i] = g.vy[j] = 0;
  heatAccept(g, i); heatAccept(g, j);
}

/* Look down from the tip as far as the wick can reach. */
function tideSource(g: Game, i: number) {
  for (var n = 0; n < TIDE_LIFT && g.m[i] === MAT.KELP; n++) i += g.gw;
  return i;
}
/* Only the top of a wick counts. Light a quarter of the stem each
   beat, from the waterline up, then lift that very drop into the air. */
function tideKelp(g: Game, i: number) {
  var gw = g.gw, up = i - gw;
  if (g.m[up] !== MAT.EMPTY) { g.aux[i] = 0; return; }
  var src = tideSource(g, i), n = (src - i) / gw;
  if (g.m[src] !== MAT.WATER) { g.aux[i] = 0; return; }
  var a = g.aux[i] % 4 + 1;
  /* Round outwards so even a short wick shows a pulse. */
  for (var k = Math.floor((a - 1) * n / 4); k < Math.ceil(a * n / 4); k++) g.sh[src - (k + 1) * gw] |= 4;
  g.aux[i] = a % 4;
  if (a === 4) {
    sandSwap(g, src, up);
    g.vy[up] = 0;
  }
}

/* Fizz and fresh water have identical heat books. Let the usual fizz
   rules take it from here, including the ride for a drop of honey. */
function tideVent(g: Game, i: number) {
  var j = i - g.gw;
  var a = g.m[j] === MAT.WATER ? g.aux[i] % 4 + 1 : 0;
  if (a === 4) {
    heatSync(g, j);
    g.m[j] = MAT.FIZZ; g.aux[j] = 0;
    sandPrimeFizz(g, j);
    g.aux[j] |= FIZZ_VENT;
    heatAccept(g, j);
  }
  g.aux[i] = a;
  g.sh[i] = (g.sh[i] & ~7) | (a ? 3 + a : (g.sh[i] >> 3) & 3);
}

function tideReadout(g: Game, i: number, v: number) {
  var a = g.aux[i], colour = INK_NAMES[g.sh[i] & 7] || "white", x = i % g.gw, y = (i / g.gw) | 0;
  switch (v) {
    case MAT.CORAL:
      if (a >= REEF_STEM) return "  old stem";
      if ((a & 15) >= REEF_HEIGHT) return "  fully grown";
      if (g.m[i - g.gw] !== MAT.SALTWATER) return "  needs brine above";
      return tideRoom(g, i - g.gw) ? "  growing" : "  waiting for room";
    case MAT.OYSTER:
      if (a >= OYSTER_READY) return a === OYSTER_READY ? "  pearl!" : "  resting";
      if (a) return "  pearl " + a + "/" + OYSTER_READY;
      if (sandHas(g, x, y, MAT.SAND) < 0) return "  needs sand";
      return tideOysterWet(g, i, x, y) ? "  ready for a pearl" : "  needs water";
    case MAT.PEARL: return "  " + colour + (g.sh[i] & 7 ? " · wash with soap" : " · dip in ink");
    case MAT.SEAGLASS:
      if (a) return tideLit(a) ? "  lit " + colour : "  resting";
      return tideNext(g, i) ? "  ready to light" : "  add pearl or ink";
    case MAT.SPONGE:
      if (tideSqueezed(g, i, x, y)) return "  squeezed";
      return tideIntake(g, x, y) >= 0 ? "  ready to soak" : "  dry · add water";
    case MAT.WETSPONGE:
      if (tideOutlet(g, i) < 0) return "  blocked below";
      return tideSqueezed(g, i, x, y) ? "  ready to drip" : "  full · add sand";
    case MAT.KELP:
      if (a) return "  lifting " + a + "/4";
      if (g.sh[i] & 4) return "  lifting";
      if (g.m[i - g.gw] === MAT.KELP) return "  water below · air above";
      if (g.m[i - g.gw] !== MAT.EMPTY) return "  tip blocked";
      var source = g.m[tideSource(g, i)];
      if (source === MAT.KELP) return "  too tall · 16 max";
      return source === MAT.WATER ? "  ready to lift" : "  needs water below";
    case MAT.BLOWHOLE:
      if (a) return a === 4 ? "  spray!" : "  bubbling " + a + "/4";
      return g.m[i - g.gw] === MAT.WATER ? "  ready to bubble" : "  add water above";
    case MAT.PUMICE: return "  floats · oil makes tar";
  }
}
