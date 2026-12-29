/* The CD tower: your cases stacked as spines down the left. Flick it and it runs round and round for ever.
   Tap a spine to pull that case out, then tap it again, or its cover, to open it. */
(function(){
  const grid = document.getElementById('shelfGrid'), view = document.getElementById('view-shelf'), ROW = 46;
  const box = document.createElement('div'); box.className = 'towerView';
  box.innerHTML = '<div class="tower" tabindex="0" role="listbox" aria-label="CD tower"><div class="stack"></div></div><div class="pulled" aria-live="polite"></div>';
  view.insertBefore(box, grid);
  const tower = box.firstChild, stack = tower.firstChild, pulled = box.lastChild;
  let byArtist = localStorage.getItem('abcc_tower_order') === 'artist';
  let slots = [], pool = [], pos = null, speed = 0, target = null, raf = 0, shown = -1, down = null;
  const mod = (n, m) => ((n % m) + m) % m, gone = a => a && (a.trulyGone || a.missingActive);
  const number = i => settings.roman ? romanize(i + 1) : i + 1;
  const art = (a, node) => { if(a && a.coverId && !gone(a)) resolveCoverURL(a.coverId).then(u => { if(u) node.style.backgroundImage = `url(${u})`; }); };

  function refresh(){
    const albums = getAlbums();
    if(byArtist){
      const groups = new Map();
      albums.forEach((a, i) => { if(!a) return; const name = (a.artist || 'Unknown').trim(), k = name.toLowerCase(); if(!groups.has(k)) groups.set(k, { name, list:[] }); groups.get(k).list.push({ a, i }); });
      slots = Array.from(groups.values()).sort((x, y) => x.name.localeCompare(y.name)).flatMap(g => [{ head:g.name, list:g.list }, ...g.list]);
      while(slots.length < 24) slots.push({ a:null });
    } else slots = Array.from({ length:Math.max(24, albums.length + 4) }, (_, i) => ({ a:albums[i] || null, i }));
    if(pos === null){ const want = currentAlbumSlot >= 0 ? currentAlbumSlot : albums.length - 1; pos = Math.max(0, slots.findIndex(s => s.a && s.i === want)) * ROW; }
    pool.forEach(p => p.k = null); shown = -1; draw();
  }
  function fill(p, i){
    const { a, head, list, i:no } = slots[i]; p.k = i;
    if(head){ p.className = 'spine head'; p.innerHTML = `<span>${esc(head)}</span><em>${list.length}</em>`; return; } p.className = 'spine' + (a ? ' full' : '') + (a && a.founder ? ' founder' : '') + (gone(a) ? ' gone' : '');
    p.innerHTML = `<u></u><span>${a ? esc(a.title) : ''}</span><em>${no === undefined ? '' : number(no)}</em>`; art(a, p.firstChild);
  }
  function draw(){
    const h = tower.clientHeight; if(!h || !slots.length) return;
    const need = Math.ceil(h / ROW) + 2;
    while(pool.length < need){ const p = document.createElement('div'); p.setAttribute('role','option'); stack.appendChild(p); pool.push(p); }
    const first = Math.floor((pos - h / 2) / ROW), mid = Math.round(pos / ROW);
    for(let n = 0; n < pool.length; n++){
      const row = first + n, p = pool[mod(row, pool.length)], i = mod(row, slots.length), y = row * ROW - pos + h / 2 - ROW / 2, d = Math.abs(y + ROW / 2 - h / 2) / (h / 2);
      if(p.k !== i) fill(p, i);
      p.row = row; const out = row === mid; p.classList.toggle('out', out); p.setAttribute('aria-selected', out);
      p.style.transform = `translate3d(${out ? 16 : 0}px,${y.toFixed(1)}px,0) scaleX(${(1 - d * d * .07).toFixed(3)})`; p.style.opacity = (1 - d * d * .62).toFixed(2);
    }
    const i = mod(mid, slots.length); if(i !== shown){ shown = i; show(i); }
  }
  function show(i){
    const { a, head, list, i:no } = slots[i];
    if(head){
      pulled.innerHTML = `<div class="fan">${list.slice(0, 4).map(() => '<i></i>').join('')}</div><b>${esc(head)}</b><small>${list.length} album${list.length === 1 ? '' : 's'}</small><button type="button" class="btn">Share discography</button><small role="status"></small>`;
      list.slice(0, 4).forEach((x, n) => art(x.a, pulled.firstChild.children[n]));
      pulled.querySelector('.btn').onclick = () => {
        const text = `${head} on Album Builder Cypher Codex\n` + list.map(x => `• ${x.a.title}${albumLink(x.a) ? '\n  ' + albumLink(x.a) : ''}`).join('\n') + (list.some(x => albumLink(x.a)) ? '' : `\n${location.origin}`), note = pulled.lastChild;
        if(navigator.share) navigator.share({ title:`${head}: discography`, text }).catch(() => {}); else navigator.clipboard.writeText(text).then(() => { note.textContent = 'Copied, ready to paste.'; }).catch(() => { note.textContent = "Couldn't copy it."; });
      };
      return;
    }
    pulled.innerHTML = a ? `<button type="button" class="case${a.founder ? ' founder' : ''}${gone(a) ? ' gone' : ''}" aria-label="Open ${esc(a.title)}"></button><b>${esc(a.title)}</b><small>${esc(a.artist || 'Unknown')}${a.isSingle ? ' · Single' : ''}</small>${a.copyOf ? `<small>Copy ${esc(a.copyIndex)}</small>` : ''}<button type="button" class="btn">${gone(a) ? 'Check the case' : 'Open'}</button>`
      : `<div class="case empty">${no === undefined ? '' : number(no)}</div><small>Empty slot</small>`;
    if(a){ art(a, pulled.firstChild); pulled.querySelectorAll('button').forEach(b => b.onclick = () => open(i)); }
  }
  function open(i){ if(slots[i].a) loadAlbum(slots[i].a, slots[i].i); }
  function step(){
    raf = 0;
    if(target !== null){ const d = target - pos; if(Math.abs(d) < .4){ pos = target; target = null; } else pos += d * .2; }
    else if(!down){ pos += speed; speed *= .95; if(Math.abs(speed) < .6){ speed = 0; target = Math.round(pos / ROW) * ROW; if(target === pos) target = null; } }
    draw(); if(target !== null || (speed && !down)) go();
  }
  const go = () => { raf = raf || requestAnimationFrame(step); };
  tower.addEventListener('pointerdown', e => { down = { y:e.clientY, pos, last:e.clientY, t:e.timeStamp, moved:false }; speed = 0; target = null; tower.setPointerCapture(e.pointerId); });
  tower.addEventListener('pointermove', e => {
    if(!down) return; if(Math.abs(e.clientY - down.y) > 6) down.moved = true;
    const dt = Math.max(1, e.timeStamp - down.t); speed = speed * .4 + (down.last - e.clientY) / dt * 16 * .6; down.last = e.clientY; down.t = e.timeStamp;
    pos = down.pos + down.y - e.clientY; draw();
  });
  const lift = e => {
    if(!down) return; const d = down; down = null;
    if(d.moved){ if(e.timeStamp - d.t > 90) speed = 0; if(!speed) speed = .01; return go(); }
    const row = Math.round((pos + e.clientY - tower.getBoundingClientRect().top - tower.clientHeight / 2) / ROW);
    if(row === Math.round(pos / ROW)) open(mod(row, slots.length)); else { target = row * ROW; go(); }
  };
  tower.addEventListener('pointerup', lift); tower.addEventListener('pointercancel', () => { down = null; speed = .01; go(); });
  tower.addEventListener('wheel', e => { e.preventDefault(); target = null; pos += e.deltaY; speed = .01; go(); }, { passive:false });
  tower.addEventListener('keydown', e => { const s = { ArrowDown:1, ArrowUp:-1 }[e.key]; if(s){ e.preventDefault(); target = (Math.round(pos / ROW) + s) * ROW; go(); } else if(e.key === 'Enter') open(mod(Math.round(pos / ROW), slots.length)); });
  const order = document.createElement('div'); order.className = 'towerOrder'; order.innerHTML = '<button type="button">In order</button><button type="button">By artist</button>'; box.appendChild(order);
  const mark = () => Array.from(order.children).forEach((b, n) => b.setAttribute('aria-pressed', (n === 1) === byArtist)); mark();
  Array.from(order.children).forEach((b, n) => b.onclick = () => { byArtist = n === 1; localStorage.setItem('abcc_tower_order', byArtist ? 'artist' : 'order'); mark(); pos = null; speed = 0; target = null; refresh(); });
  new MutationObserver(refresh).observe(grid, { childList:true });
  document.querySelectorAll('.navbtn').forEach(b => { if(b.dataset.view === 'shelf') b.addEventListener('click', () => requestAnimationFrame(refresh)); });
  addEventListener('resize', draw); refresh();
})();
