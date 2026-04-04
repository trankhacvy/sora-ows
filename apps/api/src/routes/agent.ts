import type { FastifyInstance } from 'fastify';
import { Queue } from 'bullmq';
import { db, users, positions, orders } from '@repo/db';
import { eq, and } from 'drizzle-orm';
import {
  createRiskPolicy,
  createAgentApiKey,
  revokeAgentApiKey,
} from '@repo/solana/ows-wallet';
import { keys as solanaKeys } from '@repo/solana/keys';
import Redis from 'ioredis';

const redis = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379');
const signalQueue = new Queue('signal-scan', {
  connection: new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379', { maxRetriesPerRequest: null }),
});
const env = solanaKeys();
const DEMO_MODE = process.env.DEMO_MODE === '1';
const SCAN_INTERVAL_MS = 5 * 60 * 1000;

export async function agentRoutes(app: FastifyInstance) {
  app.post('/start', async (request, reply) => {
    if (!request.user) return reply.code(401).send({ error: 'unauthorized' });

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, request.user.id))
      .limit(1);

    if (!user) return reply.code(404).send({ error: 'user not found' });

    if (DEMO_MODE) {
      await redis.set(`ows:agent-token:${user.id}`, `demo-token-${Date.now()}`);
      await redis.set(`ows:agent-key-id:${user.id}`, `demo-key-${Date.now()}`);
    } else {
      const policyId = createRiskPolicy(
        user.riskProfile as 'conservative' | 'balanced' | 'degen',
        env.OWS_RISK_POLICY_PATH ?? '',
        process.env.API_URL ?? 'http://localhost:4000'
      );

      const { apiToken, keyId } = createAgentApiKey(
        user.owsWalletName,
        policyId,
        env.OWS_VAULT_PASSPHRASE ?? ''
      );

      await redis.set(`ows:agent-token:${user.id}`, apiToken);
      await redis.set(`ows:agent-key-id:${user.id}`, keyId);

      await db
        .update(users)
        .set({ owsApiKeyId: keyId })
        .where(eq(users.id, user.id));
    }

    await db
      .update(users)
      .set({ agentStatus: 'active' })
      .where(eq(users.id, user.id));

    // Trigger immediate scan + repeating scan every 5 minutes
    if (user.activeStrategyId) {
      const jobData = { userId: user.id, strategyId: user.activeStrategyId };

      await signalQueue.add('scan', jobData);

      await signalQueue.add('scan-repeat', jobData, {
        repeat: { every: SCAN_INTERVAL_MS, key: `agent-${user.id}` },
      });
    }

    return reply.send({ status: 'active' });
  });

  app.post('/pause', async (request, reply) => {
    if (!request.user) return reply.code(401).send({ error: 'unauthorized' });

    await db
      .update(users)
      .set({ agentStatus: 'paused' })
      .where(eq(users.id, request.user.id));

    return reply.send({ status: 'paused' });
  });

  app.post('/stop', async (request, reply) => {
    if (!request.user) return reply.code(401).send({ error: 'unauthorized' });

    await stopAgent(request.user.id);

    return reply.send({ status: 'stopped' });
  });

  app.post('/exit-all', async (request, reply) => {
    if (!request.user) return reply.code(401).send({ error: 'unauthorized' });

    const openPositions = await db
      .select({ id: positions.id })
      .from(positions)
      .where(
        and(
          eq(positions.userId, request.user.id),
          eq(positions.status, 'open')
        )
      );

    for (const pos of openPositions) {
      await db
        .update(positions)
        .set({ status: 'closed', closedAt: new Date() })
        .where(eq(positions.id, pos.id));

      await db
        .update(orders)
        .set({ status: 'cancelled' })
        .where(
          and(eq(orders.positionId, pos.id), eq(orders.status, 'active'))
        );
    }

    await stopAgent(request.user.id);

    return reply.send({ status: 'stopped', closedPositions: openPositions.length });
  });
}

async function stopAgent(userId: string) {
  if (!DEMO_MODE) {
    const keyId = await redis.get(`ows:agent-key-id:${userId}`);
    if (keyId) {
      try { revokeAgentApiKey(keyId); } catch { /* already revoked */ }
    }
  }

  // Remove repeating scan job
  const repeatables = await signalQueue.getRepeatableJobs();
  for (const r of repeatables) {
    if (r.key === `agent-${userId}`) {
      await signalQueue.removeRepeatableByKey(r.key);
    }
  }

  await redis.del(`ows:agent-token:${userId}`);
  await redis.del(`ows:agent-key-id:${userId}`);

  await db
    .update(users)
    .set({ agentStatus: 'stopped', owsApiKeyId: null })
    .where(eq(users.id, userId));
}
