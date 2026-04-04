import { createTool } from "@mastra/core/tools";
import { createBirdeyeClient } from "@repo/solana/birdeye";
import { createJupiterPriceClient } from "@repo/solana/jupiter";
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
    const birdeyeKey = env.BIRDEYE_API_KEY;
    const jupiterKey = process.env.JUPITER_API_KEY;

    if (!jupiterKey) return { error: "Jupiter API not configured" };

    const jupiterPrice = createJupiterPriceClient(jupiterKey);

    // Price from Jupiter (fast, no rate limit issues)
    const priceData = await jupiterPrice.getPrice(context.tokenAddress);

    // Overview from Birdeye (serial + cached) for volume/trades/wallets
    let overview = null;
    if (birdeyeKey) {
      const birdeye = createBirdeyeClient(birdeyeKey);
      overview = await birdeye.getTokenOverview(context.tokenAddress);
    }

    return {
      price: priceData.value,
      priceChange24h: priceData.priceChange24h,
      liquidity: priceData.liquidity,
      volume24h: overview?.v24hUSD ?? 0,
      trades24h: overview?.trade24h ?? 0,
      uniqueWallets24h: overview?.uniqueWallet24h ?? 0,
      marketCap: overview?.mc ?? 0,
      symbol: overview?.symbol ?? null,
      name: overview?.name ?? null,
    };
  },
});
