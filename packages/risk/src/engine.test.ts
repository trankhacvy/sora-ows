import { describe, it, expect } from 'vitest';
import { evaluateRisk, RISK_THRESHOLDS, calculatePositionSize } from './engine.js';
import type { PortfolioState } from './position-size.js';

const basePortfolio: PortfolioState = {
  totalValueUsdc: 10_000,
  openPositions: 0,
  dailyDrawdownPct: 0,
  allocatedPct: 0.1,
};

describe('evaluateRisk', () => {
  describe('rejection: below confidence threshold', () => {
    it('rejects conservative when score < 0.7', () => {
      const result = evaluateRisk({
        riskProfile: 'conservative',
        compositeScore: 0.69,
        portfolioState: basePortfolio,
      });
      expect(result.approved).toBe(false);
      expect(result.reason).toBe('below_confidence_threshold');
    });

    it('rejects balanced when score < 0.6', () => {
      const result = evaluateRisk({
        riskProfile: 'balanced',
        compositeScore: 0.59,
        portfolioState: basePortfolio,
      });
      expect(result.approved).toBe(false);
      expect(result.reason).toBe('below_confidence_threshold');
    });

    it('rejects degen when score < 0.5', () => {
      const result = evaluateRisk({
        riskProfile: 'degen',
        compositeScore: 0.49,
        portfolioState: basePortfolio,
      });
      expect(result.approved).toBe(false);
      expect(result.reason).toBe('below_confidence_threshold');
    });
  });

  describe('rejection: max positions reached', () => {
    it('rejects conservative when positions >= 3', () => {
      const result = evaluateRisk({
        riskProfile: 'conservative',
        compositeScore: 0.8,
        portfolioState: { ...basePortfolio, openPositions: 3 },
      });
      expect(result.approved).toBe(false);
      expect(result.reason).toBe('max_positions_reached');
    });

    it('rejects balanced when positions >= 5', () => {
      const result = evaluateRisk({
        riskProfile: 'balanced',
        compositeScore: 0.8,
        portfolioState: { ...basePortfolio, openPositions: 5 },
      });
      expect(result.approved).toBe(false);
      expect(result.reason).toBe('max_positions_reached');
    });

    it('rejects degen when positions >= 10', () => {
      const result = evaluateRisk({
        riskProfile: 'degen',
        compositeScore: 0.8,
        portfolioState: { ...basePortfolio, openPositions: 10 },
      });
      expect(result.approved).toBe(false);
      expect(result.reason).toBe('max_positions_reached');
    });
  });

  describe('rejection: circuit breaker', () => {
    it('rejects when daily drawdown >= maxDailyDrawdownPct', () => {
      const result = evaluateRisk({
        riskProfile: 'balanced',
        compositeScore: 0.8,
        portfolioState: { ...basePortfolio, dailyDrawdownPct: 0.1 },
      });
      expect(result.approved).toBe(false);
      expect(result.reason).toBe('circuit_breaker_active');
    });

    it('rejects conservative at 5% drawdown', () => {
      const result = evaluateRisk({
        riskProfile: 'conservative',
        compositeScore: 0.8,
        portfolioState: { ...basePortfolio, dailyDrawdownPct: 0.05 },
      });
      expect(result.approved).toBe(false);
      expect(result.reason).toBe('circuit_breaker_active');
    });

    it('rejects degen at 20% drawdown', () => {
      const result = evaluateRisk({
        riskProfile: 'degen',
        compositeScore: 0.8,
        portfolioState: { ...basePortfolio, dailyDrawdownPct: 0.2 },
      });
      expect(result.approved).toBe(false);
      expect(result.reason).toBe('circuit_breaker_active');
    });
  });

  describe('rejection: position size too small', () => {
    it('rejects when calculated position < $1', () => {
      const result = evaluateRisk({
        riskProfile: 'conservative',
        compositeScore: 0.7,
        portfolioState: {
          totalValueUsdc: 10,
          openPositions: 0,
          dailyDrawdownPct: 0,
          allocatedPct: 0.99,
        },
      });
      expect(result.approved).toBe(false);
      expect(result.reason).toBe('position_size_too_small');
    });
  });

  describe('approval', () => {
    it('approves conservative with valid params and includes positionSizeUsdc', () => {
      const result = evaluateRisk({
        riskProfile: 'conservative',
        compositeScore: 0.8,
        portfolioState: basePortfolio,
      });
      expect(result.approved).toBe(true);
      expect(result.positionSizeUsdc).toBeGreaterThanOrEqual(1);
      expect(result.reason).toBeUndefined();
    });

    it('approves balanced with valid params', () => {
      const result = evaluateRisk({
        riskProfile: 'balanced',
        compositeScore: 0.7,
        portfolioState: basePortfolio,
      });
      expect(result.approved).toBe(true);
      expect(result.positionSizeUsdc).toBeDefined();
    });

    it('approves degen with valid params', () => {
      const result = evaluateRisk({
        riskProfile: 'degen',
        compositeScore: 0.6,
        portfolioState: basePortfolio,
      });
      expect(result.approved).toBe(true);
      expect(result.positionSizeUsdc).toBeDefined();
    });

    it('approves at exact confidence threshold', () => {
      const result = evaluateRisk({
        riskProfile: 'balanced',
        compositeScore: 0.6,
        portfolioState: basePortfolio,
      });
      expect(result.approved).toBe(true);
    });
  });
});

describe('calculatePositionSize', () => {
  it('scales position size by confidence', () => {
    const thresholds = RISK_THRESHOLDS['balanced'];
    const lowConfidence = calculatePositionSize(basePortfolio, 0.6, thresholds);
    const highConfidence = calculatePositionSize(basePortfolio, 0.9, thresholds);
    expect(highConfidence).toBeGreaterThan(lowConfidence);
  });

  it('caps at maxPositionSizePct of portfolio', () => {
    const thresholds = RISK_THRESHOLDS['balanced'];
    const result = calculatePositionSize(basePortfolio, 1.0, thresholds);
    const maxAllowed = basePortfolio.totalValueUsdc * thresholds.maxPositionSizePct;
    expect(result).toBeLessThanOrEqual(maxAllowed);
  });

  it('caps at available USDC when mostly allocated', () => {
    const portfolio: PortfolioState = {
      totalValueUsdc: 10_000,
      openPositions: 0,
      dailyDrawdownPct: 0,
      allocatedPct: 0.98,
    };
    const thresholds = RISK_THRESHOLDS['degen'];
    const result = calculatePositionSize(portfolio, 1.0, thresholds);
    const availableUsdc = portfolio.totalValueUsdc * (1 - portfolio.allocatedPct);
    expect(result).toBeLessThanOrEqual(availableUsdc);
  });

  it('returns 0 when fully allocated', () => {
    const portfolio: PortfolioState = {
      totalValueUsdc: 10_000,
      openPositions: 0,
      dailyDrawdownPct: 0,
      allocatedPct: 1.0,
    };
    const thresholds = RISK_THRESHOLDS['balanced'];
    const result = calculatePositionSize(portfolio, 0.8, thresholds);
    expect(result).toBe(0);
  });

  it('computes correct value for conservative profile', () => {
    const thresholds = RISK_THRESHOLDS['conservative'];
    const result = calculatePositionSize(basePortfolio, 0.8, thresholds);
    const expected = 10_000 * 0.03 * 0.8;
    expect(result).toBeCloseTo(expected);
  });
});

describe('RISK_THRESHOLDS', () => {
  it('defines conservative profile', () => {
    const t = RISK_THRESHOLDS['conservative'];
    expect(t.minConfidence).toBe(0.7);
    expect(t.maxPositionSizePct).toBe(0.03);
    expect(t.maxPositions).toBe(3);
    expect(t.maxDailyDrawdownPct).toBe(0.05);
    expect(t.defaultSlPct).toBe(0.1);
    expect(t.tpLadder).toHaveLength(3);
  });

  it('defines balanced profile', () => {
    const t = RISK_THRESHOLDS['balanced'];
    expect(t.minConfidence).toBe(0.6);
    expect(t.maxPositionSizePct).toBe(0.08);
    expect(t.maxPositions).toBe(5);
    expect(t.maxDailyDrawdownPct).toBe(0.1);
    expect(t.defaultSlPct).toBe(0.15);
    expect(t.tpLadder).toHaveLength(3);
  });

  it('defines degen profile', () => {
    const t = RISK_THRESHOLDS['degen'];
    expect(t.minConfidence).toBe(0.5);
    expect(t.maxPositionSizePct).toBe(0.15);
    expect(t.maxPositions).toBe(10);
    expect(t.maxDailyDrawdownPct).toBe(0.2);
    expect(t.defaultSlPct).toBe(0.18);
    expect(t.tpLadder).toHaveLength(4);
  });

  it('has stricter thresholds for conservative than degen', () => {
    const c = RISK_THRESHOLDS['conservative'];
    const d = RISK_THRESHOLDS['degen'];
    expect(c.minConfidence).toBeGreaterThan(d.minConfidence);
    expect(c.maxPositionSizePct).toBeLessThan(d.maxPositionSizePct);
    expect(c.maxPositions).toBeLessThan(d.maxPositions);
    expect(c.maxDailyDrawdownPct).toBeLessThan(d.maxDailyDrawdownPct);
  });
});
