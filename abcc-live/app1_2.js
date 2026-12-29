/* ================= SECRET EASTER EGG ================= */
let tapCount=0, tapTimer=null;
document.getElementById('brandTap').addEventListener('click', ()=>{
  tapCount++;
  clearTimeout(tapTimer);
  tapTimer = setTimeout(()=>tapCount=0, 900);
  if(tapCount>=3){
    tapCount=0;
    whistle();
    document.getElementById('secretImg').src = nextSecret();
    document.getElementById('secret').classList.add('show');
  }
});
document.getElementById('secretClose').onclick = ()=>{
  document.getElementById('secret').classList.remove('show');
};

/* ================= SHELF ================= */
function romanize(n){
  const map=[[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],
    [10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']];
  let out=''; for(const [v,s] of map){ while(n>=v){ out+=s; n-=v; } } return out||'0';
}
function nextBuildNumber(){
  let n = parseInt(localStorage.getItem('spindle_build_counter')||'0',10) + 1;
  localStorage.setItem('spindle_build_counter', String(n));
  return n;
}

/* ================= PRODUCTION LEDGER (local hash chain, not a public blockchain) ================= */
function getLedger(){ return JSON.parse(localStorage.getItem('spindle_ledger')||'[]'); }
function saveLedger(l){ localStorage.setItem('spindle_ledger', JSON.stringify(l)); }
function esc(v){ return String(v==null?'':v).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
async function sha256(str){
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,'0')).join('');
}
async function ledgerAppend(label, buildNumber){
  const ledger = getLedger();
  const prevHash = ledger.length ? ledger[ledger.length-1].hash : 'GENESIS';
  const ts = Date.now(); // exact millisecond of production
  const payload = `${ledger.length}|${buildNumber}|${label}|${ts}|${prevHash}`;
  const hash = await sha256(payload);
  ledger.push({ index: ledger.length, buildNumber, label, ts, prevHash, hash });
  saveLedger(ledger);
  if(document.getElementById('ledgerList')) renderLedger();
}
async function verifyChain(){
  const ledger = getLedger();
  const statusEl = document.getElementById('ledgerStatus');
  let brokenAt = -1;
  for(let i=0;i<ledger.length;i++){
    const e = ledger[i];
    const expectedPrev = i===0 ? 'GENESIS' : ledger[i-1].hash;
    const payload = `${e.index}|${e.buildNumber}|${e.label}|${e.ts}|${expectedPrev}`;
    const recomputed = await sha256(payload);
    if(e.prevHash !== expectedPrev || recomputed !== e.hash){ brokenAt = i; break; }
  }
  statusEl.className = brokenAt===-1 ? 'ledgerStatus ok' : 'ledgerStatus bad';
  statusEl.textContent = brokenAt===-1
    ? `Chain verified — all ${ledger.length} entries intact, in order.`
    : `Chain broken at entry #${brokenAt} — this record no longer matches its hash.`;
  return brokenAt;
}
function renderLedger(){
  const list = document.getElementById('ledgerList');
  if(!list) return;
  const ledger = getLedger();
  list.innerHTML='';
  if(!ledger.length){ renderEmptyState(list, 'Nothing produced yet.'); return; }
  ledger.slice().reverse().forEach(e=>{
    const row = document.createElement('div');
    row.className='ledgerRow';
    const d = new Date(e.ts);
    row.innerHTML = `<div><b>#${e.index}</b> — ${esc(e.label)} <span style="opacity:.6;">(build ${e.buildNumber})</span></div>
      <div style="opacity:.75;">${d.toLocaleDateString()} ${d.toLocaleTimeString()} · exact ms ${e.ts}</div>
      <div class="lhash">hash ${e.hash.slice(0,24)}… ← prev ${e.prevHash==='GENESIS'?'GENESIS':e.prevHash.slice(0,16)+'…'}</div>`;
    list.appendChild(row);
  });
}
document.getElementById('verifyChainBtn').onclick = verifyChain;
document.querySelectorAll('.navbtn').forEach(b=>{
  if(b.dataset.view==='ledger') b.addEventListener('click', renderLedger);
});
function monthsSince(ts){
  const then = new Date(ts), now = new Date();
  let months = (now.getFullYear()-then.getFullYear())*12 + (now.getMonth()-then.getMonth());
  if(now.getDate() < then.getDate()) months--;
  return Math.max(0, months);
}
function weekProgressPct(){
  const now = new Date();
  const day = now.getDay(); // 0=Sun
  const secIntoWeek = day*86400 + now.getHours()*3600 + now.getMinutes()*60 + now.getSeconds();
  return ((secIntoWeek/(7*86400))*100).toFixed(1);
}
function refreshPlaque(a){
  document.getElementById('pq-build').textContent = String(a.buildNumber||'—').padStart(4,'0');
  document.getElementById('pq-copy').textContent = a.copyOf ? `#${a.copyIndex} of ${a.buildNumber}` : (a.copyCount||0);
  document.getElementById('pq-age').textContent = monthsSince(a.createdAt||Date.now());
  document.getElementById('pq-week').textContent = weekProgressPct()+'%';
  document.getElementById('plaque').style.display='flex';
  document.getElementById('founderRibbon').style.display = a.founder ? 'block' : 'none';
  document.getElementById('disc').classList.toggle('founderDisc', !!a.founder);
  document.getElementById('playerCoverImg').classList.toggle('founderFrame', !!a.founder);
}

function getAlbums(){ return JSON.parse(localStorage.getItem('spindle_albums')||'[]'); }
function saveAlbums(a){
  try{
    localStorage.setItem('spindle_albums', JSON.stringify(a));
  }catch(err){
    throw new Error('Could not save album metadata (localStorage full or blocked): ' + err.message);
  }
}

function buildShelf(){
  const grid = document.getElementById('shelfGrid');
  grid.innerHTML='';
  const albums = getAlbums();
  for(let i=0;i<100;i++){
    const a = albums[i];
    const cell = document.createElement('div');
    const isGone = a && (a.trulyGone || a.missingActive);
    cell.className = 'jewel' + (a ? ' filled':'') + (isGone ? ' gone':'') + (a && a.founder ? ' founder':'');
    if(a && a.coverId && !isGone){
      resolveCoverURL(a.coverId).then(url=>{ if(url) cell.style.backgroundImage = `url(${url})`; });
    }
    if(a){
      cell.title = (a.founder?'★ Founders Edition — ':'') + (isGone ? `${a.title} — case is empty` : a.title);
      if(a.founder){ const ft=document.createElement('div'); ft.className='founderTag'; ft.textContent='FOUNDER'; cell.appendChild(ft); }
      cell.onclick = ()=>loadAlbum(a, i);
      if(!isGone && a.recycledCover){
        const badge = document.createElement('div');
        badge.className='recycleBadge'; badge.textContent='♻';
        badge.title = 'Cover art reused across albums';
        cell.appendChild(badge);
      }
      if(isGone){
        const label = document.createElement('div');
        label.className='goneLabel'; label.textContent='empty case';
        cell.appendChild(label);
      }
      if(!isGone){ const m=document.createElement('div'); m.innerHTML=badgeHTML(a, 20); const bd=m.firstElementChild; if(bd){ if(a.founder) bd.style.top='16px'; cell.appendChild(bd); } }
      const btn = document.createElement('button');
      btn.className = 'listenBtn';
      btn.textContent = isGone ? '🔍 Check' : '▶ Listen';
      btn.onclick = (e)=>{ e.stopPropagation(); loadAlbum(a, i); };
      cell.appendChild(btn);
    } else {
      cell.textContent = settings.roman ? romanize(i+1) : (i+1);
    }
    grid.appendChild(cell);
  }
  checkMilestones();
}

let currentAlbum=null, currentAlbumSlot=-1, currentTrackIdx=0, audioEl=new Audio();
let cleanRun=true;
let lifetimeCleanCount = parseInt(localStorage.getItem('spindle_lifetime_clean')||'0',10);

/* ---- CD insert sound (synthesized, no audio file needed) ---- */
function playInsertSound(){
  try{
    const ctx = new (window.AudioContext||window.webkitAudioContext)();
    const t0 = ctx.currentTime;
    // mechanical "clunk"
    const o1 = ctx.createOscillator(), g1 = ctx.createGain();
    o1.type='square'; o1.frequency.setValueAtTime(90,t0);
    o1.frequency.exponentialRampToValueAtTime(40,t0+.12);
    g1.gain.setValueAtTime(.18,t0); g1.gain.exponentialRampToValueAtTime(.001,t0+.15);
    o1.connect(g1); g1.connect(ctx.destination); o1.start(t0); o1.stop(t0+.15);
    // spin-up whirr
    const o2 = ctx.createOscillator(), g2 = ctx.createGain();
    o2.type='sawtooth'; o2.frequency.setValueAtTime(60,t0+.1);
    o2.frequency.linearRampToValueAtTime(220,t0+.5);
    g2.gain.setValueAtTime(.001,t0+.1); g2.gain.linearRampToValueAtTime(.05,t0+.25);
    g2.gain.linearRampToValueAtTime(.001,t0+.55);
    o2.connect(g2); g2.connect(ctx.destination); o2.start(t0+.1); o2.stop(t0+.55);
  }catch(e){}
}

/* ---- bratty teenager voice easter egg (every 3rd lifetime clean) ---- */
function teenagerVoiceInterrupt(){
  const lines = [
    "I TOLD you not to interrupt me when I'm cleaning in my room!",
    "Ugh, can you NOT? I'm literally cleaning right now!",
    "Hellooo? Personal space? I'm cleaning in here!"
  ];
  const line = lines[Math.floor(Math.random()*lines.length)];
  try{
    const u = new SpeechSynthesisUtterance(line);
    u.pitch = 1.7; u.rate = 1.15; u.volume = .9;
    speechSynthesis.speak(u);
  }catch(e){}
  alert('🙄 "'+line+'"');
}

/* ---- per-album fingerprint / scratch / missing-CD system ---- */
function ensureDiscState(a){
  if(a.opens===undefined) a.opens=0;
  if(a.fingerprints===undefined) a.fingerprints=[];
  if(a.scratches===undefined) a.scratches=0;
  if(a.missingCycle===undefined) a.missingCycle=0;
  if(a.missingActive===undefined) a.missingActive=false;
  if(a.missingOpensNeeded===undefined) a.missingOpensNeeded=0;
  if(a.nextMissingThreshold===undefined) a.nextMissingThreshold = a.opens + 20 + Math.floor(Math.random()*11);
  if(a.trulyGone===undefined) a.trulyGone=false;
  if(a.hidingGuestBuild===undefined) a.hidingGuestBuild=null;
  return a;
}
function addFingerprint(a){
  if(a.fingerprints.length>=3){ a.scratches=(a.scratches||0)+1; return; }
  a.fingerprints.push({ top: 10+Math.random()*60, left: 10+Math.random()*60, strokes:0 });
}
function persistAlbum(a, slot){
  const albums = getAlbums();
  if(slot>=0){ albums[slot]=a; saveAlbums(albums); }
}

function renderDiscMarks(){
  const wrap = document.getElementById('discWrap');
  wrap.querySelectorAll('.fpSpot,.scratchLine').forEach(el=>el.remove());
  if(!currentAlbum) return;
  (currentAlbum.fingerprints||[]).forEach((fp,i)=>{
    const el = document.createElement('div');
    el.className='fpSpot'; el.dataset.idx=i;
    el.style.top=fp.top+'%'; el.style.left=fp.left+'%';
    wrap.appendChild(el);
  });
  for(let i=0;i<(currentAlbum.scratches||0);i++){
    const el = document.createElement('div');
    el.className='scratchLine';
    const len = 30+Math.random()*40, ang = Math.random()*360;
    const top = 20+Math.random()*60, left = 20+Math.random()*60;
    el.style.width=len+'%'; el.style.top=top+'%'; el.style.left=left+'%';
    el.style.transform=`rotate(${ang}deg)`;
    wrap.appendChild(el);
  }
}

/* tap disc (no drag) away from center = leaves a new fingerprint */
(function wireDiscTap(){
  const disc = document.getElementById('disc');
  let downX=0, downY=0, moved=false;
  function down(x,y){ downX=x; downY=y; moved=false; }
  function move(x,y){ if(Math.abs(x-downX)>6||Math.abs(y-downY)>6) moved=true; }
  function up(){
    if(moved || !currentAlbum) return; // drags are handled by the wipe logic below
    ensureDiscState(currentAlbum);
    addFingerprint(currentAlbum);
    persistAlbum(currentAlbum, currentAlbumSlot);
    renderDiscMarks();
  }
  disc.addEventListener('mousedown', e=>down(e.clientX,e.clientY));
  disc.addEventListener('mousemove', e=>move(e.clientX,e.clientY));
  disc.addEventListener('mouseup', up);
  disc.addEventListener('touchstart', e=>{ const t=e.touches[0]; down(t.clientX,t.clientY); });
  disc.addEventListener('touchmove', e=>{ const t=e.touches[0]; move(t.clientX,t.clientY); });
  disc.addEventListener('touchend', up);
})();

/* wipe a fingerprint: drag back-and-forth over its spot, 15 stroke-reversals to clean it */
(function wireFingerprintWipe(){
  const wrap = document.getElementById('discWrap');
  let dragging=false, lastX=0, lastDir=0, activeIdx=-1, strokes=0;
  function start(x, target){
    const spot = target.closest && target.closest('.fpSpot');
    if(!spot) return;
    dragging=true; lastX=x; lastDir=0; strokes=0;
    activeIdx = parseInt(spot.dataset.idx,10);
  }
  function move(x){
    if(!dragging || activeIdx<0 || !currentAlbum) return;
    const dx = x-lastX;
    const dir = dx>2?1:(dx<-2?-1:0);
    if(dir!==0 && dir!==lastDir){
      lastDir=dir; strokes++;
      if(strokes>=15){
        currentAlbum.fingerprints.splice(activeIdx,1);
        persistAlbum(currentAlbum, currentAlbumSlot);
        renderDiscMarks();
        lifetimeCleanCount++;
        localStorage.setItem('spindle_lifetime_clean', String(lifetimeCleanCount));
        if(lifetimeCleanCount%3===0) teenagerVoiceInterrupt();
        dragging=false; activeIdx=-1;
      }
    }
    lastX=x;
  }
  function end(){ dragging=false; activeIdx=-1; }
  wrap.addEventListener('mousedown', e=>start(e.clientX, e.target));
  wrap.addEventListener('mousemove', e=>move(e.clientX));
  window.addEventListener('mouseup', end);
  wrap.addEventListener('touchstart', e=>start(e.touches[0].clientX, e.target));
  wrap.addEventListener('touchmove', e=>move(e.touches[0].clientX));
  wrap.addEventListener('touchend', end);
})();

/* ---- missing-CD mystery: repeating rounds of 3 disappearances, 3rd hides elsewhere,
   then a grace period (as long as the biggest gap seen last round) before it can start again ---- */
function tryTriggerMissing(a, albums, slot){
  if(a.missingActive) return false;
  if(a.opens < a.nextMissingThreshold) return false;
  a.missingActive = true;
  a.missingOpensNeeded = 2; // this open is attempt 1 of 3
  return true;
}
function handleMissingOpen(a, albums, slot){
  if(a.missingOpensNeeded>0){
    a.missingOpensNeeded--;
    persistAlbum(a, slot);
    return true; // still missing, don't play
  }
  // returning this time
  a.missingActive = false;
  if(!a.eventOpens) a.eventOpens=[];
  a.eventOpens.push(a.opens);
  a.missingCycle = (a.missingCycle||0) + 1;
  addFingerprint(a); if(Math.random()<.5) addFingerprint(a);
  if(a.missingCycle < 3){
    a.nextMissingThreshold = a.opens + 20 + Math.floor(Math.random()*11);
  }
  // if missingCycle hits 3, the hide-elsewhere branch in loadAlbum takes over
  persistAlbum(a, slot);
  return false;
}
function resetMissingRound(a){
  let grace = 20;
  if(a.eventOpens && a.eventOpens.length>=2){
    const gaps=[];
    for(let i=1;i<a.eventOpens.length;i++) gaps.push(a.eventOpens[i]-a.eventOpens[i-1]);
    grace = Math.max(Math.max(...gaps), 10);
  }
  a.missingCycle = 0;
  a.eventOpens = [];
  a.nextMissingThreshold = a.opens + grace;
}

/* ---- "can I borrow this?" easter egg: every 33rd handling, someone asks ---- */
const BORROW_CHARACTERS = [
  { name:'Your little brother', declineLine:"\"Not a chance — you'll scratch it.\"" },
  { name:'Your neighbor', declineLine:"\"Sorry, that one's not leaving the house.\"" },
  { name:'A friend', declineLine:"\"Ha — borrow your own music.\"" },
  { name:'A family member', declineLine:"\"No. You still haven't given back the last thing you borrowed.\"" },
  { name:'A stranger on the street', declineLine:"\"Absolutely not — I don't even know you.\"" },
  { name:'A police officer, mid-raid', police:true }
];
let borrowHandlingCount = parseInt(localStorage.getItem('spindle_borrow_count')||'0',10);
function maybeTriggerBorrow(){
  borrowHandlingCount++;
  localStorage.setItem('spindle_borrow_count', String(borrowHandlingCount));
  if(borrowHandlingCount % 33 !== 0) return;
  const albums = getAlbums();
  const candidates = albums.map((al,i)=>({al,i})).filter(x=>x.al && !x.al.trulyGone && !x.al.missingActive);
  if(!candidates.length) return;
  const pick = candidates[Math.floor(Math.random()*candidates.length)];
  const character = BORROW_CHARACTERS[Math.floor(Math.random()*BORROW_CHARACTERS.length)];
  showBorrowPrompt(character, pick.al, pick.i);
}
function showBorrowPrompt(character, album, slot){
  document.getElementById('borrowText').textContent =
    `${character.name} asks to borrow "${album.title}"...`;
  document.getElementById('borrowYesBtn').textContent = 'Sure, take it';
  document.getElementById('borrowNoBtn').textContent = character.police ? 'No way' : 'No — mine';
  document.getElementById('borrowOverlay').classList.add('show');
  function resolve(gaveItUp, outcomeLine){
    document.getElementById('borrowOverlay').classList.remove('show');
    if(gaveItUp){
      const albums = getAlbums();
      albums[slot] = null;
      saveAlbums(albums);
      buildShelf();
    }
    alert(outcomeLine);
  }
  document.getElementById('borrowYesBtn').onclick = ()=>{
    resolve(true, character.police
      ? `Wise. Arguing with someone mid-raid rarely ends well. "${album.title}" is gone for good.`
      : `${character.name} walked off with "${album.title}". Something tells you that one's not coming back.`);
  };
  document.getElementById('borrowNoBtn').onclick = ()=>{
    if(character.police){
      resolve(true, `Didn't matter — they took "${album.title}" anyway. That's how raids go.`);
    } else {
      resolve(false, character.declineLine);
    }
  };
}

function loadAlbum(a, slot){
  maybeTriggerBorrow();
  ensureDiscState(a);
  a.opens++;

  // discovering a guest CD hiding in this album's case
  if(a.hidingGuestBuild){
    const albums = getAlbums();
    const guestSlot = albums.findIndex(x=>x && x.buildNumber===a.hidingGuestBuild);
    const guest = guestSlot>=0 ? albums[guestSlot] : null;
    document.getElementById('foundBanner').style.display='flex';
    document.getElementById('foundBanner').innerHTML =
      `<span>You found "${guest? esc(guest.title) : 'a missing album'}" hiding in this case!</span>
       <button class="btn ghost" id="returnGuestBtn">Return it to its own case</button>`;
    document.getElementById('returnGuestBtn').onclick = ()=>{
      if(guest){
        guest.trulyGone=false; guest.hiddenIn=null;
        addFingerprint(guest); if(Math.random()<.5) addFingerprint(guest);
        albums[guestSlot]=guest; 
      }
      a.hidingGuestBuild=null;
      albums[slot]=a;
      saveAlbums(albums);
      document.getElementById('foundBanner').style.display='none';
      buildShelf();
    };
  } else {
    document.getElementById('foundBanner').style.display='none';
  }

  // is THIS album itself currently missing / about to go missing?
  const albums = getAlbums();

  if(a.trulyGone){
    currentAlbum = a; currentAlbumSlot = slot;
    document.getElementById('missingBanner').style.display='block';
    document.getElementById('missingBanner').textContent =
      `Still not in its case. You won't find it until you happen to open the right one.`;
    document.getElementById('nowPlaying').textContent = `${a.title} — truly missing`;
    document.getElementById('playerActions').style.display='none';
    document.getElementById('artistBadge').style.display='none';
    document.querySelectorAll('.navbtn')[0].click();
    return;
  }

  const justTriggered = tryTriggerMissing(a, albums, slot);
  persistAlbum(a, slot);

  if(a.missingActive){
    const stillMissing = handleMissingOpen(a, albums, slot);
    if(stillMissing){
      currentAlbum = a; currentAlbumSlot = slot;
      document.getElementById('missingBanner').style.display='block';
      document.getElementById('missingBanner').textContent =
        `This disc isn't in its case. No explanation. (${a.missingOpensNeeded+1} more ${a.missingOpensNeeded===0?'visit':'visits'} until it might turn up.)`;
      document.getElementById('nowPlaying').textContent = `${a.title} — case is empty`;
      document.getElementById('playerActions').style.display='none';
      document.getElementById('artistBadge').style.display='none';
      renderDiscMarks();
      document.querySelectorAll('.navbtn')[0].click();
      return;
    } else if(a.missingCycle===3){
      // final cycle: instead of returning normally, it hides in another album's case
      const candidates = albums.filter(x=>x && x!==a && !x.hidingGuestBuild);
      if(candidates.length){
        const host = candidates[Math.floor(Math.random()*candidates.length)];
        host.hidingGuestBuild = a.buildNumber;
        a.trulyGone = true;
        resetMissingRound(a); // grace period = longest gap seen this round, then the cycle can start again
        const hostSlot = albums.indexOf(host);
        albums[hostSlot]=host; albums[slot]=a;
        saveAlbums(albums);
        document.getElementById('missingBanner').style.display='block';
        document.getElementById('missingBanner').textContent =
          `Still not in its case. You won't find it until you happen to open the right one.`;
        document.getElementById('nowPlaying').textContent = `${a.title} — truly missing`;
        document.getElementById('playerActions').style.display='none';
        document.getElementById('artistBadge').style.display='none';
        document.querySelectorAll('.navbtn')[0].click();
        buildShelf();
        return;
      }
    }
  }
  document.getElementById('missingBanner').style.display='none';

  currentAlbum = a; currentAlbumSlot = slot; currentTrackIdx=0; cleanRun=true;
  document.getElementById('nowPlaying').textContent = `${a.title} — ${a.artist||'Unknown'}`;
  document.getElementById('artistBadge').style.display = a.artist ? 'inline-block':'none';
  document.getElementById('artistBadge').textContent = a.artist ? `♪ ${a.artist}` : '';
  document.getElementById('playerActions').style.display='flex';
  document.getElementById('watchVideoBtn').style.display = a.videoId ? 'inline-block' : 'none';
  const coverPanel = document.getElementById('playerCoverPanel');
  if(a.coverId){
    coverPanel.style.display='block';
    document.getElementById('playerBadge').innerHTML = badgeHTML(a, 44);
    resolveCoverURL(a.coverId).then(url=>{ if(url) document.getElementById('playerCoverImg').src=url; });
  } else {
    coverPanel.style.display='none';
  }
  renderDiscMarks();
  refreshPlaque(a);
  document.querySelectorAll('.navbtn')[0].click();
  playInsertSound();
  playCurrentTrack();
  persistAlbum(a, slot);
}
let currentTrackObjectURL=null;
/* Secret tracks that have been earned play after the last main track. */
function unlockedSecrets(a){
  return (a.secretTracks||[]).map((st,i)=>({ ...st, no:i+1 })).filter(st=>(a.cleanPlays||0)>=st.requiredPlays);
}
function playOrder(a){ return (a.tracks||[]).concat(unlockedSecrets(a).map(st=>st.fileId)); }
function playSecret(no){
  const at = unlockedSecrets(currentAlbum).findIndex(st=>st.no===no); if(at<0) return;
  cleanRun=false; currentTrackIdx = currentAlbum.tracks.length + at; playCurrentTrack();
}
async function playCurrentTrack(){
  if(!currentAlbum || !currentAlbum.tracks || !currentAlbum.tracks.length) return;
  const trackId = playOrder(currentAlbum)[currentTrackIdx];
  const secret = unlockedSecrets(currentAlbum)[currentTrackIdx-currentAlbum.tracks.length];
  document.getElementById('nowPlaying').textContent = secret ? `★ Secret Track ${secret.no} — ${currentAlbum.title}` : `${currentAlbum.title} — ${currentAlbum.artist||'Unknown'}`;
  const blob = await idbGet(trackId);
  if(!blob){ document.getElementById('nowPlaying').textContent = `${currentAlbum.title} — track audio missing from this device`; return; }
  if(currentTrackObjectURL) URL.revokeObjectURL(currentTrackObjectURL);
  currentTrackObjectURL = URL.createObjectURL(blob);
  audioEl.src = currentTrackObjectURL;
  audioEl.play().catch(()=>{});
  document.getElementById('disc').classList.add('spinning');
  document.getElementById('playBtn').textContent='⏸';
}
document.getElementById('playBtn').onclick = ()=>{
  if(!currentAlbum) return;
  if(audioEl.paused){ audioEl.play(); document.getElementById('disc').classList.add('spinning');
    document.getElementById('playBtn').textContent='⏸'; }
  else { cleanRun=false; audioEl.pause(); document.getElementById('disc').classList.remove('spinning');
    document.getElementById('playBtn').textContent='▶'; }
};
document.getElementById('nextBtn').onclick = ()=>{ cleanRun=false; advanceTrack(false); };
document.getElementById('prevBtn').onclick = ()=>{
  if(!currentAlbum) return;
  cleanRun=false;
  const n = playOrder(currentAlbum).length;
  currentTrackIdx = (currentTrackIdx-1+n)%n;
  playCurrentTrack();
};
function advanceTrack(auto){
  if(!currentAlbum) return;
  const wasLast = currentTrackIdx === currentAlbum.tracks.length-1;
  if(auto && wasLast && cleanRun) registerCleanPlaythrough(); // may open a secret track, which then plays next
  currentTrackIdx = (currentTrackIdx+1)%playOrder(currentAlbum).length;
  if(auto && currentTrackIdx===0) cleanRun=true; // a fresh listen from the top
  playCurrentTrack();
}
function registerCleanPlaythrough(){
  currentAlbum.cleanPlays = (currentAlbum.cleanPlays||0)+1;
  const albums = getAlbums();
  if(currentAlbumSlot>=0){ albums[currentAlbumSlot] = currentAlbum; saveAlbums(albums); }
  const unlocked = (currentAlbum.secretTracks||[]).filter(st=>currentAlbum.cleanPlays>=st.requiredPlays).length;
  if(unlocked>0) whistle();
}
