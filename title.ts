/* The title screen owns the input until there is a village to play. No
   animation frames, canvas input or game shortcuts run behind the menu. */
"use strict";

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function titleInstall(button: HTMLButtonElement, signal: AbortSignal) {
  var installed = window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone;
  if (installed) { button.hidden = true; return; }

  var prompt: InstallPrompt;
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    prompt = event as InstallPrompt;
  }, { signal });
  window.addEventListener("appinstalled", () => { button.hidden = true; }, { signal });

  button.onclick = async () => {
    if (prompt) {
      var offer = prompt;
      prompt = null;   /* Each install event can only be used once. */
      try {
        await offer.prompt();
        if ((await offer.userChoice).outcome === "accepted") button.hidden = true;
        return;
      } catch { /* The browser menu may still offer installation. */ }
    }
    var dialog = document.querySelector<HTMLDialogElement>("#install"), ua = navigator.userAgent;
    var help = dialog.querySelector("p");
    if (!window.isSecureContext) help.textContent = "Open Pleasand over HTTPS or on localhost to install it.";
    else if (/iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1))
      help.textContent = "In Safari, tap Share, then Add to Home Screen. Turn on Open as Web App and tap Add.";
    else if (/Android/.test(ua))
      help.textContent = "Open your browser menu and choose Add to Home screen or Install app.";
    else if (/Macintosh/.test(ua) && /Version\/.*Safari/.test(ua))
      help.textContent = "In Safari, choose File → Add to Dock, then click Add.";
    else help.textContent = "Look for the install icon in the address bar. In Chrome, open the menu and choose Cast, save, and share → Install page as app.";
    dialog.showModal();
  };
}

function titleInit(g: Game, play: () => void) {
  var screen = document.getElementById("title-screen"), listeners = new AbortController();
  var signal = listeners.signal;
  var button = (id: string) => document.getElementById(id) as HTMLButtonElement;
  var start = button("title-new"), load = button("title-load"), status = document.getElementById("title-status");
  var options = document.querySelector<HTMLDialogElement>("#options");
  var sound = button("option-sound"), bubbles = button("option-bubbles");
  var full = button("title-full"), fullSetting = button("option-full");
  var loading = false, bubblesChanged = false;

  function enter() {
    listeners.abort();
    screen.remove();
    document.getElementById("stage").hidden = false;
    cv.focus({ preventScroll: true });
    play();
  }
  start.onclick = () => { actx(); enter(); };

  async function read(file: File) {
    if (signal.aborted || loading || screen.querySelector("dialog[open]")) return;
    loading = start.disabled = load.disabled = true;
    status.textContent = "Loading village…";
    if (await saveReadFile(g, file, message => status.textContent = message)) {
      /* Keep the save's speech setting unless the player chose one here. */
      if (bubblesChanged) g.hush = bubbles.getAttribute("aria-pressed") === "false";
      enter();
    } else {
      loading = start.disabled = load.disabled = false;
      load.focus({ preventScroll: true });
    }
  }
  load.onclick = () => { actx(); saveOpenFile(g, read); };
  saveDropInit(read, signal);
  window.addEventListener("keydown", e => {
    if (screen.querySelector("dialog[open]")) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "o") {
      e.preventDefault();
      if (!e.repeat) load.click();
    } else if (e.key === "Enter" && e.target === document.body && !e.repeat) start.click();
  }, { signal });

  button("title-options").onclick = () => options.showModal();
  sound.onclick = () => {
    MUTED = !MUTED;
    sound.setAttribute("aria-pressed", String(!MUTED));
  };
  bubbles.onclick = () => {
    bubblesChanged = true;
    g.hush = !g.hush;
    bubbles.setAttribute("aria-pressed", String(!g.hush));
  };
  function updateFull() {
    var on = fsOn();
    full.classList.toggle("on", on);
    full.title = on ? "Exit fullscreen" : "Enter fullscreen";
    full.setAttribute("aria-label", full.title);
    fullSetting.setAttribute("aria-pressed", String(on));
  }
  if (fsOk()) {
    full.hidden = fullSetting.hidden = false;
    full.onclick = fullSetting.onclick = async () => {
      var feedback = options.open ? options.querySelector("p") : status;
      feedback.textContent = await fsToggle() ? "" : "Fullscreen is unavailable in this browser.";
    };
    document.addEventListener("fullscreenchange", updateFull, { signal });
    document.addEventListener("webkitfullscreenchange", updateFull, { signal });
    updateFull();
  }
  titleInstall(button("title-install"), signal);
}
