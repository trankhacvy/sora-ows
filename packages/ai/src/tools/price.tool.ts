import { createTool } from "@mastra/core/tools";
import { createBirdeyeClient } from "@repo/solana/birdeye";
import { keys } from "../../keys.js";
import { z } from "zod";

const inputSchema = z.object({
  tokenAddresses: z
    .array(z.string())
    .min(1)
    .max(20)
    .describe("Array of Solana token mint addresses"),
});

// @ts-expect-error Mastra createTool type inference too deep with Zod v4
export const getCurrentPrices = createTool({
  id: "get-current-prices",
  description: "Get current prices for multiple Solana tokens at once",
  inputSchema,
  execute: async ({ context }: { context: z.infer<typeof inputSchema> }) => {
    const env = keys();
    const apiKey = env.BIRDEYE_API_KEY;
    if (!apiKey) return { error: "Birdeye API not configured" };

    const birdeye = createBirdeyeClient(apiKey);

    const prices = await Promise.all(
      context.tokenAddresses.map(async (address: string) => {
        try {
          const price = await birdeye.getPrice(address);
          return {
            tokenAddress: address,
            price: price.value,
            priceChange24h: price.priceChange24h,
            liquidity: price.liquidity,
          };
        } catch {
          return {
            tokenAddress: address,
            price: null,
            priceChange24h: null,
            liquidity: null,
            error: "Failed to fetch price",
          };
        }
      })
    );

    return { prices };
  },
});
