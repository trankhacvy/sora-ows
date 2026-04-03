import { z } from 'zod';

export const strategyConfigSchema = z.object({
  tokenBuckets: z.array(
    z.enum(['blue_chips', 'memes', 'defi', 'custom_watchlist'])
  ),
  customWatchlist: z.array(z.string()).optional(),
  minConfidence: z.number().min(0.5).max(0.9),
  maxPositions: z.number().int().min(1).max(20),
  maxPositionSizePct: z.number().min(0.01).max(0.3),
  regimeBehavior: z.object({
    trending: z.enum(['momentum', 'breakout']),
    ranging: z.enum(['mean_reversion', 'reduce_exposure']),
    crash: z.enum(['pause', 'hedge', 'reduce']),
  }),
  strategyPrompt: z.string().max(2000).optional(),
});

export type StrategyConfig = z.infer<typeof strategyConfigSchema>;

export const tpLevelSchema = z.object({
  price: z.number(),
  pctGain: z.number(),
  sellPct: z.number(),
  hit: z.boolean().default(false),
});

export const slLevelSchema = z.object({
  price: z.number(),
  pctLoss: z.number(),
});

export type TpLevel = z.infer<typeof tpLevelSchema>;
export type SlLevel = z.infer<typeof slLevelSchema>;
