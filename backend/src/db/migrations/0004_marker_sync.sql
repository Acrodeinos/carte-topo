-- Synchronisation incrémentale fiable : `synced_at` est l'heure SERVEUR de la dernière écriture.
-- (`updated_at` vient de l'appareil : un repère créé hors ligne puis envoyé tard échappait au filtre.)
-- Précision milliseconde pour que le curseur de pagination soit exact côté client.
ALTER TABLE markers
  ADD COLUMN IF NOT EXISTS synced_at timestamptz NOT NULL DEFAULT date_trunc('milliseconds', now());

CREATE INDEX IF NOT EXISTS markers_synced_at_idx ON markers (synced_at, id);
