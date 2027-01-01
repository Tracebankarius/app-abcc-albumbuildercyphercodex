/* An album loaded for number 1 waits here until the site presses it at its moment. Then its number and the time it
   was really pressed are collected and written on the CD. */
(function(){
  let owner = false;
  // 1 January 2027: the owner's own Tower goes back to empty once, ready for number 1. The old CDs are set aside on the
  // phone, not destroyed, and the membership and settings stay as they are. Nobody else's CDs are touched.
  try{
    const mine = JSON.parse(atob((localStorage.getItem('spindle_license') || 'e30').split('.')[0].replace(/-/g, '+').replace(/_/g, '/')) || '{}');
    owner = mine.founderNo === 1;
    if(owner && !localStorage.getItem('abcc_fresh_2027')){
      const before = Date.UTC(2027, 0, 1, 2, 12), all = getAlbums(), stay = all.filter(a => a && a.createdAt > before), aside = {};
      ['spindle_albums', 'spindle_ledger', 'spindle_build_counter', 'spindle_chart_synced'].forEach(k => { aside[k] = localStorage.getItem(k); });
      localStorage.setItem('abcc_before_2027', JSON.stringify(aside)); localStorage.setItem('abcc_fresh_2027', '1');
      ['spindle_albums', 'spindle_ledger', 'spindle_build_counter', 'spindle_chart_synced'].forEach(k => localStorage.removeItem(k)); saveAlbums(stay);
      buildShelf();
    }
  }catch(e){}
  const tell = forgeMessage, book = renderBook; let loaded = null, timer = null;
  const same = (a, b) => a && b && a.albumHash === b.albumHash && !a.copyOf === !b.copyOf;
  const when = at => { const t = clockTimes(at); return `${t.local} ${t.localDay}`; };
  function write(album, part){ // the copy in the Tower and the one in the player
    Object.assign(album, part); if(same(currentAlbum, album)) Object.assign(currentAlbum, part);
    const all = getAlbums(); all.forEach(a => { if(same(a, album)) Object.assign(a, part); }); saveAlbums(all);
  }
  async function ask(album, check){
    const license = localStorage.getItem('spindle_license'); if(!license || !album.albumHash) return null;
    const r = await apiCall('mint', { license, albumHash:album.albumHash, check }, 15000);
    if(r && r.status === 425 && r.data){ write(album, { waitingFor:r.data.at, forFirst:!!r.data.waiting }); return { at:r.data.at, first:!!r.data.waiting }; }
    if(!r || !r.ok || !r.data) return null;
    const p = await verifyServiceToken(r.data.receipt); if(!p) return null;
    write(album, { mint:p.mint, mintReceipt:r.data.receipt, first100:!!p.first100, mintTs:p.ts, waitingFor:null, forFirst:false }); return p;
  }
  mintAlbum = async function(album){ loaded = null; const p = await ask(album, false); if(p && p.at){ loaded = p; plan(); } return p && p.mint || null; };
  forgeMessage = function(text, kind){
    if(loaded && kind === 'ok' && /^Pressed/.test(text)){ text = loaded.first ? `It's loaded as number 1, and the CD is in the Tower. The site presses it for real at ${when(loaded.at)}. You can close the page; it happens by itself.` : `Pressed and put in the Tower. Number 1 is being pressed at ${when(loaded.at)}, and this CD gets its worldwide number straight after.`; loaded = null; }
    tell(text, kind);
  };
  const waiting = () => getAlbums().filter(a => a && a.waitingFor && !a.mint);
  async function collect(){
    for(const a of waiting()){ if(Date.now() < a.waitingFor + 1500) continue; const p = await ask(a, true);
      if(p && p.mint){ buildShelf(); if(p.mint === 1) boom(p.ts); else alert(`"${a.title}" is album number ${p.mint}.\n\n${when(p.ts)}`); if(same(currentAlbum, a)) renderBook(currentAlbum); } }
    plan();
  }
  // the moment itself: a boom, and the numbers alone in one straight line
  function boom(ts){
    const o = document.createElement('button'); o.type = 'button'; o.id = 'boom'; o.innerHTML = `<i></i><span>${when(ts)}</span>`; o.setAttribute('aria-label', `Album number 1 pressed at ${when(ts)}. Tap to close`); o.onclick = () => o.remove(); document.body.appendChild(o);
    try{ const c = new (window.AudioContext || window.webkitAudioContext)(), t = c.currentTime, v = c.createOscillator(), g = c.createGain(); v.frequency.setValueAtTime(120, t); v.frequency.exponentialRampToValueAtTime(28, t + 1.4); g.gain.setValueAtTime(.9, t); g.gain.exponentialRampToValueAtTime(.001, t + 2.2); v.connect(g); g.connect(c.destination); v.start(t); v.stop(t + 2.3); }catch(e){}
  }
  function plan(){ clearTimeout(timer); const w = waiting(); if(w.length) timer = setTimeout(collect, Math.max(4000, Math.min(6e5, Math.min(...w.map(a => a.waitingFor)) + 2500 - Date.now()))); }
  document.addEventListener('visibilitychange', () => { if(!document.hidden) collect(); }); collect();
  // the owner's membership begins at the same moment: a countdown until then, and the real time ever after
  const panel = renderAccountPanel; let joined = null;
  function member(){
    if(!owner) return; const box = document.getElementById('accountPanel'); let p = document.getElementById('memberSince');
    if(!p){ p = document.createElement('p'); p.id = 'memberSince'; p.style.cssText = 'margin:8px 2px 0;font-size:14px;color:#ffe29a;font-variant-numeric:tabular-nums'; } box.appendChild(p);
    p.textContent = joined && joined.joinedAt ? `Red Diamond Founder, number 1, since ${when(joined.joinedAt)}` : joined && joined.at > Date.now() ? `Red Diamond Founder, number 1, starting at ${when(joined.at)}` : 'Red Diamond Founder, number 1';
  }
  renderAccountPanel = function(){ panel(); member(); };
  async function since(){ if(!owner) return; const r = await fetch('/api/first').then(x => x.json()).catch(() => null); if(r && r.at){ joined = r; member(); if(!r.joinedAt && r.at > Date.now() && r.at - Date.now() < 2e9) setTimeout(since, r.at - Date.now() + 3000); } }
  member(); since();
  renderBook = async function(a){
    const done = book(a); const on = a.forFirst && a.waitingFor && !a.mint; if(on) count(a); await done; if(on && !a.mint) count(a);
  };
  function count(a){
    const box = document.getElementById('bookStamp'); box.innerHTML = '<p id="untilPress" style="text-align:center;margin:16px 0 0;color:#ffe29a;font-variant-numeric:tabular-nums"></p>'; const p = box.firstChild;
    (function tick(){ if(!p.isConnected) return; const s = Math.max(0, Math.ceil((a.waitingFor - Date.now()) / 1000)), z = n => String(n).padStart(2, '0');
      p.innerHTML = s ? `Number 1, to be pressed at<br>${when(a.waitingFor)}<br>in ${z(s / 3600 | 0)}:${z((s / 60 | 0) % 60)}:${z(s % 60)}` : 'Being pressed now…'; setTimeout(tick, 250); })();
  }
})();
