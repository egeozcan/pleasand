/* Summer and winter, in simulation ticks. The weather exchanges heat with
   open air. Buildings heat their rooms in either season. */
"use strict";

interface Game { seasonStart?: number; seasonTicks?: number; indoor?: Uint8Array; }
interface Peasant { shelterRetry?: number; }

var SEASON_TICKS = 5 * 60 * 60, WINTER_AIR = -6, ROOM_TEMP = 21;
var SHELTER_COLD = 80;
/* From fully warm, 3200 ticks of work before seeking shelter. Once chilled,
   another 4100 ticks to find a way inside before ordinary winter cold kills. */
var WINTER_LOSS = 0.025, WINTER_CHILLED_LOSS = 0.2;

function isWinter(g: Game) { return Math.floor((g.tick - g.seasonStart) / SEASON_TICKS) % 2 === 1; }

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
  seasonRooms(g);
}

/* Once the first cold front arrives, exchange heat with a few columns of
   open air each tick. Leaves admit the breeze, roofs and ground stop it. */
function seasonBreeze(g: Game, target: number) {
  for (var x = g.tick % 32; x < g.gw; x += 32) {
    for (var j = x; j < g.m.length; j += g.gw) {
      var m = g.m[j];
      if (m === MAT.EMPTY) g.T[j] += clamp(target - g.T[j], -2, 2);
      else if (!AIRY[m] && !P_LEAF[m]) break;
    }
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
