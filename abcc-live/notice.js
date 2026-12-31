/* Messages and questions drawn on the page itself. Phones let people switch off a site's
   pop-ups, and after that alert() and confirm() do nothing at all, silently. These always show. */
window.SHARED_ID = document.querySelector('meta[name="shared-album"]')?.content; // set on a shared album's page
(function(){
  const line = []; let busy = false;
  function box(text, build, cancel){ line.push({ text, build, cancel }); next(); }
  function next(){
    if(busy || !line.length) return; busy = true;
    const { text, build, cancel } = line.shift(), back = document.activeElement;
    const o = document.createElement('div'); o.className = 'noticeOverlay';
    const b = document.createElement('div'); b.className = 'noticeBox'; b.setAttribute('role', 'alertdialog'); b.setAttribute('aria-modal', 'true'); b.setAttribute('aria-labelledby', 'noticeText');
    const t = document.createElement('div'); t.className = 'noticeText'; t.id = 'noticeText'; t.textContent = String(text); b.appendChild(t);
    const row = document.createElement('div'); row.className = 'noticeBtns';
    const shut = () => { if(!o.isConnected) return; document.removeEventListener('keydown', key, true); o.remove(); busy = false; if(back && back.isConnected && back.focus) back.focus({ preventScroll:true }); next(); };
    const key = e => {
      if(e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); shut(); cancel && cancel(); return; }
      if(e.key !== 'Tab') return;
      const f = [...b.querySelectorAll('input,button')], i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    };
    const button = (label, ghost, fn) => { const x = document.createElement('button'); x.type = 'button'; x.className = 'btn' + (ghost ? ' ghost' : ''); x.textContent = label; x.onclick = () => { shut(); fn && fn(); }; row.appendChild(x); return x; };
    const first = build(button, b); b.appendChild(row); o.appendChild(b); document.body.appendChild(o);
    document.addEventListener('keydown', key, true); first.focus({ preventScroll:true });
  }
  window.alert = text => box(text, button => button('OK'));
  window.askFirst = (text, yes, not = 'Cancel', pic) => new Promise(done => box(text, (button, b) => { if(pic){ const i = document.createElement('img'); i.src = pic; i.alt = ''; i.className = 'noticePic'; b.prepend(i); } const no = button(not, true, () => done(false)); button(yes, false, () => done(true)); return no; }, () => done(false)));
  window.askLogin = () => new Promise(done => box('Developer login', (button, b) => {
    const field = (label, type) => { const l = document.createElement('label'); l.textContent = label; const i = document.createElement('input'); i.type = type; i.autocomplete = 'off'; i.autocapitalize = 'none'; l.appendChild(i); b.appendChild(l); return i; };
    const u = field('User', 'text'), p = field('Password', 'password');
    button('Cancel', true, () => done(null)); const go = button('Open', false, () => done({ u:u.value, p:p.value }));
    p.onkeydown = e => { if(e.key === 'Enter'){ e.preventDefault(); go.click(); } };
    return u;
  }, () => done(null)));
})();
