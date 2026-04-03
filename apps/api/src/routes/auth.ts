import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { verifySupabaseToken } from '@repo/auth/server';
import { db, users } from '@repo/db';
import { eq } from 'drizzle-orm';
import { createUserWallet } from '@repo/solana/ows-wallet';

const createSessionBody = z.object({
  riskProfile: z
    .enum(['conservative', 'balanced', 'degen'])
    .default('balanced'),
});

export async function authRoutes(app: FastifyInstance) {
  app.post('/session', async (request, reply) => {
    let supabaseAuthId: string;
    let email: string | undefined;

    if (process.env.E2E_BYPASS_AUTH === '1') {
      supabaseAuthId =
        (request.headers['x-e2e-supabase-id'] as string) ?? `e2e-${Date.now()}`;
    } else {
      const result = await verifySupabaseToken(request.headers.authorization);
      supabaseAuthId = result.userId;
      email = result.email;
    }

    const body = createSessionBody.parse(request.body);

    const [existing] = await db
      .select()
      .from(users)
      .where(eq(users.supabaseAuthId, supabaseAuthId))
      .limit(1);

    if (existing) {
      const [updated] = await db
        .update(users)
        .set({ riskProfile: body.riskProfile })
        .where(eq(users.id, existing.id))
        .returning();
      return reply.send({ user: updated });
    }

    const username = email?.split('@')[0] ?? `user-${Date.now()}`;
    const { walletId, walletName, solanaAddress } = createUserWallet(username);

    const [user] = await db
      .insert(users)
      .values({
        supabaseAuthId,
        owsWalletId: walletId,
        owsWalletName: walletName,
        walletAddress: solanaAddress,
        email: email ?? null,
        username,
        riskProfile: body.riskProfile,
      })
      .returning();

    return reply.send({ user });
  });

  app.delete('/session', async (_request, reply) => {
    return reply.send({ ok: true });
  });
}
