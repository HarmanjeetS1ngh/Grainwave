// Attached screenshots as a fanned stack of cards. The hovered card comes forward and can be removed.
const MAX = 5;
export function initAttach(host: HTMLElement) {
  host.innerHTML = `<div class="stack"></div><button type="button" class="add" aria-label="Add reference images"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button><input type="file" accept="image/*" multiple hidden aria-label="Reference images">`;
  const stack = host.querySelector<HTMLElement>('.stack')!, add = host.querySelector<HTMLButtonElement>('.add')!, input = host.querySelector('input')!;
  add.onclick = () => input.click();
  let items: { file: File; el: HTMLElement }[] = [];
  const layout = () => {
    items.forEach(({el},i) => { el.style.setProperty('--i', String(i)); el.style.setProperty('--r', `${(i-(items.length-1)/2)*6}deg`); });
    stack.style.width = items.length ? `${56+(items.length-1)*30+10}px` : '0px';
    add.disabled = items.length>=MAX;
  };
  const say = (t: string) => { host.dispatchEvent(new CustomEvent('warn', { bubbles:true, detail:t })); };
  // createImageBitmap can't read SVG, so it is left out.
  const usable = (f: File) => f.type.startsWith('image/') && f.type!=='image/svg+xml';
  // Large photos are decoded off the main thread into a small thumbnail, one at a time, so the cards don't stutter
  let queue: Promise<unknown> = Promise.resolve();
  const thumb = (file: File, el: HTMLElement) => {
    queue = queue.then(async () => {
      if (!el.isConnected) return;
      const bmp = await createImageBitmap(file, { resizeWidth:160, resizeQuality:'medium' });
      const c = el.querySelector('canvas')!;
      c.width = bmp.width; c.height = bmp.height; c.getContext('2d')!.drawImage(bmp,0,0); bmp.close();
      el.classList.add('ready');
      setTimeout(() => el.querySelector('i')?.remove(), 500);
    }).catch(() => el.querySelector('i')?.classList.add('failed'));
  };
  const take = (picked: File[]) => {
    const extra = picked.length > MAX-items.length;
    for (const file of picked.slice(0, MAX-items.length)) {
      const el = document.createElement('figure');
      el.innerHTML = `<div><i></i><canvas></canvas><button aria-label="Remove image">×</button></div>`;
      el.querySelector('button')!.onclick = () => {
        items = items.filter(o => o.el!==el); el.classList.add('out'); layout();
        setTimeout(() => el.remove(), 350);
      };
      stack.append(el); items.push({ file, el }); thumb(file, el);
    }
    layout(); host.dispatchEvent(new Event('change', { bubbles:true })); // clears any earlier warning
    if (extra) say(`Only ${MAX} images can be added.`);
  };
  input.onchange = () => { take([...input.files!]); input.value = ''; };

  const box = host.parentElement!, shown = () => box.offsetParent!==null;
  // Ctrl+V anywhere in AI mode. Text pastes are left alone.
  document.addEventListener('paste', e => {
    const files = [...e.clipboardData?.files ?? []].filter(usable);
    if (shown() && files.length) { e.preventDefault(); take(files); }
  });
  const carries = (e: DragEvent) => ['Files','text/uri-list'].some(t => e.dataTransfer?.types.includes(t));
  box.addEventListener('dragover', e => { if (!carries(e)) return; e.preventDefault(); e.dataTransfer!.dropEffect = 'copy'; box.classList.add('drag'); });
  box.addEventListener('dragleave', e => { if (!box.contains(e.relatedTarget as Node)) box.classList.remove('drag'); });
  box.addEventListener('drop', async e => {
    box.classList.remove('drag');
    if (!carries(e)) return;
    e.preventDefault();
    const d = e.dataTransfer!, files = [...d.files].filter(usable);
    if (files.length) return take(files);
    if (d.files.length) return say('Only images can be added.');
    // Dragged from a web page: all we get is the address.
    const html = new DOMParser().parseFromString(d.getData('text/html'), 'text/html');
    const url = html.querySelector('img')?.src || d.getData('text/uri-list').split('\n')[0].trim();
    try {
      const blob = await (await fetch(url)).blob(), file = new File([blob], 'dropped', { type:blob.type });
      if (!usable(file)) throw 0;
      take([file]);
    } catch { say("That site doesn't allow dragging this image. Copy it and press Ctrl+V instead."); }
  });
  // A file dropped just outside the box shouldn't replace the page.
  for (const type of ['dragover','drop'] as const) window.addEventListener(type, e => {
    if (shown() && e.dataTransfer?.types.includes('Files') && !box.contains(e.target as Node)) { e.preventDefault(); e.dataTransfer.dropEffect = 'none'; }
  });
  layout();
  return () => items.map(o => o.file);
}
