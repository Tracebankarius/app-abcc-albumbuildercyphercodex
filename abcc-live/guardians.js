/* ================= GUARDIAN APPLICATIONS =================
   Nobody can buy a Guardian seat outright. People write a short application,
   Red accepts or declines it in the dev dashboard, and only an accepted
   application can open the AU$333 payment page. The server enforces all of
   it (lib/core.mjs); this file is the form, the status card and Red's list. */
const G_KEY = 'spindle_guardian_ref';
const G_IN = 'width:100%;box-sizing:border-box;margin-bottom:8px;padding:9px;border-radius:6px;border:1px solid #2e4a5c;background:#111;color:#bfeeff;font:inherit;';
const G_B1 = 'background:linear-gradient(145deg,#3fd0ff,#1d6f8c);border:none;color:#06060a;border-radius:8px;padding:9px 16px;cursor:pointer;font-weight:600;';
const G_B2 = 'background:none;border:1px solid #2e4a5c;color:#6f9cb5;border-radius:8px;padding:9px 14px;cursor:pointer;';
const G_QUESTIONS = [
  { id:'experience', q:'What experience do you have that could help here?', short:'Experience' },
  { id:'intentions', q:'Why do you want to be a Guardian, and what do you intend to do in the role?', short:'Intentions' },
  { id:'excites', q:'What excites you about this project, and what motivates you?', short:'Excitement and motivation' },
  { id:'brings', q:'What skills and abilities do you bring to the table?', short:'What they bring' },
  { id:'weaknesses', q:'What are your bad qualities, and what might get in the way of you being useful?', short:'Bad qualities',
    note:"We know this isn't an easy question. We value the boldness and courage it takes to answer it. It also shows you can look at yourself fairly and without bias." },
];
function gEsc(s){ return String(s==null?'':s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function gRef(){ try{ return localStorage.getItem(G_KEY)||''; }catch(e){ return ''; } }
function gSetRef(v){ try{ v ? localStorage.setItem(G_KEY, v) : localStorage.removeItem(G_KEY); }catch(e){} }
function gCard(html){
  document.getElementById('guardianOverlay')?.remove();
  const ov = document.createElement('div');
  ov.id = 'guardianOverlay';
  ov.style.cssText = 'position:fixed;inset:0;z-index:210;background:rgba(0,0,0,.92);overflow-y:auto;padding:24px;';
  ov.innerHTML = `<div style="max-width:400px;margin:4vh auto;border:1px solid #2e4a5c;border-radius:16px;padding:20px;background:rgba(8,10,20,.95);color:#bfeeff;font-size:14px;line-height:1.5;">${html}
    <div id="gNote" role="status" style="min-height:18px;margin-top:10px;font-size:13px;"></div></div>`;
  document.body.appendChild(ov);
  ov.querySelectorAll('.gClose').forEach(b => b.onclick = () => ov.remove());
  return ov;
}
function gNote(t){ const n = document.getElementById('gNote'); if(n) n.textContent = t; }
async function openGuardianDoor(){
  if(gRef()){
    const r = await apiCall('guardian-status', { ref: gRef() }, 9000);
    if(r && r.ok && r.data) return gShowStatus(r.data);
    if(r && r.status===404) gSetRef('');
    else return gCard('<h3 style="margin:0 0 8px;">Guardians</h3><p>Could not check your application just now. Try again in a moment.</p><button class="gClose" style="'+G_B2+'">Close</button>');
  }
  gShowForm();
}
function gShowStatus(d){
  const close = `<button class="gClose" style="${G_B2}">Close</button>`;
  if(d.status==='approved'){
    gCard(`<h3 style="margin:0 0 8px;">You've been accepted, ${gEsc(d.name)}</h3>
      <p>Your Guardian seat is being held for you. It becomes yours with a one-time payment of AU$333.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;"><button id="gPay" style="${G_B1}">Pay AU$333</button>${close}</div>`);
    document.getElementById('gPay').onclick = async (e) => {
      const b = e.currentTarget; b.disabled = true; gNote('Opening the payment page…');
      const r = await apiCall('checkout', { tier:'guardian', application: gRef() }, 12000);
      if(r && r.ok && r.data && r.data.url){ location.href = r.data.url; return; }
      b.disabled = false;
      gNote((r && r.data && r.data.error) || 'Could not open the payment page. Nothing was charged.');
    };
  } else if(d.status==='paid'){
    gCard(`<h3 style="margin:0 0 8px;">Guardian seat paid</h3><p>This application has already been paid for.</p>${close}`);
  } else if(d.status==='declined'){
    gCard(`<h3 style="margin:0 0 8px;">Not this time</h3><p>Your Guardian application wasn't accepted. Nothing was charged.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;"><button id="gAgain" style="${G_B1}">Write a new one</button>${close}</div>`);
    document.getElementById('gAgain').onclick = () => { gSetRef(''); gShowForm(); };
  } else {
    gCard(`<h3 style="margin:0 0 8px;">Application received</h3><p>It's waiting to be read. Nothing has been charged. Come back to the Guardians Room on this device to see the answer.</p>${close}`);
  }
}
function gShowForm(){
  gCard(`<h3 style="margin:0 0 8px;">Apply to be a Guardian</h3>
    <p style="margin:0 0 12px;opacity:.85;">Guardians watch over the project: reading submissions, testing features and helping newcomers. There are 12 seats, AU$333 once. You only pay if you're accepted. A seat reopens after 12 months without a post, but you keep the title.</p>
    <label for="gName">Your name</label><input id="gName" type="text" maxlength="60" autocomplete="name" style="${G_IN}">
    <label for="gEmail">Your email, for the answer</label><input id="gEmail" type="email" maxlength="200" autocomplete="email" style="${G_IN}">
    <p style="margin:6px 0 12px;opacity:.85;">Five short questions. A sentence or two for each is plenty.</p>
    ${G_QUESTIONS.map(x => `<label for="g_${x.id}" style="display:block;margin-bottom:4px;">${gEsc(x.q)}</label>
    ${x.note ? `<p id="gn_${x.id}" style="margin:0 0 6px;font-size:13px;opacity:.75;">${gEsc(x.note)}</p>` : ''}
    <textarea id="g_${x.id}" rows="3" maxlength="500"${x.note ? ` aria-describedby="gn_${x.id}"` : ''} style="${G_IN}"></textarea>`).join('')}
    <div style="display:flex;gap:8px;flex-wrap:wrap;"><button id="gSend" style="${G_B1}">Send application</button><button class="gClose" style="${G_B2}">Close</button></div>`);
  document.getElementById('gSend').onclick = async (e) => {
    const b = e.currentTarget, v = id => document.getElementById(id).value.trim();
    const body = { name:v('gName'), email:v('gEmail'), answers:Object.fromEntries(G_QUESTIONS.map(x => [x.id, v('g_'+x.id)])) };
    b.disabled = true; gNote('Sending…');
    const r = await apiCall('guardian-apply', body, 12000);
    b.disabled = false;
    if(r && r.ok && r.data && r.data.ref){ gSetRef(r.data.ref); gShowStatus({ status:'pending' }); }
    else gNote((r && r.data && r.data.error) || 'Could not send that just now. Try again in a moment.');
  };
}
// Accepted people arrive by the link Red sends (/?guardian=...), or simply by
// coming back on the same device; either way they get the pay card.
window.addEventListener('load', async () => {
  const q = new URLSearchParams(location.search), link = q.get('guardian');
  if(q.get('paid')) return;
  if(link){ gSetRef(link); history.replaceState(null, '', location.pathname); }
  if(!gRef()) return;
  const r = await apiCall('guardian-status', { ref: gRef() }, 9000);
  if(r && r.ok && r.data && (link || r.data.status==='approved')) gShowStatus(r.data);
});
/* ---------- Red's list, at the top of the dev dashboard ---------- */
async function renderGuardianApps(u, p){
  const frame = document.getElementById('devDashFrame'); if(!frame) return;
  let box = document.getElementById('devGuardians');
  if(!box){
    box = document.createElement('div'); box.id = 'devGuardians';
    box.style.cssText = 'background:rgba(8,10,20,.8);border:1px solid #2e4a5c;border-radius:12px;padding:14px;margin-bottom:14px;';
    frame.insertBefore(box, frame.children[1] || null);
  }
  const head = '<h3 style="margin:0 0 8px;font-size:14px;color:#3fd0ff;">Guardian applications</h3>';
  const r = await apiCall('dev-guardian-list', { u, p }, 9000);
  if(!r || !r.ok || !r.data){ box.innerHTML = head + 'Could not load.'; return; }
  const word = { pending:'waiting for you', approved:'accepted, not paid yet', paid:'paid', declined:'declined' };
  const order = { pending:0, approved:1, paid:2, declined:3 };
  const apps = r.data.applications.slice().sort((a,b) => order[a.status]-order[b.status] || b.ts-a.ts);
  box.innerHTML = head + `<div style="font-size:12px;opacity:.75;">${r.data.open} of 12 seats free to offer</div>` + (apps.map((a,i) => `
    <div style="border-top:1px solid #1d2d38;margin-top:8px;padding-top:8px;font-size:13px;${a.status==='declined'?'opacity:.45;':''}">
      <b>${gEsc(a.name)}</b> · ${gEsc(a.email)}<div style="opacity:.65;font-size:11px;">${word[a.status]} · ${new Date(a.ts).toLocaleString()}</div>
      ${G_QUESTIONS.map(x => `<div style="margin:6px 0;overflow-wrap:anywhere;"><span style="color:#3fd0ff;font-size:11px;">${x.short}</span><div style="white-space:pre-wrap;">${gEsc((a.answers||{})[x.id])}</div></div>`).join('')}
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        ${a.status==='pending'||a.status==='declined' ? `<button data-i="${i}" data-act="yes" style="${G_B1}">Accept</button>`:''}
        ${a.status==='approved' ? `<button data-i="${i}" data-act="mail" style="${G_B1}">Email the bill</button><button data-i="${i}" data-act="copy" style="${G_B2}">Copy pay link</button>`:''}
        ${a.status==='pending'||a.status==='approved' ? `<button data-i="${i}" data-act="no" style="${G_B2}">${a.status==='approved'?'Withdraw':'Decline'}</button>`:''}
      </div><div class="gRowNote" style="font-size:12px;overflow-wrap:anywhere;"></div></div>`).join('') || '<p style="opacity:.6;font-size:12px;">No applications yet.</p>');
  box.querySelectorAll('button[data-act]').forEach(b => b.onclick = async () => {
    const a = apps[+b.dataset.i], act = b.dataset.act, note = b.parentElement.nextElementSibling;
    const link = location.origin + '/?guardian=' + encodeURIComponent(a.ref);
    if(act==='mail'){
      location.href = 'mailto:' + encodeURIComponent(a.email) + '?subject=' + encodeURIComponent('Your ABCC Guardian application') + '&body=' + encodeURIComponent(
        `Hi ${a.name},\n\nI've read your application and I'd like you to be a Guardian of Album Builder Cypher Codex.\n\nYour seat is being held for you. To take it up, pay the one-time AU$333 here:\n${link}\n\nPlease keep this link to yourself, as it belongs to your application.\n`);
      return;
    }
    if(act==='copy'){ try{ await navigator.clipboard.writeText(link); note.textContent = 'Link copied.'; }catch(e){ note.textContent = link; } return; }
    b.disabled = true;
    const d = await apiCall('dev-guardian-decide', { u, p, id:a.id, accept: act==='yes' }, 9000);
    if(d && d.ok) renderGuardianApps(u, p);
    else { b.disabled = false; note.textContent = (d && d.data && d.data.error) || 'Could not save that.'; }
  });
}
