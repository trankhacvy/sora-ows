import type { FastifyInstance } from 'fastify';
import { db, signalLogs } from '@repo/db';
import { eq, desc } from 'drizzle-orm';

export async function governanceRoutes(app: FastifyInstance) {
  app.get('/audit-log', async (request, reply) => {
    if (!request.user) return reply.code(401).send({ error: 'unauthorized' });

    const signals = await db
      .select({
        id: signalLogs.id,
        token: signalLogs.token,
        tokenAddress: signalLogs.tokenAddress,
        direction: signalLogs.direction,
        confidence: signalLogs.confidence,
        compositeScore: signalLogs.compositeScore,
        regime: signalLogs.regime,
        thesisHash: signalLogs.thesisHash,
        onChainTxSignature: signalLogs.onChainTxSignature,
        createdAt: signalLogs.createdAt,
      })
      .from(signalLogs)
      .where(eq(signalLogs.userId, request.user.id))
      .orderBy(desc(signalLogs.createdAt))
      .limit(200);

    const approved = signals.filter((s) => !s.regime?.startsWith('rejected'));
    const rejected = signals.filter((s) => s.regime?.startsWith('rejected'));

    const entries = signals.map((s) => {
      const isRejected = s.regime?.startsWith('rejected');
      return {
        timestamp: s.createdAt?.toISOString() ?? new Date().toISOString(),
        token: s.token,
        operation: isRejected ? 'policy_denied' : 'signal_approved',
        details: isRejected
          ? `${s.token}: ${s.regime?.replace('rejected:', '').replace(/_/g, ' ')}`
          : `${s.token}: ${s.direction} @ ${((s.confidence ?? 0) * 100).toFixed(0)}% confidence`,
        chain_id: 'solana',
        thesisHash: s.thesisHash,
        onChainTxSignature: s.onChainTxSignature,
        compositeScore: s.compositeScore,
      };
    });

    return reply.send({
      entries,
      summary: {
        total: signals.length,
        approved: approved.length,
        denied: rejected.length,
      },
    });
  });
}
