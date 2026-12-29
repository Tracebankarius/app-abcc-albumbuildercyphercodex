/* Lights the right tab along the bottom, and keeps each screen's scroll at the top. */
(function(){
  const sub = document.getElementById('navSub'), main = document.querySelector('main');
  const light = v => {
    const here = branchForView(v);
    document.querySelectorAll('.branchBtn').forEach(b => { b.classList.toggle('here', b.dataset.branch===here); b.setAttribute('aria-current', b.dataset.branch===here ? 'page' : 'false'); });
    sub.classList.toggle('solo', NAV_BRANCHES[here].length < 2);
  };
  document.querySelectorAll('.navbtn').forEach(b => b.addEventListener('click', () => { light(b.dataset.view); main.scrollTop = 0; }));
  light('player');
  window.settingsReduceMotion = () => settings.reduceMotion;
  // play and pause are drawn, not emoji
  const btn = document.getElementById('playBtn'), art = { '▶':'M8 5l12 7-12 7z', '⏸':'M7 5h3.600v14H7zM13.400 5H17v14h-3.600z' };
  const draw = () => { const t = btn.textContent.trim(); if(art[t]) btn.innerHTML = `<svg viewBox="0 0 24 24" width="36" fill="currentColor" aria-label="${t==='▶'?'Play':'Pause'}"><path d="${art[t]}"/></svg>`; };
  new MutationObserver(draw).observe(btn, { childList:true }); draw();
})();
