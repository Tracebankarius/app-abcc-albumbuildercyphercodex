/* ================= CHARTER GRID + CONTACT SYNC =================
   360 slots, one per pressed album: gold is yours, blue came from a chart file
   another builder gave you. An album sits at its worldwide mint number, or its
   build number if it was pressed offline. */
let chartTier = 0;
function getSynced(){ try{ return JSON.parse(localStorage.getItem('spindle_chart_synced')||'{}'); }catch(e){ return {}; } }
function myChart(){
  const out = {};
  getAlbums().filter(a => a && !a.copyOf).forEach(a => {
    const n = a.mint || a.buildNumber;
    if(n) out[n] = { n, title:a.title||'Untitled', artist:a.artist||'Unknown', ts:a.createdAt||null };
  });
  return out;
}
function renderPixelGrid(){
  const grid = document.getElementById('pixelGrid'), info = document.getElementById('pixelInfo');
  const mine = myChart(), theirs = getSynced(), from = chartTier*120+1;
  grid.innerHTML = Array.from({length:120}, (_,i) => {
    const n = from+i, kind = mine[n] ? 'filled' : theirs[n] ? 'synced' : '', a = mine[n]||theirs[n];
    return `<button type="button" class="pixel ${kind}" data-n="${n}" aria-label="Number ${n}${a?': '+esc(a.title):', unknown'}" style="padding:0;"></button>`;
  }).join('');
  info.textContent = `${Object.keys(mine).length} pressed by you · ${Object.keys(theirs).filter(n=>!mine[n]).length} synced in. Tap a square to see what's there.`;
  grid.querySelectorAll('.pixel').forEach(p => p.onclick = () => {
    const n = p.dataset.n, a = mine[n]||theirs[n];
    info.textContent = a ? `№${n} — "${a.title}" by ${a.artist}` + (a.ts ? ` · pressed ${new Date(a.ts).toLocaleDateString()}` : '') + (mine[n] ? ' · yours' : ' · synced in')
      : `№${n} — not known on this phone.`;
  });
}
document.querySelectorAll('.tierTabBtn').forEach(b => b.onclick = () => {
  chartTier = +b.dataset.tier;
  document.querySelectorAll('.tierTabBtn').forEach(x => x.classList.toggle('active', x===b));
  renderPixelGrid();
});
document.querySelectorAll('.navbtn').forEach(b => { if(b.dataset.view==='chart') b.addEventListener('click', renderPixelGrid); });
document.getElementById('exportChartBtn').onclick = () => {
  const albums = Object.values({ ...getSynced(), ...myChart() });
  const note = document.getElementById('syncNote');
  if(!albums.length){ note.textContent = 'Nothing to share yet. Press an album first.'; return; }
  const url = URL.createObjectURL(new Blob([JSON.stringify({ app:'abcc-chart', v:1, albums })], {type:'application/json'}));
  const a = document.createElement('a'); a.href = url; a.download = 'abcc-chart.json';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url), 5000);
  note.textContent = `Saved abcc-chart.json with ${albums.length} album${albums.length===1?'':'s'}. Send it to the other builder.`;
};
document.getElementById('importChartBtn').onclick = () => document.getElementById('importChartFile').click();
document.getElementById('importChartFile').onchange = async (e) => {
  const f = e.target.files[0], note = document.getElementById('syncNote'); e.target.value = '';
  if(!f) return;
  try{
    if(f.size > 1000000) throw 0;
    const d = JSON.parse(await f.text());
    if(d.app!=='abcc-chart' || !Array.isArray(d.albums)) throw 0;
    const mine = myChart(), theirs = getSynced(); let added = 0;
    d.albums.forEach(a => {
      const n = a && Number(a.n);
      if(!Number.isInteger(n) || n<1 || n>360 || mine[n]) return;
      if(!theirs[n]) added++;
      theirs[n] = { n, title:String(a.title||'Untitled').slice(0,120), artist:String(a.artist||'Unknown').slice(0,120), ts:Number.isFinite(a.ts)?a.ts:null };
    });
    localStorage.setItem('spindle_chart_synced', JSON.stringify(theirs));
    renderPixelGrid();
    note.textContent = added ? `Added ${added} album${added===1?'':'s'} from their chart.` : 'Their chart had nothing new for yours.';
  }catch(err){ note.textContent = "That isn't an ABCC chart file. Look for abcc-chart.json."; }
};
