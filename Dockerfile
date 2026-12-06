# Build
FROM node:22-alpine AS builder
WORKDIR /app
RUN apk add --no-cache libc6-compat openssl
ENV NEXT_TELEMETRY_DISABLED=1
# URL solo per `prisma generate` in build (non serve DB raggiungibile)
ARG DATABASE_URL=postgresql://build:build@127.0.0.1:5432/build?schema=public
ENV DATABASE_URL=$DATABASE_URL
COPY package.json package-lock.json* ./
# Lo schema serve già qui: `npm ci` lancia il postinstall `prisma generate`
COPY prisma ./prisma
# --include=dev: servono typescript, tailwind e prisma per la build anche se
# l'ambiente passa NODE_ENV=production come build arg (es. Coolify)
RUN npm ci --include=dev
COPY . .
RUN npm run build

# Run
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
RUN apk add --no-cache openssl
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma

USER nextjs
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
CMD ["node", "server.js"]
