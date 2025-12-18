#!/usr/bin/env bash
set -euo pipefail

echo "=== Deploy Build Script ==="
echo "Node version: $(node -v)"
echo "NPM version: $(npm -v)"

echo ""
echo "=== Installing dependencies ==="
npm ci

echo ""
echo "=== Building application ==="
npm run build

echo ""
echo "=== Build complete ==="
