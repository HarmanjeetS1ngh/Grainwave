// Waiting screen: a grainy paint pool on the stage. Move to stir, tap to drop more colour.
const LINES = ['Reading the room…','Squeezing out some colour…','Stirring it in…','Arguing over the accent…','Sprinkling grain…','Almost set. Keep stirring…'];

export function startStir(cols: string[]) {
  const el = document.createElement('div'), c = document.createElement('canvas'), say = document.createElement('p'), hint = document.createElement('small');
  el.id = 'stir'; say.setAttribute('role','status'); say.textContent = LINES[0];
  hint.textContent = 'Move to stir. Tap to add colour.';
  el.append(c, say, hint); document.querySelector('#stage')!.append(el);
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const g = c.getContext('2d')!;
  c.width = Math.max(120, el.clientWidth>>2); c.height = Math.max(90, el.clientHeight>>2);
  const W = c.width, H = c.height, S = Math.min(W,H);
  const blob = (x: number, y: number, k: number, r: number) => ({ x, y, k, r, vx:(Math.random()-.5)*.6, vy:(Math.random()-.5)*.6 });
  let blobs = Array.from({length:7}, (_,i) => blob(Math.random()*W, Math.random()*H, 1+i%3, S*(.35+Math.random()*.25)));
  const m = { x:-1e4, y:-1e4, dx:0, dy:0 };
  let drops = 0, line = 0, raf = 0;
  const at = (e: PointerEvent) => { const b = c.getBoundingClientRect(); return [(e.clientX-b.left)*W/b.width, (e.clientY-b.top)*H/b.height]; };
  c.onpointermove = e => { const [x,y] = at(e); if (m.x>-1e3) { m.dx = x-m.x; m.dy = y-m.y; } m.x = x; m.y = y; if (still) draw(); };
  c.onpointerleave = () => { m.x = -1e4; };
  c.onpointerdown = e => {
    const [x,y] = at(e); blobs.push(blob(x, y, 1+drops++%3, S*.12));
    if (blobs.length>24) blobs.shift();
    navigator.vibrate?.(8); hint.textContent = `${drops} ${drops===1?'drop':'drops'} added`; draw();
  };
  const draw = () => {
    g.fillStyle = `#${cols[0]}`; g.fillRect(0,0,W,H);
    for (const b of blobs) {
      const f = g.createRadialGradient(b.x,b.y,0,b.x,b.y,b.r);
      f.addColorStop(0,`#${cols[b.k]}`); f.addColorStop(1,`#${cols[b.k]}00`);
      g.fillStyle = f; g.fillRect(0,0,W,H);
    }
  };
  const tick = () => {
    for (const b of blobs) {
      const near = Math.max(0, 1-Math.hypot(b.x-m.x, b.y-m.y)/(S*.6));
      b.vx = b.vx*.98 + m.dx*near*.05 + (Math.random()-.5)*.05; b.vy = b.vy*.98 + m.dy*near*.05 + (Math.random()-.5)*.05;
      b.x += b.vx; b.y += b.vy;
      if (b.x<0 || b.x>W) { b.vx *= -1; b.x = Math.min(W,Math.max(0,b.x)); }
      if (b.y<0 || b.y>H) { b.vy *= -1; b.y = Math.min(H,Math.max(0,b.y)); }
      if (b.r<S*.45) b.r += S*.006; // a new drop spreads
    }
    m.dx *= .85; m.dy *= .85; draw(); raf = requestAnimationFrame(tick);
  };
  draw(); if (!still) raf = requestAnimationFrame(tick);
  const timer = setInterval(() => { say.textContent = LINES[Math.min(++line, LINES.length-1)]; }, 1600);
  const began = Date.now(), wait = (ms: number) => new Promise(r => setTimeout(r, ms));
  return {
    /** Pour in the final colours, then dissolve. Pass nothing on failure. */
    async finish(final?: string[]) {
      clearInterval(timer);
      if (final) {
        await wait(Math.max(0, 1800-(Date.now()-began)));
        cols = final; say.textContent = 'Got it.'; draw(); await wait(700);
      }
      el.style.opacity = '0'; await wait(350); cancelAnimationFrame(raf); el.remove();
    },
  };
}
