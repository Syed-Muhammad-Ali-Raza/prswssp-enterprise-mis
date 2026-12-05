# syntax=docker/dockerfile:1

FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /app

FROM base AS deps
ENV CI=true
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json .npmrc ./
COPY apps/sanitation/package.json apps/sanitation/package.json
COPY packages/api-client/package.json packages/api-client/package.json
COPY packages/auth/package.json packages/auth/package.json
COPY packages/config-eslint/package.json packages/config-eslint/package.json
COPY packages/config-tailwind/package.json packages/config-tailwind/package.json
COPY packages/config-typescript/package.json packages/config-typescript/package.json
COPY packages/shared-types/package.json packages/shared-types/package.json
COPY packages/ui/package.json packages/ui/package.json
COPY packages/utilities/package.json packages/utilities/package.json
COPY packages/validation/package.json packages/validation/package.json
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    corepack pnpm install --frozen-lockfile --filter @prswssp/sanitation...

FROM deps AS builder
COPY apps/sanitation apps/sanitation
COPY packages packages
COPY turbo.json ./
ENV NEXT_TELEMETRY_DISABLED=1
ENV NEXT_PUBLIC_API_URL=http://localhost:4000
RUN corepack pnpm --filter @prswssp/sanitation build

FROM base AS runner
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3002
ENV HOSTNAME=0.0.0.0
RUN addgroup -S app && adduser -S app -G app
COPY --from=builder --chown=app:app /app/apps/sanitation/.next/standalone ./
COPY --from=builder --chown=app:app /app/apps/sanitation/.next/static ./apps/sanitation/.next/static
COPY --from=builder --chown=app:app /app/apps/sanitation/public ./apps/sanitation/public
USER app
EXPOSE 3002
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:3002/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "apps/sanitation/server.js"]
