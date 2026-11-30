import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
import { createDatagouvAdapter } from '../src/adapters/datagouv.adapter.js'
import { buildQuery, createOverpassAdapter, parseBbox } from '../src/adapters/overpass-poi.adapter.js'
import { enabledAdapters } from '../src/adapters/registry.js'
import { AdapterError } from '../src/core/base-adapter.js'
import { DEFAULT_USER_AGENT, fetchJson, HttpError } from '../src/core/http-client.js'
import { dedupe, type Harvest } from '../src/core/places.js'
import { isPublicHttpsUrl } from '../src/core/public-url.js'

const originalFetch = globalThis.fetch
afterEach(() => { globalThis.fetch = originalFetch })

const json = (body: unknown, init?: ResponseInit) => new Response(JSON.stringify(body), init)
const fast = { attempts: 3, baseDelayMs: 1 }

/** Vrai client HTTP sur un réseau simulé, persistance capturée. */
function deps(responses: (url: string, init?: RequestInit) => Response) {
  const saved: Harvest[] = []
  globalThis.fetch = async (input, init) => responses(String(input), init)
  return { saved, deps: { fetchJson: (<T>(u: string, o = {}) => fetchJson<T>(u, { ...o, ...fast })), persist: async (h: Harvest) => { saved.push(h) } } }
}

describe('résilience HTTP', () => {
  it('respecte Retry-After sur un 503, s’identifie et poste le corps demandé', async () => {
    const seen: RequestInit[] = []
    let calls = 0
    globalThis.fetch = async (_url, init) => {
      seen.push(init!)
      calls += 1
      return calls === 1 ? new Response('', { status: 503, headers: { 'retry-after': '0.05' } }) : json({ ok: 1 })
    }
    const start = Date.now()
    assert.deepEqual(await fetchJson('https://api.example.org', { method: 'POST', body: 'a=1', attempts: 2, baseDelayMs: 20_000 }), { ok: 1 })
    assert.ok(Date.now() - start >= 45 && Date.now() - start < 5_000)
    assert.equal(new Headers(seen[0]!.headers).get('user-agent'), DEFAULT_USER_AGENT)
    assert.deepEqual([seen[0]!.method, seen[0]!.body], ['POST', 'a=1'])
  })

  it('abandonne après les tentatives et refuse les réponses trop grosses', async () => {
    globalThis.fetch = async () => new Response('', { status: 503 })
    await assert.rejects(fetchJson('https://api.example.org', fast), (e: unknown) => e instanceof HttpError && e.status === 503)
    globalThis.fetch = async () => json({ a: 'x'.repeat(100) })
    await assert.rejects(fetchJson('https://api.example.org', { maxBytes: 10 }), /volumineuse/)
  })
})

describe('adaptateur OpenStreetMap', () => {
  const OSM = { elements: [
    { type: 'node', id: 1, lat: 48.07, lon: 7.35, tags: { amenity: 'drinking_water' } },
    { type: 'way', id: 2, center: { lat: 48.08, lon: 7.36 }, tags: { tourism: 'wilderness_hut', name: 'Refuge X', ele: '980' } },
    { type: 'node', id: 3, lat: 48, lon: 7, tags: { shop: 'bakery' } },
  ] }

  it('valide l’emprise et construit la requête', () => {
    assert.deepEqual(parseBbox('48.0, 7.3,48.1,7.4'), [48, 7.3, 48.1, 7.4])
    for (const bad of ['', '1,2,3', '48,7,47,8', '48,7,49,8', 'a,b,c,d', '48,,48.1,7.4']) {
      assert.throws(() => parseBbox(bad), AdapterError, bad)
    }
    assert.match(buildQuery([48, 7.3, 48.1, 7.4]), /nwr\["natural"="peak"\]\(48,7\.3,48\.1,7\.4\);/)
  })

  it('normalise après un 502 puis persiste une fois', async () => {
    let calls = 0
    const t = deps(() => ((calls += 1) === 1 ? new Response('busy', { status: 502 }) : json(OSM)))
    await createOverpassAdapter(t.deps).execute({ externalId: '48,7.3,48.1,7.4' })
    assert.equal(t.saved.length, 1)
    assert.deepEqual(t.saved[0]!.places.map((p) => [p.externalId, p.title]), [['node/1', 'Point d’eau potable'], ['way/2', 'Refuge X']])
    assert.equal(t.saved[0]!.places[1]!.description, 'Refuge non gardé · alt. 980 m')
    assert.equal(t.saved[0]!.cacheKey, 'osm:poi:48,7.3,48.1,7.4')
  })

  it('429 remonté pour geler la file ; résultat partiel réessayable', async () => {
    const limited = deps(() => new Response('', { status: 429, headers: { 'retry-after': '30' } }))
    await assert.rejects(createOverpassAdapter(limited.deps).execute({ externalId: '48,7.3,48.1,7.4' }),
      (e: unknown) => e instanceof HttpError && e.status === 429 && e.retryAfterMs === 30_000)
    const partial = deps(() => json({ elements: [], remark: 'runtime error: Query timed out' }))
    await assert.rejects(createOverpassAdapter(partial.deps).execute({ externalId: '48,7.3,48.1,7.4' }),
      (e: unknown) => e instanceof AdapterError && e.retryable)
    assert.equal(partial.saved.length + limited.saved.length, 0)
  })
})

describe('adaptateur data.gouv.fr', () => {
  const RID = 'daf6f33a-0add-4d98-aa74-3f38300cd0dd'
  const meta = (url: string, format = 'geojson') => ({ dataset_id: 'd', resource: { url, format, title: 'Fontaines' } })
  const point = (props: object, c = [-1.47, 43.49]) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: c }, properties: props })
  const world = (features: unknown[], url = 'https://data.example.org/f.geojson') =>
    deps((u) => json(u.includes('/api/2/') ? meta(url) : { type: 'FeatureCollection', features }))

  it('lit les points, avec des identifiants stables d’une collecte à l’autre', async () => {
    const features = [point({ ogc_fid: 57, adresse: 'MEDIATHEQUE' }), point({ libre: 'a' }), point({}, [654000, 6800000]), { bad: 1 }]
    const t = world(features)
    const adapter = createDatagouvAdapter(t.deps)
    await adapter.execute({ externalId: RID })
    await adapter.execute({ externalId: RID })
    const [a, b] = t.saved
    assert.equal(a!.places.length, 2)
    assert.deepEqual([a!.places[0]!.externalId, a!.places[0]!.title], [`${RID}:57`, 'MEDIATHEQUE'])
    assert.equal(a!.places[1]!.title, 'Fontaines')
    assert.deepEqual(a!.places, b!.places)
    assert.equal(dedupe([...a!.places, ...b!.places]).length, 2)
  })

  it('refuse les identifiants, formats, URL internes et jeux sans point', async () => {
    const run = (t: ReturnType<typeof deps>, id = RID) => createDatagouvAdapter(t.deps).execute({ externalId: id })
    const code = (c: string) => (e: unknown) => e instanceof AdapterError && e.code === c
    await assert.rejects(run(world([]), '../x'), code('INVALID_ID'))
    await assert.rejects(run(deps(() => json(meta('https://a.fr/x.zip', 'zip')))), code('BAD_FORMAT'))
    await assert.rejects(run(world([], 'http://169.254.169.254/latest')), code('BLOCKED_URL'))
    await assert.rejects(run(world([point({}, [900000, 1])])), code('NO_POINTS'))
    for (const bad of ['https://127.0.0.1/', 'https://[::1]/', 'https://redis/', 'https://db.internal/', 'ftp://a.fr/', 'x']) {
      assert.equal(isPublicHttpsUrl(bad), false, bad)
    }
    assert.equal(isPublicHttpsUrl('https://www.bayonne.fr/a.geojson'), true)
  })
})

describe('registre', () => {
  it('n’active que les adaptateurs demandés', () => {
    assert.deepEqual(enabledAdapters({}), [])
    assert.deepEqual(enabledAdapters({ HARVESTER_ENABLE_OSM: '1', HARVESTER_ENABLE_DATAGOUV: '1' }).map((a) => a.name), ['osm-poi', 'datagouv'])
  })
})
