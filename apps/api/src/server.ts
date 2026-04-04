import Fastify from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import { authPlugin } from './plugins/auth.js';
import { authRoutes } from './routes/auth.js';
import { agentRoutes } from './routes/agent.js';
import { portfolioRoutes } from './routes/portfolio.js';
import { positionRoutes } from './routes/positions.js';
import { strategyRoutes } from './routes/strategies.js';
import { subscriptionRoutes } from './routes/subscriptions.js';
import { chatRoutes } from './routes/chat.js';
import { backtestRoutes } from './routes/backtest.js';
import { webhookRoutes } from './routes/webhooks.js';
import { internalRoutes } from './routes/internal.js';
import { governanceRoutes } from './routes/governance.js';
import { onboardingRoutes } from './routes/onboarding.js';
import { signalRoutes } from './routes/signals.js';

const app = Fastify({
  logger: true,
  ajv: { customOptions: { allErrors: true } },
});

app.addContentTypeParser('application/json', { parseAs: 'string' }, (_req, body, done) => {
  try {
    const str = (body as string).trim();
    done(null, str ? JSON.parse(str) : {});
  } catch (err) {
    done(err as Error, undefined);
  }
});

await app.register(cors, {
  origin: process.env.ALLOWED_ORIGINS?.split(',') ?? ['http://localhost:3000'],
  credentials: true,
  allowedHeaders: ['Content-Type', 'Authorization', 'x-e2e-user-id', 'x-e2e-supabase-id'],
});

await app.register(rateLimit, {
  max: 100,
  timeWindow: '1 minute',
});

await app.register(authPlugin);

await app.register(authRoutes, { prefix: '/auth' });
await app.register(agentRoutes, { prefix: '/agent' });
await app.register(portfolioRoutes, { prefix: '/portfolio' });
await app.register(positionRoutes, { prefix: '/positions' });
await app.register(strategyRoutes, { prefix: '/strategies' });
await app.register(subscriptionRoutes, { prefix: '/subscriptions' });
await app.register(chatRoutes, { prefix: '/chat' });
await app.register(backtestRoutes, { prefix: '/backtest' });
await app.register(webhookRoutes, { prefix: '/webhooks' });
await app.register(internalRoutes, { prefix: '/internal' });
await app.register(governanceRoutes, { prefix: '/governance' });
await app.register(onboardingRoutes, { prefix: '/onboarding' });
await app.register(signalRoutes, { prefix: '/signals' });

app.get('/health', async () => ({ status: 'ok' }));

const port = Number(process.env.PORT) || 4000;
await app.listen({ port, host: '0.0.0.0' });
console.log(`API running on :${port}`);
