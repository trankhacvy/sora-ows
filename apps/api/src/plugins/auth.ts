import fp from 'fastify-plugin';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { verifySupabaseToken } from '@repo/auth/server';
import { db, users } from '@repo/db';
import { eq } from 'drizzle-orm';

export interface RequestUser {
  id: string;
  supabaseAuthId: string;
  walletAddress: string;
  owsWalletName: string;
}

declare module 'fastify' {
  interface FastifyRequest {
    user: RequestUser | null;
  }
}

async function authPluginFn(app: FastifyInstance) {
  app.decorateRequest('user', null);

  app.addHook('onRequest', async (request: FastifyRequest) => {
    if (
      request.url === '/health' ||
      request.url.startsWith('/webhooks/') ||
      request.url === '/auth/session' ||
      request.url.startsWith('/internal/') ||
      request.url.startsWith('/onboarding/')
    ) {
      return;
    }

    if (process.env.E2E_BYPASS_AUTH === '1') {
      const testUserId = request.headers['x-e2e-user-id'] as string | undefined;
      if (testUserId) {
        const [user] = await db
          .select()
          .from(users)
          .where(eq(users.id, testUserId))
          .limit(1);
        if (user) {
          request.user = {
            id: user.id,
            supabaseAuthId: user.supabaseAuthId,
            walletAddress: user.walletAddress,
            owsWalletName: user.owsWalletName,
          };
        }
      }
      return;
    }

    try {
      const { userId: supabaseAuthId } = await verifySupabaseToken(
        request.headers.authorization
      );

      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.supabaseAuthId, supabaseAuthId))
        .limit(1);

      if (user) {
        request.user = {
          id: user.id,
          supabaseAuthId: user.supabaseAuthId,
          walletAddress: user.walletAddress,
          owsWalletName: user.owsWalletName,
        };
      }
    } catch {
      // Auth failed — request.user stays null
    }
  });
}

export const authPlugin = fp(authPluginFn);
