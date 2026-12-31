-- NUB DI : base Supabase (tables, sécurité RLS, bucket de photos).
-- À coller en entier dans Supabase → SQL Editor → New query → Run (README, étape 2).
-- Le script peut être relancé : il ne supprime aucune donnée.
--
-- Règles (les mêmes qu'avec l'ancien firestore.rules) :
--   - tout le monde peut LIRE les sacs visibles, et les avis visibles AVEC l'accord de la cliente ;
--   - seul un compte administrateur peut créer, modifier ou supprimer un sac, un avis ou une photo ;
--   - un compte est administrateur s'il a une ligne dans public.admins (ajoutée à la main, README étape 3) ;
--   - personne ne peut se déclarer administrateur depuis le site ou l'admin.

-- ---------- Administrateurs ----------
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'admin',
  cree_le timestamptz not null default now()
);
alter table public.admins enable row level security;

-- Vrai si la personne connectée est dans public.admins.
-- security definer : la fonction lit admins même si la personne n'a pas le droit de lire toute la table.
create or replace function public.est_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins a where a.user_id = (select auth.uid()));
$$;
revoke all on function public.est_admin() from public;
grant execute on function public.est_admin() to anon, authenticated;

drop policy if exists "admins : lire sa propre ligne" on public.admins;
create policy "admins : lire sa propre ligne" on public.admins
  for select to authenticated using (user_id = (select auth.uid()));
-- Aucune règle d'écriture : on ne peut ajouter un admin que depuis le SQL Editor (en tant que propriétaire).

-- ---------- Sacs ----------
create table if not exists public.sacs (
  id text primary key check (id ~ '^[a-z0-9-]{1,40}$'),
  nom text not null check (char_length(nom) between 1 and 80),
  accroche text check (accroche is null or char_length(accroche) <= 120),
  prix integer not null check (prix between 0 and 5000000),
  visible boolean not null default true,
  ordre integer not null default 0,
  badge text check (badge is null or badge in ('', 'Nouveau', 'Populaire', 'Édition limitée')),
  contenance text check (contenance is null or char_length(contenance) <= 200),
  ajoute_le date,
  variantes jsonb not null check (jsonb_typeof(variantes) = 'array' and jsonb_array_length(variantes) between 1 and 40),
  modifie_le timestamptz not null default now()
);
alter table public.sacs enable row level security;

drop policy if exists "sacs : lecture des sacs visibles" on public.sacs;
create policy "sacs : lecture des sacs visibles" on public.sacs
  for select to anon, authenticated using (visible = true or (select public.est_admin()));
drop policy if exists "sacs : ajout par l'admin" on public.sacs;
create policy "sacs : ajout par l'admin" on public.sacs
  for insert to authenticated with check ((select public.est_admin()));
drop policy if exists "sacs : modification par l'admin" on public.sacs;
create policy "sacs : modification par l'admin" on public.sacs
  for update to authenticated using ((select public.est_admin())) with check ((select public.est_admin()));
drop policy if exists "sacs : suppression par l'admin" on public.sacs;
create policy "sacs : suppression par l'admin" on public.sacs
  for delete to authenticated using ((select public.est_admin()));

-- ---------- Avis clientes ----------
create table if not exists public.avis (
  id text primary key check (char_length(id) between 1 and 60),
  prenom text not null check (char_length(prenom) between 1 and 40),
  commune text check (commune is null or char_length(commune) <= 40),
  texte text not null check (char_length(texte) between 1 and 400),
  sac text check (sac is null or char_length(sac) <= 40),
  photo jsonb check (photo is null or jsonb_typeof(photo) = 'object'),
  accord boolean not null check (accord = true),   -- un avis sans l'accord de la cliente est refusé
  visible boolean not null default true,
  date date not null default current_date
);
alter table public.avis enable row level security;

drop policy if exists "avis : lecture des avis publics" on public.avis;
create policy "avis : lecture des avis publics" on public.avis
  for select to anon, authenticated using ((visible = true and accord = true) or (select public.est_admin()));
drop policy if exists "avis : écriture par l'admin" on public.avis;
create policy "avis : écriture par l'admin" on public.avis
  for all to authenticated using ((select public.est_admin())) with check ((select public.est_admin()));

-- Droits de base (la RLS ci-dessus filtre ensuite ligne par ligne)
grant select on public.sacs, public.avis to anon;
grant select, insert, update, delete on public.sacs, public.avis to authenticated;
grant select on public.admins to authenticated;

-- ---------- Photos (Supabase Storage) ----------
-- Bucket public : tout le monde peut voir les photos par leur adresse ; seul l'admin peut en envoyer ou en supprimer.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "photos : liste pour l'admin" on storage.objects;
create policy "photos : liste pour l'admin" on storage.objects
  for select to authenticated using (bucket_id = 'photos' and (select public.est_admin()));
drop policy if exists "photos : envoi par l'admin" on storage.objects;
create policy "photos : envoi par l'admin" on storage.objects
  for insert to authenticated with check (bucket_id = 'photos' and (select public.est_admin()));
drop policy if exists "photos : modification par l'admin" on storage.objects;
create policy "photos : modification par l'admin" on storage.objects
  for update to authenticated using (bucket_id = 'photos' and (select public.est_admin()));
drop policy if exists "photos : suppression par l'admin" on storage.objects;
create policy "photos : suppression par l'admin" on storage.objects
  for delete to authenticated using (bucket_id = 'photos' and (select public.est_admin()));

-- ---------- Déclarer le compte administrateur (README, étape 3) ----------
-- Après avoir créé le compte dans Authentication → Users, lancer cette ligne
-- en remplaçant l'adresse par celle du compte de la gérante :
--
--   insert into public.admins (user_id) select id from auth.users where email = 'adresse@exemple.com';
