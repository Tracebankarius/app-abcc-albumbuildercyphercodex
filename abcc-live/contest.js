/* ================= CONTEST / COUNTDOWN / WALL OF FAME =================
   Entries go to the server (lib/contest.mjs). Red checks each one before it
   shows on the wall, and crowns one winner a month from the dev dashboard. */
let pendingEntryBlob = null;
function pendingEntryImgFromCover(blob, previewURL, suggestedName){
  pendingEntryBlob = blob;
  document.getElementById('entryPick').style.backgroundImage = `url(${previewURL})`;
  document.getElementById('entryPick').textContent='';
  if(suggestedName && !document.getElementById('entryName').value) document.getElementById('entryName').value = suggestedName;
  document.querySelector('.navbtn[data-view="contest"]').click();
}
function tickCountdown(){
  const now = new Date();
  // the month closes at midnight in Brisbane (UTC+10) for everyone
  const b = new Date(now.getTime() + 36e6);
  let diff = Math.max(0, Date.UTC(b.getUTCFullYear(), b.getUTCMonth()+1, 1) - 36e6 - now.getTime());
  const d = Math.floor(diff/86400000); diff-=d*86400000;
  const h = Math.floor(diff/3600000); diff-=h*3600000;
  const m = Math.floor(diff/60000); diff-=m*60000;
  [['cd-d',d],['cd-h',h],['cd-m',m],['cd-s',Math.floor(diff/1000)]].forEach(([id,v]) => { document.getElementById(id).textContent = String(v).padStart(2,'0'); });
}
setInterval(tickCountdown, 1000); tickCountdown();
const contestMonth = m => new Date(m+'-15T00:00:00Z').toLocaleDateString(undefined, {month:'long', year:'numeric', timeZone:'UTC'});

async function buildFameGrid(){
  const grid = document.getElementById('fameGrid');
  const r = await apiCall('contest-list', undefined, 9000);
  if(!r || !r.ok || !r.data){ grid.innerHTML = '<p style="font-size:13px;opacity:.7;">Could not load the wall just now.</p>'; return; }
  const list = r.data.entries.sort((a,b) => (b.crowned-a.crowned) || b.ts-a.ts);
  if(!list.length){ renderEmptyState(grid, 'No entries on the wall yet. Yours could be the first.'); return; }
  if(emptyStateTimers.fameGrid) clearInterval(emptyStateTimers.fameGrid);
  grid.innerHTML = list.map((e,i) => `<div class="fameCard${e.crowned?' winner':''}" data-i="${i}" style="cursor:pointer;">
    <img alt="Artwork by ${esc(e.name)}" loading="lazy" src="/api/contest-art?id=${encodeURIComponent(e.id)}">
    <div class="fc-name"><span>${esc(e.name)}</span>${e.crowned?'<span class="fc-crown" title="Winner">♛</span>':''}</div></div>`).join('');
  grid.querySelectorAll('.fameCard').forEach(c => c.onclick = () => {
    const e = list[+c.dataset.i], big = document.createElement('div');
    big.style.cssText = 'position:fixed;inset:0;z-index:200;background:rgba(0,0,0,.95);overflow-y:auto;padding:20px;cursor:pointer;text-align:center;color:#bfeeff;';
    big.innerHTML = `<img alt="Artwork by ${esc(e.name)}" src="/api/contest-art?id=${encodeURIComponent(e.id)}" style="max-width:100%;max-height:70vh;border-radius:12px;">
      <h3 style="margin:12px 0 4px;">${e.crowned?'♛ ':''}${esc(e.name)}</h3><div style="font-size:12px;opacity:.7;">${contestMonth(e.month)}${e.crowned?' · winner':''}</div>
      <p style="max-width:440px;margin:10px auto;font-size:14px;overflow-wrap:anywhere;">${esc(e.desc)}</p>`;
    big.onclick = () => big.remove(); document.body.appendChild(big);
  });
}
async function sendContestEntry(name, desc, blob){
  let art; try{ art = await gShrink(blob); }catch(e){ return 'That picture could not be read. Try a JPG or PNG.'; }
  const r = await apiCall('contest-enter', { name, desc, art }, 45000);
  return r && r.ok ? null : (r && r.data && r.data.error) || 'Could not send that just now. Try again in a moment.';
}
const entryNote = t => { document.getElementById('entryNote').textContent = t; };
document.getElementById('entryPick').onclick = ()=>document.getElementById('entryFile').click();
document.getElementById('entryFile').onchange = (e)=>{
  const f = e.target.files[0]; if(!f) return;
  pendingEntryBlob = f;
  document.getElementById('entryPick').style.backgroundImage = `url(${URL.createObjectURL(f)})`;
  document.getElementById('entryPick').textContent='';
};
document.getElementById('entryDesc').addEventListener('input', ()=>{
  document.getElementById('entryDescCount').textContent = `${document.getElementById('entryDesc').value.length} / 288 (min 69)`;
});
document.getElementById('entrySubmit').onclick = async (ev)=>{
  const name = document.getElementById('entryName').value.trim(), desc = document.getElementById('entryDesc').value.trim();
  if(!name) return entryNote('Add your name or handle.');
  if(!pendingEntryBlob) return entryNote('Choose an artwork picture first.');
  if(desc.length<69 || desc.length>288) return entryNote('The description needs to be 69 to 288 characters.');
  const b = ev.currentTarget; b.disabled = true; entryNote('Sending…');
  const problem = await sendContestEntry(name, desc, pendingEntryBlob);
  b.disabled = false;
  if(problem) return entryNote(problem);
  pendingEntryBlob = null;
  document.getElementById('entryPick').style.backgroundImage='';
  document.getElementById('entryPick').textContent='Tap to choose your artwork';
  document.getElementById('entryName').value=''; document.getElementById('entryDesc').value='';
  document.getElementById('entryDescCount').textContent='0 / 288 (min 69)';
  entryNote("You're in! Your piece goes on the wall once it's been looked at.");
};
/* Entries made before the contest was connected only ever sat on this phone. */
function offerOldEntries(){
  const old = JSON.parse(localStorage.getItem('spindle_contest_entries')||'[]'), box = document.getElementById('oldEntries');
  box.innerHTML = '';
  if(!old.length) return;
  box.innerHTML = `<p style="font-size:13px;">${old.length===1?'An earlier entry':old.length+' earlier entries'} never left this phone. Send ${old.length===1?'it':'them'} in now?</p><button class="btn ghost" type="button">Send ${old.length===1?'it':'them'} in</button>`;
  box.querySelector('button').onclick = async (ev) => {
    ev.currentTarget.disabled = true; const left = []; let problem = null;
    for(const e of old){
      const blob = await idbGet(e.imgId);
      if(!blob) continue;
      const p = problem ? 'skip' : await sendContestEntry(e.name, e.desc, blob);
      if(p){ if(p!=='skip') problem = p; left.push(e); }
    }
    localStorage.setItem('spindle_contest_entries', JSON.stringify(left));
    offerOldEntries(); entryNote(problem || 'Sent. They go on the wall once they\'ve been looked at.');
  };
}
document.querySelectorAll('.navbtn').forEach(b => { if(b.dataset.view==='contest') b.addEventListener('click', () => { buildFameGrid(); offerOldEntries(); }); });

/* ---------- Red's list in the dev dashboard ---------- */
async function renderContestAdmin(u, p){
  const frame = document.getElementById('devDashFrame'); if(!frame) return;
  let box = document.getElementById('devContest');
  if(!box){
    box = document.createElement('div'); box.id = 'devContest';
    box.style.cssText = 'background:rgba(8,10,20,.8);border:1px solid #2e4a5c;border-radius:12px;padding:14px;margin-bottom:14px;';
    frame.insertBefore(box, document.getElementById('devCodesBox').previousElementSibling);
  }
  const head = '<h3 style="margin:0 0 8px;font-size:14px;color:#3fd0ff;">Contest entries</h3>';
  const r = await apiCall('dev-contest-list', { u, p }, 9000);
  if(!r || !r.ok || !r.data){ box.innerHTML = head+'Could not load.'; return; }
  const order = { new:0, shown:1, hidden:2 }, word = { new:'waiting for you', shown:'on the wall', hidden:'hidden' };
  const list = r.data.entries.sort((a,b) => order[a.status]-order[b.status] || b.ts-a.ts).slice(0,60);
  box.innerHTML = head + (list.map(e => `<div style="border-top:1px solid #1d2d38;margin-top:8px;padding-top:8px;font-size:13px;${e.status==='hidden'?'opacity:.45;':''}">
    <b>${e.crowned?'♛ ':''}${esc(e.name)}</b><div style="opacity:.65;font-size:11px;">${contestMonth(e.month)} · ${word[e.status]}${e.crowned?' · winner':''}</div>
    <img data-id="${e.id}" alt="Their entry" style="width:120px;height:120px;object-fit:contain;background:#000;border-radius:8px;margin:6px 0;display:block;">
    <div style="overflow-wrap:anywhere;margin-bottom:6px;">${esc(e.desc)}</div>
    <div data-id="${e.id}" style="display:flex;gap:6px;flex-wrap:wrap;">
      ${e.status!=='shown'?`<button data-act="show" style="${G_B1}">Put on the wall</button>`:''}
      ${!e.crowned?`<button data-act="crown" style="${G_B2}">Crown winner</button>`:''}
      ${e.status!=='hidden'?`<button data-act="hide" style="${G_B2}">Hide</button>`:''}</div></div>`).join('') || '<p style="opacity:.6;font-size:12px;">No entries yet.</p>');
  box.querySelectorAll('button').forEach(b => b.onclick = async () => {
    b.disabled = true;
    await apiCall('dev-contest-decide', { u, p, id:b.parentElement.dataset.id, act:b.dataset.act }, 9000);
    renderContestAdmin(u, p);
  });
  for(const img of box.querySelectorAll('img')){
    const d = await apiCall('dev-contest-art', { u, p, id:img.dataset.id }, 15000);
    if(d && d.ok && d.data) img.src = 'data:image/jpeg;base64,'+d.data.b64;
  }
}
