import { useState } from "react";
import { OfficeScene } from "../components/OfficeScene";
import { SettingsModal } from "../components/SettingsModal";
import { GearIcon } from "../components/Icons";
import { useSettings } from "../settings";

export function HomeScreen({ onSingleplayer }: { onSingleplayer: () => void }) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settings = useSettings();

  return (
    <main className="home">
      <OfficeScene animated={settings.visual.animatedBackground} />
      <div className="home-inner">
        <h1 className="plaque">
          <span className="plaque-line1">Superintelligence</span>
          <span className="plaque-line2">Simulator</span>
        </h1>
        <nav className="menu" aria-label="Main menu">
          <button id="menu-singleplayer" className="menu-item" onClick={onSingleplayer} autoFocus>
            Singleplayer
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
      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
    </main>
  );
}
