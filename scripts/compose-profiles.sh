#!/usr/bin/env bash
# Keep the node/front arguments for existing make and CLI usage.
set -euo pipefail
backend="${1:-node}"
env_file="${2:-.env}"
case "$backend" in
  node) profiles="frontend,cloudpub,node" ;;
  front) printf '%s\n' 'frontend,cloudpub'; exit 0 ;;
  *) printf 'Unsupported backend: %s (use node)\n' "$backend" >&2; exit 1 ;;
esac
db_type=$(sed -n 's/^DB_TYPE=//p' "$env_file" 2>/dev/null | tail -n1 | tr -d "\"'" || true)
if [ "$db_type" = "mysql" ]; then
  printf '%s,db-mysql\n' "$profiles"
else
  printf '%s,db-postgres\n' "$profiles"
fi
