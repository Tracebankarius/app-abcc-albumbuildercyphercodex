/* Two clocks, always rolling: this phone's local time over Greenwich Mean Time, down to hundredths of a second.
   The same pair of times is stamped on every album. The time on a numbered album comes from the numbering
   service, not the phone, so the numbers always run in the order of their stamps. */
const two = n => String(n).padStart(2,'0');
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function clockTimes(ts){
  const d = new Date(ts), h = two(Math.floor(d.getUTCMilliseconds()/10));
  return { local:`${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}.${h}`, gmt:`${two(d.getUTCHours())}:${two(d.getUTCMinutes())}:${two(d.getUTCSeconds())}.${h}`,
    localDay:`${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`, gmtDay:`${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}` };
}
const pressedAt = a => a.mintTs || a.createdAt || null;
function stampHTML(ts, left){ const t = clockTimes(ts); return `<div class="stamps${left?' left':''}"><b>Local</b><span>${t.localDay} ${t.local}</span><b>GMT</b><span>${t.gmtDay} ${t.gmt}</span></div>`; }
function stampText(ts){ const t = clockTimes(ts); return `${t.localDay} ${t.local} local, ${t.gmtDay} ${t.gmt} GMT`; }
(function(){
  const box = document.createElement('div'); box.id = 'clocks'; box.setAttribute('aria-hidden','true');
  box.innerHTML = '<b>Local</b><i></i><b>GMT</b><i></i>'; document.body.appendChild(box);
  const [a, b] = box.querySelectorAll('i');
  (function roll(){ const t = clockTimes(Date.now()); a.textContent = t.local; b.textContent = t.gmt; requestAnimationFrame(roll); })();
  // the ledger shows both times too
  const list = document.getElementById('ledgerList');
  const both = () => list.querySelectorAll('.ledgerRow > div:nth-child(2)').forEach(d => { const ms = /exact ms (\d+)/.exec(d.textContent); if(ms) d.outerHTML = stampHTML(+ms[1], true); });
  new MutationObserver(both).observe(list, { childList:true }); both();
  // the bordered lettering is drawn in three layers of the same words
  document.querySelectorAll('#introOverlay .brandmark, #introOverlay .subbrand').forEach(e => { e.dataset.t = e.textContent; });
})();
