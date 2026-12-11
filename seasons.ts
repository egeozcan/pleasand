/* Summer and winter, in simulation ticks. The weather exchanges heat with
   open air. Buildings heat their rooms in either season. */
"use strict";

interface Game {
  seasonStart?: number; seasonTicks?: number; indoor?: Uint8Array;
  shower?: { start: number; imports: number; spoken: boolean };
}
interface Peasant { shelterRetry?: number; }

var SEASON_TICKS = 5 * 60 * 60, WINTER_AIR = -6, ROOM_TEMP = 21;
var SHELTER_COLD = 80;
/* From fully warm, 3200 ticks of work before seeking shelter. Once chilled,
   another 4100 ticks to find a way inside before ordinary winter cold kills. */
var WINTER_LOSS = 0.025, WINTER_CHILLED_LOSS = 0.2;

function isWinter(g: Game) { return Math.floor((g.tick - g.seasonStart) / SEASON_TICKS) % 2 === 1; }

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
/* Count once when the cloud arrives. Above two rows' worth of moisture it
   can only redistribute the valley's surface water. A sealed tank still
   counts towards the budget, even though its roof keeps that water in. */
function showerAllowance(g: Game) {
  var left = 2 * g.gw;
  for (var j = 0; j < g.m.length && left > 0; j++) {
    var m = g.m[j];
    if (WET[m] || m === MAT.STEAM || m === MAT.ICE || m === MAT.SNOW || m === MAT.PACKSNOW) left--;
  }
  return left;
}

/* The air picks up a drop from the open surface. Limit the search even
   over a valley of sealed cisterns. A drop in free fall stays in flight. */
function showerEvaporate(g: Game) {
  for (var probe = 0; probe < 8; probe++) {
    for (var j = irnd(g.gw); j < g.m.length; j += g.gw) {
      var m = g.m[j];
      if (m === MAT.EMPTY) continue;
      if ((m === MAT.WATER || m === MAT.SNOW) && (j + g.gw >= g.m.length || !AIRY[g.m[j + g.gw]])) {
        heatVanish(g, j);
        return true;
      }
      break;
    }
  }
  return false;
}

function seasonPrecipitate(g: Game, winter: boolean) {
  var shower = seasonShower(g);
  if (!shower) return;
  var color = winter ? "#d4e5fa" : "#8eb6da";
  if (shower.age === 0)
    feed(g, (winter ? "a snow cloud" : "a rain cloud") + " is rolling in from the " + (shower.reverse ? "east" : "west"), color, "weather");
  if (shower.age === shower.duration) {
    feed(g, winter ? "the last flakes are falling. the sky is clear" : "the shower is over. the eaves are dripping", color, "weather");
    delete g.shower;
    return;
  }
  var start = g.tick - shower.age;
  if (!g.shower || g.shower.start !== start) g.shower = { start, imports: showerAllowance(g), spoken: false };
  var previous = Math.floor((shower.age - 1) * (g.gw + SHOWER_WIDTH) / shower.duration);
  for (var pair = Math.floor(previous / 2) + 1; pair <= Math.floor(shower.front / 2); pair++) {
    var left = pair * 2 - SHOWER_BANDS[pair % 4];
    if (left < 0 || left >= g.gw) continue;
    var x = left + irnd(2);
    if (shower.reverse) x = g.gw - 1 - x;
    if (g.m[x] !== MAT.EMPTY) continue;
    /* Rain forms low in the cloud. A roof that high intercepts the drop
       at its upper surface, including one painted just below the ceiling. */
    var j = x;
    for (var y = 0; y + 1 < g.gh && y < SHOWER_BASE_Y && g.m[j + g.gw] === MAT.EMPTY; y++) j += g.gw;
    if (g.shower.imports > 0) g.shower.imports--;
    else if (!showerEvaporate(g)) continue;
    sandPlace(g, j, winter ? MAT.SNOW : MAT.WATER);
  }
  if (shower.age % 30 || g.shower.spoken) return;
  for (var p of g.peasants) {
    if (p.dead || p.state !== "walk" || p.sayT > 0 || p.sleep || p.fire || p.panic > 0 || Math.abs(p.x - shower.center) > 24) continue;
    if (!pHasSky(g, Math.floor(p.x), Math.floor(p.y))) continue;
    pSay(g, p, winter ? "snowShower" : "rainShower");
    if (p.sayT > 0) g.shower.spoken = true;
    break;
  }
}

/* Preserve the current season and the fraction elapsed when loading a valley
   made with a different season length. The first seasonal saves used 9000 ticks. */
function seasonRestoreClock(g: Game) {
  var previous = g.seasonTicks || 9000;
  if (g.seasonStart == null || !isFinite(previous) || !isFinite(SEASON_TICKS)) g.seasonStart = g.tick;
  else if (previous !== SEASON_TICKS) g.seasonStart = g.tick - Math.floor((g.tick - g.seasonStart) * SEASON_TICKS / previous);
  g.seasonTicks = SEASON_TICKS;
}

function seasonStep(g: Game) {
  var winter = isWinter(g), target = winter ? WINTER_AIR : AMBIENT;
  if ((g.tick - g.seasonStart) % SEASON_TICKS === 0)
    feed(g, winter ? "winter is here. come in and get warm" : "summer is here. the valley is thawing", winter ? "#bfe9ff" : "#ffd94a");

  if (g.tick - g.seasonStart >= SEASON_TICKS) seasonBreeze(g, target);
  seasonPrecipitate(g, winter);
  seasonRooms(g);
}

/* Exchange heat once per 32 ticks. Stagger the open sky across columns. */
var BREEZE_TICKS = 32;
function seasonBreeze(g: Game, target: number) {
  var offset = g.tick % BREEZE_TICKS;
  for (var x = offset; x < g.gw; x += BREEZE_TICKS) {
    for (var j = x; j < g.m.length; j += g.gw) {
      var m = g.m[j];
      if (m === MAT.EMPTY) g.T[j] += clamp(target - g.T[j], -2, 2);
      else if (!AIRY[m] && !P_LEAF[m]) break;
    }
  }
  if (offset === 0) seasonSideBreeze(g, target);
}

/* Find outdoor air below the first obstruction in each column. An opening
   into any sky column or either map edge admits the breeze. Follow connected
   air from those openings, so it can turn corners but cannot cross a wall. */
var SEASON_SKY: Int32Array, SEASON_SEEN: Uint8Array, SEASON_QUEUE: Int32Array;
function seasonSideBreeze(g: Game, target: number) {
  var gw = g.gw, gh = g.gh, m = g.m;
  if (!SEASON_SKY || SEASON_SKY.length !== gw) SEASON_SKY = new Int32Array(gw);
  if (!SEASON_SEEN || SEASON_SEEN.length !== m.length) {
    SEASON_SEEN = new Uint8Array(m.length);
    SEASON_QUEUE = new Int32Array(m.length);
  } else SEASON_SEEN.fill(0);
  var sky = SEASON_SKY, seen = SEASON_SEEN, queue = SEASON_QUEUE, tail = 0;
  for (var x = 0; x < gw; x++) {
    var y = 0;
    for (var j = x; j < m.length && (AIRY[m[j]] || P_LEAF[m[j]]); j += gw) {
      seen[j] = 1;   /* the sky already gets its share in seasonBreeze */
      y++;
    }
    sky[x] = y;
  }
  function visit(i: number) {
    if (seen[i] || (!AIRY[m[i]] && !P_LEAF[m[i]])) return;
    seen[i] = 1;
    queue[tail++] = i;
  }
  for (x = 0; x < gw; x++) {
    var depth = x === 0 || x === gw - 1 ? gh : Math.max(sky[x - 1], sky[x + 1]);
    for (y = sky[x] + 1; y < depth; y++) visit(y * gw + x);
  }
  for (var head = 0; head < tail; head++) {
    j = queue[head]; x = j % gw;
    if (m[j] === MAT.EMPTY) g.T[j] += clamp(target - g.T[j], -2, 2);
    if (x > 0) visit(j - 1);
    if (x + 1 < gw) visit(j + 1);
    if (j >= gw) visit(j - gw);
    if (j + gw < m.length) visit(j + gw);
  }
}

function seasonRooms(g: Game, heat = true) {
  if (!g.indoor || g.indoor.length !== g.m.length) g.indoor = new Uint8Array(g.m.length);
  else g.indoor.fill(0);
  for (var s of g.sites) {
    if (!(s.done || s.hut || s.repair) || (s.handH && handAway(g, s))) continue;
    var left = s.x0 + 1, right = s.x1 - 1, top = s.y0, bottom = s.y1;
    var dwelling = sDwelling(s), lastRoof = bottom;
    if (dwelling) {
      left = s.ix0; right = s.ix1; lastRoof = s.iy0 - 1; bottom = s.F - 1;
    } else if (s.kind === "tower") {
      left = s.x0 + 1; right = s.x0 + 5; lastRoof = top = s.T; bottom = s.F - 1;
    } else if (s.kind === "hill" && s.whole && g.hill) {
      var a = hlX(g.hill, 4), b = hlX(g.hill, 21);
      left = Math.min(a, b); right = Math.max(a, b); bottom = g.hill.Y1 - 1; top = bottom - 11;
    } else if (s.kind === "tunnel") {
      left = s.x0; right = s.x1; lastRoof = top = s.B - M_ROOF; bottom = s.B;
    } else if (s.kind === "baths") {
      /* The colonnade is drawn behind the bathers. Its pediment is at G-11. */
      left = s.x0 + 2; right = s.x0 + 13; top = s.G - 10; bottom = s.G - 1;
    } else if (s.kind === "observatory") bottom = s.F - 1;
    else if (s.kind === "lighthouse") bottom = s.Fr - 1;
    else if (s.kind === "theatre") {
      left = Math.min(mU(s, 1), mU(s, 6)); right = left + 5;
      lastRoof = top = s.G - 12; bottom = s.G - 3;
    } else if (s.kind === "icepalace" || s.kind === "pyramid") bottom = s.G - 1;
    else if (s.kind === "duckpalace") bottom = s.Y - 1;
    else if (s.kind === "glasshouse") {
      lastRoof = s.R;
      var field = bSite(g, s.farm);
      if (field) bottom = field.y1 - 1;
    } else if (s.kind !== "cathedral") continue;

    /* Only the part under a standing roof counts. This follows a dome, a
       partly melted vault, or a hole the player has just made in a hut. */
    var safety = s.burning ? 1 : 2;
    for (var x = Math.max(0, left); x <= right && x < g.gw; x++) {
      var covered = s.kind === "baths" && s.done;
      for (var y = Math.max(0, top); y <= bottom && y < g.gh; y++) {
        var j = y * g.gw + x, v = g.m[j];
        if (!covered) {
          if (y > lastRoof) break;  /* furniture cannot replace a missing roof */
          var structural = (g.bmark && g.bmark[j]) || s.dug || s.whole || s.kind === "tunnel";
          if (dwelling && !s.dug) structural = structural && (v === MAT.WOOD || v === MAT.PLANK || v === MAT.BRICK || v === MAT.LADDER);
          covered = !!structural && !!SOLID[v] && (!P_PASS[v] || v === MAT.LADDER);
          continue;
        }
        if ((!dwelling || y >= s.iy0) && (AIRY[v] || P_PASS[v] || P_LEAF[v] || WET[v])) {
          g.indoor[j] = Math.max(g.indoor[j], safety);
          if (heat && AIRY[v] && g.T[j] < ROOM_TEMP) g.T[j] = ROOM_TEMP;
        }
      }
    }
  }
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

function seasonSeek(g: Game, p: Peasant) {
  var here = navHere(g, p);
  if (!here) { p.shelterRetry = g.tick + 30; return; }
  /* One search for any reachable room, nearest by travel cost. An owner,
     a bed and a door of their own are all optional. */
  var path = navFind(g, here.x, here.y, (x, y) => seasonRestSpot(g, x, y), null, null);
  if (!path) { p.shelterRetry = g.tick + 240; return; }
  var end = path.length ? path[path.length - 1] : here;
  p.task = { kind: "shelter", x: end.x, y: end.y };
  p.idle = 0;
}

function seasonShelter(g: Game, p: Peasant, k: Task) {
  if (p.cold <= 0 || !isWinter(g)) return iDone(p, true);
  if (seasonRestSpot(g, Math.floor(p.x), Math.floor(p.y))) { k.resting = true; return true; }
  k.resting = false;
  if (!seasonRestSpot(g, k.x, k.y)) return iDone(p, true);
  var left = pathGo(g, p, "shelter" + k.x + "," + k.y, k.x, k.y, (x, y) => x === k.x && y === k.y);
  if (pStuck(p, k, left >= 0 ? left : Math.abs(k.x - p.x) + Math.abs(k.y - p.y))) {
    p.shelterRetry = g.tick + 120;
    return iDone(p, true);
  }
  return false;
}
