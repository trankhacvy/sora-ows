import type { FastifyInstance } from 'fastify';
import { Queue } from 'bullmq';
import { Redis as IORedis } from 'ioredis';
import { z } from 'zod';

const redis = new IORedis(process.env.REDIS_URL!, {
  maxRetriesPerRequest: null,
});

const backtestQueue = new Queue('backtest-run', { connection: redis });

export async function backtestRoutes(app: FastifyInstance) {
  app.post('/', async (request, reply) => {
    if (!request.user) return reply.code(401).send({ error: 'unauthorized' });

    const schema = z.object({
      strategyId: z.string().uuid(),
      startDate: z.string().datetime(),
      endDate: z.string().datetime(),
      initialCapitalUsdc: z.number().min(100).max(1_000_000),
    });

    const parsed = schema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'invalid_body', details: parsed.error.issues });
    }

    const job = await backtestQueue.add('backtest', {
      ...parsed.data,
      userId: request.user.id,
    });

    return reply.send({ jobId: job.id });
  });

  app.get<{ Params: { jobId: string } }>(
    '/:jobId',
    async (request, reply) => {
      if (!request.user)
        return reply.code(401).send({ error: 'unauthorized' });

      const job = await backtestQueue.getJob(request.params.jobId);
      if (!job) return reply.code(404).send({ error: 'not_found' });
      if (job.data.userId !== request.user.id)
        return reply.code(403).send({ error: 'forbidden' });

      const state = await job.getState();
      if (state === 'completed') {
        return reply.send({ status: 'completed', result: job.returnvalue });
      }
      if (state === 'failed') {
        return reply.send({ status: 'failed', error: job.failedReason });
      }
      return reply.send({ status: state, progress: job.progress });
    }
  );
}
