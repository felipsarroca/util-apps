#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-or-later
# Compila Pas a pas des d'una còpia local fora de Google Drive (a Drive, npm i Vite van massa lents o fallen)
# i torna el resultat (extension/ i PasAPas-Chrome.zip) al repositori. La còpia local només serveix per a node_modules.
#   bash scripts/build.sh          proves + compilació
#   bash scripts/build.sh test     només proves
set -euo pipefail
REPO="$(cd "$(dirname "$0")/.." && pwd)"
LOCAL="${PASAPAS_LOCAL:-${LOCALAPPDATA:-$HOME/.cache}/pasapas-dev}"
LOCAL="$(cygpath -u "$LOCAL" 2>/dev/null || echo "$LOCAL")"
mkdir -p "${LOCAL:?}"
for item in package.json tsconfig.json vite.config.ts vite.content.config.ts vitest.config.ts pages public scripts src tests; do
  rm -rf "${LOCAL:?}/${item:?}"
  cp -R "$REPO/$item" "${LOCAL:?}/$item"
done
cd "${LOCAL:?}"
[ -d node_modules ] || npm install --no-audit --no-fund
npx vitest run
[ "${1:-}" = "test" ] && exit 0
npm run build
rm -rf "${REPO:?}/extension"
cp -R "${LOCAL:?}/extension" "$REPO/extension"
cp "${LOCAL:?}/PasAPas-Chrome.zip" "$REPO/PasAPas-Chrome.zip"
[ -f package-lock.json ] && cp package-lock.json "$REPO/package-lock.json"
echo "Fet: $REPO/extension i PasAPas-Chrome.zip"
