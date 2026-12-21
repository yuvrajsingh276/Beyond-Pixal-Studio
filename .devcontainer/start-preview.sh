#!/usr/bin/env bash
set -euo pipefail
# Test-only launch. The private Codespaces port provides GitHub access control.
# Never load or forward production integration credentials.
cd "$(dirname "${BASH_SOURCE[0]}")/.."
for file in .env .env.local .env.development .env.development.local; do
  if [[ -e "$file" ]]; then
    echo "Preview blocked: $file exists. Use a fresh preview Codespace without production environment files." >&2
    exit 1
  fi
done

if curl -fsS http://localhost:3000/ >/dev/null 2>&1; then
  echo "Preview is running: http://localhost:3000"
  exit 0
fi

if [[ ! -d node_modules ]]; then
  npm ci
fi
session_secret="$(node -e 'process.stdout.write(require("node:crypto").randomBytes(48).toString("hex"))')"
# Disposable demo accounts are intentionally shared in the preview documentation.
# They are not credentials for the production workspace.
nohup env -i PATH="$PATH" HOME="$HOME" USER="${USER:-vscode}" LANG=C.UTF-8 \
  NEXT_TELEMETRY_DISABLED=1 BPS_SESSION_SECRET="$session_secret" \
  YUVRAJ_PASSWORD='BPS-Preview-Only-2026' \
  SHUVASHISH_PASSWORD='BPS-Preview-Only-2026' \
  ADVIT_PASSWORD='BPS-Preview-Only-2026' \
  npm run dev -- --hostname 0.0.0.0 --port 3000 > /tmp/bps-preview.log 2>&1 < /dev/null &
pid=$!
for attempt in $(seq 1 90); do
  if curl -fsS http://localhost:3000/ >/dev/null 2>&1; then
    echo "Preview is running: http://localhost:3000"
    echo "Use the forwarded PRIVATE port 3000. Sign in as Yuvraj with the preview-only password in PREVIEW.md."
    exit 0
  fi
  if ! kill -0 "$pid" 2>/dev/null; then
    echo "Preview server stopped. Check /tmp/bps-preview.log." >&2
    tail -n 40 /tmp/bps-preview.log >&2
    exit 1
  fi
  sleep 2
done
echo "Preview startup is taking longer than expected. Check /tmp/bps-preview.log." >&2
exit 1
