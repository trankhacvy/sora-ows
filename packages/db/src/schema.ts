import {
  pgTable,
  pgEnum,
  uuid,
  text,
  boolean,
  integer,
  real,
  numeric,
  timestamp,
  date,
  jsonb,
} from 'drizzle-orm/pg-core';
import type { StrategyConfig, TpLevel, SlLevel } from './types.js';

export const riskProfileEnum = pgEnum('risk_profile', [
  'conservative',
  'balanced',
  'degen',
]);

export const agentStatusEnum = pgEnum('agent_status', [
  'active',
  'paused',
  'stopped',
]);

export const directionEnum = pgEnum('direction', ['buy', 'sell']);

export const positionStatusEnum = pgEnum('pos_status', [
  'open',
  'closed',
  'error',
]);

export const orderTypeEnum = pgEnum('order_type', [
  'take_profit',
  'stop_loss',
  'trailing_stop',
]);

export const orderStatusEnum = pgEnum('order_status', [
  'active',
  'triggered',
  'cancelled',
]);

export const subscriptionStatusEnum = pgEnum('sub_status', [
  'active',
  'cancelled',
  'expired',
]);

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  supabaseAuthId: text('supabase_auth_id').unique().notNull(),
  owsWalletId: text('ows_wallet_id').notNull(),
  owsWalletName: text('ows_wallet_name').notNull(),
  owsApiKeyId: text('ows_api_key_id'),
  walletAddress: text('wallet_address').notNull(),
  email: text('email'),
  username: text('username').unique(),
  riskProfile: riskProfileEnum('risk_profile').notNull(),
  activeStrategyId: uuid('active_strategy_id'),
  agentStatus: agentStatusEnum('agent_status').default('stopped'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const strategies = pgTable('strategies', {
  id: uuid('id').primaryKey().defaultRandom(),
  creatorId: uuid('creator_id')
    .references(() => users.id)
    .notNull(),
  name: text('name').notNull(),
  description: text('description'),
  isOfficial: boolean('is_official').default(false),
  isPublished: boolean('is_published').default(false),
  monthlyFee: integer('monthly_fee_usd_cents').default(0),
  config: jsonb('config').$type<StrategyConfig>().notNull(),
  subscriberCount: integer('subscriber_count').default(0),
  forkCount: integer('fork_count').default(0),
  createdAt: timestamp('created_at').defaultNow(),
});

export const signalLogs = pgTable('signal_logs', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id')
    .references(() => users.id)
    .notNull(),
  strategyId: uuid('strategy_id').references(() => strategies.id),
  token: text('token').notNull(),
  tokenAddress: text('token_address').notNull(),
  direction: directionEnum('direction').notNull(),
  confidence: real('confidence').notNull(),
  thesisHash: text('thesis_hash').notNull(),
  onChainTxSignature: text('on_chain_tx_signature'),
  compositeScore: real('composite_score').notNull(),
  technicalScore: real('technical_score'),
  onChainScore: real('on_chain_score'),
  sentimentScore: real('sentiment_score'),
  regime: text('regime'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const positions = pgTable('positions', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id')
    .references(() => users.id)
    .notNull(),
  signalLogId: uuid('signal_log_id').references(() => signalLogs.id),
  token: text('token').notNull(),
  tokenAddress: text('token_address').notNull(),
  status: positionStatusEnum('status').default('open'),
  entryPrice: numeric('entry_price', { precision: 18, scale: 8 }),
  exitPrice: numeric('exit_price', { precision: 18, scale: 8 }),
  sizeUsdc: numeric('size_usdc', { precision: 18, scale: 2 }),
  sizeTokens: numeric('size_tokens', { precision: 18, scale: 8 }),
  realizedPnl: numeric('realized_pnl', { precision: 18, scale: 2 }),
  openedAt: timestamp('opened_at').defaultNow(),
  closedAt: timestamp('closed_at'),
});

export const tradeDiaries = pgTable('trade_diaries', {
  id: uuid('id').primaryKey().defaultRandom(),
  positionId: uuid('position_id')
    .references(() => positions.id)
    .notNull(),
  recommendation: text('recommendation').notNull(),
  confidence: real('confidence').notNull(),
  thesis: text('thesis').notNull(),
  invalidationCondition: text('invalidation_condition').notNull(),
  tpLevels: jsonb('tp_levels').$type<TpLevel[]>().notNull(),
  slLevel: jsonb('sl_level').$type<SlLevel>().notNull(),
  timeHorizon: text('time_horizon'),
  riskReward: real('risk_reward'),
  outcome: text('outcome'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const orders = pgTable('orders', {
  id: uuid('id').primaryKey().defaultRandom(),
  positionId: uuid('position_id')
    .references(() => positions.id)
    .notNull(),
  type: orderTypeEnum('type').notNull(),
  triggerPrice: numeric('trigger_price', { precision: 18, scale: 8 }),
  pctFromEntry: real('pct_from_entry'),
  sizeToSellPct: real('size_to_sell_pct'),
  status: orderStatusEnum('status').default('active'),
  executionTxSignature: text('execution_tx_signature'),
  triggeredAt: timestamp('triggered_at'),
});

export const subscriptions = pgTable('subscriptions', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id')
    .references(() => users.id)
    .notNull(),
  strategyId: uuid('strategy_id')
    .references(() => strategies.id)
    .notNull(),
  status: subscriptionStatusEnum('status').default('active'),
  billingCycleStart: timestamp('billing_cycle_start'),
  billingCycleEnd: timestamp('billing_cycle_end'),
  monthlyFeeUsdCents: integer('monthly_fee_usd_cents'),
});

export const performanceSnapshots = pgTable('performance_snapshots', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id')
    .references(() => users.id)
    .notNull(),
  strategyId: uuid('strategy_id').references(() => strategies.id),
  snapshotDate: date('snapshot_date').notNull(),
  portfolioValueUsdc: numeric('portfolio_value_usdc', {
    precision: 18,
    scale: 2,
  }),
  dailyPnl: numeric('daily_pnl', { precision: 18, scale: 2 }),
  totalReturnPct: real('total_return_pct'),
  sharpeRatio: real('sharpe_ratio'),
  maxDrawdown: real('max_drawdown'),
  winRate: real('win_rate'),
  openPositionCount: integer('open_position_count'),
});
