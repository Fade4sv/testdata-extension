const button = document.getElementById('pwa-install');
const help = document.getElementById('pwa-help');
const guide = document.getElementById('pwa-install-guide');
let installEvent = null;

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installEvent = event;
  if (button) button.hidden = false;
});

window.addEventListener('appinstalled', () => {
  installEvent = null;
  if (button) button.textContent = 'Установлено';
  if (button) button.disabled = true;
});

if (button) {
  button.onclick = async () => {
    if (!installEvent) {
      if (guide) guide.hidden = false;
      return;
    }
    installEvent.prompt();
    await installEvent.userChoice;
    installEvent = null;
  };
}
if (help && guide) help.onclick = () => { guide.hidden = !guide.hidden; };
const close = document.getElementById('pwa-guide-close');
if (close && guide) close.onclick = () => { guide.hidden = true; };

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js', { scope: './' }).catch((error) => {
    console.error('Не удалось включить офлайн-кэш:', error);
  });
}
