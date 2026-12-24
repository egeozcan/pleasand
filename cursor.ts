/* =====================================================================
   PLEASAND  --  cursor.ts

   CURSOR, at the top of the picker: the one brush that paints nothing.
   drag the field and the view goes along the valley; click somebody, or
   something they built, and a card says how they are doing, what they
   are carrying, what they want. and on the card, if you like, something
   to do about it: feed them, set them on fire, strike them down; put
   the thing up all at once, set it alight, knock it down.

   whatever it does, it does through the village's own ways: the dead
   are mourned and get a cross, a fire is fought, a ruin is a ruin. and
   it is the sky that does it, as far as they can tell: the same sky
   whose hand lifts the ground (hand.ts), and they keep the one ledger
   of it. smite them and they fear the sky; feed them and they leave
   something out for it.

   what is selected is the village's business only through what is done
   to it. a click on the card, or on the field, is turned into an act
   ("cur:smite:p:17") at the press, and that is what is journalled and
   replayed: never where the card happened to be on the screen.
   ===================================================================== */
"use strict";

/* (what this file keeps in g: none of it saved, none of it the village's) */
interface Game {
  cur?: any; curGone?: any; curFollow?: boolean; curFollowX?: number; curFollowJ?: number; curGrab?: any; curCard?: any;
  curArm?: any; curAll?: boolean; curCorner?: number; curCornerT?: number; curHover?: any;
}
interface Peasant { deedT?: any; handLook?: number; }
interface Site { sky?: number; curBy?: string; of?: any; prio?: boolean; }

var CUR_SEE = 40;      /* how far off somebody sees what the sky does, and has an opinion about it */
var CUR_CLICK = 3;     /* moved less than this (game pixels) between press and release: a click, not a drag */
var CUR_W = 150, CUR_PAD = 4, CUR_TITLE = 11, CUR_LH = 8, CUR_BH = 10, CUR_BGAP = 2;
var CUR_CH = 3.62;     /* how wide a character of the card's 6px type is (the UI font is monospaced) */
var CUR_ARM = 2;       /* seconds a DESTROY waits for its second press */

/* the sky's deeds, in the hand's own ledger (hand.ts H_DEEDS: [their feel, the village's kind, its cruel]). the feel is
   booked here, on whoever it concerns (curBook): handDeed books the village's */
(function (D: any) { D.smote = [0, 0, 3]; D.burned = [0, 0, 2]; D.blessed = [0, 2, 0]; D.razed = [0, 0, 2]; D.raised = [0, 1, 0]; D.stocked = [0, 1, 0]; })(H_DEEDS);

(P_DEATH as any).smite = ["{n} was struck down from above", "{n} angered the sky", "{n} was smitten. nobody knows what for",
                 "{n} looked up at the wrong moment", "{n} was singled out"];
(D_DEATH as any).smite = ["a duck was struck down from above. feathers everywhere", "the sky took a dislike to a duck", "a duck was smitten. quack"];
P_SAY.curEye = ["IT'S LOOKING AT ME", "what? WHAT?", "I didn't do anything", "not me. not me", "stop looking"];
P_SAY.curWave = ["hello up there!", "it's looking! hello!", "*waves*", "hi, sky"];
P_SAY.curLook = ["hm?", "did the sky just…", "funny feeling", "is somebody there?"];
P_SAY.curSmote = ["THE SKY!", "what did they DO", "don't look up. don't look up", "it was the SKY", "OH NO"];
P_SAY.curBless = ["I feel wonderful", "was that you?", "THANK YOU, SKY", "full. warm. lovely", "I could do anything"];
P_SAY.curMiracle = ["it just… went up", "I only blinked", "SKY?", "who built that", "that wasn't there before"];
P_SAY.curRazed = ["it just fell DOWN", "I was IN that", "…my bed", "the SKY did that", "why the house"];
P_SAY.curStocked = ["where did all THAT come from", "the sky delivers", "who left this here?", "well. it's here now", "back to work, then"];
P_ACHIEVE.skyown = ["THE SKY'S OWN", "a great work, put up all at once. the village was not consulted"];

/* -------------------------------------------------------------------
   WHAT IS SELECTED
   ------------------------------------------------------------------- */
function curOn(g: Game) { return curPick(g).tool === "cursor"; }
/* the selected thing, looked up by its id afresh: a living peasant (in space too), a living duck, a site. null if gone */
function curGet(g: Game): any {
  var c = g.cur, k;
  if (!c) return null;
  if (c.k === "p") { for (k = 0; k < g.peasants.length; k++) if (g.peasants[k].id === c.id && !g.peasants[k].dead) return g.peasants[k]; return null; }
  if (c.k === "d") { for (k = 0; k < g.ducks.length; k++) if (g.ducks[k].id === c.id && !g.ducks[k].dead) return g.ducks[k]; return null; }
  if (c.k === "t") return g.trader && g.trader.id === c.id ? g.trader : null;
  return bSite(g, c.id);
}
/* what a click at the world's (x, y) would pick: a peasant, a duck, or the smallest of their works near enough to it */
function curHit(g: Game, x: number, y: number) {
  var p = peasantAt(g, x, y, 2);
  if (p) return { k: "p", id: p.id };
  var d = duckAt(g, x, y, 2);
  if (d) return { k: "d", id: d.id };
  var t = traderAt(g, x, y);
  if (t) return { k: "t", id: t.id };
  var s = curSiteAt(g, Math.floor(x), Math.floor(y));
  return s ? { k: "s", id: s.id } : null;
}
/* the site whose box holds (x, y) and one of whose planned cells, dug-out ones included (a house's room), is within two
   cells of it: the smallest. (not g.bmark: that marks the filled cells only) */
function curSiteAt(g: Game, x: number, y: number) {
  var best = null, ba = 1e18, gw = g.gw, k, n, raised = false;
  for (k = 0; k < g.sites.length; k++) {
    var s = g.sites[k];
    if (s.garden && x >= s.hx0 && x <= s.hx0 + 10 && y >= s.P - 6 && y < s.P) return s;
    if (s.x0 == null || !s.plan || !bOverlaps(s, x - 1, y - 1, x + 1, y + 1)) continue;
    if (s.platform) raised = true;
    var area = (s.x1 - s.x0 + 1) * (s.y1 - s.y0 + 1);
    if (s.loft && x >= s.hx0 && x <= s.hx0 + 10 && y >= s.P - 11 && y < s.P) return s;
    if (area >= ba) continue;
    for (n = 0; n < s.plan.length; n++) {
      var i = s.plan[n].i, ex = i % gw, ey = (i / gw) | 0;
      if (Math.abs(ex - x) <= 2 && Math.abs(ey - y) <= 2) { best = s; ba = area; break; }
    }
  }
  /* A post can end right at a roof. Prefer the actual cell under
     the pointer over a smaller neighbouring building. */
  if (raised && bMarked(g, x, y)) {
    var at = y * gw + x;
    for (var site of g.sites) if (bOverlaps(site, x, y, x, y) && site.plan?.some(e => e.i === at && e.v !== MAT.EMPTY)) return site;
  }
  return best;
}
function curName(g: Game, c, t) {
  if (!t) return "";
  if (c.k === "p") return t.name;
  if (c.k === "d") return t.baby ? "DUCKLING" : t.kind.name;
  if (c.k === "t") return "PEDDLER";
  var l = bLabel(t);
  return l.toUpperCase();
}

/* -------------------------------------------------------------------
   INPUT
   ------------------------------------------------------------------- */
/* a press on the field with CURSOR picked. the left button takes hold of the view (or is a click, if it never moves);
   the right one lets go of what was selected */
function curPress(g: Game) {
  /* (and any but the left one is used up till it is let go: a brush picked meanwhile by its key does not erase with it) */
  if (g.btn === 2) { curDo(g, "cur:sel:none"); g.eaten = 1; return; }
  if (g.btn !== 0) { g.eaten = 1; return; }
  g.camT = g.camX;   /* (a view gliding is caught where it is) */
  if (g.curFollow) g.curFollowX = g.camT;   /* (and that is not a hand taking the view from FOLLOW: a drag is) */
  g.curGrab = { x: g.mx, y: g.my, cam: g.camX, moved: false, hist: [] };
  CAM_HELD = true;
}
/* while it is held: past CUR_CLICK it is a drag, and the picture stays under the hand. (before camStep, each update) */
function curDrag(g: Game) {
  var d = g.curGrab;
  if (!d) return;
  if (!g.down) { curRelease(g); return; }
  /* (another brush picked while it is held, by a key: the press was CURSOR's, and is used up, painting nothing) */
  if (!curOn(g)) { curRelease(g, ""); g.eaten = 1; return; }
  curMoved(g, d);
  if (!d.moved) return;
  var was = g.camX;
  if (camMax(g) > 0) g.camX = g.camT = clamp(d.cam - (g.mx - d.x) / CELL, 0, camMax(g));
  /* (how fast it was going, by the update, not the clock: a fling replays as it was flung) */
  d.hist.push(g.camX - was);
  if (d.hist.length > 5) d.hist.shift();
}
/* past CUR_CLICK from the press, it is a drag. (asked at the let-go too: a hand that went past it and let go before the
   next update dragged) */
function curMoved(g: Game, d) {
  if (!d.moved && (Math.abs(g.mx - d.x) > CUR_CLICK || Math.abs(g.my - d.y) > CUR_CLICK)) { d.moved = true; g.curFollow = false; }
  return d.moved;
}
/* what letting go will do, as an act ("" for nothing to journal): a click selects, a drag is only the view */
function curReleaseAct(g: Game) {
  var d = g.curGrab;
  if (!d || curMoved(g, d) || !curOn(g)) return "";   /* (another brush picked since the press: nothing) */
  /* (from where the hand is on the screen now: one screen wide, g.cx is from the last update) */
  var h = curHit(g, (g.mx - PANEL) / CELL + (g.camI || 0), (g.my - PLAY_Y) / CELL);
  return h ? "cur:sel:" + h.k + ":" + h.id : "cur:sel:none";
}
function curRelease(g: Game, act?: string) {
  var d = g.curGrab;
  if (!d) return;
  if (act == null) act = curReleaseAct(g);
  /* (a drag let go before the update that would have moved the view: the view goes where the hand let go) */
  if (curMoved(g, d) && camMax(g) > 0) g.camX = g.camT = clamp(d.cam - (g.mx - d.x) / CELL, 0, camMax(g));
  g.curGrab = null; CAM_HELD = false;
  if (d.moved) {
    /* (let go moving: it glides on. camStep's glide; camJournal once it is still) */
    var v = 0, n = d.hist.length;
    for (var k = 0; k < n; k++) v += d.hist[k];
    v = n ? v / n : 0;
    if (Math.abs(v) > 0.4) g.camT = clamp(g.camX + v * 14, 0, camMax(g));
    else camJournal(g);
    return;
  }
  if (act) curDo(g, act);
}
/* the card, and where a press on it lands: (x, y) on the screen */
function curIn(g: Game, x: number, y: number) {
  var C = g.curCard;
  /* (under MORE's flyout, or the touch panel's box of brushes and its buttons, it is theirs: touch.ts) */
  if (tuiOn() && (TUI.open || TUI.pan || tpIn(x, y))) return false;   /* (and PAN on: a finger on the field is the view's) */
  return !!C && x >= C.x && x < C.x + C.w && y >= C.y && y < C.y + C.h && !moreIn(g, x, y);
}
function curBtnAt(g: Game, x: number, y: number) {
  var C = g.curCard;
  if (!C) return null;
  for (var k = 0; k < C.btns.length; k++) { var b = C.btns[k]; if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) return b; }
  return null;
}
/* what a press at (x, y) on the card does, as an act: a button (a dimmed one, and anywhere else on the card: "cur:eat",
   nothing but the press used up) */
function curActAt(g: Game, x: number, y: number) {
  if (!curIn(g, x, y)) return null;
  var b = curBtnAt(g, x, y);
  if (!b || b.dim) return "cur:eat";
  return b.act;
}

/* -------------------------------------------------------------------
   ACTS
   ------------------------------------------------------------------- */
/* "cur:<what>[:<k>:<id>]". the target is by id, so a replay does it to the same one whatever is selected by then */
function curDo(g: Game, act: string) {
  var a = act.split(":"), what = a[1], k = a[2], id = a[3] != null ? +a[3] : null, c = k ? { k: k, id: id } : g.cur;
  if (what === "eat") return;
  if (what === "visit") {
    var target = curGetC(g, c);
    if (!target || (k === "p" && target.state === "space")) return;
    curSelect(g, c); g.curFollow = false;
    camGo(g, curX(g, c, target));
    return;
  }
  if (what === "sel") { curSelect(g, k === "none" ? null : c); return; }
  if (what === "close") { curSelect(g, null); return; }
  if (what === "all") { g.curAll = !g.curAll; return; }
  if (what === "go") { var tg = curGet(g); if (tg) camGo(g, curX(g, g.cur, tg)); return; }
  if (what === "follow") { g.curFollow = !g.curFollow; g.curFollowX = null; return; }
  if (what === "arm") { g.curArm = { k: k, id: id, t: g.t + CUR_ARM }; return; }
  var t = curGetC(g, c);
  if (!t) return;
  g.curArm = null;
  if (c.k === "p") {
    if (curWhyNot(g, c, t, what)) return;
    if (what === "smite") curSmite(g, t);
    else if (what === "burn") curBurnP(g, t);
    else if (what === "feed") curFeed(g, t);
  } else if (c.k === "d") {
    if (curWhyNot(g, c, t, what)) return;
    if (what === "smite") { curBolt(g, t.x + 0.5, t.y - 2); dDie(g, t, "smite"); curBook(g, "smote", curWitnesses(g, t.x, t.y), -1); }
    else if (what === "burn") { t.fire = 1; dSay(g, t, "quack", true); curBook(g, "burned", [], 0); }
    else if (what === "feed") curFeedDuck(g, t);
    else if (what === "raceL" || what === "raceR" || what === "rematch") derbyStart(g, t, what);
    else if (what === "stopRace" || what === "newRace") derbyStop(g, what === "stopRace" ? "Race stopped." : "");
  } else if (c.k === "s") {
    if (curWhyNot(g, c, t, what)) return;
    if (what === "raise") curRaise(g, t);
    else if (what === "stock") curRestock(g, t);
    else if (what === "prio") curPrio(g, t);
    else if (what === "burn") curBurnS(g, t);
    else if (what === "raze") curRaze(g, t);
    else loftOrder(g, t, what);
  }
}
function curGetC(g: Game, c): any { var was = g.cur; g.cur = c; var t = curGet(g); g.cur = was; return t; }
function curSelect(g: Game, c) {
  var same = c && g.cur && g.cur.k === c.k && g.cur.id === c.id;
  g.cur = c; g.curGone = null; g.curArm = null;
  if (!same) { g.curFollow = false; g.curCornerT = 0; }
  if (!c) return;
  if (g.pop) g.pop = null;   /* (one popup at a time) */
  var t = curGet(g);
  if (c.k === "p" && t) curEye(g, t);   /* (picked again or not: its own while, saved with them, says. a replay agrees) */
}
/* the sky's eye on somebody: one who thinks ill of it flinches, one who thinks well of it waves, one with no view of it
   glances up. (once in a while for each, as under the hand: hand.ts handHover. and never so as to send them anywhere) */
function curEye(g: Game, p: Peasant) {
  if (p.sleep > 0 || p.fire || p.state !== "walk" || p.ride || p === g.held || (p.task && (p.task.kind === "bucket" || p.task.kind === "chase"))) return;
  if (p.handLook != null && g.tick - p.handLook < H_QUIET) return;
  p.handLook = g.tick;
  var v = handView(g, p);
  if (v < 0) { p.idle = Math.max(p.idle || 0, 40); p.dir = -(p.dir || 1); pSay(g, p, Math.random() < 0.5 ? "curEye" : "handGrudge", true); }
  else if (v > 0) { p.idle = Math.max(p.idle || 0, 30); p.ask = Math.max(p.ask || 0, 30); if (Math.random() < 0.4) pSay(g, p, "curWave"); }
  else { p.idle = Math.max(p.idle || 0, 20); if (Math.random() < 0.15) pSay(g, p, "curLook"); }
}
/* why a deed cannot be done to it, in a word for the button (null: it can) */
function curWhyNot(g: Game, c, t, what: string) {
  if (what === "follow") return c.k === "s" ? "it is not going anywhere" : null;
  if (c.k === "p") {
    if (t.state === "space") return "out of reach. in space";
    if (t === g.held || t.state === "held" || t.ride) return "in hand";
    if (t.aboard) return "aboard";
    if (what === "burn") return t.fire ? "already burning" : (t.swimming || t.breath < P_BREATH ? "under water" : null);
    if (what === "feed") return curFine(g, t) ? "nothing to fix: they are fine" : null;
    return null;
  }
  if (c.k === "d") {
    if (what === "raceL" || what === "raceR" || what === "rematch" || what === "newRace" || what === "stopRace")
      return derbyWhy(g, t, what);
    if (t === g.heldDuck || t.state === "held") return "in hand";
    if (what === "burn") return t.fire ? "already burning" : (t.state === "swim" ? "on the water" : null);
    return null;
  }
  var s = t;
  if (s.handH || s.handD) return "it is in the hand";
  if (what === "raise" && s.curBy === "raze") return "it is coming down";
  if (what === "raise" && hTowerDown(g, s)) return "mend the watchtower first";
  if (what === "raise") return s.done && !s.repair && curWhole(g, s) ? "already finished" : (!bNearestLiving(g, s) ? "nobody left to finish it for" : null);
  if (what === "burn") return curBurnable(g, s).length ? null : "nothing here burns";
  if (what === "stock") {
    if (s.curBy === "raze") return "it is coming down";
    for (var r in curStockWants(g, s)) return null;
    return s.done && !s.repair ? "built, and wants for nothing" : "it wants nothing brought";
  }
  if (what === "prio") {
    if (s.prio) return null;   /* (on: it can always be let off) */
    if (s.done && !s.repair) return "built. nothing to see to";
    if (s.free) return s.mine ? "a mine is the miners' business" : "a field wants hands, not haste";
    return null;
  }
  if (what === "raze") {
    if (s.mine || s.kind === "tunnel") return "a hole in the ground: nothing to knock down";
    if (s.melts) return "it is melting. give it time";
    if (s.hill || s.kind === "rubble") return "it is the hill. it will be a hill";
    if (s.kind === "roofgarden" || (s.kind === "farm" && s.roof)) return "it is the roof. the house comes down with it";
    if (s.platform && s.kind === "tower" && plCarries(g, s)) return "take down the observatory first";
    if (plCarries(g, s)) return loftAbove(g, s) || plNext(g, s) ? "take down the other platforms first" : "houses stand on it. those first";
    if (!curStanding(g, s).length && s.done) return "nothing standing to knock down";   /* (one going up, with nothing up yet: called off) */
    return null;
  }
  return loftWhy(g, s, what);
}
function curWhole(g: Game, s: Site) { for (var k = 0; k < s.plan.length; k++) if (!curOk(g, s.plan[k]) && !(s.plan[k].letBe > g.tick)) return false; return true; }
/* as planned, as the sky sees it: a crop gone to ripe wheat is a crop, too */
function curOk(g: Game, e) { return bOk(g, e) || (e.v === MAT.CROP && g.m[e.i] === MAT.WHEAT); }
/* nothing a FEED would mend */
function curFine(g: Game, p: Peasant) {
  return !(p.stingUntil > g.tick) && !(p.mudUntil > g.tick) && !(p.giggleUntil > g.tick) && !(p.woozyUntil > g.tick) && !(p.hunger > I_FED) && !p.fire && !(p.cold > 0) && !(p.warm > 0) && !(p.acid > 0) && !(p.stun > 0) && !(p.panic > 0) && !(p.breath < P_BREATH) && !(p.lava > 0) && !(SUNDRIES && sundriesTroubled(g, p));
}
function curWitnesses(g: Game, x: number, y: number, but?) {
  var out = [];
  for (var k = 0; k < g.peasants.length; k++) {
    var q = g.peasants[k];
    if (q === but || q.dead || q.state === "space" || q.sleep > 0) continue;
    if (Math.abs(q.x - x) < CUR_SEE && Math.abs(q.y - y) < CUR_SEE) out.push(q);
  }
  return out;
}
/* the sky's deed, booked: the village's ledger once a while for each kind of deed (so five feedings in a row are one
   kindness, and the achievements take a sky that keeps it up), and each one it concerns, once a while each */
function curBook(g: Game, d: string, who: Peasant[], feel: number) {
  var h = g.hand || (g.hand = { held: null, fly: null, sites: [], lifts: 0, gifts: [], kind: 0, cruel: 0 });
  var T = h.curT || (h.curT = {});
  if (!(T[d] > g.tick - H_QUIET)) { T[d] = g.tick; handDeed(g, null, d); }
  if (!feel) return;
  for (var k = 0; k < who.length; k++) {
    var q = who[k];
    if (!q || q.dead) continue;
    var dt = q.deedT || (q.deedT = {});
    if (dt[d] > g.tick - H_QUIET) continue;
    dt[d] = g.tick;
    q.feel = clamp((q.feel || 0) + feel, -H_FEEL, H_FEEL);
  }
}
/* a bolt out of the sky, down to (x, y): for looks only. it strikes nothing on the way */
function curBolt(g: Game, x: number, y: number) {
  var pts = [], px = Math.round(x), py = -6;
  pts.push([px, py]);
  while (py < y) { py = Math.min(y, py + 3 + irnd(5)); px = clamp(px + irnd(5) - 2 + (px < x - 2 ? 1 : px > x + 2 ? -1 : 0), 0, g.gw - 1); pts.push([px, py]); }
  pts.push([Math.round(x), y]);
  g.bolts.push({ pts: pts, forks: [], t: 1 });
  g.flash = Math.max(g.flash || 0, 0.5);
  g.fx.thunder++;
}
function curSmite(g: Game, p: Peasant) {
  var x = p.x, y = p.y, W = curWitnesses(g, x, y, p);
  curBolt(g, x, y - 4);
  pDie(g, p, "smite");
  /* (a scorch where they stood: a little ash) */
  for (var k = 0; k < 5; k++) {
    var cx = Math.floor(x) + irnd(3) - 1, cy = Math.floor(y) - irnd(3);
    if (cx >= 0 && cx < g.gw && cy >= 0 && cy < g.gh && g.m[cy * g.gw + cx] === MAT.EMPTY) sandPlace(g, cy * g.gw + cx, MAT.ASH);
  }
  var said = 0;
  for (k = 0; k < W.length; k++) {
    var q = W[k];
    q.panic = Math.max(q.panic || 0, 120); q.idle = 0;
    if (said < 2 && Math.random() < 0.5) { pSay(g, q, "curSmote", true); said++; }
  }
  curBook(g, "smote", W, -3);
}
function curBurnP(g: Game, p: Peasant) {
  pIgnite(g, p);
  curBook(g, "burned", [p], -3);
}
function curFeed(g: Game, p: Peasant) {
  p.hunger = 0;
  if (p.fire) { p.fire = 0; p.fireTo = null; }
  if (p.stingUntil > g.tick) p.stingUntil = 0;
  p.mudUntil = 0; p.giggleUntil = 0; p.woozyUntil = 0; p.woozyStop = 0;
  p.cold = 0; p.warm = 0; p.acid = 0; p.stun = 0; p.panic = 0; p.lava = 0; p.breath = P_BREATH;
  if (SUNDRIES) sundriesMend(g, p);   /* (flour, a sore tummy, a crash, tar, a tickled nose: sundries.ts) */
  sparks(g, p.x, p.y - 4, 10, 0.5, [hex32("#ffd94a"), hex32("#fff0a0"), hex32("#ffffff")], 25, 0.3, PK_GLINT);
  pSay(g, p, "curBless", true);
  /* (and, in a while, something left out for the sky, as for the hand that put a fire out: hand.ts handThank) */
  p.owed = (p.thank != null && g.tick - p.thank <= H_THANKS ? (p.owed || 1) : 0) + 1; p.thank = g.tick;
  curBook(g, "blessed", [p], 3);
}
function curFeedDuck(g: Game, d: Duck) {
  var gw = g.gw, n = 0;
  for (var k = -3; k <= 3 && n < 4; k += 2) {
    var x = Math.floor(d.x) + k, y = Math.floor(d.y) - 4;
    if (x < 0 || x >= gw || y < 0 || y >= g.gh) continue;
    if (g.m[y * gw + x] === MAT.EMPTY) { sandPlace(g, y * gw + x, MAT.SEED); n++; }
  }
  dSay(g, d, "quack", true);
  curBook(g, "blessed", [], 0);
}

/* -------------------------------------------------------------------
   DEEDS TO WHAT THEY BUILT
   ------------------------------------------------------------------- */
/* what of it burns, as the heat says: whatever catches by 400 degrees */
var CUR_BURNS = new Uint8Array(NMAT);
[MAT.WOOD, MAT.PLANK, MAT.DOOR, MAT.LADDER, MAT.STAIRS, MAT.BED, MAT.SAPLING, MAT.LINEN, MAT.TRESTLE, MAT.CROP, MAT.WHEAT,
 ...MEADOW, MAT.PIP, MAT.KINDLING, MAT.LAMP, MAT.OIL, MAT.HONEY, MAT.THATCH, MAT.PLANT, MAT.FLOWER, MAT.SEED, MAT.COAL,
 MAT.SOAP, MAT.SPRINGMOSS, MAT.GLOWCAP, MAT.PUFFBALL].forEach(function (v) { CUR_BURNS[v] = 1; });
var CUR_EMBERS = new Uint8Array(NMAT);
[MAT.WOOD, MAT.PLANK, MAT.DOOR, MAT.LADDER, MAT.STAIRS, MAT.TRESTLE, MAT.COAL, MAT.KINDLING].forEach(function (v) { CUR_EMBERS[v] = 1; });
function curBurnable(g: Game, s: Site) {
  var out = [];
  for (var k = 0; k < s.plan.length; k++) { var j = s.plan[k].i; if (CUR_BURNS[g.m[j]] && out.indexOf(j) < 0) out.push(j); }
  return out;
}
/* lit at two places: the lowest of it that burns nearest its door (or its middle), and the one furthest from that, along
   the bottom. lit as a match lights it: the burning makes the heat */
function curBurnS(g: Game, s: Site) {
  var L = curBurnable(g, s), gw = g.gw, dx = s.cx != null ? s.cx : (s.x0 + s.x1) >> 1, a = -1, b = -1, ba = -1e9, bb = -1e9, k;
  for (k = 0; k < s.plan.length; k++) if (s.plan[k].v === MAT.DOOR) { dx = s.plan[k].i % gw; break; }
  for (k = 0; k < L.length; k++) {
    var x = L[k] % gw, y = (L[k] / gw) | 0, sa = y * 4 - Math.abs(x - dx) * 3;
    if (sa > ba) { ba = sa; a = L[k]; }
  }
  if (a < 0) return;
  for (k = 0; k < L.length; k++) {
    var x2 = L[k] % gw, y2 = (L[k] / gw) | 0, sb = y2 * 2 + Math.abs(x2 - (a % gw)) * 3;
    if (L[k] !== a && sb > bb) { bb = sb; b = L[k]; }
  }
  curLight(g, a); if (b >= 0) curLight(g, b);
  var o = bOwner(g, s);
  curBook(g, "burned", o ? [o] : [], -3);
}
function curLight(g: Game, j: number) {
  heatSync(g, j);
  var q = heatQ(g, j), v = g.m[j];
  if (CUR_EMBERS[v]) { g.m[j] = MAT.EMBER; g.aux[j] = v === MAT.COAL ? 1 : 0; }
  else { g.m[j] = MAT.FIRE; g.sh[j] = irnd(128); g.aux[j] = 0; }
  heatSetQ(g, j, q);
  g.fx.whoosh++;
}
/* COMPLETE: every cell of it not as planned made so, at once, as a builder would have laid it (bPlace), for nothing.
   the cells somebody is standing in are left to the builders; cells switched off, or let be, are left be */
function curRaise(g: Game, s: Site) {
  if (hTowerDown(g, s)) return;
  var k, e, put = 0, laid = 0, fin = false;
  /* who gets the credit: whoever was on it, else whoever is nearest. (nobody alive: it is left for the inspection) */
  var p = null;
  for (k = 0; k < g.peasants.length; k++) { var q = g.peasants[k]; if (!q.dead && q.task && q.task.site === s.id) { p = q; break; } }
  if (!p) p = bNearestLiving(g, s);
  for (k = 0; k < s.plan.length; k++) {
    if (s.platform && k === s.platform.count && !plStanding(g, s)) break;
    e = s.plan[k];
    if (e.letBe > g.tick) continue;
    /* (concrete poured and still wet: gone off, now. bOk has it, the finishing does not: wonders.ts wReady) */
    if (e.v === MAT.CONCRETE && g.m[e.i] === MAT.MORTAR && !bInTheWay(g, e, false, null)) { heatSync(g, e.i); g.m[e.i] = MAT.CONCRETE; heatAccept(g, e.i); put++; }
    if (curOk(g, e)) continue;
    /* (the old roof, out and into the pocket of whoever takes the credit, as a builder takes it out: storeys.ts sStrip) */
    if (e.strip && p && !AIRY[g.m[e.i]] && g.m[e.i] !== MAT.FIRE && g.m[e.i] !== MAT.EMBER && g.m[e.i] !== MAT.INERT) { sStrip(g, s, e, p); put++; continue; }
    if (e.strip) { if (g.m[e.i] !== MAT.EMPTY && g.m[e.i] !== MAT.INERT) { heatVacate(g, e.i); put++; } e.gone = true; continue; }
    if (e.v === MAT.EMPTY) { if (g.m[e.i] !== MAT.INERT) { heatVacate(g, e.i); put++; } continue; }
    if (g.m[e.i] === MAT.INERT || bInTheWay(g, e, false, null)) continue;
    if (B_SHOVE[g.m[e.i]] && !bShove(g, e.i)) continue;
    /* (what it takes the place of, back to them, as a builder has it back: build.ts bPlace) */
    var was0 = g.m[e.i];
    if (p) {
      if (e.redo && was0 === MAT.PLANK) p.boards = (p.boards || 0) + 1;
      if (e.over && was0 !== e.v) { if (was0 === MAT.PLANK) p.boards = (p.boards || 0) + 1; else if (was0 === MAT.BRICK) p.stone = (p.stone || 0) + 0.5; }
      if (e.gild && was0 === MAT.BRICK) p.stone = (p.stone || 0) + 0.5;
      if (e.v === MAT.STAINED && was0 === MAT.GLASS) p.glass = (p.glass || 0) + 1;
    }
    sandSet(g, e.i, e.v);   /* (concrete goes in set: it has had its time to go off) */
    put++; laid++;
    g.aux[e.i] = e.a || 0;
    if (e.sh >= 0) g.sh[e.i] = e.sh;
    if (e.v === MAT.TURF) { g.sh[e.i] |= 4; turfMark(g, e.i); }
    heatAccept(g, e.i);
  }
  s.last = g.tick;
  var gw = g.gw, cx = (s.x0 + s.x1 + 1) / 2, cy = (s.y0 + s.y1) / 2;
  sparks(g, cx, cy, 24, 1.2, [hex32("#ffd94a"), hex32("#fff0a0"), hex32("#9ad0ff")], 30, 0.4, PK_GLINT);
  g.fx.pop++;
  /* (one standing and only knocked about, its damage not yet seen to, is mended, not put up: its builders keep it) */
  var label = bLabel(s), was = s.repair || s.done;
  if (s.wonder && !was && laid) s.sky = 1;   /* (and only if the sky put something up: else it is still theirs) */
  if (p && !(s.done && !s.repair) && (bFinished(g, s) || (s.whole && hlStageDone(g, s)))) {
    s.curBy = "raise";
    try { bFinish(g, s, p); } finally { s.curBy = null; }
    fin = !!s.done && !s.repair;   /* (bFinish may yet refuse it: concrete still wet somewhere) */
    if (fin) { put++; if (p.task && p.task.site === s.id && p.task.kind === "build") { p.task = null; p.taskDone = true; } }
  }
  var news = s.platform && !plStanding(g, s) ? "the sky could not finish the platform for the " + s.kind
           : !put ? "the sky could not get at " + label + ". somebody is in the way"
           : !laid && !was ? "the sky set " + label + " hard" + (fin ? ". the village finished it" : "")
           : was ? (curWhole(g, s) ? "the sky mended " + label + ". good as new" : "the sky mended some of " + label)
           : s.wonder ? "the sky put up " + label + ". the village stands and stares"
           : iCap(label) + " went up all at once. " + (p ? pTitle(iShort(p.name)) + " takes the credit" : "nobody knows who");
  feed(g, news, "#ffe08a", "raise" + s.id, s);
  var W = curWitnesses(g, cx, cy), said = 0;
  for (k = 0; k < W.length && said < 2; k++) if (W[k] !== p && Math.random() < 0.5) { pSay(g, W[k], "curMiracle", true); said++; }
  var o = bOwner(g, s), fav = [];
  if (p) fav.push(p);
  if (o && o !== p) fav.push(o);
  curBook(g, "raised", fav, 2);
}
/* RESTOCK: what it wants brought, by what it is kept as on its pile: { r: how much }. going up or being mended, all it
   still wants for every cell not yet in (bNeed), wet concrete as lumps gone off, a cell's worth each (wonders.ts). built:
   a furnace's ore and coal, a pocketful of each; a lighthouse's oil, a barrel */
var CUR_FURNACE = 12;
function curStockWants(g: Game, s: Site) {
  var out = {}, k, r, n, st = s.stock || {};
  if (s.done && !s.repair) {
    if (s.kind === "furnace") {
      if ((n = CUR_FURNACE - (st.ore || 0)) >= 1) out["ore"] = Math.floor(n);
      if ((n = CUR_FURNACE - (st.coal || 0)) >= 1) out["coal"] = Math.floor(n);
    }
    if (s.kind === "lighthouse" && (s.fuel || 0) < H_BARREL) out["fuel"] = H_BARREL;
    return out;
  }
  var seen = {};
  for (k = 0; k < s.plan.length; k++) { var pr = bPrice(s.plan[k]); if (pr && !seen[pr.r] && !bOk(g, s.plan[k])) seen[pr.r] = 1; }
  for (r in seen) {
    n = bNeed(g, s, r);
    if (n <= 1e-6) continue;
    if (r === "mortar") out["lump"] = Math.ceil(n - 1e-6);
    else out[r] = Math.ceil(n * 10 - 1e-6) / 10;   /* (in tenths: a girder is a fifth of a bar) */
  }
  return out;
}
function curRestock(g: Game, s: Site) {
  var W = curStockWants(g, s), st = s.stock || (s.stock = {}), got = [], r;
  for (r in W) {
    if (r === "fuel") { s.fuel = (s.fuel || 0) + W[r]; got.push("a barrel of oil"); continue; }
    st[r] = (st[r] || 0) + W[r];
    got.push(r === "lump" ? curAmount("concrete", W[r]) : curAmount(r, W[r]));
  }
  if (!got.length) return;
  s.last = g.tick;   /* (something brought: buildStep's give-up counts from now) */
  var cx = (s.x0 + s.x1 + 1) / 2, cy = (s.y0 + s.y1) / 2;
  sparks(g, cx, s.y1 - 2, 16, 0.8, [hex32("#ffd94a"), hex32("#fff0a0"), hex32("#c8a070")], 25, 0.3, PK_GLINT);
  g.fx.pop++;
  feed(g, "the sky left " + got.join(", ") + " at " + bLabel(s), "#ffe08a", "stock" + s.id, s);
  var W2 = curWitnesses(g, cx, cy), said = 0;
  for (var k = 0; k < W2.length && said < 1; k++) if (Math.random() < 0.5) { pSay(g, W2[k], "curStocked", true); said++; }
  var o = bOwner(g, s);
  curBook(g, "stocked", o ? [o] : [], 1);
}
/* PRIORITY: seen to first. whoever has what it wants in their pockets brings it there before anywhere nearer, and
   whoever has nothing goes and builds with what is on its pile (build.ts bNearestSite, bPrioSite). again: let be */
function curPrio(g: Game, s: Site) {
  s.prio = !s.prio;
  feed(g, s.prio ? "the sky wants " + bLabel(s) + " seen to first" : bLabel(s) + " takes its turn again", s.prio ? "#ffb070" : "#c8d0dc", "prio" + s.id, s);
}
/* the built cells of it: planned as something, and that something is there */
function curStanding(g: Game, s: Site) {
  var out = [];
  for (var k = 0; k < s.plan.length; k++) {
    var e = s.plan[k], c = g.m[e.i];
    /* (and what stands where it is going up anew, the old wall a mason is to replace: it is the house still) */
    var old = (e.redo || (e as any).over || e.gild) && SOLID[c] && c !== MAT.INERT;
    if (e.v !== MAT.EMPTY && (old || c === e.v || (e.v === MAT.CONCRETE && c === MAT.MORTAR) || (e.v === MAT.CROP && c === MAT.WHEAT)) && out.indexOf(e.i) < 0) out.push(e.i);
  }
  return out;
}
/* what a built cell comes down as */
var CUR_FALLS = [];
(function () {
  for (var v = 0; v < NMAT; v++) CUR_FALLS[v] = v;
  [MAT.PLANK, MAT.DOOR, MAT.BED, MAT.STAIRS, MAT.LADDER, MAT.TRESTLE, MAT.LINEN].forEach(function (v) { CUR_FALLS[v] = MAT.WOOD; });
  [MAT.STONE, MAT.BRICK, MAT.CONCRETE, MAT.FIREBRICK, MAT.MORTAR, MAT.MOONROCK].forEach(function (v) { CUR_FALLS[v] = MAT.RUBBLE; });
  CUR_FALLS[MAT.STAINED] = MAT.GLASS; CUR_FALLS[MAT.GIRDER] = MAT.METAL; CUR_FALLS[MAT.VALVE] = MAT.METAL; CUR_FALLS[MAT.LAMP] = MAT.FIRE;
  CUR_FALLS[MAT.SOIL] = MAT.SAND; CUR_FALLS[MAT.TURF] = MAT.SAND; CUR_FALLS[MAT.CROP] = MAT.SEED; CUR_FALLS[MAT.WHEAT] = MAT.SEED;
  CUR_FALLS[MAT.SAPLING] = MAT.PLANT; CUR_FALLS[MAT.THATCH] = MAT.LITTER;
})();
/* (and, past what the air can hold of flying grains, what it crumbles to where it stands) */
function curCrumble(v: number) {
  if (v === MAT.WOOD) return MAT.ASH;
  if (v === MAT.RUBBLE || v === MAT.METAL || v === MAT.GLASS) return v;
  return MAT.SAND;
}
/* DESTROY: down it comes, as a house the hand dropped comes apart (hand.ts handFall), every cell a grain of what it was
   made of, kicked out and up from the middle, landing in heaps (the hand's grains: g.ph). then the ruin is the village's
   to mourn, through its own inspection, there and then. what stands on it comes down first */
function curRaze(g: Game, s: Site, under?: boolean) {
  var k;
  /* (a flat over it, a house on its platform: down too, top first. else bInspect will not have the ruin, and mends it) */
  for (k = g.sites.length - 1; k >= 0; k--) {
    var t = g.sites[k];
    if (t === s || t.x0 == null) continue;
    /* (and a roof garden on the stack, and its field: theirs, too) */
    if ((t.kind === "storey" && t.base === s.id) || (t.kind === "roofgarden" && (t.top === s.id || t.house === s.id)) || (t.kind === "farm" && t.roof === s.id)) curRaze(g, t, true);
  }
  var L = curStanding(g, s), cx = (s.x0 + s.x1 + 1) / 2, cy = (s.y0 + s.y1) / 2, half = Math.max(2, (s.x1 - s.x0 + 1) / 2), gw = g.gw;
  /* (whoever is in it: knocked flat, not hurt. a hop, along, out of the way) */
  for (k = 0; k < g.peasants.length; k++) {
    var p = g.peasants[k];
    if (p.dead || p.state !== "walk" || p.climb || p.rope || p.ride || p === g.held) continue;
    if (p.x < s.x0 - 1 || p.x > s.x1 + 1 || p.y < s.y0 - 1 || p.y > s.y1 + 2) continue;
    p.state = "fly"; p.flyT = 0; p.immune = 240; p.fallY = p.y;   /* (knocked down, not killed: however far there is to fall) */
    p.vx = handShove(g, p.x, (p.x - cx) * 0.1 + (p.x < cx ? -0.3 : 0.3)); p.vy = -1.2; p.shoved = 1;
  }
  for (k = 0; k < L.length; k++) {
    var j = L[k], x = j % gw, y = (j / gw) | 0, v = CUR_FALLS[g.m[j]];
    heatSync(g, j);
    g.m[j] = v; g.aux[j] = 0;
    heatAccept(g, j);
    var q = g.np;
    if (g.np < PMAX - 300 && sandFling(g, j, (x + 0.5 - cx) / half * 0.7 + (Math.random() - 0.5) * 0.4, -0.5 - Math.random() * 0.9 - (s.y1 - y) * 0.01)) g.ph[q] = 1;
    else { g.m[j] = curCrumble(v); heatAccept(g, j); }
  }
  g.fx.boom++;
  g.shake = Math.max(g.shake || 0, 4);
  var o = bOwner(g, s), label = bLabel(s), W = curWitnesses(g, cx, cy), said = 0;
  if (!under) feed(g, L.length ? "the sky knocked down " + label : "the sky called off " + label, "#ff9a8a", "raze" + s.id, s);
  if (o && !o.dead && Math.abs(o.x - cx) < CUR_SEE * 2) { pSay(g, o, "curRazed", true); said++; }
  for (k = 0; k < W.length && said < 2; k++) if (W[k] !== o && Math.random() < 0.4) { pSay(g, W[k], "curRazed", true); said++; }
  /* (the village settles it, as it settles any ruin: a finished one inspected now, and gone; one going up, given up) */
  var idx = g.sites.indexOf(s);
  /* (what was brought to it, a furnace's ore and coal as much as a house's boards: back to whoever is nearest, or on the
     ground) */
  if (idx >= 0) { var gb = bNearestLiving(g, s); if (gb) bGiveBack(s, gb); else curSpill(g, s, s.stock); }
  /* (an oil well's tank: on the ground, barrel by barrel) */
  if (idx >= 0 && s.tank > 0) { curSpill(g, s, { oil: s.tank }); s.tank = 0; }
  /* (and a rocket's fuel, and a lighthouse's: the barrels in them) */
  if (idx >= 0 && s.oil > 0) { curSpill(g, s, { oil: s.oil }); s.oil = 0; }
  if (idx >= 0 && s.fuel > 0 && s.kind === "lighthouse") { curSpill(g, s, { oil: Math.ceil(s.fuel / H_BARREL) }); s.fuel = 0; }
  if (idx >= 0) {
    s.curBy = "raze";
    if (s.done || s.repair) {   /* (one finished once, being mended: a ruin, as one standing is. and done, not being mended:
                                   the builders leave it, and a fire's wait is the inspections' to see out) */
      s.done = true; s.repair = false;
      s.handX = 1; bInspect(g, s, idx);
      /* (one its inspection waits on, still burning, comes down now all the same: a ruin left waiting is a ruin something
         may be brought to, or built on, meanwhile) */
      idx = g.sites.indexOf(s);
      if (idx >= 0) {
        if (o && sDwelling(s) && o.home === s.id) { o.home = 0; pSay(g, o, "lostHome", true); }
        if (s.kind === "house" && !under) { achieve(g, "ruin"); wTale(g, "house", o, label, s.cx, s.y1); }
        bRemove(g, idx);
      }
    }
    else bRemove(g, idx);
  }
  var fav = o ? [o] : [];
  curBook(g, "razed", fav.concat(W.filter(function (q) { return q.state === "fly"; })), -3);
}

/* what was brought to a site going up, with nobody left alive to take it back: on the ground, as what it was, kicked out
   of the middle with the rest (as many grains as the air has room for) */
var CUR_SPILL = { grain: MAT.WHEAT, oil: MAT.OIL, wood: MAT.WOOD, stone: MAT.RUBBLE, coal: MAT.COAL, glass: MAT.GLASS, iron: MAT.METAL, gold: MAT.GOLD, firebrick: MAT.RUBBLE };
function curSpill(g: Game, s: Site, stock) {
  if (!stock) return;
  /* (the open cells in and round it, nearest the middle of its top first: room for all of it, as a rule) */
  var gw = g.gw, cx = (s.x0 + s.x1 + 1) / 2, ty = s.y0 - 2, open = [], x, y;
  for (y = 0; y <= s.y1; y++) for (x = Math.max(0, s.x0 - 40); x <= Math.min(gw - 1, s.x1 + 40); x++)
    if (g.m[y * gw + x] === MAT.EMPTY) open.push(y * gw + x);
  open.sort(function (a, b) { var ax = a % gw - cx, ay = ((a / gw) | 0) - ty, bx = b % gw - cx, by = ((b / gw) | 0) - ty; return ax * ax + ay * ay - bx * bx - by * by || a - b; });
  var o = 0;
  for (var r in stock) {
    var v = CUR_SPILL[r], n = Math.floor(stock[r] || 0);
    if (v == null) continue;
    for (var k = 0; k < n && o < open.length; k++) {
      var j = open[o++];
      sandPlace(g, j, v);
      /* (kicked out, while the air has room for grains; else left where it is put, to fall as it falls) */
      var q = g.np;
      if (g.np < PMAX - 300 && sandFling(g, j, (Math.random() - 0.5) * 1.2, -0.4 - Math.random() * 0.6)) g.ph[q] = 1;
    }
    stock[r] = n - k;
  }
}

/* -------------------------------------------------------------------
   EACH UPDATE: follow, the card's layout, the dead and the gone
   ------------------------------------------------------------------- */
function curX(g: Game, c, t) { return c.k === "s" ? (t.x0 + t.x1 + 1) / 2 : t.x; }
function curStep(g: Game) {
  if (g.curArm && g.t > g.curArm.t) g.curArm = null;
  if (g.curGone && g.t > g.curGone.t) g.curGone = null;
  var c = g.cur, t = c ? curGet(g) : null;
  if (c && !t) {
    /* gone: an epitaph, a while, and the card shuts */
    var name = g.curCard ? g.curCard.title : "", text = "is no more";
    if (c.k === "p") {
      for (var k = g.dead.length - 1; k >= 0; k--) if (g.dead[k].name === name || (g.curCard && g.dead[k].name === g.curCard.pname)) { text = g.dead[k].note; break; }
      name = "HERE LIES " + name;
    } else if (c.k === "d") text = "has gone the way of all ducks";
    else if (c.k === "t") text = "has left the valley";
    g.curGone = { title: name, text: text, t: g.t + (c.k === "p" ? 4 : 3) };
    g.cur = null; g.curFollow = false;
  }
  /* FOLLOW: the one selected kept in the middle third of the view, gliding. the view taken by hand, any way (a drag, the
     strip, an arrow, a news arrow), and it lets go */
  if (g.curFollow && t && c.k !== "s" && !g.curGrab) {   /* (not while CURSOR has hold of the view: a drag lets go of FOLLOW) */
    if (g.curFollowX != null && Math.abs(g.camT - g.curFollowX) > 0.5) g.curFollow = false;
    else if (!(c.k === "p" && t.state === "space")) {
      var x = curX(g, c, t), M = camMax(g);
      if (M > 0 && (x < g.camT + SCR_GW / 3 || x > g.camT + SCR_GW * 2 / 3)) g.camT = clamp(x - SCR_GW / 2, 0, M);
      g.curFollowX = g.camT;
      /* (journalled as any move of the view is, every half second while it goes: a replay has the view where it was) */
      if (((g.curFollowJ = (g.curFollowJ || 0) + 1) % 30) === 0) camJournal(g);
    }
  }
  curLayout(g, t);
}
/* the card: what it says, how big, where, and its buttons. made in the update, so a press and the picture agree, and a
   replay without a screen has one too */
function curLayout(g: Game, t) {
  var c = g.cur;
  if (!t && !g.curGone) { g.curCard = null; return; }
  var fold = !curOn(g) && !g.curGone, W = Math.min(CUR_W, VW - PANEL - 8), chars = Math.floor((W - CUR_PAD * 2) / CUR_CH);
  var buttonH = tuiOn() && c?.k === "d" ? 22 : CUR_BH;
  var C = g.curCard && g.curCard.k === (c ? c.k : "") && g.curCard.id === (c ? c.id : -1) && g.curCard.t0 > g.t - 1 / 6 && g.curCard.fold === fold && g.curCard.w === W ? g.curCard : null;
  if (!C) {
    C = { k: c ? c.k : "", id: c ? c.id : -1, t0: g.t, fold: fold, w: W, x: 0, y: 0, h: 0, btns: [], lines: [], title: "", pname: "" };
    if (g.curGone) { C.title = g.curGone.title; C.lines = curWrap(g.curGone.text, chars, 3).map(function (s) { return { t: s, col: "#c8d0dc" }; }); }
    else {
      C.title = curName(g, c, t); if (c.k === "p") C.pname = t.name;
      C.lines = fold ? curWrap(c.k === "d" ? derbyFold(g, t) : curMood(g, c, t), chars, 1).map(function (s) { return { t: s, col: "#c8d0dc" }; }) : curLines(g, c, t, chars);
    }
    C.h = CUR_PAD + CUR_TITLE + C.lines.length * CUR_LH + CUR_PAD;
    if (!fold && !g.curGone) C.acts = curActs(g, c, t);
    if (C.acts) C.h += Math.ceil(C.acts.length / 3) * (buttonH + CUR_BGAP) + 2;
    if (g.curCard) { C.x = g.curCard.x; C.y = g.curCard.y; }
  }
  /* where: the corner it is in, unless the one selected is behind it, or another is a good deal clearer (every half
     second, no jumping about) */
  var corners = [[PANEL + 4, PLAY_Y + 18], [PANEL + 4, PLAY_B - C.h - 4], [VW - W - 4, PLAY_B - C.h - 4]];
  if (g.curCorner == null) g.curCorner = 0;
  if (!(g.curCornerT > g.t)) {
    g.curCornerT = g.t + 0.5;
    var best = -1, bs = 1e9, cur = 1e9, tb = t ? curScrBox(g, c, t) : null;
    for (var k = 0; k < corners.length; k++) {
      if (k === 1 && g.thermal) continue;   /* (the thermal key's corner) */
      var r = [corners[k][0], corners[k][1], W, C.h];
      if (tb && tb[0] < r[0] + r[2] && tb[0] + tb[2] > r[0] && tb[1] < r[1] + r[3] && tb[1] + tb[3] > r[1]) continue;
      var sc = curClutter(g, r);
      if (k === g.curCorner) cur = sc;
      if (sc < bs) { bs = sc; best = k; }
    }
    if (best >= 0 && (cur === 1e9 || bs < cur * 0.6 - 2)) g.curCorner = best;
  }
  C.x = corners[g.curCorner][0]; C.y = Math.max(PLAY_Y + 2, corners[g.curCorner][1]);
  /* the buttons */
  C.btns = [];
  var bx = C.x + C.w - CUR_PAD - 9, by = C.y + CUR_PAD - 1;
  if (!g.curGone) {
    C.btns.push({ act: "cur:close", label: "x", x: bx, y: by, w: 9, h: 9, full: "CLOSE  let go of it" });
    if (c && c.k === "p" && !fold) C.btns.push({ act: "cur:all", label: g.curAll ? "-" : "+", x: bx - 11, y: by, w: 9, h: 9, full: g.curAll ? "LESS  only what is wrong with them" : "MORE  every bar, fine or not" });
    if (t && !fold) C.btns.push({ act: "cur:go", label: "", x: C.x, y: by, w: Math.min(C.w - 30, C.title.length * 4.3 + 8), h: 10, full: "GO THERE" });
  }
  if (C.acts) {
    var y0 = C.y + C.h - CUR_PAD - Math.ceil(C.acts.length / 3) * (buttonH + CUR_BGAP) + CUR_BGAP, bw = (C.w - CUR_PAD * 2 - CUR_BGAP * 2) / 3;
    for (var a = 0; a < C.acts.length; a++) {
      var A = C.acts[a], col = a % 3, row = (a / 3) | 0, why = curWhyNot(g, c, t, A.what);
      var armed = g.curArm && A.what === "raze" && g.curArm.k === c.k && g.curArm.id === c.id;
      var act = "cur:" + A.what + ":" + c.k + ":" + c.id;
      if (A.what === "raze" && !armed && curAsks(g, t)) act = "cur:arm:" + c.k + ":" + c.id;
      if (A.what === "follow") act = "cur:follow";
      C.btns.push({ act: act, label: armed ? "AGAIN?" : A.label, x: C.x + CUR_PAD + col * (bw + CUR_BGAP), y: y0 + row * (buttonH + CUR_BGAP), w: bw, h: buttonH,
                    dim: why, full: A.full + (why ? "  (" + why + ")" : ""), on: (A.what === "follow" && g.curFollow) || (A.what === "prio" && !!t.prio), bad: A.bad, armed: armed });
    }
  }
  g.curCard = C;
}
/* a DESTROY that asks first: a great work, or a house with somebody in it */
/* (a house is asked about with anybody at home in it, or in a flat over it: those come down with it) */
function curAsks(g: Game, s: Site): boolean {
  if (s.wonder || (sDwelling(s) && bOccupied(g, s))) return true;
  for (var k = 0; k < g.sites.length; k++) { var t = g.sites[k]; if (t !== s && t.kind === "storey" && t.base === s.id && curAsks(g, t)) return true; }
  return false;
}
function curActs(g: Game, c, t) {
  if (c.k === "t") return [{ what: "follow", label: "FOLLOW", full: "FOLLOW  keep the cart in view" }];
  if (c.k === "s") return [{ what: "raise", label: "FINISH", full: "COMPLETE  put the rest of it up, all at once" },
                           { what: "stock", label: "RESTOCK", full: "RESTOCK  everything it still wants, on its pile" },
                           { what: "prio", label: "PRIORITY", full: t.prio ? "PRIORITY  seen to first. click to let it take its turn" : "PRIORITY  the village sees to it first" },
                           { what: "burn", label: "BURN", full: "SET ON FIRE", bad: 1 },
                           { what: "raze", label: "DESTROY", full: "DESTROY  knock it down", bad: 1 }, ...loftActs(g, t)];
  return [{ what: "feed", label: "FEED", full: c.k === "p" ? "FEED & HEAL  fed, warmed, put out, mended" : "FEED  a handful of seeds" },
          { what: "burn", label: "BURN", full: "SET ON FIRE", bad: 1 },
          { what: "smite", label: "SMITE", full: "SMITE  struck down from above", bad: 1 },
          { what: "follow", label: "FOLLOW", full: "FOLLOW  the view keeps up with them" },
          ...(c.k === "d" ? derbyActs(g, t) : [])];
}
/* (how busy a corner of the field is: peasants, and solid cells, a sample of them) */
function curClutter(g: Game, r) {
  var n = 0, k, gw = g.gw, c0 = g.camI || 0;
  for (k = 0; k < g.peasants.length; k++) {
    var p = g.peasants[k];
    if (p.dead || p.state === "space") continue;
    var sx = scrX(p.x), sy = scrY(p.y);
    if (sx >= r[0] && sx < r[0] + r[2] && sy >= r[1] && sy < r[1] + r[3] + 16) n += 20;
  }
  var x0 = Math.max(0, Math.floor((r[0] - PANEL) / CELL) + c0), x1 = Math.min(gw - 1, Math.floor((r[0] + r[2] - PANEL) / CELL) + c0);
  var y0 = Math.max(0, Math.floor((r[1] - PLAY_Y) / CELL)), y1 = Math.min(g.gh - 1, Math.floor((r[1] + r[3] - PLAY_Y) / CELL));
  for (var y = y0; y <= y1; y += 3) for (var x = x0; x <= x1; x += 3) if (SOLID[g.m[y * gw + x]]) n++;
  /* (and the news's arrows: a card over them would hide what a tap there is for) */
  var F = g.feedHit || [];
  for (k = 0; k < F.length; k++) if (F[k].x0 + 9 > r[0] && F[k].x0 < r[0] + r[2] && F[k].y0 + 9 > r[1] && F[k].y0 < r[1] + r[3]) n += 400;
  return n;
}
/* the selected thing's box on the screen: [x, y, w, h] */
function curScrBox(g: Game, c, t) {
  if (c.k === "t") return [scrX(t.x - 6), scrY(t.y - 11), 13 * CELL, 13 * CELL];
  if (c.k === "p") return [scrX(t.x) - 3.5 * CELL, PLAY_Y + (t.y - 10) * CELL, 14, 22];
  if (c.k === "d") return [scrX(t.x) - 3.5 * CELL, PLAY_Y + (t.y - 5) * CELL, 14, 12];
  return [scrX(t.x0) - CELL / 2 - 1, scrY(t.y0) - 1, (t.x1 - t.x0 + 1) * CELL + 2, (t.y1 - t.y0 + 1) * CELL + 2];
}
function curWrap(s: string, n: number, max: number) {
  var out = [], words = String(s || "").split(" "), line = "";
  for (var k = 0; k < words.length; k++) {
    var w = words[k];
    if (!line) line = w;
    else if (line.length + 1 + w.length <= n) line += " " + w;
    else { out.push(line); line = w; }
  }
  if (line) out.push(line);
  if (out.length > max) { out.length = max; out[max - 1] = out[max - 1].slice(0, Math.max(0, n - 3)) + "..."; }
  return out.map(function (l) { return l.length > n ? l.slice(0, n - 3) + "..." : l; });
}
function curMood(g: Game, c, t) {
  if (c.k === "t") return traderMood(t);
  if (c.k === "p") return t.state === "space" ? "is in space. waving, probably" : pMood(g, t);
  if (c.k === "d") return dMood(t, g);
  return curStatus(g, t);
}

/* -------------------------------------------------------------------
   WHAT THE CARD SAYS
   ------------------------------------------------------------------- */
/* a line: { t } (text), or { l, t } (a label and text), or { l, v, t, bad } (a bar, 0..1, and a word) */
function curLines(g: Game, c, t, n: number) {
  var L = [], k;
  function text(s, col?) { curWrap(s, n, 2).forEach(function (l) { L.push({ t: l, col: col || "#c8d0dc" }); }); }
  function lab(l, s) { var w = curWrap(s, n - 9, 2); for (var i = 0; i < w.length; i++) L.push({ l: i ? "" : l, t: w[i] }); }
  if (c.k === "p") {
    var p = t;
    text(curMood(g, c, p));
    if (p.soakedUntil > g.tick) lab("SCARF", "wet. one fire or " + Math.ceil((p.soakedUntil - g.tick) / 60) + "s");
    else if (p.snugUntil > g.tick) lab("SCARF", "half the chill for " + Math.ceil((p.snugUntil - g.tick) / 60) + "s");
    if (p.stingUntil > g.tick) lab("STUNG", "limping. needs balm or " + Math.ceil((p.stingUntil - g.tick) / 60) + "s");
    else if (p.thornSafe > g.tick) lab("BRIARS", "protected for " + Math.ceil((p.thornSafe - g.tick) / 60) + "s");
    if (p.honeyUntil > g.tick) lab("BOOTS", "sticky with honey. " + Math.ceil((p.honeyUntil - g.tick) / 60) + "s left");
    if (CURIOS) curiosLines(g, p, lab);   /* (mud, a glow, the giggles, fumes: curios.ts) */
    if (SUNDRIES) sundriesLines(g, p, lab);   /* (flour, sugar, pepper, ink, tar, stink: sundries.ts) */
    var all = g.curAll, bars = curBars(g, p);
    for (k = 0; k < bars.length; k++) if (all || bars[k].bad) L.push(bars[k]);
    lab("WANTS", curWants(g, p));
    if (p.market) {
      var purse = p.market.purse;
      lab("PEDDLER", (purse ? tradeAmount(TRADE_PRICE[purse], purse) + " saved for " : "saving for ") + tradeName(p.market.want));
    }
    var cr = curCarry(p);
    if (cr) lab("CARRIES", cr);
    var home = bHome(g, p);
    lab("HOME", home ? bLabel(home) + (bInside(home, p) ? ", in it" : "") : "none");
    var life = pAge(g, p) / pLifespan(p), age = life < 0.25 ? "young" : life < 0.6 ? "grown" : life < 0.85 ? "getting on" : "old";
    var hv = handView(g, p);
    lab("AGE", age + (hv > 0 ? ". thinks the sky is kind" : hv < 0 ? ". fears the sky" : ""));
  } else if (c.k === "d") {
    var d = t;
    text(curMood(g, c, d));
    var kids = 0;
    for (k = 0; k < g.ducks.length; k++) if (!g.ducks[k].dead && g.ducks[k].lead === d) kids++;
    if (d.baby) lab("WITH", d.lead ? "its mother" : "nobody. a duckling alone");
    else if (kids) lab("WITH", kids + (kids > 1 ? " ducklings" : " duckling") + " in tow");
    derbyLines(g, d, text);
  } else if (c.k === "t") {
    text(traderMood(t));
    lab("FOR SALE", TRADE_WARES.filter(r => t.stock[r] > 0).map(r => tradeAmount(t.stock[r], r)).join(", ") || "sold out");
    if (t.extra) lab("REQUEST", "brought extra " + tradeName(t.extra));
    lab("BUNDLE", "1 fish, 2 boards, 1 coal" + (t.stock.ore != null ? ", 1 iron ore" : "") + " or 1 glass");
    lab("PRICE", TRADE_MONEY.map(r => tradeAmount(TRADE_PRICE[r], r)).join(" / "));
    var paid = Object.keys(t.takings).map(r => tradeAmount(t.takings[r], r));
    if (paid.length) lab("TAKINGS", paid.join(", "));
  } else {
    var s = t;
    text(curStatus(g, s), s.done && !s.repair ? "#a8e08a" : "#ffd94a");
    if (s.sky) text("raised by the sky", "#ffe08a");
    if (s.prio && !(s.done && !s.repair)) text("seen to first, by the sky's wish", "#ffb070");
    if (!s.done || s.repair) L.push({ l: "UP", v: bShare(g, s), t: Math.round(bShare(g, s) * 100) + "%", bad: false });
    var need = [], stock = [];
    for (k = 0; k < B_KINDS.length; k++) {
      var r = B_KINDS[k], nn = s.done && !s.repair ? 0 : bNeed(g, s, r);
      if (nn > 0.05) need.push(curAmount(r, nn));
    }
    for (var sr in s.stock || {}) if (s.stock[sr] > 0.05) stock.push(curAmount(sr === "lump" ? "concrete" : sr, s.stock[sr]));
    if (need.length) lab("NEEDS", need.join(", "));
    if (stock.length) lab("ON SITE", stock.join(", "));
    var work = [];
    for (k = 0; k < g.peasants.length; k++) { var q = g.peasants[k]; if (!q.dead && q.task && q.task.site === s.id) work.push(pTitle(iShort(q.name))); }
    if (work.length) lab("WORKING", work.slice(0, 4).join(", ") + (work.length > 4 ? " and " + (work.length - 4) + " more" : ""));
    var o = bOwner(g, s);
    if (o) lab(sDwelling(s) ? "HOME OF" : "WHOSE", pTitle(iShort(o.name)));
    else if (sDwelling(s) && s.who) lab("WAS", pTitle(s.who) + "'s");
    curKind(g, s).forEach(function (x) { lab(x[0], x[1]); });
  }
  return L;
}
function curAmount(r: string, n: number) {
  if (r === "wood") return Math.ceil(n) + (Math.ceil(n) === 1 ? " board" : " boards");
  return (n >= 1 ? Math.ceil(n) : Math.round(n * 10) / 10) + " " + r;
}
function curStatus(g: Game, s: Site) {
  if (s.done && !s.repair) return "built" + (s.handX ? ". coming down, once the fire is out" : "");
  var why = (bWhy(g, s) || "").replace(/^ \(|\)$/g, "").toLowerCase();
  return (s.repair ? "being mended" : "going up") + (why ? ": " + why : "");
}
/* what each kind has of its own to say: a cross, whose it is; a statue, whom of; a field, its wheat; a mine, how deep */
function curKind(g: Game, s: Site) {
  var out = [], k;
  if (s.kind === "grave") {
    for (k = 0; k < g.dead.length; k++) if (g.dead[k].site === s.id) { out.push(["HERE LIES", g.dead[k].name]); out.push(["", g.dead[k].note]); break; }
  }
  if (s.kind === "statue" && s.of) {
    var alive = false;
    for (k = 0; k < g.peasants.length; k++) if (!g.peasants[k].dead && g.peasants[k].name === s.of) alive = true;
    out.push(["OF", pTitle(s.of) + (alive ? ", still about to admire it" : ", no longer with us")]);
  }
  if (s.kind === "farm") {
    var young = 0, ripe = 0;
    for (k = 0; k < s.plan.length; k++) { var v = g.m[s.plan[k].i]; if (v === MAT.CROP) young++; else if (v === MAT.WHEAT) ripe++; }
    out.push(["WHEAT", young + ripe ? Math.round(ripe / (young + ripe) * 100) + "% ripe" : "none up yet"]);
  }
  loftCard(g, s, out);
  if (s.mine) out.push(["DEPTH", (s.y1 - s.y0 + 1) + " cells"]);
  if (s.tank != null) out.push(["TANK", Math.round(s.tank) + (s.dry ? ". run dry" : "")]);
  return out;
}
function curBars(g: Game, p: Peasant) {
  var B = [], h = p.hunger || 0;
  B.push({ l: "HUNGER", v: 1 - clamp(h / P_STARVE, 0, 1), t: h < I_FED ? "well fed" : h < P_HUNGRY ? "peckish" : h < P_STARVE * 0.5 ? "hungry" : "starving", bad: h >= P_HUNGRY });
  var cold = p.cold || 0, warm = p.warm || 0;
  B.push({ l: "WARMTH", v: warm > 0 ? 1 : 1 - clamp(cold / P_FREEZE, 0, 1), t: p.fire ? "ON FIRE" : cold > 200 ? "freezing" : cold > 60 ? "chilly" : warm > 0 ? "too warm" : "fine", bad: !!p.fire || cold > 60 || warm > 0 });
  var tr = (p.tired || 0) / B_SLEEPY;
  B.push({ l: "ENERGY", v: p.sleep > 0 ? 0.1 : 1 - clamp(tr, 0, 1), t: p.sleep > 0 ? "asleep" : tr > 0.8 ? "sleepy" : tr > 0.5 ? "a bit tired" : "fine", bad: tr > 0.8 && !(p.sleep > 0) });
  var bo = p.bored || 0;
  B.push({ l: "SPIRITS", v: p.panic > 0 ? 0.1 : 1 - clamp(bo / P_BORED_FIRE, 0, 1), t: p.panic > 0 ? "frightened" : bo > P_BORED_FIRE ? "dangerously bored" : bo > P_BORED_CHOP ? "bored" : "fine", bad: p.panic > 0 || bo > P_BORED_CHOP });
  if (p.breath < P_BREATH || g.curAll) B.push({ l: "AIR", v: clamp((p.breath == null ? P_BREATH : p.breath) / P_BREATH, 0, 1), t: p.breath < P_BREATH - 20 ? "drowning" : p.breath < P_BREATH ? "holding it" : "plenty", bad: p.breath < P_BREATH - 20 });
  if (h < I_FED && (p.muse || 0) > 0) B.push({ l: "IDEA", v: clamp((p.muse || 0) / I_MUSE, 0, 1), t: "thinking", bad: true, good: true });
  return B;
}
/* the most pressing thing they want, in a line */
function curWants(g: Game, p: Peasant) {
  if (p.breath < P_BREATH - 20) return "air. now";
  if (p.fire) return "to be put out";
  if ((p.cold || 0) > 60) return isWinter(g) ? "a warm room or a campfire" : "a fire to stand by";
  if ((p.hunger || 0) > P_HUNGRY) return "food. anything to eat";
  if ((p.tired || 0) > B_SLEEPY * 0.8) return "a bed";
  if (!bHome(g, p)) {
    var own = null;
    for (var k = 0; k < g.sites.length; k++) if (g.sites[k].owner === p.id && sDwelling(g.sites[k])) own = g.sites[k];
    if (own) {
      var short = [];
      for (var r = 0; r < B_KINDS.length; r++) { var n = bNeed(g, own, B_KINDS[r]); if (n > 0.05) short.push(curAmount(B_KINDS[r], n)); }
      return "a house of their own: " + Math.round(bShare(g, own) * 100) + "% up" + (short.length ? ", " + short.join(", ") + " short" : "");
    }
    return "a house of their own, somewhere";
  }
  if ((p.bored || 0) > P_BORED_CHOP) return "something to do";
  return "nothing much. content";
}
function curCarry(p: Peasant) {
  var out = [];
  if (p.sheaves) out.push(p.sheaves + (p.sheaves === 1 ? " sheaf" : " sheaves"));
  if (p.driedBerries) out.push(p.driedBerries + (p.driedBerries === 1 ? " dried berry" : " dried berries"));
  if (p.kindling) out.push(p.kindling + " rush sticks");
  if (p.firewood) out.push(p.firewood + (p.firewood === 1 ? " log" : " logs") + " of firewood");
  if (p.logs > 0) out.push(p.logs + (p.logs > 1 ? " logs" : " log"));
  if (p.boards > 0) out.push(Math.round(p.boards) + (Math.round(p.boards) === 1 ? " board" : " boards"));
  var mp = mPockets(p);
  if (mp) out.push(mp);
  if (p.pail) out.push("a pail of water");
  if ((p.mortar || 0) >= 1) out.push("wet concrete");
  return out.join(", ");
}

/* -------------------------------------------------------------------
   THE BAR AT THE BOTTOM
   ------------------------------------------------------------------- */
/* what the bar says, with CURSOR picked: over the card, its button; over somebody, who and how; else "" */
function curBarLine(g: Game) {
  if (curIn(g, g.mx, g.my)) {
    var b = curBtnAt(g, g.mx, g.my);
    if (b) return b.full;
    return g.curCard && g.curCard.title ? g.curCard.title : "";
  }
  if (!curOn(g) || !inPlay(g)) return "";
  var h = curHit(g, g.cx, g.cy);
  g.curHover = h;
  if (!h) return "";
  var t = curGetC(g, h);
  if (!t) return "";
  return curName(g, h, t) + "  " + (h.k === "s" ? curStatus(g, t) + ". click to look closer" : curMood(g, h, t));
}

/* -------------------------------------------------------------------
   DRAWING
   ------------------------------------------------------------------- */
function drawCur(g: Game, c) {
  var t = g.cur ? curGet(g) : null, k;
  /* the one under the pointer, faintly; the one selected, in brackets */
  if (curOn(g) && inPlay(g) && !g.down && g.curHover && !(g.cur && g.curHover.k === g.cur.k && g.curHover.id === g.cur.id)) {
    var ht = curGetC(g, g.curHover);
    if (ht) { var hb = curScrBox(g, g.curHover, ht); c.globalAlpha = 0.45; curBrackets(c, hb, "#9ad0ff"); c.globalAlpha = 1; }
  }
  if (t && !(g.cur.k === "p" && t.state === "space")) {
    var b = curScrBox(g, g.cur, t);
    var off = b[0] + b[2] < PANEL ? -1 : (b[0] > VW ? 1 : 0);
    if (!off) { c.globalAlpha = 0.75 + 0.25 * Math.sin(g.t * 5); curBrackets(c, b, "#9ad0ff"); c.globalAlpha = 1; }
    else {
      /* (out of view: an arrow at that side, at its height) */
      var ay = clamp(b[1] + b[3] / 2, PLAY_Y + 8, PLAY_B - 8), ax = off < 0 ? PANEL + 3 : VW - 3;
      c.fillStyle = "#9ad0ff"; c.beginPath();
      c.moveTo(ax, ay); c.lineTo(ax - off * 6, ay - 5); c.lineTo(ax - off * 6, ay + 5); c.closePath(); c.fill();
    }
  }
  var C = g.curCard;
  if (!C) return;
  var hot = curBtnAt(g, g.mx, g.my), sig = [C.x, C.y, C.w, C.h, C.title, C.lines.map(function (l) { return (l.l || "") + "|" + l.t + "|" + (l.v != null ? Math.round(l.v * 20) : ""); }).join("~"),
    C.btns.map(function (b2) { return b2.label + (b2.dim ? "d" : "") + (b2.on ? "o" : "") + (b2 === hot ? "h" : ""); }).join(","), VW].join("\u0001");
  uiCached(c, "curcard", sig, C.x, C.y, C.w, C.h, function (c2) { drawCurCard(g, c2, C, hot); });
}
function curBrackets(c, b, col: string) {
  var x = b[0], y = b[1], w = b[2], h = b[3], s = Math.min(4, w / 3, h / 3);
  c.strokeStyle = col; c.lineWidth = 1; c.beginPath();
  c.moveTo(x, y + s); c.lineTo(x, y); c.lineTo(x + s, y);
  c.moveTo(x + w - s, y); c.lineTo(x + w, y); c.lineTo(x + w, y + s);
  c.moveTo(x, y + h - s); c.lineTo(x, y + h); c.lineTo(x + s, y + h);
  c.moveTo(x + w - s, y + h); c.lineTo(x + w, y + h); c.lineTo(x + w, y + h - s);
  c.stroke();
}
function drawCurCard(g: Game, c, C, hot) {
  rct(c, C.x, C.y, C.w, C.h, "rgba(10,13,22,0.92)");
  box(c, C.x, C.y, C.w, C.h, "#26344e");
  var x = C.x + CUR_PAD, y = C.y + CUR_PAD, k;
  c.save(); c.beginPath(); c.rect(C.x, C.y, C.w - 26, C.h); c.clip();
  txt(c, C.title, x, y + 7, 7, g.curGone ? "#ff9a8a" : "#ffd94a", "left", true);
  c.restore();
  y += CUR_TITLE;
  for (k = 0; k < C.lines.length; k++, y += CUR_LH) {
    var L = C.lines[k];
    if (L.l != null) txt(c, L.l, x, y + 5.5, 5.5, "#56698a", "left", true);
    if (L.v != null) {
      var bx = x + 34, bw = 36;
      rct(c, bx, y + 1.5, bw, 4, "#1d2a42");
      rct(c, bx, y + 1.5, Math.max(1, Math.round(bw * L.v)), 4, L.good ? "#ffd94a" : (L.bad ? "#ff7a5a" : "#7ac87a"));
      txt(c, L.t, bx + bw + 4, y + 5.5, 6, L.bad && !L.good ? "#ffb0a0" : "#c8d0dc");
    } else txt(c, L.t, L.l != null ? x + 34 : x, y + 5.5, 6, L.col || "#c8d0dc");
  }
  for (k = 0; k < C.btns.length; k++) {
    var b = C.btns[k];
    if (b.act === "cur:go") continue;   /* (the title is its own button: no box round it) */
    var h = b === hot && !b.dim;
    rct(c, b.x, b.y, b.w, b.h, b.armed ? "#7a1a12" : b.on ? "#6a3d12" : h ? (b.bad ? "#4a1e1a" : "#26385a") : "#141c2e");
    box(c, b.x, b.y, b.w, b.h, b.dim ? "#1d2a42" : b.armed ? "#ff7a5a" : b.on ? "#c87a2a" : b.bad ? "#7a3a32" : "#3a4e72");
    txt(c, b.label, b.x + b.w / 2, b.y + Math.min(b.h - 2.5, b.h / 2 + 2.5), b.h < 10 ? 6 : 6.5, b.dim ? "#3a4a66" : (b.bad ? "#ffb0a0" : "#ffffff"), "center", true);
  }
}
