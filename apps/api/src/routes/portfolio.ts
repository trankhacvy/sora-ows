import type { FastifyInstance } from 'fastify';
import {
  db,
  positions,
  users,
  strategies,
  performanceSnapshots,
  tradeDiaries,
} from '@repo/db';
import { eq, and, desc, sql, gte } from 'drizzle-orm';

export async function portfolioRoutes(app: FastifyInstance) {
  app.get('/', async (request, reply) => {
    if (!request.user) return reply.code(401).send({ error: 'unauthorized' });

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, request.user.id))
      .limit(1);

    if (!user) {
      return reply.code(404).send({ error: 'user not found' });
    }

    const openPositions = await db
      .select()
      .from(positions)
      .where(
        and(
          eq(positions.userId, request.user.id),
          eq(positions.status, 'open')
        )
      );

    const totalSizeUsdc = openPositions.reduce(
      (sum, p) => sum + Number(p.sizeUsdc ?? 0),
      0
    );

    let activeStrategyName: string | null = null;
    if (user.activeStrategyId) {
      const [strategy] = await db
        .select({ name: strategies.name })
        .from(strategies)
        .where(eq(strategies.id, user.activeStrategyId))
        .limit(1);
      activeStrategyName = strategy?.name ?? null;
    }

    const latestSnapshots = await db
      .select()
      .from(performanceSnapshots)
      .where(eq(performanceSnapshots.userId, request.user.id))
      .orderBy(desc(performanceSnapshots.snapshotDate))
      .limit(31);

    const latest = latestSnapshots[0];
    const dayAgo = latestSnapshots[1];
    const weekAgo = latestSnapshots.find(
      (_s, i) => i >= 7
    );
    const monthAgo = latestSnapshots.find(
      (_s, i) => i >= 30
    );

    const DEMO_BASE_BALANCE = process.env.DEMO_MODE === '1' ? 10_000 : 0;

    return reply.send({
      totalValueUsdc: DEMO_BASE_BALANCE + totalSizeUsdc,
      dailyPnl: Number(dayAgo?.dailyPnl ?? 0),
      dailyPnlPct: (latest?.totalReturnPct ?? 0) - (dayAgo?.totalReturnPct ?? 0),
      weeklyPnlPct: weekAgo?.totalReturnPct ?? 0,
      monthlyPnlPct: monthAgo?.totalReturnPct ?? 0,
      openPositionCount: openPositions.length,
      agentStatus: user.agentStatus,
      riskProfile: user.riskProfile,
      walletAddress: user.walletAddress,
      activeStrategyName,
    });
  });

  app.get<{ Querystring: { range?: string } }>(
    '/performance',
    async (request, reply) => {
      if (!request.user) return reply.code(401).send({ error: 'unauthorized' });

      const range = (request.query as { range?: string }).range ?? '90';
      const days = Math.min(365, Math.max(7, Number(range)));
      const since = new Date();
      since.setDate(since.getDate() - days);
      const sinceStr = since.toISOString().split('T')[0]!;

      const snapshots = await db
        .select()
        .from(performanceSnapshots)
        .where(
          and(
            eq(performanceSnapshots.userId, request.user.id),
            gte(performanceSnapshots.snapshotDate, sinceStr)
          )
        )
        .orderBy(performanceSnapshots.snapshotDate);

      const closedPositions = await db
        .select({
          id: positions.id,
          token: positions.token,
          entryPrice: positions.entryPrice,
          exitPrice: positions.exitPrice,
          sizeUsdc: positions.sizeUsdc,
          realizedPnl: positions.realizedPnl,
          openedAt: positions.openedAt,
          closedAt: positions.closedAt,
          confidence: tradeDiaries.confidence,
        })
        .from(positions)
        .leftJoin(tradeDiaries, eq(tradeDiaries.positionId, positions.id))
        .where(
          and(
            eq(positions.userId, request.user.id),
            eq(positions.status, 'closed')
          )
        )
        .orderBy(desc(positions.closedAt));

      const totalTrades = closedPositions.length;
      const wins = closedPositions.filter((p) => Number(p.realizedPnl ?? 0) > 0).length;
      const winRate = totalTrades > 0 ? wins / totalTrades : 0;

      const latestSnapshot = snapshots[snapshots.length - 1];
      const sharpeRatio = latestSnapshot?.sharpeRatio ?? 0;
      const maxDrawdown = latestSnapshot?.maxDrawdown ?? 0;
      const totalReturnPct = latestSnapshot?.totalReturnPct ?? 0;

      const confidenceBuckets: Array<{ bucket: string; totalTrades: number; wins: number }> = [];
      const bucketRanges = [
        { label: '50-60%', min: 0.5, max: 0.6 },
        { label: '60-70%', min: 0.6, max: 0.7 },
        { label: '70-80%', min: 0.7, max: 0.8 },
        { label: '80-90%', min: 0.8, max: 0.9 },
        { label: '90-100%', min: 0.9, max: 1.01 },
      ];

      for (const range of bucketRanges) {
        const inBucket = closedPositions.filter((p) => {
          const c = p.confidence ?? 0;
          return c >= range.min && c < range.max;
        });
        confidenceBuckets.push({
          bucket: range.label,
          totalTrades: inBucket.length,
          wins: inBucket.filter((p) => Number(p.realizedPnl ?? 0) > 0).length,
        });
      }

      return reply.send({
        snapshots,
        stats: {
          totalTrades,
          winRate,
          sharpeRatio,
          maxDrawdown,
          totalReturnPct,
        },
        closedPositions: closedPositions.slice(0, 100),
        confidenceCalibration: confidenceBuckets,
      });
    }
  );
}
