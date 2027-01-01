/* The run-up to number 1: a countdown above the clocks, the owner's sign-up waiting for the same press, and his
   membership put back on a phone when he logs in through his developer address. All of it goes quiet afterwards. */
(function(){
  const WAIT = 'abcc_first_signup', get = k => localStorage.getItem(k), put = (k, v) => v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
  const holds = () => { try{ return JSON.parse(atob((get('spindle_license') || 'e30').split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))).founderNo === 1; }catch(e){ return false; } };
  const ready = () => { try{ return JSON.parse(get(WAIT) || 'null'); }catch(e){ return null; } };
  const when = at => { const t = clockTimes(at); return `${t.local} ${t.localDay}`; };
  let at = 0, ahead = 0; const left = () => at - (Date.now() + ahead);

  // before the moment, the owner's new account waits for it (signin.js asks)
  window.startsLater = () => holds() && at && left() > 3000;
  window.holdSignUp = (name, token) => { put(WAIT, JSON.stringify({ name, token })); renderAccountPanel(); arrive(); return when(at); };

  const panel = renderAccountPanel;
  renderAccountPanel = function(){
    panel(); const w = ready(), row = document.querySelector('#accountPanel .srow'); if(!w || !row) return;
    row.innerHTML = '<span></span><button class="mini">Change</button>'; row.firstChild.textContent = `${w.name}: ready, waiting for the moment`; row.lastChild.onclick = () => openSignIn('new');
  };
  async function arrive(){
    const r = await fetch('/api/first').then(x => x.json()).catch(() => null); if(!r || !r.at) return;
    at = r.at; ahead = r.now - Date.now(); const w = ready();
    if(w && r.joinedAt){ put('spindle_account_token', w.token); put('spindle_account_name', w.name); put(WAIT, null); renderAccountPanel(); }
    if(!r.joinedAt && left() > 0){ count(); if(left() < 2e9) setTimeout(arrive, left() + 3000); }
    else if(w && !r.joinedAt) setTimeout(arrive, 5000);
  }
  function count(){
    const box = document.getElementById('clocks'); if(document.getElementById('firstCount')) return;
    const c = document.createElement('strong'); c.id = 'firstCount'; box.prepend(c); document.body.classList.add('counting');
    (function roll(){ const ms = left(); if(ms <= 0){ c.remove(); document.body.classList.remove('counting'); return; }
      c.textContent = `${two(Math.floor(ms / 3600000))}:${two(Math.floor(ms / 60000) % 60)}:${two(Math.floor(ms / 1000) % 60)}.${two(Math.floor(ms / 10) % 100)}`; requestAnimationFrame(roll); })();
  }
  renderAccountPanel(); arrive();

  // logged in to the dashboard means it's the owner: this phone gets Founder number 1 back if it isn't holding it
  const dash = openDevDashboard;
  openDevDashboard = async function(u, p){
    if(!holds()){ const r = await apiCall('first-owner', { u, p }, 12000);
      if(r && r.ok && r.data && r.data.license){ put('spindle_license', r.data.license); put('spindle_tier', 'founder'); put('spindle_forge_unlocked', '1'); put('spindle_badge', null); membershipChanged(); alert('Welcome back. Your Red Diamond Founder membership, number 1, is on this phone.'); } }
    return dash(u, p);
  };
})();
