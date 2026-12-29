/* Signing out asks on the page itself, so it still works on phones that have pop-ups switched off. */
signOut = async function(){
  if(!await askFirst('Sign out on this phone? Your membership comes back when you sign in again. Your albums stay here.', 'Sign out')) return;
  const s = await accountSync(), lic = ls('spindle_license');
  if(ls(A_TOKEN) && !s) return alert('Could not reach the service, so you are still signed in. Try again in a moment.');
  if(ls(A_TOKEN)) await apiCall('account-logout', { token: ls(A_TOKEN) }, 9000);
  ls(A_TOKEN, null); ls(A_NAME, null);
  // only take the membership off this phone if the account really has it
  if(s && lic && s.license === lic) ['spindle_license', 'spindle_tier', 'spindle_forge_unlocked', A_BADGE].forEach(k => ls(k, null));
  membershipChanged(); buildShelf();
};
renderAccountPanel();
