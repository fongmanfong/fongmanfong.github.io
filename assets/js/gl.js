// Tiny WebGL2 helper: one full-screen triangle, one fragment shader.
export const calm = matchMedia('(prefers-reduced-motion: reduce)');

export function quad(canvas, frag) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, 'void main(){gl_Position=vec4(ivec2(gl_VertexID<<1&2,gl_VertexID&2)*2-1,0,1);}'],
    [gl.FRAGMENT_SHADER, 'precision highp float;out vec4 o;' + frag],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, '#version 300 es\n' + src);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (!gl.isContextLost()) console.warn(gl.getAttachedShaders(program).map(s => gl.getShaderInfoLog(s)).join('\n'));
    return null;
  }
  gl.useProgram(program);
  const cache = {};
  const at = name => cache[name] ??= gl.getUniformLocation(program, name);
  return {
    gl,
    set: (name, ...v) => gl[`uniform${v.length}f`](at(name), ...v),
    draw() {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

// Calls fn(seconds, dt) at a capped rate, only while `el` is on screen and the tab is visible.
export function loop(el, fps, fn) {
  let visible = false, id = 0, last = 0;
  const tick = ms => {
    id = requestAnimationFrame(tick);
    if (ms - last < 1000 / fps - 2) return;
    const dt = Math.min((ms - last) / 1000, 0.1);
    last = ms;
    fn(ms / 1000, dt);
  };
  const sync = () => {
    cancelAnimationFrame(id);
    if (visible && !document.hidden) id = requestAnimationFrame(tick);
  };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); }).observe(el);
  document.addEventListener('visibilitychange', sync);
}
