import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { createCopilotAgent } from '@repo/ai/agents/copilot';

const chatBody = z.object({
  message: z.string().min(1).max(4000),
  threadId: z.string().optional(),
});

export async function chatRoutes(app: FastifyInstance) {
  app.post('/', async (request, reply) => {
    if (!request.user) return reply.code(401).send({ error: 'unauthorized' });

    const body = chatBody.parse(request.body);
    const databaseUrl = process.env.DATABASE_URL;

    if (!databaseUrl) {
      return reply.code(500).send({ error: 'database not configured' });
    }

    const agent = createCopilotAgent(databaseUrl, request.user.id);
    const threadId = body.threadId ?? request.user.id;

    const result = await agent.stream(body.message, {
      memory: {
        thread: threadId,
        resource: request.user.id,
      },
    });

    const origin = request.headers.origin ?? 'http://localhost:3000';
    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Credentials': 'true',
    });

    const textStream = result.textStream;

    try {
      for await (const chunk of textStream) {
        reply.raw.write(`data: ${JSON.stringify({ text: chunk })}\n\n`);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Stream error';
      reply.raw.write(`data: ${JSON.stringify({ error: message })}\n\n`);
    }

    reply.raw.write('data: [DONE]\n\n');
    reply.raw.end();
  });
}
