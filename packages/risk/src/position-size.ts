import type { RiskThresholds } from './thresholds.js';

export interface PortfolioState {
  totalValueUsdc: number;
  openPositions: number;
  dailyDrawdownPct: number;
  allocatedPct: number;
}

export function calculatePositionSize(
  portfolio: PortfolioState,
  confidence: number,
  thresholds: RiskThresholds
): number {
  const maxUsdc = portfolio.totalValueUsdc * thresholds.maxPositionSizePct;
  const availableUsdc = portfolio.totalValueUsdc * (1 - portfolio.allocatedPct);
  const scaledUsdc = maxUsdc * confidence;
  return Math.min(scaledUsdc, availableUsdc, maxUsdc);
}
