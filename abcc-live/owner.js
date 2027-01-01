/* The owner's private one-time link: he sets his dashboard login, and Founder number 1 goes on this phone. */
(function(){
  const t = /^#owner=([0-9a-f]{64})$/.exec(location.hash); if(!t) return;
  history.replaceState(null, '', '/'); const $ = id => document.getElementById(id); $('promoOverlay')?.classList.remove('show');
  const o = document.createElement('div'); o.className = 'signPage'; document.body.appendChild(o);
  o.innerHTML = `<form novalidate><h2>Your dashboard login</h2><p>Choose the user and password you'll use for your developer dashboard from now on.</p>
    <label for="owU">User</label><input id="owU" maxlength="60" autocomplete="off" autocapitalize="none" spellcheck="false">
    <label for="owP">Password</label><input id="owP" type="password" maxlength="200" autocomplete="new-password"><small>${PASS_HINT}</small>
    <label for="owA">Confirm password</label><input id="owA" type="password" maxlength="200" autocomplete="new-password"><small id="owM" role="status"></small>
    <p class="say" id="owN" role="status"></p><button class="btn">Save my login</button></form>`;
  addEye($('owP')); addEye($('owA')); pairPasswords($('owP'), $('owA'), $('owM'));
  o.firstChild.onsubmit = async e => {
    e.preventDefault(); const b = o.querySelector('.btn'), say = x => { $('owN').textContent = x; };
    if($('owU').value.trim().length < 2) return say('Type a user name.'); const bad = passwordProblem($('owP'), $('owA')); if(bad) return say(bad);
    b.disabled = true; say('One moment…'); const r = await apiCall('owner-setup', { token:t[1], u:$('owU').value, p:$('owP').value }, 20000); b.disabled = false;
    if(!r || !r.ok || !r.data) return say((r && r.data && r.data.error) || 'Could not reach the service. Try again in a moment.');
    localStorage.setItem('spindle_license', r.data.license); localStorage.setItem('spindle_tier', 'founder'); localStorage.setItem('spindle_forge_unlocked', '1'); localStorage.removeItem('spindle_badge'); membershipChanged();
    o.firstChild.innerHTML = '<h2>Welcome, Red Diamond Founder</h2><p>Your dashboard login is set, and membership number 1 is on this phone.</p><p>Next, sign up for your account.</p><button type="button" class="btn" id="owS">Sign up</button><button type="button" class="btn ghost" id="owL">Later</button>';
    $('owS').onclick = () => { location.hash = 'signup'; location.reload(); }; $('owL').onclick = () => location.reload();
  };
})();
if(location.hash === '#signup'){ history.replaceState(null, '', '/'); document.getElementById('promoOverlay')?.classList.remove('show'); setTimeout(() => openSignIn('new', enterApp), 400); }
