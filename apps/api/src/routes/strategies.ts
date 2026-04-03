import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  db,
  strategies,
  users,
  performanceSnapshots,
} from '@repo/db';
import { strategyConfigSchema } from '@repo/db/types';
import { eq, desc, and, sql, gte } from 'drizzle-orm';

const createStrategyBody = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(1000).optional(),
  config: strategyConfigSchema,
  monthlyFee: z.number().int().min(0).default(0),
});

const updateStrategyBody = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(1000).optional(),
  config: strategyConfigSchema.optional(),
  monthlyFee: z.number().int().min(0).optional(),
});

export async function strategyRoutes(app: FastifyInstance) {
  app.get('/', async (_request, reply) => {
    const rows = await db
      .select({
        id: strategies.id,
        name: strategies.name,
        description: strategies.description,
        isOfficial: strategies.isOfficial,
        isPublished: strategies.isPublished,
        monthlyFee: strategies.monthlyFee,
        subscriberCount: strategies.subscriberCount,
        forkCount: strategies.forkCount,
        config: strategies.config,
        createdAt: strategies.createdAt,
        creatorId: strategies.creatorId,
        creatorUsername: users.username,
      })
      .from(strategies)
      .leftJoin(users, eq(strategies.creatorId, users.id))
      .where(eq(strategies.isPublished, true))
      .orderBy(desc(strategies.subscriberCount));

    return reply.send({ strategies: rows });
  });

  app.get('/mine', async (request, reply) => {
    if (!request.user) return reply.code(401).send({ error: 'unauthorized' });

    const rows = await db
      .select({
        id: strategies.id,
        name: strategies.name,
        description: strategies.description,
        isOfficial: strategies.isOfficial,
        isPublished: strategies.isPublished,
        monthlyFee: strategies.monthlyFee,
        subscriberCount: strategies.subscriberCount,
        forkCount: strategies.forkCount,
        config: strategies.config,
        createdAt: strategies.createdAt,
        creatorId: strategies.creatorId,
        creatorUsername: users.username,
      })
      .from(strategies)
      .leftJoin(users, eq(strategies.creatorId, users.id))
      .where(eq(strategies.creatorId, request.user.id))
      .orderBy(desc(strategies.createdAt));

    return reply.send({ strategies: rows });
  });

  app.get<{ Params: { id: string } }>('/:id', async (request, reply) => {
    const { id } = request.params;

    const [strategy] = await db
      .select({
        id: strategies.id,
        name: strategies.name,
        description: strategies.description,
        isOfficial: strategies.isOfficial,
        isPublished: strategies.isPublished,
        monthlyFee: strategies.monthlyFee,
        subscriberCount: strategies.subscriberCount,
        forkCount: strategies.forkCount,
        config: strategies.config,
        createdAt: strategies.createdAt,
        creatorId: strategies.creatorId,
        creatorUsername: users.username,
      })
      .from(strategies)
      .leftJoin(users, eq(strategies.creatorId, users.id))
      .where(eq(strategies.id, id))
      .limit(1);

    if (!strategy) {
      return reply.code(404).send({ error: 'strategy not found' });
    }

    if (!strategy.isPublished) {
      if (!request.user || request.user.id !== strategy.creatorId) {
        return reply.code(404).send({ error: 'strategy not found' });
      }
    }

    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
    const dateStr = ninetyDaysAgo.toISOString().split('T')[0]!;

    const snapshots = await db
      .select()
      .from(performanceSnapshots)
      .where(
        and(
          eq(performanceSnapshots.strategyId, id),
          gte(performanceSnapshots.snapshotDate, dateStr)
        )
      )
      .orderBy(performanceSnapshots.snapshotDate);

    return reply.send({ strategy, snapshots });
  });

  app.post('/', async (request, reply) => {
    if (!request.user) return reply.code(401).send({ error: 'unauthorized' });

    const body = createStrategyBody.parse(request.body);

    const [strategy] = await db
      .insert(strategies)
      .values({
        creatorId: request.user.id,
        name: body.name,
        description: body.description,
        config: body.config,
        monthlyFee: body.monthlyFee,
      })
      .returning();

    return reply.send({ strategy });
  });

  app.put<{ Params: { id: string } }>('/:id', async (request, reply) => {
    if (!request.user) return reply.code(401).send({ error: 'unauthorized' });

    const { id } = request.params;
    const body = updateStrategyBody.parse(request.body);

    const [existing] = await db
      .select()
      .from(strategies)
      .where(eq(strategies.id, id))
      .limit(1);

    if (!existing) {
      return reply.code(404).send({ error: 'strategy not found' });
    }
    if (existing.creatorId !== request.user.id) {
      return reply.code(403).send({ error: 'forbidden' });
    }

    const [updated] = await db
      .update(strategies)
      .set({
        ...(body.name !== undefined && { name: body.name }),
        ...(body.description !== undefined && { description: body.description }),
        ...(body.config !== undefined && { config: body.config }),
        ...(body.monthlyFee !== undefined && { monthlyFee: body.monthlyFee }),
      })
      .where(eq(strategies.id, id))
      .returning();

    return reply.send({ strategy: updated });
  });

  app.post<{ Params: { id: string } }>(
    '/:id/publish',
    async (request, reply) => {
      if (!request.user)
        return reply.code(401).send({ error: 'unauthorized' });

      const { id } = request.params;

      const [existing] = await db
        .select()
        .from(strategies)
        .where(eq(strategies.id, id))
        .limit(1);

      if (!existing) {
        return reply.code(404).send({ error: 'strategy not found' });
      }
      if (existing.creatorId !== request.user.id) {
        return reply.code(403).send({ error: 'forbidden' });
      }

      const [updated] = await db
        .update(strategies)
        .set({ isPublished: true })
        .where(eq(strategies.id, id))
        .returning();

      return reply.send({ strategy: updated });
    }
  );

  app.post<{ Params: { id: string } }>(
    '/:id/fork',
    async (request, reply) => {
      if (!request.user)
        return reply.code(401).send({ error: 'unauthorized' });

      const { id } = request.params;

      const [original] = await db
        .select()
        .from(strategies)
        .where(eq(strategies.id, id))
        .limit(1);

      if (!original) {
        return reply.code(404).send({ error: 'strategy not found' });
      }

      await db
        .update(strategies)
        .set({ forkCount: sql`${strategies.forkCount} + 1` })
        .where(eq(strategies.id, id));

      const [forked] = await db
        .insert(strategies)
        .values({
          creatorId: request.user.id,
          name: `${original.name} (Fork)`,
          description: original.description,
          config: original.config,
          monthlyFee: 0,
          isPublished: false,
        })
        .returning();

      return reply.send({ strategy: forked });
    }
  );
}
