import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import type { LanguageModel } from "ai";
import { keys } from "../keys.js";

const openrouter = createOpenRouter({
  apiKey: keys().OPENROUTER_API_KEY ?? "",
});

// E2E_FREE_MODELS=1 overrides all models to a free tier for testing
const FREE_MODEL = "google/gemini-3.1-flash-lite-preview";
const useFree = process.env.E2E_FREE_MODELS === "1";

export const models: Record<string, LanguageModel> = {
  thesis: openrouter(useFree ? FREE_MODEL : "anthropic/claude-sonnet-4"),
  analysis: openrouter(useFree ? FREE_MODEL : "deepseek/deepseek-chat"),
  sentiment: openrouter(useFree ? FREE_MODEL : "anthropic/claude-haiku-4-5"),
  fallback: openrouter(useFree ? FREE_MODEL : "openai/gpt-4o-mini"),
};
