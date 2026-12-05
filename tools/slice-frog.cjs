// Slices assets/frog-sheet.webp into normalized transparent frames + an atlas.
// Usage: node tools/slice-frog.cjs
const sharp = require('sharp');
const fs = require('fs');
const SRC = 'assets/frog-sheet.webp', OUT = 'assets/frog';

(async () => {
  const { data, info } = await sharp(SRC).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  const A = (i) => data[i * 4 + 3];
  // Ignore the number row (y 395-450) and the label row (y > 925).
  const usable = (y) => (y < 395) || (y > 460 && y < 925);
  const lab = new Int32Array(W * H).fill(-1);
  const comps = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (lab[i] !== -1 || A(i) <= 8 || !usable(y)) continue;
    const id = comps.length, c = { id, n: 0, x0: x, x1: x, y0: y, y1: y, sx: 0, sy: 0 };
    const st = [i]; lab[i] = id;
    while (st.length) {
      const p = st.pop(), px = p % W, py = (p / W) | 0;
      c.n++; c.sx += px; c.sy += py;
      if (px < c.x0) c.x0 = px; if (px > c.x1) c.x1 = px; if (py < c.y0) c.y0 = py; if (py > c.y1) c.y1 = py;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = px + dx, ny = py + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const q = ny * W + nx; if (lab[q] === -1 && A(q) > 8 && usable(ny)) { lab[q] = id; st.push(q); }
      }
    }
    comps.push(c);
  }
  const big = comps.filter(c => c.n > 8000).sort((a, b) => (a.y0 > 460) - (b.y0 > 460) || a.x0 - b.x0);
  console.log('frames found', big.length, big.map(c => [c.x0, c.y0, c.x1, c.y1, c.n]));
  const names = ['walk1','walk2','walk3','walk4','walk5','walk6','walk7','walk8','idle','walkkey','sigh','wave'];
  if (big.length !== 12) throw new Error('expected 12 frames');
  // Assign small bits (sparkles, puff, motion marks, loose stick tips) to the nearest frame in the same row.
  const owner = new Map(); big.forEach((c, k) => owner.set(c.id, k));
  for (const c of comps) if (!owner.has(c.id)) {
    const cx = c.sx / c.n, cy = c.sy / c.n; let best = -1, bd = 1e9;
    big.forEach((b, k) => {
      if ((cy > 460) !== (b.y0 > 460)) return;
      const dx = Math.max(b.x0 - cx, 0, cx - b.x1), dy = Math.max(b.y0 - cy, 0, cy - b.y1), d = Math.hypot(dx, dy);
      if (d < bd) { bd = d; best = k; }
    });
    if (best >= 0 && bd < 120) owner.set(c.id, best);
  }
  // Per-frame bbox including extras.
  const fb = big.map(b => ({ x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 }));
  for (const c of comps) { const k = owner.get(c.id); if (k == null) continue; const f = fb[k];
    f.x0 = Math.min(f.x0, c.x0); f.y0 = Math.min(f.y0, c.y0); f.x1 = Math.max(f.x1, c.x1); f.y1 = Math.max(f.y1, c.y1); }
  // Anchor: head centre x (mean x of body pixels in the top 50px of the main component), ground = main component bottom.
  const anchors = big.map(b => {
    let s = 0, n = 0;
    for (let y = b.y0; y < b.y0 + 50; y++) for (let x = b.x0; x <= b.x1; x++) if (lab[y * W + x] === b.id) { s += x; n++; }
    return { hx: s / n, top: b.y0, ground: b.y1 };
  });
  // Scale: bottom-row drawings are larger; match head-top-to-ground height of idle to walk1.
  const hTop = anchors[0].ground - anchors[0].top, hBot = anchors[8].ground - anchors[8].top;
  const sBot = hTop / hBot;
  console.log('top height', hTop, 'bottom height', hBot, 'scale', sBot.toFixed(3));
  // Output at walk-row scale x1 (source res). Common canvas around anchor.
  const OW = 300, OH = 340, AX = 140, AY = 330; // anchor point inside each frame (head x, ground y)
  const frames = [];
  for (let k = 0; k < 12; k++) {
    const f = fb[k], an = anchors[k], s = k >= 8 ? sBot : 1;
    const w = f.x1 - f.x0 + 1, h = f.y1 - f.y0 + 1;
    // Build an RGBA crop containing only this frame's own pixels.
    const buf = Buffer.alloc(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const si = (f.y0 + y) * W + (f.x0 + x), l = lab[si];
      if (l < 0 || owner.get(l) !== k) continue;
      data.copy(buf, (y * w + x) * 4, si * 4, si * 4 + 4);
    }
    let img = sharp(buf, { raw: { width: w, height: h, channels: 4 } });
    const rw = Math.round(w * s), rh = Math.round(h * s);
    const piece = await img.resize(rw, rh, { kernel: 'lanczos3' }).png().toBuffer();
    const left = Math.round(AX - (an.hx - f.x0) * s), top = Math.round(AY - (an.ground - f.y0) * s);
    // Composite onto canvas, clipping anything outside.
    const cl = Math.max(0, -left), ct = Math.max(0, -top);
    const cw = Math.min(rw - cl, OW - Math.max(left, 0)), ch = Math.min(rh - ct, OH - Math.max(top, 0));
    if (cl || ct || cw < rw || ch < rh) console.log('warning: clipped', names[k], { left, top, rw, rh });
    const clipped = await sharp(piece).extract({ left: cl, top: ct, width: cw, height: ch }).toBuffer();
    const out = await sharp({ create: { width: OW, height: OH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: clipped, left: Math.max(left, 0), top: Math.max(top, 0) }]).png().toBuffer();
    fs.writeFileSync(`${OUT}/${names[k]}.png`, out);
    frames.push({ name: names[k], buf: out });
  }
  // ---- Second leg ----
  // The sheet's walk frames 2-7 all swing the frog's left leg. For the other step we keep each
  // frame's body, stick and pink underwear as drawn and swap in its legs mirrored about the hip axis,
  // blended in just below the underwear.
  const AXIS = 147;
  // Classify a frame: which pixels are underwear (pink + its outline), returned with the raw pixels.
  async function analyse(buf) {
    const { data: px } = await sharp(buf).raw().toBuffer({ resolveWithObject: true });
    const at = (x, y) => (y * OW + x) * 4;
    const isPink = (i) => px[i + 3] > 40 && px[i] > px[i + 1] + 30 && px[i + 2] > px[i + 1] - 10;
    const isGreen = (i) => px[i + 3] > 40 && px[i + 1] > px[i] - 8 && px[i + 1] > px[i + 2] + 20;
    // underwear mask: pink pixels, plus outline/edge pixels whose nearest coloured pixel is pink rather than green
    const R = 6, undies = new Uint8Array(OW * OH);
    for (let y = 0; y < OH; y++) for (let x = 0; x < OW; x++) {
      const i = at(x, y); if (!px[i + 3]) continue;
      if (isPink(i)) { undies[y * OW + x] = 1; continue; }
      if (isGreen(i)) continue;
      let dP = 99, dG = 99;
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
        const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= OW || ny >= OH) continue;
        const d = dx * dx + dy * dy, j = at(nx, ny);
        if (d < dP && isPink(j)) dP = d; else if (d < dG && isGreen(j)) dG = d;
      }
      if (dP < dG) undies[y * OW + x] = 1;
    }
    return { px, undies };
  }
  const over = (dst, src) => { // straight-alpha src over dst, in place
    for (let i = 0; i < dst.length; i += 4) {
      const as = src[i + 3] / 255; if (!as) continue;
      const ad = dst[i + 3] / 255, a = as + ad * (1 - as);
      for (let c = 0; c < 3; c++) dst[i + c] = Math.round((src[i + c] * as + dst[i + c] * ad * (1 - as)) / a);
      dst[i + 3] = Math.round(a * 255);
    }
  };
  // Keep this frame's own hips; cross-fade into its mirrored legs over a short band under the underwear.
  const BAND0 = 248, BAND1 = 262;
  async function mirrorLegs(buf) {
    const { px, undies } = await analyse(buf);
    const at = (x, y) => (y * OW + x) * 4;
    const body = Buffer.alloc(px.length), top = Buffer.alloc(px.length);
    for (let y = 0; y < OH; y++) for (let x = 0; x < OW; x++) {
      const i = at(x, y);
      if (undies[y * OW + x] || y < BAND0) { px.copy(top, i, i, i + 4); continue; }
      const mx = 2 * AXIS - x, j = at(mx, y);
      const light = (k) => px[k] + px[k + 1] + px[k + 2] > 590; // pale halo specks from the cut-out
      const hasM = mx >= 0 && mx < OW && px[j + 3] > 40 && !undies[y * OW + mx] && !light(j);
      const hasO = px[i + 3] > 0 && !light(i);
      const ss = (e0, e1, v) => { const u = Math.min(1, Math.max(0, (v - e0) / (e1 - e0))); return u * u * (3 - 2 * u); };
      let t = ss(BAND0, BAND1, y), fadeO = 1;
      if (!hasM) { if (!hasO) continue; t = 0; fadeO = 1 - ss(BAND1 - 4, BAND1 + 8, y); } // own hip where nothing is mirrored, fading out below
      if (!hasO) t = 1;
      // premultiplied mix
      const ao = hasO ? px[i + 3] / 255 * fadeO : 0, am = hasM ? px[j + 3] / 255 : 0, a = ao * (1 - t) + am * t;
      if (a <= 0) continue;
      for (let c = 0; c < 3; c++) body[i + c] = Math.round((px[i + c] * ao * (1 - t) + (hasM ? px[j + c] : 0) * am * t) / a);
      body[i + 3] = Math.round(a * 255);
    }
    over(body, top);
    return sharp(body, { raw: { width: OW, height: OH, channels: 4 } }).png().toBuffer();
  }
  for (let k = 1; k <= 6; k++) {
    const buf = await mirrorLegs(frames[k].buf), name = `walk${k + 1}r`;
    fs.writeFileSync(`${OUT}/${name}.png`, buf);
    frames.push({ name, buf }); names.push(name);
  }

  // Atlas: one row of cells, as webp for the site.
  const atlas = sharp({ create: { width: OW * frames.length, height: OH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(frames.map((f, k) => ({ input: f.buf, left: k * OW, top: 0 })));
  const atlasPng = await atlas.png().toBuffer();
  await sharp(atlasPng).webp({ quality: 88, alphaQuality: 95 }).toFile(`${OUT}/frog-atlas.webp`);
  fs.writeFileSync(`${OUT}/frog-atlas.json`, JSON.stringify({ cell: [OW, OH], anchor: [AX, AY], frames: names }, null, 2));
  console.log('done');
})();
