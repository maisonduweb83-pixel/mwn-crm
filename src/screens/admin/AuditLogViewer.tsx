import { useEffect, useState } from 'react';
import { ScrollText, Trash2, RefreshCw } from 'lucide-react';
import { fetchAuditLogs, clearAuditLogs, type AuditLog } from '../../lib/audit';
import { Button, Card, EmptyState, fieldClass } from '../../components/ui';

export default function AuditLogViewer() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtre, setFiltre] = useState<string>('');

  const reload = async () => {
    setLoading(true);
    try {
      const data = await fetchAuditLogs(200);
      setLogs(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void reload(); }, []);

  const q = filtre.trim().toLowerCase();
  const filtered = q
    ? logs.filter((l) =>
        [l.entity, l.action, l.userEmail, l.userRole, l.entityId, l.result]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q)),
      )
    : logs;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-lg font-black tracking-tight text-white">Journal d’audit</p>
          <p className="mt-1 text-sm text-slate-400">Retrouvez ici les actions importantes réalisées dans votre espace.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" icon={RefreshCw} onClick={() => void reload()} disabled={loading}>
            {loading ? 'Chargement…' : 'Actualiser'}
          </Button>
          <Button variant="danger" size="sm" icon={Trash2} onClick={() => { clearAuditLogs(); void reload(); }}>
            Vider local
          </Button>
        </div>
      </div>

      <input
        placeholder="Filtrer par entité, action, utilisateur, rôle, résultat..."
        value={filtre}
        onChange={(e) => setFiltre(e.target.value)}
        className={fieldClass}
      />

      <div className="flex flex-col gap-2">
        {filtered.map((l) => (
          <Card key={l.id} className="p-4">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm font-bold text-white">
                {l.action} · {l.entity}{l.entityId ? ` (${l.entityId.slice(0, 8)}…)` : ''}
              </p>
              <p className="text-xs text-slate-500">{new Date(l.createdAt).toLocaleString('fr-FR')}</p>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              {l.userEmail || 'Utilisateur inconnu'}{l.userRole ? ` · ${l.userRole}` : ''}{l.result ? ` · ${l.result}` : ''}
            </p>
            {l.metadata && Object.keys(l.metadata).length > 0 && (
              <pre className="mt-2 overflow-x-auto rounded-lg bg-black/20 p-2 text-[11px] text-slate-400">
                {JSON.stringify(l.metadata, null, 2)}
              </pre>
            )}
          </Card>
        ))}
        {!loading && filtered.length === 0 && (
          <EmptyState icon={ScrollText} title="Aucune entrée" description="Les actions importantes apparaîtront ici au fur et à mesure." />
        )}
      </div>
    </div>
  );
}