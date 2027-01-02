FROM node:24-bookworm AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 BUILD_CLOUD_RUN=1
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ENV NEXT_PUBLIC_GA_MEASUREMENT_ID=G-R7TP02VNZD NEXT_PUBLIC_SANITY_DATASET=production NEXT_PUBLIC_SANITY_PROJECT_ID=p1a0jtm8 POKIT_CLOUD_RUN=production
RUN apt-get update && apt-get install -y --no-install-recommends unzip && rm -rf /var/lib/apt/lists/*
RUN npm run build

FROM node:24-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=8080
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
ENV POKIT_CLOUD_RUN=production
COPY --from=build --chown=node:node /app/src/assets/daylight/google.webp /app/src/assets/daylight/apple.webp ./src/assets/daylight/
USER node
EXPOSE 8080
CMD ["node", "server.js"]
