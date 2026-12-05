// "say your goodbye": builds a shareable image in the browser. Nothing is uploaded or stored.

const W = 1080, H = 1350;

function wrap(g, text, maxW) {
  const words = text.split(/\s+/), lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur); return lines;
}

export async function makeGoodbyeImage(line, atlas) {
  try { await document.fonts.load('700 80px Caveat'); } catch (e) { /* fall back to cursive */ }
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  // paper
  g.fillStyle = '#f4ecdc'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(90,70,50,${Math.random() * .07})`; g.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
  // watercolor washes: a soft sky and the road
  const wash = (x, y, rx, ry, col, a) => { g.save(); g.globalAlpha = a; g.fillStyle = col; for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(x + (Math.random() - .5) * 30, y + (Math.random() - .5) * 20, rx * (.85 + Math.random() * .2), ry * (.85 + Math.random() * .2), 0, 0, Math.PI * 2); g.fill(); } g.restore(); };
  wash(W / 2, 330, 470, 260, '#f2c9a0', .12); wash(W / 2, 1120, 420, 120, '#c9bfa8', .18);
  g.strokeStyle = '#2a2420'; g.lineWidth = 4; g.lineCap = 'round';
  g.beginPath(); g.moveTo(40, H); g.lineTo(W / 2 - 6, 760); g.moveTo(W - 40, H); g.lineTo(W / 2 + 6, 760); g.stroke();
  g.lineWidth = 2; g.globalAlpha = .5; g.beginPath(); g.moveTo(80, 760); g.lineTo(W - 80, 762); g.stroke(); g.globalAlpha = 1;
  // the frog waving over its shoulder
  if (atlas) { const cw = 300, ch = 340, s = 1.7; g.drawImage(atlas, 11 * cw, 0, cw, ch, W / 2 - 140 * s, 1260 - 330 * s, cw * s, ch * s); }
  // the line
  g.fillStyle = '#2a2420'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  let size = 84; g.font = `700 ${size}px Caveat, cursive`;
  let lines = wrap(g, `"${line}"`, W - 160);
  while (lines.length > 4 && size > 50) { size -= 6; g.font = `700 ${size}px Caveat, cursive`; lines = wrap(g, `"${line}"`, W - 160); }
  const top = 130; lines.slice(0, 5).forEach((l, i) => g.fillText(l, W / 2, top + i * size * 1.05));
  g.font = '600 40px Caveat, cursive'; g.globalAlpha = .75;
  g.fillText('left behind on the walk to $GOODBYE', W / 2, top + Math.min(lines.length, 5) * size * 1.05 + 30);
  g.globalAlpha = 1;
  return new Promise(res => c.toBlob(b => res({ blob: b, canvas: c }), 'image/png'));
}
