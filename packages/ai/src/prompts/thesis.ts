export const THESIS_SYSTEM_PROMPT = `You are a quantitative trading analyst for Solana tokens.
Generate a structured trade thesis based on the provided market data.
Be specific about entry conditions, take-profit levels, stop-loss, and invalidation criteria.
Express confidence as a decimal between 0 and 1.
Always provide a clear time horizon and risk/reward ratio.
Never recommend a trade you wouldn't take with your own capital.`;

type MarketDataPayload =
  | Record<string, string | number | boolean | null>
  | Array<Record<string, string | number | boolean | null>>;

export function buildThesisPrompt(params: {
  token: string;
  currentPrice: number;
  scores: {
    composite: number;
    technical: number;
    onChain: number;
    sentiment: number;
  };
  volume24h: number;
  holderChange24h: MarketDataPayload;
  whaleActivity: MarketDataPayload;
  riskProfile: string;
}): string {
  return `Analyze ${params.token} for a ${params.riskProfile} risk profile.

Current Price: $${params.currentPrice}
24h Volume: $${params.volume24h.toLocaleString()}

Signal Scores:
- Composite: ${(params.scores.composite * 100).toFixed(1)}%
- Technical: ${(params.scores.technical * 100).toFixed(1)}%
- On-Chain: ${(params.scores.onChain * 100).toFixed(1)}%
- Sentiment: ${(params.scores.sentiment * 100).toFixed(1)}%

Holder Change (24h): ${JSON.stringify(params.holderChange24h)}
Whale Activity (48h): ${JSON.stringify(params.whaleActivity)}

Generate a trade thesis with specific price levels based on this data.`;
}
