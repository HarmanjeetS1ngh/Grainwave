import { beep, diceSound } from './sound';
import { createRenderer, Params } from './render';
import { initAI } from './ai';
import { roll } from './roll';
import { colours, hex, wheel, HARMONIES, Harmony } from './palette';
import lock from '@tabler/icons/outline/lock.svg?raw';
import open from '@tabler/icons/outline/lock-open.svg?raw';
import check from '@tabler/icons/outline/check.svg?raw';
import paletteI from '@tabler/icons/outline/palette.svg?raw';
import shuffleI from '@tabler/icons/outline/arrows-shuffle.svg?raw';
import down from '@tabler/icons/outline/download.svg?raw';
import copy from '@tabler/icons/outline/copy.svg?raw';
import link from '@tabler/icons/outline/link.svg?raw';
import dropI from '@tabler/icons/outline/droplet.svg?raw';
import grainI from '@tabler/icons/outline/grain.svg?raw';
import waveI from '@tabler/icons/outline/wave-sine.svg?raw';
import blurI from '@tabler/icons/outline/blur.svg?raw';

const R = createRenderer(), view = document.querySelector<HTMLCanvasElement>('#view')!;
const $ = <T extends HTMLElement = HTMLInputElement>(s: string) => document.querySelector<T>(s)!;
const seed = () => Math.floor(Math.random()*1e6);
const S: any = { comp:seed(), pal:seed(), harmony:'complementary', grain:.11, size:1.6, warp:1, soft:.45, w:3840, h:2160, fmt:'webp', q:92, cols:'', pure:0,
  ...Object.fromEntries(new URLSearchParams(location.hash.slice(1))) };
for (const k in S) if (k!=='harmony' && k!=='fmt' && k!=='cols') S[k]=Number(S[k]);
const SIZES: Record<string,number> = { '8K':7680, '6K':6144, '4K':3840, '2K':2560, '1080p':1920, '720p':1280 }; // long edge
const RATIOS = ['1:1','16:9','9:16','4:3','3:4'];
const HINTS: Record<string,string> = { analogous:'Close, calm colours', complementary:'Opposites, strong contrast', split:'Contrast, a bit softer', triadic:'Three lively colours', mono:'Shades of one colour' };
const tip = (t: string) => `<i class="tip" tabindex="0" aria-label="${t}" data-tip="${t}">?</i>`;
const slider = (k: string, name: string, icon: string, a: number, b: number, step: number, t='') =>
  `<div class="bar">${icon}${name}${t?tip(t):''}<output class="v" id="${k}-v"></output><input type="range" id="${k}" min="${a}" max="${b}" step="${step}" aria-label="${name}"></div>`;
const mix = (v: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/>${wheel(S.pal, v as Harmony).map(({a,d,c}) => {
  const x=(12+d*Math.sin(a*Math.PI/180)).toFixed(1), y=(12-d*Math.cos(a*Math.PI/180)).toFixed(1);
  return `<path d="M12 12L${x} ${y}"/><circle cx="${x}" cy="${y}" r="${v==='mono'?2.3:3}" fill="${c}" stroke="none"/>`; }).join('')}</svg>`;
const chevron = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>';
const drop = (key: string, label: string, items: string[], hint: Record<string,string> = {}) =>
  `<div class="dd" data-key="${key}"><button aria-haspopup="listbox" aria-expanded="false" aria-label="${label}"><span></span>${chevron}</button><ul role="listbox" hidden>${items.map(v=>`<li role="option" tabindex="-1" data-v="${v}">${key==='harmony'?'<i class="wh"></i>':''}<div>${v}${hint[v]?`<small>${hint[v]}</small>`:''}</div></li>`).join('')}</ul></div>`;
const chip = (group: string, v: string, text=v) => `<button data-${group}="${v}">${text}</button>`;
const PIPS = [[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]];
let face = 5;
const die = () => `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="4" fill="none" stroke="currentColor" stroke-width="2"/>${PIPS[face-1].map(i=>`<circle cx="${7+i%3*5}" cy="${7+Math.floor(i/3)*5}" r="1.8" fill="currentColor"/>`).join('')}</svg>`;

let last = 0;

const copyButton = (id: string, icon: string, label: string, done: string) =>
  `<button id="${id}" data-done="${done}"><span class="idle">${icon}${label}</span><span class="done-msg" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path pathLength="1" d="M5 12l5 5L19 8"/></svg><b>${done}</b></span></button>`;

$('#controls').innerHTML = `<div class="row"><button id="rnd" title="Space"><span id="die">${die()}</span>Randomise</button></div>
<section><h2>Colour mix</h2>
${drop('harmony','Colour mix',[...HARMONIES],HINTS)}<div id="sw"></div>
<div class="row" style="margin-top:8px"><button data-new="pal">${paletteI}New colours</button><button data-new="comp">${shuffleI}New pattern</button></div>
<div class="row" style="margin-top:8px">${copyButton('hex', copy, 'Copy hex', 'Copied')}${copyButton('url', link, 'Share link', 'Link copied')}</div></section>
<section><h2>Surface</h2>${slider('grain','Grain',grainI,0,.25,.01)}${slider('size','Grain size',dropI,1,4,.1)}${slider('warp','Warp',waveI,0,2,.01,'0 keeps shapes calm, 2 makes them swirl.')}${slider('soft','Softness',blurI,0,1,.01,'0 gives crisper colour edges, 1 gives gentle blends.')}</section>
<section><h2>Resolution</h2><span class="cap">Aspect ratio</span>${drop('ar','Aspect ratio',RATIOS)}<span class="cap">Size</span>${drop('res','Size',Object.keys(SIZES))}
<div class="row"><label>Width (px)<input type="number" id="w" min="64"></label><label>Height (px)<input type="number" id="h" min="64"></label></div></section>
<section><h2>Format and quality</h2><div class="row chips">${['webp','jpg','png'].map(f=>chip('fmt',f,f.toUpperCase())).join('')}</div>
<div id="qbox">${slider('q','Quality','',60,100,1)}</div></section>`;
$('footer').innerHTML = `<button id="png"><i class="flow" aria-hidden="true"></i></button><p id="status" role="status"></p>`;

const clamp = (v: number) => Math.min(R.max, Math.max(64, Math.round(v)||64));
const say = (t: string) => { $('#status').textContent = t; };
const timers = new WeakMap<Element, number>();
// navigator.clipboard only exists on https and localhost, so fall back to the older copy command.
async function write(text: string) {
  if (navigator.clipboard) return navigator.clipboard.writeText(text);
  const t=document.createElement('textarea'); t.value=text; t.readOnly=true; t.style.cssText='position:fixed;opacity:0';
  document.body.append(t); t.select(); t.setSelectionRange(0, text.length);
  const ok=document.execCommand('copy'); t.remove();
  if (!ok) throw new Error('Copy failed');
}
// Copy, then confirm inside the button itself: a fill spreads from the click point and a tick draws in.
function copyFrom(btn: HTMLElement, text: string, e: MouseEvent) {
  const r=btn.getBoundingClientRect();
  btn.style.setProperty('--x', e.detail ? `${e.clientX-r.left}px` : '50%');
  btn.style.setProperty('--y', e.detail ? `${e.clientY-r.top}px` : '50%');
  const result = (ok: boolean) => {
    const msg = ok ? btn.dataset.done! : 'Copy failed';
    btn.querySelector('b')!.textContent=msg; btn.classList.toggle('fail', !ok); btn.classList.add('ok'); say(msg);
    clearTimeout(timers.get(btn)); timers.set(btn, window.setTimeout(() => { btn.classList.remove('ok'); say(''); }, 1800));
  };
  write(text).then(() => result(true), () => result(false));
}
const ghost=$<HTMLCanvasElement>('#ghost'), stage=$<HTMLElement>('#stage'), still=matchMedia('(prefers-reduced-motion:reduce)');
let fade=false;
function snapshot() { // keep what is on screen (including a fade in progress) to dissolve from
  if (still.matches) return;
  const c=document.createElement('canvas'); c.width=view.width; c.height=view.height;
  const x=c.getContext('2d')!; x.drawImage(view,0,0); x.globalAlpha=Number(getComputedStyle(ghost).opacity); x.drawImage(ghost,0,0,c.width,c.height);
  ghost.getAnimations().forEach(a=>a.cancel()); ghost.width=c.width; ghost.height=c.height; ghost.getContext('2d')!.drawImage(c,0,0);
}
function fit() {
  const a=clamp(S.w)/clamp(S.h), W=stage.clientWidth-16, H=stage.clientHeight-16-parseFloat(getComputedStyle(stage).paddingBottom), w=Math.min(W,H*a);
  $('#frame').style.width=`${w}px`; $('#frame').style.height=`${w/a}px`;
}
new ResizeObserver(() => fit()).observe(stage);
function preview() {
  const w=clamp(S.w), h=clamp(S.h), k=1280/Math.max(w,h); // always 720p; grain scales with size, so it matches the export
  R.draw(S as Params, Math.round(w*k), Math.round(h*k));
  if (fade) snapshot();
  view.width=R.canvas.width; view.height=R.canvas.height; view.getContext('2d')!.drawImage(R.canvas,0,0);
  if (fade) { fade=false; ghost.animate([{opacity:1},{opacity:0}], { duration:800, easing:'cubic-bezier(.4,0,.2,1)' }); }
}
let queued=false;
function update() {
  for (const k in S) { const e=document.getElementById(k) as HTMLInputElement|null; if (e && e!==document.activeElement || e?.type==='range') e.value=S[k]; }
  document.querySelectorAll<HTMLButtonElement>('[data-fmt]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.fmt===S.fmt)));
  const now: Record<string,string> = { harmony:S.harmony,
    ar: RATIOS.find(r => { const [x,y]=r.split(':').map(Number); return Math.abs(S.w/S.h-x/y)<.01; }) || 'Custom',
    res: Object.keys(SIZES).find(k => SIZES[k]===Math.max(S.w,S.h)) || 'Custom' };
  document.querySelectorAll<HTMLElement>('.dd').forEach(d => { const v=now[d.dataset.key!];
    roll(d.querySelector('span')!, (d.dataset.key==='harmony' ? `<i class="wh">${mix(v)}</i>` : '') + v[0].toUpperCase()+v.slice(1));
    d.querySelectorAll<HTMLElement>('li').forEach(li => { li.setAttribute('aria-selected', String(li.dataset.v===v));
      const w=li.querySelector('.wh'); if (w) w.innerHTML=mix(li.dataset.v!); }); });
  document.querySelectorAll<HTMLInputElement>('.bar input').forEach(i => i.parentElement!.style.setProperty('--f', `${100*(Number(i.value)-Number(i.min))/(Number(i.max)-Number(i.min))}%`));
  fit();
  $('#qbox').hidden = S.fmt==='png';
  for (const k of ['grain','size','warp','soft','q']) $(`#${k}-v`).textContent = k==='q' && S.q===100 && S.fmt==='webp' ? 'Lossless' : String(S[k]);
  measure();
  $('#sw').innerHTML = colours(S).map(c=>`<i style="background:${hex(c)}" title="${hex(c)}"></i>`).join('');
  history.replaceState(null,'','#'+new URLSearchParams(S));
  if (!queued) { queued=true; requestAnimationFrame(()=>{ queued=false; preview(); }); }
}
// The full-size file is only rendered on download. Until then the size is estimated from the 720p preview.
let file: { key:string; blob:Blob } | null = null, timer = 0, wanted = '', shape = '', busy = false;
const keyOf = () => JSON.stringify(S);
const mime = () => S.fmt==='jpg'?'image/jpeg':'image/'+S.fmt;
const mb = (b: number) => b<1e6 ? `${Math.round(b/1e3)} KB` : `${(b/1e6).toFixed(1)} MB`;
const LOADER = 1900; // ms: long enough to collapse, loop and settle
const GROWTH: Record<string,number> = { webp:.74, jpg:.81, png:.91 }; // bytes grow slower than pixels (measured)
const pill = $<HTMLElement>('#filesize'), text = $<HTMLElement>('#filesize span');
function show(size: string) {
  text.textContent = `${clamp(S.w)} × ${clamp(S.h)} ${S.fmt.toUpperCase()}, ${size}`;
  pill.classList.remove('busy');
  pill.style.setProperty('--w', `${text.scrollWidth+24}px`);
  if (!busy) swap(down, `Download ${S.fmt.toUpperCase()}`);
}
// Button labels cross-slide instead of being replaced in place.
function swap(icon: string, label: string) {
  const btn=$<HTMLElement>('#png'), old=[...btn.querySelectorAll<HTMLElement>('.lbl')];
  if (old[old.length-1]?.querySelector('b')!.textContent===label) return;
  const n=document.createElement('span'); n.className='lbl'; n.innerHTML=`${icon}<b>${label}</b>`; btn.append(n);
  if (!old.length) return;
  const float = btn.parentElement!.classList.contains('float'), y = float ? '0 0' : '0 20px'; // the icon-only button just cross-fades
  const o: KeyframeAnimationOptions = { duration: still.matches?0:float?200:600, easing:'cubic-bezier(.65,0,.15,1)', fill:'both' };
  old.forEach(e => e.animate([{ opacity:getComputedStyle(e).opacity, translate:getComputedStyle(e).translate }, { opacity:0, translate:float ? '0 0' : '0 -20px' }], o).finished.then(()=>e.remove()));
  n.animate([{ opacity:0, translate:y }, { opacity:1, translate:'0 0' }], o);
}
document.fonts.ready.then(() => pill.style.setProperty('--w', `${text.scrollWidth+24}px`));
function measure() {
  const key = keyOf(); if (key===wanted) return;
  wanted = key; clearTimeout(timer);
  const next = `${S.w}x${S.h}.${S.fmt}`, morph = next!==shape; // only morph when the output itself changes
  shape = next; if (morph) pill.classList.add('busy');
  if (!busy) swap(down, `Download ${S.fmt.toUpperCase()}`);
  if (file?.key===key) return void (timer = window.setTimeout(show, morph?LOADER:0, mb(file.blob.size)));
  const start = performance.now();
  timer = window.setTimeout(() => view.toBlob(b => {
    if (key!==keyOf()) return;
    const k = clamp(S.w)*clamp(S.h) / (view.width*view.height);
    const size = b ? `≈ ${mb(b.size * k**(k>1 ? GROWTH[S.fmt] : 1))}` : 'size unavailable';
    timer = window.setTimeout(show, morph ? Math.max(0, LOADER-(performance.now()-start)) : 0, size);
  }, mime(), S.q/100), 200);
}
function encode(): Promise<Blob> {
  const type = mime(), fmt = S.fmt.toUpperCase();
  const worker = new Worker(new URL('./export.worker.ts', import.meta.url), { type:'module' });
  return new Promise<Blob>((ok, no) => {
    worker.onmessage = ({ data }) => { worker.terminate();
      if (data.blob?.type===type) ok(data.blob);
      else no(new Error(data.error || `This browser can't save ${fmt} at this size. Try a smaller size or another format.`)); };
    worker.onerror = () => { worker.terminate(); no(new Error(`Couldn't render this size. Try a smaller one.`)); };
    worker.postMessage({ P:{...S}, w:clamp(S.w), h:clamp(S.h), type, q:S.q/100 });
  });
}
function randomise() {
  S.comp=seed(); S.pal=seed(); S.cols=''; fade=true;
  face = 1 + (face + Math.floor(Math.random()*5)) % 6;
  $('#die').innerHTML = die();
  const b=$('#rnd'); b.classList.remove('roll'); void b.offsetWidth; b.classList.add('roll');
  if (!$('#controls').hidden) diceSound(); // Space also randomises from the AI tab: stay silent there
  update();
}
const menu = (d: HTMLElement | null, focus=false) => {
  document.querySelectorAll<HTMLElement>('.dd').forEach(x => { x.querySelector('ul')!.hidden = x!==d; x.querySelector('button')!.setAttribute('aria-expanded', String(x===d)); });
  if (!d) return;
  if (focus) d.querySelector<HTMLElement>('[aria-selected=true], li')!.focus({ preventScroll:true });
  d.querySelector('ul')!.scrollIntoView({ block:'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
};
function pick(li: HTMLElement) {
  const d=li.closest<HTMLElement>('.dd')!, key=d.dataset.key, v=li.dataset.v!;
  if (key==='harmony') { S.harmony=v; S.cols=''; fade=true; }
  else if (key==='res') { const k=SIZES[v]/Math.max(S.w,S.h); [S.w,S.h]=[Math.round(S.w*k),Math.round(S.h*k)]; }
  else { const [x,y]=v.split(':').map(Number), k=Math.max(S.w,S.h)/Math.max(x,y); [S.w,S.h]=[Math.round(x*k),Math.round(y*k)]; fade=true; }
  menu(null); d.querySelector('button')!.focus(); update();
}
document.addEventListener('pointerdown', e => {
  const t=e.target as HTMLElement;
  if (t.id==='controls' && e.offsetX>=t.clientWidth) return e.preventDefault(); // scrollbar drag
  if (!t.closest('.dd')) menu(null);
});
$('#controls').addEventListener('keydown', e => {
  const t=e.target as HTMLElement, d=t.closest<HTMLElement>('.dd'); if (!d) return;
  if (e.key==='Escape') { menu(null); d.querySelector('button')!.focus(); }
  if (e.key==='Tab') menu(null);
  if (!t.matches('li')) return;
  const all=[...d.querySelectorAll<HTMLElement>('li')];
  if (e.key==='Enter' || e.key===' ') { e.preventDefault(); e.stopPropagation(); pick(t); }
  if (e.key.startsWith('Arrow')) { e.preventDefault(); all[(all.indexOf(t)+(e.key==='ArrowUp'?-1:1)+all.length)%all.length].focus(); }
});
const tt = $('#tt');
const hover = (e: Event) => {
  const t=(e.target as Element).closest<HTMLElement>('[data-tip]'); tt.classList.toggle('on', !!t); if (!t) return;
  tt.textContent=t.dataset.tip!; const r=t.getBoundingClientRect();
  tt.style.left=Math.max(8, Math.min(innerWidth-228, r.left-100))+'px';
  const above = r.bottom+tt.offsetHeight+8>innerHeight;
  tt.style.top=(above ? r.top-tt.offsetHeight-6 : r.bottom+6)+'px';
  tt.style.setProperty('--y', above ? '4px' : '-4px');
};
document.addEventListener('pointerover', hover); document.addEventListener('focusin', hover);
$('#controls').addEventListener('scroll', () => { tt.classList.remove('on'); });
$('#controls').addEventListener('input', e => {
  const t=e.target as HTMLInputElement;
  if (!(t.id in S) || t.value==='') return;
  S[t.id] = Number(t.value);
  if (t.type==='range' && performance.now()-last>60) { last=performance.now(); beep(300+600*(S[t.id]-Number(t.min))/(Number(t.max)-Number(t.min)), .025, 0, .025); }
  update();
});
$('#controls').addEventListener('click', e => {
  const li=(e.target as Element).closest<HTMLElement>('li'); if (li) return pick(li);
  const b=(e.target as Element).closest('button'); if (!b) return;
  const {fmt}=b.dataset;
  if (b.id==='rnd') return randomise();
  const d=b.closest<HTMLElement>('.dd'); if (d) return menu(d.querySelector('ul')!.hidden ? d : null, true);
  if (b.id==='rnd') return randomise();
  const only=b.dataset.new;
  if (only) { S[only]=seed(); if (only==='pal') S.cols=''; fade=true; }
  else if (fmt) S.fmt=fmt;
  else if (b.id==='hex') return copyFrom(b, colours(S).map(hex).join(' '), e as MouseEvent);
  else if (b.id==='url') return copyFrom(b, location.href, e as MouseEvent);
  update();
});
addEventListener('keydown', e => { if (e.code==='Space' && !(e.target as Element).matches('button:focus-visible,[data-tip],textarea,select')) { e.preventDefault(); if (!e.repeat) randomise(); } });
const STAGES = ['Preparing download…','Rendering full size…','Drawing every pixel…','Adding fine grain…','Encoding image…','Packing your file…'];
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
$('#png').onclick = async () => {
  if (busy) return;
  const btn=$<HTMLButtonElement>('#png'), w=clamp(S.w), h=clamp(S.h), key=keyOf(), name=`gradient-${S.comp}-${S.pal}-${w}x${h}.${S.fmt}`;
  busy=true;
  const quick=$('footer').classList.contains('float'); // carousel button: spinner, no staged intro
  const c=colours(S).map(hex);
  btn.style.setProperty('--g', [...c,...c,...c,c[0]].join()); btn.setAttribute('aria-busy','true');
  let step=0; const next=() => { if (step<STAGES.length) swap(down, STAGES[step++]); };
  next(); const ticker=setInterval(next, 1800 + w*h/25000); // bigger images step more slowly: about 3s at 8K say(`Rendering ${w}×${h}…`);
  try {
    const shown=wait(quick?700:2800);
    await wait(quick?200:900); // let the intro finish before the GPU gets busy
    const blob = file?.key===key ? file.blob : await encode();
    await shown; file = { key, blob };
    clearInterval(ticker); swap(down, 'Starting download…'); await wait(quick?0:600);
    const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),10000);
    if (key===keyOf()) show(mb(blob.size));
    say(`Saved ${w}×${h}, ${mb(blob.size)}`);
    clearInterval(ticker); btn.classList.add('done'); btn.removeAttribute('aria-busy');
    swap(check, 'Downloaded');
    await wait(2000);
  } catch (err) {
    clearInterval(ticker); btn.removeAttribute('aria-busy'); btn.title=(err as Error).message; say(btn.title);
    swap(down, 'Failed, try a smaller size'); await wait(3000); btn.title='';
  }
  clearInterval(ticker); btn.removeAttribute('aria-busy'); btn.classList.remove('done');
  swap(down, `Download ${S.fmt.toUpperCase()}`); busy=false;
};
update();
initAI((P, ratio, edge, fmt) => {
  const [x,y]=ratio.split(':').map(Number), k=edge/Math.max(x,y);
  S.fmt=fmt;
  Object.assign(S, P, { w:Math.round(x*k), h:Math.round(y*k), pal:S.pal, harmony:S.harmony });
  fade=true; update();
}, () => ({ res: Object.keys(SIZES).find(k => SIZES[k]===Math.max(S.w,S.h)) || '4K', fmt: S.fmt }));

// Lighten the size tag only when what's behind it is dark
const probe = Object.assign(document.createElement('canvas'), { width:1, height:1 }).getContext('2d', { willReadFrequently:true })!;
setInterval(() => {
  const tag = document.querySelector<HTMLElement>('#filesize')!, t = tag.getBoundingClientRect();
  const x = t.left + t.width/2, y = t.top + t.height/2;
  const c = document.elementsFromPoint(x, y).find((el): el is HTMLCanvasElement => el instanceof HTMLCanvasElement);
  probe.fillStyle = '#161616'; probe.fillRect(0,0,1,1); // the bare stage
  if (c && c.width && c.height) {
    const r = c.getBoundingClientRect(), k = Math.max(r.width/c.width, r.height/c.height); // object-fit: cover
    const sx = (x - r.left - (r.width - c.width*k)/2)/k, sy = (y - r.top - (r.height - c.height*k)/2)/k;
    probe.drawImage(c, sx - 60/k, sy - 14/k, 120/k, 28/k, 0, 0, 1, 1);
  }
  const [R,G,B] = probe.getImageData(0,0,1,1).data;
  tag.classList.toggle('pop', .2126*R + .7152*G + .0722*B < 60);
}, 400);
