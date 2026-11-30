import { z } from 'zod'

/** Validation des entrées de `/api/markers`. */
const Kind = z.enum(['point', 'rdv', 'obs', 'danger'])
const MAX_KNOWN = 20

const BBox = z
  .string()
  .transform((raw) => raw.split(',').map(Number))
  .pipe(z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90), z.number().min(-180).max(180), z.number().min(-90).max(90)]))

export const ListQuery = z.object({
  bbox: BBox.optional(),
  since: z.coerce.date().optional(),
  after: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).default(200).transform((n) => Math.min(n, 1000)),
})

export const IdParam = z.object({ id: z.uuid() })

export const MarkerBody = z.object({
  legend: z.string().trim().min(1).max(120),
  kind: Kind.default('point'),
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  altitude: z.number().min(-12_000).max(100_000).nullish().transform((v) => v ?? null),
  description: z.string().trim().max(2000).nullish().transform((v) => v || null),
  updatedAt: z.coerce.date(),
  known: z.array(z.coerce.date()).max(MAX_KNOWN).optional(),
})

/** `known` : dates ISO séparées par des virgules (chaîne vide = aucune version connue). */
export const DeleteQuery = z.object({
  at: z.coerce.date().optional(),
  known: z
    .string()
    .max(1000)
    .transform((raw) => raw.split(',').filter(Boolean).map((d) => new Date(d)))
    .pipe(z.array(z.date()).max(MAX_KNOWN))
    .optional(),
})
