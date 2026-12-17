/* The village's record over time, for the trends in the village menus (village.ts).
   Losses are counted per season as they happen. Head counts are sampled eight
   times a season. Both are plain data in g, so a save keeps them. Recording
   rolls no dice and changes nothing in the valley. */
"use strict";

interface AnnalSeason { n: number; d: Record<string, number>; dd?: number; }
interface Annals {
  /* g.seasonStart when the record began: a new valley starts a new record */
  origin: number;
  /* the first season on record. A save from before the record has earlier seasons it never saw */
  from: number;
  s: AnnalSeason[];
  /* [seasons since the valley began, ...one value per ANNAL_GAUGES key] */
  p: number[][];
}
interface Game { annals?: Annals; }

var ANNAL_SEASONS = 40, ANNAL_SAMPLES = 8;

var ANNAL_GAUGES: [string, (g: Game) => number][] = [
  ["pop", g => annalFolk(g).length],
  ["homed", g => annalFolk(g).filter(p => sHasHome(g, p)).length],
  ["hungry", g => annalFolk(g).filter(p => p.hunger > P_HUNGRY).length],
  ["cold", g => annalFolk(g).filter(p => p.cold > 60).length],
  ["adults", g => g.ducks.filter(d => !d.dead && !d.baby).length],
  ["babies", g => g.ducks.filter(d => !d.dead && !!d.baby).length],
  ["houses", g => g.sites.filter(s => s.kind === "house" && s.done && !s.hut).length],
  ["lived", g => g.sites.filter(s => s.kind === "house" && s.done && !!bOwner(g, s)).length],
  ["ideas", g => iKnown(g, true)],
  ["wonders", g => wCount(g)],
  ["unhoused", g => annalFolk(g).filter(p => !sHasHome(g, p)).length]
];
function annalFolk(g: Game) { return g.peasants.filter(p => !p.dead && p.state !== "space"); }
function annalGauge(key: string) { return ANNAL_GAUGES.findIndex(e => e[0] === key); }

/* the season the valley is in: 0 is its first summer, 1 its first winter */
function annalSeason(g: Game) { return Math.max(0, Math.floor((g.tick - g.seasonStart) / SEASON_TICKS)); }
function annalWinter(n: number) { return n % 2 === 1; }
function annalSeasonName(n: number, short = false) {
  var year = Math.floor(n / 2) + 1;
  if (short) return (annalWinter(n) ? "W" : "S") + year;
  return (annalWinter(n) ? "winter" : "summer") + " of year " + year;
}

function annalsGet(g: Game) {
  var a = g.annals;
  if (!a || a.origin !== g.seasonStart || !Array.isArray(a.s) || !Array.isArray(a.p)) {
    var n = annalSeason(g);
    a = g.annals = { origin: g.seasonStart, from: n, s: [], p: [] };
    annalsSample(g, a);
  }
  return a;
}
function annalsNow(g: Game, a: Annals) {
  var n = annalSeason(g), last = a.s[a.s.length - 1];
  if (last && last.n === n) return last;
  var rec: AnnalSeason = { n: n, d: {} };
  a.s.push(rec);
  if (a.s.length > ANNAL_SEASONS) a.s.splice(0, a.s.length - ANNAL_SEASONS);
  return rec;
}
function annalsSample(g: Game, a: Annals) {
  var at = Math.round((g.tick - g.seasonStart) / SEASON_TICKS * 1000) / 1000;
  var last = a.p[a.p.length - 1];
  if (last && last[0] === at) a.p.pop();
  a.p.push([at].concat(ANNAL_GAUGES.map(e => e[1](g))));
  var cap = ANNAL_SEASONS * ANNAL_SAMPLES;
  if (a.p.length > cap) a.p.splice(0, a.p.length - cap);
}

/* a villager ("p", with the cause) or a duck ("d") lost */
/* the record as it stands, for reading: the menus never start one */
function annalsRead(g: Game) {
  var a = g.annals;
  return a && a.origin === g.seasonStart && Array.isArray(a.s) && Array.isArray(a.p) ? a : null;
}
function annalsLoss(g: Game, who: "p" | "d", cause?: string) {
  var rec = annalsNow(g, annalsGet(g));
  if (who === "d") rec.dd = (rec.dd || 0) + 1;
  else rec.d[cause] = (rec.d[cause] || 0) + 1;
}
function annalsStep(g: Game) {
  var a = annalsGet(g), every = Math.max(1, Math.round(SEASON_TICKS / ANNAL_SAMPLES));
  if ((g.tick - g.seasonStart) % every === 0) { annalsNow(g, a); annalsSample(g, a); }
}

/* ---- reading the record ---- */
interface AnnalTrend { kind: "count" | "gauge"; id: string; }
interface AnnalBar { n: number; v: number; live: boolean; }
interface AnnalPoint { t: number; v: number; }

function annalCount(rec: AnnalSeason, id: string) {
  if (!rec) return 0;
  if (id === "ducks") return rec.dd || 0;
  if (id === "all") { var sum = 0; for (var k in rec.d) sum += rec.d[k]; return sum; }
  return rec.d[id] || 0;
}
/* every season since the record began, the one under way last */
function annalBars(g: Game, id: string): AnnalBar[] {
  var a = annalsRead(g), now = annalSeason(g), out: AnnalBar[] = [];
  if (!a) return out;
  var by = new Map(a.s.map(r => [r.n, r] as const));
  var first = Math.max(a.from, now - ANNAL_SEASONS + 1);
  for (var n = first; n <= now; n++) out.push({ n: n, v: annalCount(by.get(n), id), live: n === now });
  return out;
}
/* the samples, and the value now */
function annalPoints(g: Game, id: string): AnnalPoint[] {
  var a = annalsRead(g), i = annalGauge(id), out: AnnalPoint[] = [];
  if (!a || i < 0) return out;
  for (var pt of a.p) if (typeof pt[i + 1] === "number") out.push({ t: pt[0], v: pt[i + 1] });
  var t = (g.tick - g.seasonStart) / SEASON_TICKS;
  if (!out.length || out[out.length - 1].t < t) out.push({ t: t, v: ANNAL_GAUGES[i][1](g) });
  return out;
}
