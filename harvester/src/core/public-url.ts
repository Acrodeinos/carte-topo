import { isIP } from 'node:net'

/**
 * Filtre anti-SSRF pour les URL fournies par un tiers : https uniquement, nom de domaine public.
 * (Ne protège pas d'un domaine public qui résoudrait vers une adresse interne.)
 */
export function isPublicHttpsUrl(raw: string): boolean {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return false
  }
  const host = url.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '')
  return url.protocol === 'https:' && !url.username && !url.password && isIP(host) === 0
    && host.includes('.') && !/\.(local|localhost|internal|lan|home\.arpa)$/i.test(host)
}
