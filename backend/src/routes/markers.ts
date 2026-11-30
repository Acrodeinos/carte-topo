import { Hono } from 'hono'
import { z } from 'zod'
import { deleteMarker, listMarkers, upsertMarker } from '../db/markers-repo.js'
import { ApiError } from '../lib/errors.js'
import { DeleteQuery, IdParam, ListQuery, MarkerBody } from './markers-schemas.js'

export interface MarkersDeps {
  listMarkers: typeof listMarkers
  upsertMarker: typeof upsertMarker
  deleteMarker: typeof deleteMarker
}

const defaultDeps: MarkersDeps = { listMarkers, upsertMarker, deleteMarker }

/** Recouvrement du curseur : couvre une transaction commencée avant la lecture, validée après. */
const CURSOR_OVERLAP_MS = 10_000

/** Horodatage client plafonné à maintenant + 5 min (horloge d'appareil déréglée). */
function clampFuture(date: Date): Date {
  const max = Date.now() + 5 * 60_000
  return date.getTime() > max ? new Date(max) : date
}

const conflict = (item: unknown) =>
  new ApiError(409, 'CONFLICT', 'Repère modifié sur un autre appareil.', { item })

/** Routes des repères : synchro paginée, PUT idempotent et DELETE logique avec détection de conflit. */
export function createMarkersRouter(deps: MarkersDeps = defaultDeps): Hono {
  const router = new Hono()

  router.get('/api/markers', async (c) => {
    const q = ListQuery.parse(c.req.query())
    const serverTime = new Date(Date.now() - CURSOR_OVERLAP_MS).toISOString()
    const rows = await deps.listMarkers({ ...q, limit: q.limit + 1 })
    const items = rows.slice(0, q.limit)
    const last = items.at(-1)
    const next = rows.length > q.limit && last ? { since: last.syncedAt.toISOString(), after: last.id } : undefined
    return c.json({ items, serverTime, next })
  })

  router.put('/api/markers/:id', async (c) => {
    const { id } = IdParam.parse(c.req.param())
    const { known, ...body } = MarkerBody.parse(await c.req.json().catch(() => ({})))
    const result = await deps.upsertMarker({ id, ...body, updatedAt: clampFuture(body.updatedAt) }, known)
    if (result.status === 'conflict') throw conflict(result.item)
    return c.json({ item: result.item })
  })

  router.delete('/api/markers/:id', async (c) => {
    const { id } = IdParam.parse(c.req.param())
    const { at, known } = DeleteQuery.parse(c.req.query())
    const result = await deps.deleteMarker(id, clampFuture(at ?? new Date()), known)
    if (result.status === 'conflict') throw conflict(result.item)
    return c.json({ id, deleted: result.status === 'apply', item: result.item })
  })

  return router
}
