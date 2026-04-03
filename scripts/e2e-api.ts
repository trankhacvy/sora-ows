/**
 * E2E API Integration Test
 *
 * Starts the Fastify API server in-process, seeds test data,
 * and hits every endpoint to verify the full request/response cycle.
 *
 * Uses E2E_BYPASS_AUTH=1 to skip Privy JWT verification.
 *
 * Required env: DATABASE_URL, REDIS_URL, OPENROUTER_API_KEY
 * Usage: npx tsx --env-file=.env.local scripts/e2e-api.ts
 */

// ─── Env overrides (before imports) ──────────────────────────────────────────
process.env.E2E_BYPASS_AUTH = "1";
process.env.E2E_FREE_MODELS = process.env.E2E_FREE_MODELS ?? "1";
process.env.BIRDEYE_RATE_LIMIT_MS = process.env.BIRDEYE_RATE_LIMIT_MS ?? "3000";
process.env.REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:6379";
process.env.PORT = "0"; // let OS pick a free port

import Fastify from "fastify";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import { authPlugin } from "../apps/api/src/plugins/auth.js";
import { authRoutes } from "../apps/api/src/routes/auth.js";
import { agentRoutes } from "../apps/api/src/routes/agent.js";
import { portfolioRoutes } from "../apps/api/src/routes/portfolio.js";
import { positionRoutes } from "../apps/api/src/routes/positions.js";
import { strategyRoutes } from "../apps/api/src/routes/strategies.js";
import { subscriptionRoutes } from "../apps/api/src/routes/subscriptions.js";
import { chatRoutes } from "../apps/api/src/routes/chat.js";
import { backtestRoutes } from "../apps/api/src/routes/backtest.js";
import { webhookRoutes } from "../apps/api/src/routes/webhooks.js";
import {
  db, users, strategies, signalLogs, positions, tradeDiaries, orders,
  subscriptions, performanceSnapshots,
} from "@repo/db";
import { eq } from "drizzle-orm";
import type { StrategyConfig } from "@repo/db/types";

// ─── Helpers ─────────────────────────────────────────────────────────────────

let passed = 0;
let failed = 0;

function ts() { return new Date().toISOString().slice(11, 23); }
function log(msg: string) { console.log(`[${ts()}] ${msg}`); }
function divider(title: string) {
  console.log(`\n${"═".repeat(80)}\n  ${title}\n${"═".repeat(80)}\n`);
}

async function test(
  name: string,
  fn: () => Promise<void>,
) {
  try {
    await fn();
    passed++;
    log(`  ✓ ${name}`);
  } catch (err) {
    failed++;
    log(`  ✗ ${name}: ${err instanceof Error ? err.message : err}`);
  }
}

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

// ─── Main ────────────────────────────────────────────────────────────────────

async function main() {
  divider("SORA E2E API INTEGRATION TEST");
  log(`E2E_BYPASS_AUTH=${process.env.E2E_BYPASS_AUTH}`);

  // ── 1. Start Fastify server ────────────────────────────────────────────────

  divider("STEP 1: START API SERVER");

  const app = Fastify({ logger: false });
  await app.register(cors, { origin: "*" });
  await app.register(rateLimit, { max: 1000, timeWindow: "1 minute" });
  await app.register(authPlugin);
  await app.register(authRoutes, { prefix: "/auth" });
  await app.register(agentRoutes, { prefix: "/agent" });
  await app.register(portfolioRoutes, { prefix: "/portfolio" });
  await app.register(positionRoutes, { prefix: "/positions" });
  await app.register(strategyRoutes, { prefix: "/strategies" });
  await app.register(subscriptionRoutes, { prefix: "/subscriptions" });
  await app.register(chatRoutes, { prefix: "/chat" });
  await app.register(backtestRoutes, { prefix: "/backtest" });
  await app.register(webhookRoutes, { prefix: "/webhooks" });
  app.get("/health", async () => ({ status: "ok" }));

  await app.listen({ port: 0, host: "127.0.0.1" });
  const address = app.server.address();
  const port = typeof address === "object" && address ? address.port : 4000;
  const BASE = `http://127.0.0.1:${port}`;
  log(`Server listening on ${BASE}`);

  // ── 2. Seed test data ──────────────────────────────────────────────────────

  divider("STEP 2: SEED DATABASE");

  const uniqueId = `e2e-api-${Date.now()}`;
  const [testUser] = await db.insert(users).values({
    privyUserId: uniqueId,
    privyWalletId: `wallet-${uniqueId}`,
    walletAddress: "E2EApiTestWa11etXXXXXXXXXXXXXXXXXXXXXXXXXX",
    email: "e2e-api@sora.xyz",
    username: `e2e_${uniqueId}`,
    riskProfile: "degen",
    agentStatus: "stopped",
  }).returning();
  log(`User: ${testUser.id}`);

  const strategyConfig: StrategyConfig = {
    tokenBuckets: ["memes"],
    minConfidence: 0.5,
    maxPositions: 10,
    maxPositionSizePct: 0.15,
    regimeBehavior: { trending: "momentum", ranging: "mean_reversion", crash: "reduce" },
  };

  const [testStrategy] = await db.insert(strategies).values({
    creatorId: testUser.id,
    name: `E2E API Strategy ${uniqueId}`,
    description: "Test strategy for API E2E",
    isPublished: true,
    config: strategyConfig,
    monthlyFee: 999,
  }).returning();
  log(`Strategy: ${testStrategy.id}`);

  // Seed a signal log
  const [testSignalLog] = await db.insert(signalLogs).values({
    userId: testUser.id,
    strategyId: testStrategy.id,
    token: "BONK",
    tokenAddress: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
    direction: "buy",
    confidence: 0.72,
    thesisHash: "e2e-test-hash",
    compositeScore: 0.65,
    technicalScore: 0.58,
    onChainScore: 0.71,
    sentimentScore: 0.60,
    regime: "ranging",
  }).returning();

  // Seed a position with diary + orders
  const [testPosition] = await db.insert(positions).values({
    userId: testUser.id,
    signalLogId: testSignalLog.id,
    token: "BONK",
    tokenAddress: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
    status: "open",
    entryPrice: "0.00000580",
    sizeUsdc: "500.00",
    sizeTokens: "86206896",
  }).returning();

  await db.insert(tradeDiaries).values({
    positionId: testPosition.id,
    recommendation: "BUY",
    confidence: 0.72,
    thesis: "BONK showing strong accumulation patterns with whale activity.",
    invalidationCondition: "Break below $0.000004 with volume spike",
    tpLevels: [
      { price: 0.0000087, pctGain: 0.5, sellPct: 0.3, hit: false },
      { price: 0.0000116, pctGain: 1.0, sellPct: 0.4, hit: false },
    ],
    slLevel: { price: 0.00000476, pctLoss: 0.18 },
    timeHorizon: "3-5 days",
    riskReward: 2.5,
  });

  await db.insert(orders).values([
    { positionId: testPosition.id, type: "take_profit", triggerPrice: "0.00000870", pctFromEntry: 0.5, sizeToSellPct: 0.3 },
    { positionId: testPosition.id, type: "stop_loss", triggerPrice: "0.00000476", pctFromEntry: 0.18, sizeToSellPct: 1.0 },
  ]);

  // Seed a perf snapshot
  await db.insert(performanceSnapshots).values({
    userId: testUser.id,
    strategyId: testStrategy.id,
    snapshotDate: new Date().toISOString().split("T")[0],
    portfolioValueUsdc: "10500.00",
    dailyPnl: "150.00",
    totalReturnPct: 5.0,
    sharpeRatio: 1.2,
    maxDrawdown: 3.5,
    winRate: 0.65,
    openPositionCount: 1,
  });

  log("Test data seeded: user + strategy + signal log + position + diary + orders + perf snapshot");

  // Auth headers for all requests
  const authHeaders = {
    "Content-Type": "application/json",
    "x-e2e-user-id": testUser.id,
  };

  // Helper to make requests
  async function api(method: string, path: string, body?: unknown) {
    const headers: Record<string, string> = { "x-e2e-user-id": testUser.id };
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
    }
    const res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const contentType = res.headers.get("content-type") ?? "";
    let data: unknown;
    if (contentType.includes("application/json")) {
      data = await res.json();
    } else {
      data = await res.text();
    }
    return { status: res.status, data, headers: res.headers };
  }

  // ── 3. Test all routes ─────────────────────────────────────────────────────

  divider("STEP 3: TEST API ROUTES");

  // ── Health check ──
  await test("GET /health", async () => {
    const { status, data } = await api("GET", "/health");
    assert(status === 200, `expected 200, got ${status}`);
    assert((data as { status: string }).status === "ok", "expected status: ok");
  });

  // ── Auth ──
  await test("DELETE /auth/session", async () => {
    const { status, data } = await api("DELETE", "/auth/session");
    assert(status === 200, `expected 200, got ${status}`);
    assert((data as { ok: boolean }).ok === true, "expected ok: true");
  });

  // ── Agent control ──
  await test("POST /agent/start", async () => {
    const { status, data } = await api("POST", "/agent/start");
    assert(status === 200, `expected 200, got ${status}`);
    assert((data as { status: string }).status === "active", "expected active");
  });

  await test("POST /agent/pause", async () => {
    const { status, data } = await api("POST", "/agent/pause");
    assert(status === 200, `expected 200, got ${status}`);
    assert((data as { status: string }).status === "paused", "expected paused");
  });

  await test("POST /agent/stop", async () => {
    const { status, data } = await api("POST", "/agent/stop");
    assert(status === 200, `expected 200, got ${status}`);
    assert((data as { status: string }).status === "stopped", "expected stopped");
  });

  // ── Portfolio ──
  await test("GET /portfolio/", async () => {
    const { status, data } = await api("GET", "/portfolio/");
    assert(status === 200, `expected 200, got ${status}`);
    const d = data as { totalValueUsdc: number; agentStatus: string; riskProfile: string };
    log(`    portfolio: value=$${d.totalValueUsdc} agent=${d.agentStatus} risk=${d.riskProfile}`);
    assert(typeof d.totalValueUsdc === "number", "expected totalValueUsdc number");
    assert(d.riskProfile === "degen", "expected degen profile");
  });

  await test("GET /portfolio/performance?range=30", async () => {
    const { status, data } = await api("GET", "/portfolio/performance?range=30");
    assert(status === 200, `expected 200, got ${status}`);
    const d = data as { snapshots: unknown[]; stats: { totalTrades: number } };
    log(`    snapshots: ${d.snapshots.length}, totalTrades: ${d.stats.totalTrades}`);
  });

  // ── Positions ──
  await test("GET /positions/", async () => {
    const { status, data } = await api("GET", "/positions/");
    assert(status === 200, `expected 200, got ${status}`);
    const d = data as { positions: Array<{ id: string; token: string }> };
    assert(d.positions.length >= 1, `expected ≥1 position, got ${d.positions.length}`);
    log(`    positions: ${d.positions.map((p) => `${p.token}(${p.id.slice(0, 8)})`).join(", ")}`);
  });

  await test("GET /positions/:id", async () => {
    const { status, data } = await api("GET", `/positions/${testPosition.id}`);
    assert(status === 200, `expected 200, got ${status}`);
    const d = data as { token: string; tradeDiary: { thesis: string } | null; orders: unknown[]; signalLog: unknown | null };
    assert(d.token === "BONK", "expected BONK");
    assert(d.tradeDiary !== null, "expected trade diary");
    assert(d.orders.length >= 2, `expected ≥2 orders, got ${d.orders.length}`);
    assert(d.signalLog !== null, "expected signal log");
    log(`    position detail: ${d.token} diary=${!!d.tradeDiary} orders=${d.orders.length} signalLog=${!!d.signalLog}`);
  });

  // ── Strategies ──
  await test("GET /strategies/ (marketplace)", async () => {
    const { status, data } = await api("GET", "/strategies/");
    assert(status === 200, `expected 200, got ${status}`);
    const d = data as { strategies: Array<{ id: string; name: string }> };
    assert(d.strategies.length >= 1, "expected ≥1 strategy");
    log(`    strategies: ${d.strategies.length} published`);
  });

  await test("GET /strategies/mine", async () => {
    const { status, data } = await api("GET", "/strategies/mine");
    assert(status === 200, `expected 200, got ${status}`);
    const d = data as { strategies: Array<{ id: string }> };
    assert(d.strategies.length >= 1, "expected ≥1 own strategy");
  });

  await test("GET /strategies/:id", async () => {
    const { status, data } = await api("GET", `/strategies/${testStrategy.id}`);
    assert(status === 200, `expected 200, got ${status}`);
    const d = data as { strategy: { id: string; name: string } };
    assert(d.strategy.id === testStrategy.id, "expected matching strategy ID");
  });

  let createdStrategyId: string;
  await test("POST /strategies/ (create)", async () => {
    const { status, data } = await api("POST", "/strategies/", {
      name: "E2E Created Strategy",
      description: "Created via API test",
      config: strategyConfig,
      monthlyFee: 0,
    });
    assert(status === 200, `expected 200, got ${status}`);
    const d = data as { strategy: { id: string; name: string } };
    createdStrategyId = d.strategy.id;
    log(`    created strategy: ${d.strategy.id}`);
  });

  await test("PUT /strategies/:id (update)", async () => {
    const { status, data } = await api("PUT", `/strategies/${createdStrategyId}`, {
      name: "E2E Updated Strategy",
    });
    assert(status === 200, `expected 200, got ${status}`);
    const d = data as { strategy: { name: string } };
    assert(d.strategy.name === "E2E Updated Strategy", "expected updated name");
  });

  await test("POST /strategies/:id/publish", async () => {
    const { status, data } = await api("POST", `/strategies/${createdStrategyId}/publish`);
    assert(status === 200, `expected 200, got ${status}`);
    const d = data as { strategy: { isPublished: boolean } };
    assert(d.strategy.isPublished === true, "expected published");
  });

  let forkedStrategyId: string;
  await test("POST /strategies/:id/fork", async () => {
    const { status, data } = await api("POST", `/strategies/${testStrategy.id}/fork`);
    assert(status === 200, `expected 200, got ${status}`);
    const d = data as { strategy: { id: string; name: string } };
    forkedStrategyId = d.strategy.id;
    assert(d.strategy.name.includes("Fork"), "expected fork in name");
    log(`    forked strategy: ${d.strategy.id}`);
  });

  // ── Subscriptions ──
  let subscriptionId: string;
  await test("POST /subscriptions/ (subscribe)", async () => {
    const { status, data } = await api("POST", "/subscriptions/", {
      strategyId: testStrategy.id,
    });
    assert(status === 200, `expected 200, got ${status}`);
    const d = data as { subscription: { id: string; status: string } };
    subscriptionId = d.subscription.id;
    assert(d.subscription.status === "active", "expected active sub");
    log(`    subscription: ${d.subscription.id}`);
  });

  await test("GET /subscriptions/", async () => {
    const { status, data } = await api("GET", "/subscriptions/");
    assert(status === 200, `expected 200, got ${status}`);
    const d = data as { subscriptions: Array<{ id: string }> };
    assert(d.subscriptions.length >= 1, "expected ≥1 subscription");
  });

  await test("DELETE /subscriptions/:id", async () => {
    const { status, data } = await api("DELETE", `/subscriptions/${subscriptionId}`);
    assert(status === 200, `expected 200, got ${status}`);
    const d = data as { subscription: { status: string } };
    assert(d.subscription.status === "cancelled", "expected cancelled");
  });

  // ── Webhooks ──
  await test("POST /webhooks/helius", async () => {
    const { status, data } = await api("POST", "/webhooks/helius");
    assert(status === 200, `expected 200, got ${status}`);
    const d = data as { status: string };
    assert(d.status === "not_implemented", "expected not_implemented");
  });

  // ── Auth: 401 without user header ──
  await test("GET /positions/ without auth → 401", async () => {
    const res = await fetch(`${BASE}/positions/`);
    assert(res.status === 401, `expected 401, got ${res.status}`);
  });

  // ── Chat (SSE streaming) — skip if no OPENROUTER_API_KEY ──
  await test("POST /chat/ (SSE stream)", async () => {
    const res = await fetch(`${BASE}/chat/`, {
      method: "POST",
      headers: { "x-e2e-user-id": testUser.id, "Content-Type": "application/json" },
      body: JSON.stringify({ message: "Hello, what can you help me with?" }),
    });
    assert(res.status === 200, `expected 200, got ${res.status}`);
    const text = await res.text();
    assert(text.includes("[DONE]"), "expected [DONE] sentinel in SSE stream");
    const chunks = text.split("\n").filter((l) => l.startsWith("data: ") && !l.includes("[DONE]"));
    log(`    chat SSE: ${chunks.length} data chunks received, stream complete`);
    if (chunks.length > 0) {
      const firstChunk = chunks[0].replace("data: ", "");
      try {
        const parsed = JSON.parse(firstChunk);
        log(`    first chunk: ${JSON.stringify(parsed).slice(0, 100)}`);
      } catch {
        log(`    first chunk (raw): ${firstChunk.slice(0, 100)}`);
      }
    }
  });

  // ── 4. Summary ─────────────────────────────────────────────────────────────

  divider("SUMMARY");
  log(`Passed: ${passed}`);
  log(`Failed: ${failed}`);
  log(`Total:  ${passed + failed}`);

  if (failed === 0) {
    log("\n  ✓ ALL API ROUTES WORKING");
  } else {
    log(`\n  ✗ ${failed} test(s) failed — see errors above`);
  }

  // ── 5. Cleanup ─────────────────────────────────────────────────────────────

  divider("CLEANUP");

  await app.close();
  log("Server closed");

  // Delete test data (reverse FK order)
  await db.delete(subscriptions).where(eq(subscriptions.userId, testUser.id));
  await db.delete(orders).where(eq(orders.positionId, testPosition.id));
  await db.delete(tradeDiaries).where(eq(tradeDiaries.positionId, testPosition.id));
  await db.delete(positions).where(eq(positions.userId, testUser.id));
  await db.delete(signalLogs).where(eq(signalLogs.userId, testUser.id));
  await db.delete(performanceSnapshots).where(eq(performanceSnapshots.userId, testUser.id));
  // Delete strategies created during tests
  for (const sid of [createdStrategyId!, forkedStrategyId!, testStrategy.id].filter(Boolean)) {
    await db.delete(strategies).where(eq(strategies.id, sid)).catch(() => {});
  }
  await db.delete(users).where(eq(users.id, testUser.id));
  log("DB cleaned");

  log(`\nFinished at ${new Date().toISOString()}`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
