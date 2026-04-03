import { evaluateRisk } from './engine.js';

interface PolicyContext {
  chain_id: string;
  wallet_id: string;
  api_key_id: string;
  transaction: { raw_hex: string; to?: string; value?: string; data?: string };
  spending: { daily_total: string; date: string };
  timestamp: string;
  policy_config?: {
    riskProfile: 'conservative' | 'balanced' | 'degen';
    apiUrl: string;
  };
}

interface PolicyResult {
  allow: boolean;
  reason?: string;
}

interface PortfolioStateResponse {
  openPositionCount: number;
  dailyDrawdownPct: number;
  portfolioValueUsdc: number;
  allocatedPct: number;
  lastSignalConfidence: number;
}

function writeResult(result: PolicyResult) {
  process.stdout.write(JSON.stringify(result));
}

async function main() {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(chunk as Buffer);
  }
  const ctx: PolicyContext = JSON.parse(Buffer.concat(chunks).toString('utf-8'));
  const config = ctx.policy_config;

  if (!config) {
    writeResult({ allow: false, reason: 'Missing policy_config' });
    return;
  }

  let portfolio: PortfolioStateResponse;
  try {
    const res = await fetch(`${config.apiUrl}/internal/portfolio-state`, {
      headers: {
        'x-internal-key': process.env.INTERNAL_API_KEY ?? '',
        'x-wallet-id': ctx.wallet_id,
      },
    });
    if (!res.ok) throw new Error(`API returned ${res.status}`);
    portfolio = (await res.json()) as PortfolioStateResponse;
  } catch (err) {
    writeResult({ allow: false, reason: `Cannot reach portfolio API: ${err}` });
    return;
  }

  const result = evaluateRisk({
    riskProfile: config.riskProfile,
    compositeScore: portfolio.lastSignalConfidence,
    portfolioState: {
      totalValueUsdc: portfolio.portfolioValueUsdc,
      openPositions: portfolio.openPositionCount,
      dailyDrawdownPct: portfolio.dailyDrawdownPct,
      allocatedPct: portfolio.allocatedPct,
    },
  });

  if (result.approved) {
    writeResult({ allow: true });
  } else {
    writeResult({ allow: false, reason: `Sora risk policy: ${result.reason}` });
  }
}

main().catch((err) => {
  writeResult({ allow: false, reason: `Policy executable error: ${err}` });
  process.exit(1);
});
