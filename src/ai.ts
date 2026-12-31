import { createRenderer, Params } from './render';
import { lab, hex, HARMONIES } from './palette';
import { startPill } from './pill';
import { initHistory } from './history';
import { openPreview } from './mobile';
import manualIcon from '@tabler/icons/outline/adjustments-horizontal.svg?raw';
import aiIcon from '@tabler/icons/outline/sparkles.svg?raw';
import { startBlob } from './blob';
import { initAttach } from './attach';
import { initPills, Settings } from './pills';
import { createCarousel } from './carousel';

const HUES: Record<string,number> = { red:27, orange:55, amber:75, yellow:100, gold:85, lime:125, green:148, mint:165, teal:190, cyan:210, blue:258, navy:265, indigo:280, purple:305, violet:300, lavender:295, pink:355, magenta:330 };
// words, chroma, warp, softness, grain, default hue
const MOODS: Record<string,[string,number,number,number,number,number]> = {
  Calm: ['calm calming peaceful relaxed relaxing meditation wellness sleep soothing gentle serene',.6,.5,.85,.07,190],
  Energetic: ['energetic vibrant bold fun playful fitness gym sports party exciting lively',1.15,1.5,.3,.11,40],
  Professional: ['professional corporate business finance fintech bank dashboard saas enterprise trust clean minimal',.65,.6,.7,.05,258],
  Creative: ['creative art artistic portfolio music experimental dreamy',1,1.3,.55,.13,305],
  Neon: ['neon cyberpunk synthwave vaporwave futuristic retrowave',1.35,1.4,.3,.1,330],
  Warm: ['warm hot fire cozy cosy food cafe sunset friendly',.95,.9,.6,.11,55],
};
const BRIGHT = ['Dark','Dim','Light'];
type Want = { colour:string; mood:string; bright:string; ratio:string; avoid:string[] };

export function parse(text: string): { want:Want; found:boolean } {
  const want: Want = { colour:'Auto', mood:'Calm', bright:'Dim', ratio:'16:9', avoid:[] };
  let found = false, mooded = false;
  const scene: Record<string,string> = { ocean:'teal', sea:'blue', water:'cyan', sky:'blue', forest:'green', nature:'green', sunset:'orange', sunrise:'pink', space:'indigo', fire:'red', hot:'orange', galaxy:'violet', desert:'amber', snow:'cyan' };
  let lit = false;
  for (const clause of text.toLowerCase().split(/[.,;!?\n]|\bbut\b/)) {
    const words = clause.match(/[a-z']+/g) || [];
    words.forEach((w,i) => {
      const no = words.slice(Math.max(0,i-3),i).some(p => /^(no|not|without|avoid|never|don't|dont)$/.test(p));
      const hit = () => { found = true; };
      const c = scene[w];
      if (c && !no) { hit(); if (want.colour==='Auto') want.colour=c; if (/^(space|galaxy)$/.test(w) && !lit) want.bright='Dark'; }
      if (w in HUES) { hit(); if (no) want.avoid.push(w); else if (want.colour==='Auto') want.colour=w; }
      for (const [name,[keys]] of Object.entries(MOODS)) if (!no && !mooded && keys.split(' ').includes(w)) { want.mood=name; mooded=true; hit(); }
      if (/^(dark|night|black)$/.test(w)) { hit(); lit=true; want.bright = no ? 'Light' : 'Dark'; }
      if (/^(light|bright|white|pale)$/.test(w) && words[i-1]!=='neon') { hit(); lit=true; want.bright = no ? 'Dim' : 'Light'; }
      if (/^(phone|phones|mobile|story|reel)$/.test(w) && !no) { hit(); want.ratio='9:16'; }
      if (/^(desktop|website|web|dashboard|landing|slide|slides|presentation)$/.test(w) && !no) { hit(); want.ratio='16:9'; }
      if (/^(instagram|post|square|avatar)$/.test(w) && !no) { hit(); want.ratio='1:1'; }
      if (/^(tablet|ipad)$/.test(w) && !no) { hit(); want.ratio='4:3'; }
    });
  }
  if (want.mood==='Neon' && !lit) want.bright='Dark';
  return { want, found };
}

function make(W: Want, i: number) {
  const [,chroma,warp,soft,grain,def] = MOODS[W.mood];
  const banned = (h: number) => W.avoid.some(a => Math.abs((h-HUES[a]+540)%360-180) < 30);
  const safe = (h: number) => { for (let k=0; k<12 && banned(h); k++) h+=35; return h; };
  const h = safe((HUES[W.colour] ?? def) + [0,-14,14,0,-24,24][i]);
  const second = safe(h + (W.mood==='Neon' ? [-130,-145,-115,-160,-100,-130] : [40,-40,25,150,60,-25])[i]);
  const L = { Dark:[.15,.42,.8,.62], Dim:[.27,.5,.82,.68], Light:[.95,.8,.9,.68] }[W.bright]!;
  const C = [W.bright==='Light'?.015:.045, .16, .05, .16];
  const cols = L.map((l,k) => hex(lab(l, C[k]*chroma, k===3?second:h)).slice(1)).join('-');
  const P: Params = { comp:Math.floor(Math.random()*1e6), pal:0, harmony:HARMONIES[0], pure:0, grain, size:1.6, warp, soft, cols };
  return P;
}

type Match = { colours:string[]; warp:number; soft:number; grain:number; ratio:string; reading:string; only?:boolean; named?:string[] };

// Used when the user limits the colours: every order gets a turn, so each colour leads some results.
function orders(c: string[]): string[][] {
  return c.length<2 ? [c] : c.flatMap(x => orders(c.filter(y => y!==x)).map(r => [x,...r]));
}
const PURE: Record<string,string> = { white:'ffffff', black:'000000', red:'e10600', blue:'0047ff', green:'00a550', yellow:'ffd500', orange:'ff7a00', purple:'7b2cbf', pink:'ff5fa2', teal:'008c8c', cyan:'00c2e0', navy:'0b1f5c', gold:'d4a017', violet:'8f00ff', indigo:'3f37c9', lime:'8ee000', magenta:'e5007e', lavender:'b8a1ff', mint:'8ef0c0', amber:'ffb000', grey:'808080', gray:'808080', brown:'7a4a21' };
/** Exact colours typed by the user, for when Gemini is unavailable */
function typed(text: string) {
  const words: string[] = text.toLowerCase().match(/[a-z']+/g) || [];
  return [...new Set(words.filter((w,i) => PURE[w] && !words.slice(Math.max(0,i-2),i).some(p => /^(no|not|without|avoid|never)$/.test(p))).map(w => PURE[w]))].slice(0,4);
}

function fromGemini(d: Match, i: number): Params {
  let [g,a,b,c] = d.colours;
  const strict = d.only && d.named && d.named.length>1;
  if (strict) {
    const all = orders(d.named!), o = all[Math.floor(i*all.length/6) % all.length];
    [g,a,b,c] = [o[0], o[1], o[2] ?? o[0], o[3] ?? o[2] ?? o[1]];
  }
  return { comp:Math.floor(Math.random()*1e6), pal:0, harmony:HARMONIES[0], grain:d.grain, pure:strict ? 1 : 0, size:1.6, warp:d.warp, soft:d.soft,
    cols:(strict || i<4 ? [g,a,b,c] : [g,c,b,a]).join('-') };
}

/** Longest side 768px, as base64 JPEG */
async function shrink(f: File) {
  const img = await createImageBitmap(f), k = Math.min(1, 768/Math.max(img.width,img.height)), c = document.createElement('canvas');
  c.width = Math.round(img.width*k); c.height = Math.round(img.height*k);
  c.getContext('2d')!.drawImage(img,0,0,c.width,c.height);
  return c.toDataURL('image/jpeg',.8).split(',')[1];
}

const ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';

const LAST = 'grainwave-last';
const opened = location.hash; // read before the manual controls rewrite it

export function initAI(apply: (P: Params, ratio: string, edge: number, fmt: string) => void, current: () => { res: string; fmt: string }) {
  const aside = document.querySelector('aside')!, manual = aside.querySelector<HTMLElement>('#controls')!, foot = aside.querySelector('footer')!;
  document.head.insertAdjacentHTML('beforeend', `<style>
#tabs{position:relative;isolation:isolate;display:flex;gap:2px;margin:12px 16px 0;padding:2px;background:var(--soft);border-radius:10px}
#tabs button{flex:1;border:0;background:none}#tabs button{color:var(--muted);transition:color .45s}#tabs button[aria-pressed=true]{color:var(--ink)}
#tabs::before{content:'';position:absolute;z-index:-1;top:2px;bottom:2px;left:2px;width:calc(50% - 3px);border-radius:8px;background:#fbfbfb;box-shadow:0 1px 3px #0b283322;transition:translate .5s cubic-bezier(.34,1.18,.5,1)}#tabs[data-on=ai]::before{translate:calc(100% + 2px) 0}
aside{overflow-x:clip}
#hist{margin-top:24px;border-top:1px solid var(--line);padding-top:12px}#hist header{display:flex;justify-content:flex-end;align-items:center;gap:4px;margin:0;padding:0;border:0}#ai #hist h2{margin:0 auto 0 0}#hist section{border:0;margin:0}#hist .sel{margin-right:-8px}
#hist header button,#hist .bin{height:auto;flex:none;border:0;background:none;padding:4px 8px;border-radius:8px;font-size:12px;color:var(--muted)}#hist header button:hover,#hist .bin:hover{background:var(--subtle);color:var(--ink)}
#hist .head{display:flex;align-items:center;gap:8px;margin:12px 0 6px}#hist p{flex:1;min-width:0;margin:0;font-size:12px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#hist .bin{opacity:0}#hist section:hover .bin,#hist .bin:focus-visible{opacity:1}@media(hover:none){#hist .bin{opacity:1}}#hist.picking .bin{visibility:hidden}#hist.picking p{cursor:var(--p)}
#hist .strip{display:grid;grid-template-columns:repeat(6,1fr);gap:6px}
#hist button.t{position:relative;height:auto;padding:0;border:0;border-radius:8px;overflow:hidden;aspect-ratio:1;transition:transform .25s var(--ease),box-shadow .25s var(--ease)}#hist button.t:hover{transform:scale(1.08)}#hist canvas{display:block;width:100%;height:100%;transition:opacity .25s var(--ease)}
#hist.picking button.t::after{content:'';position:absolute;top:3px;right:3px;width:14px;height:14px;box-sizing:border-box;border:1.5px solid #fff;border-radius:99px;background:#0004}
#hist button.t[aria-pressed=true]{box-shadow:0 0 0 2px var(--primary)}#hist button.t[aria-pressed=true] canvas{opacity:.75}#hist.picking button.t[aria-pressed=true]::after{content:'✓';background:var(--primary);color:#fff;font-size:9px;line-height:11px}
#hist.picking button.t{animation:jiggle .17s ease-in-out infinite alternate}#hist.picking button.t:nth-child(2n){animation-delay:-.17s;animation-duration:.19s}#hist.picking button.t:nth-child(3n){animation-delay:-.08s}
@keyframes jiggle{from{rotate:-1.5deg}to{rotate:1.5deg}}@media(prefers-reduced-motion:reduce){#hist.picking button.t{animation:none}}
.hbar{position:sticky;z-index:9;display:flex;justify-content:space-between;align-items:center;gap:12px;margin:0 12px 12px;padding:6px 6px 6px 14px;border-radius:12px;background:var(--primary);color:#fbfbfb;font-size:13px}.hbar[hidden],#ai[hidden]+.hbar{display:none}.hbar span{font-variant-numeric:tabular-nums}
aside .hbar button{height:32px;padding:0 14px;border:0;border-radius:8px;background:#fbfbfb;color:var(--ink);font-size:13px}aside .hbar button:disabled{opacity:.4}
@media(prefers-reduced-motion:reduce){#tabs::before,#tabs button,#hist button.t,#hist canvas{transition:none}}
#ai{overflow:hidden auto;padding:16px;flex:1}#ai h2{font:400 20px/26px Newsreader,serif;color:var(--ink);margin:0 0 8px}
.box{border:1px solid var(--line);border-radius:12px;background:#fff;transition:border-color .4s var(--ease),box-shadow .4s var(--ease)}
.box.drag{border-color:#016a71;border-style:dashed;box-shadow:0 0 0 4px #016a711f;background:#f3f8f8}
.box.ask,.box.ask:focus-within{border-color:#c62828;box-shadow:0 0 0 4px #c628281f}
#need{display:grid;grid-template-rows:0fr;opacity:0;transition:grid-template-rows .45s var(--ease),opacity .35s var(--ease)}#need.on{grid-template-rows:1fr;opacity:1}
#need p{overflow:hidden;min-height:0;margin:0;font:italic 400 14px/20px Newsreader,serif;color:#c62828}#need p::before{content:'';display:block;height:8px}.box:focus-within{border-color:#016a71}
.box textarea{display:block;width:100%;border:0;background:none;font:inherit;color:inherit;padding:12px;resize:none;outline:0;cursor:var(--t);field-sizing:content;min-height:calc(2lh + 24px);max-height:calc(6lh + 24px)}

#dock .go{width:100%;height:48px;margin-top:12px;border:0;border-radius:12px;background:var(--primary);color:#fbfbfb;font-size:16px}#dock .go:hover{background:#000}#dock .go:disabled{opacity:.6}
#dock .go{position:relative;overflow:hidden;isolation:isolate}#dock .go::before,#dock .go::after{content:'';position:absolute;inset:0;z-index:-1;pointer-events:none}
#dock .go:enabled::after{background:linear-gradient(110deg,#0000 35%,#fff3 50%,#0000 65%);transform:translateX(-100%)}#dock .go:enabled:hover::after{transform:translateX(100%);transition:transform .8s var(--ease)}
#dock .go.busy{opacity:1;cursor:progress;text-shadow:0 1px 6px #000c}
#dock .go canvas{position:absolute;inset:0;width:100%;height:100%;z-index:-1}
.say{position:relative}.say::after{content:attr(data-t);position:absolute;inset:0;color:transparent;background:linear-gradient(100deg,#0000 41%,#fffe 50%,#0000 59%) 100% 0/300% 100%;-webkit-background-clip:text;background-clip:text;text-shadow:none;animation:shine 4s linear infinite}
#dock .go{transition:opacity .6s cubic-bezier(.45,0,.25,1),background-color .15s}#dock .go.anim{background-color:transparent;transition:opacity .6s,background-color 0s .7s}#dock .go>.gl{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;white-space:nowrap}#dock .go b{font-weight:inherit;font-variant-numeric:tabular-nums}
@keyframes shine{62.5%,100%{background-position:0 0}}
.dots i{display:inline-block;font-style:normal;animation:dot 1s ease-in-out infinite}.dots i:nth-child(2){animation-delay:.15s}.dots i:nth-child(3){animation-delay:.3s}
@keyframes dot{0%,100%{opacity:.4;transform:none}50%{opacity:1;transform:translateY(-.08em)}}
@media(prefers-reduced-motion:reduce){.say::after,.dots i{animation:none}}
@keyframes twinkle{from{opacity:.15}to{opacity:1}}
#wait canvas{position:absolute;top:50%;left:50%;translate:-50% -60%;width:min(60%,58vmin,380px);height:auto;aspect-ratio:1;border-radius:50%;clip-path:circle(50%)}
#dock .cap{margin:6px 0 0;font-size:12px;color:var(--muted);text-align:center}
#gem{margin:0 0 8px;padding:8px 10px;border:1px solid #e0b252;border-radius:8px;background:#fff4d6;color:#5c4300;font-size:13px;line-height:1.4}#gem[hidden]{display:none}#note:not(:empty){margin:12px 0;font-size:13px;line-height:1.5}#note small{display:block;margin-top:4px;font-size:12px;color:var(--muted)}
#tags,#res{display:grid;grid-template-columns:1fr 1fr;gap:8px}#tags{margin-bottom:8px}
#res button,.skel{height:auto;padding:0;border:0;border-radius:10px;overflow:hidden;background:var(--soft)}
#res canvas{display:block;width:100%;height:auto}#res button{animation:bloom .6s cubic-bezier(.2,.8,.2,1) backwards;transition:transform .2s,box-shadow .2s;cursor:var(--p)}
#res button:hover{transform:scale(1.04);box-shadow:0 8px 20px #0b283333}#res button:active{transform:scale(.97)}
#res button[aria-pressed=true]{box-shadow:0 0 0 2px #fbfbfb,0 0 0 4px var(--primary)}
@keyframes bloom{from{opacity:0;transform:scale(.92)}}

.skel{aspect-ratio:var(--r);animation:pulse 1.1s cubic-bezier(.65,0,.35,1) infinite alternate}@keyframes pulse{to{opacity:.4}}
#wait{position:absolute;inset:0;z-index:20;background:#161616;transition:opacity .5s cubic-bezier(.65,0,.35,1);animation:fadein .5s cubic-bezier(.65,0,.35,1)}@keyframes fadein{from{opacity:0}}
#wait p{position:absolute;left:0;right:0;bottom:12%;margin:0;text-align:center;color:#fbfbfb;font:400 18px/24px Newsreader,serif}
:root{--ease:cubic-bezier(.22,1,.36,1)}
aside button:not(#png){transition:transform .35s var(--ease),background-color .35s var(--ease),box-shadow .35s var(--ease),border-color .35s var(--ease),opacity .35s var(--ease)}aside button:not(#png):active{transform:scale(.97)}
#ai{scrollbar-gutter:stable}#ai::-webkit-scrollbar{width:8px}@supports not selector(::-webkit-scrollbar){#ai{scrollbar-width:thin;scrollbar-color:#8d999e transparent}}
#filesize{z-index:11}#car{position:absolute;inset:0;z-index:10;background:#161616;transition:opacity .5s var(--ease),visibility .5s}#car.off{opacity:0;visibility:hidden}
#car .track{position:relative;display:flex;gap:16px;height:100%;padding:24px 12% 96px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;outline:0}
#car figure{flex:0 0 100%;min-width:0;min-height:0;margin:0;display:grid;grid-template:minmax(0,1fr)/minmax(0,1fr);place-items:center;scroll-snap-align:center;opacity:.35;transform:scale(.9);transition:opacity .3s var(--ease),transform .3s var(--ease)}
#car figure.on{opacity:1;transform:none}#car figure canvas{max-width:100%;max-height:100%;border-radius:12px}
#car [data-d]{position:absolute;top:calc(50% - 54px);left:12px;display:grid;place-items:center;width:36px;height:36px;padding:0;border:0;border-radius:99px;background:#fbfbfbe6;color:var(--ink);transition:opacity .35s var(--ease),transform .35s var(--ease)}#car [data-d="1"]{left:auto;right:12px}#car [data-d]:hover{transform:scale(1.1)}#car [data-d]:disabled{opacity:0}#car [data-d] svg{width:20px}
#car .dots{position:absolute;bottom:60px;left:0;right:0;display:flex;justify-content:center;gap:6px}#car .dots button{width:6px;height:6px;padding:0;border:0;border-radius:99px;background:#fff5;transition:width .45s var(--ease),background-color .45s var(--ease)}#car .dots [aria-current=true]{width:20px;background:#fff}
@media(max-width:760px){#car .track{padding-top:8px;padding-bottom:64px}#car .dots{bottom:44px}#car [data-d]{top:calc(50% - 46px)}}
.att{position:relative;display:flex;align-items:flex-end;gap:8px;padding:0 6px 6px}.att:has(figure){padding-top:10px}
.stack{position:relative;height:56px;transition:width .45s var(--ease),margin .45s var(--ease)}
.stack figure{position:absolute;top:0;left:4px;margin:0;width:56px;height:56px;transform:translateX(calc(var(--i)*30px)) rotate(var(--r));transition:transform .45s var(--ease)}
.stack figure>div{width:100%;height:100%;animation:pop .45s var(--ease);transition:transform .45s var(--ease),opacity .35s var(--ease),filter .35s var(--ease)}
@keyframes pop{from{opacity:0;transform:translateY(10px) scale(.7)}}
.stack i,.stack canvas{position:absolute;inset:0;box-sizing:border-box;width:100%;height:100%;border-radius:10px;border:2px solid #fff;display:block}
.stack i{overflow:hidden;background:var(--soft);box-shadow:0 3px 10px #0b283333}.stack i::after{content:'';position:absolute;inset:0;background:linear-gradient(100deg,#0000 20%,#fffc 50%,#0000 80%);transform:translateX(-100%);animation:shimmer 1.2s cubic-bezier(.45,0,.55,1) infinite}@keyframes shimmer{to{transform:translateX(100%)}}
.stack i.failed::after{animation:none}
.stack canvas{object-fit:cover;box-shadow:0 3px 10px #0b283333;opacity:0;transition:opacity .45s var(--ease)}.stack .ready canvas{opacity:1}
.stack figure:hover,.stack figure:focus-within{z-index:2;transform:translateX(calc(var(--i)*30px))}
/* later cards step aside, so the lifted one never covers its neighbour */
.stack figure:hover~figure,.stack figure:focus-within~figure{transform:translateX(calc(var(--i)*30px + 28px)) rotate(var(--r))}
.stack:has(figure:not(:last-child):hover,figure:not(:last-child):focus-within){margin-right:28px}
.stack figure:hover>div,.stack figure:focus-within>div{transform:translateY(-6px) scale(1.14)}
.stack:hover figure:not(:hover)>div{filter:brightness(.75) saturate(.6);transform:scale(.94)}
.stack button{position:absolute;top:-7px;right:-7px;width:20px;height:20px;padding:0;border:0;border-radius:99px;background:var(--primary);color:#fff;font-size:14px;line-height:20px;opacity:0}
.stack figure:hover button,.stack button:focus-visible{opacity:1}@media(hover:none){.stack button{opacity:1}}
.stack figure.out{pointer-events:none}.stack figure.out>div{opacity:0;transform:translateY(12px) scale(.6)}
#dock .add{display:grid;place-items:center;flex:none;width:32px;height:32px;padding:0;background:none;border:1px dashed var(--line);border-radius:10px}
.att .add:hover:enabled{background:var(--subtle)}.add svg{width:20px;transition:transform .45s var(--ease)}.add:hover svg{transform:rotate(90deg)}
.add:disabled{opacity:.35}
.att::after{content:'Add up to 5 references of your idea';position:absolute;left:8px;right:8px;width:fit-content;bottom:calc(100% - 4px);padding:6px 10px;border-radius:8px;background:var(--primary);color:#fff;font-size:12px;line-height:16px;pointer-events:none;opacity:0;transform:translateY(4px);transition:opacity .3s var(--ease),transform .3s var(--ease);z-index:5}
.att:has(.add:disabled)::after{content:'You can add only 5 references at a time'}
.att:has(.add:hover,.add:focus-visible)::after{opacity:1;transform:none}
#pills{display:grid;grid-template-columns:54fr 80fr 54fr 82fr;gap:4px;margin-top:8px}.pill{position:relative;min-width:0}
.pill>button{width:100%;height:30px;padding:0 4px;border-radius:99px;font-size:12px;white-space:nowrap}.pill>button b{font-weight:600}
.menu{position:absolute;top:calc(100% + 6px);left:0;z-index:10;display:grid;min-width:100%;padding:4px;background:#fff;border:1px solid var(--line);border-radius:12px;box-shadow:0 12px 28px #0b283326;opacity:0;visibility:hidden;transform:translateY(-4px);transition:opacity .3s var(--ease),transform .3s var(--ease),visibility .3s}
.pill:last-child .menu{left:auto;right:0}
aside .pill button:active{transform:none}
.pill.open .menu{opacity:1;visibility:visible;transform:none}
.menu span{text-align:center;padding:4px 10px 6px;font-size:11px;color:var(--muted);white-space:nowrap}
.menu button{border:0;background:none;text-align:left;font-size:12px;height:30px;padding:0 10px;border-radius:8px}.menu button:hover{background:var(--opt-hover)}.menu button[aria-pressed=true]{background:var(--opt-on)}
@media(prefers-reduced-motion:reduce){#dock .go::before,#dock .go::after,.skel,#res button,.stack figure>div{animation:none}.stack i::after{animation:none}aside button,.stack,.stack figure,.stack figure>div,.menu,.add svg{transition:none}}
h1{margin:12px 16px 0}
#dock{flex:none;padding:12px 16px 14px;border-top:1px solid var(--line);background:#fbfbfb}#dock .go{margin-top:8px}
#ai{display:flex;flex-direction:column}#ai>*{flex:none}
#ai>h2{margin:0;justify-content:center}#ai:has(#res:empty):has(#hist[hidden])>h2{margin:auto 0}#ai:not(:has(#res:empty):has(#hist[hidden]))>h2{display:none}
.menu{top:auto;bottom:calc(100% + 6px);transform:translateY(4px)}
@media(max-width:700px){#dock{position:sticky;bottom:0;z-index:7;padding-bottom:calc(12px + env(safe-area-inset-bottom,0px))}#dock .cap{display:none}}
.box{position:relative}
#dock .go{position:absolute;right:6px;bottom:6px;width:32px;height:32px;margin:0;padding:0;border-radius:20px}
footer.float{position:absolute;z-index:12;display:block;padding:0;border:0;background:none}
footer.float #png{width:40px;height:40px;padding:0;background:var(--primary);color:#fbfbfb;border:1px solid #fbfbfb33;box-shadow:0 4px 14px #00000040;transition:scale .3s var(--ease),background-color .3s,border-color .3s}footer.float #png:hover{background:#000;scale:1.06}footer.float #png:active{scale:.95}footer.float .lbl{font-size:0;gap:0}footer.float .lbl svg{width:18px;height:18px}
#dock .go.cool{opacity:1}#dock .go .ring{width:22px;height:22px;rotate:-90deg;fill:none;stroke-width:2.5}
.ring circle{stroke:#fff4}.ring circle+circle{stroke:#fff;stroke-linecap:round;stroke-dasharray:1;animation:ring var(--t) linear both}@keyframes ring{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
#dock .go,footer.float #png,#car [data-d]{border-radius:10px}#dock .go,#dock .add{border-radius:8px}
footer.float #png .flow{display:none}footer.float #png .lbl svg{animation:none}
footer.float #png[aria-busy] .lbl{visibility:hidden}
footer.float #png[aria-busy]::after{content:'';position:absolute;inset:11px;border:2px solid #fff4;border-top-color:#fff;border-radius:50%;animation:spin .8s linear infinite}@keyframes spin{to{rotate:360deg}}
@media(prefers-reduced-motion:reduce){footer.float #png[aria-busy]::after{animation-duration:2.4s}}
.box textarea::-webkit-scrollbar{width:8px}.box textarea::-webkit-scrollbar-button{display:none}.box textarea::-webkit-scrollbar-track{margin:8px 0}
@supports not selector(::-webkit-scrollbar){.box textarea{scrollbar-width:thin;scrollbar-color:#8d999e transparent}}
</style>`);
  aside.insertAdjacentHTML('afterbegin', `<h1>Grainwave</h1><div id="tabs"><button data-tab="manual" aria-pressed="true">${manualIcon}Manual</button><button data-tab="ai" aria-pressed="false">${aiIcon}AI</button></div>`);
  manual.insertAdjacentHTML('afterend', `<div id="ai" hidden><h2>Describe your background</h2>
<p id="note" aria-live="polite"></p><div id="tags" hidden></div><div id="res"></div><div id="hist" hidden></div></div>`);
  // the prompt sits at the very bottom, where chat tools usually put it
  aside.insertAdjacentHTML('beforeend', `<div id="dock" hidden>
<div class="box"><textarea rows="2" aria-label="Describe your background" placeholder="Calm colours for a meditation app, with a bit of green"></textarea>
<div class="att"></div><button class="go" type="button" aria-label="Generate backgrounds" title="Generate backgrounds (Ctrl+Enter)"><span class="gl"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg></span></button></div><div id="need" role="alert"><p></p></div><div id="pills"></div><p class="cap">Your text and images are sent to Google Gemini.</p></div>`);
  const ai = aside.querySelector<HTMLElement>('#ai')!, dock = aside.querySelector<HTMLElement>('#dock')!, tags = ai.querySelector<HTMLElement>('#tags')!, res = ai.querySelector('#res')!;
  let stamp = '';
  let picked = false, chosen: Params | null = null, syncPills = () => {};
  const set: Settings = { ...current(), ratio:'Auto', n:'6' };
  const stage = document.querySelector<HTMLElement>('#stage')!, png = foot.querySelector<HTMLElement>('#png')!;
  let frame = 0;
  // The button rides on the image: it travels with the slide, fades out halfway and returns on the next one.
  const follow = () => {
    const track = document.querySelector<HTMLElement>('#car:not(.off) .track');
    let el: Element = document.querySelector('#frame')!, away = 0;
    if (track) {
      const mid = track.scrollLeft+track.clientWidth/2;
      let best = Infinity;
      for (const fig of track.children as HTMLCollectionOf<HTMLElement>) {
        const d = Math.abs(fig.offsetLeft+fig.offsetWidth/2-mid);
        if (d<best) { best = d; el = fig.querySelector('canvas')!; away = d/(fig.offsetWidth+16); }
      }
    }
    const a = el.getBoundingClientRect(), b = stage.getBoundingClientRect();
    foot.style.top = `${a.top-b.top+12}px`; foot.style.right = `${b.right-a.right+12}px`;
    png.style.opacity = String(Math.max(0, 1-away*2.4));
    png.style.pointerEvents = away>.2 ? 'none' : '';
    frame = requestAnimationFrame(follow);
  };
  const dockDownload = (on: boolean) => {
    cancelAnimationFrame(frame); foot.classList.toggle('float', on);
    if (on) { stage.append(foot); png.title = 'Download'; png.setAttribute('aria-label','Download'); follow(); }
    else { aside.insertBefore(foot, aside.querySelector('#dock')); foot.removeAttribute('style'); png.style.opacity = png.style.pointerEvents = ''; png.removeAttribute('title'); png.removeAttribute('aria-label'); }
  };
  // Warns before a search is made, not after it fails
  const checkGemini = async () => {
    let ok = false;
    try { ok = (await (await fetch('/api/status', { signal:AbortSignal.timeout(10000) })).json()).ok === true; } catch { /* offline or no server */ }
    let warn = document.querySelector<HTMLElement>('#gem');
    if (!warn) {
      warn = document.createElement('p'); warn.id = 'gem'; warn.setAttribute('role', 'alert');
      warn.textContent = 'Gemini is unavailable right now. Wait a minute, name at least two colours, or use Manual.';
      document.querySelector('#dock')!.prepend(warn);
    }
    warn.hidden = ok;
  };
  const tab = (name: string) => {
    if (name==='ai' && ai.hidden) { Object.assign(set, current()); syncPills(); }
    const moved = ai.hidden !== (name!=='ai');
    ai.hidden = dock.hidden = name!=='ai';
    document.body.classList.toggle('aimode', name==='ai');
    aside.querySelector<HTMLElement>('#tabs')!.dataset.on = name;
    if (name==='ai') { past.show(); checkGemini(); } else openPreview();
    if (name==='ai' && moved) openPreview(false);
    car.show(name==='ai' && location.hash===stamp);
    dockDownload(name==='ai');
    manual.hidden = name==='ai'; foot.hidden = name==='ai' && !picked;
    // the panel drifts in from the side of the tab that was picked
    if (moved && !matchMedia('(prefers-reduced-motion:reduce)').matches) (name==='ai' ? ai : manual).animate(
      [{ opacity:0, translate:`${name==='ai' ? 24 : -24}px 0` }, { opacity:1, translate:'0 0' }], { duration:520, easing:'cubic-bezier(.22,1,.36,1)' });
    aside.querySelectorAll<HTMLElement>('[data-tab]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tab===name)));
    remember();
  };
  aside.querySelector('#tabs')!.addEventListener('click', e => { const b=(e.target as Element).closest<HTMLElement>('[data-tab]'); if (b) tab(b.dataset.tab!); });
  let want: Want, R: ReturnType<typeof createRenderer> | undefined;
  let found: Match | null = null; // null means keyword rules
  let list: Params[] = [], total = 6, drawn = '6 Auto', later = 0;
  const made = new WeakMap<Params, Record<string, HTMLCanvasElement[]>>();
  const picture = (P: Params, ratio: string) => {
    const cache = made.get(P) || {}; made.set(P, cache);
    return cache[ratio] ||= [320, 1280].map(edge => {
      const [x,y] = ratio.split(':').map(Number), k = edge/Math.max(x,y), c = document.createElement('canvas');
      c.width = x*k; c.height = y*k; R!.draw(P,c.width,c.height); c.getContext('2d')!.drawImage(R!.canvas,0,0);
      return c;
    });
  };
  const show = (keep = false, quiet = false) => {
    R ||= createRenderer();
    const ratio = set.ratio==='Auto' ? want.ratio : set.ratio;
    res.innerHTML = '';
    const slides: HTMLCanvasElement[] = [];
    for (let i=0;i<total;i++) {
      const P = (keep && list[i]) || (list[i] = found ? fromGemini(found,i) : make(want,i)), b = document.createElement('button');
      const [c,big] = picture(P, ratio);
      b.title='Use this background'; b.setAttribute('aria-label',`Use option ${i+1}`); b.setAttribute('aria-pressed', String(P===chosen)); b.style.animationDelay=`${i*90}ms`; b.append(c);
      b.onclick = () => { openPreview(); car.go(i); choose(i); };
      slides.push(big);
      res.append(b);
    }
    const i = Math.max(0, chosen ? list.slice(0,total).indexOf(chosen) : 0);
    car.set(slides, i); choose(i, quiet); car.show(!ai.hidden);
  };
  const SIZE: Record<string,number> = { '8K':7680, '6K':6144, '4K':3840, '2K':2560, '1080p':1920, '720p':1280 };
  const use = (ratio: string) => apply(chosen!, ratio, SIZE[set.res] || 3840, set.fmt);
  // quiet: show the choice without overwriting what the manual controls hold
  const choose = (i: number, quiet = false) => {
    chosen = list[i]; picked = true; foot.hidden = false;
    if (!quiet) { use(set.ratio==='Auto' ? want.ratio : set.ratio); stamp = location.hash; }
    res.querySelectorAll('button').forEach((o,k) => o.setAttribute('aria-pressed', String(k===i)));
    remember();
  };
  const remember = () => {
    if (!chosen) return; // nothing picked yet, or a new generation is still running
    try {
      localStorage.setItem(LAST, JSON.stringify({ text:dock.querySelector('textarea')!.value, note:ai.querySelector('#note')!.firstChild?.textContent || '',
        want, found, list:list.slice(0,total), i:list.indexOf(chosen), set, stamp, tab:ai.hidden ? 'manual' : 'ai' }));
    } catch { /* storage full or blocked */ }
  };
  const car = createCarousel(i => { choose(i); });
  const past = initHistory(ai.querySelector<HTMLElement>('#hist')!, P => {
    R ||= createRenderer();
    const c = document.createElement('canvas'); c.width = c.height = 80;
    R.draw(P,80,80); c.getContext('2d')!.drawImage(R.canvas,0,0); return c;
  }, (e, i) => {
    if (go.classList.contains('busy')) return;
    dock.querySelector('textarea')!.value = e.text;
    want = structuredClone(e.want); found = e.found; list = e.list.slice(); total = list.length;
    set.n = String(total); syncPills(); drawn = `${set.n} ${set.ratio}`;
    chosen = list[i]; tags.hidden = true;
    note.textContent = found ? found.reading : e.text;
    openPreview(); show(true); car.go(i); choose(i);
    ai.querySelector('#res')!.scrollIntoView({ behavior:'smooth', block:'nearest' });
  });
  const select = (key: 'colour'|'mood'|'bright', name: string, options: string[]) =>
    `<label>${name}<select data-k="${key}">${options.map(o=>`<option${o===want[key]?' selected':''}>${o}</option>`).join('')}</select></label>`;
  dock.querySelector('textarea')!.addEventListener('focus', () => checkGemini());
  const go = dock.querySelector<HTMLButtonElement>('.go')!, note = ai.querySelector('#note')!;
  const files = initAttach(dock.querySelector<HTMLElement>('.att')!);
  syncPills = initPills(dock.querySelector<HTMLElement>('#pills')!, set, () => {
    const redraw = `${set.n} ${set.ratio}`!==drawn; drawn = `${set.n} ${set.ratio}`; total = Number(set.n);
    clearTimeout(later);
    later = window.setTimeout(() => {
    if (!res.querySelector('canvas') || go.classList.contains('busy')) return;
    if (!redraw) return choose(Math.max(0, list.indexOf(chosen!))); // quality and format don't change the artwork
    // fade out, rebuild, fade in
    const parts = [res, document.querySelector('#car .track')!];
    const out = parts.map(el => el.animate([{ opacity:1, transform:'none' }, { opacity:0, transform:'scale(.97)' }], { duration:180, easing:'cubic-bezier(.4,0,1,1)', fill:'forwards' }));
    out[0].finished.then(() => {
      show(true);
      requestAnimationFrame(() => parts.forEach((el,i) => { out[i].cancel(); el.animate([{ opacity:0, transform:'scale(.97)' }, { opacity:1, transform:'none' }], { duration:450, easing:'cubic-bezier(.22,1,.36,1)' }); }));
    });
    }, 320);
  });
  const box = dock.querySelector('textarea')!;
  const need = dock.querySelector<HTMLElement>('#need')!;
  const calm = () => { need.classList.remove('on'); box.parentElement!.classList.remove('ask'); };
  box.parentElement!.addEventListener('input', calm); box.addEventListener('input', () => remember()); box.parentElement!.addEventListener('change', calm);
  // One warning style for every problem with the box; it replays if it is already showing.
  const warn = (message: string) => {
    calm(); void need.offsetWidth;
    need.firstElementChild!.textContent = message;
    need.classList.add('on'); box.parentElement!.classList.add('ask');
    need.scrollIntoView({ block:'nearest', behavior:'smooth' });
  };
  box.parentElement!.addEventListener('warn', e => warn((e as CustomEvent<string>).detail));
  // Spacing requests keeps us under the server's 10 a minute limit.
  // Labels cross-fade, so no change of state ever snaps.
  const put = (html: string) => {
    const o: KeyframeAnimationOptions = { duration:matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 450, easing:'cubic-bezier(.45,0,.25,1)', fill:'both' };
    go.querySelectorAll<HTMLElement>(':scope>.gl').forEach(e => { e.animate([{ opacity:getComputedStyle(e).opacity, translate:getComputedStyle(e).translate }, { opacity:0, translate:'0 -10px' }], o).finished.then(() => e.remove()); });
    const n = document.createElement('span'); n.className='gl'; n.innerHTML=html; go.append(n);
    n.animate([{ opacity:0, translate:'0 10px' }, { opacity:1, translate:'0 0' }], o);
  };
  const cooldown = (s: number) => {
    go.classList.add('cool'); go.style.setProperty('--t', `${s}s`); go.setAttribute('aria-label', 'Please wait a moment');
    put('<svg class="ring" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="9" pathLength="1"/></svg>');
    setTimeout(() => { put(ARROW); go.disabled = false; go.classList.remove('cool'); go.setAttribute('aria-label', 'Generate backgrounds'); }, s*1000);
  };
  box.onkeydown = e => { if (e.key==='Enter' && (e.ctrlKey || e.metaKey) && !go.disabled) go.click(); };
  go.onclick = async () => {
    const text = dock.querySelector('textarea')!.value.trim(), shots = files();
    if (!text && !shots.length) {
      warn('Start with a few words or a reference image.'); box.focus(); return;
    }
    go.disabled = true; go.classList.add('busy'); list = []; note.textContent = 'Reading your request…';
    tags.hidden = true; res.innerHTML = '<div class="skel" style="--r:16/9"></div>'.repeat(total);
    const steps = [shots.length ? 'Studying your references…' : 'Reading your request…', 'Choosing colours…', 'Blending gradients…', 'Adding grain…'];
    const label = (t: string) => { note.textContent = t; };
    put('<span class="dots" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span>');
    let step = 0; label(steps[0]);
    const stopPill = startPill(go);
    const ticker = setInterval(() => { label(steps[++step]); if (step===steps.length-1) clearInterval(ticker); }, 1500);
    const guess = parse(text).want; want = guess; chosen = null;
    const tint = make(guess,0).cols!.split('-'); go.style.setProperty('--g', [...tint, ...tint, ...tint, tint[0]].map(c => '#'+c).join());
    const wait = startBlob(tint);
    let why = '';
    try {
      const body = JSON.stringify({ text, images: await Promise.all(shots.map(shrink)) });
      const ask = () => fetch('/api/match', { method:'POST', body, signal:AbortSignal.timeout(20000) });
      let r = await ask();
      if (r.status===502 || r.status===503) { await new Promise(ok => setTimeout(ok, 2500)); r = await ask(); } // one retry if Gemini is briefly busy
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.colours) throw new Error(d.error || `Request failed (${r.status})`);
      found = d;
    } catch (e) { found = null; why = (e as Error).message; }
    const own = typed(text);
    const offline = !found && own.length>1;
    if (offline) found = { colours:[0,1,2,3].map(i => own[i%own.length]), named:own, only:true, warp:1, soft:.5, grain:.1, ratio:'', reading:`Gemini is unavailable (${why}). Using only the colours you named.` };
    clearInterval(ticker); label('Almost ready…');
    await wait.finish(found?.colours);
    try {
      tags.hidden = !!found;
      if (offline) want = parse(text).want;
      if (found) { note.textContent = found.reading; note.append(Object.assign(document.createElement('small'), { textContent:'Pick one to use it. Fine-tune it in Manual any time.' })); }
      else {
        const out = parse(text);
        note.textContent = `Gemini is unavailable (${why}). Using keyword matching${out.found ? '.' : ', but nothing matched, so these are defaults.'}${shots.length ? ' Your reference images were not used.' : ''}`;
        tags.innerHTML = select('colour','Colour',['Auto',...Object.keys(HUES)]) + select('mood','Mood',Object.keys(MOODS)) + select('bright','Brightness',BRIGHT);
      }
      show(); past.add({ text, found, want, list:list.slice(0,total) }); await wait.close(); res.scrollIntoView({ behavior:'smooth', block:'nearest' });
    } catch (e) { note.textContent = `Couldn't draw the results: ${(e as Error).message}`; }
    if (document.querySelector('#wait')) await wait.close();
    stopPill(); go.classList.remove('busy'); cooldown(8);
  };
  tags.onchange = e => { const s=e.target as HTMLSelectElement; want[s.dataset.k as 'colour'] = s.value; want.avoid = want.avoid.filter(a => a!==want.colour); show(); };

  // Bring back the last session: prompt, previews, selection and tab
  try {
    const s = JSON.parse(localStorage.getItem(LAST) || 'null');
    if (!s?.list?.[s.i]) return;
    box.value = s.text; want = s.want; found = s.found; list = s.list; total = list.length;
    Object.assign(set, s.set); syncPills(); drawn = `${set.n} ${set.ratio}`;
    chosen = list[s.i]; stamp = s.stamp;
    note.textContent = s.note;
    if (found) note.append(Object.assign(document.createElement('small'), { textContent:'Pick one to use it. Fine-tune it in Manual any time.' }));
    else tags.innerHTML = select('colour','Colour',['Auto',...Object.keys(HUES)]) + select('mood','Mood',Object.keys(MOODS)) + select('bright','Brightness',BRIGHT);
    tags.hidden = !!found;
    const tabWas = s.tab; // show() saves again, so read it first
    show(true, !!opened && opened!==stamp);
    if (tabWas==='ai') tab('ai');
  } catch { localStorage.removeItem(LAST); }
}
