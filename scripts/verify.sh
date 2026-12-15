#!/bin/sh
# Run everything locally. CI runs "site" and the release test shards in separate checkouts.
set -eu

(cd wasm && rustup toolchain install)
case "${1:-all}" in
  all|site)
    wasm/build.sh checked
    PLEASAND_REQUIRE_CHECKED=1 node test/run.js wasm
    node test/run.js heat:
    node test/run.js shortcuts
    ;;
  --shard=*) ;;
  *) echo "usage: sh scripts/verify.sh [site|--shard=I/N]" >&2; exit 2 ;;
esac

wasm/build.sh
case "${1:-all}" in
  all) node test/run.js ;;
  --shard=*) exec node test/run.js "$1" ;;
esac
node harness/cli.js selftest
node harness/skyward.js --quick
npm run typecheck
npm run build
grep -q AGFzbQ dist/assets/*.js
node scripts/smoke-dist.js
