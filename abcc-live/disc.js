/* Opening an album opens its book with the CD sitting inside. Press the middle of the CD to play it, and press
   it again to pause. The same press works on the big CD on the player. Anywhere else on that CD still smudges it. */
(function(){
  const el = id => document.getElementById(id), disc = el('disc'), wrap = el('discWrap'), playBtn = el('playBtn'), modal = el('bookModal'), hub = el('bookHub'), say = el('bookDiscSay');
  let holding = false, waiting = false, loading = false, turn = 0, problem = '';
  const spinning = () => disc.classList.contains('spinning');
  const openAlbum = loadAlbum, insertSound = playInsertSound, startTrack = playCurrentTrack, pressPlay = playBtn.onclick;

  playInsertSound = function(){ if(!holding) insertSound(); };
  playCurrentTrack = async function(){
    if(holding){ waiting = true; return; }
    const fresh = waiting; waiting = false; problem = '';
    const mine = ++turn, slow = setTimeout(() => { loading = true; show(); }, 300);
    try { await startTrack(); } finally { clearTimeout(slow); if(mine === turn) loading = false; }
    if(mine !== turn) return;
    if(!spinning() || audioEl.src !== currentTrackObjectURL) problem = currentAlbum && (currentAlbum.tracks||[]).length ? "This song couldn't be loaded" : 'There are no tracks on this album';
    else if((fresh || currentTrackIdx === 0) && window.discPlayed) discPlayed();
    show();
  };
  loadAlbum = function(a, slot){
    audioEl.pause(); disc.classList.remove('spinning'); playBtn.textContent = '▶'; el('lcd').textContent = '00:00';
    turn++; loading = false; holding = true; waiting = false; problem = '';
    try { openAlbum(a, slot); } finally { holding = false; }
    if(waiting){ document.querySelector('.bookTabBtn[data-page="cover"]').click(); el('openBookBtn').click(); modal.querySelector('.bookInner').scrollTop = 0; }   // an empty case has no book to open
    el('openBookBtn').style.visibility = waiting ? '' : 'hidden';
    show();
  };
  el('openBookBtn').style.visibility = 'hidden';
  function toggle(){
    if(!currentAlbum) return;
    if(loading) return;
    if(waiting){ insertSound(); playCurrentTrack(); } else pressPlay();
    show();
  }
  playBtn.onclick = toggle; hub.onclick = toggle;

  function show(){
    document.querySelector('.player').classList.toggle('empty', !currentAlbum); // no arrows or timer until there's a CD in
    const on = spinning(); hub.classList.toggle('on', on); hub.setAttribute('aria-label', on ? 'Pause' : 'Play');
    el('playHint').textContent = loading ? 'Loading…' : on ? 'Press the middle of the CD to pause' : 'Press the middle of the CD to play';
    say.textContent = loading ? 'Loading the song…' : problem || (on ? 'Playing. Press the middle to pause' : 'Press the middle of the CD to play');
  }
  window.discSay = show; window.discWaiting = () => waiting;
  new MutationObserver(show).observe(disc, { attributes:true, attributeFilter:['class'] }); show();

  // the big CD on the player: its middle is a button too
  let from = null;
  const spot = e => e.changedTouches ? e.changedTouches[0] : e;
  const middle = p => { const r = wrap.getBoundingClientRect(); return Math.hypot(p.clientX - r.left - r.width/2, p.clientY - r.top - r.height/2) < r.width * .2; };
  const down = e => { const p = spot(e); from = middle(p) ? { x:p.clientX, y:p.clientY } : null; };
  const up = e => { if(from && middle(spot(e)) && e.target === disc) e.stopPropagation(); };
  ['mousedown','touchstart'].forEach(n => wrap.addEventListener(n, down, { capture:true, passive:true }));
  ['mouseup','touchend'].forEach(n => wrap.addEventListener(n, up, true));
  wrap.addEventListener('click', e => { if(from && middle(e) && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 8) toggle(); });
})();
