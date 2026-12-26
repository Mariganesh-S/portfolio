-- Updates an older database to the latest version. Safe to run more than once.
alter table public.profile
  add column if not exists phone text,
  add column if not exists location text,
  add column if not exists photo_brightness int not null default 100,
  add column if not exists photo_contrast int not null default 100,
  add column if not exists photo_saturation int not null default 100;
alter table public.projects add column if not exists images text[] not null default '{}';
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='projects' and column_name='image_url') then
    update public.projects set images = array[image_url] where image_url is not null and images = '{}';
    alter table public.projects drop column image_url;
  end if;
end $$;
notify pgrst, 'reload schema';

-- Check: should return 6
select count(*) as new_columns from information_schema.columns
where table_schema='public' and ((table_name='profile' and column_name in ('phone','location','photo_brightness','photo_contrast','photo_saturation'))
  or (table_name='projects' and column_name='images'));
