// Everything expensive to draw happens here, so the page stays free to respond to input.
import { engine } from './crt-engine.js';
import { bake } from './sky-bake.js';

let crt = null;
onmessage = async ({ data: [type, ...args] }) => {
  if (type === 'sky') {
    const layers = bake(...args);
    if (layers) postMessage(['sky', layers], layers);
  } else if (type === 'crt') {
    const [canvas, options, font] = args;
    crt = engine(canvas, { ...options, emit: (...m) => postMessage(m) });
    if (!crt) return postMessage(['failed']);
    const face = await new FontFace('Press Start 2P', `url(${font})`).load().catch(() => null);
    if (face) fonts.add(face);
    crt.ready();
    postMessage(['ready']);
  } else crt?.[type](...args);
};
