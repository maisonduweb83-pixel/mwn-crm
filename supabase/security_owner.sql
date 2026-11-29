-- MWN CRM - sécurisation propriétaire / anti auto-promotion admin
-- À exécuter dans Supabase SQL Editor (après schema.sql + rls.sql).

-- 1) Forcer le rôle commercial par défaut à la création de profil.
-- Adaptez cette fonction si vous avez déjà un trigger on_auth_user_created.
create or replace function public.handle_new_user_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := 'commercial';
  v_email text := lower(coalesce(new.email, ''));
begin
  -- Seul le propriétaire autorisé peut être admin/owner au bootstrap.
  if v_email = 'maisonduweb83@gmail.com' then
    v_role := 'admin';
  end if;

  insert into public.profiles (id, email, prenom, nom, role, actif)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'prenom', ''),
    coalesce(new.raw_user_meta_data->>'nom', ''),
    v_role,
    true
  )
  on conflict (id) do update set
    email = excluded.email,
    -- Ne jamais promouvoir en admin via metadata utilisateur.
    role = case
      when lower(coalesce(excluded.email, '')) = 'maisonduweb83@gmail.com' then 'admin'
      else public.profiles.role
    end,
    updated_at = now();

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user_profile();

-- 2) Si le compte propriétaire existe déjà, l'assurer admin/actif.
update public.profiles
set role = 'admin', actif = true, updated_at = now()
where lower(email) = 'maisonduweb83@gmail.com';

-- 3) Optionnel: rattacher le propriétaire à la société Maison du Web Numérique.
-- Remplacez l'UUID si besoin.
-- insert into public.societes (id, nom) values ('00000000-0000-0000-0000-000000000001', 'Maison du Web Numérique')
-- on conflict (id) do nothing;
-- update public.profiles set societe_id = '00000000-0000-0000-0000-000000000001'
-- where lower(email) = 'maisonduweb83@gmail.com';

-- IMPORTANT:
-- - Ne pas faire confiance à user_metadata.role côté client.
-- - Les politiques RLS doivent rester la source d'autorité pour les données.
-- - Vérifier que les clés service_role ne sont jamais exposées au frontend.