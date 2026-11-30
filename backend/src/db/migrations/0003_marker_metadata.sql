-- Métadonnées conservées à l'import GPX / KML / GeoJSON.
ALTER TABLE markers
  ADD COLUMN IF NOT EXISTS altitude double precision CHECK (altitude BETWEEN -12000 AND 100000),
  ADD COLUMN IF NOT EXISTS description text CHECK (char_length(description) <= 2000);
