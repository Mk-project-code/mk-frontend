# ── Build stage ─────────────────────────────────────────────────────────
FROM node:20-slim AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# NEXT_PUBLIC_* vars are baked into the client bundle at build time, not
# read at runtime - must be passed as a build arg (see
# ../docker-compose.yml's build.args), same constraint the non-Docker
# venv/npm setup had (see this repo's README).
ARG NEXT_PUBLIC_API_BASE
ENV NEXT_PUBLIC_API_BASE=$NEXT_PUBLIC_API_BASE
ARG NEXT_PUBLIC_GOOGLE_CLIENT_ID
ENV NEXT_PUBLIC_GOOGLE_CLIENT_ID=$NEXT_PUBLIC_GOOGLE_CLIENT_ID
RUN npm run build

# ── Runtime stage ───────────────────────────────────────────────────────
FROM node:20-slim
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/package.json ./
COPY --from=builder /app/next.config.mjs ./

EXPOSE 3000

# Binds to 127.0.0.1, not the default 0.0.0.0 - with docker-compose's
# network_mode: host (see ../docker-compose.yml), that keeps this
# reachable only from the host itself, same as the non-Docker systemd
# setup; Caddy is the sole public entry point.
CMD ["./node_modules/.bin/next", "start", "-p", "3000", "-H", "127.0.0.1"]
