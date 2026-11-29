-- Maison du Web Numérique — schéma multi-tenant
-- Chaque donnée métier est rattachée à une société (societe_id) et à un propriétaire (owner_id) quand applicable.
-- RLS doit être activé sur toutes les tables (voir rls.sql).

create extension if not exists pgcrypto;

create table if not exists societes (
  id uuid primary key default gen_random_uuid(),
  nom text not null,
  logo text,
  created_at timestamptz not null default now()
);

create table if not exists societe_parametres (
  societe_id uuid primary key references societes(id) on delete cascade,
  nom_commercial text,
  adresse text,
  code_postal text,
  ville text,
  telephone text,
  email text,
  site_web text,
  couleur_primaire text default '#2563EB',
  logo_url text,
  updated_at timestamptz not null default now()
);

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  societe_id uuid references societes(id) on delete set null,
  email text,
  prenom text,
  nom text,
  role text not null default 'commercial' check (role in ('admin', 'commercial')),
  actif boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists commerciaux (
  id uuid primary key default gen_random_uuid(),
  societe_id uuid not null references societes(id) on delete cascade,
  profile_id uuid references profiles(id) on delete set null,
  prenom text not null,
  nom text not null,
  email text not null,
  telephone text,
  role text not null default 'commercial',
  secteur text,
  objectif_mensuel numeric default 0,
  actif boolean not null default true,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Abonnements / sièges (source de vérité facturation)
create table if not exists abonnements (
  id uuid primary key default gen_random_uuid(),
  societe_id uuid not null references societes(id) on delete cascade,
  statut text not null default 'essai' check (statut in ('actif', 'essai', 'suspendu', 'annule')),
  seats integer not null default 1 check (seats >= 1 and seats <= 500),
  price_per_seat_eur numeric not null default 69,
  currency text not null default 'eur',
  interval text not null default 'month',
  stripe_customer_id text,
  stripe_subscription_id text,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (societe_id)
);

-- Licences attribuées aux commerciaux (1 licence = 1 siège attribué)
create table if not exists licences (
  id uuid primary key default gen_random_uuid(),
  societe_id uuid not null references societes(id) on delete cascade,
  commercial_id uuid references commerciaux(id) on delete set null,
  profile_id uuid references profiles(id) on delete set null,
  statut text not null default 'disponible' check (statut in ('disponible', 'attribuee', 'revoquee')),
  assigned_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Invitations transactionnelles (token hashé, expiration, usage unique)
create table if not exists invitations (
  id uuid primary key default gen_random_uuid(),
  societe_id uuid not null references societes(id) on delete cascade,
  commercial_id uuid references commerciaux(id) on delete set null,
  licence_id uuid references licences(id) on delete set null,
  email text not null,
  role text not null default 'commercial' check (role in ('admin', 'commercial')),
  token_hash text not null,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (token_hash)
);

create table if not exists prospects (
  id uuid primary key default gen_random_uuid(),
  societe_id uuid not null references societes(id) on delete cascade,
  owner_id uuid references profiles(id) on delete set null,
  prenom text not null,
  nom text not null,
  email text,
  telephone text,
  adresse text,
  code_postal text,
  commune text,
  statut text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  simulation_id uuid
);

create table if not exists simulations (
  id uuid primary key default gen_random_uuid(),
  societe_id uuid not null references societes(id) on delete cascade,
  owner_id uuid references profiles(id) on delete set null,
  prospect_id uuid references prospects(id) on delete set null,
  client_prenom text,
  client_nom text,
  client_telephone text,
  client_adresse text,
  client_code_postal text,
  client_ville text,
  logement_type text,
  surface numeric,
  occupants integer,
  solutions jsonb,
  statut text not null default 'en-cours',
  etape integer default 1,
  resultats jsonb,
  options jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists tarifs (
  id uuid primary key default gen_random_uuid(),
  societe_id uuid not null references societes(id) on delete cascade,
  categorie text not null,
  produit text not null,
  marque text,
  modele text,
  prix_achat numeric not null,
  prix_vente numeric not null,
  tva numeric not null default 5.5,
  actif boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists aides (
  id uuid primary key default gen_random_uuid(),
  societe_id uuid not null references societes(id) on delete cascade,
  nom text not null,
  description text,
  type_aide text,
  conditions jsonb,
  montant numeric not null,
  montant_type text not null default 'fixe',
  actif boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists equipements (
  id uuid primary key default gen_random_uuid(),
  societe_id uuid not null references societes(id) on delete cascade,
  categorie text not null,
  nom text not null,
  marque text,
  puissance numeric,
  unite text,
  prix numeric not null,
  actif boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists documents (
  id uuid primary key default gen_random_uuid(),
  societe_id uuid not null references societes(id) on delete cascade,
  owner_id uuid references profiles(id) on delete set null,
  prospect_id uuid references prospects(id) on delete cascade,
  simulation_id uuid references simulations(id) on delete set null,
  type text not null,
  url text not null,
  created_at timestamptz not null default now()
);

create table if not exists audit_logs (
  id uuid primary key default gen_random_uuid(),
  societe_id uuid not null references societes(id) on delete cascade,
  actor_id uuid references profiles(id) on delete set null,
  action text not null,
  entity_type text,
  entity_id uuid,
  details jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_prospects_societe on prospects(societe_id);
create index if not exists idx_prospects_owner on prospects(owner_id);
create index if not exists idx_simulations_societe on simulations(societe_id);
create index if not exists idx_simulations_owner on simulations(owner_id);
create index if not exists idx_licences_societe on licences(societe_id);
create index if not exists idx_invitations_societe on invitations(societe_id);
create index if not exists idx_invitations_email on invitations(email);
create index if not exists idx_audit_societe on audit_logs(societe_id);