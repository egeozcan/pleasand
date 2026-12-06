// node rise15.js: one worked rise. seed 11's window (from h24-11.txt), rise 1 planned by HL.stage on the valley at
// tick 0, every entry grouped by part and phase; and the peak check: can a level stand over the summit, inside the footprint
const { open } = require("/Users/egecan/Code/pleasand/harness");
const P = JSON.parse(require("fs").readFileSync("h24-11.txt", "utf8")).P;
const h = open({ seed: 11, gw: 1088 });
h.step(600); h.eval(require("./geom12.js"));
console.log(h.eval(`(function(){ var HL = g.__HL, P = ${JSON.stringify(P)}; P.gy = []; for (var c0 = 0; c0 < P.W; c0++) P.gy.push(mGround(g, P.x0 + c0)); P.rise = 1; var s = HL.top(P), E = HL.stage(P, s), G = {};
  E.forEach(function(e){ var u = (e.i % g.gw - HL.X(P, 0)) * P.b, r = P.Y1 - ((e.i / g.gw) | 0); var k = e.part + "|" + e.v + "|" + e.ph; var q = G[k] || (G[k] = { part: e.part, v: e.v, ph: e.ph, n: 0, u0: 1e9, u1: -1e9, r0: 1e9, r1: -1e9 }); q.n++; q.u0 = Math.min(q.u0, u); q.u1 = Math.max(q.u1, u); q.r0 = Math.min(q.r0, r); q.r1 = Math.max(q.r1, r); });
  var rows = Object.keys(G).map(function(k){ return G[k]; }).sort(function(a, b){ return a.ph - b.ph || a.u0 - b.u0; });
  var MN = {}; Object.keys(MAT).forEach(function(k){ MN[MAT[k]] = k; }); MN[55] = "TURF";
  rows.forEach(function(q){ q.v = MN[q.v]; });
  var crown = HL.crownW(P), peak = []; for (var w = crown - 3; w >= 1; w -= 3) peak.push(w);
  return JSON.stringify({ R: P.R, n: P.n, stage: s, entries: E.length, rows: rows, tiers: [1,2,3].map(function(j){ return [j, HL.tier(P, j)]; }), ext: [0,1,2,3].map(function(j){ return [j, HL.ext(1, j)]; }), crownW: crown, MINW: HL.MINW, peakWidths: peak, cap: HL.CAP, Y1: P.Y1, topAfterR: P.Y1 - HL.Z(P, P.n + 1 + P.R), capLevels: Math.floor((P.Y1 - HL.CAP) / 12) }); })()`));
