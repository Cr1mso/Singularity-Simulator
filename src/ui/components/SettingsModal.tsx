import { useEffect, useState, type ReactNode } from "react";
import type { TwidRate } from "../../content/twids";
import { QUOTES } from "../../content/quotes";
import { resetSettings, updateSettings, useSettings, type Autosave, type DateFormat, type Theme } from "../settings";
import { exportSaveBundle, importSaveBundle } from "../save";

const TABS = ["General", "Audio", "Visual", "Controls", "Mods", "Credits", "Debug"] as const;

const CREDITS: [string, string][] = [
  ["Founder", "Philip Crichton"],
  ["Cofounder", "Mo Rakah"],
  ["Codesigner", "Mirlet"],
  ["Programming", "Claude Opus 5.5 High"],
  ["Design", "Claude Opus 5.5 High"],
  ["Music", "Claude Opus 5.5 High"],
];
type Tab = (typeof TABS)[number];

const KEYS: [string, string][] = [
  ["Space", "Pause / resume time"],
  ["1 – 5", "Set game speed"],
  ["+  /  −", "Speed up / slow down"],
  ["Esc", "Open or close the game menu"],
  ["Drag", "Pan the map"],
  ["Scroll / pinch", "Zoom the map"],
];

/** Export the save to a .json file, or import one (then the game reloads so it reads it). */
function SaveFileButtons() {
  const [msg, setMsg] = useState<string | null>(null);
  const exportFile = () => {
    const blob = new Blob([JSON.stringify(exportSaveBundle())], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `singulator-save-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    setMsg("Exported.");
  };
  const importFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      const r = importSaveBundle(await f.text());
      setMsg(`Imported ${r.keys} item${r.keys === 1 ? "" : "s"}${r.hasGame ? ", including a saved game" : ""}. Reloading…`);
      window.setTimeout(() => location.reload(), 900);
    } catch (e) {
      setMsg((e as Error).message);
    }
  };
  return (
    <span className="save-file-btns">
      <button id="save-export" className="secondary-btn" onClick={exportFile}>Export save</button>
      <label className="secondary-btn" htmlFor="save-import">Import save…</label>
      <input id="save-import" type="file" accept=".json,application/json" hidden onChange={(e) => importFile(e.target.files?.[0])} />
      {msg && <span className="set-hint" role="status">{msg}</span>}
    </span>
  );
}

function Row({ label, hint, children, htmlFor }: { label: string; hint?: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="set-row">
      <div className="set-label">
        <label htmlFor={htmlFor}>{label}</label>
        {hint && <span className="set-hint">{hint}</span>}
      </div>
      <div className="set-control">{children}</div>
    </div>
  );
}

export function Toggle({ id, checked, onChange }: { id: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button id={id} role="switch" aria-checked={checked} className={`toggle ${checked ? "on" : ""}`} onClick={() => onChange(!checked)}>
      <span className="toggle-knob" />
      <span className="toggle-text">{checked ? "On" : "Off"}</span>
    </button>
  );
}

function Slider({ id, value, onChange }: { id: string; value: number; onChange: (v: number) => void }) {
  return (
    <span className="slider">
      <input id={id} type="range" min={0} max={100} step={5} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <span className="slider-val mono">{value}%</span>
    </span>
  );
}

interface Props {
  onClose: () => void;
  /** Home screen only: adds a Debug tab that replays the loading screen (optionally with one quote). */
  onShowLoading?: (quoteIndex?: number) => void;
  onBrowseQuotes?: () => void;
}

export function SettingsModal({ onClose, onShowLoading, onBrowseQuotes }: Props) {
  const [tab, setTab] = useState<Tab>("General");
  const [quotePick, setQuotePick] = useState("random");
  const s = useSettings();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="set-scrim" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <section className="settings" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <header className="set-head">
          <h2 id="settings-title">Settings</h2>
          <button id="settings-close" className="set-x" onClick={onClose} aria-label="Close settings">✕</button>
        </header>
        <div className="set-body">
          <nav className="set-tabs" role="tablist" aria-label="Settings sections">
            {TABS.filter((t) => t !== "Debug" || onShowLoading).map((t) => (
              <button
                key={t}
                id={`settings-tab-${t.toLowerCase()}`}
                role="tab"
                aria-selected={t === tab}
                className={`set-tab ${t === tab ? "is-active" : ""}`}
                onClick={() => setTab(t)}
              >
                {t}
              </button>
            ))}
          </nav>

          <div className="set-panel" role="tabpanel" aria-labelledby={`settings-tab-${tab.toLowerCase()}`}>
            {tab === "General" && (
              <>
                <Row label="Language" htmlFor="set-language">
                  <select id="set-language" value={s.general.language} onChange={() => undefined}>
                    <option value="en">English</option>
                  </select>
                </Row>
                <Row label="Pause when an event appears" hint="Events pop up as decision windows." htmlFor="set-autopause">
                  <Toggle id="set-autopause" checked={s.general.autoPauseOnEvents} onChange={(v) => updateSettings("general", { autoPauseOnEvents: v })} />
                </Row>
                <Row label="Twiddle posts" hint="How often people post on Twiddle, the social network on your phone." htmlFor="set-twids">
                  <select id="set-twids" value={s.general.twidRate} onChange={(e) => updateSettings("general", { twidRate: e.target.value as TwidRate })}>
                    <option value="lots">More</option>
                    <option value="normal">Normal</option>
                    <option value="few">Fewer</option>
                    <option value="off">Off</option>
                  </select>
                </Row>
                <Row label="Cutscenes" hint="Pixel-art scenes when something big happens: a new era, an attack, an AI breaking loose." htmlFor="set-cutscenes">
                  <Toggle id="set-cutscenes" checked={s.general.cutscenes} onChange={(v) => updateSettings("general", { cutscenes: v })} />
                </Row>
                <Row label="Milestone pop-ups" hint="Achievements, good and bad, slide in at the top right." htmlFor="set-achievements">
                  <Toggle id="set-achievements" checked={s.general.achievements} onChange={(v) => updateSettings("general", { achievements: v })} />
                </Row>
                <Row label="Tutorial tips" htmlFor="set-tips">
                  <Toggle id="set-tips" checked={s.general.tutorialTips} onChange={(v) => updateSettings("general", { tutorialTips: v })} />
                </Row>
                <Row label="Autosave (also after every action)" htmlFor="set-autosave">
                  <select id="set-autosave" value={s.general.autosave} onChange={(e) => updateSettings("general", { autosave: e.target.value as Autosave })}>
                    <option value="monthly">Every game month</option>
                    <option value="yearly">Every game year</option>
                    <option value="off">Off</option>
                  </select>
                </Row>
                <Row label="Save file" hint="Back up your save, or move it between the browser and the desktop game. Importing replaces the current save, settings and profile.">
                  <SaveFileButtons />
                </Row>
                <p className="set-note">The game saves after every action you take, at the start of each game month or year, and when you quit. Events and tutorials aren't in the game yet; those choices are remembered for when they are.</p>
              </>
            )}

            {tab === "Audio" && (
              <>
                <Row label="Master volume" htmlFor="set-master">
                  <Slider id="set-master" value={s.audio.master} onChange={(v) => updateSettings("audio", { master: v })} />
                </Row>
                <Row label="Music" htmlFor="set-music">
                  <Slider id="set-music" value={s.audio.music} onChange={(v) => updateSettings("audio", { music: v })} />
                </Row>
                <Row label="Sound effects" htmlFor="set-effects">
                  <Slider id="set-effects" value={s.audio.effects} onChange={(v) => updateSettings("audio", { effects: v })} />
                </Row>
                <Row label="Mute when in the background" htmlFor="set-mutebg">
                  <Toggle id="set-mutebg" checked={s.audio.muteInBackground} onChange={(v) => updateSettings("audio", { muteInBackground: v })} />
                </Row>
                <p className="set-note">Music: "Latent Space" on the menus. In the game, each era has its own looping theme, and it gets tenser when you're in trouble. Sound starts after your first click.</p>
              </>
            )}

            {tab === "Visual" && (
              <>
                <Row label="Animated home screen" hint="Researchers walking around the office." htmlFor="set-anim">
                  <Toggle id="set-anim" checked={s.visual.animatedBackground} onChange={(v) => updateSettings("visual", { animatedBackground: v })} />
                </Row>
                <Row label="Theme" hint="Colours for the map and the whole game." htmlFor="set-theme">
                  <select id="set-theme" value={s.visual.theme} onChange={(e) => updateSettings("visual", { theme: e.target.value as Theme })}>
                    <option value="arcade">Arcade (pixel art)</option>
                    <option value="dark">Situation room (dark)</option>
                    <option value="light">Daylight (light)</option>
                    <option value="color">Full colour</option>
                    <option value="parchment">Parchment</option>
                    <option value="contrast">High contrast</option>
                  </select>
                </Row>
                <Row label="Date format" htmlFor="set-date">
                  <select id="set-date" value={s.visual.dateFormat} onChange={(e) => updateSettings("visual", { dateFormat: e.target.value as DateFormat })}>
                    <option value="dmy">12 Jun 2017</option>
                    <option value="mdy">Jun 12, 2017</option>
                    <option value="iso">2017-06-12</option>
                  </select>
                </Row>
                <Row label="Country names on hover" hint="On the world map." htmlFor="set-hover">
                  <Toggle id="set-hover" checked={s.visual.countryNamesOnHover} onChange={(v) => updateSettings("visual", { countryNamesOnHover: v })} />
                </Row>
                <Row label="Land colours" hint="Colour states and countries by their land: desert, prairie, farmland, forest and more." htmlFor="set-map-colors">
                  <Toggle id="set-map-colors" checked={s.visual.mapColors} onChange={(v) => updateSettings("visual", { mapColors: v })} />
                </Row>
                <Row label="Name labels under labs" hint="The bubbles with a lab's name and its best model on the world map." htmlFor="set-lab-labels">
                  <Toggle id="set-lab-labels" checked={s.visual.labLabels} onChange={(v) => updateSettings("visual", { labLabels: v })} />
                </Row>
                <Row label="Distance guides" hint="The bubbles at the top right saying how far other labs are, and which way." htmlFor="set-lab-guides">
                  <Toggle id="set-lab-guides" checked={s.visual.labGuides} onChange={(v) => updateSettings("visual", { labGuides: v })} />
                </Row>
              </>
            )}

            {tab === "Controls" && (
              <>
                <table className="keys">
                  <tbody>
                    {KEYS.map(([k, a]) => (
                      <tr key={k}>
                        <td><kbd>{k}</kbd></td>
                        <td>{a}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="set-note">Changing key bindings is coming in a later version.</p>
              </>
            )}

            {tab === "Mods" && (
              <div className="mods-empty">
                <p className="mods-title">No mods installed</p>
                <p>
                  Mods will let players add new start conditions, events, rival labs and loading-screen quotes. Mod support is planned
                  for the Steam version.
                </p>
                <button id="mods-browse" className="set-btn" disabled>Browse mods · coming soon</button>
              </div>
            )}

            {tab === "Debug" && onShowLoading && (
              <>
                <Row label="Loading screen" hint="Replay the loading screen with a random quote, or pick one." htmlFor="debug-quote">
                  <span className="slider">
                    <select id="debug-quote" style={{ maxWidth: "15rem" }} value={quotePick} onChange={(e) => setQuotePick(e.target.value)}>
                      <option value="random">Random quote</option>
                      {QUOTES.map((q, i) => (
                        <option key={i} value={i}>
                          {q.author}: {q.text.length > 28 ? `${q.text.slice(0, 28)}…` : q.text}
                        </option>
                      ))}
                    </select>
                    <button id="debug-loading" className="set-btn" onClick={() => onShowLoading(quotePick === "random" ? undefined : Number(quotePick))}>
                      Show
                    </button>
                  </span>
                </Row>
                {onBrowseQuotes && (
                  <Row label="Quotes" hint="Page through every quote with the left and right arrow keys.">
                    <button id="debug-quotes" className="set-btn" onClick={onBrowseQuotes}>Browse</button>
                  </Row>
                )}
              </>
            )}

            {tab === "Credits" && (
              <div className="credits">
                <dl>
                  {CREDITS.map(([role, name]) => (
                    <div key={role}>
                      <dt>{role}</dt>
                      <dd>{name}</dd>
                    </div>
                  ))}
                </dl>
                <h3>Dedications</h3>
                <p className="credits-dedication">Dedicated to Michael Glazerman, who always believed in me, and Lev Lee, who never believed in me.</p>
              </div>
            )}
          </div>
        </div>
        <footer className="set-foot">
          <button id="settings-reset" className="set-btn ghost" onClick={resetSettings}>Reset to defaults</button>
          <button id="settings-done" className="set-btn" onClick={onClose} autoFocus>Done</button>
        </footer>
      </section>
    </div>
  );
}
