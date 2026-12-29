/* =====================================================================
   PLEASAND  --  wasm/src/lib.rs

   the sand step's walk over the valley and the heat step, in Rust, for
   WebAssembly. a port, statement for statement, of world.ts sandStep
   (and the rules it hands each cell to) and heat.ts heatStep: the same
   sums in the same order, the same dice in the same order, the same
   world, bit for bit. the JS stays the reference: anything changed in
   one is changed in the other, and harness/same.js and test/wasm.js say
   whether they still agree (sim.js, at the top, has more).

   arithmetic. JS works every sum in doubles, and rounds to a float only
   when it stores into a Float32Array; so here every sum is an f64, and
   every store into T or lat is `as f32` (one rounding, to nearest, as
   Math.fround). tables JS keeps in Float32Arrays are f32 here too,
   widened where they are read, as JS widens them. (one thing cannot be
   made to agree, and does not matter: which NaN comes out of a sum of
   two NaNs. LLVM and V8 may each swap the two sides of a + or a *, and
   the hardware keeps the first one's bits. no rule reads a NaN's bits:
   every comparison with one is false, and the walk's tests on the bits
   of a temperature see any NaN as out of every band. a valley that
   plays as it should has no NaN in it, either)

   the dice. three pure modes run here: mulberry32 (mode 1, rng.ts /
   harness), LCG (mode 2, test/sim.js), and the unmodified native
   Math.random (mode 3, unseeded browser via js_rnd). modes 1 and 2
   keep RNG_STATE here and hand it back around JS calls; unrecognized
   custom Math.random callbacks fall back to JS in simwasm.ts.

   what is not here is asked of JS, through the imports: a bang, a
   rocket, a nuke, a sprouting seed, a flower in bloom, and the whole turn of the few
   things whose rules are elsewhere (cloners, saplings, crops, rockets
   on their fuse, nukes). JS reads and writes the same memory: the
   grid's arrays are views into this module's memory (sim.js binds them).
   ===================================================================== */
#![no_std]
#![allow(static_mut_refs, non_upper_case_globals, non_snake_case, clippy::all)]

use core::panic::PanicInfo;
#[cfg(target_feature = "simd128")]
use core::arch::wasm32::*;
#[panic_handler]
fn panic(_: &PanicInfo) -> ! {
    core::arch::wasm32::unreachable()
}

/* -------------------------------------------------------------------
   THE MATERIALS (world.ts MAT: sim.js checks there are as many)
   ------------------------------------------------------------------- */
const EMPTY: u8 = 0;
const SAND: u8 = 1;
const WATER: u8 = 2;
const OIL: u8 = 3;
const FIRE: u8 = 5;
const LAVA: u8 = 6;
const STONE: u8 = 7;
const STEAM: u8 = 8;
const PLANT: u8 = 9;
const ICE: u8 = 10;
const GUNPOWDER: u8 = 11;
const ACID: u8 = 12;
const ASH: u8 = 13;
const FAUCET: u8 = 14;
const DRAIN: u8 = 15;
const SMOKE: u8 = 16;
const EMBER: u8 = 17;
const GLASS: u8 = 18;
const SALT: u8 = 19;
const CLONER: u8 = 20;
const GAS: u8 = 21;
const TORCH: u8 = 22;
const SEED: u8 = 23;
const FLOWER: u8 = 24;
const FIREWORK: u8 = 25;
const NUKE: u8 = 26;
const SALTWATER: u8 = 27;
const METAL: u8 = 28;
const SNOW: u8 = 29;
const INERT: u8 = 30;
const WOOD: u8 = 4;
const PLANK: u8 = 31;
const DOOR: u8 = 32;
const LADDER: u8 = 33;
const STAIRS: u8 = 34;
const SAPLING: u8 = 36;
const SOIL: u8 = 37;
const CROP: u8 = 38;
const COAL: u8 = 41;
const ORE: u8 = 42;
const BRICK: u8 = 44;
const GIRDER: u8 = 45;
const PACKSNOW: u8 = 46;
const ROCKSALT: u8 = 47;
const MORTAR: u8 = 48;
const CONCRETE: u8 = 49;
const STAINED: u8 = 50;
const FIREBRICK: u8 = 51;
const MOONROCK: u8 = 52;
const TRESTLE: u8 = 54;
const WHEAT: u8 = 39;
const LAMP: u8 = 40;
const GOLD: u8 = 43;
const LINEN: u8 = 53;
const TURF: u8 = 55;
const VALVE: u8 = 56;
const RUBBLE: u8 = 57;
const LITTER: u8 = 58;
const RIMESTONE: u8 = 59;
const GRATE: u8 = 60;
const THATCH: u8 = 61;
const HONEY: u8 = 62;
const FIZZ: u8 = 63;
/* Meadow growth runs on its own clock in meadow.ts. Only the pip falls. */
const BREADBERRY: u8 = 64;
const HONEYBELL: u8 = 69;
const RAINCUP: u8 = 70;
const PIP: u8 = 71;
const KINDLING: u8 = 72;
/* curios.ts: the mobile ones move by the shared powder, liquid and gas steps; the growing ones (78 to 80) are STILL
   and grow on the meadow's beat, in JS */
const SOAP: u8 = 73;
const FOAM: u8 = 74;
const MUD: u8 = 75;
const QUICKSILVER: u8 = 76;
const FUMES: u8 = 77;
const GLOWCAP: u8 = 79;
const SPORES: u8 = 81;
const BLASTGUM: u8 = 82;
const POPSEED: u8 = 83;
const LEAPOD: u8 = 84;
const SPLITCAP: u8 = 87;
/* sundries.ts: the powders move by the shared powder step, the three runny ones by the liquid step; flour, pepper, stink
   and the two burning ones take their turns in JS. flour, dough, ink and tar also change on the meadow's beat, in JS */
const FLOUR: u8 = 88;
const DOUGH: u8 = 89;
const BREAD: u8 = 90;
const SUGAR: u8 = 91;
const CARAMEL: u8 = 92;
const CANDY: u8 = 93;
const PEPPER: u8 = 94;
const INK: u8 = 95;
const TAR: u8 = 96;
const ROAD: u8 = 97;
const SULFUR: u8 = 98;
const STINK: u8 = 99;
const THERMITE: u8 = 100;
const BURNSULFUR: u8 = 101;
const BURNTHERMITE: u8 = 102;
const CORAL: u8 = 103;
const OYSTER: u8 = 104;
const PEARL: u8 = 105;
const SEAGLASS: u8 = 106;
/* Dry sponge (107) and kelp (109) use the ordinary leaf rules and the JS beat. */
const WETSPONGE: u8 = 108;
const BLOWHOLE: u8 = 110;
const PUMICE: u8 = 111;
/* tidepool.ts. A travelling pulse followed by two beats of fading light. */
const TIDE_REACH: u8 = 32;
const TIDE_REST: u8 = 42;
/* sundries.ts SUN_SULFUR_BURN, SUN_THERMITE_BURN: how long each burns, in its own turns */
const SULFUR_BURN: u8 = 180;
const THERMITE_BURN: u8 = 90;
const MAT_SHIFT: usize = 7;
const FIZZ_RISE: u8 = 42;
const FIZZ_VENT: u8 = 128; /* water from a blowhole, separate from the countdown */
/* curios.ts CURIO_SOAP_T: ash sinking through oil this hot turns to soap */
const SOAP_T: f64 = 60.0;
const FIZZ_PAUSE: u8 = 10;
/* plants.ts: an ordinary leaf's age, and the ochre stage */
const PLANT_MATURE: u8 = 64;
const PLANT_WILT: u8 = 232;

fn plant_tip(a: u8) -> bool {
    a != 0 && a < PLANT_MATURE
}

/* how many kinds of thing this port knows the rules of */
const KNOWN_MATS: i32 = PUMICE as i32 + 1;
const ABI: i32 = 16;
const FIRE_CAP: usize = 4096;
static mut FIRE_BUF: [i32; FIRE_CAP] = [0; FIRE_CAP];

/* -------------------------------------------------------------------
   WHAT JS LENDS US
   ------------------------------------------------------------------- */
#[link(wasm_import_module = "env")]
extern "C" {
    fn js_rnd() -> f64;
    fn js_turn(i: i32, x: i32, y: i32, v: i32);
    fn js_sapling(i: i32, x: i32, y: i32);
    fn js_crop(i: i32, x: i32, y: i32, r: f64);
    fn js_boom(j: i32);
    fn js_launch(j: i32);
    fn js_nuke(j: i32);
    fn js_plant_room(i: i32) -> i32;
    fn js_drink(i: i32) -> i32;
    fn js_shoot_age(i: i32, x: i32) -> i32;
    fn js_sprout(i: i32);
    fn js_bloom(x: i32, y: i32);
    /* (for the picture: Math.sin, and wonders.ts wLitGlass) */
    fn js_sin(x: f64) -> f64;
    fn js_lit(x: i32, y: i32) -> i32;
}

/* -------------------------------------------------------------------
   THE TABLES (copied in from JS on init in simTables; heat and liquid
   tables refresh via simSyncHeatTables whenever JS mutates them)
   ------------------------------------------------------------------- */
/* (per thing: 256 long, so any byte indexes them; past NMAT they are 0, as JS's are undefined, and read the same way) */
static mut KP: [f32; 16384] = [0.0; 16384];
static mut IC: [f32; 256] = [0.0; 256];
static mut BK: [f32; 256] = [0.0; 256];
static mut HC: [f32; 256] = [0.0; 256];
static mut T0: [f32; 256] = [0.0; 256];
static mut HI: [f32; 256] = [0.0; 256];
static mut HI_L: [f32; 256] = [0.0; 256];
static mut LO: [f32; 256] = [0.0; 256];
static mut LO_L: [f32; 256] = [0.0; 256];
static mut SRC: [f32; 256] = [0.0; 256];
static mut POW: [f32; 256] = [0.0; 256];
static mut LAVA_LO: [f32; 256] = [0.0; 256];
static mut HS: [f32; 256] = [0.0; 256];
static mut HLAT: [f32; 256] = [0.0; 256];
static mut DENS: [f64; 256] = [0.0; 256];
static mut FREE: [u8; 256] = [0; 256];
static mut CANT: [u8; 16384] = [0; 16384];
static mut NOFLOAT: [u8; 16384] = [0; 16384];
static mut NOFLOW: [u8; 16384] = [0; 16384];
static mut STILL: [u8; 256] = [0; 256];
static mut LIQ: [u8; 256] = [0; 256];
static mut WET: [u8; 256] = [0; 256];
static mut WOODY: [u8; 256] = [0; 256];
static mut LEAFY: [u8; 256] = [0; 256];
static mut AIRY: [u8; 256] = [0; 256];
static mut HOT: [u8; 256] = [0; 256];
static mut FLUID: [u8; 256] = [0; 256];
static mut REST: [u8; 256] = [0; 256];
static mut STILL2: [u8; 65536] = [0; 65536];
static mut AQ2: [u8; 65536] = [0; 65536];
static mut IQ2: [u8; 65536] = [0; 65536];
static mut BQ2: [u8; 65536] = [0; 65536];
static mut HAS_BQ2: bool = false;
static mut BAND_HI32: u32 = 0;
static mut AIRW: bool = false;
static mut AMB32: u32 = 0;
static mut AMB64: u64 = 0;
/* 128-bit register bitmasks derived from STILL/AQ2/IQ2/BQ2/CANT/NOFLOAT (covers all NMAT <= 128; >= 128 takes scalar) */
static mut STILL_MASK: u128 = 0;
static mut STILL_MASK_OK: bool = false;
static mut AQ_MASK: u128 = 0;
static mut IQ_MASK: u128 = 0;
static mut BQ_MASK: u128 = 0;
static mut BQ_NEG_MASK: u128 = 0;
static mut EMPTY_NO_PHASE: bool = false;
static mut AQ_IN_BQ: bool = false;
static mut NO_CONV_MASK: u128 = 0;
static mut SOLID_SIMPLE_MASK: u128 = 0;
static mut LIQ_SIMPLE_MASK: u128 = 0;
const FL_AQ: u8 = 1 << 0;
const FL_IQ: u8 = 1 << 1;
const FL_BQ: u8 = 1 << 2;
const FL_BQ_NEG: u8 = 1 << 3;
const FL_NO_CONV: u8 = 1 << 4;
const FL_SOLID_SIMPLE: u8 = 1 << 5;
const FL_AIR_SOLID: u8 = 1 << 6;
const FL_LIQ_SIMPLE: u8 = 1 << 7;
static mut MAT_FLAGS: [u8; 256] = [0; 256];

#[inline(always)]
unsafe fn word_flags(wq: u32) -> u8 {
    let p = &raw const MAT_FLAGS as *const u8;
    *p.add((wq & 0xFF) as usize)
        & *p.add(((wq >> 8) & 0xFF) as usize)
        & *p.add(((wq >> 16) & 0xFF) as usize)
        & *p.add((wq >> 24) as usize)
}
#[inline(always)]
unsafe fn mat_has_flag(v: u8, flag: u8) -> bool {
    (*(&raw const MAT_FLAGS as *const u8).add(v as usize) & flag) != 0
}
static mut NOT_WET_MASK: u128 = 0;
static mut SAND_CANT_MASK: u128 = 0;
static mut SAND_NOFLOAT_MASK: u128 = 0;
static mut SAND_WORD_OK: bool = false;
static mut WATER_CANT_NOFLOW_MASK: u128 = 0;
static mut WATER_NOFLOAT_NONEMPTY_MASK: u128 = 0;
static mut WATER_NOFLOW_MASK: u128 = 0;
static mut WATER_WORD_OK: bool = false;
static mut OIL_CANT_NOFLOW_MASK: u128 = 0;
static mut OIL_NOFLOAT_NONEMPTY_MASK: u128 = 0;
static mut OIL_NOFLOW_MASK: u128 = 0;
static mut OIL_WORD_OK: bool = false;
static mut PLANT_WORD_OK: bool = false;

#[cfg(target_feature = "simd128")]
#[inline(always)]
fn mask_to_v128(mask: u128) -> v128 {
    u64x2_replace_lane::<1>(u64x2_splat(mask as u64), (mask >> 64) as u64)
}
/* for each of 16 bytes v in mv: lane is 0xFF if v is NOT in the 128-bit mask (including v >= 128), 0x00 if v IS in the mask */
#[cfg(target_feature = "simd128")]
#[inline(always)]
fn v128_not_in_mask_16(mv: v128, mask_v: v128) -> v128 {
    let bit_pow2 = u8x16(1, 2, 4, 8, 16, 32, 64, 128, 0, 0, 0, 0, 0, 0, 0, 0);
    let hi = u8x16_shr(mv, 3);
    let lo = v128_and(mv, u8x16_splat(7));
    let mb = i8x16_swizzle(mask_v, hi);
    let bit = i8x16_swizzle(bit_pow2, lo);
    i8x16_eq(v128_and(mb, bit), u8x16_splat(0))
}

#[inline(always)]
fn word_in_mask(w: u32, mask: u128) -> bool {
    if w == 0 {
        return (mask & 1) != 0;
    }
    let lo = mask as u64;
    if (w & 0xc0c0_c0c0) == 0 {
        let b0 = (lo >> (w & 63)) as u32;
        let b1 = (lo >> ((w >> 8) & 63)) as u32;
        let b2 = (lo >> ((w >> 16) & 63)) as u32;
        let b3 = (lo >> ((w >> 24) & 63)) as u32;
        return (b0 & b1 & b2 & b3 & 1) != 0;
    }
    if (w & 0x8080_8080) != 0 {
        return false;
    }
    let hi = (mask >> 64) as u64;
    let bit = |v: u32| -> u32 {
        let m = if v < 64 { lo } else { hi };
        (m >> (v & 63)) as u32
    };
    (bit(w & 127) & bit((w >> 8) & 127) & bit((w >> 16) & 127) & bit((w >> 24) & 127) & 1) != 0
}
#[inline(always)]
fn mat_in_mask(v: u8, mask: u128) -> bool {
    if v < 64 {
        (((mask as u64) >> v) & 1) != 0
    } else if v < 128 {
        ((((mask >> 64) as u64) >> (v & 63)) & 1) != 0
    } else {
        false
    }
}

/* match JS Float32Array read/write semantics: quiet any signaling NaN bit without altering quiet NaN payloads */
#[inline(always)]
fn js_f32(v: f32) -> f32 {
    if v != v {
        f32::from_bits(v.to_bits() | 0x0040_0000)
    } else {
        v
    }
}
/* exact ECMAScript ToUint8 for any finite or non-finite f64 (every |x| >= 2^60 is a multiple of 256) */
#[inline(always)]
fn js_to_u8(x: f64) -> u8 {
    if !x.is_finite() || x == 0.0 || x.abs() >= 1152921504606846976.0 {
        0
    } else {
        (x as i64) as u8
    }
}
/* exact ECMAScript ToInt32: non-finite / +-0 / |x| >= 2^84 (ULP >= 2^32) -> 0; else trunc(x) mod 2^32 */
#[inline(always)]
fn js_to_i32(x: f64) -> i32 {
    if !x.is_finite() || x == 0.0 || x.abs() >= 1.9342813113834067e25 {
        0
    } else if x.abs() < 2147483648.0 {
        x as i32
    } else {
        (x as i128) as i32
    }
}

/* the constants (sim.js simConsts) */
static mut AMBIENT: f64 = 20.0;
static mut T_MAX: f64 = 4000.0;
static mut T_MIN: f64 = -273.0;
static mut HEAT_FAST: i32 = 8;
static mut CLEAN: f64 = 200.0;
static mut CLEAN_U8: u8 = 200;
static mut VMAX: f64 = 12.0;
static mut PRESS_TRIES: f64 = 12.0;
static mut PRESS_SCAN: i32 = 1500;
static mut W_SET: f64 = 112.0;
static mut W_DRAUGHT: f64 = 1800.0;
static mut CROP_FROST: f64 = 1.0;
static mut CROP_MAX_FAST: f64 = 3.0;

/* the dice, and what the step counts up for JS (score, fx.hiss, fx.whoosh, pressList length, fx.pop).
   RNG_MODE: 0 = custom js_rnd(), 1 = mulberry32 (browser & harness), 2 = LCG (test/sim.js), 3 = native pure js_rnd() */
static mut RNG_STATE: u32 = 0;
static mut RNG_MODE: u8 = 0;
static mut CNT: [i32; 5] = [0; 5];
/* the pressure step's scratch: g.pressN and g.pgen, while the step runs */
static mut PRESS_N: i32 = 0;
static mut PGEN: u32 = 0;

#[inline(always)]
fn tf(t: &[f32], v: u8) -> f64 {
    unsafe { *t.get_unchecked(v as usize) as f64 }
}
#[inline(always)]
fn tb(t: &[u8], v: u8) -> bool {
    unsafe { *t.get_unchecked(v as usize) != 0 }
}
#[inline(always)]
fn kp(v: u8, w: u8) -> f64 {
    unsafe { *KP.get_unchecked((((v as usize) << MAT_SHIFT) | w as usize) & 16383) as f64 }
}
#[inline(always)]
fn pair_flag(t: &[u8; 16384], v: u8, w: u8) -> bool {
    unsafe { *t.get_unchecked((((v as usize) << MAT_SHIFT) | w as usize) & 16383) != 0 }
}

/* -------------------------------------------------------------------
   THE GRID: raw views of JS's typed arrays (no Rust references to them:
   JS writes into them during a call out, and Rust must not think it
   knows better)
   ------------------------------------------------------------------- */
#[derive(Clone, Copy)]
struct P<T> {
    p: *mut T,
    #[cfg(feature = "checked")]
    n: usize,
}
impl<T: Copy> P<T> {
    #[inline(always)]
    fn g(self, i: i32) -> T {
        #[cfg(feature = "checked")]
        if (i as u32 as usize) >= self.n {
            core::arch::wasm32::unreachable()
        }
        unsafe { self.p.add(i as u32 as usize).read() }
    }
    #[inline(always)]
    fn s(self, i: i32, v: T) {
        #[cfg(feature = "checked")]
        if (i as u32 as usize) >= self.n {
            core::arch::wasm32::unreachable()
        }
        unsafe { self.p.add(i as u32 as usize).write(v) }
    }
}
fn mk<T>(p: i32, _n: i32) -> P<T> {
    P {
        p: p as usize as *mut T,
        #[cfg(feature = "checked")]
        n: _n as usize,
    }
}
#[inline(always)]
unsafe fn sl_g<T: Copy>(s: &[T], i: usize) -> T {
    #[cfg(feature = "checked")]
    if i >= s.len() {
        core::arch::wasm32::unreachable();
    }
    *s.get_unchecked(i)
}
#[inline(always)]
unsafe fn sl_s<T>(s: &mut [T], i: usize, v: T) {
    #[cfg(feature = "checked")]
    if i >= s.len() {
        core::arch::wasm32::unreachable();
    }
    *s.get_unchecked_mut(i) = v;
}
#[inline(always)]
fn chk_range(_start: usize, _count: usize, _len: usize) {
    #[cfg(feature = "checked")]
    if _start.checked_add(_count).map_or(true, |e| e > _len) {
        core::arch::wasm32::unreachable();
    }
}
#[inline(always)]
unsafe fn u32_load_p(p: P<u8>, q: usize) -> u32 {
    #[cfg(feature = "checked")]
    chk_range(q << 2, 4, p.n);
    *(p.p as *const u32).add(q)
}
#[inline(always)]
unsafe fn u32_clear_p(p: P<u8>, q: usize) {
    #[cfg(feature = "checked")]
    chk_range(q << 2, 4, p.n);
    let ptr = (p.p as *mut u32).add(q);
    if *ptr != 0 {
        *ptr = 0;
    }
}
#[cfg(target_feature = "simd128")]
#[inline(always)]
unsafe fn v128_load_p<T>(p: P<T>, idx: usize) -> v128 {
    #[cfg(feature = "checked")]
    chk_range(idx, 16 / core::mem::size_of::<T>(), p.n);
    v128_load(p.p.add(idx) as *const v128)
}
#[cfg(target_feature = "simd128")]
#[inline(always)]
unsafe fn v128_load_sl<T>(s: &[T], idx: usize) -> v128 {
    #[cfg(feature = "checked")]
    chk_range(idx, 16 / core::mem::size_of::<T>(), s.len());
    v128_load(s.as_ptr().add(idx) as *const v128)
}
#[cfg(target_feature = "simd128")]
#[inline(always)]
unsafe fn v128_load_raw<T>(ptr: *const T, idx: usize, _len: usize) -> v128 {
    #[cfg(feature = "checked")]
    chk_range(idx, 16 / core::mem::size_of::<T>(), _len);
    v128_load(ptr.add(idx) as *const v128)
}

#[derive(Clone, Copy)]
#[allow(dead_code)]
struct G {
    m: P<u8>,
    m32: P<u32>,
    stamp: P<u32>,
    aux: P<u8>,
    sh: P<u8>,
    vy: P<u8>,
    t: P<f32>,
    t32: P<u32>,
    t64: P<u64>,
    lat: P<f32>,
    l32: P<u32>,
    l64: P<u64>,
    hm: P<u8>,
    hm32: P<u32>,
    ha: P<u8>,
    hs: P<u8>,
    pmark: P<u32>,
    pstack: P<i32>,
    fast: P<i32>,
    fast_hi: P<i32>,
    dmask: P<u8>,
    plist: P<i32>,
    may_phase: P<u8>,
    gw: i32,
    gh: i32,
    n: i32,
    tick: u32,
    has_dmask: bool,
    plant_life: bool,
    plant_winter: bool,
    curios: bool,
}
static mut GRID: Option<G> = None;

/* -------------------------------------------------------------------
   THE DICE
   ------------------------------------------------------------------- */
const LCG_A: u32 = 1664525;
const LCG_C: u32 = 1013904223;
const fn lcg_pow(k: u32) -> (u32, u32) {
    let mut a: u32 = 1;
    let mut c: u32 = 0;
    let mut i: u32 = 0;
    while i < k {
        a = a.wrapping_mul(LCG_A);
        c = c.wrapping_mul(LCG_A).wrapping_add(LCG_C);
        i += 1;
    }
    (a, c)
}
const LCG_3: (u32, u32) = lcg_pow(3);
const LCG_4: (u32, u32) = lcg_pow(4);
const LCG_12: (u32, u32) = lcg_pow(12);

#[inline(always)]
fn mulberry32_hash(mut t: u32) -> u32 {
    t = (t ^ (t >> 15)).wrapping_mul(t | 1);
    t ^= t.wrapping_add((t ^ (t >> 7)).wrapping_mul(t | 61));
    t ^ (t >> 14)
}
#[inline(always)]
fn mulberry32_next(state: &mut u32) -> u32 {
    *state = state.wrapping_add(0x6d2b79f5);
    mulberry32_hash(*state)
}
#[inline(always)]
fn rnd() -> f64 {
    unsafe {
        match RNG_MODE {
            1 => (mulberry32_next(&mut RNG_STATE) as f64) / 4294967296.0,
            2 => {
                RNG_STATE = RNG_STATE.wrapping_mul(LCG_A).wrapping_add(LCG_C);
                (RNG_STATE as f64) / 4294967296.0
            }
            _ => js_rnd(),
        }
    }
}
/* advance the dice k times without using their values (bit-identical to k calls to rnd()) */
#[inline(always)]
fn skip_rnd(k: u32) {
    unsafe {
        match RNG_MODE {
            1 => {
                RNG_STATE = RNG_STATE.wrapping_add(0x6d2b79f5u32.wrapping_mul(k));
            }
            2 => {
                let (a, c) = match k {
                    1 => (LCG_A, LCG_C),
                    3 => LCG_3,
                    4 => LCG_4,
                    12 => LCG_12,
                    _ => lcg_pow(k),
                };
                RNG_STATE = RNG_STATE.wrapping_mul(a).wrapping_add(c);
            }
            _ => {
                let mut i = 0;
                while i < k {
                    js_rnd();
                    i += 1;
                }
            }
        }
    }
}
/* register-held RNG for heat_step Step 1 */
struct LocalRng {
    state: u32,
    mode: u8,
}
impl LocalRng {
    #[inline(always)]
    fn load() -> Self {
        unsafe { Self { state: RNG_STATE, mode: RNG_MODE } }
    }
    #[inline(always)]
    fn store(self) {
        if self.mode == 1 || self.mode == 2 {
            unsafe { RNG_STATE = self.state; }
        }
    }
    #[inline(always)]
    fn lt(&mut self, thresh: u32, p: f64) -> bool {
        if self.mode == 1 {
            mulberry32_next(&mut self.state) < thresh
        } else if self.mode == 2 {
            self.state = self.state.wrapping_mul(LCG_A).wrapping_add(LCG_C);
            self.state < thresh
        } else {
            unsafe { js_rnd() < p }
        }
    }
    #[inline(always)]
    fn lt_03(&mut self) -> bool { self.lt(1288490189, 0.3) }
    #[inline(always)]
    fn lt_05(&mut self) -> bool { self.lt(0x8000_0000, 0.5) }
    #[inline(always)]
    fn lt_07(&mut self) -> bool { self.lt(3006477108, 0.7) }
    #[inline(always)]
    fn lt_25(&mut self) -> bool { self.lt(0x4000_0000, 0.25) }
    #[inline(always)]
    fn lt_01(&mut self) -> bool { self.lt(42949673, 0.01) }
}
/* (Math.random() * n) | 0 */
#[inline(always)]
fn irnd(n: i32) -> i32 {
    (rnd() * n as f64) as i32
}
#[inline(always)]
fn score(k: usize) {
    unsafe {
        CNT[k] += 1;
    }
}
const C_SCORE: usize = 0;
const C_HISS: usize = 1;
const C_WHOOSH: usize = 2;
const C_POP: usize = 4;

/* -------------------------------------------------------------------
   THE BOOKS (heat.ts)
   ------------------------------------------------------------------- */
#[inline(always)]
fn heat_f(sh: u8) -> f64 {
    0.7 + ((sh & 63) as f64) / 105.0
}
/* heatMeltShade: the animation in the low three bits cannot change the cost of melting. */
#[inline(always)]
fn heat_melt_shade(v: u8, sh: u8) -> u8 {
    if v == SEAGLASS || v == BLOWHOLE { (sh & !7) | ((sh >> 3) & 7) } else { sh }
}
fn heat_h0(v: u8, aux: u8, sh: u8) -> f64 {
    unsafe {
        if v == LAVA {
            let x = if aux == GLASS || aux == METAL { aux } else { STONE };
            return (tf(&HC, x) - tf(&HC, LAVA)) * (tf(&HI, x) - AMBIENT) + tf(&HI_L, x) * heat_f(sh);
        }
        tf(&HS, v) + tf(&HLAT, v) * heat_f(sh)
    }
}
fn heat_q4(g: &G, j: i32, v: u8, aux: u8, sh: u8) -> f64 {
    unsafe { tf(&HC, v) * (g.t.g(j) as f64 - AMBIENT) + g.lat.g(j) as f64 + heat_h0(v, aux, sh) }
}
/* as it was last counted */
fn heat_q(g: &G, j: i32) -> f64 {
    heat_q4(g, j, g.hm.g(j), g.ha.g(j), g.hs.g(j))
}
#[inline(always)]
fn heat_accept(g: &G, j: i32) {
    g.hm.s(j, g.m.g(j));
    g.ha.s(j, g.aux.g(j));
    g.hs.s(j, g.sh.g(j));
}
fn heat_set_q(g: &G, j: i32, q: f64) {
    let v = g.m.g(j);
    unsafe {
        g.t.s(j, (AMBIENT + (q - heat_h0(v, g.aux.g(j), g.sh.g(j))) * tf(&IC, v)) as f32);
    }
    g.lat.s(j, 0.0);
    heat_accept(g, j);
}
fn heat_recount(g: &G, i: i32) {
    let q = heat_q4(g, i, g.hm.g(i), g.ha.g(i), g.hs.g(i));
    heat_set_q(g, i, q);
}
#[inline(always)]
fn heat_sync(g: &G, j: i32) {
    if g.m.g(j) != g.hm.g(j) {
        heat_recount(g, j);
    }
}
fn heat_become(g: &G, j: i32, v: u8) {
    let q = heat_q(g, j);
    g.m.s(j, v);
    g.aux.s(j, 0);
    heat_set_q(g, j, q);
}
fn heat_share(g: &G, i: i32, j: i32) {
    heat_sync(g, i);
    heat_sync(g, j);
    let mut ci = tf(unsafe { &HC }, g.m.g(i));
    if !(ci != 0.0 && ci == ci) {
        ci = 1.0;
    }
    let mut cj = tf(unsafe { &HC }, g.m.g(j));
    if !(cj != 0.0 && cj == cj) {
        cj = 1.0;
    }
    let a = unsafe { AMBIENT };
    let q = ci * (g.t.g(i) as f64 - a) + g.lat.g(i) as f64 + cj * (g.t.g(j) as f64 - a) + g.lat.g(j) as f64;
    let t = (a + q / (ci + cj)) as f32;
    g.t.s(j, t);
    g.t.s(i, t);
    g.lat.s(j, 0.0);
    g.lat.s(i, 0.0);
}
fn heat_vanish(g: &G, j: i32) {
    let t = g.t.g(j) as f64;
    g.m.s(j, EMPTY);
    g.vy.s(j, 0);
    g.aux.s(j, 0);
    g.lat.s(j, 0.0);
    unsafe {
        g.t.s(j, (if t > T_MAX { T_MAX } else if t < T_MIN { T_MIN } else { t }) as f32);
    }
    heat_accept(g, j);
}

/* neighbour index: 0 up, 1 down, 2 left, 3 right. -1 if off the edge (world.ts sandNb) */
#[inline(always)]
fn nb(g: &G, x: i32, y: i32, k: i32) -> i32 {
    match k {
        0 => {
            if y > 0 {
                (y - 1) * g.gw + x
            } else {
                -1
            }
        }
        1 => {
            if y < g.gh - 1 {
                (y + 1) * g.gw + x
            } else {
                -1
            }
        }
        2 => {
            if x > 0 {
                y * g.gw + x - 1
            } else {
                -1
            }
        }
        _ => {
            if x < g.gw - 1 {
                y * g.gw + x + 1
            } else {
                -1
            }
        }
    }
}

const ROOM_ORDER: [[i32; 4]; 2] = [[0, 2, 3, 1], [0, 3, 2, 1]];
fn heat_room(g: &G, i: i32) -> i32 {
    let x = i % g.gw;
    let y = i / g.gw;
    let order = ROOM_ORDER[irnd(2) as usize & 1];
    for k in 0..4 {
        let j = nb(g, x, y, order[k]);
        if j >= 0 {
            let t = g.m.g(j);
            if t == EMPTY || t == SMOKE || t == STEAM {
                return j;
            }
        }
    }
    -1
}
fn heat_spawn(g: &G, i: i32, j: i32, v: u8) -> f64 {
    let before = heat_q(g, j);
    g.m.s(j, v);
    g.vy.s(j, 0);
    g.aux.s(j, 0);
    g.sh.s(j, g.sh.g(i));
    g.t.s(j, js_f32(g.t.g(i)));
    g.lat.s(j, 0.0);
    heat_accept(g, j);
    heat_q(g, j) - before
}

/* past the top of its range: melt, boil, catch (heat.ts heatUp) */
fn heat_up(g: &G, i: i32, v: u8) -> f64 {
    let m = g.m;
    g.lat.s(i, 0.0);
    match v {
        WATER | FIZZ => {
            m.s(i, STEAM);
            g.aux.s(i, 0);
            if rnd() < 0.05 {
                score(C_HISS);
            }
            0.0
        }
        SALTWATER => {
            let j = heat_room(g, i);
            m.s(i, SALT);
            g.aux.s(i, 0);
            let mut paid = 0.0;
            if j >= 0 {
                paid = heat_spawn(g, i, j, STEAM);
            }
            if rnd() < 0.05 {
                score(C_HISS);
            }
            paid
        }
        ICE | SNOW | PACKSNOW => {
            m.s(i, WATER);
            g.aux.s(i, 0);
            0.0
        }
        ROCKSALT => {
            m.s(i, SALT);
            g.aux.s(i, 0);
            0.0
        }
        STONE | GLASS | METAL => {
            m.s(i, LAVA);
            g.aux.s(i, if v == STONE { 0 } else { v });
            0.0
        }
        CORAL | OYSTER => {
            m.s(i, STONE);
            g.aux.s(i, 0);
            0.0
        }
        BLOWHOLE | SEAGLASS => {
            g.sh.s(i, heat_melt_shade(v, g.sh.g(i)));
            m.s(i, LAVA);
            g.aux.s(i, if v == SEAGLASS { GLASS } else { 0 });
            0.0
        }
        PUMICE | RUBBLE | BRICK | CONCRETE | FIREBRICK | MOONROCK => {
            m.s(i, LAVA);
            g.aux.s(i, 0);
            0.0
        }
        STAINED => {
            m.s(i, LAVA);
            g.aux.s(i, GLASS);
            0.0
        }
        MORTAR => {
            m.s(i, CONCRETE);
            g.aux.s(i, 0);
            g.vy.s(i, 0);
            0.0
        }
        ORE | GIRDER | VALVE => {
            m.s(i, LAVA);
            g.aux.s(i, METAL);
            0.0
        }
        COAL => {
            m.s(i, EMBER);
            g.aux.s(i, 1);
            0.0
        }
        PEARL | SAND | SOIL => {
            m.s(i, GLASS);
            g.aux.s(i, 0);
            score(C_SCORE);
            0.0
        }
        WOOD | PLANK | DOOR | LADDER | STAIRS | TRESTLE | GRATE | KINDLING => {
            m.s(i, EMBER);
            g.aux.s(i, 0);
            0.0
        }
        ACID => {
            m.s(i, SMOKE);
            g.aux.s(i, 0);
            0.0
        }
        GAS | SPORES => {
            m.s(i, FIRE);
            g.sh.s(i, unsafe { CLEAN_U8 });
            g.aux.s(i, 0);
            score(C_WHOOSH);
            0.0
        }
        FOAM => {
            m.s(i, STEAM);
            g.aux.s(i, 0);
            if rnd() < 0.05 {
                score(C_HISS);
            }
            0.0
        }
        MUD => {
            let j = heat_room(g, i);
            m.s(i, SAND);
            g.aux.s(i, 0);
            g.vy.s(i, 0);
            let paid = if j >= 0 {
                heat_spawn(g, i, j, STEAM)
            } else {
                unsafe { tf(&HC, STEAM) * (g.t.g(i) as f64 - AMBIENT) + heat_h0(STEAM, 0, g.sh.g(i)) }
            };
            if rnd() < 0.05 {
                score(C_HISS);
            }
            paid
        }
        QUICKSILVER => {
            m.s(i, if g.aux.g(i) != 0 { GOLD } else { FUMES });
            g.aux.s(i, 0);
            g.vy.s(i, 0);
            0.0
        }
        /* (sundries.ts: heat.ts heatUp, case for case) */
        DOUGH | BREAD | SUGAR | CANDY | ROAD => {
            m.s(i, match v { DOUGH => BREAD, BREAD => COAL, ROAD => TAR, _ => CARAMEL });
            g.aux.s(i, 0);
            g.vy.s(i, 0);
            0.0
        }
        INK => {
            m.s(i, STEAM);
            g.aux.s(i, 0);
            0.0
        }
        SULFUR => {
            m.s(i, BURNSULFUR);
            g.aux.s(i, SULFUR_BURN);
            0.0
        }
        THERMITE => {
            m.s(i, BURNTHERMITE);
            g.aux.s(i, THERMITE_BURN);
            0.0
        }
        PEPPER => {
            if (g.sh.g(i) & 3) == 0 {
                m.s(i, SMOKE);
                g.aux.s(i, 0);
                g.vy.s(i, 0);
            } else {
                m.s(i, FIRE);
                g.aux.s(i, 0);
                g.sh.s(i, g.sh.g(i) & 127);
            }
            0.0
        }
        GUNPOWDER => {
            unsafe { js_boom(i) };
            0.0
        }
        FIREWORK => {
            unsafe { js_launch(i) };
            0.0
        }
        NUKE => {
            unsafe { js_nuke(i) };
            0.0
        }
        _ => {
            m.s(i, FIRE);
            g.aux.s(i, 0);
            g.sh.s(i, g.sh.g(i) & 127);
            0.0
        }
    }
}

/* past the bottom of its range: freeze, condense, set (heat.ts heatDown) */
fn heat_down(g: &G, i: i32, v: u8) -> f64 {
    let m = g.m;
    let gw = g.gw;
    let mut paid = 0.0;
    g.lat.s(i, 0.0);
    if v == WATER || v == FIZZ {
        m.s(i, if i + gw < g.n && m.g(i + gw) == EMPTY { SNOW } else { ICE });
        g.aux.s(i, 0);
        g.vy.s(i, 0);
    } else if v == FOAM {
        m.s(i, SNOW);
        g.aux.s(i, 0);
        g.vy.s(i, 0);
    } else if v == INK || v == CARAMEL {
        m.s(i, if v == INK { ICE } else { CANDY });
        g.aux.s(i, 0);
        g.vy.s(i, 0);
    } else if v == STEAM {
        m.s(i, WATER);
        g.aux.s(i, 0);
        g.vy.s(i, 0);
    } else if v == MORTAR {
        m.s(i, SAND);
        g.aux.s(i, 0);
        g.vy.s(i, 0);
    } else if v == LAVA {
        let j = g.aux.g(i);
        m.s(i, if j == GLASS || j == METAL { j } else { STONE });
        g.aux.s(i, 0);
        g.vy.s(i, 0);
    } else if v == SALTWATER {
        let x = i % gw;
        let y = i / gw;
        let mut k = 0;
        while k < 4 {
            let j = nb(g, x, y, k);
            if j >= 0 {
                let t = m.g(j);
                if t == EMPTY {
                    paid = heat_spawn(g, i, j, SALT);
                    break;
                }
                if t == WATER {
                    let q = heat_q(g, j);
                    m.s(j, SALTWATER);
                    heat_set_q(g, j, q);
                    break;
                }
            }
            k += 1;
        }
        m.s(i, if k == 4 && rnd() < 0.3 { SALT } else { ICE });
        g.aux.s(i, 0);
        g.vy.s(i, 0);
    }
    paid
}

/* -------------------------------------------------------------------
   THE HEAT STEP (heat.ts heatStep, the walk by words: every row starts
   on a word, and every view lines up, as they always do here)
   ------------------------------------------------------------------- */
#[inline(always)]
unsafe fn word_t_amb(t: &[f32], i: usize, amb32: u32) -> bool {
    #[cfg(target_feature = "simd128")]
    {
        let tv = v128_load_sl(t, i);
        i32x4_all_true(i32x4_eq(tv, i32x4_splat(amb32 as i32)))
    }
    #[cfg(not(target_feature = "simd128"))]
    {
        chk_range(i, 4, t.len());
        let a64 = (amb32 as u64) | ((amb32 as u64) << 32);
        let p = t.as_ptr().add(i) as *const u64;
        *p == a64 && *p.add(1) == a64
    }
}
#[cfg(not(target_feature = "simd128"))]
#[inline(always)]
unsafe fn word_t_in_band(t: &[f32], i: usize, bh: u32) -> bool {
    chk_range(i, 4, t.len());
    let p = t.as_ptr().add(i) as *const u32;
    *p <= bh && *p.add(1) <= bh && *p.add(2) <= bh && *p.add(3) <= bh
}
#[cold]
#[inline(never)]
fn recount_cell_sl(
    m: &[u8],
    aux: &[u8],
    sh: &[u8],
    hm: &mut [u8],
    ha: &mut [u8],
    hs: &mut [u8],
    t: &mut [f32],
    lat: &mut [f32],
    i: usize,
) {
    unsafe {
        let amb = AMBIENT;
        let hv = sl_g(hm, i);
        let h_a = sl_g(ha, i);
        let h_s = sl_g(hs, i);
        let q = tf(&HC, hv) * (sl_g(t, i) as f64 - amb) + sl_g(lat, i) as f64 + heat_h0(hv, h_a, h_s);
        let v = sl_g(m, i);
        let a = sl_g(aux, i);
        let s = sl_g(sh, i);
        sl_s(t, i, (amb + (q - heat_h0(v, a, s)) * tf(&IC, v)) as f32);
        sl_s(lat, i, 0.0);
        sl_s(hm, i, v);
        sl_s(ha, i, a);
        sl_s(hs, i, s);
    }
}
#[inline(always)]
fn check_oob(v: u8, bits: u32, bh: u32, _bq_neg_mask: u128, empty_no_phase: bool) -> u32 {
    if v == EMPTY && empty_no_phase {
        ((bits & 0x7fff_ffff) > 0x4cbe_bc20) as u32
    } else if (bits & 0x7fff_ffff) <= bh {
        (!unsafe { mat_has_flag(v, FL_BQ_NEG) }) as u32
    } else {
        1
    }
}
#[inline(always)]
fn is_oob_cold(v: u8, bits: u32, bh: u32, bq_neg_mask: u128, empty_no_phase: bool) -> u32 {
    check_oob(v, bits, bh, bq_neg_mask, empty_no_phase)
}
/* exact power-of-2 check: (k * d) * ic === (k * ic) * d bit-for-bit in IEEE-754 f64 when ic is a normal power of 2 */
#[inline(always)]
fn is_pow2_f64(x: f64) -> bool {
    (x.to_bits() & 0x000F_FFFF_FFFF_FFFF) == 0 && x > 0.0 && x < 1e10
}
/* SIMD128 f64x2 vertical conduction for 4 same-material cells (i0..i0+3) against 4 same-material cells below (dn0..dn0+3):
   bit-identical IEEE-754 f64 arithmetic, zero branches per cell, aligned v128 stores, SIMD OOB check */
#[cfg(target_feature = "simd128")]
#[inline(always)]
unsafe fn cond_vert_f64x2<const ABS_OOB: bool>(
    t01: v128,
    t23: v128,
    b01: v128,
    b23: v128,
    b_raw: v128,
    k: f64,
    ic: f64,
    use_kic: bool,
    kic: f64,
    t_ptr: *mut f32,
    t_len: usize,
    i0: usize,
    dn0: usize,
    bh_v: v128,
    dn_swap_bits: u32,
    oc: &mut u32,
    od: &mut u32,
) {
    chk_range(i0, 4, t_len);
    chk_range(dn0, 4, t_len);
    let thr = f64x2_splat(0.05);
    let d01 = f64x2_sub(b01, t01);
    let d23 = f64x2_sub(b23, t23);
    let m01 = f64x2_gt(f64x2_abs(d01), thr);
    let m23 = f64x2_gt(f64x2_abs(d23), thr);
    let (nt01, nt23) = if v128_any_true(v128_or(m01, m23)) {
        let (df01, df23) = if use_kic {
            let kic_v = f64x2_splat(kic);
            (f64x2_mul(kic_v, d01), f64x2_mul(kic_v, d23))
        } else {
            let k_v = f64x2_splat(k);
            let ic_v = f64x2_splat(ic);
            (f64x2_mul(f64x2_mul(k_v, d01), ic_v), f64x2_mul(f64x2_mul(k_v, d23), ic_v))
        };
        let nt01 = v128_bitselect(f64x2_add(t01, df01), t01, m01);
        let nt23 = v128_bitselect(f64x2_add(t23, df23), t23, m23);
        let nb01 = v128_bitselect(f64x2_sub(b01, df01), b01, m01);
        let nb23 = v128_bitselect(f64x2_sub(b23, df23), b23, m23);
        let m_f32 = i32x4_shuffle::<0, 2, 4, 6>(m01, m23);
        let b_mask = if dn_swap_bits != 0 {
            v128_or(
                m_f32,
                i32x4_ne(v128_and(i32x4_splat(dn_swap_bits as i32), i32x4(1, 2, 4, 8)), i32x4_splat(0)),
            )
        } else {
            m_f32
        };
        let b_new = i32x4_shuffle::<0, 1, 4, 5>(f32x4_demote_f64x2_zero(nb01), f32x4_demote_f64x2_zero(nb23));
        let b_f32 = v128_bitselect(b_new, b_raw, b_mask);
        v128_store(t_ptr.add(dn0) as *mut v128, b_f32);
        let b_chk = if ABS_OOB { f32x4_abs(b_f32) } else { b_f32 };
        *od |= v128_any_true(u32x4_gt(b_chk, bh_v)) as u32;
        (nt01, nt23)
    } else {
        if dn_swap_bits != 0 {
            let b_mask = i32x4_ne(v128_and(i32x4_splat(dn_swap_bits as i32), i32x4(1, 2, 4, 8)), i32x4_splat(0));
            let b_new = i32x4_shuffle::<0, 1, 4, 5>(f32x4_demote_f64x2_zero(b01), f32x4_demote_f64x2_zero(b23));
            let b_f32 = v128_bitselect(b_new, b_raw, b_mask);
            v128_store(t_ptr.add(dn0) as *mut v128, b_f32);
            let b_chk = if ABS_OOB { f32x4_abs(b_f32) } else { b_f32 };
            *od |= v128_any_true(u32x4_gt(b_chk, bh_v)) as u32;
        }
        (t01, t23)
    };
    let t_f32 = i32x4_shuffle::<0, 1, 4, 5>(f32x4_demote_f64x2_zero(nt01), f32x4_demote_f64x2_zero(nt23));
    v128_store(t_ptr.add(i0) as *mut v128, t_f32);
    let t_chk = if ABS_OOB { f32x4_abs(t_f32) } else { t_f32 };
    *oc |= v128_any_true(u32x4_gt(t_chk, bh_v)) as u32;
}

// Largest Float32 strictly below the Float64 cutoff. A rounded difference
// at or below it cannot cross .05 in double precision. Borderline lanes
// take the normal conduction path, which uses the original Float64 test.
#[cfg(target_feature = "simd128")]
const QUIET_DIFF: f32 = 0.049999997;

/* heat.ts heatIdleWord. The SIMD caller already checked conduction. */
#[inline(always)]
fn idle_word_sl(
    m: &[u8],
    t: &[f32],
    i: usize,
    gw: usize,
    wq: u32,
    no_conv_mask: u128,
    liq: &[u8; 256],
    #[cfg(target_feature = "simd128")] tv: v128,
) -> bool {
    unsafe {
        chk_range(i - gw - 1, 6, m.len());
        chk_range(i - gw - 1, 6, t.len());
        chk_range(i, 5, m.len());
        chk_range(i, 5, t.len());
        chk_range(i + gw, 4, t.len());
        let t_ptr = t.as_ptr();
        let m_ptr = m.as_ptr();
        #[cfg(not(target_feature = "simd128"))]
        {
            let b = i + gw;
            let t0 = *t_ptr.add(i) as f64;
            let t1 = *t_ptr.add(i + 1) as f64;
            let t2 = *t_ptr.add(i + 2) as f64;
            let t3 = *t_ptr.add(i + 3) as f64;
            if t0 != t0 || t1 != t1 || t2 != t2 || t3 != t3 {
                return false;
            }
            let mut d = t1 - t0;
            if d > 0.05 || d < -0.05 { return false; }
            d = t2 - t1;
            if d > 0.05 || d < -0.05 { return false; }
            d = t3 - t2;
            if d > 0.05 || d < -0.05 { return false; }
            d = *t_ptr.add(i + 4) as f64 - t3;
            if d > 0.05 || d < -0.05 { return false; }
            d = *t_ptr.add(b) as f64 - t0;
            if d > 0.05 || d < -0.05 { return false; }
            d = *t_ptr.add(b + 1) as f64 - t1;
            if d > 0.05 || d < -0.05 { return false; }
            d = *t_ptr.add(b + 2) as f64 - t2;
            if d > 0.05 || d < -0.05 { return false; }
            d = *t_ptr.add(b + 3) as f64 - t3;
            if d > 0.05 || d < -0.05 { return false; }
        }
        if word_in_mask(wq, no_conv_mask) {
            return true;
        }
        #[cfg(target_feature = "simd128")]
        if wq == 0 {
            let u = i - gw;
            let uv0 = v128_load_sl(t, u);
            let uv1 = v128_load_sl(t, u - 1);
            let uv2 = v128_load_sl(t, u + 1);
            let thr_c = f32x4_splat(0.49);
            if i32x4_all_true(v128_and(
                f32x4_le(f32x4_sub(tv, uv0), thr_c),
                v128_and(f32x4_le(f32x4_sub(tv, uv1), thr_c), f32x4_le(f32x4_sub(tv, uv2), thr_c)),
            )) {
                return true;
            }
        }
        for c in 0..4usize {
            let v = *m_ptr.add(i + c);
            let u = i + c - gw;
            let tv = *t_ptr.add(i + c) as f64;
            if v == 0 {
                if (*m_ptr.add(u) == 0 && tv > *t_ptr.add(u) as f64 + 0.5)
                    || (*m_ptr.add(u - 1) == 0 && tv > *t_ptr.add(u - 1) as f64 + 0.5)
                    || (*m_ptr.add(u + 1) == 0 && tv > *t_ptr.add(u + 1) as f64 + 0.5)
                {
                    return false;
                }
            } else if *liq.get_unchecked(v as usize) != 0 && *m_ptr.add(u) == v && tv > *t_ptr.add(u) as f64 + 1.0 {
                return false;
            }
        }
        true
    }
}
/* const-specialized open-sky convecting air word (MODE=1 mulberry32, MODE=2 LCG; mode 0 uses the ordered loop):
   rng_state passed in register (zero stack spill), register-held u_m1..u4 (cuts T[up] loads 12->2 and
   eliminates store-to-load forwarding stalls), register-held t0..t3 & b0..b3 from preloaded v128s,
   branchless rt conduction, SIMD f64x2 dn conduction */
#[inline(always)]
fn rng_lt_val<const MODE: u8>(rs: &mut u32, thresh: u32) -> bool {
    if MODE == 1 {
        mulberry32_next(rs) < thresh
    } else {
        *rs = rs.wrapping_mul(LCG_A).wrapping_add(LCG_C);
        *rs < thresh
    }
}
#[inline(always)]
unsafe fn conv_up_step<const MODE: u8, const ABS_OOB: bool>(
    t: &mut f64,
    ul: &mut f64,
    uc: &mut f64,
    ur: &mut f64,
    rs: &mut u32,
    t_ptr: *mut f32,
    up_c: usize,
    bh: u32,
    ou: &mut u32,
) {
    if !rng_lt_val::<MODE>(rs, 1288490189) {
        if *t > *uc + 0.5 && rng_lt_val::<MODE>(rs, 3006477108) {
            let sw = *t as f32;
            *t_ptr.add(up_c) = sw;
            *ou |= if ABS_OOB {
                ((sw.to_bits() & 0x7fff_ffff) > 0x4cbe_bc20) as u32
            } else {
                (sw.to_bits() > bh) as u32
            };
            let old = *uc;
            *uc = sw as f64;
            *t = old;
        }
    } else {
        let left = rng_lt_val::<MODE>(rs, 0x8000_0000);
        let tup = if left { *ul } else { *ur };
        if *t > tup + 0.5 && rng_lt_val::<MODE>(rs, 3006477108) {
            let sw = *t as f32;
            *t_ptr.add(if left { up_c - 1 } else { up_c + 1 }) = sw;
            *ou |= if ABS_OOB {
                ((sw.to_bits() & 0x7fff_ffff) > 0x4cbe_bc20) as u32
            } else {
                (sw.to_bits() > bh) as u32
            };
            if left {
                *ul = sw as f64;
            } else {
                *ur = sw as f64;
            }
            *t = tup;
        }
    }
}
#[inline(never)]
fn air_word_conv<const MODE: u8>(
    m_ptr: *const u8,
    t_ptr: *mut f32,
    t_len: usize,
    i0: usize,
    gw: usize,
    r4_air: bool,
    mut rs: u32,
    k00: f64,
    ic0: f64,
    use_kic: bool,
    k00ic: f64,
    #[cfg(target_feature = "simd128")] tv: v128,
    #[cfg(target_feature = "simd128")] bv: v128,
    #[cfg(target_feature = "simd128")] uv0: v128,
) -> u64 {
    unsafe {
        let kp_t = &KP;
        let ic_t = &IC;
        let bh = BAND_HI32;
        let up_abs = EMPTY_NO_PHASE;
        let air_abs = r4_air && up_abs;
        let up0 = i0 - gw;
        let dn0 = i0 + gw;
        let mut ou: u32 = 0;
        let mut oc: u32 = 0;
        let mut od: u32 = 0;
        #[cfg(target_feature = "simd128")]
        let (mut t0, mut t1, mut t2, mut t3) = (
            f32x4_extract_lane::<0>(tv) as f64,
            f32x4_extract_lane::<1>(tv) as f64,
            f32x4_extract_lane::<2>(tv) as f64,
            f32x4_extract_lane::<3>(tv) as f64,
        );
        #[cfg(not(target_feature = "simd128"))]
        let (mut t0, mut t1, mut t2, mut t3) = (
            *t_ptr.add(i0) as f64,
            *t_ptr.add(i0 + 1) as f64,
            *t_ptr.add(i0 + 2) as f64,
            *t_ptr.add(i0 + 3) as f64,
        );
        let mut t4 = *t_ptr.add(i0 + 4) as f64;
        let mut dn_swap_mask: u32 = 0;
        let b0: f64;
        let b1: f64;
        let b2: f64;
        let b3: f64;
        let mut ul = *t_ptr.add(up0 - 1) as f64;
        #[cfg(target_feature = "simd128")]
        let mut uc = f32x4_extract_lane::<0>(uv0) as f64;
        #[cfg(not(target_feature = "simd128"))]
        let mut uc = *t_ptr.add(up0) as f64;
        macro_rules! conv_cell {
            ($c:expr, $cur:ident, $nxt:ident, $b_dst:ident, $ur_expr:expr, $bot_expr:expr, $rt_is_air:expr, $write_nxt:expr) => {{
                let mut t = $cur;
                let mut ur: f64 = $ur_expr;
                if (t > uc + 0.5) | (t > ul + 0.5) | (t > ur + 0.5) {
                    if up_abs {
                        conv_up_step::<MODE, true>(&mut t, &mut ul, &mut uc, &mut ur, &mut rs, t_ptr, up0 + $c, bh, &mut ou);
                    } else {
                        conv_up_step::<MODE, false>(&mut t, &mut ul, &mut uc, &mut ur, &mut rs, t_ptr, up0 + $c, bh, &mut ou);
                    }
                }
                ul = uc;
                uc = ur;
                let mut bot: f64 = $bot_expr;
                if t < bot - 0.5 {
                    let do_swap = rng_lt_val::<MODE>(&mut rs, 3006477108);
                    let old_b = bot;
                    bot = if do_swap { t } else { old_b };
                    dn_swap_mask |= (do_swap as u32) << ($c as u32);
                    t = if do_swap { old_b } else { t };
                }
                $b_dst = bot;
                let mut nxt_dirty = false;
                if $rt_is_air {
                    if (t > $nxt + 0.5) | (t < $nxt - 0.5) {
                        let d = $nxt - t;
                        let df = if use_kic { k00ic * d } else { (k00 * d) * ic0 };
                        let do_swap = rng_lt_val::<MODE>(&mut rs, 1288490189);
                        let a = t + df;
                        let b = $nxt - df;
                        t = if do_swap { b } else { a };
                        $nxt = (if do_swap { a } else { b }) as f32 as f64;
                        nxt_dirty = true;
                    } else {
                        let d = $nxt - t;
                        if d.abs() > 0.05 {
                            let df = if use_kic { k00ic * d } else { (k00 * d) * ic0 };
                            t += df;
                            $nxt = ($nxt - df) as f32 as f64;
                            nxt_dirty = true;
                        }
                    }
                } else {
                    let d = $nxt - t;
                    if d.abs() > 0.05 {
                        let w = *m_ptr.add(i0 + 4) as usize;
                        let f = *kp_t.get_unchecked(w) as f64 * d;
                        t += f * ic0;
                        $nxt = ($nxt - f * (*ic_t.get_unchecked(w) as f64)) as f32 as f64;
                        nxt_dirty = true;
                    }
                }
                if $write_nxt && nxt_dirty {
                    let nt = $nxt as f32;
                    *t_ptr.add(i0 + 4) = nt;
                    if air_abs {
                        oc |= ((nt.to_bits() & 0x7fff_ffff) > 0x4cbe_bc20) as u32;
                    } else if oc == 0 && nt.to_bits() > bh {
                        let w = if r4_air { 0u8 } else { *m_ptr.add(i0 + 4) };
                        oc = check_oob(w, nt.to_bits(), bh, BQ_NEG_MASK, up_abs);
                    }
                }
                $cur = t;
            }};
        }
        #[cfg(target_feature = "simd128")]
        {
            conv_cell!(0, t0, t1, b0, f32x4_extract_lane::<1>(uv0) as f64, f32x4_extract_lane::<0>(bv) as f64, true, false);
            conv_cell!(1, t1, t2, b1, f32x4_extract_lane::<2>(uv0) as f64, f32x4_extract_lane::<1>(bv) as f64, true, false);
            conv_cell!(2, t2, t3, b2, f32x4_extract_lane::<3>(uv0) as f64, f32x4_extract_lane::<2>(bv) as f64, true, false);
            conv_cell!(3, t3, t4, b3, *t_ptr.add(up0 + 4) as f64, f32x4_extract_lane::<3>(bv) as f64, r4_air, true);
        }
        #[cfg(not(target_feature = "simd128"))]
        {
            conv_cell!(0, t0, t1, b0, *t_ptr.add(up0 + 1) as f64, *t_ptr.add(dn0) as f64, true, false);
            conv_cell!(1, t1, t2, b1, *t_ptr.add(up0 + 2) as f64, *t_ptr.add(dn0 + 1) as f64, true, false);
            conv_cell!(2, t2, t3, b2, *t_ptr.add(up0 + 3) as f64, *t_ptr.add(dn0 + 2) as f64, true, false);
            conv_cell!(3, t3, t4, b3, *t_ptr.add(up0 + 4) as f64, *t_ptr.add(dn0 + 3) as f64, r4_air, true);
        }
        let _ = (ul, uc);
        #[cfg(target_feature = "simd128")]
        {
            let t01 = f64x2_replace_lane::<1>(f64x2_splat(t0), t1);
            let t23 = f64x2_replace_lane::<1>(f64x2_splat(t2), t3);
            let b01 = f64x2_replace_lane::<1>(f64x2_splat(b0), b1);
            let b23 = f64x2_replace_lane::<1>(f64x2_splat(b2), b3);
            if up_abs {
                cond_vert_f64x2::<true>(
                    t01, t23, b01, b23, bv,
                    k00, ic0, use_kic, k00ic,
                    t_ptr, t_len, i0, dn0, f32x4_splat(1.0e9), dn_swap_mask, &mut oc, &mut od,
                );
            } else {
                cond_vert_f64x2::<false>(
                    t01, t23, b01, b23, bv,
                    k00, ic0, use_kic, k00ic,
                    t_ptr, t_len, i0, dn0, u32x4_splat(bh), dn_swap_mask, &mut oc, &mut od,
                );
            }
        }
        #[cfg(not(target_feature = "simd128"))]
        {
            let ts = [t0, t1, t2, t3];
            let bs = [b0, b1, b2, b3];
            for c in 0..4usize {
                let mut t = ts[c];
                let td = bs[c];
                let d = td - t;
                if d.abs() > 0.05 {
                    let df = (k00 * d) * ic0;
                    t += df;
                    let nb = (td - df) as f32;
                    *t_ptr.add(dn0 + c) = nb;
                    od |= (nb.to_bits() > bh) as u32;
                } else if (dn_swap_mask & (1u32 << c)) != 0 {
                    let nb = td as f32;
                    *t_ptr.add(dn0 + c) = nb;
                    od |= (nb.to_bits() > bh) as u32;
                }
                let st = t as f32;
                *t_ptr.add(i0 + c) = st;
                oc |= (st.to_bits() > bh) as u32;
            }
        }
        let flags = (ou & 1) | ((oc & 1) << 1) | ((od & 1) << 2);
        ((rs as u64) << 32) | (flags as u64)
    }
}
#[cfg(target_feature = "simd128")]
#[inline(never)]
unsafe fn air_word_noconv_sl(
    m_ptr: *const u8,
    t_ptr: *mut f32,
    t_len: usize,
    i0: usize,
    gw: usize,
    r4_air: bool,
    k00: f64,
    ic0: f64,
    use_kic: bool,
    k00ic: f64,
    bh: u32,
    tv: v128,
    bv: v128,
    dr: v128,
    oob_cur: &mut u32,
    oob_dn: &mut u32,
) {
    let kp_t = &KP;
    let ic_t = &IC;
    let dn0 = i0 + gw;
    let air_abs = EMPTY_NO_PHASE;
    let mut oc = *oob_cur;
    let mut od = *oob_dn;
    let b01 = f64x2_promote_low_f32x4(bv);
    let b23 = f64x2_promote_low_f32x4(i32x4_shuffle::<2, 3, 2, 3>(bv, bv));
    let (t01, t23) = if i32x4_all_true(f32x4_le(dr, f32x4_splat(QUIET_DIFF))) {
        (
            f64x2_promote_low_f32x4(tv),
            f64x2_promote_low_f32x4(i32x4_shuffle::<2, 3, 2, 3>(tv, tv)),
        )
    } else {
        let mut t0 = f32x4_extract_lane::<0>(tv) as f64;
        let mut t1 = f32x4_extract_lane::<1>(tv) as f64;
        let mut t2 = f32x4_extract_lane::<2>(tv) as f64;
        let mut t3 = f32x4_extract_lane::<3>(tv) as f64;
        let t4 = *t_ptr.add(i0 + 4) as f64;
        let d0 = t1 - t0;
        if d0.abs() > 0.05 {
            let df0 = if use_kic { k00ic * d0 } else { (k00 * d0) * ic0 };
            t0 += df0;
            t1 = (t1 - df0) as f32 as f64;
        }
        let d1 = t2 - t1;
        if d1.abs() > 0.05 {
            let df1 = if use_kic { k00ic * d1 } else { (k00 * d1) * ic0 };
            t1 += df1;
            t2 = (t2 - df1) as f32 as f64;
        }
        let d2 = t3 - t2;
        if d2.abs() > 0.05 {
            let df2 = if use_kic { k00ic * d2 } else { (k00 * d2) * ic0 };
            t2 += df2;
            t3 = (t3 - df2) as f32 as f64;
        }
        let d3 = t4 - t3;
        if d3.abs() > 0.05 {
            let (w4, k3, ic3) = if r4_air {
                (0u8, k00, ic0)
            } else {
                let w = *m_ptr.add(i0 + 4) as usize;
                (w as u8, *kp_t.get_unchecked(w) as f64, *ic_t.get_unchecked(w) as f64)
            };
            let f3 = k3 * d3;
            t3 += f3 * ic0;
            let nt4 = (t4 - f3 * ic3) as f32;
            *t_ptr.add(i0 + 4) = nt4;
            if oc == 0 && nt4.to_bits() > bh {
                oc = check_oob(w4, nt4.to_bits(), bh, BQ_NEG_MASK, air_abs);
            }
        }
        (
            f64x2_replace_lane::<1>(f64x2_splat(t0), t1),
            f64x2_replace_lane::<1>(f64x2_splat(t2), t3),
        )
    };
    if air_abs {
        cond_vert_f64x2::<true>(
            t01, t23, b01, b23, bv,
            k00, ic0, use_kic, k00ic,
            t_ptr, t_len, i0, dn0, f32x4_splat(1.0e9), 0, &mut oc, &mut od,
        );
    } else {
        cond_vert_f64x2::<false>(
            t01, t23, b01, b23, bv,
            k00, ic0, use_kic, k00ic,
            t_ptr, t_len, i0, dn0, u32x4_splat(bh), 0, &mut oc, &mut od,
        );
    }
    *oob_cur = oc;
    *oob_dn = od;
}
/* heat.ts heatAirWord: specialized for 4 known-EMPTY cells with SIMD f64x2 no-convection path
   and const-specialized MODE 1/2 convecting path */
#[inline(always)]
fn air_word_sl<const OPEN: bool>(
    m: &[u8],
    m32: &[u32],
    tt: &mut [f32],
    i0: usize,
    gw: usize,
    kp_t: &[f32; 16384],
    ic_t: &[f32; 256],
    k00: f64,
    ic0: f64,
    use_kic: bool,
    k00ic: f64,
    kic_ok: bool,
    bh: u32,
    rng: &mut LocalRng,
    #[cfg(target_feature = "simd128")] tv: v128,
    #[cfg(target_feature = "simd128")] bv: v128,
    #[cfg(target_feature = "simd128")] dr: v128,
    oob_up: &mut u32,
    oob_cur: &mut u32,
    oob_dn: &mut u32,
) {
    unsafe {
        let m_ptr = m.as_ptr();
        let t_ptr = tt.as_mut_ptr();
        let t_len = tt.len();
        chk_range(i0 - gw - 1, 6, t_len);
        chk_range(i0, 5, t_len);
        chk_range(i0 + gw, 4, t_len);
        chk_range(i0 - gw - 1, 6, m.len());
        chk_range(i0, 5, m.len());
        chk_range(i0 + gw, 4, m.len());
        let up0 = i0 - gw;
        let dn0 = i0 + gw;
        chk_range(up0 - 1, 8, m.len());
        let up_all_air = OPEN || ((m_ptr.add(up0 - 1) as *const u64).read_unaligned() & 0x0000_FFFF_FFFF_FFFF) == 0;
        let dn_all_air = OPEN || sl_g(m32, dn0 >> 2) == 0;
        let r4_air = OPEN || *m_ptr.add(i0 + 4) == 0;

        /* Open-sky fast paths (up_all_air && dn_all_air): covers ~98.6% of all non-idle air words */
        if up_all_air && dn_all_air {
            #[cfg(target_feature = "simd128")]
            let uv0 = v128_load_raw(t_ptr, up0, t_len);
            #[cfg(target_feature = "simd128")]
            if kic_ok {
                let eps = f32x4_splat(0.45);
                let dv = f32x4_sub(bv, tv);
                if i32x4_all_true(v128_and(f32x4_le(dv, eps), f32x4_le(dr, eps))) {
                    let uv1 = v128_load_raw(t_ptr, up0 - 1, t_len);
                    let uv2 = v128_load_raw(t_ptr, up0 + 1, t_len);
                    // Check the three neighbours separately. A NaN rejects the fast path.
                    let up_ok = v128_and(f32x4_le(f32x4_sub(tv, uv0), eps), v128_and(
                        f32x4_le(f32x4_sub(tv, uv1), eps), f32x4_le(f32x4_sub(tv, uv2), eps)));
                    if i32x4_all_true(up_ok) {
                        let quiet = f32x4_splat(QUIET_DIFF);
                        let air_abs = EMPTY_NO_PHASE;
                        if i32x4_all_true(v128_and(f32x4_le(dr, quiet), f32x4_le(f32x4_abs(dv), quiet))) {
                            *oob_cur |= if air_abs {
                                v128_any_true(u32x4_gt(f32x4_abs(tv), f32x4_splat(1.0e9))) as u32
                            } else {
                                v128_any_true(u32x4_gt(tv, u32x4_splat(bh))) as u32
                            };
                            return;
                        }
                        air_word_noconv_sl(m_ptr, t_ptr, t_len, i0, gw, r4_air, k00, ic0, use_kic, k00ic, bh, tv, bv, dr, oob_cur, oob_dn);
                        return;
                    }
                }
            }

            if rng.mode == 1 || rng.mode == 2 {
                let res = match rng.mode {
                    1 => air_word_conv::<1>(
                        m_ptr, t_ptr, t_len, i0, gw, r4_air, rng.state, k00, ic0, use_kic, k00ic,
                        #[cfg(target_feature = "simd128")] tv,
                        #[cfg(target_feature = "simd128")] bv,
                        #[cfg(target_feature = "simd128")] uv0,
                    ),
                    _ => air_word_conv::<2>(
                        m_ptr, t_ptr, t_len, i0, gw, r4_air, rng.state, k00, ic0, use_kic, k00ic,
                        #[cfg(target_feature = "simd128")] tv,
                        #[cfg(target_feature = "simd128")] bv,
                        #[cfg(target_feature = "simd128")] uv0,
                    ),
                };
                rng.state = (res >> 32) as u32;
                let flags = res as u32;
                *oob_up |= flags & 1;
                *oob_cur |= (flags >> 1) & 1;
                *oob_dn |= (flags >> 2) & 1;
                return;
            }
        }

        /* Boundary air_word (up or down not all air): out-of-line const-specialized for MODE 1/2 */
        if rng.mode == 1 || rng.mode == 2 {
            let res = if rng.mode == 1 {
                air_word_bnd_sl::<1>(
                    m_ptr, t_ptr, t_len, i0, gw, up_all_air, dn_all_air, r4_air, k00, ic0, use_kic, k00ic, bh, BQ_NEG_MASK, EMPTY_NO_PHASE, rng.state,
                    #[cfg(target_feature = "simd128")] tv,
                    #[cfg(target_feature = "simd128")] bv,
                )
            } else {
                air_word_bnd_sl::<2>(
                    m_ptr, t_ptr, t_len, i0, gw, up_all_air, dn_all_air, r4_air, k00, ic0, use_kic, k00ic, bh, BQ_NEG_MASK, EMPTY_NO_PHASE, rng.state,
                    #[cfg(target_feature = "simd128")] tv,
                    #[cfg(target_feature = "simd128")] bv,
                )
            };
            rng.state = (res >> 32) as u32;
            let flags = res as u32;
            *oob_up |= flags & 1;
            *oob_cur |= (flags >> 1) & 1;
            *oob_dn |= (flags >> 2) & 1;
            return;
        }
        let bq_neg_mask = BQ_NEG_MASK;
        let empty_no_phase = EMPTY_NO_PHASE;
        let mut ou = *oob_up;
        let mut oc = *oob_cur;
        let mut od = *oob_dn;
        for c in 0..4usize {
            let i = i0 + c;
            let mut t = *t_ptr.add(i) as f64;
            let mut up = i - gw;
            if (*m_ptr.add(up) == 0 && t > *t_ptr.add(up) as f64 + 0.5)
                || (*m_ptr.add(up - 1) == 0 && t > *t_ptr.add(up - 1) as f64 + 0.5)
                || (*m_ptr.add(up + 1) == 0 && t > *t_ptr.add(up + 1) as f64 + 0.5)
            {
                if rng.lt_03() {
                    up = if rng.lt_05() { up - 1 } else { up + 1 };
                }
                if *m_ptr.add(up) == 0 && t > *t_ptr.add(up) as f64 + 0.5 && rng.lt_07() {
                    let d = *t_ptr.add(up) as f64;
                    let sw = t as f32;
                    *t_ptr.add(up) = sw;
                    if ou == 0 && sw.to_bits() > bh {
                        ou = if empty_no_phase { ((sw.to_bits() & 0x7fff_ffff) > 0x4cbe_bc20) as u32 } else { 1 };
                    }
                    t = d;
                }
            }
            let dn = i + gw;
            if *m_ptr.add(dn) == 0 && t < *t_ptr.add(dn) as f64 - 0.5 && rng.lt_07() {
                let d = *t_ptr.add(dn) as f64;
                let sw = t as f32;
                *t_ptr.add(dn) = sw;
                if od == 0 && sw.to_bits() > bh {
                    od = if empty_no_phase { ((sw.to_bits() & 0x7fff_ffff) > 0x4cbe_bc20) as u32 } else { 1 };
                }
                t = d;
            }
            let rt = i + 1;
            if *m_ptr.add(rt) == 0 && (t > *t_ptr.add(rt) as f64 + 0.5 || t < *t_ptr.add(rt) as f64 - 0.5) && rng.lt_03() {
                let d = *t_ptr.add(rt) as f64;
                let sw = t as f32;
                *t_ptr.add(rt) = sw;
                if oc == 0 && sw.to_bits() > bh {
                    oc = if empty_no_phase { ((sw.to_bits() & 0x7fff_ffff) > 0x4cbe_bc20) as u32 } else { 1 };
                }
                t = d;
            }
            let mut d = *t_ptr.add(rt) as f64 - t;
            if d.abs() > 0.05 {
                let w = *m_ptr.add(rt) as usize;
                let f = *kp_t.get_unchecked(w) as f64 * d;
                t += f * ic0;
                let nt = (*t_ptr.add(rt) as f64 - f * (*ic_t.get_unchecked(w) as f64)) as f32;
                *t_ptr.add(rt) = nt;
                if oc == 0 && nt.to_bits() > bh {
                    oc = is_oob_cold(w as u8, nt.to_bits(), bh, bq_neg_mask, empty_no_phase);
                }
            }
            d = *t_ptr.add(dn) as f64 - t;
            if d.abs() > 0.05 {
                let w = *m_ptr.add(dn) as usize;
                let f = *kp_t.get_unchecked(w) as f64 * d;
                t += f * ic0;
                let nt = (*t_ptr.add(dn) as f64 - f * (*ic_t.get_unchecked(w) as f64)) as f32;
                *t_ptr.add(dn) = nt;
                if od == 0 && nt.to_bits() > bh {
                    od = is_oob_cold(w as u8, nt.to_bits(), bh, bq_neg_mask, empty_no_phase);
                }
            }
            let st = t as f32;
            *t_ptr.add(i) = st;
            if oc == 0 && st.to_bits() > bh {
                oc = if empty_no_phase { ((st.to_bits() & 0x7fff_ffff) > 0x4cbe_bc20) as u32 } else { 1 };
            }
        }
        *oob_up = ou;
        *oob_cur = oc;
        *oob_dn = od;
    }
}
#[inline(never)]
unsafe fn air_word_bnd_sl<const MODE: u8>(
    m_ptr: *const u8,
    t_ptr: *mut f32,
    t_len: usize,
    i0: usize,
    gw: usize,
    up_all_air: bool,
    dn_all_air: bool,
    r4_air: bool,
    k00: f64,
    ic0: f64,
    use_kic: bool,
    k00ic: f64,
    bh: u32,
    bq_neg_mask: u128,
    empty_no_phase: bool,
    mut rs: u32,
    #[cfg(target_feature = "simd128")] tv: v128,
    #[cfg(target_feature = "simd128")] bv: v128,
) -> u64 {
    let _ = t_len;
    let kp_t = &KP;
    let ic_t = &IC;
    let mut ou: u32 = 0;
    let mut oc: u32 = 0;
    let mut od: u32 = 0;
    #[cfg(target_feature = "simd128")]
    let (mut t0, mut t1, mut t2, mut t3) = (
        f32x4_extract_lane::<0>(tv) as f64,
        f32x4_extract_lane::<1>(tv) as f64,
        f32x4_extract_lane::<2>(tv) as f64,
        f32x4_extract_lane::<3>(tv) as f64,
    );
    #[cfg(not(target_feature = "simd128"))]
    let (mut t0, mut t1, mut t2, mut t3) = (
        *t_ptr.add(i0) as f64,
        *t_ptr.add(i0 + 1) as f64,
        *t_ptr.add(i0 + 2) as f64,
        *t_ptr.add(i0 + 3) as f64,
    );
    let mut t4 = *t_ptr.add(i0 + 4) as f64;
    let up0 = i0 - gw;
    let dn0 = i0 + gw;
    let mut ul = if up_all_air { *t_ptr.add(up0 - 1) as f64 } else { 0.0 };
    let mut uc = if up_all_air { *t_ptr.add(up0) as f64 } else { 0.0 };
    macro_rules! bnd_cell {
        ($c:expr, $cur:ident, $nxt:ident, $bot_expr:expr, $rt_is_air:expr, $is_last:expr) => {{
            let mut t = $cur;
            let mut nxt_dirty = false;
            let mut up = up0 + $c;
            if up_all_air {
                let mut ur = *t_ptr.add(up + 1) as f64;
                if (t > uc + 0.5) | (t > ul + 0.5) | (t > ur + 0.5) {
                    if empty_no_phase {
                        conv_up_step::<MODE, true>(&mut t, &mut ul, &mut uc, &mut ur, &mut rs, t_ptr, up, bh, &mut ou);
                    } else {
                        conv_up_step::<MODE, false>(&mut t, &mut ul, &mut uc, &mut ur, &mut rs, t_ptr, up, bh, &mut ou);
                    }
                }
                ul = uc;
                uc = ur;
            } else if (*m_ptr.add(up) == 0 && t > *t_ptr.add(up) as f64 + 0.5)
                || (*m_ptr.add(up - 1) == 0 && t > *t_ptr.add(up - 1) as f64 + 0.5)
                || (*m_ptr.add(up + 1) == 0 && t > *t_ptr.add(up + 1) as f64 + 0.5)
            {
                if rng_lt_val::<MODE>(&mut rs, 1288490189) {
                    up = if rng_lt_val::<MODE>(&mut rs, 0x8000_0000) { up - 1 } else { up + 1 };
                }
                if *m_ptr.add(up) == 0 {
                    let tup = *t_ptr.add(up) as f64;
                    if t > tup + 0.5 && rng_lt_val::<MODE>(&mut rs, 3006477108) {
                        let sw = t as f32;
                        *t_ptr.add(up) = sw;
                        ou |= if empty_no_phase { ((sw.to_bits() & 0x7fff_ffff) > 0x4cbe_bc20) as u32 } else { (sw.to_bits() > bh) as u32 };
                        t = tup;
                    }
                }
            }
            let dn = dn0 + $c;
            let dn_w = if dn_all_air { 0usize } else { *m_ptr.add(dn) as usize };
            let mut td: f64 = $bot_expr;
            let mut dn_dirty = false;
            if dn_w == 0 && t < td - 0.5 {
                let do_swap = rng_lt_val::<MODE>(&mut rs, 3006477108);
                let old_d = td;
                td = if do_swap { (t as f32) as f64 } else { old_d };
                dn_dirty = do_swap;
                t = if do_swap { old_d } else { t };
            }
            if $rt_is_air && ((t > $nxt + 0.5) | (t < $nxt - 0.5)) {
                let do_swap = rng_lt_val::<MODE>(&mut rs, 1288490189);
                let old_n = $nxt;
                $nxt = if do_swap { (t as f32) as f64 } else { old_n };
                nxt_dirty = do_swap;
                t = if do_swap { old_n } else { t };
            }
            let mut d = $nxt - t;
            if $rt_is_air {
                let cond = d.abs() > 0.05;
                let df = if use_kic { k00ic * d } else { (k00 * d) * ic0 };
                t = if cond { t + df } else { t };
                $nxt = if cond { ($nxt - df) as f32 as f64 } else { $nxt };
                nxt_dirty |= cond;
            } else if d.abs() > 0.05 {
                let w = *m_ptr.add(i0 + 4) as usize;
                let f = *kp_t.get_unchecked(w) as f64 * d;
                t += f * ic0;
                $nxt = ($nxt - f * (*ic_t.get_unchecked(w) as f64)) as f32 as f64;
                nxt_dirty = true;
            }
            if $is_last && nxt_dirty {
                let nt = $nxt as f32;
                *t_ptr.add(i0 + 4) = nt;
                if oc == 0 && nt.to_bits() > bh {
                    let w = if r4_air { 0u8 } else { *m_ptr.add(i0 + 4) };
                    oc = check_oob(w, nt.to_bits(), bh, bq_neg_mask, empty_no_phase);
                }
            }
            d = td - t;
            if d.abs() > 0.05 {
                if dn_w == 0 {
                    let df = if use_kic { k00ic * d } else { (k00 * d) * ic0 };
                    t += df;
                    td = (td - df) as f32 as f64;
                } else {
                    let f = *kp_t.get_unchecked(dn_w) as f64 * d;
                    t += f * ic0;
                    td = (td - f * (*ic_t.get_unchecked(dn_w) as f64)) as f32 as f64;
                }
                dn_dirty = true;
            }
            if dn_dirty {
                let nb = td as f32;
                *t_ptr.add(dn) = nb;
                if od == 0 && nb.to_bits() > bh {
                    od = check_oob(dn_w as u8, nb.to_bits(), bh, bq_neg_mask, empty_no_phase);
                }
            }
            $cur = t;
        }};
    }
    #[cfg(target_feature = "simd128")]
    {
        bnd_cell!(0, t0, t1, f32x4_extract_lane::<0>(bv) as f64, true, false);
        bnd_cell!(1, t1, t2, f32x4_extract_lane::<1>(bv) as f64, true, false);
        bnd_cell!(2, t2, t3, f32x4_extract_lane::<2>(bv) as f64, true, false);
        bnd_cell!(3, t3, t4, f32x4_extract_lane::<3>(bv) as f64, r4_air, true);
        let out_v = i32x4_shuffle::<0, 1, 4, 5>(
            f32x4_demote_f64x2_zero(f64x2_replace_lane::<1>(f64x2_splat(t0), t1)),
            f32x4_demote_f64x2_zero(f64x2_replace_lane::<1>(f64x2_splat(t2), t3)),
        );
        v128_store(t_ptr.add(i0) as *mut v128, out_v);
        if oc == 0 {
            oc = if empty_no_phase {
                v128_any_true(u32x4_gt(f32x4_abs(out_v), f32x4_splat(1.0e9))) as u32
            } else {
                v128_any_true(u32x4_gt(out_v, u32x4_splat(bh))) as u32
            };
        }
    }
    #[cfg(not(target_feature = "simd128"))]
    {
        bnd_cell!(0, t0, t1, *t_ptr.add(dn0) as f64, true, false);
        bnd_cell!(1, t1, t2, *t_ptr.add(dn0 + 1) as f64, true, false);
        bnd_cell!(2, t2, t3, *t_ptr.add(dn0 + 2) as f64, true, false);
        bnd_cell!(3, t3, t4, *t_ptr.add(dn0 + 3) as f64, r4_air, true);
        let st0 = t0 as f32; *t_ptr.add(i0) = st0;
        let st1 = t1 as f32; *t_ptr.add(i0 + 1) = st1;
        let st2 = t2 as f32; *t_ptr.add(i0 + 2) = st2;
        let st3 = t3 as f32; *t_ptr.add(i0 + 3) = st3;
        for st in [st0, st1, st2, st3] {
            oc |= if empty_no_phase { ((st.to_bits() & 0x7fff_ffff) > 0x4cbe_bc20) as u32 } else { (st.to_bits() > bh) as u32 };
        }
    }
    let _ = (ul, uc);
    let flags = (ou & 1) | ((oc & 1) << 1) | ((od & 1) << 2);
    ((rs as u64) << 32) | (flags as u64)
}
/* 4-cell interior solid word fast path: no EMPTY, no SRC, no LIQ, no METAL, no boundary checks;
   SIMD f64x2 vertical conduction when uniform material matches row below */
#[inline(never)]
fn solid_word_sl(
    m: &[u8],
    m32: &[u32],
    tt: &mut [f32],
    i0: usize,
    gw: usize,
    wq: u32,
    kp_t: &[f32; 16384],
    ic_t: &[f32; 256],
    bh: u32,
    #[cfg(target_feature = "simd128")] tv: v128,
    #[cfg(target_feature = "simd128")] bv: v128,
    #[cfg(target_feature = "simd128")] dr: v128,
    oob_cur: &mut u32,
    oob_dn: &mut u32,
) {
    unsafe {
        let m_ptr = m.as_ptr();
        let t_ptr = tt.as_mut_ptr();
        let t_len = tt.len();
        chk_range(i0 - gw - 1, 6, t_len);
        chk_range(i0, 5, t_len);
        chk_range(i0 + gw, 4, t_len);
        chk_range(i0, 5, m.len());
        chk_range(i0 + gw, 4, m.len());
        let dn0 = i0 + gw;
        let bq_neg_mask = BQ_NEG_MASK;
        let empty_no_phase = EMPTY_NO_PHASE;
        let mut oc = *oob_cur;
        let mut od = *oob_dn;
        let v0 = (wq & 0xFF) as usize;
        if wq == (v0 as u32).wrapping_mul(0x0101_0101) {
            let icv = *ic_t.get_unchecked(v0) as f64;
            let k_row = v0 << MAT_SHIFT;
            let k_same = *kp_t.get_unchecked((k_row | v0) & 16383) as f64;
            let v0_neg_ok = mat_has_flag(v0 as u8, FL_BQ_NEG);
            #[cfg(target_feature = "simd128")]
            if sl_g(m32, dn0 >> 2) == wq {
                let use_kic = is_pow2_f64(icv) && k_same.abs() > 1e-100 && k_same.abs() < 1e100;
                let kic = k_same * icv;
                let b01 = f64x2_promote_low_f32x4(bv);
                let b23 = f64x2_promote_low_f32x4(i32x4_shuffle::<2, 3, 2, 3>(bv, bv));
                let (t01, t23) = if i32x4_all_true(f32x4_le(dr, f32x4_splat(QUIET_DIFF))) {
                    (
                        f64x2_promote_low_f32x4(tv),
                        f64x2_promote_low_f32x4(i32x4_shuffle::<2, 3, 2, 3>(tv, tv)),
                    )
                } else {
                    let mut t0 = f32x4_extract_lane::<0>(tv) as f64;
                    let mut t1 = f32x4_extract_lane::<1>(tv) as f64;
                    let mut t2 = f32x4_extract_lane::<2>(tv) as f64;
                    let mut t3 = f32x4_extract_lane::<3>(tv) as f64;
                    let t4 = *t_ptr.add(i0 + 4) as f64;
                    let d0 = t1 - t0;
                    if d0.abs() > 0.05 {
                        let df0 = if use_kic { kic * d0 } else { (k_same * d0) * icv };
                        t0 += df0;
                        t1 = (t1 - df0) as f32 as f64;
                    }
                    let d1 = t2 - t1;
                    if d1.abs() > 0.05 {
                        let df1 = if use_kic { kic * d1 } else { (k_same * d1) * icv };
                        t1 += df1;
                        t2 = (t2 - df1) as f32 as f64;
                    }
                    let d2 = t3 - t2;
                    if d2.abs() > 0.05 {
                        let df2 = if use_kic { kic * d2 } else { (k_same * d2) * icv };
                        t2 += df2;
                        t3 = (t3 - df2) as f32 as f64;
                    }
                    let d3 = t4 - t3;
                    if d3.abs() > 0.05 {
                        let w = *m_ptr.add(i0 + 4) as usize;
                        let f = *kp_t.get_unchecked((k_row | w) & 16383) as f64 * d3;
                        t3 += f * icv;
                        let nt = (t4 - f * (*ic_t.get_unchecked(w) as f64)) as f32;
                        *t_ptr.add(i0 + 4) = nt;
                        oc |= (nt.to_bits() > bh && !(mat_has_flag(w as u8, FL_BQ_NEG) && (nt.to_bits() & 0x7fff_ffff) <= bh)) as u32;
                    }
                    (
                        f64x2_replace_lane::<1>(f64x2_splat(t0), t1),
                        f64x2_replace_lane::<1>(f64x2_splat(t2), t3),
                    )
                };
                if v0_neg_ok {
                    cond_vert_f64x2::<true>(
                        t01, t23, b01, b23, bv,
                        k_same, icv, use_kic, kic,
                        t_ptr, tt.len(), i0, dn0, u32x4_splat(bh), 0, &mut oc, &mut od,
                    );
                } else {
                    cond_vert_f64x2::<false>(
                        t01, t23, b01, b23, bv,
                        k_same, icv, use_kic, kic,
                        t_ptr, tt.len(), i0, dn0, u32x4_splat(bh), 0, &mut oc, &mut od,
                    );
                }
                *oob_cur = oc;
                *oob_dn = od;
                return;
            }
            let t0 = *t_ptr.add(i0) as f64;
            let mut t1 = *t_ptr.add(i0 + 1) as f64;
            let mut t2 = *t_ptr.add(i0 + 2) as f64;
            let mut t3 = *t_ptr.add(i0 + 3) as f64;
            let t4 = *t_ptr.add(i0 + 4) as f64;
            macro_rules! same_cell_inner {
                ($c:expr, $cur:ident, $nxt:ident) => {{
                    let mut t = $cur;
                    let mut d = $nxt - t;
                    if d.abs() > 0.05 {
                        let f = k_same * d;
                        t += f * icv;
                        $nxt = ($nxt - f * icv) as f32 as f64;
                    }
                    let dn = dn0 + $c;
                    let td = *t_ptr.add(dn) as f64;
                    d = td - t;
                    if d.abs() > 0.05 {
                        let w = *m_ptr.add(dn) as usize;
                        let (k, icw) = if w == v0 {
                            (k_same, icv)
                        } else {
                            (*kp_t.get_unchecked((k_row | w) & 16383) as f64, *ic_t.get_unchecked(w) as f64)
                        };
                        let f = k * d;
                        t += f * icv;
                        let nb = (td - f * icw) as f32;
                        *t_ptr.add(dn) = nb;
                        if od == 0 && nb.to_bits() > bh {
                            od = is_oob_cold(w as u8, nb.to_bits(), bh, bq_neg_mask, empty_no_phase);
                        }
                    }
                    let st = t as f32;
                    *t_ptr.add(i0 + $c) = st;
                    if oc == 0 && st.to_bits() > bh {
                        oc = is_oob_cold(v0 as u8, st.to_bits(), bh, bq_neg_mask, empty_no_phase);
                    }
                }};
            }
            same_cell_inner!(0, t0, t1);
            same_cell_inner!(1, t1, t2);
            same_cell_inner!(2, t2, t3);
            {
                let mut t = t3;
                let mut d = t4 - t;
                if d.abs() > 0.05 {
                    let w = *m_ptr.add(i0 + 4) as usize;
                    let f = *kp_t.get_unchecked((k_row | w) & 16383) as f64 * d;
                    t += f * icv;
                    let nt = (t4 - f * (*ic_t.get_unchecked(w) as f64)) as f32;
                    *t_ptr.add(i0 + 4) = nt;
                    if oc == 0 && nt.to_bits() > bh {
                        oc = is_oob_cold(w as u8, nt.to_bits(), bh, bq_neg_mask, empty_no_phase);
                    }
                }
                let dn = dn0 + 3;
                let td = *t_ptr.add(dn) as f64;
                d = td - t;
                if d.abs() > 0.05 {
                    let w = *m_ptr.add(dn) as usize;
                    let (k, icw) = if w == v0 {
                        (k_same, icv)
                    } else {
                        (*kp_t.get_unchecked((k_row | w) & 16383) as f64, *ic_t.get_unchecked(w) as f64)
                    };
                    let f = k * d;
                    t += f * icv;
                    let nb = (td - f * icw) as f32;
                    *t_ptr.add(dn) = nb;
                    if od == 0 && nb.to_bits() > bh {
                        od = is_oob_cold(w as u8, nb.to_bits(), bh, bq_neg_mask, empty_no_phase);
                    }
                }
                let st = t as f32;
                *t_ptr.add(i0 + 3) = st;
                if oc == 0 && st.to_bits() > bh {
                    oc = is_oob_cold(v0 as u8, st.to_bits(), bh, bq_neg_mask, empty_no_phase);
                }
            }
        } else {
            let t0 = *t_ptr.add(i0) as f64;
            let mut t1 = *t_ptr.add(i0 + 1) as f64;
            let mut t2 = *t_ptr.add(i0 + 2) as f64;
            let mut t3 = *t_ptr.add(i0 + 3) as f64;
            let t4 = *t_ptr.add(i0 + 4) as f64;
            let v1 = ((wq >> 8) & 0xFF) as usize;
            let v2 = ((wq >> 16) & 0xFF) as usize;
            let v3 = ((wq >> 24) & 0xFF) as usize;
            let v4 = *m_ptr.add(i0 + 4) as usize;
            macro_rules! mix_cell_inner {
                ($c:expr, $v:expr, $vn:expr, $cur:ident, $nxt:ident) => {{
                    let mut t = $cur;
                    let icv = *ic_t.get_unchecked($v) as f64;
                    let k_row = $v << MAT_SHIFT;
                    let mut d = $nxt - t;
                    if d.abs() > 0.05 {
                        let f = *kp_t.get_unchecked((k_row | $vn) & 16383) as f64 * d;
                        t += f * icv;
                        $nxt = ($nxt - f * (*ic_t.get_unchecked($vn) as f64)) as f32 as f64;
                    }
                    let dn = dn0 + $c;
                    let td = *t_ptr.add(dn) as f64;
                    d = td - t;
                    if d.abs() > 0.05 {
                        let w = *m_ptr.add(dn) as usize;
                        let f = *kp_t.get_unchecked((k_row | w) & 16383) as f64 * d;
                        t += f * icv;
                        let nb = (td - f * (*ic_t.get_unchecked(w) as f64)) as f32;
                        *t_ptr.add(dn) = nb;
                        if od == 0 && nb.to_bits() > bh {
                            od = is_oob_cold(w as u8, nb.to_bits(), bh, bq_neg_mask, empty_no_phase);
                        }
                    }
                    let st = t as f32;
                    *t_ptr.add(i0 + $c) = st;
                    if oc == 0 && st.to_bits() > bh {
                        oc = is_oob_cold($v as u8, st.to_bits(), bh, bq_neg_mask, empty_no_phase);
                    }
                }};
            }
            mix_cell_inner!(0, v0, v1, t0, t1);
            mix_cell_inner!(1, v1, v2, t1, t2);
            mix_cell_inner!(2, v2, v3, t2, t3);
            {
                let mut t = t3;
                let icv = *ic_t.get_unchecked(v3) as f64;
                let k_row = v3 << MAT_SHIFT;
                let mut d = t4 - t;
                if d.abs() > 0.05 {
                    let f = *kp_t.get_unchecked((k_row | v4) & 16383) as f64 * d;
                    t += f * icv;
                    let nt = (t4 - f * (*ic_t.get_unchecked(v4) as f64)) as f32;
                    *t_ptr.add(i0 + 4) = nt;
                    if oc == 0 && nt.to_bits() > bh {
                        oc = is_oob_cold(v4 as u8, nt.to_bits(), bh, bq_neg_mask, empty_no_phase);
                    }
                }
                let dn = dn0 + 3;
                let td = *t_ptr.add(dn) as f64;
                d = td - t;
                if d.abs() > 0.05 {
                    let w = *m_ptr.add(dn) as usize;
                    let f = *kp_t.get_unchecked((k_row | w) & 16383) as f64 * d;
                    t += f * icv;
                    let nb = (td - f * (*ic_t.get_unchecked(w) as f64)) as f32;
                    *t_ptr.add(dn) = nb;
                    if od == 0 && nb.to_bits() > bh {
                        od = is_oob_cold(w as u8, nb.to_bits(), bh, bq_neg_mask, empty_no_phase);
                    }
                }
                let st = t as f32;
                *t_ptr.add(i0 + 3) = st;
                if oc == 0 && st.to_bits() > bh {
                    oc = is_oob_cold(v3 as u8, st.to_bits(), bh, bq_neg_mask, empty_no_phase);
                }
            }
        }
        *oob_cur = oc;
        *oob_dn = od;
    }
}
/* Out-of-line 16-cell open-sky handler (standard air: empty_no_phase && use_kic && kic_ok, MODE 1/2):
   streams 1 word at a time (zero v128 stack spills), passes carry and up-edge values in registers
   across the 4 words, lean 3-register up window, skips quiet/no-conv words inline. */
#[cfg(target_feature = "simd128")]
#[inline(never)]
unsafe fn open_block16_conv<const MODE: u8>(
    t_ptr: *mut f32,
    t_len: usize,
    i: usize,
    gw: usize,
    k00ic: f64,
    mut rs: u32,
) -> u64 {
    chk_range(i - gw - 1, 18, t_len);
    chk_range(i, 17, t_len);
    chk_range(i + gw, 16, t_len);
    let up = i - gw;
    let dn = i + gw;
    let mut u_m1_cur = *t_ptr.add(up - 1) as f64;
    let eps = f32x4_splat(0.45);
    let quiet = f32x4_splat(QUIET_DIFF);
    let oob_v = f32x4_splat(1.0e9);
    let mut ou: u32 = 0;
    let mut oc: u32 = 0;
    let mut od: u32 = 0;
    let mut carry = 0.0f64;
    let mut carry_dirty = false;
    let mut u0_override = 0.0f64;
    let mut u0_dirty = false;
    let mut v_cur = v128_load_raw(t_ptr, i, t_len);
    let mut u_cur = v128_load_raw(t_ptr, up, t_len);
    for w in 0..4usize {
        let off = w << 2;
        let j = i + off;
        let dnj = dn + off;
        let upj = up + off;
        let (v_next, t4_f32, u_next, u4_f32) = if w < 3 {
            let vn = v128_load_raw(t_ptr, j + 4, t_len);
            let un = v128_load_raw(t_ptr, upj + 4, t_len);
            (vn, f32x4_extract_lane::<0>(vn), un, f32x4_extract_lane::<0>(un))
        } else {
            (v_cur, *t_ptr.add(i + 16), u_cur, *t_ptr.add(up + 16))
        };
        let vv = if carry_dirty { f32x4_replace_lane::<0>(v_cur, carry as f32) } else { v_cur };
        let rv = i32x4_shuffle::<1, 2, 3, 4>(vv, f32x4_splat(t4_f32));
        let drv = f32x4_abs(f32x4_sub(rv, vv));
        let bv = v128_load_raw(t_ptr, dnj, t_len);
        let uv = if u0_dirty { f32x4_replace_lane::<0>(u_cur, u0_override as f32) } else { u_cur };
        v_cur = v_next;
        u_cur = u_next;
        let dv = f32x4_sub(bv, vv);
        if i32x4_all_true(v128_and(f32x4_le(dv, eps), f32x4_le(drv, eps))) {
            let ul_v = i32x4_shuffle::<0, 4, 5, 6>(f32x4_splat(u_m1_cur as f32), uv);
            let ur_v = i32x4_shuffle::<1, 2, 3, 4>(uv, f32x4_splat(u4_f32));
            let up_ok = v128_and(
                f32x4_le(f32x4_sub(vv, uv), eps),
                v128_and(f32x4_le(f32x4_sub(vv, ul_v), eps), f32x4_le(f32x4_sub(vv, ur_v), eps)),
            );
            if i32x4_all_true(up_ok) {
                let h_quiet = i32x4_all_true(f32x4_le(drv, quiet));
                if h_quiet {
                    if i32x4_all_true(f32x4_le(f32x4_abs(dv), quiet)) {
                        if carry_dirty {
                            *t_ptr.add(j) = carry as f32;
                        }
                        oc |= v128_any_true(u32x4_gt(f32x4_abs(vv), oob_v)) as u32;
                    } else {
                        let t01 = f64x2_promote_low_f32x4(vv);
                        let t23 = f64x2_promote_low_f32x4(i32x4_shuffle::<2, 3, 2, 3>(vv, vv));
                        let b01 = f64x2_promote_low_f32x4(bv);
                        let b23 = f64x2_promote_low_f32x4(i32x4_shuffle::<2, 3, 2, 3>(bv, bv));
                        cond_vert_f64x2::<true>(t01, t23, b01, b23, bv, 0.0, 0.0, true, k00ic, t_ptr, t_len, j, dnj, oob_v, 0, &mut oc, &mut od);
                    }
                    carry_dirty = false;
                } else {
                    let mut t0 = if carry_dirty { carry } else { f32x4_extract_lane::<0>(vv) as f64 };
                    let mut t1 = f32x4_extract_lane::<1>(vv) as f64;
                    let mut t2 = f32x4_extract_lane::<2>(vv) as f64;
                    let mut t3 = f32x4_extract_lane::<3>(vv) as f64;
                    let mut t4 = t4_f32 as f64;
                    let d0 = t1 - t0;
                    if d0.abs() > 0.05 {
                        let df0 = k00ic * d0;
                        t0 += df0;
                        t1 = (t1 - df0) as f32 as f64;
                    }
                    let d1 = t2 - t1;
                    if d1.abs() > 0.05 {
                        let df1 = k00ic * d1;
                        t1 += df1;
                        t2 = (t2 - df1) as f32 as f64;
                    }
                    let d2 = t3 - t2;
                    if d2.abs() > 0.05 {
                        let df2 = k00ic * d2;
                        t2 += df2;
                        t3 = (t3 - df2) as f32 as f64;
                    }
                    let d3 = t4 - t3;
                    let c3 = d3.abs() > 0.05;
                    if c3 {
                        let df3 = k00ic * d3;
                        t3 += df3;
                        t4 = (t4 - df3) as f32 as f64;
                    }
                    if w == 3 {
                        if c3 {
                            let nt4 = t4 as f32;
                            *t_ptr.add(i + 16) = nt4;
                            oc |= ((nt4.to_bits() & 0x7fff_ffff) > 0x4cbe_bc20) as u32;
                        }
                    } else {
                        carry = t4;
                        carry_dirty = c3;
                    }
                    let t01 = f64x2_replace_lane::<1>(f64x2_splat(t0), t1);
                    let t23 = f64x2_replace_lane::<1>(f64x2_splat(t2), t3);
                    let b01 = f64x2_promote_low_f32x4(bv);
                    let b23 = f64x2_promote_low_f32x4(i32x4_shuffle::<2, 3, 2, 3>(bv, bv));
                    cond_vert_f64x2::<true>(t01, t23, b01, b23, bv, 0.0, 0.0, true, k00ic, t_ptr, t_len, j, dnj, oob_v, 0, &mut oc, &mut od);
                }
                u_m1_cur = f32x4_extract_lane::<3>(uv) as f64;
                u0_dirty = false;
                continue;
            }
        }
        /* Convecting open-sky word: lean 3-register up window (ul, uc, ur), 0 stack spills */
        let mut t0 = if carry_dirty { carry } else { f32x4_extract_lane::<0>(vv) as f64 };
        let mut t1 = f32x4_extract_lane::<1>(vv) as f64;
        let mut t2 = f32x4_extract_lane::<2>(vv) as f64;
        let mut t3 = f32x4_extract_lane::<3>(vv) as f64;
        let mut t4 = t4_f32 as f64;
        let mut dn_swap_mask: u32 = 0;
        let b0: f64;
        let b1: f64;
        let b2: f64;
        let b3: f64;
        let mut t4_dirty = false;
        let mut u4_dirty = false;
        let mut ul = u_m1_cur;
        let mut uc = f32x4_extract_lane::<0>(uv) as f64;
        macro_rules! open_conv_cell {
            ($c:expr, $cur:ident, $nxt:ident, $b_dst:ident, $ur_expr:expr, $bot_expr:expr, $is_last:expr) => {{
                let mut t = $cur;
                let mut ur: f64 = $ur_expr;
                if (t > uc + 0.5) | (t > ul + 0.5) | (t > ur + 0.5) {
                    let old_ur = ur;
                    conv_up_step::<MODE, true>(&mut t, &mut ul, &mut uc, &mut ur, &mut rs, t_ptr, upj + $c, 0, &mut ou);
                    if $is_last && ur.to_bits() != old_ur.to_bits() {
                        u4_dirty = true;
                    }
                }
                ul = uc;
                uc = ur;
                let mut bot: f64 = $bot_expr;
                if t < bot - 0.5 {
                    let do_swap = rng_lt_val::<MODE>(&mut rs, 3006477108);
                    let old_b = bot;
                    bot = if do_swap { t } else { old_b };
                    dn_swap_mask |= (do_swap as u32) << ($c as u32);
                    t = if do_swap { old_b } else { t };
                }
                $b_dst = bot;
                let mut nxt_dirty = false;
                if (t > $nxt + 0.5) | (t < $nxt - 0.5) {
                    let d = $nxt - t;
                    let df = k00ic * d;
                    let do_swap = rng_lt_val::<MODE>(&mut rs, 1288490189);
                    let a = t + df;
                    let b = $nxt - df;
                    t = if do_swap { b } else { a };
                    $nxt = (if do_swap { a } else { b }) as f32 as f64;
                    nxt_dirty = true;
                } else {
                    let d = $nxt - t;
                    if d.abs() > 0.05 {
                        let df = k00ic * d;
                        t += df;
                        $nxt = ($nxt - df) as f32 as f64;
                        nxt_dirty = true;
                    }
                }
                if $is_last {
                    t4_dirty = nxt_dirty;
                }
                $cur = t;
            }};
        }
        open_conv_cell!(0, t0, t1, b0, f32x4_extract_lane::<1>(uv) as f64, f32x4_extract_lane::<0>(bv) as f64, false);
        open_conv_cell!(1, t1, t2, b1, f32x4_extract_lane::<2>(uv) as f64, f32x4_extract_lane::<1>(bv) as f64, false);
        open_conv_cell!(2, t2, t3, b2, f32x4_extract_lane::<3>(uv) as f64, f32x4_extract_lane::<2>(bv) as f64, false);
        open_conv_cell!(3, t3, t4, b3, u4_f32 as f64, f32x4_extract_lane::<3>(bv) as f64, true);
        u_m1_cur = ul;
        u0_override = uc;
        u0_dirty = u4_dirty;
        if w == 3 {
            if t4_dirty {
                let nt4 = t4 as f32;
                *t_ptr.add(i + 16) = nt4;
                oc |= ((nt4.to_bits() & 0x7fff_ffff) > 0x4cbe_bc20) as u32;
            }
        } else {
            carry = t4;
            carry_dirty = t4_dirty;
        }
        let t01 = f64x2_replace_lane::<1>(f64x2_splat(t0), t1);
        let t23 = f64x2_replace_lane::<1>(f64x2_splat(t2), t3);
        let b01 = f64x2_replace_lane::<1>(f64x2_splat(b0), b1);
        let b23 = f64x2_replace_lane::<1>(f64x2_splat(b2), b3);
        cond_vert_f64x2::<true>(t01, t23, b01, b23, bv, 0.0, 0.0, true, k00ic, t_ptr, t_len, j, dnj, oob_v, dn_swap_mask, &mut oc, &mut od);
    }
    let flags = (ou & 1) | ((oc & 1) << 1) | ((od & 1) << 2);
    ((rs as u64) << 32) | (flags as u64)
}
/* Cold fallback for non-standard air config or MODE 0/2 */
#[cfg(target_feature = "simd128")]
#[cold]
#[inline(never)]
fn open_block16_sl(
    m_sl: &[u8],
    m32_sl: &[u32],
    t_sl: &mut [f32],
    i: usize,
    gw: usize,
    k00: f64,
    ic0: f64,
    k00ic: f64,
    use_kic: bool,
    kic_ok: bool,
    bh: u32,
    empty_no_phase: bool,
    rng: &mut LocalRng,
    oob_up: &mut u32,
    oob_cur: &mut u32,
    oob_dn: &mut u32,
) {
    unsafe {
        let t_ptr = t_sl.as_mut_ptr();
        let t_len = t_sl.len();
        chk_range(i - gw - 1, 18, t_len);
        chk_range(i, 17, t_len);
        chk_range(i + gw, 16, t_len);
        if rng.mode == 2 && empty_no_phase && use_kic && kic_ok {
            let res = open_block16_conv::<2>(t_ptr, t_len, i, gw, k00ic, rng.state);
            rng.state = (res >> 32) as u32;
            let flags = res as u32;
            *oob_up |= flags & 1;
            *oob_cur |= (flags >> 1) & 1;
            *oob_dn |= (flags >> 2) & 1;
            return;
        }
        let mut off = 0usize;
        while off < 16 {
            let j = i + off;
            let tv = v128_load_raw(t_ptr, j, t_len);
            let bv = v128_load_raw(t_ptr, j + gw, t_len);
            let rv = v128_load_raw(t_ptr, j + 1, t_len);
            let dr = f32x4_abs(f32x4_sub(rv, tv));
            air_word_sl::<true>(
                m_sl, m32_sl, t_sl, j, gw, &KP, &IC, k00, ic0, use_kic, k00ic, kic_ok, bh, rng,
                tv, bv, dr, oob_up, oob_cur, oob_dn,
            );
            off += 4;
        }
    }
}

/* Out-of-line 16-cell interior solid handler (all 16 cells in SOLID_SIMPLE_MASK: no EMPTY, SRC, LIQ, METAL):
   streams 1 word at a time with register carry across words (zero partial 4B->16B store-to-load stalls),
   skips quiet words inline (zero up-row checks), and runs SIMD f64x2 on same-material words. */
#[cfg(target_feature = "simd128")]
#[inline(never)]
unsafe fn solid_block16_sl(
    m_sl: &[u8],
    m32_sl: &[u32],
    t_sl: &mut [f32],
    i: usize,
    gw: usize,
    bh: u32,
    _bq_neg_mask: u128,
    oob_cur: &mut u32,
    oob_dn: &mut u32,
) {
    let m_ptr = m_sl.as_ptr();
    let t_ptr = t_sl.as_mut_ptr();
    let t_len = t_sl.len();
    chk_range(i, 17, t_len);
    chk_range(i + gw, 16, t_len);
    chk_range(i, 17, m_sl.len());
    chk_range(i + gw, 16, m_sl.len());
    let kp_t = &KP;
    let ic_t = &IC;
    let dn = i + gw;
    let quiet = f32x4_splat(QUIET_DIFF);
    let bh_v = u32x4_splat(bh);
    let mut oc = *oob_cur;
    let mut od = *oob_dn;
    let mut carry = 0.0f64;
    let mut carry_dirty = false;
    let mut v_cur = v128_load_raw(t_ptr, i, t_len);
    /* Fast path: all 16 cells AND all 16 below cells share a single material v0 (e.g. underground STONE). */
    let mv_cur = v128_load_sl(m_sl, i);
    let mv_dn = v128_load_sl(m_sl, dn);
    let v0_all = *m_ptr.add(i) as usize;
    let v0_splat = u8x16_splat(v0_all as u8);
    if !v128_any_true(v128_or(v128_xor(mv_cur, v0_splat), v128_xor(mv_dn, v0_splat))) {
        let icv = *ic_t.get_unchecked(v0_all) as f64;
        let k_row = v0_all << MAT_SHIFT;
        let k_same = *kp_t.get_unchecked((k_row | v0_all) & 16383) as f64;
        let use_kic = is_pow2_f64(icv) && k_same.abs() > 1e-100 && k_same.abs() < 1e100;
        let kic = k_same * icv;
        let v0_neg_ok = mat_has_flag(v0_all as u8, FL_BQ_NEG);
        for w in 0..4usize {
            let off = w << 2;
            let j = i + off;
            let dnj = dn + off;
            let (v_next, t4_f32) = if w < 3 {
                let vn = v128_load_raw(t_ptr, j + 4, t_len);
                (vn, f32x4_extract_lane::<0>(vn))
            } else {
                (v_cur, *t_ptr.add(i + 16))
            };
            let vv = if carry_dirty { f32x4_replace_lane::<0>(v_cur, carry as f32) } else { v_cur };
            let rv = i32x4_shuffle::<1, 2, 3, 4>(vv, f32x4_splat(t4_f32));
            let drv = f32x4_abs(f32x4_sub(rv, vv));
            let bv = v128_load_raw(t_ptr, dnj, t_len);
            v_cur = v_next;
            let h_quiet = i32x4_all_true(f32x4_le(drv, quiet));
            if h_quiet && i32x4_all_true(f32x4_le(f32x4_abs(f32x4_sub(vv, bv)), quiet)) {
                if carry_dirty {
                    *t_ptr.add(j) = carry as f32;
                }
                if oc == 0 {
                    let ok = if v0_neg_ok {
                        i32x4_all_true(u32x4_le(f32x4_abs(vv), bh_v))
                    } else {
                        i32x4_all_true(u32x4_le(vv, bh_v))
                    };
                    if !ok {
                        oc = 1;
                    }
                }
                carry_dirty = false;
                continue;
            }
            let b01 = f64x2_promote_low_f32x4(bv);
            let b23 = f64x2_promote_low_f32x4(i32x4_shuffle::<2, 3, 2, 3>(bv, bv));
            let (t01, t23) = if h_quiet {
                carry_dirty = false;
                (
                    f64x2_promote_low_f32x4(vv),
                    f64x2_promote_low_f32x4(i32x4_shuffle::<2, 3, 2, 3>(vv, vv)),
                )
            } else {
                let mut t0 = if carry_dirty { carry } else { f32x4_extract_lane::<0>(vv) as f64 };
                let mut t1 = f32x4_extract_lane::<1>(vv) as f64;
                let mut t2 = f32x4_extract_lane::<2>(vv) as f64;
                let mut t3 = f32x4_extract_lane::<3>(vv) as f64;
                let mut t4 = t4_f32 as f64;
                let d0 = t1 - t0;
                if d0.abs() > 0.05 {
                    let df0 = if use_kic { kic * d0 } else { (k_same * d0) * icv };
                    t0 += df0;
                    t1 = (t1 - df0) as f32 as f64;
                }
                let d1 = t2 - t1;
                if d1.abs() > 0.05 {
                    let df1 = if use_kic { kic * d1 } else { (k_same * d1) * icv };
                    t1 += df1;
                    t2 = (t2 - df1) as f32 as f64;
                }
                let d2 = t3 - t2;
                if d2.abs() > 0.05 {
                    let df2 = if use_kic { kic * d2 } else { (k_same * d2) * icv };
                    t2 += df2;
                    t3 = (t3 - df2) as f32 as f64;
                }
                let d3 = t4 - t3;
                let c3 = d3.abs() > 0.05;
                if w < 3 {
                    if c3 {
                        let df3 = if use_kic { kic * d3 } else { (k_same * d3) * icv };
                        t3 += df3;
                        carry = (t4 - df3) as f32 as f64;
                    }
                    carry_dirty = c3;
                } else if c3 {
                    let wn = *m_ptr.add(i + 16) as usize;
                    let f = *kp_t.get_unchecked((k_row | wn) & 16383) as f64 * d3;
                    t3 += f * icv;
                    t4 = (t4 - f * (*ic_t.get_unchecked(wn) as f64)) as f32 as f64;
                    let nt = t4 as f32;
                    *t_ptr.add(i + 16) = nt;
                    if oc == 0 && nt.to_bits() > bh {
                        if !(mat_has_flag(wn as u8, FL_BQ_NEG) && (nt.to_bits() & 0x7fff_ffff) <= bh) {
                            oc = 1;
                        }
                    }
                }
                (
                    f64x2_replace_lane::<1>(f64x2_splat(t0), t1),
                    f64x2_replace_lane::<1>(f64x2_splat(t2), t3),
                )
            };
            if v0_neg_ok {
                cond_vert_f64x2::<true>(
                    t01, t23, b01, b23, bv,
                    k_same, icv, use_kic, kic,
                    t_ptr, t_len, j, dnj, bh_v, 0, &mut oc, &mut od,
                );
            } else {
                cond_vert_f64x2::<false>(
                    t01, t23, b01, b23, bv,
                    k_same, icv, use_kic, kic,
                    t_ptr, t_len, j, dnj, bh_v, 0, &mut oc, &mut od,
                );
            }
        }
        *oob_cur = oc;
        *oob_dn = od;
        return;
    }
    for w in 0..4usize {
        let off = w << 2;
        let j = i + off;
        let dnj = dn + off;
        let (v_next, t4_f32) = if w < 3 {
            let vn = v128_load_raw(t_ptr, j + 4, t_len);
            (vn, f32x4_extract_lane::<0>(vn))
        } else {
            (v_cur, *t_ptr.add(i + 16))
        };
        let vv = if carry_dirty { f32x4_replace_lane::<0>(v_cur, carry as f32) } else { v_cur };
        let rv = i32x4_shuffle::<1, 2, 3, 4>(vv, f32x4_splat(t4_f32));
        let drv = f32x4_abs(f32x4_sub(rv, vv));
        let bv = v128_load_raw(t_ptr, dnj, t_len);
        v_cur = v_next;
        let h_quiet = i32x4_all_true(f32x4_le(drv, quiet));
        let wq = sl_g(m32_sl, j >> 2);
        if h_quiet && i32x4_all_true(f32x4_le(f32x4_abs(f32x4_sub(vv, bv)), quiet)) {
            if carry_dirty {
                *t_ptr.add(j) = carry as f32;
            }
            if oc == 0 {
                let ok = i32x4_all_true(u32x4_le(vv, bh_v))
                    || ((word_flags(wq) & FL_BQ_NEG) != 0 && i32x4_all_true(u32x4_le(f32x4_abs(vv), bh_v)));
                if !ok {
                    oc = 1;
                }
            }
            carry_dirty = false;
            continue;
        }
        let v0 = (wq & 0xFF) as usize;
        if wq == (v0 as u32).wrapping_mul(0x0101_0101) {
            let icv = *ic_t.get_unchecked(v0) as f64;
            let k_row = v0 << MAT_SHIFT;
            let k_same = *kp_t.get_unchecked((k_row | v0) & 16383) as f64;
            let v0_neg_ok = mat_has_flag(v0 as u8, FL_BQ_NEG);
            if sl_g(m32_sl, dnj >> 2) == wq {
                let use_kic = is_pow2_f64(icv) && k_same.abs() > 1e-100 && k_same.abs() < 1e100;
                let kic = k_same * icv;
                let b01 = f64x2_promote_low_f32x4(bv);
                let b23 = f64x2_promote_low_f32x4(i32x4_shuffle::<2, 3, 2, 3>(bv, bv));
                let (t01, t23) = if h_quiet {
                    carry_dirty = false;
                    (
                        f64x2_promote_low_f32x4(vv),
                        f64x2_promote_low_f32x4(i32x4_shuffle::<2, 3, 2, 3>(vv, vv)),
                    )
                } else {
                    let mut t0 = if carry_dirty { carry } else { f32x4_extract_lane::<0>(vv) as f64 };
                    let mut t1 = f32x4_extract_lane::<1>(vv) as f64;
                    let mut t2 = f32x4_extract_lane::<2>(vv) as f64;
                    let mut t3 = f32x4_extract_lane::<3>(vv) as f64;
                    let mut t4 = t4_f32 as f64;
                    let d0 = t1 - t0;
                    if d0.abs() > 0.05 {
                        let df0 = if use_kic { kic * d0 } else { (k_same * d0) * icv };
                        t0 += df0;
                        t1 = (t1 - df0) as f32 as f64;
                    }
                    let d1 = t2 - t1;
                    if d1.abs() > 0.05 {
                        let df1 = if use_kic { kic * d1 } else { (k_same * d1) * icv };
                        t1 += df1;
                        t2 = (t2 - df1) as f32 as f64;
                    }
                    let d2 = t3 - t2;
                    if d2.abs() > 0.05 {
                        let df2 = if use_kic { kic * d2 } else { (k_same * d2) * icv };
                        t2 += df2;
                        t3 = (t3 - df2) as f32 as f64;
                    }
                    let d3 = t4 - t3;
                    let c3 = d3.abs() > 0.05;
                    if c3 {
                        let wn = *m_ptr.add(j + 4) as usize;
                        let f = *kp_t.get_unchecked((k_row | wn) & 16383) as f64 * d3;
                        t3 += f * icv;
                        t4 = (t4 - f * (*ic_t.get_unchecked(wn) as f64)) as f32 as f64;
                        if w == 3 {
                            let nt = t4 as f32;
                            *t_ptr.add(i + 16) = nt;
                            if oc == 0 && nt.to_bits() > bh {
                                if !(mat_has_flag(wn as u8, FL_BQ_NEG) && (nt.to_bits() & 0x7fff_ffff) <= bh) {
                                    oc = 1;
                                }
                            }
                        }
                    }
                    if w < 3 {
                        carry = t4;
                        carry_dirty = c3;
                    }
                    (
                        f64x2_replace_lane::<1>(f64x2_splat(t0), t1),
                        f64x2_replace_lane::<1>(f64x2_splat(t2), t3),
                    )
                };
                if v0_neg_ok {
                    cond_vert_f64x2::<true>(
                        t01, t23, b01, b23, bv,
                        k_same, icv, use_kic, kic,
                        t_ptr, t_len, j, dnj, bh_v, 0, &mut oc, &mut od,
                    );
                } else {
                    cond_vert_f64x2::<false>(
                        t01, t23, b01, b23, bv,
                        k_same, icv, use_kic, kic,
                        t_ptr, t_len, j, dnj, bh_v, 0, &mut oc, &mut od,
                    );
                }
                continue;
            }
            let t0 = if carry_dirty { carry } else { f32x4_extract_lane::<0>(vv) as f64 };
            let mut t1 = f32x4_extract_lane::<1>(vv) as f64;
            let mut t2 = f32x4_extract_lane::<2>(vv) as f64;
            let mut t3 = f32x4_extract_lane::<3>(vv) as f64;
            let mut t4 = t4_f32 as f64;
            macro_rules! same_b16 {
                ($c:expr, $cur:ident, $nxt:ident, $bot_expr:expr) => {{
                    let mut t = $cur;
                    let mut d = $nxt - t;
                    if d.abs() > 0.05 {
                        let f = k_same * d;
                        t += f * icv;
                        $nxt = ($nxt - f * icv) as f32 as f64;
                    }
                    let td: f64 = $bot_expr;
                    d = td - t;
                    if d.abs() > 0.05 {
                        let dn_idx = dnj + $c;
                        let wn = *m_ptr.add(dn_idx) as usize;
                        let (k, icw) = if wn == v0 {
                            (k_same, icv)
                        } else {
                            (*kp_t.get_unchecked((k_row | wn) & 16383) as f64, *ic_t.get_unchecked(wn) as f64)
                        };
                        let f = k * d;
                        t += f * icv;
                        let nb = (td - f * icw) as f32;
                        *t_ptr.add(dn_idx) = nb;
                        if od == 0 && nb.to_bits() > bh {
                            if !(mat_has_flag(wn as u8, FL_BQ_NEG) && (nb.to_bits() & 0x7fff_ffff) <= bh) {
                                od = 1;
                            }
                        }
                    }
                    let st = t as f32;
                    *t_ptr.add(j + $c) = st;
                    if oc == 0 && st.to_bits() > bh {
                        if !(v0_neg_ok && (st.to_bits() & 0x7fff_ffff) <= bh) {
                            oc = 1;
                        }
                    }
                }};
            }
            same_b16!(0, t0, t1, f32x4_extract_lane::<0>(bv) as f64);
            same_b16!(1, t1, t2, f32x4_extract_lane::<1>(bv) as f64);
            same_b16!(2, t2, t3, f32x4_extract_lane::<2>(bv) as f64);
            {
                let mut t = t3;
                let mut d = t4 - t;
                let c3 = d.abs() > 0.05;
                if c3 {
                    let wn = *m_ptr.add(j + 4) as usize;
                    let f = *kp_t.get_unchecked((k_row | wn) & 16383) as f64 * d;
                    t += f * icv;
                    t4 = (t4 - f * (*ic_t.get_unchecked(wn) as f64)) as f32 as f64;
                    if w == 3 {
                        let nt = t4 as f32;
                        *t_ptr.add(i + 16) = nt;
                        if oc == 0 && nt.to_bits() > bh {
                            if !(mat_has_flag(wn as u8, FL_BQ_NEG) && (nt.to_bits() & 0x7fff_ffff) <= bh) {
                                oc = 1;
                            }
                        }
                    }
                }
                if w < 3 {
                    carry = t4;
                    carry_dirty = c3;
                }
                let td = f32x4_extract_lane::<3>(bv) as f64;
                d = td - t;
                if d.abs() > 0.05 {
                    let dn_idx = dnj + 3;
                    let wn = *m_ptr.add(dn_idx) as usize;
                    let (k, icw) = if wn == v0 {
                        (k_same, icv)
                    } else {
                        (*kp_t.get_unchecked((k_row | wn) & 16383) as f64, *ic_t.get_unchecked(wn) as f64)
                    };
                    let f = k * d;
                    t += f * icv;
                    let nb = (td - f * icw) as f32;
                    *t_ptr.add(dn_idx) = nb;
                    if od == 0 && nb.to_bits() > bh {
                        if !(mat_has_flag(wn as u8, FL_BQ_NEG) && (nb.to_bits() & 0x7fff_ffff) <= bh) {
                            od = 1;
                        }
                    }
                }
                let st = t as f32;
                *t_ptr.add(j + 3) = st;
                if oc == 0 && st.to_bits() > bh {
                    if !(v0_neg_ok && (st.to_bits() & 0x7fff_ffff) <= bh) {
                        oc = 1;
                    }
                }
            }
        } else {
            let t0 = if carry_dirty { carry } else { f32x4_extract_lane::<0>(vv) as f64 };
            let mut t1 = f32x4_extract_lane::<1>(vv) as f64;
            let mut t2 = f32x4_extract_lane::<2>(vv) as f64;
            let mut t3 = f32x4_extract_lane::<3>(vv) as f64;
            let mut t4 = t4_f32 as f64;
            let v1 = ((wq >> 8) & 0xFF) as usize;
            let v2 = ((wq >> 16) & 0xFF) as usize;
            let v3 = ((wq >> 24) & 0xFF) as usize;
            let v4 = *m_ptr.add(j + 4) as usize;
            macro_rules! mix_b16 {
                ($c:expr, $v:expr, $vn:expr, $cur:ident, $nxt:ident, $bot_expr:expr) => {{
                    let mut t = $cur;
                    let icv = *ic_t.get_unchecked($v) as f64;
                    let k_row = $v << MAT_SHIFT;
                    let mut d = $nxt - t;
                    if d.abs() > 0.05 {
                        let f = *kp_t.get_unchecked((k_row | $vn) & 16383) as f64 * d;
                        t += f * icv;
                        $nxt = ($nxt - f * (*ic_t.get_unchecked($vn) as f64)) as f32 as f64;
                    }
                    let td: f64 = $bot_expr;
                    d = td - t;
                    if d.abs() > 0.05 {
                        let dn_idx = dnj + $c;
                        let wn = *m_ptr.add(dn_idx) as usize;
                        let f = *kp_t.get_unchecked((k_row | wn) & 16383) as f64 * d;
                        t += f * icv;
                        let nb = (td - f * (*ic_t.get_unchecked(wn) as f64)) as f32;
                        *t_ptr.add(dn_idx) = nb;
                        if od == 0 && nb.to_bits() > bh {
                            if !(mat_has_flag(wn as u8, FL_BQ_NEG) && (nb.to_bits() & 0x7fff_ffff) <= bh) {
                                od = 1;
                            }
                        }
                    }
                    let st = t as f32;
                    *t_ptr.add(j + $c) = st;
                    if oc == 0 && st.to_bits() > bh {
                        if !(mat_has_flag($v as u8, FL_BQ_NEG) && (st.to_bits() & 0x7fff_ffff) <= bh) {
                            oc = 1;
                        }
                    }
                }};
            }
            mix_b16!(0, v0, v1, t0, t1, f32x4_extract_lane::<0>(bv) as f64);
            mix_b16!(1, v1, v2, t1, t2, f32x4_extract_lane::<1>(bv) as f64);
            mix_b16!(2, v2, v3, t2, t3, f32x4_extract_lane::<2>(bv) as f64);
            {
                let mut t = t3;
                let icv = *ic_t.get_unchecked(v3) as f64;
                let k_row = v3 << MAT_SHIFT;
                let mut d = t4 - t;
                let c3 = d.abs() > 0.05;
                if c3 {
                    let f = *kp_t.get_unchecked((k_row | v4) & 16383) as f64 * d;
                    t += f * icv;
                    t4 = (t4 - f * (*ic_t.get_unchecked(v4) as f64)) as f32 as f64;
                    if w == 3 {
                        let nt = t4 as f32;
                        *t_ptr.add(i + 16) = nt;
                        if oc == 0 && nt.to_bits() > bh {
                            if !(mat_has_flag(v4 as u8, FL_BQ_NEG) && (nt.to_bits() & 0x7fff_ffff) <= bh) {
                                oc = 1;
                            }
                        }
                    }
                }
                if w < 3 {
                    carry = t4;
                    carry_dirty = c3;
                }
                let td = f32x4_extract_lane::<3>(bv) as f64;
                d = td - t;
                if d.abs() > 0.05 {
                    let dn_idx = dnj + 3;
                    let wn = *m_ptr.add(dn_idx) as usize;
                    let f = *kp_t.get_unchecked((k_row | wn) & 16383) as f64 * d;
                    t += f * icv;
                    let nb = (td - f * (*ic_t.get_unchecked(wn) as f64)) as f32;
                    *t_ptr.add(dn_idx) = nb;
                    if od == 0 && nb.to_bits() > bh {
                        if !(mat_has_flag(wn as u8, FL_BQ_NEG) && (nb.to_bits() & 0x7fff_ffff) <= bh) {
                            od = 1;
                        }
                    }
                }
                let st = t as f32;
                *t_ptr.add(j + 3) = st;
                if oc == 0 && st.to_bits() > bh {
                    if !(mat_has_flag(v3 as u8, FL_BQ_NEG) && (st.to_bits() & 0x7fff_ffff) <= bh) {
                        oc = 1;
                    }
                }
            }
        }
    }
    *oob_cur = oc;
    *oob_dn = od;
}

/* Out-of-line 4-cell interior mixed air + solid-simple word handler (no SRC, LIQ, METAL, or grid edges):
   const-specialized on RNG mode with rs in register and branchless swaps. */
#[inline(never)]
unsafe fn mix_air_solid_word_mode<const MODE: u8>(
    m_ptr: *const u8,
    m_len: usize,
    t_ptr: *mut f32,
    t_len: usize,
    i0: usize,
    gw: usize,
    wq: u32,
    bh: u32,
    bq_neg_mask: u128,
    empty_no_phase: bool,
    mut rs: u32,
    #[cfg(target_feature = "simd128")] tv: v128,
    #[cfg(target_feature = "simd128")] bv: v128,
) -> u64 {
    chk_range(i0 - gw - 1, 6, m_len);
    chk_range(i0 - gw - 1, 6, t_len);
    chk_range(i0, 5, m_len);
    chk_range(i0, 5, t_len);
    chk_range(i0 + gw, 4, m_len);
    chk_range(i0 + gw, 4, t_len);
    let kp_t = &KP;
    let ic_t = &IC;
    let mut ou: u32 = 0;
    let mut oc: u32 = 0;
    let mut od: u32 = 0;
    let v0 = (wq & 0xFF) as usize;
    let v1 = ((wq >> 8) & 0xFF) as usize;
    let v2 = ((wq >> 16) & 0xFF) as usize;
    let v3 = (wq >> 24) as usize;
    let v4 = *m_ptr.add(i0 + 4) as usize;
    #[cfg(target_feature = "simd128")]
    let (mut t0, mut t1, mut t2, mut t3) = (
        f32x4_extract_lane::<0>(tv) as f64,
        f32x4_extract_lane::<1>(tv) as f64,
        f32x4_extract_lane::<2>(tv) as f64,
        f32x4_extract_lane::<3>(tv) as f64,
    );
    #[cfg(not(target_feature = "simd128"))]
    let (mut t0, mut t1, mut t2, mut t3) = (
        *t_ptr.add(i0) as f64,
        *t_ptr.add(i0 + 1) as f64,
        *t_ptr.add(i0 + 2) as f64,
        *t_ptr.add(i0 + 3) as f64,
    );
    let mut t4 = *t_ptr.add(i0 + 4) as f64;
    let dn0 = i0 + gw;
    macro_rules! mix_cell {
        ($c:expr, $v:expr, $vn:expr, $cur:ident, $nxt:ident, $bot_expr:expr, $is_last:expr) => {{
            let mut t = $cur;
            let dn = dn0 + $c;
            let mut nxt_dirty = false;
            let mut dn_dirty = false;
            let wn = *m_ptr.add(dn) as usize;
            let mut td: f64 = $bot_expr;
            if $v == 0 {
                let mut up = i0 + $c - gw;
                if (*m_ptr.add(up) == 0 && t > *t_ptr.add(up) as f64 + 0.5)
                    || (*m_ptr.add(up - 1) == 0 && t > *t_ptr.add(up - 1) as f64 + 0.5)
                    || (*m_ptr.add(up + 1) == 0 && t > *t_ptr.add(up + 1) as f64 + 0.5)
                {
                    if rng_lt_val::<MODE>(&mut rs, 1288490189) {
                        up = if rng_lt_val::<MODE>(&mut rs, 0x8000_0000) { up - 1 } else { up + 1 };
                    }
                    if *m_ptr.add(up) == 0 {
                        let tup = *t_ptr.add(up) as f64;
                        if t > tup + 0.5 && rng_lt_val::<MODE>(&mut rs, 3006477108) {
                            let sw = t as f32;
                            *t_ptr.add(up) = sw;
                            ou |= if empty_no_phase { ((sw.to_bits() & 0x7fff_ffff) > 0x4cbe_bc20) as u32 } else { (sw.to_bits() > bh) as u32 };
                            t = tup;
                        }
                    }
                }
                if wn == 0 && t < td - 0.5 {
                    let do_swap = rng_lt_val::<MODE>(&mut rs, 3006477108);
                    let old_d = td;
                    td = if do_swap { (t as f32) as f64 } else { old_d };
                    dn_dirty = do_swap;
                    t = if do_swap { old_d } else { t };
                }
                if $vn == 0 && ((t > $nxt + 0.5) | (t < $nxt - 0.5)) {
                    let do_swap = rng_lt_val::<MODE>(&mut rs, 1288490189);
                    let old_n = $nxt;
                    $nxt = if do_swap { (t as f32) as f64 } else { old_n };
                    nxt_dirty = do_swap;
                    t = if do_swap { old_n } else { t };
                }
            }
            let icv = *ic_t.get_unchecked($v) as f64;
            let k_row = $v << MAT_SHIFT;
            let mut d = $nxt - t;
            if d.abs() > 0.05 {
                let f = *kp_t.get_unchecked((k_row | $vn) & 16383) as f64 * d;
                t += f * icv;
                $nxt = ($nxt - f * (*ic_t.get_unchecked($vn) as f64)) as f32 as f64;
                nxt_dirty = true;
            }
            if $is_last && nxt_dirty {
                let nt = $nxt as f32;
                *t_ptr.add(i0 + 4) = nt;
                if oc == 0 && nt.to_bits() > bh {
                    oc = check_oob($vn as u8, nt.to_bits(), bh, bq_neg_mask, empty_no_phase);
                }
            }
            d = td - t;
            if d.abs() > 0.05 {
                let f = *kp_t.get_unchecked((k_row | wn) & 16383) as f64 * d;
                t += f * icv;
                td = (td - f * (*ic_t.get_unchecked(wn) as f64)) as f32 as f64;
                dn_dirty = true;
            }
            if dn_dirty {
                let nb = td as f32;
                *t_ptr.add(dn) = nb;
                if od == 0 && nb.to_bits() > bh {
                    od = check_oob(wn as u8, nb.to_bits(), bh, bq_neg_mask, empty_no_phase);
                }
            }
            $cur = t;
        }};
    }
    #[cfg(target_feature = "simd128")]
    {
        mix_cell!(0, v0, v1, t0, t1, f32x4_extract_lane::<0>(bv) as f64, false);
        mix_cell!(1, v1, v2, t1, t2, f32x4_extract_lane::<1>(bv) as f64, false);
        mix_cell!(2, v2, v3, t2, t3, f32x4_extract_lane::<2>(bv) as f64, false);
        mix_cell!(3, v3, v4, t3, t4, f32x4_extract_lane::<3>(bv) as f64, true);
        let out_v = i32x4_shuffle::<0, 1, 4, 5>(
            f32x4_demote_f64x2_zero(f64x2_replace_lane::<1>(f64x2_splat(t0), t1)),
            f32x4_demote_f64x2_zero(f64x2_replace_lane::<1>(f64x2_splat(t2), t3)),
        );
        v128_store(t_ptr.add(i0) as *mut v128, out_v);
        if oc == 0 {
            let bh_v = u32x4_splat(bh);
            let neg_all = (v0 == 0 && empty_no_phase || mat_has_flag(v0 as u8, FL_BQ_NEG))
                && (v1 == 0 && empty_no_phase || mat_has_flag(v1 as u8, FL_BQ_NEG))
                && (v2 == 0 && empty_no_phase || mat_has_flag(v2 as u8, FL_BQ_NEG))
                && (v3 == 0 && empty_no_phase || mat_has_flag(v3 as u8, FL_BQ_NEG));
            let need_chk = if neg_all {
                v128_any_true(u32x4_gt(f32x4_abs(out_v), bh_v))
            } else {
                v128_any_true(u32x4_gt(out_v, bh_v))
            };
            if need_chk {
                let s0 = f32x4_extract_lane::<0>(out_v);
                let s1 = f32x4_extract_lane::<1>(out_v);
                let s2 = f32x4_extract_lane::<2>(out_v);
                let s3 = f32x4_extract_lane::<3>(out_v);
                if s0.to_bits() > bh { oc |= check_oob(v0 as u8, s0.to_bits(), bh, bq_neg_mask, empty_no_phase); }
                if oc == 0 && s1.to_bits() > bh { oc |= check_oob(v1 as u8, s1.to_bits(), bh, bq_neg_mask, empty_no_phase); }
                if oc == 0 && s2.to_bits() > bh { oc |= check_oob(v2 as u8, s2.to_bits(), bh, bq_neg_mask, empty_no_phase); }
                if oc == 0 && s3.to_bits() > bh { oc |= check_oob(v3 as u8, s3.to_bits(), bh, bq_neg_mask, empty_no_phase); }
            }
        }
    }
    #[cfg(not(target_feature = "simd128"))]
    {
        mix_cell!(0, v0, v1, t0, t1, *t_ptr.add(dn0) as f64, false);
        mix_cell!(1, v1, v2, t1, t2, *t_ptr.add(dn0 + 1) as f64, false);
        mix_cell!(2, v2, v3, t2, t3, *t_ptr.add(dn0 + 2) as f64, false);
        mix_cell!(3, v3, v4, t3, t4, *t_ptr.add(dn0 + 3) as f64, true);
        let st0 = t0 as f32; *t_ptr.add(i0) = st0;
        let st1 = t1 as f32; *t_ptr.add(i0 + 1) = st1;
        let st2 = t2 as f32; *t_ptr.add(i0 + 2) = st2;
        let st3 = t3 as f32; *t_ptr.add(i0 + 3) = st3;
        if oc == 0 && st0.to_bits() > bh { oc = check_oob(v0 as u8, st0.to_bits(), bh, bq_neg_mask, empty_no_phase); }
        if oc == 0 && st1.to_bits() > bh { oc = check_oob(v1 as u8, st1.to_bits(), bh, bq_neg_mask, empty_no_phase); }
        if oc == 0 && st2.to_bits() > bh { oc = check_oob(v2 as u8, st2.to_bits(), bh, bq_neg_mask, empty_no_phase); }
        if oc == 0 && st3.to_bits() > bh { oc = check_oob(v3 as u8, st3.to_bits(), bh, bq_neg_mask, empty_no_phase); }
    }
    let flags = (ou & 1) | ((oc & 1) << 1) | ((od & 1) << 2);
    ((rs as u64) << 32) | (flags as u64)
}
#[inline(always)]
unsafe fn mix_air_solid_word_sl(
    m_ptr: *const u8,
    m_len: usize,
    t_ptr: *mut f32,
    t_len: usize,
    i0: usize,
    gw: usize,
    wq: u32,
    bh: u32,
    bq_neg_mask: u128,
    empty_no_phase: bool,
    rng: &mut LocalRng,
    #[cfg(target_feature = "simd128")] tv: v128,
    #[cfg(target_feature = "simd128")] bv: v128,
    oob_up: &mut u32,
    oob_cur: &mut u32,
    oob_dn: &mut u32,
) {
    let res = if rng.mode == 1 {
        mix_air_solid_word_mode::<1>(
            m_ptr, m_len, t_ptr, t_len, i0, gw, wq, bh, bq_neg_mask, empty_no_phase, rng.state,
            #[cfg(target_feature = "simd128")] tv,
            #[cfg(target_feature = "simd128")] bv,
        )
    } else {
        mix_air_solid_word_mode::<2>(
            m_ptr, m_len, t_ptr, t_len, i0, gw, wq, bh, bq_neg_mask, empty_no_phase, rng.state,
            #[cfg(target_feature = "simd128")] tv,
            #[cfg(target_feature = "simd128")] bv,
        )
    };
    rng.state = (res >> 32) as u32;
    let flags = res as u32;
    *oob_up |= flags & 1;
    *oob_cur |= (flags >> 1) & 1;
    *oob_dn |= (flags >> 2) & 1;
}

/* heat.ts heatSteadyScan: SIMD128 + u128 BQ_MASK / BQ_NEG_MASK, 16-cell fast skip */
#[inline(always)]
fn steady_word(g: &G, i: i32, bh: u32, bq_mask: u128, bq_neg_mask: u128, empty_no_phase: bool) -> bool {
    let w = g.m32.g(i >> 2);
    if !word_in_mask(w, bq_mask) {
        return false;
    }
    #[cfg(target_feature = "simd128")]
    unsafe {
        let iu = i as usize;
        let lv = v128_load_p(g.lat, iu);
        if v128_any_true(i32x4_shl(lv, 1)) {
            return false;
        }
        let tv = v128_load_p(g.t, iu);
        if w == 0 && empty_no_phase {
            return i32x4_all_true(u32x4_le(f32x4_abs(tv), f32x4_splat(1.0e9)));
        }
        if i32x4_all_true(u32x4_le(tv, u32x4_splat(bh))) {
            return true;
        }
        word_in_mask(w, bq_neg_mask) && i32x4_all_true(u32x4_le(f32x4_abs(tv), u32x4_splat(bh)))
    }
    #[cfg(not(target_feature = "simd128"))]
    {
        let _ = (bq_neg_mask, empty_no_phase);
        !((g.l32.g(i) | g.l32.g(i + 1) | g.l32.g(i + 2) | g.l32.g(i + 3)) != 0
            || g.t32.g(i) > bh
            || g.t32.g(i + 1) > bh
            || g.t32.g(i + 2) > bh
            || g.t32.g(i + 3) > bh)
    }
}
#[inline(never)]
fn steady_scan(g: &G, mut i: i32, end: i32, bh: u32, bq_mask: u128, bq_neg_mask: u128, empty_no_phase: bool) -> i32 {
    #[cfg(target_feature = "simd128")]
    unsafe {
        let bq_v = mask_to_v128(bq_mask);
        let bq_neg_v = mask_to_v128(bq_neg_mask);
        let bh_v = u32x4_splat(bh);
        let e9_v = f32x4_splat(1.0e9);
        while i + 16 <= end {
            let iu = i as usize;
            let la = v128_or(v128_load_p(g.lat, iu), v128_load_p(g.lat, iu + 4));
            let lb = v128_or(v128_load_p(g.lat, iu + 8), v128_load_p(g.lat, iu + 12));
            if v128_any_true(i32x4_shl(v128_or(la, lb), 1)) {
                break;
            }
            let mv = v128_load_p(g.m, iu);
            let t0 = v128_load_p(g.t, iu);
            let t1 = v128_load_p(g.t, iu + 4);
            let t2 = v128_load_p(g.t, iu + 8);
            let t3 = v128_load_p(g.t, iu + 12);
            let ok = if empty_no_phase && !v128_any_true(mv) {
                i32x4_all_true(v128_and(
                    v128_and(u32x4_le(f32x4_abs(t0), e9_v), u32x4_le(f32x4_abs(t1), e9_v)),
                    v128_and(u32x4_le(f32x4_abs(t2), e9_v), u32x4_le(f32x4_abs(t3), e9_v)),
                ))
            } else if i32x4_all_true(v128_and(
                v128_and(u32x4_le(t0, bh_v), u32x4_le(t1, bh_v)),
                v128_and(u32x4_le(t2, bh_v), u32x4_le(t3, bh_v)),
            )) {
                !v128_any_true(v128_not_in_mask_16(mv, bq_v))
            } else {
                i32x4_all_true(v128_and(
                    v128_and(u32x4_le(f32x4_abs(t0), bh_v), u32x4_le(f32x4_abs(t1), bh_v)),
                    v128_and(u32x4_le(f32x4_abs(t2), bh_v), u32x4_le(f32x4_abs(t3), bh_v)),
                )) && !v128_any_true(v128_not_in_mask_16(mv, bq_neg_v))
            };
            if !ok {
                break;
            }
            i += 16;
        }
    }
    while i < end {
        if !steady_word(g, i, bh, bq_mask, bq_neg_mask, empty_no_phase) {
            return i;
        }
        i += 4;
    }
    end
}
#[cfg(target_feature = "simd128")]
#[inline(always)]
fn quiet16_no_bh(t: &[f32], i: usize, gw: usize, no_conv: bool) -> (bool, v128, v128, v128, v128) {
    unsafe {
        let thr = f32x4_splat(QUIET_DIFF);
        let v0 = v128_load_sl(t, i);
        let v1 = v128_load_sl(t, i + 4);
        let v2 = v128_load_sl(t, i + 8);
        let v3 = v128_load_sl(t, i + 12);
        let r0 = i32x4_shuffle::<1, 2, 3, 4>(v0, v1);
        let r1 = i32x4_shuffle::<1, 2, 3, 4>(v1, v2);
        let r2 = i32x4_shuffle::<1, 2, 3, 4>(v2, v3);
        let r3 = i32x4_shuffle::<1, 2, 3, 4>(v3, f32x4_splat(sl_g(t, i + 16)));
        let a0 = f32x4_le(f32x4_abs(f32x4_sub(v0, r0)), thr);
        let a1 = f32x4_le(f32x4_abs(f32x4_sub(v1, r1)), thr);
        let a2 = f32x4_le(f32x4_abs(f32x4_sub(v2, r2)), thr);
        let a3 = f32x4_le(f32x4_abs(f32x4_sub(v3, r3)), thr);
        if !i32x4_all_true(v128_and(v128_and(a0, a1), v128_and(a2, a3))) {
            return (false, v0, v1, v2, v3);
        }
        let d0 = f32x4_le(f32x4_abs(f32x4_sub(v0, v128_load_sl(t, i + gw))), thr);
        let d1 = f32x4_le(f32x4_abs(f32x4_sub(v1, v128_load_sl(t, i + gw + 4))), thr);
        let d2 = f32x4_le(f32x4_abs(f32x4_sub(v2, v128_load_sl(t, i + gw + 8))), thr);
        let d3 = f32x4_le(f32x4_abs(f32x4_sub(v3, v128_load_sl(t, i + gw + 12))), thr);
        if !i32x4_all_true(v128_and(v128_and(d0, d1), v128_and(d2, d3))) {
            return (false, v0, v1, v2, v3);
        }
        if no_conv {
            return (true, v0, v1, v2, v3);
        }
        let up_thr = f32x4_splat(0.44);
        let u0 = f32x4_le(f32x4_sub(v0, v128_load_sl(t, i - gw)), up_thr);
        let u1 = f32x4_le(f32x4_sub(v1, v128_load_sl(t, i - gw + 4)), up_thr);
        let u2 = f32x4_le(f32x4_sub(v2, v128_load_sl(t, i - gw + 8)), up_thr);
        let u3 = f32x4_le(f32x4_sub(v3, v128_load_sl(t, i - gw + 12)), up_thr);
        let ok = i32x4_all_true(v128_and(v128_and(u0, u1), v128_and(u2, u3)))
            && sl_g(t, i) - sl_g(t, i - gw - 1) <= 0.49
            && sl_g(t, i + 15) - sl_g(t, i - gw + 16) <= 0.49;
        (ok, v0, v1, v2, v3)
    }
}

// Conduction reads right and down. Convection also reads the three cells
// above. Test them live, after the previous block has finished writing.
#[cfg(target_feature = "simd128")]
#[inline(always)]
fn uniform16(temps: &[f32], i: usize, gw: usize, t: f32) -> bool {
    let tv = f32x4_splat(t);
    unsafe {
        let mut acc = v128_xor(v128_load_sl(temps, i), tv);
        acc = v128_or(acc, v128_xor(v128_load_sl(temps, i + 4), tv));
        acc = v128_or(acc, v128_xor(v128_load_sl(temps, i + 8), tv));
        acc = v128_or(acc, v128_xor(v128_load_sl(temps, i + 12), tv));
        if v128_any_true(acc) {
            return false;
        }
        acc = v128_xor(v128_load_sl(temps, i + gw), tv);
        acc = v128_or(acc, v128_xor(v128_load_sl(temps, i + gw + 4), tv));
        acc = v128_or(acc, v128_xor(v128_load_sl(temps, i + gw + 8), tv));
        acc = v128_or(acc, v128_xor(v128_load_sl(temps, i + gw + 12), tv));
        acc = v128_or(acc, v128_xor(v128_load_sl(temps, i - gw), tv));
        acc = v128_or(acc, v128_xor(v128_load_sl(temps, i - gw + 4), tv));
        acc = v128_or(acc, v128_xor(v128_load_sl(temps, i - gw + 8), tv));
        acc = v128_or(acc, v128_xor(v128_load_sl(temps, i - gw + 12), tv));
        !v128_any_true(acc)
            && sl_g(temps, i + 16) == t
            && sl_g(temps, i - gw - 1) == t
            && sl_g(temps, i - gw + 16) == t
    }
}

#[inline(never)]
fn heat_recount_pass(
    m_sl: &[u8],
    aux_sl: &[u8],
    sh_sl: &[u8],
    hm_sl: &mut [u8],
    ha_sl: &mut [u8],
    hs_sl: &mut [u8],
    t_sl: &mut [f32],
    lat_sl: &mut [f32],
    n: usize,
) {
    let mut j = 0;
    #[cfg(target_feature = "simd128")]
    while j + 32 <= n {
        unsafe {
            let d0 = v128_xor(v128_load_sl(m_sl, j), v128_load_sl(hm_sl, j));
            let d1 = v128_xor(v128_load_sl(m_sl, j + 16), v128_load_sl(hm_sl, j + 16));
            if v128_any_true(v128_or(d0, d1)) {
                let mut diff0 = i8x16_bitmask(i8x16_ne(d0, u8x16_splat(0)));
                while diff0 != 0 {
                    let k = diff0.trailing_zeros() as usize;
                    diff0 &= diff0 - 1;
                    recount_cell_sl(m_sl, aux_sl, sh_sl, hm_sl, ha_sl, hs_sl, t_sl, lat_sl, j + k);
                }
                let mut diff1 = i8x16_bitmask(i8x16_ne(d1, u8x16_splat(0)));
                while diff1 != 0 {
                    let k = diff1.trailing_zeros() as usize;
                    diff1 &= diff1 - 1;
                    recount_cell_sl(m_sl, aux_sl, sh_sl, hm_sl, ha_sl, hs_sl, t_sl, lat_sl, j + 16 + k);
                }
            }
        }
        j += 32;
    }
    #[cfg(target_feature = "simd128")]
    while j + 16 <= n {
        unsafe {
            let d0 = v128_xor(v128_load_sl(m_sl, j), v128_load_sl(hm_sl, j));
            if v128_any_true(d0) {
                let mut diff = i8x16_bitmask(i8x16_ne(d0, u8x16_splat(0)));
                while diff != 0 {
                    let k = diff.trailing_zeros() as usize;
                    diff &= diff - 1;
                    recount_cell_sl(m_sl, aux_sl, sh_sl, hm_sl, ha_sl, hs_sl, t_sl, lat_sl, j + k);
                }
            }
        }
        j += 16;
    }
    while j < n {
        if unsafe { sl_g(m_sl, j) != sl_g(hm_sl, j) } {
            recount_cell_sl(m_sl, aux_sl, sh_sl, hm_sl, ha_sl, hs_sl, t_sl, lat_sl, j);
        }
        j += 1;
    }
}
#[inline(never)]
fn heat_lat_scan_pass(lat_sl: &[f32], may_sl: &mut [u8], gw: usize, gh: usize) {
    for y in 0..gh {
        let row = y * gw;
        #[cfg(target_feature = "simd128")]
        let has_lat = unsafe {
            let mut acc = u32x4_splat(0);
            let mut x = 0usize;
            while x + 16 <= gw {
                let a = v128_or(v128_load_sl(lat_sl, row + x), v128_load_sl(lat_sl, row + x + 4));
                let b = v128_or(v128_load_sl(lat_sl, row + x + 8), v128_load_sl(lat_sl, row + x + 12));
                acc = v128_or(acc, v128_or(a, b));
                x += 16;
            }
            while x + 4 <= gw {
                acc = v128_or(acc, v128_load_sl(lat_sl, row + x));
                x += 4;
            }
            let mut nz = v128_any_true(i32x4_shl(acc, 1));
            while x < gw {
                if (sl_g(lat_sl, row + x).to_bits() << 1) != 0 {
                    nz = true;
                }
                x += 1;
            }
            nz
        };
        #[cfg(not(target_feature = "simd128"))]
        let has_lat = {
            let mut nz = false;
            for x in 0..gw {
                if (unsafe { sl_g(lat_sl, row + x) }.to_bits() << 1) != 0 {
                    nz = true;
                    break;
                }
            }
            nz
        };
        unsafe { sl_s(may_sl, y, has_lat as u8) };
    }
}
#[inline(never)]
#[allow(clippy::too_many_arguments)]
fn heat_scalar_int_word_mode<const MODE: u8>(
    m_sl: &[u8],
    sh_sl: &[u8],
    dm_sl: &[u8],
    t_sl: &mut [f32],
    lat_sl: &mut [f32],
    fast_sl: &mut [i32],
    fast_hi_sl: &mut [i32],
    x0: usize,
    y: usize,
    gw: usize,
    n: usize,
    bh: u32,
    bq_neg_mask: u128,
    empty_no_phase: bool,
    has_dm: bool,
    clean: f64,
    draught: f64,
    rs_in: u32,
    nf: &mut usize,
    oob_up: &mut u32,
    oob_cur: &mut u32,
    oob_dn: &mut u32,
) -> u32 {
    unsafe {
        let m_ptr = m_sl.as_ptr();
        let t_ptr = t_sl.as_mut_ptr();
        let lat_ptr = lat_sl.as_mut_ptr();
        let kp_p = &raw const KP as *const f32;
        let ic_p = &raw const IC as *const f32;
        let hc_p = &raw const HC as *const f32;
        let src_p = &raw const SRC as *const f32;
        let pow_p = &raw const POW as *const f32;
        let liq_p = &raw const LIQ as *const u8;
        let i0 = y * gw + x0;
        let mut rs = rs_in;
        let mut ou = *oob_up;
        let mut oc = *oob_cur;
        let mut od = *oob_dn;
        let mut nf_loc = *nf;
        let mut cur_t = *t_ptr.add(i0) as f64;
        let mut cur_v = *m_ptr.add(i0);
        for c in 0..4usize {
            let i = i0 + c;
            let v = cur_v;
            let mut t = cur_t;
            if oc == 0 && !mat_has_flag(v, FL_BQ) {
                oc = 1;
            }
            let src = *src_p.add(v as usize) as f64;
            if src != 0.0 && src == src {
                let pw = *pow_p.add(v as usize) as f64;
                if pw < 0.0 {
                    if t > src {
                        let f = (src - t) * (*hc_p.add(v as usize) as f64);
                        t += (if f > pw { f } else { pw }) * (*ic_p.add(v as usize) as f64);
                    }
                } else {
                    let mut d = if v == FIRE && (sl_g(sh_sl, i) as f64) >= clean { 900.0 } else { src };
                    if has_dm && sl_g(dm_sl, i) != 0 {
                        d = draught;
                    }
                    if t < d {
                        let f = (d - t) * (*hc_p.add(v as usize) as f64);
                        t += (if f < pw { f } else { pw }) * (*ic_p.add(v as usize) as f64);
                    }
                }
            } else if v == EMPTY {
                let mut up = i - gw;
                if (*m_ptr.add(up) == EMPTY && t > *t_ptr.add(up) as f64 + 0.5)
                    || (*m_ptr.add(up - 1) == EMPTY && t > *t_ptr.add(up - 1) as f64 + 0.5)
                    || (*m_ptr.add(up + 1) == EMPTY && t > *t_ptr.add(up + 1) as f64 + 0.5)
                {
                    if rng_lt_val::<MODE>(&mut rs, 1288490189) {
                        up = if rng_lt_val::<MODE>(&mut rs, 0x8000_0000) { up - 1 } else { up + 1 };
                    }
                    if *m_ptr.add(up) == EMPTY && t > *t_ptr.add(up) as f64 + 0.5 && rng_lt_val::<MODE>(&mut rs, 3006477108) {
                        let d = *t_ptr.add(up) as f64;
                        let sw = t as f32;
                        *t_ptr.add(up) = sw;
                        if ou == 0 && sw.to_bits() > bh {
                            ou = if empty_no_phase { ((sw.to_bits() & 0x7fff_ffff) > 0x4cbe_bc20) as u32 } else { 1 };
                        }
                        t = d;
                    }
                }
                let dn = i + gw;
                if *m_ptr.add(dn) == EMPTY && t < *t_ptr.add(dn) as f64 - 0.5 && rng_lt_val::<MODE>(&mut rs, 3006477108) {
                    let d = *t_ptr.add(dn) as f64;
                    let sw = t as f32;
                    *t_ptr.add(dn) = sw;
                    if od == 0 && sw.to_bits() > bh {
                        od = if empty_no_phase { ((sw.to_bits() & 0x7fff_ffff) > 0x4cbe_bc20) as u32 } else { 1 };
                    }
                    t = d;
                }
                let rt = i + 1;
                if *m_ptr.add(rt) == EMPTY
                    && (t > *t_ptr.add(rt) as f64 + 0.5 || t < *t_ptr.add(rt) as f64 - 0.5)
                    && rng_lt_val::<MODE>(&mut rs, 1288490189)
                {
                    let d = *t_ptr.add(rt) as f64;
                    let sw = t as f32;
                    *t_ptr.add(rt) = sw;
                    if oc == 0 && sw.to_bits() > bh {
                        oc = if empty_no_phase { ((sw.to_bits() & 0x7fff_ffff) > 0x4cbe_bc20) as u32 } else { 1 };
                    }
                    t = d;
                }
            } else if *liq_p.add(v as usize) != 0 {
                let up = i - gw;
                if *m_ptr.add(up) == v && t > *t_ptr.add(up) as f64 + 1.0 {
                    let hit = if v == LAVA {
                        rng_lt_val::<MODE>(&mut rs, 42949673)
                    } else {
                        rng_lt_val::<MODE>(&mut rs, 1073741824)
                    };
                    if hit {
                        let d = *t_ptr.add(up) as f64;
                        let sw = t as f32;
                        *t_ptr.add(up) = sw;
                        ou |= (sw.to_bits() > bh) as u32;
                        t = d;
                        let l_up = js_f32(*lat_ptr.add(up));
                        let l_i = js_f32(*lat_ptr.add(i));
                        *lat_ptr.add(up) = l_i;
                        *lat_ptr.add(i) = l_up;
                        if (l_i.to_bits() << 1) != 0 { ou = 1; }
                        if (l_up.to_bits() << 1) != 0 { oc = 1; }
                    }
                }
            }
            let icv = *ic_p.add(v as usize) as f64;
            let k_row = (v as usize) << MAT_SHIFT;
            let j_rt = i + 1;
            let w_rt = *m_ptr.add(j_rt);
            let mut tr = *t_ptr.add(j_rt) as f64;
            let d_rt = tr - t;
            if d_rt.abs() > 0.05 {
                let f = *kp_p.add((k_row | w_rt as usize) & 16383) as f64 * d_rt;
                t += f * icv;
                let nt = (tr - f * (*ic_p.add(w_rt as usize) as f64)) as f32;
                tr = nt as f64;
                if c == 3 {
                    *t_ptr.add(j_rt) = nt;
                }
                if oc == 0 && nt.to_bits() > bh {
                    oc = check_oob(w_rt, nt.to_bits(), bh, bq_neg_mask, empty_no_phase);
                }
            }
            if v == METAL && w_rt == METAL {
                if nf_loc < n { sl_s(fast_sl, nf_loc, i as i32); } else { sl_s(fast_hi_sl, nf_loc - n, i as i32); }
                nf_loc += 1;
            }
            let j_dn = i + gw;
            let td = *t_ptr.add(j_dn) as f64;
            let d_dn = td - t;
            if d_dn.abs() > 0.05 {
                let w_dn = *m_ptr.add(j_dn);
                let f = *kp_p.add((k_row | w_dn as usize) & 16383) as f64 * d_dn;
                t += f * icv;
                let nb = (td - f * (*ic_p.add(w_dn as usize) as f64)) as f32;
                *t_ptr.add(j_dn) = nb;
                if od == 0 && nb.to_bits() > bh {
                    od = check_oob(w_dn, nb.to_bits(), bh, bq_neg_mask, empty_no_phase);
                }
            }
            if v == METAL && *m_ptr.add(j_dn) == METAL {
                if nf_loc < n { sl_s(fast_sl, nf_loc, -(i as i32) - 1); } else { sl_s(fast_hi_sl, nf_loc - n, -(i as i32) - 1); }
                nf_loc += 1;
            }
            let st = t as f32;
            *t_ptr.add(i) = st;
            if oc == 0 && st.to_bits() > bh {
                oc = check_oob(v, st.to_bits(), bh, bq_neg_mask, empty_no_phase);
            }
            cur_t = tr;
            cur_v = w_rt;
        }
        *nf = nf_loc;
        *oob_up = ou;
        *oob_cur = oc;
        *oob_dn = od;
        rs
    }
}
#[inline(never)]
#[allow(clippy::too_many_arguments)]
fn heat_edge_word_mode<const MODE: u8>(
    m_sl: &[u8],
    sh_sl: &[u8],
    dm_sl: &[u8],
    t_sl: &mut [f32],
    lat_sl: &mut [f32],
    fast_sl: &mut [i32],
    fast_hi_sl: &mut [i32],
    x0: usize,
    y: usize,
    gw: usize,
    gw1: usize,
    gh1: usize,
    n: usize,
    a_mb: f64,
    bh: u32,
    bq_neg_mask: u128,
    empty_no_phase: bool,
    has_dm: bool,
    clean: f64,
    draught: f64,
    rs_in: u32,
    nf: &mut usize,
    oob_up: &mut u32,
    oob_cur: &mut u32,
    oob_dn: &mut u32,
) -> u32 {
    unsafe {
        let m_ptr = m_sl.as_ptr();
        let t_ptr = t_sl.as_mut_ptr();
        let lat_ptr = lat_sl.as_mut_ptr();
        let kp_p = &raw const KP as *const f32;
        let ic_p = &raw const IC as *const f32;
        let hc_p = &raw const HC as *const f32;
        let bk_p = &raw const BK as *const f32;
        let src_p = &raw const SRC as *const f32;
        let pow_p = &raw const POW as *const f32;
        let liq_p = &raw const LIQ as *const u8;
        let row = y * gw;
        let mut rs = rs_in;
        let mut ou = *oob_up;
        let mut oc = *oob_cur;
        let mut od = *oob_dn;
        let mut nf_loc = *nf;
        for c in 0..4usize {
            let x = x0 + c;
            let i = row + x;
            let v = *m_ptr.add(i);
            let mut t = *t_ptr.add(i) as f64;
            if oc == 0 && !mat_has_flag(v, FL_BQ) {
                oc = 1;
            }
            let src = *src_p.add(v as usize) as f64;
            if src != 0.0 && src == src {
                let pw = *pow_p.add(v as usize) as f64;
                if pw < 0.0 {
                    if t > src {
                        let f = (src - t) * (*hc_p.add(v as usize) as f64);
                        t += (if f > pw { f } else { pw }) * (*ic_p.add(v as usize) as f64);
                    }
                } else {
                    let mut d = if v == FIRE && (sl_g(sh_sl, i) as f64) >= clean { 900.0 } else { src };
                    if has_dm && sl_g(dm_sl, i) != 0 {
                        d = draught;
                    }
                    if t < d {
                        let f = (d - t) * (*hc_p.add(v as usize) as f64);
                        t += (if f < pw { f } else { pw }) * (*ic_p.add(v as usize) as f64);
                    }
                }
            } else if v == EMPTY {
                if y > 0 {
                    let mut up = i - gw;
                    if x > 0 && x < gw1 {
                        if (*m_ptr.add(up) == EMPTY && t > *t_ptr.add(up) as f64 + 0.5)
                            || (*m_ptr.add(up - 1) == EMPTY && t > *t_ptr.add(up - 1) as f64 + 0.5)
                            || (*m_ptr.add(up + 1) == EMPTY && t > *t_ptr.add(up + 1) as f64 + 0.5)
                        {
                            if rng_lt_val::<MODE>(&mut rs, 1288490189) {
                                up = if rng_lt_val::<MODE>(&mut rs, 0x8000_0000) { up - 1 } else { up + 1 };
                            }
                            if *m_ptr.add(up) == EMPTY && t > *t_ptr.add(up) as f64 + 0.5 && rng_lt_val::<MODE>(&mut rs, 3006477108) {
                                let d = *t_ptr.add(up) as f64;
                                let sw = t as f32;
                                *t_ptr.add(up) = sw;
                                if ou == 0 && sw.to_bits() > bh {
                                    ou = if empty_no_phase { ((sw.to_bits() & 0x7fff_ffff) > 0x4cbe_bc20) as u32 } else { 1 };
                                }
                                t = d;
                            }
                        }
                    } else if *m_ptr.add(up) == EMPTY && t > *t_ptr.add(up) as f64 + 0.5 && rng_lt_val::<MODE>(&mut rs, 3006477108) {
                        let d = *t_ptr.add(up) as f64;
                        let sw = t as f32;
                        *t_ptr.add(up) = sw;
                        if ou == 0 && sw.to_bits() > bh {
                            ou = if empty_no_phase { ((sw.to_bits() & 0x7fff_ffff) > 0x4cbe_bc20) as u32 } else { 1 };
                        }
                        t = d;
                    }
                }
                if y < gh1 {
                    let dn = i + gw;
                    if *m_ptr.add(dn) == EMPTY && t < *t_ptr.add(dn) as f64 - 0.5 && rng_lt_val::<MODE>(&mut rs, 3006477108) {
                        let d = *t_ptr.add(dn) as f64;
                        let sw = t as f32;
                        *t_ptr.add(dn) = sw;
                        if od == 0 && sw.to_bits() > bh {
                            od = if empty_no_phase { ((sw.to_bits() & 0x7fff_ffff) > 0x4cbe_bc20) as u32 } else { 1 };
                        }
                        t = d;
                    }
                }
                if x < gw1 {
                    let rt = i + 1;
                    if *m_ptr.add(rt) == EMPTY
                        && (t > *t_ptr.add(rt) as f64 + 0.5 || t < *t_ptr.add(rt) as f64 - 0.5)
                        && rng_lt_val::<MODE>(&mut rs, 1288490189)
                    {
                        let d = *t_ptr.add(rt) as f64;
                        let sw = t as f32;
                        *t_ptr.add(rt) = sw;
                        if oc == 0 && sw.to_bits() > bh {
                            oc = if empty_no_phase { ((sw.to_bits() & 0x7fff_ffff) > 0x4cbe_bc20) as u32 } else { 1 };
                        }
                        t = d;
                    }
                }
            } else if *liq_p.add(v as usize) != 0 && y > 0 {
                let up = i - gw;
                if *m_ptr.add(up) == v && t > *t_ptr.add(up) as f64 + 1.0 {
                    let hit = if v == LAVA {
                        rng_lt_val::<MODE>(&mut rs, 42949673)
                    } else {
                        rng_lt_val::<MODE>(&mut rs, 1073741824)
                    };
                    if hit {
                        let d = *t_ptr.add(up) as f64;
                        let sw = t as f32;
                        *t_ptr.add(up) = sw;
                        ou |= (sw.to_bits() > bh) as u32;
                        t = d;
                        let l_up = js_f32(*lat_ptr.add(up));
                        let l_i = js_f32(*lat_ptr.add(i));
                        *lat_ptr.add(up) = l_i;
                        *lat_ptr.add(i) = l_up;
                        if (l_i.to_bits() << 1) != 0 { ou = 1; }
                        if (l_up.to_bits() << 1) != 0 { oc = 1; }
                    }
                }
            }
            let icv = *ic_p.add(v as usize) as f64;
            let k_row = (v as usize) << MAT_SHIFT;
            if x < gw1 {
                let j = i + 1;
                let tj = *t_ptr.add(j) as f64;
                let d = tj - t;
                if d.abs() > 0.05 {
                    let w = *m_ptr.add(j);
                    let f = *kp_p.add((k_row | w as usize) & 16383) as f64 * d;
                    t += f * icv;
                    let nt = (tj - f * (*ic_p.add(w as usize) as f64)) as f32;
                    *t_ptr.add(j) = nt;
                    if oc == 0 && nt.to_bits() > bh {
                        oc = check_oob(w, nt.to_bits(), bh, bq_neg_mask, empty_no_phase);
                    }
                }
                if v == METAL && *m_ptr.add(j) == METAL {
                    if nf_loc < n { sl_s(fast_sl, nf_loc, i as i32); } else { sl_s(fast_hi_sl, nf_loc - n, i as i32); }
                    nf_loc += 1;
                }
            }
            if y < gh1 {
                let j = i + gw;
                let tj = *t_ptr.add(j) as f64;
                let d = tj - t;
                if d.abs() > 0.05 {
                    let w = *m_ptr.add(j);
                    let f = *kp_p.add((k_row | w as usize) & 16383) as f64 * d;
                    t += f * icv;
                    let nt = (tj - f * (*ic_p.add(w as usize) as f64)) as f32;
                    *t_ptr.add(j) = nt;
                    if od == 0 && nt.to_bits() > bh {
                        od = check_oob(w, nt.to_bits(), bh, bq_neg_mask, empty_no_phase);
                    }
                }
                if v == METAL && *m_ptr.add(j) == METAL {
                    if nf_loc < n { sl_s(fast_sl, nf_loc, -(i as i32) - 1); } else { sl_s(fast_hi_sl, nf_loc - n, -(i as i32) - 1); }
                    nf_loc += 1;
                }
            }
            if x == 0 || x == gw1 || y == 0 || y == gh1 {
                t += *bk_p.add(v as usize) as f64 * (a_mb - t) * icv;
            }
            let st = t as f32;
            *t_ptr.add(i) = st;
            if oc == 0 && st.to_bits() > bh {
                oc = check_oob(v, st.to_bits(), bh, bq_neg_mask, empty_no_phase);
            }
        }
        *nf = nf_loc;
        *oob_up = ou;
        *oob_cur = oc;
        *oob_dn = od;
        rs
    }
}
#[inline(never)]
#[allow(clippy::too_many_arguments)]
fn heat_scalar_word_sl(
    m_sl: &[u8],
    sh_sl: &[u8],
    dm_sl: &[u8],
    t_sl: &mut [f32],
    lat_sl: &mut [f32],
    fast_sl: &mut [i32],
    fast_hi_sl: &mut [i32],
    x0: usize,
    y: usize,
    gw: usize,
    gw1: usize,
    gh1: usize,
    n: usize,
    a_mb: f64,
    bh: u32,
    bq_mask: u128,
    bq_neg_mask: u128,
    empty_no_phase: bool,
    has_dm: bool,
    clean: f64,
    draught: f64,
    rng: &mut LocalRng,
    nf: &mut usize,
    oob_up: &mut u32,
    oob_cur: &mut u32,
    oob_dn: &mut u32,
) {
    if rng.mode == 1 || rng.mode == 2 {
        if x0 > 0 && x0 + 4 < gw && y > 0 && y < gh1 {
            rng.state = if rng.mode == 1 {
                heat_scalar_int_word_mode::<1>(
                    m_sl, sh_sl, dm_sl, t_sl, lat_sl, fast_sl, fast_hi_sl,
                    x0, y, gw, n, bh, bq_neg_mask, empty_no_phase, has_dm, clean, draught,
                    rng.state, nf, oob_up, oob_cur, oob_dn,
                )
            } else {
                heat_scalar_int_word_mode::<2>(
                    m_sl, sh_sl, dm_sl, t_sl, lat_sl, fast_sl, fast_hi_sl,
                    x0, y, gw, n, bh, bq_neg_mask, empty_no_phase, has_dm, clean, draught,
                    rng.state, nf, oob_up, oob_cur, oob_dn,
                )
            };
        } else {
            rng.state = if rng.mode == 1 {
                heat_edge_word_mode::<1>(
                    m_sl, sh_sl, dm_sl, t_sl, lat_sl, fast_sl, fast_hi_sl,
                    x0, y, gw, gw1, gh1, n, a_mb, bh, bq_neg_mask, empty_no_phase, has_dm, clean, draught,
                    rng.state, nf, oob_up, oob_cur, oob_dn,
                )
            } else {
                heat_edge_word_mode::<2>(
                    m_sl, sh_sl, dm_sl, t_sl, lat_sl, fast_sl, fast_hi_sl,
                    x0, y, gw, gw1, gh1, n, a_mb, bh, bq_neg_mask, empty_no_phase, has_dm, clean, draught,
                    rng.state, nf, oob_up, oob_cur, oob_dn,
                )
            };
        }
        return;
    }
    let mut k = 0usize;
    while k < 4 {
        heat_scalar_cell_sl(
            m_sl, sh_sl, dm_sl, t_sl, lat_sl, fast_sl, fast_hi_sl,
            x0 + k, y, gw, gw1, gh1, n, a_mb, bh, bq_mask, bq_neg_mask,
            empty_no_phase, has_dm, clean, draught, rng, nf,
            oob_up, oob_cur, oob_dn,
        );
        k += 1;
    }
}
#[inline(never)]
#[allow(clippy::too_many_arguments)]
fn heat_scalar_cell_sl(
    m_sl: &[u8],
    sh_sl: &[u8],
    dm_sl: &[u8],
    t_sl: &mut [f32],
    lat_sl: &mut [f32],
    fast_sl: &mut [i32],
    fast_hi_sl: &mut [i32],
    x: usize,
    y: usize,
    gw: usize,
    gw1: usize,
    gh1: usize,
    n: usize,
    a_mb: f64,
    bh: u32,
    bq_mask: u128,
    bq_neg_mask: u128,
    empty_no_phase: bool,
    has_dm: bool,
    clean: f64,
    draught: f64,
    rng: &mut LocalRng,
    nf: &mut usize,
    oob_up: &mut u32,
    oob_cur: &mut u32,
    oob_dn: &mut u32,
) {
    unsafe {
        let kp_p = &raw const KP as *const f32;
        let ic_p = &raw const IC as *const f32;
        let hc_p = &raw const HC as *const f32;
        let bk_p = &raw const BK as *const f32;
        let src_p = &raw const SRC as *const f32;
        let pow_p = &raw const POW as *const f32;
        let liq_p = &raw const LIQ as *const u8;
        let i = y * gw + x;
        let v = sl_g(m_sl, i);
        let mut t = sl_g(t_sl, i) as f64;
        let bh_cur = if rng.mode == 0 { BAND_HI32 } else { bh };
        if *oob_cur == 0 && !mat_in_mask(v, bq_mask) {
            *oob_cur = 1;
        }
        let src = *src_p.add(v as usize) as f64;
        if src != 0.0 && src == src {
            let pw = *pow_p.add(v as usize) as f64;
            if pw < 0.0 {
                if t > src {
                    let f = (src - t) * (*hc_p.add(v as usize) as f64);
                    t += (if f > pw { f } else { pw }) * (*ic_p.add(v as usize) as f64);
                }
            } else {
                let mut d = if v == FIRE && (sl_g(sh_sl, i) as f64) >= clean { 900.0 } else { src };
                if has_dm && sl_g(dm_sl, i) != 0 {
                    d = if rng.mode == 0 { W_DRAUGHT } else { draught };
                }
                if t < d {
                    let f = (d - t) * (*hc_p.add(v as usize) as f64);
                    t += (if f < pw { f } else { pw }) * (*ic_p.add(v as usize) as f64);
                }
            }
        } else if v == EMPTY {
            if y > 0 {
                let mut up = i - gw;
                if x > 0 && x < gw1 {
                    if (sl_g(m_sl, up) == EMPTY && t > sl_g(t_sl, up) as f64 + 0.5)
                        || (sl_g(m_sl, up - 1) == EMPTY && t > sl_g(t_sl, up - 1) as f64 + 0.5)
                        || (sl_g(m_sl, up + 1) == EMPTY && t > sl_g(t_sl, up + 1) as f64 + 0.5)
                    {
                        if rng.lt_03() {
                            up = if rng.lt_05() { up - 1 } else { up + 1 };
                        }
                        if sl_g(m_sl, up) == EMPTY && t > sl_g(t_sl, up) as f64 + 0.5 && rng.lt_07() {
                            let d = sl_g(t_sl, up) as f64;
                            let sw = t as f32;
                            sl_s(t_sl, up, sw);
                            if *oob_up == 0 && sw.to_bits() > bh_cur {
                                *oob_up = if empty_no_phase { ((sw.to_bits() & 0x7fff_ffff) > 0x4cbe_bc20) as u32 } else { 1 };
                            }
                            t = d;
                        }
                    }
                } else if sl_g(m_sl, up) == EMPTY && t > sl_g(t_sl, up) as f64 + 0.5 && rng.lt_07() {
                    let d = sl_g(t_sl, up) as f64;
                    let sw = t as f32;
                    sl_s(t_sl, up, sw);
                    if *oob_up == 0 && sw.to_bits() > bh_cur {
                        *oob_up = if empty_no_phase { ((sw.to_bits() & 0x7fff_ffff) > 0x4cbe_bc20) as u32 } else { 1 };
                    }
                    t = d;
                }
            }
            if y < gh1 {
                let up = i + gw;
                if sl_g(m_sl, up) == EMPTY && t < sl_g(t_sl, up) as f64 - 0.5 && rng.lt_07() {
                    let d = sl_g(t_sl, up) as f64;
                    let sw = t as f32;
                    sl_s(t_sl, up, sw);
                    if *oob_dn == 0 && sw.to_bits() > bh_cur {
                        *oob_dn = if empty_no_phase { ((sw.to_bits() & 0x7fff_ffff) > 0x4cbe_bc20) as u32 } else { 1 };
                    }
                    t = d;
                }
            }
            if x < gw1 {
                let up = i + 1;
                if sl_g(m_sl, up) == EMPTY
                    && (t > sl_g(t_sl, up) as f64 + 0.5 || t < sl_g(t_sl, up) as f64 - 0.5)
                    && rng.lt_03()
                {
                    let d = sl_g(t_sl, up) as f64;
                    let sw = t as f32;
                    sl_s(t_sl, up, sw);
                    if *oob_cur == 0 && sw.to_bits() > bh_cur {
                        *oob_cur = if empty_no_phase { ((sw.to_bits() & 0x7fff_ffff) > 0x4cbe_bc20) as u32 } else { 1 };
                    }
                    t = d;
                }
            }
        } else if *liq_p.add(v as usize) != 0
            && y > 0
            && sl_g(m_sl, i - gw) == v
            && t > sl_g(t_sl, i - gw) as f64 + 1.0
            && (if v == LAVA { rng.lt_01() } else { rng.lt_25() })
        {
            let up = i - gw;
            let d = sl_g(t_sl, up) as f64;
            let sw = t as f32;
            sl_s(t_sl, up, sw);
            *oob_up |= (sw.to_bits() > bh_cur) as u32;
            t = d;
            let l_up = js_f32(sl_g(lat_sl, up));
            let l_i = js_f32(sl_g(lat_sl, i));
            sl_s(lat_sl, up, l_i);
            sl_s(lat_sl, i, l_up);
            if (l_i.to_bits() << 1) != 0 {
                *oob_up = 1;
            }
            if (l_up.to_bits() << 1) != 0 {
                *oob_cur = 1;
            }
        }
        let icv = *ic_p.add(v as usize) as f64;
        if x < gw1 {
            let j = i + 1;
            let tj = sl_g(t_sl, j) as f64;
            let d = tj - t;
            if d > 0.05 || d < -0.05 {
                let w = sl_g(m_sl, j) as usize;
                let f = *kp_p.add((((v as usize) << MAT_SHIFT) | w) & 16383) as f64 * d;
                t += f * icv;
                let nt = (tj - f * (*ic_p.add(w) as f64)) as f32;
                sl_s(t_sl, j, nt);
                if *oob_cur == 0 && nt.to_bits() > bh_cur {
                    *oob_cur = is_oob_cold(w as u8, nt.to_bits(), bh_cur, bq_neg_mask, empty_no_phase);
                }
            }
            if v == METAL && sl_g(m_sl, j) == METAL {
                let k = *nf;
                if k < n {
                    sl_s(fast_sl, k, i as i32);
                } else {
                    sl_s(fast_hi_sl, k - n, i as i32);
                }
                *nf = k + 1;
            }
        }
        if y < gh1 {
            let j = i + gw;
            let tj = sl_g(t_sl, j) as f64;
            let d = tj - t;
            if d > 0.05 || d < -0.05 {
                let w = sl_g(m_sl, j) as usize;
                let f = *kp_p.add((((v as usize) << MAT_SHIFT) | w) & 16383) as f64 * d;
                t += f * icv;
                let nt = (tj - f * (*ic_p.add(w) as f64)) as f32;
                sl_s(t_sl, j, nt);
                if *oob_dn == 0 && nt.to_bits() > bh_cur {
                    *oob_dn = is_oob_cold(w as u8, nt.to_bits(), bh_cur, bq_neg_mask, empty_no_phase);
                }
            }
            if v == METAL && sl_g(m_sl, j) == METAL {
                let k = *nf;
                if k < n {
                    sl_s(fast_sl, k, -(i as i32) - 1);
                } else {
                    sl_s(fast_hi_sl, k - n, -(i as i32) - 1);
                }
                *nf = k + 1;
            }
        }
        if x == 0 || x == gw1 || y == 0 || y == gh1 {
            let amb_cur = if rng.mode == 0 { AMBIENT } else { a_mb };
            t += *bk_p.add(v as usize) as f64 * (amb_cur - t) * icv;
        }
        let st = t as f32;
        sl_s(t_sl, i, st);
        if *oob_cur == 0 && st.to_bits() > bh_cur {
            *oob_cur = is_oob_cold(v, st.to_bits(), bh_cur, bq_neg_mask, empty_no_phase);
        }
    }
}
#[inline(never)]
#[allow(clippy::too_many_arguments)]
fn heat_row_top_sl<const MODE: u8>(
    m_sl: &[u8],
    sh_sl: &[u8],
    dm_sl: &[u8],
    t_sl: &mut [f32],
    lat_sl: &mut [f32],
    fast_sl: &mut [i32],
    fast_hi_sl: &mut [i32],
    gw: usize,
    gh1: usize,
    n: usize,
    a_mb: f64,
    bh: u32,
    bq_mask: u128,
    bq_neg_mask: u128,
    empty_no_phase: bool,
    has_dm: bool,
    clean: f64,
    draught: f64,
    rng: &mut LocalRng,
    nf: &mut usize,
    oob_cur: &mut u32,
    oob_dn: &mut u32,
) {
    unsafe {
        let gw1 = gw - 1;
        let m_ptr = m_sl.as_ptr();
        let t_ptr = t_sl.as_mut_ptr();
        let kp_p = &raw const KP as *const f32;
        let ic_p = &raw const IC as *const f32;
        let bk0 = *(&raw const BK as *const f32) as f64;
        let ic0 = *ic_p as f64;
        let k00 = *kp_p as f64;
        let use_kic = is_pow2_f64(ic0) && k00.abs() > 1e-100 && k00.abs() < 1e100;
        let k00ic = k00 * ic0;
        let mut rs = rng.state;
        let mut oc = *oob_cur;
        let mut od = *oob_dn;
        let mut oob_up_dummy = 0u32;
        let empty_bq = empty_no_phase || mat_has_flag(EMPTY, FL_BQ);
        let mut x = 0usize;
        while x < gw {
            if *m_ptr.add(x) != EMPTY {
                rng.state = rs;
                heat_scalar_cell_sl(
                    m_sl, sh_sl, dm_sl, t_sl, lat_sl, fast_sl, fast_hi_sl,
                    x, 0, gw, gw1, gh1, n, a_mb, bh, bq_mask, bq_neg_mask,
                    empty_no_phase, has_dm, clean, draught, rng, nf,
                    &mut oob_up_dummy, &mut oc, &mut od,
                );
                rs = rng.state;
                x += 1;
                continue;
            }
            if oc == 0 && !empty_bq {
                oc = 1;
            }
            let mut t = *t_ptr.add(x) as f64;
            let dn = x + gw;
            let wn = *m_ptr.add(dn) as usize;
            let mut td = *t_ptr.add(dn) as f64;
            let mut dn_dirty = false;
            if wn == 0 && t < td - 0.5 && rng_lt_val::<MODE>(&mut rs, 3006477108) {
                let sw = t as f32;
                t = td;
                td = sw as f64;
                dn_dirty = true;
            }
            if x < gw1 {
                let rt = x + 1;
                let wr = *m_ptr.add(rt) as usize;
                let mut tr = *t_ptr.add(rt) as f64;
                let mut rt_dirty = false;
                if wr == 0 && ((t > tr + 0.5) | (t < tr - 0.5)) && rng_lt_val::<MODE>(&mut rs, 1288490189) {
                    let sw = t as f32;
                    t = tr;
                    tr = sw as f64;
                    rt_dirty = true;
                }
                let d = tr - t;
                if d.abs() > 0.05 {
                    if wr == 0 {
                        let df = if use_kic { k00ic * d } else { (k00 * d) * ic0 };
                        t += df;
                        tr = (tr - df) as f32 as f64;
                    } else {
                        let f = *kp_p.add(wr) as f64 * d;
                        t += f * ic0;
                        tr = (tr - f * (*ic_p.add(wr) as f64)) as f32 as f64;
                    }
                    rt_dirty = true;
                }
                if rt_dirty {
                    let nt = tr as f32;
                    *t_ptr.add(rt) = nt;
                    if oc == 0 && nt.to_bits() > bh {
                        oc = check_oob(wr as u8, nt.to_bits(), bh, bq_neg_mask, empty_no_phase);
                    }
                }
            }
            let d = td - t;
            if d.abs() > 0.05 {
                if wn == 0 {
                    let df = if use_kic { k00ic * d } else { (k00 * d) * ic0 };
                    t += df;
                    td = (td - df) as f32 as f64;
                } else {
                    let f = *kp_p.add(wn) as f64 * d;
                    t += f * ic0;
                    td = (td - f * (*ic_p.add(wn) as f64)) as f32 as f64;
                }
                dn_dirty = true;
            }
            if dn_dirty {
                let nb = td as f32;
                *t_ptr.add(dn) = nb;
                if od == 0 && nb.to_bits() > bh {
                    od = check_oob(wn as u8, nb.to_bits(), bh, bq_neg_mask, empty_no_phase);
                }
            }
            t += bk0 * (a_mb - t) * ic0;
            let st = t as f32;
            *t_ptr.add(x) = st;
            oc |= if empty_no_phase {
                ((st.to_bits() & 0x7fff_ffff) > 0x4cbe_bc20) as u32
            } else {
                (st.to_bits() > bh) as u32
            };
            x += 1;
        }
        rng.state = rs;
        *oob_cur = oc;
        *oob_dn = od;
    }
}
#[inline(never)]
#[allow(clippy::too_many_arguments)]
fn heat_row_bot_sl(
    m_sl: &[u8],
    sh_sl: &[u8],
    dm_sl: &[u8],
    t_sl: &mut [f32],
    lat_sl: &mut [f32],
    fast_sl: &mut [i32],
    fast_hi_sl: &mut [i32],
    gw: usize,
    gh1: usize,
    n: usize,
    a_mb: f64,
    bh: u32,
    bq_mask: u128,
    bq_neg_mask: u128,
    empty_no_phase: bool,
    has_dm: bool,
    clean: f64,
    draught: f64,
    rng: &mut LocalRng,
    nf: &mut usize,
    oob_up: &mut u32,
    oob_cur: &mut u32,
) {
    unsafe {
        let gw1 = gw - 1;
        let row = gh1 * gw;
        let m_ptr = m_sl.as_ptr();
        let t_ptr = t_sl.as_mut_ptr();
        let kp_p = &raw const KP as *const f32;
        let ic_p = &raw const IC as *const f32;
        let bk_p = &raw const BK as *const f32;
        let mut oc = *oob_cur;
        let mut oob_dn_dummy = 0u32;
        let mut x = 0usize;
        while x < gw {
            let i = row + x;
            let v = *m_ptr.add(i);
            if !mat_has_flag(v, FL_SOLID_SIMPLE) {
                heat_scalar_cell_sl(
                    m_sl, sh_sl, dm_sl, t_sl, lat_sl, fast_sl, fast_hi_sl,
                    x, gh1, gw, gw1, gh1, n, a_mb, bh, bq_mask, bq_neg_mask,
                    empty_no_phase, has_dm, clean, draught, rng, nf,
                    oob_up, &mut oc, &mut oob_dn_dummy,
                );
                x += 1;
                continue;
            }
            if oc == 0 && !mat_has_flag(v, FL_BQ) {
                oc = 1;
            }
            let mut t = *t_ptr.add(i) as f64;
            let icv = *ic_p.add(v as usize) as f64;
            if x < gw1 {
                let j = i + 1;
                let tj = *t_ptr.add(j) as f64;
                let d = tj - t;
                if d.abs() > 0.05 {
                    let w = *m_ptr.add(j) as usize;
                    let f = *kp_p.add((((v as usize) << MAT_SHIFT) | w) & 16383) as f64 * d;
                    t += f * icv;
                    let nt = (tj - f * (*ic_p.add(w) as f64)) as f32;
                    *t_ptr.add(j) = nt;
                    if oc == 0 && nt.to_bits() > bh {
                        oc = check_oob(w as u8, nt.to_bits(), bh, bq_neg_mask, empty_no_phase);
                    }
                }
            }
            t += *bk_p.add(v as usize) as f64 * (a_mb - t) * icv;
            let st = t as f32;
            *t_ptr.add(i) = st;
            if oc == 0 && st.to_bits() > bh {
                oc = check_oob(v, st.to_bits(), bh, bq_neg_mask, empty_no_phase);
            }
            x += 1;
        }
        *oob_cur = oc;
    }
}
fn heat_step(g: &G) {
    let gw = g.gw as usize;
    let gh = g.gh as usize;
    let n = g.n as usize;
    let gw1 = gw - 1;
    let gh1 = gh - 1;
    let a_mb = unsafe { AMBIENT };
    let ab = unsafe { AMB32 };
    let iq_mask = unsafe { IQ_MASK };
    let bq_mask = unsafe { BQ_MASK };
    let bq_neg_mask = unsafe { BQ_NEG_MASK };
    let empty_no_phase = unsafe { EMPTY_NO_PHASE };
    let no_conv_mask = unsafe { NO_CONV_MASK };
    let solid_simple_mask = unsafe { SOLID_SIMPLE_MASK };
    let bh = unsafe { BAND_HI32 };
    let airw = unsafe { AIRW };
    let (k00, ic0, use_kic0, k00ic, kic0_ok) = unsafe {
        let k = *KP.get_unchecked(0) as f64;
        let ic = *IC.get_unchecked(0) as f64;
        let kic = k * ic;
        (
            k,
            ic,
            is_pow2_f64(ic) && k.abs() > 1e-100 && k.abs() < 1e100,
            kic,
            k.is_finite() && ic.is_finite() && kic >= 0.0 && kic <= 0.05,
        )
    };
    #[cfg(target_feature = "simd128")]
    let (iq_v, bq_v, bq_neg_v, solid_simple_v, bh_v, e9_v, ab_v, quiet_v) = (
        mask_to_v128(iq_mask),
        mask_to_v128(bq_mask),
        mask_to_v128(bq_neg_mask),
        mask_to_v128(solid_simple_mask),
        u32x4_splat(bh),
        f32x4_splat(1.0e9),
        i32x4_splat(ab as i32),
        f32x4_splat(QUIET_DIFF),
    );

    // The heat pass reads its neighbours live, so it only needs one flag per row for phase changes.
    let mut nf: usize = 0;
    {
        let m_sl = unsafe { core::slice::from_raw_parts(g.m.p as *const u8, n) };
        let m32_sl = unsafe { core::slice::from_raw_parts(g.m32.p as *const u32, n >> 2) };
        let aux_sl = unsafe { core::slice::from_raw_parts(g.aux.p as *const u8, n) };
        let sh_sl = unsafe { core::slice::from_raw_parts(g.sh.p as *const u8, n) };
        let dm_sl = unsafe { core::slice::from_raw_parts(g.dmask.p as *const u8, n) };
        let hm_sl = unsafe { core::slice::from_raw_parts_mut(g.hm.p, n) };
        let ha_sl = unsafe { core::slice::from_raw_parts_mut(g.ha.p, n) };
        let hs_sl = unsafe { core::slice::from_raw_parts_mut(g.hs.p, n) };
        let t_sl = unsafe { core::slice::from_raw_parts_mut(g.t.p, n) };
        let lat_sl = unsafe { core::slice::from_raw_parts_mut(g.lat.p, n) };
        let fast_sl = unsafe { core::slice::from_raw_parts_mut(g.fast.p, n) };
        let fast_hi_sl = unsafe { core::slice::from_raw_parts_mut(g.fast_hi.p, n) };
        let may_sl = unsafe { core::slice::from_raw_parts_mut(g.may_phase.p, gh) };
        let has_dm = g.has_dmask;
        let clean = unsafe { CLEAN };
        let draught = unsafe { W_DRAUGHT };
        let mut rng = LocalRng::load();
        let pure_s1 = rng.mode != 0;
        // 1) Recount material changes (32-byte XOR skip) before any neighbour exchanges heat.
        heat_recount_pass(m_sl, aux_sl, sh_sl, hm_sl, ha_sl, hs_sl, t_sl, lat_sl, n);
        // 2) Zero-branch per-row lat scan into may_sl[y]
        heat_lat_scan_pass(lat_sl, may_sl, gw, gh);
        for y in 0..gh {
            let row = y * gw;
            let mut oob_up: u32 = 0;
            let mut oob_cur: u32 = unsafe { sl_g(may_sl, y) } as u32;
            let mut oob_dn: u32 = 0;
            if y == 0 && pure_s1 && airw && gh > 1 && (rng.mode == 1 || rng.mode == 2) {
                if rng.mode == 1 {
                    heat_row_top_sl::<1>(
                        m_sl, sh_sl, dm_sl, t_sl, lat_sl, fast_sl, fast_hi_sl,
                        gw, gh1, n, a_mb, bh, bq_mask, bq_neg_mask,
                        empty_no_phase, has_dm, clean, draught, &mut rng, &mut nf,
                        &mut oob_cur, &mut oob_dn,
                    );
                } else {
                    heat_row_top_sl::<2>(
                        m_sl, sh_sl, dm_sl, t_sl, lat_sl, fast_sl, fast_hi_sl,
                        gw, gh1, n, a_mb, bh, bq_mask, bq_neg_mask,
                        empty_no_phase, has_dm, clean, draught, &mut rng, &mut nf,
                        &mut oob_cur, &mut oob_dn,
                    );
                }
                if oob_cur != 0 {
                    unsafe { sl_s(may_sl, 0, 1) };
                }
                if oob_dn != 0 {
                    unsafe { sl_s(may_sl, 1, 1) };
                }
                continue;
            }
            if y == gh1 && pure_s1 && gh > 1 {
                heat_row_bot_sl(
                    m_sl, sh_sl, dm_sl, t_sl, lat_sl, fast_sl, fast_hi_sl,
                    gw, gh1, n, a_mb, bh, bq_mask, bq_neg_mask,
                    empty_no_phase, has_dm, clean, draught, &mut rng, &mut nf,
                    &mut oob_up, &mut oob_cur,
                );
                if oob_cur != 0 {
                    unsafe { sl_s(may_sl, gh1, 1) };
                }
                if oob_up != 0 {
                    unsafe { sl_s(may_sl, gh1 - 1, 1) };
                }
                continue;
            }
            #[cfg(target_feature = "simd128")]
            if pure_s1 && y > 0 && y < gh1 && gw >= 24 && (gw & 3) == 0 {
                macro_rules! int_word {
                    ($wi:expr, $wx:expr) => {{
                        let wi = $wi;
                        let wx = $wx;
                        let wq = unsafe { sl_g(m32_sl, wi >> 2) };
                        let tv = unsafe { v128_load_sl(t_sl, wi) };
                        let is_amb = i32x4_all_true(i32x4_eq(tv, ab_v))
                            && (unsafe { word_flags(wq) } & FL_AQ) != 0
                            && unsafe { sl_g(t_sl, wi + 4) }.to_bits() == ab
                            && unsafe { word_t_amb(t_sl, wi + gw, ab) }
                            && unsafe { word_t_amb(t_sl, wi - gw, ab) }
                            && unsafe { sl_g(t_sl, wi - gw - 1) }.to_bits() == ab
                            && unsafe { sl_g(t_sl, wi - gw + 4) }.to_bits() == ab;
                        if !is_amb {
                            let (bv, dr, maybe_idle) = unsafe {
                                let rv = v128_load_sl(t_sl, wi + 1);
                                let bv = v128_load_sl(t_sl, wi + gw);
                                let dr = f32x4_abs(f32x4_sub(rv, tv));
                                let db = f32x4_abs(f32x4_sub(bv, tv));
                                let mi = i32x4_all_true(v128_and(f32x4_le(dr, quiet_v), f32x4_le(db, quiet_v)));
                                (bv, dr, mi)
                            };
                            if wq == 0 && airw {
                                if maybe_idle
                                    && unsafe { mat_has_flag(EMPTY, FL_IQ) }
                                    && idle_word_sl(m_sl, t_sl, wi, gw, 0, no_conv_mask, unsafe { &LIQ }, tv)
                                {
                                    if oob_cur == 0 {
                                        let ok = if empty_no_phase {
                                            i32x4_all_true(u32x4_le(f32x4_abs(tv), e9_v))
                                        } else {
                                            (unsafe { mat_has_flag(EMPTY, FL_BQ) }) && i32x4_all_true(u32x4_le(tv, bh_v))
                                        };
                                        if !ok {
                                            oob_cur = 1;
                                        }
                                    }
                                } else {
                                    if oob_cur == 0 && !empty_no_phase && !unsafe { mat_has_flag(EMPTY, FL_BQ) } {
                                        oob_cur = 1;
                                    }
                                    air_word_sl::<false>(
                                        m_sl, m32_sl, t_sl, wi, gw, unsafe { &KP }, unsafe { &IC },
                                        k00, ic0, use_kic0, k00ic, kic0_ok, bh, &mut rng,
                                        tv, bv, dr,
                                        &mut oob_up, &mut oob_cur, &mut oob_dn,
                                    );
                                }
                            } else {
                                let wf = unsafe { word_flags(wq) };
                                if maybe_idle
                                    && (wf & FL_IQ) != 0
                                    && idle_word_sl(m_sl, t_sl, wi, gw, wq, no_conv_mask, unsafe { &LIQ }, tv)
                                {
                                    if oob_cur == 0 {
                                        let ok = if i32x4_all_true(u32x4_le(tv, bh_v)) {
                                            (wf & FL_BQ) != 0
                                        } else {
                                            (wf & FL_BQ_NEG) != 0 && i32x4_all_true(u32x4_le(f32x4_abs(tv), bh_v))
                                        };
                                        if !ok {
                                            oob_cur = 1;
                                        }
                                    }
                                } else if (wf & FL_SOLID_SIMPLE) != 0 {
                                    if oob_cur == 0 && (wf & FL_BQ) == 0 {
                                        oob_cur = 1;
                                    }
                                    solid_word_sl(
                                        m_sl, m32_sl, t_sl, wi, gw, wq, unsafe { &KP }, unsafe { &IC }, bh,
                                        tv, bv, dr,
                                        &mut oob_cur, &mut oob_dn,
                                    );
                                } else if airw && (wf & FL_AIR_SOLID) != 0 && (rng.mode == 1 || rng.mode == 2) {
                                    if oob_cur == 0 && (wf & FL_BQ) == 0 {
                                        oob_cur = 1;
                                    }
                                    unsafe {
                                        mix_air_solid_word_sl(
                                            m_sl.as_ptr(), m_sl.len(), t_sl.as_mut_ptr(), t_sl.len(),
                                            wi, gw, wq, bh, bq_neg_mask, empty_no_phase, &mut rng,
                                            tv, bv,
                                            &mut oob_up, &mut oob_cur, &mut oob_dn,
                                        );
                                    }
                                } else {
                                    let mut handled = false;
                                    if (wf & FL_LIQ_SIMPLE) != 0 {
                                        let lv = (wq & 0xFF) as u8;
                                        if wq == (lv as u32).wrapping_mul(0x0101_0101) {
                                            let up_w = unsafe { sl_g(m32_sl, (wi - gw) >> 2) };
                                            let ux = up_w ^ wq;
                                            let any_up_same = (ux.wrapping_sub(0x0101_0101) & !ux & 0x8080_8080) != 0;
                                            let no_conv = if !any_up_same {
                                                true
                                            } else if up_w == wq && i32x4_all_true(f32x4_eq(tv, tv)) {
                                                let uv = unsafe { v128_load_sl(t_sl, wi - gw) };
                                                let m1 = f32x4_max(tv, i32x4_shuffle::<1, 0, 3, 2>(tv, tv));
                                                let m2 = f32x4_max(m1, i32x4_shuffle::<2, 3, 0, 1>(m1, m1));
                                                let tm64 = f64x2_promote_low_f32x4(m2);
                                                let u01 = f64x2_promote_low_f32x4(uv);
                                                let u23 = f64x2_promote_low_f32x4(i32x4_shuffle::<2, 3, 2, 3>(uv, uv));
                                                let one = f64x2_splat(1.0);
                                                i64x2_all_true(v128_and(
                                                    f64x2_le(tm64, f64x2_add(u01, one)),
                                                    f64x2_le(tm64, f64x2_add(u23, one)),
                                                ))
                                            } else {
                                                false
                                            };
                                            if no_conv {
                                                if oob_cur == 0 && (wf & FL_BQ) == 0 {
                                                    oob_cur = 1;
                                                }
                                                solid_word_sl(
                                                    m_sl, m32_sl, t_sl, wi, gw, wq, unsafe { &KP }, unsafe { &IC }, bh,
                                                    tv, bv, dr,
                                                    &mut oob_cur, &mut oob_dn,
                                                );
                                                handled = true;
                                            }
                                        }
                                    }
                                    if !handled {
                                        heat_scalar_word_sl(
                                            m_sl, sh_sl, dm_sl, t_sl, lat_sl, fast_sl, fast_hi_sl,
                                            wx, y, gw, gw1, gh1, n, a_mb, bh, bq_mask, bq_neg_mask,
                                            empty_no_phase, has_dm, clean, draught, &mut rng, &mut nf,
                                            &mut oob_up, &mut oob_cur, &mut oob_dn,
                                        );
                                    }
                                }
                            }
                        }
                    }};
                }
                /* Left edge word x = 0..3 */
                {
                    let wq0 = unsafe { sl_g(m32_sl, row >> 2) };
                    let tv0 = unsafe { v128_load_sl(t_sl, row) };
                    let amb0 = i32x4_all_true(i32x4_eq(tv0, ab_v))
                        && (unsafe { word_flags(wq0) } & FL_AQ) != 0
                        && unsafe { sl_g(t_sl, row + 4) }.to_bits() == ab
                        && unsafe { word_t_amb(t_sl, row + gw, ab) }
                        && unsafe { word_t_amb(t_sl, row - gw, ab) }
                        && unsafe { sl_g(t_sl, row - gw + 4) }.to_bits() == ab;
                    if !amb0 {
                        heat_scalar_word_sl(
                            m_sl, sh_sl, dm_sl, t_sl, lat_sl, fast_sl, fast_hi_sl,
                            0, y, gw, gw1, gh1, n, a_mb, bh, bq_mask, bq_neg_mask,
                            empty_no_phase, has_dm, clean, draught, &mut rng, &mut nf,
                            &mut oob_up, &mut oob_cur, &mut oob_dn,
                        );
                    }
                }
                /* Interior 16-cell blocks x = 4, 20, 36, ... and tail interior words */
                let mut x: usize = 4;
                while x + 4 < gw {
                    let mut end_x = gw - 4;
                    if x + 16 < gw {
                        let i = row + x;
                        let mv = unsafe { v128_load_sl(m_sl, i) };
                        let sky = airw && !v128_any_true(mv);
                        if sky {
                            let t = unsafe { sl_g(t_sl, i) };
                            let t1 = unsafe { sl_g(t_sl, i + 1) };
                            if t1 == t && unsafe { sl_g(t_sl, i - gw - 1) == t } {
                                let tv = f32x4_splat(t);
                                let mut cur_x = x;
                                while cur_x + 16 < gw {
                                    let ci = row + cur_x;
                                    let diff = unsafe {
                                        let m_v = v128_load_sl(m_sl, ci);
                                        let mut acc = v128_or(m_v, v128_xor(v128_load_sl(t_sl, ci), tv));
                                        acc = v128_or(acc, v128_xor(v128_load_sl(t_sl, ci + 4), tv));
                                        acc = v128_or(acc, v128_xor(v128_load_sl(t_sl, ci + 8), tv));
                                        acc = v128_or(acc, v128_xor(v128_load_sl(t_sl, ci + 12), tv));
                                        acc = v128_or(acc, v128_xor(v128_load_sl(t_sl, ci + gw), tv));
                                        acc = v128_or(acc, v128_xor(v128_load_sl(t_sl, ci + gw + 4), tv));
                                        acc = v128_or(acc, v128_xor(v128_load_sl(t_sl, ci + gw + 8), tv));
                                        acc = v128_or(acc, v128_xor(v128_load_sl(t_sl, ci + gw + 12), tv));
                                        acc = v128_or(acc, v128_xor(v128_load_sl(t_sl, ci - gw), tv));
                                        acc = v128_or(acc, v128_xor(v128_load_sl(t_sl, ci - gw + 4), tv));
                                        acc = v128_or(acc, v128_xor(v128_load_sl(t_sl, ci - gw + 8), tv));
                                        acc = v128_or(acc, v128_xor(v128_load_sl(t_sl, ci - gw + 12), tv));
                                        v128_any_true(acc)
                                    };
                                    if diff {
                                        break;
                                    }
                                    cur_x += 16;
                                }
                                if cur_x > x {
                                    if unsafe { sl_g(t_sl, row + cur_x) != t || sl_g(t_sl, row + cur_x - gw) != t } {
                                        cur_x -= 16;
                                    }
                                    if cur_x > x {
                                        if oob_cur == 0 {
                                            let tb = t.to_bits();
                                            let ok = if empty_no_phase {
                                                (tb & 0x7fff_ffff) <= 0x4cbe_bc20
                                            } else {
                                                (unsafe { mat_has_flag(EMPTY, FL_BQ) }) && tb <= bh
                                            };
                                            oob_cur = (!ok) as u32;
                                        }
                                        x = cur_x;
                                        continue;
                                    }
                                }
                            }
                            if (t1 - t).abs() <= QUIET_DIFF && (unsafe { sl_g(t_sl, i + gw) } - t).abs() <= QUIET_DIFF {
                                let (is_q, v0, v1, v2, v3) = quiet16_no_bh(t_sl, i, gw, false);
                                if is_q {
                                    if oob_cur == 0 {
                                        let steady = if empty_no_phase {
                                            i32x4_all_true(v128_and(
                                                v128_and(u32x4_le(f32x4_abs(v0), e9_v), u32x4_le(f32x4_abs(v1), e9_v)),
                                                v128_and(u32x4_le(f32x4_abs(v2), e9_v), u32x4_le(f32x4_abs(v3), e9_v)),
                                            ))
                                        } else {
                                            (unsafe { mat_has_flag(EMPTY, FL_BQ) })
                                                && i32x4_all_true(v128_and(
                                                    v128_and(u32x4_le(v0, bh_v), u32x4_le(v1, bh_v)),
                                                    v128_and(u32x4_le(v2, bh_v), u32x4_le(v3, bh_v)),
                                                ))
                                        };
                                        oob_cur = (!steady) as u32;
                                    }
                                    x += 16;
                                    continue;
                                }
                            }
                            let open = unsafe {
                                let up = v128_load_sl(m_sl, i - gw);
                                let dn = v128_load_sl(m_sl, i + gw);
                                !v128_any_true(v128_or(up, dn)) &&
                                    (sl_g(m_sl, i - gw - 1) | sl_g(m_sl, i - gw + 16) | sl_g(m_sl, i + 16)) == 0
                            };
                            if open {
                                if oob_cur == 0 && !empty_no_phase && !unsafe { mat_has_flag(EMPTY, FL_BQ) } {
                                    oob_cur = 1;
                                }
                                if rng.mode == 1 && empty_no_phase && use_kic0 && kic0_ok {
                                    let res = unsafe {
                                        open_block16_conv::<1>(
                                            t_sl.as_mut_ptr(), t_sl.len(), i, gw,
                                            k00ic, rng.state,
                                        )
                                    };
                                    rng.state = (res >> 32) as u32;
                                    let flags = res as u32;
                                    oob_up |= flags & 1;
                                    oob_cur |= (flags >> 1) & 1;
                                    oob_dn |= (flags >> 2) & 1;
                                } else {
                                    open_block16_sl(
                                        m_sl, m32_sl, t_sl, i, gw,
                                        k00, ic0, k00ic, use_kic0, kic0_ok, bh, empty_no_phase, &mut rng,
                                        &mut oob_up, &mut oob_cur, &mut oob_dn,
                                    );
                                }
                                x += 16;
                                continue;
                            }
                        } else if !v128_any_true(v128_not_in_mask_16(mv, solid_simple_v)) {
                            let t = unsafe { sl_g(t_sl, i) };
                            let t1 = unsafe { sl_g(t_sl, i + 1) };
                            let tg = unsafe { sl_g(t_sl, i + gw) };
                            if t1 == t && tg == t && uniform16(t_sl, i, gw, t) {
                                if oob_cur == 0 {
                                    let tb = t.to_bits();
                                    let ok = if tb <= bh {
                                        !v128_any_true(v128_not_in_mask_16(mv, bq_v))
                                    } else if (tb & 0x7fff_ffff) <= bh {
                                        !v128_any_true(v128_not_in_mask_16(mv, bq_neg_v))
                                    } else {
                                        false
                                    };
                                    oob_cur = (!ok) as u32;
                                }
                                x += 16;
                                continue;
                            }
                            if (t1 - t).abs() <= QUIET_DIFF && (tg - t).abs() <= QUIET_DIFF {
                                let (is_q, v0, v1, v2, v3) = quiet16_no_bh(t_sl, i, gw, true);
                                if is_q {
                                    if oob_cur == 0 {
                                        let pos_ok = i32x4_all_true(v128_and(
                                            v128_and(u32x4_le(v0, bh_v), u32x4_le(v1, bh_v)),
                                            v128_and(u32x4_le(v2, bh_v), u32x4_le(v3, bh_v)),
                                        ));
                                        let steady = if pos_ok {
                                            !v128_any_true(v128_not_in_mask_16(mv, bq_v))
                                        } else {
                                            let neg_ok = i32x4_all_true(v128_and(
                                                v128_and(u32x4_le(f32x4_abs(v0), bh_v), u32x4_le(f32x4_abs(v1), bh_v)),
                                                v128_and(u32x4_le(f32x4_abs(v2), bh_v), u32x4_le(f32x4_abs(v3), bh_v)),
                                            ));
                                            neg_ok && !v128_any_true(v128_not_in_mask_16(mv, bq_neg_v))
                                        };
                                        oob_cur = (!steady) as u32;
                                    }
                                    x += 16;
                                    continue;
                                }
                            }
                            if oob_cur == 0 && v128_any_true(v128_not_in_mask_16(mv, bq_v)) {
                                oob_cur = 1;
                            }
                            unsafe {
                                solid_block16_sl(
                                    m_sl, m32_sl, t_sl, i, gw, bh, bq_neg_mask,
                                    &mut oob_cur, &mut oob_dn,
                                );
                            }
                            x += 16;
                            continue;
                        } else {
                            let t = unsafe { sl_g(t_sl, i) };
                            let t1 = unsafe { sl_g(t_sl, i + 1) };
                            let tg = unsafe { sl_g(t_sl, i + gw) };
                            if t1 == t && tg == t && !v128_any_true(v128_not_in_mask_16(mv, iq_v)) && uniform16(t_sl, i, gw, t) {
                                if oob_cur == 0 {
                                    let tb = t.to_bits();
                                    let ok = if tb <= bh {
                                        !v128_any_true(v128_not_in_mask_16(mv, bq_v))
                                    } else if (tb & 0x7fff_ffff) <= bh {
                                        !v128_any_true(v128_not_in_mask_16(mv, bq_neg_v))
                                    } else {
                                        false
                                    };
                                    oob_cur = (!ok) as u32;
                                }
                                x += 16;
                                continue;
                            }
                        }
                        end_x = x + 16;
                    }
                    while x < end_x {
                        int_word!(row + x, x);
                        x += 4;
                    }
                }
                /* Right edge word x = gw - 4 .. gw - 1 */
                if x < gw {
                    let ri = row + x;
                    let wqr = unsafe { sl_g(m32_sl, ri >> 2) };
                    let tvr = unsafe { v128_load_sl(t_sl, ri) };
                    let ambr = i32x4_all_true(i32x4_eq(tvr, ab_v))
                        && (unsafe { word_flags(wqr) } & FL_AQ) != 0
                        && unsafe { word_t_amb(t_sl, ri + gw, ab) }
                        && unsafe { word_t_amb(t_sl, ri - gw, ab) }
                        && unsafe { sl_g(t_sl, ri - gw - 1) }.to_bits() == ab;
                    if !ambr {
                        heat_scalar_word_sl(
                            m_sl, sh_sl, dm_sl, t_sl, lat_sl, fast_sl, fast_hi_sl,
                            x, y, gw, gw1, gh1, n, a_mb, bh, bq_mask, bq_neg_mask,
                            empty_no_phase, has_dm, clean, draught, &mut rng, &mut nf,
                            &mut oob_up, &mut oob_cur, &mut oob_dn,
                        );
                    }
                }
                if oob_cur != 0 {
                    unsafe { sl_s(may_sl, y, 1) };
                }
                if oob_up != 0 {
                    unsafe { sl_s(may_sl, y - 1, 1) };
                }
                if oob_dn != 0 {
                    unsafe { sl_s(may_sl, y + 1, 1) };
                }
                continue;
            }
            for x in 0..gw {
                heat_scalar_cell_sl(
                    m_sl, sh_sl, dm_sl, t_sl, lat_sl, fast_sl, fast_hi_sl,
                    x, y, gw, gw1, gh1, n, a_mb, bh, bq_mask, bq_neg_mask,
                    empty_no_phase, has_dm, clean, draught, &mut rng, &mut nf,
                    &mut oob_up, &mut oob_cur, &mut oob_dn,
                );
            }
            if oob_cur != 0 {
                unsafe { sl_s(may_sl, y, 1) };
            }
            if oob_up != 0 && y > 0 {
                unsafe { sl_s(may_sl, y - 1, 1) };
            }
            if oob_dn != 0 && y < gh1 {
                unsafe { sl_s(may_sl, y + 1, 1) };
            }
        }
        rng.store();
        /* metal gets a few more goes, between metal only, so a bar carries heat end to end */
        if nf > 0 {
            let kk = kp(METAL, METAL) * tf(unsafe { &IC }, METAL);
            for _p in 0..unsafe { HEAT_FAST } {
                for q in 0..nf {
                    let mut fi = unsafe {
                        if q < n { sl_g(fast_sl, q) } else { sl_g(fast_hi_sl, q - n) }
                    };
                    let (i, j) = if fi < 0 {
                        fi = -fi - 1;
                        (fi as usize, fi as usize + gw)
                    } else {
                        (fi as usize, fi as usize + 1)
                    };
                    let ti = unsafe { sl_g(t_sl, i) } as f64;
                    let tj = unsafe { sl_g(t_sl, j) } as f64;
                    let f = (tj - ti) * kk;
                    let ni = (ti + f) as f32;
                    let nj = (tj - f) as f32;
                    unsafe {
                        sl_s(t_sl, i, ni);
                        sl_s(t_sl, j, nj);
                    }
                    if ni.to_bits() > bh {
                        unsafe { sl_s(may_sl, i / gw, 1) };
                    }
                    if nj.to_bits() > bh {
                        unsafe { sl_s(may_sl, j / gw, 1) };
                    }
                }
            }
        }
    }

    /* 2. anything out of its range changes, once it has soaked up (or given up) enough */
    heat_phase_step(g, bq_neg_mask, empty_no_phase);
}
#[inline(never)]
fn heat_phase_step(g: &G, bq_neg_mask: u128, empty_no_phase: bool) {
    let has_bq2 = unsafe { HAS_BQ2 };
    let aq_in_bq = unsafe { AQ_IN_BQ };
    let bh = unsafe { BAND_HI32 };
    let bq_mask = unsafe { BQ_MASK };
    let m = g.m;
    let tt = g.t;
    let lat = g.lat;
    let aux = g.aux;
    let may_phase = g.may_phase;
    let gw_i = g.gw;
    let gh_i = g.gh;
    let mut still = true;
    let mut next_row_dirty = false;
    let pure_rng = unsafe { RNG_MODE != 0 };
    let mut i: i32 = 0;
    for y in 0..gh_i {
        let end = i + gw_i;
        let row_still = still && !next_row_dirty;
        next_row_dirty = false;
        if pure_rng && row_still && has_bq2 && aq_in_bq && may_phase.g(y) == 0 {
            i = end;
            continue;
        }
        while i < end {
            if pure_rng && (i & 3) == 0 && has_bq2 {
                i = steady_scan(g, i, end, bh, bq_mask, bq_neg_mask, empty_no_phase);
                if i >= end {
                    break;
                }
            }
            let v = m.g(i);
            let t = tt.g(i) as f64;
            let hi = tf(unsafe { &HI }, v);
            let mut lo = tf(unsafe { &LO }, v);
            let mut w: u8 = 0;
            if v == LAVA {
                w = aux.g(i) & 31;
                lo = tf(unsafe { &LAVA_LO }, w);
            }
            let cv = tf(unsafe { &HC }, v);
            if t > hi {
                let l = tf(unsafe { &HI_L }, v);
                if l <= 0.0 {
                    if !pure_rng || v == GUNPOWDER || v == FIREWORK || v == NUKE {
                        still = false;
                    } else if v == SALTWATER || v == MUD {
                        next_row_dirty = true;
                    }
                    let q = heat_q(g, i);
                    heat_up(g, i, v);
                    if m.g(i) != v && v != GUNPOWDER && v != NUKE {
                        heat_set_q(g, i, q);
                    }
                    i += 1;
                    continue;
                }
                let e = lat.g(i) as f64 + (t - hi) * cv;
                tt.s(i, hi as f32);
                if e >= l * heat_f(heat_melt_shade(v, g.sh.g(i))) {
                    if !pure_rng || v == GUNPOWDER || v == FIREWORK || v == NUKE {
                        still = false;
                    } else if v == SALTWATER || v == MUD {
                        next_row_dirty = true;
                    }
                    lat.s(i, e as f32);
                    let q = heat_q(g, i);
                    let paid = heat_up(g, i, v);
                    heat_set_q(g, i, q - paid);
                } else {
                    lat.s(i, e as f32);
                }
            } else if t < lo {
                let l = if v == LAVA { tf(unsafe { &HI_L }, if w != 0 { w } else { STONE }) } else { tf(unsafe { &LO_L }, v) };
                if l <= 0.0 {
                    if !pure_rng {
                        still = false;
                    } else if v == SALTWATER || v == MUD {
                        next_row_dirty = true;
                    }
                    let q = heat_q(g, i);
                    heat_down(g, i, v);
                    if m.g(i) != v {
                        heat_set_q(g, i, q);
                    }
                    i += 1;
                    continue;
                }
                let e = lat.g(i) as f64 - (lo - t) * cv;
                tt.s(i, lo as f32);
                if -e >= l * heat_f(g.sh.g(i)) {
                    if !pure_rng {
                        still = false;
                    } else if v == SALTWATER || v == MUD {
                        next_row_dirty = true;
                    }
                    lat.s(i, e as f32);
                    let q = heat_q(g, i);
                    let paid = heat_down(g, i, v);
                    heat_set_q(g, i, q - paid);
                } else {
                    lat.s(i, e as f32);
                }
            } else {
                let mut e = lat.g(i) as f64;
                let hl = tf(unsafe { &HI_L }, v);
                let ll = tf(unsafe { &LO_L }, v);
                let icv = tf(unsafe { &IC }, v);
                if e > 0.0 {
                    /* was partway to melting, and is cooling off again: it gives back what it took first */
                    if hl > 0.0 && t < hi {
                        e -= (hi - t) * cv;
                        if e < 0.0 {
                            tt.s(i, (hi + e * icv) as f32);
                            e = 0.0;
                        } else {
                            tt.s(i, hi as f32);
                        }
                    } else if !(hl > 0.0) {
                        tt.s(i, (t + e * icv) as f32);
                        e = 0.0;
                    }
                    lat.s(i, e as f32);
                } else if e < 0.0 {
                    if ll > 0.0 && t > lo {
                        e += (t - lo) * cv;
                        if e > 0.0 {
                            tt.s(i, (lo + e * icv) as f32);
                            e = 0.0;
                        } else {
                            tt.s(i, lo as f32);
                        }
                    } else if !(ll > 0.0) {
                        tt.s(i, (t + e * icv) as f32);
                        e = 0.0;
                    }
                    lat.s(i, e as f32);
                }
            }
            i += 1;
        }
    }
}

/* -------------------------------------------------------------------
   CELL PLUMBING (world.ts)
   ------------------------------------------------------------------- */
#[inline(always)]
fn held(g: &G, j: i32) -> bool {
    let v = g.m.g(j);
    if v == POPSEED {
        return g.aux.g(j) != 0 || wet_nb(g, j % g.gw, j / g.gw) >= 0;
    }
    ((v == FIZZ || v == HONEY) && g.aux.g(j) != 0) || (v == MORTAR && (g.aux.g(j) & 128) != 0)
}
#[inline(always)]
fn can(g: &G, src: u8, j: i32) -> bool {
    let t = g.m.g(j);
    unsafe {
        t == EMPTY
            || (g.stamp.g(j) != g.tick
                && FREE[t as usize] == 1
                && DENS[t as usize] < DENS[src as usize]
                && (FLUID[t as usize] != 0 || FLUID[src as usize] != 0)
                && !held(g, j))
    }
}
fn has(g: &G, x: i32, y: i32, t: u8) -> i32 {
    for k in 0..4 {
        let j = nb(g, x, y, k);
        if j >= 0 && g.m.g(j) == t {
            return j;
        }
    }
    -1
}
fn hot_nb(g: &G, x: i32, y: i32) -> i32 {
    for k in 0..4 {
        let j = nb(g, x, y, k);
        if j >= 0 && tb(unsafe { &HOT }, g.m.g(j)) {
            return j;
        }
    }
    -1
}
fn wet_nb(g: &G, x: i32, y: i32) -> i32 {
    for k in 0..4 {
        let j = nb(g, x, y, k);
        if j >= 0 && tb(unsafe { &WET }, g.m.g(j)) {
            return j;
        }
    }
    -1
}
fn swap(g: &G, i: i32, j: i32) {
    let m = g.m;
    let t = m.g(j);
    prime_beside(g, i, m.g(i));
    if t != EMPTY {
        prime_beside(g, j, t);
    }
    m.s(j, m.g(i));
    m.s(i, t);
    let t = g.sh.g(j);
    g.sh.s(j, g.sh.g(i));
    g.sh.s(i, t);
    let t = g.vy.g(j);
    g.vy.s(j, g.vy.g(i));
    g.vy.s(i, t);
    let t = g.aux.g(j);
    g.aux.s(j, g.aux.g(i));
    g.aux.s(i, t);
    let t = js_f32(g.t.g(j));
    g.t.s(j, js_f32(g.t.g(i)));
    g.t.s(i, t);
    let t = js_f32(g.lat.g(j));
    g.lat.s(j, js_f32(g.lat.g(i)));
    g.lat.s(i, t);
    let t = g.hm.g(j);
    g.hm.s(j, g.hm.g(i));
    g.hm.s(i, t);
    let t = g.ha.g(j);
    g.ha.s(j, g.ha.g(i));
    g.ha.s(i, t);
    let t = g.hs.g(j);
    g.hs.s(j, g.hs.g(i));
    g.hs.s(i, t);
    g.stamp.s(j, g.tick);
    if m.g(i) != EMPTY {
        g.stamp.s(i, g.tick);
    }
}
fn sand_set(g: &G, j: i32, v: u8) {
    let q = heat_q(g, j) - tf(unsafe { &HLAT }, g.hm.g(j)) * heat_f(g.hs.g(j));
    g.m.s(j, v);
    g.vy.s(j, 0);
    g.aux.s(j, 0);
    g.sh.s(j, irnd(256) as u8);
    heat_set_q(g, j, q);
}
fn sand_place(g: &G, j: i32, v: u8) {
    g.m.s(j, v);
    g.vy.s(j, 0);
    g.aux.s(j, 0);
    g.sh.s(j, irnd(256) as u8);
    g.t.s(j, js_f32(unsafe { T0[v as usize] }));
    g.lat.s(j, 0.0);
    heat_accept(g, j);
}
fn fall(g: &G, i: i32, _x: i32, y: i32, v: u8) -> bool {
    let gw = g.gw;
    let m = g.m;
    let sp = g.vy.g(i) as i32;
    let n = 1 + (sp >> 2);
    let mut cur = i;
    let mut moved = 0;
    let mut s = 0;
    while s < n && y + s + 1 < g.gh {
        let j = cur + gw;
        if m.g(j) == FIZZ && (v == HONEY || v == SALT || v == SALTWATER) {
            prime_fizz(g, j);
            g.vy.s(cur, 0);
            return true;
        }
        if !can(g, v, j) {
            break;
        }
        let t = m.g(j);
        swap(g, cur, j);
        cur = j;
        moved += 1;
        if unsafe { DENS[t as usize] } >= 1.0 {
            g.vy.s(cur, 0);
            return true;
        }
        s += 1;
    }
    if moved == 0 {
        g.vy.s(i, 0);
        return false;
    }
    let vm = unsafe { VMAX };
    let sp1 = (sp + 1) as f64;
    let nv = if vm < sp1 { vm } else if vm >= sp1 { sp1 } else { 0.0 };
    g.vy.s(cur, js_to_u8(nv));
    true
}

/* -------------------------------------------------------------------
   THE RULES (world.ts, one function per family of thing)
   ------------------------------------------------------------------- */
fn fire(g: &G, i: i32, x: i32, y: i32) {
    let m = g.m;
    let mut fed = false;
    for k in 0..4 {
        let j = nb(g, x, y, k);
        if j < 0 {
            continue;
        }
        let n = m.g(j);
        let r = rnd();
        let woody = tb(unsafe { &WOODY }, n);
        let leafy = tb(unsafe { &LEAFY }, n);
        if n == OIL || woody || leafy {
            fed = true;
        }
        if n == OIL && r < 0.3 {
            m.s(j, FIRE);
        } else if n == GAS {
            m.s(j, FIRE);
            g.sh.s(j, unsafe { CLEAN_U8 });
            score(C_WHOOSH);
        } else if woody && r < 0.03 {
            m.s(j, EMBER);
        } else if leafy && r < 0.08 {
            m.s(j, FIRE);
        } else if n == GUNPOWDER {
            unsafe { js_boom(j) };
            return;
        } else if n == FIREWORK {
            unsafe { js_launch(j) };
        } else if n == NUKE {
            unsafe { js_nuke(j) };
            return;
        } else if tb(unsafe { &WET }, n) && r < 0.1 {
            heat_become(g, i, SMOKE);
            score(C_HISS);
            return;
        } else if (n == FOAM || n == MUD) && r < 0.3 {
            heat_become(g, i, SMOKE);
            score(C_HISS);
            return;
        }
    }
    let clean = (g.sh.g(i) as f64) >= unsafe { CLEAN };
    if rnd() < (if fed { 0.04 } else if clean { 0.11 } else { 0.15 }) {
        let r = rnd();
        m.s(i, if r < 0.3 && !clean && g.sh.g(i) < 128 { ASH } else if r < 0.45 { SMOKE } else { EMPTY });
        g.aux.s(i, 0);
        return;
    }
    let r = rnd();
    if r < (if clean { 0.6 } else { 0.35 }) && y > 0 {
        let nx = x + if r < 0.06 { -1 } else if r < 0.12 { 1 } else { 0 };
        if nx < 0 || nx >= g.gw {
            return;
        }
        let j = (y - 1) * g.gw + nx;
        if m.g(j) == EMPTY {
            swap(g, i, j);
        }
    }
}

fn bubble(g: &G, i: i32, x: i32, y: i32) -> bool {
    let m = g.m;
    let gw = g.gw;
    if y == 0 {
        return false;
    }
    let j = i - gw;
    if tb(unsafe { &LIQ }, m.g(j)) && g.stamp.g(j) != g.tick && !held(g, j) {
        swap(g, i, j);
        return true;
    }
    let mut dd = if rnd() < 0.5 { -1 } else { 1 };
    for _k in 0..2 {
        let nx = x + dd;
        if nx >= 0 && nx < gw {
            let j = i - gw + dd;
            if tb(unsafe { &LIQ }, m.g(j))
                && tb(unsafe { &LIQ }, m.g(i - gw))
                && g.stamp.g(j) != g.tick
                && !held(g, j)
                && !held(g, i - gw)
            {
                swap(g, i, j);
                return true;
            }
        }
        dd = -dd;
    }
    false
}

fn steam(g: &G, i: i32, x: i32, y: i32) {
    if y == 0 {
        return;
    }
    if bubble(g, i, x, y) {
        return;
    }
    let j = nb(g, x, y, 0);
    if j >= 0 && g.m.g(j) == EMPTY {
        swap(g, i, j);
        return;
    }
    if gas_up(g, i, y) {
        return;
    }
    let mut dd = if rnd() < 0.5 { -1 } else { 1 };
    for _t in 0..2 {
        let nx = x + dd;
        if nx >= 0 && nx < g.gw {
            let j = (y - 1) * g.gw + nx;
            if g.m.g(j) == EMPTY {
                swap(g, i, j);
                return;
            }
        }
        dd = -dd;
    }
    for _t in 0..2 {
        let nx = x + dd;
        if nx >= 0 && nx < g.gw {
            let j = y * g.gw + nx;
            if g.m.g(j) == EMPTY {
                swap(g, i, j);
                return;
            }
        }
        dd = -dd;
    }
    gas_aside(g, i, x, y, dd);
}

/* (world.ts sandGassy, sandGasUp, sandGasAside) */
#[inline(always)]
fn gassy(t: u8) -> bool {
    t == STEAM || t == SMOKE || t == GAS
}
fn gas_up(g: &G, i: i32, y: i32) -> bool {
    if y == 0 {
        return false;
    }
    let j = i - g.gw;
    let t = g.m.g(j);
    unsafe {
        if gassy(t) && DENS[t as usize] > DENS[g.m.g(i) as usize] && g.stamp.g(j) != g.tick && rnd() < 0.5 {
            swap(g, i, j);
            return true;
        }
    }
    false
}
fn gas_aside(g: &G, i: i32, x: i32, y: i32, mut dd: i32) -> bool {
    let m = g.m;
    let gw = g.gw;
    let v = m.g(i);
    for _k in 0..2 {
        let nx = x + dd;
        if nx >= 0 && nx < gw {
            let j = i + dd;
            let t = m.g(j);
            unsafe {
                if gassy(t)
                    && DENS[t as usize] > DENS[v as usize]
                    && g.stamp.g(j) != g.tick
                    && !(y + 1 < g.gh && gassy(m.g(j + gw)) && DENS[m.g(j + gw) as usize] < DENS[t as usize])
                {
                    swap(g, i, j);
                    return true;
                }
            }
        }
        dd = -dd;
    }
    false
}

fn smoke(g: &G, i: i32, x: i32, y: i32) {
    let a = g.aux.g(i);
    if a != 0 {
        g.aux.s(i, a - 1);
        if y > 0 && rnd() < 0.12 {
            let j = i - g.gw;
            if g.m.g(j) == EMPTY {
                swap(g, i, j);
            }
        }
        return;
    }
    if rnd() < 0.03 || (y == 0 && rnd() < 0.3) {
        g.m.s(i, EMPTY);
        return;
    }
    if bubble(g, i, x, y) {
        return;
    }
    if y == 0 || rnd() < 0.3 {
        return;
    }
    if gas_up(g, i, y) {
        return;
    }
    let mut dd = if rnd() < 0.5 { -1 } else { 1 };
    let j = nb(g, x, y, 0);
    if j >= 0 && rnd() < 0.6 && g.m.g(j) == EMPTY {
        swap(g, i, j);
        return;
    }
    for _t in 0..2 {
        let nx = x + dd;
        if nx >= 0 && nx < g.gw {
            let j = (if rnd() < 0.6 { y - 1 } else { y }) * g.gw + nx;
            if g.m.g(j) == EMPTY {
                swap(g, i, j);
                return;
            }
        }
        dd = -dd;
    }
    gas_aside(g, i, x, y, dd);
}

fn gas(g: &G, i: i32, x: i32, y: i32) {
    let m = g.m;
    if m.g(i) != FUMES && hot_nb(g, x, y) >= 0 {
        m.s(i, FIRE);
        g.sh.s(i, unsafe { CLEAN_U8 });
        score(C_WHOOSH);
        return;
    }
    if bubble(g, i, x, y) {
        return;
    }
    if rnd() < 0.4 {
        return;
    }
    if gas_up(g, i, y) {
        return;
    }
    let r = rnd();
    let mut nx = x;
    let mut ny = y;
    if r < 0.35 {
        ny -= 1;
    } else if r < 0.45 {
        ny += 1;
    } else {
        nx += if r < 0.725 { -1 } else { 1 };
    }
    if nx < 0 || ny < 0 || nx >= g.gw || ny >= g.gh {
        return;
    }
    let j = ny * g.gw + nx;
    if m.g(j) == EMPTY {
        swap(g, i, j);
    }
}

fn flows(g: &G, v: u8, j: i32) -> bool {
    let t = g.m.g(j);
    let m = g.m;
    let gw = g.gw;
    let x = j % gw;
    if t == EMPTY {
        return true;
    }
    if !can(g, v, j) {
        return false;
    }
    if tb(unsafe { &LIQ }, t) {
        return !(j >= gw && unsafe { FREE[m.g(j - gw) as usize] == 1 && DENS[m.g(j - gw) as usize] > DENS[t as usize] });
    }
    !((j >= gw && tb(unsafe { &LIQ }, m.g(j - gw)))
        || (x > 0 && x < gw - 1 && tb(unsafe { &LIQ }, m.g(j - 1)) && tb(unsafe { &LIQ }, m.g(j + 1))))
}

fn spread(g: &G, i: i32, x: i32, y: i32, range: i32) -> bool {
    let gw = g.gw;
    let v = g.m.g(i);
    let mut dd = if rnd() < 0.5 { -1 } else { 1 };
    let reach = 1 + irnd(range);
    for _t in 0..2 {
        let mut best = -1;
        let mut s = 1;
        while s <= reach {
            let nx = x + dd * s;
            if nx < 0 || nx >= gw {
                break;
            }
            let j = y * gw + nx;
            if !flows(g, v, j) {
                break;
            }
            best = j;
            if tb(unsafe { &LIQ }, g.m.g(j)) {
                break;
            }
            if y + 1 < g.gh && flows(g, v, j + gw) {
                break;
            }
            s += 1;
        }
        if best >= 0 {
            swap(g, i, best);
            return true;
        }
        dd = -dd;
    }
    false
}

fn slide(g: &G, i: i32, x: i32, y: i32) -> bool {
    let v = g.m.g(i);
    let mut dd = if rnd() < 0.5 { -1 } else { 1 };
    if y + 1 >= g.gh {
        return false;
    }
    for _t in 0..2 {
        let nx = x + dd;
        if nx >= 0 && nx < g.gw {
            let j = (y + 1) * g.gw + nx;
            if flows(g, v, j) {
                swap(g, i, j);
                return true;
            }
        }
        dd = -dd;
    }
    false
}

fn press_candidate(g: &G, i: i32) {
    unsafe {
        PRESS_N += 1;
        let n = PRESS_N;
        if (n as f64) <= PRESS_TRIES {
            if n <= g.n {
                g.plist.s(n - 1, i);
                if n > CNT[3] {
                    CNT[3] = n;
                }
            }
        } else {
            let k = irnd(n);
            if (k as f64) < PRESS_TRIES && k < g.n {
                g.plist.s(k, i);
                if k + 1 > CNT[3] {
                    CNT[3] = k + 1;
                }
            }
        }
    }
}

/* steam over the empty cell j, up its column or either column beside it, through air, sixteen cells at most: water does
   not level in under it (pressure.ts prHeld, the same) */
unsafe fn pr_held(m_sl: &[u8], airy: &[u8; 256], gw: usize, j: usize) -> bool {
    let x = j % gw;
    for dx in 0..3usize {
        if (dx == 0 && x == 0) || (dx == 2 && x + 1 >= gw) {
            continue;
        }
        let mut c = j + dx - 1;
        let mut s = 0;
        while s < 16 {
            let t = sl_g(m_sl, c);
            if t == STEAM {
                return true;
            }
            if sl_g(airy, t as usize) == 0 || c < gw {
                break;
            }
            c -= gw;
            s += 1;
        }
    }
    false
}

fn pressure(g: &G, i: i32, y: i32) -> bool {
    let gw = g.gw as usize;
    let gh = g.gh as usize;
    let gh1 = gh - 1;
    let n = g.n as usize;
    let v = g.m.g(i);
    let mut gen;
    unsafe {
        PGEN = PGEN.wrapping_add(1);
        gen = PGEN;
    }
    let side = if rnd() < 0.5 { -1i32 } else { 1i32 };
    if gen == 0 || gen >= 0xffffffff {
        let mark_sl = unsafe { core::slice::from_raw_parts_mut(g.pmark.p, n) };
        mark_sl.fill(0);
        unsafe {
            PGEN = 1;
        }
        gen = 1;
    }
    let scan = unsafe { PRESS_SCAN }.max(0) as usize;
    let airy = unsafe { &AIRY };
    let mut hit_nbi: i32 = -1;
    {
        let m_sl = unsafe { core::slice::from_raw_parts(g.m.p as *const u8, n) };
        let vy_sl = unsafe { core::slice::from_raw_parts(g.vy.p as *const u8, n) };
        let mark_sl = unsafe { core::slice::from_raw_parts_mut(g.pmark.p, n) };
        let stack_sl = unsafe { core::slice::from_raw_parts_mut(g.pstack.p, n) };
        let iu = i as usize;
        let mut sp: usize = 1;
        let mut seen: usize = 0;
        let yu_i = y;
        let gw_i = g.gw;
        /* Exact floor reciprocal for j / gw: jy <= j / gw always (0-1 corrections for all normal grids) */
        let gw64 = gw as u64;
        let inv_gw: u64 = (1u64 << 32) / gw64;
        unsafe {
            sl_s(mark_sl, iu, gen);
            sl_s(stack_sl, 0, i);
        }
        while sp > 0 && seen < scan {
            sp -= 1;
            let j = unsafe { sl_g(stack_sl, sp) } as usize;
            seen += 1;
            let mut jy = (((j as u64) * inv_gw) >> 32) as usize;
            let mut rem = j - jy * gw;
            while rem >= gw {
                jy += 1;
                rem -= gw;
            }
            let jx = rem as i32;
            let jy = jy as i32;

            if jy > 0 {
                let nbi = j - gw;
                unsafe {
                    if sl_g(mark_sl, nbi) != gen {
                        sl_s(mark_sl, nbi, gen);
                        let t = sl_g(m_sl, nbi);
                        if t == v {
                            if sl_g(vy_sl, nbi) == 0 {
                                sl_s(stack_sl, sp, nbi as i32);
                                sp += 1;
                            }
                        } else if t == EMPTY
                            && jy - 1 > yu_i
                            && (nbi + gw >= n || sl_g(airy, sl_g(m_sl, nbi + gw) as usize) == 0)
                            && !pr_held(m_sl, airy, gw, nbi)
                        {
                            hit_nbi = nbi as i32;
                            break;
                        }
                    }
                }
            }
            let nx1 = jx - side;
            if (nx1 as u32) < (gw_i as u32) {
                let nbi = (j as isize - side as isize) as usize;
                unsafe {
                    if sl_g(mark_sl, nbi) != gen {
                        sl_s(mark_sl, nbi, gen);
                        let t = sl_g(m_sl, nbi);
                        if t == v {
                            if sl_g(vy_sl, nbi) == 0 {
                                sl_s(stack_sl, sp, nbi as i32);
                                sp += 1;
                            }
                        } else if t == EMPTY
                            && jy > yu_i
                            && (nbi + gw >= n || sl_g(airy, sl_g(m_sl, nbi + gw) as usize) == 0)
                            && !pr_held(m_sl, airy, gw, nbi)
                        {
                            hit_nbi = nbi as i32;
                            break;
                        }
                    }
                }
            }
            let nx2 = jx + side;
            if (nx2 as u32) < (gw_i as u32) {
                let nbi = (j as isize + side as isize) as usize;
                unsafe {
                    if sl_g(mark_sl, nbi) != gen {
                        sl_s(mark_sl, nbi, gen);
                        let t = sl_g(m_sl, nbi);
                        if t == v {
                            if sl_g(vy_sl, nbi) == 0 {
                                sl_s(stack_sl, sp, nbi as i32);
                                sp += 1;
                            }
                        } else if t == EMPTY
                            && jy > yu_i
                            && (nbi + gw >= n || sl_g(airy, sl_g(m_sl, nbi + gw) as usize) == 0)
                            && !pr_held(m_sl, airy, gw, nbi)
                        {
                            hit_nbi = nbi as i32;
                            break;
                        }
                    }
                }
            }
            if (jy as usize) < gh1 {
                let nbi = j + gw;
                unsafe {
                    if sl_g(mark_sl, nbi) != gen {
                        sl_s(mark_sl, nbi, gen);
                        let t = sl_g(m_sl, nbi);
                        if t == v {
                            if sl_g(vy_sl, nbi) == 0 {
                                sl_s(stack_sl, sp, nbi as i32);
                                sp += 1;
                            }
                        } else if t == EMPTY
                            && jy + 1 > yu_i
                            && (nbi + gw >= n || sl_g(airy, sl_g(m_sl, nbi + gw) as usize) == 0)
                            && !pr_held(m_sl, airy, gw, nbi)
                        {
                            hit_nbi = nbi as i32;
                            break;
                        }
                    }
                }
            }
        }
    }
    if hit_nbi >= 0 {
        swap(g, i, hit_nbi);
        g.vy.s(hit_nbi, 0);
        return true;
    }
    false
}

fn float(g: &G, i: i32, x: i32, y: i32) -> bool {
    let j = nb(g, x, y, 0);
    let v = g.m.g(i);
    if j >= 0 {
        let mj = g.m.g(j);
        unsafe {
            if g.stamp.g(j) != g.tick
                && FREE[mj as usize] == 1
                && DENS[mj as usize] > DENS[v as usize]
                && (FLUID[mj as usize] != 0 || FLUID[v as usize] != 0)
                && !held(g, j)
                && rnd() < 0.5
            {
                swap(g, i, j);
                return true;
            }
        }
    }
    false
}

/* sand, ash, gunpowder, salt, seeds, snow (fireworks and nukes are JS's: js_turn) */
fn powder(g: &G, i: i32, x: i32, y: i32) {
    let m = g.m;
    let v = m.g(i);
    let gw = g.gw;
    if (v == SAND || v == ASH || v == SNOW) && y + 1 < g.gh {
        let j = i + gw;
        if pair_flag(unsafe { &CANT }, v, m.g(j))
            && (y == 0 || pair_flag(unsafe { &NOFLOAT }, v, m.g(i - gw)))
            && (x == 0 || pair_flag(unsafe { &CANT }, v, m.g(j - 1)))
            && (x == gw - 1 || pair_flag(unsafe { &CANT }, v, m.g(j + 1)))
        {
            g.vy.s(i, 0);
            rnd();
            return;
        }
    }
    if v == GUNPOWDER {
        if hot_nb(g, x, y) >= 0 {
            unsafe { js_boom(i) };
            return;
        }
    } else if v == SALT {
        salt_fizz(g, x, y);
        let mut j = has(g, x, y, ICE);
        if j < 0 {
            j = has(g, x, y, SNOW);
        }
        if j < 0 {
            j = has(g, x, y, PACKSNOW);
        }
        if j >= 0 && rnd() < 0.08 {
            heat_become(g, j, SALTWATER);
            m.s(i, EMPTY);
            score(C_SCORE);
            return;
        }
        j = has(g, x, y, PLANT);
        if j < 0 {
            j = has(g, x, y, FLOWER);
        }
        if j >= 0 && rnd() < 0.08 {
            m.s(j, EMPTY);
            m.s(i, EMPTY);
            score(C_SCORE);
            return;
        }
        j = has(g, x, y, WATER);
        if j >= 0 && rnd() < 0.02 {
            m.s(j, SALTWATER);
            m.s(i, EMPTY);
            return;
        }
    } else if v == ASH && g.curios {
        let soap_t = SOAP_T;
        for k in 0..4 {
            let j = nb(g, x, y, k);
            if j >= 0 && m.g(j) == OIL && (g.t.g(j) as f64) >= soap_t {
                heat_become(g, i, SOAP);
                g.vy.s(i, 0);
                return;
            }
        }
    } else if v == SEED && y + 1 < g.gh && !g.plant_winter {
        let t = m.g(i + gw);
        if (t == SAND || t == ASH || (!g.plant_life && t == PLANT) || t == SOIL || t == TURF) && has(g, x, y, WATER) >= 0 && rnd() < 0.04 {
            unsafe { js_sprout(i) };
            return;
        }
    }
    if y + 1 < g.gh && fall(g, i, x, y, v) {
        return;
    }
    if float(g, i, x, y) {
        return;
    }
    let mut dd = if rnd() < 0.5 { -1 } else { 1 };
    for _t in 0..2 {
        let nx = x + dd;
        let ny = y + 1;
        if !(nx < 0 || nx >= g.gw || ny >= g.gh) {
            let j = ny * g.gw + nx;
            if can(g, v, j) {
                if (v == MUD || v == DOUGH || v == BREAD) && rnd() >= 1.0 / 6.0 {
                    return;
                }
                swap(g, i, j);
                return;
            }
        }
        dd = -dd;
    }
}

/* The ripple and the ride (world.ts sandPrimeFizz through sandFizzTurn). */
fn prime_fizz(g: &G, j: i32) -> bool {
    if g.m.g(j) != FIZZ || g.aux.g(j) != 0 {
        return false;
    }
    g.aux.s(j, FIZZ_RISE + 3);
    g.vy.s(j, 0);
    g.stamp.s(j, g.tick);
    true
}
fn salt_fizz(g: &G, x: i32, y: i32) {
    for k in 0..4 {
        let j = nb(g, x, y, k);
        if j >= 0 && g.m.g(j) == FIZZ {
            prime_fizz(g, j);
        }
    }
}
fn fizz_room(g: &G, j: i32) -> bool {
    let v = g.m.g(j);
    v == EMPTY || ((tb(unsafe { &WET }, v) || v == OIL || (v == HONEY && g.aux.g(j) == 0)) && g.stamp.g(j) != g.tick)
}
fn fizz_rise(g: &G, i: i32, x: i32) {
    let up = i - g.gw;
    if up < 0 {
        return;
    }
    if fizz_room(g, up) {
        swap(g, i, up);
        return;
    }
    if tb(unsafe { &AIRY }, g.m.g(up)) || tb(unsafe { &LIQ }, g.m.g(up)) {
        return;
    }
    let mut left = x;
    let mut right = g.gw - x - 1;
    for n in 1..=12 {
        if left < n && right < n {
            break;
        }
        if left >= n {
            if !fizz_room(g, i - n) {
                left = 0;
            } else if fizz_room(g, up - n) {
                swap(g, i, i - 1);
                return;
            }
        }
        if right >= n {
            if !fizz_room(g, i + n) {
                right = 0;
            } else if fizz_room(g, up + n) {
                swap(g, i, i + 1);
                return;
            }
        }
    }
}
fn flat(g: &G, i: i32) {
    g.m.s(i, WATER);
    g.aux.s(i, 0);
    heat_accept(g, i);
}
fn fizz_turn(g: &G, i: i32, x: i32, y: i32, v: u8) -> bool {
    let raw = g.aux.g(i);
    let a = raw & !FIZZ_VENT;
    let m = g.m;
    if a == 0 {
        for k in 0..4 {
            let j = nb(g, x, y, k);
            if j < 0 {
                continue;
            }
            let t = m.g(j);
            if v == HONEY {
                if t == FIZZ && (g.aux.g(j) == 0 || (g.aux.g(j) & !FIZZ_VENT) > FIZZ_RISE) {
                    prime_fizz(g, j);
                    g.vy.s(i, 0);
                    return true;
                }
            } else if t == SALT || t == SALTWATER || (t == HONEY && g.aux.g(j) == 0) {
                return prime_fizz(g, i);
            }
        }
        return false;
    }
    g.aux.s(i, raw - 1);
    if a == FIZZ_RISE + 1 && v == FIZZ {
        score(C_POP);
        let mut honey = -1;
        for k in 0..4 {
            let j = nb(g, x, y, k);
            if j < 0 {
                continue;
            }
            if m.g(j) == FIZZ {
                prime_fizz(g, j);
            } else if m.g(j) == HONEY && g.aux.g(j) == 0 && honey < 0 {
                honey = j;
            }
        }
        if honey >= 0 {
            g.aux.s(honey, FIZZ_RISE);
            g.vy.s(honey, 0);
            g.stamp.s(honey, g.tick);
            flat(g, i);
        }
    } else if a <= FIZZ_RISE && a > FIZZ_PAUSE {
        fizz_rise(g, i, x);
    } else if a == 1 && v == FIZZ {
        flat(g, i);
    }
    true
}

fn liquid(g: &G, i: i32, x: i32, y: i32) {
    let m = g.m;
    let v = m.g(i);
    let gw = g.gw;
    if (v == FIZZ || v == HONEY) && fizz_turn(g, i, x, y, v) {
        return;
    }
    if (v == WATER || v == OIL || v == INK) && y + 1 < g.gh {
        let j = i + gw;
        if pair_flag(unsafe { &CANT }, v, m.g(j))
            && (y == 0 || pair_flag(unsafe { &NOFLOAT }, v, m.g(i - gw)))
            && (x == 0 || (pair_flag(unsafe { &NOFLOW }, v, m.g(j - 1)) && pair_flag(unsafe { &NOFLOW }, v, m.g(i - 1))))
            && (x == gw - 1 || (pair_flag(unsafe { &NOFLOW }, v, m.g(j + 1)) && pair_flag(unsafe { &NOFLOW }, v, m.g(i + 1))))
        {
            g.vy.s(i, 0);
            rnd();
            rnd();
            rnd();
            if y > 0 && m.g(i - gw) == EMPTY {
                press_candidate(g, i);
            }
            return;
        }
    }
    if v == SALTWATER {
        salt_fizz(g, x, y);
        if rnd() < 0.03 {
            let j = nb(g, x, y, irnd(4));
            if j >= 0 && m.g(j) == WATER && g.stamp.g(j) != g.tick {
                swap(g, i, j);
                return;
            }
        }
    } else if v == LAVA {
        let j = wet_nb(g, x, y);
        if j >= 0 && rnd() < 0.12 {
            heat_sync(g, i);
            heat_sync(g, j);
            let w = m.g(j);
            let qw = heat_q(g, j);
            unsafe {
                let need = tf(&HC, w) * (tf(&HI, w) - AMBIENT) + tf(&HI_L, w) * heat_f(g.sh.g(j)) + heat_h0(w, 0, g.sh.g(j)) - qw;
                if need > 0.0 && g.t.g(i) as f64 - need * tf(&IC, v) > tf(&HI, w) {
                    g.t.s(i, (g.t.g(i) as f64 - need * tf(&IC, v)) as f32);
                    g.t.s(j, js_f32(HI[w as usize]));
                    g.lat.s(j, 0.0);
                    heat_accept(g, j);
                    let paid = heat_up(g, j, w);
                    heat_set_q(g, j, qw + need - paid);
                    score(C_SCORE);
                    score(C_HISS);
                }
            }
        }
        for k in 0..4 {
            let j = nb(g, x, y, k);
            if j < 0 {
                continue;
            }
            let t = m.g(j);
            let r = rnd();
            let woody = tb(unsafe { &WOODY }, t);
            if (t == OIL && r < 0.1) || (tb(unsafe { &LEAFY }, t) && r < 0.05) || (woody && r < 0.02) {
                m.s(j, if woody { EMBER } else { FIRE });
            } else if t == GUNPOWDER {
                unsafe { js_boom(j) };
            } else if t == FIREWORK {
                unsafe { js_launch(j) };
            } else if t == NUKE {
                unsafe { js_nuke(j) };
            }
        }
        if m.g(i) != v {
            return;
        }
    } else if v == MORTAR {
        if (g.tick.wrapping_add(i as u32) & 7) == 0 {
            let ma = g.aux.g(i);
            let mc = (ma & 127) as i32 + if (g.t.g(i) as f64) > 30.0 { 2 } else { 1 };
            if (mc as f64) >= unsafe { W_SET } {
                heat_become(g, i, CONCRETE);
                return;
            }
            g.aux.s(i, (ma & 128) | (mc as u8));
        }
        if (g.aux.g(i) & 128) != 0 {
            return;
        }
    } else if v == ACID {
        let mut gone = false;
        let mut k = 0;
        while k < 4 && !gone {
            let j = nb(g, x, y, k);
            k += 1;
            if j < 0 {
                continue;
            }
            let t = m.g(j);
            let mut p = 0.0;
            if t == STONE || t == RUBBLE || t == BRICK || t == ORE || t == COAL || t == CONCRETE || t == FIREBRICK || t == MOONROCK || t == ROAD
                || matches!(t, CORAL | BLOWHOLE | PUMICE) {
                p = 0.006;
            } else if t == METAL || t == GIRDER || t == VALVE {
                p = 0.003;
            } else if t == SAND
                || t == SOIL
                || tb(unsafe { &WOODY }, t)
                || tb(unsafe { &LEAFY }, t)
                || t == ICE
                || t == GUNPOWDER
                || t == ASH
                || t == SNOW
                || t == SOAP
                || t == MUD
                || t == FOAM
                || t == PACKSNOW
                || t == MORTAR
                || matches!(t, FLOUR | DOUGH | BREAD | SUGAR | CANDY | PEPPER | SULFUR | THERMITE | OYSTER | PEARL | WETSPONGE)
            {
                p = 0.04;
            }
            if p != 0.0 && rnd() < p {
                if t == MUD || t == FOAM || t == WETSPONGE {
                    heat_vanish(g, j);
                } else {
                    g.lat.s(j, 0.0);
                    m.s(j, EMPTY);
                }
                if rnd() < 0.3 {
                    gone = true;
                }
            }
        }
        if gone {
            m.s(i, EMPTY);
            return;
        }
    }

    if y + 1 < g.gh && fall(g, i, x, y, v) {
        return;
    }
    if float(g, i, x, y) {
        return;
    }
    if v == LAVA {
        /* clamp((T - LAVA_LO) / 1000, 0.04, 0.45), as world.ts clamp has it (a NaN stays a NaN) */
        let c = (g.t.g(i) as f64 - tf(unsafe { &LAVA_LO }, g.aux.g(i) & 31)) / 1000.0;
        let c = if c < 0.04 { 0.04 } else if c > 0.45 { 0.45 } else { c };
        if rnd() > c {
            return;
        }
    }
    if (v == HONEY || v == CARAMEL) && rnd() > ((g.t.g(i) as f64 + 4.0) / 100.0).clamp(0.02, 0.85) {
        return;
    }
    if v == TAR && rnd() > ((g.t.g(i) as f64 - 40.0) / 100.0).clamp(0.03, 0.85) {
        return;
    }
    if slide(g, i, x, y) {
        return;
    }
    if spread(g, i, x, y, if v == LAVA || ((v == HONEY || v == CARAMEL || v == TAR) && g.t.g(i) < 60.0) { 1 } else if tb(unsafe { &WET }, v) || v == INK { 7 } else { 4 }) {
        return;
    }
    if v != LAVA && v != MORTAR && v != HONEY && v != CARAMEL && v != TAR && y > 0 && g.m.g(i - g.gw) == EMPTY {
        press_candidate(g, i);
    }
}

fn grow(g: &G, i: i32, x: i32, y: i32, b: i32) {
    let m = g.m;
    let gw = g.gw;
    let r = rnd();
    let nx = x + if r < 0.6 { 0 } else if r < 0.8 { -1 } else { 1 };
    let ny = y - 1;
    if ny < 0 || nx < 0 || nx >= gw {
        g.aux.s(i, 0);
        return;
    }
    let j = ny * gw + nx;
    if m.g(j) != EMPTY && (m.g(j) != WATER || unsafe { js_plant_room(j) } == 0) {
        if rnd() < 0.05 {
            g.aux.s(i, 0);
        }
        return;
    }
    sand_set(g, j, PLANT);
    g.stamp.s(j, g.tick);
    g.aux.s(i, 0);
    if b <= 1 {
        unsafe { js_bloom(nx, ny) };
        return;
    }
    g.aux.s(j, (b - 1) as u8);
    if b > 4 && rnd() < 0.2 {
        let lx = x + if rnd() < 0.5 { -1 } else { 1 };
        let lj = y * gw + lx;
        if lx >= 0 && lx < gw && m.g(lj) == EMPTY {
            sand_set(g, lj, PLANT);
            if rnd() < 0.3 {
                g.aux.s(lj, (2 + irnd(b >> 1)) as u8);
            }
        }
    }
}

/* things that do not move, but do things anyway (world.ts sandStatic: cloners, saplings and crops are JS's) */
fn statics(g: &G, i: i32, x: i32, y: i32, v: u8) {
    let m = g.m;
    let gw = g.gw;
    if v == PLANT {
        let a = g.aux.g(i);
        if plant_tip(a) {
            if !g.plant_winter && rnd() < 0.15 {
                grow(g, i, x, y, a as i32);
            }
            return;
        }
        let wet = unsafe { &WET };
        if !((y > 0 && tb(wet, m.g(i - gw)))
            || (y < g.gh - 1 && tb(wet, m.g(i + gw)))
            || (x > 0 && tb(wet, m.g(i - 1)))
            || (x < gw - 1 && tb(wet, m.g(i + 1))))
        {
            return;
        }
        if has(g, x, y, SALTWATER) >= 0 && rnd() < 0.01 {
            m.s(i, EMPTY);
            return;
        }
        let j = has(g, x, y, WATER);
        if j >= 0 && rnd() < 0.05 {
            let s0 = (rnd() * 4.0) as i32;
            for k in 0..4 {
                let q = nb(g, x, y, (s0 + k) & 3);
                if q >= 0 && m.g(q) == EMPTY {
                    let child_age = unsafe { js_shoot_age(i, x) };
                    if child_age < 0 {
                        return;
                    }
                    score(C_SCORE);
                    if rnd() < 0.5 && unsafe { js_drink(j) } != 0 {
                        let tw = js_f32(g.t.g(j));
                        let ta = js_f32(g.t.g(q));
                        m.s(q, PLANT);
                        g.vy.s(q, 0);
                        g.aux.s(q, 0);
                        g.sh.s(q, irnd(256) as u8);
                        g.t.s(q, tw);
                        g.lat.s(q, 0.0);
                        heat_accept(g, q);
                        m.s(j, EMPTY);
                        g.vy.s(j, 0);
                        g.aux.s(j, 0);
                        g.t.s(j, ta);
                        g.lat.s(j, 0.0);
                        heat_accept(g, j);
                    } else {
                        sand_set(g, q, PLANT);
                    }
                    g.aux.s(q, child_age as u8);
                    break;
                }
            }
        }
    } else if v == EMBER {
        for k in 0..4 {
            let j = nb(g, x, y, k);
            if j < 0 {
                continue;
            }
            let t = m.g(j);
            let r = rnd();
            if tb(unsafe { &WET }, t) {
                heat_become(g, i, ASH);
                heat_share(g, i, j);
                score(C_SCORE);
                score(C_HISS);
                return;
            } else if tb(unsafe { &WOODY }, t) && r < 0.015 {
                m.s(j, EMBER);
            } else if (t == OIL && r < 0.3) || ((tb(unsafe { &LEAFY }, t) && t != SEED) && r < 0.1) {
                m.s(j, FIRE);
            } else if t == GUNPOWDER {
                unsafe { js_boom(j) };
                return;
            } else if t == FIREWORK {
                unsafe { js_launch(j) };
            } else if t == NUKE {
                unsafe { js_nuke(j) };
                return;
            }
        }
        let j = nb(g, x, y, 0);
        if j >= 0 && m.g(j) == EMPTY && rnd() < 0.05 {
            let w = if rnd() < 0.3 { SMOKE } else { FIRE };
            sand_set(g, j, w);
        }
        let dm = if g.has_dmask && g.dmask.g(i) != 0 { 2.0 } else { 1.0 };
        if rnd() < (if g.aux.g(i) != 0 { 0.0012 } else { 0.005 }) * dm {
            m.s(i, ASH);
            g.aux.s(i, 0);
        }
    } else if v == TORCH {
        let j = nb(g, x, y, 0);
        if j >= 0 && (m.g(j) == ASH || m.g(j) == SMOKE) {
            m.s(j, EMPTY);
        }
        let mut k = -1;
        while k <= 1 && y > 0 {
            if !(x + k < 0 || x + k >= gw) {
                let j = i - gw + k;
                if m.g(j) == EMPTY && rnd() < (if k != 0 { 0.2 } else { 0.7 }) {
                    sand_set(g, j, FIRE);
                    g.sh.s(j, unsafe { CLEAN_U8 });
                    g.stamp.s(j, g.tick);
                }
            }
            k += 1;
        }
    } else if v == SOIL {
        if y < g.gh - 1 {
            let u = m.g(i + gw);
            if tb(unsafe { &AIRY }, u) || tb(unsafe { &LIQ }, u) {
                heat_become(g, i, SAND);
            }
        }
    } else if v == FAUCET {
        let j = i + gw;
        if y + 1 < g.gh && m.g(j) == EMPTY && rnd() < 0.5 {
            sand_place(g, j, WATER);
        }
    } else if v == GRATE {
        if y > 0 && y + 1 < g.gh && tb(unsafe { &WET }, m.g(i - gw)) && m.g(i + gw) == EMPTY {
            swap(g, i - gw, i + gw);
            g.aux.s(i, 1);
        }
    } else if v == DRAIN {
        for k in 0..4 {
            let j = nb(g, x, y, k);
            if j < 0 {
                continue;
            }
            let t = m.g(j);
            if t == EMPTY
                || t == STONE
                || t == WOOD
                || t == ICE
                || t == TORCH
                || t == FAUCET
                || t == DRAIN
                || t == GLASS
                || t == CLONER
                || t == METAL
                || t == INERT
                || (tb(unsafe { &STILL }, t) && t != FLOWER)
                || t == SAPLING
            {
                continue;
            }
            if rnd() < 0.5 {
                prime_beside(g, j, t);
                heat_vanish(g, j);
            }
        }
    }
}

/* world.ts sandPrimeBeside */
fn prime_beside(g: &G, i: i32, trigger: u8) {
    let charge = if tb(unsafe { &WET }, trigger) { POPSEED }
        else if tb(unsafe { &HOT }, trigger) { BLASTGUM }
        else { return };
    let (x, y) = (i % g.gw, i / g.gw);
    for k in 0..4 {
        let j = nb(g, x, y, k);
        if j >= 0 && g.m.g(j) == charge && g.aux.g(j) == 0 {
            // sandCharge stamps the neighbour so the fuse starts counting next tick.
            unsafe { js_turn(j, j % g.gw, j / g.gw, charge as i32) };
        }
    }
}

/* a flour or pepper grain at rest (sundries.ts sundriesAtRest): one die, and still */
fn sundry_rest(g: &G, i: i32, x: i32, y: i32, v: u8) -> bool {
    if y + 1 >= g.gh {
        return false;
    }
    let (m, gw) = (g.m, g.gw);
    let j = i + gw;
    if pair_flag(unsafe { &CANT }, v, m.g(j))
        && (y == 0 || pair_flag(unsafe { &NOFLOAT }, v, m.g(i - gw)))
        && (x == 0 || pair_flag(unsafe { &CANT }, v, m.g(j - 1)))
        && (x == gw - 1 || pair_flag(unsafe { &CANT }, v, m.g(j + 1)))
    {
        g.vy.s(i, 0);
        rnd();
        return true;
    }
    false
}
/* flour (sundries.ts sundriesFlour): a falling grain by a flame goes up in a flash */
fn flour(g: &G, i: i32, x: i32, y: i32) {
    if sundry_rest(g, i, x, y, FLOUR) {
        return;
    }
    if y + 1 < g.gh && tb(unsafe { &AIRY }, g.m.g(i + g.gw)) && hot_nb(g, x, y) >= 0 {
        heat_become(g, i, FIRE);
        g.sh.s(i, 200); /* SAND_CLEAN */
        score(C_WHOOSH);
        return;
    }
    powder(g, i, x, y);
}
/* pepper (sundries.ts sundriesPepper): with air under it, it falls one tick in three and steps aside one in three */
fn pepper(g: &G, i: i32, x: i32, y: i32) {
    if sundry_rest(g, i, x, y, PEPPER) {
        return;
    }
    let (m, gw) = (g.m, g.gw);
    if y + 1 < g.gh && m.g(i + gw) == EMPTY {
        let r = rnd();
        if r >= 1.0 / 3.0 {
            if r < 2.0 / 3.0 {
                let nx = x + if rnd() < 0.5 { -1 } else { 1 };
                let j = i - x + nx;
                if nx >= 0 && nx < gw && m.g(j) == EMPTY && g.stamp.g(j) != g.tick {
                    swap(g, i, j);
                }
            }
            return;
        }
    }
    powder(g, i, x, y);
}
/* sulfur stink (sundries.ts sandStink): soaked up by water, foam or mud, thins out now and then; warm, it rises; cold, it
   sinks through the lighter gases and creeps along the ground. die for die as in JS */
fn stink(g: &G, i: i32, x: i32, y: i32) {
    let (m, gw) = (g.m, g.gw);
    for k in 0..4 {
        let j = nb(g, x, y, k);
        if j >= 0 {
            let t = m.g(j);
            if t == WATER || t == FOAM || t == MUD {
                heat_vanish(g, i);
                return;
            }
        }
    }
    if rnd() < 1.0 / 900.0 {
        heat_vanish(g, i);
        return;
    }
    if g.t.g(i) > 60.0 {
        if y > 0 {
            let j = i - gw;
            let t = m.g(j);
            if t == EMPTY || ((t == SMOKE || t == STEAM) && g.stamp.g(j) != g.tick) {
                swap(g, i, j);
                return;
            }
        }
        if rnd() < 0.5 {
            let d = if rnd() < 0.5 { -1 } else { 1 };
            if x + d >= 0 && x + d < gw && m.g(i + d) == EMPTY {
                swap(g, i, i + d);
            }
        }
        return;
    }
    if rnd() >= 0.6 {
        return;
    }
    let r = rnd();
    if r < 0.45 {
        if y + 1 < g.gh {
            let j = i + gw;
            let t = m.g(j);
            if t == EMPTY || ((t == STEAM || t == SMOKE || t == GAS) && g.stamp.g(j) != g.tick) {
                swap(g, i, j);
            }
        }
    } else if r < 0.55 {
        if y > 0 && m.g(i - gw) == EMPTY {
            swap(g, i, i - gw);
        }
    } else {
        let dd = if r < 0.775 { -1 } else { 1 };
        if x + dd >= 0 && x + dd < gw && m.g(i + dd) == EMPTY {
            swap(g, i, i + dd);
        }
    }
}

/* one cell's go (world.ts sandTurn) */
fn turn(g: &G, i: i32, x: i32, y: i32, v: u8) {
    if matches!(v, FIRE | EMBER | LAVA) {
        prime_beside(g, i, v);
    }
    match v {
        FIRE => fire(g, i, x, y),
        SMOKE => smoke(g, i, x, y),
        STEAM => steam(g, i, x, y),
        GAS | FUMES | SPORES => gas(g, i, x, y),
        RUBBLE => {
            fall(g, i, x, y, v);
        }
        SAND | ASH | GUNPOWDER | SALT | SEED | PIP | SNOW | LITTER | SOAP | FOAM | MUD => powder(g, i, x, y),
        SUGAR | SULFUR | THERMITE | DOUGH | BREAD | PEARL | PUMICE => powder(g, i, x, y),
        FIREWORK | NUKE | BLASTGUM | POPSEED => unsafe { js_turn(i, x, y, v as i32) },
        STINK => stink(g, i, x, y),
        FLOUR => flour(g, i, x, y),
        PEPPER => pepper(g, i, x, y),
        BURNSULFUR | BURNTHERMITE => unsafe { js_turn(i, x, y, v as i32) },
        _ if tb(unsafe { &LIQ }, v) => liquid(g, i, x, y),
        PLANT | EMBER | TORCH | SOIL | FAUCET | DRAIN | GRATE => statics(g, i, x, y, v),
        ICE => {}
        SAPLING => {
            if rnd() <= 0.007 {
                unsafe { js_sapling(i, x, y) };
            }
        }
        CROP => {
            let up = if y > 0 { g.m.g(i - g.gw) } else { STONE };
            let r = rnd();
            if has(g, x, y, SALTWATER) >= 0 {
                if r < 0.01 {
                    g.m.s(i, EMPTY);
                    heat_sync(g, i);
                }
                return;
            }
            if (g.t.g(i) as f64) < unsafe { CROP_FROST } {
                return;
            }
            if up == CROP {
                return;
            }
            let max_fast = unsafe { CROP_MAX_FAST };
            if up == WHEAT {
                if r < 0.01 * max_fast {
                    unsafe { js_crop(i, x, y, r) };
                }
                return;
            }
            if r <= (if up == WATER { 0.03 } else { 0.008 }) * max_fast {
                unsafe { js_crop(i, x, y, r) };
            }
        }
        CLONER => unsafe { js_turn(i, x, y, v as i32) },
        _ => unsafe { js_turn(i, x, y, v as i32) },
    }
}

#[inline(always)]
fn still_word(w: u32, still_mask: u128, still_mask_ok: bool) -> bool {
    if still_mask_ok {
        word_in_mask(w, still_mask)
    } else {
        w == 0 || unsafe { STILL2[(w & 0xffff) as usize] != 0 && STILL2[(w >> 16) as usize] != 0 }
    }
}

/* a cell at rest, seen to be at rest before it is handed a turn (world.ts sandStep): true if it took its rest */
#[inline(always)]
fn rests(g: &G, i: i32, x: i32, y: i32, v: u8) -> bool {
    let m = g.m;
    let gw = g.gw;
    let gh = g.gh;
    let rk = unsafe { REST[v as usize] };
    if rk == 1 {
        if y + 1 < gh {
            let j = i + gw;
            if pair_flag(unsafe { &CANT }, v, m.g(j))
                && (y == 0 || pair_flag(unsafe { &NOFLOAT }, v, m.g(i - gw)))
                && (x == 0 || pair_flag(unsafe { &CANT }, v, m.g(j - 1)))
                && (x == gw - 1 || pair_flag(unsafe { &CANT }, v, m.g(j + 1)))
            {
                if g.vy.g(i) != 0 {
                    g.vy.s(i, 0);
                }
                skip_rnd(1);
                return true;
            }
        }
    } else if rk == 2 && tb(unsafe { &LIQ }, v) {
        if y + 1 < gh {
            let j = i + gw;
            if pair_flag(unsafe { &CANT }, v, m.g(j))
                && (y == 0 || pair_flag(unsafe { &NOFLOAT }, v, m.g(i - gw)))
                && (x == 0 || (pair_flag(unsafe { &NOFLOW }, v, m.g(j - 1)) && pair_flag(unsafe { &NOFLOW }, v, m.g(i - 1))))
                && (x == gw - 1 || (pair_flag(unsafe { &NOFLOW }, v, m.g(j + 1)) && pair_flag(unsafe { &NOFLOW }, v, m.g(i + 1))))
            {
                if g.vy.g(i) != 0 {
                    g.vy.s(i, 0);
                }
                skip_rnd(3);
                if y > 0 && m.g(i - gw) == EMPTY {
                    press_candidate(g, i);
                }
                return true;
            }
        }
    } else if rk == 3 && !tb(unsafe { &LIQ }, v) {
        let wet = unsafe { &WET };
        if !plant_tip(g.aux.g(i))
            && !((y > 0 && tb(wet, m.g(i - gw)))
                || (y < gh - 1 && tb(wet, m.g(i + gw)))
                || (x > 0 && tb(wet, m.g(i - 1)))
                || (x < gw - 1 && tb(wet, m.g(i + 1))))
        {
            return true;
        }
    }
    false
}

/* 4-cell buried SAND / WATER / OIL / PLANT word resting fast-paths (bit-identical to rests() on all 4 cells) */
const SAND4: u32 = 0x0101_0101;
const WATER4: u32 = 0x0202_0202;
const OIL4: u32 = 0x0303_0303;
const PLANT4: u32 = 0x0909_0909;
#[inline(always)]
fn word_unstamped(g: &G, i0: i32, tk: u32) -> bool {
    unsafe {
        #[cfg(target_feature = "simd128")]
        {
            let stv = v128_load_p(g.stamp, i0 as usize);
            !v128_any_true(i32x4_eq(stv, i32x4_splat(tk as i32)))
        }
        #[cfg(not(target_feature = "simd128"))]
        {
            g.stamp.g(i0) != tk && g.stamp.g(i0 + 1) != tk && g.stamp.g(i0 + 2) != tk && g.stamp.g(i0 + 3) != tk
        }
    }
}
#[inline(always)]
fn rest_sand_word(g: &G, i0: i32, q: i32, tk: u32, sc_mask: u128, sn_mask: u128) -> bool {
    let gw = g.gw;
    unsafe {
        if RNG_MODE == 0 {
            return false;
        }
        if !word_unstamped(g, i0, tk) {
            return false;
        }
        let up_w = g.m32.g((i0 - gw) >> 2);
        if !word_in_mask(up_w, sn_mask) {
            return false;
        }
        let dn_i = i0 + gw;
        let dn_w = g.m32.g(dn_i >> 2);
        if !word_in_mask(dn_w, sc_mask)
            || !mat_in_mask(g.m.g(dn_i - 1), sc_mask)
            || !mat_in_mask(g.m.g(dn_i + 4), sc_mask)
        {
            return false;
        }
        u32_clear_p(g.vy, q as usize);
        skip_rnd(4);
        true
    }
}
#[inline(always)]
fn rest_liquid_word(
    g: &G,
    i0: i32,
    q: i32,
    tk: u32,
    cant_noflow: u128,
    nofloat_nonempty: u128,
    noflow: u128,
) -> bool {
    let gw = g.gw;
    unsafe {
        if RNG_MODE == 0 {
            return false;
        }
        if !word_unstamped(g, i0, tk) {
            return false;
        }
        let up_w = g.m32.g((i0 - gw) >> 2);
        if !word_in_mask(up_w, nofloat_nonempty) {
            return false;
        }
        let dn_i = i0 + gw;
        let dn_w = g.m32.g(dn_i >> 2);
        if !word_in_mask(dn_w, cant_noflow)
            || !mat_in_mask(g.m.g(dn_i - 1), noflow)
            || !mat_in_mask(g.m.g(dn_i + 4), noflow)
            || !mat_in_mask(g.m.g(i0 - 1), noflow)
            || !mat_in_mask(g.m.g(i0 + 4), noflow)
        {
            return false;
        }
        u32_clear_p(g.vy, q as usize);
        skip_rnd(12);
        true
    }
}
#[inline(always)]
fn rest_plant_word(g: &G, i0: i32, q: i32, tk: u32, not_wet_mask: u128) -> bool {
    let gw = g.gw;
    unsafe {
        if !word_unstamped(g, i0, tk) {
            return false;
        }
        let ages = u32_load_p(g.aux, q as usize);
        // All fresh (zero) or all mature (bit 6 or 7 in every byte).
        // Mixed words, including any stalk tips, get the single-cell check.
        if ages != 0 && ((ages | (ages << 1)) & 0x8080_8080) != 0x8080_8080 {
            return false;
        }
        if !word_in_mask(g.m32.g((i0 - gw) >> 2), not_wet_mask)
            || !word_in_mask(g.m32.g((i0 + gw) >> 2), not_wet_mask)
            || !mat_in_mask(g.m.g(i0 - 1), not_wet_mask)
            || !mat_in_mask(g.m.g(i0 + 4), not_wet_mask)
        {
            return false;
        }
        true
    }
}

// A mixed strip of sand and fixed material can rest as a unit. Check
// only the neighbours of the sand lanes, and consume one draw per grain.
#[cfg(target_feature = "simd128")]
#[inline(never)]
fn sand_strip(g: &G, i: i32, allowed_v: v128, sc: u128, sc_v: v128, sn_v: v128) -> bool {
    unsafe {
        let mv = v128_load_p(g.m, i as usize);
        let sand = i8x16_eq(mv, u8x16_splat(SAND));
        if !v128_any_true(sand) || v128_any_true(v128_not_in_mask_16(mv, allowed_v)) {
            return false;
        }
        let j = (i + g.gw) as usize;
        let cf = v128_not_in_mask_16(v128_load_p(g.m, j), sc_v);
        let c_left: u8 = if mat_in_mask(g.m.g(j as i32 - 1), sc) { 0 } else { 0xff };
        let c_right: u8 = if mat_in_mask(g.m.g(j as i32 + 16), sc) { 0 } else { 0xff };
        let cf_l = i8x16_shuffle::<0, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30>(u8x16_splat(c_left), cf);
        let cf_r = i8x16_shuffle::<1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16>(cf, u8x16_splat(c_right));
        let float = v128_not_in_mask_16(v128_load_p(g.m, (i - g.gw) as usize), sn_v);
        if v128_any_true(v128_and(sand, v128_or(v128_or(cf_l, cf_r), v128_or(cf, float)))) {
            return false;
        }
        let stamped = |k| i32x4_eq(v128_load_p(g.stamp, (i + k) as usize), u32x4_splat(g.tick));
        if v128_any_true(v128_or(v128_or(stamped(0), stamped(4)), v128_or(stamped(8), stamped(12)))) {
            return false;
        }
        let vy = v128_load_p(g.vy, i as usize);
        if v128_any_true(v128_and(vy, sand)) {
            v128_store(g.vy.p.add(i as usize).cast(), v128_andnot(vy, sand));
        }
        skip_rnd(i8x16_bitmask(sand).count_ones());
        true
    }
}
// A mixed strip of buried liquid (WATER or OIL) and fixed material can rest as a unit (3 draws per liquid cell).
#[cfg(target_feature = "simd128")]
#[inline(never)]
fn liquid_strip<const MAT: u8>(
    g: &G,
    i: i32,
    allowed_v: v128,
    cnf_v: v128,
    nfn_v: v128,
    nf: u128,
    nf_v: v128,
) -> bool {
    unsafe {
        let mv = v128_load_p(g.m, i as usize);
        let liq = i8x16_eq(mv, u8x16_splat(MAT));
        if !v128_any_true(liq) || v128_any_true(v128_not_in_mask_16(mv, allowed_v)) {
            return false;
        }
        let float_or_air = v128_not_in_mask_16(v128_load_p(g.m, (i - g.gw) as usize), nfn_v);
        if v128_any_true(v128_and(liq, float_or_air)) {
            return false;
        }
        let j = (i + g.gw) as usize;
        let dn_m = v128_load_p(g.m, j);
        let dn_fail = v128_not_in_mask_16(dn_m, cnf_v);
        let dn_nf = v128_not_in_mask_16(dn_m, nf_v);
        let dn_l_edge: u8 = if mat_in_mask(g.m.g(j as i32 - 1), nf) { 0 } else { 0xff };
        let dn_r_edge: u8 = if mat_in_mask(g.m.g(j as i32 + 16), nf) { 0 } else { 0xff };
        let dn_l = i8x16_shuffle::<0, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30>(u8x16_splat(dn_l_edge), dn_nf);
        let dn_r = i8x16_shuffle::<1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16>(dn_nf, u8x16_splat(dn_r_edge));
        let cur_nf = v128_not_in_mask_16(mv, nf_v);
        let cur_l_edge: u8 = if mat_in_mask(g.m.g(i - 1), nf) { 0 } else { 0xff };
        let cur_r_edge: u8 = if mat_in_mask(g.m.g(i + 16), nf) { 0 } else { 0xff };
        let cur_l = i8x16_shuffle::<0, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30>(u8x16_splat(cur_l_edge), cur_nf);
        let cur_r = i8x16_shuffle::<1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16>(cur_nf, u8x16_splat(cur_r_edge));
        let fail = v128_or(v128_or(dn_fail, v128_or(dn_l, dn_r)), v128_or(cur_l, cur_r));
        if v128_any_true(v128_and(liq, fail)) {
            return false;
        }
        let stamped = |k| i32x4_eq(v128_load_p(g.stamp, (i + k) as usize), u32x4_splat(g.tick));
        if v128_any_true(v128_or(v128_or(stamped(0), stamped(4)), v128_or(stamped(8), stamped(12)))) {
            return false;
        }
        let vy = v128_load_p(g.vy, i as usize);
        if v128_any_true(v128_and(vy, liq)) {
            v128_store(g.vy.p.add(i as usize).cast(), v128_andnot(vy, liq));
        }
        skip_rnd(3 * i8x16_bitmask(liq).count_ones());
        true
    }
}
// A mixed strip of resting PLANT (non-tip, no wet neighbours) and fixed material: zero RNG, zero stamp loads!
#[cfg(target_feature = "simd128")]
#[inline(never)]
fn plant_strip(g: &G, i: i32, allowed_v: v128, not_wet: u128, not_wet_v: v128) -> bool {
    unsafe {
        let mv = v128_load_p(g.m, i as usize);
        let pl = i8x16_eq(mv, u8x16_splat(PLANT));
        if !v128_any_true(pl) || v128_any_true(v128_not_in_mask_16(mv, allowed_v)) {
            return false;
        }
        let aux = v128_load_p(g.aux, i as usize);
        let tip = v128_and(u8x16_gt(aux, u8x16_splat(0)), u8x16_lt(aux, u8x16_splat(PLANT_MATURE)));
        if v128_any_true(v128_and(pl, tip)) {
            return false;
        }
        let wet_up = v128_not_in_mask_16(v128_load_p(g.m, (i - g.gw) as usize), not_wet_v);
        let wet_dn = v128_not_in_mask_16(v128_load_p(g.m, (i + g.gw) as usize), not_wet_v);
        let wet_cur = v128_not_in_mask_16(mv, not_wet_v);
        let wl_edge: u8 = if mat_in_mask(g.m.g(i - 1), not_wet) { 0 } else { 0xff };
        let wr_edge: u8 = if mat_in_mask(g.m.g(i + 16), not_wet) { 0 } else { 0xff };
        let wet_l = i8x16_shuffle::<0, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30>(u8x16_splat(wl_edge), wet_cur);
        let wet_r = i8x16_shuffle::<1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16>(wet_cur, u8x16_splat(wr_edge));
        !v128_any_true(v128_and(pl, v128_or(v128_or(wet_up, wet_dn), v128_or(wet_l, wet_r))))
    }
}

fn sand_step(g: &G, parity: i32) {
    let gw = g.gw;
    let gh = g.gh;
    let m = g.m;
    let st = g.stamp;
    let tk = g.tick;
    let still = unsafe { &STILL };
    let still_mask = unsafe { STILL_MASK };
    let still_mask_ok = unsafe { STILL_MASK_OK };
    let pure_rng = unsafe { RNG_MODE != 0 };
    let s_ok = unsafe { SAND_WORD_OK };
    let sc_mask = unsafe { SAND_CANT_MASK };
    let sn_mask = unsafe { SAND_NOFLOAT_MASK };
    let w_ok = unsafe { WATER_WORD_OK };
    let w_cnf = unsafe { WATER_CANT_NOFLOW_MASK };
    let w_nfn = unsafe { WATER_NOFLOAT_NONEMPTY_MASK };
    let w_nf = unsafe { WATER_NOFLOW_MASK };
    let o_ok = unsafe { OIL_WORD_OK };
    let o_cnf = unsafe { OIL_CANT_NOFLOW_MASK };
    let o_nfn = unsafe { OIL_NOFLOAT_NONEMPTY_MASK };
    let o_nf = unsafe { OIL_NOFLOW_MASK };
    let p_ok = unsafe { PLANT_WORD_OK };
    let not_wet_mask = unsafe { NOT_WET_MASK };
    let still_or_sand = still_mask | (1u128 << SAND);
    let still_or_water = still_mask | (1u128 << WATER);
    let still_or_oil = still_mask | (1u128 << OIL);
    let still_or_plant = still_mask | (1u128 << PLANT);
    #[cfg(target_feature = "simd128")]
    let (still_v, still_or_sand_v, sc_v, sn_v, still_or_water_v, w_cnf_v, w_nfn_v, w_nf_v, still_or_oil_v, o_cnf_v, o_nfn_v, o_nf_v, still_or_plant_v, not_wet_v) = (
        mask_to_v128(still_mask),
        mask_to_v128(still_or_sand),
        mask_to_v128(sc_mask),
        mask_to_v128(sn_mask),
        mask_to_v128(still_or_water),
        mask_to_v128(w_cnf),
        mask_to_v128(w_nfn),
        mask_to_v128(w_nf),
        mask_to_v128(still_or_oil),
        mask_to_v128(o_cnf),
        mask_to_v128(o_nfn),
        mask_to_v128(o_nf),
        mask_to_v128(still_or_plant),
        mask_to_v128(not_wet_mask),
    );
    let mut y = gh - 1;
    while y >= 0 {
        let row = y * gw;
        let q0 = row >> 2;
        let q1 = (row + gw) >> 2;
        let inner_y = y > 0 && y + 1 < gh;
        if ((y + parity) & 1) == 1 {
            /* right to left: a word is looked at from its top byte, the first of it the walk comes to */
            let mut x = gw - 1;
            while x >= 0 {
                let mut i = row + x;
                let mut q = i >> 2;
                let mut w = g.m32.g(q);
                if still_word(w, still_mask, still_mask_ok) {
                    loop {
                        #[cfg(target_feature = "simd128")]
                        if (q & 3) == 3 && q - 3 >= q0 {
                            if w == 0 {
                                while q - 15 >= q0 {
                                    let v0 = unsafe { v128_load_p(g.m, ((q - 15) as usize) << 2) };
                                    let v1 = unsafe { v128_load_p(g.m, ((q - 11) as usize) << 2) };
                                    let v2 = unsafe { v128_load_p(g.m, ((q - 7) as usize) << 2) };
                                    let v3 = unsafe { v128_load_p(g.m, ((q - 3) as usize) << 2) };
                                    if v128_any_true(v128_or(v128_or(v0, v1), v128_or(v2, v3))) {
                                        break;
                                    }
                                    q -= 16;
                                }
                                while q - 7 >= q0 {
                                    let v0 = unsafe { v128_load_p(g.m, ((q - 7) as usize) << 2) };
                                    let v1 = unsafe { v128_load_p(g.m, ((q - 3) as usize) << 2) };
                                    if v128_any_true(v128_or(v0, v1)) {
                                        break;
                                    }
                                    q -= 8;
                                }
                                while q - 3 >= q0 {
                                    let v = unsafe { v128_load_p(g.m, ((q - 3) as usize) << 2) };
                                    if v128_any_true(v) {
                                        break;
                                    }
                                    q -= 4;
                                }
                            } else if still_mask_ok {
                                while q - 15 >= q0 {
                                    let v0 = unsafe { v128_load_p(g.m, ((q - 15) as usize) << 2) };
                                    let v1 = unsafe { v128_load_p(g.m, ((q - 11) as usize) << 2) };
                                    let v2 = unsafe { v128_load_p(g.m, ((q - 7) as usize) << 2) };
                                    let v3 = unsafe { v128_load_p(g.m, ((q - 3) as usize) << 2) };
                                    let a = v128_or(v128_not_in_mask_16(v0, still_v), v128_not_in_mask_16(v1, still_v));
                                    let b = v128_or(v128_not_in_mask_16(v2, still_v), v128_not_in_mask_16(v3, still_v));
                                    if v128_any_true(v128_or(a, b)) {
                                        break;
                                    }
                                    q -= 16;
                                }
                                while q - 3 >= q0 {
                                    let v = unsafe { v128_load_p(g.m, ((q - 3) as usize) << 2) };
                                    if v128_any_true(v128_not_in_mask_16(v, still_v)) {
                                        break;
                                    }
                                    q -= 4;
                                }
                            }
                            if q < q0 {
                                break;
                            }
                            w = g.m32.g(q);
                            if !still_word(w, still_mask, still_mask_ok) {
                                break;
                            }
                        }
                        q -= 1;
                        if q < q0 {
                            break;
                        }
                        w = g.m32.g(q);
                        if !still_word(w, still_mask, still_mask_ok) {
                            break;
                        }
                    }
                    if q < q0 {
                        break;
                    }
                    i = (q << 2) + 3;
                    x = i - row;
                }
                if inner_y && x >= 4 && x < gw - 1 {
                    #[cfg(target_feature = "simd128")]
                    if still_mask_ok && x >= 16 {
                        if pure_rng && s_ok && word_in_mask(w, still_or_sand)
                            && sand_strip(g, i - 15, still_or_sand_v, sc_mask, sc_v, sn_v)
                        {
                            x -= 16;
                            continue;
                        }
                        if pure_rng && o_ok && word_in_mask(w, still_or_oil)
                            && liquid_strip::<OIL>(g, i - 15, still_or_oil_v, o_cnf_v, o_nfn_v, o_nf, o_nf_v)
                        {
                            x -= 16;
                            continue;
                        }
                        if pure_rng && w_ok && word_in_mask(w, still_or_water)
                            && liquid_strip::<WATER>(g, i - 15, still_or_water_v, w_cnf_v, w_nfn_v, w_nf, w_nf_v)
                        {
                            x -= 16;
                            continue;
                        }
                        if p_ok && word_in_mask(w, still_or_plant)
                            && plant_strip(g, i - 15, still_or_plant_v, not_wet_mask, not_wet_v)
                        {
                            x -= 16;
                            continue;
                        }
                    }
                    if w == SAND4 && s_ok && rest_sand_word(g, q << 2, q, tk, sc_mask, sn_mask) {
                        x -= 4;
                        continue;
                    }
                    if w == WATER4 && w_ok && rest_liquid_word(g, q << 2, q, tk, w_cnf, w_nfn, w_nf) {
                        x -= 4;
                        continue;
                    }
                    if w == OIL4 && o_ok && rest_liquid_word(g, q << 2, q, tk, o_cnf, o_nfn, o_nf) {
                        x -= 4;
                        continue;
                    }
                    if w == PLANT4 && p_ok && rest_plant_word(g, q << 2, q, tk, not_wet_mask) {
                        x -= 4;
                        continue;
                    }
                }
                for _c in 0..4 {
                    let v = m.g(i);
                    if !tb(still, v) && st.g(i) != tk && !rests(g, i, x, y, v) {
                        turn(g, i, x, y, v);
                    }
                    i -= 1;
                    x -= 1;
                }
            }
        } else {
            let mut x = 0;
            while x < gw {
                let mut i = row + x;
                let mut q = i >> 2;
                let mut w = g.m32.g(q);
                if still_word(w, still_mask, still_mask_ok) {
                    loop {
                        #[cfg(target_feature = "simd128")]
                        if (q & 3) == 0 && q + 4 <= q1 {
                            if w == 0 {
                                while q + 16 <= q1 {
                                    let v0 = unsafe { v128_load_p(g.m, (q as usize) << 2) };
                                    let v1 = unsafe { v128_load_p(g.m, ((q + 4) as usize) << 2) };
                                    let v2 = unsafe { v128_load_p(g.m, ((q + 8) as usize) << 2) };
                                    let v3 = unsafe { v128_load_p(g.m, ((q + 12) as usize) << 2) };
                                    if v128_any_true(v128_or(v128_or(v0, v1), v128_or(v2, v3))) {
                                        break;
                                    }
                                    q += 16;
                                }
                                while q + 8 <= q1 {
                                    let v0 = unsafe { v128_load_p(g.m, (q as usize) << 2) };
                                    let v1 = unsafe { v128_load_p(g.m, ((q + 4) as usize) << 2) };
                                    if v128_any_true(v128_or(v0, v1)) {
                                        break;
                                    }
                                    q += 8;
                                }
                                while q + 4 <= q1 {
                                    let v = unsafe { v128_load_p(g.m, (q as usize) << 2) };
                                    if v128_any_true(v) {
                                        break;
                                    }
                                    q += 4;
                                }
                            } else if still_mask_ok {
                                while q + 16 <= q1 {
                                    let v0 = unsafe { v128_load_p(g.m, (q as usize) << 2) };
                                    let v1 = unsafe { v128_load_p(g.m, ((q + 4) as usize) << 2) };
                                    let v2 = unsafe { v128_load_p(g.m, ((q + 8) as usize) << 2) };
                                    let v3 = unsafe { v128_load_p(g.m, ((q + 12) as usize) << 2) };
                                    let a = v128_or(v128_not_in_mask_16(v0, still_v), v128_not_in_mask_16(v1, still_v));
                                    let b = v128_or(v128_not_in_mask_16(v2, still_v), v128_not_in_mask_16(v3, still_v));
                                    if v128_any_true(v128_or(a, b)) {
                                        break;
                                    }
                                    q += 16;
                                }
                                while q + 4 <= q1 {
                                    let v = unsafe { v128_load_p(g.m, (q as usize) << 2) };
                                    if v128_any_true(v128_not_in_mask_16(v, still_v)) {
                                        break;
                                    }
                                    q += 4;
                                }
                            }
                            if q >= q1 {
                                break;
                            }
                            w = g.m32.g(q);
                            if !still_word(w, still_mask, still_mask_ok) {
                                break;
                            }
                        }
                        q += 1;
                        if q >= q1 {
                            break;
                        }
                        w = g.m32.g(q);
                        if !still_word(w, still_mask, still_mask_ok) {
                            break;
                        }
                    }
                    if q >= q1 {
                        break;
                    }
                    i = q << 2;
                    x = i - row;
                }
                if inner_y && x > 0 && x + 4 < gw {
                    #[cfg(target_feature = "simd128")]
                    if still_mask_ok && x + 16 < gw {
                        if pure_rng && s_ok && word_in_mask(w, still_or_sand)
                            && sand_strip(g, i, still_or_sand_v, sc_mask, sc_v, sn_v)
                        {
                            x += 16;
                            continue;
                        }
                        if pure_rng && o_ok && word_in_mask(w, still_or_oil)
                            && liquid_strip::<OIL>(g, i, still_or_oil_v, o_cnf_v, o_nfn_v, o_nf, o_nf_v)
                        {
                            x += 16;
                            continue;
                        }
                        if pure_rng && w_ok && word_in_mask(w, still_or_water)
                            && liquid_strip::<WATER>(g, i, still_or_water_v, w_cnf_v, w_nfn_v, w_nf, w_nf_v)
                        {
                            x += 16;
                            continue;
                        }
                        if p_ok && word_in_mask(w, still_or_plant)
                            && plant_strip(g, i, still_or_plant_v, not_wet_mask, not_wet_v)
                        {
                            x += 16;
                            continue;
                        }
                    }
                    if w == SAND4 && s_ok && rest_sand_word(g, i, q, tk, sc_mask, sn_mask) {
                        x += 4;
                        continue;
                    }
                    if w == WATER4 && w_ok && rest_liquid_word(g, i, q, tk, w_cnf, w_nfn, w_nf) {
                        x += 4;
                        continue;
                    }
                    if w == OIL4 && o_ok && rest_liquid_word(g, i, q, tk, o_cnf, o_nfn, o_nf) {
                        x += 4;
                        continue;
                    }
                    if w == PLANT4 && p_ok && rest_plant_word(g, i, q, tk, not_wet_mask) {
                        x += 4;
                        continue;
                    }
                }
                for _c in 0..4 {
                    let v = m.g(i);
                    if !tb(still, v) && st.g(i) != tk && !rests(g, i, x, y, v) {
                        turn(g, i, x, y, v);
                    }
                    i += 1;
                    x += 1;
                }
            }
        }
        y -= 1;
    }
    /* the pressure tries, once everything else has had its go */
    let top = unsafe {
        let pn = PRESS_N as f64;
        let pt = PRESS_TRIES;
        if pt < pn { pt } else if pt >= pn { pn } else { f64::NAN }
    };
    let mut kf = top - 1.0;
    while kf >= 0.0 {
        let ki = kf as i32;
        if kf == (ki as f64) && ki < g.n {
            let i = g.plist.g(ki);
            let v = m.g(i);
            if tb(unsafe { &LIQ }, v) && v != LAVA && v != HONEY && v != CARAMEL && v != TAR && !(v == FIZZ && g.aux.g(i) != 0) && i >= gw && m.g(i - gw) == EMPTY {
                pressure(g, i, i / gw);
            }
        }
        kf -= 1.0;
    }
}

/* -------------------------------------------------------------------
   THE PICTURE (game.ts drawWorld: the loop over the cells in view, each
   given its colour, and the glow under the hot ones). the same colours,
   from the same tables, with the same sums and the same side dice, as
   JS: the picture is drawing only, but a picture that is the JS's to the
   bit is one test/wasm.js can check. everything drawn over the cells
   (particles, the village, its works) is still JS's
   ------------------------------------------------------------------- */
static mut PAL: [u32; 32768] = [0; 32768];
static mut LIT: [u32; 32768] = [0; 32768];
static mut WETS: [u32; 256] = [0; 256];
static mut DEEP: [u32; 7 * 17 * 256] = [0; 7 * 17 * 256];
static mut DEEP_SLOT: [u8; 256] = [0; 256];
/* sundries.ts INK_PAL: ink by its colour (1 to 6), strength (0 to 7) and shade */
static mut INKP: [u32; 6 * 8 * 256] = [0; 6 * 8 * 256];
static mut MUSH: [u32; 256] = [0; 256];
static mut GLOWP: [u32; 1024] = [0; 1024];
static mut LEAF: [u8; 256] = [0; 256];
/* the colours: HAZE_TINT, CHILL_TINT, COLD_TINT, WIN_DARK, DOOR_KNOB, P_SKIN32, INERT_GLINT, LAVA_COOL, LAVA_WARM,
   LAVA_HOT, LAVA_GLASS, LAVA_METAL; and GLOW_PAL's length, GLOW_T0 and GLOW_STEP (sim.js simTables) */
static mut COLS: [u32; 16] = [0; 16];
static mut GLOW_N: i32 = 1;
static mut GLOW_T0: f64 = 400.0;
static mut GLOW_STEP: f64 = 10.0;
/* sundries.ts ROAD_DASH: the road's yellow dash, #f0c840 */
const ROAD_DASH: u32 = 0xff40c8f0;
const K_HAZE: usize = 0;
const K_CHILL: usize = 1;
const K_COLD: usize = 2;
const K_WIN: usize = 3;
const K_KNOB: usize = 4;
const K_SKIN: usize = 5;
const K_GLINT: usize = 6;
const K_LCOOL: usize = 7;
const K_LWARM: usize = 8;
const K_LHOT: usize = 9;
const K_LGLASS: usize = 10;
const K_LMETAL: usize = 11;
const CLONE_PEASANT: u8 = 255;
const BLACK: u32 = 0xff000000;

#[derive(Clone, Copy)]
struct D {
    px: P<u32>,
    gp: P<u32>,
    bg: P<u32>,
    wave: P<u8>,
    haze: P<i8>,
    dep: P<u8>,
    gw: i32,
    gh: i32,
}
static mut DGRID: Option<D> = None;

#[inline(always)]
fn col(k: usize) -> u32 {
    unsafe { COLS[k] }
}
#[inline(always)]
fn pal(v: u8, s: i32) -> u32 {
    unsafe { *PAL.get_unchecked((((v as usize) << 8) | (s as usize & 255)) & 32767) }
}
#[inline(always)]
fn lit(v: u8, s: i32) -> u32 {
    unsafe { *LIT.get_unchecked((((v as usize) << 8) | (s as usize & 255)) & 32767) }
}
/* world.ts mix32, with the same cool shadow on stone and wood as game.ts */
#[inline(always)]
fn shadow(c: u32) -> u32 {
    BLACK | (((c & 0xfefefe) >> 1) + ((0xff201629u32 & 0xfefefe) >> 1))
}
/* heat.ts blend32: each channel a + (b - a) * f, as JS truncates it (ToInt32, then & 255) */
#[inline(always)]
fn blend32(a: u32, b: u32, f: f64) -> u32 {
    let ar = (a & 255) as f64;
    let ag = ((a >> 8) & 255) as f64;
    let ab = ((a >> 16) & 255) as f64;
    let r = ar + (((b & 255) as f64) - ar) * f;
    let gg = ag + ((((b >> 8) & 255) as f64) - ag) * f;
    let bb = ab + ((((b >> 16) & 255) as f64) - ab) * f;
    0xff000000 | ((((bb as i32) & 255) as u32) << 16) | ((((gg as i32) & 255) as u32) << 8) | (((r as i32) & 255) as u32)
}
#[inline(always)]
fn clampf(v: f64, a: f64, b: f64) -> f64 {
    if v < a {
        a
    } else if v > b {
        b
    } else {
        v
    }
}
fn glow_col(t: f64) -> u32 {
    unsafe {
        let mut k = js_to_i32((t - GLOW_T0) / GLOW_STEP);
        if k < 0 {
            k = 0;
        } else if k > GLOW_N - 1 {
            k = GLOW_N - 1;
        }
        GLOWP[k as usize & 1023]
    }
}
fn glow_mix(t: f64) -> f64 {
    if t < 450.0 {
        0.0
    } else {
        let f = (t - 450.0) / 650.0;
        /* (Math.min(0.85, f): a NaN stays a NaN) */
        if f > 0.85 {
            0.85
        } else {
            f
        }
    }
}
/* game.ts lavaCol */
fn lava_col(t: f64, a: u8, flick: u32) -> u32 {
    let mut c = if t < 1250.0 {
        blend32(col(K_LCOOL), col(K_LWARM), clampf((t - 900.0) / 350.0, 0.0, 1.0))
    } else {
        blend32(col(K_LWARM), col(K_LHOT), clampf((t - 1250.0) / 600.0, 0.0, 1.0))
    };
    c = blend32(c, flick, 0.25);
    if a == GLASS {
        c = blend32(c, col(K_LGLASS), 0.35);
    } else if a == METAL {
        c = blend32(c, col(K_LMETAL), 0.3);
    }
    c
}

fn draw(g: &G, d: &D, x0: i32, x1: i32, t: f64, flick: i32) -> i32 {
    let m = g.m;
    let sh = g.sh;
    let aux = g.aux;
    let tt = g.t;
    let gw = g.gw;
    let gh = g.gh;
    let n = g.n;
    if x0 < 0 || x1 < x0 || x1 > gw || d.gw != gw || d.gh != gh {
        return -1;
    }
    let px = d.px;
    let gp = d.gp;
    let bg = d.bg;
    let airy = unsafe { &AIRY };
    let mut hot = 0;
    /* (the glow is made afresh each frame, for the columns in view) */
    #[cfg(not(feature = "checked"))]
    {
        let cw = (x1 - x0) as usize;
        if x0 == 0 && x1 == gw {
            unsafe { core::ptr::write_bytes(gp.p, 0, n as usize); }
        } else if cw > 0 {
            for y in 0..gh {
                unsafe { core::ptr::write_bytes(gp.p.add((y * gw + x0) as usize), 0, cw); }
            }
        }
    }
    #[cfg(feature = "checked")]
    {
        for y in 0..gh {
            for x in x0..x1 {
                gp.s(y * gw + x, 0);
            }
        }
    }
    /* (gp's plus-signs reach a cell either side, and the rows over and under: JS lets a write off the end go by) */
    let gps = |j: i32, c: u32| {
        if j >= 0 && j < n {
            gp.s(j, c);
        }
    };
    for y in 0..gh {
        let row = y * gw;
        for x in x0..x1 {
            let i = row + x;
            let v = m.g(i);
            let tc = tt.g(i) as f64;
            if v == EMPTY {
                /* hot air shimmers and glows a little; cold air has a blue chill to it */
                if tc > 45.0 {
                    let j = if tc > 70.0 && x > 0 && x < gw - 1 { i + d.haze.g(y) as i32 } else { i };
                    let b = if j >= 0 && j < n { bg.g(j) } else { 0 };
                    px.s(i, blend32(b, col(K_HAZE), if tc > 545.0 { 0.33 } else { (tc - 45.0) * 0.00066 }));
                } else if tc < 5.0 {
                    px.s(i, blend32(bg.g(i), col(K_CHILL), if tc < -45.0 { 0.3 } else { (5.0 - tc) * 0.006 }));
                } else {
                    px.s(i, bg.g(i));
                }
                continue;
            }
            let s = sh.g(i) as i32;
            let slot = unsafe { DEEP_SLOT[v as usize] };
            if slot != 0 {
                /* how far down into this pool are we */
                let dd = if y > 0 && m.g(i - gw) == v {
                    let q = d.dep.g(x) as i32 + 1;
                    if q < 15 {
                        q
                    } else {
                        15
                    }
                } else {
                    0
                };
                d.dep.s(x, dd as u8);
                let glint = (dd == 0 && (d.wave.g(x) & 1) != 0) || (g.lat.g(i) as f64 > 0.0 && rnd() < 0.3);
                let k = (if glint { 16 << 8 } else { dd << 8 }) | s;
                let mut c = unsafe { *DEEP.get_unchecked((slot as usize - 1) * 17 * 256 + k as usize) };   /* (slot 1 to 7, k under 17 * 256) */
                if v == FIZZ || v == HONEY {
                    let a = aux.g(i) & !FIZZ_VENT;
                    if a > FIZZ_RISE {
                        c = 0xffffffff;
                        gp.s(i, c);
                        hot += 1;
                    } else if a != 0 {
                        let f = blend32(pal(v, s), if v == FIZZ { 0xffffe8ff } else { 0xffbbffff }, 0.62);
                        c = if a > FIZZ_PAUSE { f } else {
                            blend32(pal(if v == FIZZ { WATER } else { v }, s), f, a as f64 / FIZZ_PAUSE as f64)
                        };
                    } else if v == FIZZ && ((x * 13 + (x * x >> 2) + y + flick) & 31) == 0 {
                        c = blend32(c, 0xffffffff, 0.68);
                    }
                }
                /* quicksilver with gold in it (curios.ts) */
                if v == QUICKSILVER && aux.g(i) != 0 {
                    c = blend32(c, pal(GOLD, s), 0.45);
                }
                let latent = g.lat.g(i);
                if (v == WATER || v == SALTWATER || v == FIZZ) && latent < 0.0 {
                    px.s(i, blend32(c, pal(ICE, s), (-(latent as f64) * 0.001).min(0.7)));
                } else {
                    px.s(i, c);
                }
                if v == ACID && dd < 2 {
                    gp.s(i, c);
                }
            } else if v == STONE {
                let above = if y > 0 { m.g(i - gw) } else { v };
                let bed = (y + (d.wave.g(x) >> 2) as i32 + (s >> 7)) & 31;
                let c = pal(v, (bed << 3) | (s & 7));
                px.s(i, if above == v { c } else if above == EMPTY { lit(v, s) } else { shadow(c) });
            } else if v == SAND || v == PLANT {
                /* The same column scratch as the liquids. Count wet sand
                   and wilted leaves too, so no old depth leaks through. */
                let above = if y > 0 { m.g(i - gw) } else { EMPTY };
                let depth = if above == v { (d.dep.g(x) as i32 + 1).min(15) } else { 0 };
                d.dep.s(x, depth as u8);
                if v == SAND {
                    if above == WATER || (y < gh - 1 && m.g(i + gw) == WATER)
                        || (x > 0 && m.g(i - 1) == WATER) || (x < gw - 1 && m.g(i + 1) == WATER)
                    {
                        px.s(i, unsafe { WETS[s as usize] });
                    } else {
                        let level = if depth == 0 && above != EMPTY { 3 } else { depth.min(7) };
                        px.s(i, lit(v, (level << 5) | (s & 31)));
                    }
                } else if aux.g(i) >= PLANT_WILT {
                    px.s(i, pal(LITTER, s));
                } else {
                    let level = ((depth + (s >> 6)) >> 1).min(7);
                    px.s(i, lit(v, (level << 5) | (s & 31)));
                }
            } else if v == WOOD {
                let lit_edge = (x > 0 && m.g(i - 1) == EMPTY) || (y > 0 && m.g(i - gw) == EMPTY);
                let c = pal(v, s);
                px.s(i, if lit_edge { lit(v, s) } else if x < gw - 1 && m.g(i + 1) == EMPTY { shadow(c) } else { c });
            } else if v == LAVA {
                let fl = pal(v, (rnd() * 256.0) as i32);
                let c = lava_col(tc, aux.g(i), fl);
                px.s(i, c);
                gp.s(i, c);
                gps(i - gw, c);
                gps(i + gw, c);
                if x > 0 {
                    gp.s(i - 1, c);
                }
                if x < gw - 1 {
                    gp.s(i + 1, c);
                }
                hot += 1;
                continue;
            } else if v == FIRE || v == EMBER {
                /* the glow gets a little plus-sign per hot cell, so a lone spark still shows */
                let c = pal(v, (rnd() * 256.0) as i32);
                px.s(i, c);
                gp.s(i, c);
                gps(i - gw, c);
                gps(i + gw, c);
                if x > 0 {
                    gp.s(i - 1, c);
                }
                if x < gw - 1 {
                    gp.s(i + 1, c);
                }
                hot += 1;
            } else if v == CLONER {
                let a = aux.g(i);
                px.s(
                    i,
                    if a != 0 && ((x + y + flick) & 1) != 0 {
                        if a == CLONE_PEASANT {
                            col(K_SKIN)
                        } else {
                            pal(a, s)
                        }
                    } else {
                        pal(v, (x + y) & 1)
                    },
                );
            } else if v == NUKE {
                let on = (if aux.g(i) > 200 { (t * 12.0) as i32 } else { (t * 3.0) as i32 }) & 1;
                let c = pal(v, if on != 0 { 0 } else { 1 });
                px.s(i, c);
                if on != 0 {
                    gp.s(i, c);
                    hot += 1;
                }
            } else if v == SMOKE && aux.g(i) != 0 {
                let a = aux.g(i);
                let c = unsafe { MUSH[a as usize] };
                px.s(i, c);
                if a > 170 {
                    gp.s(i, c);
                    hot += 1;
                }
            } else if v == FIREWORK {
                px.s(i, pal(v, (y + (s & 1)) & 3));
            } else if v == PLANK {
                if aux.g(i) == 1 {
                    px.s(i, col(K_WIN));
                } else {
                    let f = if y > 0 && m.g(i - gw) == EMPTY { lit(v, s) } else { pal(v, s) };
                    px.s(i, if y % 3 == 0 || (x + (y / 3) * 5) % 7 == 0 { blend32(f, BLACK, 0.22) } else { f });
                }
            } else if v == THATCH {
                let f = if y > 0 && m.g(i - gw) == EMPTY { lit(v, s) } else { pal(v, s) };
                px.s(i, if y % 3 == 2 && (x + y) % 4 != 0 { blend32(f, BLACK, 0.22) } else { f });
            } else if v == DOOR {
                let a = aux.g(i);
                px.s(
                    i,
                    if a == 5 {
                        col(K_KNOB)
                    } else if a == 1 {
                        blend32(pal(v, s), BLACK, 0.35)
                    } else {
                        pal(v, s)
                    },
                );
            } else if v == LADDER {
                let a = aux.g(i);
                px.s(
                    i,
                    if a != 1 {
                        pal(v, s)
                    } else if y % 3 == 0 {
                        lit(v, s)
                    } else {
                        blend32(bg.g(i), BLACK, 0.3)
                    },
                );
            } else if (v == FLOWER || (BREADBERRY..=RAINCUP).contains(&v) || (LEAPOD..=SPLITCAP).contains(&v)) && aux.g(i) >= PLANT_WILT {
                px.s(i, pal(LITTER, s));
            } else if v == HONEYBELL && (s & 7) == 7 && aux.g(i) >= 128 {
                px.s(i, pal(v, s));
                gp.s(i, pal(v, 5));
                hot += 1;
            } else if v == SOIL {
                let f = if y > 0 && (tb(airy, m.g(i - gw)) || tb(unsafe { &LEAF }, m.g(i - gw))) { lit(v, s) } else { pal(v, s) };
                px.s(i, if (x & 1) != 0 { f } else { blend32(f, BLACK, 0.2) });
            } else if v == WHEAT {
                /* the ear at the top of the stalk, nodding in the breeze (bit 1 of d.wave) */
                if y > 0 && !tb(unsafe { &LEAFY }, m.g(i - gw)) {
                    let a = (d.wave.g(x) & 2) != 0;
                    px.s(i, if a { lit(v, 3) } else { pal(v, 3) });
                    if m.g(i - gw) == EMPTY {
                        px.s(i - gw, blend32(px.g(i - gw), lit(v, 2), if a { 0.75 } else { 0.5 }));
                    }
                } else {
                    px.s(i, pal(v, s % 3));
                }
            } else if v == LAMP {
                let c = pal(v, (s + flick) & 255);
                px.s(i, c);
                gp.s(i, c);
                hot += 1;
            } else if v == BRICK {
                let f = if y > 0 && tb(airy, m.g(i - gw)) { lit(v, s) } else { pal(v, s) };
                let a = y % 3 == 0
                    || (x > 0 && x < gw - 1 && m.g(i - 1) == v && m.g(i + 1) == v && (x + (y / 3) * 2) % 4 == 0);
                px.s(i, if a { blend32(f, BLACK, 0.25) } else { f });
            } else if v == FIREBRICK {
                let f = if y > 0 && tb(airy, m.g(i - gw)) { lit(v, s) } else { pal(v, s) };
                let a = (y & 1) == 0 || ((x + (y >> 1) * 2) % 3 == 0);
                px.s(i, if a { blend32(f, BLACK, 0.18) } else { f });
            } else if v == CONCRETE {
                let f = if y > 0 && tb(airy, m.g(i - gw)) { lit(v, s) } else { pal(v, s) };
                px.s(i, if y % 4 == 0 { blend32(f, BLACK, 0.12) } else { f });
            } else if v == STAINED {
                let a = aux.g(i) as i32 % 3;
                px.s(i, blend32(pal(v, a), bg.g(i), 0.25));
                if unsafe { js_lit(x, y) } != 0 {
                    let c = blend32(pal(v, a), 0xffffffff, 0.2);
                    px.s(i, c);
                    gp.s(i, c);
                    hot += 1;
                }
            } else if v == LINEN {
                let a = aux.g(i) as i32;
                px.s(i, pal(v, (if a == 6 { 0 } else if a != 0 { a } else { 1 + ((s >> 5) % 5) }) + 6 * ((s >> 3) & 7)));
            } else if v == MOONROCK {
                let w = (unsafe { js_sin(x as f64 * 0.31 + y as f64 * 0.23 + t * 0.9) } * 20.0) as i32;
                px.s(i, pal(v, (s + w) & 255));
                if ((x * 5 + y * 11) % 7) == 0 {
                    px.s(i, blend32(px.g(i), BLACK, 0.3));
                }
            } else if v == TRESTLE {
                /* (JS reads past the ends of the grid as undefined: not the trestle) */
                let a = (i == 0 || m.g(i - 1) != v) || (i + 1 >= n || m.g(i + 1) != v) || ((x + y) & 3) == 0 || ((x - y + 400) & 3) == 0;
                px.s(i, if a { pal(v, s) } else { blend32(bg.g(i), BLACK, 0.4) });
            } else if v == GIRDER {
                let a = ((x + y) % 3 == 0) || ((x - y + 300) % 3 == 0);
                px.s(i, if a { pal(v, s) } else { blend32(bg.g(i), BLACK, 0.35) });
            } else if v == RIMESTONE {
                let glint = tc < 0.0 && ((x + 2 * y - flick) & 15) < 2;
                px.s(i, if glint { lit(v, 3) } else { pal(v, s) });
            } else if v == GOLD || v == COAL {
                px.s(i, if y > 0 && tb(airy, m.g(i - gw)) { lit(v, s) } else { pal(v, s) });
                if ((x * 7 + y * 13 + flick) % (if v == GOLD { 23 } else { 97 })) == 0 {
                    px.s(i, if v == GOLD { col(K_GLINT) } else { pal(v, 3) });
                }
            } else if v == INERT {
                let w = (unsafe { js_sin(x as f64 * 0.21 + y as f64 * 0.17 + t * 1.6) } * 40.0) as i32;
                px.s(i, pal(v, (s + w) & 255));
                if ((x * 7 + y * 13 + flick) % 89) == 0 {
                    px.s(i, col(K_GLINT));
                }
            } else if (v == BLASTGUM || v == POPSEED) && aux.g(i) != 0 {
                let a = aux.g(i);
                let c = if (a & if a > 30 { 8 } else { 2 }) != 0 { 0xffffffff }
                        else if v == BLASTGUM { 0xff228aff } else { 0xffffcd44 };
                px.s(i, c);
                gp.s(i, c);
                hot += 1;
            } else if v == GLOWCAP {
                /* a glowcap lights itself, and pulses slowly (curios.ts) */
                px.s(i, pal(v, s));
                gp.s(i, pal(v, if ((x + y + (flick >> 2)) & 7) < 4 { 0 } else { 3 }));
                hot += 1;
            } else if v == INK {
                /* (sundries.ts inkColour) */
                let a = aux.g(i);
                let c = if (a & 7) < 1 || (a & 7) > 6 { 3 } else { (a & 7) as usize };
                px.s(i, unsafe { *INKP.get_unchecked(((c - 1) * 8 + ((a >> 3) & 7) as usize) * 256 + s as usize) });
            } else if v == PEARL {
                px.s(i, if ((x * 7 + y * 13 + flick) & 31) < 2 { 0xffffffff } else { pal(v, s) });
            } else if v == SEAGLASS && aux.g(i) != 0 && (aux.g(i) <= TIDE_REACH || aux.g(i) >= TIDE_REST - 1) {
                /* tideLit and tideLight (tidepool.ts) */
                let a = aux.g(i);
                let light = lit(PEARL, s);
                let c = if a <= TIDE_REACH { light } else { blend32(pal(v, s), light, if a == TIDE_REST { 0.7 } else { 0.35 }) };
                px.s(i, c);
                gp.s(i, c);
                hot += 1;
            } else if v == BURNSULFUR || v == BURNTHERMITE {
                /* (sundries.ts) a flicker, by the shade and the clock */
                let c = pal(v, (s + flick) & 3);
                px.s(i, c);
                gp.s(i, c);
                hot += 1;
            } else if v == ROAD && y > 0 && tb(airy, m.g(i - gw)) && ((x >> 2) & 3) == 0 {
                /* the dash, along the top (sundries.ts) */
                px.s(i, ROAD_DASH);
            } else {
                px.s(i, if y > 0 && m.g(i - gw) == EMPTY { lit(v, s) } else { pal(v, s) });
                if v == TORCH && y > 0 {
                    gp.s(i, pal(FIRE, 1));
                    hot += 1;
                }
            }
            /* anything hot enough glows: dull red, cherry, orange, yellow, white. anything well below freezing frosts over */
            if tc > 450.0 {
                if v != FIRE && v != EMBER && v != TORCH && !tb(airy, v) {
                    let f = glow_mix(tc);
                    let c = blend32(px.g(i), glow_col(tc), f);
                    px.s(i, c);
                    if tc > 560.0 {
                        gp.s(i, blend32(BLACK, c, f));
                        hot += 1;
                    }
                }
            } else if tc < -5.0 && !tb(airy, v) {
                px.s(i, blend32(px.g(i), col(K_COLD), if tc < -80.0 { 0.45 } else { (-5.0 - tc) * 0.006 }));
            }
        }
    }
    hot
}

/* -------------------------------------------------------------------
   THE DOOR (what sim.js calls)
   ------------------------------------------------------------------- */
#[no_mangle]
pub extern "C" fn sim_abi() -> i32 {
    ABI
}
#[no_mangle]
pub extern "C" fn sim_known_mats() -> i32 {
    KNOWN_MATS
}
/* where table k is, to be filled in from JS */
#[no_mangle]
pub extern "C" fn sim_tab(k: i32) -> i32 {
    unsafe {
        (match k {
            0 => KP.as_mut_ptr() as usize,
            1 => IC.as_mut_ptr() as usize,
            2 => BK.as_mut_ptr() as usize,
            3 => HC.as_mut_ptr() as usize,
            4 => T0.as_mut_ptr() as usize,
            5 => HI.as_mut_ptr() as usize,
            6 => HI_L.as_mut_ptr() as usize,
            7 => LO.as_mut_ptr() as usize,
            8 => LO_L.as_mut_ptr() as usize,
            9 => SRC.as_mut_ptr() as usize,
            10 => POW.as_mut_ptr() as usize,
            11 => LAVA_LO.as_mut_ptr() as usize,
            12 => HS.as_mut_ptr() as usize,
            13 => HLAT.as_mut_ptr() as usize,
            20 => DENS.as_mut_ptr() as usize,
            21 => FREE.as_mut_ptr() as usize,
            22 => CANT.as_mut_ptr() as usize,
            23 => NOFLOAT.as_mut_ptr() as usize,
            24 => NOFLOW.as_mut_ptr() as usize,
            25 => STILL.as_mut_ptr() as usize,
            26 => LIQ.as_mut_ptr() as usize,
            27 => WET.as_mut_ptr() as usize,
            28 => WOODY.as_mut_ptr() as usize,
            29 => LEAFY.as_mut_ptr() as usize,
            30 => AIRY.as_mut_ptr() as usize,
            31 => HOT.as_mut_ptr() as usize,
            32 => FLUID.as_mut_ptr() as usize,
            33 => REST.as_mut_ptr() as usize,
            34 => STILL2.as_mut_ptr() as usize,
            35 => AQ2.as_mut_ptr() as usize,
            36 => IQ2.as_mut_ptr() as usize,
            37 => BQ2.as_mut_ptr() as usize,
            50 => PAL.as_mut_ptr() as usize,
            51 => LIT.as_mut_ptr() as usize,
            52 => WETS.as_mut_ptr() as usize,
            53 => DEEP.as_mut_ptr() as usize,
            54 => DEEP_SLOT.as_mut_ptr() as usize,
            55 => MUSH.as_mut_ptr() as usize,
            56 => GLOWP.as_mut_ptr() as usize,
            57 => LEAF.as_mut_ptr() as usize,
            58 => COLS.as_mut_ptr() as usize,
            59 => INKP.as_mut_ptr() as usize,
            40 => (&raw mut RNG_STATE) as usize,
            41 => CNT.as_mut_ptr() as usize,
            42 => FIRE_BUF.as_mut_ptr() as usize,
            _ => 0,
        }) as i32
    }
}
#[no_mangle]
pub extern "C" fn sim_consts(
    ambient: f64,
    t_max: f64,
    t_min: f64,
    heat_fast: i32,
    clean: f64,
    vmax: f64,
    press_tries: f64,
    press_scan: i32,
    w_set: f64,
    w_draught: f64,
) {
    unsafe {
        AMBIENT = ambient;
        T_MAX = t_max;
        T_MIN = t_min;
        HEAT_FAST = heat_fast;
        CLEAN = clean;
        CLEAN_U8 = js_to_u8(clean);
        VMAX = vmax;
        PRESS_TRIES = press_tries;
        PRESS_SCAN = press_scan;
        W_SET = w_set;
        W_DRAUGHT = w_draught;
    }
}
#[no_mangle]
pub extern "C" fn sim_crop_consts(frost: f64, max_fast: f64) {
    unsafe {
        CROP_FROST = frost;
        CROP_MAX_FAST = max_fast;
    }
}
#[no_mangle]
pub extern "C" fn sim_heat_consts(has_bq2: i32, band_hi32: i32, airw: i32, amb32: i32) {
    unsafe {
        HAS_BQ2 = has_bq2 != 0;
        BAND_HI32 = band_hi32 as u32;
        AIRW = airw != 0;
        AMB32 = amb32 as u32;
        AMB64 = (AMB32 as u64) | ((AMB32 as u64) << 32);
        let mut sm: u128 = 0;
        let mut am: u128 = 0;
        let mut im: u128 = 0;
        let mut bm: u128 = 0;
        let mut bnm: u128 = 0;
        let band_hi_f = f32::from_bits(BAND_HI32);
        let neg_band_ok = HAS_BQ2 && band_hi_f.is_finite() && band_hi_f >= 0.0;
        let mut ncm: u128 = 0;
        let mut ssm: u128 = 0;
        let mut lsm: u128 = 0;
        let mut nwm: u128 = 0;
        let mut sc: u128 = 0;
        let mut sn: u128 = 0;
        let mut w_cnf: u128 = 0;
        let mut w_nfn: u128 = 0;
        let mut w_nf: u128 = 0;
        let mut o_cnf: u128 = 0;
        let mut o_nfn: u128 = 0;
        let mut o_nf: u128 = 0;
        for v in 0..128usize {
            let bit = 1u128 << v;
            let pair = v | (v << 8);
            if STILL[v] != 0 {
                sm |= bit;
            }
            if AQ2[pair] != 0 {
                am |= bit;
            }
            if IQ2[pair] != 0 {
                im |= bit;
            }
            if HAS_BQ2 && BQ2[pair] != 0 {
                bm |= bit;
                if neg_band_ok && LO[v] <= -band_hi_f {
                    bnm |= bit;
                }
            }
            let sv = SRC[v] as f64;
            if v != EMPTY as usize && LIQ[v] == 0 {
                ncm |= bit;
                if (sv == 0.0 || sv != sv) && v != METAL as usize {
                    ssm |= bit;
                }
            } else if v != EMPTY as usize && LIQ[v] != 0 && (sv == 0.0 || sv != sv) && v != METAL as usize {
                let alpha = (KP[(v << MAT_SHIFT) | v] as f64) * (IC[v] as f64);
                if alpha >= 0.0 && alpha <= 0.5 {
                    lsm |= bit;
                }
            }
            if WET[v] == 0 {
                nwm |= bit;
            }
            if CANT[((SAND as usize) << MAT_SHIFT) | v] != 0 {
                sc |= bit;
            }
            if NOFLOAT[((SAND as usize) << MAT_SHIFT) | v] != 0 {
                sn |= bit;
            }
            let wi = ((WATER as usize) << MAT_SHIFT) | v;
            if CANT[wi] != 0 && NOFLOW[wi] != 0 {
                w_cnf |= bit;
            }
            if v != EMPTY as usize && NOFLOAT[wi] != 0 {
                w_nfn |= bit;
            }
            if NOFLOW[wi] != 0 {
                w_nf |= bit;
            }
            let oi = ((OIL as usize) << MAT_SHIFT) | v;
            if CANT[oi] != 0 && NOFLOW[oi] != 0 {
                o_cnf |= bit;
            }
            if v != EMPTY as usize && NOFLOAT[oi] != 0 {
                o_nfn |= bit;
            }
            if NOFLOW[oi] != 0 {
                o_nf |= bit;
            }
        }
        STILL_MASK = sm;
        let mut sm_ok = STILL[0] != 0;
        if sm_ok {
            for idx in 0..65536usize {
                let a = idx & 255;
                let b = idx >> 8;
                let expected = STILL[a] != 0 && STILL[b] != 0;
                if (STILL2[idx] != 0) != expected {
                    sm_ok = false;
                    break;
                }
            }
        }
        STILL_MASK_OK = sm_ok;
        AQ_MASK = am;
        IQ_MASK = im;
        BQ_MASK = bm;
        BQ_NEG_MASK = bnm;
        EMPTY_NO_PHASE = LO[0] <= -1.0e9 && HI[0] >= 1.0e9;
        AQ_IN_BQ = HAS_BQ2 && (am & !bm) == 0;
        NO_CONV_MASK = ncm;
        SOLID_SIMPLE_MASK = ssm;
        LIQ_SIMPLE_MASK = lsm;
        for v in 0..256usize {
            let mut f = 0u8;
            if v < 128 {
                let bit = 1u128 << v;
                if (am & bit) != 0 { f |= FL_AQ; }
                if (im & bit) != 0 { f |= FL_IQ; }
                if (bm & bit) != 0 { f |= FL_BQ; }
                if (bnm & bit) != 0 { f |= FL_BQ_NEG; }
                if (ncm & bit) != 0 { f |= FL_NO_CONV; }
                if (ssm & bit) != 0 { f |= FL_SOLID_SIMPLE | FL_AIR_SOLID; }
                if v == 0 { f |= FL_AIR_SOLID; }
                if (lsm & bit) != 0 { f |= FL_LIQ_SIMPLE; }
            }
            MAT_FLAGS[v] = f;
        }
        NOT_WET_MASK = nwm;
        SAND_CANT_MASK = sc;
        SAND_NOFLOAT_MASK = sn;
        SAND_WORD_OK = STILL[SAND as usize] == 0 && REST[SAND as usize] == 1;
        WATER_CANT_NOFLOW_MASK = w_cnf;
        WATER_NOFLOAT_NONEMPTY_MASK = w_nfn;
        WATER_NOFLOW_MASK = w_nf;
        WATER_WORD_OK = STILL[WATER as usize] == 0 && LIQ[WATER as usize] != 0 && REST[WATER as usize] == 2 && NOFLOW[((WATER as usize) << MAT_SHIFT) | WATER as usize] != 0;
        OIL_CANT_NOFLOW_MASK = o_cnf;
        OIL_NOFLOAT_NONEMPTY_MASK = o_nfn;
        OIL_NOFLOW_MASK = o_nf;
        OIL_WORD_OK = STILL[OIL as usize] == 0 && LIQ[OIL as usize] != 0 && REST[OIL as usize] == 2 && NOFLOW[((OIL as usize) << MAT_SHIFT) | OIL as usize] != 0;
        PLANT_WORD_OK = STILL[PLANT as usize] == 0 && LIQ[PLANT as usize] == 0 && REST[PLANT as usize] == 3 && WET[PLANT as usize] == 0;
    }
}
#[no_mangle]
pub extern "C" fn sim_scratch_bytes(gw: i32, gh: i32) -> i32 {
    // Overflow metal pairs, followed by one phase flag per row.
    4 * gw * gh + gh
}
/* the grid's arrays, where JS has put them (sim.js simLayout). every one starts on a 16-byte boundary */
#[no_mangle]
pub extern "C" fn sim_bind(
    m: i32,
    stamp: i32,
    aux: i32,
    sh: i32,
    vy: i32,
    t: i32,
    lat: i32,
    hm: i32,
    ha: i32,
    hs: i32,
    pmark: i32,
    pstack: i32,
    fast: i32,
    dmask: i32,
    plist: i32,
    scratch: i32,
    gw: i32,
    gh: i32,
) {
    let n = gw * gh;
    let fast_hi = scratch;
    let may_phase = scratch + 4 * n;
    unsafe {
        GRID = Some(G {
            m: mk(m, n),
            m32: mk(m, n >> 2),
            stamp: mk(stamp, n),
            aux: mk(aux, n),
            sh: mk(sh, n),
            vy: mk(vy, n),
            t: mk(t, n),
            t32: mk(t, n),
            t64: mk(t, n >> 1),
            lat: mk(lat, n),
            l32: mk(lat, n),
            l64: mk(lat, n >> 1),
            hm: mk(hm, n),
            hm32: mk(hm, n >> 2),
            ha: mk(ha, n),
            hs: mk(hs, n),
            pmark: mk(pmark, n),
            pstack: mk(pstack, n),
            fast: mk(fast, n),
            fast_hi: mk(fast_hi, n),
            dmask: mk(dmask, n),
            plist: mk(plist, n),
            may_phase: mk(may_phase, gh),
            gw,
            gh,
            n,
            tick: 0,
            has_dmask: false,
            plant_life: true,
            plant_winter: false,
            curios: true,
        });
    }
}
#[no_mangle]
pub extern "C" fn sim_draw_consts(glow_n: i32, glow_t0: f64, glow_step: f64) {
    unsafe {
        GLOW_N = if glow_n < 1 { 1 } else if glow_n > 1024 { 1024 } else { glow_n };
        GLOW_T0 = glow_t0;
        GLOW_STEP = glow_step;
    }
}
/* the picture's arrays (sim.js simLayout): px and gp, the cells' colours and the glow's, as wide as the grid; the sky; the
   frame's waves (a byte a column) and heat haze (a byte a row); a column's depth into a pool, scratch */
#[no_mangle]
pub extern "C" fn sim_bind_draw(px: i32, gp: i32, bg: i32, wave: i32, haze: i32, dep: i32, gw: i32, gh: i32) {
    let n = gw * gh;
    unsafe {
        DGRID = Some(D {
            px: mk(px, n),
            gp: mk(gp, n),
            bg: mk(bg, n),
            wave: mk(wave, gw),
            haze: mk(haze, gh),
            dep: mk(dep, gw),
            gw,
            gh,
        });
    }
}
/* check whether sim_draw(x0, x1, ...) will accept the current grid/draw binding without writing any buffers */
#[no_mangle]
pub extern "C" fn sim_draw_ok(x0: i32, x1: i32) -> i32 {
    unsafe {
        let (Some(g), Some(d)) = (GRID, DGRID) else { return 0 };
        if x0 < 0 || x1 < x0 || x1 > g.gw || d.gw != g.gw || d.gh != g.gh {
            0
        } else {
            1
        }
    }
}
/* the cells in columns x0 to x1, coloured into px and gp: how many are hot */
#[no_mangle]
pub extern "C" fn sim_draw(x0: i32, x1: i32, t: f64, flick: i32, own_rng: i32) -> i32 {
    unsafe {
        let (Some(g), Some(d)) = (GRID, DGRID) else { return -1 };
        RNG_MODE = own_rng as u8;
        draw(&g, &d, x0, x1, t, flick)
    }
}
/* Find the next cell on the live grid. Plant turns can change cells later in the
   walk, so a list made at the start of the tick would miss new growth. */
#[no_mangle]
pub extern "C" fn sim_find(start: u32, kind: u32) -> i32 {
    unsafe {
        let Some(g) = GRID else { return -1 };
        let mut i = start as usize;
        let n = g.n as usize;
        if i >= n { return -1; }
        #[cfg(target_feature = "simd128")]
        {
            if kind == 0 {
                let target = u8x16_splat(STEAM);
                while i + 64 <= n {
                    let h0 = i8x16_eq(v128_load_p(g.m, i), target);
                    let h1 = i8x16_eq(v128_load_p(g.m, i + 16), target);
                    let h2 = i8x16_eq(v128_load_p(g.m, i + 32), target);
                    let h3 = i8x16_eq(v128_load_p(g.m, i + 48), target);
                    if v128_any_true(v128_or(v128_or(h0, h1), v128_or(h2, h3))) {
                        break;
                    }
                    i += 64;
                }
            } else if kind == 1 {
                while i + 64 <= n {
                    let h0 = meadow_hit(v128_load_p(g.m, i));
                    let h1 = meadow_hit(v128_load_p(g.m, i + 16));
                    let h2 = meadow_hit(v128_load_p(g.m, i + 32));
                    let h3 = meadow_hit(v128_load_p(g.m, i + 48));
                    if v128_any_true(v128_or(v128_or(h0, h1), v128_or(h2, h3))) {
                        break;
                    }
                    i += 64;
                }
            } else {
                let vl = u8x16_splat(LITTER);
                let vp = u8x16_splat(PLANT);
                let vf = u8x16_splat(FLOWER);
                while i + 64 <= n {
                    let m0 = v128_load_p(g.m, i);
                    let m1 = v128_load_p(g.m, i + 16);
                    let m2 = v128_load_p(g.m, i + 32);
                    let m3 = v128_load_p(g.m, i + 48);
                    let h0 = v128_or(i8x16_eq(m0, vl), v128_or(i8x16_eq(m0, vp), i8x16_eq(m0, vf)));
                    let h1 = v128_or(i8x16_eq(m1, vl), v128_or(i8x16_eq(m1, vp), i8x16_eq(m1, vf)));
                    let h2 = v128_or(i8x16_eq(m2, vl), v128_or(i8x16_eq(m2, vp), i8x16_eq(m2, vf)));
                    let h3 = v128_or(i8x16_eq(m3, vl), v128_or(i8x16_eq(m3, vp), i8x16_eq(m3, vf)));
                    if v128_any_true(v128_or(v128_or(h0, h1), v128_or(h2, h3))) {
                        break;
                    }
                    i += 64;
                }
            }
            while i + 16 <= n {
                let v = v128_load_p(g.m, i);
                let hit = match kind {
                    0 => i8x16_eq(v, u8x16_splat(STEAM)),
                    1 => meadow_hit(v),
                    _ => v128_or(i8x16_eq(v, u8x16_splat(LITTER)),
                        v128_or(i8x16_eq(v, u8x16_splat(PLANT)), i8x16_eq(v, u8x16_splat(FLOWER)))),
                };
                if v128_any_true(hit) {
                    let mask = i8x16_bitmask(hit);
                    return i as i32 + mask.trailing_zeros() as i32;
                }
                i += 16;
            }
        }
        while i < n {
            let v = g.m.g(i as i32);
            if match kind {
                0 => v == STEAM,
                1 => v >= BREADBERRY && !meadow_skip(v),
                _ => matches!(v, PLANT | FLOWER | LITTER),
            } { return i as i32; }
            i += 1;
        }
        -1
    }
}
/* The tide pool also takes a turn on the meadow's beat. See MEADOW_SKIP in sundries.ts. */
#[inline(always)]
fn meadow_skip(v: u8) -> bool {
    (FLOUR..=BURNTHERMITE).contains(&v) && !matches!(v, FLOUR | DOUGH | INK | TAR)
}
#[cfg(target_feature = "simd128")]
#[inline(always)]
fn meadow_hit(v: v128) -> v128 {
    let lo = v128_and(u8x16_ge(v, u8x16_splat(BREADBERRY)), u8x16_lt(v, u8x16_splat(FLOUR)));
    let some = v128_or(v128_or(i8x16_eq(v, u8x16_splat(FLOUR)), i8x16_eq(v, u8x16_splat(DOUGH))),
                       v128_or(i8x16_eq(v, u8x16_splat(INK)), i8x16_eq(v, u8x16_splat(TAR))));
    v128_or(v128_or(lo, some), u8x16_ge(v, u8x16_splat(CORAL)))
}
/* scan live g.m for FIRE or EMBER cells into FIRE_BUF in row-major order; returns count (0..=FIRE_CAP) or -1 on overflow */
#[no_mangle]
pub extern "C" fn sim_fire_scan() -> i32 {
    unsafe {
        let Some(g) = GRID else { return -1 };
        let n = g.n as usize;
        let mp = g.m.p as *const u8;
        let mut cnt: usize = 0;
        let mut i: usize = 0;
        #[cfg(target_feature = "simd128")]
        {
            let vf = u8x16_splat(FIRE);
            let ve = u8x16_splat(EMBER);
            while i + 16 <= n {
                let v = v128_load_p(g.m, i);
                let hit = v128_or(i8x16_eq(v, vf), i8x16_eq(v, ve));
                if v128_any_true(hit) {
                    let mut mask = i8x16_bitmask(hit) as u32;
                    while mask != 0 {
                        let tz = mask.trailing_zeros() as usize;
                        mask &= mask - 1;
                        if cnt >= FIRE_CAP {
                            return -1;
                        }
                        *FIRE_BUF.get_unchecked_mut(cnt) = (i + tz) as i32;
                        cnt += 1;
                    }
                }
                i += 16;
            }
        }
        while i < n {
            let c = *mp.add(i);
            if c == FIRE || c == EMBER {
                if cnt >= FIRE_CAP {
                    return -1;
                }
                *FIRE_BUF.get_unchecked_mut(cnt) = i as i32;
                cnt += 1;
            }
            i += 1;
        }
        cnt as i32
    }
}
#[no_mangle]
pub extern "C" fn sim_rng_mode(internal: i32) {
    unsafe {
        RNG_MODE = internal as u8;
    }
}
/* one sand step's walk and its pressure tries (world.ts sandStep, but for the heat step, which JS asks for after) */
#[no_mangle]
pub extern "C" fn sim_sand(tick: i32, parity: i32, pgen: i32, has_dmask: i32, own_rng: i32, flags: i32) {
    unsafe {
        let Some(mut g) = GRID else { return };
        RNG_MODE = own_rng as u8;
        g.tick = tick as u32;
        g.plant_life = (flags & 1) != 0;
        g.curios = (flags & 2) != 0;
        g.plant_winter = (flags & 4) != 0;
        g.has_dmask = has_dmask != 0;
        PRESS_N = 0;
        CNT[3] = 0;
        PGEN = pgen as u32;
        sand_step(&g, parity);
    }
}
#[no_mangle]
pub extern "C" fn sim_heat(has_dmask: i32, own_rng: i32) {
    unsafe {
        let Some(mut g) = GRID else { return };
        RNG_MODE = own_rng as u8;
        g.has_dmask = has_dmask != 0;
        heat_step(&g);
    }
}
#[cfg(all(feature = "checked", target_feature = "simd128"))]
#[no_mangle]
pub extern "C" fn sim_test_cond_vert(i0: i32, dn0: i32, k: f64, ic: f64) {
    unsafe {
        let Some(g) = GRID else { return };
        let t_sl = core::slice::from_raw_parts_mut(g.t.p, g.n as usize);
        let tv = v128_load_sl(t_sl, i0 as usize);
        let bv = v128_load_sl(t_sl, dn0 as usize);
        let t01 = f64x2_promote_low_f32x4(tv);
        let t23 = f64x2_promote_low_f32x4(i32x4_shuffle::<2, 3, 2, 3>(tv, tv));
        let b01 = f64x2_promote_low_f32x4(bv);
        let b23 = f64x2_promote_low_f32x4(i32x4_shuffle::<2, 3, 2, 3>(bv, bv));
        let mut oc = 0u32;
        let mut od = 0u32;
        let use_kic = is_pow2_f64(ic) && k.abs() > 1e-100 && k.abs() < 1e100;
        cond_vert_f64x2::<false>(
            t01, t23, b01, b23, bv, k, ic, use_kic, k * ic, t_sl.as_mut_ptr(), t_sl.len(),
            i0 as usize, dn0 as usize, u32x4_splat(BAND_HI32), 0, &mut oc, &mut od,
        );
    }
}
#[no_mangle]
pub extern "C" fn sim_press_n() -> i32 {
    unsafe { PRESS_N }
}
#[no_mangle]
pub extern "C" fn sim_pgen() -> i32 {
    unsafe { PGEN as i32 }
}
