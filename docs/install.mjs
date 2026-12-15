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

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'})
    .catch(()=>{document.getElementById('onlineOnly').hidden=false;});
} else document.getElementById('onlineOnly').hidden=false;
