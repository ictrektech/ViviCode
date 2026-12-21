#!/usr/bin/env bash
set -euo pipefail
distribution=/usr/local/lib/zcode
export PATH="/usr/local/office-python/bin:$PATH"
umask 077
mkdir -p "$HOME/workspace" "$HOME/.zcode/skills" "$HOME/.zcode/v2"
export ZCODE_CREDENTIAL_SECRET_FILE="$HOME/.zcode/v2/credential-secret"
node --input-type=module <<'JS'
import { randomBytes } from "node:crypto";
import { writeFile } from "node:fs/promises";
try {
  await writeFile(process.env.ZCODE_CREDENTIAL_SECRET_FILE, randomBytes(48).toString("base64"), {
    flag: "wx", mode: 0o600,
  });
} catch (error) {
  if (error.code !== "EEXIST") throw error;
}
JS
for skill in openmail vos-voice vos-ci reimbursement vos-operations vos-office vos-hybrag vos-image-studio vos-album vos-photocraft; do
  if [[ ! -e "$HOME/.zcode/skills/$skill" && ! -L "$HOME/.zcode/skills/$skill" ]]; then
    ln -s "$distribution/vos-skills/$skill" "$HOME/.zcode/skills/$skill"
  fi
done
node "$distribution/vos/seed-mcphub.mjs"
export ZCODE_DATA_BASE_DIR="$HOME"
export ZCODE_SERVER_WORKSPACE="$HOME/workspace"
export ZCODE_SERVER_HOST="$VH_TENANT_IP"
export ZCODE_AGENT_SERVER_COMMAND=/usr/local/bin/node
export ZCODE_AGENT_SERVER_ARGS_JSON='["/usr/local/lib/zcode/agent/zcode.cjs","app-server","--stdio"]'
cd "$HOME/workspace"
exec node "$distribution/server/entry-http.js"
