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
    for (var i = 0; i < m.length; i++) if (curiosIs(m[i])) curiosNote(i);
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

/* fumes, once they have cooled, come back down as quicksilver on whatever they touch (the top of the sky too: out in the
   open they rain back down from it); and they wither anything green */
function curiosFumes(g: Game, i: number, x: number, y: number) {
  var m = g.m, k, j, t, touch = y === 0;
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
  if (plantWinter(g) || y + 1 >= g.gh || Math.random() >= 1 / 40) return;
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
  if (plantWinter(g)) return;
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

/* =====================================================================
   THE PEASANTS
   ===================================================================== */
interface Peasant {
  mudUntil?: number; glowUntil?: number; glowEatT?: number; giggleUntil?: number; giggleSafe?: number;
  woozyUntil?: number; woozyStop?: number; soapT?: number; foamT?: number; floatT?: number; boingT?: number;
  cleanUntil?: number; boingUntil?: number;
}
/* (the first of each, for the news: a bit each) */
interface Game { curNews?: number; }
const CUR_MUD = 480, CUR_GLOW = 3600, CUR_GLOW_AGAIN = 1800, CUR_WOOZY = 600, CUR_GIGGLE_SAFE = 1200;
var CUR_MUD32 = hex32("#6b4a2b"), CUR_GLOW32 = hex32("#7ff6ee"), CUR_WOOZY32 = hex32("#9fd08a");
P_SAY.squeaky = ["squeaky clean!", "bubbles!", "smells of soap", "fresh as a daisy"];
P_SAY.boing = ["BOING", "wheee!", "again!", "soft landing", "boing boing"];
P_SAY.glowcap = ["a glowing mushroom!", "tastes like moonlight", "do i look shiny?", "crunchy"];
P_SAY.mud = ["squelch", "my boots!", "mud. lovely", "stuck... no, ok"];
P_SAY.soapslip = ["SOAP!", "who left soap here", "whoooa"];
P_SAY.woozy = ["the hat is talking", "why is the sky wobbly", "hello, mr moon", "i can taste colours", "which way is up", "blub"];
P_SAY.giggle = ["HAHAHA", "hee hee hee", "*snort*", "it's not even funny", "STOP IT", "hahahahaha"];
P_SAY.qsfloat = ["i'm floating!", "it holds me up!", "cold and heavy", "silver feet"];
var CUR_NEWS: [string, string][] = [
  ["got squeaky clean in the foam", "#e8f4ff"], ["bounced off the springmoss", "#8fe388"], ["ate a glowcap, and is glowing", "#7ff6ee"],
  ["slipped on the soap", "#e8def8"], ["is stuck in the mud", "#a07a50"], ["breathed quicksilver fumes, and is woozy", "#9fd08a"],
  ["has the giggles", "#ffb6d9"], ["is walking on quicksilver", "#dfe5ec"]
];
const CN_FOAM = 0, CN_BOING = 1, CN_GLOW = 2, CN_SOAP = 3, CN_MUD = 4, CN_WOOZY = 5, CN_GIGGLE = 6, CN_FLOAT = 7;
/* the first time it happens in this village: it is news */
function curiosNews(g: Game, p: Peasant, k: number) {
  if ((g.curNews || 0) & (1 << k)) return;
  g.curNews = (g.curNews || 0) | (1 << k);
  feed(g, p.name + " " + CUR_NEWS[k][0], CUR_NEWS[k][1], "curio" + k, p);
}
/* busy with something that matters: the giggles and the woozy spells do not stop them (they still go slowly) */
function curiosUrgent(p: Peasant) {
  var k = p.task;
  return !!(p.fire || p.panic > 0 || (k && (k.winterFire || k.kind === "shelter" || k.kind === "chase" || (k.kind === "bucket" && k.site))));
}
/* the cell under their feet, or under either side of them, is v */
function curiosUnder(g: Game, x: number, y: number, v: number) {
  return pCell(g, x, y + 1) === v || pCell(g, x - 1, y + 1) === v || pCell(g, x + 1, y + 1) === v;
}

/* the top quicksilver cell of column x, from y (quicksilver) up */
function curiosQsTop(g: Game, x: number, y: number) {
  for (var n = 0; n < 48 && pCell(g, x, y - 1) === MAT.QUICKSILVER; n++) y--;
  return y;
}
/* room for a peasant to stand on quicksilver whose top cell, in column x, is at yt */
function curiosQsRoom(g: Game, x: number, yt: number) {
  for (var k = 1; k <= 8; k++) if (pBody(g, x, yt - k)) return false;
  return true;
}
/* (pStepX) walking on top of quicksilver into a roof too low to walk on under: down into the pool, to wade on under it
   along the bottom (or, too deep for that, to swim it, from as high in it as they fit). how far down, or 0 */
function curiosDuck(g: Game, x: number, fy: number) {
  var dn = 0, top = 0;
  while (dn < 24 && pCell(g, x, fy + dn + 1) === MAT.QUICKSILVER) {
    dn++;
    if (!top && curiosFits(g, x, fy + dn)) top = dn;
  }
  return dn && pFoot(g, x, fy + dn) && curiosFits(g, x, fy + dn) ? dn : top;
}
function curiosFits(g: Game, x: number, y: number) {
  for (var k = 0; k <= 7; k++) if (pBody(g, x, y - k)) return false;
  return true;
}
/* what the curios round them do to a peasant on their feet, each tick (pStep). true if it has moved them, and that is
   their turn: bobbing up out of quicksilver. cf, cm, ch, cb: the cells at their feet, chest, head and under them */
function curiosBody(g: Game, p: Peasant, fx: number, fy: number, cf: number, cm: number, ch: number, cb: number) {
  var t = g.tick, side = pCell(g, fx + p.dir, fy);
  /* nothing curious about them, and no curio at hand: the usual (and no dice drawn) */
  /* (the sundries, past FLOUR, are not curious either: sundries.ts) */
  if ((cf < MAT.SOAP || cf >= MAT.FLOUR) && (cm < MAT.SOAP || cm >= MAT.FLOUR) && (ch < MAT.SOAP || ch >= MAT.FLOUR) &&
      (cb < MAT.SOAP || cb >= MAT.FLOUR) && side !== MAT.GLOWCAP && !(p.mudUntil > t)) return false;
  /* quicksilver holds them up: in it, they come up out of it, a cell a tick, before they could swim or run short of air */
  var fj = fy * g.gw + fx;
  /* only where there is room to stand on top of the pool, here and a step ahead (unless ahead is a wall): under a roof
     too low for that, in a mine or a tunnel, it is water to them, and they wade or swim it */
  var x2 = fx + p.dir;
  if (((cf === MAT.QUICKSILVER && pQsHeld(g.m, fj, g.gw)) || (cm === MAT.QUICKSILVER && pQsHeld(g.m, fj - 4 * g.gw, g.gw))) && p.state === "walk") {
    var yt = curiosQsTop(g, fx, cf === MAT.QUICKSILVER ? fy : fy - 4);
    if (curiosQsRoom(g, fx, yt) && (pBody(g, x2, fy) || pBody(g, x2, fy - 4) || curiosQsRoom(g, x2, yt))) {
      p.y = fy - 1; p.falling = false; p.jumping = false; p.vy = 0; p.fallY = p.y; p.swimming = false;
      if (!(p.floatT > t)) { p.floatT = t + 600; pSay(g, p, "qsfloat", true); curiosNews(g, p, CN_FLOAT); }
      return true;
    }
  }
  if (cb === MAT.QUICKSILVER && cf !== MAT.QUICKSILVER && !(p.floatT > t) && p.state === "walk" && !p.sleep) {
    p.floatT = t + 1800; pSay(g, p, "qsfloat"); curiosNews(g, p, CN_FLOAT);
  }
  /* foam: washes them clean of everything a wash would, and puts out a fire */
  if (cf === MAT.FOAM || cm === MAT.FOAM) {
    var dirty = p.honeyUntil > t || p.mudUntil > t || p.acid > 0 || p.stingUntil > t || p.fire;
    p.honeyUntil = 0; p.mudUntil = 0; p.acid = 0; p.stingUntil = 0; p.cleanUntil = t + 600;
    if (p.fire) { p.fire = 0; p.fireTo = null; g.fx.hiss++; }
    if (dirty || !(p.foamT > t)) {
      if (!(p.foamT > t)) { p.foamT = t + 120; if (dirty) { pSay(g, p, "squeaky", true); curiosNews(g, p, CN_FOAM); } }
      sparks(g, p.x, p.y - 5, 5, 0.3, [hex32("#ffffff"), hex32("#e3eaf1")], 24, 0.4, PK_GLINT);
    }
  }
  /* mud: clogs their boots. water washes it off (pStep, with the honey) */
  if (cf === MAT.MUD || cb === MAT.MUD) {
    if (!(p.mudUntil > t) && !p.swimming) { pSay(g, p, "mud"); curiosNews(g, p, CN_MUD); }
    p.mudUntil = t + CUR_MUD;
  }
  if (WET[cf] && p.mudUntil > t) p.mudUntil = 0;
  /* fumes: their head swims */
  if (ch === MAT.FUMES || cm === MAT.FUMES) {
    if (!(p.woozyUntil > t)) { pSay(g, p, "woozy", true); curiosNews(g, p, CN_WOOZY); }
    p.woozyUntil = t + CUR_WOOZY;
  }
  /* spores: the giggles, once in a while */
  if ((ch === MAT.SPORES || cm === MAT.SPORES) && !(p.giggleSafe > t) && !p.sleep) {
    p.giggleUntil = t + 180 + irnd(120); p.giggleSafe = p.giggleUntil + CUR_GIGGLE_SAFE;
    pSay(g, p, "giggle", true); curiosNews(g, p, CN_GIGGLE);
  }
  /* a puffball trodden on */
  if (cf === MAT.PUFFBALL || cm === MAT.PUFFBALL) curiosBurst(g, (cf === MAT.PUFFBALL ? fy : fy - 4) * g.gw + fx);
  /* soap with water on it, underfoot, walking: down they go, now and then */
  if (cb === MAT.SOAP && p.state === "walk" && p.idle <= 0 && !p.stun && !p.sleep && !p.slip && !p.climb && !(p.soapT > t) &&
      curiosSoapWet(g, fx, fy + 1) && Math.random() < 0.15) {
    p.soapT = t + 300;
    pSlip(g, p, p.dir * 0.5, "soap");
  }
  /* a glowcap within reach, and peckish: a snack, and a glow */
  if (cf === MAT.GLOWCAP || cm === MAT.GLOWCAP || side === MAT.GLOWCAP) curiosSnack(g, p, fx, fy);
  return false;
}
/* soap with fresh water or foam touching it */
function curiosSoapWet(g: Game, x: number, y: number) {
  for (var k = 0; k < 4; k++) {
    var j = sandNb(g, x, y, k);
    if (j >= 0 && (g.m[j] === MAT.WATER || g.m[j] === MAT.FOAM)) return true;
  }
  return false;
}
function curiosSnack(g: Game, p: Peasant, fx: number, fy: number) {
  var t = g.tick;
  if (p.hunger < I_FED || p.glowEatT > t || p.fire || p.panic > 0 || p.sleep || p.stun || p.swimming || curiosUrgent(p)) return;
  for (var j of [fy * g.gw + fx, (fy - 4) * g.gw + fx, fy * g.gw + fx + p.dir]) {
    if (j < 0 || j >= g.m.length || g.m[j] !== MAT.GLOWCAP) continue;
    heatVanish(g, j);
    p.hunger = Math.max(0, p.hunger - 150); p.glowEatT = t + CUR_GLOW_AGAIN; p.glowUntil = t + CUR_GLOW;
    pSay(g, p, "glowcap", true); curiosNews(g, p, CN_GLOW);
    return;
  }
}

/* (pWalk) standing still for a giggling fit, or a woozy moment. true: that is their turn */
function curiosHold(g: Game, p: Peasant) {
  var t = g.tick;
  if (!(p.giggleUntil > t) && !(p.woozyUntil > t)) return false;
  if (curiosUrgent(p)) return false;
  if (p.giggleUntil > t) {
    if ((p.anim & 15) === 0) sparks(g, p.x, p.y - 8, 2, 0.3, [hex32("#ffb6d9"), hex32("#ffe7a8")], 20, 0.3, PK_GLINT);
    if (p.sayT <= 0 && (p.anim % 50) === 0) pSay(g, p, "giggle");
    return true;
  }
  if (p.woozyStop > t) return true;
  if ((p.anim % 90) === 0 && Math.random() < 0.5) {
    p.woozyStop = t + 20;
    if (p.sayT <= 0) pSay(g, p, "woozy");
    return true;
  }
  return false;
}
/* (pWalk) how much slower than usual: mud on their boots, fumes in their head */
function curiosPace(g: Game, p: Peasant) {
  return (p.mudUntil > g.tick ? 0.6 : 1) * (p.woozyUntil > g.tick ? 0.7 : 1);
}
/* (pStep) glowing keeps the cold off, a little */
function curiosWarm(g: Game, p: Peasant) { return p.glowUntil > g.tick; }

/* (pFly) thrown, and what they hit was springmoss: they bounce, the way they hit, and come to no harm. or quicksilver:
   they skip off it. true if that was it (no splat) */
function curiosFlyHit(g: Game, p: Peasant, nx: number, ny: number, hx: boolean, vt: boolean) {
  /* (the cells pStiffAt found in the way: feet, chest and head, where they are going, or beside or below where they are) */
  var x = Math.floor(nx), y = Math.floor(ny), x0 = Math.floor(p.x), y0 = Math.floor(p.y), moss = false;
  /* (quicksilver only when it was the floor they came down on, and not a wall they hit as well) */
  var qs = !hx && !pStiffAt(g, p.x, ny) && curiosFlyFloor(g, p.x, ny);
  for (var dy of [0, 4, 7]) if (pCell(g, x, y - dy) === MAT.SPRINGMOSS || (hx && pCell(g, x, y0 - dy) === MAT.SPRINGMOSS) ||
                                (vt && pCell(g, x0, y - dy) === MAT.SPRINGMOSS)) moss = true;
  if (!moss && !qs) return false;
  if (moss) {
    if (vt || !hx) { p.vy = -p.vy * 0.75; p.vx *= 0.9; }
    if (hx || !vt) { p.vx = -p.vx * 0.75; }
    if (!(p.boingT > g.tick)) { p.boingT = g.tick + 30; pSay(g, p, "boing", true); curiosNews(g, p, CN_BOING); }
    p.boingUntil = g.tick + 600;
    sparks(g, p.x, p.y, 6, 0.6, [hex32("#a8f08a"), hex32("#e6ff9a")], 16, 0.5, PK_GLINT);
    g.fx.whee++;
  } else {
    p.vy = -Math.abs(p.vy) * 0.3; p.vx *= 0.8;
    sparks(g, p.x, p.y, 8, 0.8, [hex32("#ffffff"), hex32("#c6cfd9")], 20, 0.6, PK_GLINT);
    g.fx.splash++;
  }
  return true;
}
/* (pFly) already in quicksilver when they take off (dropped in it from the hand, blasted in it): on their feet, to bob
   up out of it (curiosBody), not flying stuck in it */
function curiosFlyIn(g: Game, p: Peasant) { var x = Math.floor(p.x), y = Math.floor(p.y); return pCell(g, x, y) === MAT.QUICKSILVER && pQsHeldAt(g, x, y); }
/* (pFly) a quicksilver surface is a floor to somebody flying at it */
function curiosFlyFloor(g: Game, nx: number, ny: number) { var x = Math.floor(nx), y = Math.floor(ny); return pCell(g, x, y) === MAT.QUICKSILVER && pQsHeldAt(g, x, y); }
/* (pFly, landing; pLand) on springmoss: no harm done */
function curiosOnMoss(g: Game, x: number, y: number) { return curiosUnder(g, x, y, MAT.SPRINGMOSS); }
/* (pLand) a fall onto springmoss: up again, half as high, with room overhead; and no harm either way. onto quicksilver:
   a splash, and no harm, as in deep water. true if handled */
function curiosLand(g: Game, p: Peasant, drop: number) {
  var x = Math.floor(p.x), y = Math.floor(p.y), pool = false;
  /* (a pool four deep or more: a film of it is no more help than a puddle of water would be) */
  for (var dx = -1; dx <= 1; dx++) if (pCell(g, x + dx, y + 1) === MAT.QUICKSILVER && pCell(g, x + dx, y) !== MAT.QUICKSILVER && pQsHeldAt(g, x + dx, y + 1) &&
                                       pCell(g, x + dx, y + 2) === MAT.QUICKSILVER && pCell(g, x + dx, y + 3) === MAT.QUICKSILVER && pCell(g, x + dx, y + 4) === MAT.QUICKSILVER) pool = true;
  if (pool && !curiosOnMoss(g, x, y)) {
    if (drop > 34) { sparks(g, p.x, p.y, 8, 0.8, [hex32("#ffffff"), hex32("#c6cfd9")], 20, 0.6, PK_GLINT); g.fx.splash++; }
    return true;
  }
  if (!curiosOnMoss(g, x, y)) return false;
  if (drop > 8 && !p.sleep) {
    var room = true;
    for (var h = 9; h <= 14 && room; h++) if (pBody(g, x, y - h)) room = false;
    p.boingUntil = g.tick + 600;
    if (room) {
      pLeap(p, 0.3 * Math.sqrt(drop), 0);
      p.waveUntil = g.tick + 20;
      if (!(p.boingT > g.tick)) { p.boingT = g.tick + 30; pSay(g, p, "boing", true); curiosNews(g, p, CN_BOING); }
      sparks(g, p.x, p.y, 5, 0.5, [hex32("#a8f08a"), hex32("#e6ff9a")], 16, 0.5, PK_GLINT);
    }
  }
  return true;
}

/* (peasantsDraw) the colours of it: brown boots, a cyan glow, a green tinge; and where to draw them, shaking with
   laughter or swaying */
function curiosBoots(g: Game, p: Peasant) { return p.mudUntil > g.tick ? CUR_MUD32 : 0; }
function curiosTint(g: Game, p: Peasant, pal: Uint32Array) {
  var t = g.tick;
  if (p.glowUntil > t) {
    var left = p.glowUntil - t, f = left > 300 ? 0.45 : (left & 16 ? 0.45 : 0.2);
    for (var c = 0; c < pal.length; c++) pal[c] = blend32(pal[c], CUR_GLOW32, f);
  }
  if (p.woozyUntil > t) pal[2] = blend32(pal[2], CUR_WOOZY32, 0.55);
}
function curiosGlows(g: Game, p: Peasant) { return p.glowUntil > g.tick; }
function curiosJiggle(g: Game, p: Peasant) {
  if (p.giggleUntil > g.tick && p.state === "walk") return (p.anim >> 1) & 1;
  if (p.woozyUntil > g.tick && p.state === "walk") return ((p.anim >> 4) & 3) === 1 ? 1 : ((p.anim >> 4) & 3) === 3 ? -1 : 0;
  return 0;
}
/* the CURSOR's lines about it */
function curiosLines(g: Game, p: Peasant, lab: (k: string, s: string) => void) {
  var t = g.tick, secs = (u: number) => Math.ceil((u - t) / 60) + "s left";
  if (p.mudUntil > t) lab("BOOTS", "clogged with mud. " + secs(p.mudUntil));
  if (p.glowUntil > t) lab("GLOW", "ate a glowcap: glowing, and the cold bites less. " + secs(p.glowUntil));
  if (p.giggleUntil > t) lab("GIGGLES", "breathed giggle spores. " + secs(p.giggleUntil));
  if (p.woozyUntil > t) lab("WOOZY", "quicksilver fumes. slow, and stopping to think. " + secs(p.woozyUntil));
  if (p.cleanUntil > t) lab("CLEAN", "squeaky clean from the foam. " + secs(p.cleanUntil));
  if (p.boingUntil > t) lab("BOUNCED", "off springmoss, without a scratch. " + secs(p.boingUntil));
  if (p.soapT > t) lab("SOAPED", "went down on wet soap. " + secs(p.soapT));
  var fx = Math.floor(p.x), fy = Math.floor(p.y);
  if (p.state === "walk" && pCell(g, fx, fy) !== MAT.QUICKSILVER && pCell(g, fx, fy + 1) === MAT.QUICKSILVER) lab("AFLOAT", "standing on quicksilver");
}
