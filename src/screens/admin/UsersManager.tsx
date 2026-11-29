import { useEffect, useState } from 'react';
import { Shield } from 'lucide-react';
import { useAuth } from '../../state/AuthContext';
import { isSupabaseConfigured } from '../../lib/supabase';
import { fetchCommerciaux, type Commercial } from '../../lib/admin';
import { Badge, Card } from '../../components/ui';

export default function UsersManager() {
  const { user } = useAuth();
  const [members, setMembers] = useState<Commercial[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      try {
        const rows = await fetchCommerciaux();
        if (!cancelled) setMembers(rows);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-lg font-black tracking-tight text-white">Utilisateurs</p>
        <p className="mt-1 text-sm text-slate-400">Gestion des accès et des rôles.</p>
      </div>

      <div className={`rounded-xl border p-4 text-sm ${isSupabaseConfigured ? 'border-amber-400/20 bg-amber-500/10 text-amber-200' : 'border-white/10 bg-white/[0.03] text-slate-300'}`}>
        {isSupabaseConfigured ? (
          <p>Mode cloud : utilisateurs issus de <code className="rounded bg-black/20 px-1 py-0.5">memberships/profiles</code>. Les rôles/admins doivent être gérés côté Supabase/RLS (jamais via metadata client). Connecté: <span className="font-semibold text-white">{user?.email}</span> ({user?.membershipRole ?? user?.role}).</p>
        ) : (
          <p>Mode local : données de démonstration. Connecté en tant que <span className="font-semibold text-white">{user?.prenom} {user?.nom}</span> ({user?.role}).</p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        {loading && <p className="text-sm text-slate-400">Chargement…</p>}
        {!loading && members.map((u) => (
          <Card key={u.id} className="flex items-center justify-between gap-3 p-4">
            <div className="flex items-center gap-3 min-w-0">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[#38BDF8]/20 bg-[#2563EB]/10 text-[#7DD3FC]">
                <Shield className="h-4 w-4" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-white">{u.prenom || u.nom ? `${u.prenom} ${u.nom}`.trim() : u.userId?.slice(0, 8) ?? 'Utilisateur'}</p>
                <p className="truncate text-xs text-slate-400">{u.email || (u.userId ? `ID: ${u.userId.slice(0, 8)}…` : 'Email non disponible')}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {!u.actif && <Badge tone="red">Inactif</Badge>}
              <Badge tone={u.membershipRole === 'owner' || u.membershipRole === 'admin' ? 'gold' : 'blue'}>
                {u.membershipRole ?? (u.email?.includes('admin') ? 'admin' : 'commercial')}
              </Badge>
            </div>
          </Card>
        ))}
        {!loading && members.length === 0 && <p className="text-sm text-slate-400">Aucun membre trouvé pour cette société.</p>}
      </div>

      <p className="text-xs text-slate-500">
        Permissions : la direction modifie tarifs, aides, équipements et marges ; le commercial réalise simulations et suit ses prospects. L’autorité finale reste Supabase RLS/policies.
      </p>
    </div>
  );
}
