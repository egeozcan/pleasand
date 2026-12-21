/* =====================================================================
   PLEASAND  --  harness/png.js

   render the valley as a PNG without a browser or a canvas, using the
   game's own drawWorld(). zero dependencies (just node's zlib).

   drawing rolls the side dice (RNG_SIDE) and puts their state back when
   it is done, so taking a picture never moves the simulation's dice,
   hash or stateHash.
   ===================================================================== */
"use strict";
var fs = require("fs");
var zlib = require("zlib");

var PNG_SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

var CRC_TABLE = (function () {
  var t = new Uint32Array(256), k, b, c;
  for (k = 0; k < 256; k++) {
    c = k;
    for (b = 0; b < 8; b++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[k] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  var r = 0xffffffff, i;
  for (i = 0; i < buf.length; i++) r = CRC_TABLE[(r ^ buf[i]) & 255] ^ (r >>> 8);
  return (r ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  var len = Buffer.alloc(4), td = Buffer.concat([Buffer.from(type, "ascii"), data]), crc = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}

/* encode an RGB (3 bytes/px) or RGBA (4 bytes/px) buffer as a PNG.
   rows use PNG Sub filtering (type 1), which compresses scaled pixel art well */
function encode(pixels, width, height, channels) {
  var w = Math.floor(width), h = Math.floor(height);
  if (!isFinite(w) || !isFinite(h) || w < 1 || h < 1) throw new Error("png: width and height must be positive integers");
  var ch = channels == null ? (pixels.length === w * h * 4 ? 4 : 3) : channels;
  if (ch !== 3 && ch !== 4) throw new Error("png: channels must be 3 (RGB) or 4 (RGBA)");
  var stride = w * ch;
  if (pixels.length < stride * h) throw new Error("png: pixel buffer too small");

  var raw = Buffer.alloc((stride + 1) * h), y, x, si, di;
  for (y = 0; y < h; y++) {
    si = y * stride;
    di = y * (stride + 1);
    raw[di] = 1;   /* Sub filter */
    for (x = 0; x < ch; x++) raw[di + 1 + x] = pixels[si + x];
    for (x = ch; x < stride; x++) raw[di + 1 + x] = (pixels[si + x] - pixels[si + x - ch]) & 255;
  }

  var ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;                    /* 8 bits per channel */
  ihdr[9] = ch === 4 ? 6 : 2;     /* RGBA or RGB */
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

  return Buffer.concat([
    PNG_SIG,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", zlib.deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0))
  ]);
}

function clampInt(v, lo, hi) {
  v = Math.round(v);
  return v < lo ? lo : (v > hi ? hi : v);
}

/* box-downsample a Uint32Array RGBA glow layer by 2x into packed RGB Float32Array */
function glowHalfFromU32(gpx, gw, gh) {
  var w2 = Math.ceil(gw / 2), h2 = Math.ceil(gh / 2);
  var out = new Float32Array(w2 * h2 * 3);
  var y2, x2, sy0, sy1, sx0, sx1, c00, c10, c01, c11, o = 0;
  for (y2 = 0; y2 < h2; y2++) {
    sy0 = y2 * 2;
    sy1 = sy0 + 1 < gh ? sy0 + 1 : sy0;
    var r0 = sy0 * gw, r1 = sy1 * gw;
    for (x2 = 0; x2 < w2; x2++) {
      sx0 = x2 * 2;
      sx1 = sx0 + 1 < gw ? sx0 + 1 : sx0;
      c00 = gpx[r0 + sx0]; c10 = gpx[r0 + sx1];
      c01 = gpx[r1 + sx0]; c11 = gpx[r1 + sx1];
      out[o++] = ((c00 & 255) + (c10 & 255) + (c01 & 255) + (c11 & 255)) * 0.25;
      out[o++] = (((c00 >>> 8) & 255) + ((c10 >>> 8) & 255) + ((c01 >>> 8) & 255) + ((c11 >>> 8) & 255)) * 0.25;
      out[o++] = (((c00 >>> 16) & 255) + ((c10 >>> 16) & 255) + ((c01 >>> 16) & 255) + ((c11 >>> 16) & 255)) * 0.25;
    }
  }
  return { data: out, w: w2, h: h2 };
}

/* box-downsample an RGB Float32Array by 2x */
function glowHalfFromF32(src, sw, sh) {
  var w2 = Math.ceil(sw / 2), h2 = Math.ceil(sh / 2);
  var out = new Float32Array(w2 * h2 * 3);
  var y2, x2, sy0, sy1, sx0, sx1, o = 0;
  for (y2 = 0; y2 < h2; y2++) {
    sy0 = y2 * 2;
    sy1 = sy0 + 1 < sh ? sy0 + 1 : sy0;
    var r0 = sy0 * sw, r1 = sy1 * sw;
    for (x2 = 0; x2 < w2; x2++) {
      sx0 = x2 * 2;
      sx1 = sx0 + 1 < sw ? sx0 + 1 : sx0;
      var i00 = (r0 + sx0) * 3, i10 = (r0 + sx1) * 3;
      var i01 = (r1 + sx0) * 3, i11 = (r1 + sx1) * 3;
      out[o++] = (src[i00] + src[i10] + src[i01] + src[i11]) * 0.25;
      out[o++] = (src[i00 + 1] + src[i10 + 1] + src[i01 + 1] + src[i11 + 1]) * 0.25;
      out[o++] = (src[i00 + 2] + src[i10 + 2] + src[i01 + 2] + src[i11 + 2]) * 0.25;
    }
  }
  return { data: out, w: w2, h: h2 };
}

function resolveCrop(h, opts) {
  var g = h.g, gw = g.gw, gh = g.gh;
  var rx, ry, rw, rh;
  if (Array.isArray(opts.crop)) {
    if (opts.crop.length !== 4) throw new Error("png: crop must be [x, y, w, h]");
    rx = Number(opts.crop[0]); ry = Number(opts.crop[1]);
    rw = Number(opts.crop[2]); rh = Number(opts.crop[3]);
    if (!isFinite(rx) || !isFinite(ry) || !isFinite(rw) || !isFinite(rh)) throw new Error("png: crop values must be numbers");
    var cx = clampInt(rx, 0, gw - 1), cy = clampInt(ry, 0, gh - 1);
    return { x: cx, y: cy, w: clampInt(rw, 1, gw - cx), h: clampInt(rh, 1, gh - cy) };
  }
  if (opts.x != null || opts.y != null || opts.w != null || opts.h != null) {
    rx = opts.x == null ? 0 : Number(opts.x);
    ry = opts.y == null ? 0 : Number(opts.y);
    if (!isFinite(rx) || !isFinite(ry)) throw new Error("png: x and y must be numbers");
    var x0 = clampInt(rx, 0, gw - 1), y0 = clampInt(ry, 0, gh - 1);
    rw = opts.w == null ? (gw - x0) : Number(opts.w);
    rh = opts.h == null ? (gh - y0) : Number(opts.h);
    if (!isFinite(rw) || !isFinite(rh)) throw new Error("png: w and h must be numbers");
    return { x: x0, y: y0, w: clampInt(rw, 1, gw - x0), h: clampInt(rh, 1, gh - y0) };
  }
  if (opts.view) {
    var scrW = h._eval("typeof SCR_GW !== 'undefined' ? SCR_GW : VIEW_GW");
    var maxCam = Math.max(0, gw - scrW);
    var cam = clampInt(g.camX || 0, 0, maxCam);
    return { x: cam, y: 0, w: Math.min(scrW, gw - cam), h: gh };
  }
  return { x: 0, y: 0, w: gw, h: gh };
}

/* render the current state of harness h to a PNG Buffer plus metadata */
function render(h, opts) {
  if (typeof opts === "number") opts = { scale: opts };
  opts = opts || {};
  var g = h.g, gw = g.gw, gh = g.gh;

  var scale = opts.scale == null ? 2 : Number(opts.scale);
  if (!isFinite(scale) || scale < 1 || scale > 16 || Math.floor(scale) !== scale) {
    throw new Error("png: scale must be an integer from 1 to 16, got " + JSON.stringify(opts.scale));
  }

  var crop = resolveCrop(h, opts);
  var thermal = opts.thermal != null ? (opts.thermal ? 1 : 0)
    : opts.mode === "heat" ? 1
    : opts.mode === "mat" ? 0
    : (g.thermal ? 1 : 0);
  var wantGlow = opts.glow !== false && !thermal;

  /* call drawWorld(g, true) without perturbing the simulation's dice, side dice, thermal flag or g keys */
  var hadThermal = Object.prototype.hasOwnProperty.call(g, "thermal");
  var prevThermal = g.thermal;
  var hadMcave = Object.prototype.hasOwnProperty.call(g, "mcave");
  var hasSide = h._eval("typeof RNG_SIDE !== 'undefined' && RNG_SIDE !== null");
  var sideObj = hasSide ? h._eval("RNG_SIDE") : null;
  var savedSide = sideObj ? sideObj.state : 0;
  var savedRng = h.rng();
  var hot = 0;

  try {
    if (!g.bg || g.bg.length !== gw * gh) {
      if (h._eval("typeof gameSkyOwn === 'function'")) h._eval("gameSkyOwn(g)");
    }
    if (hadThermal || thermal) g.thermal = thermal;
    if (hasSide) {
      hot = h._eval("rngSide(function () { return drawWorld(g, true); })()");
    } else {
      hot = h._eval("drawWorld(g, true)");
    }
  } finally {
    if (hadThermal) g.thermal = prevThermal;
    else delete g.thermal;
    if (sideObj) sideObj.state = savedSide;
    else h.setRng(savedRng);
    if (!hadMcave) delete g.mcave;
  }

  var px = g.px, gpx = g.gpx;
  var W = crop.w * scale, H = crop.h * scale;
  var rgb = new Uint8Array(W * H * 3);
  var doGlow = !!(wantGlow && gpx && (hot > 0 || g.np > 0));
  var x, y, ox, oy, cx, cy, col, di, r, gg, b;

  if (!doGlow) {
    for (cy = 0; cy < crop.h; cy++) {
      var srcRow = (crop.y + cy) * gw + crop.x;
      for (cx = 0; cx < crop.w; cx++) {
        col = px[srcRow + cx];
        r = col & 255; gg = (col >>> 8) & 255; b = (col >>> 16) & 255;
        var baseY = cy * scale, baseX = cx * scale;
        for (oy = 0; oy < scale; oy++) {
          di = ((baseY + oy) * W + baseX) * 3;
          for (ox = 0; ox < scale; ox++) {
            rgb[di++] = r; rgb[di++] = gg; rgb[di++] = b;
          }
        }
      }
    }
  } else {
    var g2 = glowHalfFromU32(gpx, gw, gh);
    var g4 = glowHalfFromF32(g2.data, g2.w, g2.h);
    var d2 = g2.data, w2 = g2.w, h2 = g2.h;
    var d4 = g4.data, w4 = g4.w, h4 = g4.h;
    var invScale = 1 / scale;

    /* precompute x sampling coordinates for g2 and g4 across the output row */
    var x20 = new Int32Array(W), x21 = new Int32Array(W), tx2 = new Float32Array(W);
    var x40 = new Int32Array(W), x41 = new Int32Array(W), tx4 = new Float32Array(W);
    var srcCol = new Int32Array(W);
    for (x = 0; x < W; x++) {
      var gx = crop.x + (x + 0.5) * invScale;
      srcCol[x] = crop.x + ((x / scale) | 0);
      var fx2 = gx * 0.5 - 0.5;
      if (fx2 < 0) fx2 = 0; else if (fx2 > w2 - 1) fx2 = w2 - 1;
      var i2 = fx2 | 0;
      x20[x] = i2; x21[x] = i2 + 1 < w2 ? i2 + 1 : i2; tx2[x] = fx2 - i2;

      var fx4 = gx * 0.25 - 0.5;
      if (fx4 < 0) fx4 = 0; else if (fx4 > w4 - 1) fx4 = w4 - 1;
      var i4 = fx4 | 0;
      x40[x] = i4; x41[x] = i4 + 1 < w4 ? i4 + 1 : i4; tx4[x] = fx4 - i4;
    }

    di = 0;
    for (y = 0; y < H; y++) {
      var gy = crop.y + (y + 0.5) * invScale;
      var sRow = (crop.y + ((y / scale) | 0)) * gw;

      var fy2 = gy * 0.5 - 0.5;
      if (fy2 < 0) fy2 = 0; else if (fy2 > h2 - 1) fy2 = h2 - 1;
      var j20 = fy2 | 0, j21 = j20 + 1 < h2 ? j20 + 1 : j20, ty2 = fy2 - j20;
      var r20 = j20 * w2, r21 = j21 * w2;
      var wy20 = 1 - ty2, wy21 = ty2;

      var fy4 = gy * 0.25 - 0.5;
      if (fy4 < 0) fy4 = 0; else if (fy4 > h4 - 1) fy4 = h4 - 1;
      var j40 = fy4 | 0, j41 = j40 + 1 < h4 ? j40 + 1 : j40, ty4 = fy4 - j40;
      var r40 = j40 * w4, r41 = j41 * w4;
      var wy40 = 1 - ty4, wy41 = ty4;

      for (x = 0; x < W; x++) {
        col = px[sRow + srcCol[x]];
        r = col & 255; gg = (col >>> 8) & 255; b = (col >>> 16) & 255;

        var u2 = tx2[x], wx20 = 1 - u2, wx21 = u2;
        var a200 = (r20 + x20[x]) * 3, a210 = (r20 + x21[x]) * 3;
        var a201 = (r21 + x20[x]) * 3, a211 = (r21 + x21[x]) * 3;
        var w200 = wx20 * wy20, w210 = wx21 * wy20, w201 = wx20 * wy21, w211 = wx21 * wy21;
        var r2 = d2[a200] * w200 + d2[a210] * w210 + d2[a201] * w201 + d2[a211] * w211;
        var g2v = d2[a200 + 1] * w200 + d2[a210 + 1] * w210 + d2[a201 + 1] * w201 + d2[a211 + 1] * w211;
        var b2 = d2[a200 + 2] * w200 + d2[a210 + 2] * w210 + d2[a201 + 2] * w201 + d2[a211 + 2] * w211;

        var u4 = tx4[x], wx40 = 1 - u4, wx41 = u4;
        var a400 = (r40 + x40[x]) * 3, a410 = (r40 + x41[x]) * 3;
        var a401 = (r41 + x40[x]) * 3, a411 = (r41 + x41[x]) * 3;
        var w400 = wx40 * wy40, w410 = wx41 * wy40, w401 = wx40 * wy41, w411 = wx41 * wy41;
        var r4 = d4[a400] * w400 + d4[a410] * w410 + d4[a401] * w401 + d4[a411] * w411;
        var g4v = d4[a400 + 1] * w400 + d4[a410 + 1] * w410 + d4[a401 + 1] * w401 + d4[a411 + 1] * w411;
        var b4 = d4[a400 + 2] * w400 + d4[a410 + 2] * w410 + d4[a401 + 2] * w401 + d4[a411 + 2] * w411;

        r += (r2 * 0.45 + r4 * 0.8 + 0.5) | 0;
        gg += (g2v * 0.45 + g4v * 0.8 + 0.5) | 0;
        b += (b2 * 0.45 + b4 * 0.8 + 0.5) | 0;
        rgb[di++] = r > 255 ? 255 : r;
        rgb[di++] = gg > 255 ? 255 : gg;
        rgb[di++] = b > 255 ? 255 : b;
      }
    }
  }

  var buffer = encode(rgb, W, H, 3);
  return {
    buffer: buffer,
    bytes: buffer.length,
    width: W,
    height: H,
    crop: crop,
    scale: scale,
    thermal: !!thermal,
    glow: doGlow,
    tick: h.ticks,
    sandTick: g.tick
  };
}

/* write the PNG to `file` (and return metadata), or return the PNG Buffer when `file` is omitted */
function exportPng(h, file, opts) {
  if (file != null && typeof file !== "string") {
    opts = file;
    file = null;
  }
  var res = render(h, opts);
  if (!file) return res.buffer;
  fs.writeFileSync(file, res.buffer);
  return {
    path: file,
    bytes: res.bytes,
    width: res.width,
    height: res.height,
    crop: res.crop,
    scale: res.scale,
    thermal: res.thermal,
    glow: res.glow,
    tick: res.tick,
    sandTick: res.sandTick
  };
}

module.exports = { encode: encode, render: render, exportPng: exportPng };
