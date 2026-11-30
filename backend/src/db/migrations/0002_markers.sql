-- Repères posés par l'utilisateur sur la carte (donnée secondaire : création locale autorisée).
-- L'id est généré par l'appareil (UUID) : un envoi rejoué après une coupure réseau est idempotent.
-- Suppression logique (deleted_at) pour que les autres appareils reçoivent la suppression.
CREATE TABLE IF NOT EXISTS markers (
  id uuid PRIMARY KEY,
  legend text NOT NULL CHECK (char_length(legend) BETWEEN 1 AND 120),
  kind text NOT NULL DEFAULT 'point' CHECK (kind IN ('point', 'rdv', 'obs', 'danger')),
  latitude double precision NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude double precision NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  geom geometry(Point, 4326) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS markers_geom_idx ON markers USING gist (geom);
CREATE INDEX IF NOT EXISTS markers_updated_at_idx ON markers (updated_at);
