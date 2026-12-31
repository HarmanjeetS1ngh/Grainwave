// Output settings as pills with dropdown menus.
import { roll } from './roll';
export type Settings = { res: string; ratio: string; fmt: string; n: string };
const OPTS: Record<keyof Settings, [string, [string,string][]]> = {
  res: ['Quality', [['1080p','1080p'],['2K','2K'],['4K','4K'],['6K','6K'],['8K','8K']]],
  ratio: ['Ratio', [['Auto','Auto'],['16:9','16:9'],['4:3','4:3'],['1:1','1:1'],['9:16','9:16'],['3:4','3:4']]],
  fmt: ['Format', [['webp','WEBP'],['png','PNG'],['jpg','JPG']]],
  n: ['Variants', ['1','2','3','4','5','6'].map(v => [v, v] as [string,string])],
};
export function initPills(host: HTMLElement, value: Settings, change: () => void) {
  const keys = Object.keys(OPTS) as (keyof Settings)[];
  host.innerHTML = keys.map(k => `<div class="pill" data-k="${k}"><button aria-haspopup="true" aria-expanded="false"></button><div class="menu"><span>${OPTS[k][0]}</span>${OPTS[k][1].map(([v,t]) => `<button data-v="${v}">${t}</button>`).join('')}</div></div>`).join('');
  const sync = () => host.querySelectorAll<HTMLElement>('.pill').forEach(p => {
    const k = p.dataset.k as keyof Settings;
    // value-only labels keep all four pills on one line
    const text = OPTS[k][1].find(o => o[0]===value[k])?.[1] ?? value[k];
    const label = k==='ratio' && text==='Auto' ? 'Auto ratio' : k==='n' ? `${text} ${text==='1' ? 'variant' : 'variants'}` : text;
    const btn = p.firstElementChild as HTMLElement;
    roll(btn, label);
    p.querySelectorAll<HTMLElement>('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v===value[k])));
  });
  const close = (except?: Element) => host.querySelectorAll('.pill').forEach(p => { if (p!==except) { p.classList.remove('open'); p.firstElementChild!.setAttribute('aria-expanded','false'); } });
  host.onclick = e => {
    const b = (e.target as Element).closest('button'); if (!b) return;
    const p = b.closest<HTMLElement>('.pill')!;
    if (b.dataset.v) { value[p.dataset.k as keyof Settings] = b.dataset.v; sync(); close(); change(); (p.firstElementChild as HTMLElement).focus(); }
    else { close(p); b.setAttribute('aria-expanded', String(p.classList.toggle('open'))); }
  };
  document.addEventListener('click', e => { if (!host.contains(e.target as Node)) close(); });
  host.onkeydown = e => { if (e.key==='Escape') close(); };
  sync();
  return sync;
}
