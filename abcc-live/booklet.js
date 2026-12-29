/* The lyric booklet, the clip spots and the track names inside an album's book. */
const MAX_PICS = 8;
async function shrinkPicture(file, most){
  const src = URL.createObjectURL(file);
  try{
    const img = new Image(); img.src = src; await img.decode();
    const k = Math.min(1, most / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('unreadable picture')), 'image/jpeg', .86));
  } finally { URL.revokeObjectURL(src); }
}
async function keepPictures(files){ const ids = []; for(const f of files){ const id = genMediaId('page'); await idbPut(id, await shrinkPicture(f, 1500)); ids.push(id); } return ids; }
const cleanName = n => n.replace(/\.[^.]+$/, '').replace(/_+/g, ' ').replace(/^\d{1,2}[\s.\-]+/, '').trim().slice(0, 120);
const trackName = (a, i) => (a.trackNames && a.trackNames[i]) || `Track ${i + 1}`;
const clipLink = v => { try{ const u = new URL(/^https?:/i.test(v.trim()) ? v.trim() : 'https://' + v.trim()); return /\./.test(u.hostname) ? u.href.replace(/^http:/, 'https:') : ''; }catch(e){ return ''; } };
const tubeId = u => (/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/.exec(u) || [])[1];

(function(){
  const el = id => document.getElementById(id), mine = () => currentAlbumSlot >= 0;
  const changed = () => { if(currentAlbum.shareId) currentAlbum.shareStale = true; persistAlbum(currentAlbum, currentAlbumSlot); window.shareChanged && shareChanged(); };

  function playClip(url){
    if(!audioEl.paused) el('playBtn').onclick();
    const id = tubeId(url); if(!id){ window.open(url, '_blank', 'noopener'); return; }
    const o = document.createElement('div'); o.className = 'clipOverlay';
    o.innerHTML = `<button type="button" class="btn ghost">Close Clip</button><iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1" title="Film clip" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe><a href="${esc(url)}" target="_blank" rel="noopener">Open it on YouTube</a>`;
    o.firstChild.onclick = () => o.remove(); document.body.appendChild(o);
  }
  function tracks(a){
    const rows = el('bp-tracks').querySelectorAll('.trackRow:not(.secret)');
    rows.forEach((row, i) => {
      const clip = (a.clips || [])[i];
      row.innerHTML = `<span>${i + 1}. ${esc(trackName(a, i))}</span><span class="clipSpot">${clip ? '<button type="button" class="mini">▶ Clip</button>' : ''}${mine() ? `<button type="button" class="clipAdd">${clip ? 'Change' : '+ Add clip'}</button>` : ''}</span>`;
      if(clip) row.querySelector('.mini').onclick = () => playClip(clip);
      if(mine()) row.querySelector('.clipAdd').onclick = () => {
        row.innerHTML = `<form class="clipForm"><input type="text" inputmode="url" aria-label="Clip link for ${esc(trackName(a, i))}" placeholder="Paste a YouTube or video link" value="${esc(clip || '')}"><button class="mini">Save</button></form>`;
        const f = row.firstChild, box = f.firstChild; box.focus();
        f.onsubmit = e => { e.preventDefault(); const v = box.value.trim() ? clipLink(box.value) : ''; if(box.value.trim() && !v){ box.value = ''; box.placeholder = "That isn't a link. Try again"; return; }
          a.clips = Array.from({ length:a.tracks.length }, (_, n) => n === i ? v : (a.clips || [])[n] || ''); changed(); tracks(a); };
      };
    });
  }

  function booklet(a){
    const box = el('bp-lyrics'), pics = a.booklet || [], words = (a.lyrics || []).map((l, i) => l ? { name:trackName(a, i), l } : null).filter(Boolean);
    const pages = [`<div class="page front"><img data-id="${esc(a.coverId || '')}" src="${ART_POOL[0]}" alt=""><b>${esc(a.title)}</b><small>${esc(a.artist || '')}</small></div>`];
    for(let i = 0; i < Math.max(words.length, pics.length); i++){
      if(words[i]) pages.push(`<div class="page words"><b>${esc(words[i].name)}</b><p>${esc(words[i].l)}</p></div>`);
      if(pics[i]) pages.push(`<div class="page pic"><img data-id="${esc(pics[i])}" alt="Booklet picture ${i + 1}">${mine() ? `<button type="button" class="clipAdd" data-drop="${i}">Remove</button>` : ''}</div>`);
    }
    if(pages.length === 1) pages.push(`<div class="page words"><b>Blank pages</b><p>${mine() ? 'No lyrics were added when this was pressed. You can still add pictures.' : 'No lyrics or pictures in this one.'}</p></div>`);
    box.innerHTML = `<div class="booklet in"><div class="leaves" tabindex="0" aria-label="Lyric booklet">${pages.join('')}</div><button type="button" class="btn pull">Pull out the booklet</button>
      <div class="turnBar"><button type="button" aria-label="Previous page">‹</button><span role="status"></span><button type="button" aria-label="Next page">›</button></div></div>
      ${mine() && pics.length < MAX_PICS ? '<label class="btn ghost addPics">+ Add pictures<input type="file" accept="image/*" multiple hidden></label><p class="picNote" role="status"></p>' : ''}`;
    box.querySelectorAll('img[data-id]').forEach(im => { if(im.dataset.id) resolveCoverURL(im.dataset.id).then(u => { if(u) im.src = u; }); });
    const wrap = box.firstChild, leaves = wrap.firstChild, bar = wrap.querySelector('.turnBar'), count = bar.children[1];
    const at = () => Math.round(leaves.scrollLeft / leaves.clientWidth), say = () => { count.textContent = `${at() + 1} of ${pages.length}`; bar.children[0].disabled = at() === 0; bar.children[2].disabled = at() >= pages.length - 1; };
    const turn = n => leaves.scrollTo({ left:n * leaves.clientWidth, behavior:settings.reduceMotion ? 'auto' : 'smooth' });
    leaves.onscroll = say; bar.children[0].onclick = () => turn(at() - 1); bar.children[2].onclick = () => turn(at() + 1);
    wrap.querySelector('.pull').onclick = () => { wrap.classList.replace('in', 'out'); say(); setTimeout(() => turn(1), settings.reduceMotion ? 0 : 520); };
    box.querySelectorAll('[data-drop]').forEach(b => b.onclick = () => { a.booklet.splice(+b.dataset.drop, 1); changed(); booklet(a); });
    const add = box.querySelector('.addPics input');
    if(add) add.onchange = async () => {
      const note = box.querySelector('.picNote'); note.textContent = 'Adding…';
      try{ a.booklet = pics.concat(await keepPictures(Array.from(add.files).slice(0, MAX_PICS - pics.length))); changed(); booklet(a); }
      catch(e){ note.textContent = "One of those pictures couldn't be read. Try a different one."; }
    };
  }
  const oldBook = renderBook;
  renderBook = async function(a){ await oldBook(a); if(a !== currentAlbum) return; tracks(a); booklet(a); };
})();
