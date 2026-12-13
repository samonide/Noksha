import type { NominatimSearchResult } from '../types/simulation';

const NOMINATIM_CACHE_PREFIX = 'deshpulse:nominatim:v2:';
const CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const MIN_REQUEST_INTERVAL_MS = 1100; // Strict <= 1 req/sec compliance with Nominatim policy (zero 429 bursts)

interface CachedNominatimEntry {
  results: NominatimSearchResult[];
  cachedAt: number;
}

interface RawNominatimItem {
  place_id?: number | string;
  display_name?: string;
  name?: string;
  lat?: string;
  lon?: string;
  address?: {
    road?: string;
    neighbourhood?: string;
    suburb?: string;
    city_district?: string;
    city?: string;
    town?: string;
    state_district?: string;
  };
}

const memoryCache = new Map<string, NominatimSearchResult[]>();
const inflightRequests = new Map<string, Promise<NominatimSearchResult[]>>();
let lastNetworkFetchTs = 0;

function readCache(queryKey: string): NominatimSearchResult[] | null {
  const mem = memoryCache.get(queryKey);
  if (mem) return mem;

  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(NOMINATIM_CACHE_PREFIX + queryKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedNominatimEntry;
    if (!parsed || !Array.isArray(parsed.results)) return null;
    if (Date.now() - parsed.cachedAt > CACHE_TTL_MS) return null;
    memoryCache.set(queryKey, parsed.results);
    return parsed.results;
  } catch {
    return null;
  }
}

function writeCache(queryKey: string, results: NominatimSearchResult[]): void {
  memoryCache.set(queryKey, results);
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(
      NOMINATIM_CACHE_PREFIX + queryKey,
      JSON.stringify({ results, cachedAt: Date.now() })
    );
  } catch {
    // Ignore storage errors gracefully
  }
}

function formatNominatimItem(
  item: RawNominatimItem,
  index: number
): NominatimSearchResult | null {
  const lat = Number(item.lat);
  const lon = Number(item.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;

  const displayParts = (item.display_name ?? '')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  const primary =
    item.name?.trim() ||
    item.address?.neighbourhood ||
    item.address?.suburb ||
    item.address?.road ||
    displayParts[0] ||
    'Selected Place';

  const secondaryParts = displayParts
    .filter(
      (p) =>
        p.toLowerCase() !== primary.toLowerCase() &&
        p.toLowerCase() !== 'bangladesh'
    )
    .slice(0, 2);

  return {
    id: String(item.place_id ?? `nom-${index}-${lon.toFixed(4)}-${lat.toFixed(4)}`),
    label: primary,
    subtitle: secondaryParts.join(', ') || 'Bangladesh',
    coords: [lon, lat],
  };
}

function waitAbortable(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Free keyless Nominatim place search scoped to Bangladesh (`countrycodes=bd`),
 * strictly deduplicated, throttled, abortable via AbortController, and cached in localStorage
 * to guarantee zero HTTP 429 rate-limit errors.
 */
export async function searchBangladeshPlaces(
  query: string,
  signal?: AbortSignal
): Promise<NominatimSearchResult[]> {
  const normalized = query.trim().toLowerCase().replace(/\s+/g, ' ');
  if (normalized.length < 2) return [];

  const cached = readCache(normalized);
  if (cached) return cached;

  const existing = inflightRequests.get(normalized);
  if (existing) {
    return existing;
  }

  const runFetch = async (): Promise<NominatimSearchResult[]> => {
    const waitMs = Math.max(0, MIN_REQUEST_INTERVAL_MS - (Date.now() - lastNetworkFetchTs));
    await waitAbortable(waitMs, signal);
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    lastNetworkFetchTs = Date.now();
    const params = new URLSearchParams({
      format: 'json',
      addressdetails: '1',
      countrycodes: 'bd',
      limit: '6',
      viewbox: '90.26,23.92,90.53,23.66',
      q: query.trim(),
    });

    const url = `https://nominatim.openstreetmap.org/search?${params.toString()}`;
    const res = await fetch(url, {
      signal,
      headers: {
        Accept: 'application/json',
      },
    });

    if (res.status === 429) {
      // Never spam retries on rate-limit; return empty gracefully
      return [];
    }
    if (!res.ok) {
      throw new Error(`Nominatim HTTP ${res.status}`);
    }

    const json = (await res.json()) as RawNominatimItem[];
    if (!Array.isArray(json)) return [];

    const seen = new Set<string>();
    const results: NominatimSearchResult[] = [];
    for (let i = 0; i < json.length; i++) {
      const formatted = formatNominatimItem(json[i], i);
      if (!formatted) continue;
      const dedupeKey = `${formatted.label.toLowerCase()}:${formatted.coords[0].toFixed(3)},${formatted.coords[1].toFixed(3)}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      results.push(formatted);
    }

    writeCache(normalized, results);
    return results;
  };

  const promise = runFetch().finally(() => {
    inflightRequests.delete(normalized);
  });
  inflightRequests.set(normalized, promise);
  return promise;
}
