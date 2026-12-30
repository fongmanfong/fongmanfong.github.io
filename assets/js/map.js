// Overworld map for the quest log. Everything is drawn in code: 30 x 12 tiles, 16px each.
import { ticker } from './gl.js';

const T = 16, COLS = 30, ROWS = 12;

// One stop per job, oldest first, matching _data/timeline.yml. `via` lists the corners on the way in.
const STOPS = [
  { x: 3, y: 9, roof: '#8B5E3C', size: 2 },
  { x: 8, y: 9, roof: '#7a55a8', size: 2 },
  { x: 8, y: 5, roof: '#7a55a8', size: 3, via: [[10, 9], [10, 5]] },
  { x: 14, y: 4, roof: '#5f9f45', size: 2, via: [[11, 5], [11, 4]] },
  { x: 14, y: 9, roof: '#5f9f45', size: 3, via: [[16, 4], [16, 9]] },
  { x: 21, y: 10, roof: '#C4622D', size: 2, via: [[17, 9], [17, 10]] },
  { x: 26, y: 9, roof: '#C4622D', size: 2, via: [[24, 10], [24, 9]] },
  { x: 26, y: 5, roof: '#C4622D', size: 3, via: [[28, 9], [28, 5]] },
  { x: 21, y: 5, roof: '#D4A627', size: 4, via: [[24, 5]] },
];

const HERO = {
  down: ['...kkkkkk...', '..krrrrrrk..', '.krrrrrrrrk.', '.krrwwwwrrk.', '.kkkkkkkkkk.', '.khsksskshk.', '.kssksskssk.', '..kssssssk..', '..kkbbbbkk..', '.kbbbbbbbbk.', '.kskbbbbksk.', '.kkkbbbbkkk.', '..kggggggk..'],
  up: ['...kkkkkk...', '..krrrrrrk..', '.krrrrrrrrk.', '.krrrrrrrrk.', '.kkkkkkkkkk.', '.khhhhhhhhk.', '.khhhhhhhhk.', '..khhhhhhk..', '..kkyyyykk..', '.kbyyyyyybk.', '.kskyyyyksk.', '.kkkyyyykkk.', '..kggggggk..'],
  side: ['...kkkkkk...', '..krrrrrrk..', '.krrrrrrrrk.', '.krrrrrrwwkk', '.kkkkkkkkkkk', '.khhhsssksk.', '.khhssssksk.', '..kssssssk..', '..kkbbbkk...', '..kyybbbbk..', '..kyybsskk..', '..kkkbbbk...', '...kggggk...'],
};
const LEGS = { idle: ['..kggkkggk..', '..kkk..kkk..'], a: ['..kggkkkkk..', '..kkk.......'], b: ['..kkkkkggk..', '.......kkk..'] };
const INK = { k: '#20130b', r: '#d8482f', w: '#fff6e0', h: '#3a2417', s: '#f2c79c', b: '#3f78c8', g: '#4b4f6b', y: '#e0a836' };

function route(i) { // tiles from stop i-1 to stop i
  const a = STOPS[i - 1], b = STOPS[i];
  return [[a.x, a.y], ...(b.via || []), [b.x, b.y]];
}

export function map(canvas, label, calm, onPick) {
  const c = canvas.getContext('2d', { alpha: false });
  const land = document.createElement('canvas');
  land.width = canvas.width;
  land.height = canvas.height;
  const l = land.getContext('2d');
  let seed = 7;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const px = (g, x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };

  // --- lay out tiles ----------------------------------------------------
  const path = new Set(), taken = new Set(), water = new Set();
  const id = (x, y) => y * COLS + x;
  for (let i = 1; i < STOPS.length; i++) {
    const r = route(i);
    for (let k = 1; k < r.length; k++) {
      let [x, y] = r[k - 1];
      const [X, Y] = r[k];
      path.add(id(x, y));
      while (x !== X || y !== Y) { x += Math.sign(X - x); y += Math.sign(Y - y); path.add(id(x, y)); }
    }
  }
  for (const s of STOPS) for (let y = 1; y <= 3; y++) for (let x = -2; x <= 2; x++) taken.add(id(s.x + x, s.y - y));
  for (let y = 0; y < ROWS; y++) for (const x of [18, 19]) water.add(id(x + (y < 4 ? 0 : 0), y));
  for (let y = 0; y < 4; y++) for (let x = 0; x < 5 - (y > 2); x++) water.add(id(x, y));

  // --- paint the land ---------------------------------------------------
  px(l, 0, 0, land.width, land.height, '#8FA870');
  for (let i = 0; i < 900; i++) {
    const x = rnd() * land.width | 0, y = rnd() * land.height | 0;
    px(l, x, y, 1, 2, '#7D9B62');
    px(l, x + 2, y + 1, 1, 1, '#a3ba84');
  }
  for (const t of water) {
    const x = t % COLS, y = t / COLS | 0, X = x * T, Y = y * T;
    px(l, X, Y, T, T, '#4f8fb0');
    if (!water.has(id(x, y - 1)) && y) { px(l, X, Y, T, 4, '#6b5236'); px(l, X, Y + 4, T, 2, '#366f8f'); }
    if (x && !water.has(id(x - 1, y))) { px(l, X, Y, 2, T, '#c9b98d'); px(l, X + 2, Y, 1, T, '#8fc4d8'); }
    if (!water.has(id(x + 1, y))) { px(l, X + T - 2, Y, 2, T, '#c9b98d'); px(l, X + T - 3, Y, 1, T, '#8fc4d8'); }
    if (y < ROWS - 1 && !water.has(id(x, y + 1))) { px(l, X, Y + T - 2, T, 2, '#c9b98d'); px(l, X, Y + T - 3, T, 1, '#8fc4d8'); }
  }
  for (const t of path) {
    const x = t % COLS, y = t / COLS | 0, X = x * T, Y = y * T;
    if (water.has(t)) { // bridge
      px(l, X, Y, T, T, '#a9764a');
      for (let i = 0; i < T; i += 4) px(l, X + i, Y, 1, T, '#7a4f2d');
      px(l, X, Y - 1, T, 2, '#5c3a20');
      px(l, X, Y + T - 2, T, 3, '#5c3a20');
      continue;
    }
    px(l, X, Y, T, T, '#d6c7a4');
    for (let i = 0; i < 5; i++) px(l, X + rnd() * 14 | 0, Y + rnd() * 14 | 0, 2, 1, '#c2b08a');
    if (!path.has(id(x, y - 1))) px(l, X, Y, T, 2, '#b19d74');
    if (!path.has(id(x, y + 1))) px(l, X, Y + T - 1, T, 1, '#b19d74');
    if (!path.has(id(x - 1, y))) px(l, X, Y, 1, T, '#b19d74');
    if (!path.has(id(x + 1, y))) px(l, X + T - 1, Y, 1, T, '#b19d74');
  }
  const disc = (x, y, r, col) => { for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(r * r - j * j + r * .7)); px(l, x - w, y + j, w * 2, 1, col); } };
  const tree = (X, Y) => {
    px(l, X + 2, Y + 13, 12, 3, 'rgba(40,60,30,.4)');
    px(l, X + 6, Y + 10, 4, 5, '#5c3a20');
    disc(X + 8, Y + 5, 7, '#2f4d2a');
    disc(X + 8, Y + 4, 6, '#4b7340');
    disc(X + 7, Y + 3, 4, '#6a9455');
    disc(X + 6, Y + 1, 2, '#93ba74');
  };
  const free = (x, y) => !path.has(id(x, y)) && !water.has(id(x, y)) && !taken.has(id(x, y));
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    if (!free(x, y)) continue;
    const X = x * T, Y = y * T, edge = !y || y === ROWS - 1 || !x || x === COLS - 1, r = rnd();
    if (edge ? r < .86 : r < .3) tree(X, Y);
    else if (r < .48) for (let i = 0; i < 3; i++) { // flowers
      const fx = X + 2 + rnd() * 11 | 0, fy = Y + 2 + rnd() * 11 | 0;
      px(l, fx - 1, fy, 3, 1, i % 2 ? '#e8705a' : '#fff1c4');
      px(l, fx, fy - 1, 1, 3, i % 2 ? '#e8705a' : '#fff1c4');
      px(l, fx, fy, 1, 1, '#f0c544');
    }
    else if (r < .66) for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) { // tall grass
      px(l, X + i * 4 + 1, Y + j * 5 + 2, 1, 4, '#4f7a42');
      px(l, X + i * 4 + 2, Y + j * 5 + 1, 1, 4, '#6a9455');
    }
  }
  const shade = (hex, k) => '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');
  for (const s of STOPS) {
    const w = 22 + s.size * 9, wall = 9 + s.size * 5, roof = 12, X = s.x * T + 8 - (w >> 1), Y = s.y * T - 1;
    px(l, X + 2, Y - 2, w, 4, 'rgba(40,60,30,.45)');
    px(l, X - 1, Y - wall - 1, w + 2, wall + 2, '#20130b');
    px(l, X, Y - wall, w, wall, '#F5F0E8');
    px(l, X + w - 4, Y - wall, 4, wall, '#d9cdb4');
    px(l, X, Y - 2, w, 2, '#b7a684');
    for (let r = 0; r < roof; r++) {
      const inset = Math.max(0, 5 - (r >> 1));
      px(l, X - 4 + inset, Y - wall - roof + r + 1, w + 8 - inset * 2, 1, '#20130b');
      if (r && r < roof - 1) px(l, X - 3 + inset, Y - wall - roof + r + 1, w + 6 - inset * 2, 1, r % 4 === 3 ? shade(s.roof, .72) : r < 3 ? shade(s.roof, 1.35) : s.roof);
    }
    for (let fy = 0; fy < s.size - 1; fy++) for (let fx = 0; fx < w - 10; fx += 9) { // windows
      const lit = '#ffe48a', wx = X + 5 + fx, wy = Y - wall + 4 + fy * 7;
      if (wy > Y - 14 && Math.abs(wx + 2 - (X + w / 2)) < 8) continue;
      px(l, wx - 1, wy - 1, 7, 6, '#20130b');
      px(l, wx, wy, 5, 4, lit);
      px(l, wx, wy, 5, 1, '#fff6d0');
    }
    px(l, X + (w >> 1) - 4, Y - 10, 8, 10, '#20130b');
    px(l, X + (w >> 1) - 3, Y - 9, 6, 9, shade(s.roof, .8));
    px(l, X + (w >> 1) + 1, Y - 5, 1, 1, '#ffe48a');
  }

  // Each walker pose is painted once, then stamped.
  const poses = {};
  for (const face in HERO) for (const leg in LEGS) for (const flip of [false, true]) {
    const p = poses[face + leg + flip] = Object.assign(document.createElement('canvas'), { width: 12, height: 15 });
    const g = p.getContext('2d');
    [...HERO[face], ...LEGS[leg]].forEach((row, j) => [...row].forEach((ch, i) => { if (INK[ch]) px(g, flip ? 11 - i : i, j, 1, 1, INK[ch]); }));
  }

  // --- the walker -------------------------------------------------------
  const last = STOPS.length - 1;
  let at = last, pos = [STOPS[last].x, STOPS[last].y], plan = [], face = 'down', flip = false;
  const scroller = canvas.closest('.world-scroll');
  const follow = smooth => scroller.scrollTo({
    left: (STOPS[at].x + .5) / COLS * canvas.clientWidth - scroller.clientWidth / 2,
    behavior: smooth && !calm ? 'smooth' : 'auto',
  });

  function walkTo(stop, name) {
    label.textContent = name;
    if (stop !== at) {
      // A new pick mid-walk extends the current route, so the walker never leaves the path.
      for (let i = at; i !== stop;) {
        const next = i + Math.sign(stop - i);
        const r = route(Math.max(i, next));
        if (next < i) r.reverse();
        plan.push(...r);
        i = next;
      }
      if (calm) { pos = [STOPS[stop].x, STOPS[stop].y]; plan = []; }
      at = stop;
    }
    follow(true);
    draw(0);
  }

  function step(dt) {
    if (!plan.length) { face = 'down'; return; }
    let go = dt * (9 + plan.length * 2.4);
    while (go > 0 && plan.length) {
      const [x, y] = plan[0], dx = x - pos[0], dy = y - pos[1], d = Math.abs(dx) + Math.abs(dy);
      if (d < .001) { plan.shift(); continue; }
      const axis = Math.abs(dx) > .001 ? 0 : 1, delta = axis ? dy : dx, m = Math.min(go, Math.abs(delta));
      pos[axis] += Math.sign(delta) * m;
      go -= m;
      face = axis ? (dy < 0 ? 'up' : 'down') : 'side';
      flip = !axis && dx < 0;
    }
  }

  function draw(t) {
    c.drawImage(land, 0, 0);
    for (const w of water) { // moving glints
      if (path.has(w)) continue;
      const x = w % COLS, y = w / COLS | 0, k = (x * 7 + y * 13 + (t * 1.5 | 0)) % 6;
      if (k < 2) px(c, x * T + 3 + k * 4, y * T + 5 + (x * y) % 6, 5, 1, '#9fd2e4');
    }
    const s = STOPS[at], b = Math.round(Math.sin(t * 3) * 1.5); // marker over the selected town
    const mx = s.x * T + 8, my = s.y * T - 30 - s.size * 5 + b;
    for (let i = 0; i < 6; i++) { px(c, mx - 7 + i, my + i, 14 - i * 2, 1, '#20130b'); if (i && i < 5) px(c, mx - 6 + i, my + i, 12 - i * 2, 1, '#F0C544'); }
    const moving = plan.length > 0;
    const legs = moving ? (t * 9 % 2 < 1 ? 'a' : 'b') : 'idle';
    const X = Math.round(pos[0] * T) + 2, Y = Math.round(pos[1] * T) - 2;
    px(c, X + 1, Y + 14, 10, 2, 'rgba(40,40,20,.4)');
    c.drawImage(poses[face + legs + flip], X, Y);
  }

  // --- clickable towns (the quest list is the accessible equivalent) -----
  STOPS.forEach((s, i) => {
    const b = document.createElement('button');
    b.className = 'town';
    b.type = 'button';
    b.tabIndex = -1;
    b.style.left = (s.x + .5) / COLS * 100 + '%';
    b.style.top = (s.y + .3) / ROWS * 100 + '%';
    b.onclick = () => onPick(i);
    canvas.after(b);
  });
  follow(false);
  addEventListener('resize', () => follow(false));
  draw(0);
  // Full rate while walking, a slow idle otherwise, nothing at all off screen.
  const run = ticker(() => plan.length ? 60 : 5, (t, dt) => { step(dt); draw(t); });
  let seen = false;
  const sync = () => run(seen && !document.hidden && !calm);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync(); }).observe(canvas);
  document.addEventListener('visibilitychange', sync);
  return walkTo;
}
