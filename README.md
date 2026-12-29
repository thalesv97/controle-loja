# Bazar Maria

Controle de vendas, despesas e fiado, com lançamento por voz. Funciona no celular e no computador.

## Colocar no ar

1. **Banco:** no Supabase, abra o projeto e o **SQL Editor**, cole `banco/criar-banco.sql` e clique em **Run**.
2. **Logins:** em **Authentication > Users**, crie um usuário para cada pessoa, com e-mail e senha (marque a confirmação automática do e-mail).
3. **Acesso:** no SQL Editor, use `banco/liberar-acesso.sql` com os e-mails reais. Não salve os e-mails neste repositório.
4. **Cadastro fechado:** nas configurações de Authentication, desative novos cadastros. Mesmo sem isso, quem não está na lista de acesso não vê nada.
5. **Site:** no GitHub, em **Settings > Pages**, escolha **Deploy from a branch**, `main` e `/ (root)`.

## Onde o áudio funciona

- **Android e computador:** use o Chrome.
- **iPhone:** use o Safari, com o Ditado ativado. O áudio pode falhar em apps instalados na tela inicial.
- **Firefox:** não tem reconhecimento de voz. Dá para digitar.
- O áudio precisa de internet, e a fala pode ser processada pelo serviço de voz do navegador (Google ou Apple).

## Como as contas são feitas

- **Faturamento:** todas as vendas do mês, inclusive fiado.
- **Já recebido:** vendas pagas na hora mais os pagamentos de fiado do mês.
- **Lucro estimado:** faturamento menos despesas.
- Um pagamento de fiado não conta como nova venda.

## Segurança

O código é público, mas os dados não: o banco exige login e só libera quem está na tabela `membros`. A chave em `js/config.js` é a pública. Nunca coloque aqui a chave secreta. Lançamentos excluídos saem das contas, mas continuam guardados no banco.

## Testes

`npm test`
