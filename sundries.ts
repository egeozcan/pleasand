/* =====================================================================
   PLEASAND  --  sundries.ts

   ten new brushes and the things they turn into (docs/sundries-plan.md).
   the pantry: FLOUR (water makes it DOUGH, which rises warm and bakes
   into BREAD, which chars into coal), SUGAR (it melts into CARAMEL,
   which sets into CANDY) and PEPPER. INK, which blooms through water
   in three colours and mixes. TAR, which sets on hot sand into ROAD.
   SULFUR, which burns slow and blue and leaves a STINK that sinks. and
   THERMITE, which burns white through iron.

   how the powders and liquids move is the shared step's (world.ts, and
   the Rust, wasm/src/lib.rs: sugar, sulfur, thermite, dough and bread
   are powders, caramel and tar run as honey does, ink as water, stink
   is its own gas, in both). flour, pepper and the two burning ones have
   their own turns, here, which the Rust hands back to (js_turn). what
   heat does to them is heat.ts's. the slower things (flour wetting into
   dough, dough rising, ink blooming, mixing and fading, tar setting
   into road) run on the meadow's beat, after the step, as the curios'
   do.

   and what they do to the villagers and the ducks, which is most of it.
   ===================================================================== */
"use strict";

/* the harness turns this off to replay valleys recorded before sundries (scenario version 26). off, nothing on the
   beat, and nothing a villager or a duck does about them, runs. (how they move and what heat does to them is never
   turned off: off, nobody can paint them) */
var SUNDRIES = true;
/* how long a grain of sulfur, and of thermite, burns (ticks) */
const SUN_SULFUR_BURN = 180, SUN_THERMITE_BURN = 90;
/* the meadow walk passes these over: they have nothing to do on the beat (flour, dough, ink and tar do) */
var MEADOW_SKIP = new Uint8Array(NMAT);
for (var v = MAT.FLOUR; v < NMAT; v++) MEADOW_SKIP[v] = v === MAT.FLOUR || v === MAT.DOUGH || v === MAT.INK || v === MAT.TAR ? 0 : 1;
function sundriesIs(v: number) { return v >= MAT.FLOUR && v <= MAT.BURNTHERMITE; }

/* -------------------------------------------------------------------
   THE TURNS (world.ts sandTurn: the Rust hands these back, js_turn)
   ------------------------------------------------------------------- */
/* true if it was one of ours, and has had its turn */
function sundriesTurn(g: Game, i: number, x: number, y: number, v: number) {
  switch (v) {
    case MAT.FLOUR: sundriesFlour(g, i, x, y); return true;
    case MAT.PEPPER: sundriesPepper(g, i, x, y); return true;
    case MAT.STINK: sandStink(g, i, x, y); return true;
    case MAT.BURNSULFUR: case MAT.BURNTHERMITE: sundriesBurn(g, i, x, y, v); return true;
  }
  return false;
}
/* a grain at rest, seen as sandPowder sees sand at rest: one die, and still (the step's REST_KIND look, again, for the JS
   step's plain walk, which does not look first) */
function sundriesAtRest(g: Game, i: number, x: number, y: number, v: number) {
  if (y + 1 >= g.gh) return false;
  var m = g.m, gw = g.gw, r = v << MAT_SHIFT, j = i + gw;
  if (SAND_CANT[r | m[j]] && (y === 0 || SAND_NOFLOAT[r | m[i - gw]]) &&
      (x === 0 || SAND_CANT[r | m[j - 1]]) && (x === gw - 1 || SAND_CANT[r | m[j + 1]])) {
    g.vy[i] = 0; Math.random(); return true;
  }
  return false;
}
/* flour: a falling grain touching a flame, an ember, a torch, lava or a burning grain goes up in a flash, and the flash
   touches the next grain down. a heap only scorches (heat.ts, at 250) */
function sundriesFlour(g: Game, i: number, x: number, y: number) {   /* (and lib.rs flour, die for die) */
  if (sundriesAtRest(g, i, x, y, MAT.FLOUR)) return;
  if (y + 1 < g.gh && AIRY[g.m[i + g.gw]] && sandHotNb(g, x, y) >= 0) {
    heatBecome(g, i, MAT.FIRE); g.sh[i] = SAND_CLEAN; g.fx.whoosh++;
    return;
  }
  sandPowder(g, i, x, y);
}
/* pepper: so light it drifts. with air under it, it falls one tick in three and steps aside one in three */
function sundriesPepper(g: Game, i: number, x: number, y: number) {   /* (and lib.rs pepper, die for die) */
  if (sundriesAtRest(g, i, x, y, MAT.PEPPER)) return;
  if (y + 1 < g.gh && g.m[i + g.gw] === MAT.EMPTY) {
    var r = Math.random();
    if (r >= 1 / 3) {
      if (r < 2 / 3) {
        var nx = x + (Math.random() < 0.5 ? -1 : 1);
        if (nx >= 0 && nx < g.gw && g.m[i - x + nx] === MAT.EMPTY && g.stamp[i - x + nx] !== g.tick) sandSwap(g, i, i - x + nx);
      }
      return;
    }
  }
  sandPowder(g, i, x, y);
}
/* stink (and the Rust's stink(), the same rule): soaked up by fresh water, foam or mud; fades; hot, it rises as smoke does;
   cool, it is heavy, and creeps down, off ledges and into hollows, past lighter gases */
function sandStink(g: Game, i: number, x: number, y: number) {   /* (and lib.rs stink, die for die) */
  var m = g.m, gw = g.gw, k, j, t, r;
  for (k = 0; k < 4; k++) {
    j = sandNb(g, x, y, k);
    if (j >= 0 && ((t = m[j]) === MAT.WATER || t === MAT.FOAM || t === MAT.MUD)) { heatVanish(g, i); return; }
  }
  if (Math.random() < 1 / 900) { heatVanish(g, i); return; }
  if (g.T[i] > 60) {
    if (y > 0) { j = i - gw; if (m[j] === MAT.EMPTY || ((m[j] === MAT.SMOKE || m[j] === MAT.STEAM) && g.stamp[j] !== g.tick)) { sandSwap(g, i, j); return; } }
    if (Math.random() < 0.5) { var d = Math.random() < 0.5 ? -1 : 1; if (x + d >= 0 && x + d < gw && m[i + d] === MAT.EMPTY) sandSwap(g, i, i + d); }
    return;
  }
  if (Math.random() >= 0.6) return;
  r = Math.random();
  if (r < 0.45) {
    if (y + 1 < g.gh) { j = i + gw; t = m[j]; if (t === MAT.EMPTY || ((t === MAT.STEAM || t === MAT.SMOKE || t === MAT.GAS) && g.stamp[j] !== g.tick)) sandSwap(g, i, j); }
  } else if (r < 0.55) {
    if (y > 0 && m[i - gw] === MAT.EMPTY) sandSwap(g, i, i - gw);
  } else {
    var dd = r < 0.775 ? -1 : 1;
    if (x + dd >= 0 && x + dd < gw && m[i + dd] === MAT.EMPTY) sandSwap(g, i, i + dd);
  }
}
/* sulfur and thermite, burning: a heat source (heat.ts) that lights a fuse beside it, counts down and falls as a powder.
   sulfur breathes out stink twice and is gone. thermite throws sparks, now and then melts the iron or glass it touches
   outright, paying for it out of its own heat, and ends as molten iron */
function sundriesBurn(g: Game, i: number, x: number, y: number, v: number) {
  var m = g.m, gw = g.gw, sulfur = v === MAT.BURNSULFUR, full = sulfur ? SUN_SULFUR_BURN : SUN_THERMITE_BURN, a = g.aux[i], k, j;
  sandPrimeBeside(g, i, v);
  if (a === 0 || a > full) a = full;
  a--;
  g.aux[i] = a;
  if (sulfur) {
    if (a === 120 || a === 60) {
      for (k = 0; k < 4; k++) {
        j = sandNb(g, x, y, k === 0 ? 0 : k === 1 ? 2 : k === 2 ? 3 : 1);
        if (j >= 0 && m[j] === MAT.EMPTY) { heatBecome(g, j, MAT.STINK); g.sh[j] = g.sh[i]; break; }
      }
    }
    if (a === 0) { heatVanish(g, i); return; }
  } else {
    if (!g.sunTherm) g.sunTherm = { x: x, y: y, t: g.tick };
    else { g.sunTherm.x = x; g.sunTherm.y = y; g.sunTherm.t = g.tick; }
    if ((a & 7) === 0 && g.np < PMAX - 400) sparks(g, x + 0.5, y, 2, 0.6, SPARK_HOT, 10, 0.5);
    if (a === 0) {
      var q = heatQ(g, i, MAT.BURNTHERMITE, 0, g.sh[i]);
      m[i] = MAT.LAVA; g.aux[i] = MAT.METAL; g.vy[i] = 0;
      heatSetQ(g, i, q);
      return;
    }
    if (Math.random() < 1 / 15) sundriesCut(g, i, x, y);
  }
  sandPowder(g, i, x, y);
}
/* thermite melting a touching cell of iron or glass outright, if it holds the heat that takes */
function sundriesCut(g: Game, i: number, x: number, y: number) {
  var m = g.m;
  for (var k = 0; k < 4; k++) {
    var j = sandNb(g, x, y, k);
    if (j < 0) continue;
    var t = m[j];
    if (t !== MAT.METAL && t !== MAT.GIRDER && t !== MAT.GLASS) continue;
    var to = t === MAT.GLASS ? MAT.GLASS : MAT.METAL;
    heatSync(g, i); heatSync(g, j);
    var qj = heatQ(g, j), qi = heatQ(g, i);
    var want = HEAT_C[MAT.LAVA] * (LAVA_LO[to] + 50 - AMBIENT) + heatH0(MAT.LAVA, to, g.sh[j]);
    var need = want - qj;
    if (need <= 0 || qi - need < 0) return;
    m[j] = MAT.LAVA; g.aux[j] = to; g.vy[j] = 0;
    heatSetQ(g, j, qj + need);
    heatSetQ(g, i, qi - need);
    g.fx.hiss++;
    return;
  }
}

/* -------------------------------------------------------------------
   THE BEAT (meadow.ts lists them: sundriesNote)
   ------------------------------------------------------------------- */
var SUN_LIST = new Int32Array(256), SUN_N = 0;
function sundriesNote(i: number) {
  if (SUN_N === SUN_LIST.length) { var a = new Int32Array(SUN_LIST.length * 2); a.set(SUN_LIST); SUN_LIST = a; }
  SUN_LIST[SUN_N++] = i;
}
function sundriesStep(g: Game) {
  if (!SUNDRIES) { SUN_N = 0; return; }
  if (!MEADOWS) {
    SUN_N = 0;
    var m = g.m;
    for (var i = 0; i < m.length; i++) if (m[i] >= MAT.FLOUR && !MEADOW_SKIP[m[i]]) sundriesNote(i);
  }
  var n = SUN_N;
  SUN_N = 0;
  for (var k = 0; k < n; k++) {
    var j = SUN_LIST[k], v = g.m[j], gw = g.gw, x = j % gw, y = (j / gw) | 0;
    if (v === MAT.FLOUR) sundriesWet(g, j, x, y);
    else if (v === MAT.DOUGH) sundriesRise(g, j, x, y);
    else if (v === MAT.INK) sundriesInk(g, j, x, y);
    else if (v === MAT.TAR) sundriesTar(g, j, x, y);
  }
}
/* flour and fresh water: dough. the water goes into it (and its heat with it, as water drunk or drained does) */
function sundriesWet(g: Game, i: number, x: number, y: number) {
  var j = sandHas(g, x, y, MAT.WATER);
  if (j < 0 || Math.random() >= 0.5) return;
  heatVanish(g, j);
  heatBecome(g, i, MAT.DOUGH);
}
/* warm dough rises: the air over it becomes dough, up to three cells over the first (the count is in aux) */
function sundriesRise(g: Game, i: number, x: number, y: number) {
  var c = g.aux[i] & 3;
  if (c >= 3 || g.T[i] < 30 || y === 0 || g.m[i - g.gw] !== MAT.EMPTY || Math.random() >= 0.25) return;
  var j = i - g.gw;
  heatBecome(g, j, MAT.DOUGH);
  g.aux[j] = c + 1; g.sh[j] = g.sh[i];
  g.aux[i] = (g.aux[i] & ~3) | 3;
}
/* ink: aux holds the colour (bits 0-2: 1 red, 2 yellow, 3 blue, 4 orange, 5 green, 6 purple) and how strong it is (bits
   3-5). it blooms into fresh water, a step weaker; two primaries touching mix; with no water by it, it fades. at 0 it is
   water again (the same water, on the same books: heat.ts) */
var INK_MIX = [0, 0, 0, 4, 6, 5];   /* (by a + b of two primaries: 1+2 orange, 1+3 purple, 2+3 green) */
function inkCol(a: number) { return a & 7; }
function inkStr(a: number) { return (a >> 3) & 7; }
function sundriesInk(g: Game, i: number, x: number, y: number) {
  var m = g.m, a = g.aux[i], col = inkCol(a), s = inkStr(a), k, j, wet = false;
  if (s === 0 || col === 0) { heatBecome(g, i, MAT.WATER); return; }
  for (k = 0; k < 4; k++) {
    j = sandNb(g, x, y, k);
    if (j < 0) continue;
    if (m[j] === MAT.WATER) {
      wet = true;
      if (s > 0 && Math.random() < 0.5) {
        heatBecome(g, j, MAT.INK);
        g.aux[j] = col | ((s - 1) << 3);
        s--;
      }
    } else if (m[j] === MAT.INK) {
      var b = g.aux[j], cb = inkCol(b);
      if (col <= 3 && cb <= 3 && cb && cb !== col) {
        var mix = INK_MIX[col + cb], sm = Math.min(s, inkStr(b));
        g.aux[j] = mix | (sm << 3); col = mix; s = sm;
      }
    }
  }
  if (!wet && Math.random() < 1 / 8) s--;
  if (s <= 0) { heatBecome(g, i, MAT.WATER); return; }
  g.aux[i] = col | (s << 3);
}
/* hot tar on sand: both set into road */
function sundriesTar(g: Game, i: number, x: number, y: number) {
  var t = g.T[i];
  if (t < 80 || t > 300) return;
  var j = sandHas(g, x, y, MAT.SAND);
  if (j < 0 || Math.random() >= 0.5) return;
  heatBecome(g, i, MAT.ROAD); g.vy[i] = 0;
  heatBecome(g, j, MAT.ROAD); g.vy[j] = 0;
  g.fx.hiss++;
}

/* -------------------------------------------------------------------
   INK: the colour of the next stroke, and how it is drawn
   ------------------------------------------------------------------- */
interface Game { inkNext?: number; inkFresh?: boolean; sunNews?: number; sunFlourT?: number; tarPrints?: { x: number; y: number; t: number }[]; sunTherm?: { x: number; y: number; t: number }; sunWatchT?: number; }
var INK_NAMES = ["", "red", "yellow", "blue", "orange", "green", "purple"];
var INK_HEX = ["#ffffff", "#e8304a", "#ffd84a", "#3a5af0", "#ff8a2a", "#3ab050", "#9a4ac8"];
var INK_32 = INK_HEX.map(function (h) { return hex32(h); });
/* the colour the next stroke will be (1, 2 or 3), and the step to the next one, once a stroke */
function inkNext(g: Game) { var c = g.inkNext || 1; return c >= 1 && c <= 6 ? c : 1; }
function inkStep(g: Game) { var c = inkNext(g); g.inkNext = c >= 3 ? 1 : c + 1; }
/* a new stroke of ink: the next colour, but the first stroke, or the first after the eyedropper, keeps the one it has */
function inkPress(g: Game) {
  if (g.inkNext == null || g.inkFresh) { g.inkNext = inkNext(g); g.inkFresh = false; }
  else inkStep(g);
}
/* the colour the next press will paint, as inkPress will choose it (the bar's "next stroke") */
function inkComing(g: Game) { var c = inkNext(g); return g.inkNext == null || g.inkFresh ? c : c >= 3 ? 1 : c + 1; }
/* (colour, strength, shade): water's own colour, a little down, dyed by how strong it is */
var INK_PAL = new Uint32Array(6 * 8 * 256);
/* the road's yellow dash, #f0c840 (wasm/src/lib.rs ROAD_DASH) */
var ROAD_DASH = 0xff40c8f0;
(function () {
  var deep = SAND_DEEP[MAT.WATER];
  for (var c = 1; c <= 6; c++) for (var s = 0; s < 8; s++) for (var sh = 0; sh < 256; sh++)
    INK_PAL[((c - 1) * 8 + s) * 256 + sh] = blend32(deep[2 * 256 + sh], INK_32[c], 0.3 + 0.6 * s / 7);
})();
function inkColour(a: number, sh: number) {
  var c = a & 7;
  if (c < 1 || c > 6) c = 3;
  return INK_PAL[((c - 1) * 8 + ((a >> 3) & 7)) * 256 + (sh & 255)];
}

/* what the readout says about one, after its name and temperature */
function sundriesReadout(g: Game, j: number, v: number) {
  var a = g.aux[j], t = g.T[j];
  switch (v) {
    case MAT.FLOUR: return "  add water · pour it past a flame";
    case MAT.DOUGH: return (a & 3) === 3 ? "  risen · bake past 150" : (t >= 30 ? "  rising" : "  warm it to rise · bake past 150");
    case MAT.BREAD: return "  a meal · ducks love it · coal past 400";
    case MAT.SUGAR: return "  melts at 160";
    case MAT.CARAMEL: return "  hot! · sets into candy below 90";
    case MAT.CANDY: return "  lick it · melts at 120";
    case MAT.PEPPER: return "  ah... ah...";
    case MAT.INK: return "  " + (INK_NAMES[a & 7] || "blue") + " · " + ((a >> 3) & 7) + "/7 · it is dye, not a bucket";
    case MAT.TAR: return t < 60 ? "  thick · grabs boots" : "  runny · on hot sand it sets into road";
    case MAT.ROAD: return "  peasants walk it faster";
    case MAT.SULFUR: return "  light it: 230 · lay a line";
    case MAT.STINK: return "  phew · water soaks it up · the ducks do not care";
    case MAT.THERMITE: return "  needs a torch: 500";
    case MAT.BURNSULFUR: return "  burning blue · " + Math.ceil(a / 60) + "s";
    case MAT.BURNTHERMITE: return "  2500\u00b0 · " + Math.ceil(a / 60) + "s";
  }
  return "";
}

/* =====================================================================
   THE VILLAGERS
   ===================================================================== */
interface Peasant {
  flourUntil?: number; ghostT?: number; tummyUntil?: number; tummySlow?: number; rushUntil?: number; crashUntil?: number;
  crashSlow?: number; rushSafe?: number; rushHopT?: number; sneezeT?: number; sneezeAt?: number; shirt0?: number; dyeCol?: number;
  sunT?: number; tarHold?: number; tarSafe?: number; printUntil?: number; printX?: number; phewT?: number; noseUntil?: number; roadT?: number;
  roadUntil?: number; sunReactT?: number; caramelT?: number; smellUntil?: number; sulfurT?: number; sniffUntil?: number;
  tongueUntil?: number; doughT?: number; tarSaid?: number;
}
const SUN_FLOURY = 720, SUN_TUMMY = 240, SUN_TUMMY_SLOW = 600, SUN_RUSH = 480, SUN_CRASH = 300, SUN_RUSH_AGAIN = 1800;
const SUN_SNEEZE_WIND = 40, SUN_SNEEZE_AGAIN = 360, SUN_TAR_HOLD = 90, SUN_TAR_SAFE = 600, SUN_PRINTS = 360, SUN_PRINT_FADE = 1200;
const SUN_REACT = 30;
var SUN_FLOUR32 = hex32("#f2e6cf"), SUN_TAR32 = hex32("#141214"), SUN_TONGUE32 = hex32("#ff7a9a");
P_SAY.ghostScare = ["GHOST!", "aaah!", "you're dead!", "a ghost!", "AAAH! oh. it's you"];
P_SAY.onlyFlour = ["it's only flour", "boo?", "i'm baking!", "just flour"];
P_SAY.tummy = ["ugh", "too doughy", "my tummy", "should have baked it"];
P_SAY.bread = ["warm bread!", "fresh loaf", "mmm, crust"];
P_SAY.larder = ["one for the larder", "for later", "into the pocket"];
P_SAY.sugarRush = ["WHEEE", "faster!", "i can hear colours", "SUGAR!", "can't stop"];
P_SAY.crash = ["so... sleepy", "*yawn*", "need a sit", "no more sugar"];
P_SAY.caramel = ["mmm, burnt sugar", "smells like toffee", "caramel!"];
P_SAY.candy = ["sweet!", "lick", "candy!"];
P_SAY.ahh = ["ah...", "ah... ah...", "aah..."];
P_SAY.achoo = ["ACHOO!", "AH-CHOO!", "atchoo!", "*sneeze*"];
P_SAY.dyed = ["my shirt!", "new colours", "how do i look?", "it won't come out"];
P_SAY.tar = ["it's got my boots!", "stuck!", "sticky!", "let go!"];
P_SAY.schlorp = ["schlorp", "free!", "phew, boots"];
P_SAY.road = ["lovely road", "smooth!", "no more mud"];
P_SAY.sulfur = ["rotten eggs?", "what's that smell", "eggy"];
P_SAY.stinky = ["PHEW!", "rotten eggs!", "who did that?", "ugh, the smell"];
P_SAY.thermite = ["ooh", "too bright!", "it's eating the iron", "don't look at it"];
var SUN_NEWS: [string, string][] = [
  ["is covered in flour", "#f2e6cf"], ["screamed at a floury ghost", "#f4f0ff"], ["ate raw dough, and has a tummy ache", "#ecd9a8"],
  ["ate the first loaf", "#d99a4c"], ["put a loaf by for later", "#c98a3e"], ["has a sugar rush", "#fbfbff"],
  ["licked the candy", "#f2b44a"], ["smelled burnt sugar", "#c97a28"], ["sneezed the pepper everywhere", "#c8c0b8"],
  ["sniffed the sulfur: rotten eggs", "#e8d23a"], ["came out of the pond ", "#8ab0ff"], ["is stuck in tar", "#6e6660"],
  ["walked the new road", "#a8a8b0"], ["held their nose: PHEW", "#a8b45a"], ["stopped to watch the thermite burn", "#fff6d0"]
];
const SN_FLOUR = 0, SN_GHOST = 1, SN_TUMMY = 2, SN_LOAF = 3, SN_LARDER = 4, SN_RUSH = 5, SN_CANDY = 6, SN_CARAMEL = 7, SN_SNEEZE = 8,
      SN_SULFUR = 9, SN_DYED = 10, SN_TAR = 11, SN_ROAD = 12, SN_PHEW = 13, SN_WATCH = 14, SN_DUCK = 15;
function sundriesNews(g: Game, p: Peasant, k: number, extra?: string) {
  if ((g.sunNews || 0) & (1 << k)) return;
  g.sunNews = (g.sunNews || 0) | (1 << k);
  feed(g, p.name + " " + SUN_NEWS[k][0] + (extra || ""), SUN_NEWS[k][1], "sundry" + k, p);
}
/* busy with something that matters (curios.ts curiosUrgent), or in no state to react */
function sundriesBusy(p: Peasant) { return curiosUrgent(p) || p.sleep > 0 || p.stun > 0 || p.slip > 0 || !!p.climb || !!p.rope; }
/* the one-reaction gate: at most one movement reaction every half second */
function sundriesReact(g: Game, p: Peasant) {
  if (p.sunReactT > g.tick) return false;
  p.sunReactT = g.tick + SUN_REACT;
  return true;
}
/* is anything of ours on them, or any effect of ours running: if not, the step leaves them be, and draws no dice */
/* (one field for all of them, p.sunT, the last tick any runs to, set by sundriesUntil wherever one is started: one look a
   tick for each villager, not thirteen at fields most of them never had) */
function sundriesOn(g: Game, p: Peasant) { return p.sunT > g.tick; }
function sundriesUntil(p: Peasant, u: number) { if (!(p.sunT >= u)) p.sunT = u; }
/* within r of the cell (x, y), any v (a test set) */
function sundriesNear(g: Game, x: number, y: number, r: number, set: Uint8Array, ry?: number) {
  var gw = g.gw, m = g.m;
  if (ry == null) ry = r;   /* (taller than wide, if asked) */
  for (var dy = -ry; dy <= ry; dy++) {
    var yy = y + dy;
    if (yy < 0 || yy >= g.gh) continue;
    for (var dx = -r; dx <= r; dx++) {
      var xx = x + dx;
      if (xx >= 0 && xx < gw && set[m[yy * gw + xx]]) return yy * gw + xx;
    }
  }
  return -1;
}
var SUN_ANY = new Uint8Array(NMAT); for (var v = MAT.FLOUR; v < NMAT; v++) SUN_ANY[v] = 1;
var SUN_PEPPER = new Uint8Array(NMAT); SUN_PEPPER[MAT.PEPPER] = 1;
var SUN_STINK = new Uint8Array(NMAT); SUN_STINK[MAT.STINK] = 1;
var SUN_CARAMEL = new Uint8Array(NMAT); SUN_CARAMEL[MAT.CARAMEL] = 1;
var SUN_SULFUR = new Uint8Array(NMAT); SUN_SULFUR[MAT.SULFUR] = 1;
var SUN_BURNT = new Uint8Array(NMAT); SUN_BURNT[MAT.BURNTHERMITE] = 1;
/* any of what the look round below looks for, in the one box that holds all its looks (x ±3, the head's row less 2 to the feet) */
var SUN_LOOK = new Uint8Array(NMAT); SUN_LOOK[MAT.PEPPER] = SUN_LOOK[MAT.STINK] = SUN_LOOK[MAT.CARAMEL] = SUN_LOOK[MAT.SULFUR] = 1;
var SUN_LAVA = new Uint8Array(NMAT); SUN_LAVA[MAT.LAVA] = 1;
/* what a sneeze blows along: loose and light. never seed or litter (somebody's), never anything that flashes */
var SUN_BLOWN = new Uint8Array(NMAT);
[MAT.PEPPER, MAT.SUGAR, MAT.ASH, MAT.SALT, MAT.SNOW, MAT.SMOKE, MAT.STEAM, MAT.STINK].forEach(function (v) { SUN_BLOWN[v] = 1; });

/* what our things do to a peasant on their feet, each tick (pStep, beside curiosBody). cf, cm, ch, cb: the cells at their
   feet, chest, head and under them. (true would be: it moved them. it never does) */
function sundriesBody(g: Game, p: Peasant, fx: number, fy: number, cf: number, cm: number, ch: number, cb: number) {
  var t = g.tick, side = pCell(g, fx + p.dir, fy), look = ((t + p.id) & 7) === 0;
  /* nothing of ours at hand or on them, and not a look round this tick: the usual (and no dice drawn) */
  if (cf < MAT.FLOUR && cm < MAT.FLOUR && ch < MAT.FLOUR && cb < MAT.FLOUR && side < MAT.FLOUR && !look && !sundriesOn(g, p) && !p.dyeCol) return false;
  /* the look round: one pass over the box that holds every one of its looks, and the close looks only if that finds any.
     the same answers, for a fifth of the cells (in a valley with none of these, which is most of them) */
  var seen = look && sundriesNear(g, fx, fy - 5, 3, SUN_LOOK, 5) >= 0;
  /* washed: foam takes everything off (and puts the shirt back); water rinses flour */
  /* (only what is there to wash: nobody gets a field they never had, so a village without any of these is as it was) */
  if (cf === MAT.FOAM || cm === MAT.FOAM) { if (p.flourUntil) p.flourUntil = 0; if (p.printUntil) p.printUntil = 0; sundriesWash(g, p); }
  if ((WET[cf] || WET[cm]) && p.flourUntil) p.flourUntil = 0;
  /* flour on their head or their chest: floury, and a ghost to anybody who does not know */
  if (ch === MAT.FLOUR || cm === MAT.FLOUR) {
    if (!(p.flourUntil > t)) { sundriesNews(g, p, SN_FLOUR); }
    p.flourUntil = t + SUN_FLOURY; sundriesUntil(p, p.flourUntil);
    if (!(g.sunFlourT >= p.flourUntil)) g.sunFlourT = p.flourUntil;   /* (the last anybody is floury till: no ghosts to look for after it) */
  }
  /* ink, at their feet, chest or head: their shirt takes the colour, for good */
  var inkJ = ch === MAT.INK ? (fy - 7) * g.gw + fx : cm === MAT.INK ? (fy - 4) * g.gw + fx : cf === MAT.INK ? fy * g.gw + fx : -1;
  if (inkJ >= 0 && inkJ < g.m.length) sundriesDye(g, p, inkCol(g.aux[inkJ]));
  /* the road, under them */
  if (cb === MAT.ROAD) {
    if (!(p.roadUntil > t) && !(p.roadT > 0)) { p.roadT = 1; pSay(g, p, "road", true); sundriesNews(g, p, SN_ROAD); }
    p.roadUntil = t + 20; sundriesUntil(p, p.roadUntil);
  }
  /* tar: stepping into it, cool, not swimming: held by the boots */
  if (cf === MAT.TAR && !p.swimming && !(p.tarSafe > t) && !(p.tarHold > t) && g.T[fy * g.gw + fx] <= P_SCALD && sundriesReact(g, p)) {
    p.tarHold = t + (curiosUrgent(p) ? 30 : SUN_TAR_HOLD); p.tarSafe = t + SUN_TAR_SAFE; sundriesUntil(p, p.tarHold);
    pSay(g, p, "tar", true); sundriesNews(g, p, SN_TAR);
  }
  /* a trail of black footprints */
  if (p.printUntil > t && p.printX !== fx && cb !== MAT.EMPTY && !LIQUID[cb]) {
    p.printX = fx;
    var P = g.tarPrints || (g.tarPrints = []);
    P.push({ x: fx, y: fy + 1, t: t });
    if (P.length > 64) P.shift();
  }
  /* pepper at their head or chest, or round their head: ah... (the sneeze itself is in sundriesHold, when it comes) */
  if (!(p.sneezeT > t) && !(p.sneezeAt > t) && !p.sleep &&
      (ch === MAT.PEPPER || cm === MAT.PEPPER || (seen && sundriesNear(g, fx, fy - 7, 1, SUN_PEPPER) >= 0))) {
    p.sneezeT = t + SUN_SNEEZE_WIND; p.sneezeAt = t + SUN_SNEEZE_WIND + SUN_SNEEZE_AGAIN; sundriesUntil(p, p.sneezeT);
    pSay(g, p, "ahh", true);
  }
  /* stink at their head or chest, or close by it: PHEW. and, out in the open, away from it */
  if (!(p.phewT > t) && (ch === MAT.STINK || cm === MAT.STINK || (seen && sundriesNear(g, fx, fy - 7, 2, SUN_STINK) >= 0))) {
    p.phewT = t + 300; p.noseUntil = t + 180; sundriesUntil(p, p.noseUntil);
    pSay(g, p, "stinky", true); sundriesNews(g, p, SN_PHEW);
    var sj = sundriesNear(g, fx, fy - 5, 3, SUN_STINK);
    if (sj >= 0 && !sundriesIndoors(g, p) && !sundriesBusy(p) && sundriesReact(g, p)) sundriesBackOff(g, p, sj % g.gw);
  }
  /* something to eat, or to lick, within reach, and peckish */
  if (p.hunger >= I_FED && !p.fire && !(p.panic > 0) && !sundriesBusy(p) && !p.swimming) sundriesSnack(g, p, fx, fy);
  /* a loaf passed, well fed, nothing in the pocket: one for the larder */
  if (HARDY && p.hunger < I_FED && !p.sheaves && !sundriesBusy(p) && (cf === MAT.BREAD || side === MAT.BREAD)) {
    var bj = cf === MAT.BREAD ? fy * g.gw + fx : fy * g.gw + fx + p.dir;
    if (sundriesLoafOk(g, bj)) {
      heatVacate(g, bj); p.sheaves = 1;
      pSay(g, p, "larder", true); sundriesNews(g, p, SN_LARDER);
    }
  }
  if (look) {
    /* hot caramel close by: the smell of it */
    if (seen && !(p.caramelT > t) && sundriesNear(g, fx, fy - 3, 3, SUN_CARAMEL) >= 0) {   /* (from the feet up: a puddle lies on their own floor) */
      p.caramelT = t + 3600; p.smellUntil = t + 180; sundriesUntil(p, p.smellUntil);
      pSay(g, p, "caramel", true); sundriesNews(g, p, SN_CARAMEL);
    }
    /* a heap of sulfur: a sniff */
    if (seen && !(p.sulfurT > t) && sundriesNear(g, fx, fy - 2, 2, SUN_SULFUR) >= 0) {
      p.sulfurT = t + 3600; p.sniffUntil = t + 120; sundriesUntil(p, p.sniffUntil);
      pSay(g, p, "sulfur", true); sundriesNews(g, p, SN_SULFUR);
    }
    /* thermite burning close by (and not there to watch it): back off */
    if (g.sunTherm && g.sunTherm.t >= t - 1 && !(p.task && p.task.of === "thermite")) {   /* (sundriesBurn stamps it every tick any is burning) */
      var tj = sundriesNear(g, fx, fy - 4, 8, SUN_BURNT);
      if (tj >= 0 && !sundriesBusy(p) && sundriesReact(g, p)) sundriesBackOff(g, p, tj % g.gw);
    }
    /* somebody floury, close, facing them: a ghost */
    if (g.sunFlourT > t && !(p.flourUntil > t) && !(p.ghostT > t) && !p.sleep && !curiosUrgent(p)) sundriesGhost(g, p);
  }
  return false;
}
/* indoors, on a ladder or a rope, asleep, or down a mine: a held nose, and nothing more */
function sundriesIndoors(g: Game, p: Peasant) {
  if (p.climb || p.rope || p.sleep > 0) return true;
  if (p.task && (p.task.kind === "mine" || p.task.kind === "dig")) return true;
  for (var k = 0; k < g.sites.length; k++) { var h = g.sites[k]; if (h.kind === "house" && h.done && bInside(h, p)) return true; }
  return false;
}
/* away from sx, the way the pressure pot's warning sends one */
function sundriesBackOff(g: Game, p: Peasant, sx: number) {
  p.panic = Math.max(p.panic || 0, 90);
  p.dir = sx <= p.x ? 1 : -1;
}
/* a floury neighbour, within 3, in front of them */
function sundriesGhost(g: Game, p: Peasant) {
  var t = g.tick;
  for (var k = 0; k < g.peasants.length; k++) {
    var q = g.peasants[k];
    if (q === p || q.dead || !(q.flourUntil > t) || q.state === "space") continue;
    var dx = q.x - p.x;
    if (Math.abs(dx) > 3 || Math.abs(q.y - p.y) > 4 || (dx > 0 ? 1 : -1) !== p.dir) continue;
    if (!sundriesReact(g, p)) return;
    p.ghostT = t + 1200;
    var fx = Math.floor(p.x), fy = Math.floor(p.y), room = true;
    for (var h = 9; h <= 12 && room; h++) if (pBody(g, fx, fy - h)) room = false;
    if (room && p.state === "walk" && !p.jumping && !p.falling && !p.climb && !p.rope) pLeap(p, 1.0, 0);   /* (straight up: they land where they stood, never in what is behind them) */
    else p.idle = 20;
    pSay(g, p, "ghostScare", true); pSay(g, q, "onlyFlour", true);
    if (!((g.sunNews || 0) & (1 << SN_GHOST))) { g.sunNews = (g.sunNews || 0) | (1 << SN_GHOST); feed(g, p.name + " screamed at a floury " + q.short, SUN_NEWS[SN_GHOST][1], "sundry" + SN_GHOST, p); }
    return;
  }
}
/* a loaf to eat or to pocket: cool, with air over it */
function sundriesLoafOk(g: Game, j: number) {
  return j >= g.gw && j < g.m.length && g.m[j] === MAT.BREAD && g.T[j] < P_SCALD && !LIQUID[g.m[j - g.gw]];
}
/* (pEdible) a loaf: cool, resting on something solid or on more bread, with air over it */
function sundriesEdibleLoaf(g: Game, x: number, y: number) {
  if (!SUNDRIES) return false;
  var j = y * g.gw + x, under = pCell(g, x, y + 1);
  return sundriesLoafOk(g, j) && (SOLID[under] === 1 || under === MAT.BREAD) && !LIQUID[pCell(g, x, y - 1)];
}
/* raw dough, a pinch of sugar, a lick of candy: at their feet, chest, or a step ahead */
function sundriesSnack(g: Game, p: Peasant, fx: number, fy: number) {
  var t = g.tick, gw = g.gw;
  for (var j of [fy * gw + fx, (fy - 4) * gw + fx, fy * gw + fx + p.dir, (fy + 1) * gw + fx + p.dir]) {
    if (j < gw || j >= g.m.length) continue;
    var c = g.m[j];
    if (c === MAT.DOUGH && !(p.tummySlow > t) && g.T[j] < P_SCALD && !LIQUID[g.m[j - gw]]) {
      heatVacate(g, j);
      p.hunger = Math.max(0, p.hunger - 150); p.tummyUntil = t + SUN_TUMMY; p.tummySlow = t + SUN_TUMMY + SUN_TUMMY_SLOW; sundriesUntil(p, p.tummySlow);
      pSay(g, p, "tummy", true); sundriesNews(g, p, SN_TUMMY);
      return;
    }
    if ((c === MAT.SUGAR || c === MAT.CANDY) && !(p.rushSafe > t) && g.T[j] < P_SCALD) {
      if (c === MAT.SUGAR || Math.random() < 1 / 3) heatVacate(g, j);
      p.hunger = Math.max(0, p.hunger - 60);
      p.rushUntil = t + SUN_RUSH; p.crashUntil = p.rushUntil + SUN_CRASH; p.crashSlow = p.crashUntil + SUN_CRASH; sundriesUntil(p, p.crashSlow);
      p.rushSafe = t + SUN_RUSH_AGAIN;
      if (c === MAT.CANDY) { p.tongueUntil = t + 180; pSay(g, p, "candy", true); sundriesNews(g, p, SN_CANDY); }
      else pSay(g, p, "sugarRush", true);
      sundriesNews(g, p, SN_RUSH);
      return;
    }
  }
}
/* their shirt, dyed (the first time, their own kept, to wash back) */
function sundriesDye(g: Game, p: Peasant, c: number) {
  if (c < 1 || c > 6 || !p.pal) return;
  if (p.dyeCol === c) return;
  if (!p.dyeCol) p.shirt0 = p.pal[P_KEY.c];
  p.pal[P_KEY.c] = INK_32[c]; p.dyeCol = c;
  pSay(g, p, "dyed", true); sundriesNews(g, p, SN_DYED, INK_NAMES[c]);
}
/* foam, or a slip on wet soap: the shirt back as it was */
function sundriesWash(g: Game, p: Peasant) {
  if (!p.dyeCol) return;
  if (p.shirt0 != null) p.pal[P_KEY.c] = p.shirt0;
  p.dyeCol = 0; p.shirt0 = null;
}
/* (pWalk) stopped, for one of ours: a tummy ache, a sugar crash, a sneeze coming, a sniff, boots in the tar. true: that is
   their turn */
function sundriesHold(g: Game, p: Peasant) {
  var t = g.tick;
  if (p.sneezeT > t) {
    if (p.sneezeT === t + 1) sundriesSneeze(g, p);
    return !curiosUrgent(p);
  }
  if (p.tarHold > t) {
    if (curiosUrgent(p) && p.tarHold > t + 1) p.tarHold = t + 1;   /* (on fire, or running from something: they tear free now) */
    if (p.tarHold === t + 1) { p.printUntil = t + SUN_PRINTS; sundriesUntil(p, p.printUntil); pSay(g, p, "schlorp", true); g.fx.thud++; }
    return true;
  }
  if (curiosUrgent(p)) return false;
  if (p.tummyUntil > t) return true;
  if (p.rushUntil <= t && p.crashUntil > t) {
    if (p.crashUntil - t === SUN_CRASH - 1) pSay(g, p, "crash", true);
    return true;
  }
  if (p.smellUntil > t && p.smellUntil - t > 160) return true;
  if (p.sniffUntil > t && p.sniffUntil - t > 100) return true;
  /* the sugar rush: a little hop now and then, on flat ground, with room over them and ground ahead */
  if (p.rushUntil > t && !p.task && (p.anim % 90) === 0 && p.state === "walk" && !p.jumping && !p.falling && !p.swimming) {
    var fx = Math.floor(p.x), fy = Math.floor(p.y), room = true;
    for (var h = 9; h <= 12 && room; h++) if (pBody(g, fx, fy - h)) room = false;
    if (room && pFoot(g, fx + p.dir * 2, fy) && sundriesReact(g, p)) { pLeap(p, 0.9, 0); if (p.sayT <= 0) pSay(g, p, "sugarRush"); }
  }
  return false;
}
/* ACHOO: sparks from the face; the light stuff in front of them blown along; ducks near by up and away */
function sundriesSneeze(g: Game, p: Peasant) {
  var fx = Math.floor(p.x), fy = Math.floor(p.y), d = p.dir, gw = g.gw, m = g.m;
  pSay(g, p, "achoo", true); sundriesNews(g, p, SN_SNEEZE);
  sparks(g, p.x + d, p.y - 7, 4, 0.5, [hex32("#ffffff"), hex32("#e8eef4")], 12, 0.2, PK_GLINT);
  for (var dx = 7; dx >= 1; dx--) {
    var x = fx + d * dx;
    if (x < 1 || x >= gw - 1) continue;
    for (var dy = -9; dy <= -5; dy++) {
      var y = fy + dy;
      if (y < 0 || y >= g.gh) continue;
      var j = y * gw + x;
      if (!SUN_BLOWN[m[j]]) continue;
      var n = 2 + irnd(3);
      for (var s = 0; s < n; s++) {
        var nx = (j % gw) + d;
        if (nx < 0 || nx >= gw || m[j + d] !== MAT.EMPTY) break;
        sandSwap(g, j, j + d); j += d;
      }
    }
  }
  var D = g.ducks || [];
  for (var k = 0; k < D.length; k++) {
    var dk = D[k];
    if (dk.dead || Math.abs(dk.x - p.x) > 10 || Math.abs(dk.y - p.y) > 10) continue;
    if (dk.state === "walk" || dk.state === "swim") dTakeOff(g, dk, true);
  }
  g.fx.whee++;
}
/* (pWalk) how much faster or slower than usual: the road, a sugar rush, the crash after it, a tummy ache */
function sundriesPace(g: Game, p: Peasant) {
  var t = g.tick;
  return (p.roadUntil > t ? 1.3 : 1) * (p.rushUntil > t ? 1.6 : (p.crashSlow > t ? 0.6 : 1)) * (p.tummySlow > t && !(p.tummyUntil > t) ? 0.8 : 1);
}
/* (peasantsDraw) floury: off-white all over but the eyes */
function sundriesTint(g: Game, p: Peasant, pal: Uint32Array) {
  if (!(p.flourUntil > g.tick)) return;
  for (var c = 0; c < pal.length; c++) if (c !== P_KEY.e) pal[c] = blend32(pal[c], SUN_FLOUR32, 0.65);
}
/* their boots, black with tar while the prints last */
function sundriesBoots(g: Game, p: Peasant) { return p.printUntil > g.tick || p.tarHold > g.tick ? SUN_TAR32 : 0; }
/* a held nose, a pink tongue, flour dust: a pixel or two over the face (ox, oy: where the body was drawn) */
function sundriesFace(g: Game, p: Peasant, ox: number, oy: number) {
  var t = g.tick, px = g.px, gw = g.gw, fx = ox + p.dir, fy = Math.floor(p.y) - 6;
  function put(x: number, y: number, c: number) { if (x >= 0 && y >= 0 && x < gw && y < g.gh) px[y * gw + x] = c; }
  if (p.noseUntil > t || p.sniffUntil > t) put(fx, fy, P_SKIN32);
  if (p.tongueUntil > t) put(fx, fy + 1, SUN_TONGUE32);
  if (p.flourUntil > t && ((p.anim >> 3) & 3) === 0) put(ox + (((p.anim >> 5) & 1) ? 1 : -1), fy - 3, SUN_FLOUR32);
}
/* the footprints in the tar's wake, fading */
function sundriesPrints(g: Game) {
  var P = g.tarPrints;
  if (!P || !P.length) return;
  var px = g.px, gw = g.gw, t = g.tick;
  for (var k = P.length - 1; k >= 0; k--) {
    var e = P[k], age = t - e.t;
    if (age > SUN_PRINT_FADE) { P.splice(k, 1); continue; }
    if (e.x < 0 || e.y < 0 || e.x >= gw || e.y >= g.gh) continue;
    var i = e.y * gw + e.x;
    if (SOLID[g.m[i]]) px[i] = blend32(px[i], SUN_TAR32, 0.7 * (1 - age / SUN_PRINT_FADE));
  }
}
/* the CURSOR's lines about it */
function sundriesLines(g: Game, p: Peasant, lab: (k: string, s: string) => void) {
  var t = g.tick, secs = (u: number) => Math.ceil((u - t) / 60) + "s left";
  if (p.flourUntil > t) lab("FLOURY", "covered in flour. water washes it off. " + secs(p.flourUntil));
  if (p.tummyUntil > t || p.tummySlow > t) lab("TUMMY", "ate raw dough. slow. " + secs(Math.max(p.tummyUntil || 0, p.tummySlow || 0)));
  if (p.rushUntil > t) lab("RUSH", "sugar! fast and hoppy. " + secs(p.rushUntil));
  else if (p.crashSlow > t) lab("CRASH", "after the sugar. " + secs(p.crashSlow));
  if (p.tongueUntil > t) lab("CANDY TONGUE", "licked the candy. " + secs(p.tongueUntil));
  if (p.smellUntil > t) lab("SMELLS CARAMEL", "burnt sugar on the air. " + secs(p.smellUntil));
  if (p.sneezeT > t || p.sneezeAt > t) lab("SNEEZY", "pepper up the nose. " + secs(Math.max(p.sneezeT || 0, p.sneezeAt || 0)));
  if (p.dyeCol) lab("DYED", INK_NAMES[p.dyeCol] + " shirt, from the ink. foam washes it");
  if (p.tarHold > t) lab("TARRED", "stuck by the boots. " + secs(p.tarHold));
  else if (p.printUntil > t) lab("TARRED", "leaving black footprints. " + secs(p.printUntil));
  if (p.roadUntil > t) lab("ON THE ROAD", "walking faster");
  if (p.sniffUntil > t) lab("SNIFFING SULFUR", "rotten eggs? " + secs(p.sniffUntil));
  if (p.noseUntil > t) lab("PHEW", "holding their nose. " + secs(p.noseUntil));
}
/* (cursor.ts curFine) any of ours that is not just a passing thing, or the dye */
/* (CURSOR FEED) all of that, mended. only what is set: a field written on everyone would change a valley with none of these in it */
function sundriesMend(g: Game, p: Peasant) {
  if (p.flourUntil) p.flourUntil = 0;
  if (p.tummyUntil) p.tummyUntil = 0;
  if (p.tummySlow) p.tummySlow = 0;
  if (p.crashUntil) p.crashUntil = 0;
  if (p.crashSlow) p.crashSlow = 0;
  if (p.tarHold) p.tarHold = 0;
  if (p.noseUntil) p.noseUntil = 0;
}
function sundriesTroubled(g: Game, p: Peasant) {
  var t = g.tick;
  return p.flourUntil > t || p.tummyUntil > t || p.tummySlow > t || p.crashSlow > t && !(p.rushUntil > t) || p.tarHold > t || p.noseUntil > t;
}

/* once a tick, after the villagers: the first burning thermite in a while calls the idle near it to watch (prWatch's
   way), from the peasant phase, never from the burning grain's own turn */
function sundriesPeasants(g: Game) {
  var th = g.sunTherm, t = g.tick;
  if (!th || th.t < t - 1 || (g.sunWatchT != null && t - g.sunWatchT < 300)) return;
  g.sunWatchT = t;
  for (var q = 0; q < g.peasants.length; q++) {
    var o = g.peasants[q];
    if (o.dead || o.state !== "walk" || o.sleep || o.fire || (o.task && !I_FUN[o.task.kind]) || Math.abs(o.x - th.x) > 60 || Math.random() < 0.15) continue;
    o.task = { kind: "watch", of: "thermite", x: th.x, y: th.y, t: 0, until: t + 600, side: o.x < th.x ? -1 : 1 };
    sundriesNews(g, o, SN_WATCH);   /* (once, as the first of them turns to look: a watch mostly ends with the iron running, early) */
  }
}
/* (ideas.ts iTaskWatch) the thermite has burnt out, or molten iron is coming their way: that is the end of it */
function sundriesWatchOver(g: Game, p: Peasant, k: Task) {
  var th = g.sunTherm, t = g.tick;
  var lavaNear = ((t + p.id) & 7) === 0 && sundriesNear(g, Math.floor(p.x), Math.floor(p.y) - 3, 6, SUN_LAVA) >= 0;
  if (lavaNear) { sundriesBackOff(g, p, k.x); return true; }
  if (k.t > 120 && (!th || t - th.t > 60 || Math.abs(th.x - k.x) > 20)) return true;
  if (p.sayT <= 0 && (k.t % 120) === 60) pSay(g, p, "thermite");
  return false;
}

/* =====================================================================
   THE DUCKS
   ===================================================================== */
interface Duck { sneezeT?: number; dyeUntil?: number; dyeCol?: number; }
/* bread, cool, with air over it: tasty */
function sundriesDuckTasty(g: Game, x: number, y: number) {
  return SUNDRIES && pCell(g, x, y) === MAT.BREAD && sundriesLoafOk(g, y * g.gw + x);
}
/* (dPeck) a loaf takes three pecks */
function sundriesPeck(g: Game, j: number) {
  if (g.m[j] !== MAT.BREAD) return false;
  if (++g.aux[j] < 3) return true;
  return false;
}
/* (dStep) pepper on a duck: a sneeze, feathers and a hop. ink: a tint, a while */
function sundriesDuck(g: Game, d: Duck, fx: number, fy: number, cf: number, cb: number, ch: number) {
  if (!SUNDRIES) return;
  var t = g.tick;
  if ((cf === MAT.PEPPER || cb === MAT.PEPPER || ch === MAT.PEPPER) && !(d.sneezeT > t)) {
    d.sneezeT = t + 240;
    dFeathers(g, d, 3); dSay(g, d, "achoo", true);
    if (d.state === "walk" || d.state === "swim") dTakeOff(g, d, true);
  }
  var ij = cf === MAT.INK ? fy * g.gw + fx : cb === MAT.INK ? (fy - 1) * g.gw + fx : -1;
  if (ij >= 0 && ij < g.m.length) {
    var c = inkCol(g.aux[ij]);
    if (c >= 1 && c <= 6) {
      if (!(d.dyeUntil > t) && !((g.sunNews || 0) & (1 << SN_DUCK))) {
        g.sunNews = (g.sunNews || 0) | (1 << SN_DUCK);
        feed(g, "a " + INK_NAMES[c] + " duck", INK_HEX[c], "sundry" + SN_DUCK, d);
      }
      d.dyeUntil = t + 3600; d.dyeCol = c;
    }
  }
}
/* (ducksDraw) a duck dyed: its own kind's colours, tinted, in a scratch copy */
var SUN_DUCK_PAL = new Uint32Array(16);
function sundriesDuckPal(g: Game, d: Duck, pal: Uint32Array) {
  if (!(d.dyeUntil > g.tick) || !d.dyeCol) return pal;
  for (var c = 0; c < pal.length && c < 16; c++) SUN_DUCK_PAL[c] = c === 1 ? pal[c] : blend32(pal[c], INK_32[d.dyeCol], 0.55);
  return SUN_DUCK_PAL;
}

/* =====================================================================
   FINDING THEM: the first time, a line in the bar says what to try, and a dot marks the group a new one is in. what has
   been picked is remembered in the browser (never in the village: none of this is in g, so it cannot change it). where
   there is nowhere to remember it, as under the harness, they count as seen
   ===================================================================== */
var SUN_PICKS = ["PUMP", "SULFUR", "THERMITE", "FLOUR", "SUGAR", "PEPPER", "INK", "TAR", "ROAD"];
var SUN_TRY: Record<string, string> = {
  PUMP: "PUMP (in UTILITIES)  tap a pond, then sky to make a waterfall",
  SULFUR: "SULFUR (in POWDERS): lay a line, hold a TORCH to one end. it burns blue, and stinks",
  THERMITE: "THERMITE (in POWDERS): heap it on METAL and hold a TORCH to it",
  FLOUR: "FLOUR (POWDERS, PANTRY): pour it from high past a flame. or add WATER, then bake",
  SUGAR: "SUGAR (POWDERS, PANTRY): hold a TORCH by it. caramel, then candy",
  PEPPER: "PEPPER (POWDERS, PANTRY): sprinkle it over a peasant's head. ah... ah...",
  INK: "INK (in FLUIDS): three strokes into a pond, red, yellow, blue. then send a peasant swimming",
  TAR: "TAR (in FLUIDS): hot tar on SAND sets into road. cold tar grabs boots",
  ROAD: "ROAD (in BUILDING): lay it under the village. they hurry along it"
};
var SUN_SEEN_KEY = "pleasand.seen.v1";
var SUN_UI = { seen: null as Record<string, number>, sel: -1, selT: -1e9, t0: null as number };
function sundriesSeen() {
  if (SUN_UI.seen) return SUN_UI.seen;
  var all: Record<string, number> = {}, s: Record<string, number> = {};
  SUN_PICKS.forEach(function (n) { all[n] = 1; });
  try {
    if (typeof localStorage === "undefined" || !localStorage) return (SUN_UI.seen = all);
    var raw = localStorage.getItem(SUN_SEEN_KEY);
    if (raw) { var o = JSON.parse(raw); if (o && typeof o === "object") s = o; }
  } catch (e) { return (SUN_UI.seen = all); }
  return (SUN_UI.seen = s);
}
/* (each frame the panel is drawn) the brush in hand: new, it is seen now */
function sundriesUiTick(g: Game, now: number) {
  if (g.sel === SUN_UI.sel) return;
  SUN_UI.sel = g.sel; SUN_UI.selT = now;
  var n = PICK[g.sel] && PICK[g.sel].name, seen = sundriesSeen();
  if (!n || SUN_PICKS.indexOf(n) < 0 || seen[n]) return;
  seen[n] = 1;
  try { localStorage.setItem(SUN_SEEN_KEY, JSON.stringify(seen)); } catch (e) { /* (nowhere to keep it: seen for now) */ }
}
/* the bar's line, for the first 20 s, when it has nothing better to say: what to try with the first one not yet picked. never in the three
   seconds after a pick, when the bar is saying what that brush does */
function sundriesBanner(now: number) {
  if (SUN_UI.t0 == null) SUN_UI.t0 = now;
  if (now - SUN_UI.t0 > 20 || now - SUN_UI.selT < 3) return null;   /* (the first 20 s of a visit: after that the bar says what the brush in hand does, and the dots stay) */
  var seen = sundriesSeen();
  for (var n of SUN_PICKS) if (!seen[n]) return "NEW  try: " + SUN_TRY[n];
  return null;
}
/* is one not yet picked among these (a group's) */
function sundriesNewAmong(picks: number[]) {
  var seen = sundriesSeen();
  for (var k of picks) { var n = PICK[k] && PICK[k].name; if (n && SUN_PICKS.indexOf(n) >= 0 && !seen[n]) return true; }
  return false;
}
