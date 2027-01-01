/* One account to a phone. Once someone signs in, the phone remembers them until they sign out, and Sign out sits at
   the bottom of the menu: a circle with a line through it. */
(function(){
  const $ = id => document.getElementById(id), waiting = () => { try{ return JSON.parse(localStorage.getItem('abcc_first_signup') || 'null'); }catch(e){ return null; } };
  const who = () => localStorage.getItem('spindle_account_name') || (waiting() || {}).name || '';
  const menu = $('navRoot'), out = document.createElement('button'); out.type = 'button'; out.id = 'menuOut'; out.className = 'branchBtn'; out.style.setProperty('--i', menu.querySelectorAll('.branchBtn').length);
  out.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M5.700 5.700l12.600 12.600"/></svg><span>Sign out</span>';
  out.onclick = async () => {
    if(waiting() && !localStorage.getItem('spindle_account_token')) return alert('Your account is waiting for its start time. You can sign out once it has started.');
    await signOut(); if(!who()) location.reload(); // back to the front page, ready for the next person
  };
  menu.appendChild(out);

  const panel = renderAccountPanel;
  renderAccountPanel = function(){ panel(); look(); };
  function look(){
    const name = who(); out.hidden = !name; $('btnGuest').hidden = !!name; if($('btnSignUp')) $('btnSignUp').hidden = !!name;
    if(name) $('btnSignIn').textContent = 'Enter as ' + name;
  }
  const enter = $('btnSignIn').onclick; $('btnSignIn').onclick = e => who() ? enterApp() : enter.call($('btnSignIn'), e);
  const open = openSignIn;
  openSignIn = function(mode, done, token){
    const changing = mode === 'new' && waiting(); // the owner can still correct his details before the moment
    if(who() && mode !== 'reset' && !changing) return alert(`This phone is signed in as ${who()}. Sign out first to use another account.`);
    return open(mode, done, token);
  };
  look();
})();
