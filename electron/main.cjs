// The desktop app: Singularity Simulator in its own window, no browser or dev server.
// The built game (dist/) is served from a fixed origin, app://singulator/, so local storage (the saves, settings,
// profile and what cutscenes you've seen) persists between runs. It lives in Electron's user data folder:
//   %APPDATA%\Singulator\Local Storage\leveldb      (Windows)
// Settings -> General -> Save file can export and import a save as a .json file (also from the browser version).
const { app, BrowserWindow, protocol, net, shell, session, Menu, ipcMain } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { pathToFileURL } = require("node:url");

const ORIGIN = "app://singulator";
app.setName("Singulator");
// SINGULATOR_USER_DATA lets tests use a throwaway folder instead of your real saves.
app.setPath("userData", process.env.SINGULATOR_USER_DATA || path.join(app.getPath("appData"), "Singulator"));

protocol.registerSchemesAsPrivileged([
  { scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true } },
]);

const DIST = path.join(__dirname, "..", "dist");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf", ".ico": "image/x-icon" };

function serve(request) {
  const url = new URL(request.url);
  let rel = decodeURIComponent(url.pathname);
  if (rel === "/" || rel === "") rel = "/index.html";
  const file = path.normalize(path.join(DIST, rel));
  if (!file.startsWith(DIST)) return new Response("Forbidden", { status: 403 });
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) return new Response("Not found: " + rel, { status: 404 });
  return net.fetch(pathToFileURL(file).toString()).then((res) => {
    const type = TYPES[path.extname(file).toLowerCase()];
    if (!type) return res;
    const headers = new Headers(res.headers);
    headers.set("content-type", type);
    return new Response(res.body, { status: res.status, headers });
  });
}

// Window size and place are remembered between runs.
const boundsFile = () => path.join(app.getPath("userData"), "window.json");
function loadBounds() {
  try { return JSON.parse(fs.readFileSync(boundsFile(), "utf8")); } catch { return null; }
}
function saveBounds(win) {
  try { fs.writeFileSync(boundsFile(), JSON.stringify({ ...win.getNormalBounds(), maximized: win.isMaximized(), fullscreen: win.isFullScreen() })); } catch { /* not important */ }
}

let win = null;
function createWindow() {
  const b = loadBounds();
  win = new BrowserWindow({
    width: b?.width ?? 1600, height: b?.height ?? 900, x: b?.x, y: b?.y,
    minWidth: 1024, minHeight: 640,
    backgroundColor: "#0b0a14",
    title: "Singularity Simulator",
    autoHideMenuBar: true,
    show: false,
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false, backgroundThrottling: true },
  });
  if (b?.maximized) win.maximize();
  if (b?.fullscreen) win.setFullScreen(true);
  win.once("ready-to-show", () => win.show());
  win.loadURL(ORIGIN + "/index.html");
  // F11 or Alt+Enter: fullscreen. Ctrl+Shift+I: developer tools (for bug reports).
  win.webContents.on("before-input-event", (event, input) => {
    if (input.type !== "keyDown") return;
    if (input.key === "F11" || (input.alt && input.key === "Enter")) { win.setFullScreen(!win.isFullScreen()); event.preventDefault(); }
    else if (input.control && input.shift && input.key.toLowerCase() === "i") { win.webContents.toggleDevTools(); event.preventDefault(); }
  });
  // Links (the art credit) open in the real browser, never inside the game window.
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: "deny" }; });
  win.webContents.on("will-navigate", (e, url) => { if (!url.startsWith(ORIGIN)) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); } });
  for (const ev of ["resize", "move", "enter-full-screen", "leave-full-screen"]) win.on(ev, () => saveBounds(win));
  win.on("close", () => { saveBounds(win); session.defaultSession.flushStorageData(); });
  win.on("closed", () => { win = null; });
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    protocol.handle("app", serve);
    ipcMain.on("toggle-fullscreen", () => win && win.setFullScreen(!win.isFullScreen()));
    createWindow();
  });
  app.on("before-quit", () => session.defaultSession.flushStorageData());
  app.on("window-all-closed", () => app.quit());
}
