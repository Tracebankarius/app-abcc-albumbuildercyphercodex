/* ================= ASSET POOLS (every file, every time) ================= */
const ART_COUNT = 23, VID_COUNT = 26, INTRO_COUNT = 7;
const ART_POOL = Array.from({length:ART_COUNT}, (_,i)=>`assets/img/art${String(i+1).padStart(2,'0')}.jpg`);
const VIDEO_POOL = Array.from({length:VID_COUNT}, (_,i)=>`assets/video/vid${String(i+1).padStart(2,'0')}.mp4`)
  .concat(Array.from({length:INTRO_COUNT}, (_,i)=>`assets/video/intro${i+1}.mp4`)); // every video file, all 33
const SECRET_POOL = ART_POOL.slice();
const ICON_GROUPS = 6;

// Fisher-Yates shuffle so we can walk pools in a full non-repeating cycle
const FALLBACK_ART = 'data:image/svg+xml;utf8,'+encodeURIComponent((()=>{
  let c='<circle cx="50" cy="50" r="14"/>';
  for(let k=0;k<6;k++){ const a=k*Math.PI/3; c+=`<circle cx="${(50+14*Math.cos(a)).toFixed(2)}" cy="${(50+14*Math.sin(a)).toFixed(2)}" r="14"/>`; }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="g"><stop offset="0" stop-color="#1b2a55"/><stop offset="1" stop-color="#05060d"/></radialGradient></defs><rect width="100" height="100" fill="url(#g)"/><g fill="none" stroke="#e8c547" stroke-width=".7" opacity=".9">${c}</g><circle cx="50" cy="50" r="40" fill="none" stroke="#3fd0ff" stroke-width=".6" opacity=".7"/></svg>`;
})());
document.addEventListener('error', (e)=>{
  const t=e.target;
  if(t && t.tagName==='IMG' && !t.dataset.fb){ t.dataset.fb='1'; t.src=FALLBACK_ART; }
}, true);
function shuffled(pool){
  const a = pool.slice();
  for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; }
  return a;
}
function makeCycler(pool){
  let order = shuffled(pool), i = 0;
  return function next(){
    if(i>=order.length){ order = shuffled(pool); i = 0; }
    return order[i++];
  };
}
const nextArt = makeCycler(ART_POOL);
const emptyStateTimers = {};
function renderEmptyState(container, message){
  if(emptyStateTimers[container.id]) clearInterval(emptyStateTimers[container.id]);
  container.innerHTML = `<div class="emptyState">
    <div class="emptyImgWrap">
      <img class="emptyImgA on" src="${nextArt()}">
      <img class="emptyImgB">
      <!-- no src attribute at all on the second image: an empty src="" makes some
           phone browsers try to (re)load the page itself as an image and flash the
           little broken-picture icon in the corner before JS sets the real src below. -->
    </div>
    <p>${message}</p>
  </div>`;
  const a = container.querySelector('.emptyImgA'), b = container.querySelector('.emptyImgB');
  b.src = nextArt();
  let toggle = false;
  emptyStateTimers[container.id] = setInterval(()=>{
    const next = toggle ? a : b;
    const cur = toggle ? b : a;
    next.src = nextArt();
    next.classList.add('on');
    cur.classList.remove('on');
    toggle = !toggle;
  }, 4000);
}
const nextVideo = makeCycler(VIDEO_POOL);
const nextSecret = makeCycler(SECRET_POOL);

/* ================= SETTINGS ================= */
const settings = JSON.parse(localStorage.getItem('spindle_settings') || JSON.stringify({
  dark:true, reduceMotion:false, roman:false, coverRequired:false, resume:true
}));
function saveSettings(){ localStorage.setItem('spindle_settings', JSON.stringify(settings)); }
function applyDark(){ document.body.classList.toggle('light', !settings.dark); }
applyDark();
