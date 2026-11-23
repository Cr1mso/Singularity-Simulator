// Pixel fonts, bundled so they work offline: headings, terminal numbers and the cutscene titles.
import "@fontsource/jersey-10/latin-400.css";
import "@fontsource/tiny5/latin-400.css";
import "@fontsource/vt323/latin-400.css";
import "@fontsource/press-start-2p/latin-400.css";
import { createRoot } from "react-dom/client";
import { App } from "./ui/App";
import { CrashGuard } from "./ui/CrashScreen";
import { initAudio } from "./ui/audio";
import { installButtonIcons } from "./ui/pixel/buttonIcons";
import "./ui/styles.css";

initAudio();
installButtonIcons();

// In the desktop app (electron/), F11 or Alt+Enter toggles fullscreen. Real key presses are caught by the app
// before the page sees them; this handles any that reach the page (and does nothing in a browser).
declare global { interface Window { singulatorDesktop?: { isDesktop: boolean; toggleFullscreen: () => void } } }
window.addEventListener("keydown", (e) => {
  if (!window.singulatorDesktop) return;
  if (e.key === "F11" || (e.altKey && e.key === "Enter")) { e.preventDefault(); window.singulatorDesktop.toggleFullscreen(); }
});
createRoot(document.getElementById("root")!).render(
  <CrashGuard>
    <App />
  </CrashGuard>,
);
