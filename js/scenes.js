// Small animated memory scenes, drawn in an ink + wash style on a 2D canvas.
// Every scene is drawn in a 360 x 240 logical box: scene(g, t, env) where t is seconds.
// All characters are our own doodles (no real people). The meme animals are redrawn in this ink style, not copied art.

export const SW = 360, SH = 240;
const INK = '#2a2420';

// ---------- tiny drawing kit ----------
export function rng(seed) { let s = seed % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function sky(g, top, bot, h = SH) { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, top); gr.addColorStop(1, bot); g.fillStyle = gr; g.fillRect(0, 0, SW, h); }
function ground(g, y, col) { g.fillStyle = col; g.fillRect(0, y, SW, SH - y); line(g, [[0, y], [SW, y + 1]], 1.4, .6); }
function line(g, pts, lw = 1.6, a = 1) {
  g.save(); g.globalAlpha *= a; g.strokeStyle = INK; g.lineWidth = lw; g.lineCap = g.lineJoin = 'round';
  g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); g.restore();
}
function blob(g, x, y, rx, ry, fill, lw = 1.6, rot = 0) {
  g.beginPath(); g.ellipse(x, y, Math.max(rx, .1), Math.max(ry, .1), rot, 0, Math.PI * 2);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (lw) { g.strokeStyle = INK; g.lineWidth = lw; g.stroke(); }
}
function rect(g, x, y, w, h, fill, lw = 1.6) { g.fillStyle = fill; g.fillRect(x, y, w, h); if (lw) { g.strokeStyle = INK; g.lineWidth = lw; g.strokeRect(x, y, w, h); } }
function wash(g, x, y, rx, ry, col, a = .25) { g.save(); g.globalAlpha = a; blob(g, x, y, rx, ry, col, 0); blob(g, x + rx * .1, y - ry * .1, rx * .8, ry * .8, col, 0); g.restore(); }
export function hand(g, text, x, y, size = 22, col = INK, align = 'center', weight = 700) {
  g.font = `${weight} ${size}px Caveat, 'Comic Sans MS', cursive`; g.fillStyle = col; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(text, x, y);
}
function sun(g, x, y, r, t = 0) {
  g.save(); g.globalAlpha = .35; blob(g, x, y, r * 1.6, r * 1.6, '#ffe28a', 0); g.restore();
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + t * .4; line(g, [[x + Math.cos(a) * r * 1.2, y + Math.sin(a) * r * 1.2], [x + Math.cos(a) * r * 1.55, y + Math.sin(a) * r * 1.55]], 1.4, .7); }
  blob(g, x, y, r, r, '#ffcf5c', 1.6);
}
function cloud(g, x, y, s, col = '#f4f1ea', lw = 1.4) {
  for (const [dx, dy, r] of [[-1, .1, .7], [-.3, -.3, .9], [.5, -.1, .8], [1.1, .15, .6]]) blob(g, x + dx * 20 * s, y + dy * 20 * s, r * 20 * s, r * 16 * s, col, 0);
  g.save(); g.strokeStyle = INK; g.lineWidth = lw; g.globalAlpha = .8; g.beginPath(); g.moveTo(x - 34 * s, y + 10 * s); g.lineTo(x + 34 * s, y + 10 * s); g.stroke(); g.restore();
}
function rain(g, t, n = 70, a = .5, seed = 3) {
  const r = rng(seed); g.save(); g.strokeStyle = `rgba(60,70,85,${a})`; g.lineWidth = 1;
  g.beginPath(); for (let i = 0; i < n; i++) { const x = (r() * SW + t * 10) % SW, y = (r() * SH + t * 260 * (.8 + r() * .4)) % SH; g.moveTo(x, y); g.lineTo(x - 2, y + 9); } g.stroke(); g.restore();
}
const CONF = ['#f2a7bb', '#ffcf5c', '#86cdf0', '#a7d98a', '#c9a7f2', '#ff9f6b'];
function confetti(g, t, n = 50, seed = 9, speed = 50) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = (r() * SW + Math.sin(t * 2 + i) * 8) % SW, y = (r() * SH * 1.2 + t * speed * (.6 + r() * .8)) % (SH + 20) - 10;
    g.save(); g.translate(x, y); g.rotate(t * 3 + i); g.fillStyle = CONF[i % CONF.length]; g.fillRect(-3, -1.5, 6, 3); g.restore();
  }
}
function burst(g, x, y, k, col) { // firework at progress k (0..1)
  if (k <= 0 || k >= 1) return; const R = 10 + k * 34;
  g.save(); g.globalAlpha = 1 - k * k; g.strokeStyle = col; g.lineWidth = 2; g.lineCap = 'round';
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; g.beginPath(); g.moveTo(x + Math.cos(a) * R * .6, y + Math.sin(a) * R * .6 + k * 8); g.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R + k * 10); g.stroke(); }
  g.restore();
}
function bunting(g, x0, y0, x1, y1, n, sag = 10, cols = CONF) {
  line(g, Array.from({ length: 11 }, (_, i) => { const u = i / 10; return [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * sag]; }), 1.2);
  for (let i = 0; i < n; i++) {
    const u = (i + .5) / n, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * sag;
    g.beginPath(); g.moveTo(x - 6, y); g.lineTo(x + 6, y); g.lineTo(x, y + 11); g.closePath(); g.fillStyle = cols[i % cols.length]; g.fill(); g.strokeStyle = INK; g.lineWidth = 1; g.stroke();
  }
}
function tent(g, x, y, w, h, c1, c2, lw = 1.6) {
  const stripes = 6;
  for (let i = 0; i < stripes; i++) { g.beginPath(); g.moveTo(x + w / 2, y - h); g.lineTo(x + i * w / stripes, y); g.lineTo(x + (i + 1) * w / stripes, y); g.closePath(); g.fillStyle = i % 2 ? c1 : c2; g.fill(); }
  g.beginPath(); g.moveTo(x, y); g.lineTo(x + w / 2, y - h); g.lineTo(x + w, y); g.closePath(); g.strokeStyle = INK; g.lineWidth = lw; g.stroke();
  line(g, [[x + w / 2, y - h], [x + w / 2, y - h - 10]], 1.4); g.beginPath(); g.moveTo(x + w / 2, y - h - 10); g.lineTo(x + w / 2 + 9, y - h - 7); g.lineTo(x + w / 2, y - h - 4); g.fillStyle = '#f2a7bb'; g.fill();
}
function coin(g, x, y, r, label = '', col = '#ffcf5c') { blob(g, x, y, r, r, col, 1.4); blob(g, x, y, r * .7, r * .7, null, .8); if (label) hand(g, label, x, y + 1, r * 1.1); }
function balloon(g, x, y, r, col, deflate = 0) {
  const ry = r * 1.2 * (1 - deflate * .6), rx = r * (1 - deflate * .35);
  line(g, [[x, y + ry], [x + 3, y + ry + 14], [x - 2, y + ry + 28]], 1);
  blob(g, x, y, rx, ry, col, 1.5, deflate * .5); g.save(); g.globalAlpha = .5; blob(g, x - rx * .35, y - ry * .35, rx * .2, ry * .25, '#fff', 0); g.restore();
}

// ---------- original doodle animals ----------
// type: owl, hedgehog, raccoon, duck, turtle, snail, hamster, bunny, mouse, bear,
// and the meme animals: hippo, squirrel, hatdog, shiba, samo, popcat, cat, kitty, goat, monkey, sloth, puff, book
export function animal(g, type, x, y, s = 1, t = 0, mood = 'happy') {
  g.save(); g.translate(x, y); g.scale(s, s);
  const sad = mood === 'sad', eye = (ex, ey) => { blob(g, ex, ey, 1.6, sad ? .8 : 1.8, INK, 0); };
  const mouth = (mx, my, w = 4) => { g.beginPath(); if (sad) g.arc(mx, my + 3, w, Math.PI * 1.15, Math.PI * 1.85); else g.arc(mx, my - 1, w, Math.PI * .15, Math.PI * .85); g.strokeStyle = INK; g.lineWidth = 1.3; g.stroke(); };
  switch (type) {
    case 'owl':
      blob(g, 0, -16, 13, 16, '#b58a62'); blob(g, 0, -12, 8, 9, '#e9d2ae', 1);
      blob(g, -5, -22, 4.5, 4.5, '#fff', 1.2); blob(g, 5, -22, 4.5, 4.5, '#fff', 1.2); eye(-5, -22); eye(5, -22);
      g.beginPath(); g.moveTo(-2, -18); g.lineTo(2, -18); g.lineTo(0, -14); g.closePath(); g.fillStyle = '#ffb347'; g.fill();
      line(g, [[-11, -30], [-8, -36], [-5, -31]], 1.4); line(g, [[11, -30], [8, -36], [5, -31]], 1.4); break;
    case 'hedgehog':
      g.fillStyle = '#7a5a43'; g.beginPath();
      for (let i = 0; i <= 12; i++) { const a = Math.PI + i / 12 * Math.PI, r = i % 2 ? 15 : 21; g.lineTo(Math.cos(a) * r, -10 + Math.sin(a) * r); }
      g.closePath(); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.4; g.stroke();
      blob(g, 6, -8, 11, 8, '#e8cfa6'); eye(9, -10); blob(g, 16, -7, 2, 2, INK, 0); mouth(10, -4, 3); break;
    case 'raccoon':
      blob(g, 0, -10, 12, 11, '#9b9b9b'); blob(g, 0, -27, 12, 10, '#a9a9a9');
      line(g, [[-10, -34], [-8, -41], [-4, -36]], 1.4); line(g, [[10, -34], [8, -41], [4, -36]], 1.4);
      blob(g, 0, -27, 10, 3.5, '#3b3b3b', 0); blob(g, -4, -27, 2.2, 2.2, '#fff', 0); blob(g, 4, -27, 2.2, 2.2, '#fff', 0); eye(-4, -27); eye(4, -27);
      mouth(0, -21, 3); for (let i = 0; i < 3; i++) blob(g, 14 + i * 4, -6 - i * 3, 3, 4, i % 2 ? '#3b3b3b' : '#bbb', 1); break;
    case 'duck':
      blob(g, 0, -10, 14, 10, '#fff4c2'); blob(g, 8, -25, 8, 8, '#fff4c2'); eye(10, -27);
      blob(g, 17, -23, 5, 2.5, '#ffb347', 1.2); line(g, [[-6, -12], [2, -8]], 1.2); break;
    case 'turtle':
      blob(g, 16, -9, 6, 5, '#9fcf7a'); eye(18, -10);
      g.beginPath(); g.ellipse(0, -8, 15, 11, 0, Math.PI, 0); g.closePath(); g.fillStyle = '#5e8f4e'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke();
      line(g, [[-7, -8], [-4, -15], [4, -15], [7, -8]], 1); blob(g, -9, -2, 3, 2.5, '#9fcf7a', 1.2); blob(g, 9, -2, 3, 2.5, '#9fcf7a', 1.2); break;
    case 'snail':
      blob(g, 2, -4, 18, 4.5, '#e6c79c'); line(g, [[14, -8], [16, -18]], 1.2); line(g, [[18, -8], [21, -17]], 1.2); blob(g, 16, -19, 1.8, 1.8, INK, 0); blob(g, 21, -18, 1.8, 1.8, INK, 0);
      blob(g, -2, -14, 11, 11, '#d98f6b'); g.beginPath(); for (let a = 0; a < 12; a += .3) { const r = a * .8; g.lineTo(-2 + Math.cos(a) * r, -14 + Math.sin(a) * r); } g.strokeStyle = INK; g.lineWidth = 1; g.stroke(); break;
    case 'hamster':
      blob(g, 0, -13, 14, 13, '#f0b97c'); blob(g, 0, -8, 8, 6, '#fbe3c4', 0);
      blob(g, -9, -24, 4, 4, '#f7c6d3', 1.2); blob(g, 9, -24, 4, 4, '#f7c6d3', 1.2); eye(-5, -16); eye(5, -16); blob(g, 0, -12, 1.8, 1.4, INK, 0); mouth(0, -9, 3);
      blob(g, -9, -11, 2.5, 1.6, '#f2a7bb', 0); blob(g, 9, -11, 2.5, 1.6, '#f2a7bb', 0); break;
    case 'bunny':
      blob(g, -4, -38, 3.5, 10, '#fff', 1.4, -.15); blob(g, 4, -38, 3.5, 10, '#fff', 1.4, .15);
      blob(g, 0, -10, 11, 11, '#fff'); blob(g, 0, -25, 9, 8, '#fff'); eye(-3, -26); eye(3, -26); mouth(0, -21, 2.5); break;
    case 'mouse':
      blob(g, -8, -26, 6, 6, '#c9c3bb'); blob(g, 8, -26, 6, 6, '#c9c3bb'); blob(g, 0, -11, 10, 11, '#c9c3bb'); blob(g, 0, -20, 8, 7, '#c9c3bb');
      eye(-3, -21); eye(3, -21); blob(g, 0, -16, 1.6, 1.4, '#f2a7bb', 0); line(g, [[9, -3], [18, -6], [22, -2]], 1.2); break;
    // ---- the pump.fun-era meme animals, redrawn as our own doodles ----
    case 'hippo': { // baby pygmy hippo, wet and shiny
      blob(g, 0, -11, 17, 11, '#8f7f88'); blob(g, -10, -1.5, 4.5, 3, '#8f7f88', 1.2); blob(g, 10, -1.5, 4.5, 3, '#8f7f88', 1.2);
      blob(g, -9, -36, 3.4, 3, '#a08f99', 1.2); blob(g, 9, -36, 3.4, 3, '#a08f99', 1.2); blob(g, 0, -27, 13, 11, '#a08f99');
      blob(g, 0, -21, 9.5, 6.5, '#c3afb8', 1.2); blob(g, -3.5, -23, 1.3, 1.1, INK, 0); blob(g, 3.5, -23, 1.3, 1.1, INK, 0);
      eye(-5.5, -31); eye(5.5, -31); blob(g, -10, -25, 2.6, 1.6, '#f2a7bb', 0); blob(g, 10, -25, 2.6, 1.6, '#f2a7bb', 0);
      if (!sad) { g.beginPath(); g.arc(0, -18.5, 3.2, 0, Math.PI); g.fillStyle = '#7a2d3a'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.1; g.stroke(); } else mouth(0, -17, 3);
      g.save(); g.globalAlpha = .7; blob(g, -6, -34, 3, 1.3, '#fff', 0); blob(g, -9, -15, 4.5, 1.6, '#fff', 0); g.restore(); break; }
    case 'squirrel': { // holding a peanut
      g.beginPath(); g.moveTo(6, -4); g.bezierCurveTo(30, -6, 30, -44, 13, -45); g.bezierCurveTo(3, -46, 5, -34, 12, -32); g.bezierCurveTo(19, -28, 17, -13, 3, -10); g.closePath();
      g.fillStyle = '#c4834a'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.4; g.stroke(); line(g, [[13, -40], [18, -30], [16, -20]], .8, .6);
      blob(g, -2, -11, 9, 11, '#d99a5b'); blob(g, -2, -8, 5, 6.5, '#f3d7b0', 0);
      line(g, [[-9, -31], [-8, -38], [-5, -32]], 1.3); line(g, [[1, -32], [3, -38], [5, -31]], 1.3);
      blob(g, -2, -26, 8.5, 7.5, '#d99a5b'); eye(-5.5, -27); eye(1.5, -27); blob(g, -2, -23, 1.5, 1.1, INK, 0); mouth(-2, -21, 2);
      blob(g, -2, -15, 3, 4.2, '#e6c48a', 1.1, .35); line(g, [[-3.5, -15], [-.5, -15.5]], .7, .7); break; }
    case 'hatdog': { // a dog in a pink knitted beanie
      blob(g, 0, -10, 11, 11, '#d9a066'); blob(g, 0, -26, 12.5, 10.5, '#e2ad74');
      blob(g, 0, -21, 6.5, 4.6, '#f6e3c8', 1); blob(g, 0, -23.5, 2, 1.4, INK, 0); eye(-5, -28); eye(5, -28); mouth(0, -19.5, 2.4);
      g.beginPath(); g.ellipse(0, -32, 12.5, 8, 0, Math.PI, 0); g.closePath(); g.fillStyle = '#f39bb4'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.4; g.stroke();
      for (let i = -9; i <= 9; i += 3) line(g, [[i, -34.5], [i * .9, -38.5]], .8, .55);
      blob(g, 0, -32.2, 13, 2.8, '#e77f9f', 1.2); blob(g, 0, -41, 2.6, 2.6, '#f7b6c8', 1.1); break; }
    case 'shiba': case 'samo': { // pointy-eared dog: shiba orange, or a fluffy white one
      const c = type === 'shiba' ? '#e59a4e' : '#f7f3ea', d = type === 'shiba' ? '#f8e7cf' : '#fff';
      blob(g, 0, -10, 11, 11, c); g.fillStyle = c;
      for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * 4, -33); g.lineTo(sx * 9.5, -41); g.lineTo(sx * 11, -29); g.closePath(); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.3; g.stroke(); }
      blob(g, 0, -26, 12, 10, c); blob(g, -6, -23, 4.5, 3.2, d, 0); blob(g, 6, -23, 4.5, 3.2, d, 0); blob(g, 0, -21, 5, 3.6, d, 1);
      blob(g, 0, -23.2, 1.8, 1.3, INK, 0); eye(-4.5, -28); eye(4.5, -28); mouth(0, -19.5, 2.2);
      if (type === 'samo') { g.save(); g.globalAlpha = .5; for (let i = 0; i < 5; i++) line(g, [[-11 + i * 5, -2], [-10 + i * 5, -6]], .8); g.restore(); } break; }
    case 'popcat': case 'cat': case 'kitty': { // popcat: cream cat, mouth wide open
      const c = type === 'cat' ? '#b8b4ad' : type === 'kitty' ? '#f0a35e' : '#f3e2c4';
      blob(g, 0, -10, 11, 11, c); g.fillStyle = c;
      for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * 3, -33); g.lineTo(sx * 9, -40); g.lineTo(sx * 11, -28); g.closePath(); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.3; g.stroke(); }
      blob(g, 0, -26, 12, 10, c); if (type === 'kitty') { blob(g, 0, -22, 6, 4.5, '#fff6ea', 0); line(g, [[-4, -34], [-3, -30]], 1, .5); line(g, [[4, -34], [3, -30]], 1, .5); }
      eye(-4.5, -28); eye(4.5, -28); blob(g, 0, -24.5, 1.4, 1, '#e98fa4', 0);
      if (type === 'popcat' && !sad) { blob(g, 0, -19.5, 3.4, 4, '#7a2d3a', 1.2); } else mouth(0, -21.5, 2);
      line(g, [[-13, -24], [-7, -23]], .8, .7); line(g, [[13, -24], [7, -23]], .8, .7); line(g, [[11, -6], [18, -12], [17, -19]], 1.6); break; }
    case 'goat':
      blob(g, 0, -10, 12, 10, '#f4f1ea'); blob(g, 0, -26, 9, 10, '#f4f1ea');
      line(g, [[-5, -34], [-11, -42], [-14, -38]], 2); line(g, [[5, -34], [11, -42], [14, -38]], 2);
      blob(g, -10, -29, 4, 2, '#f4f1ea', 1.1, .4); blob(g, 10, -29, 4, 2, '#f4f1ea', 1.1, -.4);
      eye(-4, -28); eye(4, -28); blob(g, 0, -21, 3, 2, '#e9c7b5', 1); g.beginPath(); g.moveTo(-2, -17); g.lineTo(0, -10); g.lineTo(2, -17); g.fillStyle = '#ddd5c6'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1; g.stroke(); break;
    case 'monkey':
      blob(g, 0, -10, 10, 11, '#8a5a3c'); line(g, [[8, -6], [18, -10], [16, -20], [11, -18]], 1.8);
      blob(g, -12, -27, 4.5, 4.5, '#e2b98f'); blob(g, 12, -27, 4.5, 4.5, '#e2b98f'); blob(g, 0, -27, 11, 10, '#8a5a3c');
      blob(g, 0, -24, 8, 6.5, '#e2b98f', 1); eye(-3.5, -28); eye(3.5, -28); blob(g, -1.2, -24, .8, .7, INK, 0); blob(g, 1.2, -24, .8, .7, INK, 0); mouth(0, -21, 3); break;
    case 'sloth':
      blob(g, 0, -10, 12, 11, '#a8957f'); blob(g, 0, -26, 11, 10, '#bba892'); blob(g, 0, -25, 8, 6, '#efe2cc', 0);
      blob(g, -4.5, -26, 3.5, 2.4, '#6e5d4c', 0, -.3); blob(g, 4.5, -26, 3.5, 2.4, '#6e5d4c', 0, .3);
      line(g, [[-6, -26.5], [-3, -26]], 1.2); line(g, [[3, -26], [6, -26.5]], 1.2); blob(g, 0, -23, 1.6, 1.1, INK, 0); mouth(0, -20.5, 2.2);
      line(g, [[-10, -8], [-14, -2]], 1.6); line(g, [[10, -8], [14, -2]], 1.6); break;
    case 'puff': { // a little green gas cloud with a face
      for (const [dx, dy, r] of [[-9, -12, 8], [0, -17, 10], [9, -12, 8], [0, -8, 9]]) blob(g, dx, dy, r, r * .9, '#cfe3a1', 0);
      g.strokeStyle = INK; g.lineWidth = 1.4; g.beginPath(); g.arc(-9, -12, 8, 2.2, 4.4); g.arc(0, -17, 10, 3.6, 5.8); g.arc(9, -12, 8, 5, 7.4); g.arc(0, -8, 9, .4, 2.7); g.stroke();
      eye(-4, -15); eye(4, -15); mouth(0, -11, 2.5); g.save(); g.globalAlpha = .5; line(g, [[-20, -8], [-26, -9]], 1); line(g, [[-19, -14], [-25, -16]], 1); g.restore(); break; }
    case 'book': // an open book with a face
      g.beginPath(); g.moveTo(-16, -6); g.lineTo(-16, -30); g.quadraticCurveTo(-8, -34, 0, -29); g.quadraticCurveTo(8, -34, 16, -30); g.lineTo(16, -6); g.quadraticCurveTo(8, -10, 0, -5); g.quadraticCurveTo(-8, -10, -16, -6); g.closePath();
      g.fillStyle = '#fff8e6'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke(); line(g, [[0, -29], [0, -5]], 1.2);
      for (let i = 0; i < 3; i++) { line(g, [[-13, -24 + i * 5], [-4, -25 + i * 5]], .8, .4); line(g, [[4, -25 + i * 5], [13, -24 + i * 5]], .8, .4); }
      eye(-6, -19); eye(6, -19); mouth(0, -14, 3); break;
    default: // bear
      blob(g, -9, -30, 4.5, 4.5, '#a67b5b'); blob(g, 9, -30, 4.5, 4.5, '#a67b5b'); blob(g, 0, -10, 12, 11, '#a67b5b'); blob(g, 0, -24, 10, 9, '#a67b5b');
      blob(g, 0, -21, 4.5, 3.5, '#e2c39f', 1); eye(-4, -26); eye(4, -26); mouth(0, -19, 2.5);
  }
  g.restore();
}
const CROWD = ['owl', 'hamster', 'duck', 'bunny', 'bear', 'mouse', 'raccoon', 'turtle', 'hedgehog'];

// faceless stand-in figure with a megaphone (no real person)
function megaphoneFigure(g, x, y, t) {
  rect(g, x - 18, y - 16, 36, 16, '#bfa98a');
  blob(g, x, y - 38, 12, 22, '#555', 1.6); blob(g, x, y - 66, 9, 9, '#555', 1.6);
  const a = Math.sin(t * 6) * .08;
  g.save(); g.translate(x + 8, y - 64); g.rotate(-.2 + a);
  g.beginPath(); g.moveTo(0, -3); g.lineTo(22, -10); g.lineTo(22, 10); g.lineTo(0, 3); g.closePath(); g.fillStyle = '#e8e2d6'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke(); g.restore();
  for (let i = 0; i < 3; i++) { const k = (t * 1.5 + i / 3) % 1; g.save(); g.globalAlpha = 1 - k; g.beginPath(); g.arc(x + 34, y - 68, 6 + k * 26, -.6, .6); g.strokeStyle = INK; g.lineWidth = 1.4; g.stroke(); g.restore(); }
}

// ---------- scenes ----------
export const SCENES = {
  sunrise(g, t) {
    const k = Math.min(1, t / 3);
    sky(g, mix('#3b4a6b', '#86cdf0', k), mix('#f2a07b', '#fde6b4', k), 170);
    sun(g, 270, 170 - k * 95, 26, t);
    ground(g, 168, '#b7d98a');
    // stack of phone boxes
    for (let i = 0; i < 5; i++) for (let j = 0; j < 4 - (i % 2); j++) rect(g, 60 + j * 34 + (i % 2) * 17, 160 - i * 20, 32, 19, '#f4ecdc', 1.3);
    if (t > 1.2) { const s = Math.min(1, (t - 1.2) * 3); g.save(); g.translate(122, 110); g.rotate(-.18); g.scale(1 + (1 - s) * 1.5, 1 + (1 - s) * 1.5); g.globalAlpha = s;
      g.strokeStyle = '#c2364f'; g.lineWidth = 3; g.strokeRect(-56, -16, 112, 32); hand(g, 'SOLD OUT', 0, 1, 28, '#c2364f'); g.restore(); }
    confetti(g, t, t > 1.4 ? 20 : 0, 4, 30);
  },
  launchpad(g, t) {
    sky(g, '#9fd8f5', '#fdeec8'); ground(g, 190, '#b7d98a');
    rect(g, 130, 120, 100, 70, '#f2a7bb'); rect(g, 150, 100, 60, 22, '#ffcf5c');
    hand(g, 'name · ticker · pic', 180, 155, 18);
    line(g, [[230, 150], [252, 128 + Math.sin(t * 4) * 6]], 3); blob(g, 252, 128 + Math.sin(t * 4) * 6, 5, 5, '#c2364f', 1.4);
    const T = ['MOO', 'OINK', 'HONK', 'BAA', 'LOL', 'FROG', 'GM', 'WEN']; // made-up words, not real tickers
    for (let i = 0; i < 6; i++) {
      const k = ((t * .7 + i / 6) % 1), x = 180 + (i % 2 ? 1 : -1) * k * (60 + i * 12), y = 100 - Math.sin(k * Math.PI) * 80 + k * 30;
      coin(g, x, y, 13, '', CONF[i % CONF.length]); hand(g, T[(i + Math.floor(t * .7)) % T.length], x, y - 20, 14);
    }
  },
  parachutes(g, t) {
    sky(g, '#7cc7ef', '#fde6b4'); cloud(g, 70, 50, 1); cloud(g, 290, 70, .8); ground(g, 205, '#b7d98a');
    for (let i = 0; i < 6; i++) {
      const x = 40 + i * 56 + Math.sin(t * 1.3 + i) * 10, y = ((t * 28 + i * 47) % 230) - 30;
      g.beginPath(); g.arc(x, y, 18, Math.PI, 0); g.closePath(); g.fillStyle = CONF[i % CONF.length]; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.4; g.stroke();
      line(g, [[x - 18, y], [x, y + 26]], 1); line(g, [[x + 18, y], [x, y + 26]], 1); coin(g, x, y + 32, 9, '+');
    }
    confetti(g, t, 40, 2, 40);
    for (let i = 0; i < 5; i++) animal(g, CROWD[i], 50 + i * 65, 222, .9, t, 'happy');
  },
  carnival(g, t) {
    sky(g, '#86cdf0', '#fde6b4'); sun(g, 60, 45, 18, t); ground(g, 180, '#b7d98a');
    // ferris wheel
    const cx = 270, cy = 95, R = 55; blob(g, cx, cy, R, R, null, 1.6);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + t * .5; line(g, [[cx, cy], [cx + Math.cos(a) * R, cy + Math.sin(a) * R]], 1); rect(g, cx + Math.cos(a) * R - 6, cy + Math.sin(a) * R, 12, 9, CONF[i % 6], 1.1); }
    line(g, [[cx - 30, 180], [cx, cy], [cx + 30, 180]], 2);
    tent(g, 20, 180, 90, 60, '#f2a7bb', '#fff6df'); tent(g, 120, 180, 80, 50, '#86cdf0', '#fff6df');
    bunting(g, 0, 70, 200, 80, 9, 14);
    const crowd = ['owl', 'hamster', 'duck', 'bunny', 'raccoon', 'bear'];
    crowd.forEach((a, i) => animal(g, a, 30 + i * 52, 228 - Math.abs(Math.sin(t * 5 + i)) * 10, 1, t));
  },
  campfire(g, t) {
    sky(g, '#2f3a5c', '#e3a27a', 200); ground(g, 175, '#7f9a6a');
    for (let i = 0; i < 30; i++) { const r = rng(i + 5); blob(g, r() * SW, r() * 90, .9, .9, '#fff8d8', 0); }
    // fire
    rect(g, 160, 196, 40, 6, '#7a5a43', 1.2);
    for (let i = 0; i < 3; i++) { const f = Math.sin(t * 9 + i * 2) * 3; g.beginPath(); g.moveTo(166 + i * 10, 198); g.quadraticCurveTo(160 + i * 10 + f, 170 - i % 2 * 8, 180 + f, 160 + Math.sin(t * 7 + i) * 4); g.quadraticCurveTo(190 - i * 6, 178, 194 - i * 8, 198); g.fillStyle = ['#ff9f43', '#ffcf5c', '#ff6b4a'][i]; g.fill(); }
    g.save(); g.globalAlpha = .25 + Math.sin(t * 8) * .05; blob(g, 180, 185, 90, 40, '#ffcf5c', 0); g.restore();
    const ring = ['bear', 'hamster', 'owl', 'bunny', 'duck', 'mouse'];
    ring.forEach((a, i) => { const x = [70, 110, 250, 290, 140, 220][i], y = [205, 222, 222, 205, 232, 232][i]; animal(g, a, x, y, 1, t); });
    for (let i = 0; i < 4; i++) { const k = (t * .4 + i / 4) % 1; g.save(); g.globalAlpha = 1 - k; hand(g, i % 2 ? '♥' : '♪', 120 + i * 40, 150 - k * 100, 20, '#f2a7bb'); g.restore(); }
  },
  fireworks(g, t) {
    sky(g, '#1f2747', '#4a4f7a'); ground(g, 200, '#5d6e57');
    for (let i = 0; i < 40; i++) { const r = rng(i + 77); blob(g, r() * SW, r() * 150, .8, .8, '#fff8d8', 0); }
    for (let i = 0; i < 5; i++) { const per = 1.6, k = ((t + i * .37) % per) / per; burst(g, 50 + i * 65, 50 + (i % 3) * 25, k * 1.4 - .2, CONF[i]); }
    rect(g, 85, 150, 190, 34, '#fff6df'); hand(g, 'new all-time high', 180, 168, 22);
    line(g, [[105, 184], [105, 200]], 2); line(g, [[255, 184], [255, 200]], 2);
  },
  party(g, t) {
    sky(g, '#3a2a55', '#7b4f8f'); ground(g, 190, '#5b3f63');
    for (let i = 0; i < 4; i++) { g.save(); g.globalAlpha = .18; g.translate(90 + i * 60, 0); g.rotate(Math.sin(t * 1.5 + i) * .5); g.fillStyle = CONF[i]; g.beginPath(); g.moveTo(0, 0); g.lineTo(-30, 200); g.lineTo(30, 200); g.fill(); g.restore(); }
    blob(g, 180, 26, 14, 14, '#ddd', 1.4); for (let i = 0; i < 6; i++) blob(g, 172 + (i % 3) * 8, 20 + Math.floor(i / 3) * 10, 2.5, 2.5, '#fff', 0);
    for (let row = 0; row < 3; row++) for (let i = 0; i < 8; i++) {
      const a = CROWD[(i + row * 3) % CROWD.length]; animal(g, a, 22 + i * 45 + row * 10, 200 + row * 16 - Math.abs(Math.sin(t * 6 + i + row)) * 9, .85, t);
    }
    confetti(g, t, 60, 8, 70);
  },
  peak(g, t) {
    sky(g, '#5fc0f2', '#fff0b8'); sun(g, 60, 50, 24, t * 2);
    // chart line climbing to a flag
    const pts = [[10, 200], [60, 185], [100, 160], [130, 170], [170, 120], [200, 130], [240, 70], [262, 52]];
    g.fillStyle = '#b7d98a'; g.beginPath(); g.moveTo(0, SH); pts.forEach(([x, y]) => g.lineTo(x, y)); g.lineTo(300, 120); g.lineTo(SW, 140); g.lineTo(SW, SH); g.fill();
    line(g, pts, 2.4); line(g, [[262, 52], [300, 120], [SW, 140]], 2.4);
    line(g, [[262, 52], [262, 18]], 2); g.beginPath(); g.moveTo(262, 18); g.lineTo(292, 25); g.lineTo(262, 32); g.closePath(); g.fillStyle = '#f2a7bb'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.4; g.stroke();
    hand(g, '~$294', 230, 26, 24);
    for (let i = 0; i < 4; i++) { const k = ((t + i * .4) % 1.6) / 1.6; burst(g, 60 + i * 50, 40 + (i % 2) * 30, k * 1.3 - .15, CONF[(i + 2) % 6]); }
    for (let i = 0; i < 6; i++) animal(g, CROWD[i], 30 + i * 40, 228 - Math.abs(Math.sin(t * 7 + i)) * 14, .9, t);
    confetti(g, t, 50, 11, 60);
  },
  balloons(g, t) {
    const k = Math.min(1, t / 6);
    sky(g, mix('#86cdf0', '#9aa7b2', k), mix('#fde6b4', '#d9d6cc', k)); cloud(g, 80 + t * 4, 50, 1.1, '#cfd4d6'); cloud(g, 260 - t * 3, 40, 1.3, '#c4c9cc');
    ground(g, 190, '#a9c48f');
    for (let i = 0; i < 6; i++) { const d = Math.min(1, Math.max(0, k * 1.4 - i * .1)); balloon(g, 50 + i * 52, 90 + d * 70 + Math.sin(t + i) * 4, 16, CONF[i], d); }
    animal(g, 'bear', 300 + t * 6, 225, .9, t, 'sad'); animal(g, 'duck', 330 + t * 8, 225, .9, t, 'sad');
  },
  rug(g, t) {
    sky(g, '#a3b2bd', '#e6ddc8'); ground(g, 200, '#adc290');
    const k = Math.min(1, Math.max(0, (t % 4 - 1) / .8)), off = k * k * 300;
    g.save(); g.translate(off, 0);
    rect(g, 30, 196, 260, 10, '#c2364f', 1.4); for (let i = 0; i < 8; i++) line(g, [[40 + i * 32, 198], [52 + i * 32, 204]], 1, .5);
    g.restore();
    tent(g, 50, 196 - k * k * 10, 70, 46, '#f2a7bb', '#fff6df'); tent(g, 170, 196 - k * k * 10, 70, 46, '#86cdf0', '#fff6df');
    ['hamster', 'owl', 'bunny'].forEach((a, i) => { g.save(); g.translate(130 + i * 40, 196); g.rotate(k * (i - 1) * .9); animal(g, a, 0, -k * 20, .9, t, k > .2 ? 'sad' : 'happy'); g.restore(); });
    if (k > .5) { g.save(); g.translate(250, 80); g.rotate(.12); rect(g, -50, -18, 100, 36, '#fff6df'); hand(g, 'rugged', 0, 1, 28, '#c2364f'); g.restore(); }
    line(g, [[300 + off * .1, 200], [340, 190]], 2);
  },
  cheer(g, t) {
    sky(g, '#a3b2bd', '#e6ddc8'); cloud(g, 90, 45, 1.2, '#cfd4d6'); cloud(g, 270, 60, 1, '#cfd4d6'); ground(g, 190, '#adc290');
    g.save(); g.globalAlpha = .35 + Math.sin(t * 2) * .1; blob(g, 180, 0, 60, 120, '#fff4c2', 0); g.restore();
    const up = Math.abs(Math.sin(t * 3)) * 8;
    rect(g, 125, 112 - up, 110, 30, '#fff6df'); hand(g, 'spot ETF!', 180, 127 - up, 22); line(g, [[140, 142 - up], [140, 175]], 2); line(g, [[220, 142 - up], [220, 175]], 2);
    ['owl', 'hamster', 'bunny', 'bear', 'duck'].forEach((a, i) => animal(g, a, 80 + i * 50, 226 - Math.abs(Math.sin(t * 5 + i)) * 7, .9, t));
    const k = (t % 3) / 3; burst(g, 290, 60, k * 1.5 - .3, '#ffcf5c');
  },
  megaphone(g, t) {
    sky(g, '#8d98a3', '#cfcbc0'); ground(g, 195, '#9aa98f');
    megaphoneFigure(g, 70, 196, t);
    const words = ['buy', 'sell', 'next one', '100x', 'dump'];
    for (let i = 0; i < 3; i++) { const k = (t * .6 + i / 3) % 1; g.save(); g.globalAlpha = 1 - k; hand(g, words[(i + Math.floor(t * .6)) % words.length] + '!', 130 + k * 60, 90 - k * 30 + i * 10, 20); g.restore(); }
    for (let i = 0; i < 7; i++) { const x = 130 + ((i * 34 - t * 40) % 230 + 230) % 230; animal(g, CROWD[i], x, 226, .75, t, 'sad'); }
  },
  empty(g, t) {
    sky(g, '#6f7a85', '#b9bdbd'); cloud(g, 70, 40, 1.4, '#9aa1a6'); cloud(g, 250, 55, 1.5, '#8f979c'); ground(g, 185, '#93a38a');
    const cx = 270, cy = 100, R = 52; blob(g, cx, cy, R, R, null, 1.4);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + .2; line(g, [[cx, cy], [cx + Math.cos(a) * R, cy + Math.sin(a) * R]], 1); rect(g, cx + Math.cos(a) * R - 6, cy + Math.sin(a) * R, 12, 9, '#b9b2a6', 1); }
    line(g, [[cx - 30, 185], [cx, cy], [cx + 30, 185]], 2);
    tent(g, 20, 185, 90, 60, '#c9a3ab', '#d8d2c6'); tent(g, 120, 185, 80, 50, '#a3b4bd', '#d8d2c6');
    bunting(g, 0, 70, 200, 80, 9, 22, ['#b9b2a6', '#a3a7a8']);
    rect(g, 60, 210, 10, 6, '#c9c3bb', 1); rect(g, 150, 220, 12, 5, '#d8d2c6', 1); blob(g, 220, 215, 7, 4, '#c2364f', 1.2, .3);
    balloon(g, 120, 212, 9, '#9aa1a6', .9);
    rain(g, t, 80, .45);
  },
  coldfire(g, t) {
    sky(g, '#5f6872', '#a7aaa8', 200); ground(g, 180, '#7f8c78');
    blob(g, 180, 200, 26, 7, '#8a8580', 1.4); line(g, [[160, 198], [196, 192]], 3); line(g, [[166, 192], [200, 200]], 3);
    for (let i = 0; i < 3; i++) { const k = (t * .3 + i / 3) % 1; g.save(); g.globalAlpha = .5 * (1 - k); g.strokeStyle = '#d8d8d8'; g.lineWidth = 3; g.beginPath(); g.moveTo(180, 190); g.bezierCurveTo(170 + Math.sin(t + i) * 10, 160 - k * 30, 195, 140 - k * 50, 185, 100 - k * 60); g.stroke(); g.restore(); }
    rect(g, 110, 206, 9, 12, '#b9c0c4', 1.2); g.save(); g.translate(240, 212); g.rotate(1.4); rect(g, -5, -6, 9, 12, '#c9b1a1', 1.2); g.restore();
    rain(g, t, 50, .35, 8);
  },
  sign100(g, t) {
    sky(g, '#6f7a85', '#b9bdbd'); ground(g, 200, '#93a38a');
    const pts = []; for (let i = 0; i <= 30; i++) { const x = 20 + i * 10.6, base = 70 + i * 3.4 + Math.sin(i * 1.3) * 8; pts.push([x, base]); }
    const n = Math.min(pts.length, Math.floor(t * 10) + 2);
    g.save(); g.setLineDash([6, 6]); line(g, [[10, 140], [350, 140]], 1.2, .7); g.restore(); hand(g, '$100', 330, 128, 18);
    line(g, pts.slice(0, n), 2.4);
    const lean = Math.min(1, Math.max(0, (t - 2) / 1.2));
    g.save(); g.translate(80, 200); g.rotate(lean * 1.2); line(g, [[0, 0], [0, -50]], 3); rect(g, -22, -72, 44, 24, '#fff6df'); hand(g, '100', 0, -60, 22); g.restore();
    rain(g, t, 40, .3, 5);
  },
  horizon(g, t, env) {
    sky(g, '#7b8590', '#e8c9a7', 130); ground(g, 128, '#93a38a');
    g.fillStyle = '#a59f92'; g.beginPath(); g.moveTo(100, SH); g.lineTo(180, 128); g.lineTo(260, SH); g.fill(); line(g, [[100, SH], [180, 128]], 1.4); line(g, [[260, SH], [180, 128]], 1.4);
    g.save(); g.globalAlpha = .5; blob(g, 180, 128, 40, 10, '#ffd9a0', 0); g.restore();
    if (env && env.atlas) { // the frog itself, tiny, waving at the horizon
      const fr = Math.floor(t * 2) % 2 ? 11 : 8, s = .16, cw = 300, ch = 340;
      g.drawImage(env.atlas, fr * cw, 0, cw, ch, 180 - 140 * s, 132 - 330 * s, cw * s, ch * s);
    }
    if (t > 1) { g.save(); g.globalAlpha = Math.min(1, t - 1); hand(g, 'goodbye', 250, 72, 30); line(g, [[222, 82], [196, 100]], 1.2, .6); g.restore(); }
  },
};

function mix(a, b, k) {
  const pa = a.match(/\w\w/g).map(h => parseInt(h, 16)), pb = b.match(/\w\w/g).map(h => parseInt(h, 16));
  return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * k).toString(16).padStart(2, '0')).join('');
}

// Draw a scene (or a static frame when t is fixed) into a canvas element, scaled to fit.
export function drawScene(canvas, name, t, env) {
  const g = canvas.getContext('2d'), sx = canvas.width / SW, sy = canvas.height / SH;
  g.setTransform(sx, 0, 0, sy, 0, 0); g.clearRect(0, 0, SW, SH);
  (SCENES[name] || SCENES.sunrise)(g, t, env);
}

// A meme animal standing in the field (with a stump or a mud puddle), drawn once into its roadside canvas
export function drawCritter(canvas, cr) {
  const g = canvas.getContext('2d'), s = canvas.width / 110, H = canvas.height / s, gy = H - 10;
  g.setTransform(s, 0, 0, s, 0, 0); g.clearRect(0, 0, 110, H);
  g.save(); g.globalAlpha = .22; blob(g, 55, gy, 30, 5, INK, 0); g.restore();
  if (cr.prop === 'mud') { blob(g, 55, gy - 2, 46, 9, '#8a6e55', 1.4); g.save(); g.globalAlpha = .35; blob(g, 40, gy - 4, 12, 2, '#fff', 0); g.restore(); }
  if (cr.prop === 'stump') { rect(g, 40, gy - 22, 30, 22, '#9b7653', 1.5); blob(g, 55, gy - 22, 15, 4.5, '#d8b98d', 1.5); g.beginPath(); g.ellipse(55, gy - 22, 8, 2.3, 0, 0, Math.PI * 2); g.strokeStyle = INK; g.lineWidth = .8; g.stroke(); }
  const y = cr.prop === 'stump' ? gy - 24 : cr.prop === 'mud' ? gy + 2 : gy;
  animal(g, cr.animal, 55, y, 1.55, 0, cr.mood || 'happy');
  if (cr.mood === 'sad') { g.save(); g.globalAlpha = .55; g.strokeStyle = '#46505f'; g.lineWidth = 1; g.beginPath(); for (let i = 0; i < 9; i++) { const x = 18 + i * 9, yy = 8 + (i * 13) % 40; g.moveTo(x, yy); g.lineTo(x - 2, yy + 8); } g.stroke(); g.restore(); }
}

// Billboard doodle: one animal on a soft wash
export function drawBillboardAnimal(canvas, type, mood = 'happy', bg = '#f7e3a6') {
  const g = canvas.getContext('2d'), s = canvas.width / 80;
  g.setTransform(s, 0, 0, s, 0, 0); g.clearRect(0, 0, 80, 80);
  wash(g, 40, 50, 30, 20, bg, .5); animal(g, type, 40, 70, 1.4, 0, mood);
}
