const BIRDEYE_API = 'https://public-api.birdeye.so';

// Configurable delay between serial calls (default 1.5s for free tier)
const RATE_LIMIT_MS = Number(process.env.BIRDEYE_RATE_LIMIT_MS) || 1500;

// Max retries on 429 before giving up
const MAX_RETRIES = 3;

// ─── Serial Queue ────────────────────────────────────────────────────
// All Birdeye calls go through a single FIFO queue so we never have
// concurrent requests hitting the free-tier rate limit.

let queueTail: Promise<void> = Promise.resolve();

function enqueue<T>(fn: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    queueTail = queueTail
      .then(() => delay(RATE_LIMIT_MS))
      .then(() => fn())
      .then(resolve, reject);
  });
}

function delay(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

// ─── TTL Cache ───────────────────────────────────────────────────────

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry<unknown>>();

function getCached<T>(key: string): T | undefined {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return undefined;
  }
  return entry.data as T;
}

function setCache<T>(key: string, data: T, ttlMs: number): void {
  cache.set(key, { data, expiresAt: Date.now() + ttlMs });
}

// Cache TTLs (milliseconds)
const TTL = {
  ohlcv: 30 * 60_000,      // 30 min — candles don't change
  price: 15_000,            // 15s — only used as fallback (Jupiter is primary)
  overview: 5 * 60_000,     // 5 min
  trending: 5 * 60_000,     // 5 min
  security: 60 * 60_000,    // 1 hour — authorities rarely change
};

// ─── Fetch with Retry ────────────────────────────────────────────────

async function fetchWithRetry(url: string, headers: Record<string, string>): Promise<Response> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    const res = await fetch(url, { headers });

    if (res.ok) return res;

    if (res.status === 429) {
      lastError = new Error(`Birdeye 429 rate limited (attempt ${attempt + 1}/${MAX_RETRIES})`);
      // Exponential backoff: 2s, 4s, 8s
      const backoff = 2000 * 2 ** attempt;
      console.warn(`[birdeye] 429 hit, backing off ${backoff}ms...`);
      await delay(backoff);
      continue;
    }

    throw new Error(`Birdeye request failed: ${res.status}`);
  }

  throw lastError ?? new Error('Birdeye request failed after retries');
}

// ─── Types ───────────────────────────────────────────────────────────

type OHLCVInterval = '1m' | '3m' | '5m' | '15m' | '30m' | '1H' | '2H' | '4H' | '6H' | '8H' | '12H' | '1D' | '3D' | '1W' | '1M';

interface OHLCVItem {
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
  unixTime: number;
  address: string;
  type: string;
}

interface PriceData {
  value: number;
  updateUnixTime: number;
  priceChange24h: number;
  liquidity: number;
}

interface TokenOverview {
  address: string;
  symbol: string;
  name: string;
  decimals: number;
  price: number;
  mc: number;
  supply: number;
  liquidity: number;
  v24hUSD: number;
  vBuy24hUSD: number;
  vSell24hUSD: number;
  trade24h: number;
  buy24h: number;
  sell24h: number;
  uniqueWallet24h: number;
  priceChange24hPercent: number;
  logoURI: string;
}

interface TrendingToken {
  address: string;
  symbol: string;
  name: string;
  decimals: number;
  volume24hUSD: number;
  liquidity: number;
  logoURI: string;
  rank: number;
}

interface TokenSecurity {
  creatorAddress: string;
  ownerAddress: string;
  top10HolderPercent: number;
  mutableMetadata: boolean;
  freezeable: boolean;
  freezeAuthority: string | null;
  totalSupply: number;
  isToken2022: boolean;
}

// ─── Client ──────────────────────────────────────────────────────────

export function createBirdeyeClient(apiKey: string) {
  const headers: Record<string, string> = { 'X-API-KEY': apiKey, 'x-chain': 'solana' };

  async function getOHLCV(
    address: string,
    interval: OHLCVInterval,
    timeFrom: number,
    timeTo: number
  ): Promise<OHLCVItem[]> {
    const cacheKey = `ohlcv:${address}:${interval}:${timeFrom}:${timeTo}`;
    const cached = getCached<OHLCVItem[]>(cacheKey);
    if (cached) return cached;

    return enqueue(async () => {
      // Double-check cache inside the queue (another queued call may have populated it)
      const cached2 = getCached<OHLCVItem[]>(cacheKey);
      if (cached2) return cached2;

      const url = new URL(`${BIRDEYE_API}/defi/ohlcv`);
      url.searchParams.set('address', address);
      url.searchParams.set('type', interval);
      url.searchParams.set('time_from', String(timeFrom));
      url.searchParams.set('time_to', String(timeTo));

      const res = await fetchWithRetry(url.toString(), headers);
      const data = (await res.json()) as { data?: { items?: OHLCVItem[] } };
      const items = data.data?.items ?? [];
      setCache(cacheKey, items, TTL.ohlcv);
      return items;
    });
  }

  async function getPrice(address: string): Promise<PriceData> {
    const cacheKey = `price:${address}`;
    const cached = getCached<PriceData>(cacheKey);
    if (cached) return cached;

    return enqueue(async () => {
      const cached2 = getCached<PriceData>(cacheKey);
      if (cached2) return cached2;

      const url = new URL(`${BIRDEYE_API}/defi/price`);
      url.searchParams.set('address', address);
      url.searchParams.set('include_liquidity', 'true');

      const res = await fetchWithRetry(url.toString(), headers);
      const data = (await res.json()) as { data?: PriceData };
      const result = data.data ?? { value: 0, updateUnixTime: 0, priceChange24h: 0, liquidity: 0 };
      setCache(cacheKey, result, TTL.price);
      return result;
    });
  }

  async function getTokenOverview(address: string): Promise<TokenOverview | null> {
    const cacheKey = `overview:${address}`;
    const cached = getCached<TokenOverview | null>(cacheKey);
    if (cached !== undefined) return cached;

    return enqueue(async () => {
      const cached2 = getCached<TokenOverview | null>(cacheKey);
      if (cached2 !== undefined) return cached2;

      const url = new URL(`${BIRDEYE_API}/defi/token_overview`);
      url.searchParams.set('address', address);

      const res = await fetchWithRetry(url.toString(), headers);
      const data = (await res.json()) as { data?: TokenOverview };
      const result = data.data ?? null;
      setCache(cacheKey, result, TTL.overview);
      return result;
    });
  }

  async function getTrending(limit = 20, offset = 0): Promise<TrendingToken[]> {
    const cacheKey = `trending:${limit}:${offset}`;
    const cached = getCached<TrendingToken[]>(cacheKey);
    if (cached) return cached;

    // Trending pagination is inherently serial (each page depends on count),
    // so we enqueue one page at a time.
    const pageSize = 20;
    const results: TrendingToken[] = [];

    while (results.length < limit) {
      const pageResults = await enqueue(async () => {
        const url = new URL(`${BIRDEYE_API}/defi/token_trending`);
        url.searchParams.set('sort_by', 'rank');
        url.searchParams.set('sort_type', 'asc');
        url.searchParams.set('offset', String(offset + results.length));
        url.searchParams.set('limit', String(Math.min(pageSize, limit - results.length)));

        const res = await fetchWithRetry(url.toString(), headers);
        const data = (await res.json()) as { data?: { tokens?: TrendingToken[] } };
        return data.data?.tokens ?? [];
      });

      results.push(...pageResults);
      if (pageResults.length < pageSize) break;
    }

    setCache(cacheKey, results, TTL.trending);
    return results;
  }

  async function getTokenSecurity(address: string): Promise<TokenSecurity | null> {
    const cacheKey = `security:${address}`;
    const cached = getCached<TokenSecurity | null>(cacheKey);
    if (cached !== undefined) return cached;

    return enqueue(async () => {
      const cached2 = getCached<TokenSecurity | null>(cacheKey);
      if (cached2 !== undefined) return cached2;

      const url = new URL(`${BIRDEYE_API}/defi/token_security`);
      url.searchParams.set('address', address);

      const res = await fetchWithRetry(url.toString(), headers);
      const data = (await res.json()) as { data?: TokenSecurity };
      const result = data.data ?? null;
      setCache(cacheKey, result, TTL.security);
      return result;
    });
  }

  return {
    getOHLCV,
    getPrice,
    getTokenOverview,
    getTrending,
    getTokenSecurity,
  };
}
