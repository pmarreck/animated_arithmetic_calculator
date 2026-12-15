const help=document.getElementById('installHelp');
const install=document.getElementById('install');
const now=document.getElementById('installNow');
let offer;

if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) install.hidden=true;
install.onclick=()=>help.showModal();
document.getElementById('closeInstall').onclick=()=>help.close();
window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();
  offer=event;
  now.hidden=false;
});
now.onclick=async()=>{
  const prompt=offer;
  offer=null;
  now.hidden=true;
  try {
    await prompt.prompt();
  } catch {
    // The browser can withdraw its offer. Keep the manual steps visible.
    document.getElementById('manualInstall').focus();
  }
};
window.addEventListener('appinstalled',()=>{
  help.close();
  install.hidden=true;
  offer=null;
});

export function setupUpdates(save) {
  const notice=document.getElementById('onlineOnly');
  if (!('serviceWorker' in navigator)) {
    notice.hidden=false;
    return;
  }
  const workers=navigator.serviceWorker;
  const button=document.getElementById('update');
  const status=document.getElementById('updateStatus');
  const gear=document.getElementById('settings');
  let current=workers.controller, ready=false, registration;
  button.hidden=false;
  workers.addEventListener('controllerchange',()=>{
    const prior=current;
    current=workers.controller;
    if (!prior || !current) return; // First visit just finished caching.
    ready=true;
    button.disabled=false;
    button.textContent='Restart to update';
    status.textContent='A new version is ready. Restart clears this problem.';
    gear.classList.add('updated');
    gear.setAttribute('aria-label','Settings, update ready');
  });
  async function check(manual=false) {
    if (ready || button.disabled) return;
    button.disabled=true;
    status.textContent=manual?'Checking…':'';
    try {
      if (!navigator.onLine) throw new Error('Offline');
      if (!registration) {
        registration=await workers.register('./sw.js',{updateViaCache:'none'});
      } else await registration.update();
      const next=registration.installing || registration.waiting;
      if (next) {
        if (manual) status.textContent='Downloading…';
        await new Promise((resolve,reject)=>{
          function changed() {
            if (next.state==='activated') resolve();
            if (next.state==='redundant') reject();
          }
          next.addEventListener('statechange',changed);
          changed();
        });
      }
      notice.hidden=true;
      if (manual && !ready) status.textContent='You’re up to date!';
    } catch {
      notice.hidden=!!workers.controller;
      if (manual && !ready) status.textContent='Couldn’t check. Connect and try again.';
    } finally {
      button.disabled=false;
    }
  }
  button.onclick=()=>{
    if (!ready) return check(true);
    save();
    location.reload();
  };
  document.addEventListener('visibilitychange',()=>{if (!document.hidden) check();});
  window.addEventListener('online',()=>check());
  check();
}
