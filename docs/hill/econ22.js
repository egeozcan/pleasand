// econ21: RCAP (heap counted to 150 once the hill stands), WINFIX (ceded cells kept out of stages and hlDone)
// node econ10.js SEED GW TMAX: v10's rules (one step, the heap for every stone site, pockets that stop the scrape) (SPARK=1: the idea by wSpark/iEureka; RISE=1: rises, bounded by MAXRISE). was econ7.js: v7, unforced. nothing is given: the rubble is counted from tick 0 as mMine lets it go, the
// hill is planned when the plan's trigger and hlFind say so (g.know.hill is the only thing set), stone is hauled from
// the heap, sand comes from pits, spoil and sweepings, wood is brought as for any site. then one burn and one hand bite,
// mended with W.stock = {}.  env NOHILL=1: the same valley with none of it (deaths, for comparison)
const { open } = require("/Users/egecan/Code/pleasand/harness");
const GEOM = require(process.env.GEOM || "./geom11.js");
const seed = +process.argv[2], gw = +process.argv[3] || 1088, TMAX = +process.argv[4] || 100000, BUILDMAX = +process.argv[5] || 60000;
const h = open({ seed, gw });
const HAUL = +(process.env.HAUL || 3), RISE = +(process.env.RISE || 0), SPARK = +(process.env.SPARK || 0), PILE = +(process.env.PILE == null ? 1 : process.env.PILE);
const E = (s) => h.eval(s);
const dead = () => E(`g.peasants.filter(function(q){ return q.dead; }).length`);
E(require(process.env.METRICS || "./metrics.js"));
if (process.env.WOODCHOP) E(`(function(){ var o = pPickTask; pPickTask = function(g, p){ if (p.hlWood) { var s = bSite(g, p.hlWood); if (!s || s.done) p.hlWood = 0; else if (bWood(p) >= 1 && p.hunger <= P_HUNGRY * 2) { p.hlWood = 0; bJoin(g, p, s); g.__H.woodIn = (g.__H.woodIn || 0) + 1; return; } } return o.apply(this, arguments); }; })();`);
E(`bTaskBuild = eval("(" + bTaskBuild.toString().replace("var e = bNext(g, s, p);", "var e = k.e = bNext(g, s, p);") + ")");`);
if (process.env.FED) E(`(function(){ var o = bTaskBuild; bTaskBuild = function(g, p, k){ var s = k && bSite(g, k.site); if (s && s.hill && p.hunger > P_HUNGRY * 1.5 && !p.climb) { p.task = null; g.__H.fedDrop = (g.__H.fedDrop || 0) + 1; return false; } return o.apply(this, arguments); }; })();`);
if (process.env.NOHILL) {
  const out = { seed, gw, nohill: true };
  for (let t = 600; t <= TMAX; t += 600) { h.step(600); E(`g.__mstep()`); if (process.env.PERTURB && t === +process.env.PERTURB) E(`irnd(256)`); }
  out.M = JSON.parse(E(`g.__mout()`)); console.log(JSON.stringify(out)); process.exit(0);
}
E(`g.__NOW6 = ${+(process.env.NOW6||0)}; g.__NOHEAP = ${+(process.env.NOHEAP||0)};`); E(`g.__MAXRISE = ${+(process.env.MAXRISE || 8)}`); E(GEOM); E(`g.__PILEMAX = ${+(process.env.PILEMAX || 150)}; g.__PILELV = ${+(process.env.PILELV || 12)}; g.__PILEL = ${+(process.env.PILEL || 25)}; g.__HASH = ${+(process.env.HASH == null ? 1 : process.env.HASH)}; g.__LATE = ${+(process.env.LATE || 0)}; g.__LIFE = ${+(process.env.LIFE == null ? 1 : process.env.LIFE)}; g.__sp0 = function(g, j, v){ g.m[j] = v; g.vy[j] = 0; g.aux[j] = 0; g.sh[j] = Math.imul(j, 0x9E3779B1) >>> 24; g.T[j] = HEAT_T0[v]; g.lat[j] = 0; heatAccept(g, j); };`); E(`g.__HAUL = ${HAUL}; g.__RISE = ${RISE}; g.__SPARK = ${SPARK}; g.__PILE = ${PILE};`);
E(String.raw`(function(){
var H = g.__H = { sand: 0, stone: 0, src: { pit: 0, spoil: 0, sweep: 0, foot: 0, regrow: 0 }, hauls: 0, hauled: 0, pits: 0, pitSand: 0, built: 0, stageT: 0, log: [], gaveUp: 0, restT: 0, use: { rubble: 0, Hstone: 0, pocket: 0 } };
g.rubble = 0; g.rubbleX = null;
/* v8: the heap is real STONE cells, min(56, g.rubble) of them, a heap 7 high beside the haulers' spot, away from the shaft;
   laid bottom up as stone comes, taken top down as it goes. a cell of it that is not stone any more (the hand, the nuke,
   paint) is a stone gone from g.rubble */
g.__pile = []; H.pileLost = 0;
g.__pileClear = function(){ g.__pile.forEach(function(i){ if (g.m[i] === MAT.STONE) heatVanish(g, i); }); g.__pile = []; };
g.__pileSync = function(){
  if (!g.__PILE || g.rubbleX == null) return;
  var keep = [], k; for (k = 0; k < g.__pile.length; k++) { if (g.m[g.__pile[k]] === MAT.STONE) keep.push(g.__pile[k]); else { H.pileLost++; g.rubble = Math.max(0, g.rubble - 1); } } g.__pile = keep;
  var want = Math.min(g.__PILEMAX, g.rubble), sg = g.__pileDir || 1;
  while (g.__pile.length > want) { var i = g.__pile.pop(); if (g.m[i] === MAT.STONE) heatVanish(g, i); }
  for (var lv = 0; lv < g.__PILELV && g.__pile.length < want; lv++) for (var j = 2 + lv; j <= (g.__heapL || 15) - lv && g.__pile.length < want; j++) {
    var x = g.rubbleX + sg * j, y, i;
    for (y = 1; y < g.gh - 1; y++) { i = y * g.gw + x; if (!AIRY[g.m[i]] || g.__pile.indexOf(i) >= 0) break; }
    i = (y - 1) * g.gw + x;   /* the top of what is there */
    if (lv === 0 ? false : g.__pile.indexOf(i + g.gw) < 0) continue;   /* a level on a level only */
    if (g.m[i] !== MAT.EMPTY || g.bmark[i]) continue;
    if (g.peasants.some(function(q){ return !q.dead && Math.abs(q.x - x - 0.5) < 1 && Math.abs(q.y - (y - 1)) < 9; })) continue;
    if (g.__HASH) { g.__sp0(g, i, MAT.STONE); } else sandPlace(g, i, MAT.STONE); g.__pile.push(i); }
};
g.__readyRoom = null; g.__roomT = 0;
/* v15 hlWalkCk(P, p): ladder 1's foot from p; the heap from the foot and back; 3 living peasants reach the heap, half reach
   the foot. a window failing it is refused 30,000 ticks */
/* v16: a stage is due and nobody carries 3 wood: the nearest fed idle peasant goes to chop (one at a time) */
g.__wWood = function(){ if (!process.env.WWOOD) return false; if (g.__wwT === g.tick) return g.__wwV; g.__wwT = g.tick; var v = g.sites.some(function(s){ return s.wonder && !s.done && bShort(g, s) === "wood"; }); if (v) H.wwT = (H.wwT || 0) + 1; return g.__wwV = v; };
g.__stageChop = function(cx){ if (g.__wWood()) { H.wwChop = (H.wwChop || 0) + 1; return; } if (g.peasants.some(function(z){ return !z.dead && z.__stChop && z.task && z.task.kind === "chop"; })) return;
  var qc = g.peasants.filter(function(z){ return !z.dead && !z.sleep && z.hunger < P_HUNGRY && (!z.task || (I_IDLE[z.task.kind] && z.task.kind !== 'build')); }).sort(function(a, b){ return Math.abs(a.x - cx) - Math.abs(b.x - cx); })[0]; if (!qc) return;
  var tw = pFind(g, qc, P_WOOD, 140, function(g2, x, y){ return pChoppable(g2, x, y); }, 60) || pFind(g, qc, P_WOOD, 400, function(g2, x, y){ return pChoppable(g2, x, y); }, 60); if (!tw) return;
  qc.task = { kind: "chop", x: tw.x, y: tw.y, t: 0, act: 0, n: 0, want: true }; qc.__stChop = 1; H.stageChop = (H.stageChop || 0) + 1; };
g.__walkCk = function(P, p){ var HL = g.__HL, hx = HL.X(P, -2), hy = mGround(g, hx) - 1, ok = false, st0 = p && navHere(g, p);
  if (st0) navFind(g, st0.x, st0.y, function(x, y){ if (Math.abs(x - hx) <= 3 && Math.abs(y - hy) <= 3) { ok = true; return true; } return false; }, null, null, 400000);
  if (!ok) { (g.__noWin || (g.__noWin = {}))[P.x0] = g.tick + 30000; H.unwalked = (H.unwalked || 0) + 1; return "unwalked"; }
  var rx9 = g.rubbleX, ry9 = g.rubbleY, okh = g.__nav(hx, hy, rx9, ry9) && g.__nav(rx9, ry9, hx, hy);
  if (okh) { var Q9 = g.peasants.filter(function(q){ return !q.dead; }), n9 = 0, m9 = 0; Q9.forEach(function(q){ var s9 = navHere(g, q); if (!s9) return; if (g.__nav(s9.x, s9.y, rx9, ry9)) n9++; if (g.__nav(s9.x, s9.y, hx, hy)) m9++; }); okh = n9 >= 3 && m9 * 2 >= Q9.length; H.walkCk = [g.tick, Q9.length, n9, m9]; }
  if (!okh) { (g.__noWin || (g.__noWin = {}))[P.x0] = g.tick + 30000; H.heapFar = (H.heapFar || 0) + 1; return "heapfar"; }
  return "ok"; };
g.__ready = function(){ if (g.__whole || g.rubbleX == null || !(g.know.dig && g.know.mine && g.rubble >= 24)) return false;
  if (g.tick >= g.__roomT) { g.__roomT = g.tick + 3000; var t0 = Date.now(); g.__readyRoom = !!g.__HL.find(1); (H.findMs || (H.findMs = [])).push(Date.now() - t0); }
  if (!g.__readyRoom) return false;
  /* v15: the idea only when a hill could be planned: the window and the walk check, cached 30,000 ticks (3,000 when it passes) */
  if (process.env.POSS && !(g.tick < g.__possT)) { var P0 = g.__HL.find(1), cx0 = P0 && g.__HL.X(P0, 6), p0 = P0 && g.peasants.filter(function(q){ return !q.dead; }).sort(function(a, b){ return Math.abs(a.x - cx0) - Math.abs(b.x - cx0); })[0];
    g.__possR = !P0 ? "noroom" : g.__walkCk(P0, p0); g.__possT = g.tick + (g.__possR === "ok" ? 3000 : 30000); if (g.__possR !== "ok") H.notPossible = (H.notPossible || 0) + 1; }
  return !process.env.POSS || g.__possR === "ok"; };
if (g.__SPARK) IDEAS.push({ id: "hill", fresh: true, name: "the hill", title: "THE HILL", sub: "all that stone, left in a heap at the mine head. pile it up, and live on it", hint: "landscaping, a mine, and a heap of rubble", ready: function(g){ return g.__ready(); } });
/* hlHeapAt: a spot beside the head, on the mine's floor, that somebody can stand on; not the one given (moved) */
g.__heapAt = function(hd, not){
  var G0 = mGround(g, Math.round(hd.cx)), dn = mGround(g, Math.round(hd.cx) - 9) >= mGround(g, Math.round(hd.cx) + 9) ? -1 : 1; g.__heapFrom = 9;
  if (not != null) { (g.__heapNo || (g.__heapNo = {}))[not] = g.tick + 30000; }
  for (var d = 9; d <= 36; d++) for (var k2 = 0; k2 < 2; k2++) { var sg = k2 ? -dn : dn; var x = Math.round(hd.cx) + sg * d; if (g.__heapNo && g.__heapNo[x] > g.tick) continue; var G = mSpoilAt(g, hd, x);
    /* v11: the haulers' spot and the 9 columns from x - 1 to x + 3 on the mine's floor and off every site; the mound
       runs out as far as the columns go on passing, to x + 15 at most (g.__heapL) */
    var okc = G > 0, L = 3; for (var jj = -1; jj <= 3 && okc; jj++) if (!(mSpoilAt(g, hd, x + sg * jj) > 0)) okc = false;
    if (okc) while (L < g.__PILEL && mSpoilAt(g, hd, x + sg * (L + 1)) > 0) L++;
    if (okc && navStand(g, x, G - 1)) { g.__heapL = L; g.rubbleX = x; g.rubbleY = G - 1; g.__pileDir = sg; g.__pileClear();
      var old = g.__heapSite != null && bSite(g, g.__heapSite); if (old) bRemove(g, g.sites.indexOf(old));
      var hs = bNew(g, "rubble", null, [], [Math.min(x - sg, x + sg * L), G - (g.__PILELV + 2), Math.max(x - sg, x + sg * L), G], { done: true }); g.__heapSite = hs.id; return true; } }
  H.heapNone = (H.heapNone || 0) + 1; return false; };   /* v9: no column, no heap: g.rubbleX stays null and the hill is not ready; asked again with the next stone */
/* rubble: mMine, a stone past a full pocket */
(function(){ var o = mMine; mMine = function(g, s, e, p){ var r = M_YIELD[g.m[e.i]];
  if (r === "stone" && (p.stone || 0) >= M_POCKET.stone && process.env.RCAP && g.know.hill && g.__whole && g.rubble >= 150) { H.capped = (H.capped || 0) + 1; g.__rubbleIn = (g.__rubbleIn || 0) + 1; } else if (r === "stone" && (p.stone || 0) >= M_POCKET.stone) { g.rubble++; g.__rubbleIn = (g.__rubbleIn || 0) + 1; if (g.__SPARK && !g.know.hill && g.__ready()) { if (!p.wspark) H.sparks = (H.sparks || 0) + 1; wSpark(g, p, "hill"); if (H.sparkT == null && p.wspark === "hill") H.sparkT = g.tick; }
    if (g.rubbleX == null) { var hd = s.kind === "tunnel" ? bSite(g, s.of) || s : s;
      g.__heapAt(hd, null, p); g.__head = hd.id; } }
  return o.apply(this, arguments); }; })();
B_TILL[55] = 1; B_DIG[55] = 1;   /* v8: an EMPTY entry over TURF is dug, as sand */
(function(){ var o = bRemove; bRemove = function(g, k){ var s = g.sites[k]; if (s && s.whole) { H.wholeRemoved = [g.tick, new Error().stack.split("\n").slice(2, 5).join(" | ")]; } return o.apply(this, arguments); }; })();
g.__hills = function(){ return g.sites.filter(function(s){ return s.hill; }); };
/* sand the hill is short of: what its stages and its repair want, less H.sand */
g.__short = function(){ if (!g.__whole) return 0; var n = 0; g.__hills().forEach(function(s){ if (s.pit) return; if (s.whole && s.done) return; n += Math.max(0, bNeed(g, s, "sand")); }); return n - H.sand; };
g.__stoneWant = function(){ var n = 0; g.__hills().forEach(function(s){ if (s.pit || (s.whole && s.done)) return; n += Math.max(0, bNeed(g, s, "stone")); }); return n - H.stone; };
/* bStoneSpare skips the hill's need */
bStoneSpare = eval("(" + bStoneSpare.toString().replace("if (!g.sites[k].done || g.sites[k].repair)", "if ((!g.sites[k].done || g.sites[k].repair) && !g.sites[k].hill)") + ")");
/* paying */
(function(){ var o = bNew; bNew = function(g, kind, p, plan, box, ex){ if (process.env.WINFIX && ex && ex.hill && ex.stage) { var CD = {}; g.sites.forEach(function(q){ (q.ceded || []).forEach(function(e){ CD[e.i] = 1; }); }); var n0 = plan.length; plan = plan.filter(function(e){ return !CD[e.i]; }); g.__H.cedPlan = (g.__H.cedPlan || 0) + n0 - plan.length; } return o.call(this, g, kind, p, plan, box, ex); }; })();
(function(){ var oc = bCanPay, op = bPay;
  function stoneOk(g, p){ if (!p) return false; if (p.rubble) return true; g.__noHeapCount = 1; var n = bStoneSpare(g); g.__noHeapCount = 0; return n >= 30; }   /* v11: pocket stone, not the heap */
  bCanPay = function(g, p, s, e){ if (!s.hill) return oc.apply(this, arguments); var pr = bPrice(e); if (!pr) return true; var st = s.stock || {};
    if (pr.r === "sand") return g.m[e.i] === MAT.SAND || (st.sand || 0) + H.sand >= pr.n - 1e-6;
    if (pr.r === "stone") return (st.stone || 0) + H.stone + (stoneOk(g, p) ? (p.stone || 0) : 0) >= pr.n - 1e-6;
    return oc.apply(this, arguments); };
  bPay = function(g, p, s, e){ if (!s.hill) return op.apply(this, arguments); var pr = bPrice(e); if (!pr) return true; var st = s.stock || (s.stock = {});
    if (pr.r === "sand") {
      if ((st.sand || 0) >= 1) { st.sand--; return true; } if (H.sand >= 1) { H.sand--; return true; } return false; }
    if (pr.r === "stone") { if ((st.stone || 0) >= 1) { st.stone--; H.use.rubble++; return true; } if (H.stone >= 1) { H.stone--; H.use.Hstone++; return true; }
      if (stoneOk(g, p) && (p.stone || 0) >= 1) { p.stone--; H.use.pocket++; return true; } return false; }
    return op.apply(this, arguments); };
  var od = bDeposit; bDeposit = function(g, p, s){ if (!s.hill) return od.apply(this, arguments); var keep = p.stone; if (!stoneOk(g, p)) p.stone = 0; od.apply(this, arguments); if (!stoneOk(g, p)) p.stone = (p.stone || 0) + (keep || 0); if (p.rubble && !(p.stone >= 1)) p.rubble = 0; };
  var ob = bBrings; bBrings = function(g, p, s){ if (!s.hill || stoneOk(g, p)) return ob.apply(this, arguments); var keep = p.stone; p.stone = 0; var r = ob.apply(this, arguments); p.stone = keep; return r; };
})();
/* digging: sand out of a pit, or off the hill (silt, a landslide at the foot), goes to H.sand */
(function(){ var o = bDig; bDig = function(g, s, e, p){ if (s.hill && (g.m[e.i] === MAT.SAND || g.m[e.i] === 55)) { heatVanish(g, e.i); s.last = g.tick; g.dug++; g.fx.thud++;
    if (s.pit && p && (p.sand || 0) >= L_POCKET.sand) { H.digRefused = (H.digRefused || 0) + 1; return; }   /* v10: a full pocket does not dig: they carry (bTask) */
    if (s.pit && p && (p.sand || 0) < L_POCKET.sand) { p.sand = (p.sand || 0) + 1; p.__scrape = 1; H.src.pocket = (H.src.pocket || 0) + 1; return; }
    if (!s.pit && e.v !== MAT.EMPTY && e.res === "sand") { var st = s.stock || (s.stock = {}); st.sand = (st.sand || 0) + 1; H.src.regrow++; return; }
    H.sand++; H.src[s.pit ? "pit" : "foot"]++; return; } return o.apply(this, arguments); }; })();
/* spoil, while the hill is short */
(function(){ var o = mSpoil; mSpoil = function(g, s, j){ if (g.m[j] === MAT.SAND && g.__short() > 0) { heatVanish(g, j); H.sand++; H.src.spoil++; return true; } H.spoilN = (H.spoilN || 0) + 1; var r = o.apply(this, arguments); if (!r) H.spoilNo = (H.spoilNo || 0) + 1; return r; }; })();
/* sweepings, while the hill is short */
g.__sweep = function(g, j){ if (g.__short() <= 0) return false; heatVanish(g, j); H.sand++; H.src.sweep++; return true; };
tSweep = eval("(" + tSweep.toString().replace("if (r && (p[r] || 0) < L_POCKET[r])", "if (c === MAT.SAND && g.__sweep(g, j)) { g.fx.thud++; return; }\n  if (r && (p[r] || 0) < L_POCKET[r])") + ")");
/* the hill site is never given up; its fire wait is only fire near its own cells; its foot weighs sand 1 */
(function(){ var o = bFail; g.__fail = {}; bFail = function(g, p, s, t, why){ if (s && s.hill) { g.__fail[why] = (g.__fail[why] || 0) + 1; if (why === "walk" && !g.__NOW6) t = Math.max(t, 6000);   /* v10: who cannot get there is not drafted to it again for 6,000 ticks */ if (!s.whole && s.stage && why === "walk" && !g.__NOBACK) { var es = p.task && p.task.e; if (es && (es.walkF = (es.walkF || 0) + 1) >= 6) { es.letBe = g.tick + B_STALE; es.off = g.tick + 6000; es.walkF = 0; H.cellLetBe = (H.cellLetBe || []); H.cellLetBe.push([g.tick, es.part, (es.i % g.gw - g.__HL.X(g.__P, 0)) * g.__P.b, g.__P.Y1 - ((es.i / g.gw) | 0)]); } }   /* v10: the backstop on a stage too: a cell 6 walks failed on is let be; the stage closes without it, and the hill mends it from the finished terrace */
  if (s.whole) { if (why === "walk") { var ew = p.task && p.task.e; if (ew && (ew.walkF = (ew.walkF || 0) + 1) >= 6) { ew.off = g.tick + 6000; ew.walkF = 0; H.writtenOff = (H.writtenOff || 0) + 1; } } p.failSite = s.id; p.failT = g.tick + t; p.task = null; p.taskCD = 120; return; } } return o.call(this, g, p, s, t, why); }; })();
buildStep = eval("(" + buildStep.toString().replace("&& !s.wonder &&", "&& !s.wonder && !s.hill &&") + ")");
g.__near = {};
bInspect = eval("(" + bInspect.toString()
  .replace("if (c === MAT.FIRE || c === MAT.EMBER) return;", "if ((c === MAT.FIRE || c === MAT.EMBER) && !(s.whole && !g.__near[y * g.gw + x])) return;")
  .replace("var lost = !bOk(g, e) && bFree(g, e);", "if (e.late && bOk(g, e)) e.late = false; if (e.late) continue; var lost = !bOk(g, e) && bFree(g, e);")
  .replace("wt = g.m[e.i] === MAT.WOOD || LIQUID[g.m[e.i]] || e.clear ? 5 : 1;", "wt = e.foot ? (g.m[e.i] === MAT.SAND ? 1 : 0) : (g.m[e.i] === MAT.WOOD || LIQUID[g.m[e.i]] || e.clear ? 5 : 1);") + ")");
g.__nearOf = function(W){ var N = {}; W.plan.forEach(function(e){ for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) N[e.i + dy * g.gw + dx] = 1; }); g.__near = N; };
/* bFinish: the plan's hlDone */
(function(){ var o = bFinish; bFinish = function(g, s, p){ if (!s.hill) return o.apply(this, arguments);
  if (s.pit) { bMark(g, s, 0); var j = g.sites.indexOf(s); if (j >= 0) bRemove(g, j); H.pits++; H.log.push(["pit dug", g.tick]); return; }
  if (s.whole) { var held = s.plan.filter(function(e){ if (!(e.off > g.tick)) return false; var o2 = e.off; e.off = 0; var ok2 = bOk(g, e); e.off = o2; return !ok2; }).length; if (held) { s.last = g.tick; H.heldNo = (H.heldNo || 0) + 1; return; } s.done = true; s.repair = false; s.last = g.tick; s.nothing = 0; s.helped = {}; g.__mended = (g.__mended || 0) + 1; H.log.push(["mended", g.tick]); return; }
  H.doneBy = H.doneBy || {}; H.doneBy.finish = (H.doneBy.finish || 0) + 1; g.__done(s, p); }; })();
/* turf: fire pass and crumble, over the hill's box */
g.__die = function (i, t) { return (Math.imul(i, 0x9E3779B1) ^ Math.imul(t, 0x85EBCA77)) >>> 24; };
(function(){ var ps = partStep; partStep = function (g) { ps(g); var B = g.__box; if (!B) return;
  var gw = g.gw, m = g.m, y, x, i, k, dx, dy, c, hot, j, o, q;
  for (y = B.y0; y <= B.y1; y++) for (x = B.x0; x <= B.x1; x++) {
    i = y * gw + x; if (m[i] !== 55) continue;
    c = m[i + gw];
    if (((y + g.tick) & 31) === 0 && (AIRY[c] || LIQUID[c])) { m[i] = MAT.SAND; g.__crumb = (g.__crumb || 0) + 1; continue; }
    hot = g.T[i] >= 250;
    for (dy = -1; dy <= 1 && !hot; dy++) for (dx = -1; dx <= 1; dx++) { c = m[i + dy * gw + dx]; if (c === MAT.FIRE || c === MAT.EMBER || c === MAT.LAVA || c === MAT.TORCH) { hot = true; break; } }
    if (!hot || g.__die(i, g.tick) >= 128) continue;
    q = heatQ(g, i); m[i] = MAT.SAND; g.aux[i] = 0; g.vy[i] = 0; heatSetQ(g, i, q); g.__burnt = (g.__burnt || 0) + 1;
    o = [i - gw, i - 1, i + 1, i + gw]; j = -1;
    for (k = 0; k < 4; k++) if (m[o[k]] === MAT.EMPTY) { j = o[k]; break; }
    if (j >= 0) { var paid = heatSpawn(g, i, j, MAT.FIRE); g.sh[j] = SAND_CLEAN; heatSetQ(g, i, heatQ(g, i) - paid); }
  }
}; })();
/* a stage, as a site, with nothing on its pile */
g.__plan = function(s, p){
  var HL = g.__HL, P = g.__P, Es = HL.stage(P, s), plan = [], x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
  /* v9: the stage's whole geometry, as first planned, is what goes into the hill's plan when it is done (a stage given
     up and planned again plans only what is still missing) */
  var U = g.__union || (g.__union = {}); if (!U[s]) { U[s] = {}; Es.forEach(function(e){ U[s][e.i] = e; }); }
  Es.forEach(function(e){ var c = bE(g, e.x, e.y, e.v, e.ph, e.a);
    if (e.v === MAT.STONE) { c.res = "stone"; c.cost = 1; } else if (e.v === MAT.SAND || e.v === MAT.TURF) { c.res = "sand"; c.cost = 1; }
    c.part = e.part; if (e.ru) c.ru = e.ru; if (e.rd) c.rd = e.rd; if (e.rx) c.rx = e.rx; plan.push(c); x0 = Math.min(x0, e.x); x1 = Math.max(x1, e.x); y0 = Math.min(y0, e.y); y1 = Math.max(y1, e.y); });
  if (!g.__whole) {
    var top = HL.top(P), wx0 = Math.min(HL.X(P, 0), HL.X(P, P.W - 1)), wx1 = Math.max(HL.X(P, 0), HL.X(P, P.W - 1));   /* v11: the window's columns; the foot is inside them */
    var W = bNew(g, "hill", p, [], [wx0, HL.Z(P, top) - 20, wx1, Math.max.apply(null, P.gy) + 2], { hill: true, whole: true });
    W.done = true; W.stock = {}; g.__whole = W.id;
    g.__box = { x0: wx0 - 2, x1: wx1 + 2, y0: HL.Z(P, top) - 2, y1: Math.max.apply(null, P.gy) + 2 };
  }
  var Wd = bSite(g, g.__whole); if (Wd && s > 1) { var own = {}; plan.forEach(function(c){ own[c.i] = 1; }); var n0 = Wd.plan.length; Wd.plan = Wd.plan.filter(function(e){ return !own[e.i]; }); H.handed = (H.handed || 0) + n0 - Wd.plan.length; }
  var site = bNew(g, "hill", p, plan, [x0, y0, x1, y1], { hill: true, stage: s });
  site.stock = {}; g.__stage = site.id; H.planT = g.tick; H.log.push(["stage " + s + " planned", g.tick, plan.length]);
  bJoin(g, p, site);
  g.peasants.filter(function(q){ return !q.dead && !q.task && !q.sleep && q !== p; }).sort(function(a, b){ return Math.abs(a.x - site.cx) - Math.abs(b.x - site.cx); }).slice(0, 1).forEach(function(q){ bJoin(g, q, site); });
  return site.id;
};
/* v9 hlStageDone: no entry below phase 1000 left that is not in and could go in. asked after every bPlace on a stage, and in hlStep */
g.__stageDone = function(s){ for (var k = 0; k < s.plan.length; k++) { var e = s.plan[k]; if (e.ph < 1000 && !bOk(g, e) && bFree(g, e) && !(e.letBe > g.tick)) return false; } return true; };
(function(){ var o = bPlace; bPlace = function(g, s, e, p){ var r = o.apply(this, arguments); if (s && s.hill && s.stage && !s.pit && g.sites.indexOf(s) >= 0 && g.__stageDone(s)) { H.doneBy = H.doneBy || {}; H.doneBy.place = (H.doneBy.place || 0) + 1; g.__done(s, p); } return r; }; })();
/* v9: the late entries the hill's plan still wants (ladders, doors): the next stage, and a terrace, wait for them */
g.__lateLeft = function(){ var W = bSite(g, g.__whole); if (!W) return 0; var n = 0; W.plan.forEach(function(e){ if ((e.v === MAT.LADDER || e.v === MAT.DOOR) && !bOk(g, e)) n++; }); return n; };
/* hlDone */
g.__done = function(s, p){
  var W = bSite(g, g.__whole), HL = g.__HL, P = g.__P;
  if (!W) { H.noW = [g.tick, H.wholeRemoved || 'never', g.__whole]; return; }
  var st = s.stock || {}; H.stone += st.stone || 0; H.sand += st.sand || 0; if (st.wood) W.stock.wood = (W.stock.wood || 0) + st.wood;   /* v9: to the hill's pile, for its late entries */
  bMark(g, s, 0);
  var U = (g.__union || {})[s.stage] || {}, nl = 0;
  var CD = {}; if (process.env.WINFIX) g.sites.forEach(function(q){ (q.ceded || []).forEach(function(e){ CD[e.i] = 1; }); }); Object.keys(U).forEach(function(k){ var e = U[k]; if (e.part === "clear") return; if (CD[e.i]) { H.cedSkip = (H.cedSkip || 0) + 1; return; } var c = bE(g, e.i % g.gw, (e.i / g.gw) | 0, e.v, e.ph, e.a);
    if (e.v === MAT.STONE) { c.res = "stone"; c.cost = 1; } else if (e.v === MAT.SAND || e.v === MAT.TURF) { c.res = "sand"; c.cost = 1; }
    if (e.v === MAT.EMPTY) c.clear = true; c.part = e.part; if (e.ru) c.ru = e.ru; if (e.rd) c.rd = e.rd; if (e.rx) c.rx = e.rx;
    if ((e.v === MAT.LADDER || e.v === MAT.DOOR) && !bOk(g, c)) { c.late = true; nl++; }
    var ix = -1; for (var q2 = 0; q2 < W.plan.length; q2++) if (W.plan[q2].i === c.i) { ix = q2; break; } if (ix >= 0) { W.plan[ix] = c; H.replaced = (H.replaced || 0) + 1; } else W.plan.push(c); });
  /* v9: late entries still to come: the hill's site is opened for them, quietly; the ruin rule does not count them until they have once been in */
  if (nl) { W.done = false; W.repair = true; W.quiet = true; W.last = g.tick; W.helped = {}; }
  bRemove(g, g.sites.indexOf(s));
  g.__foot();   /* v11: after every stage: a rise moves the back door */
  var gl = Math.max.apply(null, P.gy);
  W.plan.forEach(function(e){ var y = (e.i / g.gw) | 0; if (e.v === MAT.EMPTY) e.ph = 0; else if ((e.v === MAT.LADDER || e.v === MAT.DOOR) && g.__LATE) e.ph = 1000 + 10 + 2 * (gl - y); else e.ph = 10 + 2 * (gl - y); });
  bMark(g, W, 1); g.__nearOf(W);
  H.built = s.stage; H.stageT = g.tick; H.inAtDone = g.__rubbleIn || 0; W.quiet = true;
  var late = g.__lateLeft(); H.lateAt = late ? g.tick : null; (H.late || (H.late = [])).push([s.stage, late]); g.__stage = null; H.log.push(["stage " + s.stage + " done", g.tick]);
};
/* the foot: 10 columns out from the back door, the air from the gate's top row down to the ground, where it is empty and nobody else's */
g.__foot = function(){
  var HL = g.__HL, P = g.__P, W = bSite(g, g.__whole), n = 0, mo = HL.mouthK(P);
  W.plan = W.plan.filter(function(e){ return !e.foot; });
  for (var c = mo; c < mo + 3; c++) { var x = HL.X(P, c), G = mGround(g, x, true);
    var other = g.sites.some(function(t){ return t !== W && x >= t.x0 && x <= t.x1 && G >= t.y0 - 2 && G <= t.y1 + 2; }); if (other) continue;
    for (var y = P.Y1 - 9; y < G; y++) if (g.m[y * g.gw + x] === MAT.EMPTY) { var e = bE(g, x, y, MAT.EMPTY, 0); e.clear = true; e.foot = true; e.part = "foot"; W.plan.push(e); n++; } }
  H.foot = n; return n;
};
/* the plan's hlTry, for one who carries nothing: haul, or dig a pit */
g.__haulers = function(other){ return g.peasants.filter(function(q){ return !q.dead && q.task && q.task.kind === "__rubble" && !!q.task.other === !!other; }).length; };   /* v10: the hill's haulers (3 at most) and everybody else's (1 at a time) are counted apart */
g.__pitOn = function(){ return g.__hills().filter(function(s){ return s.pit; })[0]; };
(function(){ var o = bStoneToHand; bStoneToHand = function(g){ return o.apply(this, arguments) + (g.rubbleX != null && g.know.hill && !g.__noHeapCount && !g.__NOHEAP ? g.rubble : 0); }; })();
wInbound = eval('(' + wInbound.toString().replace('(q.task.kind === "haul" || q.task.kind === "build")', '(q.task.kind === "haul" || q.task.kind === "build" || q.task.kind === "__rubble")') + ')');   /* v11: the heap's haulers count as coming, for a great work */
/* v10: anybody's stone site (a house, a tower, a repair in stone) hauls from the heap too */
g.__haulFor = function(g, p){ if (g.__NOHEAP || !g.know.hill) return false;   /* v11: the heap is the village's stone once the hill is thought of, not before */
  if (p.sleep || !(g.rubble > 0) || g.rubbleX == null || p.stone >= 1 || p.haulCD > g.tick || g.__haulers(true) >= 1 || (g.__canHaul && !g.__canHaul(p))) return false;
  var best = null, bd = 1e9;
  g.sites.forEach(function(t){ if (t.hill || (t.done && !t.repair)) return; var need = bNeed(g, t, "stone"); if (need <= 0) return;
    var coming = g.peasants.reduce(function(a, q){ return a + (!q.dead && q.task && q.task.kind === "__rubble" && q.task.site === t.id ? 24 : 0); }, 0); if (coming >= need) return;
    var d = Math.abs(t.cx - g.rubbleX); if (d < bd && d < 400) { bd = d; best = t; } });
  if (!best) return false;
  p.task = { kind: "__rubble", site: best.id, t: 0, best: null, t0: g.tick, other: best.kind }; return true;
};
g.__starve = function(){ var L = g.peasants.filter(function(q){ return !q.dead; }), n = L.filter(function(q){ return q.hunger > P_HUNGRY; }).length; return !!process.env.HCAP && n * 3 > L.length; };
g.__try = function(g, p){
  if (p.sleep) return false;
  if (g.__starve()) { H.capped = (H.capped || 0) + 1; return false; }
  if (g.__wShort && g.__wShort() && !(g.__whole && (bSite(g, g.__whole) || {}).repair)) { H.wFirst = (H.wFirst || 0) + 1; return false; }
  if (process.env.FED && p.hunger > P_HUNGRY) { H.fedNo = (H.fedNo || 0) + 1; return false; }
  if (!g.__whole) return g.__haulFor(g, p);
  var S = g.__hills().filter(function(s){ return !s.pit && !(s.whole && s.done); });
  if (!S.length) return g.__haulFor(g, p);
  var ids = {}; S.forEach(function(t){ ids[t.id] = 1; });
  var want = g.__stoneWant() - g.peasants.reduce(function(a, q){ return a + (!q.dead && q.rubble && q.task && ids[q.task.site] && q.task.kind !== "__rubble" ? (q.stone || 0) : 0); }, 0) - g.__haulers() * 24;   /* v10: only stone on its way to a hill site counts as coming: a hauler who went to eat, sleep or another site with it does not */
  if (want > 0 && g.rubble > 0 && g.__haulers() < (g.__HAUL || 3) && !(p.stone >= 1) && !(p.haulCD > g.tick) && !(g.__canHaul && !g.__canHaul(p))) {
    var s = S.filter(function(s){ return bNeed(g, s, "stone") > 0; })[0] || S[0];
    p.task = { kind: "__rubble", site: s.id, t: 0, best: null, t0: g.tick }; return true;
  }
  var pit = g.__pitOn();
  if (!pit && g.__short() > 0 && !(g.__pitNoT > g.tick)) {
    var HL = g.__HL, P = g.__P, mid = HL.X(P, P.W >> 1), W = bSite(g, g.__whole), plan = [], sand = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1, want = Math.min(40, g.__short() + 10);
    for (var d = 0; d <= g.gw && sand < want; d++) for (var sg = -1; sg <= 1 && sand < want; sg += 2) { if (!d && sg > 0) continue;
      var x = mid + sg * d; if (x < 2 || x >= g.gw - 2) continue; if (W && x >= W.x0 - 2 && x <= W.x1 + 2) continue;
      var G = mGround(g, x); if (G < 2 || G >= g.gh - 2) continue;
      if (g.sites.some(function(t){ return x >= t.x0 - 2 && x <= t.x1 + 2 && G >= t.y0 - 4 && G <= t.y1 + 4; })) continue;
      for (var y = G; y < G + 2 && sand < want; y++) { var i = y * g.gw + x; if (g.m[i] !== MAT.SAND || g.bmark[i] || (y === G && !AIRY[g.m[i - g.gw]])) break;
        plan.push(bE(g, x, y, MAT.EMPTY, y - G)); sand++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
    if (sand < 3) { g.__pitNoT = g.tick + 3000; H.noPit = (H.noPit || 0) + 1; return false; }
    var ps = bNew(g, "hill", p, plan, [x0, y0 - 2, x1, y1], { hill: true, pit: true }); ps.stock = {};
    H.pitSand += sand; H.log.push(["scrape planned", g.tick, sand, x1 - x0 + 1, Math.max(Math.abs(x0 - mid), Math.abs(x1 - mid))]);
    bJoin(g, p, ps); return true;
  }
  return g.__haulFor(g, p);
};
(function(){ var o = bPick; bPick = function(g, p){ if (p.__scrape && (p.sand || 0) > 0 && !g.__pitOn()) { p.task = { kind: "__sand", t: 0, t0: g.tick }; H.carries = (H.carries || 0) + 1; return true; }
  if (!((p.tired || 0) > B_SLEEPY || p.cold > 80) && p.rubble && (p.stone || 0) >= 1) { var hs2 = g.__hills().filter(function(t){ return !t.pit && !(t.whole && t.done) && bNeed(g, t, "stone") > 0; })[0]; if (hs2) { H.rejoinRubble = (H.rejoinRubble || 0) + 1; bJoin(g, p, hs2); return true; } }   /* v11: rubble in a pocket goes to the hill first, whatever the carrier stopped for on the way */
  if ((p.tired || 0) > B_SLEEPY || p.cold > 80 || bCarries(p)) return o.apply(this, arguments); if (g.__try(g, p)) return true; return o.apply(this, arguments); }; })();
(function(){ var o = bTask; bTask = function(g, p, k){
  if (k.kind !== "__rubble" && k.kind !== "__sand" && (p.__scrape || (k.site != null && (bSite(g, k.site) || {}).pit)) && (p.sand || 0) >= L_POCKET.sand) { p.__scrape = 1; p.task = k = { kind: "__sand", t: 0, t0: g.tick }; H.carries = (H.carries || 0) + 1; }
  if (k.kind === "__sand") { var W = bSite(g, g.__stage) || bSite(g, g.__whole); if (!W || !(p.sand > 0)) { p.task = null; return false; }
    var tx = W.cx, ty = W.y1;
    if (Math.abs(tx + 0.5 - p.x) < 4 || (W.x0 - 1 <= p.x && p.x <= W.x1 + 1)) { H.sand += p.sand; H.src.carried = (H.src.carried || 0) + p.sand; H.carryT = (H.carryT || 0) + g.tick - k.t0; p.sand = 0; p.__scrape = 0; p.task = null; return false; }
    ++k.t; var left = pathGo(g, p, "sand", Math.round(tx), ty, function(x, y){ return x >= W.x0 - 1 && x <= W.x1 + 1; });
    if (left < 0) p.dir = tx + 0.5 < p.x ? -1 : 1;
    if (k.t > 3000 || pStuck(p, k, left > 0 ? left : Math.abs(tx + 0.5 - p.x))) { H.carryStuck = (H.carryStuck || 0) + 1; H.sand += p.sand; p.sand = 0; p.__scrape = 0; p.task = null; }
    return false; }
  if (k.kind !== "__rubble") return o.apply(this, arguments);
  var s = bSite(g, k.site); if (!s || g.rubble <= 0 || g.rubbleX == null) { p.task = null; return false; }
  var rx = g.rubbleX, ry = g.rubbleY;
  if (Math.abs(rx + 0.5 - p.x) < 2 && Math.abs(Math.floor(p.y) - ry) <= 3) { g.__heapFail = 0; var take = Math.min(24 - (p.stone || 0), g.rubble); p.stone = (p.stone || 0) + take; g.rubble -= take; g.__pileSync(); p.rubble = 1; H.hauls++; H.hauled += take; if (k.other) { H.heapTo = H.heapTo || {}; H.heapTo[k.other] = (H.heapTo[k.other] || 0) + take; } H.walkT = (H.walkT || 0) + g.tick - k.t0; bJoin(g, p, s); return false; }
  ++k.t; var left = pathGo(g, p, "rubble", rx, ry, function(x, y){ return Math.abs(x - rx) <= 1 && Math.abs(y - ry) <= 3; });
  if (left < 0) p.dir = rx + 0.5 < p.x ? -1 : 1;
  if (k.t > 3000 || pStuck(p, k, left > 0 ? left : Math.abs(rx + 0.5 - p.x))) { H.haulStuck = (H.haulStuck || 0) + 1; p.task = null; p.haulCD = g.tick + 1200; if (H.haulFails) { var st9 = navHere(g, p), rch = false; if (st9) navFind(g, st9.x, st9.y, function(x, y){ if (Math.abs(x - rx) <= 1 && Math.abs(y - ry) <= 3) { rch = true; return true; } return false; }, null, null, 200000); if (H.haulFails.length < 30) H.haulFails.push([g.tick, Math.round(p.x - rx), Math.round(p.y - ry), k.t > 3000 ? 'time' : 'stuck', rch ? 'reachable' : 'unreachable', Math.round(left)]);  if (!rch) { p.haulCD = g.tick + 30000; g.__heapFail = Math.max(0, (g.__heapFail || 1) - 1); H.haulFar = (H.haulFar || 0) + 1; } }
    if ((g.__heapFail = (g.__heapFail || 0) + 1) >= 3) { g.__heapFail = 0; var hd = bSite(g, g.__head) || g.sites.filter(function(t){ return t.kind === "mine"; })[0]; if (hd && g.__heapAt(hd, rx, p)) { H.heapMoves = (H.heapMoves || 0) + 1; H.log.push(["heap moved", g.tick, rx, g.rubbleX]); (H.moves || (H.moves = [])).push(g.tick); } } }
  return false; }; })();
/* hlStep, every 600 ticks */
g.__step = function(){
  var HL = g.__HL;
  g.__pileSync();
  if (!g.__whole) {
    if (!(g.know.dig && g.know.mine && g.rubble >= 24) || g.rubbleX == null || g.__findT > g.tick) return "wait";
    if (g.__SPARK && !g.know.hill) { if (!g.__ready()) return "noroom"; if (H.readyT == null) H.readyT = g.tick;
      var pp = g.peasants.filter(function(q){ return !q.dead && !q.sleep; }).sort(function(a, b){ return Math.abs(a.x - g.rubbleX) - Math.abs(b.x - g.rubbleX); })[0];
      if (pp && !pp.wspark) { wSpark(g, pp, "hill"); if (pp.wspark === "hill") { H.polls = (H.polls || 0) + 1; if (H.sparkT == null) H.sparkT = g.tick; } }
      return "idea"; }
    if (g.__SPARK && H.knowT == null) { H.knowT = g.tick; H.knower = g.know.hill; H.ideasBetween = Object.keys(g.readyT || {}).filter(function(k){ return g.know[k] && k !== "hill"; }).length; }
    g.__findT = g.tick + 3000;
    var t0 = Date.now(); var P = HL.find(1); (H.findMs || (H.findMs = [])).push(Date.now() - t0);
    if (!P) return "noroom";
    if (process.env.RWAIT && P.R < 1 && g.tick - H.knowT < +process.env.RWAIT) { H.smallWait = (H.smallWait || 0) + 1; return "small"; }
    var cx = HL.X(P, 6);
    var p = g.peasants.filter(function(q){ return !q.dead && !q.sleep && bWood(q) >= 3; }).sort(function(a, b){ return Math.abs(a.x - cx) - Math.abs(b.x - cx); })[0];
    if (!p) { H.woodWait = (H.woodWait || 0) + 1; g.__stageChop(cx); g.__findT = g.tick + 600; return "wood"; }
    var wr = g.__walkCk(P, p); if (wr !== "ok") { g.__findT = g.tick + 600; return wr; }
    g.__P = P;
    if (!g.know.hill) g.know.hill = p.name; H.top = HL.top(P); H.trigT = g.tick; H.rubbleAtPlan = g.rubble;
    g.__plan(1, p); return "planned";
  }
  var P = g.__P;
  /* v8 hlRise: capped, and the heap has had 50 more stones let go since the last stage, 10,000 ticks on: a storey on the crown */
  if (g.__RISE && !g.__stage && H.built === H.top && g.__lateLeft() === 0 && g.tick - H.stageT >= 10000 && (g.__rubbleIn || 0) - (H.inAtDone || 0) >= 50 && !(H.riseNoT > g.tick)) {
    if (HL.riseOk(P)) { P.rise = (P.rise || 0) + 1; H.top = HL.top(P); var W0 = bSite(g, g.__whole); W0.y0 = Math.min(W0.y0, HL.Z(P, H.top) - 20); g.__box.y0 = HL.Z(P, H.top) - 2; H.log.push(["rise " + P.rise, g.tick, g.rubble]); H.stageT = g.tick - 2000; }
    else { H.riseNo = HL.why; H.riseAt = HL.whyAt; H.riseNoT = g.tick + 6000; } }
  if (H.lateAt != null && g.__lateLeft() === 0) { (H.lateWait || (H.lateWait = [])).push([H.built, g.tick - H.lateAt]); H.lateAt = null; }
  if (g.__stage) { var cs = bSite(g, g.__stage); if (cs && g.__stageDone(cs)) { H.doneBy = H.doneBy || {}; H.doneBy.step = (H.doneBy.step || 0) + 1; g.__done(cs, null); } }
  if (!g.__stage && H.built < H.top && g.tick - H.stageT >= 2000 && g.__lateLeft() === 0 && !(g.__wShort && g.__wShort()) && !(g.__wWood() && H.stone < 1e9 && (H.wwPlan = (H.wwPlan || 0) + 1))) {
    var need = HL.stage(P, H.built + 1).filter(function(e){ return e.v === MAT.STONE; }).length;
    if (g.rubble + H.stone >= (process.env.RCAP ? Math.min(need / 2, 150) : need / 2)) { var cx = HL.X(P, 20), p = g.peasants.filter(function(q){ return !q.dead && !q.sleep && bWood(q) >= 3; }).sort(function(a, b){ return Math.abs(a.x - cx) - Math.abs(b.x - cx); })[0];
      if (p) g.__plan(H.built + 1, p); else { H.woodWait = (H.woodWait || 0) + 1; g.__stageChop(cx); } }
  }
  if (g.__stage && !bSite(g, g.__stage)) { H.gaveUp++; H.log.push(["stage given up", g.tick]); g.__stage = null; H.stageT = g.tick + 18000; }
  /* nobody on a hill site with something to do: the nearest idle one goes */
  if (g.__starve()) { H.capStep = (H.capStep || 0) + 1; return "ok"; }
  var wsh = g.__wShort && g.__wShort();
  g.__hills().forEach(function(s){ if (s.done) return; if (wsh && !s.repair) return; if (!s.repair && bShort(g, s) === 'wood' && g.__wWood()) { H.wwHill = (H.wwHill || 0) + 1; return; }
    var w = g.peasants.filter(function(q){ return !q.dead && q.task && (q.task.site === s.id); }).length; if (w) return;
    var q = g.peasants.filter(function(q){ return !q.dead && !q.task && !q.sleep && !(q.failSite === s.id && q.failT > g.tick); }).sort(function(a, b){ return Math.abs(a.x - s.cx) - Math.abs(b.x - s.cx); }); var qw = process.env.WOODJOIN && bShort(g, s) === 'wood' ? q.filter(function(z){ return bBrings(g, z, s); })[0] : null; if (qw) H.woodJoin = (H.woodJoin || 0) + 1; q = qw || q[0];
    if (!qw && process.env.WOODCHOP && bShort(g, s) === 'wood' && !s.stock.wood) { var qc = g.peasants.filter(function(z){ return !z.dead && !z.sleep && z.hunger < P_HUNGRY * (process.env.CHOP2 ? 2 : 1) && (!z.task || (I_IDLE[z.task.kind] && z.task.kind !== 'build')) && !z.hlWood; }).sort(function(a, b){ return Math.abs(a.x - s.cx) - Math.abs(b.x - s.cx); })[0];
      g.peasants.forEach(function(z){ if (z.hlWood === s.id && !z.dead && !(z.task && z.task.kind === "chop") && !(bWood(z) >= 1)) { z.hlWood = 0; H.woodStale = (H.woodStale || 0) + 1; } });
      if (qc && !g.peasants.some(function(z){ return !z.dead && z.hlWood === s.id; })) { var tw = pFind(g, qc, P_WOOD, 140, function(g2, x, y){ return pChoppable(g2, x, y); }, 60) || pFind(g, qc, P_WOOD, 400, function(g2, x, y){ return pChoppable(g2, x, y); }, 60); if (!tw) H.chopNone = (H.chopNone || 0) + 1; if (tw) { qc.task = { kind: "chop", x: tw.x, y: tw.y, t: 0, act: 0, n: 0, want: true }; qc.hlWood = s.id; H.woodChop = (H.woodChop || 0) + 1; return; } } }
    if (q && !g.__try(g, q)) { if (bUseful(g, q, s)) { bJoin(g, q, s); H.rejoin = (H.rejoin || 0) + 1; } else H.rejoinNo = (H.rejoinNo || 0) + 1; } });
  return "ok";
};
g.__stat = function(){ var W = g.__whole && bSite(g, g.__whole), st = g.__stage && bSite(g, g.__stage);
  var T = {}; g.peasants.forEach(function(q){ if (q.dead) return; var k = q.sleep ? 'zz' : q.task ? q.task.kind : '-'; T[k] = (T[k] || 0) + 1; });
  var sm = g.__P && H.built ? g.__P.Y1 - g.__HL.Z(g.__P, H.built) : 0;
  return { sum: sm, pile: g.__pile.length, rin: g.__rubbleIn || 0, tasks: JSON.stringify(T), rx: g.rubbleX, alive: g.peasants.filter(function(q){ return !q.dead; }).length, t: g.tick, rubble: g.rubble, Hs: H.sand, Hst: H.stone, built: H.built, stage: st ? [st.stage, st.plan.filter(function(e){ return bOk(g, e); }).length, st.plan.length, JSON.stringify(st.stock), bShort(g, st)] : null, W: W ? [W.done, W.repair] : null, hauls: H.hauls, pits: H.pits, src: JSON.stringify(H.src), dead: g.peasants.filter(function(q){ return q.dead; }).length, logs: g.peasants.reduce(function(a, q){ return a + (q.dead ? 0 : (q.logs || 0)); }, 0) }; };
})()`);
E(String.raw`(function(){ g.__wf = []; var o = bFail; bFail = function(g, p, s, t, why){
  if (s && s.hill && s.stage && why === "walk" && g.__wf.length < 60) { var HL = g.__HL, P = g.__P, k = p.task || {}, e = bNext(g, s, p);
    var C = function(x){ return Math.round((x - HL.X(P, 0)) * P.b); }, R = function(y){ return P.Y1 - y; };
    var rows = []; if (g.__wf.length < 3) { for (var y = P.Y1 - 14; y <= P.Y1 + 1; y++) { var line = ''; for (var c = -3; c <= 16; c++) { var i = y * g.gw + HL.X(P, c), m = g.m[i]; var ch = m === MAT.EMPTY ? '.' : m === MAT.LADDER ? 'H' : m === MAT.TURF ? '"' : m === MAT.STONE ? '#' : m === MAT.DOOR ? 'D' : m === MAT.SAND ? 's' : '?'; g.peasants.forEach(function(q){ if (!q.dead && Math.floor(q.x) === HL.X(P, c) && Math.floor(q.y) === y) ch = '@'; }); line += ch; } rows.push(R(y) + ' ' + line); } }
    g.__wf.push({ t: g.tick, id: p.id, at: [C(p.x), R(Math.floor(p.y))], climb: p.climb ? { x: C(p.climb.x), dir: p.climb.dir, turns: p.climb.turns, ride: p.climb.ride, missed: p.climb.missed, stuck: p.climb.stuck } : null, climbs: k.climbs, rides: k.rides, e: e ? [e.part, C(e.i % g.gw), R((e.i / g.gw) | 0), e.ph, e.ru, e.rd] : null, rows: rows }); }
  return o.apply(this, arguments); }; })()`);

/* v12: life on the hill: dugouts in the crown's cell and every rise's cell; the bored go up for the view */
E(String.raw`(function(){ var H = g.__H; H.dug = { planned: 0, done: 0, lived: 0, maxLived: 0, by: [] }; H.look = { sent: 0, up: 0, tower: 0 };
bHouses = eval("(" + bHouses.toString().replace('g.sites[k].kind === "house"', 'g.sites[k].kind === "house" && !g.sites[k].dug') + ")");
g.__cells = function(){ var HL = g.__HL, P = g.__P, out = [], top = HL.top(P), s; if (!P || !g.__whole) return out;
  for (s = P.n + 1; s <= Math.min(top, (g.__H.built || 0)); s++) { var Zs = HL.Z(P, s), base = HL.Z(P, s - 1); out.push({ s: s, xd: HL.X(P, 17), xs: [HL.X(P, 18), HL.X(P, 19), HL.X(P, 20)], top: Zs + 2, base: base }); } return out; };
g.__dugAt = function(c){ return g.sites.filter(function(t){ return t.dug && t.cell === c.s; })[0]; };
g.__dugout = function(g, p){ if (!g.__LIFE || !g.__whole || bHome(g, p) || bOwnsSite(g, p) || p.sleep) return false;
  var W = bSite(g, g.__whole); if (!W || !(W.done || W.repair)) return false; var stN = g.__stage ? (bSite(g, g.__stage) || {}).stage : null;
  var C = g.__cells().filter(function(c){ return !g.__dugAt(c) && (stN == null || c.s < stN - 1); }); if (!C.length) return false;
  var c = C[0], plan = [], x0 = Math.min(c.xd, c.xs[0], c.xs[2]), x1 = Math.max(c.xd, c.xs[0], c.xs[2]);
  bDoors(g, plan, [c.xd], c.top + (process.env.WINFIX ? 1 : 0), c.base - 1, 3);
  var bx = c.xs[1]; for (var k = -1; k <= 1; k++) plan.push(bE(g, bx + k, c.base - 1, MAT.BED, 4, 0, (k === 1 ? 5 : 2) + 6 * 7));
  /* v15: a window in the cliff behind the room (the turf entry next to it becomes a shutter, PLANK aux 1, as a house's) */
  /* v16: the window is the doorway column's lintel, over the door, facing the ladder and the village: never covered by a rise */
  var wx = c.xd, wy = c.top - (process.env.WINFIX ? 0 : 1), wi = wy * g.gw + wx, wE = process.env.WINFIX ? (g.m[wi] === MAT.EMPTY || g.m[wi] === MAT.DOOR) : W.plan.filter(function(e2){ return e2.i === wi; })[0], win = [];
  if (wE) { plan.push(bE(g, wx, wy, MAT.PLANK, 3, 1)); win.push(wi); } else H.winNo = (H.winNo || 0) + 1;
  var own = {}; plan.forEach(function(e2){ own[e2.i] = 1; }); var ced = W.plan.filter(function(e2){ return own[e2.i]; }); W.plan = W.plan.filter(function(e2){ return !own[e2.i]; });
  var s = bNew(g, "house", p, plan, [x0, c.top - 1, x1, c.base], { F: c.base, ix0: Math.min(c.xs[0], c.xs[2]), ix1: Math.max(c.xs[0], c.xs[2]), iy0: c.top, bed: { x: bx, y: c.base - 1 }, win: win, hut: true, dug: true, cell: c.s, ceded: ced });
  p.home = s.id; H.dug.planned++; H.dug.by.push([g.tick, c.s]); bJoin(g, p, s); return true; };
(function(){ var o = g.__try; g.__try = function(g, p){ if (g.__dugout(g, p)) return true; return o(g, p); }; })();
g.__dugStep = function(){ var D = g.sites.filter(function(t){ return t.dug; }); H.dug.done = D.filter(function(t){ return t.done; }).length;
  var n = g.peasants.filter(function(q){ return !q.dead && D.some(function(t){ return t.id === q.home && t.done; }); }).length; H.dug.lived = n; H.dug.maxLived = Math.max(H.dug.maxLived, n); };
})()`);
if (process.env.LIFE13) E(require(process.env.LIFEJS || './life13.js'));
const out = { seed, gw, series: [] };
let t = 0;
/* to the hill, and its building */
while (t < TMAX) {
  h.step(600); t += 600;
  if (process.env.PERTURB && t === +process.env.PERTURB) E(`irnd(256)`);
  if (process.env.PAINT && t === +process.env.PAINT.split(",")[0]) { const q = process.env.PAINT.split(","); out.paint = JSON.parse(E(`(function(){ var n = 0; for (var x = ${q[2]}; x <= ${q[3]}; x++) { var j = ${q[1]} * g.gw + x; if (g.m[j] !== MAT.${q[4]}) { sandPlace(g, j, MAT.${q[4]}); n++; } } return JSON.stringify({ t: g.tick, cells: n }); })()`)); }
  const r = E(`g.__step()`); out.ret = out.ret || {}; if (t >= 40000 && t % 6000 === 0) out.ret[t] = r; E(`g.__mstep()`); E(`g.__dugStep && g.__dugStep()`);
  if (t % 3000 === 0) { const s = JSON.parse(E(`JSON.stringify(g.__stat())`)); if (s.built || s.stage) out.series.push(s); }
  if (E(`!!g.__whole`) && out.planT == null) out.planT = t;
  if (!RISE && out.planT != null && (E(`g.__H.built === g.__H.top`) || t - out.planT > BUILDMAX)) break;
}
out.H = JSON.parse(E(`JSON.stringify(g.__H)`)); out.why0 = JSON.parse(E(`JSON.stringify({ dig: !!g.know.dig, mine: !!g.know.mine, rubble: g.rubble, rx: g.rubbleX, mines: g.sites.filter(function(s){ return s.kind === 'mine'; }).length, findT: g.__findT })`));
out.P = JSON.parse(E(`JSON.stringify(g.__P ? { x0: g.__P.x0, W: g.__P.W, n: g.__P.n, Y1: g.__P.Y1, b: g.__P.b, R: g.__P.R } : null)`));
out.fail = JSON.parse(E(`JSON.stringify(g.__fail)`));
out.t = t; out.dead = dead(); out.M = JSON.parse(E(`g.__mout()`)); out.wf = JSON.parse(E(`JSON.stringify(g.__wf)`));


const lifeCensus = () => JSON.parse(E(`(function(){ var HL = g.__HL, P = g.__P, r = { green: 0, raw: 0, flowers: 0, wheat: 0, crop: 0, soil: 0 }; if (!P) return JSON.stringify(r);
  var x0 = Math.min(HL.X(P, 0), HL.X(P, P.W + 3)), x1 = Math.max(HL.X(P, 0), HL.X(P, P.W + 3)), y0 = HL.Z(P, HL.top(P)) - 3, x, y, i;
  for (y = y0; y <= P.Y1; y++) for (x = x0; x <= x1; x++) { i = y * g.gw + x; var m = g.m[i]; if (m === 55) { if (g.sh[i] & 4) r.raw++; else r.green++; } if (m === MAT.FLOWER) r.flowers++; }
  var a = Math.min(HL.X(P, 3), HL.X(P, 13)), b = Math.max(HL.X(P, 3), HL.X(P, 13)), Z1 = HL.Z(P, 1);
  for (y = Z1 - 12; y <= Z1; y++) for (x = a; x <= b; x++) { var m2 = g.m[y * g.gw + x]; if (m2 === MAT.WHEAT) r.wheat++; if (m2 === MAT.CROP) r.crop++; if (m2 === MAT.SOIL) r.soil++; }
  return JSON.stringify(r); })()`));
if (process.env.LIFE13) { out.life = lifeCensus(); }
if (process.env.TERR && E(`!!g.__whole && !g.__stage && g.__H.built >= 2`)) {
  out.terr = JSON.parse(E(`(function(){ var HL = g.__HL, P = g.__P, x0 = Math.min(HL.X(P, 3), HL.X(P, 13)), F = g.sites.filter(function(s){ return s.kind === "farm" && s.tread; })[0];
    if (F) return JSON.stringify({ natural: F.id, x0: F.x0 });
    var r = iFarmPlot(g, x0, HL.Z(P, 1) - 1); if (!r) return JSON.stringify({ plot: null });
    var C = g.peasants.filter(function(q){ return !q.dead; }).sort(function(a, b){ return Math.abs(a.x - x0) - Math.abs(b.x - x0); }), p = null, plan = [], k;
    for (k = 0; k < C.length && !p; k++) if (iFarmReach(g, C[k], r)) p = C[k]; if (!p) return JSON.stringify({ plot: true, reach: null });
    for (k = 0; k < r.dig.length; k++) plan.push(bE(g, r.dig[k][0], r.dig[k][1], MAT.EMPTY, 0));
    for (k = 0; k < I_FARM_W; k++) plan.push(bE(g, x0 + k, r.gy[k], MAT.SOIL, 1));
    for (k = 0; k < I_FARM_W; k += 2) plan.push(bE(g, x0 + k, r.gy[k] - 1, MAT.CROP, 2));
    var s = bNew(g, "farm", p, plan, [x0, r.lo - 6, x0 + I_FARM_W - 1, r.hi], { free: true, G: r.lo }); bJoin(g, p, s);
    return JSON.stringify({ planned: s.id, by: p.name, ceded: (s.ceded || []).length, tread: !!s.tread, t0: g.tick }); })()`));
  out.terr.watch = [];
  for (let k = 1; k <= 50; k++) { h.step(600); E(`g.__step()`); E(`g.__mstep()`); const c = lifeCensus(); c.done = E(`(function(){ var F = g.sites.filter(function(s){ return s.kind === "farm" && s.tread; })[0]; return F ? !!F.done : null; })()`); c.wholeOk = E(`(function(){ var W = bSite(g, g.__whole); return W ? !!W.done : null; })()`);
    c.who = JSON.parse(E(`(function(){ var F = g.sites.filter(function(s){ return s.kind === 'farm' && s.tread; })[0]; var p = g.peasants.filter(function(q){ return q.name === ${JSON.stringify(out.terr.by || '')}; })[0]; return JSON.stringify(p ? [p.task && p.task.kind, p.task && p.task.site, Math.round(p.x), Math.round(p.y), F ? g.tick - F.last : null, F ? F.id : null, g.peasants.filter(function(q){ return !q.dead && q.task && F && q.task.site === F.id; }).length] : null); })()`)); if (k % 5 === 0) out.terr.watch.push(Object.assign({ t: k * 600 }, c)); if (c.wheat > 0 && out.terr.wheatAt == null) out.terr.wheatAt = k * 600; }
  out.terr.removed = JSON.parse(E(`JSON.stringify(g.__H.terr.removed || null)`)); out.terr.workers = JSON.parse(E(`JSON.stringify(g.__H.terr.w || null)`));
}
if (process.env.LADFIRE && E(`!!g.__whole && !g.__stage`)) {
  out.ladfire = JSON.parse(E(`(function(){ var HL = g.__HL, P = g.__P, W = bSite(g, g.__whole), top = Math.min(HL.top(P), g.__H.built), n = 0, y, c;
    for (c = 14; c <= 16; c++) for (y = HL.Z(P, top); y <= HL.Z(P, 1); y++) { var i = y * g.gw + HL.X(P, c); if (g.m[i] === MAT.LADDER) { heatVanish(g, i); n++; } }
    var sods = 0; for (c = 17; c <= 18; c++) { var i2 = HL.Z(P, top) * g.gw + HL.X(P, c); if (g.m[i2] === 55) { heatVanish(g, i2); sods++; } }
    W.stock = {}; g.__mended = 0; return JSON.stringify({ rungs: n, sods: sods, rows: HL.Z(P, 1) - HL.Z(P, top), t0: g.tick }); })()`));
  out.ladfire.mend = [];
  for (let k = 1; k <= 100; k++) { h.step(600); E(`g.__step()`);
    const c = JSON.parse(E(`(function(){ var W = bSite(g, g.__whole), miss = 0, held = 0, lad = 0; W.plan.forEach(function(e){ var o2 = e.off; e.off = 0; var ok = bOk(g, e); e.off = o2; if (!ok && !e.foot) { miss++; if (e.v === MAT.LADDER) lad++; if (o2 > g.tick) held++; } }); return JSON.stringify({ done: W.done, miss: miss, lad: lad, held: held, mended: g.__mended || 0 }); })()`));
    if (k % 5 === 0) { c.tr = JSON.parse(E(`(function(){ var W = bSite(g, g.__whole), HL = g.__HL, P = g.__P, nx = bNext(g, W, null), X0 = HL.X(P, 0);
      var on = g.peasants.filter(function(q){ return !q.dead && q.task && q.task.site === W.id; }).map(function(q){ var e = q.task.e; return [q.task.kind, Math.round((q.x - X0) * P.b), P.Y1 - Math.floor(q.y), +bWood(q).toFixed(1), e ? [(e.i % g.gw - X0) * P.b, P.Y1 - ((e.i / g.gw) | 0)] : null, q.task.t || 0]; });
      var wf = g.peasants.filter(function(q){ return !q.dead && q.hlWood; }).map(function(q){ return [q.task ? q.task.kind : '-', +bWood(q).toFixed(1)]; });
      var fl = g.peasants.filter(function(q){ return !q.dead && q.failSite === W.id && q.failT > g.tick; }).length;
      return JSON.stringify({ next: nx ? [(nx.i % g.gw - X0) * P.b, P.Y1 - ((nx.i / g.gw) | 0), nx.walkF || 0, nx.off > g.tick ? 1 : 0, bFree(g, nx) ? 1 : 0, bSupported(g, nx) ? 1 : 0] : null, short: bShort(g, W), stock: W.stock, on: on, wood: wf, failing: fl, done: W.done, repair: W.repair, fails: g.__fail }); })()`)); out.ladfire.mend.push(Object.assign({ t: k * 600 }, c)); }
    if (c.mended > 0) { out.ladfire.mendedAt = k * 600; out.ladfire.end = c; break; } }
  out.ladfire.diag = JSON.parse(E(`(function(){ var W = bSite(g, g.__whole), HL = g.__HL, P = g.__P, nx = bNext(g, W, null);
    var ps = g.peasants.filter(function(q){ return !q.dead; }).map(function(q){ return [q.task ? q.task.kind : (q.sleep ? 'zz' : '-'), q.task && q.task.site === W.id ? 1 : 0, +bWood(q).toFixed(2), Math.round(q.hunger || 0), q.failSite === W.id && q.failT > g.tick ? 1 : 0, Math.round(q.x)]; });
    return JSON.stringify({ next: nx ? [nx.v, nx.part, (nx.i % g.gw - HL.X(P, 0)) * P.b, P.Y1 - ((nx.i / g.gw) | 0), nx.off > g.tick ? 1 : 0, bFree(g, nx) ? 1 : 0] : null, short: bShort(g, W), stock: W.stock, cx: W.cx, ps: ps, rejoin: g.__H.rejoin, rejoinNo: g.__H.rejoinNo, woodJoin: g.__H.woodJoin, logs: (g.logs || []).length }); })()`));
}

/* v15 spread test: a strip of 40 sand on stone in the sky, one green sod (aux 6) at its end, every cell taken as wet;
   the spread should stop 6 sods on */
if (process.env.SPREAD && E(`!!g.__whole`)) {
  out.spread = JSON.parse(E(`(function(){ var y = 20, x0 = 40, n = 40, k, gw = g.gw, clear = true;
    for (k = -2; k <= n + 2; k++) for (var yy = y - 4; yy <= y + 1; yy++) if (g.m[yy * gw + x0 + k] !== MAT.EMPTY) clear = false;
    if (!clear) return JSON.stringify({ err: "not clear" });
    for (k = -1; k <= n; k++) { sandSet(g, (y + 1) * gw + x0 + k, MAT.STONE); sandSet(g, y * gw + x0 + k, MAT.SAND); }
    heatBecome(g, y * gw + x0, 55); g.aux[y * gw + x0] = 6; g.sh[y * gw + x0] &= ~4;
    g.__WET0 = g.__WET; g.__WET = function(){ return true; }; g.__SP = [y, x0, n]; return JSON.stringify({ y: y, x0: x0, n: n }); })()`));
  if (!out.spread.err) { out.spread.watch = [];
    for (let k = 1; k <= 60; k++) { h.step(600); const c = JSON.parse(E(`(function(){ var S = g.__SP, y = S[0], x0 = S[1], n = 0, far = 0, aux = []; for (var k = 0; k < S[2]; k++) { var i = y * g.gw + x0 + k; if (g.m[i] === 55) { n++; far = k; aux.push(g.aux[i]); } } return JSON.stringify({ sods: n, far: far, minAux: Math.min.apply(null, aux) }); })()`)); if (k % 10 === 0) out.spread.watch.push(Object.assign({ t: k * 600 }, c)); }
    E(`g.__WET = g.__WET0`); }
}
/* v16 green test: two walled strips of 12 raw sods in the sky; water poured over one */
if (process.env.GREEN && E(`!!g.__whole`)) {
  out.green = JSON.parse(E(`(function(){ var y = 32, gw = g.gw, S = [[100, 1], [140, 0]], ok = true;
    S.forEach(function(s){ for (var x = s[0] - 1; x <= s[0] + 12; x++) for (var yy = y - 4; yy <= y + 1; yy++) if (g.m[yy * gw + x] !== MAT.EMPTY) ok = false; }); if (!ok) return JSON.stringify({ err: "not clear" });
    S.forEach(function(s){ var x0 = s[0]; for (var x = x0 - 1; x <= x0 + 12; x++) sandSet(g, (y + 1) * gw + x, MAT.STONE); for (var yy = y - 3; yy <= y; yy++) { sandSet(g, yy * gw + x0 - 1, MAT.STONE); sandSet(g, yy * gw + x0 + 12, MAT.STONE); }
      for (var x2 = x0; x2 < x0 + 12; x2++) { var j = y * gw + x2; heatBecome(g, j, 55); g.aux[j] = 6; g.sh[j] |= 4; if (s[1]) sandSet(g, (y - 1) * gw + x2, MAT.WATER); } });
    g.__GS = [y, S]; return JSON.stringify({ y: y }); })()`));
  if (!out.green.err) { out.green.watch = [];
    for (let k = 1; k <= 30; k++) { h.step(600); const c = JSON.parse(E(`(function(){ var y = g.__GS[0]; return JSON.stringify(g.__GS[1].map(function(s){ var n = 0; for (var x = s[0]; x < s[0] + 12; x++) { var j = y * g.gw + x; if (g.m[j] === 55 && !(g.sh[j] & 4)) n++; } return n; })); })()`)); out.green.watch.push([k * 600].concat(c)); } }
}
if (process.env.RUIN && E(`!!g.__whole`)) {
  out.ruin = JSON.parse(E(`(function(){ var W = bSite(g, g.__whole), n = 0, cut = 0, D = g.sites.filter(function(s){ return s.dug; }).length;
    W.plan.forEach(function(e){ if (e.foot || e.v === MAT.EMPTY) return; n++; if ((Math.imul(e.i, 0x9E3779B1) >>> 24) < 184 && g.m[e.i] !== MAT.EMPTY) { heatVanish(g, e.i); cut++; } });
    return JSON.stringify({ cells: n, cut: cut, dugouts: D, homed: g.peasants.filter(function(q){ return !q.dead && g.sites.some(function(s){ return s.dug && s.id === q.home; }); }).length }); })()`));
  out.ruin.mid = JSON.parse(E(`(function(){ var W = bSite(g, g.__whole); return JSON.stringify({ W: !!W, whole: W && W.whole, ruin: !!g.__ruin, rc: typeof g.__ruinCheck, st: g.__step.toString().slice(0, 80) }); })()`));
  h.step(600); try { E(`g.__step()`); } catch (er) { out.ruin.err = String(er).slice(0, 300); }
  out.ruin.after = JSON.parse(E(`JSON.stringify({ gone: g.__H.gone || null, ruin: !!g.__ruin, dugouts: g.sites.filter(function(s){ return s.dug; }).length, hill: g.sites.filter(function(s){ return s.whole; }).length, homed: g.peasants.filter(function(q){ return !q.dead && q.home && !bSite(g, q.home); }).length })`));
}
if ((RISE || SPARK) && !process.env.BURN) { out.diag = JSON.parse(E(`(function(){ var s = bSite(g, g.__stage); if (!s) return "null"; var HL = g.__HL, P = g.__P, ex = [];
  s.plan.forEach(function(e){ if (bOk(g, e) || ex.length >= 8) return; ex.push([e.part, (e.i % g.gw - HL.X(P, 0)) * P.b, P.Y1 - ((e.i / g.gw) | 0), e.v, g.m[e.i], e.ph, bFree(g, e) ? 1 : 0, bSupported(g, e) ? 1 : 0]); });
  var ws = g.peasants.filter(function(q){ return !q.dead && q.task && q.task.site === s.id; }).map(function(q){ return [Math.round((q.x - HL.X(P, 0)) * P.b), Math.round(P.Y1 - q.y), q.task.kind, q.task.idle, q.task.t]; });
  var nx = bNext(g, s, null); return JSON.stringify({ ex: ex, ws: ws, next: nx ? [nx.part, (nx.i % g.gw - HL.X(P, 0)) * P.b, P.Y1 - ((nx.i / g.gw) | 0)] : null }); })()`));
  out.end = JSON.parse(E(`JSON.stringify(g.__stat())`)); out.series = out.series.map(function(s){ return [s.t / 1000, s.sum, s.rubble, s.pile, s.rin, s.built, s.stage ? s.stage[0] : null]; }); console.log(JSON.stringify(out)); process.exit(0); }
if (process.env.BURN) { out.series = out.series.map(function(s){ return [s.t / 1000, s.sum, s.built]; }); }
if (!E(`!!g.__whole && (g.__H.built === g.__H.top || (process.env.BURN && !g.__stage && g.__H.built >= 2))`)) { out.end = JSON.parse(E(`JSON.stringify(g.__stat())`)); console.log(JSON.stringify(out)); process.exit(0); }
/* settle 2,000 ticks, then: the burn, with nothing on the pile */
h.step(2000); for (let k = 0; k < 4; k++) { h.step(600); E(`g.__step()`); }
const census = `(function(){ var HL = g.__HL, P = g.__P, W = bSite(g, g.__whole), c = { turf: 0, sandOut: 0, mouthShut: 0, bad: 0, Hs: g.__H.sand, rubble: g.rubble, Hst: g.__H.stone };
  var B = g.__box; for (var y = B.y0; y <= B.y1; y++) for (var x = B.x0; x <= B.x1; x++) if (g.m[y * g.gw + x] === 55) c.turf++;
  for (var k = 1; k <= 16; k++) { var x = HL.X(P, HL.back(P) + k); for (var y = HL.Z(P, H_TOP()) ; y < Math.min(g.gh, P.Y1 + 20); y++) if (g.m[y * g.gw + x] === MAT.SAND) c.sandOut++; }
  var xo = HL.X(P, HL.mouth(P)); for (var y = P.Y1 - 9; y <= P.Y1 - 1; y++) if (g.m[y * g.gw + xo] !== MAT.EMPTY && !P_PASS[g.m[y * g.gw + xo]]) c.mouthShut++;
  W.plan.forEach(function(e){ if (!bOk(g, e) && !e.foot) c.bad++; }); c.done = W.done; c.repair = W.repair; c.w = g.peasants.filter(function(q){ return !q.dead && q.task && (q.task.site === W.id || q.task.kind === "__rubble"); }).length;
  return JSON.stringify(c); function H_TOP(){ return HL.top(P); } })()`;
E(`bSite(g, g.__whole).stock = {}; g.__H.sand = 0; g.__H.stone = 0;`);
out.burn = { before: JSON.parse(E(census)) };
out.burn.lit = JSON.parse(E(`(function(){ var HL = g.__HL, P = g.__P, gw = g.gw, cB = HL.back(P), Y1 = P.Y1, top = HL.top(P), ly = -1, lc = -1, xf = -1;
  for (var cc = cB + 3 * ((P.rise || 0) + 1) + 3; cc >= cB - 8; cc--) { var x1 = HL.X(P, cc), x2 = HL.X(P, cc + 1); for (var y = Y1 - 1; y >= HL.Z(P, top); y--) if (g.m[y * gw + x1] === 55 && g.m[y * gw + x2] === MAT.EMPTY) { if (y > ly) { ly = y; lc = cc; xf = x2; } break; } }
  if (ly >= 0) for (var y = ly - 2; y <= ly; y++) if (g.m[y * gw + xf] === MAT.EMPTY) sandPlace(g, y * gw + xf, MAT.FIRE);
  g.__burnt = 0; g.__crumb = 0; g.__mended = 0; g.__H.src0 = JSON.parse(JSON.stringify(g.__H.src)); g.__H.use0 = JSON.parse(JSON.stringify(g.__H.use));
  if (ly < 0) { var pr = [], ch = {}; ch[55] = '"'; ch[MAT.STONE] = '#'; ch[MAT.SAND] = '.'; ch[MAT.EMPTY] = ' '; ch[MAT.LADDER] = 'H'; ch[MAT.DOOR] = '|';
    for (var y2 = HL.Z(P, top) - 2; y2 <= Y1 + 1; y2++) { var row = ''; for (var c2 = cB - 10; c2 <= cB + 3 * ((P.rise || 0) + 1) + 8; c2++) { var m2 = g.m[y2 * gw + HL.X(P, c2)]; row += ch[m2] != null ? ch[m2] : (SOLID[m2] ? ':' : '~'); } pr.push(row); } g.__litProf = pr; }
  return JSON.stringify(ly < 0 ? null : [lc, Y1 - ly]); })()`));
out.burn.prof = JSON.parse(E(`JSON.stringify(g.__litProf || null)`));
h.step(400);
out.burn.t400 = Object.assign(JSON.parse(E(census)), JSON.parse(E(`JSON.stringify({ burnt: g.__burnt, crumb: g.__crumb })`)));
out.burn.mend = [];
for (let k = 1; k <= 40; k++) { h.step(600); E(`g.__step()`); const c = JSON.parse(E(census)); if (k % 5 === 0) out.burn.mend.push(Object.assign({ t: k * 600 }, c)); if (c.done && E(`g.__mended || 0`) > 0) { out.burn.mendedAt = k * 600 + 400; out.burn.end = c; break; } }
out.burn.src = JSON.parse(E(`JSON.stringify({ src: g.__H.src, src0: g.__H.src0, use: g.__H.use, use0: g.__H.use0, hauls: g.__H.hauls })`));
/* the hand's bite: a 5 x 5 block out of the last ground stage's tread and what is under it, lifted away */
h.step(1200);
E(`bSite(g, g.__whole).stock = {}; g.__mended = 0; g.__H.src0 = JSON.parse(JSON.stringify(g.__H.src)); g.__H.use0 = JSON.parse(JSON.stringify(g.__H.use));`);
out.bite = JSON.parse(E(`(function(){ var HL = g.__HL, P = g.__P, Zn = HL.Z(P, P.n), c0 = 3 + 20 * (P.n - 1), R = { cells: {} };
  for (var u = 9; u <= 13; u++) for (var y = Zn; y <= Zn + 4; y++) { var x = HL.X(P, c0 + u), i = y * g.gw + x, m = g.m[i]; if (m === MAT.EMPTY) continue; R.cells[m] = (R.cells[m] || 0) + 1; heatVanish(g, i); }
  R.before = { Hs: g.__H.sand, Hst: g.__H.stone, rubble: g.rubble }; return JSON.stringify(R); })()`));
out.bite.mend = [];
for (let k = 1; k <= 40; k++) { h.step(600); E(`g.__step()`); const c = JSON.parse(E(census)); if (k % 5 === 0) out.bite.mend.push(Object.assign({ t: k * 600 }, c)); if (c.done && E(`g.__mended || 0`) > 0) { out.bite.mendedAt = k * 600; out.bite.end = c; break; } }
out.bite.src = JSON.parse(E(`JSON.stringify({ src: g.__H.src, src0: g.__H.src0, use: g.__H.use, use0: g.__H.use0, hauls: g.__H.hauls })`));
out.fail2 = JSON.parse(E(`JSON.stringify(g.__fail)`));
out.diag = JSON.parse(E(`(function(){ var W = bSite(g, g.__whole), HL = g.__HL, P = g.__P, ex = [];
  W.plan.forEach(function(e){ if (bOk(g, e) || e.foot) return; ex.push([(e.i % g.gw - HL.X(P, 0)) * P.b, P.Y1 - ((e.i / g.gw) | 0), e.part, e.v, g.m[e.i], e.ph, bFree(g, e) ? 1 : 0, bSupported(g, e) ? 1 : 0, e.letBe > g.tick ? 1 : 0]); });
  var ws = g.peasants.filter(function(q){ return !q.dead && q.task && q.task.site === W.id; }).map(function(q){ return [Math.round((q.x - HL.X(P, 0)) * P.b), Math.round(P.Y1 - q.y), q.task.idle, q.task.t]; });
  var nx = bNext(g, W, null);
  return JSON.stringify({ ex: ex.slice(0, 12), ws: ws, next: nx ? [(nx.i % g.gw - HL.X(P, 0)) * P.b, P.Y1 - ((nx.i / g.gw) | 0), nx.part] : null, fails: g.__fail }); })()`));
out.deadEnd = dead(); out.tEnd = E(`g.tick`);
console.log(JSON.stringify(out));
// (diag: what is still not right on the hill)
