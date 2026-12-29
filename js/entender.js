// Transforma a frase falada em uma venda, despesa ou recebimento de fiado.
import { semAcento, iso, maiuscula, chaveCliente } from './formato.js';

const conj = s => new Set(s.split(' '));
const UNID = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19 };
const DEZ = { vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90 };
const CEM = { cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300, quatrocentos: 400, quinhentos: 500, seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900 };
const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const CORES = conj('branco branca preto preta azul verde vermelho vermelha amarelo amarela rosa cinza bege marrom roxo roxa');
const PIX = conj('pix pics picks pixe piques pic');
const MOEDA = conj('reais real conto contos pila');

// Palavras que encerram o nome de uma peça.
const PARA = conj('e por no na nos nas em a ao para pra pro pras pros pix pics picks pixe piques dinheiro especie cartao credito debito fiado reais real cada total totalizando deu ficou foi foram valor custou custaram que ela ele vai pagar pagou paga pagando depois hoje ontem amanha dia recebi vendi tudo vence cliente saiu mais ok centavos vezes parcelas x r$');
const PULAR = conj('vendi vendeu vendemos venda vendas vender foi foram registrar registra registre anota anotar anote lancar lanca lance o a os as de da do das dos eu nos hoje mais uma um com la aqui ai entao agora por favor pra para no na');
const PARA_NOME = new Set([...PARA, ...conj('o os as um uma fiado divida dividas conta parcela quitou acertou abateu deve devendo deu entrada com vou loja mim roupa roupas pagamento recebimento receber recebemos paguei comprei venda esta ta , cento')]);
PARA_NOME.delete('dia'); PARA_NOME.add('dia');

function tokens(texto) {
  const bruto = String(texto).replace(/r\$/gi, ' r$ ').match(/r\$|\d{1,2}\/\d{1,2}|\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?|[\p{L}][\p{L}'-]*|,/giu) || [];
  const t = bruto.map(o => {
    const n = semAcento(o);
    if (/^\d+\/\d+$/.test(n)) return { o, n, tipo: 'data' };
    if (/^\d/.test(n)) {
      const s = /^\d{1,3}(\.\d{3})+/.test(n) ? n.replace(/\./g, '').replace(',', '.') : n.replace(',', '.');
      return { o, n, tipo: 'num', v: parseFloat(s), dec: /[.,]\d{1,2}$/.test(s) };
    }
    return { o, n, tipo: 'pal' };
  });
  return juntarNumeros(t);
}

function juntarNumeros(t) {
  const out = [];
  const val = n => UNID[n] ?? DEZ[n] ?? CEM[n];
  for (let i = 0; i < t.length;) {
    const x = t[i];
    if (x.n === 'meia' && t[i + 1]?.n === 'duzia') { out.push({ o: '6', n: '6', tipo: 'num', v: 6 }); i += t[i + 2]?.n === 'de' ? 3 : 2; continue; }
    if (x.tipo === 'num' && t[i + 1]?.n === 'mil') { x.v *= 1000; t.splice(i + 1, 1); }
    if (x.tipo !== 'pal' || (val(x.n) === undefined && x.n !== 'mil')) { out.push(x); i++; continue; }
    let total = 0, parte = 0, teto = 1000, j = i, usouMil = false;
    while (j < t.length) {
      let k = j;
      if (j > i && t[k].n === 'e') k++;
      const n = t[k]?.tipo === 'pal' ? t[k].n : null;
      if (n === 'mil' && !usouMil && (k === j)) { total = (parte || 1) * 1000; parte = 0; teto = 1000; usouMil = true; j = k + 1; continue; }
      const v = n ? val(n) : undefined;
      if (v === undefined || v >= teto) break;
      parte += v; teto = v >= 100 ? 100 : v >= 20 ? 10 : 1; j = k + 1;
    }
    let v = total + parte;
    if (t[j]?.n === 'duzia' || t[j]?.n === 'duzias') { v *= 12; j++; if (t[j]?.n === 'de') j++; }
    out.push({ o: t.slice(i, j).map(y => y.o).join(' '), n: String(v), tipo: 'num', v });
    i = j;
  }
  return out;
}

function proximoDia(dia, mes, ref, futuro) {
  let d = new Date(ref.getFullYear(), mes ?? ref.getMonth(), dia);
  const base = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate());
  const passo = s => { mes === undefined ? d = new Date(d.getFullYear(), d.getMonth() + s, dia) : d = new Date(d.getFullYear() + s, mes, dia); };
  if (futuro && d < base) passo(1);
  if (!futuro && d > base) passo(-1);
  return d.getDate() === dia ? iso(d) : null;
}

function acharData(t, ref, futuro) {
  const mais = n => iso(new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() + n));
  for (let i = 0; i < t.length; i++) {
    const x = t[i];
    if (x.n === 'anteontem') { x.uso = 1; return mais(-2); }
    if (x.n === 'ontem') { x.uso = 1; return mais(-1); }
    if (x.n === 'hoje') { x.uso = 1; return mais(0); }
    if (x.n === 'amanha') { x.uso = 1; return mais(1); }
    if (x.tipo === 'data') { const [d, m] = x.n.split('/').map(Number); x.uso = 1; if (m >= 1 && m <= 12) return proximoDia(d, m - 1, ref, futuro); }
    if (x.n === 'dia' && t[i + 1]?.tipo === 'data') continue;
    if (x.n === 'dia' && (t[i + 1]?.tipo === 'num' || t[i + 1]?.n === 'primeiro')) {
      const d = t[i + 1].v ?? 1; x.uso = t[i + 1].uso = 1;
      let m;
      if (t[i + 2]?.n === 'de' && MESES.includes(t[i + 3]?.n)) { m = MESES.indexOf(t[i + 3].n); t[i + 2].uso = t[i + 3].uso = 1; }
      return d >= 1 && d <= 31 ? proximoDia(d, m, ref, futuro) : null;
    }
  }
  return null;
}

function acharValores(t) {
  const m = [];
  for (let i = 0; i < t.length; i++) {
    const x = t[i];
    if (x.tipo !== 'num' || x.uso) continue;
    const p = t[i + 1], a = t[i - 1];
    if (p && (p.n === 'vezes' || p.n === 'x' || p.n === 'parcelas')) { x.uso = p.uso = 1; if (a?.n === 'em') a.uso = 1; continue; }
    if (p?.n === 'centavos') { x.uso = p.uso = 1; m.push({ i, fim: i + 1, c: Math.round(x.v) }); continue; }
    const cifra = a?.n === 'r$';
    const moeda = p && MOEDA.has(p.n);
    const solto = x.v >= 5 && (!p || p.uso || p.n === ',' || p.n === 'de' || p.n === 'da' || p.n === 'do' || (p.tipo === 'pal' && PARA.has(p.n)));
    if (!(cifra || moeda || x.dec || solto)) continue;
    x.uso = 1; if (cifra) a.uso = 1;
    let fim = i, c = Math.round(x.v * 100);
    if (moeda) { p.uso = 1; fim = i + 1; }
    const e = t[fim + 1], n = t[fim + 2], d = t[fim + 3];
    if (e?.n === 'e' && n?.tipo === 'num' && !n.uso && n.v < 100 && !n.dec) {
      if (d?.n === 'centavos') { c += Math.round(n.v); e.uso = n.uso = d.uso = 1; fim += 3; }
      else if (moeda && n.v >= 5 && (!d || (d.tipo === 'pal' && PARA.has(d.n) && !MOEDA.has(d.n)))) { c += Math.round(n.v); e.uso = n.uso = 1; fim += 2; }
    }
    // "90 reais cada", "cada uma por 90"
    let cada = false;
    if (t[fim + 1]?.n === 'cada') { cada = true; t[fim + 1].uso = 1; if (t[fim + 2]?.n === '1' || t[fim + 2]?.n === 'peca') { t[fim + 2].uso = 1; } }
    for (let k = i - 1; k >= Math.max(0, i - 5); k--) {
      if (t[k].uso && t[k].n !== 'r$') break;
      if (t[k].n === 'cada') { cada = true; for (let z = k; z < i; z++) t[z].uso = 1; break; }
      if (t[k].tipo === 'num' && t[k].v !== 1) break;
    }
    let totalDito = false;
    for (let k = i - 1; k >= Math.max(0, i - 5) && !(t[k].tipo === 'num'); k--) if (/^total/.test(t[k].n)) totalDito = true;
    const seg = t[fim + 2];
    if ((/^(total|tudo)$/.test(t[fim + 1]?.n || '') && !(seg && (seg.tipo === 'num' || /^(r\$|de|foi|deu|e|ficou)$/.test(seg.n)))) || (/^(no|ao|em)$/.test(t[fim + 1]?.n || '') && /^(total|todo)$/.test(t[fim + 2]?.n || ''))) totalDito = true;
    m.push({ i, fim, c, cada, totalDito });
  }
  return m;
}

function acharForma(t) {
  let f = null;
  for (let i = 0; i < t.length; i++) {
    const x = t[i], ant = t[i - 1];
    let g = null;
    if (PIX.has(x.n)) g = 'pix';
    else if (x.n === 'dinheiro' || x.n === 'especie') g = 'dinheiro';
    else if (/^(cartao|credito|debito|maquininha)$/.test(x.n)) g = 'cartao';
    else if (/^(fiado|fiada|fiados)$/.test(x.n)) g = 'depois';
    else if (/^(pagar|paga|pagamento|acerta|acertar)$/.test(x.n) && t.slice(i + 1, i + 3).some(y => /^(depois|dia|amanha)$/.test(y.n) || y.tipo === 'data')) g = 'depois';
    else if (x.n === 'depois' || x.n === 'pendurar' || x.n === 'devendo') g = 'depois';
    if (!g) continue;
    if (!(f === 'depois')) f = g;
    x.uso = 1;
    if (ant && /^(no|na|em|de|do)$/.test(ant.n)) ant.uso = 1;
  }
  return f;
}

function pegarNome(t, i) {
  while (t[i] && /^(a|o|minha|meu|cliente|para|pra)$/.test(t[i].n)) i++;
  const ini = i, ps = [];
  while (t[i] && t[i].tipo === 'pal' && !t[i].uso && !PARA_NOME.has(t[i].n) && ps.length < 5) {
    if (/^(da|de|do|dos|das)$/.test(t[i].n)) {
      if (!ps.length || !t[i + 1] || t[i + 1].tipo !== 'pal' || t[i + 1].uso || PARA_NOME.has(t[i + 1].n)) break;
      ps.push(t[i].n);
    } else ps.push(maiuscula(t[i].o.toLowerCase()));
    i++;
  }
  if (!ps.length) return null;
  for (let k = ini; k < i; k++) t[k].uso = 1;
  return ps.join(' ');
}

function nomePeca(t, i) {
  const ps = [];
  while (t[i] && t[i].tipo === 'pal' && !t[i].uso && t[i].n !== ',') {
    if (t[i].n === 'e' && CORES.has(t[i + 1]?.n) && ps.length) { ps.push('e'); t[i].uso = 1; i++; continue; }
    if (PARA.has(t[i].n)) break;
    ps.push(t[i].o.toLowerCase()); t[i].uso = 1; i++;
  }
  while (ps.length && /^(de|da|do|das|dos|com|o)$/.test(ps[ps.length - 1])) ps.pop();
  while (ps.length && /^(de|da|do|pecas?)$/.test(ps[0]) && ps.length > 1) ps.shift();
  return { nome: ps.join(' '), fim: i };
}

function acharItens(t, correcao) {
  const itens = [];
  let podeSolto = true;
  for (let i = 0; i < t.length; i++) {
    const x = t[i];
    if (x.uso) { podeSolto = false; continue; }
    if (x.tipo === 'num') {
      const { nome, fim } = nomePeca(t, i + 1);
      if (nome && Number.isInteger(x.v) && x.v > 0) { itens.push({ nome, qtd: x.v, pos: i }); i = fim - 1; podeSolto = true; }
      x.uso = 1; continue;
    }
    if (x.n === 'e' && itens.length) { podeSolto = true; continue; }
    if (/^(vendi|vendeu|vendemos|venda|vendas)$/.test(x.n)) { podeSolto = true; continue; }
    if (PULAR.has(x.n)) continue;
    if (PARA.has(x.n) || x.n === ',') { podeSolto = false; continue; }
    if (podeSolto && !correcao) {
      const { nome, fim } = nomePeca(t, i);
      if (nome) { itens.push({ nome, qtd: 1, pos: i }); i = fim - 1; podeSolto = true; }
    }
  }
  return itens;
}

export function categoria(desc) {
  const d = semAcento(desc);
  if (/aluguel/.test(d)) return 'Aluguel';
  if (/\b(luz|agua|internet|telefone|energia|imposto|wifi|celular)\b/.test(d)) return 'Contas da loja';
  if (/gasolina|uber|frete|onibus|passagem|combustivel|transporte|correio/.test(d)) return 'Transporte';
  if (/sacola|embalage|etiqueta|papel/.test(d)) return 'Embalagens';
  if (/salario|funcionari|diaria|vendedora|ajudante/.test(d)) return 'Funcionários';
  if (/mercadoria|roupa|camis|calca|vestido|blusa|saia|short|bermuda|fornecedor|peca|estoque|bone|meia|sapato|sandalia/.test(d)) return 'Mercadoria';
  return 'Outros';
}

export function acharTipo(texto) {
  const s = semAcento(texto);
  if (/\bvend(i|eu|emos|a|as|ido|idas?|er)\b/.test(s)) return 'venda';
  if (/\b(paguei|pagamos|gastei|gastamos|comprei|compramos|despesas?|gasto|gastos|compra)\b/.test(s)) return 'despesa';
  if (/\b(recebi|recebemos|recebimento|receber|pagou|pagaram|quitou|acertou|abateu|pagamento)\b/.test(s)) return 'recebimento';
  return 'venda';
}

// Devolve só o que foi dito; o que faltou fica null.
export function entender(texto, { tipo, correcao = false, ref = new Date() } = {}) {
  tipo ||= acharTipo(texto);
  const t = tokens(texto);
  const r = { tipo, itens: null, total: null, unitario: null, forma: null, cliente: null, vencimento: null, data: null, descricao: null, quitar: false };
  const temDepois = /fiad|depois|devendo|\b(pagar|paga|vence)\b/.test(semAcento(texto));
  const futuro = tipo === 'venda' && temDepois;
  const dt = acharData(t, ref, futuro);
  if (dt) { if (futuro && dt >= iso(ref) && !/\bhoje\b/.test(semAcento(texto))) r.vencimento = dt; else r.data = dt; }
  const valores = acharValores(t);
  r.forma = acharForma(t);
  if (tipo === 'venda' && !r.forma && r.vencimento) r.forma = 'depois';

  if (tipo === 'venda') {
    for (let i = 0; i < t.length && !r.cliente; i++) {
      if (/^(para|pra|pro|cliente)$/.test(t[i].n)) { r.cliente = pegarNome(t, i + 1); if (r.cliente) t[i].uso = 1; }
    }
    const itens = acharItens(t, correcao);
    if (itens.length) r.itens = itens.map(({ nome, qtd }) => ({ nome, qtd }));
    const dito = valores.find(v => v.totalDito);
    if (dito) r.total = dito.c;
    else if (valores.length) {
      let soma = 0, desde = -1;
      for (const v of valores) {
        const q = itens.filter(i => i.pos > desde && i.pos < v.i).reduce((s, i) => s + i.qtd, 0);
        const depois = itens.filter(i => i.pos > v.i).reduce((s, i) => s + i.qtd, 0);
        if (v.cada && !itens.length) r.unitario = v.c;
        soma += v.cada ? v.c * (q || depois || 1) : v.c;
        desde = v.i;
      }
      if (r.unitario === null) r.total = soma;
    }
  } else {
    if (valores.length) r.total = (valores.find(v => v.totalDito) || valores[0]).c;
    if (tipo === 'recebimento') {
      if (r.forma === 'depois') r.forma = null;
      r.quitar = r.total === null && /\b(tudo|quitou|quitar|resto|restante)\b/.test(semAcento(texto));
      for (let i = 0; i < t.length && !r.cliente; i++) if (/^(da|do|de|cliente)$/.test(t[i].n)) r.cliente = pegarNome(t, i + 1);
      for (let i = 0; i < t.length && !r.cliente; i++) if (!t[i].uso && t[i].tipo === 'pal' && !PARA_NOME.has(t[i].n) && !/^(eu|da|do|de|foi|quitar|resto|restante|hoje|recebeu)$/.test(t[i].n)) r.cliente = pegarNome(t, i);
    } else {
      if (r.forma === 'depois') r.forma = null;
      const fora = conj('paguei pagamos gastei gastamos comprei compramos despesa despesas gasto gastos registrar registra anota anotar lanca lancar valor eu foi , r$ e');
      const ps = t.filter(x => !x.uso && !fora.has(x.n)).map(x => x.o.toLowerCase());
      const ponta = /^(de|da|do|das|dos|a|o|as|os|com|no|na|em|por|para|pra|um|uma|1)$/;
      while (ps.length && ponta.test(semAcento(ps[0]))) ps.shift();
      while (ps.length && ponta.test(semAcento(ps[ps.length - 1]))) ps.pop();
      if (ps.length) r.descricao = maiuscula(ps.join(' '));
    }
  }
  return r;
}

// Resposta a uma pergunta única do app ("Qual foi o valor?").
export function entenderCampo(campo, texto, tipo, ref = new Date()) {
  const r = entender(texto, { tipo, ref });
  if (campo === 'total') {
    if (r.total !== null || r.unitario !== null) return r;
    const n = tokens(texto).find(x => x.tipo === 'num');
    return n && n.v > 0 ? { ...r, itens: null, cliente: null, descricao: null, total: Math.round(n.v * 100) } : { ...r, itens: null, cliente: null, descricao: null };
  }
  if (campo === 'cliente') {
    const t = tokens(texto); let nome = null;
    for (let i = 0; i < t.length && !nome; i++) if (!PARA_NOME.has(t[i].n) && !/^(foi|da|do|de|e|nome|dela|dele)$/.test(t[i].n)) nome = pegarNome(t, i);
    return { tipo, cliente: nome };
  }
  if (campo === 'forma') return { tipo, forma: r.forma, vencimento: r.vencimento };
  if (campo === 'itens') return { tipo, itens: r.itens, total: r.total, unitario: r.unitario, forma: r.forma };
  return { tipo, descricao: r.descricao, total: r.total };
}

const raiz = n => semAcento(n).split(' ').map(p => p.replace(/s$/, '')).join(' ');
export function juntar(rasc, novo, texto = '') {
  const d = { ...rasc, itens: (rasc.itens || []).map(i => ({ ...i })) };
  for (const it of novo.itens || []) {
    const igual = d.itens.filter(x => raiz(x.nome) === raiz(it.nome) || raiz(x.nome).split(' ')[0] === raiz(it.nome));
    if (igual.length === 1) igual[0].qtd = it.qtd;
    else if (/\bmais\b/.test(semAcento(texto)) || d.itens.length !== 1) d.itens.push({ ...it });
    else d.itens = [{ ...it }];
  }
  if (novo.unitario != null) d.total = novo.unitario * (d.itens.reduce((s, i) => s + i.qtd, 0) || 1);
  for (const k of ['total', 'forma', 'cliente', 'vencimento', 'data', 'descricao']) if (novo[k] != null) d[k] = novo[k];
  if (novo.quitar) d.quitar = true;
  if (novo.total != null) d.quitar = false;
  if (d.tipo === 'venda' && d.forma !== 'depois') d.vencimento = null;
  return d;
}

export function falta(d) {
  if (d.tipo === 'venda') {
    if (!d.itens?.length) return 'itens';
    if (!(d.total > 0)) return 'total';
    if (!d.forma) return 'forma';
    if (d.forma === 'depois' && !d.cliente) return 'cliente';
  } else if (d.tipo === 'recebimento') {
    if (!d.cliente) return 'cliente';
    if (!(d.total > 0)) return 'total';
  } else {
    if (!d.descricao) return 'descricao';
    if (!(d.total > 0)) return 'total';
  }
  return null;
}

// Resposta à pergunta "Está certo?": sim, corrigir, denovo, cancelar ou null.
export function entenderResposta(texto) {
  const s = semAcento(texto).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  if (/\b(cancela|cancelar|desiste|desistir|deixa pra la)\b/.test(s)) return 'cancelar';
  if (/\b(de novo|denovo|novamente|outra vez|repetir|recomecar)\b/.test(s)) return 'denovo';
  if (/\b(nao|corrig\w*|correcao|errad[oa]|errei|mudar|muda|trocar|troca)\b/.test(s)) return 'corrigir';
  // Só frases curtas confirmam: assim a própria voz do app nunca confirma uma venda.
  if (s.split(' ').length <= 5 && /\b(sim|certo|certa|certinho|correto|correta|isso|confirmo|confirma|confirmar|confirmado|pode|ok|okay|salva|salvar|perfeito|exato|positivo)\b/.test(s)) return 'sim';
  return null;
}

// Procura a cliente falada entre as que já têm fiado.
export function acharCliente(nome, clientes) {
  const k = chaveCliente(nome);
  const exato = clientes.find(c => chaveCliente(c) === k);
  if (exato) return { exato, parecidos: [] };
  const ps = k.split(' ');
  return { exato: null, parecidos: clientes.filter(c => { const cs = chaveCliente(c).split(' '); return ps.every(p => cs.includes(p)) || cs.every(p => ps.includes(p)); }) };
}
