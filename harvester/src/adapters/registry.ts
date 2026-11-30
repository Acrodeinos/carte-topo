import type { BaseAdapter } from '../core/base-adapter.js'
import { createDatagouvAdapter } from './datagouv.adapter.js'
import { examplePhotoAdapter } from './example-photo.adapter.js'
import { exampleAdapter } from './example.adapter.js'
import { createOverpassAdapter } from './overpass-poi.adapter.js'

/** Adaptateurs actifs : chacun s'active par une variable d'environnement serveur (`=1`). */
export function enabledAdapters(env: Record<string, string | undefined> = process.env): BaseAdapter[] {
  return [
    ...(env.HARVESTER_ENABLE_OSM === '1' ? [createOverpassAdapter()] : []),
    ...(env.HARVESTER_ENABLE_DATAGOUV === '1' ? [createDatagouvAdapter()] : []),
    ...(env.HARVESTER_ENABLE_EXAMPLE === '1' ? [exampleAdapter, examplePhotoAdapter] : []),
  ]
}
