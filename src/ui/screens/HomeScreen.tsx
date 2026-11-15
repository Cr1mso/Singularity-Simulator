import { useState } from "react";
import { OfficeScene } from "../components/OfficeScene";
import { SettingsModal } from "../components/SettingsModal";
import { GearIcon, PersonIcon } from "../components/Icons";
import { ProfileModal } from "../components/ProfileModal";
import { useSettings } from "../settings";
import { longDate } from "../format";
import type { GameState } from "../../engine/game";

interface Props {
  saved: GameState | null;
  watching?: boolean; // the last game was Vanilla with only AI labs
  onContinue: () => void;
  onSingleplayer: () => void;
  onShowLoading: (quoteIndex?: number) => void;
  onBrowseQuotes: () => void;
}

export function HomeScreen({ saved, watching, onContinue, onSingleplayer, onShowLoading, onBrowseQuotes }: Props) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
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
                {saved.arena ? (watching ? "Vanilla · watching" : `Vanilla · ${saved.companyName}`) : `${saved.companyName} · ${saved.founderName}`} · {longDate(saved.date)}
              </span>
            </button>
          )}
          <button id="menu-singleplayer" className="menu-item" onClick={onSingleplayer} autoFocus={!saved}>
            {saved ? "New game" : "Singleplayer"}
          </button>
          <button id="menu-multiplayer" className="menu-item" disabled aria-describedby="mp-soon">
            Multiplayer
            <span id="mp-soon" className="tag">Coming soon</span>
          </button>
          <div className="menu-icons">
            <button
              id="menu-settings"
              className="gear-btn"
              onClick={() => setSettingsOpen(true)}
              aria-label="Settings"
              title="Settings"
            >
              <GearIcon />
            </button>
            <button id="menu-profile" className="gear-btn profile-btn" onClick={() => setProfileOpen(true)} aria-label="Profile" title="Profile">
              <PersonIcon />
            </button>
          </div>
        </nav>
      </div>
      <footer className="home-foot mono">Version 0.1 · prototype</footer>
      {profileOpen && <ProfileModal onClose={() => setProfileOpen(false)} />}
      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} onShowLoading={onShowLoading} onBrowseQuotes={onBrowseQuotes} />}
    </main>
  );
}
