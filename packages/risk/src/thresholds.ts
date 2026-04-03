export interface RiskThresholds {
  minConfidence: number;
  maxPositionSizePct: number;
  maxPositions: number;
  maxDailyDrawdownPct: number;
  defaultSlPct: number;
  tpLadder: { pctGain: number; sellPct: number }[];
}

export const RISK_THRESHOLDS: Record<string, RiskThresholds> = {
  conservative: {
    minConfidence: 0.7,
    maxPositionSizePct: 0.03,
    maxPositions: 3,
    maxDailyDrawdownPct: 0.05,
    defaultSlPct: 0.1,
    tpLadder: [
      { pctGain: 0.15, sellPct: 0.5 },
      { pctGain: 0.3, sellPct: 0.3 },
      { pctGain: 0.5, sellPct: 0.2 },
    ],
  },
  balanced: {
    minConfidence: 0.6,
    maxPositionSizePct: 0.08,
    maxPositions: 5,
    maxDailyDrawdownPct: 0.1,
    defaultSlPct: 0.15,
    tpLadder: [
      { pctGain: 0.3, sellPct: 0.25 },
      { pctGain: 0.8, sellPct: 0.5 },
      { pctGain: 1.5, sellPct: 0.25 },
    ],
  },
  degen: {
    minConfidence: 0.5,
    maxPositionSizePct: 0.15,
    maxPositions: 10,
    maxDailyDrawdownPct: 0.2,
    defaultSlPct: 0.18,
    tpLadder: [
      { pctGain: 0.5, sellPct: 0.2 },
      { pctGain: 1.0, sellPct: 0.3 },
      { pctGain: 2.0, sellPct: 0.3 },
      { pctGain: 5.0, sellPct: 0.2 },
    ],
  },
};
