import { Worker } from 'bullmq';
import { db, users, positions, performanceSnapshots } from '@repo/db';
import { eq, and, sql } from 'drizzle-orm';
import { redis, QUEUES } from '../queues.js';

const perfSnapshotWorker = new Worker(
  QUEUES.PERF_SNAPSHOT,
  async () => {
    const allUsers = await db
      .select({ id: users.id, activeStrategyId: users.activeStrategyId })
      .from(users);

    const today = new Date().toISOString().split('T')[0]!;

    for (const user of allUsers) {
      const openPositions = await db
        .select()
        .from(positions)
        .where(and(eq(positions.userId, user.id), eq(positions.status, 'open')));

      const openPositionValue = openPositions.reduce(
        (sum, p) => sum + Number(p.sizeUsdc ?? 0),
        0
      );

      const closedToday = await db
        .select({ pnl: sql<string>`coalesce(sum(realized_pnl::numeric), 0)` })
        .from(positions)
        .where(
          and(
            eq(positions.userId, user.id),
            eq(positions.status, 'closed'),
            sql`closed_at::date = ${today}::date`
          )
        );

      const dailyPnl = Number(closedToday[0]?.pnl ?? 0);

      const allClosed = await db
        .select({
          totalPnl: sql<string>`coalesce(sum(realized_pnl::numeric), 0)`,
          wins: sql<number>`count(*) filter (where realized_pnl::numeric > 0)`,
          total: sql<number>`count(*)::int`,
        })
        .from(positions)
        .where(
          and(eq(positions.userId, user.id), eq(positions.status, 'closed'))
        );

      const totalPnl = Number(allClosed[0]?.totalPnl ?? 0);
      const winCount = allClosed[0]?.wins ?? 0;
      const totalCount = allClosed[0]?.total ?? 0;
      const winRate = totalCount > 0 ? winCount / totalCount : 0;

      const initialValue = 10_000;
      // Portfolio value = starting capital + realized PnL from closed trades
      // Open position sizeUsdc is already allocated from this pool
      const portfolioValue = initialValue + totalPnl;
      const totalReturnPct = initialValue > 0
        ? (totalPnl / initialValue) * 100
        : 0;

      const prevSnapshots = await db
        .select()
        .from(performanceSnapshots)
        .where(eq(performanceSnapshots.userId, user.id))
        .orderBy(performanceSnapshots.snapshotDate)
        .limit(90);

      // Convert daily PnL to percentage returns for Sharpe calculation
      const returns = prevSnapshots
        .map((s) => {
          const base = Number(s.portfolioValueUsdc ?? 0);
          const pnl = Number(s.dailyPnl ?? 0);
          return base > 0 ? pnl / base : 0;
        })
        .concat([portfolioValue > 0 ? dailyPnl / portfolioValue : 0]);

      const mean = returns.length > 0 ? returns.reduce((a, b) => a + b, 0) / returns.length : 0;
      const variance = returns.length > 1
        ? returns.reduce((sum, r) => sum + (r - mean) ** 2, 0) / (returns.length - 1)
        : 0;
      const std = Math.sqrt(variance);
      const sharpeRatio = std > 0 ? (mean / std) * Math.sqrt(252) : 0;

      let peak = initialValue;
      let maxDrawdown = 0;
      let runningValue = initialValue;
      for (const snap of prevSnapshots) {
        runningValue = Number(snap.portfolioValueUsdc ?? runningValue);
        if (runningValue > peak) peak = runningValue;
        const dd = peak > 0 ? (peak - runningValue) / peak : 0;
        if (dd > maxDrawdown) maxDrawdown = dd;
      }
      if (portfolioValue > peak) peak = portfolioValue;
      const currentDd = peak > 0 ? (peak - portfolioValue) / peak : 0;
      if (currentDd > maxDrawdown) maxDrawdown = currentDd;

      await db.insert(performanceSnapshots).values({
        userId: user.id,
        strategyId: user.activeStrategyId,
        snapshotDate: today,
        portfolioValueUsdc: String(portfolioValue),
        dailyPnl: String(dailyPnl),
        totalReturnPct,
        sharpeRatio,
        maxDrawdown,
        winRate,
        openPositionCount: openPositions.length,
      });
    }

    console.log(`Performance snapshots created for ${allUsers.length} users`);
  },
  { connection: redis, concurrency: 1 }
);

perfSnapshotWorker.on('failed', (job, err) => {
  console.error(`Performance snapshot failed for job ${job?.id}:`, err);
});

export default perfSnapshotWorker;
