#!/bin/sh
# Shared CI verification gate (used by both pull_request ci.yml and push pages.yml).
set -eu

(cd wasm && rustup toolchain install)
wasm/build.sh checked
PLEASAND_REQUIRE_CHECKED=1 node test/run.js wasm
node test/run.js heat:
node test/run.js shortcuts

wasm/build.sh
node test/run.js
node harness/cli.js selftest
npm run typecheck
npm run build
grep -q AGFzbQ dist/assets/*.js
node scripts/smoke-dist.js
