/* =====================================================================
   PLEASAND  --  sky.ts

   The whole backdrop is painted into g.bg once, at one pixel per cell.
   Panning, looking through a ladder and heat haze all read the same
   picture. Only the points of the twinkling stars change each frame.
   ===================================================================== */
"use strict";

var SKY_MOON = null;   /* where to plant the flag (heavens.ts) */
var SKY_DUSK = rampTable([[0, [9, 15, 44]], [24, [26, 37, 83]], [47, [65, 69, 134]],
                          [65, [149, 91, 156]], [82, [244, 139, 137]], [96, [255, 193, 139]]], 0, GH, 1);

/* The disc, with a bright shoulder and a few overlapping seas. Keep the
   soft light local to the moon, even in a very wide valley. */
function skyMoon(bg: Uint32Array, w: number, mx: number, my: number, r: number) {
  var cream = hex32("#fff9d6"), gold = hex32("#ffdfa1"), sea = hex32("#ecc69c"), glow = hex32("#ffcd9c");
  for (var y = 0; y <= my + 45; y++) for (var x = Math.max(0, mx - 45); x <= Math.min(w - 1, mx + 45); x++) {
    var i = y * w + x, u = x - mx, v = y - my, d = Math.sqrt(u * u + v * v);
    if (d < r) {
      var c = (u + 2) * (u + 2) + (v + 2) * (v + 2) < r * r ? cream : gold;
      if ((u + 4) ** 2 + (v - 1) ** 2 < 7 || (u + 2) ** 2 + (v - 3) ** 2 < 4 ||
          (u - 3) ** 2 + (v + 4) ** 2 < 3 || (u - 5) ** 2 + (v - 2) ** 2 < 2) c = blend32(c, sea, 0.62);
      bg[i] = d > r - 1 ? cream : c;
    } else if (d < 45) {
      bg[i] = blend32(bg[i], glow, 0.36 * (1 - d / 45) ** 2 + 0.25 * Math.max(0, 1 - (d - r) / 5));
    }
  }
}

/* Long thin banks of cloud, with the last light underneath. The moving
   rain cloud and its drops are drawn separately, in game.ts. */
function skyClouds(bg: Uint32Array, w: number, roll: () => number) {
  var shade = hex32("#614582"), light = hex32("#ffb39e");
  for (var start = -40; start < w; start += 22 + Math.floor(roll() * 48)) {
    var y = 37 + Math.floor(roll() * 44), len = 17 + Math.floor(roll() * 57);
    var f = (y - 26) / 100;
    for (var k = 0; k < 8; k++) {
      var x = start + Math.floor(roll() * len), row = y + Math.floor(roll() * 5);
      var end = Math.min(w, x + 3 + Math.floor(roll() * len * 0.6));
      for (; x < end; x++) if (x >= 0) {
        var i = row * w + x;
        bg[i] = blend32(bg[i], row >= y + 3 ? light : shade, f * (row >= y + 3 ? 0.54 : 0.85));
      }
    }
  }
}

/* A broken skyline, made by adding successively shorter, lower ridges. */
function skyRidge(w: number, roll: () => number, level: number, height: number, span: number) {
  var ridge = new Float32Array(w).fill(level);
  for (; span >= 2; span >>= 1, height *= 0.55) {
    var a = roll() * 2 - 1;
    for (var x = -Math.floor(roll() * span); x < w; x += span) {
      var b = roll() * 2 - 1;
      for (var j = Math.max(0, x); j < Math.min(w, x + span); j++) ridge[j] += height * lerp(a, b, (j - x) / span);
      a = b;
    }
  }
  return ridge;
}

function skyPeaks(bg: Uint32Array, w: number, roll: () => number) {
  var far = skyRidge(w, roll, 85, 10, 23), ridge = skyRidge(w, roll, 88, 21, 41);
  var haze = hex32("#b579a2"), shadow = hex32("#444274"), sun = hex32("#916494");
  var snow = hex32("#f9b9af"), blue = hex32("#9685bb");
  for (var x = 0; x < w; x++) {
    var top = Math.round(ridge[x]), line = 78 + 3 * Math.sin(x * 0.22) + roll() * 4;
    for (var y = Math.round(far[x]); y < top; y++) bg[y * w + x] = blend32(haze, snow, clamp((92 - y) / 50, 0, 1));
    for (y = top; y < 132; y++) {
      /* Trace each face obliquely down from the crest. */
      var u = Math.min(w - 1, x + ((y - top) >> 1)), slope = ridge[Math.max(0, u - 4)] - ridge[Math.min(w - 1, u + 2)];
      var lit = slope > 1, cap = y < line && y - top < 5 + slope + 2 * Math.sin(1.7 * u);
      var c = cap ? (lit ? snow : blue) : blend32(shadow, sun, clamp(0.25 + slope * 0.15, 0, 1));
      bg[y * w + x] = blend32(c, haze, clamp((y - 74) / 38, 0, 1));
    }
  }
}

/* Two lines of firs, each with its own colour of mist. */
function skyForest(bg: Uint32Array, w: number, roll: () => number, level: number, size: number, ink: number, mist: number) {
  var ridge = skyRidge(w, roll, level, 10, 52), colours = new Uint32Array(GH);
  for (var y = 0; y < GH; y++) colours[y] = blend32(ink, mist, clamp((y - level + 8) / 29, 0, 1));
  for (var x = 0; x < w; x++) {
    for (y = Math.round(ridge[x]); y < GH; y++) bg[y * w + x] = colours[y];
  }
  for (x = 0; x < w; x += 2 + Math.floor(roll() * size * 0.6)) {
    var h = Math.round(size * (0.3 + 0.7 * roll())), tip = Math.round(ridge[x]) - h;
    var tier = h < 10 ? 3 : 4;
    for (var j = 0; j < h; j++) {
      var r = Math.floor(j * 0.22 + (j % tier) * 0.36);
      y = tip + j;
      bg.fill(colours[y], y * w + Math.max(0, x - r), y * w + Math.min(w, x + r + 1));
    }
  }
}

function gameSky(g: Game) {
  var w = g.gw, bg = g.bg = new Uint32Array(w * GH), ph = Math.random() * 10;
  var mx = ((w - VIEW_GW) >> 1) + Math.round(VIEW_GW * (0.65 + Math.random() * 0.25)), my = 26, mr = 9;
  SKY_MOON = { x: mx, y: my, r: mr };
  var roll = rngMake(Math.floor(ph * 1e8)).random;
  for (var y = 0; y < GH; y++) bg.fill(SKY_DUSK[y], y * w, (y + 1) * w);
  skyMoon(bg, w, mx, my, mr);

  /* The observatory names these stars. Keep the original horizon test
     and dice order so the same seed still makes the same village. */
  g.stars = [];
  for (var s = 0, ns = 150 * w / VIEW_GW; s < ns; s++) {
    var x = irnd(w); y = irnd(Math.floor(GH * 0.55));
    var far = GH * 0.48 + Math.sin(x * 0.03 + ph) * 12 + Math.sin(x * 0.011 + ph * 3) * 18;
    if (y > far - 1 || Math.abs(x - mx) < mr + 2 && Math.abs(y - my) < mr + 2) continue;
    var i = y * w + x, b = 0.35 + Math.random() * 0.65, col = rgb32([200 + irnd(55), 210 + irnd(45), 255], 1);
    var twinkle = Math.random() < 0.3;
    if (twinkle) g.stars.push({ i: i, b: b, p: Math.random() * 6.28, s: 1 + Math.random() * 3 });
    var f = b * b * clamp((79 - y) / 37, 0, 1);
    bg[i] = blend32(bg[i], col, f * (twinkle ? 0.28 : 1));
    if (f > 0.91 && x > 0 && x < w - 1 && y > 0) {
      for (var j of [i - 1, i + 1, i - w, i + w]) bg[j] = blend32(bg[j], col, 0.32);
    }
  }
  skyClouds(bg, w, roll);
  skyPeaks(bg, w, roll);
  skyForest(bg, w, roll, 106, 8, hex32("#42416f"), hex32("#72608a"));
  skyForest(bg, w, roll, 125, 18, hex32("#1e2147"), hex32("#0c1026"));
}

/* Add light to the rendered sky so a fading star never leaves a black
   hole. Leave occupied cells and the cached backdrop alone. */
var SKY_STAR = hex32("#fff5db");
function skyTwinkle(g: Game, x0: number, x1: number) {
  for (var k = 0; k < g.stars.length; k++) {
    var st = g.stars[k], i = st.i, x = i % g.gw;
    if (x < x0 || x >= x1 || g.m[i] !== MAT.EMPTY) continue;
    var b = st.b * clamp((70 - Math.floor(i / g.gw)) / 30, 0, 1);
    g.px[i] = blend32(g.px[i], SKY_STAR, b * (0.45 + 0.45 * Math.sin(g.t * st.s + st.p)));
  }
}
