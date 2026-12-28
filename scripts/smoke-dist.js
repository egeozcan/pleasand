#!/usr/bin/env node
/* =====================================================================
   PLEASAND  --  scripts/smoke-dist.js

   Headless Chromium smoke test against the built dist/ bundle (zero npm
   dependencies; uses Node 22 built-in http + WebSocket CDP). Verifies:
     1. Default /      : WASM active, ticks advance, non-zero pixels, 0 errors/warnings
     2. /?gl           : WebGL2 + WASM zero-copy active (#gl visible), ticks advance, non-zero pixels
     3. /?2d&js        : 2D JS fallback active, ticks advance, non-zero ImageData pixels
     4. /?desk         : load an older village in short desktop windows
     5. /?touch offline: cached title and game, Load Game opens an older village
   ===================================================================== */
"use strict";
var http = require("http"), fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");

var ROOT = path.join(__dirname, "..");
var DIST = path.join(ROOT, "dist");
var MIME = { ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".css": "text/css",
             ".webmanifest": "application/manifest+json", ".woff2": "font/woff2", ".webp": "image/webp",
             ".gif": "image/gif", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".map": "application/json" };

function findChrome() {
  if (process.env.CHROME_BIN && fs.existsSync(process.env.CHROME_BIN)) return process.env.CHROME_BIN;
  var cands = [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser"
  ];
  for (var i = 0; i < cands.length; i++) if (fs.existsSync(cands[i])) return cands[i];
  var pwDirs = [path.join(os.homedir(), "Library/Caches/ms-playwright"), path.join(os.homedir(), ".cache/ms-playwright")];
  for (var d = 0; d < pwDirs.length; d++) {
    if (!fs.existsSync(pwDirs[d])) continue;
    var ents = fs.readdirSync(pwDirs[d]).filter(function (e) { return e.indexOf("chromium-") === 0; }).sort().reverse();
    for (var e = 0; e < ents.length; e++) {
      var subs = [
        path.join(pwDirs[d], ents[e], "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"),
        path.join(pwDirs[d], ents[e], "chrome-mac/Chromium.app/Contents/MacOS/Chromium"),
        path.join(pwDirs[d], ents[e], "chrome-linux/chrome")
      ];
      for (var s = 0; s < subs.length; s++) if (fs.existsSync(subs[s])) return subs[s];
    }
  }
  throw new Error("smoke-dist: no Chrome/Chromium binary found (set CHROME_BIN)");
}

function serveDist() {
  return new Promise(function (resolve, reject) {
    var srv = http.createServer(function (req, res) {
      if (!req.url.startsWith("/pleasand/")) { res.writeHead(404); res.end(); return; }
      var urlPath = req.url.split("?")[0].slice("/pleasand".length);
      if (urlPath === "/") urlPath = "/index.html";
      var file = path.resolve(DIST, "." + urlPath);
      if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404); res.end("not found"); return;
      }
      res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
      fs.createReadStream(file).pipe(res);
    });
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", function () { resolve({ srv: srv, port: srv.address().port }); });
  });
}

function startChrome(bin, profileDir) {
  return new Promise(function (resolve, reject) {
    var args = [
      "--headless=new", "--no-sandbox", "--disable-gpu-sandbox", "--use-gl=angle", "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader", "--remote-debugging-port=0", "--user-data-dir=" + profileDir, "about:blank"
    ];
    var proc = cp.spawn(bin, args, { stdio: ["ignore", "pipe", "pipe"] });
    var buf = "", done = false;
    /* A fresh profile can take over 15 seconds to start on a busy CI runner.
       Keep the page and gameplay deadlines separate from browser startup. */
    var timer = setTimeout(function () {
      if (done) return;
      done = true;
      proc.kill("SIGKILL");
      reject(new Error("smoke-dist: Chrome failed to start within 45 seconds:\n" + buf));
    }, 45000);
    proc.stderr.on("data", function (chunk) {
      buf += chunk.toString("utf8");
      var m = /DevTools listening on (ws:\/\/[^\s]+)/.exec(buf);
      if (m && !done) { done = true; clearTimeout(timer); resolve({ proc: proc, wsUrl: m[1] }); }
    });
    proc.on("exit", function (code) {
      if (!done) { done = true; clearTimeout(timer); reject(new Error("smoke-dist: Chrome exited (" + code + "):\n" + buf)); }
    });
  });
}

function cdpConnect(wsUrl) {
  return new Promise(function (resolve, reject) {
    var ws = new WebSocket(wsUrl), nextId = 1, pending = new Map(), handlers = new Map();
    ws.addEventListener("open", function () {
      resolve({
        send: function (method, params, sessionId) {
          return new Promise(function (res, rej) {
            var id = nextId++;
            pending.set(id, { res: res, rej: rej });
            var msg = { id: id, method: method, params: params || {} };
            if (sessionId) msg.sessionId = sessionId;
            ws.send(JSON.stringify(msg));
          });
        },
        on: function (method, fn) { handlers.set(method, fn); },
        close: function () { ws.close(); }
      });
    });
    ws.addEventListener("error", function (e) { reject(new Error("CDP ws error: " + (e.message || e.type))); });
    ws.addEventListener("message", function (ev) {
      var msg = JSON.parse(String(ev.data));
      if (msg.id && pending.has(msg.id)) {
        var p = pending.get(msg.id); pending.delete(msg.id);
        if (msg.error) p.rej(new Error(msg.error.message || JSON.stringify(msg.error)));
        else p.res(msg.result);
      } else if (msg.method && handlers.has(msg.method)) {
        handlers.get(msg.method)(msg.params, msg.sessionId);
      }
    });
  });
}

function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

/* Run inside the built page after each resize. The headless game harness has no DOM menus. */
async function checkVillageMenus() {
  function rendered() { return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); }
  await rendered();
  var nav = document.getElementById("village-nav"), panel = document.getElementById("village-panel");
  var back = document.getElementById("village-back"), stage = document.getElementById("stage").getBoundingClientRect();
  var tabs = Array.from(nav.querySelectorAll("button"));
  if (tabs.map(t => t.dataset.page).join() !== "peasants,ducks,rip,needs,houses,ideas,wonders") throw Error("missing village page");
  if (nav.scrollWidth > nav.clientWidth || nav.scrollHeight > nav.clientHeight) throw Error("village counts overflow");
  function expectPage(page) {
    var active = nav.querySelectorAll('[aria-expanded="true"]');
    if (panel.hidden || active.length !== 1 || active[0].dataset.page !== page || PLEASAND.game().pop !== page)
      throw Error("wrong active page for " + page);
    var r = panel.getBoundingClientRect(), header = nav.getBoundingClientRect();
    if (r.x < header.x && stage.right - header.x >= r.width + 8) throw Error("village panel covers the picker");
    if (r.x < stage.x || r.right > stage.right || r.y < header.bottom || r.bottom > stage.bottom)
      throw Error("panel outside play area for " + page);
  }
  for (var tab of tabs) {
    var b = tab.getBoundingClientRect();
    if (document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.closest("button") !== tab) throw Error("covered village tab");
    tab.click(); expectPage(tab.dataset.page);
    if (!back.hidden) throw Error("unexpected Back on a top-level page");
  }
  var peasants = tabs[0];
  peasants.click();
  /* Live counts must fit without replacing the open page or stealing focus. */
  var game = PLEASAND.game(), person = game.peasants.find(p => !p.dead && p.state !== "space");
  var saved = [game.paused, game.rip, person.state];
  try {
    game.paused = 1; game.rip = 12345; person.state = "space";
    await rendered();
    expectPage("peasants");
    if (!peasants.getAttribute("aria-label").includes("IN SPACE") || tabs[2].textContent !== "RIP 12345" ||
        nav.scrollWidth > nav.clientWidth || document.activeElement.id !== "village-title") throw Error("live village counts or focus");
  } finally {
    [game.paused, game.rip, person.state] = saved;
  }
  panel.querySelector('[data-key="ducks"]').click(); expectPage("ducks");
  if (back.hidden) throw Error("no way back to Peasants");
  back.click(); expectPage("peasants");
  if (document.activeElement.dataset.key !== "ducks") throw Error("lost focus on Back");
  panel.querySelector('[data-key="ducks"]').click();
  peasants.click(); expectPage("peasants");
  document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  if (!panel.hidden || nav.querySelector('[aria-expanded="true"]') || document.activeElement !== peasants) throw Error("Escape lost focus");
}

/* Exercise the actual canvas hit area, pointer capture and a zoomed one-cell
   edit in the production bundle. The game exposes its state but no editor API. */
async function checkBlueprints(cdp, sid, relayOnly) {
  async function run(fn) {
    var r = await cdp.send("Runtime.evaluate", {
      expression: "(" + fn + ")()", awaitPromise: true, returnByValue: true
    }, sid);
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception.description);
    return r.result.value;
  }
  async function click({ x, y }) {
    for (var type of ["mousePressed", "mouseReleased"])
      await cdp.send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 }, sid);
  }
  if (relayOnly) {
    await click(await run(() => {
      var g = PLEASAND.game(), r = document.getElementById("cv").getBoundingClientRect();
      var hit = g.hdrHit.find(h => h.key === "plans");
      if (hit) return { x: r.left + (hit.x0 + hit.x1) / 2 * r.height / 410, y: r.top + 7 * r.height / 410 };
      /* PLANS is third in the last row upright, or just above Save/Load sideways. */
      return r.width < r.height ? { x: r.left + r.width * 2.5 / 7, y: r.bottom - r.height * .035 } :
        { x: r.left + r.height * 56 / 410, y: r.top + r.height * .8 };
    }));
    var preview = await run(async () => {
      var el = id => document.getElementById("bp-" + id), g = PLEASAND.game(), tick = g.tick;
      function visible(id) {
        var b = el(id), r = b.getBoundingClientRect();
        if (r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight ||
            !b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))) throw Error("unreachable " + id);
      }
      var count = g.blueprints?.length || 0;
      visible("relay"); el("relay").click();
      el("gap").value = "9"; el("gap").dispatchEvent(new Event("change"));
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      ["copies", "gap", "spark", "back", "stamp", "finish"].forEach(visible);
      if (tick !== g.tick || (g.blueprints?.length || 0) !== count || !el("message").textContent.includes("75 wide") ||
          el("ghost").getBoundingClientRect().bottom > el("actions").getBoundingClientRect().top + 1)
        throw Error("relay preview changed the village or covered the field");
      var r = el("ghost").getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 10, left: r.left, count };
    });
    await click({ x: preview.left + 4, y: preview.y });
    await run(() => {
      if (!document.getElementById("bp-stamp").disabled) throw Error("offscreen chain allowed");
    });
    await click(preview);
    var count = await run(() => {
      var el = id => document.getElementById("bp-" + id), g = PLEASAND.game();
      el("stamp").click();
      if (!el("message").textContent.includes("Stamped")) throw Error("relay did not stamp");
      el("back").click();
      if (el("name").value !== "Steam relay") throw Error("no editable copy");
      el("place").click();
      if (el("gap").value !== "9" || el("copies").value !== "6") throw Error("lost relay settings");
      return g.blueprints.length;
    });
    if (count !== preview.count + 1) throw Error("wrong number of relay copies");
    for (var type of ["keyDown", "keyUp"])
      await cdp.send("Input.dispatchKeyEvent", { type, key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 }, sid);
    await run(async () => {
      var g = PLEASAND.game(), tick = g.tick;
      for (var i = 0; i < 30 && g.tick === tick; i++) await new Promise(requestAnimationFrame);
      if (g.down || document.getElementById("blueprints").open) throw Error("relay captured input");
      if (g.tick === tick) throw Error("village did not resume after cancelling placement");
    });
    return;
  }
  await click(await run(() => {
    /* Start a slow village drop. Its reader must be discarded even if
       it finishes after Done. A stale parse would post a load error. */
    var file = new File([], "delayed.json");
    file.text = () => new Promise(resolve => { window.finishVillageRead = resolve; });
    var drop = new Event("drop");
    drop.dataTransfer = { files: [file] };
    window.dispatchEvent(drop);
    var hit = PLEASAND.game().hdrHit.find(h => h.key === "plans");
    var box = document.getElementById("cv").getBoundingClientRect();
    return { x: box.left + (hit.x0 + hit.x1) / 2 * box.height / 410, y: box.top + 7 * box.height / 410 };
  }));
  await click(await run(() => {
    if (!document.getElementById("blueprints").open) throw Error("PLANS did not open");
    document.getElementById("bp-new").click();
    document.getElementById("bp-in").click();
    document.getElementById("bp-name").focus();
    var box = document.getElementById("bp-grid").getBoundingClientRect();
    return { x: box.left + box.width / 2 + 3, y: box.top + box.height / 2 + 3 };
  }));
  await run(async () => {
    var g = PLEASAND.game(), tick = g.tick, p = g.blueprints[0], el = id => document.getElementById("bp-" + id);
    if (!p.cells[528] || p.cells.filter(Boolean).length !== 1) throw Error("wrong blueprint pixel");
    document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true }));
    if (p.cells.some(Boolean) || !el("place").disabled) throw Error("undo left ink");
    el("redo").click();
    g.camT = g.camX = g.camI = g.gw - 272;
    var right = g.camI;
    el("place").click();
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    if (g.camI !== right) throw Error("preview moved the camera");
    if (tick !== g.tick || el("stamp").disabled || el("ghost").width < 1) throw Error("placement preview failed");
    el("stamp").click();
    var i = Math.floor(g.gh / 2) * g.gw + g.camI + Math.floor(el("ghost").width / 2);
    if (g.m[i] !== p.cells[528]) throw Error("stamp missed target");
    el("finish").click();
    if (g.camI !== right) throw Error("leaving placement moved the camera");
    var last = g.feed.at(-1);
    window.finishVillageRead("invalid JSON");
    await Promise.resolve();
    if (g.feed.at(-1) !== last) throw Error("stale village file processed after editing");
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "r", repeat: true }));
    if (g.blueprints?.[0] !== p) throw Error("held editor key reset the village");
    if (document.getElementById("blueprints").open || g.down) throw Error("editor left input captured");
  });
}

/* Run a saved Pearl Mill on the built page. The production optimiser can remove
   unused random draws even when the source and WebAssembly pass every test. */
async function checkTidePool(cdp, sid, modeName) {
  var h = require("../harness").open({ seed: 7, gw: 272 }), w = h.game;
  h.key("c"); h.g.peasants = []; h.g.ducks = [];
  for (var [name, x] of [["pearl-mill", 65], ["fountain-garden", 105], ["pumice-roadworks", 145]]) {
    var file = path.join(ROOT, "docs/tide-pool", name + ".blueprint.json");
    var plan = w.blueprintImport(fs.readFileSync(file, "utf8"));
    var error = w.blueprintStamp(h.g, w.blueprintInk(plan), { x, y: 45 }, true);
    if (error) throw Error(error);
  }
  h.step(300); h.g.paused = 1;
  async function resume(text) {
    var g = PLEASAND.game(), drop = new Event("drop");
    drop.dataTransfer = { files: [new File([text], "tide-pool.json")] };
    window.dispatchEvent(drop);
    for (var n = 0; n < 120 && !(g.paused && g.tick === 300); n++) await new Promise(requestAnimationFrame);
    if (!g.paused || g.tick !== 300) throw Error("Tide Pool save did not load");
    for (var i = 0; i < 60; i++) {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "." }));
      window.dispatchEvent(new KeyboardEvent("keyup", { key: "." }));
    }
    return { tick: g.tick, grid: String(g.m), next: Math.random() };
  }
  var result = await cdp.send("Runtime.evaluate", {
    expression: "(" + resume + ")(" + JSON.stringify(JSON.stringify(h.saveDoc())) + ")", awaitPromise: true, returnByValue: true
  }, sid);
  if (result.exceptionDetails) throw Error(result.exceptionDetails.exception.description);
  for (var i = 0; i < 60; i++) h.key(".");
  var actual = result.result.value;
  if (actual.tick !== h.g.tick || actual.grid !== String(h.g.m) || actual.next !== h.eval("Math.random()"))
    throw Error(modeName + ": Tide Pool cells or random sequence diverged at tick " + actual.tick);
}

async function runMode(cdp, url, modeName, expect) {
  var t = await cdp.send("Target.createTarget", { url: "about:blank" });
  var att = await cdp.send("Target.attachToTarget", { targetId: t.targetId, flatten: true });
  var sid = att.sessionId;
  var errors = [], warnings = [];
  cdp.on("Runtime.exceptionThrown", function (p, s) { if (s === sid) errors.push(p.exceptionDetails.text + (p.exceptionDetails.exception ? ": " + p.exceptionDetails.exception.description : "")); });
  cdp.on("Runtime.consoleAPICalled", function (p, s) {
    if (s !== sid) return;
    var txt = (p.args || []).map(function (a) { return a.value !== undefined ? String(a.value) : (a.description || a.type); }).join(" ");
    if (p.type === "error") errors.push(txt);
    else if (p.type === "warning") warnings.push(txt);
  });
  await cdp.send("Page.enable", {}, sid);
  await cdp.send("Runtime.enable", {}, sid);
  await cdp.send("Page.navigate", { url: url }, sid);

  /* The village must wait for the player while the game is cached for offline use. */
  for (var wait = 0; wait < 60; wait++) {
    await sleep(100);
    var title = await cdp.send("Runtime.evaluate", {
      expression: `window.PLEASAND?.game() && navigator.serviceWorker.controller &&
        document.querySelector("#title-screen img")?.naturalWidth > 0 &&
        document.querySelector("#stage").hidden && PLEASAND.game().tick === 0`,
      returnByValue: true
    }, sid);
    if (title.result.value) break;
    if (errors.length || wait === 59) throw new Error(modeName + ": title screen or service worker failed: " + errors.join("; "));
  }
  if (modeName === "default") {
    var manifest = await cdp.send("Page.getAppManifest", {}, sid);
    if (!manifest.data || manifest.errors.length) throw new Error("Invalid app manifest: " + JSON.stringify(manifest.errors));
  }
  if (expect.load) {
    await cdp.send("Page.setInterceptFileChooserDialog", { enabled: true }, sid);
    await cdp.send("Runtime.evaluate", { expression: "document.querySelector('#title-load').click()", userGesture: true }, sid);
    var doc = await cdp.send("DOM.getDocument", {}, sid);
    var input = await cdp.send("DOM.querySelector", { nodeId: doc.root.nodeId, selector: 'input[type="file"]' }, sid);
    await cdp.send("DOM.setFileInputFiles", { nodeId: input.nodeId, files: [path.join(ROOT, "test/fixtures/valley-272.json")] }, sid);
  } else {
    await cdp.send("Runtime.evaluate", { expression: "document.querySelector('#title-new').click()", userGesture: true }, sid);
  }

  var probe = null;
  for (var attempt = 0; attempt < 40; attempt++) {
    await sleep(100);
    var r = await cdp.send("Runtime.evaluate", {
      expression: "(function () {" +
        "var P = window.PLEASAND; if (!P || typeof P.game !== 'function') return null;" +
        "var g = P.game(); if (!g || !g.m || !g.T || !g.px || !g.img) return null;" +
        "var nzPx = 0, nzImg = 0, i, img32 = new Uint32Array(g.img.data.buffer, g.img.data.byteOffset, g.img.data.byteLength >>> 2);" +
        "for (i = 0; i < g.px.length; i += 17) if (g.px[i] !== 0) { nzPx = 1; break; }" +
        "for (i = 0; i < img32.length; i += 17) if (img32[i] !== 0) { nzImg = 1; break; }" +
        "var glEl = document.getElementById('gl');" +
        "return { tick: g.tick, wasmBound: g.m.buffer === g.T.buffer, pxInWasm: g.px.buffer === g.m.buffer," +
        "         pxInImg: g.px.buffer === g.img.data.buffer, glVisible: !!(glEl && getComputedStyle(glEl).visibility === 'visible')," +
        "         nzPx: nzPx, nzImg: nzImg, gw: g.gw, gh: g.gh };" +
        "})()",
      returnByValue: true
    }, sid);
    probe = r.result && r.result.value;
    if (probe && probe.tick >= (expect.load ? 605 : 5) && (probe.nzPx || probe.nzImg)) break;
  }
  for (var [width, height] of expect.sizes || []) {
    await cdp.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false }, sid);
    var menus = await cdp.send("Runtime.evaluate", { expression: "(" + checkVillageMenus + ")()", awaitPromise: true }, sid);
    if (menus.exceptionDetails) throw Error("village menus " + width + "x" + height + ": " + menus.exceptionDetails.exception.description);
    if (expect.blueprints && width === expect.sizes[0][0]) await checkBlueprints(cdp, sid);
    if (expect.blueprints || modeName === "offline load") await checkBlueprints(cdp, sid, true);
  }
  if (modeName === "default" || modeName === "2d+js") await checkTidePool(cdp, sid, modeName);
  await cdp.send("Target.closeTarget", { targetId: t.targetId });
  if (errors.length) throw new Error(modeName + ": browser errors: " + errors.join("; "));
  if (warnings.length) throw new Error(modeName + ": browser warnings: " + warnings.join("; "));
  if (!probe || probe.tick < 5) throw new Error(modeName + ": game did not advance ticks: " + JSON.stringify(probe));
  if (expect.load && (probe.gw !== 272 || probe.tick < 605)) throw new Error("Load Game did not resume the saved valley");
  if (expect.wasm !== probe.wasmBound) throw new Error(modeName + ": expected wasmBound=" + expect.wasm + ", got " + JSON.stringify(probe));
  if (expect.gl && (!probe.glVisible || !probe.pxInWasm || !probe.nzPx)) throw new Error(modeName + ": WebGL2+WASM check failed: " + JSON.stringify(probe));
  if (expect.canvas2d && (!probe.pxInImg || !probe.nzImg)) throw new Error(modeName + ": 2D ImageData check failed: " + JSON.stringify(probe));
  if (!probe.nzPx && !probe.nzImg) throw new Error(modeName + ": no non-zero rendered pixels: " + JSON.stringify(probe));
  console.log("ok    dist smoke (" + modeName + "): tick=" + probe.tick + " " + probe.gw + "x" + probe.gh +
              " wasm=" + probe.wasmBound + " gl=" + probe.glVisible);
}

(async function main() {
  if (!fs.existsSync(path.join(DIST, "index.html"))) throw new Error("smoke-dist: dist/index.html missing (run npm run build first)");
  var bin = findChrome();
  var profileDir = fs.mkdtempSync(path.join(os.tmpdir(), "pleasand-smoke-"));
  var srvObj = await serveDist();
  var chrome = null, cdp = null;
  try {
    chrome = await startChrome(bin, profileDir);
    cdp = await cdpConnect(chrome.wsUrl);
    var base = "http://127.0.0.1:" + srvObj.port + "/pleasand";
    await runMode(cdp, base + "/", "default", { wasm: true, blueprints: true, sizes: [[1280, 820], [720, 500], [320, 568]] });
    await runMode(cdp, base + "/?gl", "webgl+wasm", { wasm: true, gl: true });
    await runMode(cdp, base + "/?2d&js", "2d+js", { wasm: false, canvas2d: true });
    await runMode(cdp, base + "/?desk", "desktop load", { wasm: true, load: true, sizes: [[1024, 320], [900, 300]] });
    srvObj.srv.close();
    await runMode(cdp, base + "/?touch", "offline load", { wasm: true, load: true, sizes: [[320, 568], [390, 844], [844, 390]] });
  } finally {
    if (cdp) try { cdp.close(); } catch (e) {}
    if (chrome) try { chrome.proc.kill("SIGKILL"); } catch (e) {}
    if (srvObj.srv.listening) srvObj.srv.close();
    try { fs.rmSync(profileDir, { recursive: true, force: true }); } catch (e) {}
  }
})().catch(function (err) {
  console.error(err && err.stack ? err.stack : String(err));
  process.exit(1);
});
