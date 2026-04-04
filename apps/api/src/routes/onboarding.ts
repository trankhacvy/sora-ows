import { createBirdeyeClient } from "@repo/solana/birdeye";
import { createHeliusClient } from "@repo/solana/helius";
import { keys as solanaKeys } from "@repo/solana/keys";
import type { FastifyInstance } from "fastify";

const SCORE_THRESHOLD = 0.3;

const GUARANTEED_TOKENS = [
  { symbol: "BONK", address: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263" },
  { symbol: "JUP", address: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN" },
];

interface DemoToken {
  symbol: string;
  address: string;
  status: "passed" | "weak" | "failed";
  reason?: string;
  score?: number;
}

let cachedTokens: DemoToken[] | null = null;
let cachedAt = 0;
const CACHE_TTL = 5 * 60 * 1000;

export async function onboardingRoutes(app: FastifyInstance) {
  app.get("/demo-tokens", async (_request, reply) => {
    if (cachedTokens && Date.now() - cachedAt < CACHE_TTL) {
      return reply.send({ tokens: cachedTokens });
    }

    const env = solanaKeys();
    const birdeyeKey = env.BIRDEYE_API_KEY;
    const heliusKey = env.HELIUS_API_KEY;

    if (!(birdeyeKey && heliusKey)) {
      return reply.send({ tokens: [] });
    }

    const birdeye = createBirdeyeClient(birdeyeKey);
    const helius = createHeliusClient(heliusKey);

    const trending = await birdeye.getTrending(5);

    // Merge guaranteed tokens if not already in trending
    const trendingAddresses = new Set(trending.map((t) => t.address));
    const candidates = [...trending];
    for (const gt of GUARANTEED_TOKENS) {
      if (!trendingAddresses.has(gt.address)) {
        candidates.push({
          address: gt.address,
          symbol: gt.symbol,
          name: gt.symbol,
          decimals: 9,
          volume24hUSD: 0,
          liquidity: 0,
          logoURI: "",
          rank: 999,
        });
      }
    }

    const results: DemoToken[] = [];

    for (const token of candidates) {
      try {
        const safety = await helius.getTokenSafety(token.address);
        const safetyPassed =
          (safety.freezeAuthorityRenounced ?? true) &&
          (safety.mintAuthorityRenounced ?? true);

        if (!safetyPassed) {
          results.push({
            symbol: token.symbol,
            address: token.address,
            status: "failed",
            reason: "Authority not renounced",
          });
          continue;
        }

        const overview = await birdeye.getTokenOverview(token.address);
        const score = Math.min(
          1,
          Math.max(
            0,
            ((overview?.v24hUSD ?? 0) / 10_000_000) * 0.3 +
              ((overview?.uniqueWallet24h ?? 0) / 10_000) * 0.3 +
              ((overview?.liquidity ?? 0) / 5_000_000) * 0.4
          )
        );

        results.push({
          symbol: token.symbol,
          address: token.address,
          status: score >= SCORE_THRESHOLD ? "passed" : "weak",
          reason: score < SCORE_THRESHOLD ? "Score too low" : undefined,
          score,
        });
      } catch {
        results.push({
          symbol: token.symbol,
          address: token.address,
          status: "failed",
          reason: "Failed to analyze",
        });
      }
    }

    // Sort: passed first (by score desc), then weak (by score desc), then failed
    const statusOrder = { passed: 0, weak: 1, failed: 2 };
    results.sort((a, b) => {
      const orderDiff = statusOrder[a.status] - statusOrder[b.status];
      if (orderDiff !== 0) return orderDiff;
      return (b.score ?? 0) - (a.score ?? 0);
    });

    cachedTokens = results;
    cachedAt = Date.now();
    return reply.send({ tokens: results });
  });
}
