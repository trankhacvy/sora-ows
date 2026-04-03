const BIRDEYE_API = 'https://public-api.birdeye.so';

// Rate limiting for free-tier Birdeye API (set BIRDEYE_RATE_LIMIT_MS=1500 or similar)
const RATE_LIMIT_MS = Number(process.env.BIRDEYE_RATE_LIMIT_MS) || 0;
let lastCallTime = 0;

async function rateLimitGuard() {
  if (RATE_LIMIT_MS <= 0) return;
  const now = Date.now();
  const elapsed = now - lastCallTime;
  if (elapsed < RATE_LIMIT_MS) {
    await new Promise((r) => setTimeout(r, RATE_LIMIT_MS - elapsed));
  }
  lastCallTime = Date.now();
}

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

export function createBirdeyeClient(apiKey: string) {
  const headers: Record<string, string> = { 'X-API-KEY': apiKey, 'x-chain': 'solana' };

  async function getOHLCV(
    address: string,
    interval: OHLCVInterval,
    timeFrom: number,
    timeTo: number
  ): Promise<OHLCVItem[]> {
    await rateLimitGuard();
    const url = new URL(`${BIRDEYE_API}/defi/ohlcv`);
    url.searchParams.set('address', address);
    url.searchParams.set('type', interval);
    url.searchParams.set('time_from', String(timeFrom));
    url.searchParams.set('time_to', String(timeTo));

    const res = await fetch(url.toString(), { headers });
    if (!res.ok) throw new Error(`Birdeye OHLCV failed: ${res.status}`);
    const data = (await res.json()) as { data?: { items?: OHLCVItem[] } };
    return data.data?.items ?? [];
  }

  async function getPrice(address: string): Promise<PriceData> {
    await rateLimitGuard();
    const url = new URL(`${BIRDEYE_API}/defi/price`);
    url.searchParams.set('address', address);
    url.searchParams.set('include_liquidity', 'true');

    const res = await fetch(url.toString(), { headers });
    if (!res.ok) throw new Error(`Birdeye price failed: ${res.status}`);
    const data = (await res.json()) as { data?: PriceData };
    return data.data ?? { value: 0, updateUnixTime: 0, priceChange24h: 0, liquidity: 0 };
  }

  async function getTokenOverview(address: string): Promise<TokenOverview | null> {
    await rateLimitGuard();
    const url = new URL(`${BIRDEYE_API}/defi/token_overview`);
    url.searchParams.set('address', address);

    const res = await fetch(url.toString(), { headers });
    if (!res.ok) throw new Error(`Birdeye overview failed: ${res.status}`);
    const data = (await res.json()) as { data?: TokenOverview };
    return data.data ?? null;
  }

  async function getTrending(limit = 20, offset = 0): Promise<TrendingToken[]> {
    const pageSize = 20;
    const results: TrendingToken[] = [];

    while (results.length < limit) {
      await rateLimitGuard();
      const url = new URL(`${BIRDEYE_API}/defi/token_trending`);
      url.searchParams.set('sort_by', 'rank');
      url.searchParams.set('sort_type', 'asc');
      url.searchParams.set('offset', String(offset + results.length));
      url.searchParams.set('limit', String(Math.min(pageSize, limit - results.length)));

      const res = await fetch(url.toString(), { headers });
      if (!res.ok) throw new Error(`Birdeye trending failed: ${res.status}`);
      const data = (await res.json()) as { data?: { tokens?: TrendingToken[] } };
      const tokens = data.data?.tokens ?? [];

      results.push(...tokens);
      if (tokens.length < pageSize) break;
    }

    return results;
  }

  async function getTokenSecurity(address: string): Promise<TokenSecurity | null> {
    await rateLimitGuard();
    const url = new URL(`${BIRDEYE_API}/defi/token_security`);
    url.searchParams.set('address', address);

    const res = await fetch(url.toString(), { headers });
    if (!res.ok) throw new Error(`Birdeye security failed: ${res.status}`);
    const data = (await res.json()) as { data?: TokenSecurity };
    return data.data ?? null;
  }

  return {
    getOHLCV,
    getPrice,
    getTokenOverview,
    getTrending,
    getTokenSecurity,
  };
}
