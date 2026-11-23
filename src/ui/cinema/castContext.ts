// Who "you" are in cutscenes: your profile look and founder name, set by GameScreen before anything plays.
// Cutscene pictures only read it; nothing here changes the game.
import type { PixelLook } from "../../content/cast";

const DEFAULT: PixelLook = { skin: 1, hair: "short", hairColor: "darkbrown", outfit: "tee", color: "blue", mouth: "smile", bg: "slate" };
let player = { look: DEFAULT, name: "You" };
export function setCinemaPlayer(look: PixelLook, name: string) { player = { look, name }; }
export function cinemaPlayer() { return player; }
