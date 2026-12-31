/** Changes a dropdown's label by rolling the old value out as the new one rolls in. */
export function roll(el: HTMLElement, html: string) {
  const old = [...el.children] as HTMLElement[], last = old[old.length-1];
  if (last?.dataset.h===html) return;
  const n = document.createElement('b'); n.dataset.h = html; n.innerHTML = html;
  el.classList.add('roll-text');
  if (!last) { el.textContent = ''; el.append(n); return; }
  if (last.textContent===n.textContent) { last.innerHTML = html; last.dataset.h = html; return; } // only the icon changed
  el.append(n);
  const o: KeyframeAnimationOptions = { duration:matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 520, easing:'cubic-bezier(.65,0,.15,1)', fill:'both' };
  old.forEach(e => { e.setAttribute('aria-hidden','true'); e.animate([{ opacity:getComputedStyle(e).opacity, translate:getComputedStyle(e).translate }, { opacity:0, translate:'0 -100%' }], o).finished.then(() => e.remove()); });
  n.animate([{ opacity:0, translate:'0 100%' }, { opacity:1, translate:'0 0' }], o);
}
