FROM node:20 AS builder
WORKDIR /app
# Puppeteer's postinstall would otherwise download its own Chromium in this stage too;
# the compiled build never runs it, so skip the download to keep the build fast.
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci
COPY . .
RUN npm run prisma:generate
RUN npm run build

FROM node:20 AS runtime
WORKDIR /app
ENV NODE_ENV=production
# node:20 is Debian-based, so Chromium comes from apt (not apk, which is Alpine-only).
# apt already resolves Chromium's runtime library dependencies for us.
RUN apt-get update \
  && apt-get install -y --no-install-recommends chromium fonts-liberation ca-certificates \
  && rm -rf /var/lib/apt/lists/*
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci --omit=dev
RUN npx prisma generate
COPY --from=builder /app/dist ./dist
COPY docker-entrypoint.sh ./docker-entrypoint.sh
RUN chmod +x ./docker-entrypoint.sh
EXPOSE 3000
ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["node", "dist/main"]
