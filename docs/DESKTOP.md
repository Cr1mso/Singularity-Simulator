# The Windows desktop app

Singularity Simulator runs as a normal Windows program: `Game development\Builds\Singulator\Singulator.exe`.
No browser, dev server, internet connection or installer is needed; copy the whole `Singulator` folder anywhere.

## Build it

```
npm install
npm run setup:assets     # the purchased American Blocks art into public\vendor (not in git; see MAP_GUIDE.md)
npm run package:win      # vite build, then ..\Builds\Singulator (Electron runtime + resources\app.asar)
```

`scripts/package-desktop.mjs` copies the Electron runtime from `node_modules\electron\dist`, renames it to
`Singulator.exe`, and packs `package.json`, `electron\` and `dist\` into `resources\app.asar`. (It does what
`@electron/packager` does; the packager's zip extraction hangs on this machine's Node 26, as did Electron's own
installer, whose zip was unpacked by hand into `node_modules\electron\dist`.) If that folder is missing after a fresh
`npm install`, run `node node_modules\electron\install.js`, or unzip Electron's cached
`%LOCALAPPDATA%\electron\Cache\*\electron-v33.4.11-win32-x64.zip` into `node_modules\electron\dist` and write
`electron.exe` into `node_modules\electron\path.txt`.

`npm run desktop` runs the current build in Electron without packaging.

## How it works

- `electron/main.cjs` serves `dist\` from the fixed origin `app://singulator/` (a custom protocol), so local storage
  belongs to one stable origin and survives restarts and updates.
- `electron/preload.cjs` exposes only `toggleFullscreen` to the page.
- F11 or Alt+Enter: fullscreen. Ctrl+Shift+I: developer tools. The window remembers its size, place, maximised and
  fullscreen state (`window.json` in the save folder). A second launch focuses the running window.
- Links (the art credit) open in your browser, never inside the game.

## Saves

- Where: `%APPDATA%\Singulator` (Electron keeps local storage under `Local Storage\leveldb` there). Saves,
  settings, your profile and which cutscenes you've seen are all there. The build folder holds no saves, so
  replacing or moving the build never loses them.
- Moving a save between the browser game and the desktop game, or backing it up: **Settings → General → Save
  file → Export save** writes a `.json` file with everything the game keeps; **Import save…** reads one and
  reloads the game.
- Old browser saves (from `npm run dev` or the artifact preview) live in that browser's storage for that address;
  export them there and import them in the desktop app.
- Tests use a throwaway folder instead (`SINGULATOR_USER_DATA`), so they never touch your saves.

## Check it

`node scripts/qa/desktop.cjs` drives the packaged exe with no dev server: launch, new game, the opening and Skip,
Bay Area and San Francisco art, F11, resizing, time controls, then it closes the app, opens it again and continues the
same game. Screenshots and results go to `Game development\Reports\desktop-test`.

`node scripts/qa/perf.cjs <label>` measures navigation in the packaged exe (docs/PERFORMANCE.md).
