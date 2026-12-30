// Galaxy: rendered at one third resolution, then dithered to a small palette like a 16-bit console.
import { quad, loop, calm } from './gl.js';

const FRAG = `
uniform vec2 uRes; uniform float uTime, uScroll;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*noise(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
float bayer(ivec2 p){ int x=p.x&3,y=p.y&3,q=x^y; return float((q&1)<<3|(y&1)<<2|(q&2)|(y&2)>>1)/16.; }
vec3 stars(vec2 p,float cell,float density,float seed){
  vec2 c=floor(p/cell), f=floor(mod(p,cell)); float h=hash(c+seed);
  if(h>density) return vec3(0);
  vec2 s=floor(vec2(hash(c+seed+7.),hash(c+seed+13.))*(cell-4.))+2.; vec2 d=abs(f-s);
  float tw=.6+.4*sin(uTime*(.6+h*30.)+h*400.);
  float big=step(h,density*.12);
  float v=step(d.x+d.y,.5)+big*step(d.x+d.y,1.5)*step(min(d.x,d.y),.5)*.45*tw;
  return v*tw*mix(vec3(.72,.82,1.),vec3(1.,.86,.7),hash(c+seed+3.));
}
void main(){
  vec2 px=floor(gl_FragCoord.xy);
  vec2 uv=(px-vec2(0,uScroll*.12))/720.*3.2;
  float w=fbm(uv*1.3+uTime*.006);
  float n=fbm(uv*1.1+w*1.5+vec2(uTime*.008,0));
  float m=fbm(uv*.7-w+9.);
  float cloud=smoothstep(.42,.86,n);
  vec3 col=vec3(.018,.022,.056);
  col+=cloud*mix(vec3(.36,.12,.56),vec3(.08,.26,.58),smoothstep(.35,.62,m))*.62;
  col+=pow(cloud,3.)*vec3(.6,.25,.42)*.35;
  float levels=22.;
  col=floor(col*levels+bayer(ivec2(px)))/levels;
  col=max(col,vec3(.018,.022,.056));
  float gap=1.-cloud*.6;
  col+=stars(px-vec2(0,floor(uScroll*.05)),23.,.3,1.)*.42*gap;
  col+=stars(px-vec2(0,floor(uScroll*.11)),41.,.34,5.)*.75*gap;
  col+=stars(px-vec2(0,floor(uScroll*.2)),97.,.42,11.);
  o=vec4(col,1);
}`;

export function sky(canvas) {
  const q = quad(canvas, FRAG);
  if (!q) return canvas.remove();
  const size = () => {
    canvas.width = Math.ceil(innerWidth / 3);
    canvas.height = Math.ceil(innerHeight / 3);
  };
  const draw = t => {
    q.set('uRes', canvas.width, canvas.height);
    q.set('uTime', t);
    q.set('uScroll', calm.matches ? 0 : -scrollY / 3);
    q.draw();
  };
  size();
  draw(0);
  addEventListener('resize', () => { size(); draw(0); });
  canvas.addEventListener('webglcontextlost', () => canvas.remove());
  loop(canvas, 24, t => { if (!calm.matches) draw(t); });
}
