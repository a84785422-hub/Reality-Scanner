#!/bin/sh
set -eu

# Cloudflare Workers Builds exposes this as a build-time secret.
# Push it into the runtime Worker secret without printing its value.
if [ -z "${GEMINI_API_KEY:-}" ]; then
  echo "ERREUR: GEMINI_API_KEY absente des variables de build Cloudflare." >&2
  exit 1
fi

printf '%s' "$GEMINI_API_KEY" | npx wrangler secret put GEMINI_API_KEY --name reality-scanner
npx wrangler deploy
