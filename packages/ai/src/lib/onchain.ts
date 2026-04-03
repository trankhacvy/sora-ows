interface OnChainData {
  holderCount?: number;
  topHolderPct?: number;
  liquidityUsd?: number;
  volume24h?: number;
  priceChange24h?: number;
}

export function computeOnChainScore(data: OnChainData): number {
  const holderScore = scoreHolderCount(data.holderCount ?? 0);
  const concentrationScore = scoreConcentration(data.topHolderPct ?? 100);
  const liquidityScore = scoreLiquidity(data.liquidityUsd ?? 0);
  const activityScore = scoreActivity(
    data.volume24h ?? 0,
    data.liquidityUsd ?? 0,
  );

  return (
    holderScore * 0.3 +
    concentrationScore * 0.25 +
    liquidityScore * 0.25 +
    activityScore * 0.2
  );
}

function scoreHolderCount(count: number): number {
  if (count >= 50_000) return 1.0;
  if (count >= 10_000) return 0.8;
  if (count >= 1_000) return 0.5;
  if (count >= 100) return 0.2;
  return 0.1;
}

function scoreConcentration(topPct: number): number {
  if (topPct > 80) return 0.1;
  if (topPct > 60) return 0.3;
  if (topPct > 40) return 0.5;
  if (topPct > 20) return 0.7;
  return 0.9;
}

function scoreLiquidity(usd: number): number {
  if (usd >= 1_000_000) return 0.9;
  if (usd >= 100_000) return 0.5;
  if (usd >= 10_000) return 0.3;
  return 0.1;
}

function scoreActivity(volume: number, liquidity: number): number {
  if (liquidity === 0) return 0.1;
  const ratio = volume / liquidity;
  if (ratio >= 1 && ratio <= 5) return 0.9;
  if (ratio > 5 && ratio <= 10) return 0.6;
  if (ratio > 10) return 0.3;
  if (ratio >= 0.5) return 0.7;
  return 0.3;
}
