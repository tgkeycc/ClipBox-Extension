#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
DIST_DIR="$ROOT_DIR/dist"
VERSION="$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).version)' "$ROOT_DIR/manifest.json")"

rm -rf "$DIST_DIR"
mkdir -p "$DIST_DIR"

CHROME_ZIP="$DIST_DIR/clipbox-extension-v${VERSION}-chrome.zip"
FIREFOX_ZIP="$DIST_DIR/clipbox-extension-v${VERSION}-firefox.zip"

(
  cd "$ROOT_DIR"
  zip -rq "$CHROME_ZIP" \
    manifest.json icons background content shared popup options LICENSE README.md
)

TMP_FF="$(mktemp -d)"
trap 'rm -rf "$TMP_FF"' EXIT
cp -R "$ROOT_DIR/icons" "$ROOT_DIR/background" "$ROOT_DIR/content" "$ROOT_DIR/shared" \
      "$ROOT_DIR/popup" "$ROOT_DIR/options" "$ROOT_DIR/LICENSE" "$ROOT_DIR/README.md" "$TMP_FF/"
cp "$ROOT_DIR/manifest.firefox.json" "$TMP_FF/manifest.json"
(
  cd "$TMP_FF"
  zip -rq "$FIREFOX_ZIP" .
)

echo "Built:"
echo "  Chrome/Edge: $CHROME_ZIP"
echo "  Firefox:     $FIREFOX_ZIP"
