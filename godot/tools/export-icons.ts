// Writes the web version's 16x16 pixel icons (src/ui/pixel/iconData.ts) as JSON for the Godot game, which turns
// them into textures when it starts. Rerun after adding an icon.
//
// Run from the repo root: npm run godot:icons
import { writeFileSync } from "node:fs";
import { ICON_DATA, PIXEL_PALETTE } from "../../src/ui/pixel/iconData";

writeFileSync("godot/Game/Data/icons.json", JSON.stringify({ generatedFrom: "src/ui/pixel/iconData.ts", palette: PIXEL_PALETTE, icons: ICON_DATA }));
console.log(`${Object.keys(ICON_DATA).length} icons written`);
