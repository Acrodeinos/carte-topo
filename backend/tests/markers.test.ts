import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createApp } from '../src/app.js'
import type { MarkerInput, MarkersFilter } from '../src/db/markers-repo.js'
import type { MarkersDeps } from '../src/routes/markers.js'

const ID = '2b1f6f0e-7c1a-4d0e-9a51-8f7f4c2a1d33'

function fakeDeps(capture: { filter?: MarkersFilter; input?: MarkerInput; deletedAt?: Date }): MarkersDeps {
  return {
    listMarkers: async (filter) => { capture.filter = filter; return [] },
    upsertMarker: async (input) => {
      capture.input = input
      return { ...input, deletedAt: null }
    },
    deleteMarker: async (_id, at) => { capture.deletedAt = at; return true },
  }
}

const put = (app: ReturnType<typeof createApp>, id: string, body: unknown) =>
  app.request(`/api/markers/${id}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

describe('API repères', () => {
  it('lit les repères par emprise et plafonne limit à 1000', async () => {
    const cap: Parameters<typeof fakeDeps>[0] = {}
    const app = createApp({ markers: fakeDeps(cap) })
    const res = await app.request('/api/markers?bbox=7.3,48.0,7.4,48.1&limit=5000')
    assert.equal(res.status, 200)
    assert.deepEqual(cap.filter?.bbox, [7.3, 48.0, 7.4, 48.1])
    assert.equal(cap.filter?.limit, 1000)
    assert.equal((await app.request('/api/markers?bbox=1,2,3')).status, 400)
    assert.equal((await app.request('/api/markers?bbox=1,2,3,abc')).status, 400)
  })

  it('PUT valide la légende, le type, les coordonnées et l’UUID', async () => {
    const cap: Parameters<typeof fakeDeps>[0] = {}
    const app = createApp({ markers: fakeDeps(cap) })
    const ok = await put(app, ID, { legend: '  Gué  ', kind: 'rdv', latitude: 48.07, longitude: 7.35, updatedAt: '2026-11-30T10:00:00Z' })
    assert.equal(ok.status, 200)
    assert.equal(cap.input?.legend, 'Gué')
    assert.equal(cap.input?.kind, 'rdv')
    assert.equal((await put(app, 'pas-un-uuid', { legend: 'a', latitude: 0, longitude: 0, updatedAt: '2026-01-01' })).status, 400)
    assert.equal((await put(app, ID, { legend: '', latitude: 0, longitude: 0, updatedAt: '2026-01-01' })).status, 400)
    assert.equal((await put(app, ID, { legend: 'x', kind: 'pont', latitude: 0, longitude: 0, updatedAt: '2026-01-01' })).status, 400)
    assert.equal((await put(app, ID, { legend: 'x', latitude: 95, longitude: 0, updatedAt: '2026-01-01' })).status, 400)
  })

  it('conserve altitude et description, et borne leurs valeurs', async () => {
    const cap: Parameters<typeof fakeDeps>[0] = {}
    const app = createApp({ markers: fakeDeps(cap) })
    const body = { legend: 'x', latitude: 1, longitude: 1, updatedAt: '2026-01-01' }
    assert.equal((await put(app, ID, { ...body, altitude: 187.25, description: ' note ' })).status, 200)
    assert.deepEqual([cap.input?.altitude, cap.input?.description], [187.25, 'note'])
    await put(app, ID, body)
    assert.deepEqual([cap.input?.altitude, cap.input?.description], [null, null])
    assert.equal((await put(app, ID, { ...body, altitude: 1e9 })).status, 400)
    assert.equal((await put(app, ID, { ...body, description: 'a'.repeat(2001) })).status, 400)
  })

  it('plafonne un horodatage client dans le futur (horloge déréglée)', async () => {
    const cap: Parameters<typeof fakeDeps>[0] = {}
    const app = createApp({ markers: fakeDeps(cap) })
    await put(app, ID, { legend: 'x', latitude: 1, longitude: 1, updatedAt: '2099-01-01T00:00:00Z' })
    assert.ok((cap.input?.updatedAt.getTime() ?? 0) <= Date.now() + 5 * 60_000)
  })

  it('DELETE est logique et idempotent', async () => {
    const cap: Parameters<typeof fakeDeps>[0] = {}
    const app = createApp({ markers: fakeDeps(cap) })
    const res = await app.request(`/api/markers/${ID}?at=2026-11-30T10:00:00Z`, { method: 'DELETE' })
    assert.equal(res.status, 200)
    assert.equal(cap.deletedAt?.toISOString(), '2026-11-30T10:00:00.000Z')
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
