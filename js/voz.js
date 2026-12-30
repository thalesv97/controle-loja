// Ouvir e falar, em português do Brasil.
const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
export const temVoz = !!Rec;
export const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
let atual = null, fimFala = null, geracao = 0;
const pausa = ms => new Promise(ok => setTimeout(ok, ms));

// Defeito do iOS 27 (WebKit 321436): se uma escuta é cortada com stop() ou abort(),
// as seguintes ficam surdas. Por isso, no iPhone, a escuta sempre termina sozinha
// e o app fala uma frase curta antes de cada nova escuta.
let aberta = null; // escuta que o iPhone ainda não encerrou
export const microfoneAberto = () => !!aberta;
async function esperarMicrofone() {
  if (!aberta) return;
  const a = aberta;
  await Promise.race([a.terminou, pausa(9000)]);
  if (aberta === a) { aberta = null; try { a.r.abort(); } catch { /* já parou */ } await pausa(500); }
}

export function calar() {
  geracao++;
  if (window.speechSynthesis?.speaking || window.speechSynthesis?.pending) speechSynthesis.cancel();
  fimFala?.();
  if (atual) { const r = atual; atual = null; r.cancelado = true; r.soltar(); }
}
export function terminarDeOuvir() { atual?.encerrar?.(); }

export async function falar(texto) {
  if (!window.speechSynthesis) return;
  const g = geracao;
  await esperarMicrofone();
  if (g !== geracao) return;
  // No iPhone, falar logo após cancel() faz o navegador não avisar o fim da fala.
  if (speechSynthesis.speaking || speechSynthesis.pending) { speechSynthesis.cancel(); await pausa(300); if (g !== geracao) return; }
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
    window.__fala = u; // evita que o navegador descarte a fala no meio
    speechSynthesis.speak(u);
  });
}

// Resolve com { texto } ou { erro: 'silencio' | 'permissao' | 'internet' | 'indisponivel' | 'cancelado' }.
export function ouvir(aoOuvir = () => {}) {
  return new Promise(ok => {
    if (!Rec) return ok({ erro: 'indisponivel' });
    const r = new Rec(); atual = r;
    r.lang = 'pt-BR'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
    let texto = '', erro = null, detalhe = '', feito = false, quieto, prazo, avisarFim;
    const esta = { r, terminou: new Promise(x => { avisarFim = x; }) };
    if (ios) aberta = esta;
    const acabou = () => { if (aberta === esta) aberta = null; avisarFim(); };
    const fim = () => {
      if (feito) return; feito = true; clearTimeout(prazo); clearTimeout(quieto);
      if (atual === r) atual = null;
      if (!ios) { r.onresult = r.onerror = r.onend = null; try { r.abort(); } catch { /* já parou */ } }
      const res = r.cancelado ? { erro: 'cancelado' } : texto.trim() ? { texto: texto.trim() } : { erro: erro || 'silencio', detalhe: detalhe || 'sem resposta' };
      setTimeout(() => ok(res), 250); // solta o microfone antes de o app falar
    };
    r.soltar = fim;
    // Último recurso, quando o navegador não encerra sozinho.
    const encerrar = () => { try { r.stop(); } catch { /* já parou */ } setTimeout(() => { fim(); acabou(); }, 1200); };
    r.encerrar = encerrar;
    prazo = setTimeout(encerrar, 30000);
    quieto = setTimeout(encerrar, ios ? 13000 : 10000);
    r.onresult = e => {
      if (feito) return;
      texto = Array.from(e.results, x => x[0].transcript).join(' '); aoOuvir(texto);
      clearTimeout(quieto); quieto = setTimeout(encerrar, ios ? 6000 : 2500);
    };
    r.onerror = e => {
      detalhe = e.error;
      erro = { 'not-allowed': 'permissao', 'service-not-allowed': 'indisponivel', 'audio-capture': 'permissao', network: 'internet', 'no-speech': 'silencio', 'language-not-supported': 'indisponivel' }[e.error] || 'silencio';
      setTimeout(fim, 300); setTimeout(acabou, 2500); // o normal é o onend avisar antes
    };
    r.onend = () => { fim(); acabou(); };
    try { r.start(); } catch (e) { erro = 'indisponivel'; detalhe = e.name; fim(); acabou(); }
  });
}
