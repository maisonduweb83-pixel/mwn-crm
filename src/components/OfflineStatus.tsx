import { useEffect, useState } from 'react';
import { CloudOff, RefreshCw, Wifi } from 'lucide-react';
import { isOnline, getPending } from '../lib/offline';
import { syncToCloud } from '../lib/sync';

export default function OfflineStatus() {
  const [online, setOnline] = useState<boolean>(isOnline());
  const [pending, setPending] = useState<number>(getPending().length);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    const onOnline = async () => {
      setOnline(true);
      setSyncing(true);
      try { await syncToCloud(); } catch { /* ignore */ }
      setPending(getPending().length);
      setSyncing(false);
    };
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const label = online
    ? syncing
      ? 'Synchronisation…'
      : pending > 0
        ? `${pending} en attente`
        : 'En ligne'
    : 'Hors ligne';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-3 right-3 z-50 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold shadow-[0_10px_30px_-12px_rgba(0,0,0,0.9)] backdrop-blur-md ${
        online
          ? 'border-emerald-400/25 bg-[#0B0E14]/90 text-emerald-300'
          : 'border-red-400/30 bg-[#0B0E14]/90 text-red-300'
      }`}
    >
      {online ? (
        syncing ? (
          <RefreshCw className="h-3 w-3 animate-spin" aria-hidden />
        ) : (
          <Wifi className="h-3 w-3" aria-hidden />
        )
      ) : (
        <CloudOff className="h-3 w-3" aria-hidden />
      )}
      {label}
    </div>
  );
}
