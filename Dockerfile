# ---- build: compile the Vite frontend into dist/ ----
FROM node:20-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# build-nolog skips log.js's telemetry ping (no outbound network call during image build).
RUN npm run build-nolog

# ---- runtime: the Express server serves the API and the built dist/ ----
FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY server ./server
COPY src/data ./src/data
COPY --from=build /app/dist ./dist

# Classes/students state (server/data/state.json) - mount a volume here to persist it.
RUN mkdir -p server/data

EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD wget -qO- http://127.0.0.1:${PORT:-3001}/ > /dev/null || exit 1

CMD ["node", "server/index.mjs"]
