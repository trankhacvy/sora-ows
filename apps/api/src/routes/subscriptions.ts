import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db, subscriptions, strategies, users } from '@repo/db';
import { eq, and, sql } from 'drizzle-orm';

const createSubscriptionBody = z.object({
  strategyId: z.string().uuid(),
});

export async function subscriptionRoutes(app: FastifyInstance) {
  app.get('/', async (request, reply) => {
    if (!request.user) return reply.code(401).send({ error: 'unauthorized' });

    const rows = await db
      .select({
        id: subscriptions.id,
        strategyId: subscriptions.strategyId,
        status: subscriptions.status,
        billingCycleStart: subscriptions.billingCycleStart,
        billingCycleEnd: subscriptions.billingCycleEnd,
        monthlyFeeUsdCents: subscriptions.monthlyFeeUsdCents,
        strategyName: strategies.name,
      })
      .from(subscriptions)
      .leftJoin(strategies, eq(subscriptions.strategyId, strategies.id))
      .where(eq(subscriptions.userId, request.user.id));

    return reply.send({ subscriptions: rows });
  });

  app.post('/', async (request, reply) => {
    if (!request.user) return reply.code(401).send({ error: 'unauthorized' });

    const body = createSubscriptionBody.parse(request.body);

    const [strategy] = await db
      .select()
      .from(strategies)
      .where(eq(strategies.id, body.strategyId))
      .limit(1);

    if (!strategy) {
      return reply.code(404).send({ error: 'strategy not found' });
    }

    const now = new Date();
    const cycleEnd = new Date(now);
    cycleEnd.setMonth(cycleEnd.getMonth() + 1);

    const [sub] = await db
      .insert(subscriptions)
      .values({
        userId: request.user.id,
        strategyId: body.strategyId,
        status: 'active',
        billingCycleStart: now,
        billingCycleEnd: cycleEnd,
        monthlyFeeUsdCents: strategy.monthlyFee,
      })
      .returning();

    await db
      .update(strategies)
      .set({ subscriberCount: sql`${strategies.subscriberCount} + 1` })
      .where(eq(strategies.id, body.strategyId));

    await db
      .update(users)
      .set({ activeStrategyId: body.strategyId })
      .where(eq(users.id, request.user.id));

    return reply.send({ subscription: sub });
  });

  app.delete<{ Params: { id: string } }>('/:id', async (request, reply) => {
    if (!request.user) return reply.code(401).send({ error: 'unauthorized' });

    const { id } = request.params;

    const [sub] = await db
      .select()
      .from(subscriptions)
      .where(
        and(eq(subscriptions.id, id), eq(subscriptions.userId, request.user.id))
      )
      .limit(1);

    if (!sub) {
      return reply.code(404).send({ error: 'subscription not found' });
    }

    const [updated] = await db
      .update(subscriptions)
      .set({ status: 'cancelled' })
      .where(eq(subscriptions.id, id))
      .returning();

    await db
      .update(strategies)
      .set({
        subscriberCount: sql`GREATEST(${strategies.subscriberCount} - 1, 0)`,
      })
      .where(eq(strategies.id, sub.strategyId));

    return reply.send({ subscription: updated });
  });
}
