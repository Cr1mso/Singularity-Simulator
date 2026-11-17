# Singularity Simulator

A strategy game about running an AI lab during the race to superintelligence. You win by building an aligned ASI before anyone else builds one at all.

Currently a web prototype (React + TypeScript + Vite). Planned for web, Steam, the App Store and Google Play.

- Quickest: open `PLAY.html` (one self-contained file) in a browser.
- `npm install`, then `npm run dev` to play locally.
- `npm run build` for a normal web build in `dist/`.
- `npm run build:artifact` for a single shareable HTML file.

See `CLAUDE.md` for how the code is laid out, and `docs/game-design-and-dev-plan.md` for the game design.

## The cinematic layer

- **Eras.** The run moves through six eras (The Garage, Venture, The Scaling Race, Human Parity, The Singularity, and Collapse), set by your objectives and by the world: your first release, a model at intelligence 20, then 100, anyone's AGI, an AI loose. Each opens with a cutscene and has its own looping theme. The era badge in the tab bar opens the Chronicle: eras, achievements, and cutscenes to watch again.
- **Cutscenes.** Full-screen, animated 256x128 pixel art (two 128x128 squares), with typed captions. Good news looks warm; bad news (attacks, the federal agent, escapes, the robot revolution) is dark. Smaller events show as a 128x128 "vision" card in the corner.
- **Achievements.** Gold, purple ("sneaky") and red ("dark milestone") pop-ups, top right.
- **Music.** Synthesised live: one theme per era, with a stress layer (a clock, a heartbeat, a high drone) that grows when money runs low, a federal case is open, the race is nearly lost or an AI is loose.
- **Operations** is a board of stations with pixel icons. Each opens its own small window, so nothing scrolls.
- Settings → General turns cutscenes and achievement pop-ups off; Settings → Visual has the Arcade theme (default) and the older ones. The debug menu (`) can play any cutscene, and `npm run dev` then `/dev/scenes.html` shows every scene at once.
