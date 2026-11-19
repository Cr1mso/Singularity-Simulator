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
createRoot(document.getElementById("root")!).render(
  <CrashGuard>
    <App />
  </CrashGuard>,
);
