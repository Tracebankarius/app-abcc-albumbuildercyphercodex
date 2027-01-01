/* Email in the developer dashboard: lets the site send from the owner's Gmail. The server side is lib/gmail.mjs. */
(function(){
  const dash = openDevDashboard;
  openDevDashboard = async function(u, p){
    await dash(u, p); const before = document.getElementById('devMembers'); if(!before || document.getElementById('devMail')) return;
    const box = document.createElement('section'); box.id = 'devMail'; box.className = 'deskBox'; before.before(box);
    const r = await devPost('dev-mail', u, p), now = r && r.ok && r.data ? r.data.address : null;
    const show = a => { box.innerHTML = `<h3>Emails</h3><p>Switched on. Sent from ${esc(a)}.</p><button type="button" class="mini">Change</button>`; box.querySelector('button').onclick = ask; };
    function ask(){
      box.innerHTML = `<h3>Emails</h3><p>Verification and forgotten password emails can go out from your ABCC Gmail. Put in the address and the 16 letter app password Google gives you.</p><label for="dmA">Gmail address</label><input id="dmA" type="email" autocomplete="off" autocapitalize="none" value="albumbuildercyphercodex@gmail.com">
        <label for="dmC">App password</label><input id="dmC" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="40"><p class="note" role="status"></p><button type="button" class="btn">Switch emails on</button>`;
      const b = box.querySelector('.btn'), note = box.querySelector('.note'), a = box.querySelector('#dmA'), c = box.querySelector('#dmC');
      b.onclick = async () => { b.disabled = true; note.textContent = 'Sending you a test email…'; const s = await apiCall('dev-mail-set', { u, p, address:a.value, code:c.value }, 25000); b.disabled = false;
        if(!s || !s.ok){ note.textContent = (s && s.data && s.data.error) || 'Could not reach the service. Try again in a moment.'; return; } alert(`Emails are switched on. There's a test email waiting in ${a.value.trim()}.`); show(a.value.trim().toLowerCase()); };
    }
    now ? show(now) : ask();
  };
})();
