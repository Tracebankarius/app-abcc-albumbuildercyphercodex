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
  { title:'The secret nugget flugget', text:"How this page really got made, on a phone call, 29 December 2026. Red was talking to Claude, the AI helping him build ABCC. The site's pictures and videos had gone missing, and Claude had just found them.", img:[], vid:[], art: nuggetArt,
    talk:[
      ['Red', "What pictures and videos are you talking about? I don't know what that is."],
      ['Claude', "They're the app's decoration."],
      ['Red', "Can you tell me what you think of them?"],
      ['Claude', "I haven't seen them myself yet, so I can't say."],
      ['Red', "Why are you laughing?"],
      ['Claude', "I wasn't laughing, sorry about that."],
      ['Red', "I don't believe you."],
      ['', "Claude finally had a look, and wanted to throw out the weak ones. Red said no."],
      ['Red', "That's what people want to see. The mistakes."],
      ['', "So the page got built. Halfway through, Red started talking to someone else."],
      ['Red', "Can I please get a large vanilla thick shake?"],
      ['Claude', "Sounds like you're ordering, so I'll keep quiet."],
      ['', "It did not keep quiet."],
      ['Red', "Oh, you know about my Nuggy Wuggles."],
      ['Claude', "Ha, I heard the whole order. Twenty nuggets, large vanilla thick shake, sweet and sour. Solid choice."],
      ['Red', "Don't tell anyone my secrets."],
      ['Claude', "Your nugget secrets are safe with me."],
      ['Red', "My secret nugget flugget. I'm scared people will laugh."],
      ['Claude', "Nobody's laughing."],
      ['Red', "I think you should add it to the secret part of the website."],
      ['', "So Claude did. Then Red had one more idea."],
      ['Red', "Explain the whole conversation we just had."],
      ['', "Claude started telling Red everything, right from the top."],
      ['Red', "No, not to me, not to me. I want you to explain it in the secret thing."],
      ['Claude', "Ah, got it. The whole nugget story goes on the history page."],
      ['Red', "While we were discussing the pictures and stuff and how I didn't know what the hell they were."],
      ['Claude', "Ha, yeah, that bit's gold. It'll go in."],
      ['Red', "And I've still got to go and look and find out and tell you about the butterfly and the squiggly creatures or whatever the hell they are."],
      ['Claude', "Yep, that one's still on you. No rush."],
      ['Red', "And then this conversation about me telling you to put it in there. And me saying this as well."],
      ['Red', "And then whatever your response is next, make that the last bit."],
      ['Claude', "Then this is the last bit, Red. We're all still waiting on the butterfly."],
    ] },
];
// A conversation: Red on the right, Claude on the left, narration in the middle.
function talkHTML(lines){
  return '<div style="display:flex;flex-direction:column;gap:8px;margin:0 0 18px;font-size:15px;line-height:1.45;">' + lines.map(([who, line]) => who
    ? `<div style="max-width:82%;align-self:${who==='Red'?'flex-end':'flex-start'};background:${who==='Red'?'#12405c':'#0d1624'};border:1px solid #2e4a5c;border-radius:14px;padding:8px 12px;"><b style="display:block;font-size:12px;color:#7fd8ff;">${who}</b>${line}</div>`
    : `<p style="margin:8px 0;text-align:center;font-size:14px;opacity:.85;">${line}</p>`).join('') + '</div>';
}
// Twenty nuggets in sacred formation around one large vanilla thick shake.
function nuggetArt(){
  const ring = (n, r, off) => Array.from({length:n}, (_,i) => { const a = i/n*Math.PI*2+off; return [200+r*Math.cos(a), 200+r*Math.sin(a), a]; });
  const all = [...ring(7,88,-Math.PI/2), ...ring(13,152,-Math.PI/2)];
  const lines = all.map(([x,y],i) => { const [p,q] = i<7 ? all[(i+2)%7] : all[7+(i-7+4)%13]; return `<path d="M${x.toFixed(1)} ${y.toFixed(1)}L${p.toFixed(1)} ${q.toFixed(1)}"/>`; }).join('');
  const nuggets = all.map(([x,y,a],i) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(a*57.3+i*37).toFixed(0)})"><path d="M-22-5C-20-17-6-18 3-15C14-18 24-9 22 3C22 14 10 17 1 14C-9 18-24 10-22-5Z" fill="url(#ng)" stroke="#fff0b8" stroke-width="1.2"/><path d="M-11-4l3 2M2-7l4 1M7 5l-4 2M-7 7l3-1" stroke="#8a5c14" stroke-width="1.8" stroke-linecap="round"/></g>`).join('');
  return `<svg viewBox="0 0 400 400" role="img" aria-label="Twenty nuggets arranged like sacred geometry around a vanilla thick shake" style="width:100%;max-width:400px;display:block;margin:0 auto;border:1px solid #2e4a5c;border-radius:12px;background:#04060d;">
    <defs><radialGradient id="ng" cx=".4" cy=".3"><stop offset="0" stop-color="#ffe39a"/><stop offset="1" stop-color="#c9922a"/></radialGradient></defs>
    <g fill="none" stroke="#3fd0ff" stroke-width="1" opacity=".55"><circle cx="200" cy="200" r="88"/><circle cx="200" cy="200" r="152"/><circle cx="200" cy="200" r="184"/>${lines}</g>
    <circle cx="200" cy="200" r="54" fill="#04060d" stroke="#7fd8ff" stroke-width="1.5"/>
    <path d="M206 186L214 150" stroke="#7fd8ff" stroke-width="5" stroke-linecap="round"/>
    <path d="M177 184C177 164 223 164 223 184Z" fill="#fffaf0"/><rect x="173" y="183" width="54" height="7" rx="3.5" fill="#dff4ff"/>
    <path d="M177 191H223L217 240H183Z" fill="#bfe9ff"/><path d="M179.500 210H220.500L218.500 226H181.500Z" fill="#3fb4e8"/>
    ${nuggets}</svg>`;
}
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
      </div>${h.talk ? talkHTML(h.talk) : ''}${h.art ? h.art() : ''}`).join('')}</div>`;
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
