import type { FastifyInstance } from 'fastify';
import { db, positions, tradeDiaries, orders, signalLogs } from '@repo/db';
import { eq, and, desc } from 'drizzle-orm';

export async function positionRoutes(app: FastifyInstance) {
  app.get('/', async (request, reply) => {
    if (!request.user) return reply.code(401).send({ error: 'unauthorized' });

    const rows = await db
      .select()
      .from(positions)
      .where(eq(positions.userId, request.user.id))
      .orderBy(desc(positions.openedAt));

    return reply.send({ positions: rows });
  });

  app.get<{ Params: { id: string } }>('/:id', async (request, reply) => {
    if (!request.user) return reply.code(401).send({ error: 'unauthorized' });

    const { id } = request.params;

    const [position] = await db
      .select()
      .from(positions)
      .where(
        and(eq(positions.id, id), eq(positions.userId, request.user.id))
      )
      .limit(1);

    if (!position) {
      return reply.code(404).send({ error: 'position not found' });
    }

    const [diary] = await db
      .select()
      .from(tradeDiaries)
      .where(eq(tradeDiaries.positionId, id))
      .limit(1);

    const positionOrders = await db
      .select()
      .from(orders)
      .where(eq(orders.positionId, id));

    let signalLog = null;
    if (position.signalLogId) {
      const [log] = await db
        .select({
          id: signalLogs.id,
          onChainTxSignature: signalLogs.onChainTxSignature,
          compositeScore: signalLogs.compositeScore,
          technicalScore: signalLogs.technicalScore,
          onChainScore: signalLogs.onChainScore,
          sentimentScore: signalLogs.sentimentScore,
          regime: signalLogs.regime,
        })
        .from(signalLogs)
        .where(eq(signalLogs.id, position.signalLogId))
        .limit(1);
      signalLog = log ?? null;
    }

    return reply.send({
      ...position,
      tradeDiary: diary ?? null,
      orders: positionOrders,
      signalLog,
    });
  });
}
