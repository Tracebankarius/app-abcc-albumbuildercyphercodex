/* Put ABCC on the phone's home screen: one tap where the phone offers it, plain steps where it doesn't.
   Also moves the menu out of the app, so the screen can shrink and slide right beside it when it opens. */
(function(){
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const btns = [...document.querySelectorAll('.homeIcon')];
  let offer = null;
  const show = () => btns.forEach(b => { b.closest('.srow, .homeRow').hidden = standalone(); });
  show();
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; });
  window.addEventListener('appinstalled', () => { offer = null; btns.forEach(b => { b.closest('.srow, .homeRow').hidden = true; }); });
  const steps = () => {
    const ua = navigator.userAgent;
    if(/iPhone|iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'Tap the Share button, scroll down and tap Add to Home Screen, then tap Add.';
    if(/Android/.test(ua)) return "Open your browser's menu, tap Add to Home screen, then tap Add or Install.";
    return "Open your browser's menu and choose Install, or Add to Home screen.";
  };
  btns.forEach(b => b.onclick = async () => {
    if(!offer) return alert(steps());
    const o = offer; offer = null;
    try { await o.prompt(); } catch { alert(steps()); }
  });

  document.body.append(document.getElementById('menuBtn'), document.getElementById('navRoot'));
  const fit = () => document.documentElement.style.setProperty('--beside', ((innerWidth - 84) / innerWidth).toFixed(4));
  fit(); addEventListener('resize', fit);
})();
