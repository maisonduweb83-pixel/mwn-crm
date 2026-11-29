import { useState } from 'react';
import { ScrollText, Trash2 } from 'lucide-react';
import { fetchAuditLogs, clearAuditLogs, type AuditLog } from '../../lib/audit';
import { Button, Card, EmptyState, fieldClass } from '../../components/ui';

export default function AuditLogViewer() {
  const [logs, setLogs] = useState<AuditLog[]>(() => fetchAuditLogs(200));
  const [filtre, setFiltre] = useState<string>('');

  const filtered = filtre ? logs.filter((l) => l.entity === filtre || l.action === filtre) : logs;
  const reload = () => setLogs(fetchAuditLogs(200));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-lg font-black tracking-tight text-white">Journal d’audit</p>
          <p className="mt-1 text-sm text-slate-400">Tracez les actions importantes réalisées dans l’application.</p>
        </div>
        <Button variant="danger" size="sm" icon={Trash2} onClick={() => { clearAuditLogs(); reload(); }}>Vider</Button>
      </div>

      <input
        placeholder="Filtrer par entité ou action"
        value={filtre}
        onChange={(e) => setFiltre(e.target.value)}
        className={fieldClass}
      />

      <div className="flex flex-col gap-2">
        {filtered.map((l) => (
          <Card key={l.id} className="p-4">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm font-bold text-white">{l.action} · {l.entity}{l.entityId ? ` (${l.entityId})` : ''}</p>
              <p className="text-xs text-slate-500">{new Date(l.createdAt).toLocaleString('fr-FR')}</p>
            </div>
            <p className="mt-1 text-xs text-slate-400">{l.userEmail}</p>
          </Card>
        ))}
        {filtered.length === 0 && <EmptyState icon={ScrollText} title="Aucune entrée" description="Les actions auditables apparaîtront ici." />}
      </div>
    </div>
  );
}
