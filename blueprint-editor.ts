/* Browser controls. The harness uses the same strokes, history and stamps without a DOM. */
"use strict";

var blueprintDialog: HTMLDialogElement;
var blueprintOpen: () => void;
function blueprintActive() { return !!blueprintDialog?.open; }
function blueprintRoom() {
  return blueprintDialog?.classList.contains("placing") ? document.getElementById("bp-actions").offsetHeight : 0;
}

function blueprintInit() {
  var dialog = blueprintDialog = document.querySelector<HTMLDialogElement>("#blueprints");
  function el(id: string) { return document.getElementById("bp-" + id); }
  function button(id: string) { return el(id) as HTMLButtonElement; }
  var library = el("library") as HTMLSelectElement, name = el("name") as HTMLInputElement;
  var material = el("material") as HTMLSelectElement, status = el("status");
  var grid = el("grid") as HTMLCanvasElement, view = el("view");
  var plan: Blueprint, history: BlueprintHistory, session = 0;
  var tool = MAT.WOOD, zoom = 1, size = 1, left = 0, top = 0;
  var drag: { id: number; last: BlueprintPoint; before: number[]; v: number } = null;
  var pan = -1, lastTool = MAT.WOOD;

  blueprintOpen = () => {
    if (g.down || blueprintActive()) return;
    saveReadGeneration++;
    g.keys = {}; g.mx = g.my = -50;
    moreClose(g); TUI.open = false;
    dialog.showModal();
    choose(g.blueprints?.includes(plan) ? plan : g.blueprints?.[0]);
    pick(MAT.WOOD);
    fit();
  };
  function close() {
    endStroke();
    session++;
    if (dialog.classList.contains("placing")) placement(false);
    dialog.close();
    cv.focus({ preventScroll: true });
  }
  dialog.oncancel = e => { e.preventDefault(); close(); };
  button("done").onclick = button("finish").onclick = close;
  function choose(next: Blueprint) {
    endStroke();
    plan = next;
    history = new BlueprintHistory();
    library.replaceChildren();
    (g.blueprints || []).forEach((item, i) => library.add(new Option((i + 1) + " · " + item.name, String(i))));
    if (plan) library.selectedIndex = g.blueprints.indexOf(plan);
    else library.add(new Option("No blueprints"));
    library.disabled = name.disabled = button("delete").disabled = button("export").disabled = !plan;
    name.value = plan?.name || "";
    name.placeholder = "Name";
    status.textContent = plan ? "Edits stay in this village. Save the village or export a copy to keep them." :
      "Draw to start a blueprint, or import one from a file.";
    draw();
  }
  function add(next: Blueprint) {
    if ((g.blueprints?.length || 0) >= BP_LIMIT) throw Error("Library full. Delete a blueprint to make room.");
    (g.blueprints ||= []).push(next);
    choose(next);
  }
  function create() {
    try { add(blueprintNew("Blueprint " + ((g.blueprints?.length || 0) + 1))); }
    catch (e) { status.textContent = e.message; }
  }
  button("new").onclick = () => { create(); fit(); };
  library.onchange = () => { choose(g.blueprints[library.selectedIndex]); fit(); };
  name.oninput = () => {
    var text = name.value.trim();
    if (!blueprintName(text)) return;
    plan.name = text;
    library.selectedOptions[0].text = (library.selectedIndex + 1) + " · " + text;
  };
  name.onblur = () => { name.value = plan?.name || ""; };
  button("delete").onclick = () => {
    if (!confirm("Delete “" + plan.name + "” from this village?")) return;
    g.blueprints.splice(library.selectedIndex, 1);
    choose(g.blueprints[0]);
  };
  button("export").onclick = () => {
    var file = plan.name.replace(/[^a-zA-Z0-9_-]+/g, "-") + ".blueprint.json";
    try {
      saveDownloadJSON(blueprintFile(plan), file);
      status.textContent = "Exported " + file;
    } catch { status.textContent = "Could not export this blueprint."; }
  };
  button("import").onclick = () => {
    var request = ++session;
    saveOpenFile(g, async file => {
      try {
        if (file.size > 65536) throw Error("Blueprint files must be 64 KiB or smaller.");
        var text = await file.text();
        if (request !== session) return;
        add(blueprintImport(text));
        fit();
        status.textContent = "Imported a new copy into this village.";
      } catch (e) {
        if (request === session) status.textContent = e.message || "Could not read the file.";
      }
    });
  };

  function pick(v: number) {
    tool = v;
    if (v !== pan) lastTool = v;
    button("pan").setAttribute("aria-pressed", String(v === pan));
    button("erase").setAttribute("aria-pressed", String(v === MAT.EMPTY));
    for (var b of el("palette").querySelectorAll("button")) b.setAttribute("aria-pressed", String(+b.value === v));
    material.value = String(v);
    grid.style.cursor = v === pan ? "grab" : "crosshair";
    readout();
  }
  /* Each material's button wears the picker's own swatch (drawSwatch), so a valve and a torch are told apart here
     as they are there. The short layout's select has the same sections. */
  function materialButton(v: number, label: string) {
    var b = document.createElement("button"), text = document.createElement("span");
    b.value = String(v); b.title = text.textContent = label;
    if (v) {
      var swatch = document.createElement("canvas");
      swatch.width = swatch.height = 8;
      drawSwatch(swatch.getContext("2d"), { m: v }, 0, 0);
      b.style.setProperty("--swatch", "url(" + swatch.toDataURL() + ")");
    }
    b.append(text);
    b.onclick = () => pick(v);
    el("palette").append(b);
  }
  for (let [section, materials] of BP_GROUPS) {
    var heading = document.createElement("h3"), options = document.createElement("optgroup");
    heading.textContent = options.label = section;
    el("palette").append(heading);
    for (let v of materials) {
      var label = MAT_NAME[v][0] + MAT_NAME[v].slice(1).toLowerCase();
      materialButton(v, label);
      options.append(new Option(label, String(v)));
    }
    material.add(options);
  }
  materialButton(MAT.EMPTY, "Erase");
  material.add(new Option("Erase", String(MAT.EMPTY)));
  material.add(new Option("Pan", String(pan)));
  material.onchange = () => pick(+material.value);
  button("erase").onclick = () => pick(MAT.EMPTY);
  button("pan").onclick = () => pick(tool === pan ? lastTool : pan);
  function undo(redo: boolean) {
    if (!plan || drag) return;
    history.apply(plan, redo);
    draw();
  }
  button("undo").onclick = () => undo(false);
  button("redo").onclick = () => undo(true);
  /* Focus can fall back to the body when the name field loses focus
     or when switching between the editor and placement. */
  window.addEventListener("keydown", e => {
    if (!dialog.open || !(e.ctrlKey || e.metaKey)) return;
    var k = e.key.toLowerCase();
    if (k === "o" || k === "s") e.preventDefault();
    if (e.target !== name && !el("editor").hidden && (k === "z" || k === "y")) {
      e.preventDefault(); undo(k === "y" || e.shiftKey);
    }
  });

  /* Integral CSS pixels per cell keep the lines sharp. Clamp each axis
     independently so the last row stays reachable on a short screen. */
  function position(x: number, y: number) {
    var side = size * BP_SIDE;
    function offset(n: number, room: number) {
      return Math.round(side <= room ? (room - side) / 2 : clamp(n, room - side, 0));
    }
    left = offset(x, view.clientWidth); top = offset(y, view.clientHeight);
    grid.style.left = Math.max(0, left) + "px"; grid.style.top = Math.max(0, top) + "px";
  }
  function scale(level: number, x = view.clientWidth / 2, y = view.clientHeight / 2) {
    if (drag) return;
    var old = size;
    zoom = clamp(level, 1, 8);
    size = Math.max(1, Math.floor(Math.min(view.clientWidth, view.clientHeight) / BP_SIDE)) * zoom;
    position(x - (x - left) * size / old, y - (y - top) * size / old);
    button("out").disabled = zoom === 1;
    button("in").disabled = zoom === 8;
    draw();
  }
  function fit() { scale(1); }
  button("fit").onclick = fit;
  button("in").onclick = () => scale(zoom * 2);
  button("out").onclick = () => scale(zoom / 2);
  view.onwheel = e => {
    e.preventDefault();
    var r = view.getBoundingClientRect();
    scale(zoom * (e.deltaY < 0 ? 2 : .5), e.clientX - r.left, e.clientY - r.top);
  };
  /* A wrapped status line can also resize the view, even on the first
     stroke. Keep the current zoom and let Fit reset it explicitly. */
  new ResizeObserver(() => {
    if (blueprintActive() && !el("editor").hidden && !drag) scale(zoom);
  }).observe(view);
  function readout(p?: BlueprintPoint) {
    var xy = p ? (p.x + 1) + ", " + (p.y + 1) : "32 × 32";
    el("xy").textContent = xy + " · " + (tool === pan ? "PAN" : tool ? MAT_NAME[tool] : "ERASE");
    el("scale").textContent = zoom + "× zoom";
  }
  function draw() {
    var side = size * BP_SIDE;
    /* Allocate only the visible area, even at 8× on a large display. */
    grid.width = Math.min(view.clientWidth, side);
    grid.height = Math.min(view.clientHeight, side);
    var c = grid.getContext("2d");
    c.translate(Math.min(0, left), Math.min(0, top));
    c.fillStyle = "#102a46"; c.fillRect(0, 0, side, side);
    plan?.cells.forEach((v, i) => {
      if (!v) return;
      var x = (i % BP_SIDE) * size, y = Math.floor(i / BP_SIDE) * size;
      c.fillStyle = SAND_SHADES[v][0]; c.fillRect(x, y, size, size);
      c.fillStyle = "#ffffff45"; c.fillRect(x, y + 1, size, 1);
    });
    for (var i = 0; i <= BP_SIDE; i++) {
      var line = Math.min(i * size, side - 1);
      c.fillStyle = i % 8 ? "#72bcff27" : "#91cbfd64";
      c.fillRect(line, 0, 1, side); c.fillRect(0, line, side, 1);
    }
    button("undo").disabled = !history.undo.length;
    button("redo").disabled = !history.redo.length;
    button("place").disabled = !plan?.cells.some(Boolean);
    readout();
  }
  function point(e: PointerEvent) {
    var r = view.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX >= r.right || e.clientY < r.top || e.clientY >= r.bottom) return null;
    var x = Math.floor((e.clientX - r.left - left) / size);
    var y = Math.floor((e.clientY - r.top - top) / size);
    return x >= 0 && y >= 0 && x < BP_SIDE && y < BP_SIDE ? { x, y } : null;
  }
  function move(e: PointerEvent) {
    if (drag && drag.id !== e.pointerId) return;
    if (drag?.v === pan) {
      position(left + e.clientX - drag.last.x, top + e.clientY - drag.last.y);
      drag.last = { x: e.clientX, y: e.clientY };
      draw();
      return;
    }
    var p = point(e);
    if (drag) {
      if (p && (p.x !== drag.last?.x || p.y !== drag.last?.y)) {
        blueprintStroke(plan, drag.last || p, p, drag.v);
        draw();
      }
      drag.last = p;
    }
    readout(p);
  }
  function endStroke() {
    if (!drag) return;
    if (drag.before) history.record(plan, drag.before);
    drag = null;
    scale(zoom);
  }
  grid.oncontextmenu = e => e.preventDefault();
  grid.onpointerdown = e => {
    if (drag || (e.button !== 0 && e.button !== 2)) return;
    e.preventDefault();
    if (document.activeElement === name) name.blur();
    var v = e.button === 2 ? MAT.EMPTY : tool;
    if (!plan && v === MAT.EMPTY) return;
    if (!plan && v !== pan) create();
    grid.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, v, last: v === pan ? { x: e.clientX, y: e.clientY } : null,
      before: v === pan ? null : plan.cells.slice() };
    move(e);
  };
  grid.onpointermove = move;
  grid.onpointerup = e => { if (drag?.id === e.pointerId) { move(e); endStroke(); } };
  grid.onpointercancel = grid.onlostpointercapture = e => { if (drag?.id === e.pointerId) endStroke(); };
  grid.onpointerleave = () => readout();

  /* A transparent modal covers the controls while placing. Only the field
     accepts a target. The separate Stamp button keeps fingers off the preview. */
  var ghost = el("ghost") as HTMLCanvasElement, message = el("message");
  var ink: ReturnType<typeof blueprintInk>, target: BlueprintPoint;
  function preview() {
    var reason = blueprintStamp(g, ink, target, false);
    button("stamp").disabled = !!reason;
    message.textContent = reason || "Tap to aim. Stamp replaces painted cells only.";
    var c = ghost.getContext("2d");
    c.clearRect(0, 0, ghost.width, ghost.height);
    var x = target.x - g.camI, y = target.y;
    c.fillStyle = reason ? "#ff5644" : "#ffda79";
    for (var p of ink) c.fillRect(x + p.x - 1, y + p.y - 1, 3, 3);
    for (var p of ink) {
      c.fillStyle = SAND_SHADES[p.v][0];
      c.fillRect(x + p.x, y + p.y, 1, 1);
    }
  }
  function align() {
    if (!dialog.classList.contains("placing")) return;
    var r = cv.getBoundingClientRect();
    ghost.width = SCR_GW; ghost.height = g.gh;
    ghost.style.left = r.left + PANEL * r.width / VW + "px";
    ghost.style.top = r.top + PLAY_Y * r.height / VH + "px";
    ghost.style.width = SCR_GW * CELL * r.width / VW + "px";
    ghost.style.height = PLAY_H * r.height / VH + "px";
    preview();
  }
  function placement(on: boolean) {
    endStroke();
    session++;
    el("editor").hidden = on;
    el("placement").hidden = !on;
    dialog.classList.toggle("placing", on);
    resize();
    if (on) {
      ink = blueprintInk(plan);
      target = { x: g.camI + Math.floor(SCR_GW / 2), y: Math.floor(g.gh / 2) };
      align();
    } else fit();
  }
  new ResizeObserver(align).observe(cv);
  window.addEventListener("resize", () => {
    if (!dialog.open) return;
    if (el("editor").hidden) align();
    else { endStroke(); fit(); }
  });
  function aim(e: PointerEvent) {
    var r = ghost.getBoundingClientRect();
    target.x = g.camI + Math.floor((e.clientX - r.left) * ghost.width / r.width);
    target.y = Math.floor((e.clientY - r.top) * ghost.height / r.height);
    preview();
  }
  ghost.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    ghost.setPointerCapture(e.pointerId);
    aim(e);
  };
  ghost.onpointermove = e => { if (ghost.hasPointerCapture(e.pointerId)) aim(e); };
  button("place").onclick = () => placement(true);
  button("back").onclick = () => placement(false);
  button("stamp").onclick = () => {
    var reason = blueprintStamp(g, ink, target, true);
    preview();
    if (!reason) message.textContent = "Stamped. Tap another spot to place a copy.";
  };
}
