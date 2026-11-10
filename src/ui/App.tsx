import { useEffect, useState } from "react";
import { useSettings } from "./settings";
import { STARTS, type StartCondition } from "../content/starts";
import { createGame, type GameState } from "../engine/game";
import { LoadingScreen } from "./screens/LoadingScreen";
import { HomeScreen } from "./screens/HomeScreen";
import { QuoteBrowser } from "./screens/QuoteBrowser";
import { StartSelectScreen } from "./screens/StartSelectScreen";
import { SetupScreen } from "./screens/SetupScreen";
import { GameScreen } from "./screens/GameScreen";
import { loadGame } from "./save";

type Screen =
  | { name: "loading"; quote?: number }
  | { name: "home" }
  | { name: "quotes" }
  | { name: "starts" }
  | { name: "setup"; start: StartCondition }
  | { name: "game"; start: StartCondition; game: GameState; resumed: boolean }
  | { name: "reload"; start: StartCondition; game: GameState };

export function App() {
  const [screen, setScreen] = useState<Screen>({ name: "loading" });
  const theme = useSettings().visual.theme;
  useEffect(() => {
    // Our own attribute: the artifact host sets data-theme on <html> itself after load, which used to override this.
    document.documentElement.dataset.skin = theme;
  }, [theme]);
  const [lastStartId, setLastStartId] = useState(STARTS[0].id);
  const [run, setRun] = useState(0); // changes on restart so the game screen starts fresh
  // Re-read the save each time the home screen shows, so Continue reflects the latest autosave.
  const saved = screen.name === "home" || screen.name === "setup" ? loadGame() : null;

  switch (screen.name) {
    case "loading":
      return <LoadingScreen quoteIndex={screen.quote} onDone={() => setScreen({ name: "home" })} />;
    case "reload":
      return <LoadingScreen onDone={() => setScreen({ name: "game", start: screen.start, game: screen.game, resumed: true })} />;
    case "quotes":
      return <QuoteBrowser onClose={() => setScreen({ name: "home" })} />;
    case "home":
      return (
        <HomeScreen
          saved={saved}
          onContinue={() => {
            if (!saved) return;
            const start = STARTS.find((s) => s.id === saved.startId)!;
            setScreen({ name: "game", start, game: saved, resumed: true });
          }}
          onSingleplayer={() => setScreen({ name: "starts" })}
          onShowLoading={(quote) => setScreen({ name: "loading", quote })}
          onBrowseQuotes={() => setScreen({ name: "quotes" })}
        />
      );
    case "starts":
      return (
        <StartSelectScreen
          initialId={lastStartId}
          onBack={() => setScreen({ name: "home" })}
          onChoose={(start) => {
            setLastStartId(start.id);
            setScreen({ name: "setup", start });
          }}
        />
      );
    case "setup":
      return (
        <SetupScreen
          start={screen.start}
          replacing={saved}
          onBack={() => setScreen({ name: "starts" })}
          onConfirm={(founder, company, difficulty) =>
            setScreen({ name: "game", start: screen.start, game: createGame(screen.start, founder, company, difficulty), resumed: false })
          }
        />
      );
    case "game":
      return (
        <GameScreen
          key={run}
          start={screen.start}
          initialGame={screen.game}
          resumed={screen.resumed}
          onQuit={() => setScreen({ name: "home" })}
          onReload={(game) => setScreen({ name: "reload", start: screen.start, game })}
          onRestart={(founder, company, difficulty) => {
            setRun((n) => n + 1);
            setScreen({ name: "game", start: screen.start, game: createGame(screen.start, founder, company, difficulty), resumed: false });
          }}
        />
      );
  }
}
