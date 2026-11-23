// The American Blocks 1.2 day palette (names from palette/american-blocks.gpl). Every pixel the renderer writes is
// one of these colours. The night colours (the *_n entries in the pack's .gpl) are not used: we render day only.
export const PALETTE = {"grey0":[14,16,22],"grey1":[27,31,42],"grey2":[44,49,64],"grey3":[67,74,92],"grey4":[93,101,120],"brick0":[58,29,24],"brick1":[107,49,40],"brick2":[148,73,58],"brick3":[181,106,82],"cream0":[62,54,41],"cream1":[124,110,86],"cream2":[184,169,140],"cream3":[233,222,196],"red0":[58,16,20],"red1":[120,32,42],"red2":[176,48,56],"red3":[217,90,82],"chrome0":[36,40,50],"chrome1":[86,94,110],"chrome2":[143,153,169],"chrome3":[214,222,233],"tar0":[11,13,18],"tar1":[22,26,34],"tar2":[36,42,54],"glass0":[37,48,62],"glass1":[60,80,104],"glass2":[103,133,162],"glass3":[156,186,206],"lit0":[74,42,12],"lit1":[150,96,26],"lit2":[214,149,56],"lit3":[255,220,150],"neon_pink":[228,42,123],"neon_pink_hi":[255,143,200],"neon_blue":[42,168,228],"neon_green":[63,217,138],"wood0":[42,29,20],"wood1":[78,58,40],"wood2":[122,94,66],"wood3":[168,136,106],"leaf0":[22,48,31],"leaf1":[42,86,54],"leaf2":[70,138,78],"night0":[8,9,16],"night1":[16,20,34],"void":[0,0,0],"shingle0":[36,28,26],"shingle1":[69,55,51],"shingle2":[107,86,78],"shingle3":[144,122,110],"grass0":[28,42,34],"grass1":[46,67,53],"grass2":[69,92,72],"soil0":[36,30,25],"soil1":[58,50,42],"soil2":[84,74,62],"siding0":[30,38,32],"siding1":[58,74,60],"siding2":[93,113,96],"siding3":[138,155,135],"yellow0":[74,52,16],"yellow1":[154,110,20],"yellow2":[224,166,30],"yellow3":[255,212,90],"red_hi":[240,154,134],"yellow_hi":[255,242,176],"cream_hi":[251,246,232],"wood_hi":[205,174,136],"brick_hi":[217,154,128],"leaf3":[111,174,102],"leaf_hi":[156,203,138],"chrome_hi":[244,247,251],"white0":[86,92,104],"white1":[150,156,166],"white2":[201,205,210],"white3":[238,239,234],"white_hi":[251,251,247],"blue0":[18,28,54],"blue1":[31,60,120],"blue2":[51,102,180],"blue3":[91,147,218],"blue_hi":[166,203,242],"shingle_mid":[52,41,38],"pink0":[74,23,48],"pink1":[142,47,90],"pink2":[208,88,140],"pink3":[240,143,182],"pink_hi":[255,198,221]};

/** A material's shade ramp, dark to light, ending with its highlight when the palette has one. */
export function ramp(family) {
  const out = [];
  for (let i = 0; i < 6; i++) if (PALETTE[family + i]) out.push(family + i);
  if (PALETTE[family + "_hi"]) out.push(family + "_hi");
  return out;
}
export const key = ([r, g, b]) => (r << 16) | (g << 8) | b;
export const PALETTE_KEYS = new Set(Object.values(PALETTE).map(key));
