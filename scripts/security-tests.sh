#!/usr/bin/env bash
# Dependency audits for the two packages used by this application.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
for package in frontend backends/node/api; do
  printf 'Auditing %s\n' "$package"
  (cd "$package" && pnpm audit --prod)
done
