import { createTool } from "@mastra/core/tools";
import { createJupiterPriceClient } from "@repo/solana/jupiter";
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
    const apiKey = process.env.JUPITER_API_KEY;
    if (!apiKey) return { error: "Jupiter API not configured" };

    const jupiterPrice = createJupiterPriceClient(apiKey);
    const priceMap = await jupiterPrice.getPrices(context.tokenAddresses);

    const prices = context.tokenAddresses.map((address: string) => {
      const data = priceMap[address];
      if (data) {
        return {
          tokenAddress: address,
          price: data.value,
          priceChange24h: data.priceChange24h,
          liquidity: data.liquidity,
        };
      }
      return {
        tokenAddress: address,
        price: null,
        priceChange24h: null,
        liquidity: null,
        error: "Price not available",
      };
    });

    return { prices };
  },
});
