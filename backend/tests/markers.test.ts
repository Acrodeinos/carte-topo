import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createApp } from '../src/app.js'
import type { MarkerInput, MarkersFilter } from '../src/db/markers-repo.js'
import type { Decision } from '../src/lib/marker-conflicts.js'
import type { MarkersDeps } from '../src/routes/markers.js'

const ID = '2b1f6f0e-7c1a-4d0e-9a51-8f7f4c2a1d33'
interface Capture { filter?: MarkersFilter; input?: MarkerInput; known?: Date[]; deletedAt?: Date }

const row = (id: string, second = 0) => ({
  id, legend: 'x', kind: 'point', latitude: 1, longitude: 1, altitude: null, description: null,
  updatedAt: new Date(0), deletedAt: null, syncedAt: new Date(Date.UTC(2026, 0, 1, 0, 0, second)),
})

function fakeDeps(capture: Capture, status: Decision = 'apply', rows = [] as ReturnType<typeof row>[]): MarkersDeps {
  return {
    listMarkers: async (filter) => { capture.filter = filter; return rows.slice(0, filter.limit) },
    upsertMarker: async (input, known) => { capture.input = input; capture.known = known; return { status, item: row(input.id) } },
    deleteMarker: async (id, at, known) => { capture.deletedAt = at; capture.known = known; return { status, item: row(id) } },
  }
}

const put = (app: ReturnType<typeof createApp>, id: string, body: unknown) =>
  app.request(`/api/markers/${id}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
const BODY = { legend: 'x', latitude: 1, longitude: 1, updatedAt: '2026-01-01' }

describe('API repères', () => {
  it('lit les repères par emprise et plafonne limit à 1000', async () => {
    const cap: Capture = {}
    const app = createApp({ markers: fakeDeps(cap) })
    const res = await app.request('/api/markers?bbox=7.3,48.0,7.4,48.1&limit=5000')
    assert.equal(res.status, 200)
    assert.deepEqual(cap.filter?.bbox, [7.3, 48.0, 7.4, 48.1])
    assert.equal(cap.filter?.limit, 1001)
    assert.equal((await app.request('/api/markers?bbox=1,2,3')).status, 400)
    assert.equal((await app.request('/api/markers?bbox=1,2,3,abc')).status, 400)
    assert.equal((await app.request('/api/markers?after=zzz')).status, 400)
  })

  it('pagine avec un curseur (heure serveur, id) sans perdre de ligne', async () => {
    const rows = [row('a', 1), row('b', 2), row('c', 3)]
    const app = createApp({ markers: fakeDeps({}, 'apply', rows) })
    const page = await (await app.request('/api/markers?limit=2')).json()
    assert.equal(page.items.length, 2)
    assert.deepEqual(page.next, { since: '2026-01-01T00:00:02.000Z', after: 'b' })
    assert.ok(Date.parse(page.serverTime) <= Date.now() - 9_000)
    const all = await (await app.request('/api/markers?limit=3')).json()
    assert.equal(all.next, undefined)
  })

  it('PUT valide la légende, le type, les coordonnées et l’UUID', async () => {
    const cap: Capture = {}
    const app = createApp({ markers: fakeDeps(cap) })
    const ok = await put(app, ID, { ...BODY, legend: '  Gué  ', kind: 'rdv', known: ['2025-12-31T00:00:00Z'] })
    assert.equal(ok.status, 200)
    assert.equal(cap.input?.legend, 'Gué')
    assert.equal(cap.input?.kind, 'rdv')
    assert.equal(cap.known?.length, 1)
    assert.equal((await put(app, 'pas-un-uuid', BODY)).status, 400)
    for (const bad of [{ legend: '' }, { kind: 'pont' }, { latitude: 95 }, { known: ['hier'] }]) {
      assert.equal((await put(app, ID, { ...BODY, ...bad })).status, 400, JSON.stringify(bad))
    }
  })

  it('conserve altitude et description, et borne leurs valeurs', async () => {
    const cap: Capture = {}
    const app = createApp({ markers: fakeDeps(cap) })
    assert.equal((await put(app, ID, { ...BODY, altitude: 187.25, description: ' note ' })).status, 200)
    assert.deepEqual([cap.input?.altitude, cap.input?.description], [187.25, 'note'])
    await put(app, ID, BODY)
    assert.deepEqual([cap.input?.altitude, cap.input?.description], [null, null])
    assert.equal((await put(app, ID, { ...BODY, altitude: 1e9 })).status, 400)
    assert.equal((await put(app, ID, { ...BODY, description: 'a'.repeat(2001) })).status, 400)
  })

  it('plafonne un horodatage client dans le futur (horloge déréglée)', async () => {
    const cap: Capture = {}
    const app = createApp({ markers: fakeDeps(cap) })
    await put(app, ID, { ...BODY, updatedAt: '2099-01-01T00:00:00Z' })
    assert.ok((cap.input?.updatedAt.getTime() ?? 0) <= Date.now() + 5 * 60_000)
  })

  it('DELETE transmet la date et les versions connues', async () => {
    const cap: Capture = {}
    const app = createApp({ markers: fakeDeps(cap) })
    const del = await app.request(`/api/markers/${ID}?at=2026-11-30T10:00:00Z&known=`, { method: 'DELETE' })
    assert.equal(del.status, 200)
    assert.equal(cap.deletedAt?.toISOString(), '2026-11-30T10:00:00.000Z')
    assert.deepEqual(cap.known, [])
    await app.request(`/api/markers/${ID}`, { method: 'DELETE' })
    assert.equal(cap.known, undefined)
    assert.equal((await app.request(`/api/markers/${ID}?known=hier`, { method: 'DELETE' })).status, 400)
  })

  it('renvoie 409 avec la version serveur en cas de conflit', async () => {
    const app = createApp({ markers: fakeDeps({}, 'conflict') })
    for (const res of [await put(app, ID, BODY), await app.request(`/api/markers/${ID}`, { method: 'DELETE' })]) {
      assert.equal(res.status, 409)
      const body = await res.json()
      assert.equal(body.error.code, 'CONFLICT')
      assert.equal(body.error.details.item.id, ID)
    }
  })

  it('autorise PUT et DELETE en CORS', async () => {
    const app = createApp({ corsOrigins: ['http://localhost:8081'], markers: fakeDeps({}) })
    const pre = await app.request(`/api/markers/${ID}`, {
      method: 'OPTIONS',
      headers: { Origin: 'http://localhost:8081', 'Access-Control-Request-Method': 'PUT' },
    })
    assert.match(pre.headers.get('access-control-allow-methods') ?? '', /PUT/)
  })
})
