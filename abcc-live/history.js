/* ================= HIDDEN HISTORY PAGE =================
   A reward for pressing four albums: the early sketches ABCC grew out of.
   They still turn up around the app too; here they're gathered with their story. */
const HISTORY_NEEDS = 4;
const HISTORY = [
  { title:'The first name', text:"Before it was Album Builder, it was Album Creator Cypher Codex. You can still spot the old name in these.",
    img:['art10'], vid:['vid13','vid14'] },
  { title:'The front doors', text:"Early welcome screens. One of them took a very strange turn.", img:['art08','art21','art09'], vid:[] },
  { title:'Dreaming up the settings', text:"Blue, gold, then both at once. The same screen, imagined over and over until it felt right.",
    img:['art02','art03','art04','art05','art06','art07'], vid:['vid15','vid16','vid11','vid12'] },
  { title:'"SETTVINCS"', text:"The spelling was still a work in progress.", img:[], vid:['vid24','vid25','vid26'] },
  { title:'The butterfly', text:"It got out with the drawing tools still showing. It stays exactly as it was.", img:[], vid:['vid17'] },
];
function historyPressed(){ return Number(getStats().created)||0; }
function historyOpen(){ return historyPressed() >= HISTORY_NEEDS; }
function openHistory(){
  if(!historyOpen() || document.getElementById('historyPage')) return;
  localStorage.setItem('spindle_history_seen','1');
  const ov = document.createElement('div'); ov.id = 'historyPage';
  ov.setAttribute('role','dialog'); ov.setAttribute('aria-label','How ABCC began');
  ov.style.cssText = 'position:fixed;inset:0;z-index:180;background:rgba(3,5,12,.98);overflow-y:auto;padding:20px 16px 60px;color:#bfeeff;';
  const cell = 'width:100%;aspect-ratio:3/5;object-fit:contain;background:#000;border:1px solid #2e4a5c;border-radius:12px;display:block;';
  ov.innerHTML = `<div style="max-width:560px;margin:0 auto;">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;"><h2 style="margin:0;">How ABCC began</h2><button type="button" class="btn ghost" id="historyClose">Close</button></div>
    <p style="font-size:15px;line-height:1.5;">You've pressed ${HISTORY_NEEDS} albums, so you get to see where this place came from. These are the trials, the errors and the little things nobody was ever meant to see, kept just as they were.</p>
    ${HISTORY.map(h => `<h3 style="margin:28px 0 4px;">${h.title}</h3><p style="margin:0 0 12px;font-size:14px;opacity:.85;line-height:1.5;">${h.text}</p>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px;">
        ${h.img.map(n => `<img src="assets/img/${n}.jpg" alt="Early ABCC sketch" loading="lazy" style="${cell}cursor:pointer;">`).join('')}
        ${h.vid.map(n => `<video src="assets/video/${n}.mp4#t=0.5" preload="metadata" controls playsinline muted loop style="${cell}"></video>`).join('')}
      </div>`).join('')}</div>`;
  document.body.appendChild(ov);
  document.getElementById('historyClose').onclick = () => { ov.remove(); renderHistoryRow(); };
  ov.querySelectorAll('img').forEach(i => i.onclick = () => {
    const big = document.createElement('div');
    big.style.cssText = 'position:fixed;inset:0;z-index:190;background:rgba(0,0,0,.97);display:flex;align-items:center;justify-content:center;padding:10px;cursor:pointer;';
    big.innerHTML = `<img src="${i.src}" alt="Early ABCC sketch" style="max-width:100%;max-height:100%;">`;
    big.onclick = () => big.remove(); document.body.appendChild(big);
  });
}
function renderHistoryRow(){
  const box = document.getElementById('historyRow'), left = HISTORY_NEEDS - historyPressed();
  box.innerHTML = historyOpen()
    ? '<div class="srow"><span>★ How ABCC began</span><button class="mini" id="historyBtn">Open</button></div>'
    : `<div class="srow" style="opacity:.6;"><span>🔒 Something is hidden here. Press ${left} more album${left===1?'':'s'} to open it.</span></div>`;
  if(historyOpen()) document.getElementById('historyBtn').onclick = openHistory;
}
// The first time it's earned, it opens by itself.
function maybeRevealHistory(){
  if(historyOpen() && localStorage.getItem('spindle_history_seen')!=='1') openHistory();
}
document.querySelectorAll('.navbtn').forEach(b => { if(b.dataset.view==='settings') b.addEventListener('click', renderHistoryRow); });
renderHistoryRow();
