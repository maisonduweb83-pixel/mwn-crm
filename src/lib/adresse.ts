export interface AdresseSuggestion {
  label: string;
  codePostal: string;
  ville: string;
  lat: number;
  lon: number;
}

export async function rechercherAdresse(query: string): Promise<AdresseSuggestion[]> {
  if (query.trim().length < 3) return [];
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=5&countrycodes=fr&q=${encodeURIComponent(query)}`;
    const res = await fetch(url, { headers: { 'Accept-Language': 'fr' } });
    if (!res.ok) return [];
    const data = await res.json();
    return (data ?? []).map((d: any) => ({
      label: d.display_name,
      codePostal: d.address?.postcode ?? '',
      ville: d.address?.city || d.address?.town || d.address?.village || '',
      lat: parseFloat(d.lat),
      lon: parseFloat(d.lon),
    }));
  } catch {
    return [];
  }
}
