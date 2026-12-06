#!/bin/sh
# Sourced by both release and web startup. Never print environment secrets.
set -eu
if [ -n "${RENDER_EXTERNAL_URL:-}" ] && [ -z "${APP_URL:-}" ]; then
    export APP_URL="$RENDER_EXTERNAL_URL"
fi
: "${APP_KEY:?Set a stable APP_KEY in Render}"
# Render generateValue produces a base64-encoded 32-byte random value.
case "$APP_KEY" in
    base64:*) ;;
    *) export APP_KEY="base64:$APP_KEY" ;;
esac
php -r '$key = base64_decode(substr(getenv("APP_KEY"), 7), true); if ($key === false || strlen($key) !== 32) { fwrite(STDERR, "APP_KEY must encode exactly 32 bytes.\n"); exit(1); }'
