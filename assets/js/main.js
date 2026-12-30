// Everything here is enhancement. With JavaScript off, the page is still complete and readable.
import { calm } from './gl.js';
import { sky } from './sky.js';
import { crt } from './crt.js';
import { map } from './map.js';
import { sfx, toggleSound } from './sound.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const hover = matchMedia('(hover: hover) and (pointer: fine)');

sky($('#sky'));

// === ARCADE CABINET ===
const stick = $('#stick'), coin = $('#coin');
const lean = (x, y = 0) => { stick?.style.setProperty('--jx', x); stick?.style.setProperty('--jy', y); };
const game = crt($('#screen'), {
  scores: $$('.scores li').map(li => [li.querySelector('b').textContent, li.querySelector('small').textContent]),
  onStick: lean,
  say: msg => { $('#game-status').textContent = msg; },
});

if (game && coin) {
  coin.setAttribute('aria-label', 'Insert coin: play the arcade game');
  coin.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    if (game.playing() || coin.classList.contains('is-paid')) return;
    coin.classList.add('is-paid');
    sfx('coin');
    setTimeout(() => { coin.classList.remove('is-paid'); game.start(); }, calm.matches ? 0 : 480);
  });

  let grip = null;
  stick.addEventListener('pointerdown', e => { grip = e.pointerId; stick.setPointerCapture(grip); });
  stick.addEventListener('pointermove', e => {
    if (e.pointerId !== grip) return;
    const r = stick.getBoundingClientRect();
    const x = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / (r.width / 2)));
    lean(x);
    game.setAxis(Math.abs(x) < .15 ? 0 : x);
  });
  for (const type of ['pointerup', 'pointercancel']) stick.addEventListener(type, () => { grip = null; lean(0); game.setAxis(0); });

  $('#top').addEventListener('pointermove', e => {
    if (!hover.matches || calm.matches || game.playing() || grip !== null) return;
    const x = e.clientX / innerWidth * 2 - 1, y = e.clientY / innerHeight * 2 - 1;
    lean(x.toFixed(3), (-y).toFixed(3));
    $('#cabinet').style.setProperty('--ry', `${(x * 7).toFixed(2)}deg`);
    $('#cabinet').style.setProperty('--rx', `${(-y * 3).toFixed(2)}deg`);
  });
}

// === HUD ===
const links = $$('.hud-nav a');
if (links.length) {
  const sections = links.map(a => $(a.hash));
  let queued = false;
  const update = () => {
    queued = false;
    const max = document.documentElement.scrollHeight - innerHeight;
    $('.hud-xp').style.setProperty('--xp', max > 0 ? Math.min(1, scrollY / max) : 0);
    $('.hud').classList.toggle('is-past', scrollY > innerHeight * .4);
    const current = sections.findLastIndex(s => s.getBoundingClientRect().top < innerHeight * .4);
    links.forEach((a, i) => i === current ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
  addEventListener('resize', update);
  update();

  const sound = $('#sound');
  sound.hidden = false;
  sound.addEventListener('click', () => {
    const on = toggleSound();
    sound.setAttribute('aria-pressed', on);
    sound.querySelector('span').textContent = on ? 'ON' : 'OFF';
  });
  $$('.arc, .hud-nav a, .btn').forEach(el => el.addEventListener('click', () => sfx('tick')));
}

// === TRAINER CARD ===
const card = $('#card');
if (card) {
  $('#portrait').addEventListener('click', e => {
    const b = e.currentTarget;
    b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true');
    sfx('open');
  });
  card.addEventListener('pointermove', e => {
    if (!hover.matches || calm.matches) return;
    const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    for (const [k, v] of Object.entries({ '--mx': `${x * 100}%`, '--my': `${y * 100}%`, '--ry': `${(x - .5) * 12}deg`, '--rx': `${(.5 - y) * 10}deg`, '--foil': .55 })) card.style.setProperty(k, v);
  });
  card.addEventListener('pointerleave', () => ['--rx', '--ry', '--foil'].forEach(k => card.style.removeProperty(k)));
}

// === QUEST LOG ===
const quests = $$('#quests details');
let printing = false;
if (quests.length) {
  const walkTo = map($('#world'), $('#map'), $('#world-name'), stop => {
    const d = quests.find(q => +q.dataset.stop === stop);
    if (d.open) walkTo(stop, d.dataset.city);
    d.open = true;
  });
  const open = quests.find(d => d.open);
  if (open) walkTo(+open.dataset.stop, open.dataset.city);
  quests.forEach(d => d.addEventListener('toggle', () => {
    if (!d.open || printing) return;
    walkTo(+d.dataset.stop, d.dataset.city);
    sfx('open');
  }));

  // Print with every quest expanded, then put things back.
  let kept = null;
  addEventListener('beforeprint', () => {
    printing = true;
    kept = quests.find(d => d.open);
    quests.forEach(d => { d.removeAttribute('name'); d.open = true; });
  });
  addEventListener('afterprint', () => {
    quests.forEach(d => { d.open = d === kept; });
    quests.forEach(d => d.setAttribute('name', 'quest'));
    setTimeout(() => { printing = false; });
  });
  $('#print').hidden = false;
  $('#print').addEventListener('click', () => print());
}
