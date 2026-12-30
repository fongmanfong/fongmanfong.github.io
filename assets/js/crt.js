// Page side of the cabinet screen: starts the engine in a worker (or here, if it has to) and forwards input.
import { sfx } from './sound.js';

const BEST = 'jf-signal-best';
const KEY = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right' };
const FONT = new URL('../fonts/press-start-2p.woff2', import.meta.url).href;

export function crt(host, worker, { calm, scores, onStick, say }) {
  let canvas, send, scene = host.dataset.mode, best = 0;
  let state = 'loading', queued = false; // a coin dropped while loading still counts
  try { best = +localStorage.getItem(BEST) || 0; } catch {}
  const options = { mode: scene, scores, best, calm };
  const on = {
    ready: () => {
      state = 'ready';
      document.documentElement.classList.add('has-crt');
      if (queued) send('start');
    },
    sfx,
    say,
    stick: onStick,
    scene: s => { scene = s; },
    best: n => { try { localStorage.setItem(BEST, n); } catch {} },
    failed: () => { canvas.remove(); local(); },
  };

  const observe = () => {
    host.append(canvas);
    new ResizeObserver(([e]) => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      send('size', Math.round(e.contentRect.width * dpr), Math.round(e.contentRect.height * dpr));
    }).observe(canvas);
    let seen = false;
    const sync = () => send('visible', seen && !document.hidden);
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (!seen) send('quit'); sync(); }, { threshold: .1 }).observe(canvas);
    document.addEventListener('visibilitychange', sync);
    if (host.dataset.mode === '404') return;
    canvas.addEventListener('click', () => send('start'));
    canvas.addEventListener('pointermove', e => { if (scene === 'play') send('target', e.offsetX / canvas.clientWidth); });
  };

  async function local() { // no WebGL in workers: same engine, on the page
    const { engine } = await import('./crt-engine.js');
    canvas = document.createElement('canvas');
    const e = engine(canvas, { ...options, emit: (type, v) => on[type](v) });
    if (!e) { state = 'failed'; return; } // no WebGL at all: the HTML title underneath stays visible
    send = (type, ...args) => e[type](...args);
    observe();
    await document.fonts.load('8px "Press Start 2P"');
    e.ready();
    on.ready();
  }

  if (worker) {
    canvas = document.createElement('canvas');
    const off = canvas.transferControlToOffscreen();
    worker.addEventListener('message', ({ data: [type, v] }) => on[type]?.(v));
    send = (...m) => worker.postMessage(m);
    worker.postMessage(['crt', off, options, FONT], [off]);
    observe();
  } else local();

  addEventListener('keydown', e => {
    if (scene !== 'play' || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') return send('quit');
    if (KEY[e.key]) { e.preventDefault(); if (!e.repeat) send('key', KEY[e.key], true); }
  });
  addEventListener('keyup', e => { if (KEY[e.key]) send?.('key', KEY[e.key], false); });
  addEventListener('blur', () => send?.('release'));

  return {
    start: () => { if (state === 'ready') send('start'); else queued = true; },
    setAxis: v => send?.('axis', v),
    playing: () => scene === 'play',
    available: () => state !== 'failed',
  };
}
