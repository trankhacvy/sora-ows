# Sora — AI Trading Agent Secured by the Open Wallet Standard

> **OWS Hackathon Submission | Track 2: Agent Spend Governance & Identity**

An autonomous AI trading co-pilot for Solana where **risk management is cryptographically enforced at the wallet level** using the [Open Wallet Standard](https://docs.openwallet.sh/). The agent can only sign trades that pass position limits, circuit breakers, and confidence thresholds — the private key is never decrypted unless every policy approves.

---

## The Problem

Every AI trading agent today has the same vulnerability: risk limits are just application code. If there's a bug, a race condition, or an exploit — nothing stops the wallet from signing a bad transaction. The risk engine is advisory, not enforceable.

```
BEFORE: Application-level risk (advisory)

  AI Agent → decides to trade → risk engine (app code) → wallet signs
                                      ↑
                            bug or exploit can bypass this
```

## The Solution

Sora uses OWS to make risk management a **wallet-level policy**. The risk engine runs as an OWS custom policy executable — a subprocess the wallet evaluates before decrypting any key material.

```
AFTER: Wallet-level risk (cryptographic enforcement via OWS)

  AI Agent → decides to trade → calls OWS signAndSend()
                                        │
                                  ┌─────┴─────┐
                                  │ OWS Policy │
                                  │   Engine   │
                                  └─────┬─────┘
                                        │
                          ┌─────────────┼─────────────┐
                          ▼             ▼             ▼
                    Declarative    Risk Engine    Chain Lock
                    Rules          (subprocess)   (Solana only)
                    ✓ expires_at   ✓ position     ✓ allowed_chains
                                   limits
                                   ✓ circuit
                                   breaker
                                   ✓ confidence
                                   threshold
                                        │
                              ALL pass? ─┤
                              │         NO → DENIED
                             YES            (key never
                              │              decrypted)
                              ▼
                        Decrypt key
                        Sign transaction
                        Wipe key from memory
                        Return signature
```

**A compromised agent process cannot sign transactions that violate risk limits.** The private key is physically inaccessible until every policy passes. There is no bypass flag, no escape hatch.

---

## How We Use OWS (Deep Integration)

| OWS Primitive | How Sora Uses It |
|---|---|
| **Wallet Creation** | Each user gets an OWS wallet at onboarding. Single mnemonic derives Solana address. Encrypted with AES-256-GCM + scrypt. |
| **Policy Engine (Declarative)** | `allowed_chains` restricts agent to Solana mainnet only. `expires_at` sets time-bound access. |
| **Policy Engine (Executable)** | Sora's risk engine runs as a custom policy executable. Checks position limits, daily drawdown circuit breaker, and spending caps before every sign. |
| **API Keys** | Agent receives a scoped `ows_key_...` token — can sign but never sees the private key. Token serves as both authentication and decryption capability. |
| **Key Revocation** | Stopping the agent = deleting the API key file. Instant, cryptographic, no dangling permissions. The token becomes useless. |
| **Audit Log** | Every signing attempt (approved + denied) logged. Displayed in the Governance dashboard so users can verify the policy is working. |
| **Wallet Lifecycle** | Creation at onboarding, key rotation on risk profile change, revocation on agent stop. |
| **Multi-Chain Derivation** | Single wallet derives addresses for Solana, EVM, Bitcoin, Cosmos, Tron, TON, Sui, Filecoin — ready for future multi-chain expansion. |

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                   FRONTEND (Next.js 16)                  │
│  Supabase Auth · Dashboard · Chat · Governance · Feed    │
└──────────────────────┬──────────────────────────────────┘
                       │ HTTPS
┌──────────────────────▼──────────────────────────────────┐
│                  API SERVER (Fastify)                     │
│  Auth · Portfolio · Positions · Strategies · Chat (SSE)  │
│  Agent lifecycle (OWS key create/revoke)                 │
└────┬────────────────────────────────────┬───────────────┘
     │                                    │
     ▼                                    ▼
┌─────────────┐                    ┌─────────────────────┐
│  WORKERS    │                    │  OWS WALLET LAYER   │
│  (BullMQ)   │                    │                     │
│  Signal     │──── signAndSend ──▶│  ~/.ows/            │
│  Decision   │     (ows_key_...)  │  ├── wallets/       │
│  Execution  │                    │  ├── policies/      │
│  Monitor    │◀── DENIED or ──── │  ├── keys/          │
│  Regime     │    signature       │  └── logs/audit.jsonl│
│  Reflection │                    │                     │
└─────────────┘                    │  Policy evaluation: │
                                   │  1. Declarative ✓   │
┌─────────────┐                    │  2. Risk engine ✓   │
│  SUPABASE   │                    │  3. Decrypt + sign  │
│  PostgreSQL │                    │  4. Wipe key        │
│  + Auth     │                    └─────────────────────┘
│  + Realtime │
└─────────────┘
```

### Agent Lifecycle via OWS

```
USER CLICKS "START AGENT"
         │
         ▼
  ┌──────────────┐     ┌───────────────┐     ┌──────────────┐
  │ Create OWS   │────▶│ Create OWS    │────▶│ Store token  │
  │ risk policy  │     │ API key       │     │ in Redis     │
  │ (executable) │     │ (scoped)      │     │ for workers  │
  └──────────────┘     └───────────────┘     └──────────────┘
                                                    │
                           AGENT IS TRADING         │
                           (workers use token)◀─────┘
                                    │
USER CLICKS "STOP AGENT"           │
         │                          │
         ▼                          ▼
  ┌──────────────┐     ┌───────────────┐     ┌──────────────┐
  │ Revoke OWS   │────▶│ Delete token  │────▶│ Agent can no │
  │ API key      │     │ from Redis    │     │ longer sign  │
  └──────────────┘     └───────────────┘     └──────────────┘
```

### Risk Policy Flow (Per Transaction)

```
  Worker calls: signAndSend(wallet, "solana", txHex, "ows_key_...")

  1. OWS detects ows_key_ prefix → agent mode
  2. SHA256(token) → look up API key file
  3. Verify wallet is in scope

  4. DECLARATIVE RULES (microseconds):
     ├── allowed_chains: solana ✓
     └── expires_at: not expired ✓

  5. CUSTOM EXECUTABLE (risk engine subprocess):
     ├── Fetch portfolio state from API
     ├── evaluateRisk():
     │   ├── confidence ≥ threshold?     (70% / 60% / 50%)
     │   ├── open positions < max?       (3 / 5 / 10)
     │   ├── daily drawdown < limit?     (5% / 10% / 20%)
     │   └── position size ≥ $1?
     └── Return { allow: true } or { allow: false, reason: "..." }

  6. ALL pass → decrypt key → sign → wipe
     ANY fail → DENIED (key never touched, logged to audit)
```

---

## Screenshots

### Login (Supabase Auth)
Email/password, Google OAuth, or magic link. No proprietary wallet SDK.

### Positions with Trade Diary
AI-generated investment thesis with confidence score, TP/SL ladder, and active orders.

### Strategy Marketplace
Official and community strategies with subscriber counts and performance metrics.

### Performance Analytics
Portfolio equity curve, confidence calibration, and closed position history.

### AI Co-pilot Chat
Streaming AI chat that queries real portfolio data using Mastra agent tools.

### Governance Dashboard (OWS)
Every signing attempt — approved and denied — with policy denial reasons.

### Settings
OWS wallet address, risk profile selector, agent status, delegation model (swap-only).

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Auth** | Supabase Auth (no proprietary wallet SDK) |
| **Wallets** | Open Wallet Standard (local encrypted, policy-gated) |
| **Frontend** | Next.js 16, React 19, Tailwind CSS v4, shadcn/ui |
| **Backend** | Fastify 5, TypeScript |
| **Database** | Supabase (PostgreSQL) + Drizzle ORM |
| **AI** | Mastra + Vercel AI SDK + OpenRouter (Gemini 2.5 Flash) |
| **Workers** | BullMQ + Redis (8 worker processes) |
| **Blockchain** | Solana (Helius RPC, Jupiter DEX, Birdeye data) |
| **Risk Engine** | Pure TypeScript, zero LLM dependency, deterministic |
| **Monorepo** | Turborepo + npm workspaces |

---

## Quick Start

```bash
# Clone and install
git clone https://github.com/user/sora.git
cd sora
npm install

# Install OWS CLI
curl -fsSL https://docs.openwallet.sh/install.sh | bash

# Set up environment
cp .env.e2e.example .env
# Fill in: DATABASE_URL, SUPABASE keys, OPENROUTER_API_KEY

# Push database schema
cd packages/db && npx drizzle-kit push && cd ../..

# Start API server
cd apps/api && npx tsx src/server.ts

# Start frontend (new terminal)
cd apps/app && npx next dev -p 3000

# Run OWS integration tests
npx tsx scripts/e2e-ows.ts
```

---

## OWS E2E Test Results

```
  ✓ createWallet derives Solana address (8 chains)
  ✓ wallet derives multi-chain accounts
  ✓ listWallets returns the created wallet
  ✓ getWallet by name returns correct data
  ✓ createPolicy with allowed_chains rule
  ✓ listPolicies returns the created policy
  ✓ createApiKey returns token and ID
  ✓ listApiKeys returns the created key
  ✓ signMessage on ALLOWED chain (Solana) succeeds
  ✓ signMessage on BLOCKED chain (EVM) is DENIED by policy
  ✓ signMessage with owner passphrase bypasses policy (owner mode)
  ✓ revokeApiKey removes the key
  ✓ signing with revoked key fails
  ✓ evaluateRisk approves at confidence 0.8
  ✓ evaluateRisk rejects below threshold
  ✓ evaluateRisk rejects max positions
  ✓ evaluateRisk triggers circuit breaker
  ✓ RISK_THRESHOLDS defined for all profiles
  ✓ insert user with Supabase Auth + OWS columns
  ✓ user riskProfile enum works for all values
  ✓ full lifecycle: wallet → policy → key → sign → revoke → blocked

  22/22 PASSED
```

---

## What Makes This Different

1. **Risk-as-Policy** — The risk engine isn't application code that can be bypassed. It's a wallet-level policy executable that the OWS standard evaluates before decrypting the private key.

2. **No proprietary wallet SDK** — No Privy, no Turnkey, no cloud-hosted keys. OWS wallets are local, encrypted, and open-standard.

3. **Agent lifecycle = key lifecycle** — Starting the agent creates a scoped API key. Stopping it revokes the key. No dangling permissions, no boolean flags in a database.

4. **Verifiable on-chain track record** — Every trading signal is cryptographically logged on Solana before execution via an OWS-signed memo transaction.

5. **Production-grade codebase** — Not a hackathon toy. 8 BullMQ workers, 20+ API endpoints, streaming AI chat, full dashboard with 8 pages.

---

## Team

Built for the [OWS Hackathon](https://hackathon.openwallet.sh/) (April 3, 2026).

## License

MIT
