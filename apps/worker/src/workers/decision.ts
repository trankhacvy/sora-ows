import { Worker } from 'bullmq';
import { db, signalLogs, positions, users } from '@repo/db';
import { eq, and, sql } from 'drizzle-orm';
import type { PortfolioState } from '@repo/risk';
import {
  initWorkflowClients,
  runDecisionPipeline,
  type DecisionInput,
  type SignalWeights,
} from '@repo/ai/workflows/decision';
import { createHeliusClient } from '@repo/solana/helius';
import { createBirdeyeClient } from '@repo/solana/birdeye';
import { createJupiterPriceClient } from '@repo/solana/jupiter';
import { keys as solanaKeys } from '@repo/solana/keys';
import { redis, QUEUES, executionQueue, onChainLogQueue, reflectionQueue } from '../queues.js';

const env = solanaKeys();
const helius = createHeliusClient(env.HELIUS_API_KEY ?? '');
const birdeye = createBirdeyeClient(env.BIRDEYE_API_KEY ?? '');
const jupiterPrice = createJupiterPriceClient(env.JUPITER_API_KEY ?? '');

async function getPortfolioState(userId: string): Promise<PortfolioState> {
  const openPositions = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(positions)
    .where(and(eq(positions.userId, userId), eq(positions.status, 'open')));

  const totalAllocated = await db
    .select({ total: sql<string>`coalesce(sum(size_usdc::numeric), 0)` })
    .from(positions)
    .where(and(eq(positions.userId, userId), eq(positions.status, 'open')));

  const totalValue = 10_000;
  const allocated = Number(totalAllocated[0]?.total ?? 0);

  return {
    totalValueUsdc: totalValue,
    openPositions: openPositions[0]?.count ?? 0,
    dailyDrawdownPct: 0,
    allocatedPct: totalValue > 0 ? allocated / totalValue : 0,
  };
}

initWorkflowClients({
  helius,
  birdeye,
  priceClient: jupiterPrice,
  getPortfolioState,
});

interface DecisionJobData {
  userId: string;
  tokenAddress: string;
  token: string;
  riskProfile: 'conservative' | 'balanced' | 'degen';
  strategyId: string;
}

const decisionWorker = new Worker(
  QUEUES.DECISION,
  async (job) => {
    const data = job.data as DecisionJobData;
    console.log(`[decision] Analyzing ${data.token}...`);

    try {
      const currentRegimeForInput = await redis.get('market:regime');
      const rawWeights = await redis.get('signal:weights');
      let signalWeights: SignalWeights | undefined;
      if (rawWeights) {
        try {
          signalWeights = JSON.parse(rawWeights) as SignalWeights;
        } catch { /* use defaults */ }
      }

      const input: DecisionInput = {
        userId: data.userId,
        tokenAddress: data.tokenAddress,
        token: data.token,
        riskProfile: data.riskProfile,
        strategyId: data.strategyId,
        regime: currentRegimeForInput ?? undefined,
        signalWeights,
      };

      const result = await runDecisionPipeline(input);

      const currentRegime = await redis.get('market:regime');

      if (result.decision === 'approved' && result.thesis) {
        console.log(`[decision] APPROVED ${data.token} — ${result.thesis.action} @ confidence=${result.thesis.confidence.toFixed(2)} size=$${result.positionSizeUsdc?.toFixed(2)}`);

        const [signalLog] = await db
          .insert(signalLogs)
          .values({
            userId: data.userId,
            strategyId: data.strategyId,
            token: data.token,
            tokenAddress: data.tokenAddress,
            direction: result.thesis.action === 'sell' ? 'sell' : 'buy',
            confidence: result.thesis.confidence,
            thesisHash: '',
            compositeScore: result.scores?.composite ?? 0,
            technicalScore: result.scores?.technical,
            onChainScore: result.scores?.onChain,
            sentimentScore: result.scores?.sentiment,
            regime: currentRegime,
          })
          .returning();

        await onChainLogQueue.add('log', {
          signalLogId: signalLog.id,
          token: data.token,
          tokenAddress: data.tokenAddress,
          direction: result.thesis.action === 'sell' ? 'sell' : 'buy',
          confidence: result.thesis.confidence,
          thesis: result.thesis.reasoning,
          invalidation: result.thesis.invalidation,
        });

        const [user] = await db
          .select()
          .from(users)
          .where(eq(users.id, data.userId))
          .limit(1);

        const owsApiToken = await redis.get(`ows:agent-token:${data.userId}`) ?? '';

        await executionQueue.add('execute', {
          userId: data.userId,
          tokenAddress: data.tokenAddress,
          token: data.token,
          thesis: result.thesis,
          positionSizeUsdc: result.positionSizeUsdc,
          signalLogId: signalLog.id,
          walletAddress: user?.walletAddress ?? '',
          owsWalletName: user?.owsWalletName ?? '',
          owsApiToken,
          riskProfile: data.riskProfile,
          tokenDecimals: result.tokenDecimals ?? 9,
        });
      } else {
        const score = result.scores?.composite ?? 0;
        console.log(`[decision] REJECTED ${data.token} — ${result.reason} (composite=${(score * 100).toFixed(0)}%)`);

        await db.insert(signalLogs).values({
          userId: data.userId,
          strategyId: data.strategyId,
          token: data.token,
          tokenAddress: data.tokenAddress,
          direction: 'buy',
          confidence: result.scores?.composite ?? 0,
          thesisHash: '',
          compositeScore: result.scores?.composite ?? 0,
          technicalScore: result.scores?.technical,
          onChainScore: result.scores?.onChain,
          sentimentScore: result.scores?.sentiment,
          regime: currentRegime ?? `rejected:${result.reason ?? 'unknown'}`,
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.log(`[decision] ERROR ${data.token} — ${msg}`);

      await db.insert(signalLogs).values({
        userId: data.userId,
        strategyId: data.strategyId,
        token: data.token,
        tokenAddress: data.tokenAddress,
        direction: 'buy',
        confidence: 0,
        thesisHash: '',
        compositeScore: 0,
        regime: `rejected:error:${msg.slice(0, 100)}`,
      });
    }
  },
  {
    connection: redis,
    concurrency: 3,
    autorun: true,
  }
);

decisionWorker.on('failed', (job, err) => {
  console.error(`[decision] FAILED job=${job?.id}:`, err.message);
});

export default decisionWorker;
