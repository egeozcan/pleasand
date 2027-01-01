/* =====================================================================
   PLEASAND  --  world.ts

   a grid of cells. every tick, every cell with something in it gets to
   do one thing: fall, flow, rise, burn, grow, or nothing. the element
   picker on the left is the same list the rules are written against.

   every cell also carries a shade (so a grain keeps its colour while it
   falls, instead of the pile shimmering), a speed (so a falling thing
   speeds up, like falling things do), one byte of memory, aux, for
   the few things that need to remember something: a cloner's recipe, a
   stalk's height, a fuse, what a puddle of lava used to be. and a
   temperature, which goes where the cell goes: that is all in heat.ts.

   on top of the grid live particles: grains thrown by explosions, sparks,
   and firework rockets. they fly free and turn back into cells on landing.
   ===================================================================== */
"use strict";

/* the game: everything about the village is in one object, g, handed to nearly every function. each file says here
   what it keeps in it */
interface Game {
  tick?: number; sites?: Site[]; duckArriveT?: number; cloneSrc?: any; shake?: number; flash?: number; fwGlow?: any;
  held?: Peasant; zn?: number; zt?: number; pgen?: number; pressN?: number; vrange?: any; helloT?: number; helloP?: Peasant;
  np?: number; ppx?: Float32Array; ppy?: Float32Array; pk?: Uint8Array; pl?: Int16Array; pc?: Uint32Array;
  pm?: Uint8Array; popGoal?: number; pt?: Float32Array; ps?: Uint8Array; ph?: Uint8Array; score?: number;
  booms?: any; arriveT?: number; arriveDue?: number[]; pvx?: Float32Array; pvy?: Float32Array;
  /* (where the turf is: each row's first and last column of it, made by the first sod laid. turfStep) */
  turfLo?: Int32Array; turfHi?: Int32Array;
}
/* (a hill's own sites: turf spreads into their boxes, and into nobody else's. turfRow) */
interface Site { hill?: any; }

/* -------------------------------------------------------------------
   0. GEOMETRY + SMALL MATH
   ------------------------------------------------------------------- */
var VW = 640;                    /* the game, in game pixels, across */
var PANEL = 96;                  /* the picker on the left */
var PLAY_Y = 14, BAR_H = 14;     /* header on top, description bar underneath */
var CELL = 2;                    /* game pixels per cell */
/* the field: one screen of it is VIEW_GW columns by GH rows. the valley itself is wider (WORLD_GW, four screens), and
   you look along it (game.ts). under the field, a strip with the whole valley in it, then the description bar */
var VIEW_GW = (VW - PANEL) / CELL, GH = 186, WORLD_GW = 4 * VIEW_GW;
var PLAY_H = GH * CELL, PLAY_B = PLAY_Y + PLAY_H;
var MAP_Y = PLAY_B, MAP_H = 10, BAR_Y = MAP_Y + MAP_H;
var VH = BAR_Y + BAR_H;          /* (and down) */
/* how many columns are on the screen. VIEW_GW is the world's "screen", what the valley is measured in (four of them
   wide, as much ore a screen, ...) and never changes; SCR_GW is how much of it the page has room to show, which follows
   the shape of the screen (game.ts, layoutFit: wider on a phone held sideways, narrower held upright). headless, and
   until the page says otherwise, the two are the same, and so are VW, VH and PANEL: the game as it always was */
var SCR_GW = VIEW_GW;

function clamp(v: number, a, b) { return v < a ? a : (v > b ? b : v); }
function irnd(n: number) { return (Math.random() * n) | 0; }
function lerp(a, b, t) { return a + (b - a) * t; }
function pick(a) { return a[(Math.random() * a.length) | 0]; }
function hexRGB(h) { var n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function rgb32(c, f: number) {
  var r = clamp(Math.round(c[0] * f), 0, 255), gg = clamp(Math.round(c[1] * f), 0, 255), b = clamp(Math.round(c[2] * f), 0, 255);
  return ((255 << 24) | (b << 16) | (gg << 8) | r) >>> 0;
}
function hex32(h, f?: number) { return rgb32(hexRGB(h), f == null ? 1 : f); }
/* half-and-half of two packed pixels */
function mix32(a: number, b: number) { return ((((a & 0xfefefe) >>> 1) + ((b & 0xfefefe) >>> 1)) | 0xff000000) >>> 0; }

/* -------------------------------------------------------------------
   1. THE MATERIALS
   ------------------------------------------------------------------- */
var MAT = { EMPTY: 0, SAND: 1, WATER: 2, OIL: 3, WOOD: 4, FIRE: 5, LAVA: 6, STONE: 7, STEAM: 8,
            PLANT: 9, ICE: 10, GUNPOWDER: 11, ACID: 12, ASH: 13, FAUCET: 14, DRAIN: 15,
            SMOKE: 16, EMBER: 17, GLASS: 18, SALT: 19, CLONER: 20, GAS: 21, TORCH: 22,
            SEED: 23, FLOWER: 24, FIREWORK: 25, NUKE: 26, SALTWATER: 27, METAL: 28, SNOW: 29, INERT: 30,
            /* things only peasants make, out of the wood they chop: you will not find these in the picker */
            PLANK: 31, DOOR: 32, LADDER: 33, STAIRS: 34, BED: 35, SAPLING: 36,
            /* and what a well-fed village thinks of next (ideas.ts): tilled earth, wheat growing and ripe, a lantern */
            SOIL: 37, CROP: 38, WHEAT: 39, LAMP: 40,
            /* what is in the rock, for a village that digs deep enough to find it: coal, iron ore, gold. and what
               they make of it: dressed stone, and iron girders (a lift's headframe, which they walk through) */
            COAL: 41, ORE: 42, GOLD: 43, BRICK: 44, GIRDER: 45,
            /* and what is left over, made something of (leftovers.ts): snow packed hard enough to stand up on its own (a
               snowman), and the beds of rock salt in the stone, which come up out of a mine as salt */
            PACKSNOW: 46, ROCKSALT: 47,
            /* and what they build their great works of (wonders.ts): wet concrete, set concrete, coloured glass, a brick that
               will stand a furnace, and what comes back from the moon */
            MORTAR: 48, CONCRETE: 49, STAINED: 50, FIREBRICK: 51, MOONROCK: 52,
            /* and what a crowded street hangs out between its flats (storeys.ts): washing, on a line */
            LINEN: 53,
            /* and what a crowded valley stands its platforms on (platforms.ts): cross-braced timber legs, which they
               walk through, as they do a lift's girders */
            TRESTLE: 54,
            /* and what a hill is grassed over with: sand held together by roots (turfStep, below) */
            TURF: 55,
            /* and what lets steam out of a pot before the pot goes (pressure.ts): a safety valve */
            VALVE: 56, RUBBLE: 57, LITTER: 58, RIMESTONE: 59, GRATE: 60, THATCH: 61,
            HONEY: 62, FIZZ: 63,
            BREADBERRY: 64, BALM: 65, BRIAR: 66, MATCHRUSH: 67, FRAMECANE: 68, HONEYBELL: 69, RAINCUP: 70,
            PIP: 71, KINDLING: 72,
            /* curios (curios.ts): soap flakes and the foam they lather, mud, quicksilver and its fumes, and three odd
               growing things: a bouncy moss, a mushroom that glows and a puffball full of giggle spores */
            SOAP: 73, FOAM: 74, MUD: 75, QUICKSILVER: 76, FUMES: 77, SPRINGMOSS: 78, GLOWCAP: 79, PUFFBALL: 80, SPORES: 81,
            BLASTGUM: 82, POPSEED: 83,
            LEAPOD: 84, SKIFF: 85, DUET: 86, SPLITCAP: 87,
            /* sundries (sundries.ts): the pantry (flour, the dough and bread it makes, sugar, the caramel and candy it
               melts into, pepper), ink, tar and the road it sets into, sulfur and its stink, thermite, and the two that are
               burning */
            FLOUR: 88, DOUGH: 89, BREAD: 90, SUGAR: 91, CARAMEL: 92, CANDY: 93, PEPPER: 94, INK: 95, TAR: 96, ROAD: 97,
            SULFUR: 98, STINK: 99, THERMITE: 100, BURNSULFUR: 101, BURNTHERMITE: 102,
            /* tidepool.ts. a wet sponge holds one real drop, including the heat that melted it. */
            CORAL: 103, OYSTER: 104, PEARL: 105, SEAGLASS: 106, SPONGE: 107, WETSPONGE: 108,
            KELP: 109, BLOWHOLE: 110, PUMICE: 111 };
/* Material pairs have a power-of-two stride, also used in wasm/src/lib.rs. */
var NMAT = MAT.PUMICE + 1;
const MAT_SHIFT = 7, MAT_PAIRS = NMAT << MAT_SHIFT;
var TIDE_POOL = [MAT.CORAL, MAT.OYSTER, MAT.PEARL, MAT.SEAGLASS, MAT.SPONGE, MAT.KELP, MAT.BLOWHOLE, MAT.PUMICE];
function tideIs(v: number) { return v >= MAT.CORAL && v <= MAT.PUMICE; }
var SEED_MEADOW = [MAT.BREADBERRY, MAT.BALM, MAT.BRIAR, MAT.MATCHRUSH, MAT.FRAMECANE, MAT.HONEYBELL, MAT.RAINCUP];
var MEADOW = [...SEED_MEADOW, MAT.LEAPOD, MAT.SKIFF, MAT.DUET, MAT.SPLITCAP];
function meadowSpecial(v: number) { return v >= MAT.LEAPOD && v <= MAT.SPLITCAP; }
function meadowPlant(v: number) { return (v >= MAT.BREADBERRY && v <= MAT.RAINCUP) || meadowSpecial(v); }

/* the picker's keyboard order. the fun ones first, then the classics with their digit
   keys. STEAM, SMOKE, EMBER and FLOWER are not in it: you do not pour those, you earn them. */
var PICK = [
  { tool: "cursor",    name: "CURSOR",    key: "Q", desc: "pick a duck to race, a hut for PLATFORM or a peasant to see how they are doing. drag to look along the valley." },
  { tool: "peasant",   name: "PEASANT",   key: "V", desc: "click to make one, or grab one. drag and let go to throw. they have names. and feelings." },
  { tool: "duck",      name: "DUCK",      key: "D", desc: "race ducks with CURSOR. tap to add a duck, or grab one and throw it. they love water and seeds." },
  { m: MAT.FIREWORK,   name: "FIREWORK",  key: "F", desc: "a rocket with a short fuse. goes up, goes bang, peasants go ooooh." },
  { m: MAT.NUKE,       name: "NUKE",      key: "N", desc: "one per click. lands, ticks, and ends the afternoon. the peasants will not be pleased." },
  { tool: "lightning", name: "LIGHTNING", key: "L", desc: "strikes whatever is under it. sand turns to glass. water and metal conduct. peasants get crispy." },
  { tool: "heat",      name: "HEAT",      key: "H", desc: "hold to pour heat into anything. boil it, melt it, light it. T shows you how hot things are." },
  { tool: "cool",      name: "COOL",      key: "K", desc: "hold to chill. paint RIMESTONE for lasting cold. freeze ponds, set lava, make steam snow." },
  { m: MAT.SAND,       name: "SAND",      key: "1", desc: "falls, piles, and sinks through anything lighter. the default, for a reason." },
  { m: MAT.WATER,      name: "WATER",     key: "2", desc: "falls and spreads. puts out fire. freezes at 0, boils at 100. cools lava into stone. peasants can swim in it." },
  { m: MAT.OIL,        name: "OIL",       key: "3", desc: "floats on water. burns very happily. nobody has ever been sorry about oil." },
  { m: MAT.WOOD,       name: "WOOD",      key: "4", desc: "does not move. keeps heat out well. at 300 it catches, and burns down to embers." },
  { m: MAT.PLANT,      name: "PLANT",     key: "5", desc: "drinks puddles, spreads by fresh water. wilts and scatters seed as summer ends." },
  { m: MAT.FIRE,       name: "FIRE",      key: "6", desc: "rises and flickers. eats oil, wood, plants, gunpowder and peasants. dies in water." },
  { m: MAT.LAVA,       name: "LAVA",      key: "7", desc: "1300 degrees of runny stone. thickens as it cools, crusts over below 950. do not bathe in it." },
  { m: MAT.STONE,      name: "STONE",     key: "8", desc: "does not move. does not burn. soaks up heat slowly, glows red, and runs as lava past 1150." },
  { m: MAT.ICE,        name: "ICE",       key: "9", desc: "does not move. 30 below. chills what it touches, melts above zero. salt melts it faster." },
  { m: MAT.GUNPOWDER,  name: "GUNPOWDER", key: "0", desc: "a powder that waits for a spark. then the whole pile goes off, and so do the neighbours." },
  { m: MAT.ASH,        name: "ASH",       key: "",  desc: "what is left over. light and grey, floats on water, very patient." },
  { m: MAT.SALT,       name: "SALT",      key: "",  desc: "a powder. melts ice, kills plants, dissolves in water. boil the water off and get it back." },
  { m: MAT.SALTWATER,  name: "SALT WATER",key: "",  desc: "heavier than water, so it sinks under it. freezes at -21. boil it: steam goes up, salt stays." },
  { m: MAT.SNOW,       name: "SNOW",      key: "",  desc: "falls softly and piles up. melts above zero. very cold steam comes down as this." },
  { m: MAT.SEED,       name: "SEED",      key: "",  desc: "summer, wet sand, ash or earth. grows a tall flower or one of seven meadow plants." },
  { m: MAT.GLASS,      name: "GLASS",     key: "",  desc: "does not move. acid cannot touch it. hot sand and lightning make it. melts at 1400." },
  { m: MAT.MORTAR,     name: "WET CONCRETE", key: "", desc: "pours like porridge, sets like stone. hurry. it goes off in fifteen seconds, faster warm, and frost ruins it." },
  { m: MAT.METAL,      name: "METAL",     key: "",  desc: "does not move. carries heat end to end, and lightning too. glows when hot, melts at 1500." },
  { m: MAT.ACID,       name: "ACID",      key: "",  desc: "a liquid that eats sand, wood, plants, stone, and peasants. slowly. it tingles." },
  { m: MAT.GAS,        name: "GAS",       key: "",  desc: "drifts up and hangs about. harmless, until anything warm comes near it." },
  { m: MAT.TORCH,      name: "TORCH",     key: "",  desc: "does not move. a steady 1000 degrees, forever, upward. boils what touches it." },
  { m: MAT.FAUCET,     name: "FAUCET",    key: "",  desc: "does not move. drips water downward forever. draw over it to stop it." },
  { m: MAT.DRAIN,      name: "DRAIN",     key: "",  desc: "does not move. swallows whatever touches it. peasants included. they hate that." },
  { m: MAT.CLONER,     name: "CLONER",    key: "",  desc: "does not move. remembers the first thing it touches, then makes it forever. try a nuke." },
  { m: MAT.INERT,      name: "INERT",     key: "",  desc: "magic. stays exactly where you put it. does not burn, melt, dissolve, conduct or care. only erase moves it." },
  { m: MAT.HONEY,      name: "HONEY",     key: "",  desc: "runs faster warm. peasants have a taste. try walking from here to FIZZ without washing your boots." },
  { m: MAT.FIZZ,       name: "FIZZ",      key: "",  desc: "add SALT for a shower of water. add HONEY for a shower of honey. try a short roof over the pool." },
  { m: MAT.BREADBERRY, name: "BREADBERRY", key: "", desc: "a meal when red. leave it on the bush and follow the pip. it needs wet earth to take root." },
  { m: MAT.BALM,       name: "BALM",      key: "", desc: "one white bloom soothes a briar sting or an acid burn. plant some along the path." },
  { m: MAT.BRIAR,      name: "BRIAR",     key: "", desc: "a thorn hedge. stung feet limp and cost food. water makes it creep. salt checks it." },
  { m: MAT.MATCHRUSH,  name: "MATCHRUSH", key: "", desc: "turns copper when dry. catches easily. three sticks for a winter fire." },
  { m: MAT.FRAMECANE,  name: "FRAMECANE", key: "", desc: "a stand of building timber. water the stumps after the builders have been through." },
  { m: MAT.HONEYBELL,  name: "HONEYBELL", key: "", desc: "water one golden bell. watch the ring run along the row, drip honey and ripen breadberries." },
  { m: MAT.RAINCUP,    name: "RAINCUP",   key: "", desc: "catches a drop of water and spills it towards a fire. fill a row before you light the rushes." },
  { m: MAT.SOAP,       name: "SOAP",      key: "", desc: "white flakes. sprinkle them on WATER and it froths up into FOAM. slippery underfoot. ASH sprinkled into hot OIL makes more." },
  { m: MAT.MUD,        name: "MUD",       key: "", desc: "drop it on a fire: out. put a TORCH to it: sand, and steam. paint it across a road and watch the boots." },
  { m: MAT.QUICKSILVER, name: "QUICKSILVER", key: "", desc: "so heavy the peasants walk on it. it drinks GOLD: torch the pool and the gold comes back. the fumes make heads swim." },
  { m: MAT.SPRINGMOSS, name: "SPRINGMOSS", key: "", desc: "throw a peasant at it. boing. water spreads it, salt and fumes kill it." },
  { m: MAT.GLOWCAP,    name: "GLOWCAP",   key: "", desc: "glows in the dark: paint it in a cave or under a roof. creeps over damp wood and mud. peckish villagers snack on it, and glow." },
  { m: MAT.PUFFBALL,   name: "PUFFBALL",  key: "", desc: "step on it, or drop sand on it: a puff of giggle spores. spores near a flame go up in a flash." },
  { m: MAT.BLASTGUM,   name: "BLASTGUM",  key: "", desc: "sticks. FIRE lights the fuse. miners use it to open galleries." },
  { m: MAT.POPSEED,    name: "POPSEED",   key: "", desc: "pops in water or brine. fishers throw it into ponds for lunch." },
  { m: MAT.LEAPOD,    name: "LEAPOD",    key: "", desc: "keep it dry. a golden pip leaps a low fence to land nine cells away." },
  { m: MAT.SKIFF,     name: "SKIFF",     key: "", desc: "plant at the waterline. a little sail crosses 2 to 12 drops to the far bank." },
  { m: MAT.DUET,      name: "DUET",      key: "", desc: "plant two at the same height, 8 to 16 cells apart. watch their notes meet halfway." },
  { m: MAT.SPLITCAP,  name: "SPLITCAP",  key: "", desc: "size 1 ERASE the ripe crown. leave the stem and watch twins roll five cells either way." },
  /* (sundries.ts) */
  { m: MAT.FLOUR,     name: "FLOUR",     key: "", desc: "add WATER for dough, bake it by a TORCH. pour it from high past a flame. dust a peasant." },
  { m: MAT.SUGAR,     name: "SUGAR",     key: "", desc: "hold a TORCH by it: caramel runs, then sets as candy. peasants love it, briefly." },
  { m: MAT.PEPPER,    name: "PEPPER",    key: "", desc: "ah... ah... sprinkle it by a path, over the ducks, or from high up." },
  { m: MAT.INK,       name: "INK",       key: "", desc: "red, yellow, blue: each stroke the next colour. blooms through WATER, mixes, dyes swimmers." },
  { m: MAT.TAR,       name: "TAR",       key: "", desc: "hot tar on SAND sets into road. cold tar grabs boots." },
  { m: MAT.ROAD,      name: "ROAD",      key: "", desc: "asphalt. peasants hurry along it. past 450 it is tar again." },
  { m: MAT.SULFUR,    name: "SULFUR",    key: "", desc: "burns slow and blue, and stinks. lay a line of it and light one end." },
  { m: MAT.THERMITE,  name: "THERMITE",  key: "", desc: "needs real heat to light: a TORCH, LAVA, or a fire held under it. then it burns through iron." },
  { m: MAT.CORAL,     name: "CORAL",     key: "", desc: "grows forks in SALT WATER. put a dab on the bottom and leave room above." },
  { m: MAT.OYSTER,    name: "OYSTER",    key: "", desc: "sprinkle SAND on a wet bed. two seconds later, a pearl." },
  { m: MAT.PEARL,     name: "PEARL",     key: "", desc: "dip in INK. light a strand of SEA GLASS. drain and wash with SOAP." },
  { m: MAT.SEAGLASS,  name: "SEA GLASS", key: "", desc: "a PEARL or INK lights the line. run it to a full SPONGE to squeeze it." },
  { m: MAT.SPONGE,    name: "SPONGE",    key: "", desc: "soaks up WATER. drop SAND on top or warm it to 50. leave room below." },
  { m: MAT.KELP,      name: "KELP",      key: "", desc: "draw up from WATER. lifts drops up to 16 cells. leave the tip clear." },
  { m: MAT.BLOWHOLE,  name: "BLOWHOLE",  key: "", desc: "put it under WATER for a fountain. add HONEY and watch it fly." },
  { m: MAT.PUMICE,    name: "PUMICE",    key: "", desc: "floats on WATER. add OIL for sinking rubble and tar. warm the tar on SAND." },
  { m: MAT.EMPTY,      name: "ERASE",     key: "E", desc: "removes whatever it touches. right-drag erases from anywhere, too." },
  /* Keep the original MORE tags and order for old recordings. The menus in game.ts
     now give these brushes their own places in Tools and Build & Mine. */
  { m: MAT.COAL,       name: "COAL",      key: "", more: "rock",  desc: "black rock that burns. slow to catch, at 400, then smoulders a long while. it is what a mine is for." },
  { m: MAT.ORE,        name: "IRON ORE",  key: "", more: "rock",  desc: "rock shot through with rust. runs at 1250, and what runs out of it sets as iron." },
  { m: MAT.GOLD,       name: "GOLD",      key: "", more: "rock",  desc: "soft, heavy and shiny. does not burn or rust. carries heat well. the peasants will want it." },
  { m: MAT.ROCKSALT,   name: "ROCK SALT", key: "", more: "rock",  desc: "salt, in a bed of rock. does not move. a mine brings it up as salt; so does 800 degrees." },
  { m: MAT.BRICK,      name: "STONEWORK", key: "", more: "build", desc: "dressed stone, laid in courses. the peasants' best walls. melts like stone, past 1150." },
  { m: MAT.CONCRETE,   name: "CONCRETE",  key: "", more: "build", desc: "set hard: what WET CONCRETE becomes. grey and board-marked. stands to 1500." },
  { m: MAT.FIREBRICK,  name: "FIREBRICK", key: "", more: "build", desc: "a pale brick that stands a furnace. carries heat badly, and lasts to 2000." },
  { m: MAT.STAINED,    name: "STAINED GLASS", key: "", more: "build", desc: "ruby, green and amber, a pane to a grain. glows with a light behind it. melts at 1400." },
  { m: MAT.TRESTLE,    name: "TRESTLE",   key: "", more: "build", desc: "timber legs, cross-braced. peasants walk through it. sand and water do not. it burns." },
  { m: MAT.TURF,       name: "TURF",      key: "", more: "build", desc: "sand held together by roots. does not move. fire takes it back to sand, and so does salt. wet sand by it greens over. seeds take on it." },
  { m: MAT.VALVE,      name: "SAFETY VALVE", key: "", more: "build", desc: "iron that holds steam in until it cannot, then lets it out, whistling. a big pot hoots, a small one shrieks." },
  { m: MAT.RUBBLE,     name: "RUBBLE",    key: "", more: "rock",  desc: "loose chunks of stone. they fall when their support gives way and sink through water. haulers collect them at the mine heap." },
  { m: MAT.RIMESTONE,  name: "RIMESTONE", key: "", more: "rock",  desc: "set it in a shallow pond bank. ice creeps out. try a torch on the far bank." },
  { tool: "pump",      name: "PUMP",      key: "", more: "build", desc: "tap a pond, then sky to make a waterfall. tap either end to remove the pump." },
  /* New tools go at the end so existing picker indices stay put. */
  { tool: "hand",      name: "HAND",      key: "Y", more: "hand", desc: "lifts what is under it, ground, people and all. let go to set it down. flick it, and it flies." },
  { tool: "layers",    name: "PIPES",     key: "", more: "build", desc: "route a pump behind the valley. order a footway in front or behind." }
];
/* the first brush in MORE, also the length of the original flat panel in recordings */
var PICK_N = PICK.findIndex(function (p) { return !!p.more; });
if (PICK_N < 0) PICK_N = PICK.length;

var SAND_MAXSIZE = 16;
var CLONE_PEASANT = 255;   /* what a cloner remembers when it has touched a peasant */
/* Other recipes the cloner can learn. A fresh pearl comes out white. */
var CLONE_EXTRA = new Uint8Array(256);
[MAT.FLOUR, MAT.DOUGH, MAT.BREAD, MAT.SUGAR, MAT.CARAMEL, MAT.CANDY, MAT.PEPPER, MAT.TAR, MAT.ROAD, MAT.SULFUR, MAT.THERMITE,
 MAT.PEARL, MAT.PUMICE]
  .forEach(function (v) { CLONE_EXTRA[v] = 1; });
var SAND_CLEAN = 200;   /* a fire whose shade is at least this leaves no ash */
var SAND_VMAX = 12;     /* top speed: 1 + (12 >> 2) = 4 cells a tick */

/* how heavy each thing is, and which things a falling thing may push past */
var SAND_DENS = [0, 4, 2, 1, 9, 0.5, 6, 9, 0.1, 9, 9, 4.5, 2.5, 1.5, 9, 9, 0.2, 9, 9, 4.2, 9, 0.15, 9, 3, 9, 4.1, 5, 2.2, 9, 1.8, 9,
                 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9,
                 5, 9, 9, 9, 9];
var SAND_FREE = [0, 1, 1, 1, 0, 0, 1, 0, 1, 0, 0, 1, 1, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0,
                 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
                 1, 0, 0, 0, 0];
/* the brush pours these, a few grains a frame, into empty space only. everything
   else is a solid and gets stamped down whole, over whatever was there. */
var SAND_POUR = [0, 0.3, 0.35, 0.35, 0, 0.35, 0.35, 0, 0, 0, 0, 0.3, 0.35, 0.3, 0, 0, 0, 0, 0, 0.3, 0, 0.35, 0, 0.03, 0, 0.012, 0, 0.35, 0, 0.25, 0,
                 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
                 0.3, 0, 0, 0, 0];
/* (and past the literals, by index: 53 and 54 stay holes, as they were. turf is as heavy as stone, and stays put) */
SAND_DENS[MAT.TURF] = 9; SAND_FREE[MAT.TURF] = 0; SAND_POUR[MAT.TURF] = 0;
SAND_DENS[MAT.VALVE] = 9; SAND_FREE[MAT.VALVE] = 0; SAND_POUR[MAT.VALVE] = 0;
SAND_DENS[MAT.RUBBLE] = 9; SAND_FREE[MAT.RUBBLE] = 1; SAND_POUR[MAT.RUBBLE] = 0.3;

SAND_DENS[MAT.LITTER] = 1.5; SAND_FREE[MAT.LITTER] = 1;
SAND_DENS[MAT.RIMESTONE] = 9; SAND_FREE[MAT.RIMESTONE] = 0; SAND_POUR[MAT.RIMESTONE] = 0;
SAND_DENS[MAT.GRATE] = 9; SAND_FREE[MAT.GRATE] = 0; SAND_POUR[MAT.GRATE] = 0;

SAND_DENS[MAT.THATCH] = 9; SAND_FREE[MAT.THATCH] = 0; SAND_POUR[MAT.THATCH] = 0;
SAND_DENS[MAT.HONEY] = 2.7; SAND_FREE[MAT.HONEY] = 1; SAND_POUR[MAT.HONEY] = 0.25;
SAND_DENS[MAT.FIZZ] = 1.9; SAND_FREE[MAT.FIZZ] = 1; SAND_POUR[MAT.FIZZ] = 0.35;
for (var v of [...MEADOW, MAT.KINDLING]) { SAND_DENS[v] = 9; SAND_FREE[v] = SAND_POUR[v] = 0; }
SAND_DENS[MAT.PIP] = 3; SAND_FREE[MAT.PIP] = 1; SAND_POUR[MAT.PIP] = 0.03;
SAND_DENS[MAT.BLASTGUM] = 9; SAND_FREE[MAT.BLASTGUM] = SAND_POUR[MAT.BLASTGUM] = 0;
/* No heavier than water, so even a fast fall stops at the surface. */
SAND_DENS[MAT.POPSEED] = 2; SAND_FREE[MAT.POPSEED] = 1; SAND_POUR[MAT.POPSEED] = 0.12;
/* (curios.ts) soap floats on water and sinks in oil; foam floats on everything wet; quicksilver sinks under every other
   liquid, and only a liquid lets it through; the two gases are a little heavier than smoke */
SAND_DENS[MAT.SOAP] = 1.8; SAND_FREE[MAT.SOAP] = 1; SAND_POUR[MAT.SOAP] = 0.3;
SAND_DENS[MAT.FOAM] = 0.3; SAND_FREE[MAT.FOAM] = 1; SAND_POUR[MAT.FOAM] = 0;
SAND_DENS[MAT.MUD] = 4.5; SAND_FREE[MAT.MUD] = 1; SAND_POUR[MAT.MUD] = 0.3;
SAND_DENS[MAT.QUICKSILVER] = 8; SAND_FREE[MAT.QUICKSILVER] = 1; SAND_POUR[MAT.QUICKSILVER] = 0.35;
SAND_DENS[MAT.FUMES] = 0.2; SAND_FREE[MAT.FUMES] = 1; SAND_POUR[MAT.FUMES] = 0;
SAND_DENS[MAT.SPORES] = 0.2; SAND_FREE[MAT.SPORES] = 1; SAND_POUR[MAT.SPORES] = 0;
for (var v of [MAT.SPRINGMOSS, MAT.GLOWCAP, MAT.PUFFBALL]) { SAND_DENS[v] = 9; SAND_FREE[v] = SAND_POUR[v] = 0; }
/* (sundries.ts) flour and sugar are heavier than tar, so tar rests on them as on sand; pepper is the lightest powder, and
   floats on water; ink weighs what water does; tar sinks through water and rests on sand; stink is the heaviest gas */
[[MAT.FLOUR, 3.8, 1, 0.3], [MAT.DOUGH, 4.2, 1, 0], [MAT.BREAD, 4.2, 1, 0], [MAT.SUGAR, 4, 1, 0.3], [MAT.CARAMEL, 2.7, 1, 0],
 [MAT.CANDY, 9, 0, 0], [MAT.PEPPER, 1.2, 1, 0.12], [MAT.INK, 2, 1, 0.35], [MAT.TAR, 3.5, 1, 0.25], [MAT.ROAD, 9, 0, 0],
 [MAT.SULFUR, 4, 1, 0.3], [MAT.STINK, 0.25, 1, 0], [MAT.THERMITE, 6.5, 1, 0.3], [MAT.BURNSULFUR, 4, 1, 0],
 [MAT.BURNTHERMITE, 6.5, 1, 0]].forEach(function (d) { SAND_DENS[d[0]] = d[1]; SAND_FREE[d[0]] = d[2]; SAND_POUR[d[0]] = d[3]; });
for (var v of [...TIDE_POOL, MAT.WETSPONGE]) {
  SAND_DENS[v] = v === MAT.PUMICE ? 1.5 : v === MAT.PEARL ? 5 : 9;
  SAND_FREE[v] = v === MAT.PUMICE || v === MAT.PEARL ? 1 : 0;
  SAND_POUR[v] = SAND_FREE[v] ? 0.25 : 0;
}

/* colours. several shades per thing; each grain is dealt one and keeps it */
var SAND_SHADES = [
  ["#0b0e14"],
  ["#ecb761", "#da9750", "#f3ca74", "#dfaa59"],
  ["#318ad6", "#2976c5", "#3b96da", "#2d80ca"],
  ["#41313b", "#4d3940", "#352832"],
  ["#925036", "#774132", "#894934"],
  ["#ff7a1a", "#ffb020", "#ff5a10", "#ffd060"],
  ["#ff3b10", "#e8300c", "#ff6a1a", "#c82a0a"],
  ["#56566d", "#50516a", "#5a5a71", "#52536c"],
  ["#8fa8c0", "#9ab2c8"],
  ["#41a35b", "#277950", "#6db84f"],
  ["#bfe9ff", "#a8dcf5", "#d6f2ff"],
  ["#2c2a2a", "#3a3532", "#242222", "#4e3a30"],
  ["#9cff3a", "#7bee2a", "#b8ff50"],
  ["#8a8a88", "#9a9a96", "#7c7c7a"],
  ["#3c4f6e"],
  ["#222a36"],
  ["#4a4e5a", "#555a66", "#3f434e"],
  ["#a03a10", "#c4501a", "#7a2a0c", "#e06a20"],
  ["#5fb8c0", "#74c9cf", "#4fa6b0", "#8adbe0"],
  ["#f2f2ee", "#e0e0dc", "#fafaf6"],
  ["#9a4ac8", "#b060e0"],
  ["#3a4a24", "#425428", "#34421f"],
  ["#d09a3a", "#a8782a"],
  ["#6b4a1e", "#7d5626", "#5a3c18"],
  /* a flower's shade picks its colour: 0 is the middle, 1-5 are petals */
  ["#ffd84a", "#ff6fa8", "#e83a4a", "#f4f0ff", "#b07aff", "#ff9a3a"],
  ["#e8304a", "#f4f4f4", "#3a7ade", "#ffd84a"],
  ["#c8ff3a", "#2a2a1a"],
  ["#2a8aa8", "#257d9a", "#3396b4", "#2280a0"],
  ["#8a929e", "#7e8692", "#969ea9", "#737b87"],
  ["#eef4fb", "#e2eaf4", "#f8fbff", "#d8e2ee"],
  ["#b9a6e8", "#c4b3f0", "#ad98e0", "#cdbff5"],
  /* sawn boards, a door, a ladder, stairs. a bed's shade picks its blanket: 0-4, and 5 is the pillow. a sapling */
  ["#b8844c", "#ad7a44", "#c28e56", "#a67240"],
  ["#6e4424", "#784a28", "#643c1e"],
  ["#c8985c", "#ba8a52"],
  ["#9c6a3a", "#a87444", "#925f32"],
  ["#c84a4a", "#3a6ac0", "#4a9a4a", "#d8a840", "#9a5ac0", "#f4f0e6"],
  ["#5aa040", "#6ab04a", "#4a8a36", "#6b4a1e"],
  /* tilled earth, young wheat, ripe wheat (the last shade is the ear), a lantern's flame */
  ["#4a3222", "#3f2a1c", "#553a28", "#45301f"],
  ["#6fae3c", "#5f9e34", "#7cbc48", "#86c050"],
  ["#e2b84a", "#d4a83e", "#ecc85a", "#c89a36"],
  ["#ffe08a", "#ffd060", "#fff0b0"],
  /* coal: black, with a greasy shine. iron ore: rock shot through with rust. gold: gold */
  ["#181827", "#242336", "#101221", "#37354a"],
  ["#ac5738", "#56566d", "#df8346", "#874542"],
  ["#f0c040", "#ffd860", "#d8a028", "#fff0a0"],
  /* dressed stone, squared off and mortared (the mortar is drawn in game.ts). an iron girder */
  ["#c2b9a2", "#b6ad96", "#cbc3ad", "#ada48c"],
  ["#4a5260", "#555e6c", "#3e4652"],
  /* packed snow: whiter than snow, and a little blue in the shadows. rock salt: pinkish, glassy, in the grey of the stone */
  ["#f4f8fc", "#e6eef8", "#fcfeff", "#dce6f2"],
  ["#d8c4c8", "#e8d8d8", "#c4aeb4", "#f0e6e4"],
  /* wet concrete: grey porridge. set concrete: paler, and dry. stained glass: ruby, green, amber (its aux says which:
     game.ts). firebrick: pale yellow. moon rock: pale, pitted, a faint shimmer */
  ["#7e7a70", "#86827a", "#767268", "#8c887e"],
  ["#aaa69b", "#b2aea3", "#a29e93", "#b8b4a9"],
  ["#c0283c", "#3a9a52", "#e0a030"],
  ["#e6d49a", "#dccb8f", "#efdea8", "#d2c084"],
  ["#c8c6c0", "#b8b6b0", "#d4d2cc", "#a8a6a0"],
  /* linen: the cord (aux 6), and five shirts (aux 1 to 5: game.ts) */
  ["#e4dcc4", "#d8484c", "#4a78d4", "#e8c040", "#58b45a", "#f2f0ea"],
  /* trestle: sawn timber, a little darker than a board, in a lattice (game.ts) */
  ["#9a6a3c", "#8e6036", "#a67444", "#855a32"],
  /* turf: green, and (shade & 4: a raw sod, newly laid, that has not taken yet) brown */
  ["#5d9a3c", "#68a845", "#548c36", "#72b04e", "#7e7c46", "#88854c", "#747040", "#918b54"],
  /* a safety valve: brass, on iron */
  ["#b8903a", "#a8822f", "#c89c44", "#7e7a72"],
  ["#807c74", "#6f7072", "#98918a", "#646469"],  /* broken stone */
  ["#c49741", "#a46e35", "#cdab58", "#936334"], /* withering foliage and fallen leaves */
  ["#175762", "#20505d", "#36757c", "#a6f2e4"], /* rimestone, with a pale vein */
  ["#d9b786", "#5a493a"], /* the light timber slats and gaps of a rain drain */
  ["#cc8244", "#de9b48", "#efb959", "#cc8740"], /* bundles of dry straw */
  ["#ed8c13", "#ffa915", "#df7209", "#ffba32"],
  ["#ed558c", "#e8478c", "#f968a1", "#ff88b2"],
  /* meadow.ts selects the low three shade bits for stems, buds, flowers and fruit. */
  ["#f93454", "#2f6543", "#5f9a30", "#87c840", "#cfe65b", "#9d2143", "#ff8791", "#ffefba"],
  ["#efffee", "#176d6b", "#29a384", "#74e6bd", "#b6ffdc", "#52abad", "#ffda50", "#ffffff"],
  ["#bd3259", "#572440", "#82324a", "#b7395b", "#dc5474", "#932554", "#ff8193", "#ffdbbc"],
  ["#f88027", "#85502a", "#569036", "#92be45", "#bc6728", "#eb9133", "#ffca48", "#ffe795"],
  ["#a6db53", "#28604b", "#3c9662", "#89bd50", "#f6ed99", "#5dab41", "#c1e556", "#fff0aa"],
  ["#ffbf15", "#396039", "#539842", "#9ac539", "#aa6b27", "#f69a15", "#ffe557", "#ffffeb"],
  ["#46dafa", "#236681", "#1a9195", "#82ded3", "#2973bb", "#1baeff", "#77ecff", "#d0fbff"],
  ["#d32050", "#ff455d", "#aa1743", "#e8535c"],  /* a fallen breadberry pip */
  ["#cc6631", "#ffc251", "#df9345", "#ad5034"],  /* bundled rush sticks */
  ["#f3eefc", "#e4dcf5", "#fbf8ff", "#d8cdef"],  /* soap flakes */
  ["#fdfcf8", "#eef2f6", "#ffffff", "#e3eaf1"],  /* foam */
  ["#6b4a2b", "#5c3f25", "#7a5532", "#4e3520"],  /* mud */
  ["#c9d1da", "#aeb8c4", "#dfe5ec", "#9aa5b3"],  /* quicksilver */
  ["#9fb0a8", "#aabbb2", "#94a59d"],             /* quicksilver fumes */
  ["#5fbf6a", "#4aa85a", "#78d27c", "#3f9550"],  /* springmoss */
  ["#6ff0e6", "#4fd8d0", "#a8fff6", "#38b8b8", "#2a8f9a", "#d4fffb"],  /* glowcaps */
  ["#efe2c0", "#e2d2a8", "#f7efd8", "#d6c290"],  /* puffballs */
  ["#ffb6d9", "#ffd2e8", "#f79ac8", "#ffe7a8"],  /* giggle spores */
  ["#f74b40", "#d62c47", "#ff8668", "#fa5c46"],  /* blastgum */
  ["#caf345", "#e7ff83", "#9dce24", "#f4ffae"],  /* popseed */
  ["#ff8125", "#33603b", "#60a537", "#bae153", "#b54a30", "#ff5927", "#ffab27", "#fff598"],
  ["#43eedc", "#1a5265", "#168690", "#54ca99", "#3176b4", "#1fdadf", "#83fff2", "#fcffcc"],
  ["#ff4e98", "#594183", "#9164ad", "#eca7da", "#aa306d", "#f62479", "#ff91b5", "#fff1ea"],
  ["#bf78ff", "#663963", "#c98678", "#ffd6af", "#7226b9", "#ab40f8", "#db95ff", "#ffefa8"],
  /* (sundries.ts) */
  ["#f6f1e4", "#ece4d0", "#fbf8ef", "#e2d8c0"],  /* flour */
  ["#ecd9a8", "#e2cb94", "#f2e2b8", "#d8bf86"],  /* dough */
  ["#c98a3e", "#b57632", "#d99a4c", "#a8682a"],  /* bread: a crust */
  ["#fbfbff", "#eef0f8", "#ffffff", "#e4e7f2"],  /* sugar */
  ["#b5651d", "#a2561a", "#c97a28", "#8e4814"],  /* caramel, running */
  ["#e39a2c", "#d08420", "#f2b44a", "#c27418"],  /* candy: set amber */
  ["#3a3430", "#56504a", "#2a2622", "#6e6660"],  /* pepper */
  ["#3b96da", "#2d80ca", "#318ad6", "#2976c5"],  /* ink (drawn by its colour: INK_PAL. this is what splashes) */
  ["#1c1a1c", "#252225", "#141214", "#2e2a2c"],  /* tar */
  ["#3a3a3e", "#444448", "#323236", "#4c4c50"],  /* road (the dash is drawn) */
  ["#e8d23a", "#f2e050", "#d6be2a", "#fff07a"],  /* sulfur */
  ["#a8b45a", "#9aa64e", "#b4c066", "#8f9a46"],  /* stink */
  ["#7a4a44", "#8e5a50", "#6a3c38", "#a0645a"],  /* thermite */
  ["#5a8cff", "#3a6cf0", "#8ab0ff", "#2a4ad0"],  /* sulfur, burning blue */
  ["#ffffff", "#fff6d0", "#ffe8a0", "#ffffe8"],  /* thermite, burning white */
  /* tidepool.ts uses the low shade bits for the growing tips, shells, wicks and vents.
     The pearl's colours are in ink order, starting with white. */
  ["#ff795c", "#e74157", "#be3352", "#fc5262", "#ff9476", "#ffb18e", "#ffce91", "#fff3c8"],
  ["#9274cd", "#7056aa", "#c79eea", "#423478", "#f0809e", "#ffb0ac", "#ffd6cd", "#fff7e2"],
  ["#faefff", "#ff4968", "#ffe253", "#618cff", "#ff8c43", "#5beb92", "#c276ff", "#dbf6ff"],
  ["#56baac", "#398d94", "#2d6d7f", "#7ee2c1"],
  ["#f3bf37", "#ffd759", "#df8923", "#fdd471", "#ffdb6c", "#d77a27", "#f9c14d", "#9e5421"],
  ["#25a6b0", "#50decd", "#1580a0", "#52c8c0", "#70ece0", "#1a809e", "#48acbe", "#12587c"],
  ["#53ae5e", "#247454", "#93ce50", "#2d9555", "#9dee78", "#c8ff90", "#8fffea", "#ddfff4"],
  ["#546180", "#313956", "#65748b", "#36365a", "#4589c8", "#40bfff", "#81e6ff", "#e0fdff"],
  ["#d9b7a5", "#8c736c", "#c18e78", "#ebd0b1", "#af8579", "#d4af9c", "#674f58", "#bd9988"]
];

/* every (thing, shade) pair is worked out once, up here, not sixty times a second */
function sandTable(list: string[], f: number) {
  var out = new Uint32Array(256);
  for (var s = 0; s < 256; s++) out[s] = rgb32(hexRGB(list[s % list.length]), f * (0.92 + ((s >> 3) & 15) / 15 * 0.16));
  return out;
}
var SAND_PAL = SAND_SHADES.map(function (list) { return sandTable(list, 1); });
var SAND_WET = sandTable(SAND_SHADES[MAT.SAND], 0.68);
/* the top face of anything with open sky above it catches a little more light */
var SAND_LIT = SAND_SHADES.map(function (list) { return sandTable(list, 1.18); });
SAND_LIT[MAT.WOOD] = sandTable(["#c37a46", "#b36941", "#d58c50"], 1);
SAND_LIT[MAT.THATCH] = sandTable(["#ffdf87", "#ffcb68", "#ffe29a"], 1);
SAND_LIT[MAT.STONE] = sandTable(["#908ba0", "#827f99", "#a69aab"], 1);

/* Use the lighting rows for depth so the ordinary colours still work for
   loose grains, debris and the thermal view. Five bits are the grain. */
function sandLayers(v: number, colours: string[], contrast: number) {
  for (var level = 0; level < 8; level++) {
    var base = hexRGB(colours[level]);
    for (var s = 0; s < 32; s++) SAND_LIT[v][level * 32 + s] = rgb32(base, 1 + (s / 31 - 0.5) * contrast);
  }
}
sandLayers(MAT.SAND, ["#ffe69a", "#f6ca74", "#edb85e", "#db9d50", "#c48446", "#bc7b42", "#b87640", "#b4703d"], 0.18);
sandLayers(MAT.PLANT, ["#b8e167", "#92ce53", "#74b74b", "#4da04c", "#399052", "#298053", "#256b50", "#1a5646"], 0.32);

/* The rock beds undulate in world coordinates. Cache the shift per
   column, and leave three bits in each bed for the grain of the rock. */
var STONE_FOLD = new Uint8Array(512);
for (var sx = 0; sx < STONE_FOLD.length; sx++) {
  var angle = sx * Math.PI * 2 / STONE_FOLD.length;
  STONE_FOLD[sx] = -Math.trunc(4 * Math.sin(angle * 3) + 2.5 * Math.sin(angle * 7) + Math.sin(angle * 16)) & 31;
}
var STONE_BEDS = [1, 1, 0.96, 0.91, 0.88, 0.8, 0.86, 0.9, 0.93, 0.96, 0.84, 0.86, 0.82, 0.8, 0.74, 0.94,
                  1, 0.99, 0.93, 0.9, 0.85, 0.8, 0.76, 0.81, 0.85, 0.84, 0.86, 0.92, 0.9, 0.85, 0.8, 0.74];
for (var bed = 0; bed < 32; bed++) for (var grain = 0; grain < 8; grain++)
  SAND_PAL[MAT.STONE][bed * 8 + grain] = rgb32([89, 88, 115], STONE_BEDS[bed] * (0.93 + grain * 0.02));

/* liquids get darker the deeper you look. row 0 is the surface, which catches the light */
var SAND_DEEP = [];
[MAT.ACID, MAT.OIL].forEach(function (v) {
  var t = new Uint32Array(17 * 256);
  for (var d = 0; d < 16; d++) t.set(sandTable(SAND_SHADES[v], d === 0 ? 1.35 : Math.max(0.55, 1.02 - d * 0.03)), d * 256);
  t.set(sandTable(SAND_SHADES[v], 1.7), 16 * 256);   /* row 16: the glint on a wave */
  SAND_DEEP[v] = t;
});
/* Clear water shifts from sky blue through cobalt to indigo. Brine
   stays green even at depth. Row 16 is also the colour of the spray. */
function sandWater(v: number, surface: string, shallow: string, middle: string, deep: string, glint: string) {
  var t = SAND_DEEP[v] = new Uint32Array(17 * 256);
  var ramp = rampTable([[0, hexRGB(surface)], [1, hexRGB(shallow)], [6, hexRGB(middle)], [15, hexRGB(deep)], [16, hexRGB(glint)]], 0, 16, 1);
  for (var d = 0; d <= 16; d++) for (var s = 0; s < 256; s++)
    t[d * 256 + s] = blend32(ramp[d], 0xffffffff, (s & 15) * 0.005);
}
sandWater(MAT.WATER, "#67d6f5", "#349fe1", "#2255b2", "#192958", "#ddffff");
sandWater(MAT.SALTWATER, "#6fe6d6", "#269eac", "#136685", "#12334c", "#d4ffee");
sandWater(MAT.HONEY, "#ffbc24", "#ee8b09", "#bc5107", "#722605", "#fff085");
sandWater(MAT.FIZZ, "#ff8fc1", "#eb4c94", "#bb2d84", "#701864", "#ffe4f9");
sandWater(MAT.QUICKSILVER, "#f4f7fb", "#c6cfd9", "#8e99a7", "#4c5563", "#ffffff");

/* what peasants (and particles) may stand on: anything that is not air, gas, fire or liquid */
var SOLID = new Uint8Array(NMAT), LIQUID = new Uint8Array(NMAT), HOT = new Uint8Array(NMAT), AIRY = new Uint8Array(NMAT);
[MAT.SAND, MAT.WOOD, MAT.STONE, MAT.PLANT, MAT.ICE, MAT.GUNPOWDER, MAT.ASH, MAT.FAUCET, MAT.DRAIN, MAT.EMBER,
 MAT.GLASS, MAT.SALT, MAT.CLONER, MAT.TORCH, MAT.SEED, MAT.FLOWER, MAT.FIREWORK, MAT.NUKE, MAT.METAL, MAT.SNOW, MAT.INERT,
 MAT.PLANK, MAT.DOOR, MAT.LADDER, MAT.STAIRS, MAT.BED, MAT.SAPLING, MAT.SOIL, MAT.CROP, MAT.WHEAT, MAT.LAMP,
 MAT.COAL, MAT.ORE, MAT.GOLD, MAT.BRICK, MAT.GIRDER, MAT.PACKSNOW, MAT.ROCKSALT,
 MAT.CONCRETE, MAT.STAINED, MAT.FIREBRICK, MAT.MOONROCK, MAT.LINEN, MAT.TRESTLE, MAT.TURF, MAT.VALVE, MAT.RUBBLE, MAT.RIMESTONE, MAT.GRATE, MAT.THATCH].forEach(function (v) { SOLID[v] = 1; });
/* rock: what a pick is for (mines.ts). it all stays where it is, whatever is dug out from under it */
var ROCK = new Uint8Array(NMAT);
[MAT.STONE, MAT.COAL, MAT.ORE, MAT.GOLD, MAT.ROCKSALT].forEach(function (v) { ROCK[v] = 1; });
/* wood, and everything a peasant has made out of wood: it all burns the same way, down to embers */
var WOODY = new Uint8Array(NMAT);
[MAT.WOOD, MAT.PLANK, MAT.DOOR, MAT.LADDER, MAT.STAIRS, MAT.TRESTLE, MAT.GRATE].forEach(function (v) { WOODY[v] = 1; });
/* things that burn up like a plant does: in flames, not embers */
var LEAFY = new Uint8Array(NMAT);
[MAT.PLANT, MAT.FLOWER, MAT.LITTER, MAT.SEED, MAT.BED, MAT.SAPLING, MAT.CROP, MAT.WHEAT, MAT.THATCH].forEach(function (v) { LEAFY[v] = 1; });
/* (linen is not: hot enough, it catches, as anything does; on a washing line it smoulders along it like a fuse.
   storeys.ts sFuse) */
/* things that never move and never do anything on their own: the step skips them */
var STILL = new Uint8Array(NMAT);
[MAT.EMPTY, MAT.STONE, MAT.WOOD, MAT.GLASS, MAT.FLOWER, MAT.METAL, MAT.INERT,
 MAT.PLANK, MAT.DOOR, MAT.LADDER, MAT.STAIRS, MAT.BED, MAT.WHEAT, MAT.LAMP,
 MAT.COAL, MAT.ORE, MAT.GOLD, MAT.BRICK, MAT.GIRDER, MAT.PACKSNOW, MAT.ROCKSALT,
 MAT.CONCRETE, MAT.STAINED, MAT.FIREBRICK, MAT.MOONROCK, MAT.LINEN, MAT.TRESTLE, MAT.TURF, MAT.VALVE, MAT.RIMESTONE, MAT.THATCH].forEach(function (v) { STILL[v] = 1; });
for (var v of MEADOW) SOLID[v] = LEAFY[v] = STILL[v] = 1;
SOLID[MAT.KINDLING] = WOODY[MAT.KINDLING] = STILL[MAT.KINDLING] = 1;
SOLID[MAT.PIP] = LEAFY[MAT.PIP] = 1;
/* (curios.ts) soap and mud heap like sand; foam is a froth nobody stands on; the three growing things stay put and run
   on the meadow's beat; moss and glowcaps burn like leaves, a puffball does not (it bursts first) */
SOLID[MAT.SOAP] = SOLID[MAT.MUD] = SOLID[MAT.BLASTGUM] = SOLID[MAT.POPSEED] = 1;
for (var v of [MAT.SPRINGMOSS, MAT.GLOWCAP, MAT.PUFFBALL]) SOLID[v] = STILL[v] = 1;
LEAFY[MAT.SPRINGMOSS] = LEAFY[MAT.GLOWCAP] = 1;
/* (sundries.ts) the powders heap like sand; candy and road stay put; the two burning ones are hot (and light fuses) */
for (var v of [MAT.FLOUR, MAT.DOUGH, MAT.BREAD, MAT.SUGAR, MAT.PEPPER, MAT.SULFUR, MAT.THERMITE, MAT.BURNSULFUR, MAT.BURNTHERMITE,
               MAT.CANDY, MAT.ROAD]) SOLID[v] = 1;
STILL[MAT.CANDY] = STILL[MAT.ROAD] = 1;
for (var v of [...TIDE_POOL, MAT.WETSPONGE]) {
  SOLID[v] = 1;
  if (!SAND_FREE[v]) STILL[v] = 1;
}
LEAFY[MAT.KELP] = LEAFY[MAT.SPONGE] = 1;
/* (wet concrete is a liquid, but not a fluid: nothing sinks into it, it sinks into nothing but water. sand sits on it) */
[MAT.WATER, MAT.OIL, MAT.ACID, MAT.LAVA, MAT.SALTWATER, MAT.MORTAR, MAT.HONEY, MAT.FIZZ, MAT.QUICKSILVER,
 MAT.CARAMEL, MAT.INK, MAT.TAR].forEach(function (v) { LIQUID[v] = 1; });
/* water, as far as fire, plants, peasants and lightning are concerned */
var WET = new Uint8Array(NMAT); WET[MAT.WATER] = WET[MAT.SALTWATER] = 1;
[MAT.FIRE, MAT.LAVA, MAT.EMBER, MAT.TORCH, MAT.BURNSULFUR, MAT.BURNTHERMITE].forEach(function (v) { HOT[v] = 1; });
[MAT.EMPTY, MAT.FIRE, MAT.SMOKE, MAT.STEAM, MAT.GAS, MAT.FUMES, MAT.SPORES, MAT.STINK].forEach(function (v) { AIRY[v] = 1; });
/* things that flow out of the way: liquids and gases. a grain can sink through these, or float up through
   them. two piles of grains never trade places, whatever they weigh: gunpowder poured on sand sits on it */
var FLUID = new Uint8Array(NMAT);
[MAT.WATER, MAT.OIL, MAT.ACID, MAT.LAVA, MAT.SALTWATER, MAT.STEAM, MAT.SMOKE, MAT.GAS, MAT.FIRE, MAT.HONEY, MAT.FIZZ,
 MAT.FOAM, MAT.FUMES, MAT.SPORES, MAT.CARAMEL, MAT.INK, MAT.TAR, MAT.STINK].forEach(function (v) { FLUID[v] = 1; });
/* (foam too: it is froth, so a grain falls through it, and it floats up through anything wetter) */
/* (quicksilver is a liquid but not a fluid, like wet concrete: it sinks through the fluid liquids, and nothing sinks
   into it. sand, rubble and peasants rest on top) */
/* the same rules, worked out once for every pair, so a thing at rest can see it is at rest without asking (indexed
   (v << MAT_SHIFT) | t, v the thing and t its neighbour). CANT: v cannot go into t, whatever has had its turn or is
   held (sandCan). NOFLOAT: t over v does not float up past it (sandFloat), before any die. NOFLOW: a liquid v does not
   flow into t (sandFlows), whatever is round it */
var SAND_CANT = new Uint8Array(MAT_PAIRS), SAND_NOFLOAT = new Uint8Array(MAT_PAIRS), SAND_NOFLOW = new Uint8Array(MAT_PAIRS);
(function () {
  for (var v = 0; v < NMAT; v++) for (var t = 0; t < NMAT; t++) {
    var k = (v << MAT_SHIFT) | t;
    SAND_CANT[k] = t !== MAT.EMPTY && !(SAND_FREE[t] === 1 && SAND_DENS[t] < SAND_DENS[v] && (FLUID[t] || FLUID[v])) ? 1 : 0;
    SAND_NOFLOAT[k] = !(SAND_FREE[t] === 1 && SAND_DENS[t] > SAND_DENS[v] && (FLUID[t] || FLUID[v])) ? 1 : 0;
    SAND_NOFLOW[k] = t !== MAT.EMPTY && SAND_CANT[k] ? 1 : 0;
  }
})();

/* -------------------------------------------------------------------
   2. CELL PLUMBING
   ------------------------------------------------------------------- */
/* neighbour index: 0 up, 1 down, 2 left, 3 right. -1 if off the edge */
function sandNb(g: Game, x: number, y: number, k) {
  if (k === 0) return y > 0 ? (y - 1) * g.gw + x : -1;
  if (k === 1) return y < g.gh - 1 ? (y + 1) * g.gw + x : -1;
  if (k === 2) return x > 0 ? y * g.gw + x - 1 : -1;
  return x < g.gw - 1 ? y * g.gw + x + 1 : -1;
}
/* index of a touching cell holding t, or -1 */
function sandHas(g: Game, x: number, y: number, t: number) {
  for (var k = 0; k < 4; k++) {
    var j = sandNb(g, x, y, k);
    if (j >= 0 && g.m[j] === t) return j;
  }
  return -1;
}
function sandHotNb(g: Game, x: number, y: number) {
  for (var k = 0; k < 4; k++) {
    var j = sandNb(g, x, y, k);
    if (j >= 0 && HOT[g.m[j]]) return j;
  }
  return -1;
}
/* can something of kind src move into cell j. empty space always takes it; a lighter
   thing can be pushed aside, but only if it has not already had its turn this tick,
   and only if one of the two flows: grains part a liquid, they do not part other grains */
function sandCan(g: Game, src: number, j: number) {
  var t = g.m[j];
  return t === MAT.EMPTY ||
         (g.stamp[j] !== g.tick && SAND_FREE[t] === 1 && SAND_DENS[t] < SAND_DENS[src] && (FLUID[t] || FLUID[src]) && !sandBusy(g, j));
}
/* wet concrete poured into its form (the top bit of aux: wonders.ts) is held where it was put, while it sets: nothing
   pushes it out of the way, floats up past it or bubbles through it */
function sandHeld(g: Game, j: number) { return g.m[j] === MAT.MORTAR && (g.aux[j] & 128) !== 0; }
/* A rising drop also gets its own turn, even under a heavier liquid. It doesn't obstruct the hand. */
function sandBusy(g: Game, j: number) {
  var v = g.m[j];
  if (v === MAT.POPSEED) return g.aux[j] !== 0 || sandWet(g, j % g.gw, (j / g.gw) | 0) >= 0;
  return ((v === MAT.FIZZ || v === MAT.HONEY) && g.aux[j] !== 0) || sandHeld(g, j);
}
/* index of a touching cell holding water of either kind, or -1 */
function sandWet(g: Game, x: number, y: number) {
  for (var k = 0; k < 4; k++) {
    var j = sandNb(g, x, y, k);
    if (j >= 0 && WET[g.m[j]]) return j;
  }
  return -1;
}
function sandEmpty(g: Game, j: number) { return g.m[j] === MAT.EMPTY; }
/* swap two cells, everything included. the thing that moved has had its turn, and so
   has anything it shoved out of the way. the empty space it left behind has not: that
   is free for the next grain down the stream, or a pour stutters. */
/* match WASM js_f32: quiet any signaling NaN bit across V8 JIT tiers without altering quiet NaN payloads or -0 */
function jsF32(v: number) { return v !== v ? v + 0 : v; }
function sandSwap(g: Game, i: number, j: number) {
  var m = g.m, t = m[j];
  /* Both cells move, sometimes several times in one fall. Either may be a passing trigger. */
  sandPrimeBeside(g, i, m[i]);
  if (t !== MAT.EMPTY) sandPrimeBeside(g, j, t);
  m[j] = m[i]; m[i] = t;
  t = g.sh[j]; g.sh[j] = g.sh[i]; g.sh[i] = t;
  t = g.vy[j]; g.vy[j] = g.vy[i]; g.vy[i] = t;
  t = g.aux[j]; g.aux[j] = g.aux[i]; g.aux[i] = t;
  t = jsF32(g.T[j]); g.T[j] = jsF32(g.T[i]); g.T[i] = t;
  t = jsF32(g.lat[j]); g.lat[j] = jsF32(g.lat[i]); g.lat[i] = t;
  t = g.hm[j]; g.hm[j] = g.hm[i]; g.hm[i] = t;
  t = g.ha[j]; g.ha[j] = g.ha[i]; g.ha[i] = t;
  t = g.hs[j]; g.hs[j] = g.hs[i]; g.hs[i] = t;
  g.stamp[j] = g.tick;
  if (m[i] !== MAT.EMPTY) g.stamp[i] = g.tick;
}
/* a new thing in a cell, made out of what the world was already doing there (a flame licking into the
   air, a plant growing, a puff of smoke). it has exactly the heat the cell had: see heat.ts */
/* something new where j is: it keeps the heat that was there, but not the heat it took to melt or boil what was there.
   a stalk growing up through a pond, a board put in where some steam was, takes the place of the water or the steam,
   and that heat goes with them (as down a drain, or drunk by a plant): as temperature, in one cell of plant, the
   melting heat of a cell of water is well over a thousand degrees, and it bursts into flame */
function sandSet(g: Game, j: number, v: number) {
  var q = heatQ(g, j) - HEAT_HLAT[g.hm[j]] * heatF(g.hs[j]);
  g.m[j] = v; g.vy[j] = 0; g.aux[j] = 0; g.sh[j] = irnd(256);
  heatSetQ(g, j, q);
}
/* a new thing from outside: painted, poured, dropped from a faucet or a cloner. it comes at its own temperature */
function sandPlace(g: Game, j: number, v: number) {
  g.m[j] = v; g.vy[j] = 0; g.aux[j] = 0; g.sh[j] = irnd(256);
  g.T[j] = jsF32(HEAT_T0[v]); g.lat[j] = 0;
  if (v === MAT.BRIAR) g.sh[j] &= ~BRIAR_GENERATION;
  if (meadowSpecial(v)) g.sh[j] = 2;
  /* (a sod painted, poured or cloned: green, and six generations of spread in it. turfStep) */
  if (v === MAT.TURF) { g.sh[j] &= ~4; g.aux[j] = 6; turfMark(g, j); }
  /* (ink: the stroke's colour, at full strength. sundries.ts) */
  if (v === MAT.INK) g.aux[j] = inkNext(g) | (7 << 3);
  if (v === MAT.PEARL) g.sh[j] &= ~7;   /* new pearls are white */
  if (v === MAT.CORAL) g.sh[j] |= 4;   /* only spent stems have the dark shades */
  if (v === MAT.OYSTER || v === MAT.KELP || v === MAT.BLOWHOLE) g.sh[j] &= ~4;
  heatAccept(g, j);
}

/* falling, with speed. it gains a little every tick it keeps falling and loses it all
   the moment it lands. sinking through a liquid is slow: one cell, then stop. */
function sandFall(g: Game, i: number, x: number, y: number, v: number) {
  var gw = g.gw, m = g.m, sp = g.vy[i], n = 1 + (sp >> 2), cur = i, s, j, moved = 0, t;
  for (s = 0; s < n && y + s + 1 < g.gh; s++) {
    j = cur + gw;
    /* A fast pour meets the surface even halfway through its fall. */
    if (m[j] === MAT.FIZZ && (v === MAT.HONEY || v === MAT.SALT || v === MAT.SALTWATER)) {
      sandPrimeFizz(g, j); g.vy[cur] = 0; return true;
    }
    if (!sandCan(g, v, j)) break;
    t = m[j];
    sandSwap(g, cur, j); cur = j; moved++;
    /* A fast seed can pass a whole drop in one tick. Stop at first contact. */
    if (v === MAT.POPSEED && sandWet(g, x, y + moved) >= 0) {
      sandCharge(g, cur, x, y + moved, v);
      return true;
    }
    if (SAND_DENS[t] >= 1) { g.vy[cur] = 0; return true; }
  }
  if (!moved) { g.vy[i] = 0; return false; }
  g.vy[cur] = Math.min(SAND_VMAX, sp + 1);
  return true;
}

/* -------------------------------------------------------------------
   3. PARTICLES: things in the air that are not on the grid
   ------------------------------------------------------------------- */
var PK_DEBRIS = 0, PK_SPARK = 1, PK_ROCKET = 2, PK_GLINT = 3;   /* a glint: looks like a spark, lights nothing */
var PMAX = 5000;
var FW_COLORS = ["#ff4060", "#40c0ff", "#ffd040", "#60ff80", "#c070ff", "#ffffff", "#ff8a30", "#ff70d0"].map(function (h) { return hex32(h); });
var SPARK_HOT = ["#ffd060", "#ffb020", "#ff7a1a", "#fff0a0"].map(function (h) { return hex32(h); });

function partInit(g: Game) {
  g.np = 0;
  g.ppx = new Float32Array(PMAX); g.ppy = new Float32Array(PMAX);
  g.pvx = new Float32Array(PMAX); g.pvy = new Float32Array(PMAX);
  g.pl = new Int16Array(PMAX); g.pk = new Uint8Array(PMAX); g.pm = new Uint8Array(PMAX);
  g.pc = new Uint32Array(PMAX); g.pt = new Float32Array(PMAX); g.ps = new Uint8Array(PMAX);
  g.ph = new Uint8Array(PMAX);   /* a grain of something the hand threw: it lands in the valley, whatever it comes down on (hand.ts handLand) */
}
function partAdd(g: Game, kind: number, x: number, y: number, vx: number, vy: number, life: number, col: number, mat?: number) {
  if (g.np >= PMAX) return -1;
  if (kind === PK_DEBRIS && mat === MAT.STONE) mat = MAT.RUBBLE;
  var q = g.np++;
  g.ppx[q] = x; g.ppy[q] = y; g.pvx[q] = vx; g.pvy[q] = vy;
  g.pl[q] = life; g.pk[q] = kind; g.pm[q] = mat || 0; g.pc[q] = col; g.ps[q] = irnd(256); g.ph[q] = 0;
  /* a grain carries its heat (a spark or a rocket, none to speak of). a new one is at its own temperature */
  g.pt[q] = kind === PK_DEBRIS ? HEAT_C[mat || 0] * (HEAT_T0[mat || 0] - AMBIENT) + heatH0(mat || 0, 0, g.ps[q]) : 0;
  return q;
}
function partKill(g: Game, q: number) {
  var l = --g.np;
  if (q === l) return;
  g.ppx[q] = g.ppx[l]; g.ppy[q] = g.ppy[l]; g.pvx[q] = g.pvx[l]; g.pvy[q] = g.pvy[l];
  g.pl[q] = g.pl[l]; g.pk[q] = g.pk[l]; g.pm[q] = g.pm[l]; g.pc[q] = g.pc[l]; g.pt[q] = g.pt[l]; g.ps[q] = g.ps[l]; g.ph[q] = g.ph[l];
}
/* a grain that ends up somewhere other than a free cell to land in leaves its heat in the cell it is in, or the
   nearest one that will take heat (inert will not). off the edge of the room, the heat goes with it. false if
   there is nowhere at all to leave it, yet: then the grain hangs on to it */
/* the nearest cell of air to (ix, iy), a few cells at most: its index, or -1 */
function partRoom(g: Game, ix, iy, hand: boolean) {
  for (var r = 1; r <= (hand ? 1 : 3); r++) for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    var nx = ix + dx, ny = iy + dy;
    if (nx < 0 || ny < 0 || nx >= g.gw || ny >= g.gh || !AIRY[g.m[ny * g.gw + nx]]) continue;
    if (hand && dx && dy && !AIRY[g.m[iy * g.gw + nx]] && !AIRY[g.m[ny * g.gw + ix]]) continue;
    return ny * g.gw + nx;
  }
  return -1;
}
function partDrop(g: Game, q: number, x: number, y: number) {
  var ix = Math.floor(x), iy = Math.floor(y), gw = g.gw, r, dx, dy, j;
  if (g.pk[q] !== PK_DEBRIS || !g.pt[q] || ix < 0 || iy < 0 || ix >= gw || iy >= g.gh) return true;
  for (r = 0; r <= 6; r++) for (dy = -r; dy <= r; dy++) for (dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    var nx = ix + dx, ny = iy + dy;
    if (nx < 0 || ny < 0 || nx >= gw || ny >= g.gh) continue;
    j = ny * gw + nx;
    if (g.m[j] === MAT.INERT) continue;
    heatSync(g, j);
    heatSetQ(g, j, heatQ(g, j) + g.pt[q]);
    return true;
  }
  return false;
}
/* a grain the hand threw, that would be lost (no room where it comes down, its time up, or off the edge of the room): put
   down in the valley instead, in its column, on what is under where it got to, as hand.ts puts down what it throws. a
   grain of anything else never is */
function partHand(g: Game, q: number, x: number, y: number) {
  return handLand(g, g.pm[q], 0, g.ps[q], g.pt[q], Math.floor(x), y);
}
/* Loose grains have no aux byte. A bubble can't rise twice and broken
   coral can't start another twelve rows of growth. */
function sandFragment(v: number, aux: number) {
  if (v === MAT.CORAL) return MAT.RUBBLE;
  return v === MAT.FIZZ && aux ? MAT.WATER : plantFragment(v, aux);
}
/* A running fuse needs its aux byte. Loose debris can't carry one. */
function sandFused(v: number, aux: number) {
  return (v === MAT.BLASTGUM || v === MAT.POPSEED) && aux !== 0;
}
/* turn a cell into a flying grain of itself. it takes all its heat with it, and its shade; the air that
   rushes in behind it is room air, with no heat of its own to speak of */
function sandFling(g: Game, j: number, vx: number, vy: number) {
  if (g.m[j] === MAT.INERT) return false;   /* (INERT: stays exactly where it was put) */
  if (sandFused(g.m[j], g.aux[j])) return false;
  var v = sandFragment(g.m[j], g.aux[j]);
  var q = partAdd(g, PK_DEBRIS, (j % g.gw) + 0.5, ((j / g.gw) | 0) + 0.5, vx, vy, 240, SAND_PAL[v][g.sh[j]], v);
  if (q < 0) return false;
  g.pt[q] = heatQ(g, j); g.ps[q] = g.sh[j];
  g.m[j] = MAT.EMPTY; g.aux[j] = 0; g.T[j] = AMBIENT; g.lat[j] = 0;
  heatAccept(g, j);
  return true;
}
/* a burst of sparks. real ones (they light what they land on) unless kind says PK_GLINT: a puff that only looks like it */
function sparks(g: Game, x: number, y: number, n: number, speed: number, cols: number[], life: number, up: number, kind?: number) {
  for (var k = 0; k < n; k++) {
    var a = Math.random() * 6.2832, s = speed * (0.3 + Math.random() * 0.7);
    partAdd(g, kind == null ? PK_SPARK : kind, x, y, Math.cos(a) * s, Math.sin(a) * s - (up || 0), life + irnd(life), pick(cols));
  }
}
/* a spark landing on something. some things take it personally */
function sandIgnite(g: Game, j: number) {
  var t = g.m[j], r = Math.random();
  if (t === MAT.GAS) { g.m[j] = MAT.FIRE; g.sh[j] = SAND_CLEAN; g.fx.whoosh++; }
  else if (t === MAT.GUNPOWDER) sandBoom(g, j);
  else if (t === MAT.FIREWORK) sandLaunch(g, j);
  else if (t === MAT.NUKE) sandNuke(g, j);
  else if (t === MAT.OIL && r < 0.5) g.m[j] = MAT.FIRE;
  else if (LEAFY[t] && r < 0.15) g.m[j] = MAT.FIRE;
  else if (WOODY[t] && r < 0.06) g.m[j] = MAT.EMBER;
}

function partStep(g: Game) {
  var gw = g.gw, gh = g.gh, m = g.m, q = 0, k, x, y, vx, vy, n, s, ix, iy, j, hit;
  while (q < g.np) {
    k = g.pk[q]; x = g.ppx[q]; y = g.ppy[q]; vx = g.pvx[q]; vy = g.pvy[q];
    if (--g.pl[q] <= 0) {
      if (k === PK_ROCKET) fwBurst(g, x, y);
      if ((g.ph[q] && partHand(g, q, x, y)) || partDrop(g, q, x, y)) { partKill(g, q); continue; }
      g.pl[q] = 1; q++; continue;   /* sealed in inert, for now: it keeps its heat until there is somewhere to put it */
    }
    if (k === PK_DEBRIS) { vy += 0.11; vx *= 0.995; }
    else if (k === PK_SPARK || k === PK_GLINT) { vy += 0.03; vx *= 0.96; vy *= 0.96; }
    else {
      /* a rocket: accelerates up, wobbles, leaves a trail */
      vy = Math.max(-2.6, vy - 0.07); vx += (Math.random() - 0.5) * 0.12;
      /* (once it is going properly, a dozen cells up, its trail is spent long before it comes down: it lights nothing) */
      partAdd(g, vy < -1.6 ? PK_GLINT : PK_SPARK, x, y + 1, (Math.random() - 0.5) * 0.3, 0.4 + Math.random() * 0.3, 6 + irnd(12), pick(SPARK_HOT));
      if (y < 4) { fwBurst(g, x, y); partKill(g, q); continue; }
    }
    if (vy > 4) vy = 4;
    n = Math.ceil(Math.max(Math.abs(vx), Math.abs(vy)) * 1.5) || 1;
    hit = -1;
    for (s = 0; s < n; s++) {
      var nx = x + vx / n, ny = y + vy / n;
      ix = Math.floor(nx); iy = Math.floor(ny);
      if (ix < 0 || ix >= gw) { hit = -2; break; }
      if (iy >= gh) {
        /* Seed settles on the bare valley floor just as a seed on the grid does. */
        hit = PLANT_SCATTER && g.pm[q] === MAT.SEED && !g.ph[q] ? (gh - 1) * gw + ix : -2;
        break;
      }
      if (iy >= 0) {
        j = iy * gw + ix;
        if (!AIRY[m[j]] || (k === PK_DEBRIS && m[j] === MAT.FIRE && g.pm[q] === MAT.FIRE)) { hit = j; break; }
      }
      x = nx; y = ny;
    }
    if (hit === -2) { if (g.ph[q]) partHand(g, q, nx, ny); partKill(g, q); continue; }   /* off the edge: gone, heat and all (but the hand's, put down in the valley) */
    if (hit >= 0) {
      if (k === PK_DEBRIS) {
        /* land in the last free cell it passed through */
        ix = Math.floor(x); iy = Math.floor(y);
        j = iy >= 0 && iy < gh ? iy * gw + ix : -1;
        /* A hand-thrown grain crowded out by another needs an open step into a neighbouring cell.
           Beyond that, partHand lands it on the heap in its own column. */
        if (j >= 0 && !AIRY[m[j]]) j = partRoom(g, ix, iy, !!g.ph[q]);
        /* a piece of a burst pot (the only debris with a life this long: pressure.ts prBurst) does not stick where it hits.
           with air under it, it drops and falls on: thrown at a ceiling, it comes back down, and thrown at a cliff, it slides
           down it. (a grain is not a piece: it lands as grains do) */
        var piece = j >= 0 && g.pl[q] > 240 && !SAND_FREE[g.pm[q]];
        if (piece && j + gw < m.length && AIRY[m[j + gw]]) {
          g.ppx[q] = (j % gw) + 0.5; g.ppy[q] = ((j / gw) | 0) + 0.5; g.pvx[q] = 0; g.pvy[q] = 0.3; q++; continue;
        }
        if (j >= 0 && AIRY[m[j]]) {
          /* it lands: the cell becomes it, with its heat and the heat of whatever air it pushed out */
          var qa = heatQ(g, j);
          m[j] = g.pm[q]; g.aux[j] = 0; g.sh[j] = g.ps[q]; g.vy[j] = clamp((vy * 3) | 0, 0, SAND_VMAX);
          heatSetQ(g, j, qa + g.pt[q]);
          /* (and a piece that comes down on water goes to the bottom of it, the water rising past it. timber floats) */
          if (piece && !WOODY[m[j]]) for (s = 0; s < 12 && j + gw < m.length && LIQUID[m[j + gw]]; s++) { sandSwap(g, j, j + gw); j += gw; }
        } else if (!(g.ph[q] && partHand(g, q, x, y)) && !partDrop(g, q, x, y)) { g.pvx[q] = g.pvy[q] = 0; q++; continue; }
      } else if (k === PK_SPARK) {
        sandIgnite(g, hit);
      } else if (k === PK_GLINT) {
        /* nothing: it was only ever for show */
      } else {
        fwBurst(g, x, y);
      }
      partKill(g, q); continue;
    }
    g.ppx[q] = x; g.ppy[q] = y; g.pvx[q] = vx; g.pvy[q] = vy;
    q++;
  }
}

/* -------------------------------------------------------------------
   4. BANGS
   ------------------------------------------------------------------- */
/* an explosion of radius R and push P. small ones are gunpowder grains, big ones are
   nukes. inside: things burn, boil, shatter or vanish. the outer shell is thrown. */
function sandBoom(g: Game, i: number, R?: number, P?: number) {
  R = R || 6; P = P || 1.5;
  var m = g.m, gw = g.gw, x0 = i % gw, y0 = (i / gw) | 0, big = R >= 12, R2 = R * R;
  var dx, dy, d2, x, y, j, t, r, inner, d, room = g.np < PMAX - 400;
  var gum = m[i] === MAT.BLASTGUM;
  g.score += 5; g.fx.boom++;
  m[i] = MAT.FIRE;
  for (dy = -R; dy <= R; dy++) for (dx = -R; dx <= R; dx++) {
    d2 = dx * dx + dy * dy;
    if (d2 > R2 + R) continue;
    x = x0 + dx; y = y0 + dy;
    if (x < 0 || y < 0 || x >= gw || y >= g.gh) continue;
    j = y * gw + x; t = m[j]; r = Math.random(); inner = d2 < R2 * 0.3;
    if (t === MAT.INERT) continue;   /* not even a nuke */
    /* a bang is hot. a big one is hot enough to leave the ground around it glowing */
    heatAdd(g, j, (big ? 1500 : 260) * (1 - d2 / (R2 + R)));
    if (t === MAT.EMPTY) {
      if (r < (big ? (inner ? 0.02 : 0.12) : 0.3)) { sandSet(g, j, MAT.FIRE); if (big) g.sh[j] = SAND_CLEAN; }
      continue;
    }
    /* A dab goes as one. Its rim passes on a shorter fuse, never a recursive blast. */
    if (t === MAT.BLASTGUM) {
      if (gum && inner) heatVanish(g, j);
      else if (!g.aux[j] || g.aux[j] > GUM_CHAIN) g.aux[j] = GUM_CHAIN;
      continue;
    }
    if (gum && t === MAT.STONE && d2 <= 9) { heatVanish(g, j); continue; }
    if (t === MAT.POPSEED && g.aux[j]) continue;   /* keep a wet seed's countdown */
    if (t === MAT.COAL && !big) { if (r < 0.3) m[j] = MAT.EMBER; continue; }   /* a seam of coal catches; it does not shatter */
    if (t === MAT.STONE || t === MAT.BLOWHOLE || t === MAT.FAUCET || t === MAT.DRAIN || t === MAT.CLONER || t === MAT.TORCH || t === MAT.RIMESTONE || t === MAT.LAVA ||
        t === MAT.METAL || ROCK[t] || t === MAT.BRICK || t === MAT.GIRDER || t === MAT.VALVE || t === MAT.CONCRETE || t === MAT.FIREBRICK || t === MAT.MOONROCK) {
      /* only a big one digs a crater, and the middle of it is molten. (concrete stands it: a third as much of it goes) */
      if (big && (inner || r < 0.35 * (1 - d2 / R2)) && !(t === MAT.CONCRETE && Math.random() >= 1 / 3)) {
        if (inner && r < 0.12 && (t === MAT.STONE || t === MAT.METAL)) { m[j] = MAT.LAVA; g.aux[j] = t === MAT.METAL ? t : 0; g.lat[j] = 0; g.T[j] = Math.max(g.T[j], 1500); }
        else if (!inner && t === MAT.STONE) m[j] = MAT.RUBBLE;
        else m[j] = MAT.EMPTY;
      }
      continue;
    }
    if (t === MAT.FIREWORK) { sandLaunch(g, j); continue; }
    if (t === MAT.NUKE) { if (g.aux[j] < 240) g.aux[j] = 240; continue; }   /* a short fuse */
    if (t === MAT.GUNPOWDER) { m[j] = MAT.FIRE; continue; }
    /* (sundries.ts) a bang lights sulfur and thermite, burning their whole lives; ink boils off as water does; stink is left be */
    if (t === MAT.SULFUR) { m[j] = MAT.BURNSULFUR; g.aux[j] = SUN_SULFUR_BURN; continue; }
    if (t === MAT.THERMITE) { m[j] = MAT.BURNTHERMITE; g.aux[j] = SUN_THERMITE_BURN; continue; }
    if (t === MAT.INK || t === MAT.WETSPONGE) { heatForce(g, j, MAT.STEAM); continue; }
    if (t === MAT.STINK) continue;
    if (big && inner) {
      if (t !== MAT.RUBBLE) m[j] = r < 0.2 ? MAT.FIRE : MAT.EMPTY;
      continue;
    }
    /* the outer shell of anything loose gets thrown */
    if (SAND_FREE[t] && t !== MAT.STEAM && t !== MAT.SMOKE && t !== MAT.GAS && t !== MAT.FUMES && t !== MAT.SPORES && !inner && room && r < 0.6) {
      d = Math.sqrt(d2) || 1;
      var sp = P * (0.5 + Math.random() * 0.8) * (1.2 - d / R * 0.5);
      if (WET[t] && r < 0.2) heatForce(g, j, t === MAT.WATER ? MAT.STEAM : MAT.SALT);
      else sandFling(g, j, dx / d * sp + (Math.random() - 0.5) * 0.4, dy / d * sp - P * 0.6);
      continue;
    }
    if (t === MAT.RUBBLE) continue;
    if (t === MAT.GLASS || t === MAT.STAINED || t === MAT.SEAGLASS) { if (r < 0.5) m[j] = MAT.SAND; }
    else if (t === MAT.WATER || t === MAT.FIZZ || t === MAT.FOAM) heatForce(g, j, MAT.STEAM);
    else if (t === MAT.MUD) heatForce(g, j, MAT.SAND);   /* (its water blown off as steam would be: sand) */
    else if (t === MAT.SALTWATER) heatForce(g, j, MAT.SALT);
    else if (t === MAT.ICE || t === MAT.SNOW || t === MAT.PACKSNOW) heatForce(g, j, MAT.WATER);
    else if (t === MAT.SMOKE || t === MAT.STEAM || t === MAT.GAS || t === MAT.FUMES || t === MAT.SPORES) { m[j] = t === MAT.GAS || t === MAT.SPORES ? MAT.FIRE : t; }
    else if (t === MAT.SAND || t === MAT.SOIL || t === MAT.ASH || t === MAT.SALT || t === MAT.SNOW) { if (r < 0.5) m[j] = MAT.EMPTY; }
    else if (r < 0.85) m[j] = MAT.FIRE;
  }
  /* sparks, a few burning bits thrown about, and the news */
  if (room) {
    sparks(g, x0 + 0.5, y0 + 0.5, big ? 160 : 6, P * 1.4, SPARK_HOT, big ? 30 : 12, P * 0.3);
    for (var k = 0; k < (big ? 60 : 1); k++) {
      var a = -Math.random() * 3.1416, s = P * (0.6 + Math.random() * 0.9);
      partAdd(g, PK_DEBRIS, x0 + 0.5, y0 - 1, Math.cos(a) * s, Math.sin(a) * s, 80, SPARK_HOT[0], MAT.FIRE);
    }
  }
  /* the bang's heat is the bang's: whatever it left in its blast is what is there now */
  for (dy = -R; dy <= R; dy++) for (dx = -R; dx <= R; dx++) {
    x = x0 + dx; y = y0 + dy;
    if (x >= 0 && y >= 0 && x < gw && y < g.gh && dx * dx + dy * dy <= R2 + R) heatAccept(g, y * gw + x);
  }
  g.shake = Math.min(big ? 18 : 6, g.shake + (big ? 18 : 0.7));
  g.flash = Math.max(g.flash, big ? 1 : 0.08);
  /* (a ring is drawn, not simulated. in a village with great works it is rolled on the side dice, every time, so that the
     room among the rings (which fade by the frame, not the tick) cannot change what the village rolls. a plain village
     rolls the village's dice as it always did: only when there is room among the rings, as master does) */
  var ring = big;
  if (!ring) ring = g.wAny ? RNG_SIDE.random() < 0.15 : (g.rings.length < 8 && Math.random() < 0.15);
  if (ring && g.rings.length < 8) g.rings.push({ x: x0, y: y0, r: 0, R: R * (big ? 3 : 2.2), t: 0 });
  peasantsBlast(g, x0, y0, R, P);
  ducksBlast(g, x0, y0, R, P);
  /* (a note of it, for anybody who wants to know what just happened round here: leftovers.ts) */
  if (!g.booms) g.booms = [];
  g.booms.push({ x: x0, y: y0, R: R, t: g.tick });
  if (g.booms.length > 8) g.booms.shift();
}

function sandNuke(g: Game, i: number) {
  var gw = g.gw, x0 = i % gw, y0 = (i / gw) | 0, x, y, j;
  g.m[i] = MAT.EMPTY;
  sandBoom(g, i, 34, 4.2);
  g.fx.bigboom++;
  /* the mushroom: a stalk and a cap of slow, long-lived smoke that starts out glowing */
  var cy = y0 - 42;
  for (y = cy - 12; y <= y0; y++) for (x = x0 - 26; x <= x0 + 26; x++) {
    if (x < 0 || y < 0 || x >= gw || y >= g.gh) continue;
    var ex = (x - x0) / 24, ey = (y - cy) / 11, wob = Math.sin(x * 0.7) * 0.12 + Math.random() * 0.25;
    var cap = ex * ex + ey * ey < 1 + wob - (y > cy + 4 ? 0.6 : 0);
    var stalk = y > cy && Math.abs(x - x0) < 4 + (y - cy) * 0.12 + Math.random() * 2;
    if (!cap && !stalk) continue;
    if (Math.random() < 0.12) continue;
    j = y * gw + x;
    if (g.m[j] !== MAT.EMPTY && g.m[j] !== MAT.FIRE && g.m[j] !== MAT.SMOKE) continue;
    sandSet(g, j, MAT.SMOKE); g.aux[j] = 140 + irnd(110);
  }
  peasantsReact(g, "nuke", x0, y0);
  achieve(g, "nuke");
  wTale(g, "nuke", null, "", x0, y0);   /* (wonders.ts) */
}

/* fireworks: a cell becomes a rocket, a rocket becomes a flower made of sparks */
function sandLaunch(g: Game, j: number) {
  var x = j % g.gw, y = (j / g.gw) | 0;
  g.m[j] = MAT.EMPTY;
  partAdd(g, PK_ROCKET, x + 0.5, y, (Math.random() - 0.5) * 0.5, -1, 35 + irnd(35), SPARK_HOT[3], 0);
  g.fx.whistle++;
}
function fwBurst(g: Game, x: number, y: number) {
  var c1 = pick(FW_COLORS), c2 = pick(FW_COLORS), style = irnd(3), n = 70 + irnd(50), k, a, s;
  if (g.goldBurst > g.tick) { c1 = SAND_PAL[MAT.GOLD][0]; c2 = hex32("#fff6c0"); n += 40; }   /* (gold, for a finale: ideas.ts) */
  for (k = 0; k < n; k++) {
    a = Math.random() * 6.2832;
    s = style === 0 ? 0.4 + Math.random() * 1.3 : (style === 1 ? 1.3 + Math.random() * 0.15 : (k & 1 ? 1.4 : 0.7));
    /* the stars of a firework are long burnt out by the time they come down: pretty, but they light nothing */
    partAdd(g, PK_GLINT, x, y, Math.cos(a) * s, Math.sin(a) * s - 0.2, 40 + irnd(40), (k & 1) ? c1 : c2);
  }
  g.fx.burst++;
  g.flash = Math.max(g.flash, 0.12);
  g.fwGlow = { x: x, y: y, t: 1, c: c1 };
  peasantsReact(g, "firework", x, y);
  ducksScare(g, x, y, 50);
}

/* lightning: walks down out of the sky at x until it hits something */
function sandLightning(g: Game, cx: number) {
  var gw = g.gw, gh = g.gh, m = g.m, x = clamp(Math.round(cx) + irnd(11) - 5, 0, gw - 1), y = -6, pts = [[x, y]], hit = null, s;
  while (!hit) {
    var step = 2 + irnd(5);
    for (s = 0; s < step; s++) {
      y++;
      if (y >= gh - 1) { hit = { x: x, y: gh - 1 }; break; }
      if (y >= 0 && !AIRY[m[y * gw + x]]) { hit = { x: x, y: y }; break; }
      var p = y >= 0 ? peasantAt(g, x, y) : null;
      if (p) { hit = { x: x, y: y, p: p }; break; }
    }
    pts.push([x, y]);
    x = clamp(x + irnd(5) - 2 + (x < cx - 3 ? 1 : (x > cx + 3 ? -1 : 0)), 0, gw - 1);
  }
  /* a lightning rod, near enough what it was going to hit, and what it was going to hit one of theirs: it goes down the
     rod instead (wonders.ts). the bolt bends to it, and nothing else happens */
  if (!hit.p && wRod(g, hit, pts)) return;
  wStruck(g, hit.x, hit.y);   /* (what a great work does about being struck, it does now: wonders.ts) */
  /* a couple of forks, for looks */
  var forks = [];
  for (s = 0; s < 3; s++) {
    var f0 = pts[1 + irnd(Math.max(1, pts.length - 2))], fx = f0[0], fy = f0[1], fp = [[fx, fy]];
    for (var q = 0; q < 3 + irnd(4); q++) { fx += irnd(7) - 3; fy += 2 + irnd(4); fp.push([fx, fy]); }
    forks.push(fp);
  }
  g.bolts.push({ pts: pts, forks: forks, t: 1 });
  g.flash = Math.max(g.flash, 0.55);
  g.shake = Math.min(10, g.shake + 4);
  g.fx.thunder++;

  /* what it did when it got there: a few thousand degrees, for an instant, right where it hit */
  var R = 4, dx, dy, j, t, wet = -1, d2;
  for (dy = -R; dy <= R; dy++) for (dx = -R; dx <= R; dx++) {
    d2 = dx * dx + dy * dy;
    if (d2 > R * R) continue;
    var xx = hit.x + dx, yy = hit.y + dy;
    if (xx < 0 || yy < 0 || xx >= gw || yy >= gh) continue;
    j = yy * gw + xx; t = m[j];
    if (t === MAT.INERT) continue;
    heatAdd(g, j, (t === MAT.METAL ? 1200 : 2600) * (1 - d2 / (R * R + 1)));
    if ((t === MAT.SAND || t === MAT.SOIL) && Math.random() < 0.8) heatForce(g, j, MAT.GLASS);
    else if (WET[t] || t === MAT.ACID || t === MAT.METAL || t === MAT.QUICKSILVER) {
      /* some of the water flashes to steam. the current runs on through whatever is still water */
      if (t !== MAT.METAL && t !== MAT.QUICKSILVER && Math.random() < 0.15) heatForce(g, j, t === MAT.SALTWATER ? MAT.SALT : MAT.STEAM);
      else if (wet < 0) wet = j;
    }
    else if (t === MAT.ICE || t === MAT.SNOW || t === MAT.PACKSNOW) heatForce(g, j, MAT.WATER);
    else if (t === MAT.EMPTY && Math.random() < 0.1) sandSet(g, j, MAT.FIRE);
    else if (WOODY[t] && Math.random() < 0.5) m[j] = MAT.EMBER;
    else if (t !== MAT.EMPTY) sandIgnite(g, j);
    heatAccept(g, j);
  }
  sparks(g, hit.x + 0.5, hit.y, 30, 1.6, [hex32("#ffffff"), hex32("#c8e0ff"), hex32("#80b0ff")], 10, 0.8);
  /* water conducts: every peasant in the same pond gets it too. so does metal */
  if (wet >= 0) sandConduct(g, wet);
  peasantsZapNear(g, hit.x, hit.y, 7);
  ducksZapNear(g, hit.x, hit.y, 5);
}
var CONDUCTS = new Uint8Array(NMAT);
[MAT.WATER, MAT.SALTWATER, MAT.ACID, MAT.METAL, MAT.GIRDER, MAT.VALVE, MAT.GOLD, MAT.QUICKSILVER].forEach(function (v) { CONDUCTS[v] = 1; });
/* flood out through connected water (and metal), mark it, light it up for a moment */
function sandConduct(g: Game, start: number) {
  var gw = g.gw, gh = g.gh, m = g.m, mark = g.zmark, list = g.zlist, n = 0, head = 0, j, x, y, k, nb, t;
  list[n++] = start; mark[start] = 1;
  while (head < n && n < list.length - 4) {
    j = list[head++]; x = j % gw; y = (j / gw) | 0;
    for (k = 0; k < 4; k++) {
      nb = sandNb(g, x, y, k);
      if (nb < 0 || mark[nb]) continue;
      t = m[nb];
      if (CONDUCTS[t]) { mark[nb] = 1; list[n++] = nb; }
    }
  }
  peasantsZapMarked(g);
  ducksZapMarked(g);
  g.zn = n; g.zt = 1;
  for (k = 0; k < n; k++) mark[list[k]] = 0;
}

/* -------------------------------------------------------------------
   5. THE RULES, one function per family of thing
   ------------------------------------------------------------------- */
function sandFire(g: Game, i: number, x: number, y: number) {
  var m = g.m, j, k, n, r, fed = false;
  /* eats whatever is next to it first, so a spark never dies before it touches the powder.
     a fire with something to eat beside it does not burn out while it is eating */
  for (k = 0; k < 4; k++) {
    j = sandNb(g, x, y, k);
    if (j < 0) continue;
    n = m[j]; r = Math.random();
    if (n === MAT.OIL || WOODY[n] || LEAFY[n]) fed = true;
    if (n === MAT.OIL && r < 0.3) m[j] = MAT.FIRE;
    else if (n === MAT.GAS) { m[j] = MAT.FIRE; g.sh[j] = SAND_CLEAN; g.fx.whoosh++; }
    else if (WOODY[n] && r < 0.03) m[j] = MAT.EMBER;
    else if (LEAFY[n] && r < 0.08) m[j] = MAT.FIRE;
    else if (n === MAT.GUNPOWDER) { sandBoom(g, j); return; }
    else if (n === MAT.FIREWORK) sandLaunch(g, j);
    else if (n === MAT.NUKE) { sandNuke(g, j); return; }
    else if (WET[n] && r < 0.1) { heatBecome(g, i, MAT.SMOKE); g.fx.hiss++; return; }   /* put out: just hot smoke now */
    else if ((n === MAT.FOAM || n === MAT.MUD) && r < 0.3) { heatBecome(g, i, MAT.SMOKE); g.fx.hiss++; return; }   /* smothered (curios.ts) */
  }
  /* a clean flame (off a torch, or out of a gas cloud) burns longer, climbs faster,
     and leaves no ash. fire's shade is free, since fire flickers: it holds the flag */
  var clean = g.sh[i] >= SAND_CLEAN;
  if (Math.random() < (fed ? 0.04 : (clean ? 0.11 : 0.15))) {
    r = Math.random();
    m[i] = (r < 0.3 && !clean && g.sh[i] < 128) ? MAT.ASH : (r < 0.45 ? MAT.SMOKE : MAT.EMPTY);
    /* the flame's heat stays where it was, as hot air (or smoke), and rises */
    g.aux[i] = 0;
    return;
  }
  /* licks upward into empty air, wavering as it goes */
  r = Math.random();
  if (r < (clean ? 0.6 : 0.35) && y > 0) {
    var nx = x + (r < 0.06 ? -1 : (r < 0.12 ? 1 : 0));
    if (nx < 0 || nx >= g.gw) return;
    j = (y - 1) * g.gw + nx;
    if (sandEmpty(g, j)) sandSwap(g, i, j);
  }
}

/* steam rises. it turns back into water when it has cooled off enough: that is in heat.ts */
/* a bubble: a gas with a liquid over it swaps up through it (or up past it on a slant), every tick, by itself. left to
   the liquid to fall into it, it never gets the chance: the liquid beside it flows into it sideways first, every tick,
   and a bubble shuttled from side to side is a bubble that never gets to the top */
function sandBubble(g: Game, i: number, x: number, y: number) {
  var m = g.m, gw = g.gw, j = i - gw, dd, k, nx;
  if (y === 0) return false;
  if (LIQUID[m[j]] && g.stamp[j] !== g.tick && !sandBusy(g, j)) { sandSwap(g, i, j); return true; }
  dd = Math.random() < 0.5 ? -1 : 1;
  for (k = 0; k < 2; k++, dd = -dd) {
    nx = x + dd;
    if (nx < 0 || nx >= gw) continue;
    j = i - gw + dd;
    if (LIQUID[m[j]] && LIQUID[m[i - gw]] && g.stamp[j] !== g.tick && !sandBusy(g, j) && !sandBusy(g, i - gw)) { sandSwap(g, i, j); return true; }
  }
  return false;
}

function sandSteam(g: Game, i: number, x: number, y: number) {
  var j, t, nx, dd;
  if (y === 0) return;
  if (sandBubble(g, i, x, y)) return;
  j = sandNb(g, x, y, 0);
  if (j >= 0 && sandEmpty(g, j)) { sandSwap(g, i, j); return; }
  if (sandGasUp(g, i, y)) return;
  dd = Math.random() < 0.5 ? -1 : 1;
  for (t = 0; t < 2; t++, dd = -dd) {
    nx = x + dd;
    if (nx < 0 || nx >= g.gw) continue;
    j = (y - 1) * g.gw + nx;
    if (sandEmpty(g, j)) { sandSwap(g, i, j); return; }
  }
  for (t = 0; t < 2; t++, dd = -dd) {
    nx = x + dd;
    if (nx < 0 || nx >= g.gw) continue;
    j = y * g.gw + nx;
    if (sandEmpty(g, j)) { sandSwap(g, i, j); return; }
  }
  sandGasAside(g, i, x, y, dd);
}

/* gases sort themselves out as liquids do: the lightest on top. steam goes up through firedamp and smoke, firedamp up
   through smoke. (only steam, smoke and firedamp: a flame is not pushed about) */
function sandGassy(t: number) { return t === MAT.STEAM || t === MAT.SMOKE || t === MAT.GAS; }
/* a gas under a heavier one floats up past it, half the time, as a liquid does */
function sandGasUp(g: Game, i: number, y: number) {
  var j = i - g.gw, t;
  if (y === 0) return false;
  t = g.m[j];
  if (sandGassy(t) && SAND_DENS[t] > SAND_DENS[g.m[i]] && g.stamp[j] !== g.tick && Math.random() < 0.5) { sandSwap(g, i, j); return true; }
  return false;
}
/* and one that cannot go up shoves a heavier one beside it out of the way, so that a column of steam pushed up into a
   pocket of firedamp spreads out under the roof instead of hanging there. not one that something lighter is already
   coming up through: that is on its way down past it */
function sandGasAside(g: Game, i: number, x: number, y: number, dd: number) {
  var m = g.m, gw = g.gw, v = m[i], k, nx, j, t;
  for (k = 0; k < 2; k++, dd = -dd) {
    nx = x + dd;
    if (nx < 0 || nx >= gw) continue;
    j = i + dd; t = m[j];
    if (sandGassy(t) && SAND_DENS[t] > SAND_DENS[v] && g.stamp[j] !== g.tick &&
        !(y + 1 < g.gh && sandGassy(m[j + gw]) && SAND_DENS[m[j + gw]] < SAND_DENS[t])) { sandSwap(g, i, j); return true; }
  }
  return false;
}

/* smoke: rises like steam, wobbles, and just goes away. it never rains. smoke with a
   number in aux (a mushroom cloud) hangs about for that many ticks first, and rises slowly */
function sandSmoke(g: Game, i: number, x: number, y: number) {
  var j, dd, nx, t, a = g.aux[i];
  if (a) {
    /* mushroom smoke holds its shape and drifts up as one */
    g.aux[i] = a - 1;
    if (y > 0 && Math.random() < 0.12) { j = i - g.gw; if (sandEmpty(g, j)) sandSwap(g, i, j); }
    return;
  }
  if (Math.random() < 0.03 || (y === 0 && Math.random() < 0.3)) { g.m[i] = MAT.EMPTY; return; }
  if (sandBubble(g, i, x, y)) return;
  if (y === 0 || Math.random() < 0.3) return;
  if (sandGasUp(g, i, y)) return;
  dd = Math.random() < 0.5 ? -1 : 1;
  j = sandNb(g, x, y, 0);
  if (j >= 0 && Math.random() < 0.6 && sandEmpty(g, j)) { sandSwap(g, i, j); return; }
  for (t = 0; t < 2; t++, dd = -dd) {
    nx = x + dd;
    if (nx < 0 || nx >= g.gw) continue;
    j = (Math.random() < 0.6 ? y - 1 : y) * g.gw + nx;
    if (sandEmpty(g, j)) { sandSwap(g, i, j); return; }
  }
  sandGasAside(g, i, x, y, dd);
}

/* gas: a lazy random walk with a slight lean upward, so it pools under ceilings.
   it does not fade. it waits. anything warm next to it and it all goes at once. */
function sandGas(g: Game, i: number, x: number, y: number) {
  var m = g.m, j, r, nx = x, ny = y;
  /* (and giggle spores, which flash the same way; and quicksilver fumes, which never catch: curios.ts) */
  if (m[i] !== MAT.FUMES && sandHotNb(g, x, y) >= 0) { m[i] = MAT.FIRE; g.sh[i] = SAND_CLEAN; g.fx.whoosh++; return; }
  if (sandBubble(g, i, x, y)) return;
  if (Math.random() < 0.4) return;
  if (sandGasUp(g, i, y)) return;
  r = Math.random();
  if (r < 0.35) ny--; else if (r < 0.45) ny++; else nx += r < 0.725 ? -1 : 1;
  if (nx < 0 || ny < 0 || nx >= g.gw || ny >= g.gh) return;
  j = ny * g.gw + nx;
  if (m[j] === MAT.EMPTY) sandSwap(g, i, j);
}

/* where a liquid may go: empty air, a lighter gas it can push past, or a lighter liquid. water under oil spreads out
   along the bottom as it would along the ground, and the oil it pushes aside floats up through it, so a pond poured
   into a tank of oil lies flat under it instead of standing in it in spikes. not a lighter liquid with something
   heavier over it, though: that one is on its way up, and shoved sideways it would never get there. nor a bubble: a
   gas in the liquid (liquid over it, or liquid both sides of it, as steam coming off the top of a pond has) is on its
   way up too */
function sandFlows(g: Game, v: number, j: number) {
  var t = g.m[j], m = g.m, gw = g.gw, x = j % gw;
  if (t === MAT.EMPTY) return true;
  if (!sandCan(g, v, j)) return false;
  if (LIQUID[t]) return !(j >= gw && SAND_FREE[m[j - gw]] === 1 && SAND_DENS[m[j - gw]] > SAND_DENS[t]);
  return !((j >= gw && LIQUID[m[j - gw]]) || (x > 0 && x < gw - 1 && LIQUID[m[j - 1]] && LIQUID[m[j + 1]]));
}

/* a liquid slides along the surface it is lying on, up to a few cells at a time.
   one cell a tick looks like treacle; this is what makes a puddle level out.
   it stops at the first hole it comes to and drops into it next tick, instead of
   skating over the hole, or off the end of a ledge into thin air. */
function sandSpread(g: Game, i: number, x: number, y: number, range: number) {
  var gw = g.gw, v = g.m[i], dd = Math.random() < 0.5 ? -1 : 1, t, s, nx, j, best, reach = 1 + irnd(range);
  for (t = 0; t < 2; t++, dd = -dd) {
    best = -1;
    for (s = 1; s <= reach; s++) {
      nx = x + dd * s;
      if (nx < 0 || nx >= gw) break;
      j = y * gw + nx;
      if (!sandFlows(g, v, j)) break;
      best = j;
      /* (a lighter liquid is pushed aside one cell at a time: it is thick going, as wading is) */
      if (LIQUID[g.m[j]]) break;
      if (y + 1 < g.gh && sandFlows(g, v, j + gw)) break;
    }
    if (best >= 0) { sandSwap(g, i, best); return true; }
  }
  return false;
}

/* down and to one side, for when straight down is blocked. without it a liquid
   cannot find its way through a crack that runs diagonally. */
function sandSlide(g: Game, i: number, x: number, y: number) {
  var v = g.m[i], dd = Math.random() < 0.5 ? -1 : 1, t, nx, j;
  if (y + 1 >= g.gh) return false;
  for (t = 0; t < 2; t++, dd = -dd) {
    nx = x + dd;
    if (nx < 0 || nx >= g.gw) continue;
    j = (y + 1) * g.gw + nx;
    if (sandFlows(g, v, j)) { sandSwap(g, i, j); return true; }
  }
  return false;
}

/* pressure. a cell-by-cell liquid only ever looks at its neighbours, so the two arms
   of a U-bend never level out: the high side just sits there. so a few times a tick,
   a resting cell on the surface of a pool feels its way down through the pool for a
   free cell lower than itself, anywhere along the pool's edge, and goes there. the
   high side drains, the low side fills, and they stop when they are level.
   it only feels through liquid that is sitting still (a falling stream carries no
   pressure), and only lands somewhere with something under it, so it does not
   conjure spray out of thin air. the surface cells to try are picked at random,
   during the step, from all of them. */
var PRESS_TRIES = 12, PRESS_SCAN = 1500;
function sandPressureCandidate(g: Game, i: number) {
  var n = ++g.pressN;
  if (n <= PRESS_TRIES) {
    if (g.pressList.length < n) { var nl = new Int32Array(Math.min(Math.max(n, PRESS_TRIES), g.m.length)); nl.set(g.pressList); g.pressList = nl; }
    g.pressList[n - 1] = i;
  } else {
    n = irnd(n);
    if (n < PRESS_TRIES) {
      if (g.pressList.length <= n) { var nl2 = new Int32Array(Math.min(Math.max(n + 1, Math.ceil(PRESS_TRIES)), g.m.length)); nl2.set(g.pressList); g.pressList = nl2; }
      g.pressList[n] = i;
    }
  }
}
function sandPressure(g: Game, i: number) {
  var gw = g.gw, gh = g.gh, gh1 = gh - 1, n = g.m.length, m = g.m, vy = g.vy, v = m[i], y = (i / gw) | 0;
  var mark = g.pmark, stack = g.pstack, gen = ++g.pgen, sp = 0, seen = 0, j, jx, jy, nbi, nx, t;
  /* left or right first is decided once per search, so it sweeps instead of wandering */
  var side = Math.random() < 0.5 ? -1 : 1;
  if (gen >= 0xffffffff) { mark.fill(0); g.pgen = gen = 1; }
  mark[i] = gen; stack[sp++] = i;
  while (sp > 0 && seen < PRESS_SCAN) {
    j = stack[--sp]; seen++;
    jy = (j / gw) | 0; jx = j - jy * gw;
    /* pushed up, sideways, then down, so down is searched first */
    if (jy > 0) {
      nbi = j - gw;
      if (mark[nbi] !== gen) {
        mark[nbi] = gen; t = m[nbi];
        if (t === v) { if (!vy[nbi]) stack[sp++] = nbi; }
        else if (t === MAT.EMPTY && jy - 1 > y && (nbi + gw >= n || !AIRY[m[nbi + gw]]) && !prHeld(g, nbi)) {
          sandSwap(g, i, nbi); g.vy[nbi] = 0; return true;
        }
      }
    }
    nx = jx - side;
    if (nx >= 0 && nx < gw) {
      nbi = j - side;
      if (mark[nbi] !== gen) {
        mark[nbi] = gen; t = m[nbi];
        if (t === v) { if (!vy[nbi]) stack[sp++] = nbi; }
        else if (t === MAT.EMPTY && jy > y && (nbi + gw >= n || !AIRY[m[nbi + gw]]) && !prHeld(g, nbi)) {
          sandSwap(g, i, nbi); g.vy[nbi] = 0; return true;
        }
      }
    }
    nx = jx + side;
    if (nx >= 0 && nx < gw) {
      nbi = j + side;
      if (mark[nbi] !== gen) {
        mark[nbi] = gen; t = m[nbi];
        if (t === v) { if (!vy[nbi]) stack[sp++] = nbi; }
        else if (t === MAT.EMPTY && jy > y && (nbi + gw >= n || !AIRY[m[nbi + gw]]) && !prHeld(g, nbi)) {
          sandSwap(g, i, nbi); g.vy[nbi] = 0; return true;
        }
      }
    }
    if (jy < gh1) {
      nbi = j + gw;
      if (mark[nbi] !== gen) {
        mark[nbi] = gen; t = m[nbi];
        if (t === v) { if (!vy[nbi]) stack[sp++] = nbi; }
        else if (t === MAT.EMPTY && jy + 1 > y && (nbi + gw >= n || !AIRY[m[nbi + gw]]) && !prHeld(g, nbi)) {
          sandSwap(g, i, nbi); g.vy[nbi] = 0; return true;
        }
      }
    }
  }
  return false;
}

/* a light thing under a heavier one swaps places with it: that is floating */
function sandFloat(g: Game, i: number, x: number, y: number) {
  var j = sandNb(g, x, y, 0), v = g.m[i];
  if (j >= 0 && g.stamp[j] !== g.tick && SAND_FREE[g.m[j]] === 1 && SAND_DENS[g.m[j]] > SAND_DENS[v] &&
      (FLUID[g.m[j]] || FLUID[v]) && !sandBusy(g, j) && Math.random() < 0.5) {
    sandSwap(g, i, j); return true;
  }
  return false;
}

/* Resting grains and pools still roll for the moves they skipped. A bare
   Math.random() with no result gets dropped from the production build.
   Call the current generator explicitly to keep the JS and wasm dice in step. */
function sandRestRolls(count: number) {
  while (count-- > 0) Math.random.call(Math);
}

/* sand, ash, gunpowder, salt, seeds, fireworks, nukes: fall, slide off piles, sink */
function sandPowder(g: Game, i: number, x: number, y: number) {
  var m = g.m, v = m[i], j, t, nx, ny, dd, sp, gw, r;
  /* a heap at rest, which is most of the valley: nothing under it, or under it to either side, that it could go into,
     and nothing over it that floats. it stops, and rolls for which side to try first, as it would the long way round */
  if ((v === MAT.SAND || v === MAT.ASH || v === MAT.SNOW) && y + 1 < g.gh) {
    gw = g.gw; r = v << MAT_SHIFT; j = i + gw;
    if (SAND_CANT[r | m[j]] && (y === 0 || SAND_NOFLOAT[r | m[i - gw]]) &&
        (x === 0 || SAND_CANT[r | m[j - 1]]) && (x === gw - 1 || SAND_CANT[r | m[j + 1]])) {
      g.vy[i] = 0; sandRestRolls(1); return;
    }
  }
  if (v === MAT.GUNPOWDER) {
    if (sandHotNb(g, x, y) >= 0) { sandBoom(g, i); return; }
  } else if (v === MAT.FIREWORK) {
    /* a fuse that burns down while it sits, fizzing. or right now, if it is warm */
    if (sandHotNb(g, x, y) >= 0 || g.aux[i] > 60 + (g.sh[i] & 63)) { sandLaunch(g, i); return; }
    g.aux[i]++;
    if (Math.random() < 0.12) partAdd(g, PK_SPARK, x + 0.5, y, (Math.random() - 0.5) * 0.6, -0.4 - Math.random() * 0.4, 5 + irnd(8), pick(SPARK_HOT));
  } else if (v === MAT.NUKE) {
    if (sandHotNb(g, x, y) >= 0 || g.aux[i] >= 254) { sandNuke(g, i); return; }
    g.aux[i]++;
    sp = g.vy[i];
    if (y + 1 < g.gh && sandFall(g, i, x, y, v)) return;
    if (sp >= 6 && y + 1 < g.gh && !AIRY[m[i + g.gw]] && g.aux[i] < 200) g.aux[i] = 200;   /* it landed hard: hurry up */
    return;
  } else if (v === MAT.SALT) {
    sandSaltFizz(g, x, y);
    /* salt on ice: the ice turns to brine, which stays runny down to -21. it does not
       warm up to do it, either: the brine is as cold as the ice was */
    j = sandHas(g, x, y, MAT.ICE);
    if (j < 0) j = sandHas(g, x, y, MAT.SNOW);
    if (j < 0) j = sandHas(g, x, y, MAT.PACKSNOW);
    if (j >= 0 && Math.random() < 0.08) { heatBecome(g, j, MAT.SALTWATER); m[i] = MAT.EMPTY; g.score++; return; }
    j = sandHas(g, x, y, MAT.PLANT);
    if (j < 0) j = sandHas(g, x, y, MAT.FLOWER);
    if (j >= 0 && Math.random() < 0.08) { m[j] = MAT.EMPTY; m[i] = MAT.EMPTY; g.score++; return; }
    /* one grain to one cell of water, and then it is full up */
    j = sandHas(g, x, y, MAT.WATER);
    if (j >= 0 && Math.random() < 0.02) { m[j] = MAT.SALTWATER; m[i] = MAT.EMPTY; return; }
  } else if (v === MAT.ASH && CURIOS) {
    /* ash sinking through hot oil: lye and fat. it comes out as soap (curios.ts) */
    for (var k = 0; k < 4; k++) {
      j = sandNb(g, x, y, k);
      if (j >= 0 && m[j] === MAT.OIL && g.T[j] >= CURIO_SOAP_T) { heatBecome(g, i, MAT.SOAP); g.vy[i] = 0; return; }
    }
  } else if (v === MAT.SEED && y + 1 < g.gh && !plantWinter(g)) {
    /* A seed needs fresh water and ground under it. */
    t = m[i + g.gw];
    if ((t === MAT.SAND || t === MAT.ASH || (!PLANT_LIFE && t === MAT.PLANT) || t === MAT.SOIL || t === MAT.TURF) && sandHas(g, x, y, MAT.WATER) >= 0 && Math.random() < 0.04) {
      plantSprout(g, i); return;
    }
  }
  if (y + 1 < g.gh && sandFall(g, i, x, y, v)) return;
  if (sandFloat(g, i, x, y)) return;
  dd = Math.random() < 0.5 ? -1 : 1;
  for (t = 0; t < 2; t++, dd = -dd) {
    nx = x + dd; ny = y + 1;
    if (nx < 0 || nx >= g.gw || ny >= g.gh) continue;
    j = ny * g.gw + nx;
    if (sandCan(g, v, j)) {
      /* mud is sticky: it slumps off a heap now and then, not every time it could (one die, and only here) */
      /* (dough and bread too: they stand in a steep heap, as mud does. sundries.ts) */
      if ((v === MAT.MUD || v === MAT.DOUGH || v === MAT.BREAD) && Math.random() >= 1 / 6) return;
      sandSwap(g, i, j); return;
    }
  }
}

/* Three ticks to pass the ripple on. Then 32 steps up and ten ticks hanging in the air.
   The clock is on the drop, so it travels through a swap, a save or a lift in the hand.
   The high bit marks fresh water on a ride from a blowhole. It still counts
   towards the valley's rain allowance, unlike fizz poured from a brush. */
const FIZZ_RISE = 42, FIZZ_PAUSE = 10, FIZZ_VENT = 128;
function fizzClock(a: number) { return a & ~FIZZ_VENT; }
function sandPrimeFizz(g: Game, j: number) {
  if (g.m[j] !== MAT.FIZZ || g.aux[j]) return false;
  g.aux[j] = FIZZ_RISE + 3; g.vy[j] = 0; g.stamp[j] = g.tick;
  return true;
}
/* Look from the salt's side too, before it can dissolve or swap with the fizz
   and use up both turns. A confined pair could trade places forever. */
function sandSaltFizz(g: Game, x: number, y: number) {
  for (var k = 0; k < 4; k++) {
    var j = sandNb(g, x, y, k);
    if (j >= 0 && g.m[j] === MAT.FIZZ) sandPrimeFizz(g, j);
  }
}
function sandFizzRoom(g: Game, j: number) {
  var v = g.m[j];
  return v === MAT.EMPTY || ((WET[v] || v === MAT.OIL || (v === MAT.HONEY && !g.aux[j])) && g.stamp[j] !== g.tick);
}
/* A short overhang leads the spray to its nearest open end. Look along the underside,
   but only move one place. A long ceiling or a closed jar catches the drops. */
function sandFizzRise(g: Game, i: number, x: number) {
  var gw = g.gw, up = i - gw;
  if (up < 0) return;
  if (sandFizzRoom(g, up)) { sandSwap(g, i, up); return; }
  if (AIRY[g.m[up]] || LIQUID[g.m[up]]) return;
  var left = x, right = gw - x - 1;
  for (var n = 1; n <= 12 && (left >= n || right >= n); n++) {
    if (left >= n) {
      if (!sandFizzRoom(g, i - n)) left = 0;
      else if (sandFizzRoom(g, up - n)) { sandSwap(g, i, i - 1); return; }
    }
    if (right >= n) {
      if (!sandFizzRoom(g, i + n)) right = 0;
      else if (sandFizzRoom(g, up + n)) { sandSwap(g, i, i + 1); return; }
    }
  }
}
/* Fizz and water have identical heat books, including any melting or boiling already paid for. */
function sandFlat(g: Game, i: number) {
  g.m[i] = MAT.WATER; g.aux[i] = 0; heatAccept(g, i);
}
function sandFizzTurn(g: Game, i: number, x: number, y: number, v: number) {
  var a = fizzClock(g.aux[i]), m = g.m, k, j, t;
  if (!a) {
    for (k = 0; k < 4; k++) {
      j = sandNb(g, x, y, k);
      if (j < 0) continue;
      t = m[j];
      if (v === MAT.HONEY) {
        /* Don't sink through the ripple while waiting to be picked up. */
        if (t === MAT.FIZZ && (!g.aux[j] || fizzClock(g.aux[j]) > FIZZ_RISE)) {
          sandPrimeFizz(g, j); g.vy[i] = 0; return true;
        }
      } else if (t === MAT.SALT || t === MAT.SALTWATER || (t === MAT.HONEY && !g.aux[j])) {
        return sandPrimeFizz(g, i);
      }
    }
    return false;
  }
  g.aux[i]--;
  if (a === FIZZ_RISE + 1 && v === MAT.FIZZ) {
    g.fx.pop++;
    var honey = -1;
    for (k = 0; k < 4; k++) {
      j = sandNb(g, x, y, k);
      if (j < 0) continue;
      if (m[j] === MAT.FIZZ) sandPrimeFizz(g, j);
      else if (m[j] === MAT.HONEY && !g.aux[j] && honey < 0) honey = j;
    }
    if (honey >= 0) {
      g.aux[honey] = FIZZ_RISE; g.vy[honey] = 0; g.stamp[honey] = g.tick;
      sandFlat(g, i);
    }
  } else if (a <= FIZZ_RISE && a > FIZZ_PAUSE) sandFizzRise(g, i, x);
  else if (a === 1 && v === MAT.FIZZ) sandFlat(g, i);
  return true;
}

/* fall, float, then spread sideways into empty air, or a lighter liquid */
function sandLiquid(g: Game, i: number, x: number, y: number) {
  var m = g.m, v = m[i], j, k, t, r, p, gone = false, gw;
  if ((v === MAT.FIZZ || v === MAT.HONEY) && sandFizzTurn(g, i, x, y, v)) return;
  /* a pond at rest: nothing it can sink into, nothing floating up through it, nowhere to slide or spread. it rolls
     what it would have rolled finding that out (the slide's side, the spread's side and reach), and may feel for pressure */
  if ((v === MAT.WATER || v === MAT.OIL || v === MAT.INK) && y + 1 < g.gh) {
    gw = g.gw; r = v << MAT_SHIFT; j = i + gw;
    if (SAND_CANT[r | m[j]] && (y === 0 || SAND_NOFLOAT[r | m[i - gw]]) &&
        (x === 0 || (SAND_NOFLOW[r | m[j - 1]] && SAND_NOFLOW[r | m[i - 1]])) &&
        (x === gw - 1 || (SAND_NOFLOW[r | m[j + 1]] && SAND_NOFLOW[r | m[i + 1]]))) {
      g.vy[i] = 0; sandRestRolls(3);
      if (y > 0 && m[i - gw] === MAT.EMPTY) sandPressureCandidate(g, i);
      return;
    }
  }
  /* water freezing, boiling, and melting ice is all heat now: see heat.ts */
  if (v === MAT.SALTWATER) {
    sandSaltFizz(g, x, y);
    /* salt spreads through fresh water, slowly, a swap at a time */
    if (Math.random() < 0.03) {
      j = sandNb(g, x, y, irnd(4));
      if (j >= 0 && m[j] === MAT.WATER && g.stamp[j] !== g.tick) { sandSwap(g, i, j); return; }
    }
  } else if (v === MAT.LAVA) {
    /* water on lava flashes to steam, and every bit of the heat it takes to boil it comes out of the
       lava. enough water and the top of the lava cools past setting and crusts over, and the crust goes
       on boiling the water above it while the lava under it stays molten for a good while */
    j = sandWet(g, x, y);
    if (j >= 0 && Math.random() < 0.12) {
      /* what it takes to bring this water to the boil and boil it. both brought up to date first */
      heatSync(g, i); heatSync(g, j);
      var w = m[j], qw = heatQ(g, j);
      var need = HEAT_C[w] * (HEAT_HI[w] - AMBIENT) + heatLat(g, j, HEAT_HI_L[w]) + heatH0(w, 0, g.sh[j]) - qw;
      if (need > 0 && g.T[i] - need * HEAT_IC[v] > HEAT_HI[w]) {
        g.T[i] -= need * HEAT_IC[v];
        g.T[j] = jsF32(HEAT_HI[w]); g.lat[j] = 0; heatAccept(g, j);
        var paid = heatUp(g, j, w);
        heatSetQ(g, j, qw + need - paid);
        g.score++; g.fx.hiss++;
      }
    }
    for (k = 0; k < 4; k++) {
      j = sandNb(g, x, y, k);
      if (j < 0) continue;
      t = m[j]; r = Math.random();
      if ((t === MAT.OIL && r < 0.1) || (LEAFY[t] && r < 0.05) ||
          (WOODY[t] && r < 0.02)) m[j] = WOODY[t] ? MAT.EMBER : MAT.FIRE;
      else if (t === MAT.GUNPOWDER) sandBoom(g, j);
      else if (t === MAT.FIREWORK) sandLaunch(g, j);
      else if (t === MAT.NUKE) sandNuke(g, j);
    }
    if (m[i] !== v) return;   /* a neighbouring explosion got to it */
  } else if (v === MAT.MORTAR) {
    /* wet concrete goes off: a little every eight ticks, twice as fast warm, and set at 112 (about 900 ticks). frozen, it
       is ruined: that is the cold (heat.ts). the top bit of aux is the form: poured into a site's plan by a builder, it
       stays where it was put while it sets (wonders.ts) */
    if (((g.tick + i) & 7) === 0) {
      var ma = g.aux[i], mc = (ma & 127) + (g.T[i] > 30 ? 2 : 1);
      if (mc >= W_SET) { heatBecome(g, i, MAT.CONCRETE); return; }
      g.aux[i] = (ma & 128) | mc;
    }
    if (g.aux[i] & 128) return;
  } else if (v === MAT.ACID) {
    for (k = 0; k < 4 && !gone; k++) {
      j = sandNb(g, x, y, k);
      if (j < 0) continue;
      t = m[j]; p = 0;
      if (t === MAT.STONE || t === MAT.RUBBLE || t === MAT.BRICK || t === MAT.ORE || t === MAT.COAL || t === MAT.CONCRETE || t === MAT.FIREBRICK || t === MAT.MOONROCK || t === MAT.ROAD ||
          t === MAT.CORAL || t === MAT.BLOWHOLE || t === MAT.PUMICE) p = 0.006;
      else if (t === MAT.METAL || t === MAT.GIRDER || t === MAT.VALVE) p = 0.003;   /* (and gold not at all: that is what gold is for) */
      else if (t === MAT.SAND || t === MAT.SOIL || WOODY[t] || LEAFY[t] || t === MAT.ICE ||
               t === MAT.GUNPOWDER || t === MAT.ASH || t === MAT.SNOW || t === MAT.PACKSNOW || t === MAT.MORTAR ||
               t === MAT.SOAP || t === MAT.MUD || t === MAT.FOAM ||
               t === MAT.FLOUR || t === MAT.DOUGH || t === MAT.BREAD || t === MAT.SUGAR || t === MAT.CANDY || t === MAT.PEPPER ||
               t === MAT.SULFUR || t === MAT.THERMITE || t === MAT.OYSTER || t === MAT.PEARL || t === MAT.WETSPONGE) p = 0.04;
      if (p && Math.random() < p) {
        /* the air left behind keeps its heat, but not the half-melted ice's melting heat: that is a couple of hundred
           degrees, in a cell of air */
        /* (mud and foam are water's family, worth its melting heat: that goes with them, not into the air. curios.ts) */
        if (t === MAT.MUD || t === MAT.FOAM || t === MAT.WETSPONGE) heatVanish(g, j);
        else { g.lat[j] = 0; m[j] = MAT.EMPTY; }
        if (Math.random() < 0.3) gone = true;   /* acid is used up eating things */
      }
    }
    if (gone) { m[i] = MAT.EMPTY; return; }
  }

  if (y + 1 < g.gh && sandFall(g, i, x, y, v)) return;
  if (sandFloat(g, i, x, y)) return;
  /* lava is thick, and gets thicker as it cools: at 1300 it creeps, near setting it barely moves. (wet concrete is about as
     thick as oil, which is thick enough) */
  if (v === MAT.LAVA && Math.random() > clamp((g.T[i] - LAVA_LO[g.aux[i] & 31]) / 1000, 0.04, 0.45)) return;
  if ((v === MAT.HONEY || v === MAT.CARAMEL) && Math.random() > clamp((g.T[i] + 4) / 100, 0.02, 0.85)) return;
  /* (tar: thicker still, and runny only hot. sundries.ts) */
  if (v === MAT.TAR && Math.random() > clamp((g.T[i] - 40) / 100, 0.03, 0.85)) return;
  if (sandSlide(g, i, x, y)) return;
  if (sandSpread(g, i, x, y, v === MAT.LAVA || ((v === MAT.HONEY || v === MAT.CARAMEL || v === MAT.TAR) && g.T[i] < 60) ? 1 : (WET[v] || v === MAT.INK ? 7 : 4))) return;
  /* nowhere to go. if it is on top, it may be under pressure from a higher pool. lava is too thick to care */
  if (v !== MAT.LAVA && v !== MAT.MORTAR && v !== MAT.HONEY && v !== MAT.CARAMEL && v !== MAT.TAR && y > 0 && g.m[i - g.gw] === MAT.EMPTY) sandPressureCandidate(g, i);
}

/* a growing stalk: the tip carries a number, puts a new tip above itself (or a
   little to one side) with one less, and hands over. at zero it flowers. */
function sandGrow(g: Game, i: number, x: number, y: number, b: number) {
  var m = g.m, gw = g.gw, r = Math.random(), nx = x + (r < 0.6 ? 0 : (r < 0.8 ? -1 : 1)), ny = y - 1, j, lx, lj;
  if (ny < 0 || nx < 0 || nx >= gw) { g.aux[i] = 0; return; }
  j = ny * gw + nx;
  if (m[j] !== MAT.EMPTY && !plantMakeRoom(g, j)) {
    if (Math.random() < 0.05) g.aux[i] = 0;   /* blocked for long enough: give up */
    return;
  }
  sandSet(g, j, MAT.PLANT); g.stamp[j] = g.tick; g.aux[i] = 0;
  if (b <= 1) { sandBloom(g, nx, ny); return; }
  g.aux[j] = b - 1;
  /* a leaf now and then. some leaves are branches and get a flower of their own */
  if (b > 4 && Math.random() < 0.2) {
    lx = x + (Math.random() < 0.5 ? -1 : 1); lj = y * gw + lx;
    if (lx >= 0 && lx < gw && m[lj] === MAT.EMPTY) {
      sandSet(g, lj, MAT.PLANT);
      if (Math.random() < 0.3) g.aux[lj] = 2 + irnd(b >> 1);
    }
  }
}
function sandBloom(g: Game, x: number, y: number) {
  var c = 1 + irnd(5), P5 = [[0, 0], [-1, 0], [1, 0], [0, -1], [-1, -1], [1, -1], [0, -2], [-2, -1], [2, -1], [0, 1]];
  for (var k = 0; k < P5.length; k++) {
    var nx = x + P5[k][0], ny = y + P5[k][1];
    if (nx < 0 || ny < 0 || nx >= g.gw || ny >= g.gh) continue;
    var j = ny * g.gw + nx;
    if (k && g.m[j] !== MAT.EMPTY) continue;
    g.m[j] = MAT.FLOWER; g.aux[j] = 0;
    g.sh[j] = irnd(42) * 6 + (k === 0 ? 0 : c);   /* shade % 6 is the colour */
  }
  g.score += 3; g.fx.bloom++;
  peasantsReact(g, "flower", x, y);
  achieve(g, "bloom");
}

/* things that do not move, but do things anyway */
function sandStatic(g: Game, i: number, x: number, y: number) {
  var m = g.m, v = m[i], j, k, t, r;
  if (v === MAT.PLANT) {
    if (plantTip(g.aux[i])) { if (!plantWinter(g) && Math.random() < 0.15) sandGrow(g, i, x, y, g.aux[i]); return; }
    /* no water of either kind touching it: nothing to drink, nothing to kill it */
    if (!((y > 0 && WET[m[i - g.gw]]) || (y < g.gh - 1 && WET[m[i + g.gw]]) ||
          (x > 0 && WET[m[i - 1]]) || (x < g.gw - 1 && WET[m[i + 1]]))) return;
    /* salt water does not feed a plant. it kills it */
    if (sandHas(g, x, y, MAT.SALTWATER) >= 0 && Math.random() < 0.01) { m[i] = MAT.EMPTY; return; }
    j = sandHas(g, x, y, MAT.WATER);
    if (j >= 0 && Math.random() < 0.05) {
      var s0 = (Math.random() * 4) | 0;
      for (k = 0; k < 4; k++) {
        var q = sandNb(g, x, y, (s0 + k) & 3);
        if (q >= 0 && m[q] === MAT.EMPTY) {
          var childAge = plantShootAge(g, i, x);
          if (childAge < 0) return;
          g.score++;
          if (Math.random() < 0.5 && plantDrink(g, j)) {
            /* it drinks the water: the water becomes the new growth, as warm as the water was, and the air that was
               there moves into the water's place. (not the water's heat into one cell of air: the water holds the heat
               that melted it, and one cell of air with all of that in it is a flame waiting to happen) */
            var tw = jsF32(g.T[j]), ta = jsF32(g.T[q]);
            g.m[q] = MAT.PLANT; g.vy[q] = 0; g.aux[q] = 0; g.sh[q] = irnd(256); g.T[q] = tw; g.lat[q] = 0; heatAccept(g, q);
            g.m[j] = MAT.EMPTY; g.vy[j] = 0; g.aux[j] = 0; g.T[j] = ta; g.lat[j] = 0; heatAccept(g, j);
          } else sandSet(g, q, MAT.PLANT);
          g.aux[q] = childAge;
          break;
        }
      }
    }
  } else if (v === MAT.EMBER) {
    /* burning wood: glows for a few seconds, lights its neighbours, then falls to ash */
    for (k = 0; k < 4; k++) {
      j = sandNb(g, x, y, k);
      if (j < 0) continue;
      t = m[j]; r = Math.random();
      if (WET[t]) {
        /* doused: the ember goes out, and its heat goes into the water, all at once. a lot of
           embers will boil it */
        heatBecome(g, i, MAT.ASH); heatShare(g, i, j);
        g.score++; g.fx.hiss++; return;
      }
      else if (WOODY[t] && r < 0.015) m[j] = MAT.EMBER;
      else if ((t === MAT.OIL && r < 0.3) || ((LEAFY[t] && t !== MAT.SEED) && r < 0.1)) m[j] = MAT.FIRE;
      else if (t === MAT.GUNPOWDER) { sandBoom(g, j); return; }
      else if (t === MAT.FIREWORK) sandLaunch(g, j);
      else if (t === MAT.NUKE) { sandNuke(g, j); return; }
    }
    j = sandNb(g, x, y, 0);
    if (j >= 0 && m[j] === MAT.EMPTY && Math.random() < 0.05) sandSet(g, j, Math.random() < 0.3 ? MAT.SMOKE : MAT.FIRE);
    /* (a lump of coal, aux 1, burns a good deal longer than a stick does) */
    /* (and under the bellows twice as fast: wonders.ts wDraught) */
    if (Math.random() < (g.aux[i] ? 0.0012 : 0.005) * (g.dmask && g.dmask[i] ? 2 : 1)) { m[i] = MAT.ASH; g.aux[i] = 0; }
  } else if (v === MAT.TORCH) {
    j = sandNb(g, x, y, 0);
    /* its own ash would smother it, so it burns that off too */
    if (j >= 0 && (m[j] === MAT.ASH || m[j] === MAT.SMOKE)) m[j] = MAT.EMPTY;
    for (k = -1; k <= 1 && y > 0; k++) {
      if (x + k < 0 || x + k >= g.gw) continue;
      j = i - g.gw + k;
      if (m[j] === MAT.EMPTY && Math.random() < (k ? 0.2 : 0.7)) { sandSet(g, j, MAT.FIRE); g.sh[j] = SAND_CLEAN; g.stamp[j] = g.tick; }
    }
  } else if (v === MAT.CLONER) {
    var a = g.aux[i];
    if (!a && ((g.tick + i) & 7) === 0 && g.peasants.length) {
      var tp = peasantAt(g, x, y - 1, 1);
      if (tp) { g.aux[i] = CLONE_PEASANT; g.cloneSrc[i] = pRecipe(tp); return; }
    }
    if (a === CLONE_PEASANT) {
      /* a peasant factory: copies of whoever touched it first. rate-limited, because the village is small */
      var src = g.cloneSrc[i];
      if (!src) { g.aux[i] = 0; return; }
      if (Math.random() < 0.004 && y > 9 && !SOLID[g.m[i - g.gw]]) {
        var np = peasantClone(g, src, x + 0.5, y - 1);
        if (np) { pSay(g, np, "clone", false); achieve(g, "factory"); g.fx.pop++; }
      }
      return;
    }
    if (!a) {
      for (k = 0; k < 4; k++) {
        j = sandNb(g, x, y, k);
        if (j < 0) continue;
        t = m[j];
        if (t !== MAT.EMPTY && t !== MAT.CLONER && t !== MAT.FAUCET && t !== MAT.DRAIN && t !== MAT.STONE &&
            t !== MAT.WOOD && t !== MAT.GLASS && t !== MAT.EMBER && t !== MAT.TORCH && t !== MAT.FLOWER && t !== MAT.METAL &&
            t !== MAT.INERT && (t < MAT.PLANK || t === MAT.HONEY || t === MAT.FIZZ || t === MAT.SOAP || t === MAT.MUD || t === MAT.QUICKSILVER ||
                                CLONE_EXTRA[t])) {
          g.aux[i] = t;
          if (t === MAT.PEARL) g.sh[i] &= ~7;   /* the checkerboard previews a fresh, undyed grain */
          break;
        }
      }
    } else if (Math.random() < (a === MAT.NUKE ? 0.004 : 0.35)) {
      j = sandNb(g, x, y, irnd(4));
      if (j >= 0 && m[j] === MAT.EMPTY) { sandPlace(g, j, a); g.stamp[j] = g.tick; }
    }
  } else if (v === MAT.SAPLING) {
    saplingGrow(g, i, x, y);
  } else if (v === MAT.CROP) {
    cropGrow(g, i, x, y);
  } else if (v === MAT.SOIL) {
    /* tilled earth holds its furrows only on solid ground. with nothing under it, it is just sand again */
    if (y < g.gh - 1 && (AIRY[g.m[i + g.gw]] || LIQUID[g.m[i + g.gw]])) heatBecome(g, i, MAT.SAND);
  } else if (v === MAT.FAUCET) {
    j = i + g.gw;
    if (y + 1 < g.gh && m[j] === MAT.EMPTY && Math.random() < 0.5) sandPlace(g, j, MAT.WATER);
  } else if (v === MAT.GRATE) {
    /* A drop through the slats. A full sump backs up at the surface. */
    if (y > 0 && y + 1 < g.gh && WET[m[i - g.gw]] && m[i + g.gw] === MAT.EMPTY) {
      sandSwap(g, i - g.gw, i + g.gw);
      g.aux[i] = 1;  /* the first catch, for the village news */
    }
  } else if (v === MAT.DRAIN) {
    for (k = 0; k < 4; k++) {
      j = sandNb(g, x, y, k);
      if (j < 0) continue;
      t = m[j];
      if (t === MAT.EMPTY || t === MAT.STONE || t === MAT.WOOD || t === MAT.ICE || t === MAT.TORCH ||
          t === MAT.FAUCET || t === MAT.DRAIN || t === MAT.GLASS || t === MAT.CLONER || t === MAT.METAL || t === MAT.INERT ||
          (STILL[t] && t !== MAT.FLOWER) || t === MAT.SAPLING) continue;
      if (Math.random() < 0.5) { sandPrimeBeside(g, j, t); heatVanish(g, j); }
    }
  }
}

/* The timer lives on the cell. An idle seed gets the usual grain turn.
   Once wet it swells in place, even if the drop runs off. */
const GUM_FUSE = 90, GUM_CHAIN = 20, SEED_FUSE = 12;
var SEED_SPRAY = [hex32("#78dfff"), hex32("#edffff"), hex32("#47bcff")];
/* A mobile trigger can take its turn first and leave before the charge sees it.
   Give each unlit neighbour its ignition turn now, once, in either scan direction. */
function sandPrimeBeside(g: Game, i: number, trigger: number) {
  if (!WET[trigger] && !HOT[trigger]) return;
  var x = i % g.gw, y = (i / g.gw) | 0, charge = WET[trigger] ? MAT.POPSEED : MAT.BLASTGUM;
  for (var k = 0; k < 4; k++) {
    var j = sandNb(g, x, y, k);
    if (j >= 0 && g.m[j] === charge && !g.aux[j]) sandCharge(g, j, j % g.gw, (j / g.gw) | 0, charge);
  }
}
function sandCharge(g: Game, i: number, x: number, y: number, v: number) {
  var gum = v === MAT.BLASTGUM;
  if (!g.aux[i]) {
    if (gum) {
      if (g.T[i] < 180 && sandHotNb(g, x, y) < 0) return;
    } else if (sandWet(g, x, y) < 0) {
      sandPowder(g, i, x, y);
      return;
    }
    g.aux[i] = gum ? GUM_FUSE : SEED_FUSE;
    g.stamp[i] = g.tick;
    g.vy[i] = 0;
  } else if (--g.aux[i] === 0) {
    if (gum) sandBoom(g, i, 8, 2.2);
    else { heatVanish(g, i); lFountain(g, x, y, true); }
    return;
  }
  if (g.aux[i] % (gum && g.aux[i] > 30 ? 10 : 4) === 0 && g.np < PMAX - 400)
    sparks(g, x + 0.5, y, 1, 0.32, gum ? SPARK_HOT : SEED_SPRAY, 7, 0.4, PK_GLINT);
}

/* one cell's go, in the step's order of asking */
function sandTurn(g: Game, i: number, x: number, y: number, v: number) {
  if (v === MAT.FIRE || v === MAT.EMBER || v === MAT.LAVA) sandPrimeBeside(g, i, v);   /* can go out in place */
  if (v === MAT.FIRE) sandFire(g, i, x, y);
  else if (v === MAT.BLASTGUM || v === MAT.POPSEED) sandCharge(g, i, x, y, v);
  else if (sundriesIs(v) && sundriesTurn(g, i, x, y, v)) return;   /* (flour, pepper, stink, the burning ones: sundries.ts) */
  else if (v === MAT.RUBBLE) sandFall(g, i, x, y, v);
  else if (v === MAT.SMOKE) sandSmoke(g, i, x, y);
  else if (v === MAT.STEAM) sandSteam(g, i, x, y);
  else if (v === MAT.GAS || v === MAT.FUMES || v === MAT.SPORES) sandGas(g, i, x, y);
  else if (v === MAT.SAND || v === MAT.ASH || v === MAT.GUNPOWDER || v === MAT.SALT || v === MAT.SEED || v === MAT.PIP || v === MAT.LITTER ||
           v === MAT.FIREWORK || v === MAT.NUKE || v === MAT.SNOW || v === MAT.SOAP || v === MAT.FOAM || v === MAT.MUD ||
           v === MAT.SUGAR || v === MAT.SULFUR || v === MAT.THERMITE || v === MAT.DOUGH || v === MAT.BREAD ||
           v === MAT.PEARL || v === MAT.PUMICE) sandPowder(g, i, x, y);
  else if (LIQUID[v]) sandLiquid(g, i, x, y);
  else sandStatic(g, i, x, y);
}

/* most of the valley is sky and rock, and the step only has to see that. so it looks along a row four cells at a
   time, through a 32-bit view of g.m: a word whose four cells are all STILL (STILL2: both bytes of a half) is passed
   over whole. each of the four would only have been skipped, and nothing runs in between that could put anything
   there. the word is read when the walk comes to it, not before: a cell earlier in the row may just have moved in.
   (the view is kept here, not on g, and made again for a new g.m) */
var STILL2 = new Uint8Array(65536), sandM32 = null, sandM32Of = null;
(function () { for (var k = 0; k < 65536; k++) STILL2[k] = STILL[k & 255] && STILL[k >> 8] ? 1 : 0; })();

/* a cell at rest, seen to be at rest by the step itself, before it is handed a turn: 1 a grain (sandPowder's first look),
   2 a pool (sandLiquid's), 3 a plant (sandStatic's). sandTurn sends each of these straight to that function, whose first
   block is the same test with the same dice and the same vy; a cell that fails it goes to sandTurn, which asks again and
   finds the same. (g.vy and g.aux are made only with the grid: gameGrid, and a load, never during a step) */
var REST_KIND = new Uint8Array(NMAT);
REST_KIND[MAT.SAND] = REST_KIND[MAT.ASH] = REST_KIND[MAT.SNOW] = 1; REST_KIND[MAT.WATER] = REST_KIND[MAT.OIL] = 2; REST_KIND[MAT.PLANT] = 3;
/* (curios.ts: a resting heap of soap, foam or mud rolls one die, as sand does; a resting pool of quicksilver three, as
   water does. sandPowder and sandLiquid draw exactly that many for them at rest) */
REST_KIND[MAT.SOAP] = REST_KIND[MAT.FOAM] = REST_KIND[MAT.MUD] = 1; REST_KIND[MAT.QUICKSILVER] = 2;
/* (sundries.ts: the same for the new powders, and ink, which rests as water does. flour and pepper are played by their own
   turns, which begin with the same look and the same die) */
for (var v of [MAT.FLOUR, MAT.DOUGH, MAT.BREAD, MAT.SUGAR, MAT.PEPPER, MAT.SULFUR, MAT.THERMITE]) REST_KIND[v] = 1;
REST_KIND[MAT.INK] = 2;
REST_KIND[MAT.PEARL] = REST_KIND[MAT.PUMICE] = 1;
/* (the JS step: simwasm.ts sandStep plays it by WebAssembly where it can, the same world, and this where it cannot) */
function sandStepJs(g: Game) {
  var gw = g.gw, gh = g.gh, m = g.m, st = g.stamp, T = ++g.tick, y, xi, x, i, v, k, w, row, m32, r, j, q, q0, q1, vy = g.vy, aux = g.aux;
  g.parity ^= 1;
  g.pressN = 0;
  if (gw > VIEW_GW && T % 300 === 0) vRangeSet(g);   /* (the village's range, now and then: section 7) */
  /* bottom to top, alternating left and right, so nothing gets a free ride */
  if ((gw & 3) === 0 && m instanceof Uint8Array && (m.byteOffset & 3) === 0) {
    if (sandM32Of !== m) { sandM32 = new Int32Array(m.buffer, m.byteOffset, m.length >> 2); sandM32Of = m; }
    m32 = sandM32;
    for (y = gh - 1; y >= 0; y--) {
      row = y * gw; q0 = row >> 2; q1 = (row + gw) >> 2;
      if (((y + g.parity) & 1) === 1) {
        /* right to left: a word is looked at from its top byte, the first of it the walk comes to */
        for (x = gw - 1; x >= 0; x--) {
          i = row + x;
          if ((x & 3) === 3) {
            q = i >> 2; w = m32[q];
            if (w === 0 || (STILL2[w & 0xffff] && STILL2[w >>> 16])) {
              /* (and the still words after it, to the first that is not: nothing runs in between that could change them) */
              do q--; while (q >= q0 && ((w = m32[q]) === 0 || (STILL2[w & 0xffff] && STILL2[w >>> 16])));
              if (q < q0) break;
              i = (q << 2) + 3; x = i - row;
            }
          }
          v = m[i];
          if (STILL[v]) continue;
          if (st[i] === T) continue;
          if (REST_KIND[v] === 1) {
            if (y + 1 < gh) { r = v << MAT_SHIFT; j = i + gw;
              if (SAND_CANT[r | m[j]] && (y === 0 || SAND_NOFLOAT[r | m[i - gw]]) && (x === 0 || SAND_CANT[r | m[j - 1]]) && (x === gw - 1 || SAND_CANT[r | m[j + 1]])) { vy[i] = 0; sandRestRolls(1); continue; } }
          } else if (REST_KIND[v] === 2 && LIQUID[v]) {
            if (y + 1 < gh) { r = v << MAT_SHIFT; j = i + gw;
              if (SAND_CANT[r | m[j]] && (y === 0 || SAND_NOFLOAT[r | m[i - gw]]) &&
                  (x === 0 || (SAND_NOFLOW[r | m[j - 1]] && SAND_NOFLOW[r | m[i - 1]])) &&
                  (x === gw - 1 || (SAND_NOFLOW[r | m[j + 1]] && SAND_NOFLOW[r | m[i + 1]]))) {
                vy[i] = 0; sandRestRolls(3);
                if (y > 0 && m[i - gw] === MAT.EMPTY) sandPressureCandidate(g, i);
                continue;
              } }
          } else if (REST_KIND[v] === 3 && !LIQUID[v]) {
            if (!plantTip(aux[i]) && !((y > 0 && WET[m[i - gw]]) || (y < gh - 1 && WET[m[i + gw]]) || (x > 0 && WET[m[i - 1]]) || (x < gw - 1 && WET[m[i + 1]]))) continue;
          }
          sandTurn(g, i, x, y, v);
        }
      } else {
        for (x = 0; x < gw; x++) {
          i = row + x;
          if ((x & 3) === 0) {
            q = i >> 2; w = m32[q];
            if (w === 0 || (STILL2[w & 0xffff] && STILL2[w >>> 16])) {
              do q++; while (q < q1 && ((w = m32[q]) === 0 || (STILL2[w & 0xffff] && STILL2[w >>> 16])));
              if (q >= q1) break;
              i = q << 2; x = i - row;
            }
          }
          v = m[i];
          if (STILL[v]) continue;
          if (st[i] === T) continue;
          if (REST_KIND[v] === 1) {
            if (y + 1 < gh) { r = v << MAT_SHIFT; j = i + gw;
              if (SAND_CANT[r | m[j]] && (y === 0 || SAND_NOFLOAT[r | m[i - gw]]) && (x === 0 || SAND_CANT[r | m[j - 1]]) && (x === gw - 1 || SAND_CANT[r | m[j + 1]])) { vy[i] = 0; sandRestRolls(1); continue; } }
          } else if (REST_KIND[v] === 2 && LIQUID[v]) {
            if (y + 1 < gh) { r = v << MAT_SHIFT; j = i + gw;
              if (SAND_CANT[r | m[j]] && (y === 0 || SAND_NOFLOAT[r | m[i - gw]]) &&
                  (x === 0 || (SAND_NOFLOW[r | m[j - 1]] && SAND_NOFLOW[r | m[i - 1]])) &&
                  (x === gw - 1 || (SAND_NOFLOW[r | m[j + 1]] && SAND_NOFLOW[r | m[i + 1]]))) {
                vy[i] = 0; sandRestRolls(3);
                if (y > 0 && m[i - gw] === MAT.EMPTY) sandPressureCandidate(g, i);
                continue;
              } }
          } else if (REST_KIND[v] === 3 && !LIQUID[v]) {
            if (!plantTip(aux[i]) && !((y > 0 && WET[m[i - gw]]) || (y < gh - 1 && WET[m[i + gw]]) || (x > 0 && WET[m[i - 1]]) || (x < gw - 1 && WET[m[i + 1]]))) continue;
          }
          sandTurn(g, i, x, y, v);
        }
      }
    }
  } else {
    for (y = gh - 1; y >= 0; y--) {
      var flip = ((y + g.parity) & 1) === 1;
      row = y * gw;
      for (xi = 0; xi < gw; xi++) {
        x = flip ? gw - 1 - xi : xi;
        i = row + x;
        v = m[i];
        if (STILL[v]) continue;
        if (st[i] === T) continue;
        sandTurn(g, i, x, y, v);
      }
    }
  }
  /* the pressure tries, once everything else has had its go. a cell may have moved
     or changed since it was picked, so check it is still a liquid on top */
  for (k = Math.min(g.pressN, PRESS_TRIES) - 1; k >= 0; k--) {
    i = g.pressList[k]; v = m[i];
    if (LIQUID[v] && v !== MAT.LAVA && v !== MAT.HONEY && v !== MAT.CARAMEL && v !== MAT.TAR && !(v === MAT.FIZZ && aux[i]) && i >= gw && m[i - gw] === MAT.EMPTY) sandPressure(g, i);
  }
  /* steam shut in pushes (pressure.ts) */
  prStep(g);
  /* and then the heat moves, and whatever got too hot or too cold changes */
  heatStep(g);
}

/* -------------------------------------------------------------------
   5b. TURF: sand held together by roots. it never moves (it is STILL:
       the step passes it by), and what it does, it does here, after the
       particles, in JS whichever step played the tick (the WebAssembly
       one too). its dice are its own, a hash of the cell and the tick:
       it never rolls the world's, and a valley with no turf in it never
       comes here at all
   ------------------------------------------------------------------- */
/* (a die of 0 to 255, the same for the same cell on the same tick) */
function turfDie(i: number, t: number) { return (Math.imul(i, 0x9E3779B1) ^ Math.imul(t, 0x85EBCA77)) >>> 24; }
/* a sod at cell j: its row has turf in it, as far as j's column. the fire pass looks there, and only there. (the first
   sod in a valley makes the lists: a valley with none has neither, and its saves are as they were) */
function turfMark(g: Game, j: number) {
  var gw = g.gw, y = (j / gw) | 0, x = j - y * gw;
  if (!g.turfLo) { g.turfLo = new Int32Array(g.gh).fill(gw); g.turfHi = new Int32Array(g.gh).fill(-1); }
  if (x < g.turfLo[y]) g.turfLo[y] = x;
  if (x > g.turfHi[y]) g.turfHi[y] = x;
}
/* a new valley, a cleared one: no turf, and no lists of where it is */
function turfClear(g: Game) { delete g.turfLo; delete g.turfHi; }
/* a save from before the lists (or one made by hand, with turf in its grid): they are made from the grid */
function turfAfterLoad(g: Game) {
  if (g.turfLo) return;
  var m = g.m, n = m.length, i;
  for (i = 0; i < n; i++) if (m[i] === MAT.TURF) turfMark(g, i);
}
/* water (fresh: salt water is the salt's rule) beside cell j, up, down or to either side */
function turfWet(g: Game, j: number) {
  var m = g.m, gw = g.gw, x = j % gw;
  return (j >= gw && m[j - gw] === MAT.WATER) || (j + gw < m.length && m[j + gw] === MAT.WATER) ||
         (x > 0 && m[j - 1] === MAT.WATER) || (x < gw - 1 && m[j + 1] === MAT.WATER);
}
/* is (x, y) in a site's box: anybody's but a hill's own */
function turfInBox(g: Game, x: number, y: number) {
  var S = g.sites, k, s;
  for (k = 0; k < S.length; k++) { s = S[k]; if (!s.hill && x >= s.x0 && x <= s.x1 && y >= s.y0 && y <= s.y1) return true; }
  return false;
}
/* the cells beside cell i (at x, y), up, left, right, down: -1 off the edge */
var TURF_NB = [0, 0, 0, 0];
function turfNbs(g: Game, i: number, x: number, y: number) {
  var gw = g.gw, N = TURF_NB;
  N[0] = y > 0 ? i - gw : -1; N[1] = x > 0 ? i - 1 : -1; N[2] = x < gw - 1 ? i + 1 : -1; N[3] = y < g.gh - 1 ? i + gw : -1;
  return N;
}
function turfStep(g: Game) {
  var L = g.turfLo, R = g.turfHi;
  if (!L) return;
  var gw = g.gw, gh = g.gh, m = g.m, T = g.T, t = g.tick, y, x, i, lo, hi, dx, dy, c, j, k, hot, paid, N;
  /* the fire pass, every tick, over every row's turf: a sod hot enough, or touching a flame, an ember, lava or a torch,
     burns to sand half the time, and puts up a flame beside it (no ash: what burnt was roots). the sod pays for the
     flame's heat */
  for (y = 0; y < gh; y++) {
    lo = L[y]; hi = R[y];
    if (lo > hi) continue;
    for (x = lo; x <= hi; x++) {
      i = y * gw + x;
      if (m[i] !== MAT.TURF) continue;
      hot = T[i] >= 250;
      for (dy = -1; dy <= 1 && !hot; dy++) {
        if (y + dy < 0 || y + dy >= gh) continue;
        for (dx = -1; dx <= 1; dx++) {
          if (x + dx < 0 || x + dx >= gw) continue;
          c = m[i + dy * gw + dx];
          if (c === MAT.FIRE || c === MAT.EMBER || c === MAT.LAVA || c === MAT.TORCH) { hot = true; break; }
        }
      }
      if (!hot || turfDie(i, t) >= 128) continue;
      heatBecome(g, i, MAT.SAND);
      N = turfNbs(g, i, x, y);
      for (k = 0; k < 4; k++) if (N[k] >= 0 && m[N[k]] === MAT.EMPTY) break;
      if (k < 4) {
        j = N[k];
        paid = heatSpawn(g, i, j, MAT.FIRE); g.sh[j] = SAND_CLEAN; heatAccept(g, j);
        heatSetQ(g, i, heatQ(g, i) - paid);
      }
    }
  }
  /* the slow pass: one row in 32, the whole of it, a tick */
  for (y = t & 31; y < gh; y += 32) turfRow(g, y);
}
/* the slow pass over row y: every sod takes the first of these that is so of it. with nothing under it (air, or
   something that runs), it comes down, as sand. salt, brine or acid beside it kills it. a raw sod (newly laid) takes,
   in time, and soon if it is wet. a green one creeps out over wet sand beside it that has air over it (six sods out
   from where it was laid, at most), and now and then puts up a flower, where nothing grows near. then the row's list
   is made again from what is there: turf that came without being marked (thrown by a bang, set down by the hand) is
   found */
function turfRow(g: Game, y: number) {
  var gw = g.gw, gh = g.gh, m = g.m, sh = g.sh, aux = g.aux, t = g.tick, row = y * gw, x, i, j, k, c, d, wet, near, dx, dy, paid, N, lo, hi;
  for (x = 0; x < gw; x++) {
    i = row + x;
    if (m[i] !== MAT.TURF) continue;
    d = turfDie(i, t ^ 0x5bd1);
    /* (the bottom row stands on the floor of the world) */
    c = y + 1 < gh ? m[i + gw] : MAT.STONE;
    if (AIRY[c] || LIQUID[c]) { heatBecome(g, i, MAT.SAND); continue; }
    N = turfNbs(g, i, x, y);
    for (k = 0; k < 4; k++) { j = N[k]; if (j >= 0 && (m[j] === MAT.SALT || m[j] === MAT.SALTWATER || m[j] === MAT.ACID)) break; }
    if (k < 4) { if (d < 64) heatBecome(g, i, MAT.SAND); continue; }
    if (sh[i] & 4) {
      wet = turfWet(g, i) || (y >= 2 && m[i - 2 * gw] === MAT.WATER);
      for (k = 0; k < 4 && !wet; k++) { j = N[k]; if (j >= 0 && m[j] === MAT.TURF && turfWet(g, j)) wet = true; }
      if (d < (wet ? 64 : 4)) sh[i] &= ~4;
      continue;
    }
    if (aux[i] >= 1) {
      for (k = 0; k < 4; k++) {
        j = N[k];
        if (j < 0 || j < gw || m[j] !== MAT.SAND || m[j - gw] !== MAT.EMPTY || (g.bmark && g.bmark[j])) continue;
        if (!(turfWet(g, i) || turfWet(g, j)) || turfInBox(g, j % gw, (j / gw) | 0)) continue;
        break;
      }
      if (k < 4) {
        if (d < 16) {
          heatBecome(g, j, MAT.TURF); sh[j] |= 4; aux[j] = aux[i] - 1; heatAccept(g, j);
          turfMark(g, j);
        }
        continue;
      }
    }
    if (y > 0 && m[i - gw] === MAT.EMPTY && d === 7 && !plantWinter(g) && !(g.bmark && g.bmark[i - gw])) {
      for (near = false, dy = -3; dy <= 0 && !near; dy++) {
        if (y + dy < 0) continue;
        for (dx = -3; dx <= 3; dx++) if (x + dx >= 0 && x + dx < gw && LEAFY[m[i + dy * gw + dx]]) { near = true; break; }
      }
      if (!near) {
        j = i - gw;
        paid = heatSpawn(g, i, j, MAT.FLOWER);
        c = turfDie(j, t ^ 0x2c1b); sh[j] = (c % 42) * 6 + 1 + (c % 5); heatAccept(g, j);   /* (a petal's colour: sandBloom) */
        heatSetQ(g, i, heatQ(g, i) - paid);
      }
    }
  }
  /* the row's list, from what is there now */
  for (lo = gw, hi = -1, x = 0; x < gw; x++) if (m[row + x] === MAT.TURF) { if (x < lo) lo = x; hi = x; }
  g.turfLo[y] = lo; g.turfHi[y] = hi;
}

/* -------------------------------------------------------------------
   6. A STARTER VILLAGE: rolling stone, a skin of sand, a pond in the
      lowest dip, a tree that is asking for it, a couple of huts, and
      the people who live in them
   ------------------------------------------------------------------- */
function sandClear(g: Game) {
  delete g.pumps; pumpCancel(g);
  layerReset(g);
  if (g.derby) derbyStop(g, "");
  traderReset(g);
  delete g.nextCamp;
  delete g.airMoisture; delete g.shower; delete g.bootFizz;
  g.m.fill(0); g.aux.fill(0); g.vy.fill(0); g.np = 0;
  g.T.fill(AMBIENT); g.lat.fill(0); heatAcceptAll(g);
  /* and the bangs still in the air */
  g.bolts.length = 0; g.rings.length = 0; g.flash = 0; g.shake = 0; g.fwGlow = null; g.zn = 0; g.zt = 0;
  g.cloneSrc = {};
  g.sites = []; if (g.bmark) g.bmark.fill(0);
  if (g.indoor) g.indoor.fill(0);
  /* and what was left over in it: charges, snowballs in the air, snowmen (leftovers.ts) */
  if (typeof lClearWorld === "function") lClearWorld(g);
  /* and the great works' things in the air or due in it: a rocket going up, a flag due on the moon (wonders.ts) */
  if (typeof wClearWorld === "function") wClearWorld(g);
  /* and where the turf was (turfStep) */
  hlClearWorld(g);   /* (the heap, the hill, and the turf's lists: hill.ts) */
  /* and a lump in the air: gone with the valley it came from. one in the hand is kept (hand.ts) */
  if (g.hand) handClear(g);
}

/* no dip in the land for a pond (or the only one is under a hut): dig a small deep one, somewhere out of the huts' way
   where the ground is flattest. a bowl, six deep, whose sides slope in a cell at a time (as steep as sand will stand,
   and it is only sand on the top five), a bit of flat floor, and water up to the row under the lowest bit of bank.
   {x0, x1, L (the top of the water)} or null if there is no room */
function sandPool(g: Game, top, huts, hutW: number, a: number, b: number) {
  var gw = g.gw, D = 6, W = 4 + 2 * D, best = -1, bs = 1e9, c0, k, x, y, lo, hi, L, ok, B, depth;
  if (a == null) { a = 0; b = gw; }
  for (c0 = a + 16; c0 + W < b - 16; c0++) {
    for (k = 0, ok = true; k < huts.length; k++) if (c0 + W + 12 > huts[k] && c0 - 12 < huts[k] + hutW) ok = false;
    if (!ok) continue;
    for (x = c0 - 1, lo = 1e9, hi = -1; x <= c0 + W; x++) { lo = Math.min(lo, top[x]); hi = Math.max(hi, top[x]); }
    if (hi - lo + Math.random() * 3 < bs) { bs = hi - lo + Math.random() * 3; best = c0; }
  }
  if (best < 0) return null;
  for (x = best - 1, hi = -1; x <= best + W; x++) hi = Math.max(hi, top[x]);
  L = hi + 1;
  for (x = best; x < best + W; x++) {
    k = x - best; depth = Math.min(D, k + 1, W - k);
    B = Math.min(g.gh - 3, Math.max(top[x], L + depth));
    for (y = Math.min(top[x], L); y < B; y++) g.m[y * gw + x] = y >= L ? MAT.WATER : MAT.EMPTY;
    top[x] = B;
  }
  return { x0: best, x1: best + W - 1, L: L };
}

/* the rock is not all rock: flat seams of coal not far into it, lumps of iron ore further down, and here and there,
   deep, a speck of gold. painted into the stone, where it is stone, with a skin of plain rock over all of it (rock is
   the top of the stone at each column) */
function sandOres(g: Game, rock) {
  var gw = g.gw, gh = g.gh, k, x, y, dx, dy, cx, cy, n, r, len;
  function put(x: number, y: number, v: number) {
    if (x < 0 || x >= gw || y < 0 || y >= gh - 1 || y < rock[x] + 2) return;
    var j = y * gw + x;
    if (g.m[j] === MAT.STONE) g.m[j] = v;
  }
  var seams = [];
  var S = gw / VIEW_GW;   /* (as much in the rock a column, however wide the valley) */
  for (k = 0; k < 11 * S; k++) {
    cx = irnd(gw); len = 12 + irnd(22); cy = rock[cx] + 6 + irnd(20); n = 1 + irnd(3);
    for (dx = -(len >> 1); dx <= len >> 1; dx++) {
      y = cy + Math.round(Math.sin((cx + dx) * 0.17 + k) * 1.5);
      for (dy = 0; dy < n + (Math.random() < 0.3 ? 1 : 0); dy++) put(cx + dx, y + dy, MAT.COAL);
    }
    seams.push([cx, cy + n + 4, len]);
  }
  /* ironstone: a lens of ore a few cells under every seam of coal (where there is coal, there is iron, more often than
     not), off to one end of it */
  for (k = 0; k < seams.length; k++) {
    cx = seams[k][0] + ((k & 1) ? 1 : -1) * (seams[k][2] >> 2); cy = seams[k][1]; r = 2 + (k % 3) * 0.6;
    for (dy = -3; dy <= 3; dy++) for (dx = -5; dx <= 5; dx++)
      if (dx * dx / (r * r * 1.8) + dy * dy / (r * r * 0.6) < 1 && ((dx * 7 + dy * 13 + k) & 3)) put(cx + dx, cy + dy, MAT.ORE);
  }
  for (k = 0; k < 10 * S; k++) {
    cx = irnd(gw); cy = rock[cx] + 9 + irnd(28); r = 2 + Math.random() * 2.5;
    for (dy = -4; dy <= 4; dy++) for (dx = -6; dx <= 6; dx++)
      if (dx * dx / (r * r * 1.8) + dy * dy / (r * r * 0.6) < 1 && Math.random() < 0.75) put(cx + dx, cy + dy, MAT.ORE);
  }
  /* (a nugget, and a little vein round it: deep, but not so deep the galleries go under it) */
  for (k = 0; k < 10 * S; k++) {
    cx = irnd(gw); cy = rock[cx] + 12 + ((irnd(26) * 0.7) | 0); n = 1 + irnd(3);
    for (r = 0; r < n; r++) put(cx + irnd(3) - 1, cy + irnd(2), MAT.GOLD);
    put(cx, cy + 1, MAT.GOLD); put(cx - 1, cy + 2, MAT.GOLD); put(cx + 1, cy + 2, MAT.GOLD);
  }
  /* beds of rock salt, near the top of the rock: an old sea, dried out. laid down by a dice of their own, worked out
     from the lie of the rock, so the rest of the valley (which the shared dice lay out) comes out the same as ever */
  var h = 2166136261;
  for (x = 0; x < gw; x++) h = Math.imul(h ^ (rock[x] + x * 31), 16777619) >>> 0;
  function die(n: number) { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; return (h >>> 8) % n; }
  for (k = 0; k < 5; k++) {
    cx = 20 + die(gw - 40); cy = rock[cx] + 5 + die(10); len = 7 + die(8);
    for (dx = -len; dx <= len; dx++) for (dy = -2; dy <= 2; dy++)
      if (dx * dx / (len * len) + dy * dy / 4.5 < 1 && die(5)) put(cx + dx, cy + dy + Math.round(Math.sin((cx + dx) * 0.21) * 0.8), MAT.ROCKSALT);
  }
}

function sandLandscape(g: Game) {
  var gw = g.gw, gh = g.gh, m = g.m, x, y, top = [], ph = Math.random() * 6, lo = -1, k, dx, dy;
  /* (a valley wider than the screen: S screens of it. the village is made in the middle one, where you first look, and
     in a valley one screen wide that is all of it, and everything comes out as it always did) */
  var S = gw / VIEW_GW, V0 = (gw - VIEW_GW) >> 1, V1 = V0 + VIEW_GW, VW0 = Math.min(gw, VIEW_GW);
  sandClear(g);
  g.seasonStart = g.tick;
  g.seasonTicks = SEASON_TICKS;
  g.weatherSeed = Math.floor(ph * 0x10000000);
  delete g.weatherFrom;
  delete g.layInNews;
  ideasReset(g);   /* a new village has had no ideas yet */
  var hgt = [];
  /* (the rock goes a good way down: somebody may want to dig in it, one day. and in a wide valley a long slow swell
     as well, so that the far ends are not the middle over again) */
  for (x = 0; x < gw; x++) hgt[x] = gh - 32 - Math.round(Math.sin(x * 0.07 + ph) * 7 + Math.sin(x * 0.023 + ph * 2) * 13 +
                                                       (S > 1 ? Math.sin(x * 0.006 + ph * 5) * 10 : 0));
  /* flat plots for the huts, away from the edges */
  var huts = [], hutW = 22;
  for (k = 0; k < 2; k++) {
    for (var tries = 0; tries < 30; tries++) {
      var hx = V0 + 14 + irnd(VW0 - hutW - 28), ok = true;
      for (var q = 0; q < huts.length; q++) if (Math.abs(huts[q] - hx) < hutW + 30) ok = false;
      if (ok) { huts.push(hx); break; }
    }
  }
  huts.forEach(function (hx) {
    var lvl = 0; for (var xx = hx; xx < hx + hutW; xx++) lvl += hgt[xx]; lvl = Math.round(lvl / hutW);
    for (xx = hx - 6; xx < hx + hutW + 6; xx++) {
      var e = xx < hx ? (hx - xx) / 6 : (xx >= hx + hutW ? (xx - hx - hutW + 1) / 6 : 0);
      if (xx >= 0 && xx < gw) hgt[xx] = Math.round(lerp(lvl, hgt[xx], e));
    }
  });
  for (x = 0; x < gw; x++) {
    for (y = hgt[x]; y < gh; y++) m[y * gw + x] = MAT.STONE;
    for (y = hgt[x] - 5; y < hgt[x]; y++) m[y * gw + x] = MAT.SAND;
    top[x] = hgt[x] - 5;
  }
  sandOres(g, hgt);
  oSeedOil(g, hgt);   /* and the odd pool of oil, sealed deep in the rock (oil.ts) */
  /* fill the deepest dip, away from the huts, up to just under its lip */
  for (x = V0, lo = V0; x < V1; x++) {
    var nearHut = false;
    for (k = 0; k < huts.length; k++) if (x > huts[k] - 12 && x < huts[k] + hutW + 12) nearHut = true;
    if (!nearHut && top[x] > top[lo]) lo = x;
  }
  var L = top[lo] - 9, x0 = lo, x1 = lo;
  while (x0 > V0 && top[x0 - 1] > L) x0--;   /* (in the middle screen: in a valley one screen wide, the whole of it) */
  while (x1 < V1 - 1 && top[x1 + 1] > L) x1++;
  var pondOK = true, pondPool = null;
  for (k = 0; k < huts.length; k++) if (x1 > huts[k] - 4 && x0 < huts[k] + hutW + 4) pondOK = false;
  /* (a dip that runs on out of the middle screen has no bank there: not that one, then. the world's own edges are walls) */
  if ((x0 === V0 && V0 > 0 && top[V0 - 1] > L) || (x1 === V1 - 1 && V1 < gw && top[V1] > L)) pondOK = false;
  if (pondOK) for (x = x0; x <= x1; x++) for (y = L; y < top[x]; y++) m[y * gw + x] = MAT.WATER;
  else if ((pondPool = sandPool(g, top, huts, hutW, V0, V1))) { x0 = pondPool.x0; x1 = pondPool.x1; L = pondPool.L; pondOK = true; }
  /* (and out in the wilds of a wide valley, now and then another, one a screen at most) */
  var wild = [];
  var segs = S > 1 ? [[16, V0 >> 1], [V0 >> 1, V0 - 12], [V1 + 12, (V1 + gw) >> 1], [(V1 + gw) >> 1, gw - 16]] : [];
  for (var sc = 0; sc < segs.length; sc++) {
    if (Math.random() >= 0.5) continue;
    var wa = segs[sc][0], wb = segs[sc][1], wl = wa;
    for (x = wa; x < wb; x++) if (top[x] > top[wl]) wl = x;
    var WL = top[wl] - 9, w0 = wl, w1 = wl;
    while (w0 > wa && top[w0 - 1] > WL) w0--;
    while (w1 < wb - 1 && top[w1 + 1] > WL) w1++;
    if (w1 - w0 < 6 || (w0 < V1 + 12 && w1 > V0 - 12)) continue;
    if ((w0 === wa && top[wa - 1] > WL) || (w1 === wb - 1 && top[wb] > WL)) continue;   /* (no bank at the end of its stretch) */
    for (x = w0; x <= w1; x++) for (y = WL; y < top[x]; y++) m[y * gw + x] = MAT.WATER;
    wild.push([w0, w1]);
  }
  var roofs = [];
  /* huts: wooden walls, a doorway at each end, a thatched roof that will burn beautifully */
  huts.forEach(function (hx) {
    var base = top[hx + 2], H = 15, door = Math.random() < 0.5;
    for (y = base - H; y <= base - 12; y++) {
      m[y * gw + hx] = MAT.WOOD; m[y * gw + hx + 1] = MAT.WOOD;
      m[y * gw + hx + hutW - 1] = MAT.WOOD; m[y * gw + hx + hutW - 2] = MAT.WOOD;
    }
    for (x = hx; x < hx + hutW; x++) m[(base - H) * gw + x] = MAT.WOOD;
    var roof = bHutRoof(g, hx, hutW, base - H);
    for (var tile of roof) m[tile.i] = HUT_THATCH ? MAT.THATCH : MAT.PLANT;
    roofs.push(roof);
    /* a window, high up over one of the doorways */
    m[(base - H + 1) * gw + hx + (door ? hutW - 1 : 0)] = MAT.GLASS;
    m[(base - H + 2) * gw + hx + (door ? hutW - 1 : 0)] = MAT.GLASS;
  });
  /* a tree, somewhere dry and empty (and in a wide valley, one more out in each screen of the wilds) */
  var trees = [];
  for (var tree = 0; tree < S; tree++) {
    /* (a side of the village too narrow for a tree gets none) */
    if (tree > 0 && ((tree & 1) ? V0 : gw - V1) < 48) continue;
    for (tries = 0; tries < 40; tries++) {
      /* (the first in the village's screen; the rest out either side of it, turn about) */
      var tx = tree === 0 ? V0 + 16 + irnd(VW0 - 32) : (tree & 1 ? 16 + irnd(V0 - 32) : V1 + 16 + irnd(gw - V1 - 32)), clear = true;
      if (pondOK && tx > x0 - 10 && tx < x1 + 10) continue;
      for (k = 0; k < huts.length; k++) if (tx > huts[k] - 14 && tx < huts[k] + hutW + 14) clear = false;
      for (k = 0; k < wild.length; k++) if (tx > wild[k][0] - 10 && tx < wild[k][1] + 10) clear = false;
      for (k = 0; k < trees.length; k++) if (Math.abs(tx - trees[k]) < 30) clear = false;   /* (nor on top of another) */
      if (!clear) continue;
      var ty = top[tx];
      for (y = ty - 22; y < ty; y++) for (dx = 0; dx < 3; dx++) m[y * gw + tx + dx] = MAT.WOOD;
      for (dy = -8; dy <= 8; dy++) for (dx = -13; dx <= 15; dx++) {
        if ((dx - 1) * (dx - 1) / 196 + dy * dy / 64 < 1 + Math.random() * 0.25 && ty - 26 + dy >= 0 && tx + dx >= 0 && tx + dx < gw)
          m[(ty - 26 + dy) * gw + tx + dx] = MAT.PLANT;
      }
      trees.push(tx);
      break;
    }
  }
  for (var i = 0; i < m.length; i++) g.sh[i] = irnd(256);
  heatReset(g);
  /* and the villagers */
  g.peasants.length = 0; g.ghosts.length = 0; g.held = null;
  /* (a new valley counts its own villagers, and waits a while for its first visitors) */
  g.popGoal = null; g.arriveT = 0; g.arriveDue = null; g.duckArriveT = null;
  for (k = 0; k < 7; k++) {
    for (tries = 0; tries < 20; tries++) {
      x = V0 + 6 + irnd(VW0 - 12);
      if (pondOK && x > x0 - 3 && x < x1 + 3) continue;
      y = top[x] - 1;
      while (y > 10 && SOLID[m[y * gw + x]]) y--;
      peasantSpawn(g, x + 0.5, y, true);
      break;
    }
  }
  /* one of them gets a house. the other hut is empty: somebody will move in. neither has a door yet, or a bed */
  if (huts.length) {
    var owner = peasantSpawn(g, huts[0] + hutW / 2, top[huts[0] + 2] - 1, true);
    huts.forEach(function (hx, n) { bHut(g, hx, hutW, top[hx + 2], 15, n ? null : owner, roofs[n]); });
  }
  seasonRooms(g);
  /* and some ducks on the pond */
  duckPond(g, pondOK ? [x0, x1, L] : null);
  /* and one of them has noticed you */
  if (g.peasants.length) g.helloP = g.peasants[irnd(g.peasants.length)];
  if (MEADOWS && gw > VIEW_GW) meadowWild(g, top, V0, V1, trees);
  g.helloT = 280;
  vRangeSet(g);
}

/* -------------------------------------------------------------------
   7. THE VILLAGE'S RANGE: in a valley wider than the screen, the span
      the village thinks of as its own. somewhere new for a field, a mine,
      a great work, and wherever somebody walks in from, or a falling
      star comes down, is in it. it is everything they have built (or
      mean to), and a good stretch either side, so it grows as they do.
      in a valley one screen wide it is the whole valley, always
   ------------------------------------------------------------------- */
var R_MARGIN = 96;
function vRangeSet(g: Game) {
  var gw = g.gw, lo = 1e9, hi = -1, k, s;
  if (gw <= VIEW_GW) { g.vrange = { x0: 0, x1: gw - 1 }; return g.vrange; }
  for (k = 0; k < g.sites.length; k++) { s = g.sites[k]; if (s.x0 == null || s.x1 == null) continue; lo = Math.min(lo, s.x0); hi = Math.max(hi, s.x1); }
  if (hi < 0) { lo = (gw - VIEW_GW) >> 1; g.vrange = { x0: lo, x1: lo + VIEW_GW - 1 }; return g.vrange; }   /* (nobody has built anything: the middle screen) */
  lo -= R_MARGIN; hi += R_MARGIN;
  if (hi - lo + 1 < VIEW_GW) { var mid = (lo + hi) / 2; lo = Math.round(mid - VIEW_GW / 2); hi = lo + VIEW_GW - 1; }
  if (lo < 0) { hi = Math.min(gw - 1, hi - lo); lo = 0; }
  if (hi > gw - 1) { lo = Math.max(0, lo - (hi - gw + 1)); hi = gw - 1; }
  g.vrange = { x0: lo, x1: hi };
  return g.vrange;
}
function vRange(g: Game) { return g.vrange || vRangeSet(g); }
/* the range's bounds, as a loop over the whole valley had them: x from rLo(g, a) while x < rHi(g, b) is, in a valley
   one screen wide, x from a while x < g.gw - b */
function rLo(g: Game, m) { return vRange(g).x0 + m; }
function rHi(g: Game, m) { return vRange(g).x1 + 1 - m; }
function rMid(g: Game) { var r = vRange(g); return (r.x0 + r.x1 + 1) / 2; }
/* a column anywhere in the range: irnd(g.gw), in a valley one screen wide */
function rCol(g: Game) { var r = vRange(g); return r.x0 + irnd(r.x1 - r.x0 + 1); }
function rSpan(g: Game) { var r = vRange(g); return r.x1 - r.x0 + 1; }
