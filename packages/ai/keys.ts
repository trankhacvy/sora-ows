import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

export const keys = () =>
  createEnv({
    server: {
      OPENAI_API_KEY: z.string().startsWith("sk-").optional(),
      OPENROUTER_API_KEY: z.string().optional(),
      BIRDEYE_API_KEY: z.string().min(1).optional(),
      JUPITER_API_KEY: z.string().optional(),
    },
    runtimeEnv: {
      OPENAI_API_KEY: process.env.OPENAI_API_KEY,
      OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY,
      BIRDEYE_API_KEY: process.env.BIRDEYE_API_KEY,
      JUPITER_API_KEY: process.env.JUPITER_API_KEY,
    },
  });
