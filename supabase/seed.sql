-- Maison du Web Numérique — données de démonstration (optionnel)
-- À exécuter après schema.sql + rls.sql pour disposer d'une société de test.

insert into societes (id, nom)
values ('11111111-1111-1111-1111-111111111111', 'ON''NIVA Démo')
on conflict (id) do nothing;

insert into commerciaux (id, societe_id, prenom, nom, email, role)
values ('22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'Antoine', 'Dupont', 'antoine.dupont@maisonduweb.fr', 'commercial')
on conflict (id) do nothing;
