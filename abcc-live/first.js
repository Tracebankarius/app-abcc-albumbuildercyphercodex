/* albumbuildercyphercodex.com/?first : one page for the owner to fill in, his sign-up and the first album together.
   Nothing starts until the moment: the account, the membership and number 1 all begin in the same press. */
(function(){
  const WAIT = 'abcc_first_signup', get = k => localStorage.getItem(k), put = (k, v) => v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v), $ = id => document.getElementById(id);
  const holds = () => { try{ return JSON.parse(atob((get('spindle_license') || 'e30').split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))).founderNo === 1; }catch(e){ return false; } };

  // once the moment has gone by, this phone is signed in to the account that began then
  async function arrive(){
    const w = JSON.parse(get(WAIT) || 'null'); if(!w) return;
    const r = await fetch('/api/first').then(x => x.json()).catch(() => null); if(!r || !r.at) return;
    if(r.joinedAt){ put('spindle_account_token', w.token); put('spindle_account_name', w.name); put(WAIT, null); renderAccountPanel(); }
    else if(r.at - Date.now() < 2e9) setTimeout(arrive, Math.max(4000, r.at - Date.now() + 3000));
  }
  arrive();
  if(!/[?&]first\b/.test(location.search)) return;

  maybeShowTutorial = () => {}; maybeFlashParody = () => {}; $('promoOverlay').classList.remove('show'); // nothing else pops up over this page
  const f = document.createElement('div'); f.id = 'firstPage'; document.body.appendChild(f);
  const field = (id, label, attrs, hint) => `<label for="${id}">${label}</label><input id="${id}" ${attrs}>${hint ? `<small>${hint}</small>` : ''}`;
  holds() ? form() : lost();
  function lost(){
    f.innerHTML = `<form><h2>Founder number 1</h2><p>This phone isn't holding your Founder number 1 membership. Your developer dashboard login brings it back.</p>
      ${field('fpU', 'Dashboard user', 'autocomplete="off" autocapitalize="none" required')}${field('fpP', 'Dashboard password', 'type="password" autocomplete="off" required')}
      <p class="say" role="status"></p><button class="btn">Bring it back</button></form>`;
    f.firstChild.onsubmit = async e => { e.preventDefault(); const say = f.querySelector('.say'); say.textContent = 'One moment…';
      const r = await apiCall('first-owner', { u:$('fpU').value, p:$('fpP').value }, 12000);
      if(!r || !r.ok){ say.textContent = (r && r.data && r.data.error) || 'No connection just now. Try again in a moment.'; return; }
      put('spindle_license', r.data.license); put('spindle_tier', 'founder'); put('spindle_forge_unlocked', '1'); location.reload(); };
  }
  function form(){
    f.innerHTML = `<form novalidate><h2>Sign up and first album</h2><p class="at" id="fAt"></p>
      <h3>You</h3>${field('fName', 'Your name', 'maxlength="40" autocomplete="username"')}
      ${field('fPass', 'Choose a password', 'type="password" maxlength="200" autocomplete="new-password"', '8 characters or more')}<label class="tick"><input type="checkbox" id="fShow"><span>Show the password</span></label>
      <h3>The album</h3>${field('fTitle', 'Title', 'maxlength="120"')}${field('fArtist', 'Artist', 'maxlength="120"')}
      <label for="fCover">Artwork</label><button type="button" id="fArt">Tap to choose artwork</button><input type="file" id="fCover" accept="image/*" hidden>
      ${field('fSongs', 'Your song, or songs', 'type="file" accept="audio/*" multiple', 'Up to 13')}<div id="fTracks"></div>
      <label for="fNotes">The story behind it <i>(if you like)</i></label><textarea id="fNotes" rows="4"></textarea>
      <p class="say" role="status"></p><button class="btn">Load it all for tonight</button></form>`;
    fetch('/api/first').then(x => x.json()).then(r => { const t = clockTimes(r.at); $('fAt').textContent = `${t.local} ${t.localDay}`; if(r.pressedAt) f.querySelector('.btn').textContent = 'Sign up and press it'; }).catch(() => {});
    const say = f.querySelector('.say'), cover = $('fCover'), songs = $('fSongs'); let art = null;
    $('fShow').onchange = e => { $('fPass').type = e.target.checked ? 'text' : 'password'; };
    $('fArt').onclick = () => cover.click();
    cover.onchange = () => { art = cover.files[0] || art; if(art){ $('fArt').style.backgroundImage = `url(${URL.createObjectURL(art)})`; $('fArt').textContent = ''; $('fArt').setAttribute('aria-label', 'Change the artwork'); } };
    songs.onchange = () => { $('fTracks').innerHTML = [...songs.files].slice(0, 13).map((s, i) => `<label for="fT${i}">Name of song ${i + 1}</label><input id="fT${i}" maxlength="120" value="${esc(cleanName(s.name))}">`).join(''); };
    const stop = (t, id) => { say.textContent = t; if(id) $(id).focus(); return false; };
    f.firstChild.onsubmit = async e => {
      e.preventDefault(); const b = f.querySelector('.btn'), v = id => $(id).value.trim(), n = songs.files.length;
      if(!v('fName')) return stop('Your name is missing.', 'fName');
      if($('fPass').value.length < 8) return stop('The password needs at least 8 characters.', 'fPass');
      if(!v('fTitle')) return stop('The album needs a title.', 'fTitle');
      if(!v('fArtist')) return stop('Who is the artist?', 'fArtist');
      if(!art) return stop('Choose the artwork.', 'fArt');
      if(!n || n > 13) return stop(n ? 'A CD holds 13 songs at most.' : 'Add your song.', 'fSongs');
      b.disabled = true; say.textContent = 'Saving your sign-up…';
      const r = await apiCall('first-signup', { license:get('spindle_license'), name:v('fName'), password:$('fPass').value }, 15000);
      if(!r || !r.ok || !r.data){ b.disabled = false; return stop((r && r.data && r.data.error) || 'No connection just now. Try again in a moment.'); }
      put(WAIT, JSON.stringify({ name:r.data.name, token:r.data.token })); arrive();
      say.textContent = 'Loading the album…';
      // the album goes through the same Forge as every other
      if($('app').style.display === 'none') enterApp(); resetFormat();
      document.querySelector(`#formatPick [data-format="${n === 1 ? 'single' : 'album'}"]`).click(); $('trackCount').value = n; $('trackCount').onchange();
      $('trackFile').files = songs.files; $('trackFile').onchange({ target:$('trackFile') });
      const names = document.querySelectorAll('#lyricsFields .nameInput'); [...songs.files].forEach((_, i) => { if(names[i]) names[i].value = v('fT' + i); });
      $('albumTitle').value = v('fTitle'); $('albumArtist').value = v('fArtist'); $('albumNotes').value = v('fNotes'); pendingCoverFile = art;
      await $('saveAlbumBtn').onclick();
      const a = getAlbums().filter(Boolean).pop(), good = a && a.title === v('fTitle') && a.forFirst;
      if(!good){ b.disabled = false; return stop(a && a.title === v('fTitle') ? "The album is in your Tower, but it isn't loaded for tonight yet. Check your connection and press the button again." : $('forgeStatus').textContent); }
      done(r.data, a);
    };
  }
  function done(me, a){
    const t = clockTimes(a.waitingFor); f.scrollTop = 0;
    f.innerHTML = `<form><h2>All loaded</h2><p class="at">${t.local} ${t.localDay}</p><p>Your account, your membership and “${esc(a.title)}” as album number 1 all start in that one press. It happens by itself, even with your phone off.</p>
      <h3>Save this recovery code</h3><p>It's the way back in if you forget the password.</p><p class="code">${esc(me.recovery)}</p>
      <button type="button" class="btn ghost" id="fCopy">Copy the code</button><button type="button" class="btn" id="fGo">I've saved it</button></form>`;
    $('fCopy').onclick = () => navigator.clipboard.writeText(me.recovery).then(() => { $('fCopy').textContent = 'Copied'; }).catch(() => { $('fCopy').textContent = 'Press and hold the code to copy it'; });
    $('fGo').onclick = () => { history.replaceState(null, '', '/'); f.remove(); };
  }
})();
