#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

NODE_VERSION="${NODE_VERSION:-24.20.0}"
NODE_DIR="$PWD/node_env"
NODE="$NODE_DIR/bin/node"
NPM="$NODE_DIR/bin/npm"

case "$(uname -s):$(uname -m)" in
  Linux:x86_64) NODE_PLATFORM="linux-x64" ;;
  Linux:aarch64|Linux:arm64) NODE_PLATFORM="linux-arm64" ;;
  Darwin:x86_64) NODE_PLATFORM="darwin-x64" ;;
  Darwin:arm64) NODE_PLATFORM="darwin-arm64" ;;
  *)
    echo "Unsupported platform: $(uname -s) $(uname -m)" >&2
    exit 1
    ;;
esac

if [ ! -x "$NODE" ] || [ "$("$NODE" --version)" != "v$NODE_VERSION" ]; then
  if ! command -v curl >/dev/null 2>&1 || ! command -v tar >/dev/null 2>&1; then
    echo "curl and tar are required to install the local Node.js runtime." >&2
    exit 1
  fi

  ARCHIVE="node-v${NODE_VERSION}-${NODE_PLATFORM}.tar.xz"
  curl --fail --location --retry 3 \
    "https://nodejs.org/dist/v${NODE_VERSION}/${ARCHIVE}" \
    --output "$ARCHIVE"
  mkdir -p "$NODE_DIR"
  tar -xf "$ARCHIVE" -C "$NODE_DIR" --strip-components=1
  rm -f -- "$ARCHIVE"
fi

if [ ! -d node_modules/puppeteer ]; then
  "$NPM" ci
fi

if ! "$NODE" -e 'const fs = require("node:fs"); fs.accessSync(require("puppeteer").executablePath())' >/dev/null 2>&1; then
  "$NPM" install-scripts approve puppeteer
  "$NPM" rebuild puppeteer
fi

"$NODE" script/p_html.js

