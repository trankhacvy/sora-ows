import { Worker } from 'bullmq';
import { createBirdeyeClient } from '@repo/solana/birdeye';
import { keys as solanaKeys } from '@repo/solana/keys';
import { redis, QUEUES } from '../queues.js';

const env = solanaKeys();
const birdeye = createBirdeyeClient(env.BIRDEYE_API_KEY ?? '');

const SOL_ADDRESS = 'So11111111111111111111111111111111111111112';
const BTC_ADDRESS = '3NZ9JMVBmGAqocybic2c7LQCJScmgsAZ6vQqTDzcqmJh';

type MarketRegime = 'bull_trending' | 'ranging' | 'crash' | 'recovery';

interface TrendData {
  trend: number;
  volatility: number;
}

async function fetchPriceTrend(address: string, days: number): Promise<TrendData> {
  const now = Math.floor(Date.now() / 1000);
  const from = now - days * 86400;
  const ohlcv = await birdeye.getOHLCV(address, '1D', from, now);

  if (ohlcv.length < 2) {
    return { trend: 0, volatility: 0 };
  }

  const firstClose = ohlcv[0]!.c;
  const lastClose = ohlcv[ohlcv.length - 1]!.c;
  const trend = firstClose > 0 ? (lastClose - firstClose) / firstClose : 0;

  const returns: number[] = [];
  for (let i = 1; i < ohlcv.length; i++) {
    const prev = ohlcv[i - 1]!.c;
    if (prev > 0) {
      returns.push((ohlcv[i]!.c - prev) / prev);
    }
  }

  const mean = returns.length > 0 ? returns.reduce((a, b) => a + b, 0) / returns.length : 0;
  const variance = returns.length > 1
    ? returns.reduce((sum, r) => sum + (r - mean) ** 2, 0) / (returns.length - 1)
    : 0;
  const volatility = Math.sqrt(variance);

  return { trend, volatility };
}

async function fetchFearGreedIndex(): Promise<number> {
  try {
    const res = await fetch('https://api.alternative.me/fng/?limit=1');
    if (!res.ok) return 50;
    const data = (await res.json()) as { data?: Array<{ value: string }> };
    return Number(data.data?.[0]?.value ?? 50);
  } catch {
    return 50;
  }
}

function classifyRegime(data: {
  btcPrice: TrendData;
  solPrice: TrendData;
  fearGreed: number;
}): MarketRegime {
  if (data.fearGreed < 20 || data.solPrice.trend < -0.15) return 'crash';
  if (data.solPrice.trend > 0.1 && data.fearGreed > 60) return 'bull_trending';
  if (data.solPrice.trend > 0.03 && data.fearGreed > 40) return 'recovery';
  if (data.solPrice.trend > -0.05 && data.solPrice.trend <= 0.1) return 'ranging';
  return 'ranging';
}

const regimeWorker = new Worker(
  QUEUES.REGIME_DETECT,
  async () => {
    const [btcPrice, solPrice, fearGreed] = await Promise.all([
      fetchPriceTrend(BTC_ADDRESS, 7),
      fetchPriceTrend(SOL_ADDRESS, 7),
      fetchFearGreedIndex(),
    ]);

    const regime = classifyRegime({ btcPrice, solPrice, fearGreed });

    await redis.set('market:regime', regime);
    await redis.set('market:regime:updated', Date.now().toString());
    await redis.set('market:regime:fear_greed', String(fearGreed));
    await redis.set('market:regime:sol_trend', String(solPrice.trend.toFixed(4)));
    await redis.set('market:regime:btc_trend', String(btcPrice.trend.toFixed(4)));

    const previousRegime = await redis.get('market:regime:previous');
    if (previousRegime !== regime) {
      await redis.set('market:regime:previous', regime);
      console.log(`Regime changed: ${previousRegime ?? 'none'} → ${regime} (F&G: ${fearGreed}, SOL: ${(solPrice.trend * 100).toFixed(1)}%, BTC: ${(btcPrice.trend * 100).toFixed(1)}%)`);
    }
  },
  { connection: redis }
);

regimeWorker.on('failed', (job, err) => {
  console.error(`Regime detection failed for job ${job?.id}:`, err);
});

export default regimeWorker;
