/* Album or Single, and how many tracks, chosen first in the Forge. */
(function(){
  const el = id => document.getElementById(id), RANGE = { album:[2, 13], single:[1, 3] }, count = el('trackCount'), files = el('trackFile'), video = el('videoFile');
  let kind = 'album'; const many = n => `${n} track${n === 1 ? '' : 's'}`;
  function set(k, n){
    kind = k; const [lo, hi] = RANGE[k];
    document.querySelectorAll('#formatPick .tierOpt').forEach(b => { const on = b.dataset.format === k; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on); });
    count.innerHTML = Array.from({ length:hi - lo + 1 }, (_, i) => `<option value="${lo + i}">${many(lo + i)}</option>`).join('');
    count.value = Math.max(lo, Math.min(hi, n || (k === 'single' ? 1 : 10))); hints();
  }
  function hints(){
    el('trackHint').textContent = `choose ${count.value}`; el('albumTitle').placeholder = kind === 'single' ? 'Single title' : 'Album title';
    const ok = kind === 'single' && +count.value === 1; el('videoSection').style.display = ok ? '' : 'none'; if(!ok) video.value = '';
  }
  document.querySelectorAll('#formatPick .tierOpt').forEach(b => b.onclick = () => set(b.dataset.format));
  count.onchange = hints;
  window.pressFormat = () => kind;
  window.formatProblem = () => { const n = files.files.length, want = +count.value; return n === want ? '' : `This ${kind} is set to ${many(want)}, and you've added ${n}. ${n > want ? 'Pick fewer songs' : 'Add the rest'}, or change the number of tracks.`; };
  /* hidden tracks: the next row appears once the one before it has a song */
  const hid = i => el('secretFile' + i), rows = () => { [2, 3].forEach(i => { const show = hid(i - 1).files.length > 0; hid(i).parentElement.hidden = !show; if(!show) hid(i).value = ''; }); };
  [1, 2, 3].forEach(i => hid(i).addEventListener('change', rows)); rows();
  window.hiddenPlays = i => { if(i === 1) return 1; const w = el('secretWhen' + i).value; return w === 'after' ? hiddenPlays(i - 1) : +w; };
  window.resetFormat = () => { set('album'); el('secretWhen2').value = el('secretWhen3').value = 'after'; rows(); };
  set('album');
})();
