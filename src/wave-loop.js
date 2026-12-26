/* <wave-loop>: a flat, cel-style wave that surges, holds and drains on an exact loop.
   No dependencies. Fills whatever box you give it; anything inside sits on top.

   Attributes
     look    "cycle" (default: inked, sketch, flat, one per wave) | "inked" | "flat" | "sketch"
     period  seconds per wave, default 4. The full loop is three waves.
     fps     drawing rate, default 12 for a hand-drawn feel. 0 = every screen frame.
     paused  present = frozen
   CSS custom properties
     --wave-sky --wave-foam --wave-water --wave-ink --wave-film                      */
{
const VERT = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;

const FRAG = `#version 300 es
precision highp float;
uniform vec2 R;        // canvas size in px
uniform float P;       // 0..1 through this wave
uniform float seed;    // which of the three waves
uniform int look;      // 0 inked, 1 flat, 2 sketch
uniform float dpr;
uniform vec3 sky, foam, water, ink, film;
out vec4 o;

vec2 hash(vec2 p){
  uvec2 q = uvec2(ivec2(p)) * uvec2(1597334673u, 3812015801u);
  uint n = (q.x ^ q.y) * 1597334673u;
  uint m = (n ^ (n >> 15)) * 2246822519u;
  return vec2(n >> 8, m >> 8) / float(0xffffffu) * 2. - 1.;
}
float noise(vec2 p){
  vec2 i = floor(p), f = p - i, u = f*f*f*(f*(f*6. - 15.) + 10.);
  return mix(mix(dot(hash(i), f), dot(hash(i + vec2(1,0)), f - vec2(1,0)), u.x),
             mix(dot(hash(i + vec2(0,1)), f - vec2(0,1)), dot(hash(i + vec2(1)), f - vec2(1)), u.x), u.y);
}
float smin(float a, float b, float k){ float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h*h*k*.25; }

float S;               // one drawing unit in px: keeps shapes the same visual size in any aspect ratio

// Height of the water at x. The middle arrives first; the left drains first.
float level(float x){
  float u = x * S / R.x, H = R.y / S;
  float r = clamp((P - .07 * abs(u - .42)) / .4, 0., 1.);
  float d = clamp((P - .52 - .09 * u) / .36, 0., 1.);
  float rise = 1. - pow(1. - r, 3.);
  return mix(-.3, H * .86, rise) + .04 * smoothstep(.2, .6, P) - pow(d, 2.) * (H * .86 + .4);
}
float crest(float x){
  float n = noise(vec2(x * 1.3 - P * .5, seed * 7.3)) * .22;
  n += noise(vec2(x * 4.2 - P * 1.1, seed * 3.1 + P * 1.2)) * .075;
  n += abs(noise(vec2(x * 9. + P, seed + P * 2.))) * .045;
  return level(x) + n;
}
// > 0 inside a patch of open water, < 0 in the foam
float patches(vec2 p, float top){
  float depth = top - p.y;
  vec2 q = vec2(p.x - P * .12, p.y - level(p.x) * .88) + seed * vec2(5.7, 3.3) + 20.;
  q = mat2(.88, .47, -.47, .88) * q * vec2(1.18, 1.4);      // off-axis, so nothing lines up with the frame
  vec2 w = vec2(noise(q * 1.9 + vec2(P * .5, 3.)), noise(q * 1.9 + vec2(9., -P * .6)));
  w += .3 * vec2(noise(q * 4.3 + 31.), noise(q * 4.3 + vec2(-7., P)));
  q += w * .72;
  float veil = mix(.24, .045, smoothstep(.05, .75, depth)) + .1 * smoothstep(.55, .85, P);
  float g = abs(noise(q * 1.75)) - veil;
  g = smin(g, .27 - noise(q * 3.4 + 50.), .12);
  return smin(g, (depth - .075 - .28 * noise(q * 1.4 + 80.)) * .8, .1);
}
float fill(float f){ return clamp(f / max(fwidth(f), 1e-5) + .5, 0., 1.); }
float line(float f, float px){ return clamp(px * dpr * .5 + .5 - abs(f) / max(fwidth(f), 1e-5), 0., 1.); }

void main(){
  S = sqrt(R.x * R.y) * .8;
  vec2 p = gl_FragCoord.xy / S;
  float top = crest(p.x);
  float body = top - p.y;

  // spray thrown off the crest as it arrives
  float drops = 1e3;
  for (int i = 0; i < 14; i++){
    vec2 h = hash(vec2(i, seed * 11. + 4.)) * .5 + .5, k = hash(vec2(i + 40, seed * 5. + 2.)) * .5 + .5;
    float t0 = .05 + h.y * .13, a = (P - t0) / (.2 + .12 * k.x);
    if (a <= 0. || a >= 1.) continue;
    float x = h.x * R.x / S;
    vec2 c = vec2(x + (k.y - .4) * .3 * a, level(x) * .97 + (.16 + .3 * k.x) * 4. * a * (1. - a) - .04);
    drops = min(drops, length((p - c) * vec2(1.12, .92)) - (.008 + .017 * k.y) * (1. - a * .55));
  }
  float mass = max(body, -drops);

  float g = patches(p, top);
  float g2 = patches(p + vec2(-.005, .017), crest(p.x - .005));   // same drawing, nudged: casts the ink line
  float wane = clamp(.5 + 1.9 * noise(p * 2.6 + seed * 9. + 5.), 0., 1.);
  float cut = max(g2, g - .07 * wane);                          // ink tapers out along each edge
  float residue = patches(p + vec2(.05, -.1), top + .06);         // thin film left behind as it drains

  float inWave = fill(mass), inWater = fill(g) * fill(body);
  vec3 c = sky;
  if (look == 2){
    float away = smoothstep(.6, .8, P);
    c = mix(c, mix(water, sky, .35), line(residue, 1.2) * inWave * away * .5);
    c = mix(c, mix(ink, sky, .35), line(g, 1.3) * fill(body));
    float accent = line(g, 2.6) * (1. - smoothstep(-.03, .0, g2)) ;
    c = mix(c, mix(vec3(.85,.3,.36), sky, .15), accent * fill(body));
    c = mix(c, mix(ink, sky, .15), line(mass, 1.8));
  } else {
    c = mix(c, foam, inWave);
    c = mix(c, film, fill(residue + .02) * inWave * smoothstep(.52, .68, P));
    c = mix(c, water, inWater);
    if (look == 0) c = mix(c, ink, inWater * (1. - fill(cut)));
  }
  o = vec4(c, 1.);
}`;

const LOOKS = { inked: [0, 0, 0], flat: [1, 1, 1], sketch: [2, 2, 2], cycle: [0, 2, 1] };
const COLOURS = { sky: '#f8f3e2', foam: '#dcebec', water: '#48aea2', ink: '#37407a', film: '#c3e2da' };
const WAVES = 3, HEADSTART = .22;           // begin with the first wave already on its way up
const STILL = .42;                          // the frame shown under prefers-reduced-motion

const swatch = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
const parsed = new Map();
function rgb(css){
  if (!parsed.has(css)){
    swatch.fillStyle = '#000'; swatch.fillStyle = css; swatch.fillRect(0, 0, 1, 1);
    parsed.set(css, [...swatch.getImageData(0, 0, 1, 1).data].slice(0, 3).map(v => v / 255));
  }
  return parsed.get(css);
}

class WaveLoop extends HTMLElement {
  static observedAttributes = ['look', 'period', 'fps', 'paused'];
  constructor(){
    super();
    this.attachShadow({ mode: 'open' }).innerHTML = `<style>
      :host{display:block;position:relative;overflow:hidden;background:var(--wave-sky,${COLOURS.sky})}
      canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
      slot{display:block;position:relative;height:100%}
    </style><canvas aria-hidden="true"></canvas><slot></slot>`;
    this.canvas = this.shadowRoot.querySelector('canvas');
    this.calm = matchMedia('(prefers-reduced-motion: reduce)');
    this.phase = HEADSTART; this.last = 0; this.drawn = -1; this.visible = true;
    this.tick = this.tick.bind(this);
    this.wake = () => { this.drawn = -1; this.start(); };
    this.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.gl = null; });
    this.canvas.addEventListener('webglcontextrestored', () => { this.setup(); this.wake(); });
  }
  connectedCallback(){
    if (!this.gl) this.setup();
    this.sizes = new ResizeObserver(([e]) => {
      const d = Math.min(devicePixelRatio || 1, 2);
      this.dpr = d;
      this.canvas.width = Math.max(1, Math.round(e.contentRect.width * d));
      this.canvas.height = Math.max(1, Math.round(e.contentRect.height * d));
      this.draw();                          // same frame, so resizing never flashes
    });
    this.sizes.observe(this);
    this.sight = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; if (this.visible) this.wake(); });
    this.sight.observe(this);
    this.calm.addEventListener('change', this.wake);
    this.start();
  }
  disconnectedCallback(){
    this.sizes.disconnect(); this.sight.disconnect();
    this.calm.removeEventListener('change', this.wake);
    cancelAnimationFrame(this.raf); this.raf = 0;
  }
  attributeChangedCallback(){ if (this.isConnected) this.wake(); }

  setup(){
    const gl = this.canvas.getContext('webgl2', { alpha: false, antialias: false });
    if (!gl) return;                        // no WebGL2: the plain sky colour stays
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]){
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s));
    }
    gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    this.u = {};
    for (const n of ['R', 'P', 'seed', 'look', 'dpr', ...Object.keys(COLOURS)]) this.u[n] = gl.getUniformLocation(prog, n);
    this.gl = gl;
  }
  start(){ if (!this.raf){ this.last = 0; this.raf = requestAnimationFrame(this.tick); } }
  tick(now){
    this.raf = 0;
    const still = this.calm.matches || this.hasAttribute('paused');
    const period = Math.max(.5, +this.getAttribute('period') || 4);
    if (!still && this.last) this.phase = (this.phase + Math.min(now - this.last, 250) / 1000 / period) % WAVES;
    this.last = now;
    const fps = this.hasAttribute('fps') ? +this.getAttribute('fps') : 12;
    // a whole number of drawings per wave, so the last one meets the first exactly
    const per = fps > 0 ? Math.max(1, Math.round(fps * period)) : 0;
    const frame = per ? Math.floor(this.phase * per) : this.phase;
    if (frame !== this.drawn){ this.drawn = frame; this.shown = per ? frame / per : frame; this.draw(); }
    if (!still && this.visible) this.raf = requestAnimationFrame(this.tick);
  }
  draw(){
    const { gl, u } = this;
    if (!gl) return;
    const at = this.calm.matches ? STILL : this.shown ?? this.phase;
    const wave = Math.floor(at) % WAVES, css = getComputedStyle(this);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.uniform2f(u.R, this.canvas.width, this.canvas.height);
    gl.uniform1f(u.P, at % 1);
    gl.uniform1f(u.seed, wave);
    gl.uniform1i(u.look, (LOOKS[this.getAttribute('look')] || LOOKS.cycle)[wave]);
    gl.uniform1f(u.dpr, this.dpr || 1);
    for (const k in COLOURS) gl.uniform3fv(u[k], rgb(css.getPropertyValue('--wave-' + k).trim() || COLOURS[k]));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
if (!customElements.get('wave-loop')) customElements.define('wave-loop', WaveLoop);
}
