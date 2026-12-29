/* ================= FORUMS =================
   Six rooms: Everyone (open), Lifetime Hall, Artists Room, Guardians Room,
   Artists & Guardians (shared), and a private Founders Room. Access is
   enforced server-side (lib/core.mjs) — this file just reflects the same
   rules so locked rooms look locked before you even try. */
const FORUM_ROOMS = [
  { id:'everyone',         name:'Everyone',            blurb:'Open to anyone — no tier needed.' },
  { id:'lifetime',         name:'Lifetime Hall',       blurb:'For Lifetime members and up.', buyTier:'lifetime' },
  { id:'artists',          name:'Artists Room',        blurb:'33 seats — real input into the art and presentation of the site.', buyTier:'artist' },
  { id:'guardians',        name:'Guardians Room',      blurb:'12 seats — reading submissions, testing features, helping newcomers.', buyTier:'guardian' },
  { id:'artistsGuardians', name:'Artists & Guardians', blurb:'Shared space for both tiers.' },
  { id:'founders',         name:'Founders Room',       blurb:'Private room for Founders. Founders can also read every other room.', buyTier:'founder' },
];
function forumCanRead(roomId, tier){
  const read = { everyone:null, lifetime:['lifetime','founder','artist','guardian'],
    artists:['artist','founder'], guardians:['guardian','founder'],
    artistsGuardians:['artist','guardian','founder'], founders:['founder'] }[roomId];
  return !read || read.includes(tier);
}
function forumCanWrite(roomId, tier){
  const write = { everyone:null, lifetime:['lifetime','founder','artist','guardian'],
    artists:['artist'], guardians:['guardian'],
    artistsGuardians:['artist','guardian'], founders:['founder'] }[roomId];
  return !write || write.includes(tier);
}
// a short, loud denial beep for tapping a room you can't enter — no audio
// asset needed, just Web Audio.
function forumBop(){
  try{
    const ctx = new (window.AudioContext||window.webkitAudioContext)();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type='square'; o.frequency.value=180;
    g.gain.setValueAtTime(.22, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(.001, ctx.currentTime+.28);
    o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime+.3);
  }catch(e){}
}
function forumEsc(s){ return typeof esc==='function' ? esc(s) : String(s).replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }

// Membership for the forums comes only from the signed licence, never from the
// older "unlocked" flags in this browser. The server still checks the signature.
function forumTier(){
  try{
    const body = (localStorage.getItem('spindle_license')||'').split('.')[0].replace(/-/g,'+').replace(/_/g,'/');
    const p = JSON.parse(atob(body));
    return p && p.kind==='license' ? p.tier : 'free';
  }catch(e){ return 'free'; }
}

let forumOpenRoom = null, forumMayPost = false;
// Most relevant first: the person's own room, then the others they can post in,
// then rooms they can only read, then the ones they can't use.
const FORUM_HOME = { lifetime:'lifetime', founder:'founders', artist:'artists', guardian:'guardians' };
function forumRank(roomId, tier){
  if(FORUM_HOME[tier]===roomId) return 0;
  if(forumCanWrite(roomId, tier)) return roomId==='everyone' ? 2 : 1;
  return forumCanRead(roomId, tier) ? 3 : 4;
}
function renderForumList(){
  const wrap = document.getElementById('forumRooms'); if(!wrap) return;
  const tier = forumTier();
  const rooms = [...FORUM_ROOMS].sort((a,b)=>forumRank(a.id,tier)-forumRank(b.id,tier));
  wrap.innerHTML = rooms.map(r=>{
    const unlocked = forumCanRead(r.id, tier);
    return `<button type="button" class="forumRoomCard${unlocked?'':' locked'}" data-room="${r.id}"${unlocked?'':' style="opacity:.3;background:transparent;box-shadow:none;"'}>
      <b>${unlocked?'':'🔒 '}${forumEsc(r.name)}</b><span>${forumEsc(r.blurb)}</span></button>`;
  }).join('');
  wrap.querySelectorAll('.forumRoomCard').forEach(card=>{
    card.onclick = ()=> openForumRoom(card.dataset.room);
  });
}
async function openForumRoom(roomId){
  const tier = forumTier();
  const room = FORUM_ROOMS.find(r=>r.id===roomId); if(!room) return;
  if(!forumCanRead(roomId, tier)){
    forumBop();
    if(room.buyTier==='guardian' || room.buyTier==='artist') await openApplyDoor(room.buyTier); // by application only
    else if(room.buyTier) await offerForumUpgrade(room);
    return;
  }
  forumOpenRoom = roomId;
  const box = document.getElementById('forumRoomView');
  box.style.display='block';
  document.getElementById('forumRoomTitle').textContent = room.name;
  forumMayPost = false;
  // the post box stays hidden until the server has let this person into the room
  document.getElementById('forumPostBox').style.display = 'none';
  document.getElementById('forumReadOnlyNote').style.display = 'none';
  const allowed = await loadForumPosts(roomId);
  if(!allowed || forumOpenRoom!==roomId) return;
  forumMayPost = forumCanWrite(roomId, tier);
  document.getElementById('forumPostBox').style.display = forumMayPost ? 'flex' : 'none';
  document.getElementById('forumReadOnlyNote').style.display = forumCanWrite(roomId, tier) ? 'none' : 'block';
}
document.getElementById('forumRoomClose')?.addEventListener('click', ()=>{
  document.getElementById('forumRoomView').style.display='none'; forumOpenRoom=null; forumMayPost=false;
});
async function loadForumPosts(roomId){
  const lic = localStorage.getItem('spindle_license')||'';
  const list = document.getElementById('forumPostList');
  list.innerHTML = '<div style="opacity:.6;font-size:12px;">Loading…</div>';
  const r = await apiCall('forum?room='+encodeURIComponent(roomId)+(lic?'&license='+encodeURIComponent(lic):''), undefined, 8000);
  if(!r || !r.ok || !r.data){ list.innerHTML = '<div style="opacity:.6;font-size:12px;">Could not load this room right now.</div>'; return false; }
  const posts = r.data.posts||[];
  list.innerHTML = posts.length ? posts.map(p=>`<div class="forumPost">
      <b>${forumEsc(p.name)}${p.tier?' <span class="forumPostTier">· '+forumEsc(p.tier)+'</span>':''}</b>
      <div>${forumEsc(p.text)}</div>
      <small>${new Date(p.ts).toLocaleString()}</small></div>`).reverse().join('')
    : '<div style="opacity:.6;font-size:12px;">No posts yet — be the first in here.</div>';
  return true;
}
document.getElementById('forumPostSend')?.addEventListener('click', async ()=>{
  if(!forumOpenRoom || !forumMayPost) return;
  const textEl = document.getElementById('forumPostText');
  const nameEl = document.getElementById('forumPostName');
  const text = textEl.value.trim(); if(!text) return;
  const lic = localStorage.getItem('spindle_license')||'';
  const btn = document.getElementById('forumPostSend'); btn.disabled = true;
  const r = await apiCall('forum', { room: forumOpenRoom, license: lic, name: nameEl.value.trim(), text }, 9000);
  btn.disabled = false;
  if(r && r.ok){ textEl.value=''; await loadForumPosts(forumOpenRoom); }
  else alert((r && r.data && r.data.error) || 'Could not post right now — try again in a moment.');
});
async function offerForumUpgrade(room){
  const tierDef = { lifetime:{amount:'AU$3.33', label:'Lifetime'}, founder:{amount:'AU$33', label:'Founders Edition'},
    artist:{amount:'AU$99', label:'Artist'}, guardian:{amount:'AU$333', label:'Guardian'} }[room.buyTier];
  if(!tierDef) return;
  let seatNote = '';
  if(room.buyTier==='artist' || room.buyTier==='guardian'){
    const s = await apiCall('status', undefined, 6000);
    const seats = s && s.ok && s.data ? (room.buyTier==='artist' ? s.data.artistSeats : s.data.guardianSeats) : null;
    if(seats){
      if(seats.left<=0){ alert(room.name+' has no open seats right now — '+seats.taken+' of '+seats.max+' are filled. Check back if someone goes 12 months without posting.'); return; }
      seatNote = ' ('+seats.left+' of '+seats.max+' seats open)';
    }
  }
  if(!await askFirst(room.name+' needs the '+tierDef.label+' tier ('+tierDef.amount+')'+seatNote+'. Go to Stripe to purchase it now?', 'Go to Stripe')) return;
  const r = await apiCall('checkout', {tier:room.buyTier}, 12000);
  if(r && r.ok && r.data && r.data.url) location.href = r.data.url;
  else alert((r && r.data && r.data.error) || 'Could not start the payment page just now. Nothing was charged.');
}
document.querySelectorAll('.navbtn').forEach(b=>{
  if(b.dataset.view==='forums') b.addEventListener('click', renderForumList);
});
