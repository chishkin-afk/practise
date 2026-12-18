#!/usr/bin/env bash
# Show tunnel status. Does not send CRM numbers or credentials to a remote URL.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
docker compose ps cloudpub frontend
docker compose logs --tail=50 cloudpub
