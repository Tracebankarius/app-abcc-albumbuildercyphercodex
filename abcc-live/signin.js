/* The sign-in screens: username, email, password typed twice, an eye to see it, and Forgot password by email.
   The server side is lib/mail.mjs. */
(function(){
  const $ = id => document.getElementById(id);
  const EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.600-7 10-7 10 7 10 7-3.600 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path class="off" d="M4 3l16 18"/></svg>';
  // puts an eye in a password box: crossed out while hidden, open while it shows
  window.addEye = input => {
    const w = document.createElement('span'), b = document.createElement('button'); w.className = 'eyeBox'; input.replaceWith(w); w.append(input, b);
    Object.assign(input, { spellcheck:false, autocapitalize:'none' }); input.setAttribute('autocorrect', 'off');
    b.type = 'button'; b.innerHTML = EYE; b.setAttribute('aria-label', 'Show the password'); b.setAttribute('aria-pressed', 'false');
    b.onclick = () => { const on = input.type === 'password'; input.type = on ? 'text' : 'password'; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Hide the password' : 'Show the password'); };
  };
  // says whether the two match while the second one is typed
  window.pairPasswords = (one, two, note) => {
    const look = () => { const a = one.value.trim(), b = two.value.trim(); note.textContent = !b ? '' : a === b ? 'They match.' : a.startsWith(b) ? '' : "They don't match yet."; };
    one.addEventListener('input', look); two.addEventListener('input', look);
  };
  window.passwordProblem = (one, two) => one.value.trim().length < 8 ? 'The password needs at least 8 characters.' : one.value.trim() !== two.value.trim() ? "The two passwords don't match." : '';
  window.PASS_HINT = '8 or more of anything: letters, numbers, symbols, spaces';

  const FORMS = {
    in:{ t:'Sign in', b:'Sign in', f:['user', 'pass'], to:'account-login', links:[['new', 'Create an account'], ['forgot', 'Forgot password']] },
    new:{ t:'Create your account', b:'Create account', f:['email', 'spare', 'name', 'pass', 'again'], to:'account-create', links:[['in', 'I have an account'], ['forgot', 'Forgot password']] },
    forgot:{ t:'Forgot password', b:'Email me a link', f:['email', 'swap'], to:'account-forgot', links:[['lost', 'Use my recovery code'], ['in', 'Back to sign in']] },
    lost:{ t:'Use your recovery code', b:'Set new password', f:['name', 'code', 'pass', 'again'], to:'account-recover', links:[['in', 'Back to sign in']] },
    reset:{ t:'Set a new password', b:'Save it', f:['pass', 'again'], to:'account-reset', links:[['forgot', 'Send me a new link']] },
  };
  const box = (id, label, attrs) => `<label for="${id}">${label}</label><input id="${id}" ${attrs}>`;
  openSignIn = function(mode, done, token){
    $('signInOverlay')?.remove(); const F = FORMS[mode], ov = document.createElement('div'); ov.id = 'signInOverlay'; ov.className = 'signPage';
    const parts = {
      user:box('siName', 'Username or email', 'maxlength="200" autocomplete="username" autocapitalize="none"'), name:box('siName', 'Username', 'maxlength="40" autocomplete="username" autocapitalize="none"'),
      email:box('siMail', 'Email', 'type="email" maxlength="200" autocomplete="email" autocapitalize="none"'), code:box('siCode', 'Recovery code', 'autocomplete="off"'),
      spare:box('siMail2', 'Recovery email (optional)', 'type="email" maxlength="200" autocomplete="off" autocapitalize="none"') + "<small>A second email, a good friend's, or maybe your mum's, if she still helps you with things. That's fine. Wish my mum helped me with things.</small>",
      swap:'<label class="tick"><input type="checkbox" id="siSwap"><span>Send it to my recovery email instead</span></label>',
      pass:box('siPass', F.f.includes('again') ? 'Password' : 'Password', `type="password" maxlength="200" autocomplete="${mode === 'in' ? 'current-password' : 'new-password'}"`) + (F.f.includes('again') ? `<small>${PASS_HINT}</small>` : ''),
      again:box('siAgain', 'Confirm password', 'type="password" maxlength="200" autocomplete="new-password"') + '<small id="siMatch" role="status"></small>' };
    ov.innerHTML = `<form novalidate><h2>${F.t}</h2>${F.f.map(k => parts[k]).join('')}<p class="say" id="siNote" role="status"></p>
      <button class="btn">${F.b}</button><button type="button" class="btn ghost" id="siClose">Close</button><p class="links">${F.links.map(([m, t]) => `<button type="button" data-mode="${m}">${t}</button>`).join('')}</p></form>`;
    document.body.appendChild(ov);
    const say = (t, id) => { $('siNote').textContent = t; if(id) $(id).focus(); }, v = id => $(id)?.value || '';
    addEye($('siPass') || document.createElement('input')); if($('siAgain')){ addEye($('siAgain')); pairPasswords($('siPass'), $('siAgain'), $('siMatch')); }
    $('siClose').onclick = () => ov.remove(); ov.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => openSignIn(b.dataset.mode, done));
    ov.querySelector('form').onsubmit = async e => {
      e.preventDefault(); const b = ov.querySelector('.btn');
      if($('siName') && !v('siName').trim()) return say(mode === 'in' ? 'Type your username or email.' : 'Type a username.', 'siName');
      if($('siMail') && !/^\S+@\S+\.\S+$/.test(v('siMail').trim())) return say('Type your email address.', 'siMail');
      if(v('siMail2').trim() && !/^\S+@\S+\.\S+$/.test(v('siMail2').trim())) return say("The recovery email doesn't look right. Fix it, or leave it empty.", 'siMail2');
      if($('siAgain')){ const p = passwordProblem($('siPass'), $('siAgain')); if(p) return say(p, 'siPass'); }
      b.disabled = true; say('One moment…');
      const later = mode === 'new' && window.startsLater && startsLater();
      const r = await apiCall(later ? 'first-signup' : F.to, { name:v('siName').trim(), email:v('siMail').trim(), email2:v('siMail2').trim(), spare:!!$('siSwap')?.checked, password:v('siPass'), recovery:v('siCode'), token, license:localStorage.getItem('spindle_license') || undefined }, 20000);
      b.disabled = false; if(!r || !r.ok || !r.data) return say((r && r.data && r.data.error) || 'Could not reach the service. Try again in a moment.');
      if(mode === 'forgot'){ ov.querySelector('form').innerHTML = `<h2>Check your email</h2><p>If ${esc(v('siMail').trim())} has an account here, a link to set a new password is on its way${$('siSwap')?.checked ? ' to its recovery email' : ''}. It works once, for one hour. Look in your spam folder too.</p><button type="button" class="btn">OK</button>`; ov.querySelector('.btn').onclick = () => ov.remove(); return; }
      const starts = later ? holdSignUp(r.data.name, r.data.token) : '';
      if(!later){ localStorage.setItem('spindle_account_token', r.data.token); localStorage.setItem('spindle_account_name', r.data.name); await adoptLicence(r.data.license); renderAccountPanel(); }
      const finish = () => { ov.remove(); if(done) done(); };
      if(!r.data.recovery){ if(r.data.problem) alert(r.data.problem); return finish(); }
      ov.querySelector('form').innerHTML = `<h2>You're in, ${esc(r.data.name)}</h2>${later ? `<p>Your account and membership start at</p><p class="at">${starts}</p>` : ''}${r.data.verify ? `<p>We've sent an email to ${esc(r.data.verify)}. Open it and tap the button to verify it's you.</p>` : ''}<p>Save this recovery code. It gets you back in if you ever lose both your password and your email.</p><p class="code">${esc(r.data.recovery)}</p>${r.data.problem ? `<p>${esc(r.data.problem)}</p>` : ''}
        <button type="button" class="btn ghost" id="siCopy">Copy the code</button><button type="button" class="btn" id="siDone">I've saved it</button>`;
      $('siDone').onclick = finish; $('siCopy').onclick = ev => navigator.clipboard.writeText(r.data.recovery).then(() => { ev.target.textContent = 'Copied'; }, () => { ev.target.textContent = 'Press and hold the code'; });
    };
  };
  // Sign up sits beside Sign in on the front page, until someone is signed in on this phone
  const inBtn = $('btnSignIn'), upBtn = document.createElement('button'), pair = document.createElement('div'), panel = renderAccountPanel;
  upBtn.className = 'btn'; upBtn.id = 'btnSignUp'; upBtn.textContent = 'Sign up'; upBtn.onclick = () => openSignIn('new', enterApp); pair.className = 'signPair'; inBtn.replaceWith(pair); pair.append(inBtn, upBtn);
  const front = () => { const on = !!localStorage.getItem('spindle_account_name'); upBtn.hidden = on; if(!on) inBtn.textContent = 'Sign in'; };
  renderAccountPanel = function(){ panel(); front(); }; front();
  // the dashboard login gets the eye too
  const eyes = () => document.querySelectorAll('.noticeOverlay input[type=password]').forEach(i => { if(!i.closest('.eyeBox')){ i.style.paddingRight = '58px'; addEye(i); } });
  new MutationObserver(eyes).observe(document.body, { childList:true }); eyes();
  // the button in the verification email
  const check = /^#verify=([0-9a-f]{64})$/.exec(location.hash);
  if(check){ history.replaceState(null, '', '/'); $('promoOverlay')?.classList.remove('show'); apiCall('account-verify', { token:check[1] }, 15000).then(r => alert(r && r.ok ? `Your email is verified, ${r.data.name}. You're all set.` : (r && r.data && r.data.error) || 'Could not reach the service. Tap the link again in a moment.')); }
  // the link from the forgotten password email
  const link = /^#reset=([0-9a-f]{64})$/.exec(location.hash);
  if(link){ history.replaceState(null, '', '/'); $('promoOverlay')?.classList.remove('show'); openSignIn('reset', enterApp, link[1]); }
})();
