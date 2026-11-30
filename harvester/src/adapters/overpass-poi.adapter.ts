import { AdapterError, requireBaseUrl, type BaseAdapter } from '../core/base-adapter.js'
import { fetchJson } from '../core/http-client.js'
import { persistPlaces, type AdapterDeps } from '../core/places.js'
import { CATEGORIES, normalizeOverpass, OverpassSchema } from './overpass-poi.normalize.js'

/**
 * Points d'eau, abris, refuges et sommets d'OpenStreetMap (© contributeurs OSM, ODbL).
 * `externalId` = emprise « sud,ouest,nord,est » en degrés (0,5° maximum par côté).
 */
export const SOURCE = 'osm'
const DEFAULT_URL = 'https://overpass-api.de/api/interpreter'
const TTL_MS = 7 * 24 * 60 * 60 * 1000
const MAX_SPAN = 0.5

export function parseBbox(raw: string): [number, number, number, number] {
  const v = raw.split(',').map((p) => (p.trim() ? Number(p) : NaN))
  const [s, w, n, e] = v
  const valid = v.length === 4 && v.every(Number.isFinite) && s! >= -90 && n! <= 90 && w! >= -180 && e! <= 180
    && n! > s! && e! > w! && n! - s! <= MAX_SPAN && e! - w! <= MAX_SPAN
  if (!valid) throw new AdapterError(`Emprise invalide « ${raw} » (sud,ouest,nord,est ; ${MAX_SPAN}° max)`, 'INVALID_BBOX')
  return [s!, w!, n!, e!]
}

export function buildQuery(bbox: [number, number, number, number]): string {
  const selectors = CATEGORIES.map((c) => `nwr["${c.key}"="${c.value}"](${bbox.join(',')});`).join('')
  return `[out:json][timeout:25];(${selectors});out center 5000;`
}

export function createOverpassAdapter(deps: AdapterDeps = { fetchJson, persist: persistPlaces }): BaseAdapter {
  return {
    name: 'osm-poi',
    // Service public partagé : au plus une requête toutes les 10 s
    rateLimit: { max: 1, durationMs: 10_000 },
    concurrency: 1,

    async execute({ externalId }) {
      const bbox = parseBbox(externalId)
      const url = process.env.HARVESTER_OVERPASS_URL?.trim() ? requireBaseUrl('HARVESTER_OVERPASS_URL') : DEFAULT_URL
      const raw = await deps.fetchJson(url, {
        method: 'POST',
        body: new URLSearchParams({ data: buildQuery(bbox) }).toString(),
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        timeoutMs: 40_000,
      })
      const data = OverpassSchema.parse(raw)
      // Overpass signale ses dépassements dans un 200 : le résultat serait partiel
      if (data.remark?.toLowerCase().includes('error')) {
        throw new AdapterError(`Overpass : ${data.remark}`, 'PARTIAL_RESULT', true)
      }
      await deps.persist({
        source: SOURCE, cacheKey: `${SOURCE}:poi:${bbox.join(',')}`, raw, ttlMs: TTL_MS, places: normalizeOverpass(data),
      })
    },
  }
}
