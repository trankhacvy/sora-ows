# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Sora is an AI-powered trading co-pilot for Solana. Users deposit funds, configure risk tolerance, and Sora watches the market 24/7 — analyzing tokens, filtering scams, building trade theses, and executing trades autonomously with a verifiable on-chain track record.

Product docs are in `docs/01_product_overview.md` and `docs/02_system_design.md`.

## Tech Stack

- **Monorepo**: Turborepo + npm workspaces
- **Frontend**: Next.js 16 (App Router), React 19, TypeScript 5.9
- **Styling**: Tailwind CSS v4 + shadcn/ui (Radix primitives)
- **Fonts**: Geist Sans/Mono
- **Linting/Formatting**: Biome via ultracite presets
- **Testing**: Vitest + Testing Library
- **Env validation**: `@t3-oss/env-nextjs` with Zod schemas
- **Observability**: Sentry + Logtail (BetterStack)
- **Analytics**: PostHog + Google Analytics + Vercel Analytics

## Commands

```bash
npm run dev          # Start all apps in dev mode
npm run build        # Build all packages and apps
npm run check        # Lint check (Biome via ultracite)
npm run fix          # Auto-fix lint issues
npm run test         # Run all tests

# App-specific (from apps/app/)
npm run dev          # Dev server on port 3000
npm run typecheck    # TypeScript check without emit
npm run test         # Vitest tests
```

Generate a new package: `npx turbo gen init`

## Architecture

```
apps/
  app/              ← Main Next.js 16 web app (port 3000)
packages/
  ai/               ← Vercel AI SDK wrapper (@ai-sdk/openai)
  analytics/        ← PostHog + GA provider and server client
  design-system/    ← shadcn/ui components, theme, fonts, utilities
  next-config/      ← Shared Next.js config (PostHog rewrites, bundle analyzer)
  observability/    ← Sentry init (client/server/edge) + Logtail logging
  seo/              ← createMetadata() helper + JSON-LD component
  typescript-config/ ← Shared tsconfig presets
```

### Environment Variables

Each package defines its own env keys in `keys.ts` using `@t3-oss/env-nextjs`. The app composes them in `apps/app/env.ts` via `createEnv({ extends: [...] })`. Required env var for local dev: `NEXT_PUBLIC_APP_URL`.

Local env file: `apps/app/.env.local`

### Design System

UI components live in `packages/design-system/components/ui/` (shadcn/ui generated — excluded from Biome linting). Import components as `@repo/design-system/components/ui/button`. Use `cn()` from `@repo/design-system/lib/utils` for class merging.

The root provider chain in `app/layout.tsx`: `AnalyticsProvider` → `DesignSystemProvider` (wraps ThemeProvider + TooltipProvider + Toaster).

### Next.js Config Composition

Config is composed via wrapper functions in `apps/app/next.config.ts`:
```
withLogging(config)  →  optionally withSentry  →  optionally withAnalyzer
```

## Planned Architecture (not yet implemented)

Per `docs/02_system_design.md`, the full system will include:
- **Auth**: Privy (social login + embedded Solana wallets)
- **API**: Fastify REST server (separate from Next.js)
- **Database**: Drizzle ORM + Supabase (PostgreSQL)
- **Workers**: BullMQ + Redis for AI pipeline
- **AI**: Mastra workflows + Vercel AI SDK + OpenRouter (multi-model)
- **Blockchain**: Solana Agent Kit + Jupiter SDK + Helius RPC
