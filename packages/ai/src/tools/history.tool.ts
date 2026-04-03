import { createTool } from "@mastra/core/tools";
import { db, positions, tradeDiaries } from "@repo/db";
import { eq, and, desc } from "drizzle-orm";
import { z } from "zod";

const inputSchema = z.object({
  limit: z.number().min(1).max(50).default(10).describe("Number of recent trades to return"),
});

export function createGetTradeHistory(userId: string) {
  // @ts-expect-error Mastra createTool type inference too deep with Zod v4
  return createTool({
    id: "get-trade-history",
    description:
      "Get recent closed positions with their outcomes and PnL for a user",
    inputSchema,
    execute: async ({ context }: { context: z.infer<typeof inputSchema> }) => {
      const closedPositions = await db
        .select()
        .from(positions)
        .where(
          and(
            eq(positions.userId, userId),
            eq(positions.status, "closed")
          )
        )
        .orderBy(desc(positions.closedAt))
        .limit(context.limit);

      const results = await Promise.all(
        closedPositions.map(async (p) => {
          const [diary] = await db
            .select()
            .from(tradeDiaries)
            .where(eq(tradeDiaries.positionId, p.id))
            .limit(1);

          return {
            token: p.token,
            entryPrice: Number(p.entryPrice ?? 0),
            exitPrice: Number(p.exitPrice ?? 0),
            sizeUsdc: Number(p.sizeUsdc ?? 0),
            realizedPnl: Number(p.realizedPnl ?? 0),
            openedAt: p.openedAt?.toISOString() ?? null,
            closedAt: p.closedAt?.toISOString() ?? null,
            outcome: diary?.outcome ?? null,
            thesis: diary?.thesis ?? null,
          };
        })
      );

      return { trades: results, count: results.length };
    },
  });
}
