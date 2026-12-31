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
  const add = async () => {
    if(!offer){ alert(steps()); return true; }
    const o = offer; offer = null;
    try { await o.prompt(); return (await o.userChoice).outcome === 'accepted'; } catch { alert(steps()); return true; }
  };
  btns.forEach(b => b.onclick = add);

  /* As they go to leave, offer the icon: on the 3rd, 6th and 9th visits, then every 10th, until they add it. The phone's Back button and a mouse heading
     out of the window can be caught. Closing the app or tab can't, so then it waits until they come back to the page. */
  const get = k => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const HAVE = 'abcc_icon_added', NEXT = 'abcc_icon_next', TIMES = 'abcc_icon_times', VISITS = 'abcc_visits';
  window.addEventListener('appinstalled', () => put(HAVE, '1'));
  if(standalone()) put(HAVE, '1');
  if(!window.SHARED_ID && !standalone()){
    let counted = null; try { counted = sessionStorage.getItem(VISITS); if(!counted) sessionStorage.setItem(VISITS, '1'); } catch {}
    if(!counted) put(VISITS, (+get(VISITS) || 0) + 1);
    const due = () => !get(HAVE) && +get(VISITS) >= (+get(NEXT) || 3);
    const busy = () => document.querySelector('.noticeOverlay,#sharePanel,.reportPanel,.bookModal.show,.promoOverlay.show,.borrowOverlay.show,.forgeDoorOverlay.show') || document.getElementById('view-forge').offsetParent;
    const askNow = async leaving => {
      const times = (+get(TIMES) || 0) + 1; put(TIMES, times); put(NEXT, +get(VISITS) + (times < 3 ? 3 : 10));
      if(await askFirst('Before you go, would you like ABCC on your home screen? Then your CDs are one tap away.', 'Add it', 'Not now', '/icons/192.png')){ if(await add()) put(HAVE, '1'); }
      else if(leaving) history.back();
    };
    if(due()){
      let guard = false, away = 0;
      const arm = () => { if(!guard && due()){ guard = true; history.pushState({ abccLeaving:true }, ''); } };
      document.addEventListener('click', arm, { once:true, capture:true });
      window.addEventListener('popstate', () => { if(!guard) return; guard = false; if(due()) askNow(true); });
      document.documentElement.addEventListener('mouseleave', e => { if(e.clientY <= 0 && matchMedia('(hover:hover)').matches && due() && !busy()) askNow(false); });
      document.addEventListener('visibilitychange', () => { if(document.hidden){ away = Date.now(); return; } if(away && Date.now() - away > 15000 && due() && !busy()) askNow(false); });
    }
  }

  document.body.append(document.getElementById('menuBtn'), document.getElementById('navRoot'));
  const fit = () => document.documentElement.style.setProperty('--beside', ((innerWidth - 84) / innerWidth).toFixed(4));
  fit(); addEventListener('resize', fit);
})();
