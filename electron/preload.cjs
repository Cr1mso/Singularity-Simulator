// The only bridge between the game page and the desktop app: fullscreen. The page stays a normal web page.
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("singulatorDesktop", {
  isDesktop: true,
  toggleFullscreen: () => ipcRenderer.send("toggle-fullscreen"),
});
