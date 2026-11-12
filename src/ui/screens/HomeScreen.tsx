import { useState } from "react";
import { OfficeScene } from "../components/OfficeScene";
import { SettingsModal } from "../components/SettingsModal";
import { GearIcon } from "../components/Icons";
import { useSettings } from "../settings";
import { longDate } from "../format";
import type { GameState } from "../../engine/game";

interface Props {
  saved: GameState | null;
  onContinue: () => void;
  onSingleplayer: () => void;
  onArena: () => void;
  onShowLoading: (quoteIndex?: number) => void;
  onBrowseQuotes: () => void;
}

export function HomeScreen({ saved, onContinue, onSingleplayer, onArena, onShowLoading, onBrowseQuotes }: Props) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settings = useSettings();

  return (
    <main className="home">
      <OfficeScene animated={settings.visual.animatedBackground} />
      <div className="home-inner">
        <h1 className="plaque">
          <span className="plaque-line1">Singularity</span>
          <span className="plaque-line2">Simulator</span>
        </h1>
        <nav className={`menu ${saved ? "has-continue" : ""}`} aria-label="Main menu">
          {saved && (
            <button id="menu-continue" className="menu-item menu-continue" onClick={onContinue} autoFocus>
              Continue
              <span className="tag">
                {saved.companyName} · {saved.founderName} · {longDate(saved.date)}
              </span>
            </button>
          )}
          <button id="menu-singleplayer" className="menu-item" onClick={onSingleplayer} autoFocus={!saved}>
            {saved ? "New game" : "Singleplayer"}
          </button>
          <button id="menu-arena" className="menu-item" onClick={onArena}>
            Level Playing Field
            <span className="tag">Against AI labs, or watch them</span>
          </button>
          <button id="menu-multiplayer" className="menu-item" disabled aria-describedby="mp-soon">
            Multiplayer
            <span id="mp-soon" className="tag">Coming soon</span>
          </button>
          <button
            id="menu-settings"
            className="gear-btn"
            onClick={() => setSettingsOpen(true)}
            aria-label="Settings"
            title="Settings"
          >
            <GearIcon />
          </button>
        </nav>
      </div>
      <footer className="home-foot mono">Version 0.1 · prototype</footer>
      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} onShowLoading={onShowLoading} onBrowseQuotes={onBrowseQuotes} />}
    </main>
  );
}
