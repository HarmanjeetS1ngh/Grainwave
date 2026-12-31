export const HARMONIES = ['analogous','complementary','split','triadic','mono'] as const;
export type Harmony = typeof HARMONIES[number];
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
type V = [number, number, number];
const linear = ([L,a,b]: V): V => {
  const l=(L+.3963377774*a+.2158037573*b)**3, m=(L-.1055613458*a-.0638541728*b)**3, s=(L-.0894841775*a-1.291485548*b)**3;
  return [4.0767416621*l-3.3077115913*m+.2309699292*s, -1.2684380046*l+2.6097574011*m-.3413193965*s, -.0041960863*l-.7034186147*m+1.707614701*s];
};
const inside = (c: V) => linear(c).every(v => v >= -1e-4 && v <= 1.0001);
/** OKLCH -> OKLab, lowering chroma until it fits sRGB */
export function lab(L: number, C: number, H: number): V {
  const at = (c: number): V => [L, c*Math.cos(H*Math.PI/180), c*Math.sin(H*Math.PI/180)];
  if (inside(at(C))) return at(C);
  let lo = 0, hi = C;
  for (let i=0;i<20;i++) { const mid=(lo+hi)/2; if (inside(at(mid))) lo=mid; else hi=mid; }
  return at(lo);
}
export const hex = (c: V) => '#' + linear(c).map(v => {
  v = Math.min(1, Math.max(0, v));
  return Math.round(255*(v<=.0031308 ? 12.92*v : 1.055*v**(1/2.4)-.055)).toString(16).padStart(2,'0');
}).join('');

/** Wheel markers for a mix: angle from the base hue, distance from centre, colour */
export function wheel(seed: number, harmony: Harmony) {
  const h = rng(seed)()*360;
  if (harmony==='mono') return [.4,.62,.82].map((L,i) => ({ a:0, d:i*4.25, c:hex(lab(L,.16,h)) }));
  const off = { analogous:[-42,0,38], complementary:[0,180], split:[0,150,210], triadic:[0,120,240] }[harmony];
  return off.map(a => ({ a, d:8.5, c:hex(lab(.66,.18,h+a)) }));
}

/** Ramp order: ground, dominant, pale bridge, secondary/accent. The pale bridge keeps opposite hues from mixing to grey. */
export function palette(seed: number, harmony: Harmony): V[] {
  const r = rng(seed), h = r()*360, j = () => (r()-.5)*14;
  const off = { analogous:[38,-42], complementary:[180,180], split:[150,210], triadic:[120,240], mono:[0,0] }[harmony];
  const [o1,o2] = r()<.5 ? off : [off[1],off[0]];
  const second = h+o1+j();
  if (r() < .1) // light ground
    return [lab(.93,.015,h), lab(.74,.15,second), lab(.89,.07,h+o2*.15), lab(.42,.19,h)];
  return [lab(.13+r()*.07,.02+r()*.04,h), lab(.47+r()*.1,.2,h+j()), lab(.91,.05,harmony==='mono'?h:second), lab(.69+r()*.08,.19,second)];
}

/** Hex (no #) -> OKLab */
const fromHex = (h: string): V => {
  const [r,g,b] = [0,2,4].map(i => { const v=parseInt(h.slice(i,i+2),16)/255; return v<=.04045 ? v/12.92 : ((v+.055)/1.055)**2.4; });
  const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b), m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b), s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
  return [.2104542553*l+.793617785*m-.0040720468*s, 1.9779984951*l-2.428592205*m+.4505937099*s, .0259040371*l+.7827717662*m-.808675766*s];
};
/** A custom palette (4 hex codes joined by '-') wins over the seeded one */
export const colours = (P: { pal:number; harmony:Harmony; cols?:string }) =>
  /^([0-9a-f]{6}-){3}[0-9a-f]{6}$/i.test(P.cols || '') ? P.cols!.split('-').map(fromHex) : palette(P.pal,P.harmony);
