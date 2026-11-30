/**
 * Le schéma Drizzle n'est jamais dupliqué : il vient du workspace
 * `packages/shared-db`, identique en local, en CI et dans les conteneurs.
 */
export * from '@carte-topo/shared-db'
