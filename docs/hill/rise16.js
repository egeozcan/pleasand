// node rise10.js SEED GW: v10 geometry (one step). every stage, then rises to the bound, laid cell by cell with the code's
// bFree/bSupported and the real pather (HL.build); then the mending check on the finished hill: for every cell, a spot
// the village gets to, within the reach its entry has (ru/rd), other than the cell itself
const { open } = require("/Users/egecan/Code/pleasand/harness");
const seed = +process.argv[2], gw = +process.argv[3] || 1088;
const h = open({ seed, gw });
h.eval(`g.__lost=0; (function(){ var o=mMine; mMine=function(g,s,e,p){ var r=M_YIELD[g.m[e.i]]; if(r==="stone" && (p.stone||0)>=M_POCKET.stone) g.__lost++; return o.apply(this,arguments); }; })();`);
h.eval(require(process.env.GEOM || "./geom11.js"));
let t = 0, P = null;
while (t < 90000 && !P) { h.step(1000); t += 1000;
  if (h.eval(`g.know.dig && g.know.mine && g.__lost >= 24`)) { const r = JSON.parse(h.eval(`JSON.stringify(g.__HL.find(1))`)); if (r) P = r; } }
if (process.env.WIN) { const w = JSON.parse(require("fs").readFileSync(process.env.WIN, "utf8")).P; P = JSON.parse(h.eval(`(function(){ var w = ${JSON.stringify(w)}, gy = []; for (var c = 0; c < w.W; c++) gy.push(mGround(g, w.x0 + c)); return JSON.stringify({ x0: w.x0, W: w.W, gy: gy, b: w.b, Y1: w.Y1, n: 1, R: w.R, clear: 0, cl: [] }); })()`)); }
if (!P) { console.log(JSON.stringify({ seed, none: t })); process.exit(0); }
console.log(h.eval(`(function(){ var HL = g.__HL, P = ${JSON.stringify(P)}, st = HL.start(P), R = { t: ${t}, x0: P.x0, top: HL.top(P), stages: [] }, all = {};
  function keep(E){ E.forEach(function(e){ all[e.i] = e; }); }
  for (var s = 1; s <= R.top; s++) { keep(HL.stage(P, s)); var b = HL.build(P, s, st); R.stages.push([s, b.cells, b.bad.length ? b.bad.slice(0, 2) : 0]); }
  g.rubble = +(process.env.RUBBLE || 2000); for (var k = 0; k < 10; k++) { if (!HL.riseOk(P)) { R.stop = HL.why; break; } P.rise = (P.rise || 0) + 1; var s = HL.top(P); keep(HL.stage(P, s)); var b = HL.build(P, s, st); R.stages.push(["rise" + P.rise, b.cells, b.bad.length ? b.bad.slice(0, 2) : 0]); }
  R.summit = P.Y1 - HL.Z(P, HL.top(P));
  /* mending: each built cell, taken out, and a flood from the village with it out */
  var M = { cells: 0, bad: {}, badAt: [] }, F0 = HL.flood(st.x, st.y);
  Object.keys(all).forEach(function(k){ var e = all[k]; if (e.v === MAT.EMPTY || e.part === "clear") return; if (g.m[e.i] !== e.v) return; M.cells++;
    var keepM = g.m[e.i]; g.m[e.i] = MAT.EMPTY; var r = HL.canReach(F0, e); g.m[e.i] = keepM;
    if (!r) { var key = e.part + ":" + e.v; M.bad[key] = (M.bad[key] || 0) + 1; if (M.badAt.length < 6) M.badAt.push([e.part, (e.x - HL.X(P, 0)) * P.b, P.Y1 - e.y]); } });
  R.mend = M;
  var bur = 0; Object.keys(all).forEach(function(k){ var i = +k; if (g.m[i] !== MAT.TURF) return; if (!AIRY[g.m[i-1]] && !AIRY[g.m[i+1]] && !AIRY[g.m[i-g.gw]] && !AIRY[g.m[i+g.gw]]) bur++; }); R.buried = bur;
  var cnt = {}; Object.keys(all).forEach(function(k){ var e = all[k]; if (g.m[e.i] !== e.v) return; var n = e.v === MAT.STONE ? 'stone' : e.v === MAT.TURF ? 'turf' : e.v === MAT.LADDER ? 'ladder' : e.v === MAT.DOOR ? 'door' : 'x'; cnt[n] = (cnt[n]||0)+1; }); R.cells = cnt;
  var ch = {}; ch[MAT.EMPTY]=' '; ch[MAT.STONE]='#'; ch[MAT.TURF]='"'; ch[MAT.LADDER]='H'; ch[MAT.DOOR]='|'; ch[MAT.SAND]='.';
  var prof = [], cm = HL.mouthK(P) + 4; for (var y = HL.Z(P, HL.top(P)) - 1; y <= P.Y1 + 1; y++) { var r = ''; for (var c = -2; c <= cm; c++) { var m = g.m[y*g.gw + HL.X(P, c)]; r += ch[m] != null ? ch[m] : (SOLID[m] ? ':' : ' '); } prof.push(r); } R.prof = prof;
  return JSON.stringify(R); })()`));
