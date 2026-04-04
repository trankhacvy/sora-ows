import { Worker } from 'bullmq';
import { db, positions, tradeDiaries, orders, users } from '@repo/db';
import { eq } from 'drizzle-orm';
import { RISK_THRESHOLDS } from '@repo/risk/thresholds';
import { createJupiterClient, createJupiterPriceClient, USDC_MINT } from '@repo/solana/jupiter';
import { signTradeTransaction } from '@repo/solana/ows-wallet';
import { keys as solanaKeys } from '@repo/solana/keys';
import type { ThesisOutput } from '@repo/ai/workflows/decision';
import { redis, QUEUES, monitorQueue, reflectionQueue } from '../queues.js';

const env = solanaKeys();
const jupiter = createJupiterClient(env.HELIUS_RPC_URL ?? '');
const jupiterPrice = createJupiterPriceClient(env.JUPITER_API_KEY ?? '');
const DEMO_MODE = process.env.DEMO_MODE === '1';

interface ExecutionJobData {
  userId: string;
  tokenAddress: string;
  token: string;
  thesis: ThesisOutput;
  positionSizeUsdc: number;
  signalLogId: string;
  walletAddress: string;
  owsWalletName: string;
  owsApiToken: string;
  riskProfile: 'conservative' | 'balanced' | 'degen';
  tokenDecimals: number;
}

interface ExitJobData {
  positionId: string;
  orderId: string;
  sellPct: number;
  type: string;
}

async function handleEntry(data: ExecutionJobData) {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, data.userId))
    .limit(1);

  if (!user) throw new Error(`User ${data.userId} not found`);

  let entryPrice: number;
  let sizeTokens: string;
  let signature = '';

  if (DEMO_MODE) {
    entryPrice = data.thesis.entryPrice;
    const tokenAmount = data.positionSizeUsdc / Math.max(entryPrice, 1e-12);
    sizeTokens = String(Math.min(tokenAmount, 9_999_999_999).toFixed(8));
  } else {
    const walletAddress = data.walletAddress || user.walletAddress;
    const amountLamports = String(Math.floor(data.positionSizeUsdc * 1_000_000));
    const order = await jupiter.getOrder({
      inputMint: USDC_MINT,
      outputMint: data.tokenAddress,
      amount: amountLamports,
      taker: walletAddress,
      slippageBps: 50,
    });

    if (!order.transaction) throw new Error('Jupiter order returned no transaction');

    const tx = jupiter.deserializeTransaction(order.transaction);
    const sim = await jupiter.simulate(tx);
    if (sim.err) throw new Error(`Simulation failed: ${sim.err}`);

    const txHex = Buffer.from(tx.serialize()).toString('hex');
    const result = signTradeTransaction(data.owsWalletName, txHex, data.owsApiToken);
    signature = result.txHash;

    const usdcAmount = Number(order.inAmount) / 1e6;
    const tokenAmount = Number(order.outAmount) / Math.pow(10, data.tokenDecimals);
    entryPrice = usdcAmount / Math.max(tokenAmount, 1e-12);
    sizeTokens = order.outAmount;
  }

  const [position] = await db
    .insert(positions)
    .values({
      userId: data.userId,
      signalLogId: data.signalLogId,
      token: data.token,
      tokenAddress: data.tokenAddress,
      status: 'open',
      entryPrice: String(entryPrice),
      sizeUsdc: String(data.positionSizeUsdc),
      sizeTokens,
    })
    .returning();

  const thresholds = RISK_THRESHOLDS[data.riskProfile];
  const tpLevels = thresholds.tpLadder.map((tp) => ({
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
    recommendation: data.thesis.action.toUpperCase(),
    confidence: data.thesis.confidence,
    thesis: data.thesis.reasoning,
    invalidationCondition: data.thesis.invalidation,
    tpLevels,
    slLevel,
    timeHorizon: data.thesis.timeHorizon,
    riskReward: data.thesis.riskRewardRatio,
  });

  for (const tp of tpLevels) {
    await db.insert(orders).values({
      positionId: position.id,
      type: 'take_profit',
      triggerPrice: String(tp.price),
      pctFromEntry: tp.pctGain,
      sizeToSellPct: tp.sellPct,
    });
  }

  await db.insert(orders).values({
    positionId: position.id,
    type: 'stop_loss',
    triggerPrice: String(slLevel.price),
    pctFromEntry: slLevel.pctLoss,
    sizeToSellPct: 1.0,
  });

  await monitorQueue.add(
    'monitor',
    { positionId: position.id },
    { repeat: { every: 15_000 } }
  );

  console.log(
    `${DEMO_MODE ? '[DEMO] ' : ''}Executed trade: ${data.token} position=${position.id}${signature ? ` tx=${signature}` : ''}`
  );
}

async function handleExit(data: ExitJobData) {
  const [position] = await db
    .select()
    .from(positions)
    .where(eq(positions.id, data.positionId))
    .limit(1);

  if (!position || position.status !== 'open') return;

  let exitPrice: number;
  let exitUsdcAmount: number;
  let signature = '';

  if (DEMO_MODE) {
    const priceData = await jupiterPrice.getPrice(position.tokenAddress);
    exitPrice = priceData.value;
    const sizeTokens = Number(position.sizeTokens ?? 0);
    const tokensToSell = Math.floor(sizeTokens * (data.sellPct ?? 1));
    const decimals = 9;
    exitUsdcAmount = (tokensToSell / Math.pow(10, decimals)) * exitPrice;
  } else {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, position.userId))
      .limit(1);

    if (!user) return;

    const sizeTokens = Number(position.sizeTokens ?? 0);
    const tokensToSell = Math.floor(sizeTokens * (data.sellPct ?? 1));
    if (tokensToSell <= 0) return;

    const order = await jupiter.getOrder({
      inputMint: position.tokenAddress,
      outputMint: USDC_MINT,
      amount: String(tokensToSell),
      taker: user.walletAddress,
      slippageBps: 100,
    });

    if (!order.transaction) throw new Error('Jupiter exit order returned no transaction');

    const tx = jupiter.deserializeTransaction(order.transaction);
    const sim = await jupiter.simulate(tx);
    if (sim.err) throw new Error(`Exit simulation failed: ${sim.err}`);

    const owsApiToken = await redis.get(`ows:agent-token:${user.id}`);
    if (!owsApiToken) throw new Error('Agent not active — no OWS API token');
    const txHex = Buffer.from(tx.serialize()).toString('hex');
    const result = signTradeTransaction(user.owsWalletName, txHex, owsApiToken);
    signature = result.txHash;

    const decimals = 9;
    exitUsdcAmount = Number(order.outAmount) / 1e6;
    const exitTokenAmount = Number(order.inAmount) / Math.pow(10, decimals);
    exitPrice = exitUsdcAmount / Math.max(exitTokenAmount, 1e-12);
  }

  if (data.type === 'stop_loss' || data.sellPct >= 1) {
    const pnl = exitUsdcAmount - Number(position.sizeUsdc ?? 0);

    await db
      .update(positions)
      .set({
        status: 'closed',
        exitPrice: String(exitPrice),
        realizedPnl: String(pnl),
        closedAt: new Date(),
      })
      .where(eq(positions.id, data.positionId));

    await reflectionQueue.add('reflect', { positionId: data.positionId });
  } else {
    const sizeTokens = Number(position.sizeTokens ?? 0);
    const tokensToSell = Math.floor(sizeTokens * (data.sellPct ?? 1));
    const remainingTokens = sizeTokens - tokensToSell;
    const remainingUsdc = Number(position.sizeUsdc ?? 0) * (remainingTokens / sizeTokens);
    await db
      .update(positions)
      .set({
        sizeTokens: String(remainingTokens),
        sizeUsdc: String(remainingUsdc),
      })
      .where(eq(positions.id, data.positionId));
  }

  await db
    .update(orders)
    .set({
      status: 'triggered',
      triggeredAt: new Date(),
      executionTxSignature: signature || null,
    })
    .where(eq(orders.id, data.orderId));

  console.log(
    `${DEMO_MODE ? '[DEMO] ' : ''}Exit: position=${data.positionId} type=${data.type}${signature ? ` tx=${signature}` : ''}`
  );
}

const executionWorker = new Worker(
  QUEUES.EXECUTION,
  async (job) => {
    if (job.name === 'exit') {
      await handleExit(job.data as ExitJobData);
      return;
    }
    await handleEntry(job.data as ExecutionJobData);
  },
  {
    connection: redis,
    concurrency: 3,
    limiter: { max: 10, duration: 60_000 },
  }
);

executionWorker.on('failed', (job, err) => {
  console.error(`Execution failed for job ${job?.id}:`, err);
});

export default executionWorker;
