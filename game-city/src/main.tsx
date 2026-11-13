import { createRoot } from "react-dom/client";
import { App } from "./App";
import { initAudio } from "../../src/ui/audio";
import "../../src/ui/styles.css";
import "./city.css";

initAudio();
createRoot(document.getElementById("root")!).render(<App />);
