-- XY AI schema. Run this in Supabase SQL Editor after deployment.
create table if not exists public.xyai_profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 display_name text,
 role text not null default 'user' check (role in ('user','admin')),
 plan text not null default 'normal' check (plan in ('normal','go','plus','pro')),
 created_at timestamptz not null default now()
);
create table if not exists public.xyai_chats (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 title text not null default 'Chat baru',
 archived boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.xyai_messages (
 id uuid primary key default gen_random_uuid(),
 chat_id uuid not null references public.xyai_chats(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null check (role in ('user','assistant')),
 content text not null,
 model text,
 created_at timestamptz not null default now()
);
create table if not exists public.xyai_settings (
 key text primary key,
 value jsonb not null default '{}'::jsonb,
 updated_at timestamptz not null default now()
);
alter table public.xyai_profiles enable row level security;
alter table public.xyai_chats enable row level security;
alter table public.xyai_messages enable row level security;
alter table public.xyai_settings enable row level security;
create policy "profile read own" on public.xyai_profiles for select to authenticated using (id=auth.uid());
create policy "profile insert own" on public.xyai_profiles for insert to authenticated with check (id=auth.uid());
create policy "profile update own display" on public.xyai_profiles for update to authenticated using (id=auth.uid()) with check (id=auth.uid() and role='user');
create policy "chat own all" on public.xyai_chats for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy "messages own all" on public.xyai_messages for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid() and exists(select 1 from public.xyai_chats c where c.id=chat_id and c.user_id=auth.uid()));
create policy "settings readable" on public.xyai_settings for select to authenticated using (true);
create or replace function public.xyai_new_profile() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into public.xyai_profiles(id,display_name) values(new.id,coalesce(new.raw_user_meta_data->>'full_name',split_part(new.email,'@',1))) on conflict(id) do nothing; return new; end; $$;
drop trigger if exists xyai_auth_user_created on auth.users;
create trigger xyai_auth_user_created after insert on auth.users for each row execute procedure public.xyai_new_profile();
insert into public.xyai_settings(key,value) values
('plans','{"normal":{"price":0,"image_limit":3,"quality":"basic"},"go":{"price":0,"image_limit":10,"quality":"standard"},"plus":{"price":0,"image_limit":50,"quality":"advanced"},"pro":{"price":0,"image_limit":-1,"quality":"premium"}}'::jsonb),
('models','{"enabled":["deepseek-v4-flash:free","deepseek-v4-pro:free","glm-5.2:free","nemotron-3-ultra-550b-a55b:free","gpt-5.5:free","gpt-5.4:free","gemma-4-31b-it:free","qwen3.5-397b-a17b:free","step-3.7-flash:free","minimax-m2.7:free","glm-4.5-flash:free","gpt-6.2-astra"]}'::jsonb)
on conflict(key) do nothing;
-- Run once to grant admin access to the verified owner account:
-- update public.xyai_profiles set role='admin' where id=(select id from auth.users where email='rayyimut098@gmail.com');
