/* ================= GUARDIAN AND ARTIST APPLICATIONS =================
   Nobody can buy a Guardian or Artist seat outright. People write a short
   application (artists add samples of their own work), Red accepts or declines
   it in the dev dashboard, and only an accepted application can open the
   payment page. The server enforces all of it (lib/core.mjs for Guardians,
   lib/artists.mjs for Artists); this file is the form, the status card and
   Red's lists. */
const G_IN = 'width:100%;box-sizing:border-box;margin-bottom:8px;padding:9px;border-radius:6px;border:1px solid #2e4a5c;background:#111;color:#bfeeff;font:inherit;';
const G_B1 = 'background:linear-gradient(145deg,#3fd0ff,#1d6f8c);border:none;color:#06060a;border-radius:8px;padding:9px 16px;cursor:pointer;font-weight:600;';
const G_B2 = 'background:none;border:1px solid #2e4a5c;color:#6f9cb5;border-radius:8px;padding:9px 14px;cursor:pointer;';
const G_HONEST = { id:'weaknesses', q:'What are your bad qualities, and what might get in the way of you being useful?', short:'Bad qualities',
  note:"We know this isn't an easy question. We value the boldness and courage it takes to answer it. It also shows you can look at yourself fairly and without bias." };
const G_KINDS = {
  guardian: { title:'Guardian', a:'a', room:'Guardians Room', price:'AU$333', seats:12, store:'spindle_guardian_ref',
    intro:"Guardians watch over the project: reading submissions, testing features and helping newcomers. There are 12 seats, AU$333 once. You only pay if you're accepted. A seat reopens after 12 months without a post, but you keep the title.",
    questions:[
      { id:'experience', q:'What experience do you have that could help here?', short:'Experience' },
      { id:'intentions', q:'Why do you want to be a Guardian, and what do you intend to do in the role?', short:'Intentions' },
      { id:'excites', q:'What excites you about this project, and what motivates you?', short:'Excitement and motivation' },
      { id:'brings', q:'What skills and abilities do you bring to the table?', short:'What they bring' },
      G_HONEST ] },
  artist: { title:'Artist', a:'an', room:'Artists Room', price:'AU$99', seats:33, store:'spindle_artist_ref', art:true,
    intro:"Artists have real input into how ABCC looks: borders, geometry themes and case designs, credited by name on whatever is used. There are 33 seats, AU$99 once. You only pay if you're accepted. A seat reopens after 12 months without a post, but you keep the title.",
    questions:[
      { id:'experience', q:'What kind of art do you make, and how long have you been making it?', short:'Art and experience' },
      { id:'intentions', q:'Why do you want to be an ABCC Artist, and what would you like to create for it?', short:'Intentions' },
      { id:'excites', q:'What excites you about this project, and what inspires your work?', short:'Excitement and inspiration' },
      { id:'brings', q:'What skills, tools and style do you bring to the table?', short:'What they bring' },
      G_HONEST ] },
};
function gEsc(s){ return String(s==null?'':s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function gRef(k){ try{ return localStorage.getItem(G_KINDS[k].store)||''; }catch(e){ return ''; } }
function gSetRef(k, v){ try{ v ? localStorage.setItem(G_KINDS[k].store, v) : localStorage.removeItem(G_KINDS[k].store); }catch(e){} }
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
async function openApplyDoor(k){
  if(gRef(k)){
    const r = await apiCall(k+'-status', { ref: gRef(k) }, 9000);
    if(r && r.ok && r.data) return gShowStatus(k, r.data);
    if(r && r.status===404) gSetRef(k, '');
    else return gCard('<h3 style="margin:0 0 8px;">'+G_KINDS[k].title+' application</h3><p>Could not check your application just now. Try again in a moment.</p><button class="gClose" style="'+G_B2+'">Close</button>');
  }
  gShowForm(k);
}
function gShowStatus(k, d){
  const K = G_KINDS[k];
  const close = `<button class="gClose" style="${G_B2}">Close</button>`;
  if(d.status==='approved'){
    gCard(`<h3 style="margin:0 0 8px;">You've been accepted, ${gEsc(d.name)}</h3>
      <p>Your ${K.title} seat is being held for you. It becomes yours with a one-time payment of ${K.price}.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;"><button id="gPay" style="${G_B1}">Pay ${K.price}</button>${close}</div>`);
    document.getElementById('gPay').onclick = async (e) => {
      const b = e.currentTarget; b.disabled = true; gNote('Opening the payment page…');
      const r = await apiCall('checkout', { tier:k, application: gRef(k) }, 12000);
      if(r && r.ok && r.data && r.data.url){ location.href = r.data.url; return; }
      b.disabled = false;
      gNote((r && r.data && r.data.error) || 'Could not open the payment page. Nothing was charged.');
    };
  } else if(d.status==='paid'){
    gCard(`<h3 style="margin:0 0 8px;">${K.title} seat paid</h3><p>This application has already been paid for.</p>${close}`);
  } else if(d.status==='declined'){
    gCard(`<h3 style="margin:0 0 8px;">Not this time</h3><p>Your ${K.title} application wasn't accepted. Nothing was charged.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;"><button id="gAgain" style="${G_B1}">Write a new one</button>${close}</div>`);
    document.getElementById('gAgain').onclick = () => { gSetRef(k, ''); gShowForm(k); };
  } else {
    gCard(`<h3 style="margin:0 0 8px;">Application received</h3><p>It's waiting to be read. Nothing has been charged. Come back to the ${K.room} on this device to see the answer.</p>${close}`);
  }
}
// Shrinks a chosen picture to a JPEG small enough to send. Redrawing it also
// drops hidden details such as where a photo was taken.
async function gShrink(file){
  const url = URL.createObjectURL(file);
  try{
    const img = new Image(); img.src = url; await img.decode();
    for(const [side, q] of [[1600,.85],[1400,.75],[1100,.7],[800,.6]]){
      const f = Math.min(1, side/Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth*f)); c.height = Math.max(1, Math.round(img.naturalHeight*f));
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0,0,c.width,c.height); x.drawImage(img,0,0,c.width,c.height);
      const b64 = c.toDataURL('image/jpeg', q).split(',')[1];
      if(b64.length <= 1200000) return b64;
    }
  } finally { URL.revokeObjectURL(url); }
  throw new Error('too big');
}
function gShowForm(k){
  const K = G_KINDS[k], art = [];
  gCard(`<h3 style="margin:0 0 8px;">Apply to be ${K.a} ${K.title}</h3>
    <p style="margin:0 0 12px;opacity:.85;">${K.intro}</p>
    <label for="gName">Your name</label><input id="gName" type="text" maxlength="60" autocomplete="name" style="${G_IN}">
    <label for="gEmail">Your email, for the answer</label><input id="gEmail" type="email" maxlength="200" autocomplete="email" style="${G_IN}">
    <p style="margin:6px 0 12px;opacity:.85;">Five short questions. A sentence or two for each is plenty.</p>
    ${K.questions.map(x => `<label for="g_${x.id}" style="display:block;margin-bottom:4px;">${gEsc(x.q)}</label>
    ${x.note ? `<p id="gn_${x.id}" style="margin:0 0 6px;font-size:13px;opacity:.75;">${gEsc(x.note)}</p>` : ''}
    <textarea id="g_${x.id}" rows="3" maxlength="500"${x.note ? ` aria-describedby="gn_${x.id}"` : ''} style="${G_IN}"></textarea>`).join('')}
    ${K.art ? `<div style="border-top:1px solid #1d2d38;margin:8px 0 12px;padding-top:12px;">
      <b>Your artwork</b><p style="margin:4px 0 8px;font-size:13px;opacity:.75;">Add one to three pictures of your own work. They're only used to consider your application.</p>
      <div id="gArtList" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px;"></div>
      <input id="gArtFile" type="file" accept="image/*" multiple style="display:none;">
      <button id="gArtAdd" type="button" style="${G_B2}margin-bottom:12px;">Add pictures</button>
      <label for="gLink" style="display:block;">Link to more of your work (optional)</label><input id="gLink" type="url" maxlength="300" placeholder="https://" style="${G_IN}">
      <label style="display:flex;gap:8px;align-items:flex-start;"><input id="gOwn" type="checkbox" style="margin-top:4px;"><span>This is my own work.</span></label></div>` : ''}
    <div style="display:flex;gap:8px;flex-wrap:wrap;"><button id="gSend" style="${G_B1}">Send application</button><button class="gClose" style="${G_B2}">Close</button></div>`);
  if(K.art){
    const list = document.getElementById('gArtList'), file = document.getElementById('gArtFile'), add = document.getElementById('gArtAdd');
    const draw = () => {
      list.innerHTML = art.map((b,i) => `<div style="position:relative;"><img src="data:image/jpeg;base64,${b}" alt="Your picture ${i+1}" style="width:92px;height:92px;object-fit:cover;border-radius:8px;border:1px solid #2e4a5c;display:block;">
        <button type="button" data-i="${i}" aria-label="Remove picture ${i+1}" style="position:absolute;top:0;right:0;width:32px;height:32px;border-radius:0 8px 0 8px;border:none;background:rgba(0,0,0,.8);color:#bfeeff;font-size:18px;cursor:pointer;">×</button></div>`).join('');
      list.querySelectorAll('button').forEach(b => b.onclick = () => { art.splice(+b.dataset.i, 1); draw(); });
      add.style.display = art.length >= 3 ? 'none' : '';
    };
    add.onclick = () => file.click();
    file.onchange = async () => {
      const picked = [...file.files]; file.value = ''; add.disabled = true; gNote('Adding…');
      let msg = '';
      for(const f of picked){
        if(art.length >= 3){ msg = 'Three pictures is the most you can send.'; break; }
        try{ art.push(await gShrink(f)); }catch(e){ msg = 'Could not read '+f.name+'. Try a JPG or PNG.'; }
      }
      add.disabled = false; gNote(msg); draw();
    };
  }
  document.getElementById('gSend').onclick = async (e) => {
    const b = e.currentTarget, v = id => document.getElementById(id).value.trim();
    const body = { name:v('gName'), email:v('gEmail'), answers:Object.fromEntries(K.questions.map(x => [x.id, v('g_'+x.id)])) };
    if(K.art) Object.assign(body, { art, link:v('gLink'), ownWork:document.getElementById('gOwn').checked });
    b.disabled = true; gNote('Sending…');
    const r = await apiCall(k+'-apply', body, K.art ? 60000 : 12000);
    b.disabled = false;
    if(r && r.ok && r.data && r.data.ref){ gSetRef(k, r.data.ref); gShowStatus(k, { status:'pending' }); }
    else gNote((r && r.data && r.data.error) || 'Could not send that just now. Try again in a moment.');
  };
}
// Accepted people arrive by the link Red sends (/?guardian=... or /?artist=...), or by
// coming back on the same device; either way they get the pay card.
window.addEventListener('load', async () => {
  const q = new URLSearchParams(location.search);
  if(q.get('paid')) return;
  const linked = Object.keys(G_KINDS).find(k => q.get(k));
  if(linked){ gSetRef(linked, q.get(linked)); history.replaceState(null, '', location.pathname); }
  for(const k of linked ? [linked] : Object.keys(G_KINDS)){
    if(!gRef(k)) continue;
    const r = await apiCall(k+'-status', { ref: gRef(k) }, 9000);
    if(r && r.ok && r.data && (linked || r.data.status==='approved')) return gShowStatus(k, r.data);
  }
});
/* ---------- Red's lists, at the top of the dev dashboard ---------- */
async function renderGuardianApps(u, p){
  await gRenderApps('guardian', u, p, 1);
  await gRenderApps('artist', u, p, 2);
}
async function gRenderApps(k, u, p, place){
  const K = G_KINDS[k], boxId = 'devApps_'+k;
  const frame = document.getElementById('devDashFrame'); if(!frame) return;
  let box = document.getElementById(boxId);
  if(!box){
    box = document.createElement('div'); box.id = boxId;
    box.style.cssText = 'background:rgba(8,10,20,.8);border:1px solid #2e4a5c;border-radius:12px;padding:14px;margin-bottom:14px;';
    frame.insertBefore(box, frame.children[place] || null);
  }
  const head = `<h3 style="margin:0 0 8px;font-size:14px;color:#3fd0ff;">${K.title} applications</h3>`;
  const r = await apiCall('dev-'+k+'-list', { u, p }, 9000);
  if(!r || !r.ok || !r.data){ box.innerHTML = head + 'Could not load.'; return; }
  const word = { pending:'waiting for you', approved:'accepted, not paid yet', paid:'paid', declined:'declined' };
  const order = { pending:0, approved:1, paid:2, declined:3 };
  const apps = r.data.applications.slice().sort((a,b) => order[a.status]-order[b.status] || b.ts-a.ts);
  box.innerHTML = head + `<div style="font-size:12px;opacity:.75;">${r.data.open} of ${K.seats} seats free to offer</div>` + (apps.map((a,i) => `
    <div style="border-top:1px solid #1d2d38;margin-top:8px;padding-top:8px;font-size:13px;${a.status==='declined'?'opacity:.45;':''}">
      <b>${gEsc(a.name)}</b> · ${gEsc(a.email)}<div style="opacity:.65;font-size:11px;">${word[a.status]} · ${new Date(a.ts).toLocaleString()}</div>
      ${K.questions.map(x => `<div style="margin:6px 0;overflow-wrap:anywhere;"><span style="color:#3fd0ff;font-size:11px;">${x.short}</span><div style="white-space:pre-wrap;">${gEsc((a.answers||{})[x.id])}</div></div>`).join('')}
      ${a.link ? `<div style="margin:6px 0;overflow-wrap:anywhere;"><span style="color:#3fd0ff;font-size:11px;">More of their work</span><br><a href="${gEsc(a.link)}" target="_blank" rel="noopener noreferrer" style="color:#bfeeff;">${gEsc(a.link)}</a></div>` : ''}
      ${a.artCount ? `<div class="gArt" data-id="${gEsc(a.id)}" data-count="${+a.artCount}" style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0;"></div>` : ''}
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        ${a.status==='pending'||a.status==='declined' ? `<button data-i="${i}" data-act="yes" style="${G_B1}">Accept</button>`:''}
        ${a.status==='approved' ? `<button data-i="${i}" data-act="mail" style="${G_B1}">Email the bill</button><button data-i="${i}" data-act="copy" style="${G_B2}">Copy pay link</button>`:''}
        ${a.status==='pending'||a.status==='approved' ? `<button data-i="${i}" data-act="no" style="${G_B2}">${a.status==='approved'?'Withdraw':'Decline'}</button>`:''}
      </div><div class="gRowNote" style="font-size:12px;overflow-wrap:anywhere;"></div></div>`).join('') || '<p style="opacity:.6;font-size:12px;">No applications yet.</p>');
  box.querySelectorAll('.gArt').forEach(async row => {
    for(let n=0; n<+row.dataset.count; n++){
      const d = await apiCall('dev-artist-art', { u, p, id:row.dataset.id, n }, 20000);
      if(!d || !d.ok || !d.data) continue;
      const img = new Image(); img.src = 'data:image/jpeg;base64,'+d.data.b64; img.alt = 'Their artwork '+(n+1);
      img.style.cssText = 'width:92px;height:92px;object-fit:cover;border-radius:8px;border:1px solid #2e4a5c;cursor:pointer;';
      img.onclick = () => {
        const big = document.createElement('div');
        big.style.cssText = 'position:fixed;inset:0;z-index:260;background:rgba(0,0,0,.96);display:flex;align-items:center;justify-content:center;padding:12px;cursor:pointer;';
        const full = new Image(); full.src = img.src; full.alt = img.alt; full.style.cssText = 'max-width:100%;max-height:100%;';
        big.appendChild(full); big.onclick = () => big.remove(); document.body.appendChild(big);
      };
      row.appendChild(img);
    }
  });
  box.querySelectorAll('button[data-act]').forEach(b => b.onclick = async () => {
    const a = apps[+b.dataset.i], act = b.dataset.act, note = b.parentElement.nextElementSibling;
    const link = location.origin + '/?'+k+'=' + encodeURIComponent(a.ref);
    if(act==='mail'){
      location.href = 'mailto:' + encodeURIComponent(a.email) + '?subject=' + encodeURIComponent('Your ABCC '+K.title+' application') + '&body=' + encodeURIComponent(
        `Hi ${a.name},\n\nI've read your application and I'd like you to be ${K.a} ${K.title} of Album Builder Cypher Codex.\n\nYour seat is being held for you. To take it up, pay the one-time ${K.price} here:\n${link}\n\nPlease keep this link to yourself, as it belongs to your application.\n`);
      return;
    }
    if(act==='copy'){ try{ await navigator.clipboard.writeText(link); note.textContent = 'Link copied.'; }catch(e){ note.textContent = link; } return; }
    b.disabled = true;
    const d = await apiCall('dev-'+k+'-decide', { u, p, id:a.id, accept: act==='yes' }, 9000);
    if(d && d.ok) gRenderApps(k, u, p, place);
    else { b.disabled = false; note.textContent = (d && d.data && d.data.error) || 'Could not save that.'; }
  });
}
