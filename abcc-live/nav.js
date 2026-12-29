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
  // one button top left; the symbols drop down when it's pressed and go away on a choice or a tap anywhere else
  const menu = document.getElementById('navRoot'), menuBtn = document.getElementById('menuBtn');
  menu.querySelectorAll('.branchBtn').forEach((b, i) => b.style.setProperty('--i', i));
  const setMenu = on => { menu.classList.toggle('open', on); menuBtn.setAttribute('aria-expanded', on); };
  menuBtn.onclick = () => setMenu(!menu.classList.contains('open'));
  document.addEventListener('click', e => {
    if(!menu.classList.contains('open') || menuBtn.contains(e.target)) return;
    if(!e.target.closest('.branchBtn')){ e.preventDefault(); e.stopPropagation(); }
    setMenu(false);
  }, true);
  document.addEventListener('keydown', e => { if(e.key==='Escape') setMenu(false); });
  document.getElementById('menuContact').onclick = () => document.querySelector('button[title="Contact the developer"]').click();
  window.settingsReduceMotion = () => settings.reduceMotion;
  // the maker's mark sits in the bottom strip of every clip: show everything above it
  document.querySelectorAll('video:not(#musicVideoPlayer)').forEach(v => v.addEventListener('loadedmetadata', () => { v.style.clipPath = `inset(0 0 ${(7.6 * v.videoWidth / v.videoHeight).toFixed(2)}% 0 round 14px)`; }));
  // play and pause are drawn, not emoji
  const btn = document.getElementById('playBtn'), art = { '▶':'M8 5l12 7-12 7z', '⏸':'M7 5h3.600v14H7zM13.400 5H17v14h-3.600z' };
  const draw = () => { const t = btn.textContent.trim(); if(art[t]) btn.innerHTML = `<svg viewBox="0 0 24 24" width="36" fill="currentColor" aria-label="${t==='▶'?'Play':'Pause'}"><path d="${art[t]}"/></svg>`; };
  new MutationObserver(draw).observe(btn, { childList:true }); draw();
})();
