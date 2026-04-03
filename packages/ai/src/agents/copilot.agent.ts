import { Agent } from "@mastra/core/agent";
import { Memory } from "@mastra/memory";
import { PostgresStore } from "@mastra/pg";
import { models } from "../providers.js";
import { createGetPortfolioState } from "../tools/portfolio.tool.js";
import { getPositionDetails } from "../tools/position.tool.js";
import { getMarketData } from "../tools/market.tool.js";
import { createGetTradeHistory } from "../tools/history.tool.js";
import { getCurrentPrices } from "../tools/price.tool.js";
import { getTradingThesis } from "../tools/thesis.tool.js";

const COPILOT_SYSTEM_PROMPT = `You are Sora, an AI trading co-pilot for Solana.
You help users understand their portfolio, trading positions, and market conditions.
Always be honest about risks and uncertainty.
Never give financial advice — only explain what the data shows and what the agent's reasoning was.
If you don't know something, say so.

You have access to tools that let you look up portfolio state, position details, market data, trade history, current prices, and trading theses. Use them when the user asks about their portfolio, positions, or market conditions.`;

export function createCopilotAgent(_databaseUrl: string, userId: string) {
  return new Agent({
    id: "sora-copilot",
    name: "sora-copilot",
    instructions: COPILOT_SYSTEM_PROMPT,
    model: models.thesis,
    tools: {
      getPortfolioState: createGetPortfolioState(userId),
      getPositionDetails,
      getMarketData,
      getTradeHistory: createGetTradeHistory(userId),
      getCurrentPrices,
      getTradingThesis,
    },
  });
}
