import {
  createWallet as owsCreateWallet,
  signTransaction as owsSignTransaction,
  signAndSend as owsSignAndSend,
  createPolicy as owsCreatePolicy,
  createApiKey as owsCreateApiKey,
  revokeApiKey as owsRevokeApiKey,
  getWallet as owsGetWallet,
  type WalletInfo,
  type SignResult,
  type SendResult,
  type ApiKeyResult,
} from '@open-wallet-standard/core';

const SOLANA_CHAIN_ID = 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp';

export function createUserWallet(username: string): {
  walletId: string;
  walletName: string;
  solanaAddress: string;
} {
  const walletName = `sora-${username}`;
  const wallet = owsCreateWallet(walletName);
  const solanaAccount = wallet.accounts.find((a) => a.chainId === SOLANA_CHAIN_ID);
  if (!solanaAccount) throw new Error('OWS wallet did not derive a Solana account');
  return { walletId: wallet.id, walletName, solanaAddress: solanaAccount.address };
}

export function createRiskPolicy(
  riskProfile: 'conservative' | 'balanced' | 'degen',
  policyExecutablePath: string,
  apiUrl: string
): string {
  const policyId = `sora-risk-${riskProfile}-${Date.now()}`;
  owsCreatePolicy(JSON.stringify({
    id: policyId,
    name: `Sora ${riskProfile} trading policy`,
    version: 1,
    created_at: new Date().toISOString(),
    rules: [{ type: 'allowed_chains', chain_ids: [SOLANA_CHAIN_ID] }],
    executable: policyExecutablePath,
    config: { riskProfile, apiUrl },
    action: 'deny',
  }));
  return policyId;
}

export function createMemoOnlyPolicy(policyExecutablePath: string): string {
  const policyId = `sora-memo-only-${Date.now()}`;
  owsCreatePolicy(JSON.stringify({
    id: policyId,
    name: 'Signal logger — memo program only',
    version: 1,
    created_at: new Date().toISOString(),
    rules: [{ type: 'allowed_chains', chain_ids: [SOLANA_CHAIN_ID] }],
    executable: policyExecutablePath,
    config: { allowedProgram: 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr' },
    action: 'deny',
  }));
  return policyId;
}

export function createAgentApiKey(
  walletName: string,
  policyId: string,
  vaultPassphrase: string
): { apiToken: string; keyId: string } {
  const key = owsCreateApiKey(
    `sora-agent-${walletName}-${Date.now()}`,
    [walletName],
    [policyId],
    vaultPassphrase
  );
  return { apiToken: key.token, keyId: key.id };
}

export function revokeAgentApiKey(keyId: string): void {
  owsRevokeApiKey(keyId);
}

export function signTradeTransaction(
  walletName: string,
  txHex: string,
  apiToken: string,
  rpcUrl?: string
): SendResult {
  return owsSignAndSend(walletName, 'solana', txHex, apiToken, undefined, rpcUrl);
}

export function signSolanaTransaction(
  walletName: string,
  txHex: string,
  apiToken: string
): SignResult {
  return owsSignTransaction(walletName, 'solana', txHex, apiToken);
}

export function getWalletAddress(walletName: string): string | null {
  try {
    const wallet = owsGetWallet(walletName);
    const solanaAccount = wallet.accounts.find((a) => a.chainId === SOLANA_CHAIN_ID);
    return solanaAccount?.address ?? null;
  } catch {
    return null;
  }
}

export { SOLANA_CHAIN_ID };
export type { WalletInfo, SignResult, SendResult, ApiKeyResult };
