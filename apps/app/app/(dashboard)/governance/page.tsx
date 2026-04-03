'use client';

import { useAuthFetch } from '../../../lib/hooks';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@repo/design-system/components/ui/card';
import { Badge } from '@repo/design-system/components/ui/badge';
import { Shield, CheckCircle, XCircle } from 'lucide-react';
import { formatDate } from '../../../lib/formatters';

interface AuditEntry {
  timestamp: string;
  wallet_id: string;
  operation: string;
  chain_id?: string;
  details?: string;
}

export default function GovernancePage() {
  const { data, loading } = useAuthFetch<{ entries: AuditEntry[] }>(
    '/governance/audit-log'
  );

  const entries = data?.entries ?? [];
  const denials = entries.filter((e) => e.operation === 'policy_denied');
  const signs = entries.filter((e) => e.operation === 'broadcast_transaction');

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="font-bold text-2xl">Governance</h1>
        <p className="text-muted-foreground text-sm">
          OWS audit log — every signing attempt, approved and denied.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Sign Attempts</CardDescription>
            <CardTitle className="text-3xl">{entries.length}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Approved</CardDescription>
            <CardTitle className="text-3xl text-green-500">
              {signs.length}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Denied by Policy</CardDescription>
            <CardTitle className="text-3xl text-red-500">
              {denials.length}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Shield className="h-4 w-4" />
            Audit Log
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-muted-foreground text-sm">Loading...</p>
          ) : entries.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No audit entries yet. Start the agent to see activity.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {[...entries].reverse().map((entry, i) => (
                <div
                  key={`${entry.timestamp}-${i}`}
                  className="flex items-center justify-between rounded-md border p-3"
                >
                  <div className="flex items-center gap-3">
                    {entry.operation === 'policy_denied' ? (
                      <XCircle className="h-4 w-4 text-red-500" />
                    ) : (
                      <CheckCircle className="h-4 w-4 text-green-500" />
                    )}
                    <div>
                      <p className="font-medium text-sm">{entry.operation}</p>
                      {entry.details && (
                        <p className="text-muted-foreground text-xs">
                          {entry.details}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {entry.chain_id && (
                      <Badge variant="outline" className="text-xs">
                        {entry.chain_id}
                      </Badge>
                    )}
                    <span className="text-muted-foreground text-xs">
                      {formatDate(entry.timestamp)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
