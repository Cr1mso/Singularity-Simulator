import { useEffect, useState } from "react";
import { useSettings } from "../../src/ui/settings";
import { ARENA_START, STARTS, type StartCondition } from "../../src/content/starts";
import { createGame, type GameState } from "../../src/engine/game";
import { LoadingScreen } from "../../src/ui/screens/LoadingScreen";
import { HomeScreen } from "../../src/ui/screens/HomeScreen";
import { QuoteBrowser } from "../../src/ui/screens/QuoteBrowser";
import { StartSelectScreen } from "../../src/ui/screens/StartSelectScreen";
import { SetupScreen } from "../../src/ui/screens/SetupScreen";
import { CityScreen as GameScreen } from "./CityScreen";
import { ArenaSetupScreen } from "../../src/ui/screens/ArenaSetupScreen";
import { clearArena, loadArena, loadGame, loadLastGame } from "../../src/ui/save";
import { createWorld, setupOf, type World } from "../../src/engine/arena";

type Screen =
  | { name: "loading"; quote?: number }
  | { name: "home" }
  | { name: "quotes" }
  | { name: "starts" }
  | { name: "setup"; start: StartCondition }
  | { name: "game"; start: StartCondition; game: GameState; resumed: boolean }
  | { name: "reload"; start: StartCondition; game: GameState }
  | { name: "arena-setup" }
  | { name: "arena"; world: World; resumed: boolean }
  | { name: "arena-reload"; world: World };

export function App() {
  const [screen, setScreen] = useState<Screen>({ name: "loading" });
  const theme = useSettings().visual.theme;
  useEffect(() => {
    // Our own attribute: the artifact host sets data-theme on <html> itself after load, which used to override this.
    document.documentElement.dataset.skin = theme;
  }, [theme]);
  const [lastStartId, setLastStartId] = useState(ARENA_START.id);
  const [run, setRun] = useState(0); // changes on restart so the game screen starts fresh
  // Re-read the save each time the home screen shows, so Continue reflects the latest autosave.
  const saved = screen.name === "setup" ? loadGame() : null;
  const last = screen.name === "home" ? loadLastGame() : null;

  switch (screen.name) {
    case "loading":
      return <LoadingScreen quoteIndex={screen.quote} onDone={() => setScreen({ name: "home" })} />;
    case "reload":
      return <LoadingScreen onDone={() => setScreen({ name: "game", start: screen.start, game: screen.game, resumed: true })} />;
    case "arena-reload":
      return <LoadingScreen onDone={() => setScreen({ name: "arena", world: screen.world, resumed: true })} />;
    case "arena-setup":
      return (
        <ArenaSetupScreen
          saved={loadArena()}
          onBack={() => setScreen({ name: "starts" })}
          onResume={(world) => setScreen({ name: "arena", world, resumed: true })}
          onStart={(setup) => {
            clearArena();
            setScreen({ name: "arena", world: createWorld(setup), resumed: false });
          }}
        />
      );
    case "arena":
      return (
        <GameScreen
          key={run}
          start={ARENA_START}
          initialGame={screen.world.labs[0].state}
          initialWorld={screen.world}
          resumed={screen.resumed}
          onQuit={() => setScreen({ name: "home" })}
          onReload={(_game, world) => world && setScreen({ name: "arena-reload", world })}
          onRestart={() => {
            setRun((n) => n + 1);
            setScreen({ name: "arena", world: createWorld(setupOf(screen.world)), resumed: false });
          }}
        />
      );
    case "quotes":
      return <QuoteBrowser onClose={() => setScreen({ name: "home" })} />;
    case "home":
      return (
        <HomeScreen
          saved={last ? (last.kind === "solo" ? last.game : (last.world.labs.find((l) => !l.brain) ?? last.world.labs[0]).state) : null}
          watching={last?.kind === "arena" && last.world.labs.every((l) => l.brain)}
          onContinue={() => {
            if (!last) return;
            if (last.kind === "arena") {
              setScreen({ name: "arena", world: last.world, resumed: true });
              return;
            }
            const start = STARTS.find((s) => s.id === last.game.startId)!;
            setScreen({ name: "game", start, game: last.game, resumed: true });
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
            setScreen(start.id === ARENA_START.id ? { name: "arena-setup" } : { name: "setup", start });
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
