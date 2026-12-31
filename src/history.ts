// Past generations, kept in this browser. Only the settings are stored; thumbnails are redrawn from them.
import type { Params } from './render';
export type Entry = { text: string; found: any; want: any; list: Params[] };
const KEY = 'grainwave-history', MAX = 10;
export const load = (): Entry[] => { try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
const save = (v: Entry[]) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* storage full or blocked */ } };
const EASE = 'cubic-bezier(.22,1,.36,1)';
const time = (ms: number) => matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : ms;

const SOFT = 'cubic-bezier(.32,.72,0,1)', GLIDE = 'cubic-bezier(.5,0,.2,1)', FOLD = 'cubic-bezier(.45,0,.15,1)';
// Rows and images move with transform and opacity only, so the compositor can run them at the display's refresh rate
const REST = { transform:'translate3d(0,0,0) scale(1)', opacity:1 }, FLOWN = { transform:'translate3d(56px,-10px,0) scale(.4)', opacity:0 };
const lag = (i: number) => Math.min(i*60, 240);
/** A whole row winds up slightly, then whooshes off to the side (or flies back in) */
const sweep = (row: HTMLElement, opening: boolean, i: number) => {
  const home = { transform:'translate3d(0,0,0)', opacity:1 }, away = { transform:`translate3d(${row.offsetWidth + 32}px,0,0)`, opacity:0 };
  // Each half of the exit eases on its own, so the row comes to rest before it turns around
  return row.animate(opening ? [away, home] : [
    { ...home, easing:'cubic-bezier(.33,0,.67,1)' },
    { transform:'translate3d(-10px,0,0)', opacity:1, offset:.24, easing:GLIDE },
    away,
  ], { duration:time(opening ? 600 : 560), delay:time((opening ? 80 : 0) + lag(i)), easing:opening ? SOFT : 'linear', fill:opening ? 'backwards' : 'forwards' });
};
/** Collapses an element to nothing, or grows it back, so the content below glides instead of jumping */
const fold = (el: HTMLElement, opening: boolean, delay = 0) => {
  el.style.overflow = 'hidden';
  const s = getComputedStyle(el);
  const full = { height:`${el.getBoundingClientRect().height}px`, marginTop:s.marginTop, paddingTop:s.paddingTop, borderTopWidth:s.borderTopWidth, opacity:1 };
  const none = { height:'0px', marginTop:'0px', paddingTop:'0px', borderTopWidth:'0px', opacity:0 };
  const a = el.animate(opening ? [none, full] : [full, none], { duration:time(520), delay:time(delay), easing:opening ? SOFT : FOLD, fill:opening ? 'backwards' : 'forwards' });
  a.finished.then(() => { if (opening) el.style.overflow = ''; });
  return a;
};
/** Single images fling out of their row (or drop back in) */
const ripple = (list: HTMLElement[], opening: boolean) => list.map((b, i) =>
  b.animate(opening ? [FLOWN, REST] : [REST, FLOWN], { duration:time(opening ? 500 : 420), delay:time(lag(i)), easing:opening ? SOFT : GLIDE, fill:opening ? 'backwards' : 'forwards' }));

export function initHistory(host: HTMLElement, thumb: (P: Params) => HTMLCanvasElement, open: (e: Entry, i: number) => void) {
  let items = load(), drawn = false, picking = false, timer = 0;
  let undo: Entry[] | null = null;
  // Deletions made within 4 s of the previous one share a single Undo
  let batch = new Set<Params>(), last = 0, queue: Promise<unknown> = Promise.resolve();
  const enqueue = (job: () => unknown) => { queue = queue.then(job).catch(console.error); };
  const picked = new Set<Params>(), cache = new WeakMap<Params, HTMLCanvasElement>();
  const bar = document.createElement('div');
  bar.className = 'hbar'; bar.hidden = true; bar.setAttribute('role', 'status');
  bar.innerHTML = '<span></span><button type="button"></button>';
  host.closest('#ai')!.after(bar); // outside the scroller, so it stays in view
  const text = bar.querySelector('span')!, act = bar.querySelector('button')!;

  // The bar takes up space, so its height animates too and nothing around it jumps
  let exit: Animation | null = null;
  const slide = (opening: boolean) => {
    const s = getComputedStyle(bar);
    const full = { height:`${bar.offsetHeight}px`, paddingTop:s.paddingTop, paddingBottom:s.paddingBottom, marginBottom:s.marginBottom, opacity:1, translate:'0 0' };
    const none = { height:'0px', paddingTop:'0px', paddingBottom:'0px', marginBottom:'0px', opacity:0, translate:'0 8px' };
    bar.style.overflow = 'hidden';
    return bar.animate(opening ? [none, full] : [full, none], { duration:time(400), easing:'cubic-bezier(.4,0,.2,1)', fill:opening ? 'backwards' : 'forwards' });
  };

  const showBar = (message: string, label: string, run: () => void) => {
    text.textContent = message; act.textContent = label; act.onclick = run;
    const foot = document.querySelector<HTMLElement>('#dock:not([hidden])') || document.querySelector<HTMLElement>('aside footer');
    bar.style.bottom = `${12 + (matchMedia('(max-width:700px)').matches ? foot?.offsetHeight || 0 : 0)}px`;
    const closed = bar.hidden || !!exit;
    exit?.cancel(); exit = null;
    if (closed) { bar.hidden = false; slide(true); }
  };
  const hideBar = () => {
    clearTimeout(timer); undo = null;
    if (bar.hidden || exit) return;
    const a = exit = slide(false);
    a.onfinish = () => { bar.hidden = true; a.cancel(); exit = null; };
  };

  // Reflects the current selection without rebuilding any thumbnails
  const sync = () => {
    host.classList.toggle('picking', picking);
    const all = items.reduce((n, e) => n + e.list.length, 0);
    host.querySelector('.sel')!.textContent = picking ? 'Cancel' : 'Clear';
    const every = host.querySelector<HTMLElement>('.all')!;
    every.hidden = !picking; every.textContent = picked.size===all ? 'Select none' : 'Select all';
    host.querySelectorAll<HTMLElement>('section button.t').forEach(b => {
      if (picking) b.setAttribute('aria-pressed', String(picked.has((b as any).P))); else b.removeAttribute('aria-pressed');
    });
    if (!picking) { if (!undo) hideBar(); return; }
    showBar(!picked.size ? 'Tap images to delete' : picked.size===all ? 'All selected. Tap any to keep' : `${picked.size} selected`, 'Delete', () => remove(new Set(picked)));
    act.disabled = !picked.size;
  };
  const setPicking = (on: boolean) => { if (on) clearTimeout(timer); else hideBar(); picking = on; picked.clear(); if (on) items.forEach(e => e.list.forEach(P => picked.add(P))); act.disabled = false; sync(); };
  const toggle = (list: Params[]) => {
    const on = !list.every(P => picked.has(P));
    list.forEach(P => on ? picked.add(P) : picked.delete(P)); sync();
  };

  const draw = () => {
    drawn = true; host.hidden = !items.length;
    host.innerHTML = '<header><h2>History</h2><button type="button" class="all"></button><button type="button" class="sel"></button></header>';
    host.querySelector<HTMLElement>('.sel')!.onclick = () => setPicking(!picking);
    host.querySelector<HTMLElement>('.all')!.onclick = () => toggle(items.flatMap(e => e.list));
    for (const e of items) {
      const row = document.createElement('section'), head = document.createElement('div'), label = document.createElement('p'), strip = document.createElement('div'), bin = document.createElement('button');
      head.className = 'head'; strip.className = 'strip';
      label.textContent = label.title = e.text || 'From reference images';
      label.onclick = () => { if (picking) toggle(e.list); };
      bin.type = 'button'; bin.className = 'bin'; bin.textContent = 'Delete'; bin.setAttribute('aria-label', `Delete all images of ${label.textContent}`);
      bin.onclick = () => remove(new Set(e.list));
      e.list.forEach((P, i) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 't'; (b as any).P = P;
        b.setAttribute('aria-label', `Option ${i+1} of ${label.textContent}`);
        let c = cache.get(P); if (!c) cache.set(P, c = thumb(P));
        b.append(c); b.onclick = () => picking ? toggle([P]) : open(e, e.list.indexOf(P)); strip.append(b);
      });
      head.append(label, bin); row.append(head, strip); (row as any).E = e; host.append(row);
    }
    sync();
  };

  // Fades out the chosen images, then slides everything else into the gap
  // Quick clicks wait their turn instead of being dropped
  const remove = (chosen: Set<Params>) => { const at = performance.now(); enqueue(() => run(chosen, at)); };
  const run = async (chosen: Set<Params>, at: number) => {
    const gone = new Set(items.flatMap(e => e.list).filter(P => chosen.has(P)));
    if (!gone.size) return;
    const merge = !!undo && at - last <= 4000, previous = undo;
    last = at;
    const before = items, rows = [...host.querySelectorAll<HTMLElement>('section')];
    const leaving = rows.flatMap(row => {
      const e: Entry = (row as any).E;
      if (e.list.every(P => gone.has(P))) return [row];
      return [...row.querySelectorAll<HTMLElement>('button.t')].filter(b => gone.has((b as any).P));
    });
    const emptied = leaving.filter(el => el.tagName==='SECTION'), everything = emptied.length===rows.length;
    const thumbs = leaving.filter(el => el.tagName!=='SECTION');
    host.classList.remove('picking'); // stop the jiggle so it doesn't fight the exit
    const sweeps = emptied.map((row, i) => sweep(row, false, i));
    const folds = everything ? [fold(host, false, lag(rows.length-1) + 300)] : emptied.map((row, i) => fold(row, false, lag(i) + 300));
    await Promise.all([...sweeps, ...ripple(thumbs, false), ...folds].map(a => a.finished));
    const stay = [...host.querySelectorAll<HTMLElement>('section .head, section button.t')].filter(el => !leaving.some(l => l.contains(el)));
    const from = stay.map(el => el.getBoundingClientRect());
    items = [];
    for (const e of before) {
      const list = e.list.filter(P => !gone.has(P));
      const row = rows.find(r => (r as any).E===e)!;
      if (!list.length) { row.remove(); continue; }
      const next = { ...e, list };
      (row as any).E = next;
      row.querySelectorAll<HTMLButtonElement>('button.t').forEach(b => {
        if (gone.has((b as any).P)) b.remove();
        else b.onclick = () => picking ? toggle([(b as any).P]) : open(next, next.list.indexOf((b as any).P));
      });
      row.querySelector('p')!.onclick = () => { if (picking) toggle(next.list); };
      row.querySelector<HTMLElement>('.bin')!.onclick = () => remove(new Set(next.list));
      items.push(next);
    }
    stay.forEach((el, k) => {
      const to = el.getBoundingClientRect(), x = from[k].left - to.left, y = from[k].top - to.top;
      if (x || y) el.animate([{ translate:`${x}px ${y}px` }, { translate:'0 0' }], { duration:time(520), easing:EASE });
    });
    save(items);
    picking = false; picked.clear(); act.disabled = false;
    clearTimeout(timer);
    undo = merge ? previous! : before;
    batch = new Set(merge ? [...batch, ...gone] : gone);
    host.hidden = !items.length; sync();
    if (everything) { folds[0].cancel(); host.style.overflow = ''; }
    showBar(`${batch.size} ${batch.size===1 ? 'image' : 'images'} deleted`, 'Undo', () => enqueue(() => {
      if (!undo) return;
      const gone = batch, everything = !items.length;
      items = undo; save(items); hideBar(); draw();
      if (everything) fold(host, true);
      let n = 0;
      host.querySelectorAll<HTMLElement>('section').forEach(row => {
        const list: Params[] = (row as any).E.list;
        if (list.every(P => gone.has(P))) { if (!everything) fold(row, true); sweep(row, true, n++); }
        else ripple([...row.querySelectorAll<HTMLElement>('button.t')].filter(b => gone.has((b as any).P)), true);
      });
    }));
    timer = window.setTimeout(hideBar, 4600);
  };

  document.addEventListener('keydown', e => { if (e.key==='Escape' && picking) setPicking(false); });
  return {
    show() { if (!drawn) draw(); },
    add(e: Entry) { hideBar(); picking = false; picked.clear(); act.disabled = false; items = [e, ...items].slice(0, MAX); save(items); draw(); },
  };
}
