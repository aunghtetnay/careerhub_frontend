# ---- build: compile the Vite SPA to static files ---------------------------
FROM node:22.23.2-bookworm-slim AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .

# Vite inlines env vars at BUILD time, not run time — VITE_API_URL cannot be
# changed by the container's environment later, so it is a build arg baked into
# the bundle. The default "/api" makes the app call its own origin, which
# Caddy then proxies to the API (see Caddyfile). Override only when the API is
# served from a separate domain, e.g. --build-arg VITE_API_URL=https://api.example.com
ARG VITE_API_URL=/api
ENV VITE_API_URL=$VITE_API_URL

RUN npm run build


# ---- serve: static files + /api proxy, no Node in the final image ----------
FROM caddy:2-alpine AS prod

COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv

EXPOSE 80
