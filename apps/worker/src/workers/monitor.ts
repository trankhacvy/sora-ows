import { Worker } from 'bullmq';
import { db, positions, orders } from '@repo/db';
import { eq, and } from 'drizzle-orm';
import { createJupiterPriceClient } from '@repo/solana/jupiter';
import { keys as solanaKeys } from '@repo/solana/keys';
import { redis, QUEUES, executionQueue } from '../queues.js';

const env = solanaKeys();
const jupiterPrice = createJupiterPriceClient(env.JUPITER_API_KEY ?? '');

interface MonitorJobData {
  positionId: string;
}

const monitorWorker = new Worker(
  QUEUES.POSITION_MONITOR,
  async (job) => {
    const { positionId } = job.data as MonitorJobData;

    const [position] = await db
      .select()
      .from(positions)
      .where(and(eq(positions.id, positionId), eq(positions.status, 'open')))
      .limit(1);

    if (!position) return;

    const priceData = await jupiterPrice.getPrice(position.tokenAddress);
    const currentPrice = priceData.value;
    if (currentPrice <= 0) return;

    const activeOrders = await db
      .select()
      .from(orders)
      .where(
        and(eq(orders.positionId, positionId), eq(orders.status, 'active'))
      );

    for (const order of activeOrders) {
      const triggerPrice = Number(order.triggerPrice);
      let triggered = false;

      if (order.type === 'take_profit' && currentPrice >= triggerPrice) {
        triggered = true;
      } else if (order.type === 'stop_loss' && currentPrice <= triggerPrice) {
        triggered = true;
      }

      if (triggered) {
        console.log(`[monitor] ${order.type.toUpperCase()} triggered for position=${positionId.slice(0, 8)}... price=$${currentPrice} trigger=$${triggerPrice}`);

        const [updated] = await db
          .update(orders)
          .set({ status: 'triggered', triggeredAt: new Date() })
          .where(and(eq(orders.id, order.id), eq(orders.status, 'active')))
          .returning({ id: orders.id });

        if (updated) {
          await executionQueue.add('exit', {
            positionId,
            orderId: order.id,
            sellPct: order.sizeToSellPct ?? 1,
            type: order.type,
          });
        }
      }
    }
  },
  { connection: redis, concurrency: 20 }
);

monitorWorker.on('failed', (job, err) => {
  console.error(`Monitor failed for job ${job?.id}:`, err);
});

export default monitorWorker;
