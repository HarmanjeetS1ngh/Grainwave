// Aurora "thinking pill" shader, ported from the Framer reference.
const VERT = `attribute vec2 aPos; void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;
const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uPx;    // one CSS pixel in device pixels
uniform float uPh;    // loop phase, 0..2π
uniform float uR;     // corner radius in device px
uniform float uOn;    // aurora strength, 0..1
uniform vec3 uCol[10];

const float TAU = 6.2831853;

vec3 palette(float x) {
  x = clamp(x, 0.0, 1.0) * 9.0;
  vec3 c = uCol[0];
  for (int i = 1; i < 10; i++) {
    float f = clamp(x - float(i - 1), 0.0, 1.0);
    c = mix(c, uCol[i], f * f * (3.0 - 2.0 * f));
  }
  return c;
}

// Crest of the colour band, 0 = top of the pill, 1 = bottom. The still is a
// sine-series fit to the reference; ripples travel over it in both directions.
float crest(float u, float ph) {
  float e = 0.4873
    + 0.1265 * sin(TAU * 0.6 * u - 2.6533)
    + 0.2222 * sin(TAU * 1.1 * u - 0.4660)
    + 0.1004 * sin(TAU * 1.7 * u + 0.2938)
    + 0.0232 * sin(TAU * 2.4 * u - 2.7535)
    // The fit tracks the fringe; the colour itself starts a touch lower here.
    + 0.040 * exp(-pow((u - 0.14) / 0.075, 2.0))
    + 0.015 * exp(-pow((u - 0.8) / 0.1, 2.0));
  float r = 0.060 * (sin(TAU * 1.15 * u - 3.0 * ph + 0.7) - sin(TAU * 1.15 * u + 0.7))
          + 0.040 * (sin(TAU * 1.9 * u + 4.0 * ph + 1.9) - sin(TAU * 1.9 * u + 1.9))
          + 0.018 * (sin(TAU * 3.1 * u - 6.0 * ph + 2.5) - sin(TAU * 3.1 * u + 2.5))
          + 0.020 * (sin(ph + 0.4) - sin(0.4));
  return e + r;
}

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void main() {
  vec2 fc = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  float H = uRes.y;
  float u = fc.x / uRes.x;
  float y = fc.y / H;
  float ph = uPh;

  // Stadium distance in device px, negative inside.
  float R = uR;
  vec2 q = abs(fc - 0.5 * uRes) - (0.5 * uRes - R);
  float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - R;
  float din = max(-sd, 0.0) / H;

  // Colours slosh gently along the band. In the middle the crest runs blue
  // and the deeper water leans back toward teal and green.
  float e = crest(u, ph);
  float d = y - e;
  float mid = exp(-pow((u - 0.5) / 0.15, 2.0));
  float hx = u + mid * (0.04 - 0.17 * smoothstep(0.0, 0.22, d))
    + 0.070 * (sin(TAU * 0.8 * u - ph + 1.0) - sin(TAU * 0.8 * u + 1.0))
    + 0.035 * (sin(TAU * 1.7 * u + 2.0 * ph + 0.3) - sin(TAU * 1.7 * u + 0.3))
    + 0.030 * (sin(TAU * 1.15 * u - 3.0 * ph + 0.7) - sin(TAU * 1.15 * u + 0.7));
  vec3 c = palette(hx);
  // Light travelling along the band: brighter swells ride the wave sideways.
  // Zero at t = 0, so the still keeps the sampled colours.
  c *= 1.0 + 0.15 * (sin(TAU * 1.4 * u - 3.0 * ph) - sin(TAU * 1.4 * u))
           + 0.07 * (sin(TAU * 2.3 * u + 4.0 * ph + 1.2) - sin(TAU * 2.3 * u + 1.2));

  vec3 ink = vec3(0.055, 0.020, 0.133);
  vec3 col = ink;

  // Above the crest: a thin deep fringe (orange burns to crimson, magenta to
  // plum) and a faint bloom. The blue middle is hazier than the two ends.
  float haze = exp(-pow((u - 0.52) / 0.09, 2.0));
  float up = max(-d, 0.0) / (1.0 + 1.6 * haze);
  col += uOn * pow(c, vec3(2.6)) * 1.0 * exp(-up / 0.03);
  col += uOn * c * (0.06 + 0.05 * haze) * exp(-up / 0.07);

  // Below the crest: the saturated band, melting into milky frosted glass.
  float body = smoothstep(0.004 - 0.034 * haze, 0.045 + 0.04 * haze, d);
  // Frost comes from two sides: depth below the crest, and the milky floor
  // of the glass, which starts at about two thirds of the height.
  float frost = 1.0 - (1.0 - smoothstep(0.03, 0.4, d)) * (1.0 - 0.85 * smoothstep(0.6, 0.76, y));
  float lum = mix(0.53, 0.60, smoothstep(0.65, 0.9, y)) + 0.03 * sin(ph * 2.0 + 0.5) * smoothstep(0.4, 0.9, y);
  vec3 chroma = c / max(dot(c, vec3(0.3333)), 0.06);
  // Cool colours stain the frost more than warm ones, as in the reference.
  float stain = mix(0.24, 0.06, smoothstep(0.72, 0.97, y)) * (1.0 + 0.9 * smoothstep(0.6, 0.95, u));
  vec3 milk = lum * mix(vec3(1.0), chroma, stain);
  vec3 band = mix(c, milk, frost);
  // A second, fainter ribbon of light drifts inside the band on its own
  // current, so the colour reads as layered liquid rather than a flat fill.
  float rib = d - 0.11 - 0.035 * sin(TAU * 1.6 * u + 3.0 * ph + 0.8) - 0.02 * sin(TAU * 2.7 * u - 5.0 * ph);
  band += c * 0.11 * exp(-rib * rib / 0.0025) * (0.6 + 0.4 * sin(TAU * 0.9 * u - 2.0 * ph + 2.0));
  col = mix(col, band, body * uOn);

  // Resting state: dark glass with a faint frosted floor.
  vec3 rest = mix(ink, vec3(0.20, 0.19, 0.24), smoothstep(0.35, 1.0, y) * 0.5);
  col = mix(rest, col, uOn);

  // Glass thickness: light gathers along the inside of the rim, brightest
  // at the bottom where the frost scatters it.
  float low = smoothstep(0.4, 0.95, y);
  vec3 rimTint = mix(vec3(0.44, 0.43, 0.53), vec3(0.98), low);
  // A soft inner light only: a hard outline breaks up at the button's corners.
  float inner = exp(-din / mix(0.025, 0.055, low)) * mix(0.10, 0.45, low);
  col = mix(col, rimTint, clamp(inner, 0.0, 1.0));

  col += (hash(fc) - 0.5) * (2.5 / 255.0);
  col = clamp(col, 0.0, 1.0);
  gl_FragColor = vec4(col, 1.0); // the button clips the corners, so they are smoothed only once
}
`;
const COLS = ['b4501a','b07a0c','86a032','52b06a','19a7b5','075a8c','4a5cb0','9a35ad','8a06a2','560a9e'];

/** Draws the animation behind a button's label. Returns a function that removes it. */
export function startPill(btn: HTMLElement) {
  const c = document.createElement('canvas'), gl = c.getContext('webgl', { antialias:false });
  if (!gl) return () => {};
  const p = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const sh = gl.createShader(type)!; gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(p, sh);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return () => {}; // the CSS gradient stays as the fallback
  const dpr = Math.min(devicePixelRatio || 1, 2);
  c.width = btn.clientWidth*dpr; c.height = btn.clientHeight*dpr; c.setAttribute('aria-hidden','true');
  gl.useProgram(p); gl.viewport(0, 0, c.width, c.height);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(p, 'aPos'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const u = (n: string) => gl.getUniformLocation(p, n);
  gl.uniform3fv(u('uCol'), new Float32Array(COLS.flatMap(h => [0,2,4].map(i => parseInt(h.slice(i,i+2),16)/255))));
  gl.uniform2f(u('uRes'), c.width, c.height); gl.uniform1f(u('uPx'), dpr); gl.uniform1f(u('uR'), parseFloat(getComputedStyle(btn).borderRadius)*dpr);
  const ph = u('uPh'), on = u('uOn'), still = matchMedia('(prefers-reduced-motion:reduce)').matches, t0 = performance.now();
  let raf = 0;
  const frame = (now: number) => {
    const t = still ? 0 : Math.max(0, now-t0)/1000 * 1.5; // a little faster than the reference
    gl.uniform1f(ph, Math.PI*2*(t%12)/12); gl.uniform1f(on, still ? 1 : 1-Math.exp(-t*6));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!still) raf = requestAnimationFrame(frame);
  };
  btn.append(c); frame(t0);
  const fade = (to: number) => c.animate([{ opacity:getComputedStyle(c).opacity }, { opacity:to }], { duration:still ? 0 : 700, easing:'cubic-bezier(.45,0,.25,1)', fill:'forwards' });
  c.style.opacity = '0'; fade(1);
  btn.classList.add('anim'); // drops the button's own background once covered, so it can't fringe the edges
  // keeps moving while it fades out
  return () => { btn.classList.remove('anim'); fade(0).finished.then(() => { cancelAnimationFrame(raf); c.remove(); gl.getExtension('WEBGL_lose_context')?.loseContext(); }); };
}
