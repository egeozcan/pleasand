// game-scope code (string) for the hill plan v4: geometry, fit, plan, flood, checks. evaluated via h.eval.
module.exports = String.raw`
(function(){
MAT.TURF=55; SOLID[55]=1; STILL[55]=1; HEAT_C[55]=1.2; HEAT_K[55]=0.08; HEAT_HI[55]=1e9;
heatTables(); SAND_PAL[55]=SAND_PAL[MAT.SAND]; SAND_LIT[55]=SAND_LIT[MAT.SAND];
P_BODYM[55]=1; P_FOOTM[55]=1; NAV_FOOTM[55]=1;
var HL = g.__HL = {};
HL.KW = +(g.__KW || 20); HL.SET = +(g.__SET || 14);
HL.W = function(n){ return n===1 ? 3 + HL.KW + 3 : 3 + 20*n + 8; };
B_DIG[55] = 1;   /* v8/v9: TURF is diggable (an EMPTY entry over it is dug; a STONE entry over it digs it first) */
HL.MAXRISE = +(g.__MAXRISE || 8);
/* v11: how far back level j reaches (u) after K rises: the ground step (j 0) to u 19 and the crown's levels to u 18 at
   first; each rise pushes every level 3 columns further back, so each level stands 3 out from the one over it */
HL.ext = function(K, j){ if (K < 1 || j > K) return j === 0 ? 19 : 18; return 21 + 3*(K - j); };
HL.Gx = function(P, c){ return c >= 0 && c < P.W ? HL.G(P, c) : mGround(g, HL.X(P, c)); };
HL.bound = function(){ return Math.min(HL.MAXRISE, 3 + Math.floor(((g.rubble || 0) + (g.__H && g.__H.capped || 0)) / 400)); };
HL.mouthK = function(P){ return 3 + HL.ext(P.rise || 0, 0) + 1; };
HL.IN = +(g.__IN || 3); HL.BIN = +(g.__BIN == null ? 1 : g.__BIN); HL.MINW = 4; HL.BAND = 0; HL.CAP = 50; HL.LATE = 1000;
HL.X = function(P, c){ return P.b > 0 ? P.x0 + c : P.x0 + P.W - 1 - c; };
HL.G = function(P, c){ return P.gy[P.b > 0 ? c : P.W - 1 - c]; };
HL.Z = function(P, s){ return P.Y1 - 12*s; };
HL.SW = function(P){ return P.n === 1 ? HL.KW : 20; };
HL.crownW = function(P){ return HL.SW(P) - HL.SET - HL.BIN; };
HL.back = function(P){ return 3 + 20*(P.n-1) + HL.SW(P) - 1; };
HL.mouth = function(P){ return HL.back(P) + (P.n === 2 ? 2 : 1); };
/* v6: no back ladder, no stile, no ramp. a gate (rows Y1-10..Y1-1) runs through the ground-standing strips at the
   front floor's level, out under the cliff (a stone lintel over its mouth). the band sits over the gate's ceiling */
HL.fit = function(n, R){ R = R || 0; return function(g, x0, gy, hi, lo){
  var W = HL.W(n) + (R ? 2 + 3*R : 0), b = (x0 + W/2 < rMid(g)) ? -1 : 1, c, s, u;
  function G(c){ return gy[b>0 ? c : W-1-c]; }
  var Y1 = 1e9;
  for (c = 0; c < 13; c++) Y1 = Math.min(Y1, G(c));
  for (c = 0; c < 3; c++) if (G(c) > Y1 + 3) return HL.why = "ladder", null;
  var Zn = Y1 - 12*n;
  if (Zn < HL.CAP) return HL.why = "cap", null;
  var SW = n === 1 ? HL.KW : 20, back = 3 + 20*(n-1) + SW - 1, mo = back + (n === 2 ? 2 : 1);
  for (c = 3; c < mo; c++) if (G(c) < Y1) return HL.why = "gate", null;   /* nothing above the gate's floor */
  if (G(mo) < Y1 || G(mo) > Y1 + 3) return HL.why = "mouth", null;   /* out of the back: a step of 3 at most */
  /* v11: room behind for R rises: the ground step can be pushed back 3 columns a rise (HL.ext), over ground no higher than
     the gate's floor and no more than 8 under it; then a mouth, and a foot */
  var eR = 3 + HL.ext(R, 0);
  for (c = mo; c <= eR; c++) if (G(c) < Y1 || G(c) > Y1 + 8) return HL.why = "room", null;
  if (R && (G(eR + 1) < Y1 || G(eR + 1) > Y1 + 3)) return HL.why = "mouth", null;
  for (c = Math.max(mo, eR + 1); c < W; c++) if (G(c) < Y1 - 3) return HL.why = "foot", null;
  for (c = 0; c < W; c++) { var xx = b > 0 ? x0 + c : x0 + W - 1 - c; for (var yy = Zn - 20; yy < G(c); yy++) { var cc = g.m[yy*g.gw + xx]; if (WOODY[cc]) return HL.why = "tree", null; } }
  if (g.__noWin) for (var nk in g.__noWin) if (g.__noWin[nk] > g.tick && Math.abs(+nk - x0) < W) return HL.why = "unwalked", null;
  var fill = 0; for (u = 0; u < SW; u++) fill += Math.max(0, G(3+u) - (Y1 - 12));
  var hx = g.rubbleX == null ? 0 : Math.abs(x0 + W/2 - g.rubbleX) * (g.__HEAPW == null ? 0.5 : g.__HEAPW);
  return { score: -fill - hx, b: b, Y1: Y1, n: n, R: R };
}; };
HL.RMAX = +(g.__RMAX == null ? 5 : g.__RMAX);
HL.find = function(n){
  /* v11: the widest window first: room behind for RMAX rises, then fewer, down to none */
  for (var R = HL.RMAX; R >= 0; R--) {
    var W = HL.W(n) + (R ? 2 + 3*R : 0);
    var r = wPlot(g, { w: W, sky: 12*n + 20, rough: 20, edge: true, pad: 2, fit: HL.fit(n, R) });
    if (r) return { x0: r.x0, W: W, gy: r.gy.slice(), b: r.r.b, Y1: r.r.Y1, n: n, R: R, clear: r.clear.length, cl: r.clear };
  }
  return null;
};
HL.tier = function(P, s){
  var SW = HL.SW(P);
  if (s <= P.n) return { front: 3 + 20*(s-1), w: SW };
  /* v7: one crown, on the back of the last ground stage, set back SET columns: a terrace in front of it */
  if (s >= P.n + 1 && s <= P.n + 1 + Math.min(P.rise || 0, HL.MAXRISE)) return { front: 3 + 20*(P.n-1) + HL.SET, w: HL.crownW(P), rise: s > P.n + 1 };
  return { front: 0, w: 0 };
};
HL.top = function(P){ var s = P.n; while (HL.tier(P, s+1).w >= HL.MINW && HL.Z(P, s+1) >= HL.CAP) s++; return s; };
/* v8 hlRiseOk: the sky cap, and nothing but air over the rise's own columns (its ladder's and its own), from 3 over its top to the summit */
HL.riseOk = function(P){
  var K = (P.rise || 0) + 1, s = P.n + 1 + K, t = { front: 3 + 20*(P.n-1) + HL.SET, w: HL.crownW(P) }, Zs = HL.Z(P, s), Zp = HL.Z(P, s-1), c, y, u, j;
  if (K > HL.bound()) return HL.why = "bound", false;
  if (K > (P.R || 0)) return HL.why = "room", false;
  if (Zs < HL.CAP) return HL.why = "cap", false;
  for (c = t.front - 3; c < t.front + t.w; c++) for (y = Zs - 3; y < Zp; y++) { var m = g.m[y*g.gw + HL.X(P, c)]; if (m !== MAT.EMPTY) return HL.why = (WOODY[m] ? "woody" : "full") + "@" + (c - t.front) + "," + (P.Y1 - y), false; }
  /* every level's new 3 columns: air */
  for (j = 1; j <= K; j++) for (u = (j === K ? 19 : HL.ext(K-1, j) + 1); u <= HL.ext(K, j); u++) for (y = HL.Z(P, j+1); y < HL.Z(P, j); y++) { var m2 = g.m[y*g.gw + HL.X(P, 3 + u)]; if (m2 !== MAT.EMPTY) return HL.why = "level" + j + "@" + u + "," + (P.Y1 - y), false; }
  /* the ground step's new columns, the new mouth and a 3-column foot: room on the ground, as hlFit asks of the window */
  var e0 = HL.ext(K, 0), mine = function(x, G){ return g.sites.some(function(q){ return !q.hill && x >= q.x0 - 1 && x <= q.x1 + 1 && G >= q.y0 - 4 && G <= q.y1 + 4; }); };
  for (u = HL.ext(K-1, 0) + 1; u <= e0 + 3; u++) { c = 3 + u; var x = HL.X(P, c), G = HL.Gx(P, c);
    if (mine(x, G)) return HL.why = "site@" + u, false;
    for (y = HL.Z(P, s) - 3; y < G; y++) if (WOODY[g.m[y*g.gw + x]]) return HL.why = "woody@" + u, false;
    if (u <= e0) { if (G < P.Y1) return HL.why = "gate@" + u, false; if (G > P.Y1 + 8) return HL.why = "deep@" + u, false;
      for (y = HL.Z(P, 1); y < P.Y1; y++) if (g.m[y*g.gw + x] !== MAT.EMPTY) { HL.whyAt = [x, y, g.m[y*g.gw + x], P.Y1 - y, g.sites.filter(function(q){ return x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1; }).map(function(q){ return q.kind + (q.hill ? "h" : ""); }).join(",")]; return HL.why = "full0@" + u, false; } }
    else if (u === e0 + 1) { if (G < P.Y1 || G > P.Y1 + 3) return HL.why = "mouth", false; }
    else if (G < P.Y1 - 3) return HL.why = "foot", false; }
  return true;
};
HL.gate = function(P, y){ return y >= P.Y1 - 10 && y <= P.Y1 - 1; };
HL.up = function(P, s){
  var E = [], t = HL.tier(P, s), Zs = HL.Z(P, s), Zp = HL.Z(P, s-1), u, y, c, k, room = t.w >= 5;
  function add(c, y, v, part, a, fixed){ var x = HL.X(P, c); E.push({ i: y*g.gw + x, v: v, a: a||0, sh: -1, ph: fixed, part: part, x: x, y: y }); }
  for (u = 0; u < t.w; u++) { c = t.front + u;
    for (y = Zs; y < Zp; y++) {
      if (y === Zs) { if (u === t.w - 1) add(c, y, MAT.STONE, "cap"); else add(c, y, MAT.TURF, "tread"); }
      else if (u === t.w - 1) add(c, y, MAT.TURF, "cliff");
      else if (room && u === 0) { if (y >= Zs + 2) add(c, y, MAT.EMPTY, "door", 0, 0); else add(c, y, MAT.STONE, "lintel"); }
      else if (room && u <= Math.min(9, t.w - 2)) { if (y === Zs + 1) add(c, y, MAT.STONE, "ceiling"); else add(c, y, MAT.EMPTY, "room", 0, 0); }
      else add(c, y, MAT.STONE, "core");
    }
  }
  var xs = [], lc = t.front - 3;
  for (k = 0; k < 3; k++) xs.push(HL.X(P, lc + k));
  var xmin = Math.min.apply(null, xs);
  /* v11: a rise pushes every level under it 3 columns further back (HL.ext): stone, a turf ledge on top (2 sods and a
     stone cap), a turf face down its outer column on a stone sill. what the new columns cover goes to stone: the old
     ledge's sods, the old face, the storey's cliff. the ground step's gate runs on out under it to a new back door.
     whatever is already as wanted is dropped by HL.phase. built level by level from the bottom, each row from the
     bottom, leaning over from the ledge above (rd 13) */
  if (t.rise) {
    var K = s - (P.n + 1), lv, uu;
    for (lv = 0; lv <= K; lv++) {
      var E1 = HL.ext(K, lv), u0 = lv === 0 ? 19 : 18;
      for (uu = u0; uu <= E1; uu++) { var cc = 3 + uu, yT = HL.Z(P, lv + 1), yB = lv === 0 ? HL.Gx(P, cc) - 1 : HL.Z(P, lv) - 1, bot = lv === 0 ? P.Y1 + 8 : yB;
        for (y = yT; y <= yB; y++) {
          var v3, p3, a3 = 0;
          if (lv === 0) {
            if (y === yT) { v3 = uu === E1 ? MAT.STONE : uu >= E1 - 2 ? MAT.TURF : MAT.STONE; p3 = uu === E1 ? "lcap" : uu >= E1 - 2 ? "ledge" : "bed"; }
            else if (y <= P.Y1 - 10) { v3 = MAT.STONE; p3 = "gateroof"; }
            else if (y <= P.Y1 - 1) { if (uu === E1) { v3 = MAT.DOOR; p3 = "gatedoor"; a3 = Math.min(9, y - (P.Y1 - 9) + 1); } else { v3 = MAT.EMPTY; p3 = "gate"; } }
            else { v3 = MAT.STONE; p3 = "core"; }
          } else {
            if (uu === 18) { if (y === yT) continue; v3 = MAT.STONE; p3 = "backfill"; }
            else if (y === yT) { v3 = uu === E1 ? MAT.STONE : uu >= E1 - 2 ? MAT.TURF : MAT.STONE; p3 = uu === E1 ? "lcap" : uu >= E1 - 2 ? "ledge" : "bed"; }
            else if (uu === E1) { v3 = y === yB ? MAT.STONE : MAT.TURF; p3 = y === yB ? "lsill" : "lface"; }
            else { v3 = MAT.STONE; p3 = "band"; }
          }
          var ph3 = v3 === MAT.EMPTY ? ((lv === 0 && p3 === "gate" && uu === HL.ext(K - 1, 0) && !g.__OLDDOOR0) ? 1.6 : 0) : 0.5 + 1.2 * lv + 0.05 * Math.min(20, Math.max(0, bot - y));   /* v12: the old back door is cleared after the new one is in */
          add(cc, y, v3, p3, a3, ph3); var last = E[E.length - 1]; last.rd = 13; last.lv = lv; if (lv >= 1 && v3 !== MAT.EMPTY && !g.__NORX) last.rx = 7; if (lv === 0 && p3 === "ledge") last.ru = 2; if (v3 === MAT.EMPTY) last.clear = true;
        }
      }
    }
  }
  /* v8: a rise's ladder goes up a row at a time with its walls (mines.ts's tower), so whoever builds it climbs what they built */
  for (k = 0; k < 3; k++) for (y = Zs; y < Zp; y++) add(lc + k, y, MAT.LADDER, "ladder", HL.X(P, lc + k) - xmin, "L");
  return HL.phase(E);
};
HL.phase = function(E){
  var lo = -1; E.forEach(function(e){ if (e.ph == null || e.ph === "L") lo = Math.max(lo, e.y); });
  E.forEach(function(e){ if (e.ph === "L") e.ph = 10 + 2*(lo + 1 - e.y); else if (e.ph == null) e.ph = 10 + 2*(lo + 1 - e.y); });
  E = E.filter(function(e){ return e.v === MAT.EMPTY ? g.m[e.i] !== MAT.EMPTY : g.m[e.i] !== e.v; });
  E.sort(function(a, b){ return a.ph - b.ph; });
  return E;
};
HL.stage = function(P, s){
  if (s > P.n) return HL.up(P, s);
  var E = [], c, u, y, Zs = HL.Z(P, s), Zp = HL.Z(P, s-1), base = -1, k, SW = HL.SW(P), Y1 = P.Y1;
  for (u = 0; u < SW; u++) base = Math.max(base, HL.G(P, 3+20*(s-1)+u));
  function add(c, y, v, ph, part, a){ var x = HL.X(P, c), i = y*g.gw + x; E.push({ i: i, v: v, a: a||0, sh: -1, ph: ph, part: part, x: x, y: y }); }
  var UW = SW + (P.n === 2 && s === 2 ? 1 : 0);
  for (u = 0; u < UW; u++) {
    c = 3 + 20*(s-1) + u; var G = HL.G(P, c);
    for (y = (u === SW ? Zp : Zs); y < G; y++) {
      var r = base - y, v, part, ph = 10 + 2*r, a = 0, isRoom = (u >= 1 && u <= 9 && y >= Zs + 2 && y <= Zp - 1);
      if (y >= Y1 - 9 && y <= Y1 - 1 && !(s === 1 && isRoom)) {
        if ((s === 1 && u === 0) || u === UW - 1) { v = MAT.DOOR; part = "gatedoor"; a = Math.min(9, y - (Y1 - 9) + 1); if (s !== 1) ph = HL.LATE + 10 + 2*r; }
        else { v = MAT.EMPTY; part = "gate"; ph = 0; }
      }
      else if (isRoom) { v = MAT.EMPTY; part = "room"; ph = 0; }
      else if (u === SW) { v = MAT.STONE; part = y === Zp ? "cap" : "gateroof"; }
      else if (y === Zs) { var pad = s === P.n && HL.top(P) > P.n && u >= HL.SET && u < SW - 1; v = (u === SW - 1 || pad) ? MAT.STONE : MAT.TURF; part = u === SW - 1 ? "cap" : pad ? "pad" : "tread"; }
      else if (u === SW - 1 && y <= Y1 - 12 && (UW === SW || y < Zp)) { v = MAT.TURF; part = "cliff"; }
      else if (s >= 2 && u === 0 && y >= Zs + 2 && y <= Zp - 1) { v = MAT.EMPTY; part = "door"; ph = 0; }
      else if (u <= 9 && y === Zs + 1) { v = MAT.STONE; part = u === 0 ? "lintel" : "ceiling"; }
      else if (HL.BAND && s >= 2 && s === P.n && u >= 13 && u <= 18 && y > Zs && y <= Zp) { v = MAT.SAND; part = "band"; ph = 11 + 2*r; }
      else { v = MAT.STONE; part = y >= Y1 - 11 && y <= Y1 - 10 ? "gateroof" : "core"; }
      add(c, y, v, ph, part, a);
    }
  }
  var have = {}; E.forEach(function(e){ have[e.i] = 1; });
  if (s === 1 && P.cl) P.cl.forEach(function(q){ if (have[q[1]*g.gw + q[0]]) return; E.push({ i: q[1]*g.gw + q[0], v: MAT.EMPTY, a: 0, sh: -1, ph: q[1] < P.Y1 - 9 ? 10 + 2*(base - q[1]) : 0, part: "clear", x: q[0], y: q[1], clear: true }); });
  var lc0 = s === 1 ? 0 : 3 + 20*(s-2) + 17, xs = [];
  for (k = 0; k < 3; k++) xs.push(HL.X(P, lc0 + k));
  var xmin = Math.min.apply(null, xs);
  for (k = 0; k < 3; k++) {
    c = lc0 + k; var bot = s === 1 ? HL.G(P, c) - 1 : Zp - 1;
    for (y = Zs; y <= bot; y++) add(c, y, MAT.LADDER, 10 + 2*(base - y), "ladder", HL.X(P, c) - xmin);   /* v10: just after its row: the landing beside its top goes in before the top rung, so there is a floor to step off onto */   /* v9: with its row, paid by the planner's 3 logs: whoever builds the stage climbs it */
  }
  E.forEach(function(e){ if (e.part === "tread") e.ru = 2; });
  E = E.filter(function(e){ return e.v === MAT.EMPTY ? g.m[e.i] !== MAT.EMPTY : g.m[e.i] !== e.v; });
  E.sort(function(a, b){ return a.ph - b.ph; });
  return E;
};
/* every place a peasant could get to from (sx, sy): per column, a list of rows */
HL.flood = function(sx, sy){
  var cols = {}, n = 0;
  navFind(g, sx, sy, function(x, y){ (cols[x] || (cols[x] = [])).push(y); n++; return false; }, null, null, 400000);
  return { cols: cols, n: n, all: NAV_ALL };
};
HL.reached = function(F, x, y){ var a = F.cols[x]; return !!a && a.indexOf(y) >= 0; };
HL.canReach = function(F, e){
  var x = e.i % g.gw, y = (e.i / g.gw) | 0, rd = e.rd || B_REACH_DOWN, dx, k;
  for (dx = -4; dx <= 4; dx++) {
    var a = F.cols[x + dx]; if (!a) continue;
    for (k = 0; k < a.length; k++) {
      var sy = a[k];
      if (y < sy - (e.ru || B_REACH_UP) || y > sy + rd) continue;
      if (dx === 0 && y >= sy - 8 && y <= sy) continue;           /* in their own body */
      if (!navStand(g, x + dx, sy)) continue;                    /* filled since */
      return { x: x + dx, y: sy };
    }
  }
  return null;
};
HL.dump = function(cx, cy, F){
  var rows = [], ch = {}; ch[MAT.EMPTY]='.'; ch[MAT.STONE]='#'; ch[MAT.SAND]=':'; ch[MAT.TURF]='"'; ch[MAT.LADDER]='H';
  for (var y = cy - 16; y <= cy + 6; y++) { var r = ""; for (var x = cx - 14; x <= cx + 14; x++) { var c = g.m[y*g.gw+x]; var t = ch[c] || '?'; if (HL.reached(F, x, y)) t = 'o'; if (x === cx && y === cy) t = 'X'; r += t; } rows.push(r); }
  return rows;
};
HL.start = function(P){
  var fx = HL.X(P, -6), best = null, bd = 1e9;
  for (var k = 0; k < g.peasants.length; k++) { var q = g.peasants[k]; if (q.dead || (q.x >= P.x0 - 3 && q.x <= P.x0 + P.W + 2)) continue; var h = navHere(g, q); if (!h) continue; var d = Math.abs(q.x - fx); if (d < bd) { bd = d; best = h; } }
  return best;
};
/* lay a stage cell by cell in bNext's order, with the code's own tests; returns problems */
HL.build = function(P, s, st){
  var E = HL.stage(P, s), done = new Uint8Array(E.length), left = E.length, F = HL.flood(st.x, st.y), sinceFlood = 0, bad = [], floods = 1;
  var cnt = {};
  E.forEach(function(e){ var key = e.part + ":" + (e.v === MAT.EMPTY ? "dig" : e.v); cnt[key] = (cnt[key] || 0) + 1; });
  while (left > 0) {
    var ph = 1e9, k;
    for (k = 0; k < E.length; k++) if (!done[k]) ph = Math.min(ph, E[k].ph);
    var pick = -1, why = {};
    for (var pass = 0; pass < 2 && pick < 0; pass++) {
      if (pass === 1) { F = HL.flood(st.x, st.y); floods++; sinceFlood = 0; }
      for (k = 0; k < E.length; k++) {
        var e = E[k]; if (done[k] || e.ph !== ph) continue;
        if (!bFree(g, e)) { why.free = (why.free || 0) + 1; continue; }
        if (!bSupported(g, e)) { why.sup = (why.sup || 0) + 1; continue; }
        if (!HL.canReach(F, e)) { why.reach = (why.reach || 0) + 1; continue; }
        pick = k; break;
      }
    }
    if (pick < 0) {
      var stuck = E.filter(function(e, k){ return !done[k] && e.ph === ph; }).slice(0, 6).map(function(e){ return e.part + "@" + (e.x - HL.X(P, 0)) * P.b + "," + (P.Y1 - e.y); });
      var dump = null;
      if (!bad.some(function(q){ return q.ph != null; })) { var e0 = E.filter(function(e, k){ return !done[k] && e.ph === ph; })[0]; dump = HL.dump(e0.x, e0.y, F); }
      bad.push({ stage: s, ph: ph, why: why, cells: stuck, dump: dump });
      for (k = 0; k < E.length; k++) if (!done[k] && E[k].ph === ph) { done[k] = 1; left--; }   /* skip the phase, carry on */
      continue;
    }
    var e = E[pick];
    if ((e.v === MAT.SAND || e.v === MAT.TURF) && AIRY[g.m[e.i + g.gw]]) bad.push({ stage: s, overAir: e.part, at: [e.x, e.y] });
    g.m[e.i] = e.v; g.aux[e.i] = e.a; if (g.sh) g.sh[e.i] = 0;
    done[pick] = 1; left--;
    if (++sinceFlood >= 30) { F = HL.flood(st.x, st.y); floods++; sinceFlood = 0; }
  }
  return { stage: s, cells: E.length, cnt: cnt, bad: bad, floods: floods };
};
})();
`;
