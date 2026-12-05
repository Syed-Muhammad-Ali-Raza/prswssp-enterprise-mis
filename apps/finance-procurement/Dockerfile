# syntax=docker/dockerfile:1

FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /app

FROM base AS deps
ENV CI=true
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json .npmrc ./
COPY apps/finance-procurement/package.json apps/finance-procurement/package.json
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
    corepack pnpm install --frozen-lockfile --filter @prswssp/finance-procurement...

FROM deps AS builder
COPY apps/finance-procurement apps/finance-procurement
COPY packages packages
COPY turbo.json ./
ENV NEXT_TELEMETRY_DISABLED=1
ENV NEXT_PUBLIC_API_URL=http://localhost:4000
RUN corepack pnpm --filter @prswssp/finance-procurement build

FROM base AS runner
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3005
ENV HOSTNAME=0.0.0.0
RUN addgroup -S app && adduser -S app -G app
COPY --from=builder --chown=app:app /app/apps/finance-procurement/.next/standalone ./
COPY --from=builder --chown=app:app /app/apps/finance-procurement/.next/static ./apps/finance-procurement/.next/static
COPY --from=builder --chown=app:app /app/apps/finance-procurement/public ./apps/finance-procurement/public
USER app
EXPOSE 3005
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:3005/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "apps/finance-procurement/server.js"]
