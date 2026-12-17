/* =====================================================================
   PLEASAND  --  curios.ts

   nine odd things. six you can paint: SOAP, MUD, QUICKSILVER, and three
   growing things, SPRINGMOSS, GLOWCAP and PUFFBALL. three you earn: FOAM
   (soap lathered in fresh water), FUMES (quicksilver boiled past 357) and
   SPORES (a burst puffball).

   how they move is the shared step's business (world.ts: soap, foam and
   mud are powders, quicksilver a liquid, fumes and spores gases; the Rust
   plays them the same, wasm/src/lib.rs). what they turn into when heated
   is heat.ts's. a fire touching foam or mud goes out in the fire step.
   everything slower runs here, on the meadow's beat, a quarter of a
   second apart: lathering, popping, gold dissolving into quicksilver,
   fumes coming back down, spores fading and settling, and the growing
   things growing. the beat runs after the step, from JS, in either
   engine, so it plays the same in both.

   and what they do to peasants, which is mostly in here too: foam washes,
   moss bounces, glowcaps feed and light, soap trips, mud clogs, fumes
   make heads swim, spores give the giggles, and quicksilver holds them
   up.
   ===================================================================== */
"use strict";

/* the harness turns this off to replay valleys recorded before curios (scenario version 21). off, ash sinking through
   hot oil stays ash, and nothing here runs */
var CURIOS = true;
/* ash sinking through oil at least this hot turns to soap (also SOAP_T in wasm/src/lib.rs) */
const CURIO_SOAP_T = 60;
/* how many lathers a flake of soap is good for before it is all foam itself */
const CURIO_LATHERS = 6;
/* the growing things: in the 9x9 box round a new cell there may be no more than this many of the same */
const MOSS_CAP = 16, GLOWCAP_CAP = 12;

/* the curios the beat will look at this time: listed first, so that nothing made on this beat has its turn on it */
var CURIO_LIST = new Int32Array(256), CURIO_N = 0;
function curiosNote(i: number) {
  if (CURIO_N === CURIO_LIST.length) { var a = new Int32Array(CURIO_LIST.length * 2); a.set(CURIO_LIST); CURIO_LIST = a; }
  CURIO_LIST[CURIO_N++] = i;
}
function curiosIs(v: number) { return v >= MAT.SOAP && v <= MAT.SPORES; }

/* the beat. meadowStep lists the curios as it walks the valley (curiosNote); without meadows this walks it itself */
function curiosStep(g: Game) {
  if (!CURIOS) { CURIO_N = 0; return; }
  if (!MEADOWS) {
    CURIO_N = 0;
    var m = g.m;
    for (var i = 0; i < m.length; i++) if (m[i] >= MAT.SOAP) curiosNote(i);
  }
  var n = CURIO_N;
  CURIO_N = 0;
  for (var k = 0; k < n; k++) {
    var j = CURIO_LIST[k], v = g.m[j];
    if (curiosIs(v)) curiosCell(g, j, v);
  }
}

/* the same thing, but at the temperature given, and with none of what it was worth before: for a change the books have
   nothing to say about (soap all lathered away, a new puffball, spores out of a burst one) */
function curiosBecome(g: Game, j: number, v: number, t: number) {
  g.m[j] = v; g.aux[j] = 0; g.vy[j] = 0; g.lat[j] = 0; g.T[j] = jsF32(t);
  heatAccept(g, j);
}

function curiosCell(g: Game, i: number, v: number) {
  var gw = g.gw, x = i % gw, y = (i / gw) | 0;
  switch (v) {
    case MAT.SOAP: curiosLather(g, i, x, y); return;
    case MAT.FOAM: curiosFoam(g, i, x, y); return;
    case MAT.MUD: curiosQuench(g, x, y); return;
    case MAT.QUICKSILVER: curiosGold(g, i, x, y); return;
    case MAT.FUMES: curiosFumes(g, i, x, y); return;
    case MAT.SPORES: curiosSpores(g, i, x, y); return;
    case MAT.SPRINGMOSS: case MAT.GLOWCAP: curiosGrow(g, i, x, y, v); return;
    case MAT.PUFFBALL: curiosPuffball(g, i, x, y); return;
  }
}

/* soap touching fresh water: the water froths up. salt water will not lather */
function curiosLather(g: Game, i: number, x: number, y: number) {
  var j = sandHas(g, x, y, MAT.WATER);
  if (j < 0 || Math.random() >= 0.5) return;
  heatBecome(g, j, MAT.FOAM);   /* (foam is the same water, on the same books) */
  if (++g.aux[i] >= CURIO_LATHERS) curiosBecome(g, i, MAT.FOAM, g.T[i]);
}

/* an ember touching foam or mud goes out (a flame does, in the fire step: world.ts sandFire) */
function curiosQuench(g: Game, x: number, y: number) {
  var j = sandHas(g, x, y, MAT.EMBER);
  if (j >= 0) { heatBecome(g, j, MAT.ASH); g.fx.hiss++; }
}
/* foam: quenches embers, and in a while pops, now and then leaving a drop of water */
function curiosFoam(g: Game, i: number, x: number, y: number) {
  curiosQuench(g, x, y);
  if (Math.random() < 1 / 48) {
    if (Math.random() < 0.25) heatBecome(g, i, MAT.WATER);
    else heatVanish(g, i);
  }
}

/* cool quicksilver touching gold drinks it in: the gold is gone from where it was, and in the quicksilver (aux) */
function curiosGold(g: Game, i: number, x: number, y: number) {
  if (g.aux[i] || g.T[i] >= HEAT_HI[MAT.QUICKSILVER]) return;
  var j = sandHas(g, x, y, MAT.GOLD);
  if (j < 0 || Math.random() >= 0.15) return;
  heatVanish(g, j);
  g.aux[i] = 1;
  heatAccept(g, i);
}

/* fumes, once they have cooled, come back down as quicksilver on whatever they touch; and they wither anything green */
function curiosFumes(g: Game, i: number, x: number, y: number) {
  var m = g.m, k, j, t, touch = false;
  for (k = 0; k < 4; k++) {
    j = sandNb(g, x, y, k);
    if (j < 0) continue;
    t = m[j];
    if (!AIRY[t]) touch = true;
    if ((t === MAT.PLANT || t === MAT.FLOWER || t === MAT.SPRINGMOSS || t === MAT.GLOWCAP || t === MAT.PUFFBALL) && Math.random() < 0.2)
      heatBecome(g, j, t === MAT.PLANT || t === MAT.FLOWER ? MAT.LITTER : MAT.ASH);
  }
  if (touch && g.T[i] < 60 && Math.random() < 0.25) heatBecome(g, i, MAT.QUICKSILVER);
}

/* spores fade, or settle on damp ground and grow a new puffball, if there is not one close by already */
function curiosSpores(g: Game, i: number, x: number, y: number) {
  if (Math.random() < 1 / 16) { heatVanish(g, i); return; }
  if (y + 1 >= g.gh || Math.random() >= 1 / 40) return;
  var under = g.m[i + g.gw];
  if (under !== MAT.MUD && under !== MAT.WOOD && under !== MAT.ASH && under !== MAT.TURF) return;
  if (!curiosDamp(g, x, y + 1, 2) || curiosNear(g, x, y, 6, MAT.PUFFBALL) || bSiteAround(g, x, y, null, 2)) return;
  curiosBecome(g, i, MAT.PUFFBALL, Math.min(g.T[i], 40));
}

/* fresh water, or mud, within r of (x, y) */
function curiosDamp(g: Game, x: number, y: number, r: number) {
  for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) {
    var xx = x + dx, yy = y + dy;
    if (xx < 0 || yy < 0 || xx >= g.gw || yy >= g.gh) continue;
    var t = g.m[yy * g.gw + xx];
    if (t === MAT.WATER || t === MAT.MUD || t === MAT.FOAM) return true;
  }
  return false;
}
/* any v within r of (x, y) */
function curiosNear(g: Game, x: number, y: number, r: number, v: number) {
  return curiosCount(g, x, y, r, v, 1) > 0;
}
/* how many v there are within r of (x, y), counting no further than stop */
function curiosCount(g: Game, x: number, y: number, r: number, v: number, stop: number) {
  var n = 0;
  for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) {
    var xx = x + dx, yy = y + dy;
    if (xx < 0 || yy < 0 || xx >= g.gw || yy >= g.gh) continue;
    if (g.m[yy * g.gw + xx] === v && ++n >= stop) return n;
  }
  return n;
}

/* salt, brine and fumes wither the growing things to ash */
function curiosBlighted(g: Game, x: number, y: number) {
  for (var k = 0; k < 4; k++) {
    var j = sandNb(g, x, y, k);
    if (j < 0) continue;
    var t = g.m[j];
    if (t === MAT.SALT || t === MAT.SALTWATER || t === MAT.FUMES) return true;
  }
  return false;
}

/* what a glowcap will creep over */
function curiosGlowGround(t: number) { return t === MAT.WOOD || t === MAT.ASH || t === MAT.MUD || t === MAT.SOIL || t === MAT.TURF; }
/* something over (x, y) within 24 rows: a roof, a ledge, the rock over a cave */
function curiosRoofed(g: Game, x: number, y: number) {
  for (var yy = y - 1; yy >= 0 && yy >= y - 24; yy--) if (SOLID[g.m[yy * g.gw + x]]) return true;   /* (rain falling is no roof) */
  return false;
}
/* nobody's room: not inside a building site, not where a peasant is standing, not by a door, a ladder or stairs */
function curiosClear(g: Game, x: number, y: number) {
  if (bSiteAround(g, x, y, null, 2)) return false;
  for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
    var xx = x + dx, yy = y + dy;
    if (xx < 0 || yy < 0 || xx >= g.gw || yy >= g.gh) continue;
    var t = g.m[yy * g.gw + xx];
    if (t === MAT.DOOR || t === MAT.LADDER || t === MAT.STAIRS) return false;
  }
  for (var p of g.peasants) if (!p.dead && Math.abs(p.x - x) < 2 && y <= p.y + 1 && y >= p.y - 9) return false;
  return true;
}

/* springmoss and glowcaps: withered by salt or fumes; otherwise, now and then, one cell more alongside, on ground, never on
   top of their own kind (moss stays a carpet), and only so many to a patch. moss wants water by it, glowcaps damp and a
   roof over them */
function curiosGrow(g: Game, i: number, x: number, y: number, v: number) {
  if (curiosBlighted(g, x, y)) { heatBecome(g, i, MAT.ASH); return; }
  var moss = v === MAT.SPRINGMOSS;
  if (Math.random() >= (moss ? 1 / 8 : 1 / 4)) return;
  var d = Math.random() < 0.5 ? -1 : 1, gw = g.gw, m = g.m;
  for (var side = 0; side < 2; side++, d = -d) {
    for (var dy = 0; dy <= 2; dy++) {
      var ey = y + (dy === 0 ? 0 : dy === 1 ? -1 : 1), ex = x + d;
      if (ex < 0 || ex >= gw || ey < 0 || ey + 1 >= g.gh) continue;
      var e = ey * gw + ex, under = m[e + gw];
      if (m[e] !== MAT.EMPTY) continue;
      if (moss ? (!SOLID[under] || under === MAT.SPRINGMOSS || P_LEAF[under] || P_PASS[under]) : !curiosGlowGround(under)) continue;
      if (moss ? !curiosDamp(g, ex, ey, 4) : (!curiosDamp(g, ex, ey + 1, 4) || !curiosRoofed(g, ex, ey))) continue;
      if (curiosCount(g, ex, ey, 4, v, moss ? MOSS_CAP : GLOWCAP_CAP) >= (moss ? MOSS_CAP : GLOWCAP_CAP) || !curiosClear(g, ex, ey)) continue;
      curiosBecome(g, e, v, g.T[e]);
      g.sh[e] = g.sh[i];
      return;
    }
  }
}

/* a puffball: withered by salt or fumes; burst by heat, or squashed by a grain come down on it (on top, or slid off it to
   lie against its side) */
function curiosPuffball(g: Game, i: number, x: number, y: number) {
  if (curiosBlighted(g, x, y)) { heatBecome(g, i, MAT.ASH); return; }
  if (g.T[i] >= 60) { curiosBurst(g, i); return; }
  for (var dy = -1; dy <= 0; dy++) for (var dx = -1; dx <= 1; dx++) {
    var xx = x + dx, yy = y + dy;
    if ((dx === 0 && dy === 0) || xx < 0 || yy < 0 || xx >= g.gw) continue;
    var t = g.m[yy * g.gw + xx];
    if (curiosGrain(t)) { curiosBurst(g, i); return; }
  }
}
/* a loose grain: a powder, not a liquid or a gas, and not a growing thing */
function curiosGrain(t: number) { return SAND_FREE[t] === 1 && !FLUID[t] && !LIQUID[t] && t !== MAT.FOAM; }
/* pop: a thick puff of giggle spores, up out of where it was, no warmer than a summer's day */
function curiosBurst(g: Game, i: number) {
  if (g.m[i] !== MAT.PUFFBALL) return;
  var gw = g.gw, x = i % gw, y = (i / gw) | 0, t = Math.min(g.T[i], 40), n = 12 + irnd(5), sh = g.sh[i];
  heatVanish(g, i);
  for (var k = 0; k < 48 && n > 0; k++) {
    var xx = x + irnd(5) - 2, yy = y - irnd(5);
    if (xx < 0 || yy < 0 || xx >= gw || yy >= g.gh) continue;
    var j = yy * gw + xx;
    if (g.m[j] !== MAT.EMPTY) continue;
    curiosBecome(g, j, MAT.SPORES, t);
    g.sh[j] = (sh + k * 37) & 255;
    n--;
  }
  g.fx.pop++;
}

/* what the readout says about one, after its name and temperature */
function curiosReadout(g: Game, j: number, v: number) {
  switch (v) {
    case MAT.SOAP: return g.aux[j] ? "  lathering " + g.aux[j] + "/" + CURIO_LATHERS : "  add fresh water";
    case MAT.FOAM: return "  pops in a while · puts out fire";
    case MAT.MUD: return "  sticky · smothers fire";
    case MAT.QUICKSILVER: return g.aux[j] ? "  with gold in it · torch it" : "  drinks gold";
    case MAT.FUMES: return g.T[j] < 60 ? "  cool · settling" : "  cools and drips back";
    case MAT.SPORES: return "  flash near a flame";
    case MAT.SPRINGMOSS: return "  bouncy";
    case MAT.GLOWCAP: return "  a snack";
    case MAT.PUFFBALL: return "  do not tread on it";
  }
  return "";
}
