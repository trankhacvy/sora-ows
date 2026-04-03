import { Queue } from 'bullmq';
import { Redis as IORedis } from 'ioredis';

export const redis = new IORedis(process.env.REDIS_URL!, {
  maxRetriesPerRequest: null,
});

export const QUEUES = {
  SIGNAL_SCAN: 'signal-scan',
  DECISION: 'signal-decision',
  EXECUTION: 'trade-execution',
  POSITION_MONITOR: 'position-monitor',
  REGIME_DETECT: 'market-regime',
  REFLECTION: 'agent-reflection',
  ON_CHAIN_LOG: 'chain-log',
  BACKTEST: 'backtest-run',
  PERF_SNAPSHOT: 'perf-snapshot',
} as const;

export const signalQueue = new Queue(QUEUES.SIGNAL_SCAN, {
  connection: redis,
});

export const decisionQueue = new Queue(QUEUES.DECISION, {
  connection: redis,
});

export const executionQueue = new Queue(QUEUES.EXECUTION, {
  connection: redis,
});

export const monitorQueue = new Queue(QUEUES.POSITION_MONITOR, {
  connection: redis,
});

export const regimeQueue = new Queue(QUEUES.REGIME_DETECT, {
  connection: redis,
});

export const reflectionQueue = new Queue(QUEUES.REFLECTION, {
  connection: redis,
});

export const onChainLogQueue = new Queue(QUEUES.ON_CHAIN_LOG, {
  connection: redis,
});

export const backtestQueue = new Queue(QUEUES.BACKTEST, {
  connection: redis,
});

export const perfSnapshotQueue = new Queue(QUEUES.PERF_SNAPSHOT, {
  connection: redis,
});
