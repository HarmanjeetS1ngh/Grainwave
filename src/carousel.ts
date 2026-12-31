// Results on the stage as a swipeable carousel. The centred slide is the selected background.
export function createCarousel(select: (i: number) => void) {
  const el = document.createElement('div');
  el.id = 'car'; el.className = 'off';
  const arrow = (d: number, label: string, path: string) => `<button data-d="${d}" aria-label="${label}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="${path}"/></svg></button>`;
  el.innerHTML = `<div class="track" tabindex="0" aria-label="Generated backgrounds"></div>${arrow(-1,'Previous','M15 6l-6 6 6 6')}${arrow(1,'Next','M9 6l6 6-6 6')}<div class="dots"></div>`;
  document.querySelector('#stage')!.append(el);
  const track = el.querySelector<HTMLElement>('.track')!, dots = el.querySelector<HTMLElement>('.dots')!;
  let at = -1;
  const slides = () => [...track.children] as HTMLElement[];
  const left = (s: HTMLElement) => s.offsetLeft+s.offsetWidth/2-track.clientWidth/2;
  const mark = (i: number) => {
    at = i;
    slides().forEach((s,k) => s.classList.toggle('on', k===i));
    [...dots.children].forEach((d,k) => d.setAttribute('aria-current', String(k===i)));
    el.querySelectorAll<HTMLButtonElement>('[data-d]').forEach(b => b.disabled = !slides()[i+Number(b.dataset.d)]);
  };
  let raf = 0;
  const stop = () => { cancelAnimationFrame(raf); raf = 0; track.style.scrollSnapType = ''; };
  // our own short ease-out tween: the browser's smooth scroll is too slow and can't be tuned
  const go = (i: number, ms = 280, done?: () => void) => {
    const s = slides()[i]; if (!s) return;
    stop(); clearTimeout(timer);
    const from = track.scrollLeft, to = left(s), start = performance.now();
    if (!ms || matchMedia('(prefers-reduced-motion:reduce)').matches) { track.scrollLeft = to; done?.(); return; }
    track.style.scrollSnapType = 'none';
    const step = (now: number) => {
      const p = Math.min(1, Math.max(0, now-start)/ms);
      track.scrollLeft = from+(to-from)*(1-(1-p)**3);
      if (p<1) raf = requestAnimationFrame(step); else { stop(); done?.(); }
    };
    raf = requestAnimationFrame(step);
  };
  const jump = (i: number) => { if (slides()[i]) { mark(i); go(i, 280, () => select(i)); } };
  track.onpointerdown = track.onwheel = stop; // a swipe takes over at once
  let timer = 0;
  track.onscroll = () => {
    clearTimeout(timer);
    if (raf) return;
    timer = window.setTimeout(() => {
      const d = slides().map(s => Math.abs(left(s)-track.scrollLeft)), i = d.indexOf(Math.min(...d));
      if (i>=0 && i!==at) { mark(i); select(i); }
    }, 90);
  };
  el.onclick = e => {
    const t = e.target as Element, b = t.closest<HTMLElement>('[data-d],[data-i]'), s = t.closest('figure');
    if (b) jump(b.dataset.d ? at+Number(b.dataset.d) : Number(b.dataset.i));
    else if (s) jump(slides().indexOf(s));
  };
  document.addEventListener('keydown', e => {
    const d = e.key==='ArrowRight' ? 1 : e.key==='ArrowLeft' ? -1 : 0;
    if (!d || el.classList.contains('off') || document.querySelector('#wait') || e.altKey || e.ctrlKey || e.metaKey || (e.target as Element).matches('input,textarea,select')) return;
    e.preventDefault(); jump(at+d);
  });
  return {
    set(canvases: HTMLCanvasElement[], i: number) {
      track.replaceChildren(...canvases.map(c => { const f = document.createElement('figure'); f.append(c); return f; }));
      dots.innerHTML = canvases.map((_,k) => `<button data-i="${k}" aria-label="Background ${k+1}"></button>`).join('');
      el.style.transition = 'none'; el.classList.remove('off'); mark(i); go(i, 0);
      void el.offsetWidth; el.style.transition = '';
    },
    go(i: number) { el.classList.remove('off'); mark(i); go(i); },
    show(on: boolean) { el.classList.toggle('off', !on || !track.children.length); },
    clear() { track.replaceChildren(); el.classList.add('off'); },
  };
}
