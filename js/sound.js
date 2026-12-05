// Optional sound, off by default. Everything is synthesized in the browser (no audio files):
// soft footsteps, wind that grows with bad weather, rain hiss, and a short original music-box tune.

let ac = null, master = null, windGain = null, rainGain = null, windFilter = null, tuneTimer = null, on = false;
let weather = 0; // 0 sunny .. 2 rain

function noiseBuffer(sec = 2) {
  const b = ac.createBuffer(1, ac.sampleRate * sec, ac.sampleRate), d = b.getChannelData(0);
  let last = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + .02 * w) / 1.02; d[i] = last * 3.5; }
  return b;
}
function whiteBuffer(sec = 2) {
  const b = ac.createBuffer(1, ac.sampleRate * sec, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b;
}
function loop(buf, dest) { const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(dest); s.start(); return s; }

function init() {
  ac = new (window.AudioContext || window.webkitAudioContext)();
  master = ac.createGain(); master.gain.value = 0; master.connect(ac.destination);
  // wind: brown noise through a slowly wandering band-pass
  windFilter = ac.createBiquadFilter(); windFilter.type = 'bandpass'; windFilter.frequency.value = 400; windFilter.Q.value = .7;
  windGain = ac.createGain(); windGain.gain.value = .05; windFilter.connect(windGain); windGain.connect(master);
  loop(noiseBuffer(4), windFilter);
  // rain: high-passed white noise
  const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2500;
  rainGain = ac.createGain(); rainGain.gain.value = 0; hp.connect(rainGain); rainGain.connect(master);
  loop(whiteBuffer(2), hp);
}

// Original 16-step melodies (scale degrees), one bright, one wistful.
const MAJOR = [0, 2, 4, 7, 9, 12, 14, 16], MINOR = [0, 3, 5, 7, 10, 12, 15, 17];
const TUNE = [0, 2, 4, 2, 5, 4, 2, -1, 3, 4, 2, 1, 2, 0, -1, -1];
let step = 0;
function playNote(semi, when, vel = .07) {
  const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain();
  const f = 523.25 * Math.pow(2, semi / 12); o.frequency.value = f; o2.frequency.value = f * 2; o.type = 'sine'; o2.type = 'triangle';
  g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(vel, when + .01); g.gain.exponentialRampToValueAtTime(.0005, when + 1.6);
  const g2 = ac.createGain(); g2.gain.value = .25; o.connect(g); o2.connect(g2); g2.connect(g); g.connect(master);
  o.start(when); o2.start(when); o.stop(when + 1.7); o2.stop(when + 1.7);
}
function scheduleTune() {
  const sad = weather > 1.2, scale = sad ? MINOR : MAJOR, beat = sad ? .62 : .42;
  const n = TUNE[step % TUNE.length];
  if (n >= 0) playNote(scale[n] - (sad ? 12 : 0), ac.currentTime + .02, sad ? .05 : .065);
  step++;
  tuneTimer = setTimeout(scheduleTune, beat * 1000);
}

export function setSound(enable) {
  on = enable;
  if (enable && !ac) init();
  if (!ac) return;
  if (enable) { ac.resume(); master.gain.setTargetAtTime(.9, ac.currentTime, .3); if (!tuneTimer) scheduleTune(); }
  else { master.gain.setTargetAtTime(0, ac.currentTime, .15); clearTimeout(tuneTimer); tuneTimer = null; }
}
export const soundOn = () => on;

let lastSet = 0;
export function setWeather(w) {
  weather = w; if (!ac || !on) return;
  const t = ac.currentTime;
  if (t - lastSet < .5) return; // a couple of updates a second is plenty
  lastSet = t;
  windGain.gain.setTargetAtTime(.04 + w * .07, t, 1);
  windFilter.frequency.setTargetAtTime(300 + Math.sin(t * .3) * 120 + w * 80, t, 1.5);
  rainGain.gain.setTargetAtTime(Math.max(0, w - 1) * .06, t, 1);
}

export function footstep(left) {
  if (!ac || !on) return;
  const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = footBuf || (footBuf = whiteBuffer(.15));
  f.type = 'lowpass'; f.frequency.value = left ? 700 : 600;
  g.gain.setValueAtTime(.18, t); g.gain.exponentialRampToValueAtTime(.001, t + .09);
  s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + .12);
}
let footBuf = null;

export function sigh() {
  if (!ac || !on) return;
  const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuffer(1.2); f.type = 'bandpass'; f.Q.value = 1.2;
  f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(350, t + 1);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.12, t + .15); g.gain.exponentialRampToValueAtTime(.001, t + 1.1);
  s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + 1.2);
}
