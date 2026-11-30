import { and, asc, gt, isNull, sql, type SQL } from 'drizzle-orm'
import { getDb } from './client.js'
import { markers } from './schema.js'

export type MarkerKind = 'point' | 'rdv' | 'obs' | 'danger'

export interface MarkerInput {
  id: string
  legend: string
  kind: MarkerKind
  latitude: number
  longitude: number
  altitude?: number | null
  description?: string | null
  /** Horodatage de la modification côté appareil (dernière écriture gagnante). */
  updatedAt: Date
}

export interface MarkersFilter {
  /** [ouest, sud, est, nord] en WGS 84 */
  bbox?: [number, number, number, number]
  /** Synchronisation incrémentale : renvoie aussi les repères supprimés depuis cette date. */
  since?: Date
  limit: number
}

const columns = {
  id: markers.id,
  legend: markers.legend,
  kind: markers.kind,
  latitude: markers.latitude,
  longitude: markers.longitude,
  altitude: markers.altitude,
  description: markers.description,
  updatedAt: markers.updatedAt,
  deletedAt: markers.deletedAt,
}

/** Liste les repères (filtre emprise PostGIS + synchro incrémentale), tri par date de modification. */
export async function listMarkers(filter: MarkersFilter) {
  const conditions: SQL[] = []
  if (filter.since) conditions.push(gt(markers.updatedAt, filter.since))
  else conditions.push(isNull(markers.deletedAt))
  if (filter.bbox) {
    const [w, s, e, n] = filter.bbox
    conditions.push(sql`${markers.geom} && ST_MakeEnvelope(${w}, ${s}, ${e}, ${n}, 4326)`)
  }
  return getDb()
    .select(columns)
    .from(markers)
    .where(and(...conditions))
    .orderBy(asc(markers.updatedAt))
    .limit(filter.limit)
}

/**
 * Crée ou met à jour un repère de façon idempotente (ON CONFLICT DO UPDATE).
 * Conflit : la version la plus récente gagne ; une écriture plus ancienne est ignorée.
 * Renvoie l'état serveur final (éventuellement la version serveur plus récente).
 */
export async function upsertMarker(m: MarkerInput) {
  const point = sql`ST_SetSRID(ST_MakePoint(${m.longitude}, ${m.latitude}), 4326)`
  await getDb()
    .insert(markers)
    .values({ ...m, geom: point, deletedAt: null })
    .onConflictDoUpdate({
      target: markers.id,
      set: {
        legend: sql`excluded.legend`,
        kind: sql`excluded.kind`,
        latitude: sql`excluded.latitude`,
        longitude: sql`excluded.longitude`,
        altitude: sql`excluded.altitude`,
        description: sql`excluded.description`,
        geom: sql`excluded.geom`,
        updatedAt: sql`excluded.updated_at`,
        deletedAt: sql`NULL`,
      },
      setWhere: sql`excluded.updated_at > ${markers.updatedAt}`,
    })
  const [row] = await getDb().select(columns).from(markers).where(sql`${markers.id} = ${m.id}`).limit(1)
  return row ?? null
}

/** Suppression logique, idempotente ; ignorée si le repère a été modifié plus récemment ailleurs. */
export async function deleteMarker(id: string, at: Date): Promise<boolean> {
  const rows = await getDb()
    .update(markers)
    .set({ deletedAt: at, updatedAt: at })
    .where(and(sql`${markers.id} = ${id}`, sql`${markers.updatedAt} < ${at}`))
    .returning({ id: markers.id })
  return rows.length > 0
}
