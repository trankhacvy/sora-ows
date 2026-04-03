import { createTool } from "@mastra/core/tools";
import { db, positions, users, strategies } from "@repo/db";
import { eq, and } from "drizzle-orm";
import { z } from "zod";

const inputSchema = z.object({});

export function createGetPortfolioState(userId: string) {
  // @ts-expect-error Mastra createTool type inference too deep with Zod v4
  return createTool({
    id: "get-portfolio-state",
    description:
      "Get the current portfolio state including total value, open positions count, risk profile, and agent status",
    inputSchema,
    execute: async () => {
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);

      if (!user) return { error: "User not found" };

      const openPositions = await db
        .select()
        .from(positions)
        .where(
          and(eq(positions.userId, userId), eq(positions.status, "open"))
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

      return {
        totalValueUsdc: totalSizeUsdc,
        openPositionCount: openPositions.length,
        agentStatus: user.agentStatus,
        riskProfile: user.riskProfile,
        activeStrategyName,
        positions: openPositions.map((p) => ({
          token: p.token,
          sizeUsdc: Number(p.sizeUsdc ?? 0),
          entryPrice: Number(p.entryPrice ?? 0),
        })),
      };
    },
  });
}
