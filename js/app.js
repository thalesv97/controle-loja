import * as D from './dados.js';
import * as F from './formato.js';
import { entender, entenderCampo, entenderResposta, juntar, falta, categoria, acharCliente } from './entender.js';
import { temVoz, falar, ouvir, calar, terminarDeOuvir, ios, microfoneAberto } from './voz.js';

const { esc, reais } = F;
const $ = (s, r = document) => r.querySelector(s);
const app = $('#app'), janela = $('#janela');
const TABELA = { venda: 'vendas', despesa: 'despesas', recebimento: 'recebimentos' };
const NOME = { venda: 'Venda', despesa: 'Despesa', recebimento: 'Pagamento de fiado' };
const iosInstalado = navigator.standalone === true;
const instalado = iosInstalado || matchMedia('(display-mode: standalone)').matches;
let tela = 'inicio', mes = F.hoje().slice(0, 7), filtro = 'todos', dados = null, contas = [], vez = 0;

const soma = l => l.reduce((s, x) => s + x.total, 0);
const novoId = () => crypto.randomUUID();
let relogio;
function avisar(t) { $('#aviso').textContent = t; clearTimeout(relogio); relogio = setTimeout(() => { $('#aviso').textContent = ''; }, 5000); }
const MIC = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><rect x="17" y="5" width="14" height="24" rx="7" fill="currentColor"/><path d="M10 23a14 14 0 0 0 28 0M24 37v6M17 43h14"/></svg>';

/* ---------- dados ---------- */
function limites(m) { const [a, x] = m.split('-').map(Number); return [`${m}-01`, F.iso(new Date(a, x, 1))]; }
function somarFiado({ vendas, recebimentos }) {
  const m = new Map();
  const pega = c => { const k = F.chaveCliente(c); if (!m.has(k)) m.set(k, { nome: c, deve: 0, vendas: [], pagos: [], vence: null }); return m.get(k); };
  for (const v of vendas) { const c = pega(v.cliente); c.deve += v.total; c.vendas.push(v); if (v.vencimento && (!c.vence || v.vencimento > c.vence)) c.vence = v.vencimento; }
  for (const r of recebimentos) { const c = pega(r.cliente); c.deve -= r.total; c.pagos.push(r); }
  return [...m.values()].sort((a, b) => b.deve - a.deve || a.nome.localeCompare(b.nome));
}
let pedido = 0;
async function carregar() {
  const p = ++pedido;
  try {
    const [m, f, h] = await Promise.all([D.doMes(...limites(mes)), D.fiado(), mes === F.hoje().slice(0, 7) ? null : D.doMes(F.hoje(), F.iso(new Date(Date.now() + 864e5)))]);
    if (p !== pedido) return;
    dados = { ...m, hoje: soma((h || m).vendas.filter(v => v.data === F.hoje())) };
    contas = somarFiado(f);
    desenhar();
  } catch (e) {
    console.error(e); if (p !== pedido) return;
    if (dados) avisar('Sem conexão com os dados. Os números podem estar desatualizados.');
    else { app.innerHTML = '<div class="entrar"><h1>Bazar Maria</h1><p>Não consegui buscar os dados. Verifique a internet.</p><button class="verde" data-a="recarregar">Tentar de novo</button></div>'; }
  }
}

/* ---------- telas ---------- */
const nomeMes = m => F.maiuscula(F.deIso(m + '-01').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }));
const seletorMes = () => `<div class="mes"><button class="claro" data-a="mes" data-n="-1" aria-label="Mês anterior">‹</button><h2>${nomeMes(mes)}</h2><button class="claro" data-a="mes" data-n="1" aria-label="Próximo mês"${mes >= F.hoje().slice(0, 7) ? ' disabled' : ''}>›</button></div>`;
const conta = (t, s, v, c = '') => `<div class="conta ${c}"><span>${t}${s ? `<small>${s}</small>` : ''}</span><b class="${v < 0 ? 'neg' : ''}">${reais(v)}</b></div>`;
const botaoFalar = (tipo, titulo, ex) => temVoz ? `<button class="falar" data-a="falar" data-tipo="${tipo}">${MIC}<b>${titulo}</b><span>${ex}</span></button>` : '';

function telaInicio() {
  const fat = soma(dados.vendas), rec = soma(dados.vendas.filter(v => v.forma !== 'depois')) + soma(dados.recebimentos);
  const desp = soma(dados.despesas), dev = contas.reduce((s, c) => s + Math.max(0, c.deve), 0);
  return `<div class="principal"><section>
    ${botaoFalar('', 'Toque e fale', '“Vendi duas camisas e uma calça por 180 reais no Pix”')}
    ${!temVoz ? '<p class="demo">Este navegador não entende voz. Use o Chrome (Android e computador) ou o Safari (iPhone), ou digite abaixo.</p>' : iosInstalado ? '<p class="demo">Se o áudio não funcionar aqui, abra o app pelo Safari.</p>' : ''}
    <div class="atalhos"><button class="claro" data-a="digitar" data-tipo="venda">Digitar venda</button><button class="claro" data-a="digitar" data-tipo="despesa">Digitar despesa</button><button class="claro" data-a="digitar" data-tipo="recebimento">Recebi fiado</button></div>
  </section><section>${seletorMes()}<div class="painel">
    <div class="grande"><span>Faturamento do mês</span><strong>${reais(fat)}</strong><span class="nota">Vendido hoje: ${reais(dados.hoje)}</span></div>
    ${conta('Já recebido', 'Entrou no mês', rec)}${conta('Fiado a receber', 'Total em aberto hoje', dev)}${conta('Despesas', '', desp)}
    ${conta('Lucro estimado', 'Faturamento menos despesas', fat - desp, 'fim')}
  </div>${instalado ? '' : '<button class="claro baixar" data-a="instalar">Baixar o aplicativo</button>'}<p class="nota">Versão 4</p></section></div>`;
}
function telaFiado() {
  const ab = contas.filter(c => c.deve !== 0);
  return `<div class="principal"><section>${botaoFalar('recebimento', 'Falar pagamento', '“A Joana pagou 50 reais no Pix”')}
    <button class="claro" data-a="digitar" data-tipo="recebimento">Digitar pagamento</button></section>
    <section><div class="painel"><div class="grande"><span>Fiado a receber</span><strong>${reais(ab.reduce((s, c) => s + Math.max(0, c.deve), 0))}</strong></div>
    ${ab.length ? ab.map(c => `<button class="linha" data-a="cliente" data-c="${esc(F.chaveCliente(c.nome))}"><span>${esc(c.nome)}<small>${c.deve < 0 ? 'Pagou a mais' : c.vence ? `${c.vence < F.hoje() ? 'Venceu' : 'Vence'} em ${F.dataBr(c.vence)}` : 'Sem data combinada'}</small></span><b class="${c.deve > 0 && c.vence && c.vence < F.hoje() ? 'neg' : ''}">${reais(Math.abs(c.deve))}</b></button>`).join('') : '<p class="vazio">Ninguém está devendo.</p>'}
    </div></section></div>`;
}
const linhaDe = (tipo, x) => {
  const t = tipo === 'venda' ? F.itensTexto(x.itens) : tipo === 'despesa' ? x.descricao : `${x.cliente} pagou fiado`;
  const s = tipo === 'venda' ? [F.FORMAS[x.forma], x.cliente] : tipo === 'despesa' ? ['Despesa', x.categoria] : [F.FORMAS[x.forma]];
  return `<button class="linha" data-a="abrir" data-tipo="${tipo}" data-id="${esc(x.id)}"><span>${esc(t)}<small>${esc(s.filter(Boolean).join(' · '))}</small></span><b class="${tipo === 'despesa' ? 'neg' : ''}">${tipo === 'despesa' ? '− ' : ''}${reais(x.total)}</b></button>`;
};
function telaHistorico() {
  const l = Object.keys(TABELA).filter(t => filtro === 'todos' || filtro === t).flatMap(t => dados[TABELA[t]].map(x => ({ t, x })));
  l.sort((a, b) => b.x.data.localeCompare(a.x.data) || (b.x.criado_em || '').localeCompare(a.x.criado_em || ''));
  let dia = '', h = '';
  for (const { t, x } of l) { if (x.data !== dia) { dia = x.data; h += `<h3 class="dia">${dia === F.hoje() ? 'Hoje' : F.maiuscula(F.deIso(dia).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }))}</h3>`; } h += linhaDe(t, x); }
  const f = { todos: 'Tudo', venda: 'Vendas', despesa: 'Despesas', recebimento: 'Fiado pago' };
  return `${seletorMes()}<div class="filtros">${Object.entries(f).map(([k, v]) => `<button class="claro" data-a="filtro" data-f="${k}" aria-pressed="${filtro === k}">${v}</button>`).join('')}</div>
    ${h || '<p class="vazio">Nada lançado neste mês.</p>'}<p class="nota"><br>Toque em um lançamento para corrigir ou excluir.</p><button class="texto" data-a="baixar">Baixar os lançamentos do mês em planilha</button>`;
}
function desenhar() {
  const abas = { inicio: 'Início', fiado: 'Fiado', historico: 'Histórico' };
  app.innerHTML = `<header class="topo"><h1>Bazar Maria</h1>${D.demo ? '' : '<button class="texto" data-a="sair">Sair</button>'}</header>
    ${D.demo ? '<div class="demo"><b>Demonstração.</b> Os lançamentos ficam só neste aparelho. <button class="texto" data-a="limpar">Apagar testes</button></div>' : ''}
    <main>${{ inicio: telaInicio, fiado: telaFiado, historico: telaHistorico }[tela]()}</main>
    <nav class="menu">${Object.entries(abas).map(([k, v]) => `<button data-a="tela" data-t="${k}"${tela === k ? ' aria-current="page"' : ''}>${v}</button>`).join('')}</nav>`;
}
function telaEntrar(msg = '') {
  app.innerHTML = `<form class="entrar" id="fEntrar"><h1>Bazar Maria</h1><label>E-mail<input name="email" type="email" autocomplete="username" required></label><label>Senha<input name="senha" type="password" autocomplete="current-password" required></label><p class="erro" role="alert">${esc(msg)}</p><button class="verde">Entrar</button></form>`;
}

/* ---------- janela de lançamento ---------- */
let rasc = null, tipoFixo = null;
function abrirJanela(h) { janela.innerHTML = `<div class="cx">${h}</div>`; if (!janela.open) janela.showModal(); janela.scrollTop = 0; }
function fechar() { vez++; calar(); rasc = null; if (janela.open) janela.close(); }
janela.addEventListener('close', () => { vez++; calar(); rasc = null; });
const cab = t => `<header><h2>${t}</h2><button class="texto" data-a="fechar">Cancelar</button></header>`;
const som = (t, on) => { const s = $('.som', janela); if (s) { s.textContent = t; s.classList.toggle('on', !!on); } };
const ERROS = {
  silencio: ios ? 'Não ouvi nada. Se acontecer de novo, use o microfone do teclado no campo abaixo.' : 'Não ouvi nada. Toque em “Falar de novo”.',
  permissao: 'O microfone está bloqueado. Libere o microfone para este site nas configurações do navegador.',
  internet: 'O áudio precisa de internet. Verifique a conexão ou digite.',
  indisponivel: /iPhone|iPad/.test(navigator.userAgent) ? 'O iPhone não liberou o ditado. Abra o app direto no Safari e confira se o Ditado está ativado em Ajustes > Geral > Teclado.' : 'O áudio não funciona neste navegador. Use o Chrome ou digite.',
};
const EX = {
  '': '“Vendi uma saia por 60 reais fiado para a Joana, pagar dia 10”<br>“Paguei 200 reais de luz”<br>“A Joana pagou 50 reais”',
  recebimento: '“A Joana pagou 50 reais no Pix”<br>“A Joana quitou tudo”',
};

async function comecarFala(tipo) {
  calar(); const v = ++vez; tipoFixo = tipo || null; rasc = null;
  abrirJanela(`${cab('Pode falar')}<p class="ouvi" aria-live="polite"></p><p class="som">Preparando o microfone…</p>${ios ? '<p class="nota">Quando terminar, é só ficar em silêncio.</p>' : '<button class="verde" data-a="terminei">Terminei de falar</button>'}<div class="exemplos">${EX[tipo] || EX['']}</div>`);
  // Na primeira vez, o microfone abre direto no toque, para o navegador pedir a permissão.
  if (vozOk()) { await falar('Pode falar, estou ouvindo.'); if (v !== vez) return; }
  som('Estou ouvindo', true);
  const r = await ouvir(t => { const o = $('.ouvi', janela); if (o && v === vez) o.textContent = t; });
  if (v !== vez) return;
  if (r.erro) return falhou(r.erro, r.detalhe);
  try { localStorage.setItem('voz-ok', '1'); } catch { /* sem armazenamento */ }
  interpretar(r);
}
const vozOk = () => { try { return localStorage.getItem('voz-ok') === '1'; } catch { return false; } };
function interpretar(r) {
  const lido = entender(r.texto, { tipo: tipoFixo });
  rasc = juntar({ tipo: lido.tipo, itens: [], id: novoId(), data: F.hoje() }, { ...lido, unitario: null }, r.texto);
  if (lido.itens) rasc.itens = lido.itens;
  if (lido.unitario) rasc.unitario = lido.unitario;
  rasc.ouvido = r.texto;
  seguir();
}
function falhou(e, detalhe = '') {
  abrirJanela(`${cab('Vamos tentar de novo')}<p>${ERROS[e] || ERROS.silencio}</p><button class="azul" data-a="denovo">Falar de novo</button>
    <form id="fFala"><label>Ou toque aqui e use o microfone do teclado<input name="fala" autocomplete="off" placeholder="Vendi uma camisa por 50 reais no Pix"></label><p class="erro" role="alert"></p><button class="verde">Continuar</button></form>
    <div class="tres"><button class="claro" data-a="digitar" data-tipo="${tipoFixo || 'venda'}">Preencher à mão</button></div>${detalhe ? `<p class="nota">Detalhe técnico: ${esc(detalhe)}</p>` : ''}`);
}

const saldoDe = c => contas.find(x => F.chaveCliente(x.nome) === F.chaveCliente(c));
// Liga o nome falado a uma cliente que já existe e resolve "quitou tudo".
function arrumarCliente(d) {
  if (!d.cliente) return;
  d.parecidos = [];
  const nomes = contas.map(c => c.nome), a = acharCliente(d.cliente, nomes);
  if (a.exato) d.cliente = a.exato;
  else if (d.tipo === 'recebimento') {
    const devem = a.parecidos.filter(n => saldoDe(n).deve > 0);
    if (devem.length === 1) d.cliente = devem[0]; else d.parecidos = devem;
  } else if (d.forma === 'depois') d.parecidos = a.parecidos;
  if (d.tipo === 'recebimento' && d.quitar) { const s = saldoDe(d.cliente); d.total = s?.deve > 0 ? s.deve : null; if (d.total) d.quitar = false; }
}

const PERG = {
  venda: { itens: 'O que foi vendido?', total: 'Qual foi o valor total?', forma: 'Como foi o pagamento? Pix, dinheiro, cartão ou pagar depois?', cliente: 'Qual é o nome da cliente?' },
  recebimento: { cliente: 'Quem pagou?', total: 'Quanto foi pago?' },
  despesa: { descricao: 'Qual foi a despesa?', total: 'Qual foi o valor?' },
};
async function seguir(tentativa = 0) {
  if (rasc.unitario && rasc.itens.length) { rasc.total = rasc.unitario * rasc.itens.reduce((s, i) => s + i.qtd, 0); rasc.unitario = null; }
  arrumarCliente(rasc);
  const campo = falta(rasc);
  if (!campo) return confirmar();
  if (tentativa >= 2) return formulario(rasc, 'Não entendi. Complete aqui, por favor.');
  const v = ++vez, p = PERG[rasc.tipo][campo];
  const opcoes = campo === 'forma' ? `<div class="formas">${Object.entries(F.FORMAS).map(([k, n]) => `<button class="claro" data-a="forma" data-f="${k}">${n}</button>`).join('')}</div>` : '';
  abrirJanela(`${cab(p)}${rasc.ouvido ? `<p class="nota">Ouvi: “${esc(rasc.ouvido)}”</p>` : ''}<p class="ouvi" aria-live="polite"></p>${opcoes}<p class="som"></p><div class="tres"><button class="azul" data-a="denovo">Falar tudo de novo</button><button class="claro" data-a="editar">Digitar</button></div>`);
  som('Escute a pergunta');
  await falar((tentativa ? 'Não entendi. ' : '') + p); if (v !== vez) return;
  som('Estou ouvindo', true);
  const r = await ouvir(t => { const o = $('.ouvi', janela); if (o && v === vez) o.textContent = t; });
  if (v !== vez) return;
  if (r.erro) { som(r.erro === 'silencio' ? 'Não ouvi a resposta. Use os botões.' : ERROS[r.erro]); return; }
  const c = entenderResposta(r.texto);
  if (c === 'cancelar') { fechar(); return avisar('Cancelado. Nada foi salvo.'); }
  if (c === 'denovo') return comecarFala(tipoFixo);
  rasc = { ...juntar(rasc, entenderCampo(campo, r.texto, rasc.tipo), r.texto), id: rasc.id };
  const andou = falta(rasc) !== campo || rasc.unitario;
  seguir(andou ? 0 : tentativa + 1);
}

function frase(d) {
  const q = d.data === F.hoje() ? '' : `, com data de ${F.dataFalada(d.data)}`;
  if (d.tipo === 'venda') return `Venda de ${F.lista(d.itens.map(F.itemFalado))}. ${F.valorFalado(d.total)}, ${d.forma === 'depois' ? `para ${d.cliente} pagar depois${d.vencimento ? `, dia ${F.dataFalada(d.vencimento)}` : ''}` : d.forma === 'pix' ? 'no Pix' : d.forma === 'cartao' ? 'no cartão' : 'em dinheiro'}${q}.`;
  if (d.tipo === 'recebimento') return `${d.cliente} pagou ${F.valorFalado(d.total)}${d.forma ? `, ${F.FORMAS[d.forma]}` : ''}${q}.`;
  return `Despesa: ${d.descricao}. ${F.valorFalado(d.total)}${q}.`;
}
function resumo(d) {
  let h = '';
  if (d.tipo === 'venda') h = `<ul>${d.itens.map(i => `<li>${i.qtd} ${esc(i.nome)}</li>`).join('')}</ul><p class="v">${reais(d.total)}</p><p>${F.FORMAS[d.forma]}${d.cliente ? ` · ${esc(d.cliente)}` : ''}${d.vencimento ? ` · até ${F.dataBr(d.vencimento)}` : ''}</p>`;
  else if (d.tipo === 'despesa') h = `<ul><li>${esc(d.descricao)}</li></ul><p class="v">${reais(d.total)}</p><p>${esc(d.categoria || categoria(d.descricao))}${d.forma ? ` · ${F.FORMAS[d.forma]}` : ''}</p>`;
  else h = `<ul><li>${esc(d.cliente)} pagou</li></ul><p class="v">${reais(d.total)}</p>${d.forma ? `<p>${F.FORMAS[d.forma]}</p>` : ''}${situacao(d)}`;
  if (d.data !== F.hoje()) h += `<p>Data: ${F.dataBr(d.data)}</p>`;
  if (d.parecidos?.length) h += `<p class="alerta">É a mesma pessoa?</p><div class="filtros">${d.parecidos.map(n => `<button class="claro" data-a="mesma" data-c="${esc(n)}">${esc(n)}</button>`).join('')}</div>`;
  return h;
}
function aviso(d) {
  if (d.tipo !== 'recebimento') return null;
  const s = saldoDe(d.cliente)?.deve || 0;
  if (s <= 0) return `Atenção: não encontrei fiado em aberto para ${d.cliente}.`;
  if (d.total > s) return `Atenção: ${d.cliente} deve só ${F.valorFalado(s)}.`;
  return null;
}
function situacao(d) {
  const a = aviso(d); if (a) return `<p class="alerta">${esc(a)}</p>`;
  const s = saldoDe(d.cliente).deve; return `<p>Devia ${reais(s)}. ${s === d.total ? 'Fica quitado.' : `Fica devendo ${reais(s - d.total)}.`}</p>`;
}

async function confirmar(tentativa = 0) {
  const v = ++vez;
  abrirJanela(`${cab('Está certo?')}<div class="resumo">${resumo(rasc)}</div><p class="som" aria-live="polite"></p>
    <div class="tres"><button class="verde" data-a="certo">Está certo</button><button class="amarelo" data-a="corrigir">Corrigir</button><button class="azul" data-a="denovo">Falar de novo</button></div>
    ${rasc.ouvido ? `<p class="nota">Ouvi: “${esc(rasc.ouvido)}”</p>` : ''}`);
  som('Escute e confirme');
  const pergunta = rasc.parecidos?.length ? ` É a mesma pessoa que ${F.lista(rasc.parecidos)}? Escolha na tela.` : '';
  await falar(tentativa ? 'Diga: está certo, corrigir, ou falar de novo.' : `${frase(rasc)} ${aviso(rasc) || ''}${pergunta} Está certo?`);
  if (v !== vez) return;
  som('Diga “está certo”, “corrigir” ou “falar de novo”', true);
  const r = await ouvir(); if (v !== vez) return;
  if (r.erro) return som(r.erro === 'silencio' ? 'Não ouvi. Toque em um botão.' : 'Toque em um botão para continuar.');
  const c = entenderResposta(r.texto);
  if (c === 'sim') return gravar();
  if (c === 'cancelar') { fechar(); return avisar('Cancelado. Nada foi salvo.'); }
  if (c === 'denovo') return comecarFala(tipoFixo);
  if (aplicarCorrecao(r.texto)) return seguir();
  if (c === 'corrigir') return corrigir();
  if (tentativa < 1) return confirmar(tentativa + 1);
  som('Não entendi. Toque em um botão.');
}
function aplicarCorrecao(texto) {
  const n = entender(texto, { tipo: rasc.tipo, correcao: true });
  if (rasc.tipo === 'despesa' && /^\s*(n[ãa]o|corrigir|errado|t[áa] errado|est[áa] errado)?\W*$/i.test(texto) || rasc.tipo === 'despesa' && n.descricao && /corrig|errad|n[ãa]o|certo/i.test(n.descricao)) n.descricao = null;
  if (rasc.tipo === 'recebimento' && n.cliente && /^(n[ãa]o|corrig|errad|certo)/i.test(n.cliente)) n.cliente = null;
  const mudou = n.itens || n.total != null || n.unitario != null || n.forma || n.cliente || n.vencimento || n.data || n.descricao || n.quitar;
  if (!mudou) return false;
  rasc = juntar(rasc, n, texto); return true;
}
async function corrigir() {
  formulario(rasc, 'Mude na tela ou fale o que está errado.', true);
  const v = vez; if (!temVoz) return;
  if (microfoneAberto()) return som('Mude na tela e toque em Salvar.');
  await falar('O que você quer corrigir?'); if (v !== vez) return;
  som('Estou ouvindo. Exemplo: “o valor é 150 reais”', true);
  const r = await ouvir(); if (v !== vez) return;
  if (r.erro) return som('Mude na tela e toque em Salvar.');
  if (aplicarCorrecao(r.texto)) return seguir();
  som(`Ouvi “${r.texto}”, mas não entendi. Mude na tela.`);
}

/* ---------- formulário ---------- */
const formas = (sel, t) => `<fieldset><legend>Pagamento</legend><div class="formas">${Object.entries(F.FORMAS).filter(([k]) => t === 'venda' || k !== 'depois').map(([k, n]) => `<label><input type="radio" name="forma" value="${k}"${sel === k ? ' checked' : ''}><span>${n}</span></label>`).join('')}</div></fieldset>`;
const peca = (i = { qtd: 1, nome: '' }) => `<div class="peca"><input name="qtd" type="number" inputmode="numeric" min="1" step="1" value="${i.qtd}" aria-label="Quantidade"><input name="nome" value="${esc(i.nome)}" placeholder="Peça" aria-label="Peça" autocapitalize="none"><button type="button" class="claro" data-a="tirar" aria-label="Tirar peça">×</button></div>`;
const campoCliente = d => `<label>Nome da cliente<input name="cliente" value="${esc(d.cliente || '')}" list="clientes" autocomplete="off" autocapitalize="words"></label><datalist id="clientes">${contas.map(c => `<option value="${esc(c.nome)}">`).join('')}</datalist>`;
function formulario(d, msg = '', comSom = false) {
  calar(); vez++;
  rasc = { itens: [], ...d, data: d.data || F.hoje(), id: d.id || novoId() };
  const val = rasc.total ? (rasc.total / 100).toFixed(2).replace('.', ',') : '', t = rasc.tipo;
  abrirJanela(`${cab(rasc.existe ? `Corrigir ${NOME[t].toLowerCase()}` : NOME[t])}${msg ? `<p>${esc(msg)}</p>` : ''}${comSom ? '<p class="som"></p>' : ''}<form id="fLanc" novalidate>
    ${t === 'venda' ? `<fieldset><legend>Quantidade e peça</legend><div id="pecas">${(rasc.itens.length ? rasc.itens : [undefined]).map(peca).join('')}</div><button type="button" class="claro" data-a="maispeca">Mais uma peça</button></fieldset>` : ''}
    ${t === 'despesa' ? `<label>Qual foi a despesa?<input name="descricao" value="${esc(rasc.descricao || '')}"></label>` : ''}
    ${t === 'recebimento' ? campoCliente(rasc) : ''}
    <label>${t === 'venda' ? 'Valor total' : 'Valor'} (R$)<input name="total" inputmode="decimal" value="${val}" placeholder="0,00" autocomplete="off"></label>
    ${formas(rasc.forma, t)}
    ${t === 'venda' ? `<div id="soFiado"${rasc.forma === 'depois' ? '' : ' hidden'}>${campoCliente(rasc)}<label>Combinou pagar até (opcional)<input name="vencimento" type="date" value="${rasc.vencimento || ''}"></label></div>` : ''}
    ${t === 'despesa' ? `<label>Tipo<select name="categoria"><option value="">Escolher sozinho</option>${F.CATEGORIAS.map(c => `<option${rasc.categoria === c ? ' selected' : ''}>${c}</option>`).join('')}</select></label>` : ''}
    <label>Data<input name="data" type="date" value="${rasc.data}" max="${F.hoje()}" required></label>
    <p class="erro" role="alert"></p><button class="verde">Salvar</button>
    ${rasc.existe ? '<button type="button" class="excluir" data-a="excluir">Excluir</button>' : ''}</form>`);
}
function lerFormulario(f) {
  const g = n => f.elements[n]?.value?.trim() || null;
  const d = { ...rasc, total: F.lerValor(g('total')), forma: new FormData(f).get('forma'), data: g('data') };
  if (d.tipo === 'venda') {
    d.itens = [...f.querySelectorAll('.peca')].map(p => ({ qtd: Number($('[name=qtd]', p).value), nome: $('[name=nome]', p).value.trim() })).filter(i => i.nome);
    if (d.itens.some(i => !Number.isInteger(i.qtd) || i.qtd < 1)) return { erro: 'Confira a quantidade das peças.' };
    if (d.forma === 'depois') { d.cliente = g('cliente'); d.vencimento = g('vencimento'); } else d.vencimento = null;
  }
  if (d.tipo === 'recebimento') d.cliente = g('cliente');
  if (d.tipo === 'despesa') { d.descricao = g('descricao'); d.categoria = g('categoria') || (d.descricao && categoria(d.descricao)); }
  if (!d.data || d.data > F.hoje()) return { erro: 'Confira a data.' };
  const m = { itens: 'Escreva o que foi vendido.', total: 'Escreva o valor. Exemplo: 180 ou 49,90', forma: 'Escolha a forma de pagamento.', cliente: 'Escreva o nome da cliente.', descricao: 'Escreva qual foi a despesa.' }[falta(d)];
  return m ? { erro: m } : { d };
}

/* ---------- salvar ---------- */
let salvando = false;
async function gravar() {
  if (salvando || !rasc) return;
  vez++; calar(); salvando = true;
  const d = rasc, porVoz = !!d.ouvido;
  janela.querySelectorAll('button').forEach(b => { b.disabled = true; }); som('Salvando…');
  const ex = d.cliente && acharCliente(d.cliente, contas.map(c => c.nome)).exato;
  const l = { id: d.id, data: d.data, total: d.total, forma: d.forma || null };
  if (d.tipo === 'venda') Object.assign(l, { itens: d.itens.map(({ qtd, nome }) => ({ qtd, nome })), cliente: ex || d.cliente || null, vencimento: d.vencimento || null });
  if (d.tipo === 'recebimento') l.cliente = ex || d.cliente;
  if (d.tipo === 'despesa') Object.assign(l, { descricao: d.descricao, categoria: d.categoria || categoria(d.descricao) });
  try {
    await D.salvar(TABELA[d.tipo], l);
    fechar(); avisar(`${NOME[d.tipo]}: ${reais(d.total)}. Salvo.`);
    if (porVoz && !microfoneAberto()) falar('Salvo.');
    if (!d.existe) mes = d.data.slice(0, 7);
    await carregar();
  } catch (e) {
    console.error(e);
    janela.querySelectorAll('button').forEach(b => { b.disabled = false; });
    const m = 'Não consegui salvar. Verifique a internet e tente de novo. Nada foi perdido.';
    som(m); const er = $('.erro', janela); if (er) er.textContent = m;
  } finally { salvando = false; }
}
function baixar() {
  const q = s => { s = String(s ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const l = [['Data', 'Tipo', 'Descrição', 'Cliente', 'Pagamento', 'Valor']];
  const v = c => (c / 100).toFixed(2).replace('.', ',');
  for (const x of dados.vendas) l.push([F.dataBr(x.data), 'Venda', F.itensTexto(x.itens), x.cliente, F.FORMAS[x.forma], v(x.total)]);
  for (const x of dados.recebimentos) l.push([F.dataBr(x.data), 'Fiado pago', '', x.cliente, F.FORMAS[x.forma], v(x.total)]);
  for (const x of dados.despesas) l.push([F.dataBr(x.data), 'Despesa', x.descricao, '', F.FORMAS[x.forma], v(x.total)]);
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + l.map(r => r.map(q).join(';')).join('\r\n')], { type: 'text/csv' }));
  a.download = `bazar-maria-${mes}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000);
}
async function instalar() {
  const c = window.conviteInstalar;
  if (c) { window.conviteInstalar = null; c.prompt(); return; }
  const passos = ios
    ? ['Abra esta página no Safari.', 'Toque em Compartilhar (o quadrado com a seta para cima). Se não aparecer, toque antes nos três pontinhos.', 'Escolha “Adicionar à Tela de Início”.', 'Deixe ligada a opção “Abrir como App”, se ela aparecer, e toque em Adicionar.', 'Abra o Bazar Maria pelo ícone novo e entre com seu e-mail e senha.']
    : ['Abra esta página no Chrome.', 'Toque no menu de três pontinhos.', 'Escolha “Instalar app” ou “Adicionar à tela inicial”.', 'Abra o Bazar Maria pelo ícone novo.'];
  abrirJanela(`<header><h2>Baixar o aplicativo</h2><button class="texto" data-a="fechar">Fechar</button></header><ol class="passos">${passos.map(p => `<li>${p}</li>`).join('')}</ol>`);
}
function verCliente(k) {
  const c = contas.find(x => F.chaveCliente(x.nome) === k); if (!c) return;
  abrirJanela(`<header><h2>${esc(c.nome)}</h2><button class="texto" data-a="fechar">Fechar</button></header><div class="resumo"><span>${c.deve < 0 ? 'Pagou a mais' : 'Deve'}</span><p class="v">${reais(Math.abs(c.deve))}</p></div>
    ${c.deve > 0 ? `<button class="verde" data-a="recebi" data-c="${esc(c.nome)}">Recebi um pagamento</button>` : ''}
    <div>${[...c.vendas.map(x => ({ s: 'Comprou ' + F.itensTexto(x.itens), x })), ...c.pagos.map(x => ({ s: 'Pagou', x, p: 1 }))].sort((a, b) => b.x.data.localeCompare(a.x.data)).map(({ s, x, p }) => `<div class="linha"><span>${esc(s)}<small>${F.dataBr(x.data)}</small></span><b>${p ? '− ' : ''}${reais(x.total)}</b></div>`).join('')}</div>`);
}

/* ---------- toques ---------- */
const ACOES = {
  falar: b => comecarFala(b.dataset.tipo), denovo: () => comecarFala(tipoFixo), terminei: () => { som('Entendendo…'); terminarDeOuvir(); },
  digitar: b => formulario({ tipo: b.dataset.tipo }), editar: () => formulario(rasc), fechar,
  certo: gravar, corrigir, forma: b => { rasc = juntar(rasc, { forma: b.dataset.f }); calar(); seguir(); },
  mesma: b => { rasc.cliente = b.dataset.c; calar(); seguir(); },
  tela: b => { tela = b.dataset.t; desenhar(); scrollTo(0, 0); carregar(); },
  mes: b => { const [a, m] = mes.split('-').map(Number); mes = F.iso(new Date(a, m - 1 + Number(b.dataset.n), 1)).slice(0, 7); carregar(); },
  instalar, filtro: b => { filtro = b.dataset.f; desenhar(); }, baixar, cliente: b => verCliente(b.dataset.c),
  recebi: b => formulario({ tipo: 'recebimento', cliente: b.dataset.c }),
  abrir: b => { const x = dados[TABELA[b.dataset.tipo]].find(y => y.id === b.dataset.id); if (x) formulario({ ...x, tipo: b.dataset.tipo, existe: true }); },
  maispeca: () => { $('#pecas').insertAdjacentHTML('beforeend', peca()); $('#pecas .peca:last-child [name=nome]').focus(); },
  tirar: b => { if ($('#pecas').children.length > 1) b.closest('.peca').remove(); else $('[name=nome]', b.closest('.peca')).value = ''; },
  excluir: async () => {
    if (!confirm('Excluir este lançamento? Ele sai das contas da loja.')) return;
    try { await D.excluir(TABELA[rasc.tipo], rasc.id); fechar(); avisar('Lançamento excluído.'); carregar(); } catch (e) { console.error(e); $('.erro', janela).textContent = 'Não consegui excluir. Tente de novo.'; }
  },
  limpar: () => { if (confirm('Apagar todos os testes deste aparelho?')) { D.limparDemo(); carregar(); } },
  recarregar: carregar, sair: async () => { if (confirm('Sair do app neste aparelho?')) { await D.sair(); dados = null; telaEntrar(); } },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) ACOES[b.dataset.a]?.(b); });
document.addEventListener('focusin', e => { if (e.target.closest('#fLanc') && e.target.matches('input,select')) { if ($('.som', janela)) { vez++; calar(); som(''); } } });
document.addEventListener('change', e => { if (e.target.name === 'forma' && $('#soFiado')) $('#soFiado').hidden = e.target.value !== 'depois'; });
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target;
  if (f.id === 'fLanc') { const { d, erro } = lerFormulario(f); if (erro) { $('.erro', f).textContent = erro; return; } rasc = { ...d, ouvido: null }; return gravar(); }
  if (f.id === 'fFala') { const texto = f.fala.value.trim(); if (!texto) { $('.erro', f).textContent = 'Fale ou escreva o lançamento.'; return; } f.fala.blur(); return interpretar({ texto }); }
  const b = $('button', f); b.disabled = true; $('.erro', f).textContent = '';
  try { await D.entrar(f.email.value.trim(), f.senha.value); await carregar(); } catch (x) { $('.erro', f).textContent = x.message; b.disabled = false; }
});
document.addEventListener('visibilitychange', async () => {
  if (document.hidden) { calar(); return; }
  if (dados && !janela.open && await D.logado()) carregar();
});
D.aoSair(() => { dados = null; if (janela.open) fechar(); telaEntrar(); });
if (await D.logado()) await carregar(); else telaEntrar();
