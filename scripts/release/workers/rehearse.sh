#!/usr/bin/env bash
set -euo pipefail
case "$1" in
  docs) name=zudo-pgen-paper ;;
  demo) name=zudo-pgen-paper-demo ;;
  *) exit 1 ;;
esac
assets="$PWD/apps/$1/dist"
test -d "$assets"
tools="$(mktemp -d "${RUNNER_TEMP:-${TMPDIR:-/tmp}}/paper-cf-XXXXXX")"
cp scripts/release/workers/{package.json,package-lock.json} "$tools/"
cp "scripts/release/workers/$1/cloudflare.config.ts" "$tools/"
cd "$tools"
npm ci --ignore-scripts --no-audit --no-fund
CF_SEND_TELEMETRY=false node_modules/.bin/cf deploy "$assets" --dry-run
node --input-type=module - "$name" <<'JS'
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const name=process.argv[2];
const config=JSON.parse(readFileSync(".cloudflare/output/v1/workers/default/worker.config.json"));
assert.equal(config.name,name);
assert.equal(config.workersDev,false);
assert.equal(config.previewUrls,false);
assert.deepEqual(config.domains,[name+".zudolab.dev"]);
console.log(config);
JS
if [[ -n "${GITHUB_OUTPUT:-}" ]]; then
  echo "directory=$tools" >> "$GITHUB_OUTPUT"
  echo "host=$name.zudolab.dev" >> "$GITHUB_OUTPUT"
fi
