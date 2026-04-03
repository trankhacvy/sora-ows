interface HeliusClient {
  checkFreezeAuthority(mint: string): Promise<{ renounced: boolean }>;
  checkMintAuthority(mint: string): Promise<{ renounced: boolean }>;
  getTokenSafety(mint: string): Promise<{
    mintAuthorityRenounced: boolean;
    freezeAuthorityRenounced: boolean;
    metadataImmutable: boolean;
    hasPermanentDelegate: boolean;
    hasTransferHook: boolean;
    hasMintCloseAuthority: boolean;
    hasTransferFee: boolean;
    supply: number | undefined;
    decimals: number | undefined;
    priceUsd: number | undefined;
    name: string | undefined;
    symbol: string | undefined;
  }>;
}

interface BirdeyeTokenOverview {
  v24hUSD: number;
  uniqueWallet24h: number;
  liquidity: number;
}

interface BirdeyeClient {
  getTokenOverview(address: string): Promise<BirdeyeTokenOverview | null>;
}

interface TokenAccountsResponse {
  total: number;
}

export async function checkFreezeAuthority(
  helius: HeliusClient,
  mint: string,
) {
  return helius.checkFreezeAuthority(mint);
}

export async function checkMintAuthority(helius: HeliusClient, mint: string) {
  return helius.checkMintAuthority(mint);
}

export async function checkLPStatus(
  helius: HeliusClient,
  mint: string,
): Promise<{ burned: boolean }> {
  const safety = await helius.getTokenSafety(mint);
  const _immutable = safety.metadataImmutable;
  return { burned: false };
}

export async function getJupiterOrganicScore(
  birdeye: BirdeyeClient,
  address: string,
): Promise<number> {
  const overview = await birdeye.getTokenOverview(address);
  const volume = overview?.v24hUSD ?? 0;
  if (volume > 500_000) return 90;
  if (volume > 100_000) return 75;
  if (volume > 50_000) return 60;
  return 30;
}

export async function getHolderCount(
  helius: HeliusClient & { getTokenAccounts(mint: string, page?: number, limit?: number): Promise<TokenAccountsResponse> },
  mint: string,
): Promise<number> {
  // Use limit=1000 because the DAS API caps `total` to the limit param
  const result = await helius.getTokenAccounts(mint, 1, 1000);
  return Math.max(result.total, (result as { token_accounts?: unknown[] }).token_accounts?.length ?? 0);
}

export async function getActivityRate(
  birdeye: BirdeyeClient,
  address: string,
): Promise<number> {
  const overview = await birdeye.getTokenOverview(address);
  const volume = overview?.v24hUSD ?? 0;
  if (volume > 100_000) return 10;
  if (volume > 10_000) return 5;
  return 1;
}

export async function getDayOneDeFiRatio(
  _helius: HeliusClient,
  _mint: string,
): Promise<number> {
  return 0.3;
}
