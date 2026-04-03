import { createTool } from "@mastra/core/tools";
import { db, positions, tradeDiaries, orders } from "@repo/db";
import { eq } from "drizzle-orm";
import { z } from "zod";

const inputSchema = z.object({
  positionId: z.string().describe("The position ID to look up"),
});

// @ts-expect-error Mastra createTool type inference too deep with Zod v4
export const getPositionDetails = createTool({
  id: "get-position-details",
  description:
    "Get detailed information about a specific position including its trade diary, orders, and PnL",
  inputSchema,
  execute: async ({ context }: { context: z.infer<typeof inputSchema> }) => {
    const [position] = await db
      .select()
      .from(positions)
      .where(eq(positions.id, context.positionId))
      .limit(1);

    if (!position) return { error: "Position not found" };

    const [diary] = await db
      .select()
      .from(tradeDiaries)
      .where(eq(tradeDiaries.positionId, context.positionId))
      .limit(1);

    const positionOrders = await db
      .select()
      .from(orders)
      .where(eq(orders.positionId, context.positionId));

    return {
      position: {
        id: position.id,
        token: position.token,
        tokenAddress: position.tokenAddress,
        status: position.status,
        entryPrice: Number(position.entryPrice ?? 0),
        exitPrice: position.exitPrice ? Number(position.exitPrice) : null,
        sizeUsdc: Number(position.sizeUsdc ?? 0),
        sizeTokens: Number(position.sizeTokens ?? 0),
        realizedPnl: position.realizedPnl ? Number(position.realizedPnl) : null,
        openedAt: position.openedAt?.toISOString() ?? null,
        closedAt: position.closedAt?.toISOString() ?? null,
      },
      tradeDiary: diary
        ? {
            recommendation: diary.recommendation,
            confidence: diary.confidence,
            thesis: diary.thesis,
            invalidation: diary.invalidationCondition,
            timeHorizon: diary.timeHorizon,
            riskReward: diary.riskReward,
            outcome: diary.outcome,
          }
        : null,
      orders: positionOrders.map((o) => ({
        type: o.type,
        triggerPrice: Number(o.triggerPrice ?? 0),
        sellPct: o.sizeToSellPct,
        status: o.status,
      })),
    };
  },
});
