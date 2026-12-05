import { drawScene, drawBillboardAnimal, drawCritter, SW, SH } from './scenes.js';
import { setSound, soundOn, setWeather, footstep, sigh as sighSound } from './sound.js';
import { makeGoodbyeImage } from './share.js';

const $ = s => document.querySelector(s);
const ATLAS_URL = 'assets/frog/frog-atlas.webp';
const CELL = [300, 340], ANCHOR = [140, 330], CELLS = 18;
const F = { walk: [0, 1, 2, 3, 4, 5, 6, 0, 12, 13, 14, 15, 16, 17], idle: 8, sigh: 10, wave: 11 };
const CYCLE = F.walk.length;
const LIST_MODE = document.documentElement.classList.contains('pre-list');
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// ======================= data & timeline maths =======================
const [DATA, SITE, ATLAS] = await Promise.all([
  fetch('data/timeline.json').then(r => r.json()),
  fetch('data/site.json').then(r => r.json()),
  new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = ATLAS_URL; }),
]);
const env = { atlas: ATLAS };

const parse = s => { const [y, m, d] = s.split('-').map(Number); return { y, m, d }; };
const START = parse(DATA.start);
function monthIdx(s) { // fractional months since the start date
  const { y, m, d } = parse(s), dim = new Date(y, m, 0).getDate();
  return (y - START.y) * 12 + (m - START.m) + (d - 1) / dim;
}
const TOTAL_M = monthIdx(DATA.end);
const ERAS = []; { let m0 = 0, p0 = 0; for (const e of DATA.eras) { const m1 = Math.min(monthIdx(e.until), TOTAL_M); ERAS.push({ ...e, m0, m1, p0, p1: p0 + e.share }); m0 = m1; p0 += e.share; } }
function progressAt(m) { for (const e of ERAS) if (m <= e.m1) return e.p0 + (m - e.m0) / (e.m1 - e.m0 || 1) * (e.p1 - e.p0); return 1; }
function monthAt(p) { for (const e of ERAS) if (p <= e.p1) return e.m0 + (p - e.p0) / (e.p1 - e.p0) * (e.m1 - e.m0); return TOTAL_M; }
function labelAt(m) { const t = (START.m - 1) + Math.floor(Math.min(m, TOTAL_M - .001)); return `${MONTHS[t % 12]} ${START.y + Math.floor(t / 12)}`; }
const fmtDate = s => { const { y, m, d } = parse(s); return `${MONTHS[m - 1]} ${d}, ${y}`; };
const PRICES = DATA.prices.map(p => ({ m: monthIdx(p.date), v: p.sol })).sort((a, b) => a.m - b.m);
function priceAt(m) {
  if (m <= PRICES[0].m) return PRICES[0].v;
  for (let i = 1; i < PRICES.length; i++) if (m <= PRICES[i].m) { const a = PRICES[i - 1], b = PRICES[i]; return a.v + (b.v - a.v) * (m - a.m) / (b.m - a.m); }
  return PRICES[PRICES.length - 1].v;
}
const P_GOOD = ERAS[0].p1, P_TURN = ERAS[1] ? ERAS[1].p1 : .8;
const ss = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const weatherAt = p => ss(P_GOOD - .06, P_GOOD + .07, p) + ss(P_TURN - .01, P_TURN + .07, p); // 0 sunny, 1 overcast, 2 rain

const fmtMonth = s => { const { y, m } = parse(s); return `${MONTHS[m - 1]} ${y}`; };
const BOARDS = (DATA.boards || []).map(b => ({ ...b, month: monthIdx(b.date), notes: DATA.coins.filter(c => c.board === b.id) }));
const coinChip = (c, extra = '') => { const a = document.createElement(c.sources && c.sources[0] ? 'a' : 'span'); a.textContent = `$${c.ticker} ·${c.note}${extra}`; if (a.tagName === 'A') { a.href = c.sources[0].url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.title = c.sources[0].label; } return a; };
const memories = DATA.memories.map(m => ({ ...m, month: monthIdx(m.date) })).sort((a, b) => a.month - b.month);

// ======================= shared UI: memory dialog, toast =======================
const dlg = $('#memory'), dlgCanvas = dlg.querySelector('canvas');
let dlgMem = null, dlgT0 = 0, dlgRaf = 0;
function openMemory(mem) {
  dlgMem = mem; dlgT0 = performance.now(); dlgCanvas.hidden = false;
  dlg.querySelector('.date').textContent = fmtDate(mem.date);
  dlg.querySelector('h2').textContent = mem.title;
  dlg.querySelector('.txt').textContent = mem.text;
  const ul = dlg.querySelector('.src'); ul.innerHTML = '';
  for (const s of mem.sources || []) { const li = document.createElement('li'), a = document.createElement('a'); a.href = s.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = s.label; li.appendChild(a); ul.appendChild(li); }
  dlg.querySelector('.feel').hidden = mem.kind !== 'mood';
  if (!dlg.open) dlg.showModal();
  cancelAnimationFrame(dlgRaf);
  const frame = now => { if (!dlg.open) return; drawScene(dlgCanvas, mem.scene, REDUCED ? 3 : (now - dlgT0) / 1000, env); if (!REDUCED) dlgRaf = requestAnimationFrame(frame); };
  dlgRaf = requestAnimationFrame(frame);
}
function openCoin(c) {
  cancelAnimationFrame(dlgRaf); dlgMem = null; dlgCanvas.hidden = true;
  dlg.querySelector('.date').textContent = fmtMonth(c.date);
  dlg.querySelector('h2').textContent = '$' + c.ticker;
  dlg.querySelector('.txt').textContent = c.note.charAt(0).toUpperCase() + c.note.slice(1) + '.' + (c.confidence === 'low' ? ' Only one weak source for this one, so take it loosely.' : '');
  const ul = dlg.querySelector('.src'); ul.innerHTML = '';
  for (const s of c.sources || []) { const li = document.createElement('li'), a = document.createElement('a'); a.href = s.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = s.label; li.appendChild(a); ul.appendChild(li); }
  dlg.querySelector('.feel').hidden = true;
  if (!dlg.open) dlg.showModal();
}
// make a roadside sign open a coin's card
const tappable = (el, c) => { el.classList.add('tapme'); el.setAttribute('role', 'button'); el.tabIndex = 0; el.setAttribute('aria-label', `$${c.ticker}: ${c.note}. open sources`); el.addEventListener('click', e => { e.stopPropagation(); openCoin(c); }); el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCoin(c); } }); };
dlg.querySelector('.close').onclick = () => dlg.close();
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
dlg.addEventListener('close', () => { cancelAnimationFrame(dlgRaf); dlgMem = null; });

const toastEl = $('#toast'); let toastT = 0;
function toast(msg) { toastEl.textContent = msg; toastEl.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), 1800); }

// ======================= ending: buttons + say your goodbye =======================
const caBtn = $('#caBtn'), xBtn = $('#xBtn'), pumpBtn = $('#pumpBtn');
if (SITE.ca) caBtn.textContent = 'copy CA';
caBtn.onclick = async () => {
  if (!SITE.ca) { toast('CA coming soon'); return; }
  try { await navigator.clipboard.writeText(SITE.ca); toast('CA copied'); } catch { toast(SITE.ca); }
};
pumpBtn.href = SITE.pumpfun || 'https://pump.fun';
if (SITE.x) xBtn.href = SITE.x; else { xBtn.setAttribute('aria-disabled', 'true'); xBtn.textContent = 'X: soon'; xBtn.removeAttribute('href'); xBtn.onclick = e => { e.preventDefault(); toast('X link coming soon'); }; }

let lastUrl = null, lastBlob = null;
$('#sayForm').addEventListener('submit', async e => {
  e.preventDefault();
  const line = $('#sayInput').value.trim().replace(/\s+/g, ' ');
  if (!line) return;
  const { blob, canvas } = await makeGoodbyeImage(line, ATLAS);
  if (lastUrl) URL.revokeObjectURL(lastUrl);
  lastUrl = URL.createObjectURL(blob); lastBlob = blob;
  const out = $('#sayOut'); out.querySelector('img').src = lastUrl; $('#dlBtn').href = lastUrl; out.classList.add('show');
  const file = new File([blob], 'goodbye.png', { type: 'image/png' });
  $('#shareBtn').hidden = !(navigator.canShare && navigator.canShare({ files: [file] }));
});
$('#shareBtn').onclick = async () => {
  if (!lastBlob) return;
  try { await navigator.share({ files: [new File([lastBlob], 'goodbye.png', { type: 'image/png' })], text: 'goodbye $GOODBYE' }); } catch { /* cancelled */ }
};

// ======================= list view (reduced motion or ?list) =======================
if (LIST_MODE) {
  document.body.classList.remove('walking'); document.body.classList.add('list-mode');
  $('#againBtn').textContent = 'see the walk'; $('#againBtn').onclick = () => { location.href = location.pathname + (REDUCED ? '?walk' : ''); };
  const box = $('#listItems'), eraName = { good: 'the good times', turn: 'the turn', fall: 'now' }, eraCol = { good: '#ffcf5c', turn: '#a3b2bd', fall: '#6f7a85' };
  let curEra = null;
  if (DATA.otherRoads && DATA.otherRoads.length) {
    const p = document.createElement('p'); p.className = 'roads-lede'; p.textContent = 'The other roads, not on Solana:'; box.appendChild(p);
    const row = document.createElement('div'); row.className = 'coinrow roads'; DATA.otherRoads.forEach(c => row.appendChild(coinChip(c))); box.appendChild(row);
  }
  // coins appear between the memories, next to the time they happened
  const queue = DATA.coins.map(c => ({ c, m: monthIdx(c.date) })).sort((a, b) => a.m - b.m || a.c.date.localeCompare(b.c.date));
  const flush = upto => {
    const due = []; while (queue.length && queue[0].m <= upto) due.push(queue.shift().c);
    if (due.length) { const row = document.createElement('div'); row.className = 'coinrow'; due.forEach(c => row.appendChild(coinChip(c, c.board ? ` (${fmtMonth(c.date)})` : ''))); box.appendChild(row); }
  };
  for (const mem of memories) {
    const era = ERAS.find(e => mem.month <= e.m1) || ERAS[ERAS.length - 1];
    if (era.id !== curEra) {
      flush(era.m0);
      curEra = era.id; const h = document.createElement('h2'); h.className = 'era'; h.textContent = eraName[era.id] || era.id; h.style.setProperty('--era', eraCol[era.id]); box.appendChild(h);
    }
    flush(mem.month);
    const b = document.createElement('button'); b.className = 'item'; b.type = 'button';
    const cv = document.createElement('canvas'); cv.width = 240; cv.height = 160; drawScene(cv, mem.scene, 3, env);
    const div = document.createElement('div');
    div.innerHTML = '<span class="d"></span><b></b><p></p>';
    div.querySelector('.d').textContent = fmtDate(mem.date); div.querySelector('b').textContent = mem.title; div.querySelector('p').textContent = mem.text;
    b.append(cv, div); b.onclick = () => openMemory(mem); box.appendChild(b);
  }
  flush(Infinity);
  $('#ending').classList.add('show');
} else {
  startWalk();
}

// ======================= the walk =======================
function startWalk() {
  const stage = $('#stage'), cv = $('#world'), ctx = cv.getContext('2d');
  const frogEl = $('#frog'), shadowEl = $('#shadow'), roadside = $('#roadside');
  const fillEl = $('#fill'), nowEl = $('#now'), hintEl = $('#hint'), autoBtn = $('#autoBtn');
  const thought = $('#thought'), thoughtBtn = thought.querySelector('button'), speech = $('#speech');
  const endingEl = $('#ending');
  frogEl.style.backgroundImage = `url(${ATLAS_URL})`;

  const ROAD_LEN = 200;            // world units for the whole three years (~95 s of walking)
  const STRIDE = 1.8;              // world units per two-step cycle
  const BASE_SPEED = 2.1;          // brisk: ~16 frames/s
  const Z0 = 1, FROG_Z = 1.35, ROAD_HALF = 1, FAR = 42;
  const posAt = month => progressAt(month) * ROAD_LEN;

  // year ticks on the bar
  for (let y = START.y + 1; y <= START.y + 3; y++) {
    const m = monthIdx(`${y}-01-01`); if (m > TOTAL_M) break;
    const d = document.createElement('div'); d.className = 'tick'; d.textContent = y; d.style.left = progressAt(m) * 100 + '%'; $('#bar').appendChild(d);
  }

  // ---------- paper grain ----------
  { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), im = g.createImageData(256, 256);
    for (let i = 0; i < im.data.length; i += 4) { const n = Math.random(); im.data[i] = 90; im.data[i + 1] = 70; im.data[i + 2] = 50; im.data[i + 3] = n > .985 ? 70 : n * 22; }
    g.putImageData(im, 0, 0); $('#paper').style.backgroundImage = `url(${c.toDataURL()})`; }

  // ---------- roadside items (DOM, positioned in perspective every frame) ----------
  // memories on the right on little stakes; coins (billboards) and price signs on the left.
  const items = [];
  const place = (list, gap) => { list.sort((a, b) => a.pos - b.pos); for (let i = 1; i < list.length; i++) if (list[i].pos - list[i - 1].pos < gap) list[i].pos = list[i - 1].pos + gap; };
  // like place(), but a crowded run is centred on where its items want to be, so nothing drifts months late
  const placeCentred = (list, gap) => {
    list.sort((a, b) => a.pos - b.pos); const blocks = [];
    for (const it of list) {
      let b = { items: [it], sum: it.pos }; // a block starts at mean(want_k - k * gap)
      while (blocks.length) {
        const prev = blocks[blocks.length - 1];
        if (b.sum / b.items.length >= prev.sum / prev.items.length + prev.items.length * gap) break;
        blocks.pop(); b = { items: prev.items.concat(b.items), sum: prev.sum + b.sum - prev.items.length * gap * b.items.length };
      }
      blocks.push(b);
    }
    for (const b of blocks) { const s0 = Math.max(.8, b.sum / b.items.length); b.items.forEach((it, k) => { it.pos = s0 + k * gap; }); }
  };
  const right = memories.map((mem, i) => ({ kind: 'memory', mem, pos: posAt(mem.month), x: 1.42, ww: .62, wpx: 120 }));
  right.forEach(r => { if (r.mem.id === 'today') r.pos = Math.min(r.pos, ROAD_LEN - 5); });
  place(right, 7.5);
  const left = DATA.coins.filter(c => !c.board).map(c => ({ kind: 'coin', coin: c, pos: posAt(monthIdx(c.date)), x: -2.15, ww: 1.25, wpx: 200 }));
  for (const b of BOARDS) left.push({ kind: 'board', board: b, pos: posAt(b.month), x: -2.2, ww: 1.35, wpx: 230 });
  if (DATA.otherRoads && DATA.otherRoads.length) left.push({ kind: 'roads', pos: 1.6, x: -2.0, ww: 1.3, wpx: 240 });
  left.push({ kind: 'pump', pos: posAt(monthIdx('2024-01-19')), x: -2.15, ww: 1.3, wpx: 210 }); // the day anyone could make a coin
  for (let y = START.y + 1; y <= START.y + 3; y++) { const m = monthIdx(`${y}-01-01`); if (m < TOTAL_M) left.push({ kind: 'year', year: y, pos: posAt(m), x: -1.4, ww: .62, wpx: 130 }); }
  placeCentred(left, 6.5);
  // quarterly price signs only fill gaps: they never push a board or billboard along
  for (let m = 3; m < TOTAL_M - 1; m += 3) if (!left.some(l => Math.abs(l.pos - posAt(m)) < 4.5)) left.push({ kind: 'sign', pos: posAt(m), x: -1.4, ww: .55, wpx: 110 });
  // the meme animals hanging out in the fields, past the memories and billboards
  const coinBy = t => DATA.coins.find(c => c.ticker === t);
  const critters = (DATA.critters || []).filter(cr => coinBy(cr.coin)).map(cr => ({ kind: 'critter', cr, coin: coinBy(cr.coin), pos: posAt(monthIdx(cr.date)), x: cr.side > 0 ? 2.5 : -3.15, ww: cr.prop === 'mud' ? .78 : .56, wpx: 110 }));
  for (const side of [1, -1]) placeCentred(critters.filter(c => c.cr.side === side), 4);
  items.push(...right, ...left, ...critters);

  for (const it of items) {
    const outer = document.createElement('div'); outer.className = 'rs';
    const inner = document.createElement('div'); inner.className = 'in'; outer.appendChild(inner);
    const month = monthAt(it.pos / ROAD_LEN);
    if (it.kind === 'memory') {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'polaroid' + (it.mem.kind === 'mood' ? ' mood' : '');
      b.setAttribute('aria-label', `memory: ${it.mem.title}`); b.style.setProperty('--tilt', `${(Math.random() * 6 - 3).toFixed(1)}deg`);
      const card = document.createElement('div'); card.className = 'card';
      const c = document.createElement('canvas'); c.width = 212; c.height = 142; drawScene(c, it.mem.scene, 2.6, env);
      const cap = document.createElement('div'); cap.className = 'cap'; cap.textContent = it.mem.title;
      card.append(c, cap); const stake = document.createElement('div'); stake.className = 'stake'; b.append(card, stake);
      b.addEventListener('click', () => openMemory(it.mem)); inner.appendChild(b); outer.classList.add('tap');
    } else if (it.kind === 'coin') {
      const cm = monthIdx(it.coin.date), wear = cm > ERAS[1].m1 ? 2 : cm > ERAS[0].m1 ? 1 : 0;
      outer.classList.add('billboard'); if (wear) outer.classList.add('worn' + wear);
      inner.innerHTML = '<div class="lamps"><i></i><i></i><i></i></div><div class="frame"><div class="board"><canvas width="124" height="124"></canvas><div><div class="tk"></div><div class="nt"></div><div class="dt"></div></div></div></div><div class="ledge"></div><div class="legs"><i></i><b></b><i></i></div>';
      drawBillboardAnimal(inner.querySelector('canvas'), it.coin.animal, wear === 2 ? 'sad' : 'happy', wear ? '#e8dcc0' : '#f7e3a6'); tappable(inner.querySelector('.frame'), it.coin); outer.classList.add('tap');
      inner.querySelector('.tk').textContent = '$' + it.coin.ticker; inner.querySelector('.nt').textContent = it.coin.note; inner.querySelector('.dt').textContent = labelAt(monthIdx(it.coin.date));
    } else if (it.kind === 'board') {
      outer.classList.add('noticeboard'); if (it.board.empty) outer.classList.add('empty'); if (it.board.worn) outer.classList.add('worn' + it.board.worn);
      inner.innerHTML = '<div class="cork"><div class="hd">community board</div><div class="notes"></div></div><div class="legs"><i></i><i></i></div>';
      const box = inner.querySelector('.notes'), tints = ['#fff6df', '#fde9a8', '#dcefd2', '#f7d6de'];
      if (it.board.empty) for (let k = 0; k < 4; k++) { const sc = document.createElement('div'); sc.className = 'scrap'; sc.style.setProperty('--tilt', `${(k * 37 % 11 - 5)}deg`); box.appendChild(sc); }
      else it.board.notes.forEach((c, k) => {
        const n = document.createElement('div'); n.className = c.ripped ? 'note ripped' : 'note'; n.style.background = tints[k % 4]; n.style.setProperty('--tilt', `${((k * 53) % 9 - 4)}deg`);
        n.innerHTML = '<div class="tk"></div><div class="nt"></div><div class="dt"></div>';
        n.querySelector('.tk').textContent = '$' + c.ticker; n.querySelector('.nt').textContent = c.note; n.querySelector('.dt').textContent = fmtMonth(c.date); tappable(n, c); outer.classList.add('tap');
        box.appendChild(n);
      });
      // torn-off bits where notes used to be, on the later boards
      if (!it.board.empty) for (let k = 0; k < (it.board.scraps || 0); k++) { const sc = document.createElement('div'); sc.className = 'scrap'; sc.style.setProperty('--tilt', `${(k * 41 % 9 - 4)}deg`); box.appendChild(sc); }
    } else if (it.kind === 'pump') {
      outer.classList.add('billboard', 'pumpboard');
      inner.innerHTML = '<div class="lamps"><i></i><i></i><i></i></div><div class="frame"><div class="board"><div class="pill" aria-hidden="true"><i></i></div><div><div class="tk">pump.fun</div><div class="nt">a name, a ticker, a pic. that\'s a coin now.</div><div class="dt">Jan 2024</div></div></div></div><div class="ledge"></div><div class="legs"><i></i><b></b><i></i></div>';
    } else if (it.kind === 'critter') {
      outer.classList.add('critter'); if (it.cr.mood === 'sad') outer.classList.add('wet');
      const c = document.createElement('canvas'); c.width = 220; c.height = it.cr.prop === 'mud' ? 150 : 170; inner.appendChild(c);
      drawCritter(c, it.cr); tappable(c, it.coin); outer.classList.add('tap');
      c.style.setProperty('--bob', `${(it.pos * 7 % 10) / 10}s`);
    } else if (it.kind === 'roads') {
      outer.classList.add('fingerpost');
      inner.innerHTML = '<div class="arms"><div class="hd">the other roads</div></div><div class="post"></div>';
      const arms = inner.querySelector('.arms');
      DATA.otherRoads.forEach((c, k) => { const a = document.createElement('div'); a.className = 'arm ' + (k % 2 ? 'r' : 'l'); a.innerHTML = '<b></b><span></span>'; a.querySelector('b').textContent = '$' + c.ticker; a.querySelector('span').textContent = c.note; arms.appendChild(a); });
    } else {
      outer.classList.add('sign'); if (it.kind === 'year') outer.classList.add('year');
      inner.innerHTML = '<div class="plank"><b></b><span></span></div><div class="post"></div>';
      inner.querySelector('b').textContent = it.kind === 'year' ? it.year : labelAt(month);
      inner.querySelector('span').textContent = `SOL ~$${Math.round(priceAt(month))}`;
    }
    if (month > ERAS[0].m1 + 1) outer.classList.add('dim');
    roadside.appendChild(outer); it.el = outer; it.vis = false;
  }

  // ---------- palettes + pre-rendered backgrounds ----------
  const PAL = [
    { skyTop: '#86cdf0', skyBot: '#fde6b4', sun: '#ffcf5c', clouds: 0, hillFar: '#a9cf8c', hillNear: '#86bb6c', grass: '#b7d98a', road: '#dccaa4', dash: '#fff6df', fog: 'rgba(253,230,180,.55)' },
    { skyTop: '#a3b2bd', skyBot: '#e6ddc8', sun: null, clouds: 7, hillFar: '#a3b694', hillNear: '#8ba57a', grass: '#adc290', road: '#c8bba0', dash: '#f4eedf', fog: 'rgba(230,221,200,.6)' },
    { skyTop: '#6f7a85', skyBot: '#b9bdbd', sun: null, clouds: 12, hillFar: '#8d9a8f', hillNear: '#778877', grass: '#93a38a', road: '#a59f92', dash: '#e2ded4', fog: 'rgba(185,189,189,.65)' },
  ];
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let W = 0, H = 0, DPR = 1, HY = 0, PX = 1, bg = [], frogH = 300, frogScale = 1;
  function washBlob(g, cx, cy, rx, ry, color, layers = 6, alpha = .18) {
    g.fillStyle = color;
    for (let l = 0; l < layers; l++) { g.globalAlpha = alpha; g.beginPath(); for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI * 2, j = .82 + rnd() * .3; const x = cx + Math.cos(a) * rx * j, y = cy + Math.sin(a) * ry * j; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); g.fill(); }
    g.globalAlpha = 1;
  }
  function renderBackground(p) {
    const c = document.createElement('canvas'); c.width = Math.round(W * DPR); c.height = Math.round(H * DPR);
    const g = c.getContext('2d'); g.scale(DPR, DPR); seed = 11;
    const sky = g.createLinearGradient(0, 0, 0, HY); sky.addColorStop(0, p.skyTop); sky.addColorStop(1, p.skyBot); g.fillStyle = sky; g.fillRect(0, 0, W, HY + 2);
    if (p.sun) { washBlob(g, W * .72, HY * .5, 70, 70, p.sun, 7, .2); washBlob(g, W * .72, HY * .5, 38, 38, '#fff1b8', 4, .35); }
    for (let i = 0; i < p.clouds; i++) {
      const cx = rnd() * W, cy = HY * (.12 + rnd() * .55), r = 50 + rnd() * 80;
      for (let k = 0; k < 6; k++) { const px = cx + (rnd() - .5) * r * 2.2, py = cy + (rnd() - .5) * r * .5, pr = r * (.45 + rnd() * .5);
        const gr = g.createRadialGradient(px, py, 0, px, py, pr); gr.addColorStop(0, 'rgba(92,101,110,.30)'); gr.addColorStop(.6, 'rgba(92,101,110,.16)'); gr.addColorStop(1, 'rgba(92,101,110,0)');
        g.fillStyle = gr; g.beginPath(); g.ellipse(px, py, pr, pr * .55, 0, 0, Math.PI * 2); g.fill(); }
    }
    for (const [col, base, amp, n] of [[p.hillFar, HY - 4, 28, 5], [p.hillNear, HY + 2, 16, 7]]) {
      g.fillStyle = col; g.globalAlpha = .85; g.beginPath(); g.moveTo(0, HY + 6);
      for (let i = 0; i <= 40; i++) { const x = i / 40 * W; g.lineTo(x, base - Math.abs(Math.sin(i / 40 * n * Math.PI + n)) * amp - rnd() * 3); }
      g.lineTo(W, HY + 6); g.closePath(); g.fill(); g.globalAlpha = 1;
    }
    // little trees along the near hills (bare in the rain palette) and a windmill on the far left hill
    const bare = p === PAL[2], autumn = p === PAL[1];
    for (let i = 0; i < 26; i++) { const tx = rnd() * W, ty = HY + 1 - rnd() * 7, th = 7 + rnd() * 7;
      g.strokeStyle = 'rgba(42,36,32,.55)'; g.lineWidth = 1; g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx, ty - th); g.stroke();
      if (!bare) { g.fillStyle = autumn ? (i % 3 ? '#c9925a' : '#b9a06a') : (i % 3 ? '#74a85c' : '#8dbb70'); g.globalAlpha = .9; g.beginPath(); g.ellipse(tx, ty - th, th * .45, th * .5, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; }
      else { g.beginPath(); g.moveTo(tx, ty - th * .6); g.lineTo(tx - th * .3, ty - th); g.moveTo(tx, ty - th * .7); g.lineTo(tx + th * .3, ty - th * 1.05); g.stroke(); } }
    { const wx = W * .16, wy = HY - 16, wh = 26; g.fillStyle = bare ? '#c9c2b4' : '#efe6d2'; g.strokeStyle = 'rgba(42,36,32,.75)'; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(wx - 5, wy + 6); g.lineTo(wx - 2.5, wy - wh); g.lineTo(wx + 2.5, wy - wh); g.lineTo(wx + 5, wy + 6); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + .4; g.moveTo(wx, wy - wh); g.lineTo(wx + Math.cos(a) * 15, wy - wh + Math.sin(a) * 15); } g.stroke(); }
    g.fillStyle = p.grass; g.fillRect(0, HY, W, H - HY);
    for (let i = 0; i < 26; i++) washBlob(g, rnd() * W, HY + 10 + rnd() * (H - HY), 40 + rnd() * 90, 10 + rnd() * 30, p.hillNear, 2, .12);
    g.strokeStyle = '#2a2420'; g.lineWidth = 1.4; g.globalAlpha = .55; g.beginPath(); g.moveTo(0, HY + 1);
    for (let i = 1; i <= 30; i++) g.lineTo(i / 30 * W, HY + 1 + (rnd() - .5) * 1.4);
    g.stroke(); g.globalAlpha = 1;
    return c;
  }
  const sy = z => HY + (H - HY) * Z0 / z;
  const sx = (x, z) => W / 2 + x * PX * Z0 / z;
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 1.75);
    W = stage.clientWidth; H = stage.clientHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    HY = Math.round(H * .42);
    PX = Math.min(Math.max(W * .46, 190), 430);
    bg = PAL.map(renderBackground);
    frogH = Math.min(Math.max(H * .34, 170), W * .66, 340); frogScale = frogH / CELL[1];
    frogEl.style.width = CELL[0] * frogScale + 'px'; frogEl.style.height = frogH + 'px';
  }

  // ---------- props ----------
  seed = 99;
  const tufts = Array.from({ length: 46 }, () => ({ x: (rnd() < .5 ? -1 : 1) * (1.25 + rnd() * 3.2), z: rnd() * 40, h: .12 + rnd() * .12 }));
  const litter = Array.from({ length: 14 }, () => ({ x: (rnd() < .5 ? -1 : 1) * (1.1 + rnd() * 1.6), z: rnd() * 40, t: Math.floor(rnd() * 3), r: rnd() * 3 }));
  const birds = Array.from({ length: 5 }, () => ({ x: rnd(), y: .1 + rnd() * .3, v: .015 + rnd() * .02, ph: rnd() * 6 }));
  // roadside trees well back from the road, wildflowers, and puddles for the rainy stretch (all loop every TREE_LOOP units)
  const TREE_LOOP = 60;
  const trees = Array.from({ length: 22 }, () => ({ x: (rnd() < .5 ? -1 : 1) * (3.6 + rnd() * 4.5), z: rnd() * TREE_LOOP, s: .8 + rnd() * .5, k: rnd() }));
  const flowers = Array.from({ length: 70 }, () => ({ x: (rnd() < .5 ? -1 : 1) * (1.2 + rnd() * 3.4), z: rnd() * 40, c: Math.floor(rnd() * 4) }));
  const puddles = Array.from({ length: 12 }, () => ({ x: (rnd() < .5 ? -1 : 1) * (.3 + rnd() * 2.6), z: rnd() * 40, w: .25 + rnd() * .35 }));
  const BLOOM = ['#fff6df', '#ffcf5c', '#f2a7bb', '#c9a7f2'];
  const FLAG = ['#f2a7bb', '#ffcf5c', '#86cdf0', '#a7d98a', '#c9a7f2'];
  const POST_GAP = 4.5, DASH_GAP = 2.4, DASH_LEN = 1.0;
  const worldP = z => Math.min(1, Math.max(0, (dist + z - FROG_Z) / ROAD_LEN));

  function drawRoad(p) {
    const zb = .62;
    ctx.fillStyle = p.road; ctx.beginPath(); ctx.moveTo(sx(-ROAD_HALF, zb), sy(zb)); ctx.lineTo(W / 2, HY); ctx.lineTo(sx(ROAD_HALF, zb), sy(zb)); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#2a2420'; ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      ctx.lineWidth = 2.2; ctx.globalAlpha = .8; ctx.beginPath(); ctx.moveTo(sx(s * ROAD_HALF, zb), sy(zb)); ctx.quadraticCurveTo(sx(s * ROAD_HALF * 1.02, 3), sy(3), W / 2 + s * .5, HY + .5); ctx.stroke();
      ctx.lineWidth = 1; ctx.globalAlpha = .35; ctx.beginPath(); ctx.moveTo(sx(s * ROAD_HALF * 1.015, zb), sy(zb) + 2); ctx.lineTo(W / 2 + s, HY + 1); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    const off = dist % DASH_GAP; ctx.fillStyle = p.dash; ctx.strokeStyle = 'rgba(42,36,32,.45)'; ctx.lineWidth = 1;
    for (let k = 0; k < FAR / DASH_GAP; k++) {
      const z1 = zb + k * DASH_GAP - off, z2 = z1 + DASH_LEN; if (z2 < zb) continue;
      const a = Math.max(z1, zb), hw = .035; ctx.beginPath();
      ctx.moveTo(sx(-hw, a), sy(a)); ctx.lineTo(sx(hw, a), sy(a)); ctx.lineTo(sx(hw, z2), sy(z2)); ctx.lineTo(sx(-hw, z2), sy(z2)); ctx.closePath(); ctx.fill(); if (z2 < 12) ctx.stroke();
    }
  }
  function drawProps() {
    const list = [], poff = dist % POST_GAP;
    for (let k = 0; k < FAR / POST_GAP; k++) { const z = .7 + k * POST_GAP - poff; if (z > .55) for (const x of [-1.55, 1.55]) list.push({ t: 'post', x, z }); }
    for (const t of tufts) list.push({ t: 'tuft', x: t.x, z: ((t.z - dist) % 40 + 40) % 40 + .6, h: t.h });
    for (const l of litter) { const z = ((l.z - dist) % 40 + 40) % 40 + .6; if (worldP(z) > P_TURN) list.push({ t: 'litter', x: l.x, z, k: l.t, r: l.r }); }
    for (const tr of trees) { const z = ((tr.z - dist) % TREE_LOOP + TREE_LOOP) % TREE_LOOP + .8; if (z < FAR + 6) list.push({ t: 'tree', x: tr.x, z, s: tr.s, k: tr.k }); }
    for (const f of flowers) { const z = ((f.z - dist) % 40 + 40) % 40 + .6; if (worldP(z) < P_GOOD + .01) list.push({ t: 'flower', x: f.x, z, c: f.c }); }
    for (const pd of puddles) { const z = ((pd.z - dist) % 40 + 40) % 40 + .9; const wp = worldP(z); if (wp > P_TURN - .02) list.push({ t: 'puddle', x: pd.x, z, w: pd.w, a: Math.min(1, (wp - P_TURN + .02) / .04) }); }
    list.sort((a, b) => b.z - a.z);
    ctx.strokeStyle = '#2a2420'; ctx.lineCap = 'round';
    for (const it of list) {
      const s = PX * Z0 / it.z, x = sx(it.x, it.z), y = sy(it.z);
      if (y > H + 40 || x < -80 || x > W + 80) continue;
      ctx.globalAlpha = Math.min(1, (FAR - it.z) / 10);
      if (it.t === 'post') {
        const h = .42 * s, w = Math.max(1.5, .05 * s);
        // bunting to the next (farther) post, only in the good times
        const zn = it.z + POST_GAP, wp = worldP(it.z);
        if (wp < P_GOOD + .02 && zn < FAR) {
          const xn = sx(it.x, zn), yn = sy(zn) - .42 * PX * Z0 / zn, y0 = y - h;
          ctx.lineWidth = Math.max(.6, .008 * s); ctx.beginPath(); ctx.moveTo(x, y0); ctx.quadraticCurveTo((x + xn) / 2, (y0 + yn) / 2 + h * .25, xn, yn); ctx.stroke();
          for (let f = 1; f < 6; f++) {
            const u = f / 6, fx = x + (xn - x) * u, fy = y0 + (yn - y0) * u + Math.sin(u * Math.PI) * h * .12, fs = (h * .16) * (1 - u * .6);
            ctx.fillStyle = FLAG[(f + Math.round(it.z)) % FLAG.length]; ctx.beginPath(); ctx.moveTo(fx - fs * .6, fy); ctx.lineTo(fx + fs * .6, fy); ctx.lineTo(fx, fy + fs * 1.2); ctx.closePath(); ctx.fill();
          }
        }
        ctx.fillStyle = '#9b7653'; ctx.fillRect(x - w / 2, y - h, w, h); ctx.lineWidth = Math.max(.8, w * .22); ctx.strokeRect(x - w / 2, y - h, w, h);
      } else if (it.t === 'tuft') {
        const h = it.h * s; ctx.lineWidth = Math.max(.7, .012 * s); ctx.beginPath();
        ctx.moveTo(x - h * .25, y - h * .55); ctx.lineTo(x, y); ctx.lineTo(x, y - h); ctx.moveTo(x, y); ctx.lineTo(x + h * .3, y - h * .7); ctx.stroke();
      } else if (it.t === 'tree') { // leafy in the good times, orange in the turn, bare in the fall
        const wp = worldP(it.z), h = 1.15 * it.s * s, tw = Math.max(1.5, .07 * it.s * s), bare = wp > P_TURN, autumn = wp > P_GOOD && !bare;
        ctx.lineWidth = Math.max(.7, tw * .2);
        ctx.fillStyle = '#8a6a4c'; ctx.beginPath(); ctx.moveTo(x - tw / 2, y); ctx.lineTo(x - tw * .3, y - h * .55); ctx.lineTo(x + tw * .3, y - h * .55); ctx.lineTo(x + tw / 2, y); ctx.closePath(); ctx.fill(); ctx.stroke();
        if (bare) {
          ctx.lineWidth = Math.max(.6, tw * .28); ctx.beginPath();
          for (const [a, l] of [[-.7, .42], [.6, .38], [-.2, .5], [.25, .3]]) { const bx = x, by = y - h * .5; ctx.moveTo(bx, by); ctx.lineTo(bx + Math.sin(a) * h * l, by - Math.cos(a) * h * l); }
          ctx.stroke();
        } else {
          const cols = autumn ? ['#d98a3d', '#e9a94f', '#c9703a'] : ['#7fb365', '#93c477', '#6ea158'], r = h * .3;
          for (const [dx, dy, rr, ci] of [[-.55, .05, .8, 0], [.55, .1, .75, 2], [0, -.45, .9, 1], [0, .2, .85, 0]]) {
            ctx.fillStyle = cols[ci]; ctx.beginPath(); ctx.ellipse(x + dx * r, y - h * .72 + dy * r, r * rr, r * rr * .85, 0, 0, Math.PI * 2); ctx.fill();
          }
          ctx.lineWidth = Math.max(.6, tw * .2); ctx.beginPath(); ctx.ellipse(x, y - h * .72, r * 1.35, r * 1.1, 0, Math.PI * .85, Math.PI * 2.15); ctx.stroke();
          if (autumn && it.k > .5) { ctx.fillStyle = '#d98a3d'; for (let i = 0; i < 3; i++) ctx.fillRect(x - r + i * r * .8, y - (i % 2 ? .15 : .05) * h, Math.max(1, r * .12), Math.max(1, r * .08)); }
        }
      } else if (it.t === 'flower') {
        const r = Math.max(.8, .022 * s); ctx.fillStyle = BLOOM[it.c];
        for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; ctx.beginPath(); ctx.arc(x + Math.cos(a) * r, y - r * 2 + Math.sin(a) * r, r * .8, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = '#e8a23c'; ctx.beginPath(); ctx.arc(x, y - r * 2, r * .55, 0, Math.PI * 2); ctx.fill();
      } else if (it.t === 'puddle') {
        const w = it.w * s, a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * it.a * .75;
        ctx.fillStyle = 'rgba(120,135,150,.55)'; ctx.beginPath(); ctx.ellipse(x, y, w, w * .18, 0, 0, Math.PI * 2); ctx.fill();
        ctx.lineWidth = Math.max(.6, w * .03); ctx.strokeStyle = 'rgba(42,36,32,.6)'; ctx.stroke(); ctx.strokeStyle = '#2a2420';
        const k = ((performance.now() / 900 + it.x) % 1 + 1) % 1; ctx.globalAlpha = a0 * it.a * (1 - k) * .6; ctx.strokeStyle = 'rgba(255,255,255,.9)';
        ctx.beginPath(); ctx.ellipse(x + w * .2, y, w * .4 * k + 1, w * .07 * k + .5, 0, 0, Math.PI * 2); ctx.stroke(); ctx.strokeStyle = '#2a2420'; ctx.globalAlpha = a0;
      } else { // litter: cans, paper, a lost cup
        const u = .06 * s; ctx.lineWidth = Math.max(.6, u * .12); ctx.save(); ctx.translate(x, y); ctx.rotate(it.r);
        ctx.fillStyle = ['#b9c0c4', '#efe9dc', '#c9a3ab'][it.k]; ctx.beginPath();
        if (it.k === 1) { ctx.moveTo(-u, -u * .3); ctx.lineTo(u * .8, -u * .6); ctx.lineTo(u, u * .2); ctx.lineTo(-u * .7, u * .4); ctx.closePath(); } else ctx.rect(-u * .45, -u * .8, u * .9, u * 1.2);
        ctx.fill(); ctx.stroke(); ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }
  const drops = Array.from({ length: 160 }, () => ({ x: Math.random(), y: Math.random(), v: .8 + Math.random() * .6 }));
  function drawRain(a, dt) {
    if (a <= .01) return;
    const n = Math.round(drops.length * a); ctx.strokeStyle = `rgba(70,80,95,${.25 + .3 * a})`; ctx.lineWidth = 1.1; ctx.beginPath();
    for (let i = 0; i < n; i++) { const d = drops[i]; d.y += d.v * dt * 1.4; d.x -= dt * .05; if (d.y > 1) { d.y -= 1; d.x = Math.random(); } if (d.x < 0) d.x += 1;
      const x = d.x * W, y = d.y * H; ctx.moveTo(x, y); ctx.lineTo(x - 3, y + 14); }
    ctx.stroke();
  }
  function drawBirds(a, t, dt) {
    if (a <= .02) return; ctx.strokeStyle = `rgba(42,36,32,${.7 * a})`; ctx.lineWidth = 1.4;
    for (const b of birds) { b.x += b.v * dt; if (b.x > 1.1) { b.x = -.1; b.y = .08 + Math.random() * .3; }
      const x = b.x * W, y = b.y * HY, f = Math.sin(t * 7 + b.ph) * 4; ctx.beginPath(); ctx.moveTo(x - 7, y - f); ctx.quadraticCurveTo(x - 3, y - 2, x, y); ctx.quadraticCurveTo(x + 3, y - 2, x + 7, y - f); ctx.stroke(); }
  }
  // fireworks over the record-high stretch through the peak
  const P_FW0 = progressAt(monthIdx('2024-11-10')), P_FW1 = progressAt(monthIdx('2025-01-28'));
  const fw = Array.from({ length: 4 }, (_, i) => ({ x: .15 + i * .23, y: .2 + (i % 2) * .15, t: i * .45, col: FLAG[i] }));
  function drawFireworks(p, t) {
    const a = ss(P_FW0 - .01, P_FW0 + .01, p) * (1 - ss(P_FW1, P_FW1 + .02, p)); if (a <= .02) return;
    ctx.lineCap = 'round'; ctx.lineWidth = 2;
    for (const f of fw) { const k = ((t + f.t) % 1.8) / 1.8; if (k > .85) continue; const R = (12 + k * 46) * Math.min(1.4, W / 600 + .5);
      ctx.globalAlpha = a * (1 - k); ctx.strokeStyle = f.col; ctx.beginPath();
      for (let i = 0; i < 12; i++) { const ang = i / 12 * Math.PI * 2; ctx.moveTo(f.x * W + Math.cos(ang) * R * .55, f.y * HY + Math.sin(ang) * R * .55 + k * 8); ctx.lineTo(f.x * W + Math.cos(ang) * R, f.y * HY + Math.sin(ang) * R + k * 10); }
      ctx.stroke(); }
    ctx.globalAlpha = 1;
  }

  // ---------- frog state ----------
  let v = 0, dist = 0, phase = 0, holdKey = false, holdPointer = false, wheelBudget = 0, auto = false, speed = 1;
  let state = 'idle', stateT = 0, sighed = true, waveT = 0, arrived = false, outroT = -1, frogZ = FROG_Z, outroPhase = 0, endingShown = false, paused = false;
  const wantsWalk = () => !arrived && !paused && (holdKey || holdPointer || wheelBudget > 0 || auto);
  const setState = s => { if (state !== s) { state = s; stateT = 0; if (s === 'sigh') sighSound(); } };

  function update(dt) {
    paused = dlg.open;
    wheelBudget = Math.max(0, wheelBudget - dt);
    const walking = wantsWalk() && waveT <= 0;
    const prevPhase = phase;
    if (walking) v += (BASE_SPEED * speed - v) * Math.min(1, dt * 7);
    else if (v > 0) v = Math.max(v + (0 - v) * Math.min(1, dt * 5), .7 * BASE_SPEED);
    dist = Math.max(0, Math.min(dist + v * dt, ROAD_LEN)); phase = dist / STRIDE;
    if (Math.floor(phase * 2) > Math.floor(prevPhase * 2)) footstep(Math.floor(phase * 2) % 2 === 0);
    if (!walking && v > 0 && Math.floor(phase * 2) > Math.floor(prevPhase * 2)) { phase = Math.floor(phase * 2) / 2; dist = phase * STRIDE; v = 0; }
    if (dist >= ROAD_LEN && !arrived) { arrived = true; v = 0; auto = false; autoBtn.setAttribute('aria-pressed', 'false'); outroT = 0; }
    stateT += dt;
    if (arrived) { // the frog walks on alone toward the horizon, turns, waves, says goodbye
      outroT += dt;
      if (outroT < 3.6) { const k = outroT / 3.6; frogZ = FROG_Z + (k * k) * 7; outroPhase += dt * BASE_SPEED * .8 / STRIDE; setState('outro'); }
      else if (outroT < 6.4) { setState('wave'); speech.classList.add('show'); }
      else { setState('idle'); if (!endingShown) { endingShown = true; endingEl.classList.add('show'); document.body.classList.remove('walking'); } }
      return;
    }
    if (waveT > 0) { waveT -= dt; setState('wave'); }
    else if (v > .02) { setState('walk'); sighed = false; }
    else if (state === 'walk' || state === 'wave') setState('stopped');
    else if (state === 'stopped' && stateT > .55 && !sighed) { setState('sigh'); sighed = true; }
    else if (state === 'sigh' && stateT > 1.5) setState('idle');
    else if (state === 'stopped' && sighed && stateT > .2) setState('idle');
  }
  function frameIndex() {
    switch (state) {
      case 'walk': return F.walk[Math.floor((phase % 1 + 1) % 1 * CYCLE) % CYCLE];
      case 'outro': return F.walk[Math.floor((outroPhase % 1 + 1) % 1 * CYCLE) % CYCLE];
      case 'sigh': return F.sigh;
      case 'wave': return F.wave;
      case 'stopped': return F.walk[0];
      default: return F.idle;
    }
  }

  // ---------- per-frame placement ----------
  let lastFrame = -1, lastLabel = '', lastThought = null, thoughtW = 200;
  function placeFrog(t) {
    const k = frameIndex();
    if (k !== lastFrame) { frogEl.style.backgroundPosition = `${k / (CELLS - 1) * 100}% 0`; lastFrame = k; }
    const zr = FROG_Z / frogZ, gx = W / 2;
    const gy0 = Math.min(sy(FROG_Z) + 6, H - 100), gy = arrived ? sy(frogZ) + (gy0 - sy(FROG_Z)) * zr : gy0;
    let rot = 0, bob = 0, sclY = 1;
    if (state === 'walk' || state === 'outro') { const p = (state === 'walk' ? phase : outroPhase) * Math.PI * 2; rot = Math.sin(p) * 1.4; bob = -Math.abs(Math.sin(p * 2)) * 2.5 * zr; }
    else if (state === 'idle') sclY = 1 + Math.sin(t * 2.1) * .008;
    else if (state === 'sigh') sclY = 1 - Math.sin(Math.min(stateT / 1.2, 1) * Math.PI) * .025;
    else if (state === 'wave') rot = Math.sin(t * 14) * 1.2;
    // pivot on the feet: move to the ground point, scale/rotate there, then offset by the anchor
    frogEl.style.transform = `translate3d(${gx.toFixed(1)}px,${(gy + bob).toFixed(1)}px,0) scale(${zr.toFixed(4)}) rotate(${rot.toFixed(2)}deg) scale(1,${sclY.toFixed(4)}) translate(${(-ANCHOR[0] * frogScale).toFixed(1)}px,${(-ANCHOR[1] * frogScale).toFixed(1)}px)`;
    frogEl.style.zIndex = Math.round(1000 - frogZ * 10);
    const sw = frogH * .55 * zr; shadowEl.style.width = sw + 'px'; shadowEl.style.height = sw * .22 + 'px';
    shadowEl.style.transform = `translate3d(${gx - sw / 2}px,${gy - sw * .11}px,0)`;
    shadowEl.style.zIndex = Math.round(999 - frogZ * 10);
    // speech bubble above the head (end), thought bubble (memories)
    const headX = gx + 30 * zr, headY = gy - frogH * zr * .98;
    speech.style.transform = `translate3d(${headX}px,${headY - 60}px,0)`;
    // thought bubble sits up-left of the head, away from the polaroids on the right
    const tw = thoughtW;
    thought.style.transform = `translate3d(${Math.max(8, gx - 40 * zr - tw)}px,${headY - 64}px,0)`;
  }
  function placeRoadside() {
    let near = null;
    for (const it of items) {
      const z = it.pos - dist + FROG_Z;
      const show = z > .78 && z < FAR - 2;
      if (show !== it.vis) { it.el.style.display = show ? 'block' : 'none'; it.vis = show; }
      if (!show) continue;
      const s = it.ww * PX * Z0 / z / it.wpx, x = sx(W >= 600 ? it.x : it.x < -1.8 ? (it.kind === 'critter' ? -2.5 : -1.8) : it.x > 2 ? 2.05 : it.x, z), y = sy(z); // phones: pull the wide left-side boards in a little
      it.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${s.toFixed(4)})`;
      it.el.style.zIndex = Math.round(1000 - z * 10);
      it.el.style.opacity = Math.min(1, (FAR - 2 - z) / 8).toFixed(2);
      if (it.kind === 'memory' && z > FROG_Z - .6 && z < FROG_Z + 7 && !arrived) near = it;
    }
    if (near !== lastThought) {
      lastThought = near;
      if (near) { thoughtBtn.querySelector('.t').textContent = near.mem.title; thought.classList.add('show'); thoughtW = thought.offsetWidth; }
      else thought.classList.remove('show');
    }
  }
  thoughtBtn.addEventListener('click', () => { if (lastThought) openMemory(lastThought.mem); });

  // ---------- loop ----------
  let last = performance.now();
  function tick(now) {
    const dt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = now; const t = now / 1000; // dt clamped: rAF time can be a hair behind performance.now() on the first frame
    update(dt);
    const p = dist / ROAD_LEN, w = weatherAt(p), i0 = Math.min(1, Math.floor(w)), f = w - i0;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.globalAlpha = 1; ctx.drawImage(bg[i0], 0, 0, W, H);
    if (f > .01) { ctx.globalAlpha = f; ctx.drawImage(bg[i0 + 1], 0, 0, W, H); ctx.globalAlpha = 1; }
    const pal = PAL[Math.round(w)];
    drawBirds(1 - Math.min(1, w), t, dt); drawFireworks(p, t);
    drawRoad(pal); drawProps();
    const hz = ctx.createLinearGradient(0, HY - 30, 0, HY + 40); hz.addColorStop(0, 'rgba(0,0,0,0)'); hz.addColorStop(.5, pal.fog); hz.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = hz; ctx.fillRect(0, HY - 30, W, 70);
    drawRain(Math.max(0, w - 1), dt);
    placeRoadside(); placeFrog(t);
    fillEl.style.width = (p * 100).toFixed(2) + '%';
    const m = monthAt(p), lbl = labelAt(m), price = Math.round(priceAt(m));
    const full = `${lbl}|${price}`;
    if (full !== lastLabel) { nowEl.firstChild.nodeValue = lbl; nowEl.querySelector('span').textContent = `SOL ~$${price}`; lastLabel = full; }
    setWeather(w);
    requestAnimationFrame(tick);
  }

  // ---------- input ----------
  const hideHint = () => { hintEl.style.opacity = 0; };
  const isUI = el => el.closest('.tap, #thought, #controls, #soundBtn, dialog, #ending');
  addEventListener('wheel', e => { if (endingShown || dlg.open) return; e.preventDefault(); if (e.deltaY <= 0) return; hideHint(); wheelBudget = Math.min(wheelBudget + Math.min(Math.abs(e.deltaY), 120) / 120 * .3, 1); }, { passive: false });
  const WALK_KEYS = ['ArrowUp', 'w', 'W', ' ', 'ArrowDown', 'PageDown'];
  addEventListener('keydown', e => {
    if (endingShown || dlg.open || !WALK_KEYS.includes(e.key) || (e.key === ' ' && e.target.closest('button, a, input'))) return;
    e.preventDefault(); hideHint(); holdKey = true;
  });
  addEventListener('keyup', e => { if (WALK_KEYS.includes(e.key)) holdKey = false; });
  addEventListener('keydown', e => { if (endingShown || dlg.open || e.target.closest('input')) return; if (e.key === 'f' || e.key === 'F') speedBtn.onclick(); if (e.key === 'e' || e.key === 'E') $('#skipBtn').onclick(); });
  addEventListener('blur', () => { holdKey = holdPointer = false; });
  let downAt = 0, downOnFrog = false, pid = null, touchY = null;
  stage.addEventListener('pointerdown', e => {
    if (isUI(e.target)) return;
    downOnFrog = e.target === frogEl; downAt = performance.now(); pid = e.pointerId; touchY = e.clientY;
    if (!downOnFrog) { holdPointer = true; hideHint(); }
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', e => { // a swipe up also nudges the frog along
    if (e.pointerId !== pid || touchY == null) return; const dy = touchY - e.clientY; if (dy > 6) { wheelBudget = Math.min(wheelBudget + dy / 400, 1); touchY = e.clientY; }
  });
  const release = e => {
    if (e.pointerId !== pid) return; pid = null; touchY = null;
    if (downOnFrog && performance.now() - downAt < 400 && !arrived) waveT = 1.4;
    holdPointer = false; downOnFrog = false;
  };
  stage.addEventListener('pointerup', release); stage.addEventListener('pointercancel', release);
  stage.addEventListener('contextmenu', e => e.preventDefault());
  frogEl.addEventListener('keydown', e => { if (e.key === 'Enter') { waveT = 1.4; } });

  autoBtn.onclick = () => { auto = !auto; autoBtn.setAttribute('aria-pressed', auto); hideHint(); };
  // walking speed: 1x, 2x, 4x. Faster also starts auto-walk, since that is what someone tapping it wants
  const speedBtn = $('#speedBtn'), SPEEDS = [1, 2, 4], SPEED_NAMES = ['normal', 'fast', 'very fast'];
  speedBtn.onclick = () => {
    const i = (SPEEDS.indexOf(speed) + 1) % SPEEDS.length; speed = SPEEDS[i];
    speedBtn.textContent = speed + '×'; speedBtn.setAttribute('aria-pressed', speed > 1);
    speedBtn.setAttribute('aria-label', `walking speed: ${SPEED_NAMES[i]}. tap to change`);
    if (speed > 1 && !auto) autoBtn.onclick();
    hideHint();
  };
  // skip: straight to the frog's goodbye at the end of the road
  $('#skipBtn').onclick = () => { if (arrived) return; dist = ROAD_LEN; phase = dist / STRIDE; hideHint(); };
  const soundBtn = $('#soundBtn');
  soundBtn.onclick = () => { const on = !soundOn(); setSound(on); soundBtn.setAttribute('aria-pressed', on); soundBtn.textContent = on ? '🔊' : '🔇'; soundBtn.setAttribute('aria-label', on ? 'sound on. turn sound off' : 'sound off. turn sound on'); };

  $('#againBtn').onclick = () => {
    endingEl.classList.remove('show'); document.body.classList.add('walking'); endingShown = false; speech.classList.remove('show');
    arrived = false; outroT = -1; frogZ = FROG_Z; dist = 0; phase = 0; v = 0; state = 'idle'; sighed = true; endingEl.scrollTop = 0;
    speed = 1; speedBtn.textContent = '1×'; speedBtn.setAttribute('aria-pressed', 'false');
  };

  addEventListener('resize', resize);
  resize();
  // preview helper: ?at=0.9 starts 90% of the way down the road
  const at = parseFloat(new URLSearchParams(location.search).get('at'));
  if (at > 0 && at < 1) { dist = Math.floor(at * ROAD_LEN / STRIDE) * STRIDE; phase = dist / STRIDE; }
  requestAnimationFrame(tick);
}
