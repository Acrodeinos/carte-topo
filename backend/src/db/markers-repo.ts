import { and, asc, eq, gt, isNull, or, sql, type SQL } from 'drizzle-orm'
import { decideDelete, decidePut, nextVersion, type Decision } from '../lib/marker-conflicts.js'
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
  /** Horodatage de la modification côté appareil (version du repère). */
  updatedAt: Date
}

export interface MarkersFilter {
  /** [ouest, sud, est, nord] en WGS 84 */
  bbox?: [number, number, number, number]
  /** Synchronisation incrémentale (heure serveur) : renvoie aussi les suppressions. */
  since?: Date
  /** Départage les écritures de même heure entre deux pages. */
  after?: string
  limit: number
}

const columns = {
  id: markers.id, legend: markers.legend, kind: markers.kind,
  latitude: markers.latitude, longitude: markers.longitude,
  altitude: markers.altitude, description: markers.description,
  updatedAt: markers.updatedAt, deletedAt: markers.deletedAt, syncedAt: markers.syncedAt,
}

/** Liste les repères (emprise PostGIS + curseur de synchro), dans l'ordre des écritures serveur. */
export async function listMarkers({ bbox, since, after, limit }: MarkersFilter) {
  const conditions: (SQL | undefined)[] = []
  if (!since) conditions.push(isNull(markers.deletedAt))
  else if (!after) conditions.push(gt(markers.syncedAt, since))
  else conditions.push(or(gt(markers.syncedAt, since), and(eq(markers.syncedAt, since), gt(markers.id, after))))
  if (bbox) {
    const [w, s, e, n] = bbox
    conditions.push(sql`${markers.geom} && ST_MakeEnvelope(${w}, ${s}, ${e}, ${n}, 4326)`)
  }
  return getDb().select(columns).from(markers).where(and(...conditions))
    .orderBy(asc(markers.syncedAt), asc(markers.id)).limit(limit)
}

const point = (m: MarkerInput) => sql`ST_SetSRID(ST_MakePoint(${m.longitude}, ${m.latitude}), 4326)`

/** Création ou modification transactionnelle : la ligne est verrouillée le temps de décider. */
export async function upsertMarker(m: MarkerInput, known?: Date[]) {
  return getDb().transaction(async (tx) => {
    const [created] = await tx.insert(markers).values({ ...m, geom: point(m), syncedAt: new Date() })
      .onConflictDoNothing().returning(columns)
    if (created) return { status: 'apply' as Decision, item: created }
    const [current] = await tx.select(columns).from(markers).where(eq(markers.id, m.id)).for('update')
    if (!current) throw new Error('Repère introuvable après conflit d’insertion.')
    const status = decidePut(current, m, known)
    if (status !== 'apply') return { status, item: current }
    const [item] = await tx.update(markers)
      .set({ ...m, geom: point(m), updatedAt: nextVersion(current.updatedAt, m.updatedAt), deletedAt: null, syncedAt: new Date() })
      .where(eq(markers.id, m.id)).returning(columns)
    return { status, item: item! }
  })
}

/** Suppression logique, idempotente, refusée si le repère a changé ailleurs entre-temps. */
export async function deleteMarker(id: string, at: Date, known?: Date[]) {
  return getDb().transaction(async (tx) => {
    const [current] = await tx.select(columns).from(markers).where(eq(markers.id, id)).for('update')
    const status = decideDelete(current, at, known)
    if (status !== 'apply' || !current) return { status, item: current ?? null }
    const version = nextVersion(current.updatedAt, at)
    const [item] = await tx.update(markers).set({ deletedAt: version, updatedAt: version, syncedAt: new Date() })
      .where(eq(markers.id, id)).returning(columns)
    return { status, item: item ?? null }
  })
}
