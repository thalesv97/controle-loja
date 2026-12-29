// No iPhone, o ditado não funciona bem em app instalado. Sem o manifesto,
// o atalho na tela inicial tende a abrir no Safari, onde o áudio funciona.
if (!/iPhone|iPad|iPod/.test(navigator.userAgent)) {
  const l = document.createElement('link'); l.rel = 'manifest'; l.href = 'manifest.webmanifest'; document.head.append(l);
}
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
