/* =====================================================================
   PLEASAND  --  simwasm.ts

   the sand step's walk and the heat step, played by WebAssembly (the
   Rust in wasm/, built into simwasm-bin.js by wasm/build.sh) where it
   can be. it plays the very same world the JS does (world.ts
   sandStepJs, heat.ts heatStepJs), cell for cell, degree for degree and
   die for die, a good deal faster. where it cannot be (no WebAssembly,
   the module not compiled yet, a valley whose width is not a multiple of
   four, or SIM_WASM off), the JS plays it, and nobody can tell which.

     ?js in the address           the JS step, in a browser
     SIM_WASM = false             the same, in the harness or a test

   the grid's arrays (g.m, g.T, ...) live in the module's memory: the
   first step after they are made (gameGrid, a load, a snapshot put
   back) copies them in and puts views of that memory on g in their
   place (simBind). everything else in the game reads and writes them as
   it always has. nothing new goes on g.

   it colours the cells in view, too (simDraw: game.ts drawWorld's loop, the same colours to the bit, the picture's own
   dice): its px and gp are copied onto the picture, and JS draws everything else over them as before.

   the dice: two pure generators run inside WebAssembly — mulberry32 (mode 1: rng.ts RNG / harness) and LCG (mode 2:
   test/sim.js) — while the unmodified native Math.random (mode 3: unseeded browser) calls out via imported js_rnd. any
   other custom Math.random callback falls back to JS so arbitrary callback side effects match JS exactly.

   changing a rule: change it in both, the JS (world.ts, heat.ts) and the
   Rust (wasm/src/lib.rs), run wasm/build.sh, and check with test/wasm.js
   (node test/run.js wasm) and harness/same.js that they still agree.
   ===================================================================== */
"use strict";

/* (what this file keeps in g) */
interface Game {
  pressList?: Int32Array;
}

/* what the module exports (wasm/src/lib.rs) */
interface SimExports {
  memory: WebAssembly.Memory;
  sim_abi(): number;
  sim_known_mats(): number;
  sim_tab(k: number): number;
  sim_scratch_bytes(gw: number, gh: number): number;
  sim_heat_consts(bq: number, bandHi: number, airW: number, amb: number): void;
  sim_consts(...k: number[]): void;
  sim_crop_consts(frost: number, maxFast: number): void;
  sim_draw_consts(n: number, t0: number, step: number): void;
  sim_bind(...ptrsAndSize: number[]): void;
  sim_bind_draw(...ptrsAndSize: number[]): void;
  sim_rng_mode(own: number): void;
  sim_sand(tick: number, parity: number, pgen: number, dmask: number, ownRng: number, flags: number): void;
  sim_heat(dmask: number, ownRng: number): void;
  sim_press_n(): number;
  sim_pgen(): number;
  sim_draw_ok(x0: number, x1: number): number;
  sim_draw(x0: number, x1: number, t: number, flick: number, ownRng: number): number;
  sim_find(start: number, kind: 0 | 1 | 2): number;
  sim_fire_scan(): number;
}
type SimArray = Uint8Array | Int8Array | Uint32Array | Int32Array | Float32Array;
interface SimArrayType { new (buf: ArrayBufferLike, at: number, n: number): SimArray; BYTES_PER_ELEMENT: number; }
/* views of the module's memory: the grid's arrays (SIM_ARRS) and the picture's own */
interface SimViews {
  [name: string]: SimArray;
  m: Uint8Array; pressList: Int32Array; px: Uint32Array; gp: Uint32Array; wave: Uint8Array; haze: Int8Array; dep: Uint8Array;
}
interface SimBuf { equals(other: SimBuf): boolean; }
interface SimBufCtor { from(buf: ArrayBufferLike, byteOffset: number, byteLength: number): SimBuf; }
/* snapshot of one mutable JS rule table, for fast post-init change detection */
interface SimTabSnap {
  at: number; len: number; mode: number; /* 0: bool, 1: rest kind (1/2/3 else 0), 2: === 1 */
  snap: Uint8Array; raw: Uint8Array; raw32: Int32Array<ArrayBufferLike>;
  rawBuf: SimBuf; rawValid: boolean; ref: ArrayLike<number>;
  view32: Int32Array<ArrayBufferLike>; viewBuf: SimBuf; lastLen: number;
}
/* the instance, and what it is bound to */
interface Sim {
  ex: SimExports; mem: WebAssembly.Memory; u32: Uint32Array; cnt: Int32Array; fire: Int32Array; rngAt: number;
  g: Game; R: Dice; n: number; gw: number; views: SimViews; tabGen: number;
  consts: number[]; cropConsts: number[];
  sandSnaps: SimTabSnap[]; densSnap: Float64Array; densLen: number; pLeafSnap: SimTabSnap;
}

var SIM_WASM = !(typeof location !== "undefined" && location && /[?&]js(&|=|$)/.test(location.search || ""));
/* (the module, compiled once; the instance and its views, made at the first step that wants them) */
var SIM_MOD: WebAssembly.Module = null, SIM: Sim = null, SIM_DEAD = false, SIM_BUSY = false;
/* how many kinds of thing the Rust knows the rules of: a MAT it does not know, and the JS plays the world */
var SIM_ABI = 15;
var SIM_FIRE_BUF: Int32Array = null;

function simBytes(s: string) {
  if (typeof atob === "function") {
    var b = atob(s), u = new Uint8Array(b.length), i;
    for (i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    return u;
  }
  return new Uint8Array(Buffer.from(s, "base64"));
}
/* compile it as the page loads: at once where that is allowed (node, and most browsers for a module this size), else in
   the background, and the JS plays until it is ready. (compiled once a process: the harness loads the game many times) */
(function simCompile() {
  if (typeof WebAssembly === "undefined" || typeof SIM_WASM_B64 === "undefined") { SIM_DEAD = true; return; }
  var G = typeof globalThis !== "undefined" ? globalThis : null, bytes;
  if (G && G.__pleasandSimB64 === SIM_WASM_B64 && G.__pleasandSimMod) { SIM_MOD = G.__pleasandSimMod; return; }
  try { bytes = simBytes(SIM_WASM_B64); } catch (e) { SIM_DEAD = true; return; }
  try { SIM_MOD = new WebAssembly.Module(bytes); }
  catch (e) {
    try { WebAssembly.compile(bytes).then(function (m) { SIM_MOD = m; }, function () { SIM_DEAD = true; }); }
    catch (e2) { SIM_DEAD = true; }
    return;
  }
  if (G) { G.__pleasandSimB64 = SIM_WASM_B64; G.__pleasandSimMod = SIM_MOD; }
})();

var SIM_NATIVE_RND = typeof RNG_NATIVE === "function" ? RNG_NATIVE : null;

/* the instance, made once the module is ready. null if it cannot be */
function simGet() {
  if (SIM !== null) return SIM;
  if (SIM_DEAD || SIM_MOD === null || !heatF32Tables()) return null;
  var S: Sim = { ex: null, mem: null, u32: null, cnt: null, fire: null, rngAt: 0, g: null, R: null, n: -1, gw: -1, views: null, tabGen: -1, consts: null, cropConsts: null, sandSnaps: null, densSnap: null, densLen: -1, pLeafSnap: null };
  try {
    var inst = new WebAssembly.Instance(SIM_MOD, { env: {
      js_rnd: function () { return Math.random(); },
      js_turn: function (i, x, y, v) { simOut(S); sandTurn(S.g, i, x, y, v); simIn(S); },
      js_sapling: function (i, x, y) { simOut(S); saplingGrow(S.g, i, x, y, true); simIn(S); },
      js_crop: function (i, x, y, r) { simOut(S); cropGrow(S.g, i, x, y, r); simIn(S); },
      js_boom: function (j) { simOut(S); sandBoom(S.g, j); simIn(S); },
      js_launch: function (j) { simOut(S); sandLaunch(S.g, j); simIn(S); },
      js_nuke: function (j) { simOut(S); sandNuke(S.g, j); simIn(S); },
      /* Moving a drop can prime a neighbouring popseed and draw sparks. */
      js_plant_room: function (i) { simOut(S); var room = plantMakeRoom(S.g, i); simIn(S); return room ? 1 : 0; },
      js_drink: function (i) { return plantDrink(S.g, i) ? 1 : 0; },
      js_shoot_age: function (i, x) { return plantShootAge(S.g, i, x); },
      js_sprout: function (i) { simOut(S); plantSprout(S.g, i); simIn(S); },
      js_bloom: function (x, y) { simOut(S); sandBloom(S.g, x, y); simIn(S); },
      /* (the picture's) */
      js_sin: Math.sin,
      js_lit: function (x, y) { return wLitGlass(S.g, x, y) ? 1 : 0; }
    } });
    S.ex = inst.exports as unknown as SimExports; S.mem = S.ex.memory;
    if (S.ex.sim_abi() !== SIM_ABI) throw new Error("simwasm-bin.js is not the build this simwasm.ts was written for");
    var keys = Object.keys(MAT);
    if (keys.length !== S.ex.sim_known_mats() || keys.some(function (k, i) { return MAT[k] !== i; }))
      throw new Error("MAT has things the Rust does not know: rebuild it (wasm/)");
    simViews(S);
    simTables(S);
  } catch (e) {
    SIM_DEAD = true;
    if (typeof console !== "undefined") console.warn("pleasand: the WebAssembly step is off (" + e.message + "); the JS plays the world");
    return null;
  }
  SIM = S;
  return S;
}
function simViews(S: Sim) {
  var buf = S.mem.buffer;
  S.u32 = new Uint32Array(buf);
  S.rngAt = S.ex.sim_tab(40) >> 2;
  S.cnt = new Int32Array(buf, S.ex.sim_tab(41), 5);
  S.fire = new Int32Array(buf, S.ex.sim_tab(42), 4096);
}
function simPushConsts(S: Sim) {
  var hf = HEAT_FAST > 0 ? (HEAT_FAST > 0x7fffffff ? 0x7fffffff : Math.ceil(HEAT_FAST)) : 0;
  var ps = PRESS_SCAN > 0 ? (PRESS_SCAN > 0x7fffffff ? 0x7fffffff : Math.ceil(PRESS_SCAN)) : 0;
  var c = S.consts;
  if (c === null || !Object.is(c[0], AMBIENT) || !Object.is(c[1], T_MAX) || !Object.is(c[2], T_MIN) ||
      c[3] !== hf || !Object.is(c[4], SAND_CLEAN) || !Object.is(c[5], SAND_VMAX) || !Object.is(c[6], PRESS_TRIES) ||
      c[7] !== ps || !Object.is(c[8], W_SET) || !Object.is(c[9], W_DRAUGHT)) {
    S.ex.sim_consts(AMBIENT, T_MAX, T_MIN, hf, SAND_CLEAN, SAND_VMAX, PRESS_TRIES, ps, W_SET, W_DRAUGHT);
    S.consts = [AMBIENT, T_MAX, T_MIN, hf, SAND_CLEAN, SAND_VMAX, PRESS_TRIES, ps, W_SET, W_DRAUGHT];
  }
  var cf = typeof L_FROST === "number" ? L_FROST : 1;
  var lg = typeof L_GROW === "number" ? L_GROW : 2;
  /* unpotashed crops still grow at rate 1 outdoors / 1.5 under glass, so the prefilter must not drop below 1.5 */
  var cm = isFinite(lg) ? Math.max(1, lg) * 1.5 : Infinity;
  var cc = S.cropConsts;
  if (cc === null || !Object.is(cc[0], cf) || !Object.is(cc[1], cm)) {
    S.ex.sim_crop_consts(cf, cm);
    S.cropConsts = [cf, cm];
  }
}
/* the heat/liquid tables and derived masks, synced on init and whenever heatSyncTables detects a mutation */
function simSyncHeatTables(S: Sim) {
  var ex = S.ex, buf = S.mem.buffer, k;
  function put(Type: SimArrayType, at: number, src: ArrayLike<number>, len: number) {
    var dst = new Type(buf, ex.sim_tab(at), len);
    for (k = 0; k < len; k++) dst[k] = src[k];
  }
  put(Float32Array, 0, HEAT_KP, MAT_PAIRS);
  [HEAT_IC, HEAT_BK, HEAT_C, HEAT_T0, HEAT_HI, HEAT_HI_L, HEAT_LO, HEAT_LO_L, HEAT_SRC, HEAT_POW, LAVA_LO, HEAT_HS, HEAT_HLAT]
    .forEach(function (t, j) { put(Float32Array, 1 + j, t, NMAT); });
  var liq = new Uint8Array(buf, ex.sim_tab(26), NMAT);
  for (k = 0; k < NMAT; k++) liq[k] = LIQUID[k] ? 1 : 0;
  heatSyncTables();
  put(Uint8Array, 35, HEAT_AQ2, 65536);
  put(Uint8Array, 36, HEAT_IQ2, 65536);
  if (HEAT_BQ2 !== null) put(Uint8Array, 37, HEAT_BQ2, 65536);
  ex.sim_heat_consts(HEAT_BQ2 !== null ? 1 : 0, HEAT_BAND_HI32 | 0, HEAT_AIRW ? 1 : 0, HEAT_AMB32 | 0);
  simPushConsts(S);
  S.tabGen = HEAT_TAB_GEN;
}
var SIM_BUF: SimBufCtor = typeof Buffer === "function" && typeof (Buffer as unknown as SimBufCtor).from === "function" ? (Buffer as unknown as SimBufCtor) : null;
function simSnapVal(mode: number, x: number): number {
  if (mode === 0) return x ? 1 : 0;
  if (mode === 2) return x === 1 ? 1 : 0;
  return x === 1 ? 1 : x === 2 ? 2 : x === 3 ? 3 : 0;
}
function simMakeSnap(at: number, len: number, mode: number, src: ArrayLike<number>): SimTabSnap {
  var snap = new Uint8Array(len), raw = new Uint8Array(len), k, slen = Math.min(len, src.length);
  for (k = 0; k < slen; k++) snap[k] = simSnapVal(mode, src[k]);
  var rawValid = src instanceof Uint8Array && src.length === len && (src.byteOffset & 3) === 0;
  if (rawValid) raw.set(src as Uint8Array);
  return {
    at: at, len: len, mode: mode, snap: snap, raw: raw,
    raw32: new Int32Array(raw.buffer, 0, len >> 2),
    rawBuf: SIM_BUF !== null ? SIM_BUF.from(raw.buffer, raw.byteOffset, raw.byteLength) : null,
    rawValid: rawValid,
    ref: rawValid ? src : null,
    view32: rawValid ? new Int32Array((src as Uint8Array).buffer, (src as Uint8Array).byteOffset, len >> 2) : null,
    viewBuf: rawValid && SIM_BUF !== null ? SIM_BUF.from((src as Uint8Array).buffer, (src as Uint8Array).byteOffset, len) : null,
    lastLen: slen
  };
}
function simCheckSnap(S: Sim, sl: SimTabSnap, src: ArrayLike<number>): boolean {
  var k, len = sl.len, mode = sl.mode, snap = sl.snap, dst: Uint8Array, val;
  var fastU8 = src instanceof Uint8Array && src.length === len && (src.byteOffset & 3) === 0;
  if (sl.rawValid && fastU8) {
    var diff = false;
    if (sl.rawBuf !== null) {
      var vb = sl.ref === src ? sl.viewBuf : (sl.ref = src, sl.view32 = new Int32Array((src as Uint8Array).buffer, (src as Uint8Array).byteOffset, len >> 2), sl.viewBuf = SIM_BUF.from((src as Uint8Array).buffer, (src as Uint8Array).byteOffset, len));
      diff = !sl.rawBuf.equals(vb);
    } else {
      var v32 = sl.ref === src ? sl.view32 : (sl.ref = src, sl.view32 = new Int32Array((src as Uint8Array).buffer, (src as Uint8Array).byteOffset, len >> 2));
      var r32 = sl.raw32, n32 = r32.length;
      for (k = 0; k < n32; k += 4) {
        if (((v32[k] ^ r32[k]) | (v32[k + 1] ^ r32[k + 1]) | (v32[k + 2] ^ r32[k + 2]) | (v32[k + 3] ^ r32[k + 3])) !== 0) { diff = true; break; }
      }
    }
    if (!diff) return false;
    sl.raw.set(src as Uint8Array);
    dst = new Uint8Array(S.mem.buffer, S.ex.sim_tab(sl.at), len);
    for (k = 0; k < len; k++) {
      val = simSnapVal(mode, src[k]);
      dst[k] = val; snap[k] = val;
    }
    return true;
  }
  var slen = Math.min(len, src.length), changed = slen !== sl.lastLen;
  if (!changed) {
    for (k = 0; k < slen; k++) {
      val = simSnapVal(mode, src[k]);
      if (val !== snap[k]) { changed = true; break; }
    }
  }
  if (changed) {
    dst = new Uint8Array(S.mem.buffer, S.ex.sim_tab(sl.at), len);
    for (k = 0; k < slen; k++) {
      val = simSnapVal(mode, src[k]);
      dst[k] = val; snap[k] = val;
    }
    for (k = slen; k < len; k++) { dst[k] = 0; snap[k] = 0; }
    sl.lastLen = slen;
  }
  if (fastU8) {
    sl.raw.set(src as Uint8Array); sl.rawValid = true;
    if (sl.ref !== src) {
      sl.ref = src;
      sl.view32 = new Int32Array((src as Uint8Array).buffer, (src as Uint8Array).byteOffset, len >> 2);
      sl.viewBuf = SIM_BUF !== null ? SIM_BUF.from((src as Uint8Array).buffer, (src as Uint8Array).byteOffset, len) : null;
    }
  } else {
    sl.rawValid = false; sl.ref = null; sl.view32 = null; sl.viewBuf = null;
  }
  return changed;
}
function simSyncSandTables(S: Sim) {
  var ss = S.sandSnaps, changed = false;
  if (simCheckSnap(S, ss[0], SAND_CANT)) changed = true;
  if (simCheckSnap(S, ss[1], SAND_NOFLOAT)) changed = true;
  if (simCheckSnap(S, ss[2], SAND_NOFLOW)) changed = true;
  if (simCheckSnap(S, ss[3], STILL)) changed = true;
  if (simCheckSnap(S, ss[4], WET)) changed = true;
  if (simCheckSnap(S, ss[5], WOODY)) changed = true;
  if (simCheckSnap(S, ss[6], LEAFY)) changed = true;
  if (simCheckSnap(S, ss[7], AIRY)) changed = true;
  if (simCheckSnap(S, ss[8], HOT)) changed = true;
  if (simCheckSnap(S, ss[9], FLUID)) changed = true;
  if (simCheckSnap(S, ss[10], REST_KIND)) changed = true;
  if (simCheckSnap(S, ss[11], STILL2)) changed = true;
  if (simCheckSnap(S, ss[12], SAND_FREE)) changed = true;
  var ds = S.densSnap, v, dv, dlen = Math.min(256, SAND_DENS.length), densChanged = dlen !== S.densLen;
  if (!densChanged) {
    for (v = 0; v < dlen; v++) {
      dv = +SAND_DENS[v];
      if (dv !== ds[v] && (dv === dv || ds[v] === ds[v])) { densChanged = true; break; }
    }
  }
  if (densChanged) {
    var dst = new Float64Array(S.mem.buffer, S.ex.sim_tab(20), 256);
    for (v = 0; v < dlen; v++) { dv = +SAND_DENS[v]; dst[v] = dv; ds[v] = dv; }
    for (v = dlen; v < 256; v++) { dst[v] = NaN; ds[v] = NaN; }
    S.densLen = dlen;
    changed = true;
  }
  if (changed) S.ex.sim_heat_consts(HEAT_BQ2 !== null ? 1 : 0, HEAT_BAND_HI32 | 0, HEAT_AIRW ? 1 : 0, HEAT_AMB32 | 0);
}
function simPushDrawPalettes(S: Sim): boolean {
  if (!SAND_PAL || !SAND_LIT || !SAND_WET || !SAND_DEEP || !MUSH_PAL || !GLOW_PAL || GLOW_PAL.length < 1 || GLOW_PAL.length > 1024) return false;
  var ex = S.ex, buf = S.mem.buffer, k, v, deepCnt = 0, deepSlots = 7;   /* DEEP in wasm/src/lib.rs */
  for (v = 0; v < SAND_DEEP.length; v++) {
    if (!SAND_DEEP[v]) continue;
    deepCnt++;
    if (deepCnt > deepSlots || SAND_DEEP[v].length !== 17 * 256) return false;
  }
  var pal = new Uint32Array(buf, ex.sim_tab(50), NMAT * 256), lit = new Uint32Array(buf, ex.sim_tab(51), NMAT * 256);
  pal.fill(0); lit.fill(0);
  for (v = 0; v < NMAT; v++) {
    var pr = v < SAND_PAL.length ? SAND_PAL[v] : null, lr = v < SAND_LIT.length ? SAND_LIT[v] : null;
    if (pr) {
      var plen = Math.min(256, pr.length), off = v << 8;
      if (pr instanceof Uint32Array) pal.set(plen === pr.length ? pr : pr.subarray(0, plen), off);
      else for (k = 0; k < plen; k++) pal[off | k] = pr[k] >>> 0;
    }
    if (lr) {
      var llen = Math.min(256, lr.length), loff = v << 8;
      if (lr instanceof Uint32Array) lit.set(llen === lr.length ? lr : lr.subarray(0, llen), loff);
      else for (k = 0; k < llen; k++) lit[loff | k] = lr[k] >>> 0;
    }
  }
  var wet = new Uint32Array(buf, ex.sim_tab(52), 256);
  wet.fill(0);
  var wlen = Math.min(256, SAND_WET.length);
  for (k = 0; k < wlen; k++) wet[k] = SAND_WET[k] >>> 0;
  var deep = new Uint32Array(buf, ex.sim_tab(53), deepSlots * 17 * 256), slot = new Uint8Array(buf, ex.sim_tab(54), 256), ns = 0;
  slot.fill(0);
  for (v = 0; v < SAND_DEEP.length; v++) if (SAND_DEEP[v]) { deep.set(SAND_DEEP[v], ns * 17 * 256); slot[v] = ++ns; }
  var mush = new Uint32Array(buf, ex.sim_tab(55), 256);
  mush.fill(0);
  var mlen = Math.min(256, MUSH_PAL.length);
  for (k = 0; k < mlen; k++) mush[k] = MUSH_PAL[k] >>> 0;
  var gn = GLOW_PAL.length, glow = new Uint32Array(buf, ex.sim_tab(56), gn);
  for (k = 0; k < gn; k++) glow[k] = GLOW_PAL[k] >>> 0;
  var cols = new Uint32Array(buf, ex.sim_tab(58), 12);
  var srcCols = [HAZE_TINT, CHILL_TINT, COLD_TINT, WIN_DARK, DOOR_KNOB, P_SKIN32, INERT_GLINT, LAVA_COOL, LAVA_WARM,
                 LAVA_HOT, LAVA_GLASS, LAVA_METAL];
  for (k = 0; k < 12; k++) cols[k] = srcCols[k] >>> 0;
  /* ink, by colour and strength (sundries.ts) */
  if (typeof INK_PAL === "undefined" || INK_PAL.length !== 6 * 8 * 256) return false;
  new Uint32Array(buf, ex.sim_tab(59), INK_PAL.length).set(INK_PAL);
  ex.sim_draw_consts(gn, GLOW_T0, GLOW_STEP);
  return true;
}
function simSyncDrawTables(S: Sim): boolean {
  var ss = S.sandSnaps;
  simCheckSnap(S, ss[6], LEAFY);
  simCheckSnap(S, ss[7], AIRY);
  simCheckSnap(S, S.pLeafSnap, P_LEAF);
  return simPushDrawPalettes(S);
}
/* the rules' tables, as JS made them, copied in on init (heat/liquid, sand, crop, and draw palettes refresh on mutation) */
function simTables(S: Sim) {
  var ex = S.ex, buf = S.mem.buffer, k, v;
  /* (SAND_DENS is a plain list, and shorter than NMAT: past its end a JS read is undefined, and a NaN reads the same) */
  var dens = new Float64Array(buf, ex.sim_tab(20), 256), densSnap = new Float64Array(256);
  for (v = 0; v < 256; v++) { dens[v] = densSnap[v] = v < SAND_DENS.length ? SAND_DENS[v] : NaN; }
  S.densSnap = densSnap; S.densLen = Math.min(256, SAND_DENS.length);
  var free = new Uint8Array(buf, ex.sim_tab(21), 256);
  for (v = 0; v < 256; v++) free[v] = SAND_FREE[v] === 1 ? 1 : 0;
  function putBool(at: number, src: ArrayLike<number>, len: number) {
    var dst = new Uint8Array(buf, ex.sim_tab(at), len);
    for (k = 0; k < len; k++) dst[k] = src[k] ? 1 : 0;
  }
  putBool(22, SAND_CANT, MAT_PAIRS); putBool(23, SAND_NOFLOAT, MAT_PAIRS); putBool(24, SAND_NOFLOW, MAT_PAIRS);
  [STILL, LIQUID, WET, WOODY, LEAFY, AIRY, HOT, FLUID].forEach(function (t, j) { putBool(25 + j, t, NMAT); });
  var rest = new Uint8Array(buf, ex.sim_tab(33), NMAT);
  for (k = 0; k < NMAT; k++) rest[k] = simSnapVal(1, REST_KIND[k]);
  putBool(34, STILL2, 65536);
  S.sandSnaps = [
    simMakeSnap(22, MAT_PAIRS, 0, SAND_CANT), simMakeSnap(23, MAT_PAIRS, 0, SAND_NOFLOAT), simMakeSnap(24, MAT_PAIRS, 0, SAND_NOFLOW),
    simMakeSnap(25, NMAT, 0, STILL), simMakeSnap(27, NMAT, 0, WET), simMakeSnap(28, NMAT, 0, WOODY),
    simMakeSnap(29, NMAT, 0, LEAFY), simMakeSnap(30, NMAT, 0, AIRY), simMakeSnap(31, NMAT, 0, HOT),
    simMakeSnap(32, NMAT, 0, FLUID), simMakeSnap(33, NMAT, 1, REST_KIND), simMakeSnap(34, 65536, 0, STILL2),
    simMakeSnap(21, 256, 2, SAND_FREE)
  ];
  S.pLeafSnap = simMakeSnap(57, NMAT, 0, P_LEAF);
  simSyncHeatTables(S);
  putBool(57, P_LEAF, NMAT);
  simPushDrawPalettes(S);
}

/* the grid's arrays, and their types. (dmask comes and goes: wonders.ts) */
var SIM_ARRS: [string, SimArrayType][] = [["m", Uint8Array], ["stamp", Uint32Array], ["aux", Uint8Array], ["sh", Uint8Array], ["vy", Uint8Array],
                ["T", Float32Array], ["lat", Float32Array], ["hm", Uint8Array], ["ha", Uint8Array], ["hs", Uint8Array],
                ["pmark", Uint32Array], ["pstack", Int32Array], ["fastList", Int32Array], ["dmask", Uint8Array],
                ["bg", Uint32Array]];
/* (the ones a valley may be without: wonders.ts makes dmask only for the bellows, and the sky, bg, is the picture's) */
var SIM_OPT: Record<string, number> = { dmask: 1, bg: 1 };
/* room in the module's memory for a valley gw wide, and views of it: the grid's arrays (SIM_ARRS), the pressure step's
   tries, the heat step's scratch, and the picture's own (px and gp, the waves, the haze, the pools' depth). (a new width
   gets new room: the old is not given back, but a valley changes width only on a NEW or a load) */
function simLayout(S: Sim, g: Game) {
  var gw = g.gw, gh = g.gh, n = gw * gh, k, at, need = 0, views = {} as SimViews, ptr: Record<string, number> = {};
  var parts = SIM_ARRS.map(function (a): [string, number] { return [a[0], a[1].BYTES_PER_ELEMENT * n]; });
  parts.push(["pressList", 4 * n], ["scratch", S.ex.sim_scratch_bytes(gw, gh)],
             ["px", 4 * n], ["gp", 4 * n], ["wave", gw], ["haze", gh], ["dep", gw]);
  for (k = 0; k < parts.length; k++) need += (parts[k][1] + 15) & ~15;
  if (S.g !== null) simEvict(S);
  at = (S.mem.buffer.byteLength + 15) & ~15;
  var pages = Math.ceil((at + need - S.mem.buffer.byteLength) / 65536);
  if (pages > 0) S.mem.grow(pages);
  simViews(S);
  for (k = 0; k < parts.length; k++) { ptr[parts[k][0]] = at; at += (parts[k][1] + 15) & ~15; }
  var buf = S.mem.buffer;
  for (k = 0; k < SIM_ARRS.length; k++) views[SIM_ARRS[k][0]] = new SIM_ARRS[k][1](buf, ptr[SIM_ARRS[k][0]], n);
  views.pressList = new Int32Array(buf, ptr.pressList, n);
  views.px = new Uint32Array(buf, ptr.px, n); views.gp = new Uint32Array(buf, ptr.gp, n);
  views.wave = new Uint8Array(buf, ptr.wave, gw); views.haze = new Int8Array(buf, ptr.haze, gh);
  views.dep = new Uint8Array(buf, ptr.dep, gw);
  S.ex.sim_bind(ptr.m, ptr.stamp, ptr.aux, ptr.sh, ptr.vy, ptr.T, ptr.lat, ptr.hm, ptr.ha, ptr.hs, ptr.pmark, ptr.pstack,
                ptr.fastList, ptr.dmask, ptr.pressList, ptr.scratch, gw, gh);
  S.ex.sim_bind_draw(ptr.px, ptr.gp, ptr.bg, ptr.wave, ptr.haze, ptr.dep, gw, gh);
  S.views = views; S.n = n; S.gw = gw;
}
var SIM_ARR_SET: Record<string, number> = (function () {
  var m: Record<string, number> = {};
  for (var i = 0; i < SIM_ARRS.length; i++) m[SIM_ARRS[i][0]] = 1;
  return m;
})();
function simViewOnBuf(v: ArrayBufferView, buf: ArrayBuffer, off: number, byteLen: number): any {
  if (v instanceof DataView) return new DataView(buf, off, byteLen);
  if (SIM_BUF !== null && typeof (Buffer as any).isBuffer === "function" && (Buffer as any).isBuffer(v)) {
    return SIM_BUF.from(buf, off, byteLen);
  }
  var Ctor = v.constructor as any;
  return new Ctor(buf, off, byteLen / Ctor.BYTES_PER_ELEMENT);
}
/* byte-copy any ArrayBufferView (TypedArray, DataView, or Node Buffer) into guaranteed-independent storage */
function simCloneView(v: ArrayBufferView): any {
  var copy = new ArrayBuffer(v.byteLength);
  new Uint8Array(copy).set(new Uint8Array(v.buffer, v.byteOffset, v.byteLength));
  return simViewOnBuf(v, copy, 0, v.byteLength);
}
/* rescue every live ArrayBufferView on og backed by WASM memory, merging overlapping intervals to preserve shared backing */
function simRescueAll(og: Game, buf: ArrayBuffer, includeSimArrs: boolean) {
  var ks = Object.keys(og), items: { k: string; v: ArrayBufferView; lo: number; hi: number }[] = [], i, k, v;
  for (i = 0; i < ks.length; i++) {
    k = ks[i];
    if (!includeSimArrs && SIM_ARR_SET[k]) continue;
    v = og[k];
    if (v && ArrayBuffer.isView(v) && v.buffer === buf) items.push({ k: k, v: v, lo: v.byteOffset, hi: v.byteOffset + v.byteLength });
  }
  if (!items.length) return;
  items.sort(function (a, b) { return a.lo - b.lo || a.hi - b.hi; });
  var srcU8 = new Uint8Array(buf);
  i = 0;
  while (i < items.length) {
    var lo = items[i].lo, hi = items[i].hi, j = i + 1;
    while (j < items.length && items[j].lo < hi) {
      if (items[j].hi > hi) hi = items[j].hi;
      j++;
    }
    var copy = new ArrayBuffer(hi - lo);
    new Uint8Array(copy).set(srcU8.subarray(lo, hi));
    for (var m = i; m < j; m++) {
      var it = items[m];
      og[it.k] = simViewOnBuf(it.v, copy, it.lo - lo, it.hi - it.lo);
    }
    i = j;
  }
}
function simOverlaps(a: ArrayBufferView, b: ArrayBufferView): boolean {
  return !!(a && b && a.buffer === b.buffer && a.byteOffset < b.byteOffset + b.byteLength && b.byteOffset < a.byteOffset + a.byteLength);
}
function simOverlapsAny(a: ArrayBufferView, list: ArrayBufferView[]): boolean {
  if (!a) return false;
  var ab = a.buffer, a0 = a.byteOffset, a1 = a0 + a.byteLength;
  for (var i = 0; i < list.length; i++) {
    var b = list[i];
    if (b && b.buffer === ab && a0 < b.byteOffset + b.byteLength && b.byteOffset < a1) return true;
  }
  return false;
}
function simOverlapsWasmDraw(prot: ArrayBufferView[], V: SimViews): boolean {
  if (!V) return false;
  return simOverlapsAny(V.px, prot) || simOverlapsAny(V.gp, prot) || simOverlapsAny(V.wave, prot) ||
         simOverlapsAny(V.haze, prot) || simOverlapsAny(V.dep, prot);
}
/* shared inventory of every live TypedArray / DataView property on g other than the draw output/scratch buffers */
function simProtectedViews(g: Game): ArrayBufferView[] {
  var ks = Object.keys(g), out: ArrayBufferView[] = [], i, k, v;
  for (i = 0; i < ks.length; i++) {
    k = ks[i];
    if (k === "px" || k === "gpx" || k === "wave" || k === "haze" || k === "dep") continue;
    v = g[k];
    if (v && ArrayBuffer.isView(v)) out.push(v);
  }
  return out;
}
/* the valley that was bound before a new one is given copies of its arrays to keep: the memory is the new one's now */
function simEvict(S: Sim) {
  var og = S.g;
  S.g = null;
  if (!og || !S.views) return;
  simRescueAll(og, S.mem.buffer, true);
}
/* g's arrays are views of the module's memory: copied in, if they are not */
function simBind(S: Sim, g: Game) {
  var V = S.views, n = g.gw * g.gh;
  if (S.g === g && S.gw === g.gw && S.n === n && V !== null && g.m === V.m && g.T === V.T && g.lat === V.lat && g.hm === V.hm &&
      g.stamp === V.stamp && g.aux === V.aux && g.sh === V.sh && g.vy === V.vy &&
      g.ha === V.ha && g.hs === V.hs && g.pmark === V.pmark && g.pstack === V.pstack &&
      g.fastList === V.fastList &&
      (!g.dmask || g.dmask === V.dmask) && (!g.bg || g.bg === V.bg) && V.m.buffer === S.mem.buffer) return;
  var k, nm, a, v;
  var relayout = S.n !== n || S.gw !== g.gw || V === null || V.m.buffer !== S.mem.buffer;
  var memBuf = S.mem.buffer, srcs: SimArray[] = new Array(SIM_ARRS.length);
  for (k = 0; k < SIM_ARRS.length; k++) {
    nm = SIM_ARRS[k][0]; a = g[nm];
    if (!relayout && a === V[nm]) continue;
    if (!a) { if (SIM_OPT[nm]) continue; throw new Error("simwasm: g." + nm + " is missing"); }
    if (a.length !== n) throw new Error("simwasm: g." + nm + " is " + a.length + " long, not " + n);
    srcs[k] = a.buffer === memBuf ? simCloneView(a) : a;
  }
  if (relayout || S.g !== g) simRescueAll(g, memBuf, false);
  if (relayout) simLayout(S, g);
  else if (S.g !== g && S.g !== null) simEvict(S);
  S.g = g; V = S.views;
  for (k = 0; k < SIM_ARRS.length; k++) {
    if (!srcs[k]) continue;
    nm = SIM_ARRS[k][0]; v = V[nm];
    v.set(srcs[k]); g[nm] = v;
  }
}

/* registered built-in RNG providers captured at creation/load time: WeakMap keyed by exact function identity */
var SIM_RNG_REG: WeakMap<() => number, { obj: Dice; mode: number }> = new WeakMap();
(function simRegInit() {
  var h = typeof window !== "undefined" && window ? window.PLEASAND_RNG : null;
  if (h && typeof h.random === "function") SIM_RNG_REG.set(h.random, { obj: h, mode: h.lcg ? 2 : 1 });
})();
function simRngEntry(): { obj: Dice; mode: number } {
  var r = Math.random;
  var e = typeof RNG_KNOWN !== "undefined" ? RNG_KNOWN.get(r) : undefined;
  if (e) return e;
  return SIM_RNG_REG.get(r) || null;
}
/* the dice the game is rolling, if the module can roll them itself: their state, to read and set. else null */
function simRng(): Dice { var e = simRngEntry(); return e !== null ? e.obj : null; }
function simPureRng(): boolean { return simRngEntry() !== null || Math.random === SIM_NATIVE_RND; }
/* what the step counted up, onto g */
function simFlush(S: Sim, g: Game) {
  var c = S.cnt;
  if ((c[0] | c[1] | c[2] | c[4]) === 0) return;
  g.score += c[0]; g.fx.hiss += c[1]; g.fx.whoosh += c[2]; g.fx.pop += c[4];
  c[0] = 0; c[1] = 0; c[2] = 0; c[4] = 0;
}
/* out to JS in the middle of a step, and back */
function simOut(S: Sim) { if (S.R !== null) S.R.state = S.u32[S.rngAt]; simFlush(S, S.g); }
function simIn(S: Sim) { if (S.R !== null) S.u32[S.rngAt] = S.R.state >>> 0; }

/* canonical TypedArray types, exact lengths, 4-byte-aligned g.m, and pairwise-disjoint grid + external-alias check */
function simCanonGrid(g: Game): boolean {
  if (!g || (g.gw & 3) !== 0 || g.gw < 8 || g.gh < 3) return false;
  var n = g.gw * g.gh;
  var V = SIM !== null && SIM.g === g && SIM.n === n && SIM.gw === g.gw ? SIM.views : null;
  if (V !== null && g.m === V.m && g.T === V.T && g.lat === V.lat && g.hm === V.hm &&
      g.stamp === V.stamp && g.aux === V.aux && g.sh === V.sh && g.vy === V.vy &&
      g.ha === V.ha && g.hs === V.hs && g.pmark === V.pmark && g.pstack === V.pstack &&
      g.fastList === V.fastList && (!g.dmask || g.dmask === V.dmask) && (!g.bg || g.bg === V.bg) &&
      (!g.pressList || (g.pressList instanceof Int32Array && g.pressList.buffer !== SIM.mem.buffer)) &&
      V.m.buffer === SIM.mem.buffer) return true;
  if (!g.m || !(g.m instanceof Uint8Array) || g.m.length !== n || (g.m.byteOffset & 3) !== 0) return false;
  if (!(g.T instanceof Float32Array) || g.T.length !== n || !(g.lat instanceof Float32Array) || g.lat.length !== n ||
      !(g.stamp instanceof Uint32Array) || g.stamp.length !== n || !(g.aux instanceof Uint8Array) || g.aux.length !== n ||
      !(g.sh instanceof Uint8Array) || g.sh.length !== n || !(g.vy instanceof Uint8Array) || g.vy.length !== n ||
      !(g.hm instanceof Uint8Array) || g.hm.length !== n || !(g.ha instanceof Uint8Array) || g.ha.length !== n ||
      !(g.hs instanceof Uint8Array) || g.hs.length !== n || !(g.pmark instanceof Uint32Array) || g.pmark.length !== n ||
      !(g.pstack instanceof Int32Array) || g.pstack.length !== n || !(g.fastList instanceof Int32Array) || g.fastList.length !== n) return false;
  if (g.dmask && (!(g.dmask instanceof Uint8Array) || g.dmask.length !== n)) return false;
  if (g.bg && (!(g.bg instanceof Uint32Array) || g.bg.length !== n)) return false;
  if (g.pressList && !(g.pressList instanceof Int32Array)) return false;
  var arrs: ArrayBufferView[] = [g.m, g.stamp, g.aux, g.sh, g.vy, g.T, g.lat, g.hm, g.ha, g.hs, g.pmark, g.pstack, g.fastList];
  if (g.dmask) arrs.push(g.dmask);
  if (g.bg) arrs.push(g.bg);
  var i, j, a, ab, a0, a1, b;
  /* grid arrays must be pairwise disjoint */
  for (i = 0; i < arrs.length; i++) {
    a = arrs[i]; ab = a.buffer; a0 = a.byteOffset; a1 = a0 + a.byteLength;
    for (j = i + 1; j < arrs.length; j++) {
      b = arrs[j];
      if (b.buffer === ab && a0 < b.byteOffset + b.byteLength && b.byteOffset < a1) return false;
    }
  }
  /* no other live view on g (pressList, zmark, etc.) may alias a grid array that simBind would copy into WASM memory */
  var ks = Object.keys(g), k, v;
  for (i = 0; i < ks.length; i++) {
    k = ks[i];
    if (SIM_ARR_SET[k]) continue;
    v = g[k];
    if (v && ArrayBuffer.isView(v) && simOverlapsAny(v, arrs)) return false;
  }
  return true;
}
/* the module, bound to g, if it is to play g's step. else null.
   unrecognized custom Math.random callbacks fall back to JS so arbitrary callback side effects match JS exactly */
function simFor(g: Game, needPressList?: boolean) {
  if (!SIM_WASM || SIM_BUSY || !simPureRng() || !heatF32Tables() || !simCanonGrid(g)) return null;
  if (needPressList && !(g.pressList instanceof Int32Array)) return null;
  var S = SIM !== null ? SIM : simGet();
  if (S === null || (g.gw & 3) !== 0 || g.gw < 8 || g.gh < 3) return null;
  simBind(S, g);
  return S;
}
var SIM_TABLES_SYNCED = false;
var SIM_SAND_SYNCED = false;
function simRun(S: Sim, g: Game, heat: boolean) {
  if (!SIM_TABLES_SYNCED) heatSyncTables();
  if (S.tabGen !== HEAT_TAB_GEN) simSyncHeatTables(S);
  if (!SIM_SAND_SYNCED) {
    if (!heat) simSyncSandTables(S);
    simPushConsts(S);
  }
  var re = simRngEntry(), R = re !== null ? re.obj : null, own = re !== null ? re.mode : (Math.random === SIM_NATIVE_RND ? 3 : 0);
  S.R = R;
  if (own === 1 || own === 2) S.u32[S.rngAt] = R.state >>> 0;
  SIM_BUSY = true;
  try {
    if (heat) S.ex.sim_heat(g.dmask ? 1 : 0, own);
    else S.ex.sim_sand(g.tick, g.parity, g.pgen >>> 0, g.dmask ? 1 : 0, own, (PLANT_LIFE ? 1 : 0) | (CURIOS ? 2 : 0) | (plantWinter(g) ? 4 : 0));
  } finally {
    SIM_BUSY = false;
    if (own === 1 || own === 2) R.state = S.u32[S.rngAt];
    simFlush(S, g);
    if (!heat) {
      g.pressN = S.ex.sim_press_n(); g.pgen = S.ex.sim_pgen() >>> 0;
      var pCnt = S.cnt[3];
      if (pCnt > 0 && g.pressList) {
        if (g.pressList.length < pCnt) {
          var growLen = pCnt <= PRESS_TRIES
            ? Math.min(Math.max(pCnt, Math.floor(PRESS_TRIES)), S.n)
            : Math.min(Math.max(pCnt, Math.ceil(PRESS_TRIES)), S.n);
          var nl = new Int32Array(growLen);
          nl.set(g.pressList); g.pressList = nl;
        }
        g.pressList.set(S.views.pressList.subarray(0, pCnt));
      }
    }
    S.R = null;
  }
}

/* -------------------------------------------------------------------
   THE STEPS, as the game calls them
   ------------------------------------------------------------------- */
function sandStep(g: Game) {
  var S = simFor(g, true);
  if (S === null) {
    var wasBusy = SIM_BUSY; SIM_BUSY = true;
    try { return sandStepJs(g); } finally { SIM_BUSY = wasBusy; }
  }
  var T = ++g.tick;
  g.parity ^= 1;
  g.pressN = 0;
  if (g.gw > VIEW_GW && T % 300 === 0) vRangeSet(g);   /* (the village's range, now and then: world.ts) */
  simRun(S, g, false);
  prStep(g);   /* (steam shut in: pressure.ts, in JS whichever step played the tick) */
  var wasSynced = SIM_TABLES_SYNCED;
  SIM_TABLES_SYNCED = true;
  try { heatStep(g); } finally { SIM_TABLES_SYNCED = wasSynced; }
}
function heatStep(g: Game) {
  var S = simFor(g);
  if (S === null) {
    var wasBusy = SIM_BUSY; SIM_BUSY = true;
    try { return heatStepJs(g); } finally { SIM_BUSY = wasBusy; }
  }
  simRun(S, g, true);
}
/* Read-only scans need just the current material view. Never rebind the
   grid in the middle of a JS walk (it may be holding the old views). */
const SIM_FIND_STEAM = 0, SIM_FIND_MEADOW = 1, SIM_FIND_FOLIAGE = 2;
function simScanner(m: Uint8Array) {
  return SIM_WASM && !SIM_BUSY && SIM && SIM.views && SIM.views.m === m && m.buffer === SIM.mem.buffer ? SIM.ex : null;
}
/* scan live g.m for FIRE/EMBER cells into SIM_FIRE_BUF (row-major); returns count (0..=4096) or -1 to fall back */
function simFireScan(g: Game) {
  var S = simFor(g);
  if (S === null) return -1;
  var cnt = S.ex.sim_fire_scan();
  if (cnt >= 0) SIM_FIRE_BUF = S.fire;
  return cnt;
}
/* the picture of the cells in columns X0 to X1 (game.ts drawWorld), coloured by the module into g.px and g.gpx: how many
   are hot. -1 if the module is not to do it (then drawWorld does it itself) */
function simDraw(g: Game, X0: number, X1: number, t: number, flick: number) {
  if (!SIM_WASM || SIM_BUSY || !simPureRng() || !heatF32Tables() || g.thermal || !g.bg || !g.px || !g.gpx || !g.wave || !g.haze) return -1;
  if (!simCanonGrid(g) || !(g.px instanceof Uint32Array) || !(g.gpx instanceof Uint32Array) || !(g.wave instanceof Uint8Array) || !(g.haze instanceof Int8Array)) return -1;
  var prot = simProtectedViews(g);
  if (simOverlaps(g.px, g.gpx) || simOverlapsAny(g.px, prot) || simOverlapsAny(g.gpx, prot)) return -1;
  if (!Number.isInteger(X0) || !Number.isInteger(X1) || X0 < 0 || X1 < X0 || X1 > g.gw) return -1;
  var S = SIM !== null ? SIM : simGet();
  if (S === null || (g.gw & 3) !== 0 || g.gw < 8 || g.gh < 3 || g.bg.length !== g.gw * g.gh || g.px.length !== g.bg.length ||
      g.gpx.length !== g.bg.length || g.wave.length !== g.gw || g.haze.length !== g.gh) return -1;
  var direct = typeof GLR !== "undefined" && GLR !== null;
  /* in 2D mode, destination views aliasing WASM memory would be mutated by WASM scratch writes: fall back cleanly */
  var curBuf = S.mem.buffer, V0 = S.views, n = g.gw * g.gh;
  if (!direct && (g.px.buffer === curBuf || g.gpx.buffer === curBuf)) return -1;
  var relayout = S.n !== n || S.gw !== g.gw || V0 === null || V0.m.buffer !== curBuf;
  /* if reusing the current WASM layout, validate the draw/grid binding AND internal WASM draw buffer disjointness BEFORE simBind */
  if (!relayout && (!S.ex.sim_draw_ok(X0, X1) || simOverlapsWasmDraw(prot, V0))) return -1;
  /* stage any sources aliasing WASM memory BEFORE binding or writing wave/haze/pixel scratch */
  var stagedPx = g.px.buffer === curBuf && (!V0 || g.px !== V0.px) ? simCloneView(g.px) : null;
  var stagedGpx = g.gpx.buffer === curBuf && (!V0 || g.gpx !== V0.gp) ? simCloneView(g.gpx) : null;
  var srcWave = g.wave.buffer === curBuf ? simCloneView(g.wave) : g.wave;
  var srcHaze = g.haze.buffer === curBuf ? simCloneView(g.haze) : g.haze;
  var srcDep = g.dep && g.dep.buffer === curBuf ? simCloneView(g.dep) : null;
  simBind(S, g);
  /* validate the WASM draw/grid binding, internal draw buffer ranges, and palette tables before mutating any scratch or pixel buffers */
  if (!S.ex.sim_draw_ok(X0, X1) || simOverlapsWasmDraw(simProtectedViews(g), S.views) || !simSyncDrawTables(S)) return -1;
  /* detach live g.wave / g.haze / g.dep off WASM memory so scratch/pixel writes never mutate them */
  if (g.wave.buffer === S.mem.buffer) g.wave = srcWave;
  if (g.haze.buffer === S.mem.buffer) g.haze = srcHaze;
  if (srcDep !== null && g.dep && g.dep.buffer === S.mem.buffer) g.dep = srcDep;
  var V = S.views, gw = g.gw, y, a, b;
  var srcPx = stagedPx !== null ? stagedPx : g.px;
  var srcGpx = stagedGpx !== null ? stagedGpx : g.gpx;
  V.wave.set(srcWave); V.haze.set(srcHaze);
  /* (a hot cell lights the glow a column either side: in the columns just past those worked out, that lands on what the
     glow there already was, as it does in JS. in WebGL direct mode, a partial redraw onto newly-bound WASM views also
     seeds the untouched columns from g.px / g.gpx before pointing g.px / g.gpx at WASM memory, using the staged copies) */
  var e0 = X0 > 0 ? X0 - 1 : X0, e1 = X1 < gw ? X1 + 1 : X1;
  if (direct && (X0 > 0 || X1 < gw)) {
    if (srcPx !== V.px) V.px.set(srcPx);
    if (srcGpx !== V.gp) V.gp.set(srcGpx);
  } else if (srcGpx !== V.gp) {
    for (y = 0; y < g.gh; y++) { if (e0 < X0) V.gp[y * gw + e0] = srcGpx[y * gw + e0]; if (e1 > X1) V.gp[y * gw + X1] = srcGpx[y * gw + X1]; }
  }
  var re = simRngEntry(), R = re !== null ? re.obj : null, own = re !== null ? re.mode : (Math.random === SIM_NATIVE_RND ? 3 : 0), hot;
  if (own === 1 || own === 2) S.u32[S.rngAt] = R.state >>> 0;
  SIM_BUSY = true;
  try {
    hot = S.ex.sim_draw(X0, X1, t, flick, own);
  } finally {
    SIM_BUSY = false;
    if (own === 1 || own === 2) R.state = S.u32[S.rngAt];
  }
  if (hot < 0) return -1;
  /* (with WebGL2: point g.px and g.gpx directly at WASM memory, zero copy; with 2D canvas: copy onto ImageData) */
  if (direct) {
    g.px = V.px; g.gpx = V.gp;
  } else if (X0 === 0 && X1 === gw) {
    g.px.set(V.px); g.gpx.set(V.gp);
  } else {
    for (y = 0; y < g.gh; y++) {
      a = y * gw + X0; b = y * gw + X1;
      g.px.set(V.px.subarray(a, b), a); g.gpx.set(V.gp.subarray(y * gw + e0, y * gw + e1), y * gw + e0);
    }
  }
  return hot;
}

/* which one is playing g (for the debug overlay, and the tests) */
function simWho(g: Game) { return SIM_WASM && SIM !== null && g && (g.gw & 3) === 0 && SIM.g === g && simPureRng() && heatF32Tables() && simCanonGrid(g) ? "wasm" : "js"; }
