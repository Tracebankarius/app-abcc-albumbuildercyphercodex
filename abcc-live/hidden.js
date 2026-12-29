/* Hidden tracks only ever play after the last main track, and only when the whole CD has just been played from
   beginning to end. Later ones can also ask for more full plays (requiredPlays). Loaded straight after app1_2.js,
   whose older versions of these functions it replaces. */
let hiddenNow = false;
maybeTriggerBorrow = () => {};   // borrowing lives in borrow.js now
playOrder = a => (a.tracks || []).concat(hiddenNow ? unlockedSecrets(a).map(st => st.fileId) : []);
playSecret = () => {};           // no shortcut: a hidden track is earned by listening
(function(){
  const openCase = loadAlbum, start = playCurrentTrack, el = id => document.getElementById(id);
  loadAlbum = function(a, slot){ hiddenNow = false; openCase(a, slot); };
  playCurrentTrack = function(){
    const going = start(), at = el('nowPlaying');
    if(at.textContent.startsWith('★ Secret Track')) at.textContent = at.textContent.replace('Secret', 'Hidden');
    return going;
  };
  advanceTrack = function(auto){
    if(!currentAlbum) return;
    const wasLast = currentTrackIdx === currentAlbum.tracks.length - 1;
    if(wasLast) hiddenNow = !!(auto && cleanRun);
    if(auto && wasLast && cleanRun) registerCleanPlaythrough();   // hidden tracks come straight after
    currentTrackIdx = (currentTrackIdx + 1) % playOrder(currentAlbum).length;
    if(currentTrackIdx === 0) hiddenNow = false;
    if(auto && currentTrackIdx === 0) cleanRun = true;            // a fresh listen from the top
    playCurrentTrack();
  };
  el('prevBtn').onclick = () => {
    if(!currentAlbum) return; cleanRun = false;
    const n = playOrder(currentAlbum).length; currentTrackIdx = (currentTrackIdx - 1 + n) % n;
    if(currentTrackIdx < currentAlbum.tracks.length) hiddenNow = false;
    playCurrentTrack();
  };
})();
