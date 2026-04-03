import { Worker } from 'bullmq';
import { db, strategies } from '@repo/db';
import { eq } from 'drizzle-orm';
import { createBirdeyeClient } from '@repo/solana/birdeye';
import { keys as solanaKeys } from '@repo/solana/keys';
import { RISK_THRESHOLDS } from '@repo/risk/thresholds';
import { redis, QUEUES } from '../queues.js';

const env = solanaKeys();
const birdeye = createBirdeyeClient(env.BIRDEYE_API_KEY ?? '');

const SOL_ADDRESS = 'So11111111111111111111111111111111111111112';
const BTC_ADDRESS = '3NZ9JMVBmGAqocybic2c7LQCJScmgsAZ6vQqTDzcqmJh';

interface BacktestJobData {
  userId: string;
  strategyId: string;
  startDate: string;
  endDate: string;
  initialCapitalUsdc: number;
}

interface SimulatedTrade {
  date: string;
  token: string;
  direction: 'buy' | 'sell';
  entryPrice: number;
  exitPrice: number;
  sizeUsdc: number;
  pnl: number;
  confidence: number;
}

interface BacktestResult {
  totalReturn: number;
  totalReturnPct: number;
  tradeCount: number;
  winRate: number;
  sharpeRatio: number;
  maxDrawdown: number;
  trades: SimulatedTrade[];
  equityCurve: Array<{ date: string; value: number }>;
  benchmarks: {
    solReturn: number;
    btcReturn: number;
  };
}

function calculateSharpe(returns: number[]): number {
  if (returns.length < 2) return 0;
  const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
  const variance =
    returns.reduce((sum, r) => sum + (r - mean) ** 2, 0) / (returns.length - 1);
  const std = Math.sqrt(variance);
  if (std === 0) return 0;
  return (mean / std) * Math.sqrt(252);
}

function calculateMaxDrawdown(equityCurve: number[]): number {
  let peak = equityCurve[0] ?? 0;
  let maxDd = 0;
  for (const value of equityCurve) {
    if (value > peak) peak = value;
    const dd = (peak - value) / peak;
    if (dd > maxDd) maxDd = dd;
  }
  return maxDd;
}

const backtestWorker = new Worker(
  QUEUES.BACKTEST,
  async (job) => {
    const data = job.data as BacktestJobData;

    const [strategy] = await db
      .select()
      .from(strategies)
      .where(eq(strategies.id, data.strategyId))
      .limit(1);

    if (!strategy) throw new Error(`Strategy ${data.strategyId} not found`);

    const config = strategy.config;
    const thresholds = RISK_THRESHOLDS[config.minConfidence >= 0.7 ? 'conservative' : config.minConfidence >= 0.6 ? 'balanced' : 'degen'];

    const startUnix = Math.floor(new Date(data.startDate).getTime() / 1000);
    const endUnix = Math.floor(new Date(data.endDate).getTime() / 1000);

    const solOhlcv = await birdeye.getOHLCV(SOL_ADDRESS, '1D', startUnix, endUnix);
    const btcOhlcv = await birdeye.getOHLCV(BTC_ADDRESS, '1D', startUnix, endUnix);

    await job.updateProgress(10);

    let portfolioValue = data.initialCapitalUsdc;
    const trades: SimulatedTrade[] = [];
    const equityCurve: Array<{ date: string; value: number }> = [];
    const dailyReturns: number[] = [];
    const openPositionExits: number[] = [];
    let prevValue = portfolioValue;

    const totalCandles = solOhlcv.length;

    for (let i = 14; i < totalCandles; i++) {
      const candle = solOhlcv[i];
      if (!candle) continue;
      const date = new Date(candle.unixTime * 1000).toISOString().split('T')[0]!;

      const closes = solOhlcv.slice(Math.max(0, i - 14), i + 1).map((c) => c.c);
      const volumes = solOhlcv.slice(Math.max(0, i - 14), i + 1).map((c) => c.v);

      const avgVolume = volumes.reduce((a, b) => a + b, 0) / volumes.length;
      const priceChange = closes.length >= 2 ? (closes[closes.length - 1]! - closes[0]!) / closes[0]! : 0;
      const volatility = calculateVolatility(closes);

      const technicalScore = Math.min(1, Math.max(0,
        0.5 + priceChange * 2 + (candle.v > avgVolume * 1.5 ? 0.1 : 0) - volatility * 0.5
      ));

      const onChainScore = Math.min(1, Math.max(0, 0.5 + (candle.v > avgVolume ? 0.15 : -0.1)));
      const sentimentScore = Math.min(1, Math.max(0, 0.5 + priceChange));

      const compositeScore = technicalScore * 0.35 + onChainScore * 0.35 + sentimentScore * 0.3;

      // Remove positions that have exited by this candle
      while (openPositionExits.length > 0 && openPositionExits[0]! <= i) {
        openPositionExits.shift();
      }

      if (
        compositeScore >= config.minConfidence &&
        openPositionExits.length < config.maxPositions &&
        portfolioValue > 10
      ) {
        const positionSize = Math.min(
          portfolioValue * config.maxPositionSizePct,
          portfolioValue * compositeScore * config.maxPositionSizePct
        );

        if (positionSize >= 1) {
          const entryPrice = candle.c;
          const tpPct = thresholds.tpLadder[0]?.pctGain ?? 0.3;
          const slPct = thresholds.defaultSlPct;

          let exitPrice = entryPrice;
          let exitFound = false;
          let exitCandleIndex = Math.min(i + 29, totalCandles - 1);

          for (let j = i + 1; j < Math.min(i + 30, totalCandles); j++) {
            const futureCandle = solOhlcv[j];
            if (!futureCandle) break;

            if (futureCandle.h >= entryPrice * (1 + tpPct)) {
              exitPrice = entryPrice * (1 + tpPct);
              exitCandleIndex = j;
              exitFound = true;
              break;
            }
            if (futureCandle.l <= entryPrice * (1 - slPct)) {
              exitPrice = entryPrice * (1 - slPct);
              exitCandleIndex = j;
              exitFound = true;
              break;
            }
          }

          if (!exitFound) {
            const lastCandle = solOhlcv[exitCandleIndex];
            exitPrice = lastCandle?.c ?? entryPrice;
          }

          const pnl = positionSize * ((exitPrice - entryPrice) / entryPrice);
          portfolioValue += pnl;

          trades.push({
            date,
            token: 'SOL',
            direction: 'buy',
            entryPrice,
            exitPrice,
            sizeUsdc: positionSize,
            pnl,
            confidence: compositeScore,
          });

          openPositionExits.push(exitCandleIndex);
          openPositionExits.sort((a, b) => a - b);
        }
      }

      const dailyReturn = prevValue > 0 ? (portfolioValue - prevValue) / prevValue : 0;
      dailyReturns.push(dailyReturn);
      prevValue = portfolioValue;

      equityCurve.push({ date, value: portfolioValue });

      const progress = 10 + Math.floor(((i - 14) / (totalCandles - 14)) * 80);
      if (i % 10 === 0) {
        await job.updateProgress(progress);
      }
    }

    const wins = trades.filter((t) => t.pnl > 0).length;
    const winRate = trades.length > 0 ? wins / trades.length : 0;
    const sharpeRatio = calculateSharpe(dailyReturns);
    const maxDrawdown = calculateMaxDrawdown(equityCurve.map((e) => e.value));
    const totalReturn = portfolioValue - data.initialCapitalUsdc;
    const totalReturnPct = data.initialCapitalUsdc > 0
      ? ((portfolioValue - data.initialCapitalUsdc) / data.initialCapitalUsdc) * 100
      : 0;

    const solStartPrice = solOhlcv[0]?.c ?? 1;
    const solEndPrice = solOhlcv[solOhlcv.length - 1]?.c ?? 1;
    const solReturn = ((solEndPrice - solStartPrice) / solStartPrice) * 100;

    const btcStartPrice = btcOhlcv[0]?.c ?? 1;
    const btcEndPrice = btcOhlcv[btcOhlcv.length - 1]?.c ?? 1;
    const btcReturn = ((btcEndPrice - btcStartPrice) / btcStartPrice) * 100;

    await job.updateProgress(100);

    const result: BacktestResult = {
      totalReturn,
      totalReturnPct,
      tradeCount: trades.length,
      winRate,
      sharpeRatio,
      maxDrawdown,
      trades: trades.slice(0, 100),
      equityCurve,
      benchmarks: { solReturn, btcReturn },
    };

    return result;
  },
  { connection: redis, concurrency: 2 }
);

function calculateVolatility(closes: number[]): number {
  if (closes.length < 2) return 0;
  const returns: number[] = [];
  for (let i = 1; i < closes.length; i++) {
    const prev = closes[i - 1]!;
    if (prev === 0) continue;
    returns.push((closes[i]! - prev) / prev);
  }
  if (returns.length === 0) return 0;
  const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
  const variance = returns.reduce((sum, r) => sum + (r - mean) ** 2, 0) / returns.length;
  return Math.sqrt(variance);
}

backtestWorker.on('failed', (job, err) => {
  console.error(`Backtest failed for job ${job?.id}:`, err);
});

export default backtestWorker;
