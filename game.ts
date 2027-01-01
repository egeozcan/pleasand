/* =====================================================================
   PLEASAND  --  game.ts

   everything you see and touch: the sky, the picture of the grid, the
   glow, the bangs, the picker, the news ticker, the mouse, the keys,
   and the loop that runs it all sixty times a second.
   ===================================================================== */
"use strict";

/* (what this file keeps in g) */
interface Game {
  gw?: number; m?: Uint8Array; peasants?: Peasant[]; gh?: number; ducks?: Duck[]; fx?: Record<string, number>; aux?: Uint8Array;
  sh?: Uint8Array; px?: Uint32Array; gpx?: Uint32Array; t?: number; zmark?: Uint8Array; mx?: number; camI?: number; my?: number;
  cvx?: number; cvy?: number; thermal?: boolean; hush?: boolean; tipN?: number; tipW?: any; bootW?: number;
  parity?: number; snd?: Record<string, any>; ghosts?: any; causes?: Record<string, number>; hdrHit?: any; feed?: FeedLine[]; banners?: any; got?: Record<string, any>;
  cloneN?: any; bolts?: any; rings?: any; cx?: number; cy?: number; pcx?: number; pcy?: number; toolT?: number;
  size?: number; paused?: number; camJ?: number; cell?: number; stamp?: Uint32Array; vy?: Uint8Array;
  zlist?: Int32Array; pmark?: Uint32Array; pstack?: Int32Array; vc?: HTMLCanvasElement; vctx?: CanvasRenderingContext2D; img?: ImageData;
  gc?: HTMLCanvasElement; gctx?: CanvasRenderingContext2D; gimg?: ImageData; gc2?: HTMLCanvasElement; gc4?: HTMLCanvasElement; gc2x?: CanvasRenderingContext2D;
  gc4x?: CanvasRenderingContext2D; dep?: Uint8Array; haze?: Int8Array; wave?: Uint8Array; stripC?: HTMLCanvasElement; bg?: Uint32Array; stars?: { i: number; b: number; p: number; s: number }[];
  eaten?: number; camX?: number; camT?: number; whlAxis?: string; whlT?: number; edgeT?: number; edgeSide?: number;
  stripDrag?: any; arrowT?: number; arrowEnd?: number; svx?: number; stripN?: number; ay?: any; av?: number;
  ly?: any; camNote?: number; popRect?: any; feedHit?: any; debug?: boolean; fps?: number; ms?: number; stripX?: CanvasRenderingContext2D;
  stripI?: ImageData; stripP?: Uint32Array;
}

var UI_FONT = '"Menlo", "Consolas", "DejaVu Sans Mono", "Courier New", monospace';
/* (the field's size is in world.ts: VIEW_GW columns on screen, GH rows, a valley g.gw wide) */
var ROW0 = PLAY_Y + 2, ROWH = 10, FUN_N = 8, FUN_GAP = 4;
/* The picker ends just above the four fixed rows of controls. */
var SIZE_Y = 370, BTN_Y = 380, BTN2_Y = 390, BTN3_Y = 400, BTN_H = 10;
/* how fast time goes: sand ticks per frame, slowest first. SPEED_1 is normal */
var SPEEDS = [0.25, 0.5, 1, 2, 4], SPEED_NAMES = ["1/4", "1/2", "1x", "2x", "4x"], SPEED_1 = 2;
var TIPS = [
  "tip: pick PEASANT, grab one, and throw it at the hut",
  "tip: WHEEL changes the brush size. SHIFT-drag draws a straight line",
  "tip: middle-click picks up whatever is under the cursor. S and A make time slower and faster, R is a new village",
  "tip: PLANTS  draw a row of honeybells on the ground, then breadberries between. water one golden bell",
  "tip: pour some seeds near a duck",
  "tip: lightning in a duck pond is a terrible idea",
  "tip: peasants can swim. they cannot breathe under ice",
  "tip: put a nuke next to a cloner. then stand well back",
  "tip: lightning in a pond zaps everybody in the pond",
  "tip: fireworks make peasants happy. briefly",
  "tip: S slows time down. try it on a nuke",
  "tip: throw a peasant hard enough, straight up, and it goes to space",
  "tip: gas pools under ceilings. a hut has a ceiling",
  "tip: seeds on sand plus water make flowers. peasants like flowers",
  "tip: press T for thermal vision. peasants are 37 degrees. mostly",
  "tip: B turns the speech bubbles off, for a quieter village. they still talk; you just cannot read it",
  "tip: boil salt water and you get your salt back",
  "tip: hold HEAT on one end of a metal bar. watch the other end",
  "tip: water on lava makes a crust. the lava under it is still lava",
  "tip: COOL a cloud of steam and it snows",
  "tip: peasants build houses, stairs, ladders and bridges out of the wood they chop. give them trees",
  "tip: draw a stone cliff too tall to jump. somebody will put stairs or a ladder up it",
  "tip: dig a ditch too wide to leap. somebody will bridge it",
  "tip: hover over a blueprint to see what is planned. the faint blue cells",
  "tip: only peasants can make doors. water and sand cannot get through them. peasants can",
  "tip: burn a house down and they will rebuild it. if most of it is gone, they will mourn it",
  "tip: a lit window means somebody is home",
  "tip: bored peasants go exploring. build them somewhere high to explore",
  "tip: peasants walk through trees and bushes, and up or down through them when they want to",
  "tip: well-fed peasants have ideas. paint them some plants, or let them farm, and see what they think of",
  "tip: a peasant who has thought of something has a light bulb over their head. hover to see what they are up to",
  "tip: hover over the header to see what the village has thought of, and what might give them more ideas",
  "tip: once they know about buckets, set fire to a house and watch",
  "tip: ducks love wheat. the peasants will think of something",
  "tip: peasants who farm will chase ducks out of the wheat. throw one in and see",
  "tip: a village that knows buckets and landscaping, and lives a long way from water, digs itself a pond",
  "tip: spill a puddle on somebody's floor, or tip a pile of sand by their door, once they know landscaping. they will tidy it up",
  "tip: there is coal, iron ore and gold in the rock. a village that has dug enough holes will go looking for it",
  "tip: deep in the rock there is oil. a mine can smell it, and then they want a derrick",
  "tip: an oil well pours its overflow at the foot of the derrick. do not bring a torch",
  "tip: oil, a tank and a little iron: the peasants will eventually think of rocket packs",
  "tip: hover over the dark rock of a mine. the galleries go where the ore is",
  "tip: a watchtower has a ladder up the inside. a lift is quicker. iron makes a lift",
  "tip: paint some ICE where they walk. or COOL the pond and watch them cross it",
  "tip: throw a peasant onto a frozen pond. then another",
  "tip: hold HEAT on a lump of iron ore. what runs out of it sets as iron",
  "tip: paint some SNOW by the houses and wait for somebody to get bored. then duck",
  "tip: the peasants pick up what is left over: ash, salt, lumps of glass. hover over one to see their pockets",
  "tip: COOL a field and the wheat stops growing. a village that makes glass knows what to do about that",
  "tip: coal, salt and ash, ground fine, go bang. the peasants will work that out. eventually",
  "tip: open ROCK & ORE for coal, iron ore and gold. paint some near a mine",
  "tip: press Y, and pick up the pond",
  "tip: shut some water in iron and put a torch under it. then put a SAFETY VALVE in the lid, and try again"
];
/* and, in a valley wider than the screen, one of these in place of every fourth of those. (a list of their own: g.tipN
   counts round TIPS, and g.tipW round the two together. g.tip is the village's heap, tidy.ts's: the title card's count
   once shared the name, and a click on it gave the village a heap that was a number) */
var VALLEY_TIPS = [
  "tip: the valley is four screens wide. swipe sideways, Shift-wheel or \u2190/\u2192 to look along it",
  "tip: the strip under the field is the whole valley. drag it",
  "tip: G takes you back to the village"
];
function tipLine(g: Game) {
  if (camMax(g) <= 0) return TIPS[g.tipN];
  var k = g.tipW || 0;   /* (a wide valley: its own count, g.tipW; one of the valley's every fourth, starting with one) */
  return k % 4 === 0 ? VALLEY_TIPS[(k >> 2) % VALLEY_TIPS.length] : TIPS[(k - (k >> 2) - 1) % TIPS.length];
}

/* -------------------------------------------------------------------
   1. SMALL DRAWING HELPERS
   ------------------------------------------------------------------- */
function txt(c: CanvasRenderingContext2D, s: any, x: number, y: number, size: number, col: string, align?: CanvasTextAlign, bold?: boolean, maxWidth?: number) {
  c.fillStyle = col || "#fff";
  c.font = (bold ? "bold " : "") + (size || 8) + "px " + UI_FONT;
  c.textAlign = align || "left";
  if (maxWidth === undefined) c.fillText(s, x, y);
  else c.fillText(s, x, y, maxWidth);
  c.textAlign = "left";
}
function rct(c, x: number, y: number, w, h: number, col) { c.fillStyle = col; c.fillRect(x, y, w, h); }
function box(c, x: number, y: number, w: number, h: number, col: string) {
  c.strokeStyle = col; c.lineWidth = 1;
  c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}
/* Tiny pixel-art icons for the picker and status bar. */
function iconCanvas(rows: string[], cols) {
  var cv = document.createElement("canvas"); cv.width = rows[0].length; cv.height = rows.length;
  paintIcon(cv.getContext("2d"), 0, rows, cols);
  return cv;
}
function paintIcon(c: CanvasRenderingContext2D, left: number, rows: string[], cols) {
  for (var y = 0; y < rows.length; y++) for (var x = 0; x < rows[y].length; x++) {
    var ch = rows[y][x];
    if (ch !== ".") { c.fillStyle = cols[ch]; c.fillRect(left + x, y, 1, 1); }
  }
}
var SUMMER_STATUS = { suffix: "", color: "#ffd784", icon: iconCanvas([
  ".....r.....", ".r...r...r.", "..r.....r..", "....hhh....", "...hyyyg...",
  "rr.hyyyg.rr", "...gyyyg...", "....ggg....", "..r.....r..", ".r...r...r.", ".....r....."
], { r: "#eaa64e", h: "#fff1bd", y: "#ffda84", g: "#efb057" }) };
var WINTER_STATUS = { suffix: "", color: "#bfe9ff", icon: iconCanvas([
  ".....c.....", "...b.c.b...", "....cic....", ".c...i...c.", ".bb..i..bb.",
  "...iiwii...", ".bb..i..bb.", ".c...i...c.", "....cic....", "...b.c.b...", ".....c....."
], { b: "#79b8df", c: "#a8daf2", i: "#d0efff", w: "#f0fbff" }) };
var CLOUD_ROWS = ["....ccc....", "...clllcc..", ".cccllllcc.", "cllllllllld", ".ddddddddd."];
var CLOUD_PALETTE = { c: "#8491ae", l: "#a4aec5", d: "#68758f", r: "#82b7f2" };
var CLOUD_ICON = iconCanvas(["...........", "..........."].concat(CLOUD_ROWS), CLOUD_PALETTE);
var SUMMER_CLOUD = { suffix: " CLOUD", color: "#a4c9ef", icon: CLOUD_ICON };
var WINTER_CLOUD = { suffix: " CLOUD", color: WINTER_STATUS.color, icon: CLOUD_ICON };
var RAIN_STATUS = { suffix: " RAIN", color: "#a4c9ef", icon: iconCanvas(CLOUD_ROWS.concat([
  "...........", "...r...r...", "..r...r....", ".........r.", ".....r..r..", "....r......"
]), CLOUD_PALETTE) };
var SNOW_STATUS = { suffix: " SNOW", color: WINTER_STATUS.color, icon: WINTER_STATUS.icon };
function seasonStatus(g: Game) {
  var winter = isWinter(g), status = winter ? WINTER_STATUS : SUMMER_STATUS;
  if (seasonShower(g)) {
    if (!showerFalling(g)) status = winter ? WINTER_CLOUD : SUMMER_CLOUD;
    else status = winter ? SNOW_STATUS : RAIN_STATUS;
  }
  var name = seasonWeather(g).name.toUpperCase() + status.suffix;
  if (VARIED_SEASONS && hardyLayingIn(g)) name += " > " + seasonWinter(g).name.toUpperCase();
  return { name, color: status.color, icon: status.icon };
}
var ICONS = {
  layers: iconCanvas(["..ggggg.", "..dbbbdg", "..dbgdgg", "gggbgd..", "dbbbgd..", "dggggd..", "......bb", "......b."],
                     { g: "#ffbf77", d: "#985036", b: "#73e7ed" }),
  pump: iconCanvas([".ggggg..", ".gdddg..", ".gd.gg..", ".gd....b", ".gd..b..", "gggg.bb.", ".g.g.bb.", "........"],
                   { g: "#ffda69", d: "#aa7030", b: "#72d9ff" }),
  /* an arrow, the pointer of any screen: the one tool that looks, and touches nothing it is not asked to (cursor.ts) */
  cursor: iconCanvas(["w.......", "ww......", "wkw.....", "wkkw....", "wkkkw...", "wkkww...", "ww.kw...", "....w..."],
                     { w: "#f4f4f4", k: "#5a6a8a" }),
  peasant: iconCanvas(["..hhh...", ".hhhhh..", ".hhhhhH.", "..sse...", "..sss...", ".scccs..", "..cCc...", "..p.p..."],
                      { h: "#a8322a", H: "#5a1a1a", s: "#f1c7a0", e: "#101010", c: "#3a7ac8", C: "#2a1a10", p: "#4a3a2a" }),
  duck: iconCanvas(["........", "....hh..", "....heBB", "t..bbb..", "tbbbbbb.", ".bbWWbb.", "..bbbb..", "...f.f.."],
                   { h: "#2f7a3a", e: "#101010", B: "#e8c040", t: "#f0f0f0", b: "#8a6a4a", W: "#5a5a6e", f: "#f08a20" }),
  lightning: iconCanvas(["....yyy.", "...yyy..", "..yyy...", ".yyyyyy.", "....yy..", "...yy...", "..yy....", "..y....."],
                        { y: "#ffe860" }),
  firework: iconCanvas(["...r....", "..rrr...", "..www...", "..rrr...", "..www...", "..rrr...", "...y....", "..y.y..."],
                       { r: "#e8304a", w: "#f4f4f4", y: "#ffd040" }),
  heat: iconCanvas(["...r....", "..rr....", "..rro...", ".rroor..", ".rooyor.", "rooyyoor", "rooyyoor", ".rooyor."],
                   { r: "#e8401a", o: "#ff9a20", y: "#ffe070" }),
  cool: iconCanvas(["...b....", ".b.b.b..", "..bbb...", "bbbwbbb.", "..bbb...", ".b.b.b..", "...b....", "........"],
                   { b: "#8ad8ff", w: "#ffffff" }),
  nuke: iconCanvas(["......y.", ".....y..", "...kkk..", "..kgkkk.", ".kgkkkkk", ".kkkkkkk", ".kkkkkkk", "..kkkkk."],
                   { y: "#ffd040", k: "#3a3a2a", g: "#c8ff3a" }),
  /* the hand: open, in the peasants' own skin. and shut, holding something (the cursor's: hand.ts) */
  hand: iconCanvas(["...s.s..", ".s.s.s..", ".s.s.s.s", ".sssss.s", ".ssssss.", ".sssss..", "..ssss..", "..ssss.."], { s: "#f1c7a0" }),
  handShut: iconCanvas(["........", "........", "..ssss..", ".ssssss.", ".ssssss.", ".sssss..", "..ssss..", "..ssss.."], { s: "#f1c7a0" })
};

/* One small sprite sheet for the material brushes, shared by the picker
   and the touch palette. Each tile has a light, body, shadow and accent. */
var BRUSH_ICONS = (function () {
  var sheet = document.createElement("canvas");
  sheet.width = NMAT * 8; sheet.height = 8;
  var c = sheet.getContext("2d"), has = new Uint8Array(NMAT);
  function tile(v: number, light: string, body: string, shadow: string, accent: string, rows: string[]) {
    has[v] = 1;
    paintIcon(c, v * 8, rows, { h: light, b: body, s: shadow, a: accent });
  }
  var pile = [".....b..", "..h.....", "....b...", "...hh...", "..hbbb..", ".hhbbab.", ".bbabbsb", "abbbssss"];
  tile(MAT.SAND, "#fff0a3", "#f7c060", "#b3693e", "#d78b47", pile);
  tile(MAT.ASH, "#ccccce", "#92929a", "#525365", "#73727f", pile);
  tile(MAT.GUNPOWDER, "#ffb945", "#847577", "#494155", "#4d4556", pile);
  tile(MAT.BLASTGUM, "#ffb298", "#fa5145", "#9a2341", "#ffe473",
       [".....a.a", "......a.", "..bb.a.a", ".hhbbb..", "hhbbbbbs", "hbbbbbb.", ".bbbbbs.", "bbsssssb"]);
  tile(MAT.POPSEED, "#f5ffbc", "#cbf547", "#739f2d", "#65d6ff",
       ["...hb...", "a..bs..a", ".a....a.", "....hb..", ".hb.bb..", ".bs..s.a", "a..a..a.", ".aaaaa.."]);
  tile(MAT.SALT, "#ffffff", "#e0e0df", "#a49ba8", "#c2b9ba", pile);
  var drop = ["....b...", "...bb...", "..hbbb..", "..hbbbs.", ".hahbbbs", ".hhbbbbs", ".bbbbbss", "..sssss."];
  tile(MAT.WATER, "#91eaff", "#389bec", "#2752ae", "#ffffff", drop);
  tile(MAT.OIL, "#b18ecf", "#694558", "#432e44", "#ffcb91", drop);
  tile(MAT.SALTWATER, "#a9fced", "#32b5bc", "#126886", "#ffffff", drop);
  tile(MAT.ACID, "#e1ff89", "#8adc32", "#42932a", "#ffffff", drop);
  tile(MAT.HONEY, "#ffde67", "#f7a117", "#b9500d", "#fff6b0",
       ["hhhhhhhh", "bhbbbhbs", ".bs.bbs.", ".s..hb..", "....hb..", "...habs.", "...hbbs.", "....ss.."]);
  tile(MAT.FIZZ, "#ffafd5", "#ff559d", "#b12e78", "#ffffff",
       [".....hh.", ".a..h..b", ".....bs.", "...a....", ".hh...h.", "ha.b....", "b..s.hhb", ".bs.hbbs"]);
  /* (curios.ts) */
  tile(MAT.SOAP, "#ffffff", "#e8def8", "#a99cc8", "#bfe8ff",
       ["..a..a..", ".a......", "....a...", ".hhhhhh.", "hbbbbbbs", "hbbabbbs", "hbbbbbbs", ".ssssss."]);
  tile(MAT.MUD, "#a07a50", "#6b4a2b", "#3e2a18", "#8a6a3a",
       ["........", "........", "...hb...", "..hbbb..", ".hbbabbs", "hbbbbbbs", "bbabbbss", "ssssssss"]);
  tile(MAT.QUICKSILVER, "#ffffff", "#c3ccd6", "#6f7a88", "#ffffff", drop);
  tile(MAT.SPRINGMOSS, "#a8f08a", "#4fb85c", "#2a7040", "#e6ff9a",
       ["........", ".h...h..", "hbh.hbh.", "bbbhbbbh", "bbabbbab", "bbbbbbbb", "sbbsbbsb", "ssssssss"]);
  tile(MAT.GLOWCAP, "#d4fffb", "#4fd8d0", "#1f7f86", "#eae0c8",
       ["..hhhh..", ".hbbbbh.", "hbbhbbbh", "sbbbbbbs", "...as...", "...as...", "...as...", "..aass.."]);
  tile(MAT.PUFFBALL, "#fff8e6", "#e2d2a8", "#a8925e", "#ffb6d9",
       ["a.....a.", "...a....", "..hhhb..", ".hbbbbs.", ".hbhbbs.", ".bbbbbs.", "..ssss..", "........"]);
  /* (sundries.ts) */
  tile(MAT.FLOUR, "#ffffff", "#f2ead6", "#c8b896", "#e2d4b4",
       ["..a.a...", ".a......", "....hh..", "...hbbh.", "..hbbbbs", ".hbbabbs", "hbbbbbss", "ssssssss"]);
  tile(MAT.SUGAR, "#ffffff", "#eef0f8", "#a8aec4", "#ffffff",
       ["....a...", "..a.....", "...hh...", "..hbbh..", ".hbabbs.", ".hbbbbs.", "hbbbabbs", "ssssssss"]);
  tile(MAT.PEPPER, "#8e8680", "#4a4440", "#24201c", "#e8e0d8",
       [".a..a.a.", "..a...a.", "a..hb...", "..hbbs..", ".hbbbbs.", ".hbabbs.", "hbbbbbbs", "ssssssss"]);
  tile(MAT.SULFUR, "#fff59a", "#e8d23a", "#9a8418", "#ffffff", pile);
  tile(MAT.THERMITE, "#c08070", "#7a4a44", "#3e2422", "#d8dce4", pile);
  tile(MAT.INK, "#ff8a9a", "#e8304a", "#3a5af0", "#ffd84a",
       ["....b...", "...bb...", "..hbbb..", "..hbbbs.", ".haabsss", ".hbbbsss", ".bbbssss", "..sssss."]);
  tile(MAT.TAR, "#5a5658", "#1c1a1c", "#060506", "#8a8690",
       ["hhhhhhhh", "bbbbbbbb", ".bbbbbs.", "..bbs...", "..bbs...", "...bs...", "...bs...", "....a..."]);
  tile(MAT.ROAD, "#5c5c62", "#3a3a3e", "#222226", "#f0c840",
       ["........", "........", "........", "hhhhhhhh", "bbbbbbbb", "baabbaab", "bbbbbbbb", "ssssssss"]);
  /* (tidepool.ts) */
  tile(MAT.CORAL, "#ffb18e", "#fc5262", "#be3352", "#fff3c8",
       ["...a..a.", "a..h..h.", "h..b.bba", "bh.bbs.h", ".bbs..ab", "a..bhbs.", "hbbbs...", "...bs..."]);
  tile(MAT.OYSTER, "#c79eea", "#9274cd", "#423478", "#fff7e2",
       ["..hhhh..", ".hbbbbh.", "hbs..sbh", "bs.aa.sb", "ss.aa.ss", "hbbbbbbh", ".shbbhs.", "..ssss.."]);
  tile(MAT.PEARL, "#ffffff", "#faefff", "#aa8ad2", "#78e4ee",
       ["......h.", "...a.hhh", "..hbb.h.", ".hhbbbs.", ".hbbbbs.", ".abbass.", "..asss..", "........"]);
  tile(MAT.SEAGLASS, "#b0ffdd", "#56baac", "#2d6d7f", "#ffefaf",
       ["....hh..", "..hhbbh.", ".hbbbbs.", ".hbbass.", ".hbabbs.", "haabbbs.", ".bbsss..", ".ss....."]);
  tile(MAT.SPONGE, "#ffdb6c", "#f3bf37", "#9e5421", "#25c6c2",
       [".hhhhhh.", "hhbhsbhb", "hbsbbbbb", "hbbbbsbb", "hbbbsbbs", ".ssssss.", "..a..a..", "..a....."]);
  tile(MAT.KELP, "#c8ff90", "#53ae5e", "#247454", "#8fffea",
       ["...a....", "...a..h.", ".h..hbb.", ".bb.bs..", "..bbs.hh", ".h.bsbb.", "hbbsbs..", "..sbs..."]);
  tile(MAT.BLOWHOLE, "#e0fdff", "#65748b", "#36365a", "#40bfff",
       ["..h..h..", ".h.aa.h.", "a..aa..a", "...ha...", "..baab..", ".bbsbbb.", "bbbsbbbs", "bsssssss"]);
  tile(MAT.PUMICE, "#ebd0b1", "#c18e78", "#674f58", "#61cdff",
       ["........", "..hhhb..", ".hbbsbh.", "hbsbbbbs", "bbbsbsbs", ".bssssb.", "aa..aa..", "..aa..aa"]);
  tile(MAT.WOOD, "#ffce79", "#ba6c3e", "#764332", "#804123",
       [".....bb.", "...bbhbs", ".bbhhbbs", "hhbbbbbs", "bbhbbss.", "hahbss..", "hbhss...", "sbs....."]);
  tile(MAT.PLANT, "#bcef70", "#60b94e", "#288650", "#325c3a",
       [".....hhh", "....hhbb", "....bbs.", "hh..bs..", "hbbas...", ".bbbs...", "...as...", "...as..."]);
  tile(MAT.BREADBERRY, "#ffab90", "#fa3158", "#9d1c47", "#87ce4c",
       ["..a..aa.", "...aa...", "..aa.aa.", ".hbb.hbb", ".bbs.bbs", "..s.a.s.", "aa.a....", "..aa...."]);
  tile(MAT.BALM, "#ffffff", "#ffd75b", "#289888", "#91f3ce",
       ["...hh...", "..ahha..", ".hhbbhh.", ".hhbbhh.", "..ahha..", "aa.ss.aa", ".aassaa.", "...ss..."]);
  tile(MAT.BRIAR, "#ffce9d", "#ee4971", "#762348", "#c73857",
       [".....h..", "...h.b..", "h..baa.h", ".b.aa.b.", ".aaaabs.", "..as.s..", "..asb...", ".sa....."]);
  tile(MAT.MATCHRUSH, "#ffdc68", "#fa8124", "#954128", "#9fbc49",
       ["...h....", "..hbb.h.", "..hbs.bs", "...s..s.", "a..s.as.", "aa.sass.", ".aaa.s..", "..aas..."]);
  tile(MAT.FRAMECANE, "#fcf397", "#a9d955", "#378058", "#4fc689",
       ["...bs.aa", "...bsa..", "..hhhh..", "aa.bs...", "..abs.aa", "..hhhha.", "...bs...", "...bs..."]);
  tile(MAT.HONEYBELL, "#fff282", "#ffc01e", "#d66520", "#85c356",
       ["..aaaa..", ".aa.bba.", ".a.hbbs.", ".a.hbbs.", ".ahhbbbs", "aa.ssss.", ".a...h..", ".a......"]);
  tile(MAT.RAINCUP, "#befbff", "#30cfff", "#296faf", "#57c7ae",
       ["...h....", "...bb...", "a..s..a.", "ahbbhba.", ".abbsa..", "..aaa...", ".a.a.aa.", "..aaa..."]);
  tile(MAT.LEAPOD, "#fff692", "#ff8b21", "#d7472b", "#9bcc43",
       ["...hh...", "..hbbb..", "s.bbbs.s", "bs.ss.sb", ".bs..sb.", "..bbbb..", "aa.bs...", "..aaa..."]);
  tile(MAT.SKIFF, "#d4fff8", "#2aeee2", "#2e82c4", "#86d878",
       ["...h....", "...hb...", "...hbb..", ".a.hbbb.", "..ah....", "sbbbbbbs", ".ssssss.", "...aa..."]);
  tile(MAT.DUET, "#ffd2dd", "#ff4285", "#9d3e84", "#f0a2dd",
       [".hh..hh.", "hbbhhbbb", "hbbbbbbb", ".bbbbbs.", "..bbbs..", "...ss.aa", "aa.saa..", "..as...."]);
  tile(MAT.SPLITCAP, "#fff2aa", "#c26aff", "#7736bb", "#ffcca8",
       ["...hh...", ".hbbbbh.", "bbbssbbb", "sssaasss", "...aa...", "...aa...", "..a..a..", ".aa..aa."]);
  tile(MAT.FIRE, "#fff2ac", "#ffa024", "#f24b1a", "#ff6d13",
       ["....s...", "...ss...", ".s.sas..", ".sasba.s", ".abbbaa.", "abbhhbbs", "sbhhhba.", ".ahhha.."]);
  tile(MAT.LAVA, "#ffcf4d", "#ff6226", "#a82e21", "#6a3142",
       [".aa.bb..", "assbhbba", "ssbhbssa", "bbhbsaaa", "ashbbbss", "aabbshbb", "ssbssssa", ".sbaaaa."]);
  var rock = ["........", "...hhh..", "..hhhbb.", ".hhbbbb.", ".hbbbaas", "bbbaabbs", "bbabbbss", ".ssssss."];
  tile(MAT.STONE, "#b6afc8", "#787892", "#4b4967", "#545570", rock);
  tile(MAT.ORE, "#ffb565", "#86504a", "#503951", "#eb7637", rock);
  tile(MAT.GOLD, "#fffca3", "#ffc542", "#ab5a23", "#ffed69", rock);
  tile(MAT.COAL, "#88889e", "#454458", "#252438", "#646273", rock);
  tile(MAT.ROCKSALT, "#fff5ed", "#edcdd7", "#aa839d", "#cf97ab", rock);
  tile(MAT.MORTAR, "#c8bbb4", "#878388", "#615b67", "#b1a096", rock);
  var block = ["hhhhhhh.", "hbhbbhbs", "hhbbhbbs", "hbbhbbbs", "hbhbbbbs", "hhbbbbas", "hbbbbaas", ".ssssss."];
  tile(MAT.ICE, "#ecfcff", "#9eddff", "#519ddf", "#72bde8", block);
  tile(MAT.GLASS, "#b1ffff", "#468190", "#337a92", "#69bcc6", block);
  tile(MAT.METAL, "#ecf4ff", "#9bacc3", "#526077", "#758297", block);
  tile(MAT.INERT, "#ffefff", "#b193f4", "#6948b2", "#dbbafa", block);
  tile(MAT.SNOW, "#ffffff", "#acd9ff", "#81bde9", "#ffffff",
       ["...b....", ".s.h.s..", "..hhh...", "bhhahhhb", "..hhh...", ".s.h.s..", "...b....", "........"]);
  tile(MAT.SEED, "#ffdb80", "#c57a3c", "#8d4a2d", "#90c954",
       [".....aa.", "....aa..", "...aa...", "..hbb...", ".hhbbs..", ".hbbbs..", ".bbss...", ".ss....."]);
  tile(MAT.GAS, "#dcfc89", "#94b360", "#536738", "#78994e",
       ["......b.", "..h.....", ".....ba.", "...hb...", ".hhbbaa.", "hbbaaaas", ".aaasss.", "........"]);
  tile(MAT.TORCH, "#fff6ae", "#ffac27", "#f1591f", "#bd7443",
       ["....s...", "...sbs..", "..sbhbs.", "..bhhbs.", "..aaaa..", "...ba...", "...ba...", "...aa..."]);
  tile(MAT.FAUCET, "#d4e4ff", "#93a5c3", "#596588", "#55ceff",
       [".hhh....", "..b.....", "hhhhhhb.", "bbbbbbbb", "ssssssbb", "........", "......a.", ".....aa."]);
  tile(MAT.DRAIN, "#bfcce2", "#7488a3", "#445675", "#253048",
       ["..a..a..", "...aa...", "........", "hhhhhhhh", "babababs", "babababs", "babababs", "ssssssss"]);
  tile(MAT.CLONER, "#f5abff", "#c164ec", "#732bab", "#8835c5",
       ["hhhhbbbb", "hbbbaaab", "hbbbaaab", "hbbbaaab", "baabbbbs", "baabbbbs", "baabbbbs", "bbbbssss"]);
  var bricks = ["........", "hhhshhhh", "bbbsbbbb", "ssssssss", "hshhhhsh", "bsbbbbsb", "ssssssss", "aaasaaaa"];
  tile(MAT.BRICK, "#ede2cc", "#bcad9c", "#655b60", "#a59586", bricks);
  tile(MAT.FIREBRICK, "#fff5c3", "#e7c780", "#9d7040", "#ceab67", bricks);
  tile(MAT.CONCRETE, "#d5d3c3", "#aaa699", "#7c7676", "#908d83", block);
  tile(MAT.RUBBLE, "#b3a399", "#95877d", "#554f53", "#7b716e",
       ["........", "....hh..", "....bbs.", ".hh.ss..", "hbb...h.", "bbs..hbb", "ss.h.bbs", "..ba..ss"]);
  tile(MAT.RIMESTONE, "#cdfff5", "#48999a", "#215464", "#83fedd",
       ["....h...", "..h.b...", "..baab..", ".bbaabb.", ".bhasbs.", "bhaabsss", "bsabssss", ".ssssss."]);
  tile(MAT.TRESTLE, "#e5aa66", "#ad6c3b", "#714731", "#8d532c",
       ["hhhhhhhh", "bbbbbbbb", "hb....hb", "hbb..bhb", "hb.bb.hb", "hb.aa.hb", "hba..ahb", "bs....bs"]);
  tile(MAT.TURF, "#a9db60", "#5a9e3a", "#8d5334", "#be8042",
       [".h...h..", "...h.b.h", "hhhhhhhh", "bbbbbbbb", "sbbassbs", "aasaasaa", "sassasaa", "ssasssss"]);
  tile(MAT.VALVE, "#ffde77", "#c58d36", "#74522c", "#97a1b5",
       ["..hhhh..", ".b.aa.b.", "..bbbb..", "...aa...", "..hbbb..", "hhhbbbhh", "bbbaaabb", "ssssssss"]);
  return { sheet, has };
})();

/* the sparkle on a cell of inert */
var INERT_GLINT = hex32("#f6f0ff");

/* the colour of mushroom-cloud smoke by how much life it has left: grey, then ember, then white-hot */
var MUSH_PAL = (function () {
  var t = new Uint32Array(256), grey = [86, 88, 98], warm = [190, 90, 40], hot = [255, 210, 140];
  for (var a = 0; a < 256; a++) {
    var f = a / 255, c;
    if (f < 0.55) c = [lerp(grey[0], warm[0] * 0.6, f / 0.55), lerp(grey[1], warm[1] * 0.6, f / 0.55), lerp(grey[2], warm[2] * 0.6, f / 0.55)];
    else if (f < 0.8) c = [lerp(warm[0] * 0.6, warm[0], (f - 0.55) / 0.25), lerp(warm[1] * 0.6, warm[1], (f - 0.55) / 0.25), lerp(warm[2] * 0.6, warm[2], (f - 0.55) / 0.25)];
    else c = [lerp(warm[0], hot[0], (f - 0.8) / 0.2), lerp(warm[1], hot[1], (f - 0.8) / 0.2), lerp(warm[2], hot[2], (f - 0.8) / 0.2)];
    t[a] = rgb32(c, 0.9 + Math.random() * 0.2);
  }
  return t;
})();

/* -------------------------------------------------------------------
   2. SETTING UP
   ------------------------------------------------------------------- */
/* the width a new valley is: four screens, unless the page (or a test) asks for another */
function gameBootW() {
  var w = typeof window !== "undefined" && window && window.PLEASAND_GW ? Math.round(window.PLEASAND_GW) : WORLD_GW;
  return Math.max(VIEW_GW, w || WORLD_GW);
}
function gameInit(g: Game) {
  g.bootW = gameBootW();
  gameGrid(g, g.bootW);
  g.tick = 0; g.parity = 0;
  g.fx = { boom: 0, bigboom: 0, hiss: 0, whoosh: 0, bloom: 0, burst: 0, whistle: 0, thunder: 0, zap: 0,
           pop: 0, thud: 0, splat: 0, die: 0, ghost: 0, whee: 0, fanfare: 0, splash: 0, quack: 0, peep: 0, squeak: 0,
           hammer: 0, saw: 0, idea: 0, pick: 0, clang: 0, clank: 0, bell: 0, clap: 0 };
  g.snd = {};
  g.peasants = []; g.ghosts = []; g.pid = 0; g.rip = 0; g.astronauts = 0; g.causes = {}; g.duckRip = 0; g.pop = null; g.hdrHit = [];
  g.feed = []; g.banners = []; g.got = {}; g.cloneN = {}; g.cloneSrc = {}; g.bolts = []; g.rings = []; g.shake = 0; g.flash = 0; g.fwGlow = null;
  g.ducks = []; g.did = 0; g.heldDuck = null;
  g.sites = []; g.sid = 0;
  g.held = null; g.cx = 0; g.cy = 0; g.pcx = 0; g.pcy = 0; g.cvx = 0; g.cvy = 0; g.toolT = 0;
  g.tipN = irnd(TIPS.length);   /* (the dice rolled where they always were: a village that never clicks it plays as it did) */
  gamePicture(g);
  gameSky(g);
  g.sel = FUN_N; g.moreOpen = 0; g.moreLast = -1; g.cur = null; g.curGone = null; g.curCard = null; g.curFollow = false; g.curGrab = null; g.size = 5; g.paused = 0; g.speed = SPEED_1; g.speedAcc = 0; g.lx = null; g.ax = null;
  camReset(g);
  sandLandscape(g);
  camHome(g, true);
  g.camJ = g.camI;   /* (where a new valley opens is no move of the hand's: nothing to journal) */
}
/* the grid, and the scratch that goes with it, for a valley w wide */
function gameGrid(g: Game, w) {
  g.cell = CELL; g.gw = w; g.gh = GH;
  var n = w * GH;
  g.m = new Uint8Array(n);
  g.stamp = new Uint32Array(n);
  g.aux = new Uint8Array(n);
  g.sh = new Uint8Array(n);
  g.vy = new Uint8Array(n);
  g.zmark = new Uint8Array(n); g.zlist = new Int32Array(n + 8); g.zn = 0; g.zt = 0;
  g.pmark = new Uint32Array(n); g.pstack = new Int32Array(n); g.pgen = 0; g.pressList = new Int32Array(Math.max(0, Math.min(PRESS_TRIES, n))); g.pressN = 0;
  partInit(g);
  heatInit(g);
}
/* the picture is drawn into a canvas at grid size, then the part of it in view is stretched onto the screen */
function gamePicture(g: Game) {
  var w = g.gw;
  g.vc = document.createElement("canvas"); g.vc.width = w; g.vc.height = GH;
  g.vctx = g.vc.getContext("2d");
  g.img = g.vctx.createImageData(w, GH);
  g.px = new Uint32Array(g.img.data.buffer);
  /* and the glow: hot cells only, shrunk twice (which blurs them), then laid over the top. (the small two are one
     screen's worth: they are made from the part of it in view) */
  g.gc = document.createElement("canvas"); g.gc.width = w; g.gc.height = GH;
  g.gctx = g.gc.getContext("2d");
  g.gimg = g.gctx.createImageData(w, GH);
  g.gpx = new Uint32Array(g.gimg.data.buffer);
  picSmall(g);
  g.dep = new Uint8Array(w);
  g.haze = new Int8Array(GH);
  g.wave = new Uint8Array(w);
  g.stripC = null;
}
/* the glow's small two, one screen's worth (as many columns as the screen shows: SCR_GW), made again when that changes */
function picSmall(g: Game) {
  var w2 = Math.ceil(SCR_GW / 2), w4 = Math.ceil(SCR_GW / 4);
  if (g.gc2 && g.gc2.width === w2) return;
  g.gc2 = document.createElement("canvas"); g.gc2.width = w2; g.gc2.height = Math.ceil(GH / 2);
  g.gc4 = document.createElement("canvas"); g.gc4.width = w4; g.gc4.height = Math.ceil(GH / 4);
  g.gc2x = g.gc2.getContext("2d"); g.gc4x = g.gc4.getContext("2d");
}
/* a valley of another width, in place: for a save that is, or a NEW one that is to be. the brush, the speed and the
   rest of the panel stay as they are; the sky is painted with the side dice, so the village's dice do not move */
/* (the stars are read by the observatory, heavens.ts, so the sky of a valley made another width is rolled on dice of its
   own, seeded from the width and the tick: the same on a replay, and never the village's dice or the picture's) */
function gameSkyOwn(g: Game) {
  var keep = Math.random, own = rngMake((g.gw * 40503 + 0x51de) >>> 0);   /* (by the width alone: one sky a width) */
  Math.random = own.random;
  try { gameSky(g); } finally { Math.random = keep; }
}
function gameResize(g: Game, w) {
  w = Math.max(VIEW_GW, Math.round(w));
  gameGrid(g, w);
  layoutRefit();   /* (the screen shows no more of a valley than there is of it: touch.ts) */
  gamePicture(g);
  gameSkyOwn(g);
  /* (scratch the other modules make for themselves, at the old size: made again at the new one when next wanted) */
  ["navSeen", "navShut", "navCost", "navFrom", "navHow", "navLad", "navHeapI", "navHeapF", "bmark", "dmask", "mcave", "lboost",
   "lboostY", "tGround", "seenAt"].forEach(function (k) { delete g[k]; });
  g.vrange = { x0: 0, x1: w - 1 };
  camClamp(g);
  return g;
}
/* NEW: a valley the width a new one is (it may have been another, loaded from a save) */
function gameNew(g: Game) {
  saveReadGeneration++;
  delete g.blueprints;
  /* (in a wide valley, whatever stroke or line the hand had going belongs to the old one: it ends, and the press with it) */
  if (camMax(g) > 0 || g.gw !== (g.bootW || gameBootW())) { g.lx = null; g.ax = null; if (g.down) g.eaten = 1; }
  if (g.gw !== (g.bootW || gameBootW())) gameResize(g, g.bootW || gameBootW());
  g.moreOpen = 0;
  /* (and CURSOR: nothing of the old valley selected, nor the view held) */
  if (g.curGrab) { g.curGrab = null; CAM_HELD = false; }
  g.cur = null; g.curGone = null; g.curCard = null; g.curFollow = false; g.curArm = null;
  if (VARIED_SEASONS) g.feed.length = 0;   /* the last valley’s news, including unkeyed forecasts in old saves */
  sandLandscape(g);
  camHome(g, true);
  g.camJ = g.camI;
}

/* -------------------------------------------------------------------
   2b. LOOKING ALONG THE VALLEY: the camera

   the valley is wider than the screen. g.camX is the column at the left
   edge of the view (a float: it glides), g.camT where it is gliding to,
   and g.camI the whole column the picture is drawn from this frame. the
   camera is not the village's: it never rolls its dice, and it only moves
   when you move it.
   ------------------------------------------------------------------- */
var CAM_EASE = 0.35, CAM_EDGE = 12, CAM_DWELL = 12, CAM_KEYPAN = [2, 10], CAM_NOTCH = 24;
function camMax(g: Game) { return Math.max(0, g.gw - SCR_GW); }
function camClamp(g: Game) {
  var M = camMax(g);
  g.camX = clamp(g.camX || 0, 0, M); g.camT = clamp(g.camT == null ? g.camX : g.camT, 0, M);
  g.camI = Math.round(g.camX);
}
function camReset(g: Game) {
  g.camX = g.camT = 0; g.camI = 0; g.camJ = 0;
  g.whlAxis = null; g.whlT = 0; g.edgeT = 0; g.edgeSide = 0; g.stripDrag = null; g.arrowT = 0;
}
/* where the village is: the middle of its houses, else of its living peasants, else of the valley. null if nobody */
function camVillageX(g: Game) {
  var n = 0, x = 0, k;
  for (k = 0; k < g.sites.length; k++) if (g.sites[k].kind === "house") { n++; x += (g.sites[k].x0 + g.sites[k].x1) / 2; }
  if (!n) for (k = 0; k < g.peasants.length; k++) if (!g.peasants[k].dead && g.peasants[k].state !== "space") { n++; x += g.peasants[k].x; }
  return n ? x / n : null;
}
/* centre the view on column x: gliding, or (now) at once */
function camGo(g: Game, x: number, now?: boolean) {
  g.camT = clamp(x - SCR_GW / 2, 0, camMax(g));
  if (now) { g.camX = g.camT; g.camI = Math.round(g.camX); }
}
function camHome(g: Game, now: boolean) {
  var x = camVillageX(g);
  camGo(g, x == null ? g.gw / 2 : x, now);
  return x != null;
}
/* the camera into the journal, once it has come to rest (a glide snapping, a drag or a swipe ending), and before
   anything else is journalled: one entry a move, not sixty */
function camJournal(g: Game) {
  if (g.camI === g.camJ) return;
  g.camJ = g.camI;
  /* (u: the harness's count of updates, sixty a second, paused or not, that it is to be put back after) */
  saveInput(g, "cam", { x: g.camI, u: Math.round(g.t * 60) - (CAM_IN_UPDATE ? 1 : 0) });
}
/* a pan by d cells, straight away (a swipe, a drag): the picture stays under your fingers */
function camPan(g: Game, d) {
  g.curFollow = false;   /* (the view taken by hand: cursor.ts) */
  g.camX = g.camT = clamp(g.camX + d, 0, camMax(g));   /* (from where the view is, not where a glide was going) */
  /* (camI, what is drawn and what a click lands on, follows at the next update: the two never disagree) */
}
/* is the hand doing something a drag can carry along past the edge of the view? */
function camDragging(g: Game) {
  if (!g.down || g.stripDrag || g.eaten || g.moreOpen) return false;
  /* (something actually going on in the field: a stroke under way, a ruled line, somebody held. a press on the picker,
     or an eyedrop, is not) */
  return !!(g.held || g.heldDuck || g.ax != null || g.lx != null || (g.hand && g.hand.held));   /* (and a lump in the hand: hand.ts) */
}
/* which side of the field the hand is carrying the view to, and how hard: past the left or right side (corners too), or
   in the edge of the field beside it, within the field's rows. dragged up into the header, or down into the bar, it is
   neither. {side: -1, 0 or 1, depth: 0 .. 1} */
function camEdge(g: Game) {
  var inRows = g.my >= PLAY_Y && g.my < PLAY_B, lx = g.mx - PANEL, rx = VW - g.mx;
  if (!inRows && g.mx >= 0 && g.mx < VW && g.my >= 0 && g.my < VH) return { side: 0, depth: 0 };   /* (the header, the strip, the bar: on the canvas, not past a side of it) */
  if (lx < 0 || (lx < CAM_EDGE && inRows)) return { side: -1, depth: clamp((CAM_EDGE - lx) / CAM_EDGE, 0, 1) };
  if (rx <= 0 || (rx < CAM_EDGE && inRows)) return { side: 1, depth: clamp((CAM_EDGE - rx) / CAM_EDGE, 0, 1) };
  return { side: 0, depth: 0 };
}
/* (the camera journal's rows say which update they belong before: one made in an update, before the world moves, goes
   before it; one made by the hand between updates, after the last) */
var CAM_IN_UPDATE = false;
/* once an update, at sixty a second whatever the speed, paused or not */
function camStep(g: Game) {
  var M = camMax(g), before = g.camI;
  if (M <= 0) { g.camX = g.camT = 0; g.camI = 0; return; }
  /* the arrow keys: held, faster the longer they are held (with Shift, they page instead: gameKey) */
  var dir = (g.keys.arrowright ? 1 : 0) - (g.keys.arrowleft ? 1 : 0);
  if (dir && !g.keys.shift) {
    g.curFollow = false;   /* (the view taken by hand: cursor.ts) */
    g.arrowT = Math.min(30, (g.arrowT || 0) + 1);
    g.camT = clamp(g.camX + dir * lerp(CAM_KEYPAN[0], CAM_KEYPAN[1], g.arrowT / 30), 0, M);   /* (from where the view is) */
    g.camX = g.camT;
  } else { if (g.arrowT) g.arrowEnd = 1; g.arrowT = 0; }
  /* edge pan: dragging something (a stroke, a ruled line, somebody held) into the edge of the view carries the view
     along. after a moment in the edge, or at once if it came in moving that way */
  var side = 0, depth = 0;
  if (camDragging(g)) { var ed = camEdge(g); side = ed.side; depth = ed.depth; }
  if (!side) { g.edgeT = 0; g.edgeSide = 0; }
  else {
    if (side !== g.edgeSide) { g.edgeSide = side; g.edgeT = 0; if ((g.svx || 0) * side > 1.5) g.edgeT = CAM_DWELL; }
    if (++g.edgeT >= CAM_DWELL) {
      g.camT = clamp(g.camX + side * lerp(1, 8, depth), 0, M);
      g.camX = g.camT;
    }
  }
  /* and the glide */
  if (Math.abs(g.camT - g.camX) < 0.05) {
    if (g.camX !== g.camT) { g.camX = g.camT; g.camI = Math.round(g.camX); camJournal(g); }
  } else g.camX += (g.camT - g.camX) * CAM_EASE;
  g.camI = Math.round(g.camX);
  if (g.arrowEnd) { g.arrowEnd = 0; camJournal(g); }   /* (the arrows let go: the view as this update has it) */
  /* (a pan by hand, journalled when the hand lets go: see the wheel and the strip) */
  if (g.camI !== before && !g.stripDrag && !g.whlAxis && !side && !dir && g.camX === g.camT && !CAM_HELD) camJournal(g);
}
/* after a load: the view the save had (clamped to this valley), or the village if it had none; and the village's range,
   if the save is from before there was one */
function camLoaded(g: Game) {
  var had = typeof g.camX === "number";
  if (!had) { g.camX = g.camT = 0; }
  camClamp(g);
  if (!had) camHome(g, true);
  if (!g.vrange || !(g.vrange.x0 >= 0) || !(g.vrange.x1 < g.gw) || g.vrange.x1 < g.vrange.x0) vRangeSet(g);
  g.camJ = g.camI; g.stripN = 0;
  g.whlAxis = null; g.edgeT = 0; g.edgeSide = 0; g.stripDrag = null; g.arrowT = 0; g.eaten = 0;
}
/* a step of a page or a notch: on from where a glide the same way is going, or from where the view is if it was going
   the other way (End, then Shift-Left, goes left) */
function camNudge(g: Game, d: number) {
  g.curFollow = false;   /* (the view taken by hand lets go of FOLLOW, whether or not it can go any further: cursor.ts) */
  var base = (g.camT - g.camX) * d > 0 ? g.camT : g.camX;
  g.camT = clamp(base + d, 0, camMax(g));
}
/* the wheel. a gesture is a run of events with gaps under 150ms; its axis is whichever its first real movement was
   along. sideways pans (a trackpad swipe, Shift and the wheel), up and down is the brush size, as it always was */
function camWheelGesture(g: Game, dx: number, dy: number, mode, shift: boolean, now: number, scale: number) {
  /* (a valley one screen wide has nothing to look along: the wheel is what it always was, the brush, on any deltaY) */
  if (camMax(g) <= 0) return dy ? (dy > 0 ? 1 : -1) : 0;
  camWheelEnd(g, now);   /* (the last gesture, if it is over: journalled before this one starts) */
  var px = mode === 1 ? 16 : (mode === 2 ? 400 : 1);
  dx *= px; dy *= px;
  if (shift && !dx) { dx = dy; dy = 0; }
  if (!g.whlAxis || now - g.whlT > 150) {
    if (!dx && !dy) return null;
    g.whlAxis = Math.abs(dx) > Math.abs(dy) || shift ? "x" : "y";
  }
  g.whlT = now;
  if (g.whlAxis === "y") return dy ? (dy > 0 ? 1 : -1) : 0;
  if (!dx) return 0;
  /* (a trackpad, or a wheel that counts in lines or pages: as far as it says, in the canvas's pixels. Shift and a
     notched wheel: a notch at a time, gliding) */
  if (!shift) { camPan(g, clamp(dx * scale / CELL, -SCR_GW, SCR_GW)); return 0; }
  camNudge(g, (dx > 0 ? 1 : -1) * CAM_NOTCH);
  return 0;
}
/* the end of a wheel gesture: 150ms with nothing (looked at once an update) */
function camWheelEnd(g: Game, now: number) {
  if (g.whlAxis && now - g.whlT > 150) { g.whlAxis = null; if (g.camX === g.camT) camJournal(g); }   /* (a glide journals itself when it gets there) */
}

/* -------------------------------------------------------------------
   3. PAINTING AND TOOLS
   ------------------------------------------------------------------- */
function sandDab(g: Game, cx: number, cy: number, v: number, solid: boolean) {
  var r = g.size, ix = Math.round(cx), iy = Math.round(cy), pour = SAND_POUR[v], j;
  if (meadowPlant(v)) { meadowDab(g, ix, iy, r, v); return; }
  for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) {
    if (dx * dx + dy * dy > r * r + r) continue;
    var x = ix + dx, y = iy + dy;
    if (x < 0 || y < 0 || x >= g.gw || y >= g.gh) continue;
    j = y * g.gw + x;
    if (g.m[j] === MAT.INERT && v !== MAT.EMPTY) continue;   /* only erasing moves it */
    if (!pour) {
      if ((v === MAT.STAINED || v === MAT.BLASTGUM) && g.m[j] === v) continue;   /* keep pane colours and burning fuses */
      if (tideIs(v) && (g.m[j] === v || (v === MAT.SPONGE && g.m[j] === MAT.WETSPONGE))) continue;
      sandPlace(g, j, v);
      if (v === MAT.STAINED) g.aux[j] = irnd(3);   /* (a pane of its own colour to a grain) */
    }
    else if (g.m[j] === MAT.EMPTY && (solid || Math.random() < pour)) sandPlace(g, j, v);
  }
}
function sandStroke(g: Game, ax, ay, bx, by, v: number, solid: boolean) {
  var dx = bx - ax, dy = by - ay;
  var n = Math.min(Math.max(300, g.gw + g.gh), Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / Math.max(1, g.size * 0.5))));
  for (var s = 0; s <= n; s++) sandDab(g, ax + dx * s / n, ay + dy * s / n, v, solid);
}
function curPick(g: Game) { return PICK[g.sel]; }
/* the cell under the cursor */
function cellAt(g: Game) {
  if (layerOn(g)) return layerCellAt(g, g.mx, g.my);
  var p = sandCell(g);
  return Math.round(p.y) * g.gw + Math.round(p.x);
}
/* what a cell is called, for the readout */
var MAT_NAME = [];
PICK.forEach(function (p) { if (!p.tool) MAT_NAME[p.m] = p.name; });
MAT_NAME[MAT.EMPTY] = "AIR"; MAT_NAME[MAT.STEAM] = "STEAM"; MAT_NAME[MAT.SMOKE] = "SMOKE";
MAT_NAME[MAT.EMBER] = "EMBER"; MAT_NAME[MAT.FLOWER] = "FLOWER"; MAT_NAME[MAT.LITTER] = "LEAF LITTER";
MAT_NAME[MAT.PACKSNOW] = "PACKED SNOW"; MAT_NAME[MAT.ROCKSALT] = "ROCK SALT";
/* the things only peasants make */
MAT_NAME[MAT.PLANK] = "PLANKS"; MAT_NAME[MAT.DOOR] = "DOOR"; MAT_NAME[MAT.LADDER] = "LADDER"; MAT_NAME[MAT.STAIRS] = "STAIRS";
MAT_NAME[MAT.BED] = "BED"; MAT_NAME[MAT.SAPLING] = "SAPLING";
MAT_NAME[MAT.PIP] = "BERRY PIP"; MAT_NAME[MAT.KINDLING] = "RUSH KINDLING";
MAT_NAME[MAT.GRATE] = "DRAIN GRATE"; MAT_NAME[MAT.THATCH] = "THATCH";
MAT_NAME[MAT.SOIL] = "TILLED EARTH"; MAT_NAME[MAT.CROP] = "YOUNG WHEAT"; MAT_NAME[MAT.WHEAT] = "RIPE WHEAT"; MAT_NAME[MAT.LAMP] = "LANTERN";
MAT_NAME[MAT.COAL] = "COAL"; MAT_NAME[MAT.ORE] = "IRON ORE"; MAT_NAME[MAT.GOLD] = "GOLD"; MAT_NAME[MAT.BRICK] = "STONEWORK"; MAT_NAME[MAT.GIRDER] = "IRON GIRDER"; MAT_NAME[MAT.VALVE] = "SAFETY VALVE";
MAT_NAME[MAT.LINEN] = "WASHING";   /* (on a line, between the flats: storeys.ts. theirs, not the picker's) */
MAT_NAME[MAT.CONCRETE] = "CONCRETE"; MAT_NAME[MAT.STAINED] = "STAINED GLASS"; MAT_NAME[MAT.FIREBRICK] = "FIREBRICK"; MAT_NAME[MAT.MOONROCK] = "MOON ROCK";
MAT_NAME[MAT.FOAM] = "FOAM"; MAT_NAME[MAT.FUMES] = "QUICKSILVER FUMES"; MAT_NAME[MAT.SPORES] = "GIGGLE SPORES";   /* (earned: curios.ts) */
MAT_NAME[MAT.DOUGH] = "DOUGH"; MAT_NAME[MAT.BREAD] = "BREAD"; MAT_NAME[MAT.CARAMEL] = "CARAMEL"; MAT_NAME[MAT.CANDY] = "CANDY";
MAT_NAME[MAT.STINK] = "SULFUR STINK"; MAT_NAME[MAT.BURNSULFUR] = "BURNING SULFUR"; MAT_NAME[MAT.BURNTHERMITE] = "BURNING THERMITE";   /* (made: sundries.ts) */
MAT_NAME[MAT.WETSPONGE] = "WET SPONGE";
/* a cell partway through melting, boiling or setting says so */
var MAT_UP = [], MAT_DOWN = [];
MAT_UP[MAT.WATER] = MAT_UP[MAT.SALTWATER] = MAT_UP[MAT.FIZZ] = MAT_UP[MAT.FOAM] = "boiling"; MAT_UP[MAT.MUD] = "drying"; MAT_UP[MAT.ICE] = MAT_UP[MAT.SNOW] = MAT_UP[MAT.PACKSNOW] = "melting";
MAT_UP[MAT.RUBBLE] = MAT_UP[MAT.STONE] = MAT_UP[MAT.GLASS] = MAT_UP[MAT.METAL] = MAT_UP[MAT.ORE] = MAT_UP[MAT.BRICK] = MAT_UP[MAT.GIRDER] = MAT_UP[MAT.VALVE] = "melting";
MAT_UP[MAT.CONCRETE] = MAT_UP[MAT.STAINED] = MAT_UP[MAT.FIREBRICK] = MAT_UP[MAT.MOONROCK] = "melting"; MAT_UP[MAT.SAND] = MAT_UP[MAT.SOIL] = "fusing"; MAT_UP[MAT.ACID] = "boiling";
MAT_UP[MAT.INK] = "boiling"; MAT_UP[MAT.BREAD] = "toasting";   /* (sundries.ts) */
MAT_UP[MAT.SEAGLASS] = MAT_UP[MAT.BLOWHOLE] = MAT_UP[MAT.PUMICE] = "melting";
MAT_DOWN[MAT.INK] = "freezing";
MAT_DOWN[MAT.WATER] = MAT_DOWN[MAT.SALTWATER] = MAT_DOWN[MAT.FIZZ] = MAT_DOWN[MAT.FOAM] = "freezing"; MAT_DOWN[MAT.STEAM] = "condensing"; MAT_DOWN[MAT.LAVA] = "setting";
function cellReadout(g: Game, j: number) {
  var v = g.m[j], e = g.lat[j], name = MAT_NAME[v] || "", s;
  if (v === MAT.LAVA && g.aux[j] === MAT.GLASS) name = "MOLTEN GLASS";
  else if (v === MAT.LAVA && g.aux[j] === MAT.METAL) name = "MOLTEN METAL";
  else if (v === MAT.PLANK && g.aux[j] === 1) name = "WINDOW";
  else if (v === MAT.STAINED) name = ["RUBY", "GREEN", "AMBER"][g.aux[j] % 3] + " GLASS";
  if (plantFoliage(v) && g.aux[j] >= PLANT_WILT) name = "WITHERING " + name;
  /* part of something they built, or are building */
  var site = bReadout(g, j), tide = tideIs(v);
  if (site && !tide) name = name + " · " + site;
  s = name + "  " + heatLabel(g.T[j]);
  if (meadowPlant(v)) s += "  " + meadowReadout(g, j);
  if (plantWinter(g) && (v === MAT.SEED || v === MAT.PIP)) s += "  dormant until summer";
  else if (v === MAT.PIP) s += "  needs wet earth and room";
  if (curiosIs(v)) s += curiosReadout(g, j, v);
  if (sundriesIs(v)) s += sundriesReadout(g, j, v);
  /* While melting, leave room for the percentage below even on a narrow phone. */
  if (tide && !(e > 0 && MAT_UP[v])) s += tideReadout(g, j, v);
  if (v === MAT.BLASTGUM) s += g.aux[j] ? "  lit · " + (Math.ceil(g.aux[j] / 6) / 10).toFixed(1) + "s" : "  sticks · light with fire";
  if (v === MAT.POPSEED) s += g.aux[j] ? "  swelling!" : "  dry · add water";
  if (v === MAT.HONEY || v === MAT.FIZZ) {
    var lift = fizzClock(g.aux[j]);
    if (lift) s += lift > FIZZ_RISE ? "  ripple" : lift > FIZZ_PAUSE ? "  rising" : "  hanging";
    else if (v === MAT.HONEY) s += g.T[j] >= 60 ? "  runny" : "  thick";
  }
  /* (wet concrete going off: wonders.ts) */
  if (v === MAT.MORTAR) s += "  " + (g.aux[j] & 128 ? "in its form, " : "") + "setting " + Math.min(99, Math.round((g.aux[j] & 127) / W_SET * 100)) + "%";
  /* (a wall with steam shut in behind it: pressure.ts) */
  var hotW = prHotAt(g, j);
  if (hotW) s += hotW.strain > 0 ? "  straining " + Math.min(99, Math.round(hotW.strain / PR_HOLD * 100)) + "%" : "  rattling";
  else if (v === MAT.VALVE && prVenting(g, j)) s += "  venting";
  /* Each grain melts and sets at its own share of the nominal latent heat. */
  if (e > 0 && MAT_UP[v]) s += "  " + MAT_UP[v] + " " + Math.min(99, Math.round(e / heatLat(g, j, HEAT_HI_L[v]) * 100)) + "%";
  else if (e < 0 && MAT_DOWN[v]) {
    var L = v === MAT.LAVA ? HEAT_HI_L[g.aux[j] || MAT.STONE] : HEAT_LO_L[v];
    s += "  " + MAT_DOWN[v] + " " + Math.min(99, Math.round(-e / heatLat(g, j, L) * 100)) + "%";
  }
  /* A long building label can push the whole condition off a phone. */
  if (site && tide) s += " · " + site;
  return s + evaporationReadout(g, j);
}
function sandBrush(g: Game) { return g.btn === 2 ? MAT.EMPTY : curPick(g).m; }   /* right button always erases */
/* (the cell under the cursor is one in view: past the edge of it, while a stroke is carried along, the edge's) */
function sandCell(g: Game) { var c = g.camI || 0; return { x: clamp(g.cx, c, Math.min(g.gw, c + SCR_GW) - 1), y: clamp(g.cy, 0, g.gh - 1) }; }
function inPlay(g: Game) { return g.mx >= PANEL && g.mx < VW && g.my >= PLAY_Y && g.my < PLAY_B && !moreIn(g, g.mx, g.my); }   /* (a flyout covers the field) */
function painting(g: Game) { var p = curPick(g); if (p.tool === "cursor" || p.tool === "layers") return false; return g.btn === 2 || (!p.tool && p.m !== MAT.NUKE); }   /* (CURSOR paints nothing, with any button: cursor.ts) */

function sandPaint(g: Game) {
  if (!g.down || g.btn === 1 || g.keys.alt || g.ax != null || !painting(g) || g.stripDrag || g.eaten) { g.lx = null; return; }
  /* (a stroke already going may be dragged past the side of the field: it goes on at the edge, and the view along) */
  if (!inPlay(g)) {
    /* (only out past the left or the right side, where the view is carried along, corners included: dragged up into the
       header or down into the bar, a stroke ends, as it always has) */
    if (!(camMax(g) > 0 && g.lx != null && camEdge(g).side)) { g.lx = null; return; }
    /* (out past the top or the bottom as well: it goes on along that edge of the field, the cell clamped into it) */
  }
  var p = sandCell(g);
  if (g.keys.shift) { g.ax = p.x; g.ay = p.y; g.av = sandBrush(g); g.lx = null; return; }   /* start a ruled line */
  if (g.lx == null) { g.lx = p.x; g.ly = p.y; }
  sandStroke(g, g.lx, g.ly, p.x, p.y, sandBrush(g), false);
  g.lx = p.x; g.ly = p.y;
}
function sandRelease(g: Game, act?: string) {
  if (g.stripDrag) stripMove(g, true);   /* (where the hand let go is where the view is, even between updates) */
  /* (in a wide valley the view may have moved since the last update: the cell under the hand is worked out afresh, and
     the stroke is over, so a quick press elsewhere does not carry it on. one screen wide, as it always was) */
  if (camMax(g) > 0) { g.cx = (g.mx - PANEL) / CELL + (g.camI || 0); g.cy = (g.my - PLAY_Y) / CELL; g.lx = null; }
  g.stripDrag = null; g.eaten = 0;
  /* (what CURSOR's press comes to, let go: a pick, as an act, journalled with it. cursor.ts) */
  var cact = act != null ? act : g.curGrab ? curReleaseAct(g) : g.pumpPress ? pumpReleaseAct(g) : g.layerPress ? layerReleaseAct(g) : "";
  camJournal(g);
  saveInput(g, "up", { x: saveR(g.cx), y: saveR(g.cy), pick: curPick(g).name, held: g.held ? g.held.name : undefined, act: cact || undefined });
  if (g.pumpPress) delete g.pumpPress;
  if (g.layerPress) delete g.layerPress;
  if (cact.startsWith("layer:")) layerAct(g, cact);
  else if (cact.startsWith("pump:")) pumpTap(g, cact);
  else if (g.curGrab) curRelease(g, cact);
  else if (cact) curDo(g, cact);   /* (a replay from a keyframe taken while it was held: the press is gone, its pick is not) */
  if (g.held) peasantThrow(g, g.held);
  if (g.heldDuck) duckThrow(g, g.heldDuck);
  if (g.hand && g.hand.held) {   /* (from where the hand is now, between updates or not, and flicked, it flies: hand.ts) */
    g.cx = (g.mx - PANEL) / CELL + (g.camI || 0); g.cy = (g.my - PLAY_Y) / CELL;
    handRide(g); handLetGo(g, cursorVel(g));
  }
  if (g.ax == null) return;
  var p = sandCell(g);
  sandStroke(g, g.ax, g.ay, p.x, p.y, g.av, true);
  g.ax = null;
}
/* held-down tools repeat: peasants keep coming, lightning keeps striking */
function toolHold(g: Game) {
  if (!g.down || g.btn !== 0 || !inPlay(g) || g.keys.alt || g.stripDrag || g.eaten) return;
  var t = curPick(g).tool;
  if (!t || g.held || g.heldDuck) return;
  if (--g.toolT > 0) return;
  if (t === "lightning") {
    g.toolT = 22;
    sandLightning(g, g.cx);
  } else if (t === "heat" || t === "cool") {
    g.toolT = 0;
    heatBrush(g, g.cx, g.cy, t === "heat" ? 1 : -1);
  }
}
/* middle-click (or alt-click) picks up whatever is under the cursor */
function sandEyedrop(g: Game) {
  if (peasantAt(g, g.cx, g.cy)) { g.sel = pickIdx("PEASANT"); moreNote(g); return; }
  if (duckAt(g, g.cx, g.cy)) { g.sel = pickIdx("DUCK"); moreNote(g); return; }
  var p = sandCell(g), v = g.m[Math.round(p.y) * g.gw + Math.round(p.x)];
  if (v === MAT.STEAM) v = MAT.WATER;
  else if (v === MAT.SMOKE) v = MAT.FIRE;
  else if (v === MAT.EMBER) v = MAT.WOOD;
  else if (v === MAT.PIP) v = MAT.BREADBERRY;
  else if (v === MAT.KINDLING) v = MAT.MATCHRUSH;
  else if (v === MAT.FLOWER) v = MAT.SEED;
  else if (v === MAT.LITTER) v = MAT.PLANT;
  else if (v === MAT.FOAM) v = MAT.SOAP;
  else if (v === MAT.FUMES) v = MAT.QUICKSILVER;
  else if (v === MAT.SPORES) v = MAT.PUFFBALL;
  else if (v === MAT.WETSPONGE) v = MAT.SPONGE;
  /* (the sundries: dough and bread are flour's, caramel and candy sugar's, stink sulfur's, the burning ones their own.
     ink: its colour is the next stroke's. sundries.ts) */
  else if (v === MAT.DOUGH || v === MAT.BREAD) v = MAT.FLOUR;
  else if (v === MAT.CARAMEL || v === MAT.CANDY) v = MAT.SUGAR;
  else if (v === MAT.STINK || v === MAT.BURNSULFUR) v = MAT.SULFUR;
  else if (v === MAT.BURNTHERMITE) v = MAT.THERMITE;
  else if (v === MAT.INK) {
    var ic = inkCol(g.aux[Math.round(p.y) * g.gw + Math.round(p.x)]);
    g.inkNext = ic >= 1 && ic <= 6 ? ic : 1; g.inkFresh = true;
  }
  for (var k = 0; k < PICK.length; k++) if (!PICK[k].tool && PICK[k].m === v) { g.sel = k; moreNote(g); return; }
}

/* a brush's place in the list, by its name (-1: none such). nothing counts on a brush's place: the list changes */
function pickIdx(name: string) { for (var k = 0; k < PICK.length; k++) if (PICK[k].name === name) return k; return -1; }

/* The retired MORE flyout still matters to recordings. Its opening action restores the last
   pick from it, and its original bounds determine whether a click or wheel reached the field. */
var MORE_Y = SIZE_Y - ROWH, MORE_W = 98, MORE_PAD = 4, MORE_TITLE = 15, MORE_HEAD = 9, MORE_GAP = 3;
var MORE_GROUPS = [["rock", "FROM THE ROCK"], ["build", "BUILDING"], ["hand", "THE HAND"]];
/* the flyout's rows, top to bottom: {k: the brush, y}, and its sub-headers, {head, y}; and how tall it is. its bottom is
   the MORE row's, so the two read as one */
var MORE_ROWS = [], MORE_H = (function () {
  var y = MORE_TITLE;
  MORE_GROUPS.forEach(function (gr, i) {
    if (i) y += MORE_GAP;
    MORE_ROWS.push({ head: gr[1], y: y }); y += MORE_HEAD;
    for (var k = PICK_N; k < PICK.length; k++) if (PICK[k].more === gr[0]) { MORE_ROWS.push({ k: k, y: y }); y += ROWH; }
  });
  return y + MORE_PAD;
})();
var MORE_X = PANEL + 1, MORE_TOP = MORE_Y + ROWH - MORE_H;
/* The panel and the touch palette share this order. PICK keeps its original order for the keyboard, saves and replays.
   A group has a representative swatch (k) and its own flyout. 0 is closed, 1 is the original MORE flyout, whose
   position and contents the harness can change while replaying an older recording. */
interface BrushTile { k: number; group: number }
interface BrushRow extends BrushTile { y: number; h: number; section?: string }
interface BrushGroup {
  title: string; hint?: string; picks: number[]; rows: { k?: number; head?: string; y: number }[];
  top: number; h: number; step: number; headH?: number; tab: number; tabH: number;
}
var BRUSH_GROUPS: BrushGroup[] = [null, {
  title: "MORE", picks: MORE_ROWS.filter(r => r.k != null).map(r => r.k), rows: MORE_ROWS,
  get top() { return MORE_TOP; }, get h() { return MORE_H; }, step: ROWH, get tab() { return MORE_Y; }, tabH: ROWH
}];
var BRUSH_MENU: BrushRow[] = (function () {
  var menu: BrushRow[] = [], section = "", y = ROW0, groupHeight = 13;
  function heading(name: string) { section = name; y += 12; }
  function row(k: number, group = 0) {
    var h = group ? groupHeight : 11;
    menu.push({ k, group, y, h, section });
    y += h; section = "";
  }
  function brush(name: string) { row(pickIdx(name)); }
  /* IDs stay independent of display order. Both menus use the first member as the swatch. */
  /* (a name starting "#" is a sub-header over the brushes after it) */
  function group(id: number, title: string, names: string[], hint?: string) {
    var step = 14, headH = 11, ry = MORE_TITLE, rows = [], picks = [];
    for (var name of names) {
      if (name[0] === "#") { rows.push({ head: name.slice(1), y: ry }); ry += headH; continue; }
      var k = pickIdx(name);
      picks.push(k); rows.push({ k, y: ry }); ry += step;
    }
    var h = ry + MORE_PAD, brushes = names.filter(n => n[0] !== "#");
    BRUSH_GROUPS[id] = { title, hint: title + "  " + (hint || brushes.join(", ").toLowerCase()), picks, rows,
      top: Math.min(y, PLAY_B - h), h, step, headH, tab: y, tabH: groupHeight };
    row(picks[0], id);
  }
  heading("TOOLS");
  brush("CURSOR"); brush("HAND"); brush("ERASE");
  heading("LIFE");
  brush("PEASANT"); brush("DUCK");
  group(4, "PLANTS", ["PLANT", "SEED", "BREADBERRY", "BALM", "BRIAR", "MATCHRUSH", "FRAMECANE", "HONEYBELL", "RAINCUP", "SPRINGMOSS", "GLOWCAP", "PUFFBALL", "LEAPOD", "SKIFF", "DUET", "SPLITCAP"]);
  group(9, "TIDE POOL", TIDE_POOL.map(v => MAT_NAME[v]));
  heading("ELEMENTS");
  brush("SAND"); brush("WATER");
  group(5, "POWDERS", ["GUNPOWDER", "BLASTGUM", "POPSEED", "ASH", "SALT", "SOAP", "MUD", "SULFUR", "THERMITE",
                       "#PANTRY", "FLOUR", "SUGAR", "PEPPER"],
        "sulfur, thermite, the pantry (flour, sugar, pepper), gunpowder, blastgum, popseed, ash, salt, soap, mud");
  group(6, "FLUIDS", ["OIL", "SALT WATER", "HONEY", "FIZZ", "ACID", "GAS", "WET CONCRETE", "QUICKSILVER", "INK", "TAR"],
        "ink, tar, oil, salt water, honey, fizz, acid, gas, wet concrete, quicksilver");
  group(3, "HEAT & COLD", ["HEAT", "COOL", "FIRE", "LAVA", "TORCH", "ICE", "SNOW"]);
  group(2, "DISASTERS", ["LIGHTNING", "FIREWORK", "NUKE"]);
  heading("BUILD & MINE");
  brush("WOOD"); brush("STONE"); brush("GLASS"); brush("METAL");
  group(7, "ROCK & ORE", ["COAL", "IRON ORE", "GOLD", "ROCK SALT", "RUBBLE", "RIMESTONE"]);
  group(8, "BUILDING", ["STONEWORK", "CONCRETE", "FIREBRICK", "STAINED GLASS", "TRESTLE", "TURF", "SAFETY VALVE", "ROAD"],
        "road, stonework, concrete, firebrick, stained glass, trestle, turf, safety valve");
  heading("UTILITIES");
  brush("FAUCET"); brush("DRAIN"); brush("CLONER"); brush("INERT"); brush("PUMP"); brush("PIPES");
  return menu;
})();
function brushRowAt(x: number, y: number) {
  if (x < 0 || x >= PANEL || y < ROW0 || tuiOn()) return null;
  for (var row of BRUSH_MENU) if (y >= row.y && y < row.y + row.h) return row;
  return null;
}
function brushSelected(row: BrushTile, k: number) { return row.group ? BRUSH_GROUPS[row.group].picks.includes(k) : row.k === k; }
/* L is a recording's old flat list, with a small gap below the toys. */
function rowY(k: number, L?) {
  if (!L) return BRUSH_MENU.find(row => brushSelected(row, k)).y;
  return ROW0 + k * ROWH + (k >= (L.fun != null ? L.fun : FUN_N) ? FUN_GAP : 0);
}
function isMore(k: number) { return k >= PICK_N && k < PICK.length; }
/* the brush a recorded MORE action restores: the one picked, if it is one of MORE's, or the last of them that was (-1: none yet).
   (moreNote keeps the last: once an update, and before every tap, wheel and key, whatever changed the brush since. never
   in the drawing, so a village played headless remembers what one played on the screen does) */
function moreNote(g: Game) {
  if (isMore(g.sel)) g.moreLast = g.sel;
  if (layerOn(g)) {
    if (g.cur || g.curCard || g.curGone) { g.cur = g.curCard = g.curGone = null; g.curFollow = false; }
  } else if (g.layerTool || g.layerPress || g.layerNote) layerClose(g);
  if ((g.pumpPress || g.pumpDraft || g.pumpNote) && curPick(g).tool !== "pump") pumpCancel(g);
}
function moreSlot(g: Game) { return isMore(g.sel) ? g.sel : (isMore(g.moreLast) ? g.moreLast : -1); }
/* is (x, y) on the flyout, open? (from the panel's edge, the tab's, out to its right border) */
function moreIn(g: Game, x: number, y: number) {
  var group = BRUSH_GROUPS[g.moreOpen];
  return !!group && x >= PANEL && x < MORE_X + MORE_W && y >= group.top && y < group.top + group.h;
}
/* the brush on the flyout at (x, y): -1 for none (closed, off it, or its title and sub-headers) */
function moreAt(g: Game, x: number, y: number) {
  if (!moreIn(g, x, y)) return -1;
  var group = BRUSH_GROUPS[g.moreOpen];
  for (var R of group.rows) {
    var ry = group.top + R.y;
    if (R.k != null && y >= ry && y < ry + group.step && x >= MORE_X + 2 && x < MORE_X + MORE_W - 2) return R.k;
  }
  return -1;
}
function moreClose(g: Game) { g.moreOpen = 0; }
/* The wheel over a flyout cycles just that group, starting at its first or last brush. */
function moreStep(g: Game, d: number) {
  var picks = BRUSH_GROUPS[g.moreOpen].picks, i = picks.indexOf(g.sel);
  g.sel = picks[(d > 0 ? i + 1 : Math.max(0, i) + picks.length - 1) % picks.length];
}
/* the side panel, as a click on it means: "row:<k>" (the k'th brush in the list), "size-", "size+", "pause", "clear",
   "slower", "faster", "new", "thermal", "hush", "group:<name>", "more" (legacy) or "tip". L is a layout of the panel (how many rows, and where the
   buttons are), for a recording made with another (harness.js); with none, the panel as it is */
/* (L.BH: how tall a row of buttons is, 12 before CURSOR; L.fun: rowY's; L.moreY: where MORE's row is. a layout without
   them is one from before CURSOR, whose own numbers they are) */
var PANEL_LAYOUT = { n: null, more: true, SIZE_Y: SIZE_Y, BTN_Y: BTN_Y, BTN2_Y: BTN2_Y, BTN3_Y: BTN3_Y, BH: BTN_H, fun: FUN_N, moreY: null };
function panelAt(x: number, y: number, L?) {
  L = L || PANEL_LAYOUT;
  var bh = L.BH || 12, my = L.moreY != null ? L.moreY : MORE_Y;
  if (L.n == null) {
    var row = brushRowAt(x, y);
    if (row) return row.group ? "group:" + BRUSH_GROUPS[row.group].title : "row:" + row.k;
  } else if (x < PANEL && y >= ROW0) {
    for (var k = 0; k < L.n; k++) if (y >= rowY(k, L) && y < rowY(k, L) + ROWH) return "row:" + k;
    if (L.more && y >= my && y < my + ROWH) return "more";
  }
  if (y >= L.SIZE_Y && y < L.SIZE_Y + bh) return x >= 44 && x < 58 ? "size-" : (x >= 76 && x < 90 ? "size+" : "");
  if (y >= L.BTN_Y && y < L.BTN_Y + bh) return x < 48 ? "pause" : "clear";
  if (y >= L.BTN2_Y && y < L.BTN2_Y + bh) return x < 14 ? "slower" : (x >= 36 && x < 48 ? "faster" : (x >= 48 ? "new" : ""));
  if (y >= L.BTN3_Y && y < L.BTN3_Y + bh) return x < 48 ? "thermal" : "hush";
  if (y >= (L.BH ? L.BTN3_Y + bh : Math.max(400, L.BTN3_Y + 12))) return "";   /* (under the buttons: nothing) */
  return "tip";
}
/* and what it does. "sel:<NAME>": that brush, by name */
function panelDo(g: Game, a) {
  if (a === "more" || a.startsWith("group:")) {
    g.eaten = 1;   /* dragging out of the menu must never paint */
    var id = a === "more" ? 1 : BRUSH_GROUPS.findIndex(group => group && group.title === a.slice(6));
    if (id < 1 || g.moreOpen === id) { moreClose(g); return; }
    if (id === 1 && moreSlot(g) >= 0) g.sel = moreSlot(g);
    g.moreOpen = id; g.pop = null;
    return;
  }
  if (a.slice(0, 4) === "row:") { var k = +a.slice(4); if (k >= 0 && k < PICK.length) g.sel = k; moreNote(g); return; }
  if (a.slice(0, 4) === "sel:") { for (var i = 0; i < PICK.length; i++) if (PICK[i].name === a.slice(4)) g.sel = i; moreNote(g); return; }
  if (a === "size-") g.size = clamp(g.size - 1, 1, SAND_MAXSIZE);
  else if (a === "size+") g.size = clamp(g.size + 1, 1, SAND_MAXSIZE);
  else if (a === "pause") g.paused = g.paused ? 0 : 1;
  else if (a === "clear") sandClear(g);
  else if (a === "slower") gameSpeed(g, -1);
  else if (a === "faster") gameSpeed(g, 1);
  else if (a === "new") gameNew(g);
  else if (a === "thermal") g.thermal = !g.thermal;
  else if (a === "hush") g.hush = !g.hush;
  else if (a === "tip") { if (camMax(g) <= 0) g.tipN = ((g.tipN || 0) + 1) % TIPS.length; else g.tipW = (g.tipW || 0) + 1; }   /* (a wide valley counts its own. neither is g.tip, the village's heap: tidy.ts) */
}

/* -------------------------------------------------------------------
   4. THE TICK
   ------------------------------------------------------------------- */
function gameUpdate(g: Game, dt: number) {
  CAM_IN_UPDATE = true;
  try { gameUpdate1(g, dt); } finally { CAM_IN_UPDATE = false; }
}
function gameTick(g: Game) {
  sandStep(g);
  if (g.pumps) pumpStep(g);
  if (g.works) layerStep(g);
  partStep(g);
  turfStep(g);
  plantStep(g);
  seasonStep(g);
  traderStep(g);
  peasantsStep(g);
  ducksStep(g);
  annalsStep(g);   /* (the record the village menus draw their trends from: annals.ts) */
}
function gameUpdate1(g: Game, dt: number) {
  g.t += dt;
  moreNote(g);
  /* where the view is (it glides, and the arrows and a drag at the edge move it), then where the cursor is, in the
     world's cells, and how fast it is going across the screen (for throwing: a flick is a flick, wherever the view is) */
  var cv2 = cursorVel(g);
  g.svx = cv2[0];
  stripMove(g);
  curDrag(g);   /* (a drag with CURSOR: the view under the hand. cursor.ts) */
  camStep(g);
  camWheelEnd(g, typeof performance !== "undefined" ? performance.now() : 0);
  g.cx = (g.mx - PANEL) / CELL + g.camI; g.cy = (g.my - PLAY_Y) / CELL;
  g.cvx = cv2[0]; g.cvy = cv2[1];
  g.pcx = g.cx; g.pcy = g.cy;
  sandPaint(g);
  toolHold(g);
  curStep(g);   /* (what is selected, followed, and its card: cursor.ts) */
  ageBangs(g);
  if (g.helloT > 0 && --g.helloT === 0 && g.helloP && !g.helloP.dead) pSay(g, g.helloP, "hello", true);
  /* at 1/4 speed the world moves one frame in four; at 4x, four times a frame */
  var steps = 0;
  if (!g.paused) {
    g.speedAcc += SPEEDS[g.speed];
    while (g.speedAcc >= 1) { g.speedAcc--; steps++; }
  }
  if (steps > 0) {
    heatSyncTables();
    SIM_TABLES_SYNCED = true;
    if (SIM !== null) {
      if (SIM.tabGen !== HEAT_TAB_GEN) simSyncHeatTables(SIM);
      simSyncSandTables(SIM);
      simPushConsts(SIM);
      SIM_SAND_SYNCED = true;
    }
    try { for (var n = 0; n < steps; n++) gameTick(g); } finally { SIM_TABLES_SYNCED = false; SIM_SAND_SYNCED = false; }
  }
  if (!steps) {
    if (g.held) pHeld(g, g.held);
    if (g.heldDuck) dHeld(g, g.heldDuck);
    if (g.hand) handRide(g);   /* (time stopped: the lump goes where the hand goes, and nothing else happens. hand.ts) */
  }
  for (var k = g.feed.length - 1; k >= 0; k--) if ((g.feed[k].t += dt) > 7) g.feed.splice(k, 1);
  if (g.banners.length && (g.banners[0].t += dt) > 3.5) g.banners.shift();
  sandSounds(g);
  saveTick(g);
}

/* the sound department, rationed: one bang per bang, not one per grain of powder */
/* (once a frame, not once a tick: how many times a sound is played, and its dice rolled, is down to the frame rate and
   the speed. so in a village with great works in it, it all rolls the side dice (rng.ts), and the village comes out the
   same at any speed. a plain village rolls as it always did, so that it comes out as it always has) */
function sandSounds(g: Game) { return g.wAny ? sandSoundsSide(g) : sandSounds0(g); }
function sandSounds0(g: Game) {
  var f = g.fx, t = g.t, s = g.snd;
  function ok(k: string, gap: number) { if (f[k] && t - (s[k] || 0) > gap) { s[k] = t; return true; } return false; }
  if (!g.quiet) {
    if (ok("bigboom", 0.5)) SFX.bigboom();
    else if (ok("boom", 0.1)) SFX.boom();
    else if (ok("whoosh", 0.3)) SFX.whoosh();
    if (ok("thunder", 0.15)) SFX.thunder();
    if (ok("hiss", 0.15)) SFX.sizzle();
    if (ok("bloom", 0.1)) SFX.bloom();
    if (ok("burst", 0.08)) SFX.burst();
    if (ok("whistle", 0.25)) SFX.whistle();
    if (ok("zap", 0.2)) SFX.zap();
    if (ok("pop", 0.06)) SFX.pop();
    if (ok("rattle", 0.18)) SFX.rattle();
    if (ok("valve", 0.3)) SFX.valve(g.prPitch || 880, g.prLoud || 0.5);
    if (ok("splat", 0.1)) SFX.splat();
    else if (ok("thud", 0.12)) SFX.thud();
    if (ok("ghost", 0.5)) SFX.ghost();
    if (ok("whee", 0.2)) SFX.whee();
    if (ok("fanfare", 1)) SFX.fanfare();
    if (ok("splash", 0.15)) SFX.splash();
    if (ok("quack", 0.12)) SFX.quack();
    if (ok("peep", 0.08)) SFX.peep();
    if (ok("squeak", 0.15)) SFX.squeak();
    if (ok("hammer", 0.09)) SFX.hammer();
    if (ok("saw", 0.4)) SFX.saw();
    if (ok("idea", 0.3)) SFX.idea();
    if (ok("pick", 0.07)) SFX.pick();
    if (ok("clang", 0.2)) SFX.clang();
    if (ok("clank", 0.12)) SFX.clank();
    if (ok("bell", 0.6)) SFX.bell();
    if (ok("clap", 0.5)) SFX.clap();
  }
  if (g.wAny) pOrganSounds(g);   /* (the steam organ's notes, each its own pitch: pleasures.ts) */
  for (var k in f) f[k] = 0;
}

/* -------------------------------------------------------------------
   5. DRAWING THE WORLD
   ------------------------------------------------------------------- */
/* (only the columns in view, and a couple either side, are worked out a cell at a time. all: the whole valley) */
function drawCols(g: Game, all?) {
  if (all) return [0, g.gw];
  var c = g.camI || 0;
  return [Math.max(0, c - 2), Math.min(g.gw, c + SCR_GW + 2)];
}
function drawNormLayer(v: any, n: number, forceCopy: boolean): Uint32Array {
  if (!forceCopy && v instanceof Uint32Array && v.length === n) return v;
  var out = new Uint32Array(n);
  if (v instanceof Uint32Array) {
    var c = Math.min(v.length, n);
    if (c > 0) out.set(c === v.length ? v : v.subarray(0, c));
  } else if (v && ArrayBuffer.isView(v)) {
    var nb = Math.min(v.byteLength, n * 4);
    if (nb > 0) new Uint8Array(out.buffer).set(new Uint8Array(v.buffer, v.byteOffset, nb));
  }
  return out;
}
function drawWorld(g: Game, all?) {
  var nPix = g.gw * g.gh, prot = simProtectedViews(g);
  /* normalize both pixel layers to full-sized disjoint Uint32Array(n) before choosing 2D or WebGL */
  g.px = drawNormLayer(g.px, nPix, !!(g.px && simOverlapsAny(g.px, prot)));
  g.gpx = drawNormLayer(g.gpx, nPix, !!(g.gpx && (simOverlaps(g.gpx, g.px) || simOverlapsAny(g.gpx, prot))));
  if (!(typeof GLR !== "undefined" && GLR !== null)) {
    var needBytes = nPix * 4, simBuf = typeof SIM !== "undefined" && SIM !== null ? SIM.mem.buffer : null;
    var imgOk = !!(g.img && g.img.data && g.img.width === g.gw && g.img.height === g.gh && (g.img.data.byteOffset & 3) === 0 &&
                   g.img.data.byteLength === needBytes && g.img.data.buffer !== simBuf && !simOverlapsAny(g.img.data, prot));
    var gimgOk = !!(g.gimg && g.gimg.data && g.gimg.width === g.gw && g.gimg.height === g.gh && (g.gimg.data.byteOffset & 3) === 0 &&
                    g.gimg.data.byteLength === needBytes && g.gimg.data.buffer !== simBuf && !simOverlapsAny(g.gimg.data, prot));
    var sharedImg = imgOk && gimgOk && g.img.data.buffer === g.gimg.data.buffer;
    var needNewImg = !!(g.img && !imgOk);
    var needNewGimg = !!(g.gimg && (!gimgOk || sharedImg));
    var imgBuf = imgOk ? g.img.data.buffer : null, gimgBuf = gimgOk && !sharedImg ? g.gimg.data.buffer : null;
    var fixPx = !!(needNewImg || (imgOk && (g.px.buffer !== imgBuf || g.px.byteOffset !== g.img.data.byteOffset || g.px.byteLength !== g.img.data.byteLength)));
    var fixGpx = !!(needNewGimg || (gimgOk && (g.gpx.buffer !== gimgBuf || g.gpx.byteOffset !== g.gimg.data.byteOffset || g.gpx.byteLength !== g.gimg.data.byteLength)));
    if (fixPx || fixGpx) {
      var oldPx = g.px, oldGpx = g.gpx;
      if (needNewImg) {
        g.img = g.vctx && typeof g.vctx.createImageData === "function"
          ? g.vctx.createImageData(g.gw, g.gh)
          : ({ data: new Uint8ClampedArray(needBytes), width: g.gw, height: g.gh, colorSpace: "srgb" } as ImageData);
        imgBuf = g.img.data.buffer; imgOk = true;
      }
      if (needNewGimg) {
        g.gimg = g.gctx && typeof g.gctx.createImageData === "function"
          ? g.gctx.createImageData(g.gw, g.gh)
          : ({ data: new Uint8ClampedArray(needBytes), width: g.gw, height: g.gh, colorSpace: "srgb" } as ImageData);
        gimgBuf = g.gimg.data.buffer; gimgOk = true;
      }
      if (fixPx && oldGpx.buffer === imgBuf) { oldGpx = oldGpx.slice(); if (!fixGpx) g.gpx = oldGpx; }
      if (fixGpx && oldPx.buffer === gimgBuf) { oldPx = oldPx.slice(); if (!fixPx) g.px = oldPx; }
      if (fixPx && imgOk) {
        g.px = new Uint32Array(imgBuf, g.img.data.byteOffset, nPix);
        g.px.set(oldPx);
      }
      if (fixGpx && gimgOk) {
        g.gpx = new Uint32Array(gimgBuf, g.gimg.data.byteOffset, nPix);
        g.gpx.set(oldGpx);
      }
    }
  }
  var m = g.m, sh = g.sh, px = g.px, gp = g.gpx, gw = g.gw, gh = g.gh, dep = g.dep, bg = g.bg, wave = g.wave;
  var x, y, i, v, row, d, hot = 0, W = MAT.WATER, t = g.t, k, T = g.T, tc, f, a;
  var C = drawCols(g, all), X0 = C[0], X1 = C[1];
  if (g.thermal) {
    var wasBusyT = typeof SIM_BUSY !== "undefined" && SIM_BUSY;
    if (typeof SIM_BUSY !== "undefined") SIM_BUSY = true;
    try {
      if (X0 === 0 && X1 === gw) gp.fill(0);
      else for (y = 0; y < gh; y++) gp.fill(0, y * gw + X0, y * gw + X1);
      return drawThermal(g, X0, X1);
    } finally {
      if (typeof SIM_BUSY !== "undefined") SIM_BUSY = wasBusyT;
    }
  }
  /* detach scratch views if they overlap live pixel/grid buffers before populating wave & haze (simCloneView copies Buffer safely) */
  var haze = g.haze, simMemBuf = typeof SIM !== "undefined" && SIM !== null ? SIM.mem.buffer : null;
  if (wave && (wave.buffer === simMemBuf || simOverlaps(wave, px) || simOverlaps(wave, gp) ||
      simOverlapsAny(wave, prot) || simOverlaps(wave, haze) || simOverlaps(wave, dep)))
    wave = g.wave = simCloneView(wave);
  if (haze && (haze.buffer === simMemBuf || simOverlaps(haze, px) || simOverlaps(haze, gp) ||
      simOverlapsAny(haze, prot) || simOverlaps(haze, wave) || simOverlaps(haze, dep)))
    haze = g.haze = simCloneView(haze);
  if (dep && (dep.buffer === simMemBuf || simOverlaps(dep, px) || simOverlaps(dep, gp) ||
      simOverlapsAny(dep, prot) || simOverlaps(dep, wave) || simOverlaps(dep, haze)))
    dep = g.dep = simCloneView(dep);
  /* Bits 0 and 1 catch the light on waves and wheat ears. Carry the
     stationary rock profile in the same column byte to both renderers. */
  for (x = X0; x < X1; x++) {
    wave[x] = (STONE_FOLD[x & 511] << 2) |
              ((Math.sin(x * 0.37 + t * 2.6) + Math.sin(x * 0.13 - t * 1.7)) > 1.25 ? 1 : 0) |
              (Math.sin(x * 0.7 + t * 1.8) > 0.55 ? 2 : 0);
  }
  /* heat haze: each row of hot air is nudged a pixel one way or the other, and it wobbles */
  for (y = 0; y < gh; y++) haze[y] = Math.sin(y * 0.9 + t * 9) > 0 ? 1 : -1;
  var flick = (t * 8) | 0;
  /* each cell its colour: by the WebAssembly module where it can (simwasm.ts simDraw: this loop, the same colours, die for
     die), else here */
  var wh = simDraw(g, X0, X1, t, flick);
  var wasBusy = typeof SIM_BUSY !== "undefined" && SIM_BUSY;
  if (typeof SIM_BUSY !== "undefined") SIM_BUSY = true;
  try {
  if (wh >= 0) { px = g.px; gp = g.gpx; hot += wh; }
  else {
    if (X0 === 0 && X1 === gw) gp.fill(0);
    else for (y = 0; y < gh; y++) gp.fill(0, y * gw + X0, y * gw + X1);
    for (y = 0; y < gh; y++) {
    row = y * gw;
    for (x = X0; x < X1; x++) {
      i = row + x; v = m[i]; tc = T[i];
      if (v === MAT.EMPTY) {
        /* hot air shimmers and glows a little; cold air has a blue chill to it */
        if (tc > 45) px[i] = blend32(bg[tc > 70 && x > 0 && x < gw - 1 ? i + haze[y] : i], HAZE_TINT, tc > 545 ? 0.33 : (tc - 45) * 0.00066);
        else if (tc < 5) px[i] = blend32(bg[i], CHILL_TINT, tc < -45 ? 0.3 : (5 - tc) * 0.006);
        else px[i] = bg[i];
        continue;
      }
      if (SAND_DEEP[v]) {
        /* how far down into this pool are we */
        d = (y > 0 && m[i - gw] === v) ? Math.min(15, dep[x] + 1) : 0;
        dep[x] = d;
        /* boiling water seethes: bits of it catch the light at random */
        px[i] = SAND_DEEP[v][(((d === 0 && (wave[x] & 1)) || (g.lat[i] > 0 && Math.random() < 0.3)) ? 16 << 8 : d << 8) | sh[i]];
        /* Fine bubbles rise through still fizz. A white ripple runs ahead of the spray.
           At the top the light fades, leaving water blue and honey amber. */
        if (v === MAT.FIZZ || v === MAT.HONEY) {
          a = fizzClock(g.aux[i]);
          if (a > FIZZ_RISE) { px[i] = gp[i] = 0xffffffff; hot++; }
          else if (a) {
            f = blend32(SAND_PAL[v][sh[i]], v === MAT.FIZZ ? 0xffffe8ff : 0xffbbffff, 0.62);
            px[i] = a > FIZZ_PAUSE ? f : blend32(SAND_PAL[v === MAT.FIZZ ? W : v][sh[i]], f, a / FIZZ_PAUSE);
          } else if (v === MAT.FIZZ && ((x * 13 + (x * x >> 2) + y + flick) & 31) === 0) px[i] = blend32(px[i], 0xffffffff, 0.68);
        }
        /* quicksilver with gold in it (curios.ts) */
        if (v === MAT.QUICKSILVER && g.aux[i]) px[i] = blend32(px[i], SAND_PAL[MAT.GOLD][sh[i]], 0.45);
        /* crystals show through the water as it gives up the heat that keeps it liquid */
        if ((v === MAT.WATER || v === MAT.SALTWATER || v === MAT.FIZZ) && g.lat[i] < 0)
          px[i] = blend32(px[i], SAND_PAL[MAT.ICE][sh[i]], Math.min(0.7, -g.lat[i] * 0.001));
        if (v === MAT.ACID && d < 2) gp[i] = px[i];
      } else if (v === MAT.STONE) {
        /* Folded strata, a lit ledge in the open and a contact shadow
           where a different material rests on the rock. */
        a = y > 0 ? m[i - gw] : v;
        d = (y + (wave[x] >> 2) + (sh[i] >> 7)) & 31;
        f = SAND_PAL[v][(d << 3) | (sh[i] & 7)];
        px[i] = a === v ? f : a === MAT.EMPTY ? SAND_LIT[v][sh[i]] : mix32(f, 0xff201629);
      } else if (v === MAT.SAND || v === MAT.PLANT) {
        /* Reuse the pool depth counter. A change of material always
           starts a new column, even at a wet bank or a wilting leaf. */
        a = y > 0 ? m[i - gw] : MAT.EMPTY;
        d = a === v ? Math.min(15, dep[x] + 1) : 0;
        dep[x] = d;
        if (v === MAT.SAND) {
          if (a === W || (y < gh - 1 && m[i + gw] === W) || (x > 0 && m[i - 1] === W) || (x < gw - 1 && m[i + 1] === W))
            px[i] = SAND_WET[sh[i]];
          else {
            if (d === 0 && a !== MAT.EMPTY) d = 3;
            px[i] = SAND_LIT[v][(Math.min(7, d) << 5) | (sh[i] & 31)];
          }
        } else if (g.aux[i] >= PLANT_WILT) px[i] = SAND_PAL[MAT.LITTER][sh[i]];
        else {
          d = Math.min(7, (d + (sh[i] >> 6)) >> 1);
          px[i] = SAND_LIT[v][(d << 5) | (sh[i] & 31)];
        }
      } else if (v === MAT.WOOD) {
        f = SAND_PAL[v][sh[i]];
        px[i] = (x > 0 && m[i - 1] === MAT.EMPTY) || (y > 0 && m[i - gw] === MAT.EMPTY) ? SAND_LIT[v][sh[i]] :
                x < gw - 1 && m[i + 1] === MAT.EMPTY ? mix32(f, 0xff201629) : f;
      } else if (v === MAT.LAVA) {
        /* lava is the colour of its own heat: dull and crusty near setting, orange when fresh,
           yellow-white when it is hotter than that. molten glass and metal run paler */
        px[i] = gp[i] = gp[i - gw] = gp[i + gw] = lavaCol(tc, g.aux[i], SAND_PAL[v][(Math.random() * 256) | 0]);
        if (x > 0) gp[i - 1] = px[i];
        if (x < gw - 1) gp[i + 1] = px[i];
        hot++;
        continue;
      } else if (v === MAT.FIRE || v === MAT.EMBER) {
        /* the glow gets a little plus-sign per hot cell, so a lone spark still shows */
        px[i] = gp[i] = gp[i - gw] = gp[i + gw] = SAND_PAL[v][(Math.random() * 256) | 0];
        if (x > 0) gp[i - 1] = px[i];
        if (x < gw - 1) gp[i + 1] = px[i];
        hot++;
      } else if (v === MAT.CLONER) {
        /* a checkerboard of cloner purple and whatever it has memorised */
        a = g.aux[i];
        px[i] = (a && ((x + y + flick) & 1)) ? (a === CLONE_PEASANT ? P_SKIN32 : SAND_PAL[a][sh[i]]) : SAND_PAL[v][(x + y) & 1];
      } else if (v === MAT.NUKE) {
        /* blinks, faster as it gets closer */
        var on = (g.aux[i] > 200 ? (t * 12) | 0 : (t * 3) | 0) & 1;
        px[i] = SAND_PAL[v][on ? 0 : 1];
        if (on) { gp[i] = px[i]; hot++; }
      } else if (v === MAT.SMOKE && g.aux[i]) {
        /* mushroom smoke: glows at first, then cools to grey */
        px[i] = MUSH_PAL[g.aux[i]];
        if (g.aux[i] > 170) { gp[i] = px[i]; hot++; }
      } else if (v === MAT.FIREWORK) {
        px[i] = SAND_PAL[v][(y + (sh[i] & 1)) & 3];
      } else if (v === MAT.PLANK) {
        /* boards: a seam every third row, and the joints staggered. a window is a dark pane, until someone is home */
        if (g.aux[i] === 1) px[i] = WIN_DARK;
        else {
          f = (y > 0 && m[i - gw] === MAT.EMPTY) ? SAND_LIT[v][sh[i]] : SAND_PAL[v][sh[i]];
          px[i] = (y % 3 === 0 || (x + ((y / 3) | 0) * 5) % 7 === 0) ? blend32(f, 0xff000000, 0.22) : f;
        }
      } else if (v === MAT.THATCH) {
        /* Overlapping courses, with the loose ends of straw visible at each edge. */
        f = y > 0 && m[i - gw] === MAT.EMPTY ? SAND_LIT[v][sh[i]] : SAND_PAL[v][sh[i]];
        px[i] = y % 3 === 2 && (x + y) % 4 !== 0 ? blend32(f, 0xff000000, 0.22) : f;
      } else if (v === MAT.DOOR) {
        /* a dark plank door, with a frame at the top and a brass knob */
        a = g.aux[i];
        px[i] = a === 5 ? DOOR_KNOB : (a === 1 ? blend32(SAND_PAL[v][sh[i]], 0xff000000, 0.35) : SAND_PAL[v][sh[i]]);
      } else if (v === MAT.LADDER) {
        /* two rails, and a rung every third row between them; between the rungs you see through it */
        a = g.aux[i];
        px[i] = a !== 1 ? SAND_PAL[v][sh[i]] : (y % 3 === 0 ? SAND_LIT[v][sh[i]] : blend32(bg[i], 0xff000000, 0.3));
      } else if ((v === MAT.FLOWER || meadowPlant(v)) && g.aux[i] >= PLANT_WILT) {
        px[i] = SAND_PAL[MAT.LITTER][sh[i]];
      } else if (v === MAT.HONEYBELL && (sh[i] & 7) === 7 && g.aux[i] >= MEADOW_STEM) {
        px[i] = SAND_PAL[v][sh[i]]; gp[i] = SAND_PAL[v][5]; hot++;
      } else if (v === MAT.SOIL) {
        /* furrows: ridges and troughs, every other column */
        f = y > 0 && (AIRY[m[i - gw]] || P_LEAF[m[i - gw]]) ? SAND_LIT[v][sh[i]] : SAND_PAL[v][sh[i]];
        px[i] = (x & 1) ? f : blend32(f, 0xff000000, 0.2);
      } else if (v === MAT.WHEAT) {
        /* the ear at the top of the stalk, with its whiskers, nodding in the breeze */
        if (y > 0 && !LEAFY[m[i - gw]]) {
          a = (wave[x] & 2) !== 0;
          px[i] = a ? SAND_LIT[v][3] : SAND_PAL[v][3];
          if (m[i - gw] === MAT.EMPTY) px[i - gw] = blend32(px[i - gw], SAND_LIT[v][2], a ? 0.75 : 0.5);
        } else px[i] = SAND_PAL[v][sh[i] % 3];
      } else if (v === MAT.LAMP) {
        /* a little flame behind glass: the warm pool of light round it is in ideas.ts */
        px[i] = gp[i] = SAND_PAL[v][(sh[i] + flick) & 255];
        hot++;
      } else if (v === MAT.BRICK) {
        /* squared stone in courses two high, with mortar between, and (where the stonework is wider than one block)
           the joints staggered */
        f = (y > 0 && AIRY[m[i - gw]]) ? SAND_LIT[v][sh[i]] : SAND_PAL[v][sh[i]];
        a = y % 3 === 0 || (x > 0 && x < gw - 1 && m[i - 1] === v && m[i + 1] === v && (x + ((y / 3) | 0) * 2) % 4 === 0);
        px[i] = a ? blend32(f, 0xff000000, 0.25) : f;
      } else if (v === MAT.FIREBRICK) {
        /* firebrick: pale, in courses, like dressed stone, but smaller */
        f = (y > 0 && AIRY[m[i - gw]]) ? SAND_LIT[v][sh[i]] : SAND_PAL[v][sh[i]];
        a = (y & 1) === 0 || ((x + (y >> 1) * 2) % 3 === 0);
        px[i] = a ? blend32(f, 0xff000000, 0.18) : f;
      } else if (v === MAT.CONCRETE) {
        /* concrete: the lines of the boards it was poured against, every fourth row */
        f = (y > 0 && AIRY[m[i - gw]]) ? SAND_LIT[v][sh[i]] : SAND_PAL[v][sh[i]];
        px[i] = y % 4 === 0 ? blend32(f, 0xff000000, 0.12) : f;
      } else if (v === MAT.STAINED) {
        /* coloured glass: its colour is in aux. lit from behind (a lantern, a fire, near it) it glows (wonders.ts) */
        px[i] = blend32(SAND_PAL[v][g.aux[i] % 3], bg[i], 0.25);
        if (wLitGlass(g, x, y)) { px[i] = blend32(SAND_PAL[v][g.aux[i] % 3], 0xffffffff, 0.2); gp[i] = px[i]; hot++; }
      } else if (v === MAT.LINEN) {
        /* washing: a shirt's colour by its aux, the cord by 6 (anything else: a shirt, by its shade. storeys.ts) */
        a = g.aux[i];
        px[i] = SAND_PAL[v][(a === 6 ? 0 : a ? a : 1 + ((sh[i] >> 5) % 5)) + 6 * ((sh[i] >> 3) & 7)];
      } else if (v === MAT.MOONROCK) {
        /* pale and pitted, with a faint shimmer */
        px[i] = SAND_PAL[v][(sh[i] + ((Math.sin(x * 0.31 + y * 0.23 + t * 0.9) * 20) | 0)) & 255];
        if (((x * 5 + y * 11) % 7) === 0) px[i] = blend32(px[i], 0xff000000, 0.3);
      } else if (v === MAT.TRESTLE) {
        /* a trestle: timber posts at the edges of a leg, and the braces crossing between them. the gaps show through */
        a = m[i - 1] !== v || m[i + 1] !== v || ((x + y) & 3) === 0 || ((x - y + 400) & 3) === 0;
        px[i] = a ? SAND_PAL[v][sh[i]] : blend32(bg[i], 0xff000000, 0.4);
      } else if (v === MAT.GIRDER) {
        /* a lattice: the edges and the crossing diagonals are iron, the rest is see-through */
        a = ((x + y) % 3 === 0) || ((x - y + 300) % 3 === 0);
        px[i] = a ? SAND_PAL[v][sh[i]] : blend32(bg[i], 0xff000000, 0.35);
      } else if (v === MAT.RIMESTONE) {
        a = tc < 0 && ((x + 2 * y - flick) & 15) < 2;
        px[i] = a ? SAND_LIT[v][3] : SAND_PAL[v][sh[i]];
      } else if (v === MAT.GOLD || v === MAT.COAL) {
        /* gold glints, now and then; coal has a greasy shine where the light catches it */
        px[i] = (y > 0 && AIRY[m[i - gw]]) ? SAND_LIT[v][sh[i]] : SAND_PAL[v][sh[i]];
        if (((x * 7 + y * 13 + flick) % (v === MAT.GOLD ? 23 : 97)) === 0) px[i] = v === MAT.GOLD ? INERT_GLINT : SAND_PAL[v][3];
      } else if (v === MAT.INERT) {
        /* faintly magic: a slow shimmer runs through it, and now and then a cell glints */
        px[i] = SAND_PAL[v][(sh[i] + ((Math.sin(x * 0.21 + y * 0.17 + t * 1.6) * 40) | 0)) & 255];
        if (((x * 7 + y * 13 + flick) % 89) === 0) px[i] = INERT_GLINT;
      } else if ((v === MAT.BLASTGUM || v === MAT.POPSEED) && g.aux[i]) {
        a = g.aux[i];
        px[i] = gp[i] = (a & (a > 30 ? 8 : 2)) ? 0xffffffff : v === MAT.BLASTGUM ? 0xff228aff : 0xffffcd44;
        hot++;
      } else if (v === MAT.GLOWCAP) {
        /* a glowcap lights itself, and pulses slowly (curios.ts) */
        px[i] = SAND_PAL[v][sh[i]];
        gp[i] = SAND_PAL[v][((x + y + (flick >> 2)) & 7) < 4 ? 0 : 3]; hot++;
      } else if (v === MAT.INK) {
        px[i] = inkColour(g.aux[i], sh[i]);   /* (sundries.ts) */
      } else if (v === MAT.PEARL) {
        px[i] = ((x * 7 + y * 13 + flick) & 31) < 2 ? 0xffffffff : SAND_PAL[v][sh[i]];
      } else if (v === MAT.SEAGLASS && tideLit(g.aux[i])) {
        px[i] = gp[i] = tideLight(g.aux[i], sh[i]); hot++;
      } else if (v === MAT.BURNSULFUR || v === MAT.BURNTHERMITE) {
        /* a flicker, by the shade and the clock (sundries.ts) */
        px[i] = gp[i] = SAND_PAL[v][(sh[i] + flick) & 3]; hot++;
      } else if (v === MAT.ROAD && y > 0 && AIRY[m[i - gw]] && ((x >> 2) & 3) === 0) {
        px[i] = ROAD_DASH;   /* the dash, along the top */
      } else {
        px[i] = (y > 0 && m[i - gw] === MAT.EMPTY) ? SAND_LIT[v][sh[i]] : SAND_PAL[v][sh[i]];
        if (v === MAT.TORCH && y > 0) { gp[i] = SAND_PAL[MAT.FIRE][1]; hot++; }
      }
      /* anything hot enough glows: dull red, cherry, orange, yellow, white. anything
         well below freezing frosts over */
      if (tc > 450) {
        if (v !== MAT.FIRE && v !== MAT.EMBER && v !== MAT.TORCH && !AIRY[v]) {
          f = glowMix(tc);
          px[i] = blend32(px[i], glowCol(tc), f);
          if (tc > 560) { gp[i] = blend32(0xff000000, px[i], f); hot++; }
        }
      } else if (tc < -5 && !AIRY[v]) px[i] = blend32(px[i], COLD_TINT, tc < -80 ? 0.45 : (-5 - tc) * 0.006);
    }
    }
  }
  skyTwinkle(g, X0, X1);
  if (g.works) drawLayerPixels(g, "background", X0, X1);
  drawShower(g, X0, X1);
  /* electrified water, for a moment */
  if (g.zt > 0) {
    var zc = [hex32("#ffffff"), hex32("#a0e0ff"), hex32("#60b0ff")];
    var zl = 0;
    for (k = 0; k < g.zn; k++) {
      i = g.zlist[k]; x = i % gw;
      if (x < X0 || x >= X1) continue;   /* (out of view along the valley) */
      if (m[i] === W || m[i] === MAT.ACID) { px[i] = gp[i] = zc[irnd(3)]; zl++; }
    }
    if (zl) hot++;
  }
  /* particles */
  for (k = 0; k < g.np; k++) {
    x = g.ppx[k] | 0; y = g.ppy[k] | 0;
    if (x < 0 || y < 0 || x >= gw || y >= gh || g.ppx[k] < 0 || g.ppy[k] < 0) continue;
    var pk = g.pk[k], l = g.pl[k];
    if ((pk === PK_SPARK || pk === PK_GLINT) && l < 14 && (l & 1)) continue;   /* fading sparks twinkle out */
    i = y * gw + x;
    px[i] = g.pc[k];
    if (pk !== PK_DEBRIS || g.pm[k] === MAT.FIRE) { gp[i] = g.pc[k]; hot++; }
  }
  hot += bDraw(g);
  hot += iDraw(g);
  hot += mDraw(g);
  hot += oDraw(g);
  hot += lDraw(g);
  hot += wDraw(g);   /* (the great works: wonders.ts) */
  tDraw(g);
  if (g.hand) hot += handDraw(g, X0, X1);   /* (a lump in the hand, or in the air, and anybody on it over it: hand.ts) */
  traderDraw(g);
  if (SUNDRIES) sundriesPrints(g);   /* (black boot prints out of the tar: sundries.ts) */
  ducksDraw(g);
  peasantsDraw(g);
  mDrawOver(g);
  oDrawOver(g);
  lDrawOver(g);
  wDrawOver(g);
  if (g.works) drawLayerPixels(g, "foreground", X0, X1);
  return hot;
  } finally {
    if (typeof SIM_BUSY !== "undefined") SIM_BUSY = wasBusy;
  }
}
var WIN_DARK = hex32("#1e2638"), DOOR_KNOB = hex32("#e8c050");

/* The lobes of the cloud, in silhouette, by the column. Draw it behind
   the falling drops and in front of the stars. */
var SHOWER_CLOUD = Array.from({ length: SHOWER_WIDTH }, function (_, col) {
  var x = col - SHOWER_WIDTH / 2, top = SHOWER_BASE_Y, bottom = SHOWER_BASE_Y;
  for (var [cx, cy, rx, ry] of [[-31, 14, 9, 3], [-21, 12, 10, 5], [-8, 10, 12, 9], [5, 12, 10, 6], [17, 11, 11, 7], [29, 14, 11, 4]]) {
    var dx = (x - cx) / rx;
    if (Math.abs(dx) >= 1) continue;
    var height = ry * Math.sqrt(1 - dx * dx);
    top = Math.min(top, Math.round(cy - height)); bottom = Math.max(bottom, Math.round(cy + height));
  }
  return { top, bottom };
});
var CLOUD_RIM = hex32("#8591a8"), CLOUD_LIGHT = hex32("#596781"), CLOUD_BASE = hex32("#353e56"), RAIN_GLINT = hex32("#84acd5");
function drawShower(g: Game, x0: number, x1: number) {
  var shower = seasonShower(g);
  if (!shower) return;
  var center = shower.center, half = SHOWER_WIDTH / 2, snow = isWinter(g);
  for (var x = Math.max(x0, center - half); x < Math.min(x1, center + half); x++) {
    var profile = SHOWER_CLOUD[x - center + half];
    for (var y = 0, j = x; y < (snow ? profile.bottom : g.gh); y++, j += g.gw) {
      if (g.m[j] === MAT.EMPTY) {
        if (y < profile.top || y >= profile.bottom) continue;
        var tint = y === profile.top ? CLOUD_RIM : y + 3 >= profile.bottom ? CLOUD_BASE : CLOUD_LIGHT;
        g.px[j] = blend32(g.px[j], tint, 0.9);
      } else if (g.m[j] === MAT.WATER && g.vy[j] >= 4) {
        /* A streak only on a real falling drop. Roofs break the streak. */
        for (var d = 1; d <= 3 && d <= y && g.m[j - d * g.gw] === MAT.EMPTY; d++)
          g.px[j - d * g.gw] = blend32(g.px[j - d * g.gw], RAIN_GLINT, 0.85 - d * 0.2);
      } else if (g.m[j] !== MAT.SNOW) break;
    }
  }
}

/* molten things by temperature. a little flicker comes from the lava palette */
var LAVA_GLASS = hex32("#ffe2a8"), LAVA_METAL = hex32("#fff6e8");
var LAVA_COOL = hex32("#5a1206"), LAVA_WARM = hex32("#ff4a12"), LAVA_HOT = hex32("#ffe070");
function lavaCol(t, a, flick: number) {
  var c = t < 1250 ? blend32(LAVA_COOL, LAVA_WARM, clamp((t - 900) / 350, 0, 1))
                   : blend32(LAVA_WARM, LAVA_HOT, clamp((t - 1250) / 600, 0, 1));
  c = blend32(c, flick, 0.25);
  if (a === MAT.GLASS) c = blend32(c, LAVA_GLASS, 0.35);
  else if (a === MAT.METAL) c = blend32(c, LAVA_METAL, 0.3);
  return c;
}
/* thermal vision: every cell the colour of its temperature, with a hint of what it is,
   so you can still make out the shape of things */
function drawThermal(g: Game, X0: number, X1: number) {
  var m = g.m, px = g.px, T = g.T, sh = g.sh, i, v, k, x, y, gw = g.gw;
  if (X0 == null) { X0 = 0; X1 = gw; }
  for (y = 0; y < g.gh; y++) for (i = y * gw + X0; i < y * gw + X1; i++) {
    v = m[i];
    px[i] = v === MAT.EMPTY ? thermCol(T[i]) : blend32(thermCol(T[i]), SAND_PAL[v][sh[i]], 0.16);
  }
  for (k = 0; k < g.np; k++) {
    x = g.ppx[k] | 0; y = g.ppy[k] | 0;
    if (x < 0 || y < 0 || x >= g.gw || y >= g.gh || g.ppx[k] < 0 || g.ppy[k] < 0) continue;
    px[y * g.gw + x] = g.pk[k] === PK_DEBRIS && g.pm[k] !== MAT.FIRE ? thermCol(AMBIENT) : thermCol(900);
  }
  if (g.hand) handDraw(g, X0, X1, true);
  traderDraw(g);
  ducksDraw(g);
  peasantsDraw(g);
  return 0;
}

function gameDraw(g: Game, c) {
  var PW = SCR_GW * CELL, PH = PLAY_H, cam = g.camI = clamp(g.camI || 0, 0, camMax(g));
  /* (with WebGL2 the field, its glow and the bangs are drawn on canvases under this one, and this one has a hole where
     the field is: glr.ts. without, this canvas draws the lot) */
  var R = GLR;
  if (R) c.clearRect(PANEL, PLAY_Y, PW, PH);
  else rct(c, 0, 0, VW, VH, "#05070c");
  var hot = drawWorld(g);
  prDraw(g);   /* (a rattling wall, shivering: pressure.ts) */
  /* (only the part in view goes up to the canvas, and only that part is stretched onto the screen) */
  var C = drawCols(g), cw = C[1] - C[0];
  if (!R) g.vctx.putImageData(g.img, 0, 0, C[0], 0, cw, GH);

  /* the shaking part */
  var sx = 0, sy = 0;
  if (!blueprintActive() && g.shake > 0.25) { sx = (Math.random() * 2 - 1) * g.shake; sy = (Math.random() * 2 - 1) * g.shake; }
  if (R) { glrDraw(R, g, C[0], cw, cam, sx, sy, !!(hot || g.np)); gameDrawFx(g, sx, sy); }
  c.save();
  c.beginPath(); c.rect(PANEL, PLAY_Y, PW, PH); c.clip();
  c.translate(sx, sy);
  if (!R) gameDrawField(g, c, C, cam, hot);
  if (!blueprintActive() && (g.pumps || g.pumpDraft)) drawPumps(g, c);
  if (g.works && !layerOn(g) && !blueprintActive()) drawPipePorts(g, c);
  peasantsBubbles(g, c, 0, 0);
  ducksBubbles(g, c);
  if (!blueprintActive() && (g.derby || g.cur?.k === "d")) drawDerby(g, c);
  c.restore();

  /* the flash of a big bang, over the play area only */
  if (g.flash > 0.01) {
    c.fillStyle = "rgba(255,250,235," + Math.min(1, g.flash).toFixed(3) + ")";
    c.fillRect(PANEL, PLAY_Y, PW, PH);
  }
  drawEdgeMarks(g, c);
  drawCursor(g, c);
  drawPanel(g, c);
  drawStrip(g, c);
  if (blueprintActive()) { villageRefresh(g); return; }
  drawOverlays(g, c);
  drawCur(g, c);   /* (cursor.ts) */
  if (layerVisible(g)) drawLayerTool(g, c);
  drawMore(g, c);
  if (tuiOn()) drawPalette(g, c);
}

/* the field, its glow and the bangs on the 2D canvas (inside gameDraw's clip and shake): with no WebGL2 */
function gameDrawField(g: Game, c, C: number[], cam, hot: number) {
  var PW = SCR_GW * CELL, PH = PLAY_H, cw = C[1] - C[0];
  picSmall(g);
  c.imageSmoothingEnabled = false;
  c.drawImage(g.vc, cam, 0, SCR_GW, GH, PANEL, PLAY_Y, PW, PH);
  c.imageSmoothingEnabled = true;
  if (hot || g.np) {
    g.gctx.putImageData(g.gimg, 0, 0, C[0], 0, cw, GH);
    var c2 = g.gc2x, c4 = g.gc4x;
    c2.clearRect(0, 0, g.gc2.width, g.gc2.height);
    c2.drawImage(g.gc, cam, 0, SCR_GW, GH, 0, 0, g.gc2.width, g.gc2.height);
    c4.clearRect(0, 0, g.gc4.width, g.gc4.height);
    c4.drawImage(g.gc2, 0, 0, g.gc4.width, g.gc4.height);
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = 0.45;
    c.drawImage(g.gc2, PANEL, PLAY_Y, g.gc2.width * 2 * CELL, g.gc2.height * 2 * CELL);
    c.globalAlpha = 0.8;
    c.drawImage(g.gc4, PANEL - 2, PLAY_Y - 2, g.gc4.width * 4 * CELL + 4, g.gc4.height * 4 * CELL + 4);
    c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";
  }
  drawBangs(g, c);
}
/* the bangs, with WebGL2: on their own canvas (fx), which the page adds onto the field (index.html), as the 2D path
   draws them "lighter" onto it. cleared only when there were some, and hidden while there are none (a layer blended
   onto the field is a pass over the whole screen for the compositor, every frame, even with nothing on it) */
var FX_DIRTY = true;
function gameDrawFx(g: Game, sx: number, sy: number) {
  var f = fxctx;
  if (!f) return;
  var on = !!(g.fwGlow || g.rings.length || g.bolts.length), el = f.canvas;
  if (!on && !FX_DIRTY) return;
  f.setTransform(1, 0, 0, 1, 0, 0);
  f.clearRect(0, 0, el.width, el.height);
  FX_DIRTY = on;
  el.style.visibility = on ? "visible" : "hidden";
  if (!on) return;
  f.setTransform(el.width / VW, 0, 0, el.height / VH, 0, 0);
  f.save();
  f.beginPath(); f.rect(PANEL, PLAY_Y, SCR_GW * CELL, PLAY_H); f.clip();
  f.translate(sx, sy);
  drawBangs(g, f);
  f.restore();
}

/* lightning bolts, shock rings, the glow of a firework */
/* bangs age at a fixed 60 a second, in the update, so they last as long on any monitor */
function ageBangs(g: Game) {
  var k;
  g.shake *= 0.86; g.flash *= 0.88;
  if (g.fwGlow) { g.fwGlow.t *= 0.93; if (g.fwGlow.t < 0.03) g.fwGlow = null; }
  for (k = g.rings.length - 1; k >= 0; k--) {
    var rg = g.rings[k];
    rg.t += 1; rg.r += (rg.R - rg.r) * 0.18;
    if (rg.t >= 22) g.rings.splice(k, 1);
  }
  for (k = g.bolts.length - 1; k >= 0; k--) { g.bolts[k].t *= 0.92; if (g.bolts[k].t <= 0.02) g.bolts.splice(k, 1); }
  if (g.zt > 0) { g.zt -= 0.035; if (g.zt <= 0) g.zn = 0; }
}
/* a world column, on the screen: the one conversion everything drawn over the field goes through */
function scrX(x: number) { return PANEL + (x - (g && g.camI || 0) + 0.5) * CELL; }
function scrY(y: number) { return PLAY_Y + y * CELL; }
/* is any of a bolt, its forks included, near enough the view to be seen (a margin for its glow, and the shake) */
function boltSeen(b, lo: number, hi: number) {
  var L = [b.pts].concat(b.forks), q, k;
  for (q = 0; q < L.length; q++) for (k = 0; k < L[q].length; k++) { var sx = scrX(L[q][k][0]); if (sx > lo && sx < hi) return true; }
  return false;
}
function boltLine(c, L) {
  c.beginPath(); c.moveTo(scrX(L[0][0]), scrY(L[0][1]));
  for (var q = 1; q < L.length; q++) c.lineTo(scrX(L[q][0]), scrY(L[q][1]));
  c.stroke();
}
/* lightning bolts, shock rings, the glow of a firework */
function drawBangs(g: Game, c) {
  var k, j;
  c.save();
  c.globalCompositeOperation = "lighter";
  var vx0 = PANEL - 12, vx1 = VW + 12;   /* (anything wholly out of view along the valley is not drawn) */
  if (g.fwGlow && scrX(g.fwGlow.x) + 90 > PANEL - 8 && scrX(g.fwGlow.x) - 90 < VW + 8) {
    var f = g.fwGlow, cx = scrX(f.x), cy = scrY(f.y), r = 90;
    var gr = c.createRadialGradient(cx, cy, 0, cx, cy, r);
    var col = "rgba(" + (f.c & 255) + "," + ((f.c >> 8) & 255) + "," + ((f.c >> 16) & 255) + ",";
    gr.addColorStop(0, col + (0.35 * f.t).toFixed(3) + ")"); gr.addColorStop(1, col + "0)");
    c.fillStyle = gr; c.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  for (k = 0; k < g.rings.length; k++) {
    var rg = g.rings[k], a = 1 - rg.t / 22;
    if (scrX(rg.x) + rg.r * CELL < PANEL || scrX(rg.x) - rg.r * CELL > VW) continue;
    c.strokeStyle = "rgba(255,230,190," + (a * 0.5).toFixed(3) + ")";
    c.lineWidth = 2.5 * a + 0.5;
    c.beginPath(); c.arc(scrX(rg.x), scrY(rg.y), rg.r * CELL, 0, 6.2832); c.stroke();
  }
  c.lineJoin = "round";
  for (k = 0; k < g.bolts.length; k++) {
    var b = g.bolts[k], ba = b.t * (Math.random() < 0.2 ? 0.25 : 1);
    if (!boltSeen(b, vx0, vx1)) continue;
    for (var pass = 0; pass < 2; pass++) {
      c.strokeStyle = pass ? "rgba(255,255,255," + ba.toFixed(3) + ")" : "rgba(120,160,255," + (ba * 0.5).toFixed(3) + ")";
      c.lineWidth = pass ? 1.4 : 6;
      boltLine(c, b.pts);
      if (pass) c.lineWidth = 0.8;
      for (j = 0; j < b.forks.length; j++) boltLine(c, b.forks[j]);
    }
  }
  c.restore();
}

function drawCursor(g: Game, c) {
  /* (a ruled line is drawn even with the pointer out past the side of the field, while the view is carried along) */
  if (!inPlay(g) && g.ax == null) return;
  if (tuiOn() && TUI.pan) return;   /* (PAN: the finger holds the view, not a brush) */
  var pk = curPick(g), cx = g.mx, cy = g.my;
  if (pk.tool === "cursor" || pk.tool === "layers") return;   /* (the screen's own arrow: cursor.ts draws what is under it) */
  c.save();
  c.lineWidth = 1;
  if (g.ax != null) {
    c.beginPath(); c.rect(PANEL, PLAY_Y, SCR_GW * CELL, PLAY_H); c.clip();
    var p = sandCell(g);
    c.strokeStyle = g.av === MAT.EMPTY ? "#ffffff" : SAND_SHADES[g.av][0];
    c.lineWidth = (g.size * 2 + 1) * CELL; c.lineCap = "round"; c.globalAlpha = 0.35;
    c.beginPath();
    c.moveTo(scrX(g.ax), PLAY_Y + (g.ay + 0.5) * CELL);
    c.lineTo(scrX(p.x), PLAY_Y + (p.y + 0.5) * CELL);
    c.stroke();
    c.globalAlpha = 1; c.lineWidth = 1;
    if (!inPlay(g)) { c.restore(); return; }
  }
  var hh = g.held && !g.held.dead ? g.held : (g.heldDuck && !g.heldDuck.dead ? g.heldDuck : null);
  if (hh && g.down) {
    /* where they will go if you let go now */
    var v: any = cursorVel(g), ax = clamp(v[0], -4.5, 4.5), ay = clamp(v[1], -4.5, 4.5);
    if (ax * ax + ay * ay > 0.5) {
      var px0 = hh.x, py0 = hh.y - (hh === g.held ? 4 : 2);
      c.fillStyle = "rgba(255,217,74,0.7)";
      for (var st = 1; st <= 40; st++) {
        px0 += ax; py0 += ay; ay += 0.1;
        if (st % 3) continue;
        if (px0 < 0 || px0 > g.gw || py0 > g.gh) break;
        if (py0 >= 0 && SOLID[g.m[Math.floor(py0) * g.gw + Math.floor(px0)]]) break;
        c.fillRect(scrX(px0) - 0.75, scrY(py0) - 0.75, 1.5, 1.5);
      }
    }
  }
  if (pk.tool === "peasant") {
    var h = (g.held && !g.held.dead) ? g.held : peasantAt(g, g.cx, g.cy, 2);
    if (h) {
      var bx = scrX(h.x) - 3.5 * CELL, by = PLAY_Y + (h.y - 10) * CELL;
      c.strokeStyle = "#ffd94a";
      c.beginPath();
      c.moveTo(bx, by + 4); c.lineTo(bx, by); c.lineTo(bx + 4, by);
      c.moveTo(bx + 14 - 4, by); c.lineTo(bx + 14, by); c.lineTo(bx + 14, by + 4);
      c.moveTo(bx, by + 18); c.lineTo(bx, by + 22); c.lineTo(bx + 4, by + 22);
      c.moveTo(bx + 14 - 4, by + 22); c.lineTo(bx + 14, by + 22); c.lineTo(bx + 14, by + 18);
      c.stroke();
    } else {
      c.strokeStyle = "rgba(255,217,74,0.8)";
      c.beginPath(); c.moveTo(cx - 4, cy); c.lineTo(cx + 4, cy); c.moveTo(cx, cy - 4); c.lineTo(cx, cy + 4); c.stroke();
    }
  } else if (pk.tool === "duck") {
    var dk = (g.heldDuck && !g.heldDuck.dead) ? g.heldDuck : duckAt(g, g.cx, g.cy, 2);
    c.strokeStyle = "#ffd94a";
    if (dk) {
      var dx0 = scrX(dk.x) - 3.5 * CELL, dy0 = PLAY_Y + (dk.y - 5) * CELL;
      c.beginPath();
      c.moveTo(dx0, dy0 + 3); c.lineTo(dx0, dy0); c.lineTo(dx0 + 3, dy0);
      c.moveTo(dx0 + 14 - 3, dy0); c.lineTo(dx0 + 14, dy0); c.lineTo(dx0 + 14, dy0 + 3);
      c.moveTo(dx0, dy0 + 9); c.lineTo(dx0, dy0 + 12); c.lineTo(dx0 + 3, dy0 + 12);
      c.moveTo(dx0 + 14 - 3, dy0 + 12); c.lineTo(dx0 + 14, dy0 + 12); c.lineTo(dx0 + 14, dy0 + 9);
      c.stroke();
    } else {
      c.globalAlpha = 0.8;
      c.beginPath(); c.moveTo(cx - 3, cy); c.lineTo(cx + 3, cy); c.moveTo(cx, cy - 3); c.lineTo(cx, cy + 3); c.stroke();
      c.globalAlpha = 1;
    }
  } else if (pk.tool === "pump" && g.btn !== 2) {
    var j = cellAt(g);
    box(c, scrX(j % g.gw) - 2, scrY(Math.floor(j / g.gw)) - 1, 4, 4, "#ffda69");
    c.strokeStyle = "#8de1ff99";
    c.beginPath(); c.arc(cx, cy, (g.pumpDraft ? PUMP_SPACE : PUMP_SNAP) * CELL, 0, Math.PI * 2); c.stroke();
  } else if (pk.tool === "hand") {
    /* the brush's ring, and the palm: open, or shut on what it is holding */
    var hh2 = !!(g.hand && g.hand.held);
    c.strokeStyle = hh2 ? "rgba(241,199,160,0.9)" : "rgba(241,199,160,0.55)";
    if (hh2) c.setLineDash([3, 2]);
    c.beginPath(); c.arc(cx, cy, (g.size + 0.5) * CELL, 0, 6.2832); c.stroke();
    c.setLineDash([]);
    c.imageSmoothingEnabled = false;
    c.drawImage(ICONS[hh2 ? "handShut" : "hand"], cx - 4, cy - 4, 8, 8);
    c.imageSmoothingEnabled = true;
  } else if (pk.tool === "lightning") {
    c.strokeStyle = "rgba(255,232,96,0.25)";
    c.setLineDash([2, 4]);
    c.beginPath(); c.moveTo(cx, PLAY_Y); c.lineTo(cx, cy); c.stroke();
    c.setLineDash([]);
    c.strokeStyle = "#ffe860";
    c.beginPath(); c.arc(cx, cy, 4, 0, 6.2832); c.stroke();
  } else if (pk.tool === "heat" || pk.tool === "cool") {
    var hc = pk.tool === "heat" ? "255,140,50" : "120,210,255", pulse = g.down && g.btn === 0 ? 0.5 + 0.4 * Math.sin(g.t * 20) : 0.8;
    c.strokeStyle = "rgba(" + hc + "," + pulse.toFixed(2) + ")";
    c.setLineDash([3, 2]);
    c.beginPath(); c.arc(cx, cy, (g.size + 1.5) * CELL, 0, 6.2832); c.stroke();
    c.setLineDash([]);
  } else if (pk.m === MAT.NUKE && g.btn !== 2) {
    c.strokeStyle = ((g.t * 4) | 0) & 1 ? "#c8ff3a" : "#ffd040";
    c.beginPath(); c.arc(cx, cy, 5, 0, 6.2832); c.stroke();
    c.beginPath(); c.arc(cx, cy, 1.5, 0, 6.2832); c.stroke();
  } else {
    var v: any = g.btn === 2 ? MAT.EMPTY : pk.m;
    c.strokeStyle = v === MAT.EMPTY ? "#ffffff" : SAND_SHADES[v][0];
    c.beginPath(); c.arc(cx, cy, (g.size + 0.5) * CELL, 0, 6.2832); c.stroke();
  }
  /* with a heat tool, or the thermal view, the temperature rides along next to the cursor */
  if (pk.tool === "heat" || pk.tool === "cool" || g.thermal) {
    var tt = heatLabel(g.T[cellAt(g)]);
    c.font = "bold 7px " + UI_FONT;
    var tw = c.measureText(tt).width + 4, tx = Math.min(cx + 8, VW - tw - 2), ty = Math.max(cy - 14, PLAY_Y + 1);
    rct(c, tx, ty, tw, 9, "rgba(6,8,14,0.7)");
    txt(c, tt, tx + 2, ty + 7, 7, "#ffffff", "left", true);
  }
  c.restore();
}

/* -------------------------------------------------------------------
   6. THE PICKER, THE HEADER, THE NEWS
   ------------------------------------------------------------------- */
function button(c, x: number, y: number, w: number, label: string, on, hot: boolean, h?: number) {
  h = h || 12;
  rct(c, x, y, w, h, on ? "#6a3d12" : (hot ? "#26385a" : "#1d2a42"));
  box(c, x, y, w, h, on ? "#c87a2a" : "#3a4e72");
  txt(c, label, x + w / 2, y + Math.round(h * 0.75), 7, "#ffffff", "center", true);
}
/* a brush's little square, at (x, y): its icon, or a swatch of its colours (stained glass: its three, side by side) */
function drawSwatch(c, pk, x: number, y: number) {
  if (pk.tool || pk.m === MAT.FIREWORK || pk.m === MAT.NUKE) {
    c.imageSmoothingEnabled = false;
    c.drawImage(ICONS[pk.tool || (pk.m === MAT.NUKE ? "nuke" : "firework")], x, y, 8, 8);
    c.imageSmoothingEnabled = true;
  } else if (BRUSH_ICONS.has[pk.m]) {
    c.imageSmoothingEnabled = false;
    c.drawImage(BRUSH_ICONS.sheet, pk.m * 8, 0, 8, 8, x, y, 8, 8);
    c.imageSmoothingEnabled = true;
  } else if (pk.m === MAT.EMPTY) { rct(c, x, y, 8, 8, "#0b0e14"); box(c, x, y, 8, 8, "#8892a8"); }
  else if (pk.m === MAT.STAINED) { var S = SAND_SHADES[pk.m]; rct(c, x, y, 3, 8, S[0]); rct(c, x + 3, y, 2, 8, S[1]); rct(c, x + 5, y, 3, 8, S[2]); }
  else {
    rct(c, x, y, 8, 8, SAND_SHADES[pk.m][0]);
    if (SAND_SHADES[pk.m].length > 1) rct(c, x + 4, y + 4, 4, 4, SAND_SHADES[pk.m][1]);
  }
}
/* The picker and touch palette share the heading rule and the warm colour of the tools. */
function brushTool(k: number) { return k < FUN_N || !!PICK[k].tool || PICK[k].m === MAT.EMPTY; }
function brushHeading(c, label: string, x: number, y: number, right: number, size = 6) {
  txt(c, label, x, y, size, "#96adce", "left", true);
  var left = x + c.measureText(label).width + 5;
  rct(c, left, y - Math.round(size * .4), right - left, 1, "#2a3851");
}
function drawPickRow(c, pk, x: number, ry, sel: boolean, fun: boolean) {
  drawSwatch(c, pk, x + 5, ry + 1);
  txt(c, pk.name, x + 17, ry + 7.5, 7, sel ? "#ffffff" : (fun ? "#f0c060" : "#becbdd"), "left", sel || fun);
}
/* The group triangle, in the key column: pointing out to the flyout (d 1), or back, while it is open (d -1). the same
   three columns either way, so it does not shift when it turns round */
function moreArrow(c, d: number, y: number, col: string) {
  var x0 = PANEL - 10;
  for (var i = 0; i < 3; i++) rct(c, d > 0 ? x0 + i : x0 + 2 - i, y + i, 1, 5 - 2 * i, col);
}
/* The open group's flyout, over the field beside its row. */
function drawMore(g: Game, c) {
  var group = BRUSH_GROUPS[g.moreOpen];
  if (!group) return;
  var hov = moreAt(g, g.mx, g.my);
  uiCached(c, "flyout", [g.moreOpen, g.sel, hov].join(","), PANEL - 1, group.top, MORE_W + 2, group.h,
    function (c) { drawBrushGroup(c, group, g.sel, hov); });
}
function drawBrushGroup(c, group: BrushGroup, sel: number, hov: number) {
  var x = MORE_X, y = group.top, w = MORE_W, h = group.h;
  var lit = group.picks.includes(sel) ? "#2a3d5e" : "#17202f";
  rct(c, x, y, w, h, "#080b14");
  box(c, x, y, w, h, "#3a4e72");
  /* the tab: the row runs on into the flyout, through the panel's edge and the flyout's left border, its outline
     carried across top and bottom */
  rct(c, PANEL - 1, group.tab + 1, x - PANEL + 2, group.tabH - 2, lit);
  rct(c, PANEL - 1, group.tab, x - PANEL + 2, 1, "#3a4e72");
  rct(c, PANEL - 1, group.tab + group.tabH - 1, x - PANEL + 2, 1, "#3a4e72");
  txt(c, group.title, x + MORE_PAD + 1, y + 11, 8, "#ffd94a", "left", true);
  c.font = "bold 6px " + UI_FONT;
  for (var R of group.rows) {
    var ry = y + R.y;
    if (R.head) {
      txt(c, R.head, x + MORE_PAD + 1, ry + 7, 6, "#56698a", "left", true);
      var hx = x + MORE_PAD + 1 + c.measureText(R.head).width + 4;
      rct(c, hx, ry + 4, Math.max(0, x + w - MORE_PAD - 1 - hx), 1, "#26344e");
      continue;
    }
    var k = R.k;
    if (k === sel) rct(c, x + 2, ry, w - 4, group.step, "#2a3d5e");
    else if (k === hov) rct(c, x + 2, ry, w - 4, group.step, "#17202f");
    ry += (group.step - ROWH) / 2;
    drawPickRow(c, PICK[k], x, ry, k === sel, false);
    if (PICK[k].key) txt(c, PICK[k].key, x + w - MORE_PAD - 2, ry + 7.5, 7, "#8397b8", "right");
  }
}
/* a part of the 2D picture that changes only now and then (the panel, the header, the bar): drawn into a canvas of its
   own when what it shows changes, sig, and copied onto the picture, pixel for pixel, every frame otherwise. (text is the
   dear part of a frame's drawing, and the canvas is up to four times the game's size.) where c is not a canvas of the
   page's (the harness's, the tests'), drawn straight onto it, as before */
var UI_CACHE: Record<string, any> = {};
function uiCached(c, key: string, sig: string, x: number, y: number, w: number, h: number, draw) {
  var el = c.canvas;
  if (!el || !(el.width > 0) || typeof HTMLCanvasElement === "undefined" || !(el instanceof HTMLCanvasElement)) { draw(c); return; }
  var sx = el.width / VW, sy = el.height / VH, X0 = Math.floor(x * sx), Y0 = Math.floor(y * sy);
  var W = Math.ceil((x + w) * sx) - X0, H = Math.ceil((y + h) * sy) - Y0, e = UI_CACHE[key];
  if (!e || e.W !== W || e.H !== H || e.sx !== sx || e.sy !== sy) {
    e = UI_CACHE[key] = { cv: document.createElement("canvas"), c: null, sig: null, W: W, H: H, sx: sx, sy: sy };
    e.cv.width = W; e.cv.height = H; e.c = e.cv.getContext("2d");
  }
  if (e.sig !== sig) {
    var o = e.c;
    o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, W, H);
    /* (the same transform as the picture's, moved by whole pixels: the part comes out as it would have on the picture) */
    o.setTransform(sx, 0, 0, sy, -X0, -Y0);
    draw(o);
    e.sig = sig;
  }
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(e.cv, X0, Y0); c.restore();
}

function drawPanel(g: Game, c) {
  var row = brushRowAt(g.mx, g.my), k, tui = tuiOn();
  var hov = row && !row.group ? row.k : -1;
  var mh = moreAt(g, g.mx, g.my), inMore = moreIn(g, g.mx, g.my);
  /* the picker, size and the buttons: what it shows is what is picked, hovered and set (and, over the buttons, where the
     pointer is exactly: they light up under it) */
  var btns = g.mx >= 0 && g.mx < PANEL && g.my >= SIZE_Y ? g.mx + ":" + g.my : "";
  var psig = [g.sel, row && row.y, g.moreOpen, g.size, g.paused ? 1 : 0, g.speed, g.thermal ? 1 : 0,
              g.hush ? 1 : 0, btns].join(",");
  sundriesUiTick(g, g.t);
  if (tui) drawTouchPanel(g, c);
  else {
    uiCached(c, "panel", psig + (sundriesNewAmong(SUN_PICKS.map(pickIdx)) ? "n" : ""), 0, PLAY_Y, PANEL, VH - PLAY_Y, function (c) { drawPanelPicker(g, c, row); });
  }

  /* header: the counts, each its own button (click it for a popup of the numbers behind it) */
  var alive = 0, space = 0;
  for (k = 0; k < g.peasants.length; k++) { if (g.peasants[k].dead) continue; if (g.peasants[k].state === "space") space++; else alive++; }
  var nh = 0;
  for (k = 0; k < g.sites.length; k++) if (g.sites[k].kind === "house" && g.sites[k].done) nh++;
  var ni = iKnown(g, true);   /* (the plain ideas: the great works are counted on their own. wonders.ts) */
  var ducks = 0;
  for (k = 0; k < g.ducks.length; k++) if (!g.ducks[k].dead) ducks++;
  var segs = [
    ["peasants", "PEASANTS " + alive + (space ? " ↑" + space : "")], ["ducks", "DUCKS " + ducks], ["rip", "RIP " + g.rip],
    ["needs", "NEEDS"], ["houses", "HOUSES " + nh],
    ["ideas", "IDEAS " + ni + "/" + iPlain()], ["wonders", "WONDERS " + wCount(g) + "/" + W_TOTAL]
  ];
  var hsig = segs.map(function (s) { return s[1]; }).join("|") + "|" + MUTED + "|" + g.pop + "|" + (g.my < PLAY_Y ? g.mx : "-") + "|" + VW + LAYOUT;
  /* (g.hdrHit, where the counts are for a click, is made with the header: made again if it is not the one made with it) */
  var hc = UI_CACHE.header;
  if (hc && hc.hit !== g.hdrHit) hc.sig = null;
  uiCached(c, "header", hsig, 0, 0, VW, PLAY_Y, function (c) { drawHeader(g, c, segs); });
  if (UI_CACHE.header) UI_CACHE.header.hit = g.hdrHit;
  var hot = null;
  if (g.my < PLAY_Y) for (k = 0; k < g.hdrHit.length; k++) if (g.mx >= g.hdrHit[k].x0 && g.mx < g.hdrHit[k].x1) hot = g.hdrHit[k].key;
  var handle = camMax(g) > 0 && g.mx >= PANEL && g.my >= MAP_Y;
  if (typeof cv !== "undefined" && cv && cv.style) {
    var want = g.stripDrag || (g.curGrab && g.curGrab.moved) ? "grabbing" : (hot || row || mh >= 0 || feedTabAt(g, g.mx, g.my) || (curIn(g, g.mx, g.my) && curBtnAt(g, g.mx, g.my)) ? "pointer" : (inMore || curIn(g, g.mx, g.my) ? "default" : (handle ? "grab" : (curOn(g) && inPlay(g) ? (g.curHover ? "pointer" : "default") : "crosshair"))));
    if (cv.style.cursor !== want) cv.style.cursor = want;
  }

  /* description bar */
  var info = hov >= 0 ? PICK[hov] : (mh >= 0 ? PICK[mh] : curPick(g));
  var hp = inPlay(g) && !TUI.open ? peasantAt(g, g.cx, g.cy, 2) : null, line, tb = tui && g.down ? tpAt(g.mx, g.my) : null;
  var hd = inPlay(g) && !hp ? duckAt(g, g.cx, g.cy, 1) : null, cl;
  var cart = inPlay(g) && traderAt(g, g.cx, g.cy);
  if (tui && TUI.open) line = TUI.group ? "BRUSHES  pick one or tap BACK" : "BRUSHES  tap a brush or open a group";
  else if (hot === "plans") line = "PLANS  try a steam relay or stamp a row of your own design";
  else if (tb && tpHint(tb.id)) line = tpHint(tb.id);
  else if (tui && TUI.pan && !tpIn(g.mx, g.my)) line = "PAN  drag to look along the valley. DRAW to paint again";
  else if (tui && tpIn(g.mx, g.my)) line = info.name + "  " + info.desc;
  else if ((cl = curBarLine(g))) line = cl;   /* (CURSOR, and its card: cursor.ts) */
  else if (cart && !hp && !hd) line = "PEDDLER  " + traderMood(cart);
  else if (hp) line = hp.name + "  " + pMood(g, hp);
  else if (hd) line = (hd.baby ? "DUCKLING" : hd.kind.name) + "  " + dMood(hd, g);
  else if (g.my < PLAY_Y && g.mx >= PANEL) line = iSummary(g);   /* over the header: what the village knows */
  else if (row && row.group) line = BRUSH_GROUPS[row.group].hint;
  else if (inMore && mh < 0) line = BRUSH_GROUPS[g.moreOpen].title + "  pick a brush or press Esc to close";
  else if (g.mx < PANEL && hov < 0 && !tui) line = tipLine(g);
  else if (g.camNote > g.t) line = "G  nobody lives here. this is the middle of the valley";
  else if (hov < 0 && mh < 0 && !tui && !tideIs(info.m) && !(g.mx >= PANEL && g.my >= MAP_Y) && (cl = sundriesBanner(g.t))) line = cl;   /* (a new brush to try: sundries.ts) */
  else if (g.mx >= PANEL && ((g.my >= MAP_Y && g.my < BAR_Y) || g.stripDrag)) line = tui ? "THE VALLEY  drag it to look along. or two fingers on the field. VILLAGE goes home" : "THE VALLEY  drag to look along it. swipe sideways, Shift-wheel or \u2190/\u2192. G goes home";
  else line = info.name + "  " + (SUNDRIES && info.m === MAT.INK && !info.tool ? "next stroke: " + INK_NAMES[inkComing(g)] + ". " : "") + info.desc;   /* (sundries.ts) */
  /* what is under the cursor, and how hot it is, on the right (over the strip: what is along there) */
  var cell = inPlay(g) && !hp && !hd && !cart ? cellAt(g) : -1;
  var rd = TUI.open && tui ? "" : cell >= 0 ? cellReadout(g, cell) : (g.mx >= PANEL && g.my >= MAP_Y && g.my < BAR_Y ? stripReadout(g, stripCol(g, g.mx)) : "");
  var season = seasonStatus(g);
  if (layerOn(g) && info.tool === "layers" && !g.moreOpen && !TUI.open && !tb && !handle) {
    line = (g.paused ? "PAUSED · " : "") + layerView(g).layer.toUpperCase() + "  ·  " + layerView(g).mode.toUpperCase();
  } else if (tui && !TUI.open && tideIs(info.m) && TUI.hintUntil > g.t && !blueprintActive()) {
    /* No hover on a phone. Show the whole recipe until the next tap. */
    drawFieldHint(g, c, info.desc, 3);
    line = info.name;
    rd = "";
  } else if (info.tool === "pump" && pumpGuides(g) && !tb && !row && !hot && !handle && !blueprintActive()) {
    var prompt = pumpPrompt(g);
    c.font = "bold 7px " + UI_FONT;
    var space = VW - PANEL - c.measureText(season.name).width - season.icon.width - 30;
    if (!tui && c.measureText(prompt).width <= space) {
      line = prompt;
      if (c.measureText(line + rd).width + 8 > space) rd = "";
    } else {
      drawFieldHint(g, c, prompt, 2);
      line = "PUMP";
    }
  }
  uiCached(c, "bar", line + "\u0001" + rd + "\u0001" + season.name + VW, PANEL, BAR_Y, VW - PANEL, BAR_H, function (c) {
    drawBar(c, line, rd, season, tui && cell >= 0 && tideIs(g.m[cell]));
  });
}
function drawFieldHint(g: Game, c, prompt: string, rows: number) {
  var lines = curWrap(prompt, Math.floor((VW - PANEL - 20) / 5.5), rows);
  var captionEnd = PLAY_B - (g.thermal ? 19 : g.debug ? 12 : 0);
  if (g.curCard?.y > PLAY_B - 100) captionEnd = Math.min(captionEnd, g.curCard.y);
  var y = captionEnd - lines.length * 12 - 6;
  rct(c, PANEL + 4, y, VW - PANEL - 8, lines.length * 12 + 3, "#080f1cee");
  for (var s of lines) { txt(c, s, PANEL + 9, y + 11, 9, "#ffda69", "left", true); y += 12; }
}
function drawPanelPicker(g: Game, c, hovered: BrushRow) {
  rct(c, 0, PLAY_Y, PANEL - 1, VH - PLAY_Y, "#0a0d16");
  rct(c, PANEL - 1, PLAY_Y, 1, VH - PLAY_Y, "#26344e");
  for (var row of BRUSH_MENU) {
    if (row.section) brushHeading(c, row.section, 5, row.y - 3, PANEL - 6);
    var sel = brushSelected(row, g.sel), fun = brushTool(row.k), pk = PICK[sel ? g.sel : row.k];
    var open = row.group && g.moreOpen === row.group, ry = row.y + ((row.h - ROWH) >> 1);
    if (sel || open || row === hovered || row.group) {
      var fill = sel ? (fun && !row.group ? "#5a3a14" : "#2a3d5e") : (open || row === hovered ? "#17202f" : "#101826");
      rct(c, 2, row.y + 1, PANEL - (open ? 2 : 5), row.h - 2, fill);
      if (sel) rct(c, 2, row.y + 1, 1, row.h - 2, "#ffd94a");
    }
    if (row.group) {
      drawSwatch(c, pk, 5, ry + 1);
      txt(c, BRUSH_GROUPS[row.group].title, 17, ry + (sel ? 3.5 : 7.5), 7, fun ? "#f0c060" : "#bdd2f0", "left", true);
      if (sel) {
        txt(c, pk.name, 17, ry + 10.5, 6, "#ffffff", "left", true);
        if (pk.key) txt(c, pk.key, PANEL - 15, ry + 10.5, 6, "#bdd2f0", "right", true);
      }
      moreArrow(c, open ? -1 : 1, ry + 3, open || row === hovered ? "#ffffff" : "#8397b8");
      if (sundriesNewAmong(BRUSH_GROUPS[row.group].picks)) rct(c, 13, ry + 1, 2, 2, "#ffd94a");   /* (a new one in it: sundries.ts) */
    } else {
      drawPickRow(c, pk, 0, ry, sel, fun);
      if (pk.tool === "pump" && !sundriesSeen().PUMP) rct(c, PANEL - 11, ry + 3, 3, 3, "#ffd94a");
      if (pk.key) txt(c, pk.key, PANEL - 7, ry + 7.5, 7, "#8397b8", "right");
    }
  }
  /* size, and the buttons */
  rct(c, 4, SIZE_Y - 2, PANEL - 9, 1, "#354867");
  var bh = g.my >= SIZE_Y && g.mx < PANEL, H = BTN_H;
  txt(c, "SIZE", 5, SIZE_Y + H - 2, 7, "#9aa6b8", "left", true);
  button(c, 44, SIZE_Y, 14, "-", false, bh && g.my < SIZE_Y + H && g.mx >= 44 && g.mx < 58, H - 1);
  txt(c, String(g.size), 67, SIZE_Y + H - 2, 8, "#ffd94a", "center", true);
  button(c, 76, SIZE_Y, 14, "+", false, bh && g.my < SIZE_Y + H && g.mx >= 76, H - 1);
  var r1 = g.my >= BTN_Y && g.my < BTN_Y + H && g.mx < PANEL, r2 = g.my >= BTN2_Y && g.my < BTN2_Y + H && g.mx < PANEL;
  button(c, 4, BTN_Y, 42, g.paused ? "PLAY" : "PAUSE", g.paused, r1 && g.mx < 48, H - 1);
  button(c, 48, BTN_Y, 42, "CLEAR", false, r1 && g.mx >= 48, H - 1);
  button(c, 4, BTN2_Y, 10, "-", false, r2 && g.mx < 14, H - 1);
  txt(c, SPEED_NAMES[g.speed], 25, BTN2_Y + H - 2, 8, g.speed === SPEED_1 ? "#9aa6b8" : "#ffd94a", "center", true);
  button(c, 36, BTN2_Y, 10, "+", false, r2 && g.mx >= 36 && g.mx < 48, H - 1);
  button(c, 48, BTN2_Y, 42, "NEW", false, r2 && g.mx >= 48, H - 1);
  var r3 = g.my >= BTN3_Y && g.my < BTN3_Y + H && g.mx < PANEL;
  button(c, 4, BTN3_Y, 42, "THERMAL", g.thermal, r3 && g.mx < 48, H - 1);
  button(c, 48, BTN3_Y, 42, "BUBBLES", !g.hush, r3 && g.mx >= 48, H - 1);
}
/* the header: the name, the counts (segs: [key, label]), SAVE, LOAD and the sound. makes g.hdrHit, where each is */
function drawHeader(g: Game, c, segs) {
  var k;
  rct(c, 0, 0, VW, PLAY_Y, "#0a0d16");
  rct(c, 0, PLAY_Y - 1, VW, 1, "#26344e");
  /* Touch has its own controls for files and sound, leaving the full header for the village. */
  var tui = tuiOn(), left = 0;
  if (!tui) { txt(c, "PLEASAND", 5, 10, 9, "#ffd94a", "left", true); c.font = "bold 9px " + UI_FONT; left = 5 + c.measureText("PLEASAND").width + 8; }
  g.hdrHit = [];
  if (!tui) txt(c, (MUTED ? "M: SOUND OFF" : "M: SOUND ON"), VW - 5, 10, 7, "#8892a8", "right");
  /* SAVE and LOAD, left of the sound: a file to keep, a file to open (or drop one on the game) */
  c.font = "7px " + UI_FONT;
  var fx = tui ? VW - 5 : VW - 5 - c.measureText("M: SOUND OFF").width - 12;
  var actions = tui ? [] : ["LOAD", "SAVE", "PLANS"];
  if (!tui && fsOk()) actions.unshift(fsOn() ? "WINDOW" : "FULL");
  actions.forEach(function (lb) {
    c.font = "bold 7px " + UI_FONT;
    var w = c.measureText(lb).width, x0 = fx - w, over = g.my < PLAY_Y && g.mx >= x0 - 3 && g.mx < fx + 3;
    if (over) rct(c, x0 - 3, 2, w + 6, PLAY_Y - 4, "#17202f");
    txt(c, lb, x0, 10, 7, over ? "#ffffff" : "#8892a8", "left", true);
    g.hdrHit.push({ key: lb === "WINDOW" ? "full" : lb.toLowerCase(), x0: x0 - 3, x1: fx + 3 });
    fx = x0 - 10;
  });
  /* the counts sit centred in what is left between the panel and LOAD, never under it */
  c.font = "bold 8px " + UI_FONT;
  var lo = Math.max(tui ? 4 : PANEL, left);
  if (villageNav) {
    villageHeader(g, segs, tui ? 0 : lo, tui ? VW : fx + 4);
    return;
  }
  var gap = c.measureText("     ").width, tw = -gap, right = tui ? VW - 4 : fx + 10 - 3 - gap;
  for (k = 0; k < segs.length; k++) tw += c.measureText(segs[k][1]).width + gap;
  /* (and where they do not fit, closer together, and then in short) */
  if (tw > right - lo) {
    gap = c.measureText("  ").width;
    segs = segs.map(function (sg) { return [sg[0], sg[1].replace("PEASANTS", "FOLK").replace("HOUSES", "HOMES").replace("WONDERS", "WORKS")]; });
    tw = -gap; for (k = 0; k < segs.length; k++) tw += c.measureText(segs[k][1]).width + gap;
  }
  /* Fit the canvas-only labels and their hit areas together, even with large counts. */
  var fit = Math.min(1, (right - lo) / tw), pad = Math.min(3, gap * fit / 2);
  var hx = lo + (right - lo - tw * fit) / 2;
  c.textAlign = "left";
  for (k = 0; k < segs.length; k++) {
    var sw = c.measureText(segs[k][1]).width * fit, on = g.pop === segs[k][0];
    var over = g.my < PLAY_Y && g.mx >= hx - pad && g.mx < hx + sw + pad;
    if (on || over) rct(c, hx - pad, 2, sw + 2 * pad, PLAY_Y - 4, on ? "#2a3d5e" : "#17202f");
    c.fillStyle = on ? "#ffd94a" : (over ? "#ffffff" : "#d8dde6");
    c.fillText(segs[k][1], hx, 10, sw);
    g.hdrHit.push({ key: segs[k][0], x0: hx - pad, x1: hx + sw + pad });
    hx += sw + gap * fit;
  }
}
/* the description bar: line on the left (cut short if it must be), rd on the right */
function drawBar(c, line, rd, season, preferState = false) {
  var by = BAR_Y;
  rct(c, PANEL, by, VW - PANEL, BAR_H, "#0a0d16");
  rct(c, PANEL, by, VW - PANEL, 1, "#26344e");
  c.font = "bold 7px " + UI_FONT;
  var readoutRight = VW - 6 - season.icon.width - 8, label = Math.ceil(c.measureText(season.name).width) + 3;
  /* A long forecast can hide the entire condition of a tide pool cell
     on a phone. Keep the weather icon while inspecting that cell. */
  var iconOnly = preferState && rd && c.measureText(rd).width + label > readoutRight - (PANEL + 5);
  if (!iconOnly) readoutRight -= label;
  /* On a narrow touch screen the forecast and the cell under a finger
     can fill the bar. Give those two priority over the tool description. */
  var available = readoutRight - (PANEL + 5), limit = available;
  /* A lid can show a recipe or melt progress and strain at the same time.
     Use short labels and let the canvas fit up to seven letters in the
     space of six before cutting the line. Keep the full letter height. */
  if (iconOnly && c.measureText(rd).width > available) {
    rd = rd.replace("  straining ", " strain ").replace("  melting ", " melt ").replace(/  +/g, " ");
    limit = available * 7 / 6;
  }
  if (rd && c.measureText(rd).width > limit) {
    while (rd && c.measureText(rd + "...").width > limit) rd = rd.slice(0, -1);
    rd += "...";
  }
  var room = available - (rd ? c.measureText(rd).width + 8 : 0);
  c.font = "7px " + UI_FONT;
  if (c.measureText(line).width > room) {
    while (line.length > 8 && c.measureText(line + "...").width > room) line = line.slice(0, line.lastIndexOf(" "));
    line += "...";
  }
  if (c.measureText(line).width <= room) txt(c, line, PANEL + 5, by + 10, 7, "#c8d0dc");
  if (rd) txt(c, rd, readoutRight, by + 10, 7, "#ffd94a", "right", true, available);
  c.save();
  c.imageSmoothingEnabled = false;
  c.drawImage(season.icon, readoutRight + 8, by + 2);
  c.restore();
  if (!iconOnly) txt(c, season.name, VW - 6, by + 10, 7, season.color, "right", true);
}
/* how a peasant is doing, in a word or six */
function pMood(g: Game, p: Peasant) {
  if (p.state === "held") {
    if (!(p.ride && g.hand)) return "is being held. does not like it";
    if (!g.hand.held) return "is flying, with the ground they were standing on";
    var hv = handView(g, p);   /* (hand.ts) */
    return "is sitting on a lump of the valley, " + (hv > 0 ? "enjoying the view" : hv < 0 ? "holding on" : "being carried");
  }
  if (p.state === "fly") return "is airborne";
  if (p.fire) return p.roll ? "is on fire. rolling in the dirt to put it out" : "is on fire";
  if (p.acid > 0) return "is dissolving, a bit";
  if (p.breath < P_BREATH - 20) return (p.rescue?.ring ? "is reaching for the ring. " :
    RESCUES && p.swimming && rescueKick(g, p) ? "is kicking for air. " : "is drowning. slowly. ") + Math.ceil(p.breath / 60) + "s of air left";
  if (p.zap > 0) return "is being electrocuted";
  if (p.stun > 0) return "is having a little lie down";
  if (p.slip > 0) return Math.abs(p.ivx || 0) > 0.05 ? "has slipped on the ice, and is still going" : "has slipped on the ice. ow";
  if (p.sleep > 0) return p.inBed ? "is asleep in bed. zzz" : "is asleep on the ground. it is not comfy";
  if (p.climb) {
    var climb = p.climb.lift ? (p.climb.board ? "is riding the lift" : "is waiting for the lift") : "is climbing a ladder";
    var core = p.task?.kind === "smelt" && mCoreHaul(bSite(g, p.task.site), p);
    return core ? climb + " with " + core : climb;
  }
  if (p.rope && p.rope.mode === "climb") return "is climbing a rope. like a ninja";
  if (p.rope && p.rope.mode === "swing") return "is swinging on a rope";
  if (p.rope) return "is abseiling";
  if (p.chute && p.chute.fail) return "is falling. the parachute did not open";
  if (p.chute) return "is parachuting";
  if (p.crossing) return "is crossing the " + layerWork(g, p.crossing.id)?.layer + " walk";
  if (p.task?.kind === "install") return "is fitting a " + layerWork(g, p.task.work)?.kind + " for the village";
  if (p.jumping) return "is jumping";
  if (RESCUES) {
    var saving = rescueMood(g, p);
    if (saving) return saving;
  }
  if (p.swimming) return "is swimming";
  if (p.task?.loft) return loftMood(p.task);
  var hardy = hardyMood(g, p);
  if (hardy) return hardy;
  if (p.task && p.task.kind === "shelter") return p.task.resting ? "is warming up indoors" : "is heading inside to warm up";
  if (p.task?.kind === "garden") return p.task.tending ? "is tending balm for a sting" :
    p.task.crop === MAT.BALM ? "is planting balm" : "is planting breadberries";
  if (p.task && p.task.kind === "forage") return p.task.crop === MAT.MATCHRUSH ? "is cutting rushes for a winter fire" :
    p.task.crop === MAT.BALM ? "is picking balm" : "is cutting framecane for boards";
  if (p.task && p.task.winterFire) {
    var k = p.task;
    if (k.kind === "chop") return "is cutting firewood for the winter cold";
    if (k.kind === "camp") return k.damp ? "is striking a light again. damp kindling" : "is laying a winter campfire";
    if (k.builder) return "is waiting for the campfire to catch";
    return k.resting ? "is warming their hands by the fire" : "is heading for the fire";
  }
  if (p.cold > 200) return isWinter(g) ? "is freezing. needs shelter" : "is freezing. needs a fire";
  if (p.cold > 60) return "is chilly";
  if (p.panic > 0) return "is panicking";
  if (p.warm > 0) return "is too warm";
  if (p.ask > 0) return p.asks ? "is asking the sky for water. arms up" : "is waving at the sky";   /* (hand.ts) */
  if (p.task && p.task.kind === "thank") return "is going to leave something out for the hand";
  if (p.task && p.task.kind === "trade") {
    if (p.task.enquire) return "is asking the price of " + tradeName(p.task.ware);
    if (p.task.ware === "ore") return p.task.act ? "is bartering for iron ore" : "is off to the peddler for iron ore";
    return p.task.act ? "is making a bargain" : "is off to the peddler";
  }
  if (p.task?.marketChop) return "is cutting a spare log for the peddler";
  var im = iMood(g, p);
  if (im) return im;
  if (p.task && p.task.kind === "build") {
    var bs = bSite(g, p.task.site), bn = bs ? bLabel(bs) : "something", wl = Math.round(bWood(p) * 10) / 10;
    var verb = !bs ? "building " : (bs.repair ? "fixing " : (bs.hut ? "putting doors on " : "building "));
    return "is " + verb + bn + ". " + (wl > 0 ? wl + (wl === 1 ? " log" : " logs") + " of wood left" : "out of wood");
  }
  if (p.task && p.task.kind === "sleep") return "is off to bed. so tired";
  if (p.task?.visitCamp) return p.task.resting ? "is warming their hands with friends" : "is heading to the campfire";
  if (p.task && p.task.kind === "warm") return "is warming up by the fire";
  if (p.task && p.task.kind === "home") return "is going home";
  if (p.task && p.task.kind === "plant") return "is planting a tree";
  if (p.task && p.task.kind === "explore") return p.task.high >= 20 ? "is off to see what is up there" : "is exploring";
  if (p.task && p.task.kind === "digout") return "is digging a tunnel out of a cave";
  if (p.task && p.task.kind === "chop") return "is chopping wood. " + (p.logs || 0) + " logs so far";
  if (p.task && p.task.kind === "eat") {
    var food = pCell(g, p.task.x, p.task.y);
    return food === MAT.BREADBERRY ? "is picking a breadberry" : food === MAT.BREAD ? "is eating bread" : "is eating a plant";
  }
  if (p.task && p.task.kind === "light") return "is up to something";
  if (p.task && p.task.kind === "camp") return "is making a campfire";
  if (p.calmT > 0) return "is admiring their fire";
  if (p.hunger > P_HUNGRY) return "is hungry";
  if (p.bored > P_BORED_FIRE) return "is bored. dangerously bored";
  if (p.bored > P_BORED_CHOP) return "is bored";
  if (p.charred) return "is a bit crispy, but fine";
  var home = bHome(g, p);
  if (p.idle > 0 && home && bInside(home, p)) return p.hid && g.tick - p.hid < 900 ? "is hiding at home" : "is at home";
  if (p.hunger < I_FED && (p.muse || 0) > I_MUSE * 0.5) return "is well fed, and thinking";
  if (p.idle > 0) return "is standing about";
  if (p.logs > 0) return "is going for a walk. carrying " + p.logs + " log" + (p.logs > 1 ? "s" : "");
  if (mPockets(p)) return "is going for a walk. carrying " + mPockets(p);
  if (p.ivx && Math.abs(p.ivx) > 0.05) return "is on the ice. it is slippy";
  return home ? "is going for a walk. has a house" : "is going for a walk. has no house";
}

function drawOverlays(g: Game, c) {
  var cx = PANEL + (VW - PANEL) / 2, k, fit = Math.min(1, (VW - PANEL - 12) / 300);   /* (milestones, shrunk to a narrow field) */
  /* the news, top right. a line about somewhere out of view has an arrow on it: click it to go there */
  c.font = "bold 7px " + UI_FONT;
  g.feedHit = [];
  var speedRoom = VW - PANEL - 12;
  for (k = 0; !layerOn(g) && k < g.feed.length; k++) {
    var f = g.feed[k], a = Math.min(1, (7 - f.t) / 0.8, f.t * 6), yy = PLAY_Y + 5 + k * 10;
    var side = feedSide(g, f), ft = f.text, w = c.measureText(ft).width + 8;
    /* (a line with an arrow keeps room for it in the field: a long one is cut short) */
    var room = VW - PANEL - (side ? 24 : 10);   /* (and on a narrow screen, any line too long for it) */
    if (w > room) {
      while (ft.length > 8 && c.measureText(ft + "...").width + 8 > room) ft = ft.slice(0, -1);
      ft += "..."; w = c.measureText(ft).width + 8;
    }
    if (k === 0) speedRoom -= w + (side ? 10 : 0);
    c.globalAlpha = Math.max(0, a);
    rct(c, VW - 4 - w, yy, w, 9, "rgba(6,8,14,0.7)");
    txt(c, ft, VW - 8, yy + 7, 7, f.col, "right", true);
    if (side && a > 0.2) {
      var tx = VW - 4 - w - 10, over = g.mx >= tx && g.mx < tx + 9 && g.my >= yy && g.my < yy + 9;
      rct(c, tx, yy, 9, 9, over ? "#26385a" : "rgba(6,8,14,0.7)");
      box(c, tx, yy, 9, 9, over ? "#8aa6d8" : "#3a4e72");
      c.fillStyle = f.col; c.beginPath();
      if (side < 0) { c.moveTo(tx + 6, yy + 2); c.lineTo(tx + 2.5, yy + 4.5); c.lineTo(tx + 6, yy + 7); }
      else { c.moveTo(tx + 3, yy + 2); c.lineTo(tx + 6.5, yy + 4.5); c.lineTo(tx + 3, yy + 7); }
      c.closePath(); c.fill();
      g.feedHit.push({ x0: tx, y0: yy, f: f });
    }
  }
  c.globalAlpha = 1;
  /* a milestone */
  if (g.banners.length && !layerOn(g)) {
    var b = g.banners[0], s = b.t < 0.15 ? 0.6 + b.t / 0.15 * 0.5 : (b.t < 0.3 ? 1.1 - (b.t - 0.15) / 0.15 * 0.1 : 1);
    c.save();
    c.globalAlpha = Math.min(1, (3.5 - b.t) / 0.5);
    c.translate(cx, PLAY_Y + 58); c.scale(s * fit, s * fit);
    txt(c, b.title, 1.5, 1.5, 22, "#000000", "center", true);
    txt(c, b.title, 0, 0, 22, "#ffd94a", "center", true);
    txt(c, b.sub, 0, 14, 9, "#ffffff", "center", true);
    c.restore();
  }
  if (g.thermal) drawThermalKey(c);
  villageRefresh(g);
  if (g.paused && !layerOn(g)) {
    rct(c, cx - 50, PLAY_Y + PLAY_H / 2 - 14, 100, 28, "rgba(0,0,0,0.75)");
    txt(c, "PAUSED", cx, PLAY_Y + PLAY_H / 2 + 1, 12, "#ffd94a", "center", true);
    txt(c, tuiOn() ? "STEP = ONE TICK" : ". = ONE STEP", cx, PLAY_Y + PLAY_H / 2 + 10, 7, "#c8d0dc", "center");
  } else if (!g.paused && g.speed !== SPEED_1) {
    /* The controls also show the speed. Leave long headlines legible. */
    var speed = (g.speed < SPEED_1 ? "SLOW " : "FAST ") + SPEED_NAMES[g.speed];
    c.font = "bold 8px " + UI_FONT;
    if (c.measureText(speed).width <= speedRoom) txt(c, speed, PANEL + 6, PLAY_Y + 12, 8, "#ffd94a", "left", true);
  }
  if (g.debug) {
    var dbg = (g.fps | 0) + " fps  " + g.ms.toFixed(1) + " ms  particles " + g.np + "  " + simWho(g) + (GLR ? " gl" : " 2d");
    txt(c, dbg, PANEL + 6, PLAY_B - 4, 7, "#7aff7a", "left", true);
  }
}

/* the colour key for thermal vision: the same stops the palette is built on, evenly spaced */
var THERM_KEY = [-100, -40, 0, 20, 37, 100, 300, 700, 1200, 2000];
function drawThermalKey(c) {
  var x0 = PANEL + 6, y0 = PLAY_B - 16, w = 180, n = THERM_KEY.length - 1, k, px;
  rct(c, x0 - 3, y0 - 3, w + 6, 17, "rgba(6,8,14,0.75)");
  for (px = 0; px < w; px++) {
    var f = px / w * n, s = Math.floor(f), t = lerp(THERM_KEY[s], THERM_KEY[Math.min(n, s + 1)], f - s), col = thermCol(t);
    c.fillStyle = "rgb(" + (col & 255) + "," + ((col >> 8) & 255) + "," + ((col >> 16) & 255) + ")";
    c.fillRect(x0 + px, y0, 1, 4);
  }
  [[1, "-40"], [2, "0"], [5, "100"], [7, "700"], [9, "2000\u00b0"]].forEach(function (l: [number, string]) {
    txt(c, l[1], x0 + l[0] / n * w, y0 + 11, 6, "#c8d0dc", l[0] === n ? "right" : "center");
  });
}

/* -------------------------------------------------------------------
   7. INPUT
   ------------------------------------------------------------------- */
/* (act: what a click on the side panel is to do, instead of what is at (x, y) there: harness.js, replaying) */
function gameTap(g: Game, x: number, y: number, act?) {
  camJournal(g);
  moreNote(g);
  /* (a press on CURSOR's card is what it does there, an act, worked out now and journalled with it: cursor.ts) */
  if (act == null && g.pop && x >= PANEL && y >= PLAY_Y && y < PLAY_B) act = "pop:eat";
  if (act == null && x >= PANEL && curIn(g, x, y)) act = g.btn === 0 && !g.keys.alt ? curActAt(g, x, y) : "cur:eat";   /* (Alt: the eyedropper's, used up) */
  if (act == null && g.btn === 0 && g.cur?.k === "d" && !layerOn(g)) act = derbyRivalAct(g, x, y);
  var cact = act != null && act.slice(0, 4) === "cur:" ? act : undefined;
  saveInput(g, "tap", { x: saveR(x), y: saveR(y), cell: x >= PANEL && y >= PLAY_Y ? [Math.round(g.cx), Math.round(g.cy)] : null, btn: g.btn, pick: curPick(g).name, act: cact || (act === "pop:eat" ? act : undefined) });
  if (cact) { moreClose(g); g.eaten = 1; curDo(g, cact); return; }
  /* (a press on a count's popup, or on MORE's flyout, journalled so: a replay from a keyframe, which has neither open, uses
     it up as well, and picks what was picked) */
  if (act === "pop:eat") { g.pop = null; g.eaten = 1; return; }
  if (act != null && act.slice(0, 5) === "feed:") { moreClose(g); g.pop = null; g.curFollow = false; camGo(g, +act.slice(5)); g.eaten = 1; return; }   /* (a news line's arrow: where it pointed) */
  /* (only with it shut: open, where it is says, as it always did. a replay of an old layout's flyout goes by that) */
  if (act === "more:eat" && !g.moreOpen) { g.eaten = 1; return; }
  if (act != null && x >= PANEL && !g.moreOpen && act.slice(0, 4) === "sel:") { g.eaten = 1; if (g.btn === 0) { panelDo(g, act); moreClose(g); } moreNote(g); return; }
  /* the big buttons, and the box of brushes over the field, where they are up (touch.ts) */
  if (tuiTap(g, x, y)) { g.pop = null; return; }
  /* the counts along the top open (and close) their popups. a click anywhere else closes it; a click on it is eaten */
  if (y < PLAY_Y && (tuiOn() || x >= PANEL)) {
    moreClose(g);   /* (one popup at a time) */
    for (var h = 0; h < g.hdrHit.length; h++) if (x >= g.hdrHit[h].x0 && x < g.hdrHit[h].x1) {
      if (g.hdrHit[h].key === "plans") { g.pop = null; g.eaten = 1; TUI.deferred = "plans"; return; }
      if (g.hdrHit[h].key === "save") { g.pop = null; saveDownload(g); return; }
      if (g.hdrHit[h].key === "full") { g.pop = null; fsToggle(); return; }
      if (g.hdrHit[h].key === "load") { g.pop = null; saveOpenFile(g); return; }
      g.pop = g.pop === g.hdrHit[h].key ? null : g.hdrHit[h].key;
      return;
    }
    g.pop = null; return;
  }
  /* Resolve the editor target before dismissing a menu can reveal a hidden button. */
  if (act == null && x >= PANEL && layerOn(g) && inPlay(g)) act = layerHit(g, x, y);
  /* The flyout consumes the whole press. An outside click closes it and carries on.
     Group rows handle their own toggle or switch. */
  if (g.moreOpen) {
    if (act !== "" && moreIn(g, x, y)) {   /* ("": a press journalled as the field's, the flyout open or not by then) */
      g.eaten = 1;
      /* (only the left button picks, and shuts it: a right or middle press on it is used up, and it stays open) */
      if (g.btn === 0) {
        var mk = moreAt(g, x, y);
        if (act != null && act.slice(0, 4) === "sel:") { panelDo(g, act); moreClose(g); }
        else if (mk >= 0) { g.sel = mk; moreClose(g); }
        moreNote(g);
      }
      return;
    }
    var action = x < PANEL ? (act != null ? act : panelAt(x, y)) : "";
    if (action !== "more" && !action.startsWith("group:")) moreClose(g);
  }
  if (g.pop) {
    var pr = g.popRect;
    g.pop = null;
    if (pr && x >= pr.x && x < pr.x + pr.w && y >= pr.y && y < pr.y + pr.h) return;
  }
  /* the strip under the field, and the bar under that: the handle you look along the valley by */
  if (x >= PANEL && y >= MAP_Y) { if (g.btn === 0) stripPress(g, x); return; }
  if (x >= PANEL && layerOn(g) && inPlay(g)) { layerBegin(g, act); return; }
  /* a news line's arrow: there */
  if (x >= PANEL && g.btn === 0 && feedTabAt(g, x, y)) { var ft = feedTabAt(g, x, y); g.curFollow = false; camGo(g, feedX(g, ft)); g.eaten = 1; return; }   /* (and the press is used up: nothing paints till it is let go) */
  if (x >= PANEL) {
    if (!inPlay(g)) return;
    if (g.btn === 1 || g.keys.alt) { sandEyedrop(g); return; }
    if (curOn(g)) { curPress(g); return; }   /* (CURSOR: a click picks, a drag looks along: cursor.ts) */
    if (g.btn === 0 && !curPick(g).tool && curPick(g).m === MAT.INK) inkPress(g);   /* (each stroke of ink the next colour: sundries.ts) */
    /* (in a wide valley the stroke, painting or erasing, is anchored at the press itself: a hand that is out past the edge
       before the next update still has a stroke to carry the view along with) */
    if (camMax(g) > 0 && (g.btn === 0 || g.btn === 2) && painting(g)) {
      var pc = sandCell(g);
      if (g.keys.shift) { g.ax = pc.x; g.ay = pc.y; g.av = sandBrush(g); g.lx = null; } else { g.lx = pc.x; g.ly = pc.y; }
    }
    if (g.btn !== 0) return;
    var pk = curPick(g);
    if (pk.tool === "peasant") {
      var p = peasantAt(g, g.cx, g.cy, 2);
      /* (one you made yourself is one more the valley holds: when somebody dies, somebody walks in to make it up) */
      if (!p && (p = peasantSpawn(g, clamp(g.cx, 2, g.gw - 3), clamp(g.cy + 8, 9, g.gh - 1))) && g.popGoal != null) g.popGoal++;
      if (p) peasantGrab(g, p, true);
    } else if (pk.tool === "duck") {
      var d = duckAt(g, g.cx, g.cy, 2);
      if (d) duckGrab(g, d);
      else duckPlace(g, clamp(g.cx, 3, g.gw - 4), clamp(g.cy + 2, 4, g.gh - 1));
    } else if (pk.tool === "pump") pumpBegin(g);
    else if (pk.tool === "lightning") g.toolT = 0;
    else if (pk.tool === "hand") handLift(g);
    else if (pk.m === MAT.NUKE) {
      var c = sandCell(g), j = Math.round(c.y) * g.gw + Math.round(c.x);
      sandPlace(g, j, MAT.NUKE);
    }
    return;
  }
  panelDo(g, act != null ? act : panelAt(x, y));
}
/* where a news line happened, now: somebody it was about, where they are now (if they are still about); else where it was */
function feedX(g: Game, f) {
  var k;
  if (f.pid != null) for (k = 0; k < g.peasants.length; k++) if (g.peasants[k].id === f.pid && !g.peasants[k].dead && g.peasants[k].state !== "space") return g.peasants[k].x;
  if (f.did != null) for (k = 0; k < g.ducks.length; k++) if (g.ducks[k].id === f.did && !g.ducks[k].dead) return g.ducks[k].x;
  return f.x;
}
/* which side of the view a news line's place is: -1, 1, or 0 (in view, or nowhere) */
function feedSide(g: Game, f: FeedLine) {
  if (camMax(g) <= 0) return 0;
  var x = feedX(g, f);
  if (x == null) return 0;
  return x < g.camI ? -1 : (x >= g.camI + SCR_GW ? 1 : 0);
}
/* the news line whose arrow is at (x, y), as drawn last frame */
function feedTabAt(g: Game, x: number, y: number) {
  var H = g.feedHit || [];
  for (var k = 0; k < H.length; k++) if (x >= H[k].x0 && x < H[k].x0 + 9 && y >= H[k].y0 && y < H[k].y0 + 9)
    return g.feed.indexOf(H[k].f) >= 0 && feedX(g, H[k].f) != null ? H[k].f : null;   /* (the very line, still up, still somewhere) */
  return null;
}
/* the strip's picture of the land: rebuilt every fifteen frames (or when there is none) */
var STRIP_COL = [];
/* (the strip's ten rows are not even: the high sky, where little is, gets two, and the land and the air just over it the
   other eight, so the shape of the valley reads at a glance. stripRow: the strip row a world row is in) */
var STRIP_ROWS = [0, 40, 80, 96, 112, 126, 140, 152, 164, 175, GH];
function stripRow(y: number) { for (var b = 0; b < MAP_H - 1 && y >= STRIP_ROWS[b + 1]; b++); return b; }
for (var sv = 0; sv < NMAT; sv++) STRIP_COL[sv] = SAND_SHADES[sv] ? hex32(SAND_SHADES[sv][0], 1.15) : hex32("#909090");
function stripLand(g: Game) {
  var W = STRIP_W, gw = g.gw, m = g.m, u, b, k, r, v;
  if (!g.stripC || g.stripC.width !== W) {
    g.stripC = document.createElement("canvas"); g.stripC.width = W; g.stripC.height = MAP_H;
    g.stripX = g.stripC.getContext("2d"); g.stripI = g.stripX.createImageData(W, MAP_H); g.stripP = new Uint32Array(g.stripI.data.buffer);
    g.stripN = 0;
  }
  if (g.stripN-- > 0) return;
  g.stripN = 14;
  var P = g.stripP, cnt = [0, 0, 0], val = [0, 0, 0];
  for (b = 0; b < MAP_H; b++) {
    var y0 = STRIP_ROWS[b], y1 = STRIP_ROWS[b + 1], mid = (y0 + y1) >> 1;
    var ys = [y0 + ((y1 - y0) >> 2), mid, y0 + (((y1 - y0) * 3) >> 2)];
    for (u = 0; u < W; u++) {
      var x = Math.min(gw - 1, Math.floor(u * gw / W)), best = -1, bn = 0, n = 0;
      for (k = 0; k < 3; k++) {
        v = m[ys[k] * gw + x];
        if (v === MAT.EMPTY || AIRY[v]) continue;
        for (r = 0; r < n && val[r] !== v; r++);
        if (r === n) { val[n] = v; cnt[n] = 0; n++; }
        if (++cnt[r] > bn) { bn = cnt[r]; best = val[r]; }
      }
      P[b * W + u] = best < 0 ? g.bg[mid * gw + x] : STRIP_COL[best];
    }
  }
  g.stripX.putImageData(g.stripI, 0, 0);
}
/* the whole valley, squeezed, under the field: the land, where you are looking, who is where */
function drawStrip(g: Game, c) {
  var W = STRIP_W, gw = g.gw, k, x, y;
  stripLand(g);
  rct(c, PANEL, MAP_Y, W, MAP_H, "#000000");
  var bx = stripBox(g), wide = camMax(g) > 0;
  c.imageSmoothingEnabled = false;
  c.globalAlpha = wide ? 0.6 : 1;
  c.drawImage(g.stripC, PANEL, MAP_Y);
  c.globalAlpha = 1;
  if (wide) {
    var sx0 = Math.max(0, Math.floor(bx.x0 - PANEL)), sw = Math.min(W - sx0, Math.ceil(bx.w));
    c.drawImage(g.stripC, sx0, 0, sw, MAP_H, PANEL + sx0, MAP_Y, sw, MAP_H);
  }
  c.imageSmoothingEnabled = true;
  /* who is where */
  var blink = ((g.t * 6) | 0) & 1;
  for (k = 0; k < g.ducks.length; k++) {
    var d = g.ducks[k];
    if (d.dead) continue;
    rct(c, Math.floor(PANEL + d.x * W / gw), MAP_Y + stripRow(d.y), 1, 1, "#f4f4f4");
  }
  for (k = 0; k < g.peasants.length; k++) {
    var p = g.peasants[k];
    if (p.dead || p.state === "space") continue;
    rct(c, Math.floor(PANEL + p.x * W / gw), MAP_Y + stripRow(p.y - 4), 1, 1, p.fire && blink ? "#ff7a3a" : "#ffd94a");
  }
  if (g.trader) rct(c, Math.floor(PANEL + g.trader.x * W / gw) - 1, MAP_Y + stripRow(g.trader.y - 5), 3, 2, TRADE_COLOR);
  /* the news, where it happened */
  for (k = 0; k < g.feed.length; k++) {
    var f = g.feed[k], fx = feedX(g, f);
    if (fx == null || !blink) continue;
    rct(c, Math.floor(PANEL + fx * W / gw), MAP_Y, 1, 3, f.col);
  }
  /* and the view */
  var hot = g.stripDrag || (g.mx >= PANEL && g.my >= MAP_Y && g.my < BAR_Y);
  box(c, Math.round(bx.x0), MAP_Y, Math.max(3, Math.round(bx.w)), MAP_H, hot && wide ? "#8aa6d8" : "#3a4e72");
  rct(c, PANEL, MAP_Y, W, 1, "#26344e");
}
/* what is along the valley at column x, for the bar: somebody, something of theirs, a lake, or nothing much */
function stripReadout(g: Game, x: number) {
  var k, best = null, bd = 4.5;
  for (k = 0; k < g.peasants.length; k++) {
    var p = g.peasants[k];
    if (p.dead || p.state === "space") continue;
    if (Math.abs(p.x - x) < bd) { bd = Math.abs(p.x - x); best = p; }
  }
  if (g.trader && Math.abs(g.trader.x - x) <= 5) return "the peddler";
  if (best) return best.name;
  for (k = 0; k < g.sites.length; k++) { var s = g.sites[k]; if (s.done && s.x0 != null && x >= s.x0 - 1 && x <= s.x1 + 1) return bLabel(s); }
  var xi = clamp(Math.floor(x), 0, g.gw - 1), y;
  for (y = 0; y < g.gh && AIRY[g.m[y * g.gw + xi]]; y++);
  if (y < g.gh) { var v = g.m[y * g.gw + xi]; if (v === MAT.WATER) return "a lake"; if (v === MAT.SALTWATER) return "salt water"; if (v === MAT.LAVA) return "lava"; }
  return "";
}
/* somebody out of view: a little arrow at that edge of the field, at their height */
function drawEdgeMarks(g: Game, c) {
  if (camMax(g) <= 0 || g.down) return;
  var L = null, R = null, ld = 1e9, rd = 1e9, k;
  for (k = 0; k < g.peasants.length; k++) {
    var p = g.peasants[k];
    if (p.dead || p.state === "space") continue;
    if (p.x < g.camI && g.camI - p.x < ld) { ld = g.camI - p.x; L = p; }
    else if (p.x >= g.camI + SCR_GW && p.x - g.camI - SCR_GW < rd) { rd = p.x - g.camI - SCR_GW; R = p; }
  }
  c.save();
  c.globalAlpha = 0.6;
  [[L, -1], [R, 1]].forEach(function (e) {
    if (!e[0]) return;
    var y = clamp(PLAY_Y + (e[0].y - 4) * CELL, PLAY_Y + 3, PLAY_B - 8), x = e[1] < 0 ? PANEL + 2 : VW - 5;
    c.beginPath();
    if (e[1] < 0) { c.moveTo(x + 3, y); c.lineTo(x, y + 2.5); c.lineTo(x + 3, y + 5); }
    else { c.moveTo(x, y); c.lineTo(x + 3, y + 2.5); c.lineTo(x, y + 5); }
    c.closePath();
    c.strokeStyle = "#05070c"; c.lineWidth = 2; c.stroke();
    c.fillStyle = "#ffd94a"; c.fill();
  });
  c.restore();
}
/* the strip: strip pixel u (0 .. 543) is world column u * gw / 544 */
var STRIP_W = VW - PANEL;
function stripCol(g: Game, x: number) { return (x - PANEL) * g.gw / STRIP_W; }
function stripBox(g: Game) { return { x0: PANEL + g.camX * STRIP_W / g.gw, w: SCR_GW * STRIP_W / g.gw }; }
function stripPress(g: Game, x: number) {
  if (camMax(g) <= 0) return;
  g.curFollow = false;
  var b = stripBox(g), off;
  if (x >= b.x0 && x < b.x0 + b.w) off = x - b.x0;   /* (the box, taken hold of where you took it) */
  else { camGo(g, stripCol(g, x), true); off = x - stripBox(g).x0; }   /* (somewhere else: there, at once. held where the box is now, ends and all) */
  g.stripDrag = { off: off };
}
function stripMove(g: Game, last?: boolean) {
  if (!g.stripDrag) return;
  if (!g.down && !last) { g.stripDrag = null; camJournal(g); return; }
  g.camX = g.camT = clamp((g.mx - PANEL - g.stripDrag.off) * g.gw / STRIP_W, 0, camMax(g));
  g.camI = Math.round(g.camX);
}
function gameSpeed(g: Game, d: number) { g.speed = clamp(g.speed + d, 0, SPEEDS.length - 1); g.speedAcc = 0; }
/* a wheel event, either way: sideways looks along the valley, up and down is what it always was (camWheelGesture) */
function gameWheelXY(g: Game, dx: number, dy: number, mode, shift, now: number, scale: number) {
  /* A wheel over an open group changes only its selection. */
  /* (a sideways gesture already going, that drifts over it, goes on panning) */
  if (moreIn(g, g.mx, g.my) && !(g.whlAxis === "x" && now - g.whlT <= 150)) { if (dy) gameWheel(g, dy > 0 ? 1 : -1); return; }   /* (sideways: nothing) */
  var d = camWheelGesture(g, dx || 0, dy || 0, mode || 0, !!shift, now, scale || 1);
  if (d) gameWheel(g, d);
}
function gameWheel(g: Game, d: number) {
  camJournal(g);
  moreNote(g);
  saveInput(g, "wheel", { d: d });
  if (moreIn(g, g.mx, g.my)) moreStep(g, d);
  else if (g.mx < PANEL) { var n = PICK.length; g.sel = (g.sel + n + d) % n; }   /* over the list: scroll the list */
  else g.size = clamp(g.size - d, 1, SAND_MAXSIZE);
  moreNote(g);
}
function gameKey(g: Game, k: string) {
  camJournal(g);
  moreNote(g);
  saveInput(g, "key", { k: k });
  var n = PICK.length, i;
  for (i = 0; i < n; i++) if (PICK[i].key && PICK[i].key.toLowerCase() === k) {
    g.sel = i;
    if (g.pumpDraft || g.pumpPress || g.pumpNote) pumpCancel(g);
    if (g.layerPress || g.layerTool || g.layerNote) layerClose(g);
    if (g.moreOpen > 1) moreClose(g);
    TUI.open = false;
    return;
  }
  if (k === "arrowup") { g.sel = (g.sel + n - 1) % n; moreNote(g); }
  else if (k === "arrowdown") { g.sel = (g.sel + 1) % n; moreNote(g); }
  else if (k === "[" || k === "-") g.size = clamp(g.size - 1, 1, SAND_MAXSIZE);
  else if (k === "]" || k === "=" || k === "+") g.size = clamp(g.size + 1, 1, SAND_MAXSIZE);
  else if (k === " " || k === "p") g.paused = g.paused ? 0 : 1;
  else if (k === "s") gameSpeed(g, -1);
  else if (k === "a") gameSpeed(g, 1);
  else if (k === "c") sandClear(g);
  else if (k === ".") { if (g.paused) gameTick(g); }
  else if (k === "r") gameNew(g);
  /* looking along the valley: Shift and an arrow is a screen at a time (held, they glide: camStep), Home and End the
     ends of it, G the village */
  else if ((k === "arrowleft" || k === "arrowright") && g.keys.shift) { camJournal(g); camNudge(g, (k === "arrowleft" ? -1 : 1) * (SCR_GW - 32)); }
  else if (k === "home") { g.camT = 0; g.curFollow = false; }
  else if (k === "end") { g.camT = camMax(g); g.curFollow = false; }
  else if (k === "g") { g.curFollow = false; if (!camHome(g, false)) g.camNote = g.t + 2; }
  else if (k === "`") g.debug = !g.debug;
  else if (k === "t") g.thermal = !g.thermal;
  else if (k === "b") g.hush = !g.hush;   /* speech bubbles off (and on again) */
  else if (k === "escape") {
    if (g.moreOpen || g.pop || TUI.open) { moreClose(g); g.pop = null; TUI.open = false; }
    else if (layerOn(g)) layerEscape(g);
    else if (g.pumpDraft || g.pumpPress) pumpCancel(g);
    else if (g.cur) curDo(g, "cur:close");
  }
}

/* -------------------------------------------------------------------
   8. THE SHELL: canvas, loop, events
   ------------------------------------------------------------------- */
var cv, ctx, vig, g, last = 0, acc = 0;
/* the canvases under and over cv (index.html): the field on the GPU, the bangs added onto it, the vignette. null where
   there are none (no WebGL2, the harness) */
var glcv = null, fxcv = null, fxctx = null, vigcv = null;

function newGame() {
  return { t: 0, mx: VW / 2, my: PLAY_Y + PLAY_H / 2, down: 0, btn: 0, keys: {}, frame: 0, fps: 60, ms: 0, debug: false,
           ptr: null, samp: [], score: 0 };
}

/* how long an update and a frame's drawing have been taking (ms, smoothed), and how much of a frame they may have */
var UPD_MS = 0, DRAW_MS = 0, FRAME_BUDGET_MS = 12;
function frame(ts) {
  requestAnimationFrame(frame);
  if (!last) last = ts;
  var dt = Math.min(0.1, (ts - last) / 1000);
  last = ts;
  if (dt > 0) g.fps = lerp(g.fps, 1 / dt, 0.05);
  var t0 = performance.now(), u0, d0;
  /* a fixed 60hz accumulator, so the sand does not care what your monitor is. a frame that is behind catches up with a
     second update, or a third, only while they and the drawing still fit in a frame: on a machine too slow to keep up,
     catching up would make this frame late too, and the next one further behind, and so on. there the world goes a
     little slower instead, and the frames keep coming */
  acc = blueprintActive() ? 0 : acc + dt;
  var steps = 0, behind = false;
  while (acc >= 1 / 60 && steps < 3) {
    if (steps > 0 && performance.now() - t0 + UPD_MS + DRAW_MS > FRAME_BUDGET_MS) { behind = true; break; }
    acc -= 1 / 60; steps++;
    u0 = performance.now();
    try { gameUpdate(g, 1 / 60); } catch (e) { console.error(e); saveError(g, e, "update"); }
    UPD_MS = lerp(UPD_MS, performance.now() - u0, 0.25);
  }
  if (behind || acc > 1 / 30) acc = 0;
  d0 = performance.now();
  try { gameDrawSide(g, ctx); } catch (e) { txt(ctx, "it fell over: " + e.message, PANEL + 10, 40, 10, "#f66"); console.error(e); saveError(g, e, "draw"); }
  drawChrome();
  DRAW_MS = lerp(DRAW_MS, performance.now() - d0, 0.25);
  g.ms = lerp(g.ms, performance.now() - t0, 0.1);
}

/* the picture rolls its own dice (rng.ts), never the village's */
var gameDrawSide = rngSide(gameDraw), sandSoundsSide = rngSide(sandSounds0);

/* scanlines and a vignette, because it is 2005. made once per canvas size: on a canvas of its own over the rest, where
   the page has one (index.html #vig), else drawn over the picture every frame */
function drawChrome() {
  if (!vig) {
    vig = vigcv || document.createElement("canvas");
    vig.width = cv.width; vig.height = cv.height;
    var vg = vig.getContext("2d"), W = cv.width, H = cv.height;
    var grd = vg.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 1.0);
    grd.addColorStop(0, "rgba(0,0,0,0)");
    grd.addColorStop(1, "rgba(0,0,0,0.38)");
    vg.fillStyle = grd; vg.fillRect(0, 0, W, H);
    vg.fillStyle = "rgba(0,0,0,0.09)";
    var step = H / VH * CELL;
    for (var y = 0; y < H; y += step) vg.fillRect(0, Math.round(y), W, Math.max(1, Math.round(step * 0.35)));
  }
  if (vig !== vigcv) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(vig, 0, 0); ctx.restore(); }
}

/* the room the page has for the game (CSS pixels): the window, less the notch and the rounded corners (index.html pads
   the body by the safe area) */
function roomFor() {
  var b = document.body, cs = getComputedStyle(b);
  var w = b.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  var h = b.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  return { w: Math.max(100, w || window.innerWidth), h: Math.max(100, h || window.innerHeight) };
}
function resize() {
  /* the game fitted to the screen (touch.ts): as many columns as there is room for, and the stage the game's shape, as
     big as it goes */
  /* (headless, the harness's stubs: the game as it always was, 640 by 410) */
  var real = typeof HTMLCanvasElement !== "undefined" && cv instanceof HTMLCanvasElement;
  var stage = real ? document.getElementById("stage") : null, room = real ? roomFor() : null;
  /* Narrow menus stack their counts. Allow a full tap target on touch screens in either orientation. */
  var menuRoom = room ? villageFit(room.w, room.h) : 0;
  if (real) layoutFit(room.w, room.h - menuRoom);
  if (stage) {
    /* Scale the same columns into the space above Stamp. Changing the
       column count here would move the camera at the end of the valley. */
    var stampRoom = blueprintRoom();
    var k = Math.min(room.w / VW, Math.max(1, room.h - menuRoom - stampRoom) / VH);
    stage.classList.toggle("village-room", !!menuRoom);
    stage.style.setProperty("--menu-room", menuRoom + "px");
    stage.style.top = ((menuRoom - stampRoom) / 2) + "px";
    stage.style.width = Math.floor(VW * k) + "px"; stage.style.height = Math.floor(VH * k) + "px";
  }
  var r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  /* (a touch screen's canvas is kept to three of its pixels a game pixel: past that nobody can see the difference, and
     the phone pays for every one of them, every frame) */
  var S = Math.max(1, Math.min(TOUCH_UI ? 3 : 4, r.width * dpr / VW));
  cv.width = Math.round(VW * S); cv.height = Math.round(VH * S);
  [glcv, fxcv].forEach(function (e) { if (e) { e.width = cv.width; e.height = cv.height; } });
  ctx.setTransform(cv.width / VW, 0, 0, cv.height / VH, 0, 0);
  vig = null; FX_DIRTY = true;
  for (var key in UI_CACHE) delete UI_CACHE[key];
}

function toGame(clientX, clientY) {
  var r = cv.getBoundingClientRect();
  g.mx = (clientX - r.left) / r.width * VW;
  g.my = (clientY - r.top) / r.height * VH;
}

function initInput() {
  window.addEventListener("keydown", function (e) {
    if (blueprintActive() || villageKey(e)) return;
    /* ctrl/cmd-S keeps the village in a file, ctrl/cmd-O opens one */
    if ((e.metaKey || e.ctrlKey) && !e.repeat && (e.key === "s" || e.key === "o")) {
      e.preventDefault();
      if (e.key === "s") saveDownload(g); else saveOpenFile(g);
      return;
    }
    if (e.metaKey || e.ctrlKey) return;
    var k = e.key.toLowerCase();
    /* A held key from the editor must not start a game action on closing it (R starts over). */
    if (e.repeat && !g.keys[k]) return;
    if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright", "home", "end"].indexOf(k) >= 0) e.preventDefault();
    g.keys.shift = e.shiftKey ? 1 : 0;
    g.keys.alt = e.altKey ? 1 : 0;
    /* (held keys do not repeat, but Shift-←/→ pages on, a screen at a time, for as long as it is held) */
    if (g.keys[k] && !(e.shiftKey && (k === "arrowleft" || k === "arrowright"))) return;
    g.keys[k] = 1;
    actx();
    if (k === "m") { MUTED = !MUTED; return; }
    gameKey(g, k);
  });
  window.addEventListener("keyup", function (e) {
    if (blueprintActive()) return;
    g.keys[e.key.toLowerCase()] = 0;
    g.keys.shift = e.shiftKey ? 1 : 0;
    g.keys.alt = e.altKey ? 1 : 0;
  });
  window.addEventListener("blur", function () {
    /* A lost touch may never send its up event. Let the next finger start fresh. */
    touches = {}; nTouch = 0; PAN = null;
    g.keys = {}; g.ptr = null; TUI.drag = null; TUI.deferred = null; CAM_HELD = false;
    if (g.down) { g.down = 0; sandRelease(g, g.layerPress ? "layer:cancel" : g.pumpPress ? "pump:cancel" : undefined); g.btn = 0; }
  });
  window.addEventListener("resize", resize);
  /* (a phone turned round, its address bar coming and going, fullscreen: all of them a new shape) */
  if (window.visualViewport) window.visualViewport.addEventListener("resize", resize);
  window.addEventListener("orientationchange", function () { setTimeout(resize, 50); });
  document.addEventListener("fullscreenchange", resize);
  document.addEventListener("webkitfullscreenchange", resize);
  /* (Safari's own pinch, which touch-action does not always stop: the page never zooms, the game has the fingers) */
  document.addEventListener("gesturestart", function (e) { e.preventDefault(); });

  /* the fingers on the screen, and two of them looking along the valley (PAN: where their middle was last) */
  var touches = {}, nTouch = 0, PAN = null;
  function touchMid() { var x = 0, n = 0; for (var id in touches) { x += touches[id].x; n++; } return n ? x / n : 0; }
  function panStart(e) {
    e.preventDefault();
    /* (the first finger's press is over: whatever it was doing ends, as if it had let go) */
    g.ptr = null; TUI.deferred = null; TUI.drag = null;
    /* (CURSOR's first finger was no click: a second came down. nothing picked: cursor.ts) */
    if (g.down) { g.down = 0; sandRelease(g, g.layerPress ? "layer:cancel" : g.pumpPress ? "pump:cancel" : g.curGrab ? "" : undefined); g.btn = 0; }
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    PAN = { x: touchMid(), n: nTouch }; CAM_HELD = true;
  }

  /* one pointer at a time (mouse, pen or finger), captured so a drag that leaves the
     canvas still ends cleanly, and cancelled cleanly if the browser takes it away */
  function down(e) {
    if (e.pointerType === "touch" && !touches[e.pointerId]) { touches[e.pointerId] = { x: e.clientX, y: e.clientY }; nTouch++; }
    if (PAN) { e.preventDefault(); return; }   /* (more fingers on a pan: still a pan) */
    if (g.ptr != null) { if (e.pointerType === "touch" && touches[g.ptr]) panStart(e); return; }
    if (e.pointerType === "touch" && nTouch > 1) return;
    e.preventDefault();
    actx();
    g.ptr = e.pointerId;
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    toGame(e.clientX, e.clientY);
    g.cx = g.pcx = (g.mx - PANEL) / CELL + (g.camI || 0); g.cy = g.pcy = (g.my - PLAY_Y) / CELL;
    g.samp.length = 0; cursorSample(g);
    g.keys.shift = e.shiftKey ? 1 : 0;
    g.keys.alt = e.altKey ? 1 : 0;
    g.down = 1; g.btn = e.pointerType === "mouse" ? e.button : 0;
    gameTap(g, g.mx, g.my);
  }
  function up(e) {
    if (touches[e.pointerId]) { delete touches[e.pointerId]; nTouch--; }
    if (PAN) {
      if (nTouch <= 0) { PAN = null; nTouch = 0; touches = {}; CAM_HELD = false; camJournal(g); }
      else PAN.x = touchMid();
      return;
    }
    if (e.pointerId !== g.ptr) return;
    toGame(e.clientX, e.clientY);
    cursorSample(g);
    g.ptr = null;
    /* (a phone lets sound start, and a file be opened, only as a finger lets go) */
    actx();
    if (!g.down) return;
    g.down = 0;
    tpDragEnd(g);
    sandRelease(g, e.type === "pointercancel" && g.layerPress ? "layer:cancel" : g.pumpPress && e.type === "pointercancel" ? "pump:cancel" : undefined);
    g.btn = 0;
    tpLetGo(g);
    /* (a finger lifted is not a mouse left hovering: no brush ring left behind where it was) */
    if (e.pointerType === "touch") { g.mx = g.my = -50; }
  }
  cv.addEventListener("pointerdown", down);
  window.addEventListener("pointerup", up);
  /* (a press the page took away is no click: CURSOR's picks nobody. cursor.ts) */
  window.addEventListener("pointercancel", function (e) { if (e.pointerId === g.ptr) { TUI.deferred = null; if (g.curGrab) g.curGrab.moved = true; } up(e); });
  window.addEventListener("pointermove", function (e) {
    if (blueprintActive()) return;
    if (touches[e.pointerId]) { touches[e.pointerId].x = e.clientX; touches[e.pointerId].y = e.clientY; }
    if (PAN) {
      /* two fingers: the picture goes with them (a finger more or less: picked up from where they are now) */
      if (nTouch !== PAN.n) { PAN.n = nTouch; PAN.x = touchMid(); return; }
      var mx = touchMid(), r = cv.getBoundingClientRect();
      if (r.width > 0 && nTouch >= 2) camPan(g, -(mx - PAN.x) * VW / r.width / CELL);
      PAN.x = mx;
      return;
    }
    if (g.ptr != null && e.pointerId !== g.ptr) return;
    if (e.pointerType === "touch" && g.ptr == null) return;   /* (a finger that is not the press) */
    if (g.ptr == null && villagePanel?.contains(e.target as Node)) { g.mx = g.my = -50; return; }
    toGame(e.clientX, e.clientY);
    cursorSample(g);
    tpDragMove(g);   /* (PAN: a finger dragging the view. touch.ts) */
  });
  cv.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  cv.addEventListener("wheel", function (e) {
    if (!e.deltaY && !e.deltaX) return;
    e.preventDefault();
    var r = cv.getBoundingClientRect();
    gameWheelXY(g, e.deltaX, e.deltaY, e.deltaMode, e.shiftKey, performance.now(), r.width ? VW / r.width : 1);
  }, { passive: false });
}

/* where the cursor has been lately, so a throw uses the flick, not the last tick */
function cursorSample(g: Game) {
  var s = g.samp, t = performance.now();
  /* (in the screen's cells, not the world's, on purpose: a throw is as hard as the flick, even if the view has been
     carried along at the edge meanwhile) */
  s.push([t, (g.mx - PANEL) / CELL, (g.my - PLAY_Y) / CELL]);
  while (s.length > 12 || (s.length > 2 && t - s[0][0] > 150)) s.shift();
  if (g.curGrab) curMoved(g, g.curGrab);   /* (out and back between updates: a drag, still. cursor.ts) */
  if (g.layerPress && Math.hypot(g.mx - g.layerPress.mx, g.my - g.layerPress.my) > 4 * CELL) g.layerPress.moved = true;
  if (g.pumpPress && Math.hypot(g.mx - g.pumpPress.mx, g.my - g.pumpPress.my) > 4 * CELL) g.pumpPress.moved = true;
}
/* cursor speed in cells per tick, measured over the last ~80ms */
function cursorVel(g: Game) {
  var s = g.samp, n = s.length;
  if (n < 2) return [0, 0];
  var b = s[n - 1], a = s[0], now = performance.now();
  if (now - b[0] > 90) return [0, 0];   /* it has stopped */
  for (var k = n - 2; k >= 0; k--) { a = s[k]; if (b[0] - a[0] > 80) break; }
  var dt = (b[0] - a[0]) / (1000 / 60);
  if (dt < 0.5) return [0, 0];
  return [(b[1] - a[1]) / dt, (b[2] - a[2]) / dt];
}

function boot() {
  cv = document.getElementById("cv");
  /* the field on the GPU, where there is WebGL2 on a GPU (glr.ts: ?2d in the address, never; ?gl, even in software). else
     the 2D canvas draws it all */
  if (typeof HTMLCanvasElement !== "undefined") {
    glcv = document.getElementById("gl"); fxcv = document.getElementById("fx"); vigcv = document.getElementById("vig");
    if (glcv && fxcv && !/[?&]2d(&|=|$)/.test(location.search || "")) GLR = glrInit(glcv, /[?&]gl(&|=|$)/.test(location.search || ""));
    if (GLR) {
      fxctx = fxcv.getContext("2d");
      fxcv.style.mixBlendMode = typeof CSS !== "undefined" && CSS.supports && CSS.supports("mix-blend-mode", "plus-lighter") ? "plus-lighter" : "screen";
      glcv.style.visibility = "visible";
      glrOffHook = function () { glcv.style.visibility = fxcv.style.visibility = "hidden"; fxctx = null; };
    }
  }
  ctx = cv.getContext("2d", { alpha: !!GLR });
  g = newGame();
  gameInit(g);
  /* the big buttons on a touch screen (touch.ts): one whose main pointer is a finger, or ?touch in the address. ?desk,
     the picker, always. and again if that changes (a tablet with a keyboard and trackpad clipped on, say) */
  var q = typeof location !== "undefined" && location.search || "", mq = typeof window.matchMedia === "function" ? window.matchMedia("(pointer: coarse)") : null;
  var wantTouch = function () { return /[?&]desk(&|=|$)/.test(q) ? false : (/[?&]touch(&|=|$)/.test(q) || !!(mq && mq.matches)); };
  TOUCH_UI = wantTouch();
  if (TOUCH_UI) g.mx = g.my = -50;   /* (no finger on it yet: no brush ring in the middle of the field) */
  if (mq && mq.addEventListener) mq.addEventListener("change", function () { TOUCH_UI = wantTouch(); TUI.open = false; moreClose(g); resize(); });
  /* The harness starts directly in the village and drives the clock itself. */
  if (typeof HTMLCanvasElement === "undefined") { resize(); return; }
  saveJournalStart(g);
  titleInit(g, () => {
    resize();
    villageInit();
    blueprintInit();
    initInput();
    saveDropInit(file => { if (!blueprintActive()) saveReadFile(g, file); });
    requestAnimationFrame(frame);
  });
}

window.PLEASAND = { game: function () { return g; } };

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();
