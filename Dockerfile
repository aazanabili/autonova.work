# Stage 1: Build
FROM node:20-alpine AS builder

RUN corepack enable && corepack prepare pnpm@10.33.0 --activate

RUN apk add --no-cache python3 make g++ sqlite

WORKDIR /app

COPY package.json pnpm-lock.yaml .npmrc ./
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm run build

# Stage 2: Serve
FROM node:20-alpine

RUN corepack enable && corepack prepare pnpm@10.33.0 --activate

RUN apk add --no-cache python3 make g++ sqlite

WORKDIR /app

COPY --from=builder /app/package.json ./
COPY --from=builder /app/pnpm-lock.yaml ./
COPY --from=builder /app/.npmrc ./
COPY --from=builder /app/next.config.ts ./
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public

RUN pnpm install --frozen-lockfile --prod

RUN mkdir -p ./data && chown -R node:node /app

EXPOSE 3000

ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

USER node

CMD ["pnpm", "start"]