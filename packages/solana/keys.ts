import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

export const keys = () =>
  createEnv({
    server: {
      HELIUS_API_KEY: z.string().optional(),
      HELIUS_RPC_URL: z.string().optional(),
      BIRDEYE_API_KEY: z.string().optional(),
      SIGNAL_LOGGER_KEYPAIR: z.string().optional(),
      OWS_VAULT_PASSPHRASE: z.string().optional(),
      OWS_RISK_POLICY_PATH: z.string().optional(),
      OWS_MEMO_POLICY_PATH: z.string().optional(),
      INTERNAL_API_KEY: z.string().optional(),
      JUPITER_API_KEY: z.string().optional(),
    },
    runtimeEnv: {
      HELIUS_API_KEY: process.env.HELIUS_API_KEY,
      HELIUS_RPC_URL: process.env.HELIUS_RPC_URL,
      BIRDEYE_API_KEY: process.env.BIRDEYE_API_KEY,
      SIGNAL_LOGGER_KEYPAIR: process.env.SIGNAL_LOGGER_KEYPAIR,
      OWS_VAULT_PASSPHRASE: process.env.OWS_VAULT_PASSPHRASE,
      OWS_RISK_POLICY_PATH: process.env.OWS_RISK_POLICY_PATH,
      OWS_MEMO_POLICY_PATH: process.env.OWS_MEMO_POLICY_PATH,
      INTERNAL_API_KEY: process.env.INTERNAL_API_KEY,
      JUPITER_API_KEY: process.env.JUPITER_API_KEY,
    },
  });
