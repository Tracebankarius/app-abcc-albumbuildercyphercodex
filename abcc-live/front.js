/* The player begins with the album's front cover, a square as wide as the screen. Tap it and the case opens with the CD
   inside; the middle of the CD plays it. Once it has played, the CD itself is what you see here. */
(function(){
  const wrap = document.getElementById('discWrap'), player = wrap.closest('.player'), now = document.getElementById('nowPlaying');
  const front = document.createElement('button'); front.type = 'button'; front.id = 'playerFront'; front.hidden = true; wrap.appendChild(front);
  let drawn = null, asked = 0;
  const pick = () => { // the album in the player, or the newest one in the Tower if none is out yet
    if(currentAlbum) return { a:currentAlbum, i:currentAlbumSlot };
    const all = getAlbums(); for(let i = all.length - 1; i >= 0; i--) if(all[i] && !all[i].trulyGone && !all[i].missingActive) return { a:all[i], i };
    return null;
  };
  function look(){
    const p = pick(), on = !!p && (!currentAlbum || discWaiting());
    player.classList.toggle('unopened', on); front.hidden = !on; if(!on) return;
    front.setAttribute('aria-label', `Open ${p.a.title}`); if(!currentAlbum) now.textContent = `${p.a.title} — ${p.a.artist || 'Unknown'}`;
    document.getElementById('playHint').textContent = 'Tap the cover to open it';
    const id = p.a.coverId || ART_POOL[0]; if(drawn === id) return; drawn = id; const mine = ++asked;
    if(!p.a.coverId){ front.style.backgroundImage = `url(${ART_POOL[0]})`; return; }
    resolveCoverURL(p.a.coverId).then(u => { if(mine === asked) front.style.backgroundImage = `url(${u || ART_POOL[0]})`; });
  }
  // touches on the cover belong to the cover, not to the CD underneath it
  ['mousedown', 'mouseup', 'touchstart', 'touchend', 'pointerdown', 'pointerup'].forEach(n => front.addEventListener(n, e => e.stopPropagation(), { passive:true }));
  front.onclick = e => { e.stopPropagation(); const p = pick(); if(!p) return; if(currentAlbum) document.getElementById('openBookBtn').click(); else loadAlbum(p.a, p.i); look(); };
  const say = discSay; window.discSay = () => { say(); look(); };
  const save = saveAlbums; saveAlbums = function(x){ const r = save(x); look(); return r; };
  new MutationObserver(look).observe(document.getElementById('disc'), { attributes:true, attributeFilter:['class'] });
  document.querySelectorAll('.navbtn').forEach(b => b.addEventListener('click', look)); document.getElementById('bookClose').addEventListener('click', () => setTimeout(look, 0));
  look();
})();
