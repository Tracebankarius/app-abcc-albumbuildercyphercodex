/* The CD tower: a wheel of CD spines. Flick it and it runs round and round for ever. The one in the middle comes forward,
   bigger, over the ones above and below it, and its artwork fills the width of the screen behind. Select leaves only the
   case, in front of the stars; tap that and it opens. */
(function(){
  const grid = document.getElementById('shelfGrid'), view = document.getElementById('view-shelf'), ROW = 46;
  const box = document.createElement('div'); box.className = 'towerView';
  box.innerHTML = '<div class="towerArt" aria-hidden="true"></div><div class="tower" tabindex="0" role="listbox" aria-label="CD tower"><div class="stack"></div></div><div class="pulled" aria-live="polite"></div>';
  view.insertBefore(box, grid);
  const behind = box.firstChild, tower = behind.nextSibling, stack = tower.firstChild, pulled = box.lastChild;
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
    const R = h * .52, step = ROW / R, need = Math.ceil(2.7 / step) + 2; // the spines sit round a wheel, seen from the front
    while(pool.length < need){ const p = document.createElement('div'); p.setAttribute('role','option'); stack.appendChild(p); pool.push(p); }
    behind.style.top = tower.offsetTop + h / 2 + 'px';
    const mid = Math.round(pos / ROW), first = mid - (pool.length >> 1);
    for(let n = 0; n < pool.length; n++){
      const row = first + n, p = pool[mod(row, pool.length)], i = mod(row, slots.length), off = row - pos / ROW, turn = off * step, near = Math.max(0, 1 - Math.abs(off));
      if(p.k !== i) fill(p, i);
      p.row = row; const out = row === mid, lift = near * near * (3 - 2 * near), c = Math.cos(Math.min(1.5, Math.abs(turn)));
      p.classList.toggle('out', out); p.setAttribute('aria-selected', out); p.style.zIndex = 200 - Math.round(Math.abs(off) * 2);
      p.style.visibility = Math.abs(turn) > 1.35 ? 'hidden' : '';
      p.style.transform = `translate3d(0,${(h / 2 - 21 + R * Math.sin(Math.max(-1.5, Math.min(1.5, turn)))).toFixed(1)}px,0) scale(${((.78 + .22 * c) * (1 + .3 * lift)).toFixed(3)},${((.14 + .86 * c) * (1 + .38 * lift)).toFixed(3)})`; p.style.opacity = (.16 + .84 * c).toFixed(2);
    }
    const i = mod(mid, slots.length); if(i !== shown){ shown = i; show(i); }
  }
  function show(i){
    const { a, head, list, i:no } = slots[i];
    if(head){
      backdrop(list[0].a); pulled.innerHTML = `<b>${esc(head)}</b><small>${list.length} album${list.length === 1 ? '' : 's'}</small><button type="button" class="btn">Share discography</button><small role="status"></small>`;
      pulled.querySelector('.btn').onclick = () => {
        const text = `${head} on Album Builder Cypher Codex\n` + list.map(x => `• ${x.a.title}${albumLink(x.a) ? '\n  ' + albumLink(x.a) : ''}`).join('\n') + (list.some(x => albumLink(x.a)) ? '' : `\n${location.origin}`), note = pulled.lastChild;
        if(navigator.share) navigator.share({ title:`${head}: discography`, text }).catch(() => {}); else navigator.clipboard.writeText(text).then(() => { note.textContent = 'Copied, ready to paste.'; }).catch(() => { note.textContent = "Couldn't copy it."; });
      };
      return;
    }
    backdrop(a);
    pulled.innerHTML = a ? `<b>${esc(a.title)}</b><small>${esc(a.artist || 'Unknown')}${a.isSingle ? ' · Single' : ''}${a.copyOf ? ` · Copy ${esc(a.copyIndex)}` : ''}</small><button type="button" class="btn">${gone(a) ? 'Check the case' : 'Select'}</button>` : '<small>Empty slot</small>';
    if(a) pulled.querySelector('button').onclick = () => open(i);
  }
  let wanted = 0;
  function backdrop(a){ // the artwork of the one in the middle, as wide as the screen
    const mine = ++wanted; if(!a || gone(a)){ behind.classList.remove('on'); return; }
    (a.coverId ? resolveCoverURL(a.coverId) : Promise.resolve(ART_POOL[0])).then(u => { if(mine !== wanted) return; behind.style.backgroundImage = `url(${u || ART_POOL[0]})`; behind.classList.add('on'); });
  }
  function open(i){ const s = slots[i]; if(!s.a) return; if(gone(s.a)) loadAlbum(s.a, s.i); else caseFront(s.a, s.i); }
  // only the case, in front of the stars
  function caseFront(a, no){
    document.getElementById('caseFront')?.remove(); const o = document.createElement('div'); o.id = 'caseFront'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', a.title);
    o.innerHTML = '<canvas aria-hidden="true"></canvas><button type="button" class="back" aria-label="Back to the Tower">‹</button><div class="mark brandmark">~∆B€€°~</div><i class="pin"></i><small>tap to open</small><button type="button" class="front"></button><small>tap to open</small><i class="pin"></i><div class="whole brandmark">~∆lbumβuildɛr€yphɛr€○dɛx~</div>';
    document.body.appendChild(o); const pic = o.querySelector('.front'), sky = o.firstChild, k = Math.min(2, devicePixelRatio || 1); pic.setAttribute('aria-label', `Open ${a.title}`); pic.style.backgroundImage = behind.style.backgroundImage || `url(${ART_POOL[0]})`;
    if(a.coverId) resolveCoverURL(a.coverId).then(u => { if(u) pic.style.backgroundImage = `url(${u})`; });
    sky.width = innerWidth * k; sky.height = innerHeight * k; const x = sky.getContext('2d');
    for(let n = 0; n < 240; n++){ const big = Math.random() ** 6; x.globalAlpha = .25 + Math.random() * .75; x.fillStyle = ['#fff', '#bfe3ff', '#ffe7b0'][n % 3]; x.beginPath(); x.arc(Math.random() * sky.width, Math.random() * sky.height, (.4 + big * 1.7) * k, 0, 7); x.fill(); }
    const shut = () => { removeEventListener('keydown', key); o.remove(); }, key = e => { if(e.key === 'Escape') shut(); }; addEventListener('keydown', key);
    o.querySelector('.back').onclick = shut; pic.onclick = () => { shut(); loadAlbum(a, no); }; pic.focus({ preventScroll:true });
  }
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
    const h = tower.clientHeight, R = h * .52, y = e.clientY - tower.getBoundingClientRect().top - h / 2, near = Math.abs(y) < 32;
    const row = near ? Math.round(pos / ROW) : Math.round(pos / ROW + Math.asin(Math.max(-1, Math.min(1, y / R))) / (ROW / R));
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
