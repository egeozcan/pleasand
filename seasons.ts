/* Summer and winter, in simulation ticks. The weather exchanges heat with
   open air. Buildings heat their rooms in either season. */
"use strict";

interface Game {
  seasonStart?: number; seasonTicks?: number; indoor?: Uint8Array;
  weatherSeed?: number; weatherFrom?: number;
  shower?: { start: number; imports: number; spoken: boolean; lastDrop?: number }; airMoisture?: number;
}
interface Peasant { shelterRetry?: number; winterEmber?: number; }

var SEASON_TICKS = 5 * 60 * 60, WINTER_AIR = -6, ROOM_TEMP = 21;
var SHELTER_COLD = 80, WINTER_FIRE_WARMTH = 0.5;
P_SAY.dampKindling = ["wet sticks. give it a moment", "hissed right out", "come on, catch!"];
P_SAY.fireOut = ["there goes our fire", "just ash now", "my fingers were nearly warm"];
/* From fully warm, 3200 ticks of work before seeking shelter. Once chilled,
   another 4100 ticks to find a way inside before ordinary winter cold kills. */
var WINTER_LOSS = 0.025, WINTER_CHILLED_LOSS = 0.2;

function isWinter(g: Game) { return Math.floor((g.tick - g.seasonStart) / SEASON_TICKS) % 2 === 1; }

/* Each run of three winters gets one of each, in a valley-specific
   order. Summers draw separately, after the gentle opening summer.
   Looking ahead from summer must never roll the village's dice. */
var VARIED_SEASONS = true;   /* harness recordings from version 22 */
var WINTERS = [
  { name: "mild winter", air: -2, loss: 0.016, layIn: 40 * 60, news: "mild winter. a little longer out at work" },
  { name: "winter", air: WINTER_AIR, loss: WINTER_LOSS, layIn: 60 * 60, news: "winter is here. come in and get warm" },
  { name: "harsh winter", air: -8, loss: 0.04, layIn: 90 * 60, news: "harsh winter. come in often to warm up" }
];
var SUMMERS = [
  { name: "cool summer", air: 16, news: "cool summer. a slow thaw" },
  { name: "summer", air: AMBIENT, news: "summer is here. the valley is thawing" },
  { name: "hot summer", air: 32, news: "hot summer. we'll save the campfire wood" }
];
function seasonGrade(g: Game, winter: boolean) {
  if (!VARIED_SEASONS || !isFinite(SEASON_TICKS)) return 1;
  var year = Math.floor((g.tick - g.seasonStart) / (2 * SEASON_TICKS));
  var first = g.weatherFrom ?? (winter ? 0 : 1);
  if (year < first) return 1;
  var n = year - first, block = Math.floor(n / 3);
  /* One of three starting points, then forwards or backwards. */
  var order = Math.floor(hHash(g.weatherSeed, 2 * block + (winter ? 1 : 0)) * 6);
  return (order + (order < 3 ? 1 : 2) * (n % 3)) % 3;
}
function seasonWinter(g: Game) { return WINTERS[seasonGrade(g, true)]; }
function seasonWeather(g: Game) { return isWinter(g) ? seasonWinter(g) : SUMMERS[seasonGrade(g, false)]; }

/* A squall crosses from one edge to the other twice a season. The clock
   locates it even just after a load. The first twenty seconds are clear. */
var RAIN_WORKS = true, SHOWER_WIDTH = 80, SHOWER_BASE_Y = 14;
function seasonShower(g: Game) {
  if (!RAIN_WORKS) return null;
  var elapsed = g.tick - g.seasonStart, interval = SEASON_TICKS / 2;
  var pass = Math.floor(elapsed / interval);
  var age = elapsed % interval - 1200 - (pass * 397) % 1200;
  var travel = g.gw + SHOWER_WIDTH, duration = Math.min(1800, travel * 2);
  if (age < 0 || age > duration) return null;
  var front = Math.floor(age * travel / duration), reverse = pass % 2 !== 0;
  var center = front - SHOWER_WIDTH / 2;
  return { age, duration, front, reverse, center: reverse ? g.gw - 1 - center : center };
}

P_SAY.rainShower = ["there goes the washing", "the wheat needed that", "straight down my collar!"];
P_SAY.snowShower = ["hold out your mitten", "that's snowball weather", "look at the roof!"];

/* Four bands of drops behind the front. Each takes a DIFFERENT pair of
   columns out of every eight (the offsets are multiples of eight). Thus a
   whole crossing delivers at most one cell per pair, even in a wide valley. */
var SHOWER_BANDS = [8, 24, 48, 64];
/* Count once when the cloud arrives. Above two rows' worth of moisture
   (including what has already evaporated), only the vapor can come back. */
function showerAllowance(g: Game) {
  var left = Math.max(0, 2 * g.gw - (g.airMoisture || 0));
  if (g.know.deck) for (var s of g.sites) if (s.loft === "cistern") left = Math.max(0, left - s.bins.drops.length);
  for (var j = 0; j < g.m.length && left > 0; j++) {
    var m = g.m[j];
    if (WET[m] || m === MAT.WETSPONGE || (m === MAT.FIZZ && (g.aux[j] & FIZZ_VENT)) ||
        m === MAT.STEAM || m === MAT.ICE || m === MAT.SNOW || m === MAT.PACKSNOW) left--;
  }
  return left;
}

function seasonPrecipitate(g: Game, winter: boolean) {
  var shower = seasonShower(g);
  if (!shower) return;
  var color = winter ? "#d4e5fa" : "#8eb6da";
  if (shower.age === 0)
    feed(g, "a cloud is rolling in from the " + (shower.reverse ? "east" : "west"), color, "weather");
  if (shower.age === shower.duration) {
    var ending = g.shower?.lastDrop == null ? "the cloud passed over. the sky is clear" :
      winter ? "the last flakes have settled" : "the shower has passed";
    feed(g, ending, color, "weather");
    delete g.shower;
    return;
  }
  var start = g.tick - shower.age;
  if (!g.shower || g.shower.start !== start) g.shower = { start, imports: showerAllowance(g), spoken: false };
  var previous = Math.floor((shower.age - 1) * (g.gw + SHOWER_WIDTH) / shower.duration);
  for (var pair = Math.floor(previous / 2) + 1; pair <= Math.floor(shower.front / 2); pair++) {
    var left = pair * 2 - SHOWER_BANDS[pair % 4];
    if (left < 0 || left >= g.gw) continue;
    var x = left + irnd(Math.min(2, g.gw - left));
    if (shower.reverse) x = g.gw - 1 - x;
    if (g.m[x] !== MAT.EMPTY) continue;
    /* Rain forms low in the cloud. A roof that high intercepts the drop
       at its upper surface, including one painted just below the ceiling. */
    var j = x;
    for (var y = 0; y + 1 < g.gh && y < SHOWER_BASE_Y && g.m[j + g.gw] === MAT.EMPTY; y++) j += g.gw;
    if (g.airMoisture > 0) g.airMoisture--;
    else if (g.shower.imports > 0) g.shower.imports--;
    else continue;
    sandPlace(g, j, winter ? MAT.SNOW : MAT.WATER);
    g.shower.lastDrop = g.tick;
  }
  if (shower.age % 30 || g.shower.spoken || !showerFalling(g)) return;
  for (var p of g.peasants) {
    if (p.dead || p.state !== "walk" || p.sayT > 0 || p.sleep || p.fire || p.panic > 0 || Math.abs(p.x - shower.center) > 24) continue;
    if (!pHasSky(g, Math.floor(p.x), Math.floor(p.y))) continue;
    pSay(g, p, winter ? "snowShower" : "rainShower");
    if (p.sayT > 0) g.shower.spoken = true;
    break;
  }
}
/* Allow time between individual drops as the cloud crosses the sky. */
function showerFalling(g: Game) { return g.shower?.lastDrop != null && g.tick - g.shower.lastDrop <= 32; }

/* Preserve the current season and the fraction elapsed when loading a valley
   made with a different season length. The first seasonal saves used 9000 ticks. */
function seasonRestoreClock(g: Game) {
  var previous = g.seasonTicks || 9000;
  if (g.seasonStart == null || !isFinite(previous) || !isFinite(SEASON_TICKS)) g.seasonStart = g.tick;
  else if (previous !== SEASON_TICKS) g.seasonStart = g.tick - Math.floor((g.tick - g.seasonStart) * SEASON_TICKS / previous);
  g.seasonTicks = SEASON_TICKS;
  /* An old save has already committed to ordinary weather for this year. */
  if (g.weatherSeed == null) {
    /* The saved grain shades were rolled when this valley was made. */
    g.weatherSeed = g.sh[0] | (g.sh[1] << 8) | (g.sh[2] << 16) | (g.sh[3] << 24);
    g.weatherFrom = Math.floor((g.tick - g.seasonStart) / (2 * SEASON_TICKS)) + 1;
  }
}

function seasonStep(g: Game) {
  var winter = isWinter(g), weather = seasonWeather(g);
  if ((g.tick - g.seasonStart) % SEASON_TICKS === 0)
    feed(g, weather.news, winter ? "#bfe9ff" : "#ffd94a");
  if (VARIED_SEASONS && hardyLayingIn(g)) hardyForecast(g);

  var outside = g.tick - g.seasonStart >= SEASON_TICKS ? seasonBreeze(g, weather.air) : null;
  if (RAIN_WORKS && g.tick % BREEZE_TICKS === 0) seasonEvaporate(g, outside);
  seasonPrecipitate(g, winter);
  seasonRooms(g);
}

var SEASON_AIRY_LEAF: Uint8Array = null, SEASON_ROOF_SOLID: Uint8Array = null, SEASON_ROOF_WOOD: Uint8Array = null, SEASON_ROOM_CELL: Uint8Array = null;
function seasonInitTables() {
  var al = new Uint8Array(NMAT), rs = new Uint8Array(NMAT), rw = new Uint8Array(NMAT), rc = new Uint8Array(NMAT);
  for (var v = 0; v < NMAT; v++) {
    if (AIRY[v] || P_LEAF[v]) al[v] = 1;
    if (SOLID[v] && (!P_PASS[v] || v === MAT.LADDER)) {
      rs[v] = 1;
      if (v === MAT.WOOD || v === MAT.PLANK || v === MAT.BRICK || v === MAT.LADDER || v === MAT.THATCH) rw[v] = 1;
    }
    if (AIRY[v]) rc[v] = 2;
    else if (P_PASS[v] || P_LEAF[v] || WET[v]) rc[v] = 1;
  }
  SEASON_AIRY_LEAF = al; SEASON_ROOF_SOLID = rs; SEASON_ROOF_WOOD = rw; SEASON_ROOM_CELL = rc;
}

/* Exchange heat once per 32 ticks. Stagger the open sky across columns. */
var BREEZE_TICKS = 32;
function seasonBreeze(g: Game, target: number) {
  if (!SEASON_AIRY_LEAF) seasonInitTables();
  var offset = g.tick % BREEZE_TICKS, m = g.m, T = g.T, gw = g.gw, n = m.length, al = SEASON_AIRY_LEAF;
  for (var x = offset; x < gw; x += BREEZE_TICKS) {
    for (var j = x; j < n; j += gw) {
      var v = m[j];
      if (v === MAT.EMPTY) {
        var d = target - T[j];
        if (d !== 0) T[j] += d < -2 ? -2 : d > 2 ? 2 : d;
      } else if (!al[v]) break;
    }
  }
  if (offset === 0) return seasonSideBreeze(g, target);
}

/* Find outdoor air below the first obstruction in each column. An opening
   into any sky column or either map edge admits the breeze. Follow connected
   air from those openings, so it can turn corners but cannot cross a wall. */
var SEASON_SKY: Int32Array, SEASON_SEEN: Uint8Array, SEASON_QUEUE: Int32Array;
function seasonSideBreeze(g: Game, target?: number) {
  if (!SEASON_AIRY_LEAF) seasonInitTables();
  var gw = g.gw, gh = g.gh, m = g.m, n = m.length, al = SEASON_AIRY_LEAF, T = g.T, hasTarget = target != null;
  if (!SEASON_SKY || SEASON_SKY.length !== gw) SEASON_SKY = new Int32Array(gw);
  if (!SEASON_SEEN || SEASON_SEEN.length !== n) {
    SEASON_SEEN = new Uint8Array(n);
    SEASON_QUEUE = new Int32Array(n);
  } else SEASON_SEEN.fill(0);
  var sky = SEASON_SKY, seen = SEASON_SEEN, queue = SEASON_QUEUE, tail = 0;
  for (var x = 0; x < gw; x++) {
    var y = 0;
    for (var j = x; j < n && al[m[j]]; j += gw) {
      seen[j] = 1;   /* the sky already gets its share in seasonBreeze */
      y++;
    }
    sky[x] = y;
  }
  var gw1 = gw - 1, ngw = n - gw;
  for (x = 0; x < gw; x++) {
    var depth = x === 0 || x === gw1 ? gh : (sky[x - 1] > sky[x + 1] ? sky[x - 1] : sky[x + 1]);
    var sy = sky[x] + 1;
    for (y = sy, j = sy * gw + x; y < depth; y++, j += gw) {
      if (!seen[j] && al[m[j]]) { seen[j] = 1; queue[tail++] = j; }
    }
  }
  for (var head = 0; head < tail; head++) {
    j = queue[head]; x = j % gw;
    if (hasTarget && m[j] === MAT.EMPTY) {
      var d = target - T[j];
      if (d !== 0) T[j] += d < -2 ? -2 : d > 2 ? 2 : d;
    }
    var nb: number;
    if (x > 0) { nb = j - 1; if (!seen[nb] && al[m[nb]]) { seen[nb] = 1; queue[tail++] = nb; } }
    if (x < gw1) { nb = j + 1; if (!seen[nb] && al[m[nb]]) { seen[nb] = 1; queue[tail++] = nb; } }
    if (j >= gw) { nb = j - gw; if (!seen[nb] && al[m[nb]]) { seen[nb] = 1; queue[tail++] = nb; } }
    if (j < ngw) { nb = j + gw; if (!seen[nb] && al[m[nb]]) { seen[nb] = 1; queue[tail++] = nb; } }
  }
  return seen;
}

/* At this scale an airtight headspace saturates before a whole cell of
   water leaves the pool. Outside air can carry that cell off to the clouds.
   Air that finds a vent around a corner can also get under a roof. Boiling still makes real, pressurised steam. */
/* Without a ventilation map this is a cheap test for any wet surface, so
   an all-water column only asks about its edges. On the map, 1 means free
   air and 2 means the only way through includes a slat. */
function evaporationSurface(g: Game, j: number, air?: Uint8Array) {
  if (g.m[j - 1] === MAT.RAINCUP && meadowCradled(g, j)) return 0;
  if (j < g.gw) return 1;
  var x = j % g.gw, y = Math.floor(j / g.gw), slit = 0;
  for (var side = 0; side < 4; side++) {
    var n = sandNb(g, x, y, side);
    if (n < 0) continue;
    if (g.m[n] === MAT.EMPTY) {
      if (!air || air[n] === 1) return 1;
      if (air[n] === 2) slit = 0.25;
    } else if (side < 2 && g.m[n] === MAT.GRATE) {
      n += side === 0 ? -g.gw : g.gw;
      if (!air || n < 0 || (g.m[n] === MAT.EMPTY && air[n])) slit = 0.25;
    }
  }
  return slit;
}

/* The connected outdoor air is already marked by the breeze. Flood only
   the extra pockets it can ventilate through a grate, once per batch. */
function evaporationSlats(g: Game, air: Uint8Array) {
  var m = g.m, gw = g.gw, queue = SEASON_QUEUE, tail = 0;
  function visit(j: number) {
    if (j < 0 || j >= m.length || air[j] || (!AIRY[m[j]] && !P_LEAF[m[j]])) return;
    air[j] = 2; queue[tail++] = j;
  }
  for (var grate = m.indexOf(MAT.GRATE); grate >= 0; grate = m.indexOf(MAT.GRATE, grate + 1)) {
    var above = grate - gw, below = grate + gw;
    if ((above < 0 || (air[above] && m[above] === MAT.EMPTY)) && m[below] === MAT.EMPTY) visit(below);
    if (air[below] && m[below] === MAT.EMPTY && m[above] === MAT.EMPTY) visit(above);
  }
  for (var head = 0; head < tail; head++) {
    var j = queue[head], x = j % gw;
    if (x > 0) visit(j - 1);
    if (x + 1 < gw) visit(j + 1);
    for (var dy = -gw; dy <= gw; dy += 2 * gw) {
      var n = j + dy;
      if (m[n] === MAT.GRATE && m[n + dy] === MAT.EMPTY) visit(n + dy);
      else visit(n);
    }
  }
}

/* Search the pocket touching the surface. Air through a slit counts for a
   quarter of an open surface. Try the ordinary vents before looking through
   any grates; a grate passes air only between its upper and lower faces.
   The hover gets a small fixed search budget and can describe an unresolved
   surface conditionally. It reads the live grid even while paused. */
var EVAP_SEEN: Uint32Array, EVAP_GENERATION = 0, EVAP_QUEUE: Int32Array;
function evaporationHoverExposure(g: Game, surface: number) {
  var m = g.m, gw = g.gw;
  if (surface < gw) return 1;
  if (!EVAP_SEEN || EVAP_SEEN.length !== m.length || ++EVAP_GENERATION >= 0xffffffff) {
    EVAP_GENERATION = 1; EVAP_SEEN = new Uint32Array(m.length); EVAP_QUEUE = new Int32Array(m.length);
  }
  var gen = EVAP_GENERATION, head = 0, tail = 0, slits: number[] = [], throughSlats = false;
  function enqueue(i: number) {
    if (EVAP_SEEN[i] !== gen) { EVAP_SEEN[i] = gen; EVAP_QUEUE[tail++] = i; }
  }
  enqueue(surface);
  for (;;) {
    while (head < tail) {
      if (head >= 256) return -1;
      var j = EVAP_QUEUE[head++], x = j % gw, y = Math.floor(j / gw);
      if (j !== surface) {
        var sky = j;
        while (sky >= 0 && (AIRY[m[sky]] || P_LEAF[m[sky]])) sky -= gw;
        if (sky < 0 || y === 0 || x === 0 || x === gw - 1) return throughSlats ? 0.25 : 1;
      }
      for (var side = 0; side < 4; side++) {
        var n = sandNb(g, x, y, side);
        if (n < 0) continue;
        if (side < 2 && m[n] === MAT.GRATE) {
          n += side === 0 ? -gw : gw;
          if (n >= m.length || (n >= 0 && m[n] !== MAT.EMPTY)) continue;
          if (!throughSlats) slits.push(n);
          else if (n < 0) return 0.25;
          else enqueue(n);
        } else if (j === surface ? m[n] === MAT.EMPTY : AIRY[m[n]] || P_LEAF[m[n]]) enqueue(n);
      }
    }
    if (!slits.length || throughSlats) return 0;
    throughSlats = true;
    for (var n of slits) { if (n < 0) return 0.25; enqueue(n); }
  }
}

/* One look per column per 1,024 ticks. A room-temperature surface loses
   one cell per eight looks on average; each 25 degrees doubles the chance.
   A little liquid brine still dries on a freezing day. */
var EVAP_COLUMNS = 32;
function evaporationChance(t: number, material: number) {
  return clamp(0.125 * Math.pow(2, (t - 20) / 25) * (material === MAT.SALTWATER ? 0.8 : 1), 1 / 256, 0.95);
}
function seasonEvaporate(g: Game, outside?: Uint8Array) {
  var offset = Math.floor(g.tick / BREEZE_TICKS) % EVAP_COLUMNS, mappedSlats = false;
  var gm = g.m, gw = g.gw, gn = gm.length, gT = g.T, wet = WET, hi = HEAT_HI;
  for (var x = offset; x < gw; x += EVAP_COLUMNS) {
    for (var j = x; j < gn; j += gw) {
      var m = gm[j];
      if (!wet[m] || gT[j] >= hi[m] || !evaporationSurface(g, j)) continue;
      var roll = turfDie(j, g.tick), chance = evaporationChance(g.T[j], m) * 256;
      if (roll >= chance) continue;
      if (!outside && j >= g.gw) {
        /* An exposed pond in the first summer needs no map at all. */
        var sky = j - g.gw;
        while (sky >= 0 && g.m[sky] === MAT.EMPTY) sky -= g.gw;
        if (sky >= 0) outside = seasonSideBreeze(g);
      }
      if (outside) {
        var exposure = evaporationSurface(g, j, outside);
        if (!exposure && !mappedSlats) {
          evaporationSlats(g, outside); mappedSlats = true;
          exposure = evaporationSurface(g, j, outside);
        }
        if (roll >= chance * exposure) continue;
      }
      heatVanish(g, j);
      if (m === MAT.SALTWATER) { g.m[j] = MAT.SALT; heatAccept(g, j); }
      /* Evaporative cooling at the interface, including the liquid left
         behind and the air or salt taking the last drop's place. */
      heatAdd(g, j, -3);
      for (var side = 0; side < 4; side++) {
        var n = sandNb(g, x, Math.floor(j / g.gw), side);
        if (n >= 0 && WET[g.m[n]]) heatAdd(g, n, -1);
      }
      g.airMoisture = (g.airMoisture || 0) + 1;
    }
  }
}

function evaporationReadout(g: Game, j: number) {
  var m = g.m[j];
  if (!RAIN_WORKS || !WET[m] || g.T[j] >= HEAT_HI[m] || !evaporationSurface(g, j)) return "";
  var exposure = evaporationHoverExposure(g, j);
  if (exposure < 0) return "  dries in moving air";
  if (exposure === 0) return "  saturated air";
  var rate = evaporationChance(g.T[j], m) * exposure;
  return rate < 0.09 ? "  evaporating slowly" : rate > 0.35 ? "  evaporating quickly" : "  evaporating";
}

var INDOOR_SET = new WeakMap<Uint8Array, { buf: Int32Array; n: number }>();
var SEASON_COL_Y = new Int16Array(64);
var SEASON_ROOM_KIND: Record<string, number> = {
  house: 1, storey: 1, tower: 2, hill: 3, tunnel: 4, baths: 5, observatory: 6,
  lighthouse: 7, theatre: 8, icepalace: 9, pyramid: 9, duckpalace: 10, glasshouse: 11, cathedral: 12
};
function seasonRooms(g: Game, heat = true) {
  if (!SEASON_ROOM_CELL) seasonInitTables();
  var prev: { buf: Int32Array; n: number } | undefined;
  var nlen = g.m.length;
  if (!g.indoor || g.indoor.length !== nlen) {
    g.indoor = new Uint8Array(nlen);
    prev = { buf: new Int32Array(1024), n: 0 };
    INDOOR_SET.set(g.indoor, prev);
  } else {
    prev = INDOOR_SET.get(g.indoor);
    if (!prev) {
      g.indoor.fill(0);
      prev = { buf: new Int32Array(1024), n: 0 };
      INDOOR_SET.set(g.indoor, prev);
    } else {
      var pbuf = prev.buf, pn = prev.n, ind0 = g.indoor;
      for (var k = 0; k < pn; k++) ind0[pbuf[k]] = 0;
      prev.n = 0;
    }
  }
  var gw = g.gw, gh = g.gh, m = g.m, temps = g.T, marks = g.bmark, indoor = g.indoor;
  var roomCell = SEASON_ROOM_CELL, roofSolid = SEASON_ROOF_SOLID, roofWood = SEASON_ROOF_WOOD;
  var pbuf2 = prev.buf, pn2 = 0, sites = g.sites;
  for (var si = 0; si < sites.length; si++) {
    var s = sites[si];
    var rk = SEASON_ROOM_KIND[s.kind];
    if (!rk || !(s.done || s.hut || s.repair) || (s.handH && handAway(g, s))) continue;
    var left = s.x0 + 1, right = s.x1 - 1, top = s.y0, bottom = s.y1;
    var dwelling = rk === 1, lastRoof = bottom;
    if (dwelling) {
      left = s.ix0; right = s.ix1; lastRoof = s.iy0 - 1; bottom = s.F - 1;
    } else if (rk === 2) {
      left = s.x0 + 1; right = s.x0 + 5; lastRoof = top = s.T; bottom = s.F - 1;
    } else if (rk === 3) {
      if (!s.whole || !g.hill) continue;
      var a = hlX(g.hill, 4), b = hlX(g.hill, 21);
      left = Math.min(a, b); right = Math.max(a, b); bottom = g.hill.Y1 - 1; top = bottom - 11;
    } else if (rk === 4) {
      left = s.x0; right = s.x1; lastRoof = top = s.B - M_ROOF; bottom = s.B;
    } else if (rk === 5) {
      /* The colonnade is drawn behind the bathers. Its pediment is at G-11. */
      left = s.x0 + 2; right = s.x0 + 13; top = s.G - 10; bottom = s.G - 1;
    } else if (rk === 6) bottom = s.F - 1;
    else if (rk === 7) bottom = s.Fr - 1;
    else if (rk === 8) {
      left = Math.min(mU(s, 1), mU(s, 6)); right = left + 5;
      lastRoof = top = s.G - 12; bottom = s.G - 3;
    } else if (rk === 9) bottom = s.G - 1;
    else if (rk === 10) bottom = s.Y - 1;
    else if (rk === 11) {
      lastRoof = s.R;
      var field = bSite(g, s.farm);
      if (field) bottom = field.y1 - 1;
    }

    /* Only the part under a standing roof counts. This follows a dome, a
       partly melted vault, or a hole the player has just made in a hut. */
    var safety = s.burning ? 1 : 2;
    var x0 = left < 0 ? 0 : left, x1 = right < gw ? right : gw - 1;
    var y0 = top < 0 ? 0 : top, y1 = bottom < gh ? bottom : gh - 1;
    if (x0 > x1 || y0 > y1) continue;
    var roofed = s.kind === "baths" && s.done, structure = !!(s.dug || s.whole || s.kind === "tunnel");
    var roofTab = (dwelling && !s.dug) ? roofWood : roofSolid;
    var interior = dwelling ? s.iy0 : y0;
    var roofEnd = lastRoof < y1 ? lastRoof : y1;
    var needMarks = !structure;
    if (needMarks && !marks && !roofed) continue;
    var w = x1 - x0 + 1;
    if (SEASON_COL_Y.length < w) SEASON_COL_Y = new Int16Array(Math.max(w, 64));
    var colY = SEASON_COL_Y, minY = y1 + 1, maxY = -1, anyCol = false, foundCnt = 0;
    if (roofed) {
      minY = y0 < interior ? interior : y0;
      if (minY <= y1) {
        anyCol = true;
        maxY = minY;
        foundCnt = w;
      }
    } else if (needMarks) {
      for (var cx = 0; cx < w; cx++) colY[cx] = 32000;
      var rem = w;
      for (var y = y0, row = y0 * gw + x0; y <= roofEnd && rem > 0; y++, row += gw) {
        var ny = y + 1;
        if (ny < interior) ny = interior;
        for (var cx = 0; cx < w; cx++) {
          if (colY[cx] !== 32000) continue;
          var j = row + cx;
          if (marks[j] && roofTab[m[j]]) {
            rem--;
            if (ny <= y1) {
              colY[cx] = ny;
              if (ny < minY) minY = ny;
              if (ny > maxY) maxY = ny;
              anyCol = true;
              foundCnt++;
            } else {
              colY[cx] = 32001;
            }
          }
        }
      }
    } else {
      for (var cx = 0; cx < w; cx++) colY[cx] = 32000;
      var rem = w;
      for (var y = y0, row = y0 * gw + x0; y <= roofEnd && rem > 0; y++, row += gw) {
        var ny = y + 1;
        if (ny < interior) ny = interior;
        for (var cx = 0; cx < w; cx++) {
          if (colY[cx] !== 32000) continue;
          var j = row + cx;
          if (roofTab[m[j]]) {
            rem--;
            if (ny <= y1) {
              colY[cx] = ny;
              if (ny < minY) minY = ny;
              if (ny > maxY) maxY = ny;
              anyCol = true;
              foundCnt++;
            } else {
              colY[cx] = 32001;
            }
          }
        }
      }
    }
    if (!anyCol) continue;
    var maxAdd = w * (y1 - minY + 1);
    if (pn2 + maxAdd > pbuf2.length) {
      var nlen2 = pbuf2.length;
      while (nlen2 < pn2 + maxAdd) nlen2 *= 2;
      var nb2 = new Int32Array(nlen2);
      nb2.set(pbuf2);
      pbuf2 = prev.buf = nb2;
    }
    var allFlat = foundCnt === w && minY === maxY;
    if (heat) {
      if (allFlat) {
        for (var y = minY, row = minY * gw + x0; y <= y1; y++, row += gw) {
          for (var j = row, end = row + w; j < end; j++) {
            var rc = roomCell[m[j]];
            if (rc !== 0) {
              var cur = indoor[j];
              if (cur === 0) { pbuf2[pn2++] = j; indoor[j] = safety; }
              else if (safety > cur) indoor[j] = safety;
              if (rc === 2 && temps[j] < ROOM_TEMP) temps[j] = ROOM_TEMP;
            }
          }
        }
      } else {
        for (var y = minY, row = minY * gw + x0; y <= y1; y++, row += gw) {
          for (var cx = 0; cx < w; cx++) {
            if (y < colY[cx]) continue;
            var j = row + cx, rc = roomCell[m[j]];
            if (rc !== 0) {
              var cur = indoor[j];
              if (cur === 0) { pbuf2[pn2++] = j; indoor[j] = safety; }
              else if (safety > cur) indoor[j] = safety;
              if (rc === 2 && temps[j] < ROOM_TEMP) temps[j] = ROOM_TEMP;
            }
          }
        }
      }
    } else {
      if (allFlat) {
        for (var y = minY, row = minY * gw + x0; y <= y1; y++, row += gw) {
          for (var j = row, end = row + w; j < end; j++) {
            if (roomCell[m[j]] !== 0) {
              var cur = indoor[j];
              if (cur === 0) { pbuf2[pn2++] = j; indoor[j] = safety; }
              else if (safety > cur) indoor[j] = safety;
            }
          }
        }
      } else {
        for (var y = minY, row = minY * gw + x0; y <= y1; y++, row += gw) {
          for (var cx = 0; cx < w; cx++) {
            if (y < colY[cx]) continue;
            var j = row + cx;
            if (roomCell[m[j]] !== 0) {
              var cur = indoor[j];
              if (cur === 0) { pbuf2[pn2++] = j; indoor[j] = safety; }
              else if (safety > cur) indoor[j] = safety;
            }
          }
        }
      }
    }
  }
  prev.n = pn2;
}

/* Feet and chest both in the room: somebody on the roof is still outside. */
function seasonInside(g: Game, x: number, y: number, safe = false) {
  if (!g.indoor || x < 0 || x >= g.gw || y < 4 || y >= g.gh) return false;
  var j = y * g.gw + x, min = safe ? 2 : 1;
  return g.indoor[j] >= min && g.indoor[j - 4 * g.gw] >= min;
}

function seasonRestSpot(g: Game, x: number, y: number) {
  return seasonInside(g, x, y, true) && !LIQUID[pCell(g, x, y - 4)] && navStand(g, x, y) === 1;
}

/* Radiant warmth reaches eight cells from the chest. Sample the line to the
   actual flame so a wall, a floor or water between them cuts off the heat. */
function seasonFireClear(g: Game, x: number, y: number, fireX: number, fireY: number) {
  return Math.max(Math.abs(fireX - x), Math.abs(fireY - y + 4)) <= 8 && pClearLine(g, x, y - 4, fireX, fireY, MEADOWS && pCell(g, fireX, fireY) === MAT.EMBER);
}

function seasonFireAt(g: Game, x: number, y: number, standBack: boolean) {
  var gw = g.gw, m = g.m, fy0 = y > 12 ? y - 12 : 0, fy1 = y + 4 < g.gh ? y + 4 : g.gh - 1;
  var fx0 = x > 8 ? x - 8 : 0, fx1 = x + 8 < gw ? x + 8 : gw - 1, EM = MAT.EMBER, FI = MAT.FIRE;
  for (var fy = fy0; fy <= fy1; fy++) {
    var row = fy * gw;
    for (var fx = fx0; fx <= fx1; fx++) {
      var v = m[row + fx];
      if ((v === EM || v === FI) && (!standBack || Math.abs(fx - x) >= 7) && seasonFireClear(g, x, y, fx, fy)) return row + fx;
    }
  }
  return -1;
}

function seasonByFire(g: Game, p: Peasant, x: number, y: number) {
  var j = p.winterEmber, v = g.m[j];
  if ((v === MAT.EMBER || v === MAT.FIRE) && seasonFireClear(g, x, y, j % g.gw, Math.floor(j / g.gw))) return true;
  if (j >= 0 || (p.anim & 7) === 0) p.winterEmber = seasonFireAt(g, x, y, false);
  else p.winterEmber = -1;
  return p.winterEmber >= 0;
}

function seasonSnowHearth(g: Game, x: number, y: number) {
  for (var dx = -1; dx <= 1; dx++) {
    var base = pCell(g, x + dx, y + 1);
    if (base === MAT.SNOW || base === MAT.ICE || base === MAT.PACKSNOW) return true;
  }
  return false;
}

function seasonWarmTask(fireX: number, fireY: number, stand: PathStep, builder?: number): Task {
  return { kind: "warm", winterFire: true, x: fireX, y: fireY, standX: stand.x, standY: stand.y, builder: builder, lit: builder == null, t: 0 };
}

/* The unsuccessful room search already visited these footholds, cheapest
   first. Use one of them to share a fire or lay a hearth within arm's reach. */
function seasonFireToShare(g: Game, stands: PathStep[], builders: Peasant[]) {
  var waiting: Task = null;
  for (var stand of stands) {
    var fire = seasonFireAt(g, stand.x, stand.y, true);
    if (fire >= 0 && !navLethalNear(g, stand.x, stand.y, 5)) return seasonWarmTask(fire % g.gw, Math.floor(fire / g.gw), stand);
    if (waiting) continue;
    for (var q of builders) {
      var k = q.task;
      if (Math.abs(stand.x - k.x) === 7 && Math.abs(stand.y - k.y) <= 3 && seasonFireClear(g, stand.x, stand.y, k.x, k.y)) {
        waiting = seasonWarmTask(k.x, k.y, stand, q.id);
        break;
      }
    }
  }
  return waiting;
}

function seasonLayFire(g: Game, p: Peasant, stands: PathStep[], spare?: string) {
  var best: Task = null, bestCost = Infinity, snowy: Task = null, snowyCost = Infinity;
  /* (a winter fire, on uneven ground: a row up or down, or six cells off, when that saves a few steps over the usual
     place five off on the level. not four: too close to strike from the near half of the foothold, as pCampOk
     measures. hardy.ts) */
  var wide = HARDY && !spare, rows = spare || wide ? [0, -1, 1] : [0], reach = wide ? [5, 6] : [5];
  for (var stand of stands) {
    if (stand.c > Math.min(bestCost, snowyCost + 6)) break;   /* a few extra footsteps for dry ground */
    /* A gentle slope often puts the flat patch one step up or down.
       Stay within pCampOk's reach of the actual standing place. */
    for (var side of [p.dir, -p.dir]) for (var dy of rows) for (var off of reach) {
      var cost = stand.c + (wide && (dy || off !== 5) ? 3 : 0);
      if (cost >= bestCost) continue;
      var x = stand.x + off * side, y = stand.y + dy;
      if (!pCampGround(g, p, x, y, false, true) || !seasonFireClear(g, stand.x, stand.y, x, y)) continue;
      var camp = { kind: "camp", ...(spare ? { social: true } : { winterFire: true }), x, y, standX: stand.x, standY: stand.y,
        rush: spare ? spare === "kindling" : p.kindling >= 3, coal: spare ? spare === "coal" : !(p.kindling >= 3 || p.logs >= 3), t: 0, act: 0 };
      if (!seasonSnowHearth(g, x, y)) { best = camp; bestCost = cost; }
      else if (!spare && cost < snowyCost) { snowy = camp; snowyCost = cost; }
    }
  }
  return best || snowy;
}

function seasonCamp(g: Game, p: Peasant, stands: PathStep[]): Task | null {
  var builders = g.peasants.filter(q => q !== p && !q.dead && q.task && q.task.kind === "camp");
  var share = seasonFireToShare(g, stands, builders);
  if (share) return share;
  var firewood = hardyUnpack(p);   /* (the firewood put by in the summer, out as logs: hardy.ts) */
  if (p.kindling >= 3 || p.logs >= 3 || p.coal >= 3) {
    var lay = seasonLayFire(g, p, stands);
    if (!lay || lay.coal || lay.rush) hardyRepack(p, firewood);   /* (no fire of logs to lay: back in the bundle) */
    else hardyLend(g, p, lay, firewood);   /* (and if the fire is let be before the logs are on it: back, too) */
    return lay;
  }
  hardyRepack(p, firewood);
  /* A reachable foothold is only useful if the axe can reach the wood
     from it. A tree just outside a sealed wall stays outside. */
  for (var stand of stands) {
    for (var x = Math.max(0, stand.x - 5); x <= Math.min(g.gw - 1, stand.x + 5); x++) {
      if (pAvoid(g, p, x)) continue;
      var low = Math.abs(x - stand.x) <= 2 ? stand.y : stand.y + 1;
      for (var y = Math.min(g.gh - 1, low); y >= Math.max(0, stand.y - 10); y--) {
        var j = y * g.gw + x;
        if (g.m[j] === MAT.MATCHRUSH && Math.abs(stand.x - x) <= 3 && meadowHarvestRoot(g, j, MAT.MATCHRUSH) >= 0 &&
            meadowClear(g, (stand.y - 4) * g.gw + stand.x, j))
          return { kind: "forage", crop: MAT.MATCHRUSH, winterFire: true, x, y, t: 0, act: 0 };
        if (g.m[j] === MAT.WOOD && pClearLine(g, stand.x, stand.y - 4, x, y) && pChoppable(g, x, y))
          return { kind: "chop", winterFire: true, x, y, t: 0, act: 0, n: 0 };
      }
    }
  }
  return null;
}

function seasonSeek(g: Game, p: Peasant, rooms = true) {
  var here = navHere(g, p);
  if (!here) { p.shelterRetry = g.tick + 30; return; }
  var stands: PathStep[] = [];
  NAV_COLD = hardyColdNav(p);   /* (only rooms and firesides they can get to, as cold as they are: hardy.ts) */
  var path = navFind(g, here.x, here.y, (x, y) => {
    /* (not a room they found they could not get into, a while: hardy.ts) */
    if (rooms && seasonRestSpot(g, x, y) && !hardyShut(g, p, x, y)) return true;
    if (Math.abs(x - here.x) <= 80 && Math.abs(y - here.y) <= 35 && navStand(g, x, y) === 1 && !LIQUID[pCell(g, x, y - 4)])
      stands.push({ x, y, c: g.navCost[y * g.gw + x] });
    return false;
  }, null, null);
  NAV_COLD = false;
  /* (a room, but further than they could walk before they froze, at a hurry: a fire near here first, if there is one to
     be had. warm again, they look for the room again the next time they are cold. hardy.ts) */
  if (path && HARDY && path.length / 0.18 > 0.5 * (P_FREEZE - p.cold) / WINTER_CHILLED_LOSS) {
    var near = seasonCamp(g, p, stands);
    if (near) {
      near.far = true; p.task = near; p.idle = 0; p.shelterRetry = HARDY ? hardyRetry(g, p) : g.tick + 240;
      pSay(g, p, "tooFar");
      return;
    }
  }
  if (path) {
    var end = path.length ? path[path.length - 1] : here;
    p.task = { kind: "shelter", x: end.x, y: end.y };
  } else {
    p.shelterRetry = HARDY ? hardyRetry(g, p) : g.tick + 240;
    if (p.task && p.task.winterFire) return;
    var task = seasonCamp(g, p, stands);
    /* (huddling already: a fire to share or lay, if one has turned up, and otherwise on with the huddle. hardy.ts) */
    if (!task && p.task && p.task.kind === "huddle") return;
    /* (nothing to burn and nowhere to go: somebody to stand close to, out of the wind. hardy.ts) */
    if (!task) task = hardyHuddleStart(g, p);
    if (!task) return;
    if (HARDY && !rooms && task.winterFire) task.locked = true;
    p.task = task;
  }
  p.idle = 0;
}

function seasonWalkToFire(g: Game, p: Peasant, k: Task) {
  var goal = (x, y) => x === k.standX && y === k.standY;
  if (goal(Math.floor(p.x), Math.floor(p.y))) return true;
  var left = pathGo(g, p, "fireside" + k.standX + "," + k.standY, k.standX, k.standY, goal);
  if (left < 0 || pStuck(p, k, left)) iDone(p, true);
  return false;
}

function seasonWarm(g: Game, p: Peasant, k: Task) {
  if (p.cold <= 0 || !isWinter(g)) return iDone(p, true);
  if ((k.t++ % 12) === 0) {
    var flame = seasonFireAt(g, k.standX, k.standY, false);
    if (flame >= 0) { k.builder = null; k.lit = true; k.obscured = 0; }
    else {
      var striking = k.builder != null && g.peasants.some(q => q.id === k.builder && !q.dead &&
        q.task && q.task.kind === "camp" && q.task.x === k.x && q.task.y === k.y);
      var burning = bHotNear(g, k.x, k.y, 2);
      k.obscured = striking ? 0 : (k.obscured || 0) + 12;
      /* When the near stick has burnt out, a step towards the remaining
         embers can save the last of a short fire. Recheck the walk now. */
      if (!striking && (!burning || k.obscured >= 48 || (MEADOWS && k.resting && k.lit))) {
        if (k.lit && !burning) pSay(g, p, "fireOut", true);
        iDone(p, true);
        seasonSeek(g, p);
        return !!p.task;
      }
    }
  }
  if (!seasonWalkToFire(g, p, k)) { k.resting = false; return false; }
  p.dir = p.x < k.x ? 1 : -1;
  k.resting = true;
  p.pose = "handsOut";
  return true;
}

function seasonShelter(g: Game, p: Peasant, k: Task) {
  if (p.cold <= 0 || !isWinter(g)) return iDone(p, true);
  if (seasonRestSpot(g, Math.floor(p.x), Math.floor(p.y))) {
    k.resting = true;
    hardyRested(k);
    pWinterSnack(g, p);
    return true;
  }
  k.resting = false;
  if (!seasonRestSpot(g, k.x, k.y)) return iDone(p, true);
  var left = pathGo(g, p, "shelter" + k.x + "," + k.y, k.x, k.y, (x, y) => x === k.x && y === k.y);
  var d = left >= 0 ? left : Math.abs(k.x - p.x) + Math.abs(k.y - p.y);
  /* (no nearer in ten seconds: bobbing about in a flooded shaft, going back and forth along a bank. pStuck is fooled by
     the little gains. hardy.ts) */
  if ((HARDY && hardyStalled(g, p, k, d)) || pStuck(p, k, d)) {
    if (HARDY) { hardyNoRoom(g, p, k.x, k.y); pSay(g, p, "noRoom", true); }
    iDone(p, true);
    seasonSeek(g, p, false);
    return !!p.task;
  }
  return false;
}
