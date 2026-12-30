// Everything here is enhancement. With JavaScript off, the page is still complete and readable.
import { crt } from './crt.js';
import { sfx, toggleSound } from './sound.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const tilts = !calm && matchMedia('(hover: hover) and (pointer: fine)').matches;

// Run fn at most once per frame, with the latest event.
const perFrame = fn => {
  let latest = null;
  return e => {
    if (!latest) requestAnimationFrame(() => { const v = latest; latest = null; fn(v); });
    latest = e;
  };
};

const worker = 'transferControlToOffscreen' in HTMLCanvasElement.prototype
  ? new Worker(new URL('./render.worker.js', import.meta.url), { type: 'module' })
  : null;

// === GALAXY: painted once by the worker, then moved by CSS alone ===
if (worker) {
  const root = $('#sky'), layers = [0, 1, 2].map(() => document.createElement('canvas'));
  const ctx = layers.map(c => c.getContext('bitmaprenderer'));
  let w = 0, h = 0, timer = 0;
  const paint = () => {
    if (innerWidth === w && innerHeight < h * 1.2) return; // ignore phone toolbars sliding in and out
    w = innerWidth;
    h = innerHeight;
    worker.postMessage(['sky', Math.ceil(w / 3), Math.ceil(h * 1.4 / 3)]);
  };
  worker.addEventListener('message', ({ data: [type, bitmaps] }) => {
    if (type !== 'sky') return;
    bitmaps.forEach((b, i) => ctx[i].transferFromImageBitmap(b));
    if (!root.firstChild) root.append(...layers);
  });
  paint();
  addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(paint, 200); });
}

// === ARCADE CABINET ===
const stick = $('#stick'), coin = $('#coin');
const lean = (x, y = 0) => { stick?.style.setProperty('--jx', x); stick?.style.setProperty('--jy', y); };
const game = crt($('#screen'), worker, {
  calm,
  scores: $$('.scores li').map(li => [li.querySelector('b').textContent, li.querySelector('small').textContent]),
  onStick: lean,
  say: msg => { $('#game-status').textContent = msg; },
});

if (coin) {
  coin.setAttribute('aria-label', 'Insert coin: play the arcade game');
  coin.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || !game.available()) return;
    e.preventDefault();
    if (game.playing() || coin.classList.contains('is-paid')) return;
    coin.classList.add('is-paid');
    sfx('coin');
    setTimeout(() => { coin.classList.remove('is-paid'); game.start(); }, calm ? 0 : 280);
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

  const cabinet = $('#cabinet');
  if (tilts) $('#top').addEventListener('pointermove', perFrame(e => {
    if (game.playing() || grip !== null) return;
    const x = e.clientX / innerWidth * 2 - 1, y = e.clientY / innerHeight * 2 - 1;
    lean(x.toFixed(2), (-y).toFixed(2));
    cabinet.style.transform = `rotateX(${(-y * 3).toFixed(2)}deg) rotateY(${(x * 7).toFixed(2)}deg)`;
  }));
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
  if (tilts) {
    const foil = card.querySelector('.foil');
    card.addEventListener('pointermove', perFrame(e => {
      const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      card.style.transform = `rotateX(${(-y * 10).toFixed(2)}deg) rotateY(${(x * 12).toFixed(2)}deg)`;
      foil.style.transform = `translate(${(x * 45).toFixed(1)}%, ${(y * 45).toFixed(1)}%)`;
      foil.style.opacity = .5;
    }));
    card.addEventListener('pointerleave', () => requestAnimationFrame(() => { card.style.transform = foil.style.opacity = ''; }));
  }
}

// === QUEST LOG ===
const quests = $$('#quests details');
let printing = false;
if (quests.length) {
  let walkTo = () => {};
  $('#world').hidden = false;
  // The map loads just before it scrolls into view, so it costs nothing at startup.
  new IntersectionObserver(async ([e], io) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    const { map } = await import('./map.js');
    walkTo = map($('#map'), $('#world-name'), calm, stop => {
      const d = quests.find(q => +q.dataset.stop === stop);
      if (d.open) walkTo(stop, d.dataset.city);
      d.open = true;
    });
    const open = quests.find(d => d.open);
    if (open) walkTo(+open.dataset.stop, open.dataset.city);
  }, { rootMargin: '1200px' }).observe($('#world'));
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
