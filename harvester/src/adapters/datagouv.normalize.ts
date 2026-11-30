import { createHash } from 'node:crypto'
import { z } from 'zod'
import type { Place } from '../core/places.js'

/** Lecture tolérante d'un GeoJSON quelconque : seuls les points en WGS 84 sont retenus. */
export const GeoJsonSchema = z.object({
  type: z.literal('FeatureCollection'),
  features: z.array(z.unknown()),
})

const Feature = z.object({
  id: z.union([z.string(), z.number()]).optional(),
  geometry: z.object({ type: z.enum(['Point', 'MultiPoint']), coordinates: z.array(z.unknown()) }),
  properties: z.record(z.string(), z.unknown()).nullish(),
})
const Position = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)], z.unknown())

export const MAX_FEATURES = 20_000
const ID_KEYS = ['id', 'ID', 'ogc_fid', 'gid', 'fid', 'objectid', 'OBJECTID']
const TITLE_KEYS = ['name', 'nom', 'title', 'titre', 'libelle', 'adresse']

const scalar = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '')
const first = (props: Record<string, unknown>, keys: string[]) =>
  keys.map((k) => scalar(props[k])).find(Boolean)

export function normalizeFeatures(resourceId: string, features: unknown[], fallbackTitle: string): Place[] {
  return features.slice(0, MAX_FEATURES).flatMap((raw) => {
    const feature = Feature.safeParse(raw)
    if (!feature.success) return []
    const { id, geometry, properties } = feature.data
    const position = Position.safeParse(geometry.type === 'Point' ? geometry.coordinates : geometry.coordinates[0])
    if (!position.success) return []
    const [longitude, latitude] = position.data
    const props = properties ?? {}
    // Identifiant stable : celui du jeu de données, sinon une empreinte du contenu
    const key = scalar(id) || first(props, ID_KEYS)
      || createHash('sha1').update(JSON.stringify([longitude, latitude, props])).digest('hex')
    const description = Object.entries(props)
      .filter(([, v]) => scalar(v)).map(([k, v]) => `${k} : ${scalar(v)}`).join(' · ')
    return [{
      externalId: `${resourceId}:${key}`.slice(0, 256),
      title: (first(props, TITLE_KEYS) || fallbackTitle).slice(0, 200),
      description: description.slice(0, 500) || null,
      latitude,
      longitude,
    }]
  })
}
