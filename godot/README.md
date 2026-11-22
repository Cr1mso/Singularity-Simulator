# Singularity Simulator: desktop version (Godot 4 + C#)

The desktop/Steam build of the game, rebuilt in Godot 4 with C#. The web version (TypeScript, in `../src`)
stays as it is; this folder doesn't touch it.

## Layout

- `Engine/`: the rules and content in plain C# (.NET 8, no Godot), a port of `src/engine`. Content
  (`Engine/Data/content.json`) is generated from `src/content`, so content edits reach both versions.
- `Engine.Tests/`: xUnit tests, including parity tests that replay reference games recorded from the
  TypeScript engine and check the C# engine ends up in the same state.
- `parity/`: those recordings (`traces/*.json.gz`) and the building blocks (`primitives.json`).
- `Game/`: the Godot project (open `Game/project.godot` in Godot 4.7 .NET).
- `tools/`: the TypeScript scripts that write `parity/` and `content.json`.

## Commands

From the repo root:

- `npm run godot:content`: rewrite `Engine/Data/content.json` from `src/content`.
- `npm run godot:traces`: re-record the reference games (about a minute and a half).

From `godot/`:

- `dotnet test`: build the engine and run the tests.
- Open `Game/project.godot` in the Godot 4.7 .NET editor to run the game.

## Where the rules live

`Engine/Rules/` mirrors `src/engine/`: `G.*.cs` is `game.ts` (one partial class split by subject: `G.Tick.cs`
is the daily tick), `Strategy.cs` is `strategy.ts`, `Agi.cs` is `agi.ts`, `Bot.cs` is `bot.ts`, `Arena.cs`
is `arena.ts` and `Debug.cs` the parts of `debug.ts` the recordings use. Names are the TypeScript ones in
PascalCase, so a function is found in both by name.

## Keeping the two versions in step

The engine is ported by hand from TypeScript and kept identical to it: same random numbers (`Core/Rand.cs`),
same dates (ISO strings, `Core/Dates.cs`), same number handling (`Core/Js.cs`: JavaScript rounding and
formatting; use it, not `Math.Round` or `ToString`), and the same state shape, so a state serialises to the
same JSON. When a rule changes in `src/engine`, rerun `npm run godot:traces`; the parity tests then show
where the C# engine differs until the same change is made here.

## Plan

1. **Rules and content in C#** (done): game state and new games, the daily tick, actions, strategy,
   after-AGI, bots and Vanilla. All nine recorded games (six story starts played by the medium bot for up
   to two years, the AGI phase, two Vanilla worlds) replay day by day to the same state, to nine
   significant figures (the last digits of `Math.pow`/`exp` differ between .NET and V8).
2. **Playable shell**: menus, new game, time controls, the bottom bar, Operations, Skills, Investors and
   the core windows, in Godot UI with an Arcade-style theme; pixel icons converted to PNGs.
3. **Map and art**: the world map (state shapes pre-processed into a data file), HQ designs, campus
   scenes, cutscenes, the office scene.
4. **Audio**: each music track recorded once from the web version into audio files.
5. **Steam**: Steamworks (achievements, cloud saves) and Windows, Mac and Linux exports.
