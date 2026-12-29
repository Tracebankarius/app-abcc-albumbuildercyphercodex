/* ================= LIVING BACKGROUND ================= */
let bgToggle = false;
const bgA = document.getElementById('bgA'), bgB = document.getElementById('bgB');
function cycleBackground(){
  const item = nextArt();
  const next = bgToggle ? bgA : bgB;
  const cur = bgToggle ? bgB : bgA;
  next.style.backgroundImage = `url(${item})`;
  if(settings.reduceMotion){
    next.style.transition='none'; cur.style.transition='none';
  } else {
    next.style.transition=''; cur.style.transition='';
  }
  next.classList.add('on');
  cur.classList.remove('on');
  bgToggle = !bgToggle;
}
bgA.style.backgroundImage = `url(${ART_POOL[0]})`;
cycleBackground();
setInterval(()=>{
  cycleBackground(); // instant swap when reduceMotion via transition:none above
}, 20000);

/* ================= PROMO VIDEO (first thing anyone ever sees) ================= */
function playPromo(onDone){
  const overlay = document.getElementById('promoOverlay');
  const video = document.getElementById('promoVideo');
  if(video.error || video.networkState===3){ if(onDone) onDone(); return; } // no promo uploaded: carry straight on
  video.currentTime = 0;
  overlay.classList.add('show');
  video.play().catch(()=>{});
  let over = false;
  function finish(){
    if(over) return; over = true;
    overlay.classList.remove('show');
    video.pause();
    video.removeEventListener('ended', finish);
    if(onDone) onDone();
  }
  video.addEventListener('ended', finish);
  video.addEventListener('error', finish, {once:true});
  document.getElementById('promoSkip').onclick = finish;
}
if(!window.SHARED_ID && localStorage.getItem('abcc_promo_seen')!=='1'){
  localStorage.setItem('abcc_promo_seen','1');
  playPromo();
}

/* ================= INTRO VIDEO ================= */
const introVideo = document.getElementById('introVideo');
if(localStorage.getItem('spindle_ever_logged_in')!=='1'){
  introVideo.src = nextVideo();
  introVideo.play().catch(()=>{});
}

/* ================= WHISTLE ================= */
function whistle(){
  try{
    const ctx = new (window.AudioContext||window.webkitAudioContext)();
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type='sine'; o.frequency.setValueAtTime(1200,ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(2200, ctx.currentTime+.15);
    g.gain.setValueAtTime(.15, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(.001, ctx.currentTime+.3);
    o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime+.3);
  }catch(e){}
}

/* ================= INTRO -> APP ================= */
/* ================= NEVER-WRAP BRAND TEXT: measure and shrink until it truly fits ================= */
function autofitNoWrap(el){
  if(!el) return;
  el.style.whiteSpace = 'nowrap';
  if(!el.dataset.baseFontSize){
    el.dataset.baseFontSize = parseFloat(getComputedStyle(el).fontSize);
  }
  let size = parseFloat(el.dataset.baseFontSize);
  el.style.fontSize = size+'px';
  let guard = 0;
  while(el.scrollWidth > el.clientWidth && size > 8 && guard < 60){
    size -= 1;
    el.style.fontSize = size+'px';
    guard++;
  }
}
function autofitAllBrandmarks(){
  document.querySelectorAll('.brandmark, .markCard').forEach(autofitNoWrap);
}
window.addEventListener('resize', autofitAllBrandmarks);
autofitAllBrandmarks();

function enterApp(){
  whistle();
  localStorage.setItem('spindle_ever_logged_in','1');
  document.getElementById('intro').style.display='none';
  document.getElementById('app').style.display='flex';
  introVideo.pause();
  buildShelf();
  buildIconRail();
  estimateData();
  maybeShowTutorial();
  maybeFlashParody();
  showBranch('listen');
}
document.getElementById('btnSignIn').onclick = enterApp;
document.getElementById('btnGuest').onclick = enterApp;

/* ================= NAV (branching tree: pick a branch, then see just its options) ================= */
const NAV_BRANCHES = {
  listen: ['player','shelf'],
  build: ['forge'],
  explore: ['chart','ledger','contest','forums'],
  you: ['settings']
};
function branchForView(view){
  return Object.keys(NAV_BRANCHES).find(k=>NAV_BRANCHES[k].includes(view));
}
function showBranch(branchKey){
  document.getElementById('navRoot').style.display='none';
  document.getElementById('navSub').style.display='flex';
  const views = NAV_BRANCHES[branchKey];
  document.querySelectorAll('#navSub .navbtn').forEach(b=>{
    b.style.display = views.includes(b.dataset.view) ? 'inline-block' : 'none';
  });
}
document.querySelectorAll('.branchBtn').forEach(b=>{
  b.onclick = ()=>{
    showBranch(b.dataset.branch);
    const first = document.querySelector(`#navSub .navbtn[data-view="${NAV_BRANCHES[b.dataset.branch][0]}"]`);
    if(first) first.click();
  };
});
document.getElementById('navBack').onclick = ()=>{
  document.getElementById('navSub').style.display='none';
  document.getElementById('navRoot').style.display='flex';
};
document.querySelectorAll('.navbtn').forEach(b=>{
  b.onclick = ()=>{
    document.querySelectorAll('.navbtn').forEach(x=>x.classList.remove('active'));
    b.classList.add('active');
    document.querySelectorAll('.view').forEach(v=>v.style.display='none');
    document.getElementById('view-'+b.dataset.view).style.display='block';
    showBranch(branchForView(b.dataset.view)); // keep header in sync no matter how we got here
    autofitAllBrandmarks();
  };
});

