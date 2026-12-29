/* ================= ACCOUNTS + ACCESS CODES + COVER BADGES =================
   An account keeps a membership safe, so someone can sign in on another phone
   and get it back. Albums and music stay on the phone they were pressed on.
   The server side is lib/members.mjs. */
const A_TOKEN = 'spindle_account_token', A_NAME = 'spindle_account_name', A_BADGE = 'spindle_badge';
const TIER_RANK = { lifetime:1, founder:2, artist:3, guardian:4 };
const TIER_WORD = { lifetime:'Lifetime', founder:'Founder', artist:'Artist', guardian:'Guardian' };
const ls = (k, v) => v===undefined ? localStorage.getItem(k) : v===null ? localStorage.removeItem(k) : localStorage.setItem(k, v);

/* ---------- membership on this phone ---------- */
async function adoptLicence(token){
  if(!token || token===ls('spindle_license')) return false;
  const p = await verifyServiceToken(token), mine = await verifyServiceToken(ls('spindle_license')||'');
  if(!p || p.kind!=='license' || (mine && TIER_RANK[mine.tier] > TIER_RANK[p.tier])) return false;
  ls('spindle_license', token); ls('spindle_tier', p.tier); ls('spindle_forge_unlocked', '1'); ls(A_BADGE, null);
  membershipChanged();
  return p;
}
function membershipChanged(){
  try{ refreshForgeGate(); renderForumList(); }catch(e){}
  renderAccountPanel(); refreshBadge();
}
// Keeps the account and this phone in step, whichever one is ahead.
async function accountSync(){
  const token = ls(A_TOKEN); if(!token) return null;
  const r = await apiCall('account-me', { token, license: ls('spindle_license')||undefined }, 9000);
  if(r && r.status===401){ ls(A_TOKEN, null); ls(A_NAME, null); renderAccountPanel(); return null; }
  if(!r || !r.ok || !r.data) return null;
  await adoptLicence(r.data.license);
  return r.data;
}

/* ---------- sign in / create / recover ---------- */
function openSignIn(mode, done){
  document.getElementById('signInOverlay')?.remove();
  const ov = document.createElement('div'); ov.id = 'signInOverlay';
  ov.style.cssText = 'position:fixed;inset:0;z-index:220;background:rgba(0,0,0,.94);overflow-y:auto;padding:24px;';
  const T = { in:['Sign in','Sign in'], new:['Create your account','Create account'], lost:['Use your recovery code','Set new password'] }[mode];
  const link = (m, t) => `<button type="button" data-mode="${m}" style="background:none;border:none;color:#7fd8ff;text-decoration:underline;cursor:pointer;font:inherit;padding:8px 0;margin-right:16px;">${t}</button>`;
  ov.innerHTML = `<form style="max-width:380px;margin:6vh auto;border:1px solid #2e4a5c;border-radius:16px;padding:20px;background:rgba(8,10,20,.95);color:#bfeeff;font-size:14px;line-height:1.5;text-align:left;">
    <h3 style="margin:0 0 8px;">${T[0]}</h3>
    ${mode==='new' ? '<p style="margin:0 0 12px;opacity:.85;">An account keeps your membership safe if you change phones. Your albums and music stay on this phone.</p>' : ''}
    <label for="siName">Name</label><input id="siName" name="username" maxlength="40" autocomplete="username" autocapitalize="none" required style="${G_IN}">
    ${mode==='lost' ? `<label for="siCode">Recovery code</label><input id="siCode" autocomplete="off" required style="${G_IN}">` : ''}
    <label for="siPass">${mode==='lost'?'New password':'Password'}</label><input id="siPass" name="password" type="password" maxlength="200" autocomplete="${mode==='in'?'current-password':'new-password'}" required style="${G_IN}">
    <div style="display:flex;gap:8px;flex-wrap:wrap;"><button type="submit" style="${G_B1}">${T[1]}</button><button type="button" id="siClose" style="${G_B2}">Close</button></div>
    <div id="siNote" role="status" style="min-height:20px;margin-top:10px;"></div>
    ${mode==='in' ? link('new','Create an account')+link('lost','Forgot password') : link('in','I have an account')}</form>`;
  document.body.appendChild(ov);
  const note = t => { document.getElementById('siNote').textContent = t; };
  document.getElementById('siClose').onclick = () => ov.remove();
  ov.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => openSignIn(b.dataset.mode, done));
  ov.querySelector('form').onsubmit = async (e) => {
    e.preventDefault();
    const b = ov.querySelector('[type=submit]'), v = id => document.getElementById(id)?.value || '';
    b.disabled = true; note('One moment…');
    const r = await apiCall({ in:'account-login', new:'account-create', lost:'account-recover' }[mode],
      { name:v('siName').trim(), password:v('siPass'), recovery:v('siCode'), license: ls('spindle_license')||undefined }, 15000);
    b.disabled = false;
    if(!r || !r.ok || !r.data) return note((r && r.data && r.data.error) || 'Could not reach the service. Try again in a moment.');
    ls(A_TOKEN, r.data.token); ls(A_NAME, r.data.name);
    await adoptLicence(r.data.license); renderAccountPanel();
    const finish = () => { ov.remove(); if(done) done(); };
    if(!r.data.recovery){ if(r.data.problem) alert(r.data.problem); return finish(); }
    ov.querySelector('form').innerHTML = `<h3 style="margin:0 0 8px;">You're in, ${esc(r.data.name)}</h3>
      <p>Save this recovery code. It's the only way back in if you forget your password.</p>
      <p style="font-size:18px;letter-spacing:1px;border:1px solid #2e4a5c;border-radius:8px;padding:12px;text-align:center;user-select:all;overflow-wrap:anywhere;">${esc(r.data.recovery)}</p>
      ${r.data.problem?`<p>${esc(r.data.problem)}</p>`:''}
      <div style="display:flex;gap:8px;flex-wrap:wrap;"><button type="button" id="siDone" style="${G_B1}">I've saved it</button><button type="button" id="siCopy" style="${G_B2}">Copy</button></div>`;
    document.getElementById('siDone').onclick = finish;
    document.getElementById('siCopy').onclick = async (ev) => { try{ await navigator.clipboard.writeText(r.data.recovery); ev.target.textContent = 'Copied'; }catch(x){ ev.target.textContent = 'Press and hold the code'; } };
  };
}
async function signOut(){
  if(!confirm('Sign out on this phone? Your membership comes back when you sign in again. Your albums stay here.')) return;
  const s = await accountSync(), lic = ls('spindle_license');
  if(ls(A_TOKEN) && !s) return alert('Could not reach the service, so you are still signed in. Try again in a moment.');
  if(ls(A_TOKEN)) await apiCall('account-logout', { token: ls(A_TOKEN) }, 9000);
  ls(A_TOKEN, null); ls(A_NAME, null);
  // only take the membership off this phone if the account really has it
  if(s && lic && s.license===lic) ['spindle_license','spindle_tier','spindle_forge_unlocked',A_BADGE].forEach(k => ls(k, null));
  membershipChanged(); buildShelf();
}
function renderAccountPanel(){
  const name = ls(A_NAME), box = document.getElementById('accountPanel'), t = ls('spindle_license') ? TIER_WORD[getTier()] : null;
  document.getElementById('btnSignIn').textContent = name ? 'Enter as '+name : 'Sign In';
  box.innerHTML = name
    ? `<div class="srow"><span>${esc(name)}${t?' · '+t:''}</span><button class="mini" id="acOut">Sign out</button></div>`
    : `<div class="srow"><span>${t?t+' member. Make an account to keep it safe.':'Not signed in'}</span><button class="mini" id="acIn">${t?'Create account':'Sign in'}</button></div>`;
  if(name) document.getElementById('acOut').onclick = signOut;
  else document.getElementById('acIn').onclick = () => openSignIn(t?'new':'in');
  const fn = document.getElementById('forumPostName'); if(name && !fn.value) fn.value = name;
}
document.getElementById('btnSignIn').onclick = () => ls(A_TOKEN) ? enterApp() : openSignIn('in', enterApp);

/* ---------- access codes (minted in the dev dashboard) ---------- */
function wireCodeBox(inputId, buttonId, noteId){
  const input = document.getElementById(inputId), b = document.getElementById(buttonId), note = t => { document.getElementById(noteId).textContent = t; };
  b.onclick = async () => {
    const code = input.value.replace(/[^0-9a-z]/gi,'').toUpperCase();
    if(!code) return note('Type your code first.');
    b.disabled = true; note('Checking…');
    const r = await apiCall('redeem', { code, license: ls('spindle_license')||undefined }, 12000);
    b.disabled = false;
    if(!r || !r.ok || !r.data || !r.data.license) return note((r && r.data && r.data.error) || 'Could not check that code just now. Try again in a moment.');
    const p = await adoptLicence(r.data.license);
    if(!p) return note('That code could not be verified on this phone.');
    input.value = ''; note(`Done. You have ${TIER_WORD[p.tier]} access.`);
    await accountSync();
    showCoverPipOverlay(`Welcome. Your code opened ${TIER_WORD[p.tier]} access.`);
  };
}
wireCodeBox('giftInput','giftApply','giftNote');
wireCodeBox('gateCode','gateCodeApply','gateCodeNote');

/* ---------- the rune + star badge on album covers ---------- */
function getBadge(){ try{ return JSON.parse(ls(A_BADGE)||'null'); }catch(e){ return null; } }
async function refreshBadge(){
  const lic = ls('spindle_license'); if(!lic) return;
  const r = await apiCall('badge?license='+encodeURIComponent(lic), undefined, 9000);
  if(!r || !r.ok || !r.data || lic!==ls('spindle_license')) return;
  const c = r.data.colors || { main:'#4dbdf0', shadow:'#4411d4', glow:60 };
  const b = JSON.stringify({ rune:r.data.rune, stars:r.data.stars.count, main:c.main, shadow:c.shadow, glow:c.glow, seed:hashSeed(lic) });
  if(b!==ls(A_BADGE)){ ls(A_BADGE, b); if(document.getElementById('app').style.display!=='none') buildShelf(); }
}
// An album keeps the badge it was pressed with; older ones use the member's own.
function badgeHTML(album, size){
  const b = album.badge || getBadge(); if(!b || !b.rune) return '';
  const col = v => /^#[0-9a-f]{6}$/i.test(v) ? v : '#4dbdf0', m = col(b.main), s = col(b.shadow), g = Number(b.glow)||60;
  return `<div class="coverBadge" aria-hidden="true" style="position:absolute;top:6%;left:6%;z-index:2;pointer-events:none;display:flex;flex-direction:column;align-items:flex-start;gap:${size*.08}px;">
    <span style="font-family:'Noto Sans Runic',serif;font-size:${size}px;line-height:1;color:${m};text-shadow:0 0 2px #000,0 0 ${size*.15}px ${s},0 0 ${size*(.2+g*.006)}px ${m};">${String.fromCharCode(Number(b.rune))}</span>
    ${b.stars ? `<span style="display:flex;gap:1px;filter:drop-shadow(0 0 2px #000);">${Array.from({length:Math.min(3,b.stars)}, () => starSVG('#cfd8dc', Number(b.seed)||0, size*.45)).join('')}</span>` : ''}</div>`;
}

/* ---------- promo buttons only show when the video is really there ---------- */
fetch('assets/video/promo.mp4', { method:'HEAD' }).then(r => r.ok).catch(() => false).then(ok => {
  if(!ok) ['rewatchPromoBtn','downloadPromoBtn'].forEach(id => { document.getElementById(id).closest('.srow').style.display = 'none'; });
});
renderAccountPanel(); accountSync(); refreshBadge();
