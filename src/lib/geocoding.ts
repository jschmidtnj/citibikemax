import type { Place } from '../types';

export const NYC_PRESETS: Place[] = [
  { label: 'Washington Square Park', lat: 40.7308, lng: -73.9973 },
  { label: 'Union Square', lat: 40.7359, lng: -73.9911 },
  { label: 'Grand Central Terminal', lat: 40.7527, lng: -73.9772 },
  { label: 'Central Park South (Columbus Cir)', lat: 40.7681, lng: -73.9819 },
  { label: 'Hudson Yards', lat: 40.7536, lng: -74.0019 },
  { label: 'Financial District (Wall St)', lat: 40.7074, lng: -74.0113 },
  { label: 'Williamsburg (Bedford Ave)', lat: 40.7173, lng: -73.957 },
  { label: 'DUMBO (Brooklyn Bridge Park)', lat: 40.7033, lng: -73.9881 },
  { label: 'Prospect Park (Grand Army Plaza)', lat: 40.6738, lng: -73.97 },
  { label: 'Astoria (Ditmars Blvd)', lat: 40.775, lng: -73.912 },
];

export async function searchNycPlaces(
  query: string,
  signal?: AbortSignal
): Promise<Place[]> {
  const trimmed = query.trim();
  if (!trimmed) return NYC_PRESETS.slice(0, 6);

  const lower = trimmed.toLowerCase();
  const presetMatches = NYC_PRESETS.filter((p) =>
    p.label.toLowerCase().includes(lower)
  );

  try {
    const params = new URLSearchParams({
      q: trimmed,
      lat: '40.7306',
      lon: '-73.9866',
      limit: '6',
      // Bounding box roughly covering NYC + Jersey City / Hoboken Citi Bike coverage
      bbox: '-74.12,40.58,-73.80,40.90',
    });

    const resp = await fetch(`https://photon.komoot.io/api/?${params.toString()}`, {
      signal,
    });
    if (!resp.ok) return presetMatches;

    const json = await resp.json();
    const features = (json?.features ?? []) as Array<{
      geometry?: { coordinates?: [number, number] };
      properties?: {
        name?: string;
        street?: string;
        housenumber?: string;
        district?: string;
        city?: string;
      };
    }>;

    const apiPlaces: Place[] = [];
    for (const f of features) {
      const coords = f.geometry?.coordinates;
      if (!coords || coords.length < 2) continue;
      const p = f.properties ?? {};
      const parts = [
        p.name,
        p.housenumber && p.street ? `${p.housenumber} ${p.street}` : p.street,
        p.district || p.city,
      ].filter(Boolean);
      const label = Array.from(new Set(parts)).join(', ');
      if (!label) continue;
      apiPlaces.push({
        label,
        lng: coords[0],
        lat: coords[1],
      });
    }

    // Merge presets first if they match, deduplicating by label
    const seen = new Set<string>();
    const combined: Place[] = [];
    for (const item of [...presetMatches, ...apiPlaces]) {
      const key = item.label.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      combined.push(item);
    }
    return combined.slice(0, 6);
  } catch {
    return presetMatches;
  }
}
