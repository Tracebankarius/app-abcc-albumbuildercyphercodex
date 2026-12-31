/* Sharing an album. It goes online once, gets its own link, and the link shows as the square front of the
   album anywhere it's posted. Tap that and the case opens and plays. Share and Become an Album Builder sit
   on every page of every album. */
(function(){
  const el = id => document.getElementById(id), GIFT = window.SHARED_ID, KEEP = '^share:([a-z0-9]{10}):(\\d+):(\\w+)$';
  const linkFor = id => location.origin + '/a/' + id, remote = new Map(), pulling = new Map();
  const call = async path => { const r = await fetch('/api/' + path); if(!r.ok) throw new Error('offline'); return r; };

  /* ---------- the two buttons that are always there ---------- */
  const bar = () => { const d = document.createElement('div'); d.className = 'albumBar'; d.innerHTML = '<button type="button" class="btn doShare">Share</button><button type="button" class="btn ghost doBuild">Become an Album Builder</button>'; d.children[0].onclick = () => openPanel(currentAlbum); d.children[1].onclick = build; return d; };
  function build(){
    el('sharePanel')?.remove(); el('giftCase')?.remove(); el('bookModal').classList.remove('show');
    if(el('app').style.display === 'none') enterApp();
    if(GIFT) history.replaceState(null, '', '/');
    document.querySelector('.branchBtn[data-branch="build"]').click();
  }
  document.querySelector('#bookModal .bookInner').appendChild(bar());
  const onPlayer = bar(); el('openBookBtn').parentElement.after(onPlayer);
  const upToDate = () => { onPlayer.style.visibility = currentAlbum && !currentAlbum.trulyGone ? '' : 'hidden'; }; upToDate();
  const openCase = loadAlbum; loadAlbum = function(a, slot){ openCase(a, slot); upToDate(); };

  /* ---------- the square front ---------- */
  async function squareFront(a){
    const c = document.createElement('canvas'); c.width = c.height = 1200; const x = c.getContext('2d'), img = new Image(); img.crossOrigin = 'anonymous';
    img.src = (a.coverId && await resolveCoverURL(a.coverId)) || ART_POOL[0];
    try{ await img.decode(); }catch(e){ img.src = ART_POOL[0]; await img.decode(); }
    const s = Math.min(img.naturalWidth, img.naturalHeight); x.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, 1200, 1200);
    let g = x.createLinearGradient(0, 0, 74, 0); g.addColorStop(0, 'rgba(8,12,24,.78)'); g.addColorStop(.3, 'rgba(235,245,255,.42)'); g.addColorStop(.42, 'rgba(8,12,24,.5)'); g.addColorStop(.85, 'rgba(235,245,255,.2)'); g.addColorStop(1, 'rgba(0,0,0,.35)'); x.fillStyle = g; x.fillRect(0, 0, 74, 1200);
    g = x.createLinearGradient(74, 0, 900, 900); g.addColorStop(0, 'rgba(255,255,255,.20)'); g.addColorStop(.34, 'rgba(255,255,255,.05)'); g.addColorStop(.345, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(74, 0, 1126, 1200);
    x.strokeStyle = a.founder ? '#ffcf5c' : 'rgba(225,240,255,.8)'; x.lineWidth = a.founder ? 14 : 6; x.strokeRect(x.lineWidth / 2, x.lineWidth / 2, 1200 - x.lineWidth, 1200 - x.lineWidth);
    return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('The cover could not be drawn.')), 'image/jpeg', .88));
  }

  /* ---------- putting an album online ---------- */
  async function putOnline(a, onStep){
    const files = [{ k:'front', blob:await squareFront(a), type:'image/jpeg' }], left = [];
    const add = async (k, id, type) => { const b = id && await idbGet(id); if(!b){ if(id && /^[ts]/.test(k)) throw new Error("Some of this album's audio isn't on this phone, so it can't be put online from here."); return; } files.push({ k, blob:b, type:b.type || type }); };
    if(a.coverId) await add('cover', a.coverId, 'image/jpeg');
    for(let i = 0; i < a.tracks.length; i++) await add('t' + i, a.tracks[i], 'audio/mpeg');
    for(let i = 0; i < (a.secretTracks || []).length; i++) await add('s' + i, a.secretTracks[i].fileId, 'audio/mpeg');
    for(let i = 0; i < (a.booklet || []).length; i++) await add('b' + i, a.booklet[i], 'image/jpeg');
    if(a.videoId){ const v = await idbGet(a.videoId), rest = files.reduce((n, f) => n + f.blob.size, 0); if(v && v.size <= 6e7 && rest + v.size <= 1.5e8) files.push({ k:'video', blob:v, type:v.type || 'video/mp4' }); else if(v) left.push('The music video was too big to go with it.'); }
    const meta = { title:a.title, artist:a.artist, notes:a.notes, lyrics:a.lyrics, trackNames:a.trackNames, clips:a.clips, secretPlays:(a.secretTracks || []).map(s => s.requiredPlays), founder:a.founder, isSingle:a.isSingle, first100:a.first100, badge:a.badge, mint:a.mint, buildNumber:a.buildNumber, createdAt:a.createdAt, mintTs:a.mintTs, albumHash:a.albumHash, marks:a.marks };
    const say = r => { throw new Error((r && r.data && r.data.error) || 'No connection just now. Nothing was shared. Try again in a moment.'); };
    const start = await apiCall('share-start', { license:localStorage.getItem('spindle_license') || undefined, id:a.shareKey ? a.shareId : undefined, key:a.shareKey, meta, files:files.map(f => ({ k:f.k, size:f.blob.size, type:f.type })) }, 20000);
    if(!start || !start.ok) say(start);
    const { id, key, piece } = start.data, total = files.reduce((n, f) => n + f.blob.size, 0), jobs = files.flatMap(f => Array.from({ length:Math.ceil(f.blob.size / piece) }, (_, i) => ({ k:f.k, i, data:f.blob.slice(i * piece, (i + 1) * piece) }))); let sent = 0;
    const work = async () => { for(let j; (j = jobs.shift()); ){
      for(let go = 1; ; go++){
        const r = await fetch(`/api/share-part?id=${id}&k=${j.k}&i=${j.i}`, { method:'POST', headers:{ 'content-type':'application/octet-stream', 'x-share-key':key }, body:j.data }).catch(() => null);
        if(r && r.ok) break; if(go >= 4) say(r && { data:await r.json().catch(() => null) }); await new Promise(z => setTimeout(z, go * 900));
      }
      sent += j.data.size; onStep(sent / total); } };
    await Promise.all([work(), work(), work()]);
    const done = await apiCall('share-done', { id, key }, 30000); if(!done || !done.ok) say(done);
    a.shareId = id; a.shareKey = key; a.shareStale = false; keepAlbum(a); return left.join(' ');
  }
  function keepAlbum(a){ const all = getAlbums(), i = all.findIndex(x => x && x.albumHash === a.albumHash && x.createdAt === a.createdAt && (x.copyIndex || 0) === (a.copyIndex || 0)); if(i >= 0){ Object.assign(all[i], { shareId:a.shareId, shareKey:a.shareKey, shareStale:a.shareStale }); saveAlbums(all); } }

  /* ---------- the share panel ---------- */
  const hands = a => { const u = linkFor(a.shareId), t = `${a.title}${a.artist ? ' by ' + a.artist : ''}`, E = encodeURIComponent; return [
    ['WhatsApp', `https://wa.me/?text=${E(t + ' ' + u)}`], ['Facebook', `https://www.facebook.com/sharer/sharer.php?u=${E(u)}`], ['X', `https://twitter.com/intent/tweet?text=${E(t)}&url=${E(u)}`],
    ['Telegram', `https://t.me/share/url?url=${E(u)}&text=${E(t)}`], ['Reddit', `https://www.reddit.com/submit?url=${E(u)}&title=${E(t)}`], ['Pinterest', `https://www.pinterest.com/pin/create/button/?url=${E(u)}&media=${E(u + '/cover.jpg')}&description=${E(t)}`],
    ['LinkedIn', `https://www.linkedin.com/sharing/share-offsite/?url=${E(u)}`], ['Text', `sms:?body=${E(t + ' ' + u)}`], ['Email', `mailto:?subject=${E(t)}&body=${E('I have a CD for you. Tap to open it:\n' + u)}`]]; };
  function openPanel(a){
    if(!a) return; el('sharePanel')?.remove();
    const p = document.createElement('div'); p.id = 'sharePanel'; p.innerHTML = `<div class="shareBox" role="dialog" aria-label="Share ${esc(a.title)}"><button type="button" class="shut" aria-label="Close">✕</button><img alt="Front cover of ${esc(a.title)}"><b>${esc(a.title)}</b><small>${esc(a.artist || '')}</small><div class="shareBody"></div></div>`;
    document.body.appendChild(p); const body = p.querySelector('.shareBody'); p.querySelector('.shut').onclick = () => p.remove(); p.onclick = e => { if(e.target === p) p.remove(); };
    const own = !!a.shareKey, online = !!a.shareId, member = !!localStorage.getItem('spindle_license'); let front = null;
    const getFront = async () => front = front || await squareFront(a); getFront().then(b => { p.querySelector('img').src = URL.createObjectURL(b); }).catch(() => {});
    const go = async () => {
      body.innerHTML = '<div class="bar"><i></i></div><p role="status">Getting it ready…</p>'; const fill = body.querySelector('i'), note = body.querySelector('p');
      try{ const extra = await putOnline(a, f => { fill.style.width = f * 100 + '%'; note.textContent = f < 1 ? `Putting it online: ${Math.round(f * 100)}%` : 'Nearly there…'; }); ready(extra); }
      catch(e){ first(e.message); }
    };
    function first(problem){
      if(!member){ body.innerHTML = '<p>Putting an album online comes with a membership, the same one that opens the Forge.</p>'; const b = document.createElement('button'); b.className = 'btn'; b.textContent = 'Become an Album Builder'; b.onclick = build; body.appendChild(b); return; }
      body.innerHTML = `${problem ? `<p class="bad" role="alert">${esc(problem)}</p>` : ''}<p>This puts the album online so anyone with the link can open it and play it. Only share music that's yours, or that you're allowed to share.</p><button type="button" class="btn">Put it online and share</button>`;
      body.querySelector('.btn').onclick = go;
    }
    function ready(extra){
      const u = linkFor(a.shareId), title = `${a.title}${a.artist ? ' by ' + a.artist : ''}`;
      body.innerHTML = `${extra ? `<p>${esc(extra)}</p>` : ''}${a.shareStale && own ? '<button type="button" class="btn ghost again">Update the online copy with your changes</button>' : ''}${navigator.share ? '<button type="button" class="btn native">Share</button>' : ''}
        <div class="hands">${hands(a).map(([n, h]) => `<a href="${esc(h)}" ${/^https/.test(h) ? 'target="_blank" rel="noopener"' : ''}>${n}</a>`).join('')}<button type="button" class="copy">Copy link</button><button type="button" class="pic">Save picture</button></div>
        <p class="linkLine">${esc(u.replace(/^https?:\/\//, ''))}</p><p role="status" class="shareNote">For Instagram, TikTok or Snapchat, use Share, or save the picture and paste the link.</p>${own ? '<button type="button" class="off">Take it offline</button>' : ''}`;
      const note = body.querySelector('.shareNote');
      if(navigator.share) body.querySelector('.native').onclick = () => navigator.share({ title, text:title, url:u }).catch(() => {});
      body.querySelector('.copy').onclick = () => navigator.clipboard.writeText(u).then(() => { note.textContent = 'Link copied.'; }).catch(() => { note.textContent = "Couldn't copy it. Press and hold the link above."; });
      body.querySelector('.pic').onclick = async () => { const l = document.createElement('a'); l.href = URL.createObjectURL(await getFront()); l.download = `${a.title.replace(/[^\p{L}\p{N}]+/gu, ' ').trim() || 'album'}.jpg`; l.click(); note.textContent = 'Picture saved.'; };
      const again = body.querySelector('.again'); if(again) again.onclick = go;
      const off = body.querySelector('.off'); if(off) off.onclick = async () => {
        if(off.dataset.sure !== '1'){ off.dataset.sure = '1'; off.textContent = 'Tap again to take it offline. The link stops working'; return; }
        const r = await apiCall('share-stop', { id:a.shareId, key:a.shareKey }, 20000); if(!r || !r.ok){ note.textContent = "Couldn't take it offline just now. Try again."; return; }
        a.shareId = a.shareKey = null; a.shareStale = false; keepAlbum(a); first();
      };
    }
    a.shareId ? ready() : first();
    if(online && !own){ const r = document.createElement('button'); r.type = 'button'; r.className = 'report'; r.textContent = 'Report this album'; r.onclick = () => reportAlbum(a); p.querySelector('.shareBox').appendChild(r); }
  }
  window.shareAlbum = openPanel;
  window.albumLink = a => a.shareId ? linkFor(a.shareId) : '';

  /* ---------- files of an album that lives online ---------- */
  const localGet = idbGet;
  async function pull(ref){
    const [, id, ver, k] = new RegExp(KEEP).exec(ref);
    if(!remote.has(id)) remote.set(id, (await call('share-get?id=' + id)).json());
    const info = await remote.get(id), f = info.files[k]; if(!f || String(info.ver) !== ver) return null;
    const parts = await Promise.all(Array.from({ length:f.parts }, async (_, i) => (await call(`share-file?id=${id}&v=${ver}&k=${k}&i=${i}`)).arrayBuffer()));
    return new Blob(parts, { type:f.type });
  }
  idbGet = async function(id){
    const hit = await localGet(id); if(hit || !new RegExp(KEEP).test(id || '')) return hit;
    if(!pulling.has(id)) pulling.set(id, pull(id).catch(() => { pulling.delete(id); return null; }));
    return pulling.get(id);
  };
  window.isOnline = id => new RegExp(KEEP).test(id || '');

  /* ---------- Red's list in the dev dashboard ---------- */
  const contestList = renderContestAdmin;
  renderContestAdmin = async function(u, p){ await contestList(u, p); await sharesAdmin(u, p); window.fartAdmin && fartAdmin(); };
  async function sharesAdmin(u, p){
    const frame = el('devDashFrame'); if(!frame) return; let box = el('devShares');
    if(!box){ box = document.createElement('div'); box.id = 'devShares'; box.style.cssText = 'background:rgba(8,10,20,.8);border:1px solid #2e4a5c;border-radius:12px;padding:14px;margin-bottom:14px;'; frame.insertBefore(box, el('devCodesBox').previousElementSibling); }
    const head = '<h3 style="margin:0 0 8px;font-size:14px;color:#3fd0ff;">Albums online</h3>', r = await apiCall('dev-share-list', { u, p }, 9000);
    if(!r || !r.ok){ box.innerHTML = head + 'Could not load.'; return; }
    const all = r.data.albums; box.innerHTML = head + (all.length ? `<p style="opacity:.65;font-size:12px;">${all.length} online, ${(all.reduce((n, x) => n + x.size, 0) / 1e6).toFixed(0)} MB</p>` : '<p style="opacity:.6;font-size:12px;">No albums online yet.</p>') + all.map(x => `<div style="border-top:1px solid #1d2d38;margin-top:8px;padding-top:8px;font-size:13px;"><b>${esc(x.title)}</b> ${esc(x.artist)}<div style="opacity:.65;font-size:11px;">${new Date(x.ts).toLocaleString()} · ${(x.size / 1e6).toFixed(1)} MB</div><a href="/a/${esc(x.id)}" target="_blank" rel="noopener" style="color:#3fd0ff;">Open</a> <button data-id="${esc(x.id)}" style="${G_B2}margin-left:8px;">Take down</button></div>`).join('');
    const list = document.createElement('div'); list.append(...box.childNodes); box.append(list); reportsAdmin(u, p, box);
    list.querySelectorAll('button').forEach(b => b.onclick = async () => { if(b.dataset.sure !== '1'){ b.dataset.sure = '1'; b.textContent = 'Tap again to take it down for good'; return; } b.disabled = true; await apiCall('dev-share-stop', { u, p, id:b.dataset.id }, 20000); sharesAdmin(u, p); });
  }

  /* ---------- someone has opened a link: the square front, then the case ---------- */
  if(!GIFT) return;
  document.body.classList.add('gift'); maybeShowTutorial = () => {}; maybeFlashParody = () => {}; const borrow = maybeTriggerBorrow; maybeTriggerBorrow = () => { if(currentAlbumSlot >= 0) borrow(); };
  const g = document.createElement('div'); g.id = 'giftCase'; g.innerHTML = '<p role="status">Fetching your CD…</p>'; document.body.appendChild(g);
  const gone = () => { g.innerHTML = "<p>This album isn't online any more.</p>"; const b = document.createElement('button'); b.className = 'btn'; b.textContent = 'Become an Album Builder'; b.onclick = build; g.appendChild(b); };
  (async () => {
    let info; try{ remote.set(GIFT, (await call('share-get?id=' + GIFT)).json()); info = await remote.get(GIFT); }catch(e){ return gone(); }
    const m = info.meta, ref = k => `share:${info.id}:${info.ver}:${k}`, has = k => !!info.files[k], nth = (c, n) => Array.from({ length:n }, (_, i) => c + i).filter(has).map(ref);
    const a = { ...m, coverId:has('cover') ? ref('cover') : null, tracks:nth('t', 13), booklet:nth('b', 8), secretTracks:nth('s', 3).map((fileId, i) => ({ fileId, requiredPlays:m.secretPlays[i] || 1 })), videoId:has('video') ? ref('video') : null, shareId:info.id, copyCount:0, cleanPlays:0, fingerprints:[], scratches:0 };
    g.innerHTML = `<button type="button" class="lid" aria-label="Open ${esc(m.title)}"><span class="under"></span><img src="/a/${info.id}/cover.jpg?v=${info.ver}" alt="Front cover of ${esc(m.title)}"></button><b>${esc(m.title)}</b><small>${esc(m.artist)}</small><p>Tap the cover to open it</p>`;
    const b = bar(); b.children[0].onclick = () => openPanel(a); g.appendChild(b); const rep = document.createElement('button'); rep.type = 'button'; rep.className = 'report'; rep.textContent = 'Report this album'; rep.onclick = () => reportAlbum(a); g.appendChild(rep);
    g.querySelector('.lid').onclick = e => {
      if(g.classList.contains('open')) return; g.classList.add('open'); playSnap();
      if(audioEl.paused){ // two silent seconds, cut off when the case opens: lets the song start later on an iPhone
        const b = new DataView(new ArrayBuffer(16044)), w = (o, t) => [...t].forEach((c, n) => b.setUint8(o + n, c.charCodeAt(0)));
        w(0, 'RIFF'); b.setUint32(4, 16036, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 8000, true); b.setUint32(28, 8000, true); b.setUint16(32, 1, true); b.setUint16(34, 8, true); w(36, 'data'); b.setUint32(40, 16000, true); for(let n = 44; n < 16044; n++) b.setUint8(n, 128);
        audioEl.src = URL.createObjectURL(new Blob([b.buffer], { type:'audio/wav' })); audioEl.play().catch(() => {});
      }
      idbGet(a.tracks[0]);
      setTimeout(() => { enterApp(); loadAlbum(a, -1); g.remove(); }, settings.reduceMotion ? 60 : 900);
    };
    const copy = el('copyDiscBtn'), press = copy.onclick; copy.textContent = 'Keep a Copy'; el('submitCoverBtn').style.display = 'none';
    copy.onclick = async () => {
      if(currentAlbumSlot >= 0) return press();
      const all = [a.coverId, a.videoId, ...a.tracks, ...a.booklet, ...a.secretTracks.map(s => s.fileId)].filter(Boolean); copy.disabled = true;
      try{ for(let i = 0; i < all.length; i++){ copy.textContent = `Saving ${i + 1} of ${all.length}`; const f = await idbGet(all[i]); if(!f) throw 0; await idbPut(all[i], f); } await press(); copy.textContent = 'Kept in your Tower'; }
      catch(e){ copy.textContent = 'Could not save it. Try again'; copy.disabled = false; }
    };
  })();
})();
