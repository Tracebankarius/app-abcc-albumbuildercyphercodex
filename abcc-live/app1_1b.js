/* ================= SETTINGS TOGGLES ================= */
function wireToggle(id, key, cb){
  const el = document.getElementById(id);
  if(settings[key]) el.classList.add('on');
  el.onclick = ()=>{
    settings[key] = !settings[key];
    el.classList.toggle('on', settings[key]);
    saveSettings();
    if(cb) cb();
  };
}
wireToggle('tgDark','dark', applyDark);
wireToggle('tgMotion','reduceMotion');
wireToggle('tgRoman','roman', ()=>buildShelf());
wireToggle('tgCoverReq','coverRequired');
wireToggle('tgResume','resume');

document.getElementById('mailtoBtn').onclick = ()=>{
  location.href = 'mailto:albumbuildercyphercodex@gmail.com';
};
document.getElementById('bmcBtn').onclick = ()=>{
  window.open('https://buymeacoffee.com/albumbuildz','_blank');
};
document.getElementById('fbPageBtn').onclick = ()=>{
  window.open('https://www.facebook.com/share/p/18HcFjEC3a/','_blank');
};
document.getElementById('rewatchPromoBtn').onclick = ()=>{ playPromo(); };
document.getElementById('submitPromoBtn').onclick = ()=>{
  location.href = 'mailto:albumbuildercyphercodex@gmail.com?subject=' +
    encodeURIComponent('ABCC Promo Video Submission') +
    '&body=' + encodeURIComponent('My name/handle: \n\nLink or note about the attached video: \n\n(Attach your video file to this email before sending.)');
};
document.getElementById('eraseBtn').onclick = async ()=>{
  if(await askFirst('Erase all ABCC data on this device? This cannot be undone.', 'Erase')){
    Object.keys(localStorage).filter(k=>k.startsWith('spindle_')).forEach(k=>localStorage.removeItem(k));
    indexedDB.deleteDatabase('spindle-audio');
    indexedDB.deleteDatabase(MEDIA_DB);
    location.reload();
  }
};
