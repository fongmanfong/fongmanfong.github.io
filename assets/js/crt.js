// The cabinet screen: a 288x216 2D canvas piped through a CRT shader.
// Scenes: title and high scores (attract loop), a small game, and the 404 screen.
import { quad, loop, calm } from './gl.js';
import { sfx } from './sound.js';

const W = 288, H = 216;
const G = '#9FE870', DIM = '#5BAF4A', DARK = '#1d4a2b', Y = '#F0C544', R = '#ff6a50';

const FRAG = `
uniform sampler2D uTex; uniform vec2 uRes; uniform float uTime, uOn, uGlitch;
const vec2 S=vec2(288,216);
vec3 tap(vec2 uv){ vec2 p=uv*S, i=floor(p)+.5, f=p-i; float k=max(uRes.x/S.x,1.);
  return textureLod(uTex,(i+clamp(f*k,-.5,.5)*step(1.01,k)+f*(1.-step(1.01,k)))/S,0.).rgb; }
float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){
  vec2 q=gl_FragCoord.xy/uRes; q.y=1.-q.y;
  vec2 c=q*2.-1.;
  c*=1.+vec2(c.y*c.y,c.x*c.x)*vec2(.035,.045);
  vec2 g=c;
  c.y/=max(smoothstep(.25,1.,uOn),.006); c.x/=max(smoothstep(0.,.3,uOn),.01);
  vec2 uv=c*.5+.5;
  uv.x+=uGlitch*(hash(vec2(floor(uv.y*54.),floor(uTime*30.)))-.5)*.08;
  float inside=step(abs(c.x),1.)*step(abs(c.y),1.);
  float ab=.0011+.0012*dot(g,g);
  vec3 col=vec3(tap(uv+vec2(ab,0)).r,tap(uv).g,tap(uv-vec2(ab,0)).b);
  vec3 bloom=textureLod(uTex,uv,2.).rgb*.16+textureLod(uTex,uv,3.).rgb*.17+textureLod(uTex,uv,4.5).rgb*.3;
  float ratio=uRes.y/S.y;
  float scan=mix(1.,.72+.28*sin((uv.y*S.y-.25)*6.28318),smoothstep(1.4,2.6,ratio));
  float mask=mix(1.,.93+.07*sin(gl_FragCoord.x*2.0944),smoothstep(1.4,2.6,ratio));
  col=col*scan*mask*1.06+bloom;
  col+=vec3(.030,.095,.052)*(1.15-.55*dot(g,g));
  float roll=fract(uv.y*.7-uTime*.09); col*=1.+.10*smoothstep(.0,.12,roll)*smoothstep(.24,.12,roll);
  col+=(hash(gl_FragCoord.xy+fract(uTime)*60.)-.5)*.022;
  col+=vec3(.6,1.,.6)*(1.-smoothstep(.0,.9,uOn))*.8;
  col*=inside;
  vec2 e=smoothstep(vec2(1.035),vec2(.985),abs(g));
  col*=e.x*e.y*(1.-.24*dot(g*g,g*g));
  o=vec4(col,1);
}`;

const SHIP = ['....#....', '....#....', '...###...', '...#.#...', '.#.###.#.', '.#######.', '#########', '##.#.#.##'];
const BEST = 'jf-signal-best';

export function crt(host, { scores = [], onStick = () => {}, say = () => {} } = {}) {
  const canvas = document.createElement('canvas');
  const q = quad(canvas, FRAG);
  if (!q) return null;
  const { gl } = q;
  host.append(canvas);
  document.documentElement.classList.add('has-crt');

  const src = document.createElement('canvas');
  src.width = W;
  src.height = H;
  const c = src.getContext('2d');
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);

  // --- drawing helpers -------------------------------------------------
  const text = (s, x, y, color = G, size = 8, align = 'center') => {
    c.font = `${size}px "Press Start 2P"`;
    c.textBaseline = 'top';
    c.fillStyle = color;
    const w = s.length * size;
    c.fillText(s, Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x), y);
  };
  const box = (x, y, w, h, color) => { c.fillStyle = color; c.fillRect(x | 0, y | 0, w, h); };
  const sprite = (rows, x, y, color) => rows.forEach((row, j) => [...row].forEach((ch, i) => ch === '#' && box(x + i, y + j, 1, 1, color)));
  const field = Array.from({ length: 46 }, () => ({ x: Math.random() * W, y: Math.random() * H, z: .2 + Math.random() * .8 }));
  const starfield = (dt, speed) => {
    for (const s of field) {
      s.y += dt * speed * s.z;
      if (s.y > H) { s.y = 0; s.x = Math.random() * W; }
      box(s.x, s.y, 1, s.z > .75 && speed > 40 ? 3 : 1, s.z > .6 ? DIM : DARK);
    }
  };

  // --- scenes ----------------------------------------------------------
  let scene = host.dataset.mode, since = 0, glitch = 0, best = 0;
  try { best = +localStorage.getItem(BEST) || 0; } catch {}
  const go = next => { scene = next; since = 0; glitch = calm.matches ? 0 : 1; };
  const pad = n => String(n).padStart(6, '0');
  const blinkOn = t => calm.matches || t % 1.2 < .8;

  const scenes = {
    title(t, dt) {
      starfield(dt, 9);
      text('CAREER EDITION · GBC VERSION', W / 2, 24, DIM);
      for (const [word, y] of [['JASON', 48], ['FONG', 94]]) {
        text(word, W / 2 + 3, y + 3, DARK, 40);
        text(word, W / 2, y, G, 40);
      }
      text('DATA MAGICIAN', W / 2, 144);
      text('DATA SCIENCE × AI / ML', W / 2, 160, DIM);
      text('× DATA ENGINEERING', W / 2, 171, DIM);
      if (blinkOn(t)) text('PRESS START', W / 2, 190, Y);
      if (since > 11 && scores.length && !calm.matches) go('scores');
    },
    scores(t, dt) {
      starfield(dt, 9);
      text('HIGH SCORES', W / 2, 30, Y, 16);
      scores.forEach(([score, where], i) => {
        if (since < .25 + i * .22) return;
        const y = 64 + i * 22;
        text(`${i + 1}`, 28, y, DIM, 8, 'left');
        text(score, 46, y, G, 8, 'left');
        text(where, W - 28, y, DIM, 8, 'right');
      });
      if (blinkOn(t)) text('PRESS START', W / 2, 190, Y);
      if (since > 7) go('title');
    },
    404(t, dt) {
      starfield(dt, 9);
      text('ERROR CODE', W / 2, 40, DIM);
      text('404', W / 2 + 3, 67, DARK, 48);
      text('404', W / 2, 64, G, 48);
      text('WILD PAGE NOT FOUND', W / 2, 132);
      text('THAT PAGE FLED INTO TALL GRASS', W / 2, 156, DIM);
      for (let x = 0; x < W; x += 6) {
        const h = 10 + (x * 7 % 11) + (calm.matches ? 0 : Math.sin(t * 2 + x * .1) * 2);
        box(x, H - h, 2, h, DARK);
        box(x + 3, H - h * .7, 1, h, DIM);
      }
    },
    play(t, dt) { play(dt); },
    over(t, dt) {
      starfield(dt, 9);
      text('SIGNAL LOST', W / 2, 56, R, 16);
      text(`SCORE ${pad(game.score)}`, W / 2, 96);
      text(game.record ? 'NEW BEST!' : `BEST  ${pad(best)}`, W / 2, 114, game.record ? Y : DIM);
      if (blinkOn(t)) text('INSERT COIN TO CONTINUE', W / 2, 150, Y);
      if (since > 9) go('title');
    },
  };

  // --- the game: SIGNAL / NOISE ----------------------------------------
  // Shoot the noise, collect the signal. Fires automatically; only left and right matter.
  let game = null;
  const keys = new Set();
  let axis = 0, target = null;

  function start() {
    if (scene === 'play') return;
    game = { x: W / 2, score: 0, lives: 3, time: 0, shots: [], foes: [], bits: [], cool: 0, spawn: 1.6, safe: 0 };
    axis = 0;
    target = null;
    go('play');
    sfx('start');
    say('Game started. Left and right arrow keys to move, Escape to quit.');
  }
  function end() {
    game.record = game.score > best;
    if (game.record) {
      best = game.score;
      try { localStorage.setItem(BEST, best); } catch {}
    }
    onStick(0);
    go('over');
    sfx('over');
    say(`Game over. Score ${game.score}.`);
  }
  function quit() {
    if (scene !== 'play') return;
    onStick(0);
    go('title');
  }
  const burst = (x, y, color, n = 9) => {
    for (let i = 0; i < n; i++) game.bits.push({ x, y, vx: (Math.random() - .5) * 120, vy: (Math.random() - .5) * 120, life: .45, color });
  };

  function play(dt) {
    const s = game;
    s.time += dt;
    s.safe -= dt;
    starfield(dt, 70);

    const key = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
    let dir = key || axis;
    if (key) target = null;
    if (target !== null && !dir) dir = Math.max(-1, Math.min(1, (target - s.x) / 10));
    s.x = Math.max(20, Math.min(W - 20, s.x + dir * 170 * dt));
    onStick(dir);

    if ((s.cool -= dt) < 0) { s.cool = .24; s.shots.push({ x: s.x, y: 180 }); sfx('shot'); }
    if ((s.spawn -= dt) < 0) {
      s.spawn = Math.max(.26, .85 - s.time * .011) * (.7 + Math.random() * .6);
      const signal = Math.random() < .24;
      s.foes.push({ signal, x: 24 + Math.random() * (W - 48), y: 30, v: (34 + Math.random() * 26 + s.time * .7) * (signal ? .85 : 1), p: Math.random() * 6 });
    }

    for (const b of s.shots) { b.y -= 230 * dt; box(b.x, b.y, 1, 5, G); }
    for (const f of s.foes) {
      f.y += f.v * dt;
      f.x += Math.sin(s.time * 2 + f.p) * 14 * dt;
      if (!f.signal) f.x += Math.sign(s.x - f.x) * Math.min(12 + s.time * .5, 34) * dt; // noise closes in
      if (f.signal) {
        const r = 5 + Math.round(Math.sin(s.time * 8) * .6);
        for (let j = -r; j <= r; j++) box(f.x - (r - Math.abs(j)), f.y + j, (r - Math.abs(j)) * 2 + 1, 1, j < -1 ? '#ffe48a' : Y);
      } else {
        for (let j = -5; j < 5; j += 2) for (let i = -6; i < 6; i += 2) if (Math.random() < .62) box(f.x + i, f.y + j, 2, 2, Math.random() < .5 ? G : DIM);
        for (const b of s.shots) if (!b.gone && Math.abs(b.x - f.x) < 9 && Math.abs(b.y - f.y) < 8) {
          b.gone = f.gone = true;
          s.score += 10;
          burst(f.x, f.y, G);
          sfx('hit');
          break;
        }
      }
      if (f.gone) continue;
      if (Math.abs(f.x - s.x) < 11 && Math.abs(f.y - 184) < 9) {
        f.gone = true;
        if (f.signal) { s.score += 50; burst(f.x, f.y, Y, 14); sfx('signal'); }
        else if (s.safe < 0) { s.lives--; s.safe = 1.4; glitch = calm.matches ? 0 : 1; burst(s.x, 182, R, 18); sfx('hurt'); }
      }
      if (f.y > H + 8) f.gone = true;
    }
    for (const b of s.bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; box(b.x, b.y, 2, 2, b.color); }
    s.shots = s.shots.filter(b => !b.gone && b.y > 26);
    s.foes = s.foes.filter(f => !f.gone);
    s.bits = s.bits.filter(b => b.life > 0);

    if (s.safe < 0 || s.time * 12 % 2 < 1) sprite(SHIP, s.x - 4, 180, G);
    text(pad(s.score), 22, 14, G, 8, 'left');
    text(`×${s.lives}`, W - 22, 14, R, 8, 'right');
    if (s.time < 4) {
      text('SHOOT THE NOISE', W / 2, 84, DIM);
      text('CATCH THE SIGNAL', W / 2, 100, Y);
    }
    if (s.lives <= 0) end();
  }

  // --- input -----------------------------------------------------------
  const KEY = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right' };
  addEventListener('keydown', e => {
    if (scene !== 'play' || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') return quit();
    if (KEY[e.key]) { keys.add(KEY[e.key]); e.preventDefault(); }
  });
  addEventListener('keyup', e => keys.delete(KEY[e.key]));
  addEventListener('blur', () => keys.clear());
  if (scene !== '404') {
    canvas.addEventListener('click', () => start());
    canvas.addEventListener('pointermove', e => {
      const r = canvas.getBoundingClientRect();
      target = (e.clientX - r.left) / r.width * W;
    });
  }

  // --- render ----------------------------------------------------------
  let on = calm.matches ? 1 : 0;
  function frame(t, dt) {
    since += dt;
    on = Math.min(1, on + dt * 1.3);
    glitch = Math.max(0, glitch - dt * 3.2);
    c.fillStyle = '#04120a';
    c.fillRect(0, 0, W, H);
    scenes[scene](t, dt);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D);
    q.set('uRes', canvas.width, canvas.height);
    q.set('uTime', calm.matches ? 2 : t % 600);
    q.set('uOn', on);
    q.set('uGlitch', glitch);
    q.draw();
  }
  new ResizeObserver(() => {
    const dpr = Math.min(devicePixelRatio || 1, 2.5);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    frame(performance.now() / 1000, 0);
  }).observe(canvas);
  canvas.addEventListener('webglcontextlost', () => {
    canvas.remove();
    document.documentElement.classList.remove('has-crt');
  });
  document.fonts.load('8px "Press Start 2P"').then(() => loop(canvas, 60, frame));
  new IntersectionObserver(([e]) => { if (!e.isIntersecting) quit(); }, { threshold: .15 }).observe(canvas);

  return { start, setAxis: v => { axis = v; target = null; }, playing: () => scene === 'play' };
}
