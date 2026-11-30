import { sql } from 'drizzle-orm'
import { getDb } from '../db/client.js'
import { externalApiCache, locations } from '../db/schema.js'

/** Entité géographique normalisée, identifiée par (source, externalId). */
export interface Place {
  externalId: string
  title: string
  description: string | null
  latitude: number
  longitude: number
}
export interface Harvest {
  source: string
  cacheKey: string
  /** Réponse brute, conservée pour une re-normalisation ultérieure. */
  raw: unknown
  ttlMs: number
  places: Place[]
}

const BATCH = 500

/** Un même identifiant deux fois dans un INSERT ferait échouer `ON CONFLICT` : le dernier gagne. */
export const dedupe = (places: Place[]) => [...new Map(places.map((p) => [p.externalId, p])).values()]

/** Écrit le cache brut et upserte les entités dans une seule transaction (rejouable sans doublon). */
export async function persistPlaces({ source, cacheKey, raw, ttlMs, places }: Harvest): Promise<void> {
  const now = new Date()
  const cached = { payload: raw, fetchedAt: now, expiresAt: new Date(now.getTime() + ttlMs), status: 'success' }
  const unique = dedupe(places)

  await getDb().transaction(async (tx) => {
    await tx.insert(externalApiCache).values({ source, cacheKey, ...cached })
      .onConflictDoUpdate({ target: externalApiCache.cacheKey, set: cached })

    for (let i = 0; i < unique.length; i += BATCH) {
      const rows = unique.slice(i, i + BATCH).map((p) => ({
        source, ...p, updatedAt: now,
        geom: sql`ST_SetSRID(ST_MakePoint(${p.longitude}, ${p.latitude}), 4326)`,
      }))
      await tx.insert(locations).values(rows).onConflictDoUpdate({
        target: [locations.source, locations.externalId],
        set: {
          title: sql`excluded.title`, description: sql`excluded.description`,
          latitude: sql`excluded.latitude`, longitude: sql`excluded.longitude`,
          geom: sql`excluded.geom`, updatedAt: now,
        },
      })
    }
  })
}

export interface AdapterDeps {
  fetchJson: typeof import('./http-client.js').fetchJson
  persist: typeof persistPlaces
}
