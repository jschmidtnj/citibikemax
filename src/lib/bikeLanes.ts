export type BikeLaneGeoJson = {
  type: 'FeatureCollection';
  features: Array<{
    type: 'Feature';
    geometry: {
      type: string;
      coordinates: unknown;
    };
    properties: {
      facilitycl?: string;
      street?: string;
      status?: string;
      [key: string]: unknown;
    };
  }>;
};

const NYC_BIKE_ROUTE_ENDPOINTS = [
  'https://data.cityofnewyork.us/resource/mzxg-pwib.geojson?$select=the_geom,facilitycl,street,status&$where=status=%27Current%27&$limit=35000',
  'https://data.cityofnewyork.us/resource/7vsa-caz7.geojson?$select=the_geom,facilitycl,street,status&$where=status=%27Current%27&$limit=35000',
];

let cachedBikeLanes: BikeLaneGeoJson | null = null;
let inflightPromise: Promise<BikeLaneGeoJson | null> | null = null;

export async function fetchNycBikeLanes(): Promise<BikeLaneGeoJson | null> {
  if (cachedBikeLanes) return cachedBikeLanes;
  if (inflightPromise) return inflightPromise;

  inflightPromise = (async () => {
    for (const url of NYC_BIKE_ROUTE_ENDPOINTS) {
      try {
        const resp = await fetch(url);
        if (!resp.ok) continue;
        const json = (await resp.json()) as BikeLaneGeoJson;
        if (json?.type === 'FeatureCollection' && Array.isArray(json.features) && json.features.length > 0) {
          cachedBikeLanes = json;
          return json;
        }
      } catch {
        // Try fallback endpoint
      }
    }
    return null;
  })();

  const result = await inflightPromise;
  inflightPromise = null;
  return result;
}
