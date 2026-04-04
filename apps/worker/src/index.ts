const DEMO = process.env.DEMO_MODE === '1' ? ' [DEMO]' : '';
console.log(`\n⚡ Sora Workers${DEMO} — starting...`);

import './workers/signal.js';
import './workers/decision.js';
import './workers/execution.js';
import './workers/monitor.js';
import './workers/regime.js';
import './workers/reflection.js';
import './workers/onchain-log.js';
import './workers/backtest.js';
import './workers/perf-snapshot.js';

console.log(`⚡ All 9 workers running${DEMO}\n`);
console.log('  signal-scan     → Fetch trending tokens, filter by strategy');
console.log('  signal-decision → Safety gate + scoring + LLM thesis');
console.log('  trade-execution → Create positions + TP/SL orders');
console.log('  position-monitor→ Check prices every 15s');
console.log('  chain-log       → Store thesis hash');
console.log('  agent-reflection→ Post-trade learning');
console.log('  market-regime   → Detect bull/bear/ranging');
console.log('  backtest-run    → Strategy backtesting');
console.log('  perf-snapshot   → Daily metrics\n');
