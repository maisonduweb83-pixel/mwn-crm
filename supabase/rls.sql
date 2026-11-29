-- Maison du Web Numérique — politiques RLS multi-tenant
-- Objectif: isolation stricte par société + restriction commerciale sur ses propres données.
-- Prérequis: profiles.societe_id et profiles.role renseignés de manière fiable (trigger/backend).

alter table societes enable row level security;
alter table societe_parametres enable row level security;
alter table profiles enable row level security;
alter table commerciaux enable row level security;
alter table abonnements enable row level security;
alter table licences enable row level security;
alter table invitations enable row level security;
alter table prospects enable row level security;
alter table simulations enable row level security;
alter table tarifs enable row level security;
alter table aides enable row level security;
alter table equipements enable row level security;
alter table documents enable row level security;
alter table audit_logs enable row level security;

-- Helpers
create or replace function public.current_societe_id()
returns uuid language sql stable security definer set search_path = public as $$
  select societe_id from public.profiles where id = auth.uid()
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and actif = true
  )
$$;

create or replace function public.same_societe(target_societe uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select target_societe is not null and target_societe = public.current_societe_id()
$$;

-- Sociétés / paramètres
drop policy if exists "societes_select_own" on societes;
create policy "societes_select_own" on societes for select
  using (id = public.current_societe_id());

drop policy if exists "parametres_select_own" on societe_parametres;
create policy "parametres_select_own" on societe_parametres for select
  using (public.same_societe(societe_id));
drop policy if exists "parametres_upsert_own" on societe_parametres;
create policy "parametres_upsert_own" on societe_parametres for all
  using (public.same_societe(societe_id) and public.is_admin())
  with check (public.same_societe(societe_id) and public.is_admin());

-- Profiles: soi-même, ou admin de la même société
drop policy if exists "profiles_select_own" on profiles;
create policy "profiles_select_own" on profiles for select
  using (id = auth.uid() or (public.same_societe(societe_id) and public.is_admin()));
drop policy if exists "profiles_update_own" on profiles;
create policy "profiles_update_own" on profiles for update
  using (id = auth.uid() or (public.same_societe(societe_id) and public.is_admin()))
  with check (id = auth.uid() or (public.same_societe(societe_id) and public.is_admin()));

-- Commerciaux: admin société gère; commercial peut lire son propre enregistrement lié
drop policy if exists "commerciaux_all_own" on commerciaux;
create policy "commerciaux_admin_all" on commerciaux for all
  using (public.same_societe(societe_id) and public.is_admin())
  with check (public.same_societe(societe_id) and public.is_admin());
drop policy if exists "commerciaux_self_select" on commerciaux;
create policy "commerciaux_self_select" on commerciaux for select
  using (public.same_societe(societe_id) and profile_id = auth.uid());

-- Abonnements / licences / invitations: admin société uniquement
drop policy if exists "abonnements_admin_all" on abonnements;
create policy "abonnements_admin_all" on abonnements for all
  using (public.same_societe(societe_id) and public.is_admin())
  with check (public.same_societe(societe_id) and public.is_admin());

drop policy if exists "licences_admin_all" on licences;
create policy "licences_admin_all" on licences for all
  using (public.same_societe(societe_id) and public.is_admin())
  with check (public.same_societe(societe_id) and public.is_admin());

drop policy if exists "invitations_admin_all" on invitations;
create policy "invitations_admin_all" on invitations for all
  using (public.same_societe(societe_id) and public.is_admin())
  with check (public.same_societe(societe_id) and public.is_admin());
-- L'acceptation d'invitation doit passer par une Edge Function / RPC SECURITY DEFINER contrôlée.

-- Prospects: admin voit société, commercial voit/modifie uniquement les siens
drop policy if exists "prospects_all_own" on prospects;
create policy "prospects_select_scoped" on prospects for select
  using (
    public.same_societe(societe_id)
    and (public.is_admin() or owner_id = auth.uid())
  );
create policy "prospects_insert_scoped" on prospects for insert
  with check (
    public.same_societe(societe_id)
    and (public.is_admin() or owner_id = auth.uid())
  );
create policy "prospects_update_scoped" on prospects for update
  using (
    public.same_societe(societe_id)
    and (public.is_admin() or owner_id = auth.uid())
  )
  with check (
    public.same_societe(societe_id)
    and (public.is_admin() or owner_id = auth.uid())
  );
create policy "prospects_delete_scoped" on prospects for delete
  using (
    public.same_societe(societe_id)
    and (public.is_admin() or owner_id = auth.uid())
  );

-- Simulations: même règle
drop policy if exists "simulations_all_own" on simulations;
create policy "simulations_select_scoped" on simulations for select
  using (
    public.same_societe(societe_id)
    and (public.is_admin() or owner_id = auth.uid())
  );
create policy "simulations_insert_scoped" on simulations for insert
  with check (
    public.same_societe(societe_id)
    and (public.is_admin() or owner_id = auth.uid())
  );
create policy "simulations_update_scoped" on simulations for update
  using (
    public.same_societe(societe_id)
    and (public.is_admin() or owner_id = auth.uid())
  )
  with check (
    public.same_societe(societe_id)
    and (public.is_admin() or owner_id = auth.uid())
  );
create policy "simulations_delete_scoped" on simulations for delete
  using (
    public.same_societe(societe_id)
    and (public.is_admin() or owner_id = auth.uid())
  );

-- Catalogue/tarifs/aides: lecture société, écriture admin
drop policy if exists "tarifs_all_own" on tarifs;
create policy "tarifs_select_societe" on tarifs for select using (public.same_societe(societe_id));
create policy "tarifs_write_admin" on tarifs for all
  using (public.same_societe(societe_id) and public.is_admin())
  with check (public.same_societe(societe_id) and public.is_admin());

drop policy if exists "aides_all_own" on aides;
create policy "aides_select_societe" on aides for select using (public.same_societe(societe_id));
create policy "aides_write_admin" on aides for all
  using (public.same_societe(societe_id) and public.is_admin())
  with check (public.same_societe(societe_id) and public.is_admin());

drop policy if exists "equipements_all_own" on equipements;
create policy "equipements_select_societe" on equipements for select using (public.same_societe(societe_id));
create policy "equipements_write_admin" on equipements for all
  using (public.same_societe(societe_id) and public.is_admin())
  with check (public.same_societe(societe_id) and public.is_admin());

-- Documents
drop policy if exists "documents_all_own" on documents;
create policy "documents_select_scoped" on documents for select
  using (public.same_societe(societe_id) and (public.is_admin() or owner_id = auth.uid()));
create policy "documents_write_scoped" on documents for all
  using (public.same_societe(societe_id) and (public.is_admin() or owner_id = auth.uid()))
  with check (public.same_societe(societe_id) and (public.is_admin() or owner_id = auth.uid()));

-- Audit: lecture admin, insertion contrôlée (idéalement via RPC/service role)
drop policy if exists "audit_select_own" on audit_logs;
create policy "audit_select_admin" on audit_logs for select
  using (public.same_societe(societe_id) and public.is_admin());
drop policy if exists "audit_insert_own" on audit_logs;
create policy "audit_insert_scoped" on audit_logs for insert
  with check (public.same_societe(societe_id) and (actor_id = auth.uid() or public.is_admin()));