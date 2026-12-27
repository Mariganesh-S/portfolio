-- Safe to run more than once
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (name <> 'None'),
  created_at timestamptz default now());
alter table public.categories enable row level security;
drop policy if exists public_read on public.categories;
drop policy if exists admin_all on public.categories;
create policy public_read on public.categories for select using (true);
create policy admin_all on public.categories for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select on public.categories to anon;
grant select, insert, update, delete on public.categories to authenticated;
insert into public.categories (name)
select n from (values ('Data Analysis'), ('Web Application')) as v(n)
where not exists (select 1 from public.categories);

create or replace function public.sync_category() returns trigger language plpgsql set search_path = '' as $$
begin
  update public.projects set category = case when tg_op = 'DELETE' then 'None' else new.name end where category = old.name;
  return null;
end $$;
drop trigger if exists sync_category on public.categories;
create trigger sync_category after update of name or delete on public.categories
for each row execute function public.sync_category();

alter table public.projects add column if not exists start_on date;
alter table public.profile
  add column if not exists resume_fullstack_url text,
  add column if not exists show_resume_da boolean not null default true,
  add column if not exists show_resume_fs boolean not null default true;
notify pgrst, 'reload schema';
