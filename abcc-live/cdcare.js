/* Looking after your CDs. Touch the face and you leave a fingerprint. Take the cloth from the corner and rub
   anywhere on the disc, 22.2 times back and forth, to clean it off. Play a disc three times with a print on it
   and that spot is scratched for good: the first songs are nearest the middle, so a scratch lands in the song at
   that distance out and skips there on every play, on every copy. A lost CD turns up face down in another case. */
(function(){
  const RUBS = 22.2, INNER = .40, el = id => document.getElementById(id);
  const tray = el('bookTray'), wrap = el('discWrap'), disc = el('disc'), hub = el('bookHub'), say = el('bookDiscSay');
  const faces = [];
  function face(host, size){
    const f = document.createElement('div'); f.className = 'face'; f.innerHTML = '<div class="turn"></div><div class="wipe" hidden></div>';
    host.appendChild(f); if(size) f.classList.add(size); faces.push(f); return f;
  }
  const bookFace = face(tray, 'inBook'), playFace = face(wrap, '');
  const cloths = [tray, el('view-player').querySelector('.player')].map(h => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'cloth'; b.setAttribute('aria-pressed', 'false');
    b.setAttribute('aria-label', 'Cleaning cloth'); b.innerHTML = '<i></i><span></span>'; h.appendChild(b); return b;
  });

  /* ----- where a mark sits on the disc: x and y run from -1 to 1 ----- */
  const place = p => { if(p.x === undefined){ p.x = (p.left + 13) / 50 - 1; p.y = (p.top + 13) / 50 - 1; } return p; };
  function tidy(a){
    a.fingerprints = (a.fingerprints || []).map(place); a.marks = a.marks || [];
    for(let i = a.scratches || 0; i > 0; i--) scratch(a, .45 + Math.random() * .5, Math.random() * 6.283);   // scratches from earlier builds
    a.scratches = 0; return a;
  }
  function scratch(a, r, ang){
    if(a.marks.length >= 40) return;
    const out = Math.min(.999, Math.max(0, (r - INNER) / (1 - INNER))) * Math.max(1, (a.tracks || []).length), track = Math.floor(out);
    a.marks.push({ r, ang, track, at: Math.min(.95, Math.max(.05, out - track)) });
  }
  let touch = null, lastPrint = 0;
  addFingerprint = function(a){
    if(clothOn) return;
    tidy(a); const now = Date.now(), here = touch && now - touch.t < 700;
    if(here && now - lastPrint < 700) return;                    // a phone reports one tap twice
    if(a.fingerprints.length >= 3) return;
    const r = INNER + .08 + Math.random() * .4, t = Math.random() * 6.283;
    a.fingerprints.push(here ? { x:touch.x, y:touch.y, tilt:touch.tilt, plays:0 } : { x:r * Math.cos(t), y:r * Math.sin(t), tilt:Math.random() * 80 - 40, plays:0 });
    if(here) lastPrint = now;
  };
  renderDiscMarks = function(){
    const a = currentAlbum && tidy(currentAlbum);
    faces.forEach(f => { f.firstChild.innerHTML = !a ? '' : a.marks.map(m => `<b style="left:${50 + 50 * m.r * Math.cos(m.ang)}%;top:${50 + 50 * m.r * Math.sin(m.ang)}%;transform:translate(-50%,-50%) rotate(${m.ang + 1.1}rad)"></b>`).join('')
      + a.fingerprints.map(p => `<i style="left:${50 + 50 * p.x}%;top:${50 + 50 * p.y}%;transform:translate(-50%,-50%) rotate(${p.tilt || 0}deg)"></i>`).join(''); });
    cloths.forEach(c => c.classList.toggle('wanted', !!(a && a.fingerprints.length)));
  };
  new MutationObserver(() => faces.forEach(f => f.classList.toggle('on', disc.classList.contains('spinning')))).observe(disc, { attributes:true, attributeFilter:['class'] });

  /* ----- a play of the whole disc wears the prints in ----- */
  window.discPlayed = function(){
    if(!currentAlbum) return; tidy(currentAlbum);
    currentAlbum.fingerprints.forEach(p => { p.plays = (p.plays || 0) + 1; if(p.plays === 3) scratch(currentAlbum, Math.max(INNER, Math.hypot(p.x, p.y)), Math.atan2(p.y, p.x)); });
    persistAlbum(currentAlbum, currentAlbumSlot); renderDiscMarks();
  };

  /* ----- the skip ----- */
  let before = 0, actx = null;
  function tick(){
    try{
      actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if(actx.state === 'suspended') actx.resume();
      [0, .07].forEach(d => { const n = actx.createBuffer(1, actx.sampleRate * .02, actx.sampleRate), c = n.getChannelData(0); for(let i = 0; i < c.length; i++) c[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / c.length, 6);
        const s = actx.createBufferSource(), g = actx.createGain(); g.gain.value = .35; s.buffer = n; s.connect(g); g.connect(actx.destination); s.start(actx.currentTime + d); });
    }catch(e){}
  }
  window.skips = 0;
  setInterval(() => {
    if(audioEl.paused || !currentAlbum || !audioEl.duration){ before = audioEl.currentTime || 0; return; }
    const now = audioEl.currentTime, hit = now > before && now - before < 1.5 && (currentAlbum.marks || []).find(m => m.track === currentTrackIdx && before < m.at * audioEl.duration && now >= m.at * audioEl.duration);
    before = now;
    if(hit){ window.skips++; tick(); audioEl.currentTime = before = Math.min(audioEl.duration - .05, now + .28); }
  }, 60);

  /* ----- the cloth ----- */
  let clothOn = false, rubs = 0, run = 0, dir = null, last = null;
  function tell(t){ cloths[1].lastChild.textContent = t; if(t) say.textContent = t; else window.discSay && discSay(); }
  function setCloth(on, note){
    clothOn = on; rubs = run = 0; dir = last = null; document.body.classList.toggle('clothInHand', on);
    cloths.forEach(c => c.setAttribute('aria-pressed', on)); tell(note || (on ? `Rub the CD: 0 of ${RUBS}` : ''));
    faces.forEach(f => f.lastChild.hidden = true);
    if(note) setTimeout(() => { if(!clothOn) tell(''); }, 2200);
  }
  cloths.forEach(c => c.onclick = () => {
    if(clothOn) return setCloth(false);
    if(!currentAlbum || !tidy(currentAlbum).fingerprints.length) return setCloth(false, 'Already clean');
    setCloth(true);
  });
  function rub(e, f){
    const w = f.getBoundingClientRect(), cloth = f.lastChild; cloth.hidden = false; cloth.style.left = e.clientX - w.left + 'px'; cloth.style.top = e.clientY - w.top + 'px';
    if(!last){ last = [e.clientX, e.clientY]; return; }
    const dx = e.clientX - last[0], dy = e.clientY - last[1], d = Math.hypot(dx, dy); if(d < 3) return;
    last = [e.clientX, e.clientY];
    if(dir && dx * dir[0] + dy * dir[1] < 0){ if(run > w.width * .1) rubs++; run = 0; }
    dir = [dx / d, dy / d]; run += d;
    const shown = Math.min(RUBS, rubs + Math.min(.9, run / w.width));
    f.firstChild.style.setProperty('--left', 1 - shown / RUBS * .8);
    tell(`Rub the CD: ${shown.toFixed(1)} of ${RUBS}`);
    if(shown >= RUBS){
      currentAlbum.fingerprints = []; persistAlbum(currentAlbum, currentAlbumSlot); renderDiscMarks();
      faces.forEach(x => x.firstChild.style.removeProperty('--left'));
      lifetimeCleanCount++; localStorage.setItem('spindle_lifetime_clean', String(lifetimeCleanCount));
      setCloth(false, 'Spotless'); if(lifetimeCleanCount % 3 === 0) setTimeout(teenagerVoiceInterrupt, 300);
    }
  }
  faces.forEach(f => {
    const at = e => { const w = f.getBoundingClientRect(); return { x:(e.clientX - w.left - w.width/2) / (w.width/2), y:(e.clientY - w.top - w.height/2) / (w.height/2) }; };
    let from = null;
    const host = f === playFace ? wrap : f;
    host.addEventListener('pointerdown', e => { from = [e.clientX, e.clientY]; if(clothOn){ last = null; f.setPointerCapture?.(e.pointerId); rub(e, f); } }, true);
    host.addEventListener('pointermove', e => { if(clothOn && (e.buttons || e.pointerType === 'touch')) rub(e, f); }, true);
    host.addEventListener('pointerup', e => {
      if(clothOn){ last = null; f.lastChild.hidden = true; return; }
      const p = at(e), r = Math.hypot(p.x, p.y); if(!from || Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 6 || r > 1 || r < INNER) return;
      touch = { ...p, tilt:Math.random() * 60 - 30, t:Date.now() };
      if(f === bookFace && currentAlbum){ addFingerprint(currentAlbum); persistAlbum(currentAlbum, currentAlbumSlot); renderDiscMarks(); }
    }, true);
  });
  // with the cloth in hand the player's own touch handling stays out of the way
  ['touchstart','touchmove','touchend','mousedown','mouseup','click'].forEach(n => wrap.addEventListener(n, e => { if(clothOn) e.stopPropagation(); }, true));

  /* ----- the lost CD, face down on top of the other one ----- */
  // three times in a hundred you open a case and the CD isn't in it: it has ended up in one of your others
  const ODDS = .03;
  tryTriggerMissing = () => false;
  function goMissing(a, slot){
    if(slot < 0) return;                                          // someone else's album, played from its link
    const all = getAlbums(); a.missingActive = false;
    if(a.trulyGone){ if(!all.some(x => x && x.hidingGuestBuild === a.buildNumber)) a.trulyGone = false; return; }   // its hiding place has left the tower, so it comes home
    if(a.hidingGuestBuild || Math.random() >= ODDS) return;
    const others = all.filter((x, i) => x && i !== slot && !x.hidingGuestBuild && !x.trulyGone && x.buildNumber !== a.buildNumber); if(!others.length) return;
    others[Math.floor(Math.random() * others.length)].hidingGuestBuild = a.buildNumber;
    a.trulyGone = true; all[slot] = a; saveAlbums(all); buildShelf();
  }
  const openCase = loadAlbum;
  loadAlbum = function(a, slot){
    if(clothOn) setCloth(false);
    goMissing(a, slot);
    const lost = a.hidingGuestBuild && getAlbums().find(x => x && x.buildNumber === a.hidingGuestBuild);
    openCase(a, slot);
    disc.classList.toggle('noCD', !!a.trulyGone);
    if(a.trulyGone) el('missingBanner').textContent = 'The case is empty. Your CD is in one of your other cases, and it turns up when you open the right one.';
    if(lost && el('bookModal').classList.contains('show')) found(lost);
  };
  function found(lost){
    el('returnGuestBtn')?.click();
    const g = document.createElement('div'); g.className = 'lostCD'; g.innerHTML = '<div></div>'; tray.appendChild(g); tray.classList.add('hasLost');
    if(lost.coverId) resolveCoverURL(lost.coverId).then(u => { if(u) g.firstChild.style.backgroundImage = `url(${u})`; });
    const put = () => { say.textContent = `Ah, there's my CD! "${lost.title}" goes back in its own case`; }; put(); const keep = new MutationObserver(() => { if(!say.textContent.startsWith('Ah')) put(); }); keep.observe(say, { childList:true });
    try{ const u = new SpeechSynthesisUtterance("Ah, there's my CD!"); u.rate = 1.05; speechSynthesis.speak(u); }catch(e){}
    setTimeout(() => g.classList.add('away'), 3400);
    setTimeout(() => { keep.disconnect(); g.remove(); tray.classList.remove('hasLost'); window.discSay && discSay(); }, 4300);
  }
  renderDiscMarks();
})();
