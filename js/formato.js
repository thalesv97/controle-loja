export const semAcento = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const reais = c => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const deIso = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); };
export const hoje = () => iso(new Date());
export const dataBr = s => s ? deIso(s).toLocaleDateString('pt-BR') : '';
export const maiuscula = s => s ? s[0].toUpperCase() + s.slice(1) : '';

// Aceita "1.250,50", "1250,50", "180.50" e "180". Devolve centavos ou null.
export function lerValor(txt) {
  let s = String(txt ?? '').replace(/[R$\s]/gi, '');
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) s = s.replace(/\./g, '');
  s = s.replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(parseFloat(s) * 100);
}

export function valorFalado(c) {
  const r = Math.floor(c / 100), ct = c % 100;
  const a = r ? `${r} ${r === 1 ? 'real' : 'reais'}` : '';
  const b = ct ? `${ct} ${ct === 1 ? 'centavo' : 'centavos'}` : '';
  return [a, b].filter(Boolean).join(' e ') || 'zero reais';
}
export const dataFalada = s => deIso(s).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });

export const FORMAS = { pix: 'Pix', dinheiro: 'Dinheiro', cartao: 'Cartão', depois: 'Pagar depois' };
export const CATEGORIAS = ['Mercadoria', 'Aluguel', 'Contas da loja', 'Transporte', 'Embalagens', 'Funcionários', 'Outros'];

const feminino = nome => /a(s)?$/.test(semAcento(nome).split(' ')[0]);
export const itemFalado = i => {
  const f = feminino(i.nome);
  const q = i.qtd === 1 ? (f ? 'uma' : 'um') : i.qtd === 2 ? (f ? 'duas' : 'dois') : i.qtd;
  return `${q} ${i.nome}`;
};
export const lista = a => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} e ${a[a.length - 1]}`;
export const itensTexto = itens => itens.map(i => `${i.qtd} ${i.nome}`).join(', ');

// "Dona Joana" e "joana" são a mesma cliente.
export const chaveCliente = n => semAcento(n).replace(/^(dona|seu|sra|sr|senhora|senhor)\.?\s+/, '').replace(/\s+/g, ' ').trim();
