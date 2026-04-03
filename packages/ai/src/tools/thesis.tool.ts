import { createTool } from "@mastra/core/tools";
import { db, tradeDiaries, positions } from "@repo/db";
import { eq } from "drizzle-orm";
import { z } from "zod";

const inputSchema = z.object({
  positionId: z
    .string()
    .describe("The position ID to get the trading thesis for"),
});

// @ts-expect-error Mastra createTool type inference too deep with Zod v4
export const getTradingThesis = createTool({
  id: "get-trading-thesis",
  description:
    "Get the full trading thesis and trade diary for a specific position, including recommendation, confidence, invalidation conditions, and TP/SL levels",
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

    if (!diary) return { error: "Trade diary not found for this position" };

    return {
      token: position.token,
      status: position.status,
      recommendation: diary.recommendation,
      confidence: diary.confidence,
      thesis: diary.thesis,
      invalidationCondition: diary.invalidationCondition,
      tpLevels: diary.tpLevels,
      slLevel: diary.slLevel,
      timeHorizon: diary.timeHorizon,
      riskReward: diary.riskReward,
      outcome: diary.outcome,
    };
  },
});
