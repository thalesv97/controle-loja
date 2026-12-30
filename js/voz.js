// Ouvir e falar, em português do Brasil.
const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
export const temVoz = !!Rec;
let atual = null, fimFala = null;

export function calar() {
  if (window.speechSynthesis?.speaking || window.speechSynthesis?.pending) speechSynthesis.cancel();
  fimFala?.();
  if (atual) { const r = atual; atual = null; r.cancelado = true; try { r.abort(); } catch { /* já parou */ } }
}
export function terminarDeOuvir() { atual?.encerrar?.(); }

const pausa = ms => new Promise(ok => setTimeout(ok, ms));

export async function falar(texto) {
  if (!window.speechSynthesis) return;
  // No iPhone, falar logo após cancel() faz o navegador não avisar o fim da fala.
  if (speechSynthesis.speaking || speechSynthesis.pending) { speechSynthesis.cancel(); await pausa(150); }
  return new Promise(ok => {
    const u = new SpeechSynthesisUtterance(texto);
    u.lang = 'pt-BR'; u.rate = 0.98;
    const v = speechSynthesis.getVoices().find(x => /^pt[-_]BR/i.test(x.lang));
    if (v) u.voice = v;
    let feito = false;
    // Se o navegador não avisar que terminou, a fala é interrompida antes de ouvir,
    // para o microfone nunca captar a voz do próprio app.
    const prazo = setTimeout(() => { speechSynthesis.cancel(); fim(); }, 3500 + texto.length * 110);
    const fim = () => { if (feito) return; feito = true; clearTimeout(prazo); fimFala = null; setTimeout(ok, 350); };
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
    let texto = '', erro = null, detalhe = '', feito = false, quieto;
    const fim = () => {
      if (feito) return; feito = true; clearTimeout(prazo); clearTimeout(quieto);
      if (atual === r) atual = null;
      r.onresult = r.onerror = r.onend = null;
      try { r.abort(); } catch { /* já parou */ }
      const res = r.cancelado ? { erro: 'cancelado' } : texto.trim() ? { texto: texto.trim() } : { erro: erro || 'silencio', detalhe: detalhe || 'sem resposta' };
      setTimeout(() => ok(res), 250); // solta o microfone antes de o app falar
    };
    // O Safari às vezes não avisa que a pessoa terminou: o app encerra sozinho.
    const encerrar = () => { try { r.stop(); } catch { /* já parou */ } setTimeout(fim, 1200); };
    r.encerrar = encerrar;
    const prazo = setTimeout(encerrar, 25000);
    quieto = setTimeout(encerrar, 10000);
    r.onresult = e => { texto = Array.from(e.results, x => x[0].transcript).join(' '); aoOuvir(texto); clearTimeout(quieto); quieto = setTimeout(encerrar, 2500); };
    r.onerror = e => {
      detalhe = e.error;
      erro = { 'not-allowed': 'permissao', 'service-not-allowed': 'indisponivel', 'audio-capture': 'permissao', network: 'internet', 'no-speech': 'silencio', 'language-not-supported': 'indisponivel' }[e.error] || 'silencio';
      setTimeout(fim, 300);
    };
    r.onend = fim;
    try { r.start(); } catch (e) { erro = 'indisponivel'; detalhe = e.name; fim(); }
  });
}
