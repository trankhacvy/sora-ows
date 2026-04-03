import { createTool } from "@mastra/core/tools";
import { createBirdeyeClient } from "@repo/solana/birdeye";
import { keys } from "../../keys.js";
import { z } from "zod";

const inputSchema = z.object({
  tokenAddress: z
    .string()
    .describe("The Solana token mint address to look up"),
});

// @ts-expect-error Mastra createTool type inference too deep with Zod v4
export const getMarketData = createTool({
  id: "get-market-data",
  description:
    "Get current market data for a Solana token including price, volume, and trend information",
  inputSchema,
  execute: async ({ context }: { context: z.infer<typeof inputSchema> }) => {
    const env = keys();
    const apiKey = env.BIRDEYE_API_KEY;
    if (!apiKey) return { error: "Birdeye API not configured" };

    const birdeye = createBirdeyeClient(apiKey);

    const [price, overview] = await Promise.all([
      birdeye.getPrice(context.tokenAddress),
      birdeye.getTokenOverview(context.tokenAddress),
    ]);

    return {
      price: price.value,
      priceChange24h: price.priceChange24h,
      liquidity: price.liquidity,
      volume24h: overview?.v24hUSD ?? 0,
      trades24h: overview?.trade24h ?? 0,
      uniqueWallets24h: overview?.uniqueWallet24h ?? 0,
      marketCap: overview?.mc ?? 0,
      symbol: overview?.symbol ?? null,
      name: overview?.name ?? null,
    };
  },
});
