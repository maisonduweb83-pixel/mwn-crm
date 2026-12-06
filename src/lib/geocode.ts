export function isValidCoords(lat: unknown, lng: unknown): lat is number {
  if (typeof lat !== 'number' || typeof lng !== 'number') return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (Math.abs(lat) < 0.0001 && Math.abs(lng) < 0.0001) return false;
  return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

export function normalizeCoords(lat: unknown, lng: unknown): { lat: number | null; lng: number | null } {
  const nLat = typeof lat === 'number' ? lat : (lat != null && lat !== '' ? Number(lat) : NaN);
  const nLng = typeof lng === 'number' ? lng : (lng != null && lng !== '' ? Number(lng) : NaN);
  if (isValidCoords(nLat, nLng)) return { lat: nLat, lng: nLng };
  return { lat: null, lng: null };
}

export async function geocodeAddress(address: string): Promise<{ lat: number; lng: number } | null> {
  const q = (address || '').trim();
  if (q.length < 5) return null;
  const key = `mdwn.geocode.${q.toLowerCase()}`;
  try {
    const cached = sessionStorage.getItem(key);
    if (cached) {
      const v = JSON.parse(cached);
      if (isValidCoords(v?.lat, v?.lng)) return { lat: v.lat, lng: v.lng };
    }
  } catch { /* ignore */ }

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=fr&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const data = await res.json();
    const hit = Array.isArray(data) ? data[0] : null;
    const lat = Number(hit?.lat);
    const lng = Number(hit?.lon);
    if (!isValidCoords(lat, lng)) return null;
    const out = { lat, lng };
    try { sessionStorage.setItem(key, JSON.stringify(out)); } catch { /* ignore */ }
    return out;
  } catch {
    return null;
  }
}
