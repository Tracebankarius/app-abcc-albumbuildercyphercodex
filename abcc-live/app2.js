/* ================= BOOK VIEW ================= */
document.getElementById('openBookBtn').onclick = ()=>{
  if(!currentAlbum) return;
  renderBook(currentAlbum);
  document.getElementById('bookModal').classList.add('show');
};
document.getElementById('bookClose').onclick = ()=>document.getElementById('bookModal').classList.remove('show');
document.querySelectorAll('.bookTabBtn').forEach(b=>{
  b.onclick = ()=>{
    document.querySelectorAll('.bookTabBtn').forEach(x=>x.classList.remove('active'));
    b.classList.add('active');
    document.querySelectorAll('.bookPage').forEach(p=>p.style.display='none');
    document.getElementById('bp-'+b.dataset.page).style.display='block';
  };
});
async function renderBook(a){
  document.getElementById('bp-cover').innerHTML =
    `<img id="bookCoverImg" src="${ART_POOL[0]}"><h3 style="text-align:center;color:var(--gold-lt);">${esc(a.title)}</h3>
     ${a.founder?'<p style="text-align:center;color:#f3d86a;letter-spacing:2px;font-size:12px;">★ FOUNDERS EDITION ★</p>':''}
     <p style="text-align:center;opacity:.75;">${esc(a.artist||'Unknown Artist')}</p>`;
  if(a.coverId){
    const url = await resolveCoverURL(a.coverId);
    if(url){ const img=document.getElementById('bookCoverImg'); if(img) img.src=url; }
  }
  const tracksHtml = (a.tracks||[]).map((t,i)=>`<div class="trackRow"><span>${i+1}. Track ${i+1}</span></div>`).join('');
  const secretHtml = (a.secretTracks||[]).map((st,i)=>{
    const unlocked = (a.cleanPlays||0) >= st.requiredPlays;
    return `<div class="trackRow secret ${unlocked?'':'locked'}">
      <span>${unlocked?'★':'🔒'} Secret Track ${i+1}</span>
      <span>${unlocked ? 'unlocked' : st.requiredPlays+' clean plays needed'}</span></div>`;
  }).join('');
  document.getElementById('bp-tracks').innerHTML = tracksHtml + (secretHtml? '<div style="margin-top:10px;">'+secretHtml+'</div>':'');
  const lyricsHtml = (a.lyrics && a.lyrics.length)
    ? a.lyrics.map((l,i)=>`<div class="notesText" style="margin-bottom:8px;"><b>Track ${i+1}</b><br>${l?esc(l):'(no lyrics added)'}</div>`).join('')
    : `<div class="notesText">No lyrics have been added for this album yet.</div>`;
  document.getElementById('bp-lyrics').innerHTML = lyricsHtml;
  document.getElementById('bp-notes').innerHTML = `<div class="notesText">${a.notes ? esc(a.notes) : 'No liner notes yet — every album has room for its own mythology.'}</div>`;
}

/* ================= CHART / CHARTER 120 ================= */
function buildChart(){
  const list = document.getElementById('chartList');
  if(!list) return;
  list.innerHTML='';
  const albums = getAlbums().filter(Boolean).sort((x,y)=>(x.buildNumber||0)-(y.buildNumber||0)).slice(0,120);
  if(!albums.length){ renderEmptyState(list, 'No albums produced yet.'); return; }
  albums.forEach(a=>{
    const row = document.createElement('div');
    row.className='chartRow';
    row.innerHTML = `<div class="cnum">№${String(a.buildNumber||0).padStart(4,'0')}</div>
      <div class="cmeta">${a.founder?'★ ':''}${esc(a.title)}<small>${esc(a.artist||'Unknown')} · ${a.copyCount||0} copies pressed${a.founder?' · Founders Edition':''}${a.mint?' · global mint №'+esc(a.mint)+(a.first100?' ★ first 100':''):''}${a.globalCopy?' · copy '+esc(a.globalCopy):''}</small></div>
      <button>Copy Log Entry</button>`;
    row.querySelector('button').onclick = ()=>{
      const entry = `№${a.buildNumber} — "${a.title}" by ${a.artist||'Unknown'} — ${a.copyCount||0} copies — pressed ${new Date(a.createdAt).toLocaleDateString()}`;
      navigator.clipboard?.writeText(entry).then(()=>alert('Copied — paste this into the public log.'))
        .catch(()=>alert(entry));
    };
    list.appendChild(row);
  });
}
document.querySelectorAll('.navbtn').forEach(b=>{
  if(b.dataset.view==='chart'){ const orig=b.onclick; b.addEventListener('click', buildChart); }
});

/* ================= ONLINE SERVICE (payments + global numbers) =================
   Everything here is optional: if /api is not reachable the app keeps working locally. */
function b64uToBytes(s){ s=s.replace(/-/g,'+').replace(/_/g,'/'); while(s.length%4) s+='='; const bin=atob(s); const u=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i); return u; }
async function apiCall(path, body, ms){
  const ctl = new AbortController(); const t = setTimeout(()=>ctl.abort(), ms||8000);
  try{
    const res = await fetch('/api/'+path, body===undefined ? {signal:ctl.signal} :
      {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify(body), signal:ctl.signal});
    const data = await res.json().catch(()=>null);
    if(res.status===423 && data && data.blocked && path!=='appeal'){
      try{ showAppealOverlay(data.appealPrefill); }catch(e){}
    }
    return {ok:res.ok, status:res.status, data};
  }catch(e){ return null; } finally{ clearTimeout(t); }
}
/* ================= LOCKOUT APPEAL =================
   Shown when the server blocks this IP after an unauthorized change attempt
   (see lib/core.mjs). No code touches the visitor's machine — this is just
   a message form, pre-filled with Red's own line, so they can explain
   themselves. Only Red can lift a lockout. */
function showAppealOverlay(prefill){
  if(document.getElementById('appealOverlay')) return;
  const ov = document.createElement('div');
  ov.id='appealOverlay';
  ov.style.cssText='position:fixed;inset:0;z-index:200;background:rgba(0,0,0,.92);display:flex;align-items:center;justify-content:center;padding:24px;';
  ov.innerHTML = `<div style="max-width:380px;width:100%;border:1px solid #2e4a5c;border-radius:16px;padding:20px;background:rgba(8,10,20,.92);color:#bfeeff;">
    <h3 style="margin:0 0 10px;color:#bfeeff;">Access locked</h3>
    <p style="font-size:13px;opacity:.85;line-height:1.5;margin:0 0 10px;">Your address has been locked out after an attempt to change something here without permission. Only the site owner can lift a lockout — you're welcome to explain yourself below.</p>
    <input id="appealEmail" type="text" placeholder="Your email" style="width:100%;margin-bottom:6px;padding:8px;border-radius:6px;border:1px solid #2e4a5c;background:#111;color:#bfeeff;font:inherit;">
    <textarea id="appealMsg" rows="5" style="width:100%;padding:8px;border-radius:6px;border:1px solid #2e4a5c;background:#111;color:#bfeeff;font:inherit;">${prefill||''}</textarea>
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px;">
      <button id="appealCancel" style="background:none;border:1px solid #2e4a5c;color:#6f9cb5;border-radius:8px;padding:8px 14px;cursor:pointer;">Close</button>
      <button id="appealSend" style="background:linear-gradient(145deg,#3fd0ff,#1d6f8c);border:none;color:#06060a;border-radius:8px;padding:8px 14px;cursor:pointer;font-weight:600;">Send</button>
    </div>
  </div>`;
  document.body.appendChild(ov);
  document.getElementById('appealCancel').onclick = ()=> ov.remove();
  document.getElementById('appealSend').onclick = async ()=>{
    const email = document.getElementById('appealEmail').value.trim();
    const message = document.getElementById('appealMsg').value.trim();
    if(!message){ alert('Add a message first.'); return; }
    await apiCall('appeal', { email, message }, 9000);
    ov.innerHTML = '<div style="color:#bfeeff;text-align:center;padding:30px;">Sent. Only the site owner can lift a lockout.</div>';
    setTimeout(()=>ov.remove(), 3500);
  };
}
async function getServiceKey(){
  try{
    const pinned = localStorage.getItem('spindle_pubkey');
    if(pinned) return JSON.parse(pinned);
    const r = await apiCall('pubkey');
    if(r && r.ok && r.data && r.data.jwk){ localStorage.setItem('spindle_pubkey', JSON.stringify(r.data.jwk)); return r.data.jwk; }
  }catch(e){}
  return null;
}
async function verifyServiceToken(token){
  try{
    const jwk = await getServiceKey(); if(!jwk) return null;
    const [p,sig] = String(token).split('.');
    const key = await crypto.subtle.importKey('jwk', jwk, {name:'ECDSA', namedCurve:'P-256'}, false, ['verify']);
    const body = b64uToBytes(p);
    const ok = await crypto.subtle.verify({name:'ECDSA', hash:'SHA-256'}, key, b64uToBytes(sig), body);
    return ok ? JSON.parse(new TextDecoder().decode(body)) : null;
  }catch(e){ return null; }
}
async function mintAlbum(album){
  const lic = localStorage.getItem('spindle_license'); if(!lic || !album.albumHash) return null;
  const r = await apiCall('mint', {license:lic, albumHash:album.albumHash}, 9000);
  if(!r || !r.ok || !r.data) return null;
  const p = await verifyServiceToken(r.data.receipt); if(!p) return null;
  album.mint = p.mint; album.mintReceipt = r.data.receipt; album.first100 = !!p.first100;
  return p.mint;
}
async function claimPayment(sessionId){
  const r = await apiCall('claim', {session_id:sessionId}, 12000);
  if(!r || !r.ok || !r.data || !r.data.license){ alert('We could not confirm that payment yet. If you were charged, reload this page in a minute; it will try again.'); return false; }
  const p = await verifyServiceToken(r.data.license);
  if(!p){ alert('The payment receipt could not be verified, so nothing was unlocked.'); return false; }
  localStorage.setItem('spindle_license', r.data.license);
  localStorage.setItem('spindle_tier', p.tier);
  localStorage.setItem('spindle_forge_unlocked','1');
  const msg = p.tier==='founder' ? `Welcome, Founder №${p.founderNo||'?'} — the Forge is unlocked and every CD you press will carry the gold mark.`
    : p.tier==='artist' ? `Welcome, Artist №${p.seatNo||'?'} — the Artists Room and Artists & Guardians forum are open to you.`
    : p.tier==='guardian' ? `Welcome, Guardian №${p.seatNo||'?'} — the Guardians Room and Artists & Guardians forum are open to you.`
    : 'Thank you — your Lifetime pass is active and the Forge is unlocked.';
  try{ await showCoverPipOverlay(msg); }catch(e){ alert(msg); }
  try{ renderForumList(); }catch(e){}
  return true;
}

/* ================= COVER PIP (tier badge color picker) =================
   Right after paying, every tier gets shown their "cover PIP" — the rune +
   star badge that goes top-left on every album cover they press — and picks
   its own main color, shadow color and glow/luminosity once. Red's call:
   once saved it's permanent, no re-rolling later, because it's their
   signature. Runes render with Noto Sans Runic (loaded in index.html). */
function hslToHex(h, s, l){
  s/=100; l/=100;
  const k = n => (n + h/30) % 12;
  const a = s * Math.min(l, 1-l);
  const f = n => l - a*Math.max(-1, Math.min(k(n)-3, Math.min(9-k(n), 1)));
  const toHex = x => Math.round(255*x).toString(16).padStart(2,'0');
  return '#'+toHex(f(0))+toHex(f(8))+toHex(f(4));
}
// A general's-rank style star, per Red's spec: five points, a line from each
// tip to the center, shaded on one side for a metallic look, with a small
// sparkle. The shading angle and sparkle position are seeded from the
// member's own license, so every star on their albums looks the same to each
// other but different from everyone else's — and it's permanent, since the
// license never changes once issued.
function hashSeed(str){
  let h = 0;
  for(let i=0;i<str.length;i++){ h = (h*31 + str.charCodeAt(i)) | 0; }
  return Math.abs(h);
}
function starSVG(color, seed, size){
  size = size || 22;
  const cx=50, cy=50, R=46, r=18;
  const pts = [];
  for(let i=0;i<10;i++){
    const ang = (Math.PI/5)*i - Math.PI/2;
    const rad = i%2===0 ? R : r;
    pts.push([cx+rad*Math.cos(ang), cy+rad*Math.sin(ang)]);
  }
  const outerPts = pts.filter((_,i)=>i%2===0);
  const path = 'M'+pts.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join('L')+'Z';
  const lines = outerPts.map(p=>`<line x1="${cx}" y1="${cy}" x2="${p[0].toFixed(1)}" y2="${p[1].toFixed(1)}" stroke="rgba(0,0,0,.35)" stroke-width="1"/>`).join('');
  const shadeAngle = seed % 360;
  const sparkleX = 28 + (seed % 44);
  const sparkleY = 18 + ((seed >> 3) % 34);
  const gradId = 'starGrad' + seed + '_' + Math.random().toString(36).slice(2,7);
  const isGold = color === '#e8c547';
  const dark = isGold ? '#8a6d1d' : '#6c7579';
  const light = isGold ? '#fff3c4' : '#f4f8fa';
  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" style="overflow:visible;flex:none;">
    <defs><linearGradient id="${gradId}" gradientTransform="rotate(${shadeAngle})">
      <stop offset="0%" stop-color="${light}"/><stop offset="55%" stop-color="${color}"/><stop offset="100%" stop-color="${dark}"/>
    </linearGradient></defs>
    <path d="${path}" fill="url(#${gradId})" stroke="rgba(0,0,0,.4)" stroke-width="1"/>
    ${lines}
    <circle cx="${sparkleX}" cy="${sparkleY}" r="2.4" fill="#fff" opacity="0.9"/>
    <line x1="${sparkleX-5}" y1="${sparkleY}" x2="${sparkleX+5}" y2="${sparkleY}" stroke="#fff" stroke-width="0.8" opacity="0.7"/>
    <line x1="${sparkleX}" y1="${sparkleY-5}" x2="${sparkleX}" y2="${sparkleY+5}" stroke="#fff" stroke-width="0.8" opacity="0.7"/>
  </svg>`;
}
async function showCoverPipOverlay(welcomeMsg){
  const lic = localStorage.getItem('spindle_license'); if(!lic) return;
  if(document.getElementById('coverPipOverlay')) return;
  const r = await apiCall('badge?license='+encodeURIComponent(lic), undefined, 9000);
  if(!r || !r.ok || !r.data){ alert(welcomeMsg); return; }
  const info = r.data;
  const starColor = info.stars.color === 'gold' ? '#e8c547' : (info.stars.color === 'silver' ? '#cfd8dc' : '#888');
  const starSeed = hashSeed(lic);
  const runeChar = info.rune != null ? String.fromCharCode(info.rune) : '';

  function preview(main, shadow, glow){
    const g = Math.max(10, Math.min(100, glow));
    const starsHtml = info.stars.count > 0
      ? `<div style="display:flex;gap:3px;filter:drop-shadow(0 0 ${4+g*0.15}px ${shadow});">${Array.from({length:info.stars.count}).map(()=>starSVG(starColor, starSeed)).join('')}</div>`
      : '';
    return `<div style="display:flex;flex-direction:column;align-items:flex-start;gap:4px;">`
      + (runeChar ? `<div style="font-family:'Noto Sans Runic',serif;font-size:40px;line-height:1;color:${main};
          text-shadow:0 0 6px ${shadow}, 0 0 ${8+g*0.3}px ${shadow}, 0 0 ${16+g*0.6}px ${main};">${runeChar}</div>` : '')
      + starsHtml
      + `</div>`;
  }

  const ov = document.createElement('div');
  ov.id = 'coverPipOverlay';
  ov.style.cssText = 'position:fixed;inset:0;z-index:200;background:rgba(0,0,0,.94);display:flex;align-items:center;justify-content:center;padding:24px;overflow-y:auto;';

  if(info.set && info.colors){
    ov.innerHTML = `<div style="max-width:360px;width:100%;border:1px solid #2e4a5c;border-radius:16px;padding:22px;background:rgba(8,10,20,.92);color:#bfeeff;text-align:center;">
      <h3 style="margin:0 0 8px;color:#bfeeff;">Your cover PIP</h3>
      <p style="font-size:13px;opacity:.8;margin:0 0 16px;">Already chosen — it's locked in for good.</p>
      <div style="display:flex;justify-content:center;margin-bottom:16px;">${preview(info.colors.main, info.colors.shadow, info.colors.glow)}</div>
      <button id="pipClose" style="background:linear-gradient(145deg,#3fd0ff,#1d6f8c);border:none;color:#06060a;border-radius:8px;padding:8px 18px;cursor:pointer;font-weight:600;">Close</button>
    </div>`;
    document.body.appendChild(ov);
    document.getElementById('pipClose').onclick = () => ov.remove();
    return;
  }

  let main = hslToHex(200,85,60), shadow = hslToHex(260,85,45), glow = 60;
  ov.innerHTML = `<div style="max-width:380px;width:100%;border:1px solid #2e4a5c;border-radius:16px;padding:22px;background:rgba(8,10,20,.92);color:#bfeeff;text-align:center;">
    <h3 style="margin:0 0 6px;color:#bfeeff;">We would like to present you with this —</h3>
    <p style="font-size:13px;opacity:.85;margin:0 0 4px;">${welcomeMsg||''}</p>
    <p style="font-size:14px;margin:10px 0 16px;">This is your cover PIP. Please select the color your heart desires.</p>
    <div id="pipPreview" style="display:flex;justify-content:center;margin-bottom:18px;min-height:70px;align-items:center;">${preview(main, shadow, glow)}</div>
    <label style="display:block;font-size:11px;opacity:.75;text-align:left;margin-bottom:4px;">Main color</label>
    <input type="range" id="pipMain" min="0" max="360" value="200" style="width:100%;margin-bottom:14px;">
    <label style="display:block;font-size:11px;opacity:.75;text-align:left;margin:0 0 4px 22px;">Shadow color</label>
    <input type="range" id="pipShadow" min="0" max="360" value="260" style="width:85%;margin-left:22px;margin-bottom:14px;">
    <label style="display:block;font-size:11px;opacity:.75;text-align:left;margin-bottom:4px;">Luminosity / glow</label>
    <input type="range" id="pipGlow" min="10" max="100" value="60" style="width:100%;margin-bottom:18px;">
    <label style="display:block;font-size:11px;opacity:.75;text-align:left;margin-bottom:4px;">Your handle (optional)</label>
    <input type="text" id="pipHandle" maxlength="60" placeholder="Pick a name — duplicates get numbered" style="width:100%;margin-bottom:14px;padding:8px;border-radius:6px;border:1px solid #2e4a5c;background:#111;color:#bfeeff;font:inherit;">
    <p style="font-size:11px;opacity:.6;margin:0 0 14px;">Once saved this is permanent — it's your signature, so take your time.</p>
    <button id="pipSave" style="background:linear-gradient(145deg,#3fd0ff,#1d6f8c);border:none;color:#06060a;border-radius:8px;padding:9px 20px;cursor:pointer;font-weight:600;">Lock it in</button>
  </div>`;
  document.body.appendChild(ov);

  const mainEl = document.getElementById('pipMain'), shadowEl = document.getElementById('pipShadow'),
        glowEl = document.getElementById('pipGlow'), prevEl = document.getElementById('pipPreview'),
        handleEl = document.getElementById('pipHandle');
  function redraw(){
    main = hslToHex(+mainEl.value, 85, 60);
    shadow = hslToHex(+shadowEl.value, 85, 45);
    glow = +glowEl.value;
    prevEl.innerHTML = preview(main, shadow, glow);
  }
  mainEl.oninput = redraw; shadowEl.oninput = redraw; glowEl.oninput = redraw;

  document.getElementById('pipSave').onclick = async () => {
    const res = await apiCall('badge', { license: lic, main, shadow, glow, handle: handleEl.value.trim() || undefined }, 9000);
    if(res && res.ok && res.data){
      const assigned = res.data.colors && res.data.colors.handle;
      ov.innerHTML = '<div style="color:#bfeeff;text-align:center;padding:30px;">Locked in — that\'s your signature now.'
        + (assigned ? `<br><span style="opacity:.8;font-size:13px;">You're known here as <b>${assigned.replace(/[<>&]/g,'')}</b>.</span>` : '')
        + '</div>';
      setTimeout(() => ov.remove(), 3200);
    } else {
      alert('Could not save your colors — try again in a moment.');
    }
  };
}
(async function handlePaymentReturn(){
  try{
    const q = new URLSearchParams(location.search); const paid = q.get('paid'); if(!paid) return;
    history.replaceState(null,'',location.pathname);
    if(/^cs_[A-Za-z0-9_]+$/.test(paid)){ if(await claimPayment(paid)){ try{ refreshForgeGate(); }catch(e){} } }
  }catch(e){}
})();

/* ================= FORGE GATE / DONOR WALL ================= */
function getDonorWall(){ return JSON.parse(localStorage.getItem('spindle_donor_wall')||'[]'); }
function saveDonorWall(w){ localStorage.setItem('spindle_donor_wall', JSON.stringify(w)); }
function hasDonated(){ return localStorage.getItem('spindle_forge_unlocked')==='1'; }
function getTier(){ return localStorage.getItem('spindle_tier') || (hasDonated() ? 'lifetime' : 'free'); }
function isFounder(){ return getTier()==='founder'; }
let selectedTier = 'lifetime', forceGate = false;
document.querySelectorAll('#tierPick .tierOpt').forEach(b=>{
  b.onclick = ()=>{
    selectedTier = b.dataset.tier;
    document.querySelectorAll('#tierPick .tierOpt').forEach(x=>x.classList.toggle('active', x===b));
    try{ updatePayLabel(); }catch(e){}
  };
});
function renderDonorWall(){
  const wall = document.getElementById('donorWall');
  const donors = getDonorWall();
  if(!donors.length){ renderEmptyState(wall, 'No donations yet — be the first on the wall.'); return; }
  wall.innerHTML = donors.slice().reverse().map(d =>
    `<div class="donorRow"><b>${d.tier==='founder'?'★ ':''}${esc(d.name)}</b><span>${d.tier==='founder'?'Founder · ':''}${esc(d.amount)}</span></div>`).join('');
}
function refreshForgeGate(){
  const unlocked = hasDonated() && !forceGate;
  document.getElementById('forgeGate').style.display = unlocked ? 'none' : 'flex';
  document.getElementById('forgeForm').style.display = unlocked ? 'flex' : 'none';
  document.getElementById('upgradeRow').style.display = (unlocked && getTier()==='lifetime') ? 'block' : 'none';
  renderDonorWall();
  if(!unlocked) probeService();
}
// Payment is the only path to the Forge now — no honour-system/self-unlock
// backdoor, since that undermined the trustworthy-numbers goal. If the
// payment service isn't reachable, the gate stays shut with a quiet notice
// instead of letting anyone type a name in and unlock it themselves.
let serviceLive = null;
async function probeService(){
  if(serviceLive===null){ const r = await apiCall('pubkey', undefined, 5000); serviceLive = !!(r && r.ok && r.data && r.data.jwk); }
  document.getElementById('payBox').style.display = serviceLive ? 'block' : 'none';
  document.getElementById('honourBox').style.display = serviceLive ? 'none' : 'block';
  updatePayLabel();
}
function updatePayLabel(){
  document.getElementById('payBtn').textContent = selectedTier==='founder' ? 'Pay AU$33 — Founders Edition' : 'Pay AU$3.33 — Lifetime';
}
document.getElementById('payBtn').onclick = async ()=>{
  const btn = document.getElementById('payBtn'); btn.disabled = true;
  const r = await apiCall('checkout', {tier:selectedTier}, 12000);
  btn.disabled = false;
  if(r && r.ok && r.data && r.data.url){ location.href = r.data.url; }
  else alert('Could not start the payment page just now. Nothing was charged. Try again in a moment.');
};
document.getElementById('upgradeFounderBtn').onclick = ()=>{
  selectedTier='founder'; forceGate=true;
  document.querySelectorAll('#tierPick .tierOpt').forEach(x=>x.classList.toggle('active', x.dataset.tier==='founder'));
  refreshForgeGate();
};
document.querySelectorAll('.navbtn').forEach(b=>{
  if(b.dataset.view==='forge') b.addEventListener('click', refreshForgeGate);
});

/* ---- forge door opening cinematic: full sacred-geometry video the first time ever ---- */
function maybePlayForgeDoor(){
  if(localStorage.getItem('spindle_forge_seen')==='1') return;
  const overlay = document.getElementById('forgeDoorOverlay');
  const video = document.getElementById('forgeDoorVideo');
  video.src = nextVideo();
  overlay.classList.add('show');
  video.play().catch(()=>{});
  function finish(){
    localStorage.setItem('spindle_forge_seen','1');
    overlay.classList.remove('show');
    video.pause();
    video.removeEventListener('ended', finish);
  }
  video.addEventListener('ended', finish);
  video.addEventListener('error', finish, {once:true});
  document.getElementById('forgeDoorSkip').onclick = finish;
}
document.querySelectorAll('.navbtn').forEach(b=>{
  if(b.dataset.view==='forge') b.addEventListener('click', maybePlayForgeDoor);
});

/* ================= FORGE ================= */
let pendingCoverFile=null, pendingCoverPreviewURL=null;
document.getElementById('coverPick').onclick = ()=>document.getElementById('coverFile').click();
document.getElementById('coverFile').onchange = (e)=>{
  const f = e.target.files[0]; if(!f) return;
  pendingCoverFile = f;
  if(pendingCoverPreviewURL) URL.revokeObjectURL(pendingCoverPreviewURL);
  pendingCoverPreviewURL = URL.createObjectURL(f);
  document.getElementById('coverPick').style.backgroundImage = `url(${pendingCoverPreviewURL})`;
  document.getElementById('coverPick').textContent='';
};
document.getElementById('trackFile').onchange = (e)=>{
  const files = Array.from(e.target.files).slice(0,13);
  const wrap = document.getElementById('lyricsFields');
  wrap.innerHTML = files.map((f,i)=>`
    <div class="lyricRow">
      <label>Track ${i+1} lyrics (optional)</label>
      <textarea class="lyricInput" rows="2" placeholder="Paste lyrics for this track..."></textarea>
    </div>`).join('');
};
function forgeMessage(text, kind){
  const el = document.getElementById('forgeStatus');
  el.textContent = text;
  el.style.display = 'block';
  el.style.background = kind==='error' ? 'rgba(200,40,40,.15)' : kind==='ok' ? 'rgba(40,160,90,.15)' : 'rgba(232,197,71,.1)';
  el.style.border = '1px solid ' + (kind==='error' ? '#a33' : kind==='ok' ? '#2a5' : 'var(--gold-dk)');
  el.style.color = kind==='error' ? '#ff8a8a' : kind==='ok' ? '#8fe8b0' : 'var(--gold-lt)';
}
document.getElementById('saveAlbumBtn').onclick = async ()=>{
  const title = document.getElementById('albumTitle').value.trim();
  const artist = document.getElementById('albumArtist').value.trim();
  const notes = document.getElementById('albumNotes').value.trim();
  let files = Array.from(document.getElementById('trackFile').files);
  const videoFile = document.getElementById('videoFile').files[0] || null;
  if(!title){ forgeMessage('Give the album a title.','error'); return; }
  if(settings.coverRequired && !pendingCoverFile){ forgeMessage('A cover image is required.','error'); return; }
  if(!files.length){ forgeMessage('Add at least one audio track.','error'); return; }
  if(videoFile && files.length>1){ forgeMessage('A music video can only be attached to a Single — one track only.','error'); return; }
  if(files.length>13){ forgeMessage('Max 13 main tracks — trimming to the first 13.'); files = files.slice(0,13); }
  forgeMessage('Pressing your CD… please wait.');

  try{
    // store each track as a real blob in IndexedDB; only the ID goes into localStorage
    const trackIds = [];
    for(const f of files){
      const id = genMediaId('track');
      await idbPut(id, f);
      trackIds.push(id);
    }
    const secretTracks = [];
    for(let i=1;i<=3;i++){
      const fEl = document.getElementById('secretFile'+i);
      const reqEl = document.getElementById('secretReq'+i);
      if(fEl.files[0]){
        const id = genMediaId('secret');
        await idbPut(id, fEl.files[0]);
        secretTracks.push({ fileId:id, requiredPlays: parseInt(reqEl.value,10)||1 });
      }
    }

    let coverId=null, coverHash=null;
    if(pendingCoverFile){
      coverId = genMediaId('cover');
      await idbPut(coverId, pendingCoverFile);
      coverHash = await hashFile(pendingCoverFile);
    }

    let videoId=null;
    if(videoFile){
      videoId = genMediaId('video');
      await idbPut(videoId, videoFile);
    }

    const albums = getAlbums();
    const buildNumber = nextBuildNumber();
    const lyricInputs = document.querySelectorAll('#lyricsFields .lyricInput');
    const lyrics = trackIds.map((t,i)=> (lyricInputs[i] ? lyricInputs[i].value.trim() : ''));
    const newAlbum = {
      title, artist, coverId, coverHash, notes,
      tracks: trackIds, lyrics, secretTracks,
      videoId, isSingle: !!videoId,
      buildNumber, createdAt: Date.now(),
      copyCount: 0, cleanPlays: 0,
      founder: isFounder()
    };
    newAlbum.albumHash = await sha256([title, artist, trackIds.join(','), newAlbum.createdAt].join('|'));
    // recycled-cover detection: hash-based, so it catches the same image even re-picked from a different file
    if(coverHash){
      const matches = albums.filter(a=>a && a.coverHash===coverHash);
      if(matches.length){
        newAlbum.recycledCover = true;
        matches.forEach(a=>{ a.recycledCover = true; });
      }
    }
    albums.push(newAlbum);
    saveAlbums(albums);
    await ledgerAppend(`"${title}" produced`, buildNumber);
    let mintNote = '';
    try{ const mn = await mintAlbum(newAlbum); if(mn){ saveAlbums(albums); mintNote = ` Global mint №${mn}${newAlbum.first100?' (first 100!)':''}.`; } }catch(e){}
    const stats = getStats(); stats.created = (stats.created||0)+1; saveStats(stats);
    pendingCoverFile=null;
    if(pendingCoverPreviewURL){ URL.revokeObjectURL(pendingCoverPreviewURL); pendingCoverPreviewURL=null; }
    document.getElementById('coverPick').style.backgroundImage='';
    document.getElementById('coverPick').textContent='Tap to choose artwork';
    document.getElementById('albumTitle').value='';
    document.getElementById('albumArtist').value='';
    document.getElementById('albumNotes').value='';
    document.getElementById('trackFile').value='';
    document.getElementById('videoFile').value='';
    document.getElementById('lyricsFields').innerHTML='';
    for(let i=1;i<=3;i++){ document.getElementById('secretFile'+i).value=''; }
    buildShelf();
    estimateData();
    forgeMessage('Pressed and saved to the Shelf.' + mintNote,'ok');
  }catch(err){
    console.error('Save failed:', err);
    forgeMessage('Save failed: ' + (err && err.message ? err.message : String(err)) +
      ' — usually means storage is full or blocked (private browsing, or low device space).', 'error');
  }
};

/* ================= CONTEST / COUNTDOWN / WALL OF FAME ================= */
function pendingEntryImgFromCover(blob, previewURL, suggestedName){
  pendingEntryBlob = blob;
  document.getElementById('entryPick').style.backgroundImage = `url(${previewURL})`;
  document.getElementById('entryPick').textContent='';
  if(suggestedName && !document.getElementById('entryName').value){
    document.getElementById('entryName').value = suggestedName;
  }
  document.querySelector('.navbtn[data-view="contest"]').click();
}
function monthKeyOf(d){ return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`; }
function endOfMonth(d){ return new Date(d.getFullYear(), d.getMonth()+1, 1, 0,0,0) - 1000; }

function tickCountdown(){
  const now = new Date();
  const target = endOfMonth(now);
  let diff = Math.max(0, target - now.getTime());
  const d = Math.floor(diff/86400000); diff-=d*86400000;
  const h = Math.floor(diff/3600000); diff-=h*3600000;
  const m = Math.floor(diff/60000); diff-=m*60000;
  const s = Math.floor(diff/1000);
  const set=(id,v)=>{ const el=document.getElementById(id); if(el) el.textContent=String(v).padStart(2,'0'); };
  set('cd-d',d); set('cd-h',h); set('cd-m',m); set('cd-s',s);
}
setInterval(tickCountdown, 1000);
tickCountdown();

function getEntries(){ return JSON.parse(localStorage.getItem('spindle_contest_entries')||'[]'); }
function saveEntries(e){ localStorage.setItem('spindle_contest_entries', JSON.stringify(e)); }

function winnersByMonth(entries){
  // deterministic winner = earliest submission of any month that has already ended
  const groups = {};
  entries.forEach(e=>{ (groups[e.monthKey] = groups[e.monthKey]||[]).push(e); });
  const currentKey = monthKeyOf(new Date());
  const winners = {};
  Object.keys(groups).forEach(k=>{
    if(k===currentKey) return; // month still in progress, no winner yet
    const sorted = groups[k].slice().sort((a,b)=>a.ts-b.ts);
    winners[k] = sorted[0].ts;
  });
  return winners;
}

function buildFameGrid(){
  const grid = document.getElementById('fameGrid');
  grid.innerHTML='';
  const entries = getEntries();
  if(!entries.length){
    renderEmptyState(grid, 'No entries yet — be the first on the wall.');
    return;
  }
  const winners = winnersByMonth(entries);
  entries.slice().sort((a,b)=>b.ts-a.ts).forEach(e=>{
    const isWinner = winners[e.monthKey] === e.ts;
    const card = document.createElement('div');
    card.className = 'fameCard' + (isWinner ? ' winner':'');
    card.innerHTML = `<img alt="${esc(e.name)}">
      <div class="fc-name"><span>${esc(e.name)}</span>${isWinner ? '<span class="fc-crown">♛</span>':''}</div>`;
    grid.appendChild(card);
    resolveCoverURL(e.imgId).then(url=>{ if(url) card.querySelector('img').src=url; });
  });
}

let pendingEntryBlob = null;
document.getElementById('entryPick').onclick = ()=>document.getElementById('entryFile').click();
document.getElementById('entryFile').onchange = (e)=>{
  const f = e.target.files[0]; if(!f) return;
  pendingEntryBlob = f;
  const url = URL.createObjectURL(f);
  document.getElementById('entryPick').style.backgroundImage = `url(${url})`;
  document.getElementById('entryPick').textContent='';
};
document.getElementById('entryDesc').addEventListener('input', ()=>{
  const len = document.getElementById('entryDesc').value.length;
  document.getElementById('entryDescCount').textContent = `${len} / 288 (min 69)`;
});
document.getElementById('entrySubmit').onclick = async ()=>{
  const name = document.getElementById('entryName').value.trim();
  const desc = document.getElementById('entryDesc').value.trim();
  if(!name){ alert('Add your name or handle.'); return; }
  if(!pendingEntryBlob){ alert('Choose an artwork image first.'); return; }
  if(desc.length<69 || desc.length>288){ alert('Description must be between 69 and 288 characters.'); return; }
  const imgId = genMediaId('entry');
  await idbPut(imgId, pendingEntryBlob);
  const entries = getEntries();
  entries.push({ name, imgId, desc, ts: Date.now(), monthKey: monthKeyOf(new Date()) });
  saveEntries(entries);
  pendingEntryBlob = null;
  document.getElementById('entryPick').style.backgroundImage='';
  document.getElementById('entryPick').textContent='Tap to choose your artwork';
  document.getElementById('entryName').value='';
  document.getElementById('entryDesc').value='';
  document.getElementById('entryDescCount').textContent='0 / 288 (min 69)';
  buildFameGrid();
  estimateData();
  alert('Entered! Good luck this month.');
};
buildFameGrid();

/* ================= SHELF SHORTCUT ================= */
document.getElementById('shelfShortcutBtn').onclick = ()=>{
  document.querySelector('.navbtn[data-view="shelf"]').click();
};

/* ================= RARE ALTERNATE CLICK SOUND =================
   Normal clicks are silent/whistle as already wired. Very rarely (escalating gaps:
   ~1-in-100, then ~1-in-200...) a click plays a strange little synthesized blip instead. */
let rareClickCount = parseInt(localStorage.getItem('spindle_rare_click_count')||'0',10);
let rareClickNext = parseInt(localStorage.getItem('spindle_rare_click_next')|| '100',10);
function playRareSound(){
  try{
    const ctx = new (window.AudioContext||window.webkitAudioContext)();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type='sine'; o.frequency.setValueAtTime(300,ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(1800, ctx.currentTime+.4);
    g.gain.setValueAtTime(.12,ctx.currentTime); g.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.45);
    o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime+.45);
  }catch(e){}
}
document.addEventListener('click', (e)=>{
  if(!e.target.closest('button')) return;
  rareClickCount++;
  if(rareClickCount>=rareClickNext){
    playRareSound();
    rareClickCount = 0;
    rareClickNext = rareClickNext + 100; // gaps grow: 100, then 200, then 300...
    localStorage.setItem('spindle_rare_click_next', String(rareClickNext));
  }
  localStorage.setItem('spindle_rare_click_count', String(rareClickCount));
});

/* ================= DATE EASTER EGG ================= */
(function dateEgg(){
  const day = new Date().getDate().toString();
  if(day.includes('4')){
    setTimeout(()=>{
      try{
        const ctx = new (window.AudioContext||window.webkitAudioContext)();
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type='sawtooth'; o.frequency.setValueAtTime(70,ctx.currentTime);
        o.frequency.linearRampToValueAtTime(35, ctx.currentTime+.5);
        g.gain.setValueAtTime(.2,ctx.currentTime); g.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.5);
        o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime+.5);
      }catch(e){}
    }, 4000);
  }
})();

/* ================= PARODY FLASH PAGES =================
   Genuinely irregular: no fixed rhythm. Each time the app opens, we may or may not flash a
   joke page for a random short duration, then go quiet for a random (growing then resetting)
   number of opens before it can happen again. This approximates "sometimes soon, sometimes ages,
   sometimes a blink, sometimes it lingers" without hard-coding one exact fixed schedule. */
let appOpenCount = parseInt(localStorage.getItem('spindle_app_opens')||'0',10) + 1;
localStorage.setItem('spindle_app_opens', String(appOpenCount));
let parodyNextAt = parseInt(localStorage.getItem('spindle_parody_next')|| '4',10);
function maybeFlashParody(){
  if(appOpenCount < parodyNextAt) return;
  const duration = [2,10,30][Math.floor(Math.random()*3)] * 1000;
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;z-index:99;background:#000;display:flex;align-items:center;justify-content:center;';
  overlay.innerHTML = `<img src="${ART_POOL[Math.floor(Math.random()*ART_POOL.length)]}" style="max-width:90%;max-height:90%;">`;
  document.body.appendChild(overlay);
  setTimeout(()=>overlay.remove(), duration);
  const gaps = [20,25,30,40,55];
  parodyNextAt = appOpenCount + gaps[Math.floor(Math.random()*gaps.length)];
  localStorage.setItem('spindle_parody_next', String(parodyNextAt));
}

/* ================= WISDOM LINES =================
   Original aphorisms written for ABCC's own voice — not quotes from any real text,
   to avoid misattributing lines to actual religious or philosophical works. */
const WISDOM_LINES = [
  "The album finishes itself the moment you stop performing for someone else.",
  "A copy is not less real than the first pressing. Nothing loses its truth by being repeated.",
  "The empty slot on the shelf is not failure — it is the shape of what's coming.",
  "You do not need the machine's permission to make the sound.",
  "What you build in private still changes the room when you finally play it.",
  "The dust on an old case is proof it was loved once, not proof it was forgotten."
];
function maybeShowWisdom(){
  if(Math.random() < 0.02){
    const line = WISDOM_LINES[Math.floor(Math.random()*WISDOM_LINES.length)];
    const toast = document.createElement('div');
    toast.style.cssText = 'position:fixed;bottom:20px;left:50%;transform:translateX(-50%);z-index:60;'+
      'max-width:85%;text-align:center;background:rgba(0,0,0,.85);border:1px solid var(--gold-dk);'+
      'color:var(--gold-lt);padding:12px 18px;border-radius:10px;font-size:13px;font-style:italic;';
    toast.textContent = line;
    document.body.appendChild(toast);
    setTimeout(()=>toast.remove(), 6000);
  }
}
document.querySelectorAll('.navbtn').forEach(b=>b.addEventListener('click', maybeShowWisdom));

/* ================= GEOMETRY CLICK-TO-LEARN ================= */
const GEOMETRY_LORE = [
  { name:"Flower of Life", text:"Built from overlapping circles, each centered on the next — the same repeating ratio that shows up in how sound waves interfere with each other, reinforcing at some points and canceling at others. Cymatics (visible patterns made by sound vibrating a surface) often produce shapes strikingly close to this one." },
  { name:"Metatron's Cube", text:"Drawn by connecting the centers of thirteen spheres, it contains the outlines of every Platonic solid inside it. Traditionally used as a meditative focus point — the idea being that tracing ordered geometry with attention has a settling effect on the mind." },
  { name:"The Golden Ratio (φ)", text:"1.618… — a ratio that shows up in spirals, harmonics, and proportion systems across nature and music alike. Some musical scales and instrument designs deliberately echo it because intervals related to φ tend to sound consonant rather than dissonant." },
  { name:"Harmonic Spirals", text:"A single note is rarely just one frequency — it's a fundamental tone plus a spiral of overtones above it, each a whole-number multiple of the first. That stack of overtones is most of what makes one instrument sound different from another playing the same note." }
];
function showGeometryLore(){
  const g = GEOMETRY_LORE[Math.floor(Math.random()*GEOMETRY_LORE.length)];
  alert(`${g.name}\n\n${g.text}`);
}

/* ================= SIMPLE FIRST-RUN TUTORIAL ================= */
function maybeShowTutorial(){
  if(localStorage.getItem('spindle_tutorial_seen')==='1') return;
  localStorage.setItem('spindle_tutorial_seen','1');
  alert(
    "Quick orientation:\n\n"+
    "• Forge builds new albums (needs a small donation to unlock)\n"+
    "• Shelf holds everything you've collected — tap a case to play it\n"+
    "• Player is where discs actually spin\n\n"+
    "Everything else — Chart, Ledger, Contest, Settings — is worth just wandering into. "+
    "Not everything in this app announces itself."
  );
}

/* ================= DEV DASHBOARD =================
   Alt+Shift+D asks for the dev login once, then opens a real dashboard:
   mint/list/toggle access codes, read contact messages, and a rolling
   analytics summary (event counts + unique visitors). Nothing here is
   guessed — every number comes straight from the server. */
async function devPost(route, u, p, extra){
  return apiCall(route, { u, p, ...(extra||{}) }, 9000);
}
function devRow(label, value){
  return `<div style="display:flex;justify-content:space-between;gap:10px;padding:4px 0;border-bottom:1px solid #1d2d38;font-size:12px;">
    <span style="opacity:.7;">${label}</span><span style="color:#bfeeff;text-align:right;">${value}</span></div>`;
}
// Red's spec: when a visitor trips the IP lockout, the whole dashboard frame
// gently pulses red until he's dealt with it — the one deliberate carve-out
// from the standing "no red anywhere" rule, agreed explicitly for this alert.
function ensureDevPulseStyle(){
  if(document.getElementById('devPulseStyle')) return;
  const st = document.createElement('style');
  st.id = 'devPulseStyle';
  st.textContent = `
    @keyframes devRedPulse {
      0%,100% { box-shadow: 0 0 18px 2px rgba(255,40,40,.35), inset 0 0 30px rgba(255,40,40,.08); border-color: rgba(255,70,70,.5); }
      50%     { box-shadow: 0 0 38px 10px rgba(255,40,40,.75), inset 0 0 50px rgba(255,40,40,.18); border-color: rgba(255,90,90,.9); }
    }
    .devAlertPulse { animation: devRedPulse 2.2s ease-in-out infinite; border: 1px solid rgba(255,70,70,.5) !important; }
  `;
  document.head.appendChild(st);
}
async function openDevDashboard(u, p){
  if(document.getElementById('devDashOverlay')) return;
  ensureDevPulseStyle();
  const ov = document.createElement('div');
  ov.id = 'devDashOverlay';
  ov.style.cssText = 'position:fixed;inset:0;z-index:250;background:rgba(0,0,0,.95);overflow-y:auto;padding:20px;color:#bfeeff;';
  ov.innerHTML = `<div id="devDashFrame" style="max-width:560px;margin:0 auto;border-radius:16px;border:1px solid transparent;padding:4px;transition:border-color .3s;">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
      <h2 style="margin:0;color:#bfeeff;">Dev Dashboard</h2>
      <button id="devClose" style="background:none;border:1px solid #2e4a5c;color:#6f9cb5;border-radius:8px;padding:6px 12px;cursor:pointer;">Close</button>
    </div>
    <div id="devSecurityBox" style="display:none;background:rgba(40,8,8,.8);border:1px solid #6b2a2a;border-radius:12px;padding:14px;margin-bottom:14px;">
      <h3 style="margin:0 0 8px;font-size:14px;color:#ff8a8a;">⚠ Lockout tripped</h3>
      <div id="devSecurityList"></div>
    </div>
    <div style="background:rgba(8,10,20,.8);border:1px solid #2e4a5c;border-radius:12px;padding:14px;margin-bottom:14px;">
      <h3 style="margin:0 0 8px;font-size:14px;color:#3fd0ff;">Mint an access code</h3>
      <select id="devKind" style="width:100%;margin-bottom:8px;padding:7px;border-radius:6px;border:1px solid #2e4a5c;background:#111;color:#bfeeff;">
        <option value="full_access">Full access</option>
        <option value="founder_access">Founder access</option>
        <option value="artist_access">Artist access</option>
        <option value="guardian_access">Guardian access</option>
        <option value="lifetime_access">Lifetime access</option>
        <option value="beta_tester">Beta tester</option>
      </select>
      <input id="devNote" type="text" placeholder="Note (optional)" style="width:100%;margin-bottom:8px;padding:7px;border-radius:6px;border:1px solid #2e4a5c;background:#111;color:#bfeeff;font:inherit;">
      <label style="display:block;font-size:11px;opacity:.7;margin-bottom:4px;">Expires (leave blank for no time limit)</label>
      <input id="devExpiry" type="date" style="width:100%;margin-bottom:10px;padding:7px;border-radius:6px;border:1px solid #2e4a5c;background:#111;color:#bfeeff;font:inherit;">
      <button id="devMint" style="background:linear-gradient(145deg,#3fd0ff,#1d6f8c);border:none;color:#06060a;border-radius:8px;padding:8px 16px;cursor:pointer;font-weight:600;">Mint code</button>
    </div>
    <div id="devCodesBox" style="background:rgba(8,10,20,.8);border:1px solid #2e4a5c;border-radius:12px;padding:14px;margin-bottom:14px;">
      <h3 style="margin:0 0 8px;font-size:14px;color:#3fd0ff;">Active codes</h3>
      <div id="devCodesList">Loading…</div>
    </div>
    <div id="devContactsBox" style="background:rgba(8,10,20,.8);border:1px solid #2e4a5c;border-radius:12px;padding:14px;margin-bottom:14px;">
      <h3 style="margin:0 0 8px;font-size:14px;color:#3fd0ff;">Messages to you</h3>
      <div id="devContactsList">Loading…</div>
    </div>
    <div style="background:rgba(8,10,20,.8);border:1px solid #2e4a5c;border-radius:12px;padding:14px;">
      <h3 style="margin:0 0 8px;font-size:14px;color:#3fd0ff;">Site analytics</h3>
      <div id="devAnalytics">Loading…</div>
    </div>
  </div>`;
  document.body.appendChild(ov);
  document.getElementById('devClose').onclick = () => ov.remove();

  async function refreshCodes(){
    const r = await devPost('dev-codes-list', u, p);
    const box = document.getElementById('devCodesList');
    if(!r || !r.ok || !r.data){ box.textContent = 'Could not load.'; return; }
    const codes = r.data.codes || [];
    if(!codes.length){ box.innerHTML = '<p style="opacity:.6;font-size:12px;">No codes minted yet.</p>'; return; }
    box.innerHTML = codes.map(c => `
      <div style="border-bottom:1px solid #1d2d38;padding:8px 0;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <b style="letter-spacing:1px;">${c.code}</b>
          <span style="font-size:11px;opacity:.7;">${c.kind}${c.active?'':' · off'}</span>
        </div>
        <div style="font-size:11px;opacity:.6;margin:3px 0;">${c.note?esc(c.note)+' · ':''}used ${c.uses}× ${c.expiresAt?('· expires '+new Date(c.expiresAt).toLocaleDateString()):'· no time limit'}</div>
        <div style="display:flex;gap:6px;">
          <button data-code="${c.code}" class="devShare" style="font-size:11px;background:none;border:1px solid #2e4a5c;color:#6f9cb5;border-radius:6px;padding:3px 8px;cursor:pointer;">Copy</button>
          <button data-code="${c.code}" data-active="${c.active?'0':'1'}" class="devToggle" style="font-size:11px;background:none;border:1px solid #2e4a5c;color:#6f9cb5;border-radius:6px;padding:3px 8px;cursor:pointer;">${c.active?'Turn off':'Turn on'}</button>
        </div>
      </div>`).join('');
    box.querySelectorAll('.devShare').forEach(b => b.onclick = () => {
      navigator.clipboard?.writeText(b.dataset.code).then(()=>alert('Copied: '+b.dataset.code)).catch(()=>alert(b.dataset.code));
    });
    box.querySelectorAll('.devToggle').forEach(b => b.onclick = async () => {
      await devPost('dev-codes-toggle', u, p, { code: b.dataset.code, active: b.dataset.active==='1' });
      refreshCodes();
    });
  }
  async function refreshContacts(){
    const r = await devPost('dev-contacts', u, p);
    const box = document.getElementById('devContactsList');
    if(!r || !r.ok || !r.data){ box.textContent = 'Could not load.'; return; }
    const msgs = r.data.messages || [];
    box.innerHTML = msgs.length ? msgs.slice(0,30).map(m => `
      <div style="border-bottom:1px solid #1d2d38;padding:8px 0;font-size:12px;">
        <div style="opacity:.6;">${new Date(m.ts).toLocaleString()} ${m.email?('· '+esc(m.email)):''} · ${esc(m.ip)}</div>
        <div>${esc(m.message)}</div>
      </div>`).join('') : '<p style="opacity:.6;font-size:12px;">No messages yet.</p>';
  }
  async function refreshAnalytics(){
    const r = await devPost('dev-analytics', u, p);
    const box = document.getElementById('devAnalytics');
    if(!r || !r.ok || !r.data){ box.textContent = 'Could not load.'; return; }
    const { totalEvents, uniqueVisitors, uniqueSessions, byEvent, byPath, byReferrer, byUA } = r.data;
    const section = (title, obj, n) => {
      const entries = Object.entries(obj||{}).sort((a,b)=>b[1]-a[1]).slice(0, n||10);
      if(!entries.length) return '';
      return `<div style="margin-top:10px;font-size:11px;opacity:.75;">${title}</div>` + entries.map(([k,v]) => devRow(esc(k)||'(none)', v)).join('');
    };
    box.innerHTML = devRow('Total events logged', totalEvents) + devRow('Unique visitor IPs', uniqueVisitors) + devRow('Unique sessions', uniqueSessions)
      + section('By event', byEvent, 15)
      + section('By page', byPath, 10)
      + section('By referrer', byReferrer, 10)
      + section('By browser/device', byUA, 10);
  }
  async function refreshSecurity(){
    const r = await devPost('dev-blocks', u, p);
    const frame = document.getElementById('devDashFrame');
    const box = document.getElementById('devSecurityBox');
    const list = document.getElementById('devSecurityList');
    if(!r || !r.ok || !r.data){ return; }
    const blocks = r.data.blocks || [];
    const active = blocks.filter(b => b.active);
    const unacked = active.filter(b => !b.acknowledged);
    if(active.length){
      box.style.display = 'block';
      list.innerHTML = active.map(b => {
        const appeal = (b.appeals && b.appeals[0]) || null;
        const contactLine = appeal
          ? `Contact: ${appeal.email ? esc(appeal.email) : '(no email given)'} — &ldquo;${esc(appeal.message).slice(0,220)}&rdquo;`
          : 'No message from them yet.';
        return `
        <div style="border-bottom:1px solid #6b2a2a;padding:7px 0;font-size:12px;${b.acknowledged?'opacity:.55;':''}">
          <div><b>IP: ${esc(b.ip)}</b> — ${esc(b.reason||'unauthorized change attempt')}${b.acknowledged?' · cleared':''}</div>
          <div style="opacity:.65;margin:2px 0 4px;">${new Date(b.ts).toLocaleString()}</div>
          <div style="opacity:.85;margin:0 0 6px;">${contactLine}</div>
          <div style="display:flex;gap:6px;">
            ${b.acknowledged ? '' : `<button data-ip="${esc(b.ip)}" class="devAck" style="font-size:11px;background:none;border:1px solid #6f9cb5;color:#6f9cb5;border-radius:6px;padding:3px 8px;cursor:pointer;">Clear alert</button>`}
            <button data-ip="${esc(b.ip)}" class="devUnblock" style="font-size:11px;background:none;border:1px solid #ff8a8a;color:#ff8a8a;border-radius:6px;padding:3px 8px;cursor:pointer;">Lift this lockout</button>
          </div>
        </div>`;
      }).join('');
      list.querySelectorAll('.devAck').forEach(b => b.onclick = async () => {
        await devPost('dev-blocks-ack', u, p, { ip: b.dataset.ip });
        refreshSecurity();
      });
      list.querySelectorAll('.devUnblock').forEach(b => b.onclick = async () => {
        await devPost('dev-unblock', u, p, { ip: b.dataset.ip });
        refreshSecurity();
      });
    } else {
      box.style.display = 'none';
      list.innerHTML = '';
    }
    // Only an unacknowledged active lockout keeps the frame pulsing — once
    // Red clears it, the record stays listed above (greyed out) but the
    // alert goes quiet, same as he asked for.
    if(unacked.length){ frame.classList.add('devAlertPulse'); } else { frame.classList.remove('devAlertPulse'); }
  }
  document.getElementById('devMint').onclick = async () => {
    const kind = document.getElementById('devKind').value;
    const note = document.getElementById('devNote').value.trim();
    const exp = document.getElementById('devExpiry').value;
    const expiresAt = exp ? new Date(exp+'T23:59:59').getTime() : null;
    const r = await devPost('dev-codes-mint', u, p, { kind, note, expiresAt });
    if(r && r.ok && r.data && r.data.code){ document.getElementById('devNote').value=''; refreshCodes(); }
    else alert('Could not mint that code.');
  };
  refreshCodes(); refreshContacts(); refreshAnalytics(); refreshSecurity(); renderGuardianApps(u, p);
  // Keep watching while the dashboard stays open, so a lockout tripped
  // mid-session still starts the red pulse without needing a reopen.
  const secInterval = setInterval(refreshSecurity, 10000);
  document.getElementById('devClose').addEventListener('click', () => clearInterval(secInterval), { once: true });
}
function tryDevLogin(){
  const u = prompt('User:'); const p = prompt('Pass:');
  if(u===null || p===null) return;
  sha256((u||'').trim().toUpperCase()+':'+(p||'').trim().toUpperCase()).then(hx=>{
    if(hx==='16afa9744e64fcaf961230ac25eab5be9669bb0a25c69f9c598660bfff5d9989'){
      openDevDashboard(u, p);
    } else {
      alert('Wrong login.');
    }
  });
}
document.addEventListener('keydown', (e)=>{
  if(e.altKey && e.shiftKey && e.key.toUpperCase()==='D'){ tryDevLogin(); }
});
/* URL shortcut: albumbuildercyphercodex.com/REDDEV4444 opens the same login
   prompt as Alt+Shift+D, so Red can reach it straight from a bookmark on his
   phone. It's a shortcut to the login box, not a bypass — he still has to
   type the real username and password. Needs the matching Netlify redirect
   (see netlify.toml) so that path serves this page instead of a 404. */
(function devUrlShortcut(){
  if(/^\/reddev4444\/?$/i.test(location.pathname)){ tryDevLogin(); }
})();

/* ================= CONTACT THE DEVELOPER =================
   A small, always-present way to reach Red directly — his own request:
   "somewhere on the website for people to contact the developer." */
(function addContactButton(){
  const btn = document.createElement('button');
  btn.textContent = '✉';
  btn.title = 'Contact the developer';
  btn.style.cssText = 'position:fixed;bottom:16px;right:16px;z-index:150;width:40px;height:40px;border-radius:50%;'+
    'background:rgba(8,10,20,.85);border:1px solid #2e4a5c;color:#6f9cb5;font-size:16px;cursor:pointer;';
  btn.onclick = () => {
    if(document.getElementById('contactOverlay')) return;
    const ov = document.createElement('div');
    ov.id = 'contactOverlay';
    ov.style.cssText = 'position:fixed;inset:0;z-index:200;background:rgba(0,0,0,.92);display:flex;align-items:center;justify-content:center;padding:24px;';
    ov.innerHTML = `<div style="max-width:380px;width:100%;border:1px solid #2e4a5c;border-radius:16px;padding:20px;background:rgba(8,10,20,.92);color:#bfeeff;">
      <h3 style="margin:0 0 10px;color:#bfeeff;">Message the developer</h3>
      <input id="contactEmail" type="text" placeholder="Your email (optional)" style="width:100%;margin-bottom:6px;padding:8px;border-radius:6px;border:1px solid #2e4a5c;background:#111;color:#bfeeff;font:inherit;">
      <textarea id="contactMsg" rows="5" placeholder="What's on your mind?" style="width:100%;padding:8px;border-radius:6px;border:1px solid #2e4a5c;background:#111;color:#bfeeff;font:inherit;"></textarea>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px;">
        <button id="contactCancel" style="background:none;border:1px solid #2e4a5c;color:#6f9cb5;border-radius:8px;padding:8px 14px;cursor:pointer;">Close</button>
        <button id="contactSend" style="background:linear-gradient(145deg,#3fd0ff,#1d6f8c);border:none;color:#06060a;border-radius:8px;padding:8px 14px;cursor:pointer;font-weight:600;">Send</button>
      </div>
    </div>`;
    document.body.appendChild(ov);
    document.getElementById('contactCancel').onclick = () => ov.remove();
    document.getElementById('contactSend').onclick = async () => {
      const email = document.getElementById('contactEmail').value.trim();
      const message = document.getElementById('contactMsg').value.trim();
      if(!message){ alert('Write a message first.'); return; }
      const r = await apiCall('contact', { email, message }, 9000);
      if(r && r.ok){ ov.innerHTML = '<div style="color:#bfeeff;text-align:center;padding:30px;">Sent — thanks.</div>'; setTimeout(()=>ov.remove(), 2200); }
      else alert('Could not send that just now — try again in a moment.');
    };
  };
  document.body.appendChild(btn);
})();

/* ================= LIGHTWEIGHT ANALYTICS =================
   Fire-and-forget: every nav click and every button press logs one event.
   Red's call: capture everything that could plausibly be useful later, so
   each event also carries the browser/UA, language, timezone, screen and
   viewport size, where they came from (referrer), their tier if they're a
   member, and a per-browser session id (so separate clicks can be grouped
   back into one visit later) — never blocks the UI, and never retried if a
   send fails. */
function getSessionId(){
  try{
    let id = localStorage.getItem('spindle_session_id');
    if(!id){ id = (crypto.randomUUID ? crypto.randomUUID() : (Date.now()+'-'+Math.random().toString(36).slice(2))); localStorage.setItem('spindle_session_id', id); }
    return id;
  }catch(e){ return ''; }
}
function track(eventName){
  try{
    const meta = {
      ua: navigator.userAgent || '',
      referrer: document.referrer || '',
      lang: navigator.language || '',
      tz: Intl.DateTimeFormat().resolvedOptions().timeZone || '',
      screen: (screen.width||'')+'x'+(screen.height||''),
      viewport: (window.innerWidth||'')+'x'+(window.innerHeight||''),
      sessionId: getSessionId(),
      tier: localStorage.getItem('spindle_tier') || '',
    };
    apiCall('track', { event: eventName, path: location.pathname, meta }, 4000);
  }catch(e){}
}
track('page_view');
document.addEventListener('click', (e)=>{
  const b = e.target.closest('button, .navbtn');
  if(!b) return;
  const label = b.dataset.view ? ('nav:'+b.dataset.view) : (b.id ? ('click:'+b.id) : 'click:button');
  track(label);
});

