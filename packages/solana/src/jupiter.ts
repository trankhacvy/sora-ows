import { Connection, VersionedTransaction } from '@solana/web3.js';

const JUPITER_API = 'https://api.jup.ag/swap/v2';
const JUPITER_PRICE_API = 'https://api.jup.ag/price/v3';
export const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

// ─── Jupiter Price API v3 ───────────────────────────────────────────

export interface JupiterPriceData {
  value: number;
  updateUnixTime: number;
  priceChange24h: number;
  liquidity: number;
}

interface JupiterPriceV3Entry {
  createdAt: string;
  liquidity: number;
  usdPrice: number;
  blockId: number;
  decimals: number;
  priceChange24h: number;
}

export function createJupiterPriceClient(apiKey: string) {
  const headers: Record<string, string> = { 'x-api-key': apiKey };

  /**
   * Batch-fetch USD prices for up to 50 Solana mints in a single call.
   * Returns a map of mint → JupiterPriceData (Birdeye-compatible shape).
   * Mints not found in the response are omitted from the result.
   */
  async function getPrices(mints: string[]): Promise<Record<string, JupiterPriceData>> {
    if (mints.length === 0) return {};

    const results: Record<string, JupiterPriceData> = {};

    // Jupiter v3 accepts max 50 ids per request
    for (let i = 0; i < mints.length; i += 50) {
      const batch = mints.slice(i, i + 50);
      const url = `${JUPITER_PRICE_API}?ids=${batch.join(',')}`;
      const res = await fetch(url, { headers });

      if (!res.ok) {
        throw new Error(`Jupiter price failed: ${res.status}`);
      }

      const json = (await res.json()) as Record<string, JupiterPriceV3Entry>;

      for (const [mint, entry] of Object.entries(json)) {
        if (entry && typeof entry.usdPrice === 'number') {
          results[mint] = {
            value: entry.usdPrice,
            updateUnixTime: Math.floor(Date.now() / 1000),
            priceChange24h: entry.priceChange24h ?? 0,
            liquidity: entry.liquidity ?? 0,
          };
        }
      }
    }

    return results;
  }

  /**
   * Fetch price for a single mint. Returns the same shape as Birdeye's PriceData
   * so callers can swap with minimal changes.
   */
  async function getPrice(mint: string): Promise<JupiterPriceData> {
    const prices = await getPrices([mint]);
    return prices[mint] ?? { value: 0, updateUnixTime: 0, priceChange24h: 0, liquidity: 0 };
  }

  return { getPrices, getPrice };
}

interface SwapInfo {
  ammKey: string;
  label: string;
  inputMint: string;
  outputMint: string;
  inAmount: string;
  outAmount: string;
}

interface RoutePlanEntry {
  swapInfo: SwapInfo;
  percent: number;
}

interface OrderResponse {
  inputMint: string;
  outputMint: string;
  inAmount: string;
  outAmount: string;
  priceImpact: number;
  slippageBps: number;
  routePlan: RoutePlanEntry[];
  transaction: string | null;
  requestId: string;
  lastValidBlockHeight: string;
}

interface SwapEvent {
  inputMint: string;
  inputAmount: string;
  outputMint: string;
  outputAmount: string;
}

interface ExecuteResponse {
  status: 'Success' | 'Failed';
  signature: string;
  slot: string;
  error?: string;
  code: number;
  totalInputAmount: string;
  totalOutputAmount: string;
  inputAmountResult: string;
  outputAmountResult: string;
  swapEvents: SwapEvent[];
}

export function createJupiterClient(heliusRpcUrl: string, jupiterApiKey?: string) {
  const connection = new Connection(heliusRpcUrl);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (jupiterApiKey) {
    headers['x-api-key'] = jupiterApiKey;
  }

  return {
    async getOrder(params: {
      inputMint: string;
      outputMint: string;
      amount: string;
      taker?: string;
      slippageBps?: number;
    }): Promise<OrderResponse> {
      const url = new URL(`${JUPITER_API}/order`);
      url.searchParams.set('inputMint', params.inputMint);
      url.searchParams.set('outputMint', params.outputMint);
      url.searchParams.set('amount', params.amount);
      if (params.taker) url.searchParams.set('taker', params.taker);
      if (params.slippageBps !== undefined) url.searchParams.set('slippageBps', String(params.slippageBps));

      const res = await fetch(url.toString(), { headers });
      if (!res.ok) throw new Error(`Jupiter order failed: ${res.status}`);
      return res.json() as Promise<OrderResponse>;
    },

    async execute(params: {
      signedTransaction: string;
      requestId: string;
    }): Promise<ExecuteResponse> {
      const res = await fetch(`${JUPITER_API}/execute`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          signedTransaction: params.signedTransaction,
          requestId: params.requestId,
        }),
      });
      if (!res.ok) throw new Error(`Jupiter execute failed: ${res.status}`);
      return res.json() as Promise<ExecuteResponse>;
    },

    deserializeTransaction(base64Tx: string): VersionedTransaction {
      return VersionedTransaction.deserialize(Buffer.from(base64Tx, 'base64'));
    },

    async simulate(tx: VersionedTransaction) {
      const result = await connection.simulateTransaction(tx);
      return {
        err: result.value.err ? JSON.stringify(result.value.err) : null,
        logs: result.value.logs ?? [],
        unitsConsumed: result.value.unitsConsumed ?? 0,
      };
    },
  };
}
