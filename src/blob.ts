// Waiting screen: flowing pigment under a polished spherical surface.
const LINES = ['Reading your request','Choosing colours','Shaping the light','Adding grain'];
const FS = `precision highp float;
uniform vec2 res;
uniform float t,grow,density,angle;
uniform vec3 a,b,c;

mat2 turn(float angle){
  float s=sin(angle), k=cos(angle);
  return mat2(k,s,-s,k);
}
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z)-.5;
}
// Interpolate a stable grain field as the pigment drifts past the glass.
float grain(vec2 p){
  vec2 cell=floor(p), k=fract(p);
  k=k*k*(3.-2.*k);
  return mix(mix(hash(cell),hash(cell+vec2(1.,0.)),k.x),
             mix(hash(cell+vec2(0.,1.)),hash(cell+1.),k.x),k.y);
}
// Two different depths of the rotating marble, sampled in object space.
float flow(vec3 v){
  v.xz=turn(angle)*v.xz;
  v.xy=turn(.45+.31*sin(.61*t))*v.xy;
  v+=.30*sin(3.1*v.zxy+vec3(.68,-.43,.32)*t);
  v+=.115*sin(5.2*v.yzx+vec3(-.42,.65,-.56)*t);
  return v.y+.24*sin(3.6*v.x+1.7*v.z-.6*t);
}
float softbox(vec3 n, vec3 axis, vec2 size){
  vec3 side=normalize(vec3(axis.y,-axis.x,0.));
  vec2 uv=vec2(dot(n,side),dot(n,cross(axis,side)))/size;
  return exp(-dot(uv,uv))*smoothstep(.5,.95,dot(n,axis));
}
void main(){
  vec2 uv=(2.*gl_FragCoord.xy-res)/min(res.x,res.y);
  float lift=.035+.018*sin(1.65*t);
  float radius=.745*(1.+grow+.009*sin(1.35*t));
  vec2 p=(uv-vec2(0.,lift))/radius;
  float r=length(p), px=2./(res.y*radius);
  vec3 tint=mix(a,c,.5);
  float fade=1.-smoothstep(.84,1.,length(uv));
  vec2 floorUV=(uv+vec2(0.,.846))/vec2(.39+lift,.055);
  float pool=exp(-dot(floorUV,floorUV));
  vec3 bg=vec3(22./255.)+fade*(.145*tint*exp(-9.*abs(1.-r))+.104*tint*pool);
  vec3 col=bg;
  if(r<1.+px){
    // Orthographic ray/sphere intersection. The normal also gives the front hit.
    float z=sqrt(max(0.,1.-dot(p,p)));
    vec3 n=vec3(p,z);
    float f=flow(n);
    float inner=flow(vec3(.78*p,-.60*z));
    vec3 base=mix(a,c,smoothstep(-.82,.72,inner));
    vec3 silk=mix(a,c,smoothstep(-.72,.64,f));
    float wave=f+.18*inner+.08;
    float band=exp(-6.5*wave*wave);
    float fold=exp(-12.*(inner-.09)*(inner-.09));
    vec3 pigment=mix(base,silk,.60+.23*smoothstep(-.8,.45,f));
    pigment=mix(pigment,b,.68*band+.22*fold);
    vec2 drift=vec2(4.*f,3.*inner)+vec2(5.*sin(angle),4.*cos(angle));
    vec2 texel=(gl_FragCoord.xy-.5*res)/density;
    float flecks=grain(texel*.89+drift)+.26*hash(gl_FragCoord.xy);

    // Broad key light, a shadowed terminator and two reflected studio lights.
    float key=max(0.,dot(n,normalize(vec3(-.56,.76,.48))));
    float rim=pow(1.-z,3.);
    vec3 body=pigment*(.16+.38*key+.49*z+.11*band+.08*fold);
    body+=.097*flecks*smoothstep(.0,.34,z);
    body+=.19*c*max(0.,-n.y)*smoothstep(.1,.55,z);
    float edge=1.-smoothstep(.0,.40,abs(z-.27));
    body+=mix(b,c,.35)*edge*edge*(.12+.32*max(0.,n.x*.55-n.y*.84));
    float top=softbox(n,normalize(vec3(-.41,.68,.61)),vec2(.46,.105));
    float bounce=softbox(n,normalize(vec3(.54,-.73,.42)),vec2(.44,.071));
    body+=vec3(.26*top+.19*top*top+.20*bounce);
    body+=.095*pow(key,7.)+.056*band*band;
    // Compress only the brightest highlights so pale palettes retain detail.
    vec3 excess=max(body-.82,vec3(0.));
    body=min(body,vec3(.82))+.18*(1.-exp(-excess/.18));
    body=mix(body,mix(tint,vec3(1.),.67),rim*(.58+.34*key));
    col=mix(bg,body,1.-smoothstep(1.-px,1.+px,r));
  }
  gl_FragColor=vec4(col,1.);
}`;
const canvas = document.createElement('canvas');
let draw: ((t: number, grow: number, cols: number[][]) => void) | null | undefined;
function setup() {
  const gl = canvas.getContext('webgl');
  if (!gl) return null;
  const p = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER,'attribute vec2 v;void main(){gl_Position=vec4(v,0,1);}'],[gl.FRAGMENT_SHADER,FS]] as const) {
    const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
  }
  gl.linkProgram(p); gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  const [res,time,scale,density,angle,...palette] = ['res','t','grow','density','angle','a','b','c'].map(n => gl.getUniformLocation(p,n));
  return (t: number, grow: number, cols: number[][]) => {
    const d = Math.min(2, devicePixelRatio), w = Math.round(canvas.clientWidth*d), h = Math.round(canvas.clientHeight*d);
    if (canvas.width!==w || canvas.height!==h) { canvas.width = w; canvas.height = h; gl.viewport(0,0,w,h); }
    gl.uniform2f(res,w,h); gl.uniform1f(time,t); gl.uniform1f(scale,grow);
    gl.uniform1f(density,d); gl.uniform1f(angle,rotation(t));
    palette.forEach((u,i) => gl.uniform3fv(u,cols[i]));
    gl.drawArrays(gl.TRIANGLES,0,3);
  };
}
const rgb = (cols: string[]) => [1,2,3].map(i => [0,2,4].map(k => parseInt(cols[i].slice(k,k+2),16)/255));

const rotation = (t: number) => .49*t;
// Rotate the three gradient stops together in OKLab, preserving their lightness.
function spinningStop(color: number[]) {
  const [r,g,b] = color.map(v => v<=.04045 ? v/12.92 : ((v+.055)/1.055)**2.4);
  const l = Math.cbrt(.41222147*r+.53633254*g+.05144599*b);
  const m = Math.cbrt(.21190350*r+.68069955*g+.10739695*b);
  const s = Math.cbrt(.08830246*r+.28171884*g+.62997870*b);
  const light = .21045426*l+.79361779*m-.00407205*s;
  const x = 1.97799850*l-2.42859221*m+.45059371*s;
  const y = .02590404*l+.78277177*m-.80867577*s;
  return (angle: number) => {
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const a = x*cos-y*sin, b = y*cos+x*sin;
    const L = (light+.39633778*a+.21580376*b)**3;
    const M = (light-.10556135*a-.06385417*b)**3;
    const S = (light-.08948418*a-1.29148555*b)**3;
    return [4.07674166*L-3.30771159*M+.23096993*S,
           -1.268438*L+2.6097574*M-.3413194*S,
           -.00419609*L-.70341861*M+1.70761470*S]
      .map(v => Math.max(0,Math.min(1,v<=.0031308 ? 12.92*v : 1.055*v**(1/2.4)-.055)));
  };
}

export function startBlob(cols: string[]) {
  document.querySelector('#wait')?.remove();
  const el = document.createElement('div'), say = document.createElement('p');
  el.id = 'wait'; say.setAttribute('role','status'); say.textContent = LINES[0];
  // Allow room around the sphere for its halo and reflected light on short stages.
  el.style.containerType = 'size';
  canvas.style.width = 'min(74%,70vmin,460px,80cqh)';
  el.append(canvas, say); document.querySelector('#stage')!.append(el);
  if (draw===undefined) draw = setup();
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches, began = performance.now();
  const stops = rgb(cols).map(spinningStop);
  let target = rgb(cols), grow = 0, raf = 0, line = 0, done = 0;
  const tick = (ms: number) => {
    const t = still ? 0 : Math.max(0,ms-began)/1000;
    const u = done ? Math.max(0,Math.min(1,(ms-done)/700)) : 0;
    const k = u*u*(3-2*u);
    const now = stops.map((stop,i) => stop(rotation(t)).map((v,j) => v+(target[i][j]-v)*k));
    if (done && !still) grow = .05*Math.sin(Math.min(1,(ms-done)/900)*Math.PI/2);
    draw?.(t, grow, now);
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  const timer = setInterval(() => {
    say.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY(-6px)'},{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}], {duration:600,easing:'cubic-bezier(.65,0,.35,1)'});
    setTimeout(() => { say.textContent = LINES[++line % LINES.length]; }, 300);
  }, 2000);
  const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
  return {
    async finish(final?: string[]) {
      clearInterval(timer);
      if (final) {
        await wait(Math.max(0, 1200-(performance.now()-began)));
        target = rgb(final); done = performance.now(); await wait(700);
      }
    },
    async close() { el.style.opacity = '0'; await wait(500); cancelAnimationFrame(raf); el.remove(); },
  };
}
