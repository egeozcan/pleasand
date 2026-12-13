/* A visiting peddler and the cart. The wheels follow the ground a column at a time. */
"use strict";

interface Game { trader?: Trader; traderDue?: number; traderLastSide?: number; traderLastVisit?: number; }
interface Peasant { tradedWith?: number; market?: MarketPlan; }
type TradeWare = "fish" | "boards" | "coal" | "glass" | "ore";
type TradeMoney = "gold" | "logs" | "boards" | "salt" | "stone";
interface MarketPlan {
  visit: number; asked: TradeWare; want: TradeWare;
  purse?: TradeMoney;  /* exactly one bundle at TRADE_PRICE, already removed from loose stock */
}
interface Trader {
  id: number; x: number; y: number; dir: number; homeDir: number; stop: number;
  phase: "arriving" | "open" | "leaving"; closeAt: number; blockedAt: number;
  stock: Record<Exclude<TradeWare, "ore">, number> & { ore?: number }; takings: Partial<Record<TradeMoney, number>>; extra?: TradeWare;
}
var TRADER_VISITS = true;   /* the harness replays older recordings with their original visitors */
var TRADER_REQUESTS = true;
var TRADER_FIRST = 3600, TRADER_RETURN = 3600, TRADER_STAY = 2700, TRADER_STRANDED = 900;
var TRADE_WARES: TradeWare[] = ["fish", "boards", "coal", "glass", "ore"];
var TRADE_BUNDLE = { fish: 1, boards: 2, coal: 1, glass: 1, ore: 1 };
var TRADE_MONEY: TradeMoney[] = ["gold", "stone", "salt", "boards", "logs"];
var TRADE_PRICE = { gold: 0.25, logs: 1, boards: B_BOARDS, salt: 4, stone: 8 };
var TRADE_COLOR = "#72daca";

/* The road can end half a valley from the village. Leave time to walk
   round a pond as well as across the flats, up to 75 seconds in all. */
function traderStay(g: Game) {
  return TRADER_STAY + (VILLAGE_PASTIMES ? Math.min(1800, Math.max(0, g.gw - VIEW_GW) * 3) : 0);
}
function traderReset(g: Game) {
  delete g.trader;
  delete g.traderLastSide;
  delete g.traderLastVisit;
  g.traderDue = g.tick + TRADER_FIRST;
}

/* A wheel needs firm ground and the load needs headroom. The cart can ford two cells of water.
   Trees and shrubs are part of the background here, as they are for a walking villager. */
function cartFloor(g: Game, x: number, near: number, step: number) {
  for (var y = Math.max(10, near - step); y <= Math.min(g.gh - 2, near + step); y++) {
    if (!pBody(g, x, y + 1)) continue;
    if (LIQUID[pCell(g, x, y - 2)]) return -1;
    for (var h = 0; h <= 10; h++) {
      if (pBody(g, x, y - h) || pCell(g, x, y - h) === MAT.DOOR) return -1;
    }
    return y;
  }
  return -1;
}
function cartRoad(g: Game, x: number, near: number) {
  if (x < 0 || x >= g.gw) return -1;
  var y = cartFloor(g, x, near, 2);
  if (y < 0) return -1;
  for (var dx = -3; dx <= 3; dx++) {
    if (!dx || x + dx < 0 || x + dx >= g.gw) continue;
    if (cartFloor(g, x + dx, y, 3) < 0) return -1;
  }
  return y;
}

/* Walk each road once when the cart is due. A nearby villager with something to spend makes a better
   stop, but a trader still visits a poor valley. Equal roads take turns. */
function traderArrival(g: Game): Trader | null {
  var people = g.peasants.filter(p => !p.dead && p.state !== "space");
  if (!people.length) return null;
  var customers = people.map(p => ({ x: p.x, y: p.y, purse: !!p.market?.purse || tradePayment(p, "fish") != null }));
  var best = null, first = -(g.traderLastSide || -1);
  for (var dir of [first, -first]) {
    var edge = dir > 0 ? 0 : g.gw - 1;
    /* A bridge or an overhang at the edge might have a better road underneath it. */
    for (var row = 10; row < g.gh - 1; row++) {
      if (!pBody(g, edge, row + 1) || pBody(g, edge, row) || cartRoad(g, edge, row) !== row) continue;
      var road = traderStop(g, edge, row, dir, customers);
      if (!best || road.score < best.score) best = { x: edge, y: row, dir: dir, ...road };
    }
  }
  if (!best) return null;
  /* The cargo was packed outside the valley. An empty visit needn't change its weather or villagers' dice. */
  var dice = rngMake(g.tick + 31 * best.y + 137 * best.stop);
  var load = Math.floor(dice.random() * 3);
  var cart: Trader = { x: best.x, y: best.y, dir: best.dir, stop: best.stop, id: g.tick, homeDir: -best.dir, phase: "arriving",
    closeAt: g.tick + 3 * Math.abs(best.stop - best.x) + traderStay(g), blockedAt: -1,
    stock: { fish: 4 + load, boards: (4 - load) * TRADE_BUNDLE.boards,
      coal: 2 + Math.floor(dice.random() * 4), glass: 2 + Math.floor(dice.random() * 4) }, takings: {} };
  if (MINERAL_SUPPLY && g.know.smelt && g.sites.some(mWorkingFurnace)) cart.stock.ore = 2;
  if (TRADER_REQUESTS && g.traderLastVisit != null) traderPack(cart, people, g.traderLastVisit);
  return cart;
}
function traderPack(t: Trader, people: Peasant[], lastVisit: number) {
  var votes = { fish: 0, boards: 0, coal: 0, glass: 0, ore: 0 };
  for (var p of people) if (p.market?.visit === lastVisit && t.stock[p.market.asked] != null) votes[p.market.asked]++;
  var wanted = TRADE_WARES.reduce((a, b) => votes[b] > votes[a] ? b : a);
  if (!votes[wanted]) return;
  var donor = TRADE_WARES.filter(r => r !== wanted && t.stock[r] != null).reduce((a, b) =>
    t.stock[b] / TRADE_BUNDLE[b] > t.stock[a] / TRADE_BUNDLE[a] ? b : a);
  if (t.stock[donor] < 2 * TRADE_BUNDLE[donor]) return;
  t.stock[donor] -= TRADE_BUNDLE[donor];
  t.stock[wanted] += TRADE_BUNDLE[wanted]; t.extra = wanted;
}
function traderStop(g: Game, edge: number, row: number, dir: number, customers: { x: number; y: number; purse: boolean }[]) {
  var score = Infinity, stop = edge;
  for (var x = edge; x >= 0 && x < g.gw; x += dir) {
    row = cartRoad(g, x, row);
    if (row < 0) break;
    for (var p of customers) {
      var distance = Math.abs(p.x - x) + 2 * Math.abs(p.y - row);
      var cost = Math.max(0, distance - 8) + (p.purse ? 0 : 42) + Math.abs(x - edge) / (g.gw * 2);
      if (cost < score) { score = cost; stop = x; }
    }
  }
  return { score: score, stop: stop };
}
function traderCanExit(g: Game, t: Trader, dir: number) {
  var y = t.y;
  for (var x = t.x + dir; x >= 0 && x < g.gw; x += dir) {
    y = cartRoad(g, x, y);
    if (y < 0) return false;
  }
  return true;
}
function traderLeave(t: Trader) {
  t.phase = "leaving"; t.dir = t.homeDir; t.blockedAt = -1;
}
function traderGone(g: Game, stranded: boolean) {
  feed(g, stranded ? "the road stayed blocked. the peddler has gone" : "the peddler rolled out of the valley", TRADE_COLOR, "trader", g.trader.x);
  if (TRADER_REQUESTS) g.traderLastVisit = g.trader.id;
  delete g.trader;
  g.traderDue = g.tick + (VILLAGE_PASTIMES ? TRADER_RETURN : 5400);
}
function traderStep(g: Game) {
  if (!TRADER_VISITS) return;
  var t = g.trader;
  if (TRADER_REQUESTS && g.tick % 60 === 0 && (!t || t.phase === "leaving")) {
    for (var p of g.peasants) traderSave(g, p);
  }
  if (!t) {
    if (g.traderDue == null) g.traderDue = g.tick + TRADER_FIRST;  /* older saves */
    if (g.tick < g.traderDue) return;
    t = traderArrival(g);
    if (!t) { g.traderDue = g.tick + 300; return; }
    g.trader = t; g.traderLastSide = t.dir;
    feed(g, "a peddler rolled in from the " + (t.dir > 0 ? "west" : "east"), TRADE_COLOR, "trader", t.x);
  }
  if (g.tick % 3) return;
  var y = cartRoad(g, t.x, t.y);
  if (y < 0) {
    /* Ground taken out from under the axle: settle back down as the cart waits. */
    if (t.y < g.gh - 2 && !pBody(g, t.x, t.y + 1) && !pBody(g, t.x, t.y)) t.y++;
    if (t.phase !== "leaving") {
      if (g.tick < t.closeAt) return;  /* a shower can swamp the wheels for a few ticks */
      traderLeave(t);
    }
  } else {
    t.y = y;
    if (t.phase === "open") {
      if (g.tick < t.closeAt && TRADE_WARES.some(r => t.stock[r] >= TRADE_BUNDLE[r])) {
        if (g.tick % 60 === 0) traderInvite(g);
        return;
      }
      traderLeave(t);
    }
    var next = t.x + t.dir, row = cartRoad(g, next, y);
    if (t.phase === "arriving" && (t.x === t.stop || row < 0)) {
      t.phase = "open"; t.closeAt = g.tick + traderStay(g);
      feed(g, t.extra ? "the peddler brought extra " + tradeName(t.extra) + ", just as the village asked" :
        "the peddler put up the awning. salt fish and supplies for sale", TRADE_COLOR, "trader", t.x);
      return;
    }
    if (next < 0 || next >= g.gw) { traderGone(g, false); return; }
    if (row >= 0) { t.x = next; t.y = row; t.blockedAt = -1; return; }
    if ((t.blockedAt < 0 || g.tick % 60 === 0 || g.tick - t.blockedAt >= TRADER_STRANDED) && traderCanExit(g, t, -t.dir)) {
      t.dir = -t.dir; t.blockedAt = -1; return;
    }
  }
  if (t.blockedAt < 0) t.blockedAt = g.tick;
  if (g.tick - t.blockedAt >= TRADER_STRANDED) traderGone(g, true);
}

function tradeLumber(r: TradeMoney) { return r === "boards" || r === "logs"; }
function tradeLoose(p: Peasant, r: TradeMoney) {
  if ((r === "stone" && p.rubble) || (tradeLumber(r) && (p.hlWood || p.hlChop))) return 0;
  return p[r] || 0;
}
function tradePayment(p: Peasant, ware: TradeWare) {
  for (var r of TRADE_MONEY) {
    if (ware === "boards" && tradeLumber(r)) continue;
    if (tradeLoose(p, r) + 1e-8 >= TRADE_PRICE[r]) return r;
  }
  return null;
}
function traderSave(g: Game, p: Peasant) {
  var plan = p.market;
  if (!plan || plan.purse || p.dead || p.state !== "walk" || p.fire || p.panic || p.sleep || p.stun ||
      p.hunger > P_HUNGRY || p.cold >= SHELTER_COLD || p.task?.site || p.task?.winterFire || p.task?.kind === "camp") return;
  for (var r of TRADE_MONEY) {
    /* Keep a working log (three in winter), a board, salt for a fish, and stone for repairs. */
    var keep = r === "logs" && isWinter(g) ? 3 : r === "gold" ? 0 : 1;
    if (tradeLoose(p, r) + 1e-8 < TRADE_PRICE[r] + keep) continue;
    if (plan.want === "boards" && tradeLumber(r)) plan.want = "fish";
    plan.purse = r;
    p[r] = Math.max(0, p[r] - TRADE_PRICE[r]);
    var amount = tradeAmount(TRADE_PRICE[r], r), want = tradeName(plan.want);
    pSay(g, p, amount + " for " + want + " next time.", true);
    feed(g, p.name + " set aside " + amount + " for the peddler's " + want, TRADE_COLOR, "purse", p);
    return;
  }
}
/* Needs are listed in the order an uncommitted customer would ask for them. */
function tradeNeeds(g: Game, p: Peasant) {
  var needs: Partial<Record<TradeWare, number>> = {};
  var hungry = p.hunger > P_HUNGRY;
  var regular = p.market && (p.market.purse || p.market.visit !== g.trader?.id);
  var fish = (hungry ? L_POCKET.fish : regular ? 2 : 1) - (p.fish || 0);
  if (hungry && fish > 0) needs.fish = fish;
  if (p.hunger > P_HUNGRY * 2) return needs;
  if (bWood(p) < 1 && bWoodWanted(g, p)) needs.boards = 8 - bHas(p, "wood");
  var furnace = mSites(g, "furnace", true)[0];
  if (furnace) {
    var glass = Math.min(lGlassShort(g, furnace), L_POCKET.glass - (p.glass || 0));
    if (glass >= 1) needs.glass = glass;
    var coal = 4 - (p.coal || 0) - (furnace.stock?.coal || 0);
    /* Buy the other half of a bar before topping up fuel. A customer
       only gets one turn, and another customer's ore counts too. */
    var ore = 0;
    if (MINERAL_SUPPLY && g.know.smelt && mWorkingFurnace(furnace) && mFurnaceTrip(g, furnace, p)) {
      var supply = mFurnaceSupply(g, furnace, true);
      ore = Math.min(M_POCKET.ore - (p.ore || 0), mBarShort(g, furnace) - supply.ore);
      if (ore >= 1 && supply.coal >= 1) needs.ore = ore;
    }
    if (coal >= 1) needs.coal = coal;
    if (ore >= 1 && !needs.ore) needs.ore = ore;
  }
  if (fish > 0) needs.fish = fish;
  return needs;
}
function tradeQuote(t: Trader, p: Peasant, ware: TradeWare, want: number) {
  var size = TRADE_BUNDLE[ware];
  if (!(want >= size && t.stock[ware] >= size)) return null;
  var purse = p.market?.purse;
  var saved = !!purse && !(ware === "boards" && tradeLumber(purse));
  var pay = saved ? purse : tradePayment(p, ware);
  if (!pay) return null;
  var lots = Math.floor(Math.min(want, t.stock[ware]) / size);
  var available = tradeLoose(p, pay) + (saved ? TRADE_PRICE[pay] : 0);
  lots = Math.min(lots, Math.floor((available + 1e-8) / TRADE_PRICE[pay]), pay === "gold" ? 4 : 1);
  return { ware, count: lots * size, pay, cost: lots * TRADE_PRICE[pay], saved };
}
function traderOffer(g: Game, t: Trader, p: Peasant) {
  if (p.tradedWith === t.id || (!p.market?.purse && !tradePayment(p, "fish"))) return null;
  var needs = tradeNeeds(g, p), plan = p.market;
  if (plan?.purse) {
    if (p.hunger > P_HUNGRY) {
      var ration = tradeQuote(t, p, "fish", needs.fish);
      if (ration) return ration;
    }
    var promised = tradeQuote(t, p, plan.want, needs[plan.want]);
    if (promised) return promised;
  }
  for (var ware of Object.keys(needs) as TradeWare[]) {
    var q = tradeQuote(t, p, ware, needs[ware]);
    if (q) return q;
  }
  return null;
}
/* Villagers already at work finish their jobs. A wanderer can see the awning on the way past. */
function traderInvite(g: Game) {
  if (g.know.bucket && g.blaze.length) return;
  var t = g.trader;
  /* Let very hungry neighbours look for a meal first. pPickTask can
     still send them for fish if there's nothing within reach. */
  var nearby = g.peasants.filter(p => (!p.task || p.task.kind === "explore") &&
    (!VILLAGE_PASTIMES || p.hunger <= P_HUNGRY * 2));
  nearby.sort((a, b) => Math.abs(a.x - t.x) - Math.abs(b.x - t.x));
  for (var p of nearby) {
    if (traderShop(g, p)) { p.idle = 0; return; }
  }
  if (TRADER_REQUESTS) for (var p of nearby) {
    if (traderShop(g, p, true)) { p.idle = 0; return; }
  }
}
/* A meal in hand or a call to the bucket brigade can cut a walk short. */
function traderMustWait(g: Game, p: Peasant) {
  return VILLAGE_PASTIMES && (p.acid > 0 || (g.know.bucket && g.blaze.length > 0) ||
    (p.hunger > P_HUNGRY * 2 && (p.fish >= 1 || p.sheaves >= 1)));
}
function traderShop(g: Game, p: Peasant, enquire = false) {
  var t = g.trader;
  /* The peddler calls out when the awning goes up. Set off only while there is time to walk there. */
  var distance = TRADER_REQUESTS && t ? Math.max(5, (t.closeAt - g.tick - 24) * 0.18) : 160;
  if (!t || t.phase !== "open" || p.dead || p.state !== "walk" || p.sleep || p.fire || p.stun || p.panic ||
      p.swimming || p.climb || p.rope || p.falling || p.jumping || p.cold >= SHELTER_COLD || Math.abs(t.x - p.x) > distance || Math.abs(t.y - p.y) > (TRADER_REQUESTS ? 64 : 36) ||
      traderMustWait(g, p) || pAvoid(g, p, t.x)) return false;
  /* There's one counter. Let the rest of the village get on with its day while someone's coming. */
  if (g.peasants.some(q => {
    var job = VILLAGE_PASTIMES ? pReservedTask(q) : q.task;
    return !q.dead && q.state === "walk" && job?.kind === "trade" && job.visit === t.id;
  })) return false;
  if (enquire) {
    if (p.market?.visit === t.id || p.tradedWith === t.id || p.hunger > P_HUNGRY) return false;
    var want = Object.keys(tradeNeeds(g, p))[0];
    if (!want) return false;
    p.task = { kind: "trade", visit: t.id, ware: want, enquire: true, x: t.x, y: t.y, act: 0 };
  } else {
    var q = traderOffer(g, t, p);
    if (!q) return false;
    p.task = { kind: "trade", visit: t.id, ware: q.ware, pay: q.pay, x: t.x, y: t.y, act: 0 };
    if (q.saved) p.task.saved = true;
  }
  return true;
}
function traderReach(g: Game, t: Trader, x: number, y: number) {
  if (Math.abs(t.x - x) > 5 || Math.abs(t.y - y) > 2 || navHazard(g, x, y)) return false;
  /* Nothing solid between the two hands, even if they are only a cell apart. */
  for (var col = Math.min(x, t.x); col <= Math.max(x, t.x); col++) {
    if (pBody(g, col, y - 4) || pCell(g, col, y - 4) === MAT.DOOR) return false;
  }
  return true;
}
function traderTask(g: Game, p: Peasant, k: Task) {
  var t = g.trader;
  if (traderMustWait(g, p)) return iDone(p, true);
  if (!t || t.id !== k.visit || t.phase !== "open" || p.fire || p.panic || navHazard(g, t.x, t.y)) return iDone(p, false);
  var x = Math.floor(p.x), y = Math.floor(p.y);
  if (!traderReach(g, t, x, y)) {
    if (iWalk(g, p, k, "trade" + t.id, t.x, t.y, (X, Y) => traderReach(g, t, X, Y))) pGiveUp(g, p, t.x);
    p.idle = 0;
    return false;
  }
  p.dir = x <= t.x ? 1 : -1;
  p.pose = "eatA";
  if (++k.act < 24) return true;
  if (cartRoad(g, t.x, t.y) !== t.y) return iDone(p, false);
  if (k.enquire) {
    if (p.market?.visit === t.id || p.tradedWith === t.id || !tradeNeeds(g, p)[k.ware]) return iDone(p, false);
    traderRequest(p, t, k.ware);
    pSay(g, p, "Quarter gold? Bring " + tradeName(k.ware) + " next time.", true);
    feed(g, p.name + " asked the peddler to bring " + tradeName(k.ware) + " next time", TRADE_COLOR, "request", t.x);
    return iDone(p, true);
  }
  var q = traderOffer(g, t, p);
  if (!q || q.ware !== k.ware || q.pay !== k.pay || q.saved !== !!k.saved) return iDone(p, false);
  var looseCost = q.cost;
  if (q.saved) { delete p.market.purse; looseCost -= TRADE_PRICE[q.pay]; }
  if (looseCost > 0) p[q.pay] = Math.max(0, p[q.pay] - looseCost);
  t.takings[q.pay] = (t.takings[q.pay] || 0) + q.cost;
  t.stock[q.ware] -= q.count; p[q.ware] = (p[q.ware] || 0) + q.count;
  p.tradedWith = t.id;
  var receipt = tradeAmount(q.cost, q.pay) + " for " + tradeAmount(q.count, q.ware);
  feed(g, p.name + (q.saved ? " used their savings to trade " : " traded ") + receipt, TRADE_COLOR, "bargain", t.x);
  if (TRADER_REQUESTS) {
    var ask = (Object.keys(tradeNeeds(g, p))[0] || "fish") as TradeWare;
    traderRequest(p, t, ask);
    pSay(g, p, "Bring " + tradeName(ask) + " next time?", true);
  } else pSay(g, p, receipt, true);
  return iDone(p, true);
}
function traderRequest(p: Peasant, t: Trader, asked: TradeWare) {
  var purse = p.market?.purse;
  p.market = { visit: t.id, asked, want: purse && tradeLumber(purse) && asked === "boards" ? "fish" : asked };
  if (purse) p.market.purse = purse;
}
function tradeName(r: string) { return r === "fish" ? "salt fish" : r === "ore" ? "iron ore" : r; }
function tradeAmount(n: number, r: string) {
  var name = r === "logs" && n === 1 ? "log" : tradeName(r);
  return (n === 0.25 ? "¼" : n === 0.5 ? "½" : n === 0.75 ? "¾" : n) + " " + name;
}
function traderMood(t: Trader) {
  if (t.phase === "open") return "open for trade";
  if (t.phase === "arriving") return "rolling into the valley";
  return t.blockedAt >= 0 ? "waiting for a way out" : "heading out of the valley";
}
function traderAt(g: Game, x: number, y: number) {
  var t = g.trader;
  return t && Math.abs(x - t.x) <= 6 && y >= t.y - 11 && y <= t.y + 1 ? t : null;
}

var TRADER_PAL = pPal(["#eab65d", "#8d563a", "#e7b386", "#28232e", "#258e89", "#624634", "#474563", "#3b3234", "#86533b", "#fff4ce"]);
var TRADER_THERMAL = TRADER_PAL.map((_, i) => thermCol(i === 2 ? 37 : 30));
var CART_TIMBER = hex32("#ac754b"), CART_RIM = hex32("#4d3532"), CART_STRIPE = hex32(TRADE_COLOR), CART_CANVAS = hex32("#fff0c2");
var CART_CARGO = { fish: hex32("#83b8d5"), boards: hex32("#e2ad72"), coal: hex32("#454252"), glass: hex32("#a4dfcd"), ore: hex32("#d97642") };
function traderDraw(g: Game) {
  var t = g.trader;
  if (!t) return;
  var x = t.x, y = t.y, d = t.dir, open = t.phase === "open", thermal = g.thermal;
  var ambient = thermal ? thermCol(g.T[y * g.gw + x]) : 0;
  function dot(dx: number, dy: number, col: number) { iPut(g, x + dx * d, y + dy, thermal ? blend32(ambient, col, 0.16) : col); }
  var pal = thermal ? TRADER_THERMAL : TRADER_PAL;
  pBlit(g, P_BODY.stand, x + 3 * d, y - 6, d < 0, 0, pal, false);
  pBlit(g, P_HATS[2].spr, x + 3 * d, y - 6, d < 0, 0, pal, false);
  for (var dx = -5; dx <= 5; dx++) { dot(dx, -3, CART_TIMBER); dot(dx, -2, CART_RIM); }
  for (var wheel of [-3, 3]) {
    var col = x + d * wheel;
    var floor = col >= 0 && col < g.gw ? cartFloor(g, col, y, 3) : -1;
    var dy = floor < 0 ? 0 : floor - y;
    for (var h = -2; h <= dy - 1; h++) dot(wheel, h, CART_TIMBER);
    dot(wheel, dy, CART_RIM); dot(wheel - 1, dy - 1, CART_RIM); dot(wheel + 1, dy - 1, CART_RIM);
    dot(wheel, dy - 2, CART_RIM); dot(wheel, dy - 1, (x & 1) ? CART_TIMBER : CART_CANVAS);
  }
  /* Narrow the middle stacks to fit a sack of ore under the awning. */
  var left = -5;
  for (var r of TRADE_WARES) {
    var bundles = (t.stock[r] || 0) / TRADE_BUNDLE[r];
    var width = t.stock.ore == null || r === "fish" || r === "ore" ? 2 : 1;
    for (var h = 0; h < Math.min(3, Math.ceil(bundles / 2)); h++) {
      for (var j = 0; j < width; j++) dot(left + j, -4 - h, CART_CARGO[r]);
    }
    left += width;
  }
  if (Object.keys(t.takings).length) { dot(4, -4, CART_TIMBER); dot(5, -4, CART_CANVAS); }
  if (open) {
    for (var h = -9; h <= -4; h++) dot(-5, h, CART_TIMBER);
    for (var dx = -6; dx <= 1; dx++) {
      var stripe = ((dx + 6) & 2) ? CART_CANVAS : CART_STRIPE;
      dot(dx, -9, stripe); dot(dx, -10 + (dx === -6 || dx === 1 ? 1 : 0), stripe);
    }
  } else for (var dx = -5; dx <= -2; dx++) dot(dx, -7, (dx & 2) ? CART_STRIPE : CART_CANVAS);
}
