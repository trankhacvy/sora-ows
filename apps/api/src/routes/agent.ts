import type { FastifyInstance } from 'fastify';
import { db, users } from '@repo/db';
import { eq } from 'drizzle-orm';
import {
  createRiskPolicy,
  createAgentApiKey,
  revokeAgentApiKey,
} from '@repo/solana/ows-wallet';
import { keys as solanaKeys } from '@repo/solana/keys';
import Redis from 'ioredis';

const redis = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379');
const env = solanaKeys();

export async function agentRoutes(app: FastifyInstance) {
  app.post('/start', async (request, reply) => {
    if (!request.user) return reply.code(401).send({ error: 'unauthorized' });

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, request.user.id))
      .limit(1);

    if (!user) return reply.code(404).send({ error: 'user not found' });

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
      .set({ agentStatus: 'active', owsApiKeyId: keyId })
      .where(eq(users.id, user.id));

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

    const keyId = await redis.get(`ows:agent-key-id:${request.user.id}`);
    if (keyId) {
      try {
        revokeAgentApiKey(keyId);
      } catch {
        // key may already be revoked
      }
    }

    await redis.del(`ows:agent-token:${request.user.id}`);
    await redis.del(`ows:agent-key-id:${request.user.id}`);

    await db
      .update(users)
      .set({ agentStatus: 'stopped', owsApiKeyId: null })
      .where(eq(users.id, request.user.id));

    return reply.send({ status: 'stopped' });
  });
}
