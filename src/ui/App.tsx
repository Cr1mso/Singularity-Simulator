import { useState } from "react";
import { STARTS, type StartCondition } from "../content/starts";
import { createGame, type GameState } from "../engine/game";
import { LoadingScreen } from "./screens/LoadingScreen";
import { HomeScreen } from "./screens/HomeScreen";
import { StartSelectScreen } from "./screens/StartSelectScreen";
import { SetupScreen } from "./screens/SetupScreen";
import { GameScreen } from "./screens/GameScreen";

type Screen =
  | { name: "loading" }
  | { name: "home" }
  | { name: "starts" }
  | { name: "setup"; start: StartCondition }
  | { name: "game"; start: StartCondition; game: GameState };

export function App() {
  const [screen, setScreen] = useState<Screen>({ name: "loading" });
  const [lastStartId, setLastStartId] = useState(STARTS[0].id);

  switch (screen.name) {
    case "loading":
      return <LoadingScreen onDone={() => setScreen({ name: "home" })} />;
    case "home":
      return <HomeScreen onSingleplayer={() => setScreen({ name: "starts" })} />;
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
          onBack={() => setScreen({ name: "starts" })}
          onConfirm={(founder, company) =>
            setScreen({ name: "game", start: screen.start, game: createGame(screen.start, founder, company) })
          }
        />
      );
    case "game":
      return (
        <GameScreen
          start={screen.start}
          initialGame={screen.game}
          onQuit={() => setScreen({ name: "home" })}
        />
      );
  }
}
