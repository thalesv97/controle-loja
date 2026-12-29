-- Rode DEPOIS de criar os dois usuários em Authentication > Users.
-- Troque os e-mails abaixo pelos de vocês, no SQL Editor (não salve os e-mails no GitHub).
insert into public.membros (user_id)
select id from auth.users
where email in ('email-da-sogra@exemplo.com', 'seu-email@exemplo.com')
on conflict do nothing;

-- Deve listar os dois e-mails:
select u.email from public.membros m join auth.users u on u.id = m.user_id;
