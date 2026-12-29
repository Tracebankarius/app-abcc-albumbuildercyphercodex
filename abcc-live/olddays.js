/* True CD Life Simulator, off unless it's switched on in Settings: cellophane, snapped hinges, CDs in upside down,
   sun-warped discs, a Discman that skips when you walk, toothpaste for scratches, and friends who borrow. */
(function(){
  const el = id => document.getElementById(id), on = () => !!settings.oldDays, one = n => Math.random() * n < 1;
  const mine = () => currentAlbum && currentAlbumSlot >= 0, keep = () => persistAlbum(currentAlbum, currentAlbumSlot);
  const say = document.createElement('p'); say.id = 'oldSay'; say.setAttribute('role', 'status'); el('bookDiscSay').after(say);
  const paste = document.createElement('button'); paste.type = 'button'; paste.className = 'btn ghost'; paste.id = 'pasteBtn'; paste.textContent = 'Try toothpaste on it'; say.after(paste);
  let opening = false, first = false, flipped = false, wobble = 0, tried = false, next = '';
  const tell = t => { say.textContent = t; if(t) say.scrollIntoView({ block:'center', behavior:settings.reduceMotion ? 'auto' : 'smooth' }); };

  /* ----- how often: something every second or third CD you open. Four times in five it's only a comment;
     a flip, a warp or a snapped hinge stays rare (roughly one opening in 30, 35 and 60). ----- */
  const KEY = 'spindle_cd_life', SMALL = [
    "The booklet won't go back under those little tabs.", "One of the teeth in the middle has snapped off. It still holds. Just.", "Someone's put this back without wiping it.",
    "There's a price sticker on the case that will never come off.", "It's taken three goes to get it off the middle bit.", "The booklet smells brand new. Go on, have a sniff.",
    "You were sure this was in the car.", "There's a receipt in here from 1998.", "Someone's drawn a moustache on the cover.", "It rattles. It's always rattled.",
    "The case has a crack in it, and nobody's owning up.", "You blew on it first. That never did anything.", "You wiped it on your shirt. You know you're not supposed to.",
    "The tray whirred for a bit, like it was thinking about it.", "This one's been out of its case on the desk for a week.", "The label says side A. It's a CD.", "You read the thank-yous. All of them.", "Dad's had this one. The volume's still on 3."];
  const state = () => { try{ const s = JSON.parse(localStorage.getItem(KEY)); if(s && s.left > 0 && Array.isArray(s.heard)) return s; }catch(e){} return { left:2 + Math.floor(Math.random() * 2), heard:[] }; };
  function draw(a){
    const s = state(); let what = ''; s.left--;
    if(s.left <= 0){
      s.left = 2 + Math.floor(Math.random() * 2); const d = Math.random();
      if(d < .04 && !a.hinge) what = 'hinge'; else if(d >= .04 && d < .12) what = 'flip'; else if(d >= .12 && d < .19) what = 'warp';
      else { if(s.heard.length >= SMALL.length) s.heard = s.heard.slice(-1); const left = SMALL.map((_, i) => i).filter(i => !s.heard.includes(i)), i = left[Math.floor(Math.random() * left.length)]; s.heard.push(i); what = SMALL[i]; }
    }
    localStorage.setItem(KEY, JSON.stringify(s)); return what;
  }

  /* ----- opening the case ----- */
  const openCase = loadAlbum;
  loadAlbum = function(a, slot){
    calm(); el('wrapFilm')?.remove(); say.textContent = ''; turnOver(false); tried = false; next = ''; opening = true;
    try{ openCase(a, slot); } finally { opening = false; }
    first = true; const shown = el('bookModal').classList.contains('show');
    if(on() && mine() && shown){
      if(a.wrapped) film(a);
      else { next = draw(a); if(next === 'hinge'){ next = ''; a.hinge = true; keep(); tell('Crack. There goes the hinge. The lid just flops about from now on.'); } }
    }
    dress();
  };
  function dress(){
    const a = currentAlbum; el('bp-cover').classList.toggle('floppy', !!(on() && a && a.hinge));
    paste.hidden = !(on() && mine() && !tried && !a.trulyGone && (a.marks || []).length);
  }

  /* ----- the cellophane nobody could get off ----- */
  function film(a){
    const LINES = ['Pick at a corner', 'Nearly had it…', 'It tore. Of course it did', "Now it's stuck to your fingers", 'Got it! Now the sticky strip along the top', "The strip came off in eleven pieces. You're in"];
    let n = 0; const f = document.createElement('button'); f.type = 'button'; f.id = 'wrapFilm'; f.innerHTML = '<span><b>Still in the cellophane</b><i></i></span>';
    const line = f.querySelector('i'); line.textContent = LINES[0];
    f.onclick = () => { n++; line.textContent = LINES[n]; f.style.setProperty('--peel', n * 13 + '%'); if(n < LINES.length - 1) return; f.disabled = true; a.wrapped = false; if(currentAlbum === a) keep(); setTimeout(() => f.remove(), 1100); };
    document.querySelector('#bookModal .bookInner').appendChild(f);
  }

  /* ----- pressing play ----- */
  const turnOver = v => { flipped = v; document.body.classList.toggle('upsideDown', v); };
  function calm(){ clearInterval(wobble); wobble = 0; audioEl.playbackRate = 1; }
  const start = playCurrentTrack;
  playCurrentTrack = function(){
    if(opening) return start();
    calm(); const what = first && on() && mine() ? next : ''; first = false; next = '';
    if(flipped){ turnOver(false); tell('Right way up this time.'); return start(); }
    if(what){
      if(what === 'flip'){ turnOver(true); tell("Nothing. Not a sound. Hang on, it's in upside down. Press the middle to flip it."); return; }
      if(what !== 'warp') tell(what);
      else {
        tell("You left it on the dashboard and it's warped. It should flatten out after this song.");
        const t0 = Date.now(), going = start(); audioEl.preservesPitch = false;
        going.then(() => { clearInterval(wobble); wobble = setInterval(() => { audioEl.playbackRate = 1 + .055 * Math.sin((Date.now() - t0) / 290); }, 60); }); return going;
      }
    }
    return start();
  };

  /* ----- toothpaste ----- */
  paste.onclick = () => {
    const a = currentAlbum; if(!a || !(a.marks || []).length) return; tried = true;
    if(one(2)){ a.marks.splice(Math.floor(Math.random() * a.marks.length), 1); keep(); renderDiscMarks(); say.textContent = 'It actually worked! One scratch gone, and it smells minty.'; }
    else say.textContent = 'Still scratched. But minty. Try again next time you open it.';
    dress();
  };

  /* ----- the Discman: walk with your phone and it skips ----- */
  let jolted = 0;
  function jolt(e){
    const g = e.accelerationIncludingGravity; if(!on() || !g || g.x === null || audioEl.paused || !mine()) return;
    if(Math.abs(Math.hypot(g.x, g.y, g.z) - 9.8) < 7 || Date.now() - jolted < 4000) return;
    jolted = Date.now(); const at = audioEl.currentTime; [0, 170, 340].forEach(ms => setTimeout(() => { if(!audioEl.paused) audioEl.currentTime = at; }, ms));
  }
  let listening = false;
  const listen = () => { if(on() && !listening){ listening = true; addEventListener('devicemotion', jolt); } };
  wireToggle('tgOldDays', 'oldDays', () => {
    if(on() && window.DeviceMotionEvent && DeviceMotionEvent.requestPermission) DeviceMotionEvent.requestPermission().catch(() => {}); // iPhones ask first
    listen(); if(!on()){ calm(); turnOver(false); el('wrapFilm')?.remove(); say.textContent = ''; } dress();
  });
  listen(); dress();
})();
