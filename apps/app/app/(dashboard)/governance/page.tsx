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
import { formatTimeAgo } from '../../../lib/formatters';

interface AuditEntry {
  timestamp: string;
  token: string;
  operation: string;
  details: string;
  chain_id: string;
  thesisHash: string | null;
  onChainTxSignature: string | null;
  compositeScore: number | null;
}

interface AuditResponse {
  entries: AuditEntry[];
  summary: { total: number; approved: number; denied: number };
}

export default function GovernancePage() {
  const { data, loading } = useAuthFetch<AuditResponse>('/governance/audit-log');

  const entries = data?.entries ?? [];
  const summary = data?.summary ?? { total: 0, approved: 0, denied: 0 };

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="font-bold text-2xl">Governance</h1>
        <p className="text-muted-foreground text-sm">
          Every signal decision — approved trades and rejected tokens with reasons.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Decisions</CardDescription>
            <CardTitle className="text-3xl">{summary.total}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Approved</CardDescription>
            <CardTitle className="text-3xl text-green-500">
              {summary.approved}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Rejected</CardDescription>
            <CardTitle className="text-3xl text-red-500">
              {summary.denied}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Shield className="h-4 w-4" />
            Decision Log
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-muted-foreground text-sm">Loading...</p>
          ) : entries.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No decisions yet. Start the agent to see activity.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {entries.map((entry) => {
                const isDenied = entry.operation === 'policy_denied';
                return (
                  <div
                    key={`${entry.timestamp}-${entry.token}`}
                    className="flex items-center justify-between rounded-md border p-3"
                  >
                    <div className="flex items-center gap-3">
                      {isDenied ? (
                        <XCircle className="h-4 w-4 shrink-0 text-red-500" />
                      ) : (
                        <CheckCircle className="h-4 w-4 shrink-0 text-green-500" />
                      )}
                      <div>
                        <p className="font-medium text-sm">{entry.token}</p>
                        <p className="text-muted-foreground text-xs">
                          {entry.details}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {entry.compositeScore !== null && entry.compositeScore > 0 && (
                        <Badge variant="outline" className="text-xs">
                          {(entry.compositeScore * 100).toFixed(0)}%
                        </Badge>
                      )}
                      {entry.thesisHash && (
                        <Badge variant="outline" className="font-mono text-xs">
                          {entry.thesisHash.slice(0, 8)}...
                        </Badge>
                      )}
                      <span className="text-muted-foreground text-xs">
                        {formatTimeAgo(entry.timestamp)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
