// Square-wave sound effects, synthesized. Silent until the visitor turns them on.
let ctx = null, on = false;

const FX = {
  coin: [[988, .07], [1319, .3]],
  start: [[262, .08], [330, .08], [392, .08], [523, .2]],
  tick: [[660, .035]],
  open: [[392, .05], [587, .07]],
  shot: [[1200, .025, 300]],
  hit: [[180, .08, 60, 'sawtooth']],
  signal: [[784, .05], [1175, .1]],
  hurt: [[220, .25, 50, 'sawtooth']],
  over: [[392, .15], [330, .15], [262, .15], [196, .4]],
};

export function toggleSound() {
  on = !on;
  if (on) {
    ctx ??= new AudioContext();
    ctx.resume();
    sfx('coin');
  }
  return on;
}

export function sfx(name) {
  if (!on || !ctx) return;
  let t = ctx.currentTime;
  for (const [freq, len, slide, type = 'square'] of FX[name]) {
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(slide, t + len);
    gain.gain.setValueAtTime(.045, t);
    gain.gain.exponentialRampToValueAtTime(.0001, t + len);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t += len);
  }
}
