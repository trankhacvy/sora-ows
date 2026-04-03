import { Worker } from 'bullmq';
import { db, positions, tradeDiaries, signalLogs } from '@repo/db';
import { eq } from 'drizzle-orm';
import { generateObject } from 'ai';
import { models } from '@repo/ai/providers';
import { z } from 'zod';
import { redis, QUEUES } from '../queues.js';

interface ReflectionJobData {
  positionId: string;
}

const DEFAULT_WEIGHTS = { technical: 0.4, onChain: 0.3, sentiment: 0.3 };

const reflectionWorker = new Worker(
  QUEUES.REFLECTION,
  async (job) => {
    const { positionId } = job.data as ReflectionJobData;

    const [position] = await db
      .select()
      .from(positions)
      .where(eq(positions.id, positionId))
      .limit(1);

    if (!position) return;

    const [diary] = await db
      .select()
      .from(tradeDiaries)
      .where(eq(tradeDiaries.positionId, positionId))
      .limit(1);

    const signal = position.signalLogId
      ? (await db
          .select()
          .from(signalLogs)
          .where(eq(signalLogs.id, position.signalLogId))
          .limit(1))[0] ?? null
      : null;

    if (!diary || !signal) return;

    const pnl = Number(position.realizedPnl ?? 0);
    const wasCorrect = pnl > 0;

    await db.update(tradeDiaries).set({
      outcome: wasCorrect
        ? `Profit: $${pnl.toFixed(2)}`
        : `Loss: $${pnl.toFixed(2)}`,
    }).where(eq(tradeDiaries.id, diary.id));

    const { object: reflection } = await generateObject({
      model: models.analysis,
      schema: z.object({
        wasThesisCorrect: z.boolean(),
        keyFactors: z.array(z.string()).max(3),
        weightAdjustment: z.object({
          technical: z.number().min(-0.05).max(0.05),
          onChain: z.number().min(-0.05).max(0.05),
          sentiment: z.number().min(-0.05).max(0.05),
        }),
      }),
      prompt: `Analyze this completed trade:
Token: ${position.token}
Thesis: ${diary.thesis}
Confidence: ${diary.confidence}
Entry: ${position.entryPrice}
Exit: ${position.exitPrice}
PnL: $${pnl.toFixed(2)}
Signal scores — technical: ${signal.technicalScore}, onChain: ${signal.onChainScore}, sentiment: ${signal.sentimentScore}

Was the thesis correct? What were the key factors? Suggest small weight adjustments for future scoring.`,
    });

    const rawWeights = await redis.get('signal:weights');
    const currentWeights = rawWeights
      ? (JSON.parse(rawWeights) as typeof DEFAULT_WEIGHTS)
      : DEFAULT_WEIGHTS;

    const updatedWeights = {
      technical: Math.max(0.1, Math.min(0.6, currentWeights.technical + reflection.weightAdjustment.technical)),
      onChain: Math.max(0.1, Math.min(0.6, currentWeights.onChain + reflection.weightAdjustment.onChain)),
      sentiment: Math.max(0.1, Math.min(0.6, currentWeights.sentiment + reflection.weightAdjustment.sentiment)),
    };

    const total = updatedWeights.technical + updatedWeights.onChain + updatedWeights.sentiment;
    updatedWeights.technical /= total;
    updatedWeights.onChain /= total;
    updatedWeights.sentiment /= total;

    await redis.set('signal:weights', JSON.stringify(updatedWeights));

    console.log(
      `Reflection complete: position=${positionId} pnl=$${pnl.toFixed(2)} correct=${reflection.wasThesisCorrect} weights=${JSON.stringify(updatedWeights)}`
    );
  },
  { connection: redis, concurrency: 2 }
);

reflectionWorker.on('failed', (job, err) => {
  console.error(`Reflection failed for job ${job?.id}:`, err);
});

export default reflectionWorker;
