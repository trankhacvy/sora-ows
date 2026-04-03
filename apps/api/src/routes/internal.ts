import type { FastifyInstance } from 'fastify';
import { db, users, positions } from '@repo/db';
import { eq, and, sql } from 'drizzle-orm';

export async function internalRoutes(app: FastifyInstance) {
  app.get('/portfolio-state', async (request, reply) => {
    const internalKey = request.headers['x-internal-key'] as string | undefined;
    const walletId = request.headers['x-wallet-id'] as string | undefined;

    if (!internalKey || internalKey !== process.env.INTERNAL_API_KEY) {
      return reply.code(403).send({ error: 'forbidden' });
    }

    if (!walletId) {
      return reply.code(400).send({ error: 'missing x-wallet-id header' });
    }

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.owsWalletId, walletId))
      .limit(1);

    if (!user) return reply.code(404).send({ error: 'user not found' });

    const openPositions = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(positions)
      .where(and(eq(positions.userId, user.id), eq(positions.status, 'open')));

    const allocated = await db
      .select({ total: sql<number>`coalesce(sum(size_usdc::numeric), 0)::float` })
      .from(positions)
      .where(and(eq(positions.userId, user.id), eq(positions.status, 'open')));

    const allocatedUsdc = allocated[0]?.total ?? 0;
    const totalValue = 10_000;
    const allocatedPct = totalValue > 0 ? allocatedUsdc / totalValue : 0;

    return reply.send({
      openPositionCount: openPositions[0]?.count ?? 0,
      dailyDrawdownPct: 0,
      portfolioValueUsdc: totalValue,
      allocatedPct,
      lastSignalConfidence: 0.7,
    });
  });
}
