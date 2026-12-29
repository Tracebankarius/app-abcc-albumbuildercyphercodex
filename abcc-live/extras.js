/* Two sounds made on the spot, no recordings: the snap of a jewel case, and the 88. */
let soundCtx = null;
function playSamples(make, volume){
  try{
    soundCtx = soundCtx || new (window.AudioContext || window.webkitAudioContext)(); if(soundCtx.state === 'suspended') soundCtx.resume();
    const data = make(soundCtx.sampleRate), b = soundCtx.createBuffer(1, data.length, soundCtx.sampleRate), s = soundCtx.createBufferSource(), g = soundCtx.createGain();
    b.getChannelData(0).set(data); g.gain.value = volume; s.buffer = b; s.connect(g); g.connect(soundCtx.destination); s.start();
  }catch(e){}
}
const seeded = n => () => { n |= 0; n = n + 0x6D2B79F5 | 0; let t = Math.imul(n ^ n >>> 15, 1 | n); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/* a case being opened: the catch lets go, then the lid knocks on its hinge */
function snapSamples(rate){
  const out = new Float32Array(Math.floor(rate * .32)), r = seeded(7);
  [[0, 1, 2900, 900], [.016, .55, 4100, 1300], [.11, .7, 1250, 260], [.125, .3, 2300, 420]].forEach(([at, amp, f, damp]) => {
    for(let i = Math.floor(at * rate), k = 0; i < out.length; i++, k++){ const t = k / rate, e = Math.exp(-t * damp * .16); if(e < .001) break; out[i] += amp * e * (.55 * Math.sin(6.2832 * f * t) + .3 * Math.sin(6.2832 * f * 1.83 * t) + .5 * (r() * 2 - 1) * Math.exp(-t * damp)); }
  });
  return out;
}
let lastSnap = 0;
function playSnap(){ if(Date.now() - lastSnap < 1500) return; lastSnap = Date.now(); playSamples(snapSamples, .5); }

/* Number n of 88. Each has its own length, pitch, flutter, slide, wetness and number of goes at it. */
const FARTS = 88;
function fartSamples(n, rate){
  const r = seeded(n * 7919 + 13), pick = (a, b) => a + (b - a) * r();
  const kind = n % 8;   // honk, long rumble, squeaker, stutter, wet one, balloon, tiny pip, grand finale
  const len = [pick(.35,.8), pick(1.2,2.4), pick(.3,.9), pick(.7,1.6), pick(.6,1.3), pick(.8,1.8), pick(.09,.2), pick(1.8,3)][kind];
  const f0 = [pick(85,130), pick(48,75), pick(210,390), pick(75,140), pick(62,105), pick(150,260), pick(130,280), pick(60,100)][kind];
  const slide = [pick(-.35,.1), pick(-.3,.15), pick(-.2,.8), pick(-.3,.3), pick(-.4,.05), pick(-.6,-.25), pick(-.3,.5), pick(-.45,.35)][kind];
  const wet = [.12, .2, .06, .15, .6, .08, .1, .35][kind] * pick(.6,1.4), rasp = pick(.25,.95), wob = pick(3,11), wobAmt = pick(.02,.13), goes = kind === 3 ? 3 + Math.floor(r() * 6) : kind === 7 ? 2 + Math.floor(r() * 3) : 1, duty = pick(.5,.85), hum = pick(1.8,4.5);
  const out = new Float32Array(Math.floor(rate * len)); let ph = 0, low = 0, bub = 0, bubF = 0, bubT = 1, jit = 0, peak = 0;
  for(let i = 0; i < out.length; i++){
    const t = i / rate, x = t / len, turn = x * goes % 1;
    jit += (r() - .5) * .02 - jit * .004;                                    // the pitch never holds quite still
    const f = f0 * Math.pow(2, slide * x + (goes > 1 ? Math.floor(x * goes) * pick(0, 0) : 0)) * (1 + wobAmt * Math.sin(6.2832 * wob * t) + jit); ph += f / rate;
    const p = ph % 1, flap = Math.pow(Math.max(0, 1 - p * hum * .55), 1 + rasp * 3), noise = r() * 2 - 1; low += (noise - low) * Math.min(.9, f0 * 9 / rate);
    if((bubT += 1 / rate) > .03 && r() < wet * 26 / rate){ bubT = 0; bubF = pick(280, 950); }
    bub = bubT < .03 ? Math.sin(6.2832 * bubF * (1 + bubT * 14) * bubT) * Math.exp(-bubT * 120) : 0;
    const gate = goes > 1 ? (turn < duty ? Math.min(1, turn * 30) * Math.min(1, (duty - turn) * 22) : 0) : 1, env = Math.min(1, t * 70) * Math.min(1, (len - t) * (kind === 6 ? 60 : 16)) * (1 - .45 * x);
    const v = ((flap * 2 - .7) * (.75 + .25 * noise * rasp) + Math.sin(6.2832 * ph * 2) * .22 + low * wet * 2.4 * flap + bub * wet * 1.6) * env * gate;
    out[i] = Math.tanh(v * 1.5); peak = Math.max(peak, Math.abs(out[i]));
  }
  for(let i = 0; i < out.length; i++) out[i] *= .9 / (peak || 1);
  return out;
}
/* drawn like cards: none comes round again until all 88 have been out */
function nextFart(){
  let bag = []; try{ bag = JSON.parse(localStorage.getItem('abcc_farts') || '[]'); }catch(e){}
  if(!Array.isArray(bag) || !bag.length) bag = Array.from({ length:FARTS }, (_, i) => i);
  const n = bag.splice(Math.floor(Math.random() * bag.length), 1)[0]; localStorage.setItem('abcc_farts', JSON.stringify(bag)); return n;
}
const fourDay = d => String(d.getDate()).includes('4');
(function(){
  const app = document.getElementById('app');
  const go = () => { if(app.style.display === 'none') return; seen.disconnect(); if(fourDay(new Date())) setTimeout(() => { const n = nextFart(); playSamples(rate => fartSamples(n, rate), .55); heardFart(n); }, 4000); };
  const seen = new MutationObserver(go); seen.observe(app, { attributes:true, attributeFilter:['style'] });
  // opening any case snaps
  const openCase = loadAlbum;
  loadAlbum = function(a, slot){ openCase(a, slot); if(document.getElementById('bookModal').classList.contains('show')) playSnap(); };
})();

/* The 88: hear one happen on the right day and the whole collection opens in You. Red always has it in his dashboard. */
function fartBoard(host){
  const heard = new Set(getStats().fartsHeard || []);
  host.innerHTML = `<button type="button" class="btn" style="width:100%;">Surprise me</button><div class="fartGrid">${Array.from({ length:FARTS }, (_, i) => `<button type="button" class="${heard.has(i) ? 'heard' : ''}" aria-label="Number ${i + 1}">${i + 1}</button>`).join('')}</div>`;
  const grid = host.lastChild, play = n => { playSamples(rate => fartSamples(n, rate), .6); grid.querySelectorAll('.now').forEach(b => b.classList.remove('now')); grid.children[n].classList.add('now'); };
  Array.from(grid.children).forEach((b, n) => b.onclick = () => play(n)); host.firstChild.onclick = () => play(Math.floor(Math.random() * FARTS));
}
function openFarts(){
  const o = document.createElement('div'); o.className = 'fartRoom'; o.innerHTML = '<div><div class="fartTop"><h2>The 88</h2><button type="button" class="btn ghost">Close</button></div><p>You were here on the right day. Every one of them is yours now.</p><section></section></div>';
  o.querySelector('.btn').onclick = () => o.remove(); fartBoard(o.querySelector('section')); document.body.appendChild(o);
}
function renderFartRow(){
  const open = getStats().unlocked.includes('the_88'), box = document.getElementById('fartRow');
  box.innerHTML = open ? '<div class="srow"><span>★ The 88</span><button class="mini">Open</button></div>' : '<div class="srow" style="opacity:.6;"><span>🔒 Something rude is hidden here. You have to be in the app on the right day.</span></div>';
  if(open) box.querySelector('button').onclick = openFarts;
}
function heardFart(n){ const s = getStats(); s.farts = (s.farts || 0) + 1; s.fartsHeard = Array.from(new Set([...(s.fartsHeard || []), n])); saveStats(s); setTimeout(() => { checkMilestones(); renderFartRow(); }, 3400); }
function fartAdmin(){
  const frame = document.getElementById('devDashFrame'); if(!frame || document.getElementById('devFarts')) return;
  const box = document.createElement('div'); box.id = 'devFarts'; box.style.cssText = 'background:rgba(8,10,20,.8);border:1px solid #2e4a5c;border-radius:12px;padding:14px;margin-bottom:14px;';
  box.innerHTML = '<h3 style="margin:0 0 8px;font-size:14px;color:#3fd0ff;">The 88 farts</h3><p style="font-size:12px;opacity:.7;">One plays by itself four seconds after the app opens on the 4th, 14th and 24th. Hearing one unlocks the collection for that person.</p><section></section>';
  frame.insertBefore(box, document.getElementById('devCodesBox').previousElementSibling); fartBoard(box.querySelector('section'));
}
document.querySelectorAll('.navbtn').forEach(b => { if(b.dataset.view === 'settings') b.addEventListener('click', renderFartRow); });
renderFartRow();
