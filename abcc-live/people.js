/* Members in the developer dashboard: everyone who has joined, your own accounts first. Rename, delete, or take the
   whole list away as a spreadsheet. The server side is lib/people.mjs. */
(function(){
  const dash = openDevDashboard, day = ts => { if(!ts) return ''; const t = clockTimes(ts); return `${t.local} ${t.localDay}`; }, word = m => m.tier ? (m.number === 1 ? 'Red Diamond Founder' : TIER_WORD[m.tier] || m.tier) : 'No membership';
  let all = [];
  openDevDashboard = async function(u, p){
    const open = dash(u, p); await Promise.resolve(open);
    const codes = document.getElementById('devCodesBox'); if(!codes || document.getElementById('devMembers')) return open;
    const box = document.createElement('section'); box.id = 'devMembers'; codes.before(box);
    box.innerHTML = '<h3>Members</h3><p class="sum" role="status">Loading…</p><input type="search" placeholder="Find a name or email" aria-label="Find a name or email"><div class="list"></div><button type="button" class="btn ghost">Download as a spreadsheet</button>';
    const sum = box.querySelector('.sum'), find = box.querySelector('input'), list = box.querySelector('.list');
    async function load(){ const r = await devPost('dev-members', u, p); if(!r || !r.ok || !r.data){ sum.textContent = 'Could not load. Close this and try again.'; return; } all = r.data.members; draw(); }
    function draw(){
      const q = find.value.trim().toLowerCase(), some = all.filter(m => !q || (m.name + ' ' + m.email).toLowerCase().includes(q)).sort((a, b) => !!b.mine - !!a.mine);
      sum.textContent = all.length ? `${all.length} member${all.length === 1 ? '' : 's'}` : 'Nobody has joined yet.';
      list.replaceChildren(...some.map(m => { const d = document.createElement('article');
        d.innerHTML = `<b>${esc(m.name)}</b>${m.mine ? ' <em>Mine</em>' : ''}<p>${esc(m.email) || 'No email'}${m.email ? (m.verified ? '' : ' (not verified yet)') : ''}</p>${m.email2 ? `<p>Recovery email: ${esc(m.email2)}</p>` : ''}<p>${esc(word(m))}</p><p>Joined ${day(m.joined)}</p>${m.seen ? `<p>Last here ${day(m.seen)}</p>` : ''}<div><button class="mini" data-do="rename">Rename</button><button class="mini" data-do="mine">${m.mine ? 'Not mine' : 'This is mine'}</button><button class="mini" data-do="delete">Delete</button></div>`;
        d.querySelectorAll('button').forEach(b => b.onclick = () => b.dataset.do === 'rename' ? edit(m, d) : act(m, b.dataset.do)); return d; }));
    }
    function edit(m, d){ // the new name is typed right on their card
      const row = d.querySelector('div'); row.innerHTML = '<input maxlength="40" autocapitalize="none" aria-label="New username"><button class="mini">Save</button><button class="mini">Cancel</button>';
      const [i, save, no] = row.children; i.value = m.name; i.focus(); no.onclick = draw; save.onclick = () => i.value.trim() && i.value.trim() !== m.name ? act(m, 'rename', i.value) : draw(); i.onkeydown = e => { if(e.key === 'Enter') save.click(); };
    }
    async function act(m, action, name){
      if(action === 'delete' && !(await askFirst(`Delete ${m.name}? Their account is gone for good and can't be brought back.`, 'Delete', 'Keep'))) return;
      const r = await devPost('dev-member-change', u, p, { key:m.key, action, name }); if(!r || !r.ok) alert((r && r.data && r.data.error) || "That didn't save. Try again."); load();
    }
    find.oninput = draw;
    box.querySelector('.btn').onclick = () => {
      const cell = v => { v = String(v ?? ''); if(/^[=+\-@\t\r]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; };
      const rows = [['Username', 'Email', 'Email verified', 'Recovery email', 'Membership', 'Founder number', 'Joined', 'Last here', 'Mine'], ...all.map(m => [m.name, m.email, m.verified ? 'Yes' : 'No', m.email2, word(m), m.number || '', day(m.joined), day(m.seen), m.mine ? 'Yes' : ''])];
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type:'text/csv' })); a.download = 'ABCC members.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000);
    };
    load(); return open;
  };
})();
