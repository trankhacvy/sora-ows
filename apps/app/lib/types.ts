export type RiskProfile = 'conservative' | 'balanced' | 'degen';
export type AgentStatus = 'active' | 'paused' | 'stopped';
export type PositionStatus = 'open' | 'closed' | 'error';
export type OrderType = 'take_profit' | 'stop_loss' | 'trailing_stop';
export type OrderStatus = 'active' | 'triggered' | 'cancelled';

export interface PortfolioData {
  totalValueUsdc: number;
  dailyPnl: number;
  dailyPnlPct: number;
  weeklyPnlPct: number;
  monthlyPnlPct: number;
  openPositionCount: number;
  agentStatus: AgentStatus;
  riskProfile: RiskProfile;
  activeStrategyName: string | null;
  walletAddress?: string;
}

export interface TpLevel {
  price: number;
  pctGain: number;
  sellPct: number;
  hit: boolean;
}

export interface SlLevel {
  price: number;
  pctLoss: number;
}

export interface TradeDiary {
  id: string;
  recommendation: string;
  confidence: number;
  thesis: string;
  invalidationCondition: string;
  tpLevels: TpLevel[];
  slLevel: SlLevel;
  timeHorizon: string | null;
  riskReward: number | null;
  outcome: string | null;
  createdAt: string;
}

export interface PositionWithDiary {
  id: string;
  token: string;
  tokenAddress: string;
  status: PositionStatus;
  entryPrice: string | null;
  exitPrice: string | null;
  sizeUsdc: string | null;
  sizeTokens: string | null;
  realizedPnl: string | null;
  openedAt: string;
  closedAt: string | null;
  currentPrice?: number;
  unrealizedPnl?: number;
  unrealizedPnlPct?: number;
}

export interface Order {
  id: string;
  type: OrderType;
  triggerPrice: string | null;
  pctFromEntry: number | null;
  sizeToSellPct: number | null;
  status: OrderStatus;
  executionTxSignature: string | null;
  triggeredAt: string | null;
}

export interface PositionDetail extends PositionWithDiary {
  tradeDiary: TradeDiary | null;
  orders: Order[];
  signalLog: {
    id: string;
    onChainTxSignature: string | null;
    compositeScore: number;
    technicalScore: number | null;
    onChainScore: number | null;
    sentimentScore: number | null;
    regime: string | null;
  } | null;
}

export interface StrategyListItem {
  id: string;
  name: string;
  description: string | null;
  creatorUsername: string | null;
  isOfficial: boolean;
  monthlyFee: number;
  subscriberCount: number;
  totalReturnPct: number | null;
  sharpeRatio: number | null;
  maxDrawdown: number | null;
  riskLevel: RiskProfile | null;
}

export type TokenBucket = 'blue_chips' | 'memes' | 'defi' | 'custom_watchlist';

export type RegimeBehavior = {
  trending: 'momentum' | 'breakout';
  ranging: 'mean_reversion' | 'reduce_exposure';
  crash: 'pause' | 'hedge' | 'reduce';
};

export interface StrategyConfig {
  tokenBuckets: TokenBucket[];
  customWatchlist?: string[];
  minConfidence: number;
  maxPositions: number;
  maxPositionSizePct: number;
  regimeBehavior: RegimeBehavior;
  strategyPrompt?: string;
}

export interface StrategyDetail {
  id: string;
  name: string;
  description: string | null;
  creatorId: string;
  creatorUsername: string | null;
  isOfficial: boolean | null;
  isPublished: boolean | null;
  monthlyFee: number | null;
  subscriberCount: number | null;
  forkCount: number | null;
  config: StrategyConfig;
  createdAt: string;
}

export interface PerformanceSnapshot {
  id: string;
  snapshotDate: string;
  portfolioValueUsdc: string | null;
  dailyPnl: string | null;
  totalReturnPct: number | null;
  sharpeRatio: number | null;
  maxDrawdown: number | null;
  winRate: number | null;
  openPositionCount: number | null;
}

export interface Subscription {
  id: string;
  strategyId: string;
  status: 'active' | 'cancelled' | 'expired';
  billingCycleStart: string | null;
  billingCycleEnd: string | null;
  monthlyFeeUsdCents: number | null;
  strategyName: string | null;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ClosedPositionSummary {
  id: string;
  token: string;
  entryPrice: string | null;
  exitPrice: string | null;
  sizeUsdc: string | null;
  realizedPnl: string | null;
  openedAt: string | null;
  closedAt: string | null;
  confidence: number | null;
}

export interface ConfidenceBucket {
  bucket: string;
  totalTrades: number;
  wins: number;
}

export interface PerformanceData {
  snapshots: PerformanceSnapshot[];
  stats: {
    totalTrades: number;
    winRate: number;
    sharpeRatio: number;
    maxDrawdown: number;
    totalReturnPct: number;
  };
  closedPositions: ClosedPositionSummary[];
  confidenceCalibration: ConfidenceBucket[];
}

export interface BacktestTrade {
  date: string;
  token: string;
  direction: 'buy' | 'sell';
  entryPrice: number;
  exitPrice: number;
  sizeUsdc: number;
  pnl: number;
  confidence: number;
}

export interface BacktestResult {
  totalReturn: number;
  totalReturnPct: number;
  tradeCount: number;
  winRate: number;
  sharpeRatio: number;
  maxDrawdown: number;
  trades: BacktestTrade[];
  equityCurve: Array<{ date: string; value: number }>;
  benchmarks: {
    solReturn: number;
    btcReturn: number;
  };
}

export interface BacktestStatus {
  status: 'waiting' | 'active' | 'completed' | 'failed' | 'delayed';
  progress?: number;
  result?: BacktestResult;
  error?: string;
}

export interface SignalFeedItem {
  id: string;
  token: string;
  tokenAddress: string;
  direction: 'buy' | 'sell';
  confidence: number;
  compositeScore: number;
  technicalScore: number | null;
  onChainScore: number | null;
  sentimentScore: number | null;
  regime: string | null;
  createdAt: string;
  strategyId: string | null;
}
