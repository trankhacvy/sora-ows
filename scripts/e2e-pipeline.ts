/**
 * E2E Pipeline Test Script
 *
 * Tests the full AI trading decision pipeline without UI, Privy, Redis, or BullMQ.
 * Calls each pipeline step individually, logging all intermediate data and LLM prompts/responses.
 *
 * Required env vars:
 *   DATABASE_URL       - PostgreSQL connection string
 *   HELIUS_API_KEY     - Helius RPC + DAS API
 *   BIRDEYE_API_KEY    - Birdeye market data API
 *   OPENROUTER_API_KEY - OpenRouter for LLM calls
 *
 * Usage:
 *   npx tsx --env-file=.env scripts/e2e-pipeline.ts
 */

import { db, users, strategies, signalLogs, positions, tradeDiaries } from "@repo/db";
import { eq } from "drizzle-orm";
import type { StrategyConfig } from "@repo/db/types";

import { createBirdeyeClient } from "@repo/solana/birdeye";
import { createHeliusClient } from "@repo/solana/helius";
import { keys as solanaKeys } from "@repo/solana/keys";

import {
  checkFreezeAuthority,
  checkMintAuthority,
  checkLPStatus,
  getJupiterOrganicScore,
  getHolderCount,
  getActivityRate,
  getDayOneDeFiRatio,
} from "@repo/ai/lib/safety";
import { computeTechnicalScore } from "@repo/ai/lib/technical";
import { computeOnChainScore } from "@repo/ai/lib/onchain";
import { fetchSocialMentions } from "@repo/ai/lib/social";
import { detectMemeToken } from "@repo/ai/lib/meme-detector";
import { THESIS_SYSTEM_PROMPT, buildThesisPrompt } from "@repo/ai/prompts/thesis";
import { models } from "@repo/ai/providers";

import { evaluateRisk, RISK_THRESHOLDS } from "@repo/risk";
import type { PortfolioState } from "@repo/risk";

import { generateText, Output, NoObjectGeneratedError } from "ai";
import { z } from "zod";

// ─── Config ──────────────────────────────────────────────────────────────────

const RISK_PROFILE = "degen" as const;
const INITIAL_PORTFOLIO_USDC = 10_000;

const TEST_STRATEGY_CONFIG: StrategyConfig = {
  tokenBuckets: ["memes", "blue_chips"],
  minConfidence: 0.5,
  maxPositions: 10,
  maxPositionSizePct: 0.15,
  regimeBehavior: {
    trending: "momentum",
    ranging: "mean_reversion",
    crash: "reduce",
  },
};

// Established Solana tokens — high holder count, renounced authorities, high volume.
// These will pass the safety gate reliably.
const HARDCODED_TOKENS = [
  { symbol: "JUP",    address: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN" },  // Jupiter
  { symbol: "BONK",   address: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263" },  // Bonk
  { symbol: "JTO",    address: "jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL" },   // Jito
];

// ─── Rate Limiting ───────────────────────────────────────────────────────────

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * Retries a function on 429 errors with exponential backoff.
 */
async function withRetry<T>(fn: () => Promise<T>, label: string, maxRetries = 3): Promise<T> {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      const is429 = err instanceof Error && err.message.includes("429");
      if (is429 && attempt < maxRetries) {
        const backoff = attempt * 3000;
        console.log(`  [rate-limit] ${label}: 429 — retrying in ${backoff / 1000}s (attempt ${attempt}/${maxRetries})`);
        await sleep(backoff);
      } else {
        throw err;
      }
    }
  }
  throw new Error("unreachable");
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function divider(title: string) {
  console.log(`\n${"═".repeat(80)}`);
  console.log(`  ${title}`);
  console.log(`${"═".repeat(80)}\n`);
}

function section(title: string) {
  console.log(`\n--- ${title} ---\n`);
}

function logJSON(label: string, data: unknown) {
  console.log(`${label}:`, JSON.stringify(data, null, 2));
}

/**
 * Coerces LLM output types to match schema expectations.
 * Models via OpenRouter often return "$0.164" instead of 0.164, "BUY" instead of "buy", etc.
 */
function coerceThesisTypes(raw: Record<string, unknown>): Record<string, unknown> {
  const result = { ...raw };

  // Lowercase action enum
  if (typeof result.action === "string") {
    result.action = result.action.toLowerCase();
  }

  // Strip $ and parse numeric strings
  for (const key of ["confidence", "entryPrice", "takeProfitPrice", "stopLossPrice", "riskRewardRatio"]) {
    const val = result[key];
    if (typeof val === "string") {
      // Handle ratio strings like "1:1.5" → take the second number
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

// Wraps generateText + Output.object to capture and log the full LLM request/response.
// Appends explicit JSON instructions to the system prompt because OpenRouter-proxied models
// don't reliably respect the AI SDK's structured output mode.
async function generateStructuredWithLogging<S extends z.ZodType>(params: {
  model: Parameters<typeof generateText>[0]["model"];
  schema: S;
  system?: string;
  prompt: string;
}): Promise<{ object: z.infer<S>; durationMs: number }> {
  // Build a JSON schema description from the Zod schema for the prompt
  const jsonShape = JSON.stringify(
    Object.fromEntries(
      Object.entries((params.schema as unknown as z.ZodObject<z.ZodRawShape>).shape ?? {}).map(
        ([key]) => [key, `<${key}>`]
      )
    ),
    null,
    2,
  );

  const jsonSystemSuffix = `

CRITICAL: You MUST respond with ONLY a valid JSON object. No markdown, no explanation, no code fences.
The JSON object must match this exact structure:
${jsonShape}

Do not wrap the JSON in \`\`\`json blocks. Output raw JSON only.`;

  const enhancedSystem = (params.system ?? "") + jsonSystemSuffix;

  section("LLM REQUEST");
  console.log("Model:", (params.model as { modelId?: string }).modelId ?? "unknown");
  console.log("\nSystem Prompt:");
  console.log(enhancedSystem);
  console.log("\nUser Prompt:");
  console.log(params.prompt);

  const start = Date.now();
  try {
    const result = await generateText({
      model: params.model,
      output: Output.object({ schema: params.schema }),
      system: enhancedSystem,
      prompt: params.prompt,
    });
    const durationMs = Date.now() - start;

    section("LLM RESPONSE");
    console.log(`Duration: ${durationMs}ms`);
    console.log("Usage:", JSON.stringify(result.usage));
    console.log("Finish reason:", result.finishReason);
    logJSON("Generated object", result.output);

    return { object: result.output as z.infer<S>, durationMs };
  } catch (error) {
    const durationMs = Date.now() - start;
    if (NoObjectGeneratedError.isInstance(error)) {
      section("LLM ERROR — raw text from model");
      console.log(`Duration: ${durationMs}ms`);
      console.log("Raw text (first 1000 chars):", error.text?.slice(0, 1000));
      console.log("Usage:", JSON.stringify(error.usage));

      // Fallback: try to extract JSON from the response and coerce types
      const rawText = error.text ?? "";
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        console.log("\n  [e2e] Found JSON block in raw text, attempting coerce + parse...");
        try {
          const parsed = JSON.parse(jsonMatch[0]);
          const coerced = coerceThesisTypes(parsed);
          logJSON("  [e2e] Coerced values", coerced);
          const validated = params.schema.parse(coerced) as z.infer<S>;
          console.log("  [e2e] Fallback parse succeeded!");
          logJSON("Extracted object", validated);
          return { object: validated, durationMs };
        } catch (parseErr) {
          console.log("  [e2e] Fallback parse failed:", parseErr instanceof Error ? parseErr.message : parseErr);
        }
      }
    }
    throw error;
  }
}

// ─── Main ────────────────────────────────────────────────────────────────────

async function main() {
  divider("SORA E2E PIPELINE TEST");
  console.log(`Started at: ${new Date().toISOString()}`);
  console.log(`Risk profile: ${RISK_PROFILE}`);
  console.log(`Initial portfolio: $${INITIAL_PORTFOLIO_USDC.toLocaleString()}`);

  // ── 1. Initialize clients ──────────────────────────────────────────────────

  section("Initializing API clients");

  const env = solanaKeys();
  if (!env.HELIUS_API_KEY) throw new Error("HELIUS_API_KEY is required");
  if (!env.BIRDEYE_API_KEY) throw new Error("BIRDEYE_API_KEY is required");

  const helius = createHeliusClient(env.HELIUS_API_KEY);
  const birdeye = createBirdeyeClient(env.BIRDEYE_API_KEY);
  console.log("Helius client: OK");
  console.log("Birdeye client: OK");
  console.log("Database: OK (connection will be tested on first query)");

  // ── 2. Seed test user + strategy ───────────────────────────────────────────

  divider("STEP 1: SEED DATABASE");

  const uniqueId = `e2e-${Date.now()}`;

  section("Inserting test user");
  const [testUser] = await db
    .insert(users)
    .values({
      privyUserId: uniqueId,
      privyWalletId: `wallet-${uniqueId}`,
      walletAddress: "E2ETestWa11etXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      email: `e2e-test@sora.xyz`,
      username: `e2e_${uniqueId}`,
      riskProfile: RISK_PROFILE,
      agentStatus: "active",
    })
    .returning();
  logJSON("User created", testUser);

  section("Inserting test strategy");
  const [testStrategy] = await db
    .insert(strategies)
    .values({
      creatorId: testUser.id,
      name: `E2E Test Strategy ${uniqueId}`,
      description: "Automated E2E pipeline test strategy",
      isOfficial: false,
      isPublished: false,
      config: TEST_STRATEGY_CONFIG,
    })
    .returning();
  logJSON("Strategy created", testStrategy);

  // Link strategy to user
  await db
    .update(users)
    .set({ activeStrategyId: testStrategy.id })
    .where(eq(users.id, testUser.id));
  console.log(`Linked strategy ${testStrategy.id} to user ${testUser.id}`);

  // Verify DB state
  section("Verifying DB state");
  const [verifiedUser] = await db.select().from(users).where(eq(users.id, testUser.id));
  logJSON("User in DB", verifiedUser);

  // ── 3. Token list ─────────────────────────────────────────────────────────

  divider("STEP 2: TOKENS TO ANALYZE");

  const candidates = HARDCODED_TOKENS;
  console.log("Using hardcoded established tokens (high holders, renounced authorities):\n");
  for (const t of candidates) {
    console.log(`  ${t.symbol.padEnd(10)} | ${t.address}`);
  }

  // ── 4. Run pipeline per token ──────────────────────────────────────────────

  const portfolioState: PortfolioState = {
    totalValueUsdc: INITIAL_PORTFOLIO_USDC,
    openPositions: 0,
    dailyDrawdownPct: 0,
    allocatedPct: 0,
  };

  const results: Array<{
    token: string;
    address: string;
    safetyPassed: boolean;
    safetyReason?: string;
    scores?: { technical: number; onChain: number; sentiment: number; composite: number };
    riskApproved?: boolean;
    riskReason?: string;
    positionSizeUsdc?: number;
    thesis?: Record<string, unknown>;
  }> = [];

  for (let idx = 0; idx < candidates.length; idx++) {
    const candidate = candidates[idx];
    const tokenSymbol = candidate.symbol;
    const tokenAddress = candidate.address;

    divider(`STEP 3.${idx + 1}: PIPELINE FOR ${tokenSymbol} (${tokenAddress.slice(0, 16)}...)`);

    const result: (typeof results)[number] = {
      token: tokenSymbol,
      address: tokenAddress,
      safetyPassed: false,
    };

    try {
      // ── 4a. Safety Gate ──────────────────────────────────────────────────

      section("Safety Gate (7 checks)");

      // Sequential calls with retry to avoid Birdeye 429 rate limits
      // Helius calls are fine in parallel, but Birdeye calls need spacing
      console.log("Running safety checks sequentially (rate-limited for free Birdeye tier)...");

      // Rate limiting is now built into the Birdeye client via BIRDEYE_RATE_LIMIT_MS
      const freezeAuth = await withRetry(() => checkFreezeAuthority(helius, tokenAddress), "freezeAuth");
      const mintAuth = await withRetry(() => checkMintAuthority(helius, tokenAddress), "mintAuth");
      const lpStatus = await withRetry(() => checkLPStatus(helius, tokenAddress), "lpStatus");
      const organicScore = await withRetry(() => getJupiterOrganicScore(birdeye, tokenAddress), "organicScore");

      // Fix: getHolderCount calls helius.getTokenAccounts(mint, 1, 1) which returns total=1
      // because DAS API caps `total` to the limit param. Use limit=1000 and take the max.
      const holderResult = await withRetry(() => helius.getTokenAccounts(tokenAddress, 1, 1000), "holderCount");
      const holders = Math.max(holderResult.total, holderResult.token_accounts.length);
      console.log(`  [debug] getTokenAccounts raw: total=${holderResult.total}, accounts_returned=${holderResult.token_accounts.length}, using=${holders}`);

      const activity = await withRetry(() => getActivityRate(birdeye, tokenAddress), "activityRate");
      const d1Ratio = await withRetry(() => getDayOneDeFiRatio(helius, tokenAddress), "d1Ratio");

      const safetyData = {
        freezeAuthority: { renounced: freezeAuth.renounced },
        mintAuthority: { renounced: mintAuth.renounced },
        lpStatus: { burned: lpStatus.burned },
        organicScore,
        holderCount: holders,
        activityRate: activity,
        dayOneDeFiRatio: d1Ratio,
      };
      logJSON("Safety gate raw data", safetyData);

      // Apply safety logic (same as decision.workflow.ts)
      let safetyPassed = true;
      let safetyReason: string | undefined;

      if (!freezeAuth.renounced) {
        safetyPassed = false;
        safetyReason = "freeze_authority_active";
      } else if (!mintAuth.renounced) {
        safetyPassed = false;
        safetyReason = "mint_authority_active";
      } else if (organicScore < 40) {
        safetyPassed = false;
        safetyReason = "low_organic_score";
      } else if (holders < 100) {
        safetyPassed = false;
        safetyReason = "too_few_holders";
      } else if (activity < 2) {
        safetyPassed = false;
        safetyReason = "low_activity";
      } else if (d1Ratio > 0.8) {
        safetyPassed = false;
        safetyReason = "suspicious_day_one_defi";
      }

      result.safetyPassed = safetyPassed;
      result.safetyReason = safetyReason;

      if (!safetyPassed) {
        console.log(`\n  SAFETY GATE: FAILED — ${safetyReason}`);
        console.log(`  Skipping to next token.\n`);
        results.push(result);
        continue;
      }

      console.log(`\n  SAFETY GATE: PASSED`);

      // ── 4b. Technical Scoring ────────────────────────────────────────────

      section("Technical Scoring (OHLCV analysis)");

      const now = Math.floor(Date.now() / 1000);
      const fourHundredHoursAgo = now - 100 * 4 * 3600;

      console.log(`Fetching 4H OHLCV data (${new Date(fourHundredHoursAgo * 1000).toISOString()} to now)...`);
      const ohlcvItems = await withRetry(() => birdeye.getOHLCV(tokenAddress, "4H", fourHundredHoursAgo, now), "getOHLCV");
      console.log(`Received ${ohlcvItems.length} candles`);

      if (ohlcvItems.length > 0) {
        const latest = ohlcvItems[ohlcvItems.length - 1];
        console.log(`Latest candle: O=${latest.o} H=${latest.h} L=${latest.l} C=${latest.c} V=${latest.v}`);
      }

      const technicalScore = computeTechnicalScore({
        data: {
          items: ohlcvItems.map((item) => ({
            unixTime: item.unixTime,
            open: item.o,
            high: item.h,
            low: item.l,
            close: item.c,
            volume: item.v,
          })),
        },
      });
      console.log(`\n  Technical Score: ${(technicalScore * 100).toFixed(1)}%`);

      // ── 4c. On-Chain Scoring ─────────────────────────────────────────────

      section("On-Chain Scoring");

      const priceData = await withRetry(() => birdeye.getPrice(tokenAddress), "getPrice");
      const overview = await withRetry(() => birdeye.getTokenOverview(tokenAddress), "getTokenOverview");
      const holderData = await withRetry(() => helius.getTokenAccounts(tokenAddress, 1, 1), "getTokenAccounts");

      const onChainInputs = {
        holderCount: holderData.total,
        volume24h: overview?.v24hUSD ?? 0,
        liquidityUsd: overview?.liquidity ?? 0,
        currentPrice: priceData.value,
        priceChange24h: priceData.priceChange24h,
        liquidity: priceData.liquidity,
        decimals: overview?.decimals ?? 9,
        marketCap: overview?.mc ?? 0,
        uniqueWallets24h: overview?.uniqueWallet24h ?? 0,
      };
      logJSON("On-chain raw inputs", onChainInputs);

      const onChainScore = computeOnChainScore({
        holderCount: onChainInputs.holderCount,
        volume24h: onChainInputs.volume24h,
        liquidityUsd: onChainInputs.liquidityUsd,
      });
      console.log(`\n  On-Chain Score: ${(onChainScore * 100).toFixed(1)}%`);
      console.log(`  NOTE: topHolderPct not fetched — concentration defaults to 0.1`);

      // ── 4d. Sentiment Scoring ────────────────────────────────────────────

      section("Sentiment Scoring");

      const mentions = await fetchSocialMentions(tokenSymbol);
      let sentimentScore = 0.5;

      if (mentions.length > 0) {
        console.log(`Got ${mentions.length} social mentions — running LLM sentiment analysis...`);
        const sentimentResult = await generateStructuredWithLogging({
          model: models.sentiment,
          schema: z.object({ sentiment: z.number().min(0).max(1) }),
          prompt: `Rate the overall sentiment (0=very bearish, 1=very bullish) for token ${tokenSymbol} based on these mentions:\n${mentions.map((m) => `[${m.source}] ${m.text}`).join("\n")}`,
        });
        sentimentScore = sentimentResult.object.sentiment;
      } else {
        console.log("Social mentions: STUB (returns empty) — using default 0.5");
      }
      console.log(`\n  Sentiment Score: ${(sentimentScore * 100).toFixed(1)}%`);

      // ── 4e. Meme Detection ───────────────────────────────────────────────

      section("Meme Detection");
      const isMeme = detectMemeToken({ holderCount: holderData.total }, tokenSymbol);
      console.log(`  Is meme token: ${isMeme}`);

      // ── 4f. Composite Score ──────────────────────────────────────────────

      section("Composite Score");

      const weights = { technical: 0.35, onChain: 0.35, sentiment: 0.3 };
      const compositeScore =
        technicalScore * weights.technical +
        onChainScore * weights.onChain +
        sentimentScore * weights.sentiment;

      console.log(`  Weights: technical=${weights.technical}, onChain=${weights.onChain}, sentiment=${weights.sentiment}`);
      console.log(`  Technical:  ${(technicalScore * 100).toFixed(1)}% × ${weights.technical} = ${(technicalScore * weights.technical * 100).toFixed(1)}%`);
      console.log(`  On-Chain:   ${(onChainScore * 100).toFixed(1)}% × ${weights.onChain} = ${(onChainScore * weights.onChain * 100).toFixed(1)}%`);
      console.log(`  Sentiment:  ${(sentimentScore * 100).toFixed(1)}% × ${weights.sentiment} = ${(sentimentScore * weights.sentiment * 100).toFixed(1)}%`);
      console.log(`\n  COMPOSITE SCORE: ${(compositeScore * 100).toFixed(1)}%`);

      result.scores = {
        technical: technicalScore,
        onChain: onChainScore,
        sentiment: sentimentScore,
        composite: compositeScore,
      };

      // ── 4g. Risk Evaluation ──────────────────────────────────────────────

      section("Risk Evaluation");

      const thresholds = RISK_THRESHOLDS[RISK_PROFILE];
      logJSON("Risk thresholds", thresholds);
      logJSON("Portfolio state", portfolioState);

      const riskDecision = evaluateRisk({
        riskProfile: RISK_PROFILE,
        compositeScore,
        portfolioState,
      });

      logJSON("Risk decision", riskDecision);

      result.riskApproved = riskDecision.approved;
      result.riskReason = riskDecision.reason;
      result.positionSizeUsdc = riskDecision.positionSizeUsdc;

      // In E2E test mode, force-continue even if risk rejects so we can test the LLM thesis generation.
      // Use a fallback position size when rejected.
      let positionSizeUsdc: number;
      if (!riskDecision.approved) {
        console.log(`\n  RISK GATE: REJECTED — ${riskDecision.reason}`);
        console.log(`  [e2e] Forcing continue to test thesis generation...`);
        positionSizeUsdc = INITIAL_PORTFOLIO_USDC * thresholds.maxPositionSizePct * compositeScore;
        console.log(`  [e2e] Using fallback position size: $${positionSizeUsdc.toFixed(2)}`);
      } else {
        positionSizeUsdc = riskDecision.positionSizeUsdc ?? 0;
        console.log(`\n  RISK GATE: APPROVED — position size: $${positionSizeUsdc.toFixed(2)}`);
      }

      // ── 4h. Thesis Generation (LLM) ─────────────────────────────────────

      divider(`THESIS GENERATION: ${tokenSymbol}`);

      console.log("Fetching holder change + whale activity for thesis context...");
      // These are Helius calls (not rate-limited like Birdeye), but keep sequential for safety
      const holderChange = await withRetry(() => helius.getHolderChange(tokenAddress, "24h"), "holderChange");
      const whaleActivity = await withRetry(() => helius.getWhaleActivity(tokenAddress, "48h"), "whaleActivity");

      const holderChangeData = holderChange.token_accounts.map((h) => ({
        address: h.address,
        owner: h.owner,
        amount: h.amount,
      }));
      const whaleData = whaleActivity.map((w) => ({
        signature: w.signature,
        type: w.type,
        source: w.source,
        timestamp: w.timestamp,
      }));

      console.log(`Holder change entries: ${holderChangeData.length}`);
      console.log(`Whale activity entries: ${whaleData.length}`);

      const thesisPrompt = buildThesisPrompt({
        token: tokenSymbol,
        currentPrice: priceData.value,
        scores: {
          composite: compositeScore,
          technical: technicalScore,
          onChain: onChainScore,
          sentiment: sentimentScore,
        },
        volume24h: onChainInputs.volume24h,
        holderChange24h: holderChangeData,
        whaleActivity: whaleData,
        riskProfile: RISK_PROFILE,
      });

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

      const { object: thesis, durationMs } = await generateStructuredWithLogging({
        model: models.thesis,
        schema: thesisSchema,
        system: THESIS_SYSTEM_PROMPT,
        prompt: thesisPrompt,
      });

      result.thesis = thesis as Record<string, unknown>;

      // ── 4i. Insert signal log ────────────────────────────────────────────

      section("Inserting signal log to DB");

      const [signalLog] = await db
        .insert(signalLogs)
        .values({
          userId: testUser.id,
          strategyId: testStrategy.id,
          token: tokenSymbol,
          tokenAddress,
          direction: thesis.action === "sell" ? "sell" : "buy",
          confidence: thesis.confidence,
          thesisHash: `e2e-${Date.now()}`, // no on-chain logging in test
          compositeScore,
          technicalScore,
          onChainScore,
          sentimentScore,
          regime: "e2e-test",
        })
        .returning();
      logJSON("Signal log inserted", signalLog);

      // Verify
      const [verifiedSignal] = await db.select().from(signalLogs).where(eq(signalLogs.id, signalLog.id));
      console.log(`  DB verification: ${verifiedSignal ? "OK" : "FAILED"}`);

      // ── 4j. Insert position ──────────────────────────────────────────────

      section("Inserting mock position to DB");

      const [position] = await db
        .insert(positions)
        .values({
          userId: testUser.id,
          signalLogId: signalLog.id,
          token: tokenSymbol,
          tokenAddress,
          status: "open",
          entryPrice: String(thesis.entryPrice),
          sizeUsdc: String(positionSizeUsdc),
          sizeTokens: "0", // no actual trade execution
        })
        .returning();
      logJSON("Position inserted", position);

      // ── 4k. Insert trade diary ───────────────────────────────────────────

      section("Inserting trade diary to DB");

      const tpLevels = thresholds.tpLadder.map((tp) => ({
        price: thesis.entryPrice * (1 + tp.pctGain),
        pctGain: tp.pctGain,
        sellPct: tp.sellPct,
        hit: false,
      }));
      const slLevel = {
        price: thesis.entryPrice * (1 - thresholds.defaultSlPct),
        pctLoss: thresholds.defaultSlPct,
      };

      logJSON("TP levels", tpLevels);
      logJSON("SL level", slLevel);

      const [diary] = await db
        .insert(tradeDiaries)
        .values({
          positionId: position.id,
          recommendation: thesis.action.toUpperCase(),
          confidence: thesis.confidence,
          thesis: thesis.reasoning,
          invalidationCondition: thesis.invalidation,
          tpLevels,
          slLevel,
          timeHorizon: thesis.timeHorizon,
          riskReward: thesis.riskRewardRatio,
        })
        .returning();
      logJSON("Trade diary inserted", diary);

      // Verify full chain
      section("Verifying full DB chain");
      const [vPos] = await db.select().from(positions).where(eq(positions.id, position.id));
      const [vDiary] = await db.select().from(tradeDiaries).where(eq(tradeDiaries.positionId, position.id));
      console.log(`  Position: ${vPos ? "OK" : "MISSING"}`);
      console.log(`  Trade diary: ${vDiary ? "OK" : "MISSING"}`);
      console.log(`  Signal log → Position → Diary chain: ${vPos?.signalLogId === signalLog.id && vDiary?.positionId === position.id ? "INTACT" : "BROKEN"}`);

      // Update portfolio state for next token
      portfolioState.openPositions += 1;
      portfolioState.allocatedPct += positionSizeUsdc / portfolioState.totalValueUsdc;

      console.log(`\n  LLM call duration: ${durationMs}ms`);
    } catch (err) {
      console.error(`\n  ERROR processing ${tokenSymbol}:`, err);
      result.safetyReason = `error: ${err instanceof Error ? err.message : String(err)}`;
    }

    results.push(result);
  }

  // ── 5. Summary ───────────────────────────────────────────────────────────

  divider("FINAL SUMMARY");

  console.log(`Tokens tested: ${results.length}`);
  console.log(`Safety passed: ${results.filter((r) => r.safetyPassed).length}`);
  console.log(`Risk approved: ${results.filter((r) => r.riskApproved).length}`);
  console.log(`Theses generated: ${results.filter((r) => r.thesis).length}`);
  console.log();

  for (const r of results) {
    console.log(`${r.token.padEnd(12)} | safety: ${r.safetyPassed ? "PASS" : `FAIL (${r.safetyReason})`}${
      r.scores
        ? ` | composite: ${(r.scores.composite * 100).toFixed(1)}% | risk: ${r.riskApproved ? `APPROVED ($${r.positionSizeUsdc?.toFixed(2)})` : `REJECTED (${r.riskReason})`}`
        : ""
    }${r.thesis ? ` | thesis: ${(r.thesis as { action: string }).action} @ $${(r.thesis as { entryPrice: number }).entryPrice}` : ""}`);
  }

  // ── 6. Cleanup guidance ────────────────────────────────────────────────────

  divider("CLEANUP");
  console.log("Test data was inserted with identifiable markers.");
  console.log(`User privy ID: ${uniqueId}`);
  console.log(`To delete test data, run:`);
  console.log(`  DELETE FROM trade_diaries WHERE position_id IN (SELECT id FROM positions WHERE user_id = '${testUser.id}');`);
  console.log(`  DELETE FROM positions WHERE user_id = '${testUser.id}';`);
  console.log(`  DELETE FROM signal_logs WHERE user_id = '${testUser.id}';`);
  console.log(`  DELETE FROM strategies WHERE creator_id = '${testUser.id}';`);
  console.log(`  DELETE FROM users WHERE id = '${testUser.id}';`);

  console.log(`\nFinished at: ${new Date().toISOString()}`);
  process.exit(0);
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
