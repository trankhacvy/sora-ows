import { createHash } from 'node:crypto';
import { Worker } from 'bullmq';
import { db, signalLogs } from '@repo/db';
import { eq } from 'drizzle-orm';
import { logSignalOnChain } from '@repo/solana/signal-logger';
import { keys as solanaKeys } from '@repo/solana/keys';
import { redis, QUEUES } from '../queues.js';

const env = solanaKeys();
const heliusRpcUrl = env.HELIUS_RPC_URL ?? '';
const OWS_LOGGER_WALLET = process.env.OWS_LOGGER_WALLET_NAME ?? 'sora-signal-logger';
const OWS_LOGGER_TOKEN = process.env.OWS_LOGGER_API_TOKEN ?? '';
const DEMO_MODE = process.env.DEMO_MODE === '1';

interface OnChainLogJobData {
  signalLogId: string;
  token: string;
  tokenAddress: string;
  direction: 'buy' | 'sell';
  confidence: number;
  thesis: string;
  invalidation: string;
}

const onChainLogWorker = new Worker(
  QUEUES.ON_CHAIN_LOG,
  async (job) => {
    const data = job.data as OnChainLogJobData;

    let signature: string | null = null;
    let thesisHash: string;

    if (DEMO_MODE) {
      const thesisData = JSON.stringify({
        token: data.token,
        tokenAddress: data.tokenAddress,
        direction: data.direction,
        confidence: data.confidence,
        thesis: data.thesis,
        invalidation: data.invalidation,
      });
      thesisHash = createHash('sha256').update(thesisData).digest('hex');
    } else {
      const result = await logSignalOnChain(
        {
          token: data.token,
          tokenAddress: data.tokenAddress,
          direction: data.direction,
          confidence: data.confidence,
          thesis: data.thesis,
          invalidation: data.invalidation,
          createdAt: new Date(),
        },
        heliusRpcUrl,
        OWS_LOGGER_WALLET,
        OWS_LOGGER_TOKEN
      );
      signature = result.signature;
      thesisHash = result.thesisHash;
    }

    await db
      .update(signalLogs)
      .set({
        onChainTxSignature: signature,
        thesisHash,
      })
      .where(eq(signalLogs.id, data.signalLogId));

    console.log(
      `${DEMO_MODE ? '[DEMO] ' : ''}Signal logged: ${data.token} hash=${thesisHash.slice(0, 16)}...${signature ? ` tx=${signature}` : ''}`
    );
  },
  { connection: redis, concurrency: 5 }
);

onChainLogWorker.on('failed', (job, err) => {
  console.error(`On-chain log failed for job ${job?.id}:`, err);
});

export default onChainLogWorker;
