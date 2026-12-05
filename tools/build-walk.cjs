// Rebuilds the walk frames in the atlas so the body, stick and underwear stay fixed at the waist and only the
// legs move: every walk frame = walk1's upper body on top of that frame's legs (or its legs mirrored, for the
// other foot). Reads the sliced frames in assets/frog, writes assets/frog/frog-atlas.webp.
// Usage: node tools/build-walk.cjs   (after tools/slice-frog.cjs)
const sharp = require('sharp');
const fs = require('fs');
const DIR = 'assets/frog';
const meta = JSON.parse(fs.readFileSync(`${DIR}/frog-atlas.json`, 'utf8'));
const [CW, CH] = meta.cell;

const load = async n => { const { data, info } = await sharp(`${DIR}/${n}.png`).ensureAlpha().resize(CW, CH, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).raw().toBuffer({ resolveWithObject: true }); return data; };
const isPink = (d, i) => d[i + 3] > 100 && d[i] > 180 && d[i + 1] < 150 && d[i + 2] > 110;
// pale paper or highlight specks at the underwear's edge: never part of a leg
const isPale = (d, i) => d[i] > 185 && d[i + 2] > 150 && d[i] - d[i + 1] < 70;

(async () => {
  const base = await load('walk1');
  // the waist line: just under the underwear where it is, a hip line elsewhere; smoothed
  const HIP = 250, raw = [];
  for (let x = 0; x < CW; x++) { let pb = -1; for (let y = 0; y < CH; y++) if (isPink(base, (y * CW + x) * 4)) pb = y; raw.push(pb > 0 ? Math.max(pb + 3, 240) : HIP); }
  const cut = raw.map((_, x) => { let s = 0, n = 0; for (let k = -4; k <= 4; k++) { const v = raw[x + k]; if (v != null) { s += v; n++; } } return Math.round(s / n); });

  // where the thighs start, to line every frame's legs up under the same hips
  const thighX = d => { let s = 0, n = 0; for (let x = 0; x < CW; x++) for (let y = cut[x] + 4; y < cut[x] + 22 && y < CH; y++) { const a = d[(y * CW + x) * 4 + 3]; if (a > 128) { s += x; n++; } } return n ? s / n : CW / 2; };
  const X0 = thighX(base);

  // pixels of a frame that belong to its own underwear (plus its ink outline), so they never leak below the waist
  const pinkNear = d => { const m = new Uint8Array(CW * CH), R = 5; for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) if (isPink(d, (y * CW + x) * 4)) for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < CW && Y < CH) m[Y * CW + X] = 1; } return m; };
  const basePink = pinkNear(base);

  async function frame(name, mirror) {
    const src = await load(name), dx = X0 - thighX(src), out = Buffer.alloc(CW * CH * 4), srcPink = pinkNear(src);
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
      const o = (y * CW + x) * 4;
      // hip band from walk1 underneath, so nothing shows through where a lifted leg leaves a gap
      if (y >= cut[x] - 2 && y < cut[x] + 14) { const t = 1 - Math.max(0, y - cut[x] - 6) / 8; out[o] = base[o]; out[o + 1] = base[o + 1]; out[o + 2] = base[o + 2]; out[o + 3] = base[o + 3] * t; }
      // legs: this frame's pixels below the waist, shifted under the hips (and flipped about them for the other foot)
      const fx = mirror ? Math.round(2 * X0 - x - dx) : Math.round(x - dx);
      if (y >= cut[x] - 2 && fx >= 0 && fx < CW && !srcPink[y * CW + fx] && !isPale(src, (y * CW + fx) * 4)) { const i = (y * CW + fx) * 4, a = src[i + 3] / 255 * Math.min(1, (y - cut[x] + 2) / 4), b = out[o + 3] / 255, A = a + b * (1 - a); if (A > 0) { for (let ch = 0; ch < 3; ch++) out[o + ch] = (src[i + ch] * a + out[o + ch] * b * (1 - a)) / A; out[o + 3] = A * 255; } }
      // body, stick and underwear: always walk1's, so they never jump around
      if (y < cut[x] + 2 || (basePink[y * CW + x] && y < cut[x] + 7)) { const a = base[o + 3] / 255, b = out[o + 3] / 255, A = a + b * (1 - a); if (A > 0) { for (let c = 0; c < 3; c++) out[o + c] = (base[o + c] * a + out[o + c] * b * (1 - a)) / A; out[o + 3] = A * 255; } }
    }
    // close pinholes just under the waistband: grow each leg's top straight up until it meets the underwear
    for (let x = 0; x < CW; x++) for (let y = Math.min(CH - 2, cut[x] + 16); y >= cut[x] - 2; y--) {
      const o = (y * CW + x) * 4, u = o + CW * 4;
      if (out[o + 3] < 200 && out[u + 3] >= 200) out.copy(out, o, u, u + 4);
    }
    // a gap between the waistband and a leg's top edge: fill it down from the waistband with that leg's own green
    const lum = o => (out[o] + out[o + 1] + out[o + 2]) / 3;
    for (let x = 0; x < CW; x++) for (let y = cut[x] - 2; y <= cut[x] + 34 && y < CH - 1; y++) {
      const o = (y * CW + x) * 4; if (out[o + 3] >= 200 || out[o - CW * 4 + 3] < 200) continue;
      for (let k = 1; k <= 14 && y + k < CH; k++) { const q = o + k * CW * 4; if (out[q + 3] >= 200 && lum(q) > 70) { out.copy(out, o, q, q + 4); break; } }
    }
    return out;
  }

  const atlas = await sharp(fs.readFileSync(`${DIR}/frog-atlas.webp`)).ensureAlpha().raw().toBuffer();
  const AW = CW * meta.frames.length;
  const put = (k, buf) => { for (let y = 0; y < CH; y++) buf.copy(atlas, (y * AW + k * CW) * 4, y * CW * 4, (y + 1) * CW * 4); };
  for (const [k, name] of meta.frames.entries()) {
    const m = /^walk(\d)(r?)$/.exec(name); if (!m) continue;
    put(k, await frame(`walk${m[1]}`, m[2] === 'r'));
  }
  await sharp(atlas, { raw: { width: AW, height: CH, channels: 4 } }).webp({ quality: 90, alphaQuality: 100 }).toBuffer().then(b => fs.writeFileSync(`${DIR}/frog-atlas.webp`, b));
  console.log('walk frames rebuilt; hips at x', X0.toFixed(1));
})();
