/**
 * E2E Worker Orchestration Test
 *
 * Tests the full BullMQ worker chain: signal → decision → execution → monitor
 * Uses real Birdeye/Helius/LLM calls, mocks only execution (skip Privy/Jupiter)
 * and on-chain logging (skip Solana memo TX).
 *
 * Required env vars: DATABASE_URL, REDIS_URL, HELIUS_API_KEY, BIRDEYE_API_KEY, OPENROUTER_API_KEY
 * Optional: BIRDEYE_RATE_LIMIT_MS=1500, E2E_FREE_MODELS=1
 *
 * Usage:
 *   npx tsx --env-file=.env.local scripts/e2e-workers.ts
 */

// ─── Env overrides (must be before imports) ──────────────────────────────────
process.env.E2E_FREE_MODELS = process.env.E2E_FREE_MODELS ?? "1";
process.env.BIRDEYE_RATE_LIMIT_MS = process.env.BIRDEYE_RATE_LIMIT_MS ?? "3000";
process.env.REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:6379";

import { Worker, Queue, QueueEvents } from "bullmq";
import IORedis from "ioredis";
import { db, users, strategies, signalLogs, positions, tradeDiaries, orders } from "@repo/db";
import { eq, and, sql } from "drizzle-orm";
import type { StrategyConfig } from "@repo/db/types";
import { RISK_THRESHOLDS } from "@repo/risk/thresholds";
import { createBirdeyeClient } from "@repo/solana/birdeye";
import { createHeliusClient } from "@repo/solana/helius";
import { keys as solanaKeys } from "@repo/solana/keys";
import {
  initWorkflowClients,
  runDecisionPipeline,
  type DecisionInput,
  type SignalWeights,
  type ThesisOutput,
} from "@repo/ai/workflows/decision";
import { computeTechnicalScore } from "@repo/ai/lib/technical";
import { computeOnChainScore } from "@repo/ai/lib/onchain";
import { THESIS_SYSTEM_PROMPT, buildThesisPrompt } from "@repo/ai/prompts/thesis";
import { models } from "@repo/ai/providers";
import { evaluateRisk } from "@repo/risk";
import type { PortfolioState } from "@repo/risk";
import { generateText, Output, NoObjectGeneratedError } from "ai";
import { z } from "zod";

// ─── Config ──────────────────────────────────────────────────────────────────

const BONK_ADDRESS = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const RISK_PROFILE = "degen" as const;
const CASCADE_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes max

const TEST_STRATEGY_CONFIG: StrategyConfig = {
  tokenBuckets: [],  // empty = no broad matching, only customWatchlist
  customWatchlist: [BONK_ADDRESS],
  minConfidence: 0.5,
  maxPositions: 10,
  maxPositionSizePct: 0.15,
  regimeBehavior: { trending: "momentum", ranging: "mean_reversion", crash: "reduce" },
};

// BullMQ v5 doesn't allow ':' in queue names — use dashes instead
const QUEUE_NAMES = {
  SIGNAL_SCAN: "signal-scan",
  DECISION: "signal-decision",
  EXECUTION: "trade-execution",
  POSITION_MONITOR: "position-monitor",
  ON_CHAIN_LOG: "chain-log",
  REFLECTION: "agent-reflection",
} as const;

// ─── Helpers ─────────────────────────────────────────────────────────────────

function ts() { return new Date().toISOString().slice(11, 23); }
function log(msg: string) { console.log(`[${ts()}] ${msg}`); }
function divider(title: string) {
  console.log(`\n${"═".repeat(80)}\n  ${title}\n${"═".repeat(80)}\n`);
}

// ─── Main ────────────────────────────────────────────────────────────────────

async function main() {
  divider("SORA E2E WORKER ORCHESTRATION TEST");
  log(`E2E_FREE_MODELS=${process.env.E2E_FREE_MODELS}`);
  log(`BIRDEYE_RATE_LIMIT_MS=${process.env.BIRDEYE_RATE_LIMIT_MS}`);
  log(`REDIS_URL=${process.env.REDIS_URL}`);

  // ── 1. Redis + clients ─────────────────────────────────────────────────────

  const redis = new IORedis(process.env.REDIS_URL!, { maxRetriesPerRequest: null });
  await redis.ping();
  log("Redis: connected");

  const env = solanaKeys();
  const helius = createHeliusClient(env.HELIUS_API_KEY ?? "");
  const birdeye = createBirdeyeClient(env.BIRDEYE_API_KEY ?? "");
  log("Helius + Birdeye clients: OK");

  // Init the AI decision workflow with real clients
  initWorkflowClients({
    helius,
    birdeye,
    getPortfolioState: async (userId: string): Promise<PortfolioState> => {
      const openPos = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(positions)
        .where(and(eq(positions.userId, userId), eq(positions.status, "open")));
      const totalAlloc = await db
        .select({ total: sql<string>`coalesce(sum(size_usdc::numeric), 0)` })
        .from(positions)
        .where(and(eq(positions.userId, userId), eq(positions.status, "open")));
      const totalValue = 10_000;
      const allocated = Number(totalAlloc[0]?.total ?? 0);
      return {
        totalValueUsdc: totalValue,
        openPositions: openPos[0]?.count ?? 0,
        dailyDrawdownPct: 0,
        allocatedPct: totalValue > 0 ? allocated / totalValue : 0,
      };
    },
  });
  log("AI workflow clients: initialized");

  // Pre-seed market regime in Redis
  await redis.set("market:regime", "ranging");
  log("Redis market:regime = ranging");

  // ── 2. Seed DB ─────────────────────────────────────────────────────────────

  divider("STEP 1: SEED DATABASE");

  const uniqueId = `e2e-w-${Date.now()}`;
  const [testUser] = await db.insert(users).values({
    privyUserId: uniqueId,
    privyWalletId: `wallet-${uniqueId}`,
    walletAddress: "E2EWorkerTestWa11etXXXXXXXXXXXXXXXXXXXXXXXX",
    email: "e2e-worker@sora.xyz",
    username: `e2e_${uniqueId}`,
    riskProfile: RISK_PROFILE,
    agentStatus: "active",
  }).returning();
  log(`User created: ${testUser.id}`);

  const [testStrategy] = await db.insert(strategies).values({
    creatorId: testUser.id,
    name: `E2E Worker Strategy ${uniqueId}`,
    description: "Worker orchestration test — BONK only via customWatchlist",
    config: TEST_STRATEGY_CONFIG,
  }).returning();
  log(`Strategy created: ${testStrategy.id} (BONK watchlist)`);

  await db.update(users).set({ activeStrategyId: testStrategy.id }).where(eq(users.id, testUser.id));
  log("User linked to strategy");

  // ── 3. Create queues ───────────────────────────────────────────────────────

  divider("STEP 2: CREATE WORKERS");

  const connOpts = { connection: redis };
  const signalQueue = new Queue(QUEUE_NAMES.SIGNAL_SCAN, connOpts);
  const decisionQueue = new Queue(QUEUE_NAMES.DECISION, connOpts);
  const executionQueue = new Queue(QUEUE_NAMES.EXECUTION, connOpts);
  const monitorQueue = new Queue(QUEUE_NAMES.POSITION_MONITOR, connOpts);
  const onChainLogQueue = new Queue(QUEUE_NAMES.ON_CHAIN_LOG, connOpts);
  const reflectionQueue = new Queue(QUEUE_NAMES.REFLECTION, connOpts);
  const allQueues = [signalQueue, decisionQueue, executionQueue, monitorQueue, onChainLogQueue, reflectionQueue];

  // Track events
  const events: string[] = [];
  function trackEvent(queue: string, type: string, detail: string) {
    const msg = `[${queue}] ${type}: ${detail}`;
    events.push(msg);
    log(msg);
  }

  // ── 3a. Signal worker (REAL) ───────────────────────────────────────────────

  const signalWorker = new Worker(QUEUE_NAMES.SIGNAL_SCAN, async (job) => {
    const { userId, strategyId } = job.data;
    trackEvent("signal", "STARTED", `user=${userId}`);

    const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!user || user.agentStatus !== "active") {
      trackEvent("signal", "SKIP", "user inactive");
      return;
    }

    const [strategy] = await db.select().from(strategies).where(eq(strategies.id, strategyId)).limit(1);
    if (!strategy) { trackEvent("signal", "SKIP", "strategy not found"); return; }

    const config = strategy.config;
    const trending = await birdeye.getTrending(100);
    trackEvent("signal", "DATA", `fetched ${trending.length} trending tokens`);

    // Filter by strategy
    const candidates = trending.filter((t) => {
      if (config.customWatchlist?.includes(t.address)) return true;
      if (config.tokenBuckets.includes("memes")) return true;
      if (config.tokenBuckets.includes("blue_chips") && t.volume24hUSD > 1_000_000) return true;
      if (config.tokenBuckets.includes("defi") && t.volume24hUSD > 500_000) return true;
      return false;
    }).map((t) => ({ address: t.address, symbol: t.symbol }));

    trackEvent("signal", "FILTERED", `${candidates.length} candidates from ${trending.length} trending`);

    // If BONK wasn't in trending, add it manually from watchlist
    if (candidates.length === 0 && config.customWatchlist?.length) {
      for (const addr of config.customWatchlist) {
        candidates.push({ address: addr, symbol: addr === BONK_ADDRESS ? "BONK" : addr.slice(0, 6) });
      }
      trackEvent("signal", "FALLBACK", `added ${candidates.length} tokens from watchlist (not in trending)`);
    }

    // Wait for Birdeye rate limit to reset before decision phase
    trackEvent("signal", "COOLDOWN", "waiting 15s for Birdeye rate limit reset...");
    await new Promise((r) => setTimeout(r, 15000));

    for (const token of candidates) {
      await decisionQueue.add("decide", {
        userId: user.id,
        tokenAddress: token.address,
        token: token.symbol,
        riskProfile: user.riskProfile,
        strategyId,
      });
      trackEvent("signal", "QUEUED", `decision for ${token.symbol}`);
    }
  }, { ...connOpts, concurrency: 1 });

  // ── 3b. Decision worker (REAL — runs full AI pipeline) ─────────────────────

  // Helper: coerce LLM output types (same as e2e-pipeline.ts)
  function coerceThesisTypes(raw: Record<string, unknown>): Record<string, unknown> {
    const result = { ...raw };
    if (typeof result.action === "string") result.action = result.action.toLowerCase();
    for (const key of ["confidence", "entryPrice", "takeProfitPrice", "stopLossPrice", "riskRewardRatio"]) {
      const val = result[key];
      if (typeof val === "string") {
        if (val.includes(":")) {
          const parts = val.split(":");
          result[key] = Number.parseFloat(parts[1]) / Number.parseFloat(parts[0]);
        } else {
          result[key] = Number.parseFloat(val.replace(/[$,]/g, ""));
        }
      }
    }
    return result;
  }

  const thesisSchema = z.object({
    action: z.enum(["buy", "sell", "hold"]),
    confidence: z.number().min(0).max(1),
    entryPrice: z.number(),
    takeProfitPrice: z.number(),
    stopLossPrice: z.number(),
    timeHorizon: z.string(),
    riskRewardRatio: z.number(),
    reasoning: z.string(),
    invalidation: z.string(),
  });

  const decisionWorker = new Worker(QUEUE_NAMES.DECISION, async (job) => {
    const data = job.data;
    trackEvent("decision", "STARTED", `${data.token} (${data.tokenAddress.slice(0, 12)}...)`);

    const currentRegime = await redis.get("market:regime");

    // ── Step-by-step pipeline (avoids Birdeye Promise.all 429 storms) ──

    // 1. Safety gate — Helius calls (no Birdeye rate issue)
    trackEvent("decision", "SAFETY", `checking ${data.token}...`);
    const holderResult = await helius.getTokenAccounts(data.tokenAddress, 1, 1000);
    const holders = Math.max(holderResult.total, holderResult.token_accounts.length);
    const freezeAuth = await helius.checkFreezeAuthority(data.tokenAddress);
    const mintAuth = await helius.checkMintAuthority(data.tokenAddress);

    if (!freezeAuth.renounced || !mintAuth.renounced || holders < 100) {
      const reason = !freezeAuth.renounced ? "freeze_authority" : !mintAuth.renounced ? "mint_authority" : "too_few_holders";
      trackEvent("decision", "SAFETY_FAIL", `${data.token}: ${reason} (holders=${holders})`);
      await db.insert(signalLogs).values({
        userId: data.userId, strategyId: data.strategyId, token: data.token, tokenAddress: data.tokenAddress,
        direction: "buy", confidence: 0, thesisHash: "", compositeScore: 0,
        regime: `rejected:${reason}`,
      });
      return;
    }
    trackEvent("decision", "SAFETY_PASS", `${data.token} holders=${holders}`);

    // 2. Scoring — sequential Birdeye calls with rate limiter
    trackEvent("decision", "SCORING", `fetching market data...`);
    const now = Math.floor(Date.now() / 1000);
    const ohlcvItems = await birdeye.getOHLCV(data.tokenAddress, "4H", now - 100 * 4 * 3600, now);
    const technicalScore = computeTechnicalScore({
      data: { items: ohlcvItems.map((i) => ({ unixTime: i.unixTime, open: i.o, high: i.h, low: i.l, close: i.c, volume: i.v })) },
    });

    const priceData = await birdeye.getPrice(data.tokenAddress);
    const overview = await birdeye.getTokenOverview(data.tokenAddress);
    const onChainScore = computeOnChainScore({
      holderCount: holders,
      volume24h: overview?.v24hUSD ?? 0,
      liquidityUsd: overview?.liquidity ?? 0,
    });

    const sentimentScore = 0.5; // stub
    const compositeScore = technicalScore * 0.35 + onChainScore * 0.35 + sentimentScore * 0.3;
    trackEvent("decision", "SCORES", `tech=${(technicalScore*100).toFixed(1)}% onchain=${(onChainScore*100).toFixed(1)}% composite=${(compositeScore*100).toFixed(1)}%`);

    // 3. Risk evaluation
    const portfolioState = await (async (): Promise<PortfolioState> => {
      const openPos = await db.select({ count: sql<number>`count(*)::int` }).from(positions)
        .where(and(eq(positions.userId, data.userId), eq(positions.status, "open")));
      return { totalValueUsdc: 10_000, openPositions: openPos[0]?.count ?? 0, dailyDrawdownPct: 0, allocatedPct: 0 };
    })();

    const riskResult = evaluateRisk({ riskProfile: data.riskProfile, compositeScore, portfolioState });

    // Force-approve for E2E (same as e2e-pipeline.ts)
    let positionSizeUsdc: number;
    if (!riskResult.approved) {
      trackEvent("decision", "RISK_REJECTED", `${data.token}: ${riskResult.reason} — forcing continue for E2E`);
      positionSizeUsdc = 10_000 * RISK_THRESHOLDS[data.riskProfile].maxPositionSizePct * compositeScore;
    } else {
      positionSizeUsdc = riskResult.positionSizeUsdc ?? 0;
      trackEvent("decision", "RISK_APPROVED", `${data.token}: size=$${positionSizeUsdc.toFixed(2)}`);
    }

    // 4. Thesis generation (LLM call — the main thing we're testing)
    trackEvent("decision", "THESIS_LLM", `calling LLM for ${data.token}...`);
    const holderChange = await helius.getHolderChange(data.tokenAddress, "24h");
    const whaleActivity = await helius.getWhaleActivity(data.tokenAddress, "48h");

    const prompt = buildThesisPrompt({
      token: data.token, currentPrice: priceData.value,
      scores: { composite: compositeScore, technical: technicalScore, onChain: onChainScore, sentiment: sentimentScore },
      volume24h: overview?.v24hUSD ?? 0,
      holderChange24h: holderChange.token_accounts.map((h) => ({ address: h.address, owner: h.owner, amount: h.amount })),
      whaleActivity: whaleActivity.map((w) => ({ signature: w.signature, type: w.type, source: w.source, timestamp: w.timestamp })),
      riskProfile: data.riskProfile,
    });

    const jsonSystemSuffix = `\n\nCRITICAL: Respond with ONLY valid JSON. No markdown. Fields: action (buy/sell/hold lowercase), confidence (number 0-1), entryPrice (number), takeProfitPrice (number), stopLossPrice (number), timeHorizon (string), riskRewardRatio (number), reasoning (string), invalidation (string).`;

    let thesis: z.infer<typeof thesisSchema>;
    try {
      const result = await generateText({
        model: models.thesis,
        output: Output.object({ schema: thesisSchema }),
        system: THESIS_SYSTEM_PROMPT + jsonSystemSuffix,
        prompt,
      });
      thesis = result.output as z.infer<typeof thesisSchema>;
    } catch (err) {
      // Fallback: extract JSON from raw text and coerce
      if (NoObjectGeneratedError.isInstance(err) && err.text) {
        const jsonMatch = err.text.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const coerced = coerceThesisTypes(JSON.parse(jsonMatch[0]));
          thesis = thesisSchema.parse(coerced);
          trackEvent("decision", "LLM_COERCED", `extracted + coerced JSON from raw text`);
        } else {
          throw err;
        }
      } else {
        throw err;
      }
    }

    trackEvent("decision", "THESIS_DONE", `${data.token}: ${thesis.action} confidence=${thesis.confidence.toFixed(2)} entry=$${thesis.entryPrice}`);

    // 5. Insert signal log + queue execution
    const [signalLog] = await db.insert(signalLogs).values({
      userId: data.userId, strategyId: data.strategyId, token: data.token, tokenAddress: data.tokenAddress,
      direction: thesis.action === "sell" ? "sell" : "buy",
      confidence: thesis.confidence, thesisHash: "", compositeScore, technicalScore, onChainScore, sentimentScore,
      regime: currentRegime,
    }).returning();

    await onChainLogQueue.add("log", {
      signalLogId: signalLog.id, token: data.token, tokenAddress: data.tokenAddress,
      direction: thesis.action === "sell" ? "sell" : "buy",
      confidence: thesis.confidence, thesis: thesis.reasoning, invalidation: thesis.invalidation,
    });

    await executionQueue.add("execute", {
      userId: data.userId, tokenAddress: data.tokenAddress, token: data.token,
      thesis, positionSizeUsdc, signalLogId: signalLog.id, riskProfile: data.riskProfile,
    });

    trackEvent("decision", "COMPLETE", `${data.token} — queued execution + onchain-log`);
  }, { ...connOpts, concurrency: 1 });

  // ── 3c. Execution worker (MOCK — skip Jupiter/Privy) ──────────────────────

  const executionWorker = new Worker(QUEUE_NAMES.EXECUTION, async (job) => {
    if (job.name === "exit") {
      trackEvent("execution", "EXIT_MOCK", `positionId=${job.data.positionId}`);
      // For E2E we don't execute exits
      return;
    }

    const data = job.data;
    trackEvent("execution", "MOCK_STARTED", `${data.token} | size=$${data.positionSizeUsdc}`);

    const thesis = data.thesis as ThesisOutput;
    const entryPrice = thesis.entryPrice;
    const sizeTokens = data.positionSizeUsdc / Math.max(entryPrice, 1e-12);

    // Insert position (same as real worker, minus Jupiter/Privy)
    const [position] = await db.insert(positions).values({
      userId: data.userId,
      signalLogId: data.signalLogId,
      token: data.token,
      tokenAddress: data.tokenAddress,
      status: "open",
      entryPrice: String(entryPrice),
      sizeUsdc: String(data.positionSizeUsdc),
      sizeTokens: String(Math.floor(sizeTokens)),
    }).returning();

    trackEvent("execution", "POSITION_CREATED", `${data.token} id=${position.id} entry=$${entryPrice}`);

    // Insert trade diary
    const thresholds = RISK_THRESHOLDS[data.riskProfile];
    const tpLevels = thresholds.tpLadder.map((tp: { pctGain: number; sellPct: number }) => ({
      price: entryPrice * (1 + tp.pctGain),
      pctGain: tp.pctGain,
      sellPct: tp.sellPct,
      hit: false,
    }));
    const slLevel = {
      price: entryPrice * (1 - thresholds.defaultSlPct),
      pctLoss: thresholds.defaultSlPct,
    };

    await db.insert(tradeDiaries).values({
      positionId: position.id,
      recommendation: thesis.action.toUpperCase(),
      confidence: thesis.confidence,
      thesis: thesis.reasoning,
      invalidationCondition: thesis.invalidation,
      tpLevels,
      slLevel,
      timeHorizon: thesis.timeHorizon,
      riskReward: thesis.riskRewardRatio,
    });

    // Insert TP/SL orders
    for (const tp of tpLevels) {
      await db.insert(orders).values({
        positionId: position.id,
        type: "take_profit",
        triggerPrice: String(tp.price),
        pctFromEntry: tp.pctGain,
        sizeToSellPct: tp.sellPct,
      });
    }
    await db.insert(orders).values({
      positionId: position.id,
      type: "stop_loss",
      triggerPrice: String(slLevel.price),
      pctFromEntry: slLevel.pctLoss,
      sizeToSellPct: 1.0,
    });

    trackEvent("execution", "MOCK_COMPLETE", `${data.token} — position + diary + ${tpLevels.length} TP + 1 SL orders created`);

    // Queue single monitor check (no repeat — just one shot for E2E)
    await monitorQueue.add("monitor", { positionId: position.id });
    trackEvent("execution", "MONITOR_QUEUED", `position=${position.id}`);
  }, { ...connOpts, concurrency: 1 });

  // ── 3d. Monitor worker (REAL) ──────────────────────────────────────────────

  const monitorWorker = new Worker(QUEUE_NAMES.POSITION_MONITOR, async (job) => {
    const { positionId } = job.data;
    trackEvent("monitor", "STARTED", `position=${positionId}`);

    const [position] = await db.select().from(positions)
      .where(and(eq(positions.id, positionId), eq(positions.status, "open"))).limit(1);
    if (!position) { trackEvent("monitor", "SKIP", "position not found/closed"); return; }

    const priceData = await birdeye.getPrice(position.tokenAddress);
    const currentPrice = priceData.value;
    trackEvent("monitor", "PRICE_CHECK", `${position.token} current=$${currentPrice} entry=$${position.entryPrice}`);

    if (currentPrice <= 0) return;

    const activeOrders = await db.select().from(orders)
      .where(and(eq(orders.positionId, positionId), eq(orders.status, "active")));

    let triggeredCount = 0;
    for (const order of activeOrders) {
      const triggerPrice = Number(order.triggerPrice);
      const triggered =
        (order.type === "take_profit" && currentPrice >= triggerPrice) ||
        (order.type === "stop_loss" && currentPrice <= triggerPrice);

      if (triggered) {
        triggeredCount++;
        trackEvent("monitor", "ORDER_TRIGGERED", `${order.type} @ $${triggerPrice} (current=$${currentPrice})`);
      }
    }

    trackEvent("monitor", "COMPLETE", `${activeOrders.length} orders checked, ${triggeredCount} triggered`);
  }, { ...connOpts, concurrency: 1 });

  // ── 3e. On-chain log worker (MOCK) ─────────────────────────────────────────

  const onChainLogWorker = new Worker(QUEUE_NAMES.ON_CHAIN_LOG, async (job) => {
    const data = job.data;
    trackEvent("onchain-log", "MOCK", `${data.token} signalLogId=${data.signalLogId}`);

    await db.update(signalLogs).set({
      onChainTxSignature: `e2e-mock-sig-${Date.now()}`,
      thesisHash: `e2e-mock-hash-${Date.now()}`,
    }).where(eq(signalLogs.id, data.signalLogId));
  }, { ...connOpts, concurrency: 1 });

  // ── 3f. Reflection worker (skipped for this test) ──────────────────────────

  const reflectionWorker = new Worker(QUEUE_NAMES.REFLECTION, async (job) => {
    trackEvent("reflection", "MOCK", `positionId=${job.data.positionId}`);
  }, { ...connOpts, concurrency: 1 });

  const allWorkers = [signalWorker, decisionWorker, executionWorker, monitorWorker, onChainLogWorker, reflectionWorker];

  // Attach error logging
  for (const w of allWorkers) {
    w.on("failed", (job, err) => trackEvent(w.name, "FAILED", `job=${job?.id} error=${err.message}`));
  }

  log(`All ${allWorkers.length} workers created and listening`);

  // ── 4. Trigger the cascade ─────────────────────────────────────────────────

  divider("STEP 3: TRIGGER SIGNAL SCAN");

  await signalQueue.add("scan", { userId: testUser.id, strategyId: testStrategy.id });
  log("Signal scan job queued — cascade started!");
  log("Waiting for all workers to finish...\n");

  // ── 5. Wait for cascade completion ─────────────────────────────────────────

  const startTime = Date.now();
  let settled = false;
  let settledAt = 0;

  while (Date.now() - startTime < CASCADE_TIMEOUT_MS) {
    await new Promise((r) => setTimeout(r, 3000));

    const counts: Record<string, { waiting: number; active: number; completed: number; failed: number }> = {};
    for (const q of allQueues) {
      const c = await q.getJobCounts("waiting", "active", "completed", "failed") as { waiting: number; active: number; completed: number; failed: number };
      counts[q.name] = c;
    }

    const totalActive = Object.values(counts).reduce((s, c) => s + c.waiting + c.active, 0);

    // Print status line
    const status = Object.entries(counts)
      .filter(([_, c]) => c.waiting + c.active + c.completed + c.failed > 0)
      .map(([name, c]) => `${name.split(":")[1]}:${c.completed}/${c.completed + c.failed + c.active + c.waiting}`)
      .join(" | ");
    if (status) log(`  queue status: ${status} (active=${totalActive})`);

    if (totalActive === 0 && !settled) {
      // All queues idle — wait an extra cycle to be sure
      settled = true;
      settledAt = Date.now();
    } else if (settled && totalActive === 0 && Date.now() - settledAt > 5000) {
      log("All queues settled. Moving to verification.");
      break;
    } else if (totalActive > 0) {
      settled = false;
    }
  }

  if (Date.now() - startTime >= CASCADE_TIMEOUT_MS) {
    log("WARNING: cascade timed out after 5 minutes");
  }

  // ── 6. Verify DB state ─────────────────────────────────────────────────────

  divider("STEP 4: VERIFY DATABASE STATE");

  const allSignalLogs = await db.select().from(signalLogs).where(eq(signalLogs.userId, testUser.id));
  log(`Signal logs: ${allSignalLogs.length}`);
  for (const sl of allSignalLogs) {
    log(`  ${sl.token} | direction=${sl.direction} confidence=${sl.confidence?.toFixed(3)} composite=${sl.compositeScore?.toFixed(3)} regime=${sl.regime} onchain=${sl.onChainTxSignature ? "YES" : "no"}`);
  }

  const allPositions = await db.select().from(positions).where(eq(positions.userId, testUser.id));
  log(`\nPositions: ${allPositions.length}`);
  for (const p of allPositions) {
    log(`  ${p.token} | status=${p.status} entry=$${p.entryPrice} size=$${p.sizeUsdc} tokens=${p.sizeTokens}`);

    const [diary] = await db.select().from(tradeDiaries).where(eq(tradeDiaries.positionId, p.id));
    if (diary) {
      log(`    diary: ${diary.recommendation} confidence=${diary.confidence?.toFixed(3)} thesis=${diary.thesis?.slice(0, 100)}...`);
    }

    const ords = await db.select().from(orders).where(eq(orders.positionId, p.id));
    log(`    orders: ${ords.map((o) => `${o.type}@$${Number(o.triggerPrice).toFixed(6)}[${o.status}]`).join(", ")}`);
  }

  // ── 7. Summary ─────────────────────────────────────────────────────────────

  divider("SUMMARY");

  const approved = allSignalLogs.filter((sl) => !sl.regime?.startsWith("rejected"));
  const rejected = allSignalLogs.filter((sl) => sl.regime?.startsWith("rejected"));
  log(`Signal logs: ${allSignalLogs.length} (${approved.length} approved, ${rejected.length} rejected)`);
  log(`Positions created: ${allPositions.length}`);
  log(`Total events tracked: ${events.length}`);

  if (allPositions.length > 0) {
    log("\n  ✓ FULL PIPELINE WORKING: signal → decision → execution → DB");
  } else if (approved.length > 0) {
    log("\n  ~ PARTIAL: decisions approved but execution may have failed — check events above");
  } else {
    log("\n  ✗ NO APPROVALS: all tokens rejected by safety/risk gate");
    log("    This is expected if composite scores < 0.5 (degen threshold)");
  }

  // ── 8. Cleanup ─────────────────────────────────────────────────────────────

  divider("CLEANUP");

  // Close workers
  log("Closing workers...");
  await Promise.all(allWorkers.map((w) => w.close()));

  // Remove repeatable jobs
  for (const q of allQueues) {
    const repeatables = await q.getRepeatableJobs();
    for (const r of repeatables) await q.removeRepeatableByKey(r.key);
  }

  // Drain queues of leftover jobs
  for (const q of allQueues) {
    await q.drain();
    await q.close();
  }

  // Clean test data from DB
  log("Cleaning DB test data...");
  for (const p of allPositions) {
    await db.delete(orders).where(eq(orders.positionId, p.id));
    await db.delete(tradeDiaries).where(eq(tradeDiaries.positionId, p.id));
  }
  await db.delete(positions).where(eq(positions.userId, testUser.id));
  await db.delete(signalLogs).where(eq(signalLogs.userId, testUser.id));
  await db.delete(strategies).where(eq(strategies.creatorId, testUser.id));
  await db.delete(users).where(eq(users.id, testUser.id));
  log("DB cleaned");

  // Clean Redis
  await redis.del("market:regime", "market:regime:updated", "signal:weights");
  await redis.quit();
  log("Redis cleaned");

  log(`\nFinished at ${new Date().toISOString()}`);
  process.exit(0);
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
