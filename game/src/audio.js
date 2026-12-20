// Tiny WebAudio synth: puttering engine, wind, hoop chime, thuds. No audio files.
// Everything starts on the first user gesture, per browser policy.
let ctx = null, engineOsc = null, engineGain = null, windGain = null, muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass'; lowpass.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(lowpass).connect(engineGain).connect(ctx.destination);
    engineOsc.start();

    const noise = ctx.createBufferSource();
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noise.buffer = buf; noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass'; band.frequency.value = 900; band.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    noise.connect(band).connect(windGain).connect(ctx.destination);
    noise.start();
  } catch { ctx = null; }
}

export function engineSound(throttle, speed, running) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(52 + throttle * 88, t, 0.08);
  engineGain.gain.setTargetAtTime(running ? 0.018 + throttle * 0.05 : 0, t, 0.1);
  windGain.gain.setTargetAtTime(Math.min(0.05, speed * 0.0007), t, 0.15);
}

function tone(freq, dur, type = 'sine', gain = 0.12, when = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.value = freq;
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

export const sfx = {
  hoop: (centred) => { tone(880, 0.35, 'sine', 0.14); tone(1318, 0.45, 'sine', 0.11, 0.09); if (centred) tone(1760, 0.5, 'sine', 0.1, 0.18); },
  clip: () => tone(140, 0.25, 'square', 0.1),
  thud: () => tone(64, 0.4, 'sine', 0.22),
  splash: () => { tone(220, 0.5, 'triangle', 0.14); tone(150, 0.7, 'triangle', 0.12, 0.12); },
  warning: () => tone(1175, 0.14, 'square', 0.05),
  fanfare: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, 'triangle', 0.13, i * 0.13)),
  click: () => tone(660, 0.07, 'triangle', 0.08),
};

export function toggleMute() {
  muted = !muted;
  if (ctx && engineGain) engineGain.gain.value = 0;
  if (ctx && windGain) windGain.gain.value = 0;
  return muted;
}
