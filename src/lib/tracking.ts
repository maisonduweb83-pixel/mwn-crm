import type { AuthUser } from './auth';
import { isValidCoords } from './geocode';
import { pb, isPocketBaseConfigured, pbListAll } from './pb';
import { genId } from './storage';

const HEARTBEAT_MS = 30_000;
const MIN_GEO_WRITE_MS = 15_000;

let cachedMembershipId: string | null = null;
let cachedForUserId: string | null = null;

export type GeoPermissionState = 'granted' | 'denied' | 'prompt' | 'unavailable' | 'unknown';

export async function ensureUserMembership(user: AuthUser): Promise<string | null> {
  if (!isPocketBaseConfigured || !pb.authStore.isValid) return null;
  const cid = user.companyId ?? user.societeId;
  if (!cid) return null;
  if (cachedMembershipId && cachedForUserId === user.id) return cachedMembershipId;

  try {
    const filter = `companyId="${cid}"`;
    const list = await pbListAll<any>('memberships', { perPage: 500, filter });
    const emailLower = (user.email || '').trim().toLowerCase();
    const match =
      list.find((m: any) => m.userId === user.id) ||
      list.find((m: any) => emailLower && String(m.email || '').trim().toLowerCase() === emailLower);

    if (match) {
      cachedMembershipId = match.id;
      cachedForUserId = user.id;
      if (!match.userId) {
        try {
          await pb.collection('memberships').update(match.id, { userId: user.id, updatedAt: Date.now() });
        } catch { /* ignore */ }
      }
      return match.id;
    }

    const newId = genId();
    const payload = {
      id: newId,
      companyId: cid,
      userId: user.id,
      email: user.email,
      prenom: user.prenom || '',
      nom: user.nom || '',
      role: user.membershipRole || user.role || 'commercial',
      isActive: true,
      isOnline: true,
      lastSeenAt: Date.now(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    const created: any = await pb.collection('memberships').create(payload);
    cachedMembershipId = created?.id || newId;
    cachedForUserId = user.id;
    return cachedMembershipId;
  } catch (e) {
    console.warn('[MDWN][tracking] ensureUserMembership failed:', e);
    return null;
  }
}

export async function updateCommercialPresence(
  user: AuthUser,
  opts: { isOnline: boolean; lat?: number | null; lng?: number | null; accuracy?: number | null },
): Promise<void> {
  if (!isPocketBaseConfigured || !pb.authStore.isValid) return;
  const memId = await ensureUserMembership(user);
  if (!memId) return;

  const now = Date.now();
  const patch: Record<string, unknown> = {
    userId: user.id,
    isOnline: opts.isOnline,
    lastSeenAt: now,
    updatedAt: now,
  };
  if (isValidCoords(opts.lat, opts.lng)) {
    patch.lastLat = opts.lat;
    patch.lastLng = opts.lng;
    patch.locationAccuracy = typeof opts.accuracy === 'number' && Number.isFinite(opts.accuracy) ? Math.round(opts.accuracy) : null;
    patch.lastPositionAt = now;
  }

  try {
    await pb.collection('memberships').update(memId, patch);
  } catch (e) {
    console.warn('[MDWN][tracking] updateCommercialPresence failed:', e);
  }
}

export async function markCommercialOffline(user: AuthUser | null): Promise<void> {
  if (!user || !isPocketBaseConfigured || !pb.authStore.isValid) return;
  const memId = cachedForUserId === user.id ? cachedMembershipId : await ensureUserMembership(user);
  cachedMembershipId = null;
  cachedForUserId = null;
  if (!memId) return;
  try {
    await pb.collection('memberships').update(memId, {
      isOnline: false,
      lastSeenAt: Date.now(),
      updatedAt: Date.now(),
    });
  } catch { /* ignore */ }
}

export function startCommercialTracking(
  user: AuthUser,
  onStatus?: (state: { permission: GeoPermissionState; lastLat?: number; lastLng?: number; lastPositionAt?: number }) => void,
): () => void {
  if (!isPocketBaseConfigured || !pb.authStore.isValid) return () => {};
  const cid = user.companyId ?? user.societeId;
  if (!cid) return () => {};

  let stopped = false;
  let watchId: number | null = null;
  let lastGeoWrite = 0;
  let latestPos: { lat: number; lng: number; accuracy?: number } | null = null;

  const pushPresence = async (forceGeo = false) => {
    if (stopped) return;
    const now = Date.now();
    const canSendGeo = latestPos && (forceGeo || now - lastGeoWrite >= MIN_GEO_WRITE_MS);
    if (canSendGeo && latestPos) {
      lastGeoWrite = now;
      await updateCommercialPresence(user, {
        isOnline: true,
        lat: latestPos.lat,
        lng: latestPos.lng,
        accuracy: latestPos.accuracy ?? null,
      });
    } else {
      await updateCommercialPresence(user, { isOnline: true });
    }
  };

  void pushPresence(false);
  const timer = window.setInterval(() => {
    void pushPresence(false);
  }, HEARTBEAT_MS);

  const startGeoWatch = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      onStatus?.({ permission: 'unavailable' });
      return;
    }
    watchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (stopped) return;
        const { latitude, longitude, accuracy } = pos.coords;
        if (!isValidCoords(latitude, longitude)) return;
        latestPos = { lat: latitude, lng: longitude, accuracy };
        const now = Date.now();
        onStatus?.({ permission: 'granted', lastLat: latitude, lastLng: longitude, lastPositionAt: now });
        if (now - lastGeoWrite >= MIN_GEO_WRITE_MS) {
          void pushPresence(true);
        }
      },
      (err) => {
        if (stopped) return;
        if (err.code === err.PERMISSION_DENIED) {
          onStatus?.({ permission: 'denied' });
        } else {
          onStatus?.({ permission: 'unavailable' });
        }
      },
      { enableHighAccuracy: true, maximumAge: 30_000, timeout: 15_000 },
    );
  };

  if (typeof navigator !== 'undefined' && 'permissions' in navigator && typeof navigator.permissions?.query === 'function') {
    void navigator.permissions
      .query({ name: 'geolocation' as PermissionName })
      .then((res) => {
        if (stopped) return;
        const perm = (res.state as GeoPermissionState) || 'unknown';
        onStatus?.({ permission: perm });
        if (perm === 'granted' || perm === 'prompt') {
          startGeoWatch();
        }
      })
      .catch(() => {
        startGeoWatch();
      });
  } else {
    startGeoWatch();
  }

  const sendKeepaliveOffline = () => {
    if (!cachedMembershipId || !pb.authStore.token) return;
    const base = (pb as any).baseUrl || 'http://127.0.0.1:8090';
    const url = `${base}/api/collections/memberships/records/${encodeURIComponent(cachedMembershipId)}`;
    try {
      void fetch(url, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: pb.authStore.token },
        body: JSON.stringify({ isOnline: false, lastSeenAt: Date.now(), updatedAt: Date.now() }),
        keepalive: true,
      });
    } catch { /* ignore */ }
  };

  window.addEventListener('pagehide', sendKeepaliveOffline);

  return () => {
    stopped = true;
    window.clearInterval(timer);
    window.removeEventListener('pagehide', sendKeepaliveOffline);
    if (watchId != null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchId);
    }
  };
}
