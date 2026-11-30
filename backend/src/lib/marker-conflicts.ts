/**
 * Règles de résolution des écritures concurrentes sur les repères (fonctions pures).
 * `known` = versions serveur que l'appareil a vues (version de base + envois non acquittés) :
 * si la version stockée n'en fait pas partie, quelqu'un d'autre l'a modifiée entre-temps.
 */
export interface MarkerContent {
  legend: string
  kind: string
  latitude: number
  longitude: number
  altitude?: number | null
  description?: string | null
}
export interface StoredVersion extends MarkerContent { updatedAt: Date; deletedAt: Date | null }
export type Decision = 'apply' | 'noop' | 'conflict'

const sameContent = (a: MarkerContent, b: MarkerContent) =>
  a.legend === b.legend && a.kind === b.kind && a.latitude === b.latitude && a.longitude === b.longitude
  && (a.altitude ?? null) === (b.altitude ?? null) && (a.description ?? null) === (b.description ?? null)

/** `known` absent : ancien client, la date la plus récente gagne. */
function decide(existing: StoredVersion, at: Date, known: Date[] | undefined): Decision {
  if (!known) return at > existing.updatedAt ? 'apply' : 'conflict'
  return known.some((d) => d.getTime() === existing.updatedAt.getTime()) ? 'apply' : 'conflict'
}

export function decidePut(
  existing: StoredVersion | undefined, incoming: MarkerContent & { updatedAt: Date }, known?: Date[]
): Decision {
  if (!existing) return 'apply'
  // Rejeu d'un envoi déjà appliqué (accusé perdu) : succès sans réécriture
  if (!existing.deletedAt && sameContent(existing, incoming)) return 'noop'
  return decide(existing, incoming.updatedAt, known)
}

export function decideDelete(existing: StoredVersion | undefined, at: Date, known?: Date[]): Decision {
  if (!existing || existing.deletedAt) return 'noop'
  return decide(existing, at, known)
}

/** Les versions d'un même repère sont strictement croissantes, même si une horloge retarde. */
export const nextVersion = (existing: Date, incoming: Date) =>
  incoming > existing ? incoming : new Date(existing.getTime() + 1)
