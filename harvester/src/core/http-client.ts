import { HttpError, parseRetryAfter } from './http-error.js'

export { HttpError, parseRetryAfter }

/** Identifie le client et son dépôt, comme le demandent les API publiques (OSM, data.gouv.fr). */
export const DEFAULT_USER_AGENT = 'CarteTopoHarvester/0.2 (+https://github.com/Acrodeinos/carte-topo)'
const MAX_WAIT_MS = 30_000

export interface FetchJsonOptions {
  method?: 'GET' | 'POST'
  body?: string
  headers?: Record<string, string>
  /** Nombre total de tentatives (défaut : 4). */
  attempts?: number
  baseDelayMs?: number
  timeoutMs?: number
  /** Taille maximale acceptée pour la réponse (défaut : 20 Mo). */
  maxBytes?: number
  /** Contrôle de l'URL finale, après redirections. */
  allowUrl?: (url: string) => boolean
  signal?: AbortSignal
}

function backoff(attempt: number, baseDelayMs: number): number {
  const ceiling = Math.min(baseDelayMs * 2 ** (attempt - 1), MAX_WAIT_MS)
  return ceiling + Math.floor(Math.random() * 250)
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function validateHttpUrl(rawUrl: string): void {
  let parsed: URL
  try {
    parsed = new URL(rawUrl)
  } catch {
    throw new HttpError(`URL invalide : ${rawUrl}`, 400, undefined, false)
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new HttpError(`Protocole non supporté : ${parsed.protocol}`, 400, undefined, false)
  }
}

async function readJson<T>(response: Response, url: string, maxBytes: number): Promise<T> {
  const tooBig = () => new HttpError(`Réponse trop volumineuse depuis ${url}`, response.status, undefined, false)
  if (Number(response.headers.get('content-length')) > maxBytes) throw tooBig()
  const text = await response.text()
  if (text.length > maxBytes) throw tooBig()
  try {
    return JSON.parse(text) as T
  } catch {
    throw new HttpError(`Réponse JSON invalide depuis ${url}`, response.status, undefined, false)
  }
}

/**
 * Fetcher résilient : retries exponentiels, timeout strict et respect de `Retry-After`.
 * Un 429 est renvoyé tel quel pour que le worker gèle la file au lieu de marteler l'API.
 */
export async function fetchJson<T>(url: string, options: FetchJsonOptions = {}): Promise<T> {
  validateHttpUrl(url)
  const { attempts = 4, timeoutMs = 15_000, baseDelayMs = 500, maxBytes = 20_000_000, method, body, allowUrl } = options

  for (let attempt = 1; ; attempt += 1) {
    if (options.signal?.aborted) throw options.signal.reason ?? new DOMException('Aborted', 'AbortError')
    try {
      const timeout = AbortSignal.timeout(timeoutMs)
      const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout
      const headers = new Headers(options.headers)
      if (!headers.has('accept')) headers.set('accept', 'application/json')
      if (!headers.has('user-agent')) headers.set('user-agent', process.env.HARVESTER_USER_AGENT || DEFAULT_USER_AGENT)

      const response = await fetch(url, { method, body, headers, signal })
      if (allowUrl && response.url && !allowUrl(response.url)) {
        throw new HttpError(`Redirection refusée vers ${response.url}`, 400, undefined, false)
      }
      const retryAfter = parseRetryAfter(response.headers.get('retry-after'))
      if (response.status === 429) throw new HttpError('RATE_LIMIT_HIT', 429, retryAfter, false)
      if (!response.ok) throw new HttpError(`HTTP ${response.status} sur ${url}`, response.status, retryAfter)
      return await readJson<T>(response, url, maxBytes)
    } catch (error) {
      if (options.signal?.aborted) throw error
      if (error instanceof HttpError && !error.retryable) throw error
      if (attempt >= attempts) throw error
      const asked = error instanceof HttpError ? error.retryAfterMs : undefined
      await sleep(asked !== undefined ? Math.min(asked, MAX_WAIT_MS) : backoff(attempt, baseDelayMs))
    }
  }
}
