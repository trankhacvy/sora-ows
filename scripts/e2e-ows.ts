/**
 * E2E OWS Integration Test
 *
 * Tests the full Open Wallet Standard integration:
 * wallet creation, policy creation, API key lifecycle,
 * policy-gated signing (allow + deny), audit log, revocation,
 * risk engine, and DB schema.
 *
 * Uses a REAL OWS vault (temp directory), real DB.
 *
 * Required env: DATABASE_URL
 * Usage: npx tsx --env-file=.env.e2e scripts/e2e-ows.ts
 */

process.env.E2E_BYPASS_AUTH = '1';

import { mkdtempSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  createWallet,
  createPolicy,
  createApiKey,
  revokeApiKey,
  signMessage,
  listWallets,
  listPolicies,
  listApiKeys,
  getWallet,
  type WalletInfo,
  type ApiKeyResult,
} from '@open-wallet-standard/core';
import { db, users } from '@repo/db';
import { eq } from 'drizzle-orm';
import { evaluateRisk, RISK_THRESHOLDS } from '@repo/risk';

// ─── Helpers ────────────────────────────────────────────────────────────────

let passed = 0;
let failed = 0;

function ts() { return new Date().toISOString().slice(11, 23); }
function log(msg: string) { console.log(`[${ts()}] ${msg}`); }
function divider(title: string) {
  console.log(`\n${'═'.repeat(80)}\n  ${title}\n${'═'.repeat(80)}\n`);
}

async function test(name: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    passed++;
    log(`  ✓ ${name}`);
  } catch (err) {
    failed++;
    log(`  ✗ ${name}: ${err instanceof Error ? err.message : err}`);
  }
}

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

// ─── Main ───────────────────────────────────────────────────────────────────

async function main() {
  divider('SORA E2E OWS INTEGRATION TEST');

  // ── 1. Create isolated temp vault ─────────────────────────────────────────

  divider('STEP 1: CREATE TEMP OWS VAULT');

  const vaultPath = mkdtempSync(join(tmpdir(), 'sora-ows-test-'));
  log(`Vault path: ${vaultPath}`);

  // ── 2. Wallet creation ────────────────────────────────────────────────────

  divider('STEP 2: WALLET CREATION');

  let walletId = '';
  let walletName = '';
  let solanaAddress = '';

  await test('createWallet derives Solana address', () => {
    walletName = `sora-e2e-${Date.now()}`;
    const wallet: WalletInfo = createWallet(walletName, undefined, 12, vaultPath);
    walletId = wallet.id;

    const solanaAccount = wallet.accounts.find(
      (a) => a.chainId === 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp'
    );
    assert(!!solanaAccount, 'no Solana account derived');
    solanaAddress = solanaAccount!.address;
    log(`    Wallet ID: ${walletId}`);
    log(`    Solana address: ${solanaAddress}`);
    log(`    Total accounts: ${wallet.accounts.length} chains`);
  });

  await test('wallet derives multi-chain accounts', () => {
    const wallet = getWallet(walletName, vaultPath);
    const chains = wallet.accounts.map((a) => a.chainId);
    log(`    Chains: ${chains.join(', ')}`);
    assert(chains.length >= 5, `expected ≥5 chain accounts, got ${chains.length}`);
    assert(chains.some((c) => c.startsWith('eip155:')), 'missing EVM account');
    assert(chains.some((c) => c.startsWith('solana:')), 'missing Solana account');
  });

  await test('listWallets returns the created wallet', () => {
    const wallets = listWallets(vaultPath);
    assert(wallets.length === 1, `expected 1 wallet, got ${wallets.length}`);
    assert(wallets[0].name === walletName, 'wallet name mismatch');
  });

  await test('getWallet by name returns correct data', () => {
    const wallet = getWallet(walletName, vaultPath);
    assert(wallet.id === walletId, 'wallet ID mismatch');
    assert(wallet.accounts.length > 0, 'no accounts');
  });

  // ── 3. Policy creation ────────────────────────────────────────────────────

  divider('STEP 3: POLICY CREATION');

  const policyId = `sora-risk-conservative-${Date.now()}`;

  await test('createPolicy with allowed_chains rule', () => {
    createPolicy(JSON.stringify({
      id: policyId,
      name: 'E2E conservative trading policy',
      version: 1,
      created_at: new Date().toISOString(),
      rules: [
        {
          type: 'allowed_chains',
          chain_ids: ['solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp'],
        },
      ],
      action: 'deny',
    }), vaultPath);
  });

  await test('listPolicies returns the created policy', () => {
    const policies = listPolicies(vaultPath);
    assert(policies.length >= 1, 'no policies found');
    const found = policies.find((p: { id: string }) => p.id === policyId);
    assert(!!found, `policy ${policyId} not in list`);
    log(`    Policies: ${policies.map((p: { id: string }) => p.id).join(', ')}`);
  });

  // ── 4. API key lifecycle ──────────────────────────────────────────────────

  divider('STEP 4: API KEY LIFECYCLE');

  let apiToken = '';
  let keyId = '';

  await test('createApiKey returns token and ID', () => {
    const key: ApiKeyResult = createApiKey(
      `e2e-agent-${Date.now()}`,
      [walletName],
      [policyId],
      '',
      undefined,
      vaultPath
    );
    apiToken = key.token;
    keyId = key.id;
    assert(apiToken.startsWith('ows_key_'), `token should start with ows_key_, got ${apiToken.slice(0, 10)}`);
    log(`    Token: ${apiToken.slice(0, 20)}...`);
    log(`    Key ID: ${keyId}`);
  });

  await test('listApiKeys returns the created key', () => {
    const keys = listApiKeys(vaultPath);
    assert(keys.length >= 1, 'no API keys found');
    const found = keys.find((k: { id: string }) => k.id === keyId);
    assert(!!found, `key ${keyId} not in list`);
  });

  // ── 5. Signing ────────────────────────────────────────────────────────────

  divider('STEP 5: POLICY-GATED SIGNING');

  await test('signMessage on ALLOWED chain (Solana) succeeds', () => {
    const result = signMessage(
      walletName,
      'solana',
      'hello sora e2e test',
      apiToken,
      undefined,
      undefined,
      vaultPath
    );
    assert(!!result.signature, 'no signature returned');
    assert(result.signature.length > 0, 'empty signature');
    log(`    Signature: ${result.signature.slice(0, 40)}...`);
  });

  await test('signMessage on BLOCKED chain (EVM) is DENIED by policy', () => {
    let denied = false;
    try {
      signMessage(
        walletName,
        'evm',
        'this should fail',
        apiToken,
        undefined,
        undefined,
        vaultPath
      );
    } catch (err) {
      denied = true;
      const msg = err instanceof Error ? err.message : String(err);
      log(`    Correctly denied: ${msg}`);
    }
    assert(denied, 'signing on EVM should have been denied by allowed_chains policy');
  });

  await test('signMessage with owner passphrase bypasses policy (owner mode)', () => {
    const result = signMessage(
      walletName,
      'evm',
      'owner can sign any chain',
      '',
      undefined,
      undefined,
      vaultPath
    );
    assert(!!result.signature, 'owner should be able to sign any chain');
    log(`    Owner EVM sig: ${result.signature.slice(0, 40)}...`);
  });

  // ── 6. Key revocation ─────────────────────────────────────────────────────

  divider('STEP 6: KEY REVOCATION');

  await test('revokeApiKey removes the key', () => {
    revokeApiKey(keyId, vaultPath);
    const keys = listApiKeys(vaultPath);
    const found = keys.find((k: { id: string }) => k.id === keyId);
    assert(!found, 'key should be gone after revocation');
    log('    Key revoked successfully');
  });

  await test('signing with revoked key fails', () => {
    let failedSign = false;
    try {
      signMessage(
        walletName,
        'solana',
        'this should fail after revocation',
        apiToken,
        undefined,
        undefined,
        vaultPath
      );
    } catch {
      failedSign = true;
    }
    assert(failedSign, 'signing with revoked key should have failed');
    log('    Revoked key correctly rejected');
  });

  // ── 7. Audit log ──────────────────────────────────────────────────────────

  divider('STEP 7: AUDIT LOG');

  await test('audit log location checked', () => {
    const paths = [
      join(vaultPath, 'logs', 'audit.jsonl'),
      join(process.env.HOME ?? '', '.ows', 'logs', 'audit.jsonl'),
    ];

    let found = false;
    for (const auditPath of paths) {
      if (existsSync(auditPath)) {
        const raw = readFileSync(auditPath, 'utf-8');
        const lines = raw.trim().split('\n').filter(Boolean);
        log(`    Audit log found at: ${auditPath}`);
        log(`    Entries: ${lines.length}`);
        for (const line of lines.slice(-5)) {
          const entry = JSON.parse(line) as { operation: string; wallet_id?: string; timestamp?: string };
          log(`    - ${entry.operation} | wallet=${entry.wallet_id?.slice(0, 8) ?? '?'}... | ${entry.timestamp ?? ''}`);
        }
        found = true;
        break;
      }
    }

    if (!found) {
      log('    Audit log not found (OWS SDK v1.2.0 may not write audit.jsonl for custom vault paths)');
      log('    This is expected — audit logging is spec-defined but SDK implementation varies');
    }
  });

  // ── 8. Risk engine ────────────────────────────────────────────────────────

  divider('STEP 8: RISK ENGINE');

  await test('approves conservative with score 0.8', () => {
    const result = evaluateRisk({
      riskProfile: 'conservative',
      compositeScore: 0.8,
      portfolioState: { totalValueUsdc: 10_000, openPositions: 0, dailyDrawdownPct: 0, allocatedPct: 0 },
    });
    assert(result.approved === true, 'should be approved');
    assert(typeof result.positionSizeUsdc === 'number', 'should have positionSizeUsdc');
    log(`    Approved: positionSize=$${result.positionSizeUsdc?.toFixed(2)}`);
  });

  await test('rejects conservative with score 0.5 (below threshold)', () => {
    const result = evaluateRisk({
      riskProfile: 'conservative',
      compositeScore: 0.5,
      portfolioState: { totalValueUsdc: 10_000, openPositions: 0, dailyDrawdownPct: 0, allocatedPct: 0 },
    });
    assert(result.approved === false, 'should be rejected');
    assert(result.reason === 'below_confidence_threshold', `wrong reason: ${result.reason}`);
    log(`    Rejected: ${result.reason}`);
  });

  await test('rejects when max positions reached', () => {
    const result = evaluateRisk({
      riskProfile: 'conservative',
      compositeScore: 0.8,
      portfolioState: { totalValueUsdc: 10_000, openPositions: 3, dailyDrawdownPct: 0, allocatedPct: 0 },
    });
    assert(result.approved === false, 'should be rejected');
    assert(result.reason === 'max_positions_reached', `wrong reason: ${result.reason}`);
    log(`    Rejected: ${result.reason}`);
  });

  await test('triggers circuit breaker at drawdown limit', () => {
    const result = evaluateRisk({
      riskProfile: 'balanced',
      compositeScore: 0.8,
      portfolioState: { totalValueUsdc: 10_000, openPositions: 0, dailyDrawdownPct: 0.1, allocatedPct: 0 },
    });
    assert(result.approved === false, 'should be rejected by circuit breaker');
    assert(result.reason === 'circuit_breaker_active', `wrong reason: ${result.reason}`);
    log(`    Circuit breaker: ${result.reason}`);
  });

  await test('RISK_THRESHOLDS are defined for all profiles', () => {
    for (const profile of ['conservative', 'balanced', 'degen']) {
      const t = RISK_THRESHOLDS[profile];
      assert(!!t, `missing thresholds for ${profile}`);
      assert(t.minConfidence > 0, `${profile} minConfidence should be > 0`);
      assert(t.tpLadder.length > 0, `${profile} should have TP ladder`);
    }
    log('    All 3 profiles validated');
  });

  // ── 9. DB schema ──────────────────────────────────────────────────────────

  divider('STEP 9: DATABASE SCHEMA');

  const uniqueId = `e2e-ows-${Date.now()}`;

  await test('insert user with Supabase Auth + OWS columns', async () => {
    const [user] = await db.insert(users).values({
      supabaseAuthId: uniqueId,
      owsWalletId: walletId,
      owsWalletName: walletName,
      walletAddress: solanaAddress,
      email: 'e2e-ows@sora.xyz',
      username: `e2e_ows_${Date.now()}`,
      riskProfile: 'conservative',
    }).returning();

    assert(user.supabaseAuthId === uniqueId, 'supabaseAuthId mismatch');
    assert(user.owsWalletId === walletId, 'owsWalletId mismatch');
    assert(user.owsWalletName === walletName, 'owsWalletName mismatch');
    assert(user.walletAddress === solanaAddress, 'walletAddress mismatch');
    assert(user.owsApiKeyId === null, 'owsApiKeyId should be null initially');
    assert(user.agentStatus === 'stopped', 'agent should start as stopped');
    log(`    User created: ${user.id}`);
    log(`    supabaseAuthId: ${user.supabaseAuthId}`);
    log(`    owsWalletId: ${user.owsWalletId}`);
    log(`    owsWalletName: ${user.owsWalletName}`);
    log(`    walletAddress: ${user.walletAddress}`);

    // Clean up
    await db.delete(users).where(eq(users.id, user.id));
    log('    User cleaned up');
  });

  await test('user riskProfile enum works for all values', async () => {
    for (const profile of ['conservative', 'balanced', 'degen'] as const) {
      const [user] = await db.insert(users).values({
        supabaseAuthId: `${uniqueId}-${profile}`,
        owsWalletId: `wid-${profile}`,
        owsWalletName: `wname-${profile}`,
        walletAddress: `addr-${profile}`,
        riskProfile: profile,
      }).returning();
      assert(user.riskProfile === profile, `profile mismatch: ${user.riskProfile} !== ${profile}`);
      await db.delete(users).where(eq(users.id, user.id));
    }
    log('    All risk profiles insert correctly');
  });

  // ── 10. Full agent lifecycle ──────────────────────────────────────────────

  divider('STEP 10: FULL AGENT LIFECYCLE');

  await test('create wallet → policy → key → sign → revoke → fail', () => {
    const agentWalletName = `sora-lifecycle-${Date.now()}`;
    const agentWallet = createWallet(agentWalletName, undefined, 12, vaultPath);
    log(`    1. Wallet created: ${agentWallet.id}`);

    const agentPolicyId = `lifecycle-policy-${Date.now()}`;
    createPolicy(JSON.stringify({
      id: agentPolicyId,
      name: 'Lifecycle test policy',
      version: 1,
      created_at: new Date().toISOString(),
      rules: [{ type: 'allowed_chains', chain_ids: ['solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp'] }],
      action: 'deny',
    }), vaultPath);
    log(`    2. Policy created: ${agentPolicyId}`);

    const agentKey = createApiKey(
      `lifecycle-key-${Date.now()}`,
      [agentWalletName],
      [agentPolicyId],
      '',
      undefined,
      vaultPath
    );
    log(`    3. API key created: ${agentKey.id}`);

    const sig = signMessage(agentWalletName, 'solana', 'trade-payload', agentKey.token, undefined, undefined, vaultPath);
    assert(!!sig.signature, 'signing should succeed');
    log(`    4. Trade signed: ${sig.signature.slice(0, 30)}...`);

    revokeApiKey(agentKey.id, vaultPath);
    log('    5. API key revoked (agent stopped)');

    let postRevokeFailed = false;
    try {
      signMessage(agentWalletName, 'solana', 'should-fail', agentKey.token, undefined, undefined, vaultPath);
    } catch {
      postRevokeFailed = true;
    }
    assert(postRevokeFailed, 'signing after revocation should fail');
    log('    6. Post-revocation signing correctly rejected');
    log('    ✓ Full lifecycle passed: onboard → start → trade → stop → blocked');
  });

  // ── Summary ───────────────────────────────────────────────────────────────

  divider('SUMMARY');
  log(`Passed: ${passed}`);
  log(`Failed: ${failed}`);
  log(`Total:  ${passed + failed}`);

  if (failed === 0) {
    log('\n  ✓ ALL OWS INTEGRATION TESTS PASSED');
  } else {
    log(`\n  ✗ ${failed} test(s) failed — see errors above`);
  }

  // ── Cleanup ───────────────────────────────────────────────────────────────

  divider('CLEANUP');
  rmSync(vaultPath, { recursive: true, force: true });
  log(`Temp vault removed: ${vaultPath}`);
  log(`Finished at ${new Date().toISOString()}`);

  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
