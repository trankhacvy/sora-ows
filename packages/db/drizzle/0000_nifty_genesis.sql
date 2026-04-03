CREATE TYPE "public"."agent_status" AS ENUM('active', 'paused', 'stopped');--> statement-breakpoint
CREATE TYPE "public"."direction" AS ENUM('buy', 'sell');--> statement-breakpoint
CREATE TYPE "public"."order_status" AS ENUM('active', 'triggered', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."order_type" AS ENUM('take_profit', 'stop_loss', 'trailing_stop');--> statement-breakpoint
CREATE TYPE "public"."pos_status" AS ENUM('open', 'closed', 'error');--> statement-breakpoint
CREATE TYPE "public"."risk_profile" AS ENUM('conservative', 'balanced', 'degen');--> statement-breakpoint
CREATE TYPE "public"."sub_status" AS ENUM('active', 'cancelled', 'expired');--> statement-breakpoint
CREATE TABLE "orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"position_id" uuid NOT NULL,
	"type" "order_type" NOT NULL,
	"trigger_price" numeric(18, 8),
	"pct_from_entry" real,
	"size_to_sell_pct" real,
	"status" "order_status" DEFAULT 'active',
	"execution_tx_signature" text,
	"triggered_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "performance_snapshots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"strategy_id" uuid,
	"snapshot_date" date NOT NULL,
	"portfolio_value_usdc" numeric(18, 2),
	"daily_pnl" numeric(18, 2),
	"total_return_pct" real,
	"sharpe_ratio" real,
	"max_drawdown" real,
	"win_rate" real,
	"open_position_count" integer
);
--> statement-breakpoint
CREATE TABLE "positions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"signal_log_id" uuid,
	"token" text NOT NULL,
	"token_address" text NOT NULL,
	"status" "pos_status" DEFAULT 'open',
	"entry_price" numeric(18, 8),
	"exit_price" numeric(18, 8),
	"size_usdc" numeric(18, 2),
	"size_tokens" numeric(18, 8),
	"realized_pnl" numeric(18, 2),
	"opened_at" timestamp DEFAULT now(),
	"closed_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "signal_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"strategy_id" uuid,
	"token" text NOT NULL,
	"token_address" text NOT NULL,
	"direction" "direction" NOT NULL,
	"confidence" real NOT NULL,
	"thesis_hash" text NOT NULL,
	"on_chain_tx_signature" text,
	"composite_score" real NOT NULL,
	"technical_score" real,
	"on_chain_score" real,
	"sentiment_score" real,
	"regime" text,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "strategies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"creator_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"is_official" boolean DEFAULT false,
	"is_published" boolean DEFAULT false,
	"monthly_fee_usd_cents" integer DEFAULT 0,
	"config" jsonb NOT NULL,
	"subscriber_count" integer DEFAULT 0,
	"fork_count" integer DEFAULT 0,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "subscriptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"strategy_id" uuid NOT NULL,
	"status" "sub_status" DEFAULT 'active',
	"billing_cycle_start" timestamp,
	"billing_cycle_end" timestamp,
	"monthly_fee_usd_cents" integer
);
--> statement-breakpoint
CREATE TABLE "trade_diaries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"position_id" uuid NOT NULL,
	"recommendation" text NOT NULL,
	"confidence" real NOT NULL,
	"thesis" text NOT NULL,
	"invalidation_condition" text NOT NULL,
	"tp_levels" jsonb NOT NULL,
	"sl_level" jsonb NOT NULL,
	"time_horizon" text,
	"risk_reward" real,
	"outcome" text,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"privy_user_id" text NOT NULL,
	"privy_wallet_id" text NOT NULL,
	"wallet_address" text NOT NULL,
	"email" text,
	"username" text,
	"risk_profile" "risk_profile" NOT NULL,
	"active_strategy_id" uuid,
	"agent_status" "agent_status" DEFAULT 'stopped',
	"created_at" timestamp DEFAULT now(),
	CONSTRAINT "users_privy_user_id_unique" UNIQUE("privy_user_id"),
	CONSTRAINT "users_username_unique" UNIQUE("username")
);
--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_position_id_positions_id_fk" FOREIGN KEY ("position_id") REFERENCES "public"."positions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "performance_snapshots" ADD CONSTRAINT "performance_snapshots_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "performance_snapshots" ADD CONSTRAINT "performance_snapshots_strategy_id_strategies_id_fk" FOREIGN KEY ("strategy_id") REFERENCES "public"."strategies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "positions" ADD CONSTRAINT "positions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "positions" ADD CONSTRAINT "positions_signal_log_id_signal_logs_id_fk" FOREIGN KEY ("signal_log_id") REFERENCES "public"."signal_logs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "signal_logs" ADD CONSTRAINT "signal_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "signal_logs" ADD CONSTRAINT "signal_logs_strategy_id_strategies_id_fk" FOREIGN KEY ("strategy_id") REFERENCES "public"."strategies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "strategies" ADD CONSTRAINT "strategies_creator_id_users_id_fk" FOREIGN KEY ("creator_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_strategy_id_strategies_id_fk" FOREIGN KEY ("strategy_id") REFERENCES "public"."strategies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trade_diaries" ADD CONSTRAINT "trade_diaries_position_id_positions_id_fk" FOREIGN KEY ("position_id") REFERENCES "public"."positions"("id") ON DELETE no action ON UPDATE no action;