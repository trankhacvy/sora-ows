import type { FastifyInstance } from 'fastify';
import { db, signalLogs } from '@repo/db';
import { eq, desc } from 'drizzle-orm';

export async function signalRoutes(app: FastifyInstance) {
  app.get('/', async (request, reply) => {
    if (!request.user) return reply.code(401).send({ error: 'unauthorized' });

    const signals = await db
      .select({
        id: signalLogs.id,
        token: signalLogs.token,
        tokenAddress: signalLogs.tokenAddress,
        direction: signalLogs.direction,
        confidence: signalLogs.confidence,
        compositeScore: signalLogs.compositeScore,
        technicalScore: signalLogs.technicalScore,
        onChainScore: signalLogs.onChainScore,
        sentimentScore: signalLogs.sentimentScore,
        regime: signalLogs.regime,
        thesisHash: signalLogs.thesisHash,
        onChainTxSignature: signalLogs.onChainTxSignature,
        createdAt: signalLogs.createdAt,
      })
      .from(signalLogs)
      .where(eq(signalLogs.userId, request.user.id))
      .orderBy(desc(signalLogs.createdAt))
      .limit(100);

    return reply.send({ signals });
  });
}
