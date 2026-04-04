import { generateObject } from "ai";
import { z } from "zod";
import { models } from "../providers.js";
import { computeTechnicalScore } from "../lib/technical.js";
import { computeOnChainScore } from "../lib/onchain.js";
import { fetchSocialMentions } from "../lib/social.js";
import { detectMemeToken } from "../lib/meme-detector.js";
import {
  checkFreezeAuthority,
  checkMintAuthority,
  checkLPStatus,
  getJupiterOrganicScore,
  getHolderCount,
  getActivityRate,
  getDayOneDeFiRatio,
} from "../lib/safety.js";
import { evaluateRisk } from "@repo/risk";
import type { PortfolioState } from "@repo/risk";
import { THESIS_SYSTEM_PROMPT, buildThesisPrompt } from "../prompts/thesis.js";

interface HeliusClient {
  checkFreezeAuthority(mint: string): Promise<{ renounced: boolean }>;
  checkMintAuthority(mint: string): Promise<{ renounced: boolean }>;
  getTokenSafety(mint: string): Promise<{
    mintAuthorityRenounced: boolean;
    freezeAuthorityRenounced: boolean;
    metadataImmutable: boolean;
    hasPermanentDelegate: boolean;
    hasTransferHook: boolean;
    hasMintCloseAuthority: boolean;
    hasTransferFee: boolean;
    supply: number | undefined;
    decimals: number | undefined;
    priceUsd: number | undefined;
    name: string | undefined;
    symbol: string | undefined;
  }>;
  getTokenAccounts(
    mint: string,
    page?: number,
    limit?: number,
  ): Promise<{
    total: number;
    limit: number;
    page: number;
    token_accounts: Array<{
      address: string;
      mint: string;
      owner: string;
      amount: number;
      delegated_amount: number;
      frozen: boolean;
    }>;
  }>;
  getHolderChange(
    mint: string,
    period: string,
  ): Promise<{
    total: number;
    limit: number;
    page: number;
    token_accounts: Array<{
      address: string;
      mint: string;
      owner: string;
      amount: number;
      delegated_amount: number;
      frozen: boolean;
    }>;
  }>;
  getWhaleActivity(
    mint: string,
    period: string,
  ): Promise<
    Array<{
      signature: string;
      type: string;
      source: string;
      timestamp: number;
      tokenTransfers: Array<{
        fromUserAccount: string;
        toUserAccount: string;
        tokenAmount: number;
        mint: string;
      }>;
    }>
  >;
}

interface PriceData {
  value: number;
  updateUnixTime: number;
  priceChange24h: number;
  liquidity: number;
}

interface BirdeyeTokenOverview {
  address: string;
  symbol: string;
  name: string;
  decimals: number;
  price: number;
  mc: number;
  supply: number;
  liquidity: number;
  v24hUSD: number;
  vBuy24hUSD: number;
  vSell24hUSD: number;
  trade24h: number;
  buy24h: number;
  sell24h: number;
  uniqueWallet24h: number;
  priceChange24hPercent: number;
  logoURI: string;
}

interface BirdeyeClient {
  getOHLCV(
    address: string,
    interval: "4H",
    timeFrom: number,
    timeTo: number,
  ): Promise<
    Array<{
      o: number;
      h: number;
      l: number;
      c: number;
      v: number;
      unixTime: number;
      address: string;
      type: string;
    }>
  >;
  getTokenOverview(address: string): Promise<BirdeyeTokenOverview | null>;
}

interface PriceClient {
  getPrice(address: string): Promise<PriceData>;
}

interface WorkflowClients {
  helius: HeliusClient;
  birdeye: BirdeyeClient;
  priceClient: PriceClient;
  getPortfolioState: (userId: string) => Promise<PortfolioState>;
}

let clients: WorkflowClients | null = null;

export function initWorkflowClients(c: WorkflowClients) {
  clients = c;
}

function getClients(): WorkflowClients {
  if (!clients)
    throw new Error(
      "Workflow clients not initialized. Call initWorkflowClients() first.",
    );
  return clients;
}

export interface SignalWeights {
  technical: number;
  onChain: number;
  sentiment: number;
}

export interface DecisionInput {
  userId: string;
  tokenAddress: string;
  token: string;
  riskProfile: "conservative" | "balanced" | "degen";
  strategyId: string;
  regime?: string;
  signalWeights?: SignalWeights;
}

export interface ThesisOutput {
  action: "buy" | "sell" | "hold";
  confidence: number;
  entryPrice: number;
  takeProfitPrice: number;
  stopLossPrice: number;
  timeHorizon: string;
  riskRewardRatio: number;
  reasoning: string;
  invalidation: string;
}

export interface DecisionResult {
  decision: "approved" | "rejected";
  reason?: string;
  thesis?: ThesisOutput;
  scores?: {
    composite: number;
    technical: number;
    onChain: number;
    sentiment: number;
  };
  positionSizeUsdc?: number;
  tokenDecimals?: number;
}

interface SafetyResult {
  passed: boolean;
  reason?: string;
}

interface ScoringResult {
  technicalScore: number;
  onChainScore: number;
  sentimentScore: number;
  isMeme: boolean;
  currentPrice: number;
  volume24h: number;
  tokenDecimals: number;
  defaultWeights: SignalWeights;
}

async function runSafetyGate(tokenAddress: string): Promise<SafetyResult> {
  const { helius, birdeye } = getClients();

  const [freezeAuth, mintAuth, lpStatus, organicScore, holders, activity, d1Ratio] =
    await Promise.all([
      checkFreezeAuthority(helius, tokenAddress),
      checkMintAuthority(helius, tokenAddress),
      checkLPStatus(helius, tokenAddress),
      getJupiterOrganicScore(birdeye, tokenAddress),
      getHolderCount(helius, tokenAddress),
      getActivityRate(birdeye, tokenAddress),
      getDayOneDeFiRatio(helius, tokenAddress),
    ]);

  if (!freezeAuth.renounced) {
    return { passed: false, reason: "freeze_authority_active" };
  }

  if (!mintAuth.renounced) {
    return { passed: false, reason: "mint_authority_active" };
  }

  if (organicScore < 40) {
    return { passed: false, reason: "low_organic_score" };
  }

  if (holders < 100) {
    return { passed: false, reason: "too_few_holders" };
  }

  if (activity < 2) {
    return { passed: false, reason: "low_activity" };
  }

  if (d1Ratio > 0.8) {
    return { passed: false, reason: "suspicious_day_one_defi" };
  }

  if (!lpStatus.burned) {
    // LP not burned is a warning, not a blocker
  }

  return { passed: true };
}

async function runScoring(
  tokenAddress: string,
  token: string,
): Promise<ScoringResult> {
  const { helius, birdeye, priceClient } = getClients();

  const now = Math.floor(Date.now() / 1000);
  const fourHundredHoursAgo = now - 100 * 4 * 3600;

  const [ohlcvResult, priceData, overview, holderData] = await Promise.all([
    birdeye
      .getOHLCV(tokenAddress, "4H", fourHundredHoursAgo, now)
      .catch(() => [] as Array<{ o: number; h: number; l: number; c: number; v: number; unixTime: number; address: string; type: string }>),
    priceClient.getPrice(tokenAddress),
    birdeye.getTokenOverview(tokenAddress).catch(() => null),
    helius.getTokenAccounts(tokenAddress, 1, 1),
  ]);

  const technicalScore =
    ohlcvResult.length > 0
      ? computeTechnicalScore({
          data: {
            items: ohlcvResult.map((item) => ({
              unixTime: item.unixTime,
              open: item.o,
              high: item.h,
              low: item.l,
              close: item.c,
              volume: item.v,
            })),
          },
        })
      : 0.5;

  const volume24h = overview?.v24hUSD ?? 0;
  const holderCount = holderData.total;

  const onChainScore = computeOnChainScore({
    holderCount,
    volume24h,
    liquidityUsd: overview?.liquidity ?? 0,
  });

  const mentions = await fetchSocialMentions(token);
  let sentimentScore = 0.5;

  if (mentions.length > 0) {
    const { object } = await generateObject({
      model: models.sentiment,
      schema: z.object({
        sentiment: z.number().min(0).max(1),
      }),
      prompt: `Rate the overall sentiment (0=very bearish, 1=very bullish) for token ${token} based on these mentions:\n${mentions.map((m) => `[${m.source}] ${m.text}`).join("\n")}`,
    });
    sentimentScore = object.sentiment;
  }

  const isMeme = detectMemeToken({ holderCount }, token);

  const defaultWeights: SignalWeights = { technical: 0.35, onChain: 0.35, sentiment: 0.3 };

  return {
    technicalScore,
    onChainScore,
    sentimentScore,
    isMeme,
    currentPrice: priceData.value,
    volume24h,
    tokenDecimals: overview?.decimals ?? 9,
    defaultWeights,
  };
}

async function runThesisGeneration(
  input: DecisionInput,
  scores: ScoringResult & { compositeScore: number },
  positionSizeUsdc: number,
): Promise<ThesisOutput> {
  const { helius } = getClients();

  let holderChangeData: Array<{ address: string; owner: string; amount: number }> = [];
  let whaleData: Array<{ signature: string; type: string; source: string; timestamp: number }> = [];

  try {
    const [holderChange, whaleActivity] = await Promise.all([
      helius.getHolderChange(input.tokenAddress, "24h"),
      helius.getWhaleActivity(input.tokenAddress, "48h"),
    ]);

    holderChangeData = (holderChange.token_accounts ?? []).map((h) => ({
      address: h.address,
      owner: h.owner,
      amount: h.amount,
    }));

    whaleData = (Array.isArray(whaleActivity) ? whaleActivity : []).map((w) => ({
      signature: w.signature,
      type: w.type,
      source: w.source,
      timestamp: w.timestamp,
    }));
  } catch {
    // Non-critical data — proceed with empty arrays
  }

  const prompt = buildThesisPrompt({
    token: input.token,
    currentPrice: scores.currentPrice,
    scores: {
      composite: scores.compositeScore,
      technical: scores.technicalScore,
      onChain: scores.onChainScore,
      sentiment: scores.sentimentScore,
    },
    volume24h: scores.volume24h,
    holderChange24h: holderChangeData,
    whaleActivity: whaleData,
    riskProfile: input.riskProfile,
  });

  const { object } = await generateObject({
    model: models.thesis,
    schema: z.object({
      action: z.enum(["buy", "sell", "hold"]),
      confidence: z.number().min(0).max(1),
      entryPrice: z.number(),
      takeProfitPrice: z.number(),
      stopLossPrice: z.number(),
      timeHorizon: z.string(),
      riskRewardRatio: z.number(),
      reasoning: z.string(),
      invalidation: z.string(),
    }),
    system: THESIS_SYSTEM_PROMPT,
    prompt,
  });

  return {
    ...object,
    positionSizeUsdc,
  } as ThesisOutput;
}

export async function runDecisionPipeline(
  input: DecisionInput,
): Promise<DecisionResult> {
  const safetyResult = await runSafetyGate(input.tokenAddress);
  if (!safetyResult.passed) {
    return { decision: "rejected", reason: safetyResult.reason };
  }

  const scores = await runScoring(input.tokenAddress, input.token);

  const weights = input.signalWeights ?? scores.defaultWeights;
  const compositeScore =
    scores.technicalScore * weights.technical +
    scores.onChainScore * weights.onChain +
    scores.sentimentScore * weights.sentiment;

  const { getPortfolioState } = getClients();
  const portfolioState = await getPortfolioState(input.userId);
  const riskDecision = evaluateRisk({
    riskProfile: input.riskProfile,
    compositeScore,
    portfolioState,
  });

  if (!riskDecision.approved) {
    return {
      decision: "rejected",
      reason: riskDecision.reason,
      scores: {
        composite: compositeScore,
        technical: scores.technicalScore,
        onChain: scores.onChainScore,
        sentiment: scores.sentimentScore,
      },
    };
  }

  const scoresWithComposite = {
    ...scores,
    compositeScore,
  };

  const thesis = await runThesisGeneration(
    input,
    scoresWithComposite,
    riskDecision.positionSizeUsdc ?? 0,
  );

  return {
    decision: "approved",
    thesis,
    scores: {
      composite: compositeScore,
      technical: scores.technicalScore,
      onChain: scores.onChainScore,
      sentiment: scores.sentimentScore,
    },
    positionSizeUsdc: riskDecision.positionSizeUsdc,
    tokenDecimals: scores.tokenDecimals,
  };
}
