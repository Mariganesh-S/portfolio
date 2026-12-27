create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  name text not null, value text not null,
  published boolean not null default true,
  created_at timestamptz default now());
alter table public.contacts enable row level security;
drop policy if exists public_read on public.contacts;
drop policy if exists admin_all on public.contacts;
create policy public_read on public.contacts for select using (published);
create policy admin_all on public.contacts for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select on public.contacts to anon;
grant select, insert, update, delete on public.contacts to authenticated;

-- Copy your existing contact details once
insert into public.contacts (name, value, created_at)
select v.name, v.value, now() + v.n * interval '1 second'
from public.profile p
cross join lateral (values (1,'Mobile',p.phone), (2,'Gmail',p.email), (3,'Location',p.location),
  (4,'LinkedIn',p.linkedin), (5,'GitHub',p.github)) as v(n, name, value)
where v.value is not null and not exists (select 1 from public.contacts);
notify pgrst, 'reload schema';
