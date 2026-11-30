import { Hono } from 'hono'
import { z } from 'zod'
import { deleteMarker, listMarkers, upsertMarker } from '../db/markers-repo.js'
import { ApiError } from '../lib/errors.js'

const Kind = z.enum(['point', 'rdv', 'obs', 'danger'])

const BBox = z
  .string()
  .transform((raw) => raw.split(',').map(Number))
  .pipe(z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90), z.number().min(-180).max(180), z.number().min(-90).max(90)]))

const ListQuery = z.object({
  bbox: BBox.optional(),
  since: z.coerce.date().optional(),
  limit: z.coerce.number().int().min(1).default(200).transform((n) => Math.min(n, 1000)),
})

const IdParam = z.object({ id: z.uuid() })

const MarkerBody = z.object({
  legend: z.string().trim().min(1).max(120),
  kind: Kind.default('point'),
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  altitude: z.number().min(-12_000).max(100_000).nullish().transform((v) => v ?? null),
  description: z.string().trim().max(2000).nullish().transform((v) => v || null),
  updatedAt: z.coerce.date(),
})

const DeleteQuery = z.object({ at: z.coerce.date().optional() })

export interface MarkersDeps {
  listMarkers: typeof listMarkers
  upsertMarker: typeof upsertMarker
  deleteMarker: typeof deleteMarker
}

const defaultDeps: MarkersDeps = { listMarkers, upsertMarker, deleteMarker }

/** Horodatage client plafonné à maintenant + 5 min (horloge d'appareil déréglée). */
function clampFuture(date: Date): Date {
  const max = Date.now() + 5 * 60_000
  return date.getTime() > max ? new Date(max) : date
}

/** Routes des repères : lecture par emprise/synchro, création-modification idempotente (PUT), suppression logique. */
export function createMarkersRouter(deps: MarkersDeps = defaultDeps): Hono {
  const router = new Hono()

  router.get('/api/markers', async (c) => {
    const q = ListQuery.parse(c.req.query())
    const items = await deps.listMarkers({ bbox: q.bbox as [number, number, number, number] | undefined, since: q.since, limit: q.limit })
    return c.json({ items, serverTime: new Date().toISOString() })
  })

  router.put('/api/markers/:id', async (c) => {
    const { id } = IdParam.parse(c.req.param())
    const body = MarkerBody.parse(await c.req.json().catch(() => ({})))
    const item = await deps.upsertMarker({ id, ...body, updatedAt: clampFuture(body.updatedAt) })
    if (!item) throw new ApiError(500, 'MARKER_NOT_SAVED', 'Repère non enregistré.')
    return c.json({ item })
  })

  router.delete('/api/markers/:id', async (c) => {
    const { id } = IdParam.parse(c.req.param())
    const { at } = DeleteQuery.parse(c.req.query())
    const deleted = await deps.deleteMarker(id, clampFuture(at ?? new Date()))
    return c.json({ id, deleted })
  })

  return router
}
