import type { FastifyInstance } from 'fastify';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

const AUDIT_LOG_PATH = join(homedir(), '.ows', 'logs', 'audit.jsonl');

interface AuditEntry {
  timestamp: string;
  wallet_id: string;
  operation: string;
  chain_id?: string;
  details?: string;
}

export async function governanceRoutes(app: FastifyInstance) {
  app.get('/audit-log', async (request, reply) => {
    if (!request.user) return reply.code(401).send({ error: 'unauthorized' });

    if (!existsSync(AUDIT_LOG_PATH)) {
      return reply.send({ entries: [] });
    }

    const raw = readFileSync(AUDIT_LOG_PATH, 'utf-8');
    const entries: AuditEntry[] = raw
      .trim()
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        try {
          return JSON.parse(line) as AuditEntry;
        } catch {
          return null;
        }
      })
      .filter((e): e is AuditEntry => e !== null)
      .slice(-200);

    return reply.send({ entries });
  });
}
