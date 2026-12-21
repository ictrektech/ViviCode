# syntax=docker/dockerfile:1.7
FROM node:24.14.0-bookworm AS node-base

FROM node-base AS dependencies
ARG NPM_REGISTRY=https://registry.npmjs.org
ENV CI=1 HUSKY=0 ELECTRON_SKIP_BINARY_DOWNLOAD=1 ZCODE_ENV=production npm_config_nodedir=/usr/local
WORKDIR /src
RUN corepack enable && corepack prepare pnpm@10.33.2 --activate
COPY .npmrc pnpm-lock.yaml pnpm-workspace.yaml ./
COPY patches ./patches
# The container only packages native Linux dependencies.
RUN sed -i '/^supportedArchitectures:/,/^allowBuilds:/{ /^allowBuilds:/!d; }' pnpm-workspace.yaml \
    && pnpm fetch --ignore-scripts --frozen-lockfile --registry="$NPM_REGISTRY"
COPY . .
RUN sed -i '/^supportedArchitectures:/,/^allowBuilds:/{ /^allowBuilds:/!d; }' pnpm-workspace.yaml \
    && pnpm install --offline --frozen-lockfile --registry="$NPM_REGISTRY"
FROM dependencies AS build
RUN pnpm --filter @zcode/cli... build && pnpm --filter @zcode/server build
RUN VITE_VOS_APP_BASE=/app/com.ictrek.zcode/ pnpm --filter @zcode/web build
RUN node scripts/build-zcode.mjs --skip-build --web-only \
    --base-url https://app.vos-platform.internal/ --out-dir /out \
    && find /out/.work/zcode/web/assets -type f \( -name "*.js" -o -name "*.css" \) \
      -size +1024c -exec gzip -n -6 -k -- {} +

RUN pnpm --filter @zcode/browser-use-plugin... --filter @zcode/node-repl-host... \
    --filter @zcode/documents-plugin --filter @zcode/presentations-plugin \
    --filter @zcode/spreadsheets-plugin --filter @zcode/pdf-plugin \
    --filter @zcode/zcode-site-plugin build \
    && node ictrek.app/scripts/stage_plugins.mjs /out/.work/zcode/agent/packages

FROM dependencies AS typecheck
RUN pnpm typecheck

FROM dependencies AS lint
RUN pnpm lint

FROM node:24.14.0-bookworm AS vos-mail
WORKDIR /mail
COPY --from=openmail-src /apps/desktop/ /source/apps/desktop/
COPY --from=openmail-src /LICENSE /source/LICENSE
COPY scripts/openmail/ ./
COPY ictrek.app/openmail/ ./
RUN python3 build.py /source vos "$(node -p process.arch)" && cp /usr/local/bin/node runtime/node \
    && rm -rf runtime/out/preload && test -s runtime/out/renderer/index.html

FROM node:24.14.0-bookworm-slim
COPY --from=node-base /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/ca-certificates.crt
RUN sed -i 's|http://deb.debian.org|https://deb.debian.org|g' /etc/apt/sources.list.d/debian.sources \
    && apt-get update && apt-get install -y --no-install-recommends \
      bash ca-certificates curl git iptables nftables util-linux tini bubblewrap \
      python3 python3-venv python3-docx python3-openpyxl poppler-utils fonts-noto-cjk \
      chromium libreoffice-writer libreoffice-calc libreoffice-impress \
    && python3 -m venv --system-site-packages /usr/local/office-python \
    && /usr/local/office-python/bin/pip install --no-cache-dir python-pptx==1.0.2 \
    && rm -rf /var/lib/apt/lists/*
COPY --from=build /out/.work/zcode /usr/local/lib/zcode
COPY --from=vos-mail /mail/runtime /usr/local/lib/zcode/openmail
COPY ictrek.app/runtime /usr/local/lib/zcode/vos
COPY ictrek.app/runtime/skills /usr/local/lib/zcode/vos-skills
RUN test -s /usr/local/lib/zcode/web/index.html \
    && test -s /usr/local/lib/zcode/server/entry-http.js \
    && test -s /usr/local/lib/zcode/agent/zcode.cjs
ENV NODE_ENV=production
ENTRYPOINT ["/bin/bash", "/usr/local/lib/zcode/vos/entrypoint.sh"]
