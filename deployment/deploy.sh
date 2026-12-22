#!/usr/bin/env bash
set -euo pipefail
: "${DEPLOYMENT_ID:?Missing DEPLOYMENT_ID}"

version=$(pnpm exec clasp deployments --json |
  node -e 'const rows = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
    const live = rows.find(row => row.deploymentId === process.env.DEPLOYMENT_ID);
    if (!Number.isInteger(live?.versionNumber)) throw new Error("No deployed version found");
    console.log(live.versionNumber)')
[[ "$version" =~ ^[1-9][0-9]*$ ]]

pnpm run push
# Compare two exports so clasp normalizes the manifest and file extensions alike.
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
for ref in head live; do
  mkdir -p "$tmp/$ref/src"
  cp .clasp.json "$tmp/$ref/"
done
pnpm exec clasp -P "$tmp/head/.clasp.json" pull
pnpm exec clasp -P "$tmp/live/.clasp.json" pull --versionNumber "$version"

test -s "$tmp/head/src/appsscript.json"
test -s "$tmp/live/src/appsscript.json"
set --
if diff -qr "$tmp/head/src" "$tmp/live/src"; then
  echo "Reusing identical deployed version $version"
  set -- --versionNumber "$version"
else
  test "$?" -eq 1
fi
pnpm run deploy -d "$COMMIT_MESSAGE" --deploymentId "$DEPLOYMENT_ID" "$@"
