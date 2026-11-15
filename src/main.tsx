import { createRoot } from "react-dom/client";
import { App } from "./ui/App";
import { CrashGuard } from "./ui/CrashScreen";
import { initAudio } from "./ui/audio";
import "./ui/styles.css";

initAudio();
createRoot(document.getElementById("root")!).render(
  <CrashGuard>
    <App />
  </CrashGuard>,
);
