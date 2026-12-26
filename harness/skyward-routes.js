/* Can a villager get to a finished floor and back by steps and ladders
   alone? Two winter looks, on the ticks used in the original survey. */
"use strict";

const LOOKS = [60000, 100000];

function survey(W, g) {
  return W.navOnFoot(() => roundTrips(W, g));
}

function roundTrips(W, g) {
  const M = W.MAT, gw = g.gw;
  /* Before the great works, navStand alone allows standing on the
     bottom of a pool. A villager with their head under would swim. */
  const standing = (x, y) => W.navStand(g, x, y) === 1 && !W.pWater(g, x, y - 7);
  /* navSides labels falls of up to six rows NAV_WALK. Follow the
     walker's actual step, including any rise before the step down. */
  function step(x, from, to) {
    const up = W.pStepUp(g, x, from);
    if (up > 3) {
      const down = W.pDuckUnder(g, x, from);
      return down > 0 && from + down === to;
    }
    return from - up + W.pStepDown(g, x, from - up) === to;
  }
  const floors = g.sites.filter(s => s.kind === "deck" && s.done && !s.repair && !s.span);
  const ground = [];
  for (const s of floors) {
    if (s.below || s.lad < 0) continue;
    let foot = -1;
    for (const e of s.plan) if (e.v === M.LADDER && e.i % gw === s.lad) foot = Math.max(foot, e.i);
    if (foot >= 0 && g.m[foot] === M.LADDER && standing(s.lad, (foot - s.lad) / gw)) ground.push(foot);
  }

  /* The way down can differ from the way up. Follow only the two
     allowed moves, saving their reverse edges as we go. A walker on
     the surface of water (navStand 2) would have to swim. */
  const up = new Set(ground), back = new Set(ground), incoming = new Map();
  for (const i of up) {
    const x = i % gw, y = (i - x) / gw;
    W.navEdges(g, x, y, (nx, ny, cost, move) => {
      if (move !== W.NAV_WALK && move !== W.NAV_LADDER) return;
      if (move === W.NAV_WALK && !step(nx, y, ny)) return;
      if (!standing(nx, ny)) return;
      const j = ny * gw + nx;
      up.add(j);
      if (!incoming.has(j)) incoming.set(j, []);
      incoming.get(j).push(i);
    });
  }
  for (const i of back) for (const j of incoming.get(i) || []) back.add(j);

  function connected(s) {
    for (let x = s.xa; x <= s.xb; x++) {
      const board = s.P * gw + x;
      if (g.m[board] !== M.PLANK && g.m[board] !== M.BRICK) continue;
      /* Allow the ordinary step up over a drift on the boards. */
      for (let y = s.P - 1; y >= s.P - 4; y--) {
        if (!standing(x, y)) continue;
        if (up.has(y * gw + x) && back.has(y * gw + x)) return true;
        break;
      }
    }
    return false;
  }
  return { tick: g.tick, floors: floors.length, connected: floors.filter(connected).length };
}

function watch(h) {
  const looks = [];
  h.watch(g => {
    if (LOOKS.includes(g.tick) && h.game.isWinter(g)) looks.push(survey(h.game, g));
  }, { every: 20000, max: 1 });
  return looks;
}

function totals(runs) {
  let floors = 0, connected = 0;
  for (const r of runs) {
    if (!Array.isArray(r.winterRoutes) || r.winterRoutes.length !== LOOKS.length) return null;
    for (const [i, look] of r.winterRoutes.entries()) {
      if (look?.tick !== LOOKS[i] || !Number.isInteger(look.floors) || !Number.isInteger(look.connected) ||
          look.connected < 0 || look.connected > look.floors) return null;
      floors += look.floors;
      connected += look.connected;
    }
  }
  return { floors, connected };
}

module.exports = { survey, watch, totals };
