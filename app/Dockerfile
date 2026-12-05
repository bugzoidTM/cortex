FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-alpine AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate && npm run build

FROM node:22-alpine AS runner
WORKDIR /app
RUN apk add --no-cache postgresql-client rclone
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/package-lock.json ./package-lock.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/scripts ./scripts
COPY --from=builder /app/src ./src

EXPOSE 3000
CMD ["sh", "-c", "DB_PASSWORD=$(node -e \"process.stdout.write(encodeURIComponent(require('fs').readFileSync('/run/secrets/cortex_postgres_password', 'utf8').trim()))\"); export DATABASE_URL=\"postgresql://cortex:${DB_PASSWORD}@cortex_db:5432/cortex?schema=public\"; until npx prisma migrate deploy; do echo 'waiting for cortex db/migrations'; sleep 3; done; npm run start"]
