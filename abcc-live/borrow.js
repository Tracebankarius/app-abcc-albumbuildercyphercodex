/* "Can I borrow that?" In every hundred plays, one play is picked at random when the hundred starts. When a song
   finishes on that play (True CD Life Simulator only), someone who heard it asks to borrow the CD. Say yes and it never comes back. */
(function(){
  const KEY = 'spindle_borrow_round', SPAN = 100, el = id => document.getElementById(id);
  const WHO = ['Your little brother', 'Your neighbour', 'A mate', 'Your cousin', 'Someone from work'];
  let r = null; try{ r = JSON.parse(localStorage.getItem(KEY)); }catch(e){}
  const save = () => localStorage.setItem(KEY, JSON.stringify(r)), deal = due => { r = { n:0, pick:1 + Math.floor(Math.random() * SPAN), due:!!due }; };
  if(!r || !(r.pick >= 1 && r.pick <= SPAN)){ deal(); save(); }
  const mine = () => currentAlbum && currentAlbumSlot >= 0;           // a CD opened from someone's link isn't yours to lend

  const played = window.discPlayed;
  window.discPlayed = function(){
    played && played(); if(!mine() || !settings.oldDays) return;
    r.n++; if(r.n === r.pick) r.due = true; if(r.n >= SPAN) deal(r.due); save();
  };

  const next = advanceTrack;
  advanceTrack = function(auto){
    if(!auto || !r.due || !mine() || !settings.oldDays) return next(auto);
    r.due = false; save(); el('disc').classList.remove('spinning'); el('playBtn').textContent = '▶';
    const a = currentAlbum, slot = currentAlbumSlot;
    el('borrowText').textContent = `${WHO[Math.floor(Math.random() * WHO.length)]} was listening.\n\n“Oh, that sounded really good. Can I borrow ‘${a.title}’, please?”`;
    el('borrowYesBtn').textContent = 'Yes'; el('borrowNoBtn').textContent = 'No';
    const shut = () => el('borrowOverlay').classList.remove('show');
    el('borrowNoBtn').onclick = () => { shut(); if(currentAlbum === a) next(true); };
    el('borrowYesBtn').onclick = () => { shut(); lend(a, slot); };
    el('borrowOverlay').classList.add('show');
  };

  function lend(a, slot){
    const all = getAlbums(); all[slot] = null; saveAlbums(all);
    audioEl.pause(); currentAlbum = null; currentAlbumSlot = -1;
    el('bookModal').classList.remove('show'); el('nowPlaying').textContent = 'Pick a CD from your Tower to play it'; el('lcd').textContent = '00:00';
    ['playerActions', 'plaque', 'playerCoverPanel', 'artistBadge', 'foundBanner', 'missingBanner'].forEach(id => { el(id).style.display = 'none'; });
    el('openBookBtn').style.visibility = 'hidden'; el('openBookBtn').parentElement.nextElementSibling.style.visibility = 'hidden';
    renderDiscMarks(); buildShelf(); window.discSay && discSay();
    alert(`“Thanks! I'll bring it straight back.”\n\nYou never saw “${a.title}” again.`);
  }
})();
