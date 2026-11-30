/**
 * Intégration réelle (PostGIS) : lancée par `scripts/smoke-test.sh` dans le conteneur.
 * Vérifie que deux collectes identiques n'ajoutent aucun doublon et mettent à jour les entités.
 */
import assert from 'node:assert/strict'
import { persistPlaces, type Place } from '../../src/core/places.js'
import { closeDb, getSql } from '../../src/db/client.js'

const source = 'integration-test'
const places: Place[] = Array.from({ length: 1_200 }, (_, i) => ({
  externalId: `node/${i}`, title: `Point ${i}`, description: null, latitude: 48 + i / 10_000, longitude: 7.35,
}))
const harvest = (title: string) => persistPlaces({
  source, cacheKey: `${source}:k`, raw: { title }, ttlMs: 1_000,
  places: [...places, { ...places[0]!, title }],
})

try {
  await harvest('première')
  await harvest('seconde')
  const sql = getSql()
  const [count] = await sql`SELECT count(*)::int AS n, count(geom)::int AS g FROM locations WHERE source = ${source}`
  const [row] = await sql`SELECT title, ST_X(geom) AS x FROM locations WHERE source = ${source} AND external_id = 'node/0'`
  const [cache] = await sql`SELECT count(*)::int AS n FROM external_api_cache WHERE source = ${source}`
  assert.deepEqual([count!.n, count!.g, cache!.n], [1_200, 1_200, 1])
  assert.deepEqual([row!.title, row!.x], ['seconde', 7.35])
  await sql`DELETE FROM locations WHERE source = ${source}`
  await sql`DELETE FROM external_api_cache WHERE source = ${source}`
  console.log('✔ upsert idempotent vérifié sur PostGIS')
} finally {
  await closeDb()
}
