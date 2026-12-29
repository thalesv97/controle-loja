// Guarda os dados no Supabase. Sem configuração, usa só este aparelho (demonstração).
import { SUPABASE_URL, SUPABASE_CHAVE } from './config.js';
export const demo = !SUPABASE_URL || !SUPABASE_CHAVE;
const sb = demo ? null : window.supabase.createClient(SUPABASE_URL, SUPABASE_CHAVE);
const TABELAS = ['vendas', 'despesas', 'recebimentos'];
const CH = 'bazar-maria-demo';
let memoria = null;
const ler = () => { if (memoria) return memoria; try { memoria = JSON.parse(localStorage.getItem(CH)); } catch { /* sem armazenamento */ } return memoria ||= { vendas: [], despesas: [], recebimentos: [] }; };
const gravar = () => { try { localStorage.setItem(CH, JSON.stringify(memoria)); } catch { /* sem armazenamento */ } };

export async function logado() { if (demo) return true; const { data } = await sb.auth.getSession(); return !!data.session; }
export async function entrar(email, password) {
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw new Error(/invalid login/i.test(error.message) ? 'E-mail ou senha não conferem.' : 'Não consegui entrar. Verifique a internet e tente de novo.');
  const { data, error: e2 } = await sb.rpc('eh_membro');
  if (e2 || !data) { await sb.auth.signOut(); throw new Error('Este e-mail ainda não tem acesso à loja.'); }
}
export async function sair() { await sb.auth.signOut({ scope: 'local' }); }
export function aoSair(f) { sb?.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') f(); }); }

// O Supabase devolve no máximo 1000 linhas por vez, então busca em partes.
async function buscar(tabela, filtro) {
  const tudo = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await filtro(sb.from(tabela).select('*').is('excluido_em', null)).order('data', { ascending: false }).order('criado_em', { ascending: false }).order('id').range(de, de + 999);
    if (error) throw error;
    tudo.push(...data);
    if (data.length < 1000) return tudo;
  }
}
const ordem = (a, b) => b.data.localeCompare(a.data) || (b.criado_em || '').localeCompare(a.criado_em || '');

export async function doMes(ini, fim) {
  const r = await Promise.all(TABELAS.map(t => demo
    ? ler()[t].filter(x => !x.excluido_em && x.data >= ini && x.data < fim).sort(ordem)
    : buscar(t, q => q.gte('data', ini).lt('data', fim))));
  return { vendas: r[0], despesas: r[1], recebimentos: r[2] };
}
export async function fiado() {
  if (demo) return { vendas: ler().vendas.filter(x => !x.excluido_em && x.forma === 'depois').sort(ordem), recebimentos: ler().recebimentos.filter(x => !x.excluido_em).sort(ordem) };
  const [vendas, recebimentos] = await Promise.all([buscar('vendas', q => q.eq('forma', 'depois')), buscar('recebimentos', q => q)]);
  return { vendas, recebimentos };
}
// O id nasce no aparelho: repetir o envio não duplica a venda.
export async function salvar(tabela, linha) {
  if (demo) {
    const l = ler()[tabela], i = l.findIndex(x => x.id === linha.id);
    if (i >= 0) l[i] = { ...l[i], ...linha }; else l.push({ criado_em: new Date().toISOString(), ...linha });
    return gravar();
  }
  const { error } = await sb.from(tabela).upsert(linha);
  if (error) throw error;
}
// Nada é apagado de verdade: o lançamento sai das contas, mas fica no banco.
export async function excluir(tabela, id) {
  const quando = { excluido_em: new Date().toISOString() };
  if (demo) { Object.assign(ler()[tabela].find(x => x.id === id), quando); return gravar(); }
  const { error } = await sb.from(tabela).update(quando).eq('id', id);
  if (error) throw error;
}
export function limparDemo() { memoria = { vendas: [], despesas: [], recebimentos: [] }; gravar(); }
