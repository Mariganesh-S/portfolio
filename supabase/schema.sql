-- Run once in Supabase > SQL Editor
create table public.admins (user_id uuid primary key references auth.users(id) on delete cascade);
create table public.profile (
  id int primary key default 1 check (id = 1),
  name text not null, title text, intro text, photo_url text,
  photo_brightness int not null default 100, photo_contrast int not null default 100, photo_saturation int not null default 100,
  about text, education_summary text, objective text, interests text, goals text,
  phone text, location text, email text, linkedin text, github text, resume_url text);
create table public.skills (
  id uuid primary key default gen_random_uuid(), name text not null,
  category text not null default 'Technical Skills',
  level int not null default 50 check (level between 0 and 100),
  published boolean not null default true, created_at timestamptz default now());
create table public.projects (
  id uuid primary key default gen_random_uuid(), title text not null, description text,
  images text[] not null default '{}', technologies text, github_url text, live_url text, category text,
  completed_on date, published boolean not null default true, created_at timestamptz default now());
create table public.internships (
  id uuid primary key default gen_random_uuid(), company text not null, role text not null,
  duration text, start_date date, end_date date, description text, certificate_url text, website text,
  published boolean not null default true, created_at timestamptz default now(),
  check (end_date is null or start_date is null or end_date >= start_date));
create table public.education (
  id uuid primary key default gen_random_uuid(), degree text not null, college text not null,
  year int check (year between 1950 and 2100), details text,
  published boolean not null default true, created_at timestamptz default now());
create table public.certifications (
  id uuid primary key default gen_random_uuid(), name text not null, issuer text,
  issued_on date, file_url text, credential_url text,
  published boolean not null default true, created_at timestamptz default now());
create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  email text not null check (char_length(email) <= 120 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  message text not null check (char_length(message) between 10 and 2000),
  created_at timestamptz default now());
create table public.site_settings (id int primary key default 1 check (id = 1), site_title text, meta_description text);

create index on public.projects (published, completed_on desc);
create index on public.internships (published, start_date desc);
create index on public.certifications (published, issued_on desc);
create index on public.contact_messages (created_at desc);

create function public.is_admin() returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;

alter table public.admins enable row level security;  -- no policies: only the SQL editor can change it

do $$ declare t text; begin
  foreach t in array array['profile','skills','projects','internships','education','certifications','contact_messages','site_settings'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy admin_all on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
  foreach t in array array['skills','projects','internships','education','certifications'] loop
    execute format('create policy public_read on public.%I for select to anon, authenticated using (published)', t);
    execute format('grant select on public.%I to anon', t);
  end loop;
end $$;
create policy public_read on public.profile for select using (true);
create policy public_read on public.site_settings for select using (true);
grant select on public.profile, public.site_settings to anon;
grant insert on public.contact_messages to anon;
create policy public_send on public.contact_messages for insert to anon with check (true);

-- Storage
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media','media',true,5242880,array['image/jpeg','image/png','image/webp','application/pdf']);
create policy media_admin on storage.objects for all to authenticated
using (bucket_id = 'media' and public.is_admin()) with check (bucket_id = 'media' and public.is_admin());

insert into public.profile (id,name,title,intro) values (1,'Mariganesh S','Aspiring Data Analyst','I turn raw data into clear answers using Excel, SQL, Power BI and Python.');
insert into public.site_settings values (1,'Mariganesh S | Aspiring Data Analyst','Portfolio of Mariganesh S, aspiring data analyst: projects, skills and experience.');
insert into public.skills (name) values ('Excel'),('SQL'),('Power BI'),('Python'),('HTML'),('CSS'),('JavaScript');
