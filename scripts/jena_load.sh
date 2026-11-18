#!/usr/bin/env bash
# Recarga el triplestore Jena TDB2 desde los .ttl de RiskGuard.
set -euo pipefail
cd "$(dirname "$0")/.."
JENA="${JENA_HOME:-$PWD/apache-jena-4.10.0}"
rm -rf data/tdb2
"$JENA/bin/tdb2.tdbloader" --loc data/tdb2 data/riskguard.ttl data/riskguard_users.ttl
echo "TDB2 cargado en data/tdb2"
