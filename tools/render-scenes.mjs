// Dev helper: renders every memory scene + billboard animal to one PNG for review.
// Usage: node tools/render-scenes.mjs out.png [t]
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { writeFileSync } from 'fs';
import { SCENES, drawScene, drawBillboardAnimal } from '../js/scenes.js';
const out = process.argv[2] || 'scenes.png', t = parseFloat(process.argv[3] || '2.6');
const atlas = await loadImage('assets/frog/frog-atlas.webp').catch(() => null);
const names = Object.keys(SCENES), cols = 4, rows = Math.ceil(names.length / cols);
const sheet = createCanvas(cols * 364, rows * 262 + 90), g = sheet.getContext('2d');
g.fillStyle = '#f4ecdc'; g.fillRect(0, 0, sheet.width, sheet.height);
names.forEach((n, i) => {
  const c = createCanvas(360, 240); drawScene(c, n, t, { atlas });
  const x = (i % cols) * 364, y = Math.floor(i / cols) * 262;
  g.drawImage(c, x, y); g.fillStyle = '#000'; g.font = 'bold 16px sans-serif'; g.fillText(n, x + 4, y + 256);
});
['owl','hedgehog','raccoon','duck','turtle','snail','hamster','bunny','mouse','bear'].forEach((a, i) => {
  const c = createCanvas(80, 80); drawBillboardAnimal(c, a); g.drawImage(c, i * 84, rows * 262 + 4);
});
writeFileSync(out, sheet.toBuffer('image/png'));
console.log('wrote', out);
