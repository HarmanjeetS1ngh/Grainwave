import { VS, FIELD, GRAIN } from './shader';
import { colours, rng, Harmony } from './palette';
export interface Params { comp:number; pal:number; harmony:Harmony; grain:number; size:number; warp:number; soft:number; cols?:string; pure?:number }

export function createRenderer(canvas: HTMLCanvasElement | OffscreenCanvas = document.createElement('canvas')) {
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer:true }) as WebGL2RenderingContext;
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) throw new Error('WebGL2 with float render targets is required.');
  const program = (fs: string) => {
    const p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,fs]] as const) {
      const s = gl.createShader(type)!; gl.shaderSource(s,src); gl.compileShader(s);
      if (!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)!);
      gl.attachShader(p,s);
    }
    gl.linkProgram(p); return p;
  };
  const field = program(FIELD), grain = program(GRAIN);
  const tex = gl.createTexture(), fbo = gl.createFramebuffer();
  const U = (p: WebGLProgram, n: string) => gl.getUniformLocation(p,n);
  return { canvas, max: gl.getParameter(gl.MAX_TEXTURE_SIZE) as number,
    draw(P: Params, w: number, h: number) {
      if (canvas.width!==w || canvas.height!==h) {
        canvas.width=w; canvas.height=h;
        gl.bindTexture(gl.TEXTURE_2D,tex);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,w,h,0,gl.RGBA,gl.HALF_FLOAT,null);
        for (const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);
        for (const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,k,gl.MIRRORED_REPEAT);
      }
      if (gl.drawingBufferWidth!==w || gl.drawingBufferHeight!==h) throw new Error(`Your GPU cannot render ${w}×${h}. Pick a smaller size.`);
      const r = rng(P.comp), n = 5 + Math.floor(r()*2);
      // z = position on ramp. Repeated ground/dominant values set area proportions.
      const values = [0,.04,.36,.68,1,.1];
      const flip = r()<.5 ? -1 : 1;
      const pts = Array.from({length:6},(_,i)=>[
        flip*((i/(n-1))*1.4-.7 + (r()-.5)*.7), (r()-.5)*1.5, values[i]]);
      // shuffle positions so the accent is not always on one side
      for (let i=n-1;i>0;i--) { const k=Math.floor(r()*(i+1)); [pts[i][2],pts[k][2]]=[pts[k][2],pts[i][2]]; }
      gl.viewport(0,0,w,h);
      gl.useProgram(field); gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
      gl.uniform2f(U(field,'res'),w,h); gl.uniform2f(U(field,'off'),r()*40,r()*40);
      gl.uniform3fv(U(field,'pts'),pts.flat()); gl.uniform3fv(U(field,'ramp'),colours(P).flat());
      gl.uniform1i(U(field,'n'),n); gl.uniform1f(U(field,'angle'),r()*6.283);
      gl.uniform1f(U(field,'warp'),P.warp); gl.uniform1f(U(field,'soft'),P.soft); gl.uniform1f(U(field,'pure'),P.pure||0);
      gl.drawArrays(gl.TRIANGLES,0,3);
      gl.useProgram(grain); gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.uniform2f(U(grain,'res'),w,h); gl.uniform1f(U(grain,'amt'),P.grain); gl.uniform1f(U(grain,'size'),P.size);
      gl.drawArrays(gl.TRIANGLES,0,3);
    } };
}
