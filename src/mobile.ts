// Phone and touch behaviour: a closable preview, and press feedback in place of hover.
const EASE = 'cubic-bezier(.22,1,.36,1)';
const style = document.createElement('style');
style.textContent = `#shut{display:none}
@media(max-width:700px){
body #stage{transition:height .6s ${EASE},padding .6s ${EASE},opacity .45s ${EASE},visibility 0s}
body #car{inset:auto 0 0;height:42svh}
body.noprev #stage{height:0;padding-bottom:0;opacity:0;visibility:hidden;transition:height .6s ${EASE},padding .6s ${EASE},opacity .45s ${EASE},visibility 0s .6s}
body.aimode #shut{display:grid;place-items:center;position:absolute;z-index:13;top:10px;left:10px;width:40px;height:40px;padding:0;border:1px solid #fbfbfb33;border-radius:10px;background:var(--primary);color:#fbfbfb;transition:scale .3s ${EASE}}
body #shut:active{scale:.92}
body textarea{font-size:16px}
body{min-height:100vh;min-height:100dvh}body aside{flex:1 0 auto}
body #tabs button{height:40px}
}
@media(hover:none){
button{-webkit-tap-highlight-color:transparent;touch-action:manipulation}
body #car [data-d]{display:none}
body #car .dots button{position:relative}body #car .dots button::after{content:'';position:absolute;inset:-12px -3px}
body #res button:active,body #hist button.t:active{transform:scale(.95)}
body .menu button{height:40px}body .menu button:active{background:var(--opt-hover)}
}
@media(prefers-reduced-motion:reduce){body #stage,body.noprev #stage{transition:none}}`;
document.head.append(style);

export const openPreview = (on = true) => { document.body.classList.toggle('noprev', !on); };

const shut = document.createElement('button');
shut.id = 'shut'; shut.type = 'button'; shut.setAttribute('aria-label', 'Close preview');
shut.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
shut.onclick = () => openPreview(false);
document.querySelector('#stage')!.append(shut);

// Touch screens leave :hover stuck after a tap, so those selectors are removed there
const strip = (sheet: any) => {
  for (let i = sheet.cssRules.length-1; i>=0; i--) {
    const rule = sheet.cssRules[i];
    if (rule.selectorText?.includes(':hover')) {
      const keep = rule.selectorText.split(/,(?![^(]*\))/).filter((s: string) => !s.includes(':hover'));
      if (keep.length) rule.selectorText = keep.join(','); else sheet.deleteRule(i);
    } else if (rule.cssRules) strip(rule);
  }
};
if (matchMedia('(hover:none)').matches) setTimeout(() => {
  for (const sheet of document.styleSheets) try { strip(sheet); } catch { /* cross-origin sheet */ }
});
