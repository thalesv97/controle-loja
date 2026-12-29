// Ouvir e falar, em português do Brasil.
const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
export const temVoz = !!Rec;
let atual = null, fimFala = null;

export function calar() {
  window.speechSynthesis?.cancel();
  fimFala?.();
  if (atual) { const r = atual; atual = null; r.cancelado = true; try { r.abort(); } catch { /* já parou */ } }
}
export function terminarDeOuvir() { try { atual?.stop(); } catch { /* já parou */ } }

// O iPhone só permite falar depois de um toque: chame isto dentro do clique.
export function liberarSom() {
  if (!window.speechSynthesis) return;
  const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u);
}

export function falar(texto) {
  return new Promise(ok => {
    if (!window.speechSynthesis) return ok();
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(texto);
    u.lang = 'pt-BR'; u.rate = 0.98;
    const v = speechSynthesis.getVoices().find(x => /^pt[-_]BR/i.test(x.lang));
    if (v) u.voice = v;
    let feito = false;
    // Se o navegador não avisar que terminou, a fala é interrompida antes de ouvir,
    // para o microfone nunca captar a voz do próprio app.
    const prazo = setTimeout(() => { speechSynthesis.cancel(); fim(); }, 3500 + texto.length * 110);
    const fim = () => { if (feito) return; feito = true; clearTimeout(prazo); fimFala = null; setTimeout(ok, 250); };
    fimFala = fim; u.onend = fim; u.onerror = fim;
    window.__fala = u; // evita que o Chrome descarte a fala no meio
    speechSynthesis.speak(u);
  });
}

// Resolve com { texto } ou { erro: 'silencio' | 'permissao' | 'internet' | 'indisponivel' | 'cancelado' }.
export function ouvir(aoOuvir = () => {}) {
  return new Promise(ok => {
    if (!Rec) return ok({ erro: 'indisponivel' });
    const r = new Rec(); atual = r;
    r.lang = 'pt-BR'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
    let texto = '', erro = null, feito = false;
    const fim = () => {
      if (feito) return; feito = true; clearTimeout(prazo);
      if (atual === r) atual = null;
      ok(r.cancelado ? { erro: 'cancelado' } : texto.trim() ? { texto: texto.trim() } : { erro: erro || 'silencio' });
    };
    const prazo = setTimeout(() => { try { r.stop(); } catch { /* */ } setTimeout(fim, 1500); }, 25000);
    r.onresult = e => { texto = Array.from(e.results, x => x[0].transcript).join(' '); aoOuvir(texto); };
    r.onerror = e => {
      erro = { 'not-allowed': 'permissao', 'service-not-allowed': 'indisponivel', 'audio-capture': 'permissao', network: 'internet', 'no-speech': 'silencio', 'language-not-supported': 'indisponivel' }[e.error] || 'silencio';
      setTimeout(fim, 300);
    };
    r.onend = fim;
    try { r.start(); } catch { erro = 'indisponivel'; fim(); }
  });
}
