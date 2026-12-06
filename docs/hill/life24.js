// v13 life on the hill, heap and turf rules, evaluated inside the harness after econ's own blocks
module.exports = String.raw`(function(){
var H = g.__H, HL = g.__HL;
H.roll = { sent: 0, started: 0, ledges: 0, ground: 0, stun: 0, maxN: 0 }; H.terr = { fields: 0, houses: 0 }; H.under = { naps: 0, who: {} };
H.turf = { greened: 0, spread: 0, salted: 0, crumb: 0, flowers: 0 }; H.haulFails = []; H.heapRefused = 0; H.dugNo = 0;
P_SAY.roll = ["WHEEE", "here i go", "weeee", "down the hill!"];
P_SAY.rolled = ["again", "again!", "the grass is in my ears", "the sky is going round", "best hill"];
P_SAY.underHill = ["it's dry in here at least", "the hill keeps the wind off", "goodnight, hill"];

/* ---------- the heap: a count only until the idea is had (P1-7) ---------- */
/* a heap spot must be walkable to and from the shaft head (navFind both ways): the miners and the haulers come and go */
g.__nav = function(x0, y0, x1, y1){ var ok = false; if (!navStand(g, x0, y0)) { for (var d = 1; d <= 3 && !navStand(g, x0, y0); d++) { if (navStand(g, x0, y0 - d)) { y0 -= d; break; } if (navStand(g, x0, y0 + d)) { y0 += d; break; } } }
  if (!navStand(g, x0, y0)) return false; navFind(g, x0, y0, function(x, y){ if (Math.abs(x - x1) <= 1 && Math.abs(y - y1) <= 3) { ok = true; return true; } return false; }, null, null, 300000); return ok; };
/* from where the miner who let the stone go stands, to the spot and back */
g.__heapBad = {};
/* a hauler is somebody who can walk to the heap: asked once per 3,000 ticks each */
g.__canHaul = function(p){ if (g.rubbleX == null) return false; if (p.__hr && p.__hr[0] > g.tick && p.__hr[2] === g.rubbleX) return p.__hr[1]; var st = navHere(g, p), ok = !!st && g.__nav(st.x, st.y, g.rubbleX, g.rubbleY); p.__hr = [g.tick + 3000, ok, g.rubbleX]; if (!ok) H.haulNo = (H.haulNo || 0) + 1; return ok; };
g.__heapReach = function(p, x, y){ if (!p) return true; if (g.__heapBad[x] > g.tick) return false; var st = navHere(g, p); if (!st) return true;
  var ok = g.__nav(st.x, st.y, x, y) && g.__nav(x, y, st.x, st.y); if (!ok) { H.heapUnreach = (H.heapUnreach || 0) + 1; g.__heapBad[x] = g.tick + 3000; } return ok; };
var heapAt0 = g.__heapAt;
g.__heapAt = function(hd, not, p){
  if (!g.know.hill || not == null) {   /* count only: where it would go, nothing laid, no site */
    var G0 = mGround(g, Math.round(hd.cx)), dn = mGround(g, Math.round(hd.cx) - 9) >= mGround(g, Math.round(hd.cx) + 9) ? -1 : 1;
    for (var d = 9; d <= 36; d++) for (var k2 = 0; k2 < 2; k2++) { var sg = k2 ? -dn : dn, x = Math.round(hd.cx) + sg * d, G = mSpoilAt(g, hd, x);
      var okc = G > 0, L = 3; for (var jj = -1; jj <= 3 && okc; jj++) if (!(mSpoilAt(g, hd, x + sg * jj) > 0)) okc = false;
      if (okc) while (L < g.__PILEL && mSpoilAt(g, hd, x + sg * (L + 1)) > 0) L++;
      if (okc && navStand(g, x, G - 1) && g.__heapReach(p, x, G - 1)) { g.__heapL = L; g.rubbleX = x; g.rubbleY = G - 1; g.__pileDir = sg; if (g.know.hill) { g.__pileClear(); var old = g.__heapSite != null && bSite(g, g.__heapSite); if (old) bRemove(g, g.sites.indexOf(old)); g.__heapSite = null; } return true; } }
    return false; }
  /* moving: refuse the old spot and L columns either side of it; take only a spot the hauler can walk to */
  if (not != null) { var L0 = g.__heapL || 3; for (var c = not - L0 - 1; c <= not + L0 + 1; c++) (g.__heapNo || (g.__heapNo = {}))[c] = g.tick + 30000; }
  if (p) { var tries = 0; while (tries++ < 8) { var r = heapAt0(hd, null); if (!r) return false;
      var hx = g.rubbleX, hy = g.rubbleY, ok = false, st0 = navHere(g, p);
      if (st0) navFind(g, st0.x, st0.y, function(x, y){ if (Math.abs(x - hx) <= 1 && Math.abs(y - hy) <= 3) { ok = true; return true; } return false; }, null, null, 200000);
      if (ok) return true; H.heapRefused++; g.__heapNo[hx] = g.tick + 30000; }
    return false; }
  return heapAt0(hd, not);
};
var sync0 = g.__pileSync;
g.__pileSync = function(){ if (!g.know.hill) return;
  if (g.__heapSite == null && g.rubbleX != null) { var x = g.rubbleX, sg = g.__pileDir || 1, L = g.__heapL || 3, G = g.rubbleY + 1;
    var hs = bNew(g, "rubble", null, [], [Math.min(x - sg, x + sg * L), G - (g.__PILELV + 2), Math.max(x - sg, x + sg * L), G], { done: true }); g.__heapSite = hs.id; }
  return sync0(); };
/* the heap stone to hand: what three haulers can fetch, not the whole heap (P1-6b) */
bStoneToHand = (function(o){ return function(g){ var n = o.apply(this, arguments); if (g.rubbleX != null && g.know.hill && !g.__noHeapCount && !g.__NOHEAP) n -= g.rubble - Math.min(g.rubble, 72); return n; }; })(bStoneToHand);

/* ---------- homes: a dugout only for somebody a storey cannot house (P1-3) ---------- */
/* a dugout only for somebody nothing else has housed in 15,000 ticks: houses and storeys get the first go */
g.__noStoreyT = -1; g.__noStoreyV = false;
/* can a storey be planned for anybody right now: sTry's own loop, without the wood or the planner (sPlan only looks) */
g.__noStorey = function(){ if (g.__noStoreyT === g.tick) return g.__noStoreyV; g.__noStoreyT = g.tick; var v = true;
  if (g.know.storey && sGoingUp(g) < S_UP) { for (var k = 0; k < g.sites.length && v; k++) { var s = g.sites[k]; if (s.kind !== "house" || s.hut || s.dug || sBelled(g, s) || !sBears(g, s)) continue;
      var st = sStack(g, s), T = st[st.length - 1]; if (st.length >= S_MAX || !T.done || T.repair || st.some(function(f){ return !f.done || f.repair; })) continue;
      var ds = st.length === 1 ? [1, -1] : [-st[1].d]; for (var j = 0; j < ds.length; j++) if (sPlan(g, s, T, ds[j], st.length + 1)) { v = false; break; } } }
  else if (g.know.storey) v = false;
  return g.__noStoreyV = v; };
g.__dugOk = function(p){ if (p.__hl0 == null) return false; return g.tick - p.__hl0 >= 15000 || g.__noStorey() || (p.__newT != null && g.tick - p.__newT < 20000); };
g.__dugPoll = function(){ if (!g.__whole || (g.__H.built || 0) < 2 || g.__ruin) return;
  var q = g.peasants.filter(function(q){ return !q.dead && !q.sleep && !bHome(g, q) && !bOwnsSite(g, q) && (!q.task || (I_IDLE[q.task.kind] && q.task.kind !== "build")) && g.__dugOk(q); })[0];
  if (q && g.__dugout(g, q)) H.dug.polled = (H.dug.polled || 0) + 1; };
g.__homeless = function(){ g.peasants.forEach(function(q){ if (q.dead) return; if (q.__seen == null) { q.__seen = g.tick; if (g.tick > 1200) q.__newT = g.tick; } if (bHome(g, q)) q.__hl0 = null; else if (q.__hl0 == null) q.__hl0 = g.tick; }); };
var dug0 = g.__dugout; g.__dugout = function(g, p){ if (!g.__whole || bHome(g, p) || bOwnsSite(g, p)) return false; if (!g.__dugOk(p)) { H.dugNo++; return false; } return dug0(g, p); };

/* ---------- the terrace: hlTread, the field's exemptions, hlCede/hlUncede ---------- */
g.__tread = function(x, y){ var P = g.__P; if (!P || !g.__whole || (g.__H.built || 0) < 2) return false; if (y !== HL.Z(P, 1)) return false;
  var a = Math.min(HL.X(P, 3), HL.X(P, 13)), b = Math.max(HL.X(P, 3), HL.X(P, 13)); return x >= a && x <= b; };
iFarmPlot = eval("(" + iFarmPlot.toString()
  .replace("if (G < 0 || bMarked(g, x, G)) return null;", "if (G < 0 || (bMarked(g, x, G) && !g.__tread(x, G))) return null;")
  .replace("if (c !== MAT.SAND && c !== MAT.ASH && c !== MAT.SOIL) return null;", "if (c !== MAT.SAND && c !== MAT.ASH && c !== MAT.SOIL && c !== 55) return null;")
  .replace("var s = g.sites[k];", "var s = g.sites[k]; if (s.whole && g.__tread(x0, gy[0]) && g.__tread(x1, gy[gy.length - 1])) continue;") + ")");
(function(){ var o = bNew; bNew = function(g, kind){ var s = o.apply(this, arguments); var W = g.__whole && bSite(g, g.__whole);
  if (s && W && (kind === "farm" || kind === "house") && !s.dug) { var own = {}; s.plan.forEach(function(e){ own[e.i] = 1; });
    var ced = W.plan.filter(function(e){ return own[e.i]; }); if (ced.length) { W.plan = W.plan.filter(function(e){ return !own[e.i]; }); s.ceded = ced; s.tread = true; if (kind === "farm") H.terr.fields++; else H.terr.houses++; H.log.push(["terrace " + kind, g.tick]); } }
  return s; }; })();
(function(){ var o = bRemove; bRemove = function(g, k){ var s = g.sites[k], W = g.__whole && bSite(g, g.__whole); if (s && s.tread) H.terr.removed = [g.tick, s.kind, s.unreached || 0, s.lost || 0, new Error().stack.split("\n").slice(2, 4).map(function(z){ return z.trim().split(" ")[1]; }).join("<")]; if (s && s.ceded && W && !s.dug) { W.plan = W.plan.concat(s.ceded); s.ceded = null; } return o.apply(this, arguments); }; })();

/* ---------- hlUnder: nowhere to sleep, the hall ---------- */
bTaskSleep = eval("(" + bTaskSleep.toString().replace("if (!h && g.know.deck) {", "if (!h && (g.know.deck || g.__hall())) {") + ")");
g.__hall = function(){ var W = g.__whole && bSite(g, g.__whole); return !!(W && (W.done || W.repair) && !g.__ruin); };
(function(){ var o = plUnder; plUnder = function(g, p, k){ if (g.know.deck && !k.hall) { var u = o(g, p, k); if (u !== undefined) return u; }
  if (!g.__hall() || k.hx === -1 || k.t > 1500) return undefined; var P = g.__P;
  if (k.hx == null) { var best = null, bd = 1e9; for (var c = 5; c <= 12; c++) { var x = HL.X(P, c), y = P.Y1 - 1; if (!navStand(g, x, y) || g.peasants.some(function(q){ return q !== p && !q.dead && q.sleep && Math.abs(q.x - x - 0.5) < 1; })) continue; var d = Math.abs(x + 0.5 - p.x); if (d < bd) { bd = d; best = x; } }
    if (best == null || bd > 160) { k.hx = -1; return undefined; } k.hx = best; k.hy = P.Y1 - 1; k.hall = 1; }
  ++k.t; var hx = k.hx, hy = k.hy;
  if (Math.abs(hx + 0.5 - p.x) < 0.8 && Math.abs(Math.floor(p.y) - hy) <= 1) { bNap(g, p); H.under.naps++; H.under.who[p.name] = 1; if (p.sayT <= 0 || Math.random() < 0.5) pSay(g, p, "underHill", true); return true; }
  var left = pathGo(g, p, "hall" + hx, hx, hy, function(x, y){ return x === hx && Math.abs(y - hy) <= 1; });
  if (left < 0) p.dir = hx + 0.5 < p.x ? -1 : 1;
  if (pStuck(p, k, left > 0 ? left : Math.abs(hx + 0.5 - p.x))) { k.hx = -1; return undefined; }
  return false; }; })();

/* v14: a terrace field nobody is on gets the nearest idle peasant who is fed and can do something there (bUseful),
   as the hill's own sites do: else build.ts gives up a field not come on in 5,000 ticks (h21-11: planner went to eat) */
g.__terrPoll = function(){ g.sites.forEach(function(s){ if (s.kind !== "farm" || !s.tread || s.done) return;
  if (g.peasants.some(function(q){ return !q.dead && q.task && q.task.site === s.id; })) return;
  var q = g.peasants.filter(function(q){ return !q.dead && !q.sleep && q.hunger < P_HUNGRY && (!q.task || (I_IDLE[q.task.kind] && q.task.kind !== "build")); }).sort(function(a, b){ return Math.abs(a.x - s.cx) - Math.abs(b.x - s.cx); });
  for (var i = 0; i < q.length && i < 4; i++) if (bUseful(g, q[i], s)) { bJoin(g, q[i], s); H.terr.sent = (H.terr.sent || 0) + 1; return; } }); };

/* v15: every TURF plan entry carries a: 6 (bPlace writes aux = e.a); greening leaves aux; a spread sod is aux − 1 */
(function(){ var up0 = HL.up; HL.up = function(P, s){ var E = up0.apply(this, arguments); E.forEach(function(e){ if (e.v === 55) e.a = 6; }); return E; }; })();
/* v15: a rise's level columns may hold loose stuff (B_DIG, in nobody's site box): the rise's own entries dig it out */
HL.riseOk = eval("(" + HL.riseOk.toString().replace("var m2 = g.m[y*g.gw + HL.X(P, 3 + u)]; if (m2 !== MAT.EMPTY)", "var m2 = g.m[y*g.gw + HL.X(P, 3 + u)]; if (m2 !== MAT.EMPTY && B_DIG[m2] && !g.__inBox(HL.X(P, 3 + u), y)) { H.riseDig = (H.riseDig || 0) + 1; continue; } if (m2 !== MAT.EMPTY)") + ")");
if (HL.riseOk.toString().indexOf("riseDig") < 0) throw new Error("patch missed: riseDig");
/* v15: counters: the hill's navFind calls and their time; mSpoil's false returns */
H.nav = [0, 0]; (function(){ var o = g.__nav; g.__nav = function(){ var t0 = Date.now(); var r = o.apply(this, arguments); H.nav[0]++; H.nav[1] += Date.now() - t0; return r; }; })();
H.spoil = [0, 0]; (function(){ var o = mSpoil; mSpoil = function(g, s, j){ var r = o.apply(this, arguments); H.spoil[0]++; if (!r) H.spoil[1]++; return r; }; })();
/* ---------- v15: the granary (the hall's first column), the reap, and eating from it ---------- */
H.gran = { reaped: 0, trips: 0, eaten: 0, fed: 0, max: 0 }; g.__gran = 0; g.__GRAN_MAX = 30;
g.__granXY = function(){ var P = g.__P; return P && g.__hall() ? [HL.X(P, 4), P.Y1 - 1] : null; };
g.__reapPoll = function(){ var F = g.sites.filter(function(s){ return s.kind === "farm" && s.tread && s.done; })[0], GX = g.__granXY(); if (!F || !GX || g.__gran >= g.__GRAN_MAX || g.__starve()) return;
  if (g.peasants.some(function(q){ return !q.dead && q.task && q.task.kind === "hlreap"; })) return;
  var ripe = []; for (var y = F.y0; y <= F.y1; y++) for (var x = F.x0; x <= F.x1; x++) if (g.m[y * g.gw + x] === MAT.WHEAT) ripe.push([x, y]); if (ripe.length < 4) return;
  var q = g.peasants.filter(function(q){ return !q.dead && !q.sleep && !q.task && q.hunger < P_HUNGRY / 2; }).sort(function(a, b){ return Math.abs(a.x - F.cx) - Math.abs(b.x - F.cx); })[0]; if (!q) return;
  q.task = { kind: "hlreap", site: F.id, x: ripe[0][0], y: ripe[0][1], t: 0, act: 0, n: 0, back: 0 }; H.gran.trips++; };
g.__reapTask = function(g, p, k){ var GX = g.__granXY(); if (!GX || ++k.t > 6000) return iDone(p, false);
  if (!k.back) { if (Math.abs(p.x - k.x - 0.5) > 1.5 || Math.abs(Math.floor(p.y) - k.y) > 2) { if (iWalk(g, p, k, "reap" + k.site, k.x, k.y, function(x, y){ return Math.abs(x - k.x) <= 1 && Math.abs(y - k.y) <= 2; })) return iDone(p, false); return false; }
    if (++k.act % 30) return true; var j = k.y * g.gw + k.x; if (g.m[j] === MAT.WHEAT) { heatVacate(g, j); k.n++; H.gran.reaped++; }
    var F = bSite(g, k.site), nx = null; if (F && k.n < 4) for (var y = F.y0; y <= F.y1 && !nx; y++) for (var x = F.x0; x <= F.x1; x++) if (g.m[y * g.gw + x] === MAT.WHEAT) { nx = [x, y]; break; }
    if (nx) { k.x = nx[0]; k.y = nx[1]; } else { k.back = 1; k.act = 0; } return true; }
  if (Math.abs(p.x - GX[0] - 0.5) > 1.5 || Math.abs(Math.floor(p.y) - GX[1]) > 2) { if (iWalk(g, p, k, "gran", GX[0], GX[1], function(x, y){ return Math.abs(x - GX[0]) <= 1 && Math.abs(y - GX[1]) <= 2; })) return iDone(p, false); return false; }
  g.__gran = Math.min(g.__GRAN_MAX, g.__gran + k.n); H.gran.max = Math.max(H.gran.max, g.__gran); if (p.sayT <= 0) pSay(g, p, "granary", true); return iDone(p, true); };
g.__grainTask = function(g, p, k){ var GX = g.__granXY(); if (!GX || g.__gran <= 0 || ++k.t > 4000) return iDone(p, false);
  if (Math.abs(p.x - GX[0] - 0.5) > 1.5 || Math.abs(Math.floor(p.y) - GX[1]) > 2) { if (iWalk(g, p, k, "gran", GX[0], GX[1], function(x, y){ return Math.abs(x - GX[0]) <= 1 && Math.abs(y - GX[1]) <= 2; })) return iDone(p, false); return false; }
  p.pose = (k.act >> 3) & 1 ? "eatB" : null; if (++k.act % 30) return true;
  g.__gran--; H.gran.eaten++; p.hunger = Math.max(0, p.hunger - 900 - lSeason(g, p)); k.n++; if (p.hunger > 300 && k.n < 3 && g.__gran > 0) return true; return iDone(p, true); };
mTask = (function(o){ return function(g, p, k){ if (k.kind === "hlreap") return g.__reapTask(g, p, k); if (k.kind === "hlgrain") return g.__grainTask(g, p, k); return o.apply(this, arguments); }; })(mTask);
pFoodTask = (function(o){ return function(g, p){ var r = o.apply(this, arguments); var far = r && p.task && p.task.kind === "eat" && Math.abs(p.task.x - p.x) > 80; if ((r && !far) || !(p.hunger > P_HUNGRY) || !(g.__gran > 0)) return r; var GX = g.__granXY(); if (!GX || Math.abs(p.x - GX[0]) > (far ? 80 : 220)) return r; if (far) H.gran.nearer = (H.gran.nearer || 0) + 1;
  if (p.__gr && p.__gr[0] > g.tick) { if (!p.__gr[1]) return r; } else { var st = navHere(g, p), ok = !!st && g.__nav(st.x, st.y, GX[0], GX[1]); p.__gr = [g.tick + 3000, ok]; if (!ok) return r; }
  p.eatCD = 0; p.task = { kind: "hlgrain", t: 0, act: 0, n: 0 }; H.gran.fed++; return true; }; })(pFoodTask);
P_SAY.granary = ["in it goes", "for the winter", "the hill's larder"];
/* v15: rooms in use, sampled every 600 ticks: dugouts lived in, their windows lit (somebody in), the granary, the hall */
H.occ = { dug: [0, 0, 0], house: [0, 0] }; H.rooms = []; g.__roomPoll = function(){ var __wd = g.sites.filter(function(s){ return s.dug; }).map(function(s){ var w = (s.win || [])[0], pe = s.plan.filter(function(e){ return e.i === w; })[0], W = g.__whole && bSite(g, g.__whole); return [s.id, s.done ? 1 : 0, s.repair ? 1 : 0, w, g.m[w], g.aux[w], pe ? [pe.v, pe.a] : null, W && W.plan.some(function(e){ return e.i === w; }) ? 1 : 0, (s.ceded || []).some(function(e){ return e.i === w; }) ? 1 : 0, g.sites.filter(function(q){ return q !== s && q.plan && q.plan.some(function(e){ return e.i === w; }); }).map(function(q){ return q.kind + q.id; }).join(",")]; }); if (__wd.length) { H.winDbg = __wd; H.winDbgT = g.tick; } if (g.__whole) { g.sites.forEach(function(s){ if (s.kind !== "house" || !(s.done || s.repair)) return; if (!g.peasants.some(function(q){ return !q.dead && q.home === s.id; })) return; var o = bOccupied(g, s) ? 1 : 0; if (s.dug) { H.occ.dug[0]++; H.occ.dug[1] += o; if (o && s.win && s.win.length && g.m[s.win[0]] === MAT.PLANK && g.aux[s.win[0]] === 1) H.occ.dug[2]++; } else { H.occ.house[0]++; H.occ.house[1] += o; } }); } if (!g.__whole || g.tick % 6000) return; var D = g.sites.filter(function(s){ return s.dug && (s.done || s.repair); });
  var lived = D.filter(function(s){ return g.peasants.some(function(q){ return !q.dead && q.home === s.id; }); }).length, lit = D.filter(function(s){ return s.win && s.win.length && g.m[s.win[0]] === MAT.PLANK && bOccupied(g, s); }).length;
  H.rooms.push([g.tick, lived, lit, g.__gran, H.under.naps]); };
/* v15: the hill sows its own terrace: once the crown is up and the village farms, every 6,000 ticks if there is no
   field on it, the nearest peasant who can reach the plot (iFarmReach) plans one through iFarmPlot, as a village does */
g.__terrPlan = function(){ if (!g.__hillUp() || !g.know.farm || g.tick % 6000 || g.__starve()) return; if (g.sites.some(function(s){ return s.kind === "farm" && s.tread; })) return;
  var P = g.__P, x0 = Math.min(HL.X(P, 3), HL.X(P, 13)), r = iFarmPlot(g, x0, HL.Z(P, 1) - 1); if (!r) { H.terr.noPlot = (H.terr.noPlot || 0) + 1; return; }
  var C = g.peasants.filter(function(q){ return !q.dead && !q.sleep && q.hunger < P_HUNGRY && (!q.task || I_IDLE[q.task.kind]); }).sort(function(a, b){ return Math.abs(a.x - x0) - Math.abs(b.x - x0); }), p = null, plan = [], k;
  for (k = 0; k < C.length && k < 4 && !p; k++) if (iFarmReach(g, C[k], r)) p = C[k]; if (!p) { H.terr.noReach = (H.terr.noReach || 0) + 1; return; }
  for (k = 0; k < r.dig.length; k++) plan.push(bE(g, r.dig[k][0], r.dig[k][1], MAT.EMPTY, 0));
  for (k = 0; k < I_FARM_W; k++) plan.push(bE(g, x0 + k, r.gy[k], MAT.SOIL, 1));
  for (k = 0; k < I_FARM_W; k += 2) plan.push(bE(g, x0 + k, r.gy[k] - 1, MAT.CROP, 2));
  var s = bNew(g, "farm", p, plan, [x0, r.lo - 6, x0 + I_FARM_W - 1, r.hi], { free: true, G: r.lo }); bJoin(g, p, s); H.terr.own = (H.terr.own || 0) + 1; H.log.push(["terrace field by the hill", g.tick]); };
/* ---------- the view and the roll ---------- */
g.__goHill = function(p, roll){ var W = bSite(g, g.__whole), P = g.__P; W.T = HL.Z(P, Math.min(HL.top(P), g.__H.built));
  g.__trap(p);
  p.task = { kind: roll ? "hillroll" : "hilllook", site: W.id, t: 0, act: 0, spot: HL.X(P, 18 + (g.peasants.indexOf(p) & 1)), roll: roll ? 1 : 0 };
  (g.__rollers || (g.__rollers = [])).push([p, p.task]); if (roll) H.roll.sent++; else H.look.sent++; };
(function(){ var s = pWalk.toString(), n1 = s.split("p.dir = -p.dir; p.task = null;").length - 1, n2 = s.split("} else p.task = null;").length - 1; H.trapPatch = [n1, n2];
  if (process.env.WADE) { var w0 = 'p.task.kind === "digout")'; H.trapPatch.push(s.split(w0).length - 1); s = s.replace(w0, 'p.task.kind === "digout" || p.task.kind === "hillroll" || p.task.kind === "hilllook")'); }
  pWalk = eval("(" + s.replace("p.dir = -p.dir; p.task = null;", "p.dir = -p.dir; p.__nb = 'hot'; p.task = null;").replace("} else p.task = null;", "} else { p.__nb = 'scared' + (scared ? 'S' : '') + (struggling ? 'T' : '') + (wading ? 'W' : ''); p.task = null; }") + ")"); })();
/* v15: a p.task setter trap on everybody sent up the hill: who replaces a live hillroll/hilllook, by caller */
H.trap = {};
g.__trap = function(p){ if (p.__trapped || process.env.NOTRAP) return; p.__trapped = 1; var t0 = p.task;
  Object.defineProperty(p, "task", { configurable: true, enumerable: true, get: function(){ return this.__tk; }, set: function(v){ var o = this.__tk;
    if (o && (o.kind === "hillroll" || o.kind === "hilllook") && !o.__end && v !== o) { var st = new Error().stack.split("\n").slice(2, 5).map(function(z){ return (z.trim().split(" ")[1] || "?"); }).join("<"); var key = (v ? v.kind : "null") + "@" + st + "|" + (new Error().stack.split("\n")[2] || "").trim().slice(-30) + "|" + (this.panic > 0 ? "panic" : "") + (this.fire ? "fire" : "") + (this.swimming ? "swim" : "") + (this.climb ? "climb" : "") + "|" + (this.__nb || ""); this.__nb = ""; H.trap[key] = (H.trap[key] || 0) + 1;
      if (g.__GUARD && v && g.__GUARD(this, o, v, st)) { H.trapKept = (H.trapKept || 0) + 1; return; } }
    this.__tk = v; } }); p.__tk = t0; };
H.roll.end = {};
g.__rollEnd = function(k, why){ if (k.__end) return; k.__end = why; var E = k.roll ? H.roll.end : (H.look.end || (H.look.end = {})); E[why] = (E[why] || 0) + 1; };
/* "go and roll down the hill": up the ladders to the summit, a short look, and off the back. not a leisure kind
   (I_IDLE), so nothing else drafts them on the way up */
g.__rollTask = function(g, p, k){ var s = bSite(g, k.site), P = g.__P;
  if (!s || g.__ruin || !P) { g.__rollEnd(k, "gone"); return iDone(p, false); }
  if (p.hunger > P_HUNGRY * 2) { g.__rollEnd(k, "hungry"); return iDone(p, false); }
  if (++k.t > 6000) { g.__rollEnd(k, "time"); return iDone(p, false); }
  var sx = k.spot, sy = HL.Z(P, Math.min(HL.top(P), g.__H.built)) - 1;
  if (Math.abs(p.x - sx - 0.5) > 1 || Math.floor(p.y) !== sy) { if (iWalk(g, p, k, "roll" + s.id, sx, sy, function(x, y){ return Math.abs(x - sx) <= 1 && y === sy; })) { g.__rollEnd(k, "walk"); iDone(p, false); } return false; }
  p.idle = 0; p.pose = "stand"; if (++k.act === 20) pSay(g, p, "lookout", true);
  if (!k.roll && k.act > 360) { g.__rollEnd(k, "looked"); H.look.up++; p.bored = 0; iDone(p, true); if (Math.random() < 0.5 && !(p.tired > B_SLEEPY * 0.8)) { H.roll.fromLook = (H.roll.fromLook || 0) + 1; g.__rollGo(p, 0); } return false; }
  if (k.roll && k.act > 60) { g.__rollEnd(k, "rolled"); p.bored = 0; iDone(p, true); g.__rollGo(p, 0); return false; }
  return true; };
mTask = (function(o){ return function(g, p, k){ if (k.kind === "hillroll" || k.kind === "hilllook") return g.__rollTask(g, p, k); return o.apply(this, arguments); }; })(mTask);
g.__hillUp = function(){ var W = g.__LIFE && g.__whole && bSite(g, g.__whole), P = g.__P; return !!(W && W.done && !g.__stage && !g.__ruin && (g.__H.built || 0) >= P.n + 1); };
mGoLookout = (function(o0){ return function(g, p){ var W = bSite(g, g.__whole), P = g.__P;
  if (g.__hillUp() && !mCrew(g, "hilllook", W.id) && !(p.hunger > P_HUNGRY)) { var T = mSites(g, "tower", true), dw = Math.abs(W.cx - p.x), sT = HL.Z(P, Math.min(HL.top(P), g.__H.built));
    /* the hill wins unless a free tower is nearer and stands at least as high */
    if (!T.some(function(t){ return Math.abs(t.cx - p.x) < dw && !mCrew(g, "lookout", t.id) && t.T <= sT; })) { g.__goHill(p, Math.random() < 0.5); return true; } }
  var r = o0.apply(this, arguments); if (r) H.look.tower++; return r; }; })(mGoLookout);
mTaskLookout = (function(o0){ return function(g, p, k){ var W = g.__whole; if (k.site === W && p.hunger > P_HUNGRY) { p.task = null; H.look.down = (H.look.down || 0) + 1; return; }
  var r = o0.apply(this, arguments);
  if (k.site === W && k.roll && p.task !== k && k.act < 361) H.roll.lost = (H.roll.lost || 0) + 1;
  if (k.site === W && k.act === 361) { H.look.up++; if (k.roll && !p.task && !(p.tired > B_SLEEPY * 0.8)) g.__rollGo(p, 0); }
  return r; }; })(mTaskLookout);
g.__rollGo = function(p, n){ var P = g.__P; p.__roll = { n: n }; p.slip = 30; p.ivx = P.b * 0.9; p.idle = 0; p.pose = null; if (!n) { H.roll.started++; pSay(g, p, "roll", true); } };
g.__rollStop = function(p){ var P = g.__P, R = p.__roll, x = Math.floor(p.x), u = (x - HL.X(P, 0)) * P.b; if (p.stun > 0) H.roll.stun++;
  if (u >= 0 && u <= P.W + 3 && Math.floor(p.y) < P.Y1 - 2 && R.n < 8 && !g.peasants.some(function(q){ return q !== p && !q.dead && Math.abs(q.x - p.x - P.b * 3) < 4 && q.y > p.y && q.y < p.y + 14; })) { H.roll.ledges++; g.__rollGo(p, R.n + 1); return; }
  H.roll.ground++; H.roll.maxN = Math.max(H.roll.maxN, R.n + 1); p.__roll = null; pSay(g, p, "rolled", true); };
pSlide = eval("(" + pSlide.toString().replace('if (p.sayT <= 0 || Math.random() < 0.5) pSay(g, p, "slipped", true);', 'if (p.__roll) { g.__rollStop(p); return; } if (p.sayT <= 0 || Math.random() < 0.5) pSay(g, p, "slipped", true);') + ")");
/* the bored go and roll down it: a leisure task, every 600 ticks, one at a time */
g.__rollPoll = function(){ if (!g.__hillUp() || g.__wShort()) return; var W = bSite(g, g.__whole); if (H.roll.upT == null) H.roll.upT = g.tick;
  (g.__rollers || []).forEach(function(r){ if (r[0].task !== r[1] && !r[1].__end) g.__rollEnd(r[1], "taken:" + (r[0].dead ? "dead" : r[0].task ? r[0].task.kind : r[0].sleep ? "sleep" : "none")); });
  g.__rollers = (g.__rollers || []).filter(function(r){ return !r[1].__end; });
  if (g.peasants.filter(function(q){ return !q.dead && (q.__roll || (q.task && q.task.kind === "hillroll")); }).length >= 2) return;
  if (g.tick < (g.__rollNext || 0)) return;
  /* v14: anyone idle and fed nearby, who can walk to the summit from where they stand (asked once per 3,000 ticks each) */
  var P = g.__P, sx = HL.X(P, 18), sy = HL.Z(P, Math.min(HL.top(P), g.__H.built)) - 1;
  var C = g.peasants.filter(function(q){ return !q.dead && !q.sleep && !q.task && q.hunger < P_HUNGRY && !(q.tired > B_SLEEPY * 0.6) && Math.abs(q.x - W.cx) < 400 && !(q.__rollNo > g.tick); });
  for (var i = 0; i < C.length; i++) { var q = C[i], st = navHere(g, q);
    if (st && g.__nav(st.x, st.y, sx, sy)) { g.__goHill(q, mCrew(g, "hilllook", W.id) > 0 || !(Math.random() < 0.34)); g.__rollNext = g.tick + 600; return; }
    q.__rollNo = g.tick + 3000; H.roll.noWalk = (H.roll.noWalk || 0) + 1; } };
/* v14: a roller on the way up is not drafted (bJoin, pPickTask); counted */
(function(){ var o = bJoin; bJoin = function(g, p, s){ if (p.task && (p.task.kind === "hillroll" || p.task.kind === "hilllook") && !p.task.__end) { H.roll.kept = (H.roll.kept || 0) + 1; return; } return o.apply(this, arguments); }; })();

/* ---------- turf: raw sods, the slow pass (salt, greening, spread), and flowers ---------- */
(function(){ var o = bPlace; bPlace = function(g, s, e, p){ var r = o.apply(this, arguments); if (e.v === 55 && g.m[e.i] === 55) g.sh[e.i] |= 4; return r; }; })();
g.__WET = function(i){ var gw = g.gw, m = g.m; return m[i - gw] === MAT.WATER || m[i - 1] === MAT.WATER || m[i + 1] === MAT.WATER || m[i + gw] === MAT.WATER; };
g.__inBox = function(x, y){ for (var k = 0; k < g.sites.length; k++) { var s = g.sites[k]; if (s.hill) continue; if (x >= s.x0 && x <= s.x1 && y >= s.y0 && y <= s.y1) return true; } return false; };
(function(){ var ps = partStep; partStep = function(g){ ps(g); if (!g.__whole) return;
  var gw = g.gw, m = g.m, sh = g.sh, y, x, i, j, o, k, d;
  for (y = 1 + (g.tick & 31); y < g.gh - 1; y += 32) for (x = 1; x < gw - 1; x++) { i = y * gw + x; if (m[i] !== 55) continue;
    d = g.__die(i, g.tick ^ 0x5bd1);
    if (m[i - 1] === MAT.SALT || m[i + 1] === MAT.SALT || m[i - gw] === MAT.SALT || m[i + gw] === MAT.SALT || m[i - 1] === MAT.SALTWATER || m[i + 1] === MAT.SALTWATER || m[i - gw] === MAT.SALTWATER || m[i + gw] === MAT.SALTWATER) { if (d < 64) { heatBecome(g, i, MAT.SAND); H.turf.salted++; } continue; }
    if (sh[i] & 4) { var wt = g.__WET(i) || m[i - 2 * gw] === MAT.WATER || (m[i - 1] === 55 && g.__WET(i - 1)) || (m[i + 1] === 55 && g.__WET(i + 1)) || (m[i - gw] === 55 && g.__WET(i - gw)) || (m[i + gw] === 55 && g.__WET(i + gw)); if (d < (wt ? 64 : 4)) { sh[i] &= ~4; H.turf.greened++; if (wt) H.turf.greenWet = (H.turf.greenWet || 0) + 1; } continue; }
    /* green: spread to sand by it with air over it, where the sod or the sand is wet (P2-2: WET = water 4-adjacent), in no
       site box but the hill's own; and a flower on it now and then, if nothing grows within 3 */
    if (g.aux[i] >= 1 && d < 16) { o = [i - 1, i + 1, i - gw, i + gw]; for (k = 0; k < 4; k++) { j = o[k]; if (m[j] === MAT.SAND && m[j - gw] === MAT.EMPTY && !g.bmark[j] && (g.__WET(i) || g.__WET(j)) && !g.__inBox(j % gw, (j / gw) | 0)) { heatBecome(g, j, 55); sh[j] |= 4; g.aux[j] = g.aux[i] - 1; H.turf.spread++; break; } } }
    if (m[i - gw] === MAT.EMPTY && d === 7) { var near = 0; for (var dx = -3; dx <= 3 && !near; dx++) for (var dy = -3; dy <= 0; dy++) if (LEAFY[m[i + dy * gw + dx]]) { near = 1; break; }
      if (!near && !g.bmark[i - gw]) { heatSpawn(g, i, i - gw, MAT.FLOWER); H.turf.flowers++; } } }
}; })();
/* a seed on turf sprouts, as on sand */
sandPowder = eval("(" + sandPowder.toString().replace("(t === MAT.SAND || t === MAT.ASH || t === MAT.PLANT || t === MAT.SOIL)", "(t === MAT.SAND || t === MAT.ASH || t === MAT.PLANT || t === MAT.SOIL || t === 55)") + ")");
[[iFarmPlot, "__tread"], [bTaskSleep, "__hall"], [pSlide, "__roll"], [sandPowder, "t === 55"]].forEach(function(a){ if (a[0].toString().indexOf(a[1]) < 0) throw new Error("patch missed: " + a[1]); });

/* flowers on the hill are picked before a rise is checked, so they never stand in its way */
(function(){ var o = HL.riseOk; HL.riseOk = function(P){ var r0 = o.apply(this, arguments); if (r0 || !/^full/.test(HL.why || "")) return r0; var n = 0, x0 = Math.min(HL.X(P, 0), HL.X(P, P.W + 3)), x1 = Math.max(HL.X(P, 0), HL.X(P, P.W + 3)), y, x, i;
  for (y = Math.max(1, HL.Z(P, HL.top(P)) - 8); y < P.Y1; y++) for (x = x0; x <= x1; x++) { i = y * g.gw + x; if ((g.m[i] === MAT.FLOWER || g.m[i] === MAT.PLANT || g.m[i] === MAT.SEED)) { if (g.m[i + g.gw] !== 55) H.turf.pickedGround = (H.turf.pickedGround || 0) + 1; heatVanish(g, i); n++; } }
  H.turf.picked = (H.turf.picked || 0) + n; return n ? o.apply(this, arguments) : false; }; })();
/* ---------- hlRuined: bInspect's own rule (more than 60% of what is not air broken) removes the hill's site; then its
   dugouts go with it, their people are homeless, and the hill is gone ---------- */
g.__ruinCheck = function(){};
(function(){ var o = bRemove; bRemove = function(g, k){ var s = g.sites[k], whole = s && s.whole && !g.__ruin; var r = o.apply(this, arguments);
  if (whole) { g.__ruin = true; H.gone = g.tick; H.log.push(["ruin", g.tick]);
    var D = g.sites.filter(function(t){ return t.dug; }); H.ruinDug = D.length;
    D.forEach(function(t){ g.peasants.forEach(function(q){ if (q.home === t.id) q.home = 0; }); var j = g.sites.indexOf(t); if (j >= 0) bRemove(g, j); });
    g.__whole = null; feed(g, "the hill is a ruin", "#c8d0dc"); }
  return r; }; })();
/* v16: great works: every one removed, by whom, and how it stood; hill and heap use of the builders on them */
H.wlog = []; (function(){ var o = bRemove; bRemove = function(g, k){ var s = g.sites[k]; if (s && s.wonder) { var on = g.peasants.filter(function(q){ return !q.dead && q.task && q.task.site === s.id; }).length;
  H.wlog.push([g.tick, s.kind, s.id, s.done ? 1 : 0, s.lost || 0, s.nothing || 0, g.tick - s.last, Math.round(100 * (bShare ? bShare(g, s) : 0)), JSON.stringify(s.stock || {}), on, new Error().stack.split("\n").slice(2, 6).map(function(z){ return (z.trim().split(" ")[1] || "?"); }).join("<")]); }
  return o.apply(this, arguments); }; })();
H.wwork = {}; g.__wPoll = function(){ if (g.tick % 600) return; g.sites.forEach(function(s){ if (!s.wonder || s.done) return; var r = H.wwork[s.id] || (H.wwork[s.id] = [s.kind, g.tick, 0, 0, 0, 0]); r[2]++; r[3] += g.peasants.filter(function(q){ return !q.dead && q.task && q.task.site === s.id; }).length;
  r[4] += g.peasants.filter(function(q){ var t = q.task && q.task.site != null && bSite(g, q.task.site); return !q.dead && t && t.hill; }).length; r[5] += g.peasants.filter(function(q){ return !q.dead && q.task && (q.task.kind === "rubble" || q.task.kind === "__rubble"); }).length; var sk = bShort(g, s) || "-"; r[6] = r[6] || {}; r[6][sk] = (r[6][sk] || 0) + 1; }); };
/* v16: a great work short of hands comes first: while an open one has what it needs (bShort empty) but fewer than 2 on it, no new hill work (stages, hauls for the hill, scrapes, rolls); mending goes on */
g.__wShort = function(){ if (!process.env.WFIRST) return false; if (g.__wsT === g.tick) return g.__wsV; g.__wsT = g.tick; return g.__wsV = g.sites.some(function(s){ return s.wonder && !s.done && !bShort(g, s) && g.peasants.filter(function(q){ return !q.dead && q.task && q.task.site === s.id; }).length < 2; }); };
H.wsT = 0; var step0 = g.__step; g.__step = function(){ g.__homeless(); if (g.__ruin) return "ruin"; g.__ruinCheck(); if (g.__ruin) return "ruin"; g.__rollPoll(); g.__dugPoll(); g.__terrPoll(); g.__reapPoll(); g.__roomPoll(); g.__terrPlan(); g.__wPoll(); if (g.tick % 600 === 0 && g.__wShort()) H.wsT += 600; return step0(); };
})()`;
