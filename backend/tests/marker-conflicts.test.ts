import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { decideDelete, decidePut, nextVersion, type StoredVersion } from '../src/lib/marker-conflicts.js'

const at = (s: number) => new Date(Date.UTC(2026, 0, 1, 0, 0, s))
const content = { legend: 'Gué', kind: 'rdv', latitude: 48, longitude: 7 }
const stored: StoredVersion = { ...content, updatedAt: at(10), deletedAt: null }

describe('conflits de repères', () => {
  it('création et rejeu identique (accusé perdu) sans conflit', () => {
    assert.equal(decidePut(undefined, { ...content, updatedAt: at(1) }, []), 'apply')
    assert.equal(decidePut(stored, { ...content, altitude: null, updatedAt: at(3) }, []), 'noop')
  })

  it('applique si la version serveur est connue de l’appareil, même avec une horloge en retard', () => {
    assert.equal(decidePut(stored, { ...content, legend: 'b', updatedAt: at(2) }, [at(5), at(10)]), 'apply')
    assert.equal(nextVersion(at(10), at(2)).getTime(), at(10).getTime() + 1)
    assert.equal(nextVersion(at(10), at(20)).getTime(), at(20).getTime())
  })

  it('refuse d’écraser une modification faite ailleurs, même avec une date plus récente', () => {
    assert.equal(decidePut(stored, { ...content, legend: 'b', updatedAt: at(99) }, [at(5)]), 'conflict')
    assert.equal(decidePut(stored, { ...content, legend: 'b', updatedAt: at(99) }, []), 'conflict')
    assert.equal(decideDelete(stored, at(99), [at(5)]), 'conflict')
  })

  it('signale la modification d’un repère supprimé ailleurs', () => {
    const deleted = { ...stored, deletedAt: at(10) }
    assert.equal(decidePut(deleted, { ...content, updatedAt: at(99) }, [at(5)]), 'conflict')
    assert.equal(decidePut(deleted, { ...content, updatedAt: at(99) }, [at(10)]), 'apply')
  })

  it('suppression idempotente', () => {
    assert.equal(decideDelete(undefined, at(1), []), 'noop')
    assert.equal(decideDelete({ ...stored, deletedAt: at(10) }, at(99), []), 'noop')
    assert.equal(decideDelete(stored, at(11), [at(10)]), 'apply')
  })

  it('ancien client sans versions connues : la date la plus récente gagne', () => {
    assert.equal(decidePut(stored, { ...content, legend: 'b', updatedAt: at(11) }), 'apply')
    assert.equal(decidePut(stored, { ...content, legend: 'b', updatedAt: at(9) }), 'conflict')
    assert.equal(decideDelete(stored, at(9)), 'conflict')
  })
})
