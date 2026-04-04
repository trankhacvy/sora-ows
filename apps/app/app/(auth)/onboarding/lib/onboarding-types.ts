export type ExperienceLevel = 'beginner' | 'intermediate' | 'experienced';
export type TradingGoal = 'long_term' | 'active' | 'passive' | 'learning';
export type RiskLevel = 'conservative' | 'balanced' | 'aggressive';

export interface OnboardingProfile {
  experience: ExperienceLevel;
  goal: TradingGoal;
  risk: RiskLevel;
  strategyId: string;
}

export interface DemoToken {
  symbol: string;
  address: string;
  status: 'passed' | 'weak' | 'failed';
  reason?: string;
  score?: number;
}

export const RISK_TO_DB = {
  conservative: 'conservative',
  balanced: 'balanced',
  aggressive: 'degen',
} as const satisfies Record<RiskLevel, 'conservative' | 'balanced' | 'degen'>;
