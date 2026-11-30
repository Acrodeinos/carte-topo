#!/usr/bin/env bash
# Test réel de la pile démarrée : API -> PostGIS, file Redis et sonde du harvester.
set -euo pipefail

API="${API_URL:-http://127.0.0.1:3000}"
ID="2b1f6f0e-7c1a-4d0e-9a51-8f7f4c2a1d33"

die() { echo "✖ $*" >&2; exit 1; }
# expect <code attendu> <fragment attendu> <arguments curl...>
expect() {
  local code="$1" needle="$2" out status
  shift 2
  out="$(curl -sS --max-time 10 -w '\n%{http_code}' "$@")"
  status="${out##*$'\n'}"
  [ "$status" = "$code" ] || die "HTTP $status au lieu de $code : $out"
  [[ "$out" == *"$needle"* ]] || die "« $needle » absent : $out"
  echo "✔ $code $needle"
}
put() { # put <légende> <updatedAt>
  printf '{"legend":"%s","kind":"rdv","altitude":187.25,"description":"smoke","latitude":48.07734,"longitude":7.3582,"updatedAt":"%s"}' "$1" "$2"
}
json=(-H 'content-type: application/json')

expect 200 '"status":"ok"' "$API/health"
expect 200 'Gué' -X PUT "${json[@]}" -d "$(put 'Gué' 2026-01-02T10:00:00.000Z)" "$API/api/markers/$ID"
# Rejeu du même envoi : idempotent
expect 200 'Gué' -X PUT "${json[@]}" -d "$(put 'Gué' 2026-01-02T10:00:00.000Z)" "$API/api/markers/$ID"
expect 200 "$ID" "$API/api/markers?bbox=7.3,48.0,7.4,48.1"
expect 200 '"deleted":true' -X DELETE "$API/api/markers/$ID?at=2026-01-03T10:00:00.000Z"
expect 200 '"deletedAt":"2026-01-03' "$API/api/markers?since=2026-01-01T00:00:00.000Z"
# Écriture d'un appareil qui n'a pas vu la suppression : conflit, rien n'est écrasé
stale="$(put 'Autre' 2026-01-04T10:00:00.000Z)"
expect 409 '"CONFLICT"' -X PUT "${json[@]}" -d "${stale%\}},\"known\":[]}" "$API/api/markers/$ID"
expect 202 '"status":"accepted"' -X POST "${json[@]}" -d '{"externalId":"42"}' "$API/api/harvest/example"

docker compose exec -T harvester node -e \
  "fetch('http://127.0.0.1:3001/health').then(r=>r.json()).then(b=>{console.log(b);process.exit(b.status==='ok'?0:1)})" \
  || die "harvester dégradé"
docker compose exec -T harvester npx tsx tests/integration/persist.ts || die "upsert non idempotent"
echo "✔ Pile vérifiée"
