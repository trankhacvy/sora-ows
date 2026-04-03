import type { FastifyInstance } from 'fastify';

export async function webhookRoutes(app: FastifyInstance) {
  app.post('/helius', async (_request, reply) => {
    return reply.send({ status: 'not_implemented' });
  });
}
