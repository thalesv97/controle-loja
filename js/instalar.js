// Guarda o convite de instalação do Android e do computador para o botão "Baixar o aplicativo".
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); window.conviteInstalar = e; });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
