FROM node:24-bookworm-slim@sha256:115c0283a4266dd3efe6c0cd3841738842d8fd66fb8b4fd2eebbaee2ff7d27b8 AS node-base
WORKDIR /app

FROM node-base AS builder
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY tsconfig.json ./
COPY backend/ backend/
COPY shared/ shared/
COPY scripts/build.mjs scripts/
COPY docs/qr-license.txt docs/
COPY frontend/public/ frontend/public/
COPY frontend/src/ frontend/src/
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

FROM node-base AS runtime
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/frontend/public ./frontend/public
COPY --from=builder /app/backend ./backend
COPY --from=builder /app/shared ./shared
USER node
ENV API_HOST=0.0.0.0 API_PORT=4000
EXPOSE 4000
CMD ["node", "backend/server.js"]
