import { Worker } from 'bullmq';
import { db, users, strategies } from '@repo/db';
import { eq } from 'drizzle-orm';
import type { StrategyConfig } from '@repo/db/types';
import { createBirdeyeClient } from '@repo/solana/birdeye';
import { keys as solanaKeys } from '@repo/solana/keys';
import { redis, QUEUES, decisionQueue } from '../queues.js';

const birdeye = createBirdeyeClient(solanaKeys().BIRDEYE_API_KEY ?? '');

interface SignalJobData {
  userId: string;
  strategyId: string;
}

function filterByStrategy(
  tokens: Array<{ address: string; symbol: string; name: string; volume24hUSD: number; liquidity: number; logoURI: string; rank: number; decimals: number }>,
  config: StrategyConfig
): Array<{ address: string; symbol: string }> {
  return tokens
    .filter((t) => {
      if (config.customWatchlist?.includes(t.address)) return true;
      if (config.tokenBuckets.includes('memes')) return true;
      if (config.tokenBuckets.includes('blue_chips') && t.volume24hUSD > 1_000_000) return true;
      if (config.tokenBuckets.includes('defi') && t.volume24hUSD > 500_000) return true;
      return false;
    })
    .map((t) => ({ address: t.address, symbol: t.symbol }));
}

const signalWorker = new Worker(
  QUEUES.SIGNAL_SCAN,
  async (job) => {
    const { userId, strategyId } = job.data as SignalJobData;
    console.log(`[signal] Scan started for user=${userId.slice(0, 8)}...`);

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user || user.agentStatus !== 'active') {
      console.log(`[signal] Skipped — user inactive or not found`);
      return;
    }

    const [strategy] = await db
      .select()
      .from(strategies)
      .where(eq(strategies.id, strategyId))
      .limit(1);

    if (!strategy) {
      console.log(`[signal] Skipped — strategy not found`);
      return;
    }

    const config = strategy.config;
    console.log(`[signal] Fetching trending tokens...`);
    const trending = await birdeye.getTrending(100);
    console.log(`[signal] Got ${trending.length} trending tokens`);

    const candidates = filterByStrategy(trending, config);
    console.log(`[signal] ${candidates.length} candidates after strategy filter (${strategy.name})`);

    for (const token of candidates) {
      await decisionQueue.add('decide', {
        userId: user.id,
        tokenAddress: token.address,
        token: token.symbol,
        riskProfile: user.riskProfile,
        strategyId,
      });
    }

    console.log(`[signal] Queued ${candidates.length} tokens for decision pipeline`);
  },
  { connection: redis, concurrency: 5 }
);

signalWorker.on('failed', (job, err) => {
  console.error(`[signal] FAILED job=${job?.id}:`, err.message);
});

export default signalWorker;
