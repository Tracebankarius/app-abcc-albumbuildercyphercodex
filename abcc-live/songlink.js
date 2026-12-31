/* A song from a link: paste it, tick the box, and it joins the tracks in the Forge.
   Also the report form on albums that are online, and the reports in the dev dashboard. */
(function(){
  const el = id => document.getElementById(id), files = el('trackFile'), url = el('songUrl'), ok = el('songAllowed'), go = el('songGet'), note = el('songNote'), linked = el('songList');
  const songs = []; let picked = [];
  const typed = () => new Map([...document.querySelectorAll('#lyricsFields .lyricRow')].map(r => [r.file, [...r.querySelectorAll('input,textarea')].map(i => i.value)]));
  const draw = files.onchange;
  function show(){
    const keep = typed(), box = new DataTransfer(); [...picked, ...songs].slice(0, 13).forEach(f => box.items.add(f)); files.files = box.files;
    const list = [...picked, ...songs].slice(0, 13); draw({ target:files });
    document.querySelectorAll('#lyricsFields .lyricRow').forEach((r, n) => { r.file = list[n]; const was = keep.get(list[n]); if(was) r.querySelectorAll('input,textarea').forEach((i, k) => { i.value = was[k]; }); });
    linked.innerHTML = songs.map((f, n) => `<li><span>${esc(f.name.replace(/\.\w+$/, ''))} <small>${(f.size / 1e6).toFixed(1)} MB</small></span><button type="button" class="mini" data-n="${n}">Remove</button></li>`).join('');
    linked.querySelectorAll('button').forEach(b => b.onclick = () => { songs.splice(+b.dataset.n, 1); show(); });
  }
  files.onchange = () => { picked = [...files.files]; show(); };
  const again = resetFormat; resetFormat = window.resetFormat = () => { again(); songs.length = 0; picked = []; url.value = ''; ok.checked = false; note.textContent = ''; linked.innerHTML = ''; };

  async function fetchSong(link){
    const parts = []; let type = 'audio/mpeg', name = 'Song.mp3', from = 0, pass;
    for(;;){
      let r = null;
      for(let go = 1; go <= 3 && !r; go++){ r = await fetch('/api/song-link', { method:'POST', headers:{ 'content-type':'application/json' }, body:JSON.stringify({ url:link, allowed:true, from, pass }) }).catch(() => null); if(r && r.status >= 502) r = null; if(!r) await new Promise(z => setTimeout(z, go * 900)); }
      if(!r) throw new Error('No connection just now. Try again in a moment.');
      if(!r.ok){ const e = await r.json().catch(() => null); throw new Error((e && e.error) || "That song couldn't be fetched."); }
      if(!from){ pass = r.headers.get('x-song-pass') || ''; type = r.headers.get('x-song-type') || type; name = decodeURIComponent(r.headers.get('x-song-name') || name); }
      const b = await r.arrayBuffer(), size = +r.headers.get('x-song-size'); parts.push(b); from += b.byteLength;
      if(r.headers.get('x-song-last') === '1') break;
      if(from >= 6e7) throw new Error('That song is over 60 MB, which is too big.');
      note.textContent = size ? `Fetching: ${Math.round(from / size * 100)}%` : `Fetching: ${(from / 1e6).toFixed(0)} MB`;
    }
    return new File(parts, name, { type });
  }
  go.onclick = async () => {
    const link = url.value.trim();
    if(!link){ note.textContent = 'Paste the link to the song first.'; url.focus(); return; }
    if(!ok.checked){ note.textContent = "Tick the box to say you're allowed to download this song."; ok.focus(); return; }
    if(picked.length + songs.length >= 13){ note.textContent = 'A CD holds 13 tracks, and you have 13.'; return; }
    go.disabled = true; note.textContent = 'Fetching the song…';
    try{ const f = await fetchSong(link); songs.push(f); show(); url.value = ''; ok.checked = false; note.textContent = `Added “${f.name.replace(/\.\w+$/, '')}” to your tracks.`; }
    catch(e){ note.textContent = e.message; }
    go.disabled = false;
  };
  url.onkeydown = e => { if(e.key === 'Enter'){ e.preventDefault(); go.click(); } };

  /* ---------- reporting an album that's online ---------- */
  window.reportAlbum = a => {
    const p = document.createElement('div'); p.className = 'reportPanel'; p.innerHTML = `<form class="shareBox" role="dialog" aria-label="Report ${esc(a.title)}"><button type="button" class="shut" aria-label="Close">✕</button><b>Report this album</b><small>${esc(a.title)}</small><div class="shareBody"><p>If a song here is yours and shouldn't be, or something else is wrong, tell us and we'll look at it.</p><label>What's wrong?<textarea rows="4" maxlength="1000" required></textarea></label><label>Your email, if you'd like an answer<input type="email" maxlength="120" autocomplete="email"></label><button class="btn">Send report</button><p role="status"></p></div></form>`;
    document.body.appendChild(p); const f = p.firstChild, say = f.querySelector('[role=status]'), send = f.querySelector('.btn'); p.querySelector('.shut').onclick = () => p.remove(); p.onclick = e => { if(e.target === p) p.remove(); };
    f.onsubmit = async e => {
      e.preventDefault(); send.disabled = true; say.textContent = 'Sending…';
      const r = await apiCall('share-report', { id:a.shareId, why:f.querySelector('textarea').value, contact:f.querySelector('input').value }, 15000);
      if(r && r.ok){ f.querySelector('.shareBody').innerHTML = '<p role="status">Thank you. Your report has been sent.</p>'; return; }
      say.textContent = (r && r.data && r.data.error) || "It couldn't be sent just now. Try again."; send.disabled = false;
    };
  };

  /* ---------- the reports in the dev dashboard ---------- */
  window.reportsAdmin = async (u, p, box, act = 'dev-report-list', rid) => {
    let d = box.querySelector('.reports'); if(!d){ d = document.createElement('div'); d.className = 'reports'; box.prepend(d); }
    const r = await apiCall(act, { u, p, rid }, 9000), all = (r && r.ok && r.data.reports) || [];
    d.innerHTML = `<h3 style="margin:0 0 8px;font-size:14px;color:#ffcf5c;">Reports${all.length ? ` (${all.length})` : ''}</h3>` + (r && r.ok ? '' : '<p>Could not load.</p>') + (all.length ? '' : '<p style="opacity:.6;font-size:12px;">No reports.</p>') + all.map(x => `<div style="border:1px solid #ffcf5c;border-radius:10px;margin-bottom:10px;padding:10px;font-size:13px;"><b>${esc(x.title)}</b> ${esc(x.artist)}<div style="opacity:.65;font-size:11px;">${new Date(x.ts).toLocaleString()}${x.live ? '' : ' (already offline)'}</div><p style="margin:6px 0;white-space:pre-wrap;overflow-wrap:anywhere;">${esc(x.why)}</p>${x.contact ? `<div>${esc(x.contact)}</div>` : ''}${x.live ? `<a href="/a/${esc(x.id)}" target="_blank" rel="noopener" style="color:#3fd0ff;">Open the album</a> ` : ''}<button data-rid="${esc(x.rid)}" class="mini" style="margin-left:8px;">Done with this</button></div>`).join('');
    d.querySelectorAll('button').forEach(b => b.onclick = () => reportsAdmin(u, p, box, 'dev-report-clear', b.dataset.rid));
  };
})();
