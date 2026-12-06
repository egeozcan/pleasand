// game-scope: village-wide economy counters, the same with and without the hill (P1-4)
module.exports = String.raw`(function(){
var M = g.__M = { plan: {}, dur: { house: [], storey: [], deck: [] }, unstone: 0, renoStart: 0, renoDone: 0, homelessT: 0, brick: 0 };
(function(){ var o = bNew; bNew = function(g, kind){ var s = o.apply(this, arguments); if (s && M.dur[kind]) M.plan[s.id] = [kind, g.tick]; return s; }; })();
(function(){ var o = bUnstone; bUnstone = function(){ M.unstone++; return o.apply(this, arguments); }; })();
(function(){ var o = mRenovate; mRenovate = function(g, p){ var t0 = g.renoT; var r = o.apply(this, arguments); if (g.renoT !== t0) M.renoStart++; return r; }; })();
g.__mstep = function(){
  Object.keys(M.plan).forEach(function(id){ var s = bSite(g, +id); if (!s) { delete M.plan[id]; return; } if (s.done) { M.dur[M.plan[id][0]].push(g.tick - M.plan[id][1]); (M.list || (M.list = [])).push([M.plan[id][0], s.x0, M.plan[id][1], g.tick]); delete M.plan[id]; } });
  g.sites.forEach(function(s){ if (s.redo && !s.done) s.__rs = 1; else if (s.__rs && s.done) { s.__rs = 0; M.renoDone++; } });
  g.peasants.forEach(function(q){ if (!q.dead && !bHome(g, q)) M.homelessT += 600; });
  M.idleT = (M.idleT || 0); M.hungryT = (M.hungryT || 0); g.peasants.forEach(function(q){ if (q.dead) return; if (!q.task && !q.sleep) M.idleT += 600; if (q.hunger > P_HUNGRY) { M.hungryT += 600; var kk = q.task ? q.task.kind + (q.task.site && bSite(g, q.task.site) && bSite(g, q.task.site).hill ? '@hill' : '') : (q.sleep ? 'zz' : '-'); M.hBy = M.hBy || {}; M.hBy[kk] = (M.hBy[kk] || 0) + 600; } M.popT = (M.popT || 0) + 600; });
  if (g.tick % 30000 < 600) { (M.ser || (M.ser = [])).push([g.tick, M.hungryT, M.popT, g.peasants.filter(function(q){ return !q.dead; }).length, g.peasants.length]); }
  M.won = M.won || {}; g.sites.forEach(function(s){ if (!s.wonder) return; var w = M.won[s.id] || (M.won[s.id] = [s.kind, g.tick, null]); if (s.done && w[2] == null) w[2] = g.tick; });
};
g.__mout = function(){ var r = { popT: M.popT, hBy: M.hBy, ser: M.ser, born: g.peasants.length, idleT: M.idleT, hungryT: M.hungryT, won: Object.keys(M.won || {}).map(function(k){ return M.won[k]; }), list: M.list || [], unstone: M.unstone, renoStart: M.renoStart, renoDone: M.renoDone, homelessT: M.homelessT, open: Object.keys(M.plan).length, dead: g.peasants.filter(function(q){ return q.dead; }).length };
  Object.keys(M.dur).forEach(function(k){ var a = M.dur[k]; r[k] = [a.length, a.length ? Math.round(a.reduce(function(x, y){ return x + y; }, 0) / a.length) : null]; }); return JSON.stringify(r); };
})();`;
