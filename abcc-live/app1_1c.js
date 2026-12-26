document.getElementById('giftApply').onclick = ()=>{
  const code = document.getElementById('giftInput').value.trim().toUpperCase();
  const redeemed = JSON.parse(localStorage.getItem('spindle_gifts')||'[]');
  if(GIFT_CODES.includes(code) && !redeemed.includes(code)){
    redeemed.push(code);
    localStorage.setItem('spindle_gifts', JSON.stringify(redeemed));
    alert('Gift redeemed — thank you.');
  } else {
    alert('Code not recognized or already used.');
  }
  document.getElementById('giftInput').value='';
};

function buildIconRail(){
  const rail = document.getElementById('iconRail');
  rail.innerHTML='';
  for(let i=0;i<ICON_GROUPS;i++){
    const img = document.createElement('img');
    img.src = nextArt();
    img.style.cursor='pointer';
    img.onclick = showGeometryLore;
    rail.appendChild(img);
  }
}

function estimateData(){
  let bytes=0;
  Object.keys(localStorage).forEach(k=>{ bytes += (localStorage.getItem(k)||'').length; });
  const localMB = (bytes/1024/1024).toFixed(2);
  const el = document.getElementById('dataUsage');
  if(navigator.storage && navigator.storage.estimate){
    navigator.storage.estimate().then(est=>{
      const totalMB = ((est.usage||0)/1024/1024).toFixed(1);
      el.textContent = `Using about ${totalMB} MB total on this device (audio/covers in IndexedDB, ~${localMB} MB of that is lightweight metadata).`;
    }).catch(()=>{ el.textContent = `Using about ${localMB} MB of metadata in this browser.`; });
  } else {
    el.textContent = `Using about ${localMB} MB of metadata in this browser.`;
  }
}

