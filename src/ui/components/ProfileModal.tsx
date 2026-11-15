// Your profile: your name and how your character looks. Opened by the profile button beside Settings.
import { useEffect, useState } from "react";
import { BG, HAIR, HAIR_STYLES, SHIRT, SKIN, Avatar } from "./Avatar";
import { Toggle } from "./SettingsModal";
import { updateProfile, useProfile, type Look } from "../profile";

type ColorKey = "skin" | "hairColor" | "shirt" | "background";
const SWATCHES: { key: ColorKey; label: string; colors: string[] }[] = [
  { key: "skin", label: "Skin", colors: SKIN },
  { key: "hairColor", label: "Hair colour", colors: HAIR },
  { key: "shirt", label: "Shirt", colors: SHIRT },
  { key: "background", label: "Background", colors: BG },
];

const rand = (n: number) => Math.floor(Math.random() * n);
function randomLook(): Look {
  return {
    skin: rand(SKIN.length),
    hairStyle: rand(HAIR_STYLES.length),
    hairColor: rand(HAIR.length),
    shirt: rand(SHIRT.length),
    background: rand(BG.length),
    glasses: Math.random() < 0.3,
    beard: Math.random() < 0.25,
  };
}

interface Props {
  onClose: () => void;
  /** In a game: also give your founder the new name. */
  onRename?: (name: string) => void;
}

export function ProfileModal({ onClose, onRename }: Props) {
  const profile = useProfile();
  const [name, setName] = useState(profile.name);
  const [company, setCompany] = useState(profile.company);
  const look = profile.look;
  const setLook = (patch: Partial<Look>) => updateProfile({ look: { ...look, ...patch } });

  const close = () => {
    const n = name.trim().slice(0, 40);
    if (n !== profile.name) updateProfile({ name: n });
    const c = company.trim().slice(0, 40);
    if (c !== profile.company) updateProfile({ company: c });
    if (n && onRename) onRename(n);
    onClose();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="set-scrim" onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <section className="settings profile" role="dialog" aria-modal="true" aria-labelledby="profile-title">
        <header className="set-head">
          <h2 id="profile-title">Profile</h2>
          <button id="profile-close" className="set-x" onClick={close} aria-label="Close profile">✕</button>
        </header>
        <div className="profile-body">
          <div className="profile-preview">
            <Avatar id="you" look={look} size={160} />
            <p className="profile-name">{name.trim() || "You"}</p>
            <button id="profile-random" className="set-btn ghost" onClick={() => setLook(randomLook())}>
              Randomize
            </button>
          </div>
          <div className="set-panel">
            <div className="set-row profile-name-row">
              <div className="set-label">
                <label htmlFor="profile-name">Your name</label>
                <span className="set-hint">{onRename ? "Also renames you in this game." : "New games start with it."}</span>
              </div>
              <input
                id="profile-name"
                className="profile-input"
                value={name}
                maxLength={40}
                autoComplete="off"
                placeholder="e.g. Ada Okafor"
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="set-row profile-name-row">
              <div className="set-label">
                <label htmlFor="profile-company">Company name</label>
                <span className="set-hint">New games start with it.</span>
              </div>
              <input
                id="profile-company"
                className="profile-input"
                value={company}
                maxLength={40}
                autoComplete="off"
                placeholder="e.g. Lantern Labs"
                onChange={(e) => setCompany(e.target.value)}
              />
            </div>
            <div className="set-row">
              <div className="set-label"><span className="profile-label">Hair</span></div>
              <div className="profile-chips" role="radiogroup" aria-label="Hair style">
                {HAIR_STYLES.map((h, i) => (
                  <button
                    key={h}
                    id={`profile-hair-${h.toLowerCase()}`}
                    role="radio"
                    aria-checked={look.hairStyle === i}
                    className={`profile-chip ${look.hairStyle === i ? "is-on" : ""}`}
                    onClick={() => setLook({ hairStyle: i })}
                  >
                    {h}
                  </button>
                ))}
              </div>
            </div>
            {SWATCHES.map((s) => (
              <div key={s.key} className="set-row">
                <div className="set-label"><span className="profile-label">{s.label}</span></div>
                <div className="profile-swatches" role="radiogroup" aria-label={s.label}>
                  {s.colors.map((c, i) => (
                    <button
                      key={c}
                      id={`profile-${s.key}-${i}`}
                      role="radio"
                      aria-checked={look[s.key] === i}
                      aria-label={`${s.label} ${i + 1}`}
                      className={`profile-swatch ${look[s.key] === i ? "is-on" : ""}`}
                      style={{ background: c }}
                      onClick={() => setLook({ [s.key]: i })}
                    />
                  ))}
                </div>
              </div>
            ))}
            <div className="set-row">
              <div className="set-label"><label htmlFor="profile-glasses">Glasses</label></div>
              <Toggle id="profile-glasses" checked={look.glasses} onChange={(v) => setLook({ glasses: v })} />
            </div>
            <div className="set-row">
              <div className="set-label"><label htmlFor="profile-beard">Beard</label></div>
              <Toggle id="profile-beard" checked={look.beard} onChange={(v) => setLook({ beard: v })} />
            </div>
          </div>
        </div>
        <footer className="set-foot">
          <span className="set-hint">Saved in this browser.</span>
          <button id="profile-done" className="set-btn" onClick={close}>Done</button>
        </footer>
      </section>
    </div>
  );
}
