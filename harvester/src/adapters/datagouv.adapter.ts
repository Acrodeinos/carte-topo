import { z } from 'zod'
import { AdapterError, requireBaseUrl, type BaseAdapter } from '../core/base-adapter.js'
import { fetchJson } from '../core/http-client.js'
import { persistPlaces, type AdapterDeps } from '../core/places.js'
import { isPublicHttpsUrl } from '../core/public-url.js'
import { GeoJsonSchema, normalizeFeatures } from './datagouv.normalize.js'

/**
 * Connecteur générique data.gouv.fr : `externalId` = identifiant d'une ressource GeoJSON.
 * La licence est propre à chaque jeu de données (voir sa page).
 */
export const SOURCE = 'datagouv'
const DEFAULT_URL = 'https://www.data.gouv.fr'
const TTL_MS = 24 * 60 * 60 * 1000
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

const ResourceSchema = z.object({
  dataset_id: z.string().nullish(),
  resource: z.object({ url: z.string(), format: z.string().nullish(), title: z.string().nullish() }),
})

export function createDatagouvAdapter(deps: AdapterDeps = { fetchJson, persist: persistPlaces }): BaseAdapter {
  return {
    name: 'datagouv',
    rateLimit: { max: 2, durationMs: 1_000 },
    concurrency: 1,

    async execute({ externalId }) {
      if (!UUID.test(externalId)) throw new AdapterError(`Identifiant de ressource invalide : ${externalId}`, 'INVALID_ID')
      const base = process.env.HARVESTER_DATAGOUV_URL?.trim() ? requireBaseUrl('HARVESTER_DATAGOUV_URL') : DEFAULT_URL
      const meta = ResourceSchema.parse(await deps.fetchJson(`${base}/api/2/datasets/resources/${externalId}/`))
      const { url, format, title } = meta.resource
      if (!/json/i.test(format ?? '')) throw new AdapterError(`Format non pris en charge : ${format ?? '?'}`, 'BAD_FORMAT')
      // L'URL vient d'un tiers : jamais d'adresse interne
      if (!isPublicHttpsUrl(url)) throw new AdapterError(`URL de ressource refusée : ${url}`, 'BLOCKED_URL')

      const data = GeoJsonSchema.parse(await deps.fetchJson(url, { timeoutMs: 40_000, allowUrl: isPublicHttpsUrl }))
      const places = normalizeFeatures(externalId.toLowerCase(), data.features, title || 'Point')
      if (data.features.length > 0 && places.length === 0) {
        throw new AdapterError('Aucun point WGS 84 exploitable dans la ressource', 'NO_POINTS')
      }
      await deps.persist({
        source: SOURCE, cacheKey: `${SOURCE}:${externalId.toLowerCase()}`,
        raw: { meta, geojson: data }, ttlMs: TTL_MS, places,
      })
    },
  }
}
