const HELIUS_RPC_BASE = 'https://mainnet.helius-rpc.com';
const HELIUS_API_BASE = 'https://api.helius.xyz';

export type HeliusClient = ReturnType<typeof createHeliusClient>;

interface DasAssetTokenInfo {
  mint_authority?: string | null;
  freeze_authority?: string | null;
  supply?: number;
  decimals?: number;
  price_info?: {
    price_per_token?: number;
  };
}

interface DasAssetContent {
  metadata?: {
    name?: string;
    symbol?: string;
  };
}

interface DasAssetMintExtensions {
  permanent_delegate?: Record<string, unknown>;
  transfer_hook?: Record<string, unknown>;
  mint_close_authority?: Record<string, unknown>;
  transfer_fee_config?: Record<string, unknown>;
}

interface DasAsset {
  id: string;
  mutable: boolean;
  token_info?: DasAssetTokenInfo;
  content?: DasAssetContent;
  mint_extensions?: DasAssetMintExtensions;
}

interface TokenAccountsResponse {
  total: number;
  limit: number;
  page: number;
  token_accounts: Array<{
    address: string;
    mint: string;
    owner: string;
    amount: number;
    delegated_amount: number;
    frozen: boolean;
  }>;
}

interface EnhancedTransaction {
  signature: string;
  type: string;
  source: string;
  timestamp: number;
  tokenTransfers: Array<{
    fromUserAccount: string;
    toUserAccount: string;
    tokenAmount: number;
    mint: string;
  }>;
}

interface TokenSafety {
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
}

export function createHeliusClient(apiKey: string) {
  const rpcUrl = `${HELIUS_RPC_BASE}/?api-key=${apiKey}`;

  async function dasRpc<T>(method: string, params: Record<string, unknown>): Promise<T> {
    const res = await fetch(rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    });
    const data = (await res.json()) as { result: T };
    return data.result;
  }

  async function getAsset(mint: string): Promise<DasAsset> {
    return dasRpc<DasAsset>('getAsset', { id: mint });
  }

  return {
    rpcUrl,

    async checkFreezeAuthority(mint: string): Promise<{ renounced: boolean }> {
      const asset = await getAsset(mint);
      return { renounced: asset.token_info?.freeze_authority == null };
    },

    async checkMintAuthority(mint: string): Promise<{ renounced: boolean }> {
      const asset = await getAsset(mint);
      return { renounced: asset.token_info?.mint_authority == null };
    },

    async getTokenSafety(mint: string): Promise<TokenSafety> {
      const asset = await getAsset(mint);
      return {
        mintAuthorityRenounced: asset.token_info?.mint_authority == null,
        freezeAuthorityRenounced: asset.token_info?.freeze_authority == null,
        metadataImmutable: !asset.mutable,
        hasPermanentDelegate: !!asset.mint_extensions?.permanent_delegate,
        hasTransferHook: !!asset.mint_extensions?.transfer_hook,
        hasMintCloseAuthority: !!asset.mint_extensions?.mint_close_authority,
        hasTransferFee: !!asset.mint_extensions?.transfer_fee_config,
        supply: asset.token_info?.supply,
        decimals: asset.token_info?.decimals,
        priceUsd: asset.token_info?.price_info?.price_per_token,
        name: asset.content?.metadata?.name,
        symbol: asset.content?.metadata?.symbol,
      };
    },

    async getTokenAccounts(mint: string, page = 1, limit = 1000): Promise<TokenAccountsResponse> {
      return dasRpc<TokenAccountsResponse>('getTokenAccounts', { mint, page, limit });
    },

    async getTransactionHistory(address: string, limit = 50): Promise<EnhancedTransaction[]> {
      const res = await fetch(
        `${HELIUS_API_BASE}/v0/addresses/${address}/transactions?api-key=${apiKey}&limit=${limit}`
      );
      return res.json() as Promise<EnhancedTransaction[]>;
    },

    async getWhaleActivity(mint: string, _period: string): Promise<EnhancedTransaction[]> {
      const res = await fetch(
        `${HELIUS_API_BASE}/v0/addresses/${mint}/transactions?api-key=${apiKey}&type=TRANSFER&limit=50`
      );
      return res.json() as Promise<EnhancedTransaction[]>;
    },

    async getHolderChange(mint: string, _period: string): Promise<TokenAccountsResponse> {
      return dasRpc<TokenAccountsResponse>('getTokenAccounts', { mint, page: 1, limit: 100 });
    },
  };
}
