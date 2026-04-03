import { RISK_THRESHOLDS, type RiskThresholds } from './thresholds.js';
import { calculatePositionSize, type PortfolioState } from './position-size.js';

export interface RiskDecision {
  approved: boolean;
  positionSizeUsdc?: number;
  reason?: string;
}

export function evaluateRisk(params: {
  riskProfile: 'conservative' | 'balanced' | 'degen';
  compositeScore: number;
  portfolioState: PortfolioState;
}): RiskDecision {
  const thresholds = RISK_THRESHOLDS[params.riskProfile];

  if (params.compositeScore < thresholds.minConfidence) {
    return { approved: false, reason: 'below_confidence_threshold' };
  }

  if (params.portfolioState.openPositions >= thresholds.maxPositions) {
    return { approved: false, reason: 'max_positions_reached' };
  }

  if (params.portfolioState.dailyDrawdownPct >= thresholds.maxDailyDrawdownPct) {
    return { approved: false, reason: 'circuit_breaker_active' };
  }

  const positionSizeUsdc = calculatePositionSize(
    params.portfolioState,
    params.compositeScore,
    thresholds
  );

  if (positionSizeUsdc < 1) {
    return { approved: false, reason: 'position_size_too_small' };
  }

  return { approved: true, positionSizeUsdc };
}

export { RISK_THRESHOLDS, calculatePositionSize };
export type { PortfolioState, RiskThresholds };
