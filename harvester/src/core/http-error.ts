/** Erreur HTTP typée : `retryAfterMs` est renseigné quand le fournisseur envoie `Retry-After`. */
export class HttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly retryAfterMs?: number,
    readonly retryable = status === 408 || status === 425 || status >= 500
  ) {
    super(message)
    this.name = 'HttpError'
  }
}

/** `Retry-After` en secondes ou en date HTTP. */
export function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined
  const seconds = Number(value)
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000)
  const date = Date.parse(value)
  return Number.isNaN(date) ? undefined : Math.max(0, date - Date.now())
}
