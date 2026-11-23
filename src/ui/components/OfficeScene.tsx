import { useEffect, useRef } from "react";

// Animated home-screen background: a bright AI-lab office. Big-headed researchers wander across the floor
// carrying things, and now and then one sits at the computer and types for a while.

type Item = "papers" | "coffee" | "laptop" | "clipboard" | "none";
type HairStyle = "short" | "bun" | "long" | "curly" | "bald" | "spiky";

interface Look {
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  shirt: string;
  coat: boolean;
  glasses: boolean;
}

type Mover = "walking" | "toDesk" | "leaving";

interface Walker {
  look: Look;
  x: number;
  dir: 1 | -1;
  speed: number; // px per second at scale 1
  lane: number; // target lane: 0 = back (computer lane), 1-2 = front lanes
  laneF: number; // current lane position; eases toward `lane` so side-steps look smooth
  item: Item;
  phase: number;
  state: Mover | "sitting" | "bumped";
  resume: Mover; // what to go back to after a bump or a fall
  timer: number;
  knock: number; // knock-back speed after a bump
  cooldown: number; // seconds before this walker can bump again
  dropped: { item: Item; x: number; y: number; dir: 1 | -1 } | null; // what they dropped in a bump, in scene px
  bumpEnd: number; // when the bump animation finishes
  partner: Walker | null; // someone they've agreed to bump into
  sitLeft: number; // seconds left at the computer
}

// Timeline of a bump, in seconds: stagger back, bend down and grab what was dropped, stand up.
const BUMP = { stagger: 0.45, grab: 0.85, end: 1.15 };
const ease = (x: number) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;

const SKINS = ["#f6d3b3", "#e8b48a", "#c98b5e", "#9a6440", "#6e452a", "#f1c7a1"];
const HAIRS = ["#2b2118", "#5a3a22", "#a8672f", "#e0b45c", "#1d1d24", "#8f8f96", "#b5462f"];
const SHIRTS = ["#3f7cc4", "#e06a4f", "#4caf86", "#8d6cc9", "#f0b53c", "#2f9bb5", "#d4567f", "#5b6b7a"];
const STYLES: HairStyle[] = ["short", "bun", "long", "curly", "bald", "spiky"];
const ITEMS: Item[] = ["papers", "papers", "papers", "coffee", "laptop", "clipboard", "none"];

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

function randomLook(): Look {
  return {
    skin: pick(SKINS),
    hair: pick(HAIRS),
    hairStyle: pick(STYLES),
    shirt: pick(SHIRTS),
    coat: Math.random() < 0.35,
    glasses: Math.random() < 0.35,
  };
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

// ---------- Characters (drawn facing right, origin at the feet, 1 unit = 1px at scale 1) ----------

function drawHead(ctx: CanvasRenderingContext2D, look: Look, blink: boolean) {
  const hy = -56;
  // back hair
  ctx.fillStyle = look.hair;
  if (look.hairStyle === "long") {
    roundRect(ctx, -19, hy - 10, 30, 34, 12);
    ctx.fill();
  }
  // face
  ctx.fillStyle = look.skin;
  ctx.beginPath();
  ctx.ellipse(0, hy, 18, 19, 0, 0, Math.PI * 2);
  ctx.fill();
  // ear
  ctx.beginPath();
  ctx.ellipse(-6, hy + 2, 3.5, 4.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = look.skin;
  ctx.fill();
  // top hair
  ctx.fillStyle = look.hair;
  switch (look.hairStyle) {
    case "short":
    case "long":
      ctx.beginPath();
      ctx.ellipse(-1, hy - 8, 19, 13, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-19, hy - 9, 9, 10);
      break;
    case "bun":
      ctx.beginPath();
      ctx.ellipse(-1, hy - 8, 19, 13, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-12, hy - 18, 8, 0, Math.PI * 2);
      ctx.fill();
      break;
    case "curly":
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.arc(i * 5.5, hy - 15 + Math.abs(i) * 1.6, 6.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(-16, hy - 4, 6, 0, Math.PI * 2);
      ctx.fill();
      break;
    case "spiky":
      ctx.beginPath();
      ctx.moveTo(-19, hy - 2);
      for (let i = 0; i <= 6; i++) ctx.lineTo(-19 + i * 6.3, hy - (i % 2 ? 26 : 14));
      ctx.lineTo(19, hy - 4);
      ctx.closePath();
      ctx.fill();
      break;
    case "bald":
      ctx.beginPath();
      ctx.ellipse(-12, hy - 2, 6, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
  }
  // eyes (3/4 view, looking the way they walk)
  ctx.fillStyle = "#1f2328";
  if (blink) {
    ctx.fillRect(3, hy + 1, 4, 1.4);
    ctx.fillRect(11, hy + 1, 4, 1.4);
  } else {
    ctx.beginPath();
    ctx.ellipse(5, hy + 1, 1.9, 2.6, 0, 0, Math.PI * 2);
    ctx.ellipse(13, hy + 1, 1.9, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // glasses
  if (look.glasses) {
    ctx.strokeStyle = "#2a2f36";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(5, hy + 1, 4.6, 0, Math.PI * 2);
    ctx.moveTo(17.6, hy + 1);
    ctx.arc(13, hy + 1, 4.6, 0, Math.PI * 2);
    ctx.moveTo(-2, hy);
    ctx.lineTo(0.4, hy + 1);
    ctx.stroke();
  }
  // mouth and cheek
  ctx.strokeStyle = "#7a3b2a";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(10, hy + 8, 3.2, 0.2, Math.PI - 0.6);
  ctx.stroke();
  ctx.fillStyle = "rgba(240,120,110,0.25)";
  ctx.beginPath();
  ctx.arc(15, hy + 6, 2.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawTorso(ctx: CanvasRenderingContext2D, look: Look) {
  ctx.fillStyle = look.coat ? "#f7f9fb" : look.shirt;
  roundRect(ctx, -11, -39, 22, 27, 7);
  ctx.fill();
  if (look.coat) {
    ctx.fillStyle = look.shirt;
    ctx.beginPath();
    ctx.moveTo(-2, -39);
    ctx.lineTo(8, -39);
    ctx.lineTo(3, -28);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#cfd6dc";
    ctx.lineWidth = 1;
    roundRect(ctx, -11, -39, 22, 27, 7);
    ctx.stroke();
  }
}

function drawItem(ctx: CanvasRenderingContext2D, item: Item, t: number) {
  switch (item) {
    case "papers":
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i % 2 ? "#ffffff" : "#f1f3f5";
        ctx.strokeStyle = "#c4ccd3";
        ctx.lineWidth = 0.8;
        ctx.save();
        ctx.translate(16, -30 - i * 2.4);
        ctx.rotate((i - 1.5) * 0.06 + Math.sin(t * 3 + i) * 0.02);
        ctx.fillRect(-9, -2, 18, 3);
        ctx.strokeRect(-9, -2, 18, 3);
        ctx.restore();
      }
      break;
    case "coffee":
      ctx.fillStyle = "#ffffff";
      roundRect(ctx, 12, -36, 9, 11, 2);
      ctx.fill();
      ctx.strokeStyle = "#c4ccd3";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = "#b4562f";
      ctx.fillRect(12, -31, 9, 3);
      ctx.strokeStyle = "rgba(150,160,170,0.6)";
      ctx.beginPath();
      ctx.moveTo(16, -39);
      ctx.quadraticCurveTo(14 + Math.sin(t * 4) * 2, -43, 17, -47);
      ctx.stroke();
      break;
    case "laptop":
      ctx.fillStyle = "#9aa4ad";
      roundRect(ctx, 6, -34, 20, 13, 2);
      ctx.fill();
      ctx.fillStyle = "#cfd6dc";
      ctx.beginPath();
      ctx.arc(16, -27.5, 2, 0, Math.PI * 2);
      ctx.fill();
      break;
    case "clipboard":
      ctx.fillStyle = "#b07a45";
      roundRect(ctx, 9, -38, 13, 17, 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(11, -35, 9, 12);
      ctx.fillStyle = "#8a96a0";
      ctx.fillRect(12.5, -33, 6, 1);
      ctx.fillRect(12.5, -30.5, 5, 1);
      ctx.fillRect(12.5, -28, 6, 1);
      break;
    case "none":
      break;
  }
}

function drawWalking(ctx: CanvasRenderingContext2D, w: Walker, t: number, shadow = true) {
  const swing = Math.sin(w.phase) * 0.55;
  const bob = Math.abs(Math.cos(w.phase)) * 1.6;
  const pants = "#3a4553";
  if (shadow) {
    ctx.fillStyle = "rgba(40,60,80,0.12)";
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(0, -bob);
  // legs
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(0, -13);
    ctx.rotate(swing * s);
    ctx.fillStyle = pants;
    roundRect(ctx, -3.5, 0, 7, 13, 3);
    ctx.fill();
    ctx.fillStyle = "#23272d";
    roundRect(ctx, -3.5, 10, 9, 4, 2);
    ctx.fill();
    ctx.restore();
  }
  // back arm
  const carrying = w.item !== "none";
  ctx.fillStyle = w.look.coat ? "#e8edf1" : w.look.shirt;
  ctx.save();
  ctx.translate(-2, -35);
  ctx.rotate(carrying ? -1.1 : -swing * 0.8);
  roundRect(ctx, -3, 0, 6, 15, 3);
  ctx.fill();
  ctx.restore();
  drawTorso(ctx, w.look);
  drawItem(ctx, w.item, t);
  // front arm
  ctx.fillStyle = w.look.coat ? "#f7f9fb" : w.look.shirt;
  ctx.save();
  ctx.translate(2, -35);
  ctx.rotate(carrying ? -1.25 : swing * 0.8);
  roundRect(ctx, -3, 0, 6, 15, 3);
  ctx.fill();
  ctx.fillStyle = w.look.skin;
  ctx.beginPath();
  ctx.arc(0, 15, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const blink = (t + w.speed) % 3.7 < 0.12;
  drawHead(ctx, w.look, blink);
  ctx.restore();
}

function drawSitting(ctx: CanvasRenderingContext2D, look: Look, t: number) {
  // Origin is the chair seat front, at floor level. Facing right toward the desk.
  const pants = "#3a4553";
  ctx.fillStyle = pants;
  roundRect(ctx, -6, -24, 20, 7, 3); // thighs
  ctx.fill();
  roundRect(ctx, 9, -24, 7, 22, 3); // shins
  ctx.fill();
  ctx.fillStyle = "#23272d";
  roundRect(ctx, 9, -4, 10, 4, 2);
  ctx.fill();
  ctx.save();
  ctx.translate(-4, -8);
  drawTorso(ctx, look);
  // arms reaching to the keyboard, alternating as they type
  for (const [dx, ph] of [[-2, 0], [2, Math.PI]] as const) {
    const tap = Math.max(0, Math.sin(t * 18 + ph)) * 0.18;
    ctx.save();
    ctx.translate(dx, -35);
    ctx.rotate(-1.7 + tap);
    ctx.fillStyle = look.coat ? (dx < 0 ? "#e8edf1" : "#f7f9fb") : look.shirt;
    roundRect(ctx, -3, 0, 6, 22, 3);
    ctx.fill();
    ctx.fillStyle = look.skin;
    ctx.beginPath();
    ctx.arc(0, 22, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const nod = Math.sin(t * 2.2) * 0.04;
  ctx.save();
  ctx.translate(0, -38);
  ctx.rotate(nod);
  ctx.translate(0, 38);
  drawHead(ctx, look, t % 4.1 < 0.12);
  ctx.restore();
  ctx.restore();
}

// ---------- Props ----------

// ---------- Twiddle, the social network on the office computer ----------

const TWIDDLE = "#6a4fd8";
const TYPE_TIME = 2.6; // seconds spent typing before posting

// Everyone posts from the shared company account, always in lowercase, always feeling it.
const ACCOUNT = "rooz";
const POSTS = [
  "really feeling the agi today",
  "short timelines. long walks. big compute.",
  "we're so back",
  "really feeling the agi",
  "the vibes in the office are immaculate rn",
  "can't say what we saw in the eval logs but wow",
  "scaling is a love language",
  "you are not ready for next quarter",
  "felt the agi in a meeting today. had to go for a walk",
  "walls are a state of mind",
  "someone left the model running over the weekend and now it has opinions",
  "the singularity will be lowercase",
  "everyone gets a genius in their pocket. ok back to work",
  "just had the most beautiful loss curve of my life",
  "ivan saw something. we don't talk about it",
  "it's so over (for the old world)",
];
const REPLIES = [
  "ratio", "source?", "this is fine", "doomer", "based", "lol", "yikes", "first", "wen release",
  "delete this", "big if true", "screenshotted", "o_O", "cope", "we're so back", "it's over", "touch grass",
  "vague-posting again", "what did ivan see", "hype", "agi confirmed??", "ok but why",
];

interface Post {
  look: Look;
  text: string;
}
interface Card extends Post {
  age: number;
  fade: number;
  replies: { text: string; x: number; age: number }[];
  nextReply: number;
}

function twiddleLogo(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(0.6, r * 0.32);
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 3.2;
    const rr = r * (0.12 + (0.88 * i) / 24);
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.stroke();
}

function shortCount(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}K`;
  return String(Math.floor(n));
}

function replyCount(age: number) {
  return Math.min(48_000, Math.floor(2.4 * (Math.exp(age * 1.7) - 1)));
}

/** The desk and the computer. `typing` is 0–1 while composing; `postAge` is set once the twid is posted. */
function drawDesk(ctx: CanvasRenderingContext2D, typing: number | null, postAge: number | null, t: number) {
  // Origin: desk front-left leg on the floor.
  ctx.fillStyle = "#c79a66";
  roundRect(ctx, -6, -46, 122, 8, 2);
  ctx.fill();
  ctx.fillStyle = "#a87d4e";
  ctx.fillRect(0, -38, 6, 38);
  ctx.fillRect(104, -38, 6, 38);
  ctx.fillRect(66, -38, 38, 26);
  ctx.fillStyle = "#c79a66";
  ctx.fillRect(70, -34, 30, 8);
  ctx.fillStyle = "#e8c48f";
  ctx.fillRect(81, -31, 8, 2);
  // keyboard
  ctx.fillStyle = "#5b6672";
  roundRect(ctx, 8, -50, 30, 4, 1.5);
  ctx.fill();
  // monitor
  ctx.fillStyle = "#3a434d";
  ctx.fillRect(59, -60, 6, 14);
  roundRect(ctx, 49, -62, 26, 4, 2);
  ctx.fill();
  roundRect(ctx, 28, -114, 68, 52, 4);
  ctx.fill();
  const sx = 31;
  const sy = -111;
  const sw = 62;
  const sh = 46;
  ctx.save();
  ctx.beginPath();
  ctx.rect(sx, sy, sw, sh);
  ctx.clip();
  ctx.fillStyle = "#f3f4fa";
  ctx.fillRect(sx, sy, sw, sh);
  // Twiddle header
  ctx.fillStyle = TWIDDLE;
  ctx.fillRect(sx, sy, sw, 8);
  twiddleLogo(ctx, sx + 4.5, sy + 4, 2.6, "#ffffff");
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 5.5px 'IBM Plex Sans', system-ui, sans-serif";
  ctx.fillText("Twiddle", sx + 9, sy + 6);
  let y = sy + 10;
  // compose box while typing
  if (typing !== null) {
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = TWIDDLE;
    ctx.lineWidth = 0.6;
    ctx.fillRect(sx + 2, y, sw - 4, 10);
    ctx.strokeRect(sx + 2, y, sw - 4, 10);
    ctx.fillStyle = "#3a434d";
    ctx.fillRect(sx + 5, y + 4, 40 * typing, 1.8);
    if (Math.floor(t * 3) % 2 === 0) ctx.fillRect(sx + 5 + 40 * typing, y + 3, 0.8, 4);
    ctx.fillStyle = TWIDDLE;
    roundRect(ctx, sx + sw - 13, y + 6, 9, 3, 1.5);
    ctx.fill();
    y += 12;
  }
  // feed; a freshly posted twid sits on top, highlighted, with its reply count
  const rows = postAge !== null ? ["mine", "a", "b"] : ["a", "b", "c"];
  for (const row of rows) {
    if (y > sy + sh) break;
    const mine = row === "mine";
    if (mine) {
      ctx.fillStyle = "rgba(106,79,216,0.12)";
      ctx.fillRect(sx, y - 1, sw, 12);
    }
    ctx.fillStyle = mine ? TWIDDLE : "#b9c1d6";
    ctx.beginPath();
    ctx.arc(sx + 5, y + 3, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mine ? "#3a434d" : "#c8cede";
    ctx.fillRect(sx + 10, y + 1, mine ? 38 : 30 + (row.charCodeAt(0) % 3) * 6, 1.8);
    ctx.fillRect(sx + 10, y + 4.5, mine ? 26 : 20, 1.8);
    if (mine && postAge !== null) {
      ctx.fillStyle = "#d0463b";
      ctx.font = "700 4.5px 'IBM Plex Sans', system-ui, sans-serif";
      ctx.fillText(`${shortCount(replyCount(postAge))} replies`, sx + 10, y + 10);
    }
    y += 13;
  }
  ctx.restore();
  // mug on the desk
  ctx.fillStyle = "#ffffff";
  roundRect(ctx, 100, -56, 9, 10, 2);
  ctx.fill();
  ctx.fillStyle = "#e06a4f";
  ctx.fillRect(100, -52, 9, 2);
}

/** The posted twid, floating above the monitor, with replies flying off it. Origin: the monitor's top centre. */
function drawCard(ctx: CanvasRenderingContext2D, c: Card) {
  const pop = ease(c.age / 0.3);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, c.fade)) * Math.min(1, c.age / 0.15);
  ctx.translate(0, -8 - 6 * pop);
  ctx.scale(0.6 + 0.4 * pop, 0.6 + 0.4 * pop);
  const W = 204;
  const H = 78;
  const x0 = -W / 2;
  const y0 = -H;
  // replies, drawn behind the card
  ctx.font = "600 9px 'IBM Plex Sans', system-ui, sans-serif";
  for (const r of c.replies) {
    const k = r.age / 1.4;
    ctx.save();
    ctx.globalAlpha *= Math.max(0, 1 - k) * Math.min(1, r.age / 0.12);
    const tw = ctx.measureText(r.text).width + 12;
    const bx = r.x - tw / 2;
    const by = y0 - 6 - k * 46;
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = TWIDDLE;
    ctx.lineWidth = 1;
    roundRect(ctx, bx, by - 13, tw, 15, 7.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#33304a";
    ctx.fillText(r.text, bx + 6, by - 2.5);
    ctx.restore();
  }
  // the card
  ctx.shadowColor = "rgba(40,40,80,0.18)";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = "#ffffff";
  roundRect(ctx, x0, y0, W, H, 8);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = "#d9dcef";
  ctx.lineWidth = 1;
  ctx.stroke();
  // pointer down to the monitor
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(-6, -0.5);
  ctx.lineTo(0, 7);
  ctx.lineTo(6, -0.5);
  ctx.fill();
  // company account avatar: a little brass badge
  ctx.fillStyle = "#c8a45a";
  ctx.beginPath();
  ctx.arc(x0 + 15, y0 + 15, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#4a3410";
  ctx.font = "700 10px 'IBM Plex Sans', system-ui, sans-serif";
  ctx.fillText("r", x0 + 12.5, y0 + 18.5);
  // name and handle
  ctx.fillStyle = "#1f2a33";
  ctx.fillText(ACCOUNT, x0 + 28, y0 + 14);
  const nw = ctx.measureText(ACCOUNT).width;
  ctx.fillStyle = "#7b8496";
  ctx.font = "500 8.5px 'IBM Plex Sans', system-ui, sans-serif";
  ctx.fillText(`@${ACCOUNT} · now`, x0 + 32 + nw, y0 + 14);
  twiddleLogo(ctx, x0 + W - 12, y0 + 11, 4.2, TWIDDLE);
  // twid text
  ctx.fillStyle = "#1f2a33";
  ctx.font = "500 10.5px 'IBM Plex Sans', system-ui, sans-serif";
  // wrap onto at most two lines
  const lines: string[] = [""];
  for (const word of c.text.split(" ")) {
    const next = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${word}` : word;
    if (ctx.measureText(next).width > W - 38 && lines[lines.length - 1]) lines.push(word);
    else lines[lines.length - 1] = next;
  }
  lines.slice(0, 2).forEach((line, i) => ctx.fillText(line, x0 + 28, y0 + 31 + i * 13));
  // counts climbing fast
  const replies = replyCount(c.age);
  ctx.font = "700 9px 'IBM Plex Mono', ui-monospace, monospace";
  ctx.fillStyle = "#d0463b";
  ctx.strokeStyle = "#d0463b";
  ctx.lineWidth = 1.2;
  roundRect(ctx, x0 + 28, y0 + 57, 10, 8, 3);
  ctx.stroke();
  ctx.fillText(shortCount(replies), x0 + 42, y0 + 64.5);
  ctx.fillStyle = "#e0457b";
  ctx.beginPath();
  const hx = x0 + 96;
  const hy = y0 + 59;
  ctx.moveTo(hx, hy + 6);
  ctx.bezierCurveTo(hx - 7, hy + 1, hx - 3, hy - 4, hx, hy - 0.5);
  ctx.bezierCurveTo(hx + 3, hy - 4, hx + 7, hy + 1, hx, hy + 6);
  ctx.fill();
  ctx.fillText(shortCount(replies * 3.7), x0 + 104, y0 + 64.5);
  ctx.restore();
}

function drawChair(ctx: CanvasRenderingContext2D) {
  // Origin: chair seat front, at floor level.
  ctx.fillStyle = "#4b5563";
  ctx.fillRect(-12, -14, 3, 14);
  ctx.fillRect(-26, -2, 30, 3);
  roundRect(ctx, -30, -20, 26, 6, 3);
  ctx.fill();
  roundRect(ctx, -34, -54, 7, 36, 3);
  ctx.fill();
}

// Deterministic pseudo-random numbers so the whiteboard scribbles look the same every frame.
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** A line of meaningless marker handwriting. */
function scribble(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, seed: number, color: string) {
  const r = seeded(seed);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  let cx = x;
  while (cx < x + len) {
    const word = 6 + r() * 14;
    ctx.beginPath();
    for (let i = 0; i <= word; i += 0.8) {
      const px = cx + i;
      const py = y + Math.sin(i * 1.7 + seed) * 2.4 * (0.6 + r() * 0.5) - (r() < 0.06 ? 4 : 0);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    cx += word + 3 + r() * 3;
  }
}

function sketchStrawberry(ctx: CanvasRenderingContext2D) {
  const body = (ox: number, oy: number) => {
    ctx.beginPath();
    ctx.moveTo(ox, -17 + oy);
    ctx.bezierCurveTo(22 + ox, -21 + oy, 24 + ox, 6 + oy, ox + 1, 25 + oy);
    ctx.bezierCurveTo(-23 + ox, 6 + oy, -21 + ox, -21 + oy, ox, -17 + oy);
  };
  // light hatching inside, like a quick marker sketch
  ctx.save();
  body(0, 0);
  ctx.clip();
  ctx.strokeStyle = "rgba(208,70,59,0.35)";
  ctx.lineWidth = 1;
  for (let i = -30; i < 40; i += 5) {
    ctx.beginPath();
    ctx.moveTo(i, 30);
    ctx.lineTo(i + 30, -24);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = "#d0463b";
  ctx.lineWidth = 1.6;
  body(0, 0);
  ctx.stroke();
  ctx.lineWidth = 0.8;
  body(1.2, -0.8);
  ctx.stroke();
  // seeds as little ticks
  ctx.lineWidth = 1.2;
  for (const [x, y] of [[-9, -6], [0, -9], [9, -6], [-12, 3], [-3, 2], [6, 2], [13, 4], [-6, 11], [3, 12], [0, 19]]) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 1, y + 2.5);
    ctx.stroke();
  }
  // leaves
  ctx.strokeStyle = "#2f8f6b";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-13, -15);
  for (let i = 0; i <= 6; i++) ctx.lineTo(-13 + i * 4.4, i % 2 ? -14 : -23);
  ctx.moveTo(0, -20);
  ctx.lineTo(1, -29);
  ctx.stroke();
}

/** A lumpy many-eyed blob with tentacles, drawn badly in marker, wearing a little smiley mask. */
function sketchShoggoth(ctx: CanvasRenderingContext2D, t: number) {
  const wob = (a: number) => Math.sin(a * 3) * 2.2 + Math.sin(a * 7 + 1) * 1.4;
  ctx.strokeStyle = "#2f8f6b";
  ctx.lineWidth = 1.4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // body: a wonky blob that doesn't quite close
  ctx.beginPath();
  for (let a = 0; a <= Math.PI * 2 + 0.25; a += 0.2) {
    const x = Math.cos(a) * (22 + wob(a));
    const y = Math.sin(a) * (14 + wob(a + 2) * 0.8) - 4;
    if (a === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  // tentacles, squiggling
  for (const [x0, dir] of [[-18, -1], [-9, -0.4], [2, 0.1], [12, 0.5], [20, 1]] as [number, number][]) {
    ctx.beginPath();
    ctx.moveTo(x0, 6);
    for (let i = 1; i <= 8; i++) ctx.lineTo(x0 + dir * i * 1.4 + Math.sin(i * 1.3 + t * 0.8 + x0) * 2, 6 + i * 2.3);
    ctx.stroke();
  }
  // too many eyes
  ctx.fillStyle = "#2a2f36";
  for (const [x, y, r] of [[-12, -10, 3], [-3, -13, 2.2], [8, -9, 3.4], [16, -3, 2], [-16, 0, 2.4], [2, -2, 1.8], [11, 3, 1.6]]) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + 0.5, y + 0.4, r * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  // the friendly mask, in the same green marker
  ctx.strokeStyle = "#2f8f6b";
  ctx.beginPath();
  ctx.arc(-26, -8, 5.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#2f8f6b";
  ctx.beginPath();
  ctx.arc(-28, -9.5, 0.8, 0, Math.PI * 2);
  ctx.arc(-24, -9.5, 0.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-26, -7.5, 2.6, 0.2, Math.PI - 0.2);
  ctx.stroke();
}

function sketchDachshund(ctx: CanvasRenderingContext2D) {
  ctx.strokeStyle = "#2a2f36";
  ctx.lineWidth = 1.5;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  // long body
  roundRect(ctx, 0, 0, 52, 12, 6);
  ctx.stroke();
  // little legs
  ctx.beginPath();
  for (const lx of [6, 12, 40, 46]) {
    ctx.moveTo(lx, 11);
    ctx.lineTo(lx + (lx % 2 ? 1 : -1), 18);
  }
  // tail
  ctx.moveTo(1, 4);
  ctx.quadraticCurveTo(-7, 0, -8, -7);
  // neck and head
  ctx.moveTo(47, 2);
  ctx.quadraticCurveTo(52, -6, 57, -7);
  ctx.quadraticCurveTo(64, -8, 72, -3);
  ctx.quadraticCurveTo(70, 1, 60, 1);
  ctx.quadraticCurveTo(55, 3, 52, 6);
  ctx.stroke();
  // floppy ear
  ctx.beginPath();
  ctx.ellipse(55, -2, 3, 6, 0.3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#2a2f36";
  ctx.beginPath();
  ctx.arc(61, -5, 1.1, 0, Math.PI * 2);
  ctx.arc(72, -3.5, 1.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawWhiteboard(ctx: CanvasRenderingContext2D, t: number) {
  const W = 240;
  const H = 140;
  ctx.fillStyle = "#b8c3cc";
  roundRect(ctx, -4, -4, W + 8, H + 8, 4);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);
  // smudges of old, half-erased marker
  ctx.fillStyle = "rgba(160,175,190,0.12)";
  ctx.fillRect(150, 48, 70, 26);
  ctx.fillRect(20, 52, 60, 18);

  // ominous title, slowly flickering and dripping
  const flicker = 0.82 + 0.18 * Math.sin(t * 1.3) * Math.sin(t * 3.7);
  ctx.save();
  ctx.globalAlpha = flicker;
  ctx.fillStyle = "#6e0d12";
  ctx.shadowColor = "rgba(120, 0, 10, 0.5)";
  ctx.shadowBlur = 6;
  ctx.font = "italic 500 22px 'Cormorant Garamond', Georgia, serif";
  ctx.fillText("What did Ivan see!?", 14, 26);
  ctx.restore();
  ctx.fillStyle = "#6e0d12";
  for (const [dx, len] of [[16, 7], [49, 11], [88, 5], [118, 9], [150, 6], [163, 12]]) {
    const l = len + Math.sin(t * 0.6 + dx) * 1.5;
    roundRect(ctx, 14 + dx, 28, 2, l, 1);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(15 + dx, 28 + l, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // scribbles that don't add up to anything
  scribble(ctx, 12, 52, 66, 11, "#2a62b8");
  scribble(ctx, 12, 62, 54, 23, "#2a62b8");
  scribble(ctx, 18, 72, 48, 37, "#2a2f36");
  scribble(ctx, 160, 50, 68, 41, "#2a62b8");
  scribble(ctx, 160, 60, 60, 53, "#2a2f36");
  scribble(ctx, 166, 70, 56, 67, "#2a62b8");
  ctx.fillStyle = "#2a62b8";
  ctx.font = "600 11px 'IBM Plex Sans', system-ui, sans-serif";
  ctx.fillText("∂?/∂r ≈ 3", 168, 90);
  ctx.fillText("Σ λ→∞", 20, 90);
  ctx.strokeStyle = "#d0463b";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(196, 86, 32, 10, -0.08, 0, Math.PI * 2);
  ctx.moveTo(86, 66);
  ctx.quadraticCurveTo(96, 62, 100, 72);
  ctx.moveTo(96, 69);
  ctx.lineTo(100, 72);
  ctx.lineTo(102, 67);
  ctx.moveTo(160, 82);
  ctx.quadraticCurveTo(148, 80, 142, 84);
  ctx.stroke();
  // a badly drawn shoggoth, and someone's guess about it
  ctx.save();
  ctx.translate(200, 114);
  sketchShoggoth(ctx, t);
  ctx.restore();
  ctx.save();
  ctx.translate(92, 134);
  ctx.rotate(-0.05);
  ctx.fillStyle = "#2f8f6b";
  ctx.font = "italic 600 11px 'Comic Sans MS', 'Chalkboard SE', 'IBM Plex Sans', cursive";
  ctx.fillText("Ram Shiftman?", 0, 0);
  ctx.restore();
  // arrow from the note up to the smiley mask, with a gap after the question mark
  ctx.strokeStyle = "#2f8f6b";
  ctx.lineWidth = 1.3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(158, 129);
  ctx.quadraticCurveTo(170, 128, 172, 115);
  ctx.moveTo(168.5, 118);
  ctx.lineTo(172, 115);
  ctx.lineTo(175, 118.5);
  ctx.stroke();

  // the strawberry, front and centre
  ctx.save();
  ctx.translate(120, 82);
  sketchStrawberry(ctx);
  ctx.restore();

  // a dachshund in the corner, for reasons nobody remembers
  ctx.save();
  ctx.translate(18, 112);
  sketchDachshund(ctx);
  ctx.restore();

  ctx.fillStyle = "#9aa4ad";
  ctx.fillRect(90, H, 60, 4);
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const rr = i % 2 ? r * 0.4 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

function drawBurst(ctx: CanvasRenderingContext2D, x: number, y: number, age: number, s: number) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - age / 0.7);
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.strokeStyle = "#f0b53c";
  ctx.lineWidth = 2.5;
  ctx.lineCap = "round";
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (i - 3) * 0.45;
    const r0 = 9 + age * 30;
    const r1 = 15 + age * 40;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.stroke();
  }
  star(ctx, 0, 0, 7 + age * 6, "#f0b53c");
  ctx.restore();
}

function drawFloorPaper(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, s: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s * 0.5);
  ctx.rotate(r);
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#b9c3cb";
  ctx.lineWidth = 1;
  ctx.fillRect(-8, -10, 16, 20);
  ctx.strokeRect(-8, -10, 16, 20);
  ctx.fillStyle = "#c4ccd3";
  for (let i = 0; i < 4; i++) ctx.fillRect(-5, -6 + i * 4, 10 - (i % 2) * 3, 1.4);
  ctx.restore();
}

function drawDropped(ctx: CanvasRenderingContext2D, d: NonNullable<Walker["dropped"]>, timer: number, s: number, t: number) {
  const k = ease(timer / 0.28);
  if (d.item === "papers" && k >= 1) {
    for (let i = 0; i < 3; i++) drawFloorPaper(ctx, d.x + (i - 1) * 7 * s, d.y + (i % 2) * 3 * s, 0.4 + i * 0.9, s);
    return;
  }
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.scale(s * d.dir, s);
  ctx.rotate(k * (d.item === "coffee" ? 1.5 : d.item === "papers" ? 0.6 : 0.15));
  ctx.translate(-16, -30 * (1 - k) + (d.item === "coffee" ? 2 : 0) + 26 * k);
  if (d.item === "coffee" && k >= 1) {
    // a little spill
    ctx.fillStyle = "rgba(150,90,50,0.45)";
    ctx.beginPath();
    ctx.ellipse(10, -28, 9, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  drawItem(ctx, d.item, t);
  ctx.restore();
}

function bumpPose(ctx: CanvasRenderingContext2D, w: Walker) {
  const tm = w.timer;
  if (tm < BUMP.stagger) {
    ctx.rotate(-0.22 * Math.sin((tm / BUMP.stagger) * Math.PI));
    return;
  }
  if (w.bumpEnd < BUMP.end) return;
  const c = tm < BUMP.grab ? ease((tm - BUMP.stagger) / (BUMP.grab - BUMP.stagger)) : 1 - ease((tm - BUMP.grab) / (BUMP.end - BUMP.grab));
  ctx.scale(1, 1 - 0.24 * c);
  ctx.rotate(0.32 * c);
}

function drawRack(ctx: CanvasRenderingContext2D, t: number) {
  // Origin: bottom-left on the floor. 56 wide, 150 tall.
  ctx.fillStyle = "#2c3640";
  roundRect(ctx, 0, -150, 56, 150, 3);
  ctx.fill();
  for (let i = 0; i < 9; i++) {
    const y = -142 + i * 15.5;
    ctx.fillStyle = "#3a4652";
    ctx.fillRect(5, y, 46, 12);
    for (let j = 0; j < 3; j++) {
      const on = Math.sin(t * (2.5 + i * 0.7 + j * 1.3) + i * 3 + j) > 0.2;
      ctx.fillStyle = on ? (j === 2 ? "#f0b53c" : "#5fe0a4") : "#25303a";
      ctx.fillRect(38 + j * 4, y + 4.5, 2.5, 2.5);
    }
    ctx.fillStyle = "#4a5866";
    ctx.fillRect(9, y + 4, 20, 3);
  }
}

function drawPlant(ctx: CanvasRenderingContext2D, t: number) {
  ctx.fillStyle = "#d97a4f";
  ctx.beginPath();
  ctx.moveTo(-14, -26);
  ctx.lineTo(14, -26);
  ctx.lineTo(10, 0);
  ctx.lineTo(-10, 0);
  ctx.closePath();
  ctx.fill();
  const sway = Math.sin(t * 0.8) * 0.04;
  ctx.fillStyle = "#4caf6e";
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (i - 3) * 0.32 + sway;
    ctx.save();
    ctx.translate(0, -26);
    ctx.rotate(a + Math.PI / 2);
    ctx.beginPath();
    ctx.ellipse(0, -22, 6, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawWindow(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#9fd3f2");
  g.addColorStop(1, "#dff1fb");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(-6, -6, w + 12, h + 12);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // distant skyline, clipped to the glass
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.clip();
  let x = 0;
  let i = 0;
  while (x < w) {
    const bw = 14 + ((i * 37) % 17);
    const bh = h * (0.14 + ((i * 53) % 22) / 100);
    ctx.fillStyle = "rgba(120,160,190,0.5)";
    ctx.fillRect(x, h - bh, bw - 3, bh);
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    for (let wy = h - bh + 5; wy < h - 4; wy += 7) for (let wx = x + 3; wx < x + bw - 6; wx += 5) ctx.fillRect(wx, wy, 2, 3);
    x += bw;
    i++;
  }
  ctx.restore();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(w / 2 - 3, 0, 6, h);
  ctx.fillRect(0, h * 0.45, w, 5);
}

// ---------- Scene ----------

export function OfficeScene({ animated = true }: { animated?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 0;
    let H = 0;
    let raf = 0;
    let last = performance.now();
    let t = 0;
    let spawnIn = 0.4;
    let deskCooldown = 3;
    let session: (Post & { elapsed: number }) | null = null;
    let card: Card | null = null;
    const walkers: Walker[] = [];
    const bursts: { x: number; y: number; t: number }[] = [];

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function layout() {
      const s = Math.max(0.7, Math.min(1.35, H / 760)) * (W < 560 ? 0.85 : 1);
      const floorH = Math.max(150, Math.min(H * 0.3, 280));
      const floorTop = H - floorH;
      const deskX = W * (W < 560 ? 0.52 : 0.62);
      const backY = floorTop + 26 * s;
      const lanes = [backY, floorTop + floorH * 0.5, floorTop + floorH * 0.8];
      return { s, floorTop, floorH, deskX, chairX: deskX - 4 * s, lanes };
    }

    const laneY = (L: ReturnType<typeof layout>, f: number) => {
      const i = Math.min(1, Math.max(0, Math.floor(f)));
      return L.lanes[i] + (L.lanes[i + 1] - L.lanes[i]) * (f - i);
    };
    const isMover = (w: Walker) => w.state === "walking" || w.state === "toDesk" || w.state === "leaving";
    const otherLane = (lane: number) => (lane === 1 ? 2 : 1);

    function spawn(L: ReturnType<typeof layout>, toDesk: boolean, x?: number) {
      const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
      const margin = 60 * L.s;
      const lane = toDesk ? 0 : 1 + Math.floor(Math.random() * 2);
      walkers.push({
        look: randomLook(),
        x: x ?? (dir === 1 ? -margin : W + margin),
        dir,
        speed: 38 + Math.random() * 26,
        lane,
        laneF: lane,
        item: toDesk ? pick(["papers", "coffee", "laptop", "none"] as Item[]) : pick(ITEMS),
        phase: Math.random() * 6,
        state: toDesk ? "toDesk" : "walking",
        resume: toDesk ? "toDesk" : "walking",
        timer: 0,
        knock: 0,
        cooldown: 0,
        dropped: null,
        bumpEnd: 0,
        partner: null,
        sitLeft: TYPE_TIME + 3.5 + Math.random() * 2.5,
      });
    }

    // Two people walking into each other: both stagger back with a starburst. Anyone holding
    // something drops it, then bends down and grabs it in one move. One of them side-steps so they can pass.
    function bump(a: Walker, b: Walker, L: ReturnType<typeof layout>) {
      bursts.push({ x: (a.x + b.x) / 2, y: laneY(L, (a.laneF + b.laneF) / 2) - 64 * L.s, t: 0 });
      for (const w of [a, b]) {
        w.cooldown = 4;
        w.partner = null;
        w.resume = w.state as Mover;
        w.state = "bumped";
        w.timer = 0;
        w.knock = -w.dir * 60;
        if (w.item !== "none") {
          w.dropped = { item: w.item, x: w.x + w.dir * 20 * L.s, y: laneY(L, w.laneF) + 2 * L.s, dir: w.dir };
          w.item = "none";
          w.bumpEnd = BUMP.end;
        } else w.bumpEnd = BUMP.stagger + 0.1;
      }
      const stepper = [a, b].find((w) => w.lane !== 0);
      if (stepper) stepper.lane = otherLane(stepper.lane);
    }

    function updateBumped(w: Walker, L: ReturnType<typeof layout>, dt: number) {
      w.timer += dt;
      if (w.timer < BUMP.stagger) {
        w.x += w.knock * L.s * dt;
        w.knock *= Math.exp(-5 * dt);
      } else if (w.dropped) {
        // step up to the dropped item and grab it
        const target = w.dropped.x - w.dir * 16 * L.s;
        w.x += (target - w.x) * Math.min(1, dt * 8);
        if (w.timer >= BUMP.grab) {
          w.item = w.dropped.item;
          w.dropped = null;
        }
      }
      if (w.timer >= w.bumpEnd) {
        w.state = w.resume;
        if (w.resume === "toDesk") w.dir = L.chairX > w.x ? 1 : -1;
      }
    }

    function update(dt: number) {
      const L = layout();
      t += dt;
      spawnIn -= dt;
      deskCooldown -= dt;
      const deskBusy = walkers.some((w) => w.state === "sitting" || w.state === "toDesk" || w.resume === "toDesk");
      if (spawnIn <= 0 && walkers.length < (W < 560 ? 5 : 8)) {
        spawn(L, !deskBusy && deskCooldown <= 0 && Math.random() < 0.5);
        spawnIn = 1.4 + Math.random() * 2.4;
      }
      for (const b of bursts) b.t += dt;
      while (bursts.length && bursts[0].t > 0.7) bursts.shift();

      for (const w of walkers) {
        w.cooldown -= dt;
        w.laneF += (w.lane - w.laneF) * Math.min(1, dt * 3);
        if (w.state === "sitting") {
          w.sitLeft -= dt;
          if (!session || session.look !== w.look) {
            session = { look: w.look, text: pick(POSTS), elapsed: 0 };
          }
          session.elapsed += dt;
          if (session.elapsed >= TYPE_TIME && (!card || card.look !== w.look)) {
            card = { ...session, age: 0, fade: 1, replies: [], nextReply: 0.25 };
          }
          if (w.sitLeft <= 0) {
            session = null;
            w.state = "leaving";
            w.resume = "leaving";
            w.item = "none";
            w.dir = Math.random() < 0.5 ? 1 : -1;
            w.lane = 1 + Math.floor(Math.random() * 2);
            deskCooldown = 4 + Math.random() * 6;
          }
          continue;
        }
        if (w.state === "bumped") {
          updateBumped(w, L, dt);
          continue;
        }
        let speed = w.speed;
        for (const o of walkers) {
          if (o === w || o.state === "sitting" || Math.abs(o.laneF - w.laneF) > 0.4) continue;
          const ahead = (o.x - w.x) * w.dir;
          if (ahead <= 0 || ahead > 80 * L.s) continue;
          if (o.state === "bumped") {
            // walk around someone picking up their things (or wait, in the narrow lane by the desk)
            if (w.lane !== 0 && Math.abs(w.lane - w.laneF) < 0.1) w.lane = otherLane(w.lane);
            else if (w.lane === 0 && ahead < 40 * L.s) speed = 0;
          } else if (o.dir === w.dir && ahead < 34 * L.s) {
            speed = Math.min(speed, o.speed * 0.95);
          }
        }
        w.x += w.dir * speed * L.s * dt;
        w.phase += dt * speed * 0.17;
        if (w.state === "toDesk" && Math.abs(w.x - L.chairX) < 3 * L.s + speed * L.s * dt + 0.01) {
          w.x = L.chairX;
          w.state = "sitting";
          w.dir = 1;
        }
      }

      const movers = walkers.filter(isMover);
      for (let i = 0; i < movers.length; i++) {
        for (let j = i + 1; j < movers.length; j++) {
          const a = movers[i];
          const b = movers[j];
          if (!isMover(a) || !isMover(b) || a.dir === b.dir || Math.abs(a.laneF - b.laneF) > 0.35) continue;
          const dx = b.x - a.x;
          const paired = a.partner === b && b.partner === a;
          if (dx * a.dir <= 0) {
            if (paired) a.partner = b.partner = null; // they got past each other after all
            continue;
          }
          const d = Math.abs(dx);
          if (paired) {
            if (d < 24 * L.s) bump(a, b, L);
            continue;
          }
          if (d > 110 * L.s || a.cooldown > 0 || b.cooldown > 0) continue;
          // They've noticed each other. Usually one steps aside; now and then they collide anyway.
          const stepper = [a, b].find((w) => w.lane !== 0 && Math.abs(w.lane - w.laneF) < 0.1);
          if (stepper && (a.partner || b.partner || Math.random() < 0.8)) {
            stepper.lane = otherLane(stepper.lane);
            a.cooldown = b.cooldown = 1.5;
          } else if (!a.partner && !b.partner) {
            a.partner = b;
            b.partner = a;
          }
        }
      }

      for (let i = walkers.length - 1; i >= 0; i--) {
        const w = walkers[i];
        if (isMover(w) && (w.x < -120 * L.s || w.x > W + 120 * L.s)) walkers.splice(i, 1);
      }
      if (card) {
        const c = card;
        c.age += dt;
        c.nextReply -= dt;
        if (c.nextReply <= 0 && c.age < 5) {
          c.replies.push({ text: pick(REPLIES), x: (Math.random() - 0.5) * 180, age: 0 });
          c.nextReply = Math.max(0.09, 0.4 - c.age * 0.08);
        }
        for (const r of c.replies) r.age += dt;
        c.replies = c.replies.filter((r) => r.age < 1.4);
        if (!walkers.some((w) => w.state === "sitting" && w.look === c.look)) c.fade -= dt * 1.5;
        if (c.fade <= 0) card = null;
      }
    }


    function draw() {
      const L = layout();
      const { s, floorTop } = L;
      // wall
      const wall = ctx.createLinearGradient(0, 0, 0, floorTop);
      wall.addColorStop(0, "#f7fafc");
      wall.addColorStop(1, "#e7eef3");
      ctx.fillStyle = wall;
      ctx.fillRect(0, 0, W, floorTop);
      // windows on the far sides
      if (W > 900) {
        const ww = Math.min(170, W * 0.11);
        const wh = Math.min(floorTop * 0.42, 260);
        for (const wx of [W * 0.05, W * 0.95 - ww]) {
          ctx.save();
          ctx.translate(wx, floorTop * 0.16);
          drawWindow(ctx, ww, wh);
          ctx.restore();
        }
      }
      // baseboard and floor
      ctx.fillStyle = "#cdd7de";
      ctx.fillRect(0, floorTop - 10 * s, W, 10 * s);
      const floor = ctx.createLinearGradient(0, floorTop, 0, H);
      floor.addColorStop(0, "#dfe6eb");
      floor.addColorStop(1, "#cfd9e0");
      ctx.fillStyle = floor;
      ctx.fillRect(0, floorTop, W, H - floorTop);
      ctx.strokeStyle = "rgba(150,170,185,0.25)";
      ctx.lineWidth = 1;
      for (let i = 1; i < 6; i++) {
        const y = floorTop + (H - floorTop) * (i / 6) ** 1.3;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }

      // props against the back wall
      ctx.save();
      ctx.translate(W * (W < 560 ? 0.04 : 0.1), floorTop - 182 * s);
      ctx.scale(s, s);
      drawWhiteboard(ctx, t);
      ctx.restore();
      ctx.save();
      ctx.translate(W * (W < 560 ? 0.06 : 0.1) + (W < 560 ? 0 : 272 * s), floorTop + 8 * s);
      ctx.scale(s, s);
      drawPlant(ctx, t);
      ctx.restore();
      ctx.save();
      ctx.translate(W * 0.86, floorTop + 6 * s);
      ctx.scale(s, s);
      drawRack(ctx, t);
      ctx.restore();

      // the computer desk, with whoever is using it
      const seated = walkers.find((w) => w.state === "sitting");
      ctx.save();
      ctx.translate(L.chairX, L.lanes[0]);
      ctx.scale(s, s);
      drawChair(ctx);
      ctx.restore();
      ctx.save();
      ctx.translate(L.deskX, L.lanes[0]);
      ctx.scale(s, s);
      const typing = session && session.elapsed < TYPE_TIME ? session.elapsed / TYPE_TIME : null;
      drawDesk(ctx, typing, typing === null && card ? card.age : null, t);
      ctx.restore();
      if (seated) {
        ctx.save();
        ctx.translate(L.chairX - 8 * s, L.lanes[0]);
        ctx.scale(s, s);
        drawSitting(ctx, seated.look, t);
        ctx.restore();
      }

      // dropped papers lie on the floor under everyone
      for (const w of walkers) if (w.state === "bumped" && w.dropped) drawDropped(ctx, w.dropped, w.timer, s, t);

      // everyone on their feet (or on the floor), back to front
      const people = walkers.filter((w) => w.state !== "sitting").sort((a, b) => a.laneF - b.laneF);
      for (const w of people) {
        const depth = 0.92 + 0.08 * w.laneF;
        ctx.save();
        ctx.translate(w.x, laneY(L, w.laneF));
        ctx.scale(s * depth * w.dir, s * depth);
        if (w.state === "bumped") bumpPose(ctx, w);
        drawWalking(ctx, w, t);
        ctx.restore();
      }
      for (const b of bursts) drawBurst(ctx, b.x, b.y, b.t, s);
      if (card) {
        ctx.save();
        ctx.translate(L.deskX + 62 * s, L.lanes[0] - 116 * s);
        ctx.scale(s, s);
        drawCard(ctx, card);
        ctx.restore();
      }
    }

    function frame(now: number) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      update(dt);
      draw();
      raf = requestAnimationFrame(frame);
    }

    resize();
    // Start with a few people already in the room so the first frame isn't empty.
    {
      const L = layout();
      spawn(L, false, W * 0.22);
      spawn(L, false, W * 0.78);
      spawn(L, true, L.chairX);
      walkers[2].state = "sitting";
      card = { look: walkers[2].look, text: POSTS[0], age: 1.2, fade: 1, replies: [], nextReply: 0 };
      session = { look: walkers[2].look, text: POSTS[0], elapsed: TYPE_TIME + 1.2 };
    }
    draw();
    if (!reduced && animated) raf = requestAnimationFrame(frame);
    const onResize = () => {
      resize();
      draw();
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }, [animated]);

  return <canvas ref={ref} className="office" aria-hidden="true" />;
}
