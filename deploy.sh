#!/usr/bin/env bash
# Publish the committed site to Cloudflare Pages.
# Takes the last commit (not unsaved edits), adds the Web3Forms key from .env to
# the contact form, and deploys. Run from anywhere: bash deploy.sh
set -euo pipefail
cd "$(dirname "$0")"

PAGES="index.html 404.html robots.txt sitemap.xml llms.txt site.webmanifest favicon.ico _headers main.js scenes.js styles.css assets services industries work pledge story contact custom-erp-uae"
OUT=.dist

KEY=""
if [ -f .env ]; then
  KEY=$(grep -E '^WEB3FORMS_KEY=' .env | tail -1 | cut -d= -f2- | tr -d "\r\"' ")
fi

rm -rf "$OUT"; mkdir -p "$OUT"
git archive HEAD $PAGES | tar -x -C "$OUT"

if [ -n "$KEY" ]; then
  if ! printf '%s' "$KEY" | grep -Eq '^[0-9A-Za-z-]{20,64}$'; then
    echo "WEB3FORMS_KEY in .env does not look like a Web3Forms key. Nothing was deployed." >&2; exit 1
  fi
  grep -q 'data-key=""' "$OUT/contact/index.html" || { echo "Could not find the form's data-key in contact/index.html. Nothing was deployed." >&2; exit 1; }
  sed -i "s/data-key=\"\"/data-key=\"$KEY\"/" "$OUT/contact/index.html"
  echo "Contact form: sends directly through Web3Forms."
else
  echo "Contact form: no WEB3FORMS_KEY in .env, so it opens the visitor's email app instead."
fi

npx --no-install wrangler pages deploy "$OUT" --project-name wordtowork --branch main --commit-dirty=true
rm -rf "$OUT"
