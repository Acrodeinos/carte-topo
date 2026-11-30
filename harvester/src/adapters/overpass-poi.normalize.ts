import { z } from 'zod'
import type { Place } from '../core/places.js'

/** Format Overpass (`out center`) et normalisation des points utiles au randonneur. */
export const OverpassSchema = z.object({
  remark: z.string().optional(),
  elements: z.array(z.object({
    type: z.enum(['node', 'way', 'relation']),
    id: z.number().int(),
    lat: z.number().optional(),
    lon: z.number().optional(),
    center: z.object({ lat: z.number(), lon: z.number() }).optional(),
    tags: z.record(z.string(), z.string()).default({}),
  })),
})
export type Overpass = z.infer<typeof OverpassSchema>

export const CATEGORIES = [
  { key: 'amenity', value: 'drinking_water', label: 'Point d’eau potable' },
  { key: 'natural', value: 'spring', label: 'Source' },
  { key: 'tourism', value: 'alpine_hut', label: 'Refuge gardé' },
  { key: 'tourism', value: 'wilderness_hut', label: 'Refuge non gardé' },
  { key: 'amenity', value: 'shelter', label: 'Abri' },
  { key: 'natural', value: 'peak', label: 'Sommet' },
] as const

export function normalizeOverpass({ elements }: Overpass): Place[] {
  return elements.flatMap((e) => {
    const latitude = e.lat ?? e.center?.lat
    const longitude = e.lon ?? e.center?.lon
    const category = CATEGORIES.find((c) => e.tags[c.key] === c.value)
    if (latitude === undefined || longitude === undefined || !category) return []
    if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return []
    const details = [
      category.label,
      e.tags.ele && `alt. ${e.tags.ele} m`,
      e.tags.drinking_water === 'no' && 'eau non potable',
    ].filter(Boolean)
    return [{
      externalId: `${e.type}/${e.id}`,
      title: (e.tags.name?.trim() || category.label).slice(0, 200),
      description: details.join(' · ').slice(0, 500),
      latitude,
      longitude,
    }]
  })
}
