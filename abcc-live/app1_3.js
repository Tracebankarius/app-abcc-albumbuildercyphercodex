/* ================= MILESTONES ================= */
const MILESTONES = [
  {id:'created_1', type:'created', threshold:1, label:'First Pressing'},
  {id:'created_4', type:'created', threshold:4, label:'Quartet'},
  {id:'created_12', type:'created', threshold:12, label:'Dozen'},
  {id:'created_24', type:'created', threshold:24, label:'Two Dozen'},
  {id:'created_36', type:'created', threshold:36, label:'Three Dozen'},
  {id:'created_50', type:'created', threshold:50, label:'Half Century'},
  {id:'created_100', type:'created', threshold:100, label:'Century Builder'},
  {id:'collected_3', type:'collected', threshold:3, label:'Starter Shelf'},
  {id:'collected_120', type:'collected', threshold:120, label:'Full Spindle'},
  {id:'hours_12', type:'hours', threshold:12, label:'12-Hour Listener'},
  {id:'the_88', type:'farts', threshold:1, label:'Right Place, Wrong Day'},
];
function getStats(){
  return JSON.parse(localStorage.getItem('spindle_stats')||JSON.stringify({created:0,hours:0,unlocked:[]}));
}
function saveStats(s){ localStorage.setItem('spindle_stats', JSON.stringify(s)); }
function checkMilestones(){
  const stats = getStats();
  const collected = getAlbums().filter(Boolean).length;
  const values = { created: stats.created, collected, hours: stats.hours, farts: stats.farts || 0 };
  let newlyUnlocked = null;
  MILESTONES.forEach(m=>{
    if(values[m.type] >= m.threshold && !stats.unlocked.includes(m.id)){
      stats.unlocked.push(m.id);
      newlyUnlocked = m;
    }
  });
  saveStats(stats);
  renderMilestones();
  if(newlyUnlocked){
    whistle();
    alert(`🏅 Milestone unlocked: ${newlyUnlocked.label}`);
  }
  maybeRevealHistory();
}
function renderMilestones(){
  const grid = document.getElementById('milestoneGrid');
  if(!grid) return;
  const stats = getStats();
  grid.innerHTML = MILESTONES.map(m=>
    `<div class="mchip${stats.unlocked.includes(m.id)?' unlocked':''}">${m.label}</div>`
  ).join('');
}
document.querySelectorAll('.navbtn').forEach(b=>{
  if(b.dataset.view==='settings') b.addEventListener('click', renderMilestones);
});

audioEl.addEventListener('timeupdate', ()=>{
  const s = Math.floor(audioEl.currentTime||0);
  document.getElementById('lcd').textContent = `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;
});
let lastListenTime = 0;
audioEl.addEventListener('timeupdate', ()=>{
  const cur = audioEl.currentTime||0;
  const delta = cur - lastListenTime;
  if(delta>0 && delta<2 && !audioEl.paused){
    const stats = getStats();
    stats.hours += delta/3600;
    saveStats(stats);
    checkMilestones();
  }
  lastListenTime = cur;
});
audioEl.addEventListener('seeked', ()=>{ lastListenTime = audioEl.currentTime||0; });
audioEl.addEventListener('ended', ()=>{ if(currentAlbum) advanceTrack(true); });

/* ---- press a copy ---- */
document.getElementById('copyDiscBtn').onclick = async ()=>{
  if(!currentAlbum) return;
  const albums = getAlbums();
  currentAlbum.copyCount = (currentAlbum.copyCount||0)+1;
  const copy = JSON.parse(JSON.stringify(currentAlbum));
  copy.copyOf = currentAlbum.buildNumber;
  copy.copyIndex = currentAlbum.copyCount;
  copy.cleanPlays = 0; copy.wrapped = false; copy.hinge = false;
  copy.opens=0; copy.fingerprints=[]; copy.scratches=0; copy.missingCycle=0;
  copy.missingActive=false; copy.missingOpensNeeded=0; copy.trulyGone=false; copy.hidingGuestBuild=null;
  copy.nextMissingThreshold = 20+Math.floor(Math.random()*11);
  copy.copiedFromCopy = currentAlbum.copyIndex || null;
  copy.copiedFromGlobalCopy = currentAlbum.globalCopy || null;
  copy.globalCopy = null; copy.copyReceipt = null;
  if(currentAlbum.mint && currentAlbum.albumHash){
    try{
      const r = await apiCall('copy', {copyOf:currentAlbum.mint, albumHash:currentAlbum.albumHash}, 7000);
      if(r && r.ok && r.data){ const p = await verifyServiceToken(r.data.receipt); if(p){ copy.globalCopy = p.copyIndex; copy.copyReceipt = r.data.receipt; } }
    }catch(e){}
  }
  const freeSlot = albums.findIndex(a=>!a);
  if(currentAlbumSlot>=0) albums[currentAlbumSlot] = currentAlbum;
  if(freeSlot>=0) albums[freeSlot]=copy; else albums.push(copy);
  saveAlbums(albums);
  await ledgerAppend(`Copy #${copy.copyIndex} of "${currentAlbum.title}"`, currentAlbum.buildNumber);
  buildShelf(); refreshPlaque(currentAlbum); estimateData();
  alert(`Copy #${copy.copyIndex} pressed and placed in the Tower.` + (copy.globalCopy ? ` Worldwide it is copy ${copy.globalCopy} of mint №${copy.mint}.` : ''));
};

/* ---- submit cover to contest ---- */
document.getElementById('submitCoverBtn').onclick = async ()=>{
  if(!currentAlbum || !currentAlbum.coverId){ alert('This album has no cover art to submit.'); return; }
  const blob = await idbGet(currentAlbum.coverId);
  if(!blob){ alert('Could not load this cover art.'); return; }
  const previewURL = await resolveCoverURL(currentAlbum.coverId);
  pendingEntryImgFromCover(blob, previewURL, currentAlbum.artist||currentAlbum.title);
};

document.getElementById('watchVideoBtn').onclick = async ()=>{
  if(!currentAlbum || !currentAlbum.videoId) return;
  const blob = await idbGet(currentAlbum.videoId);
  if(!blob){ alert('Could not load this video.'); return; }
  const url = URL.createObjectURL(blob);
  const player = document.getElementById('musicVideoPlayer');
  player.src = url;
  document.getElementById('musicVideoOverlay').classList.add('show');
  player.play().catch(()=>{});
};
document.getElementById('musicVideoClose').onclick = ()=>{
  const player = document.getElementById('musicVideoPlayer');
  player.pause();
  document.getElementById('musicVideoOverlay').classList.remove('show');
};
document.getElementById('downloadAlbumBtn').onclick = ()=>{
  if(!currentAlbum){ alert('Load an album first.'); return; }
  const album = currentAlbum;
  playPromo(async ()=>{
    try{
      if(typeof JSZip === 'undefined'){ alert('Could not load the zip tool — check your connection and try again.'); return; }
      const zip = new JSZip();
      for(let i=0;i<album.tracks.length;i++){
        const blob = await idbGet(album.tracks[i]);
        if(blob) zip.file(`Track ${String(i+1).padStart(2,'0')}.mp3`, blob);
      }
      if(album.coverId){
        const coverBlob = await idbGet(album.coverId);
        if(coverBlob) zip.file('cover.jpg', coverBlob);
      }
      if(album.videoId){
        const videoBlob = await idbGet(album.videoId);
        if(videoBlob) zip.file('music-video.mp4', videoBlob);
      }
      let infoText = `${album.title}\nby ${album.artist||'Unknown Artist'}\nBuild #${album.buildNumber}${album.founder?'\n★ FOUNDERS EDITION':''}${album.mint?'\nGlobal mint #'+album.mint+(album.first100?' (first 100)':''):''}\n\n`;
      if(album.notes) infoText += `Liner notes:\n${album.notes}\n\n`;
      if(album.lyrics && album.lyrics.some(l=>l)){
        infoText += 'Lyrics:\n';
        album.lyrics.forEach((l,i)=>{ if(l) infoText += `\nTrack ${i+1}:\n${l}\n`; });
      }
      infoText += `\n~∆lbumβuildɛr€yphɛr€○dɛx~ — pressed with Album Builder Cypher Codex`;
      zip.file('album-info.txt', infoText);
      const content = await zip.generateAsync({type:'blob'});
      const url = URL.createObjectURL(content);
      const a = document.createElement('a');
      a.href = url; a.download = `${album.title.replace(/[^a-z0-9]+/gi,'_')}.zip`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(()=>URL.revokeObjectURL(url), 5000);
    }catch(err){
      console.error(err);
      alert('Could not build the download: ' + err.message);
    }
  });
};
