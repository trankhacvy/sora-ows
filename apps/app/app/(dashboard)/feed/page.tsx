'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@repo/auth/hooks';
import { apiFetch } from '../../../lib/api';
import { formatTimeAgo } from '../../../lib/formatters';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@repo/design-system/components/ui/card';
import { Badge } from '@repo/design-system/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@repo/design-system/components/ui/tabs';
import { Skeleton } from '@repo/design-system/components/ui/skeleton';
import {
  TrendingUp,
  TrendingDown,
  Activity,
} from 'lucide-react';

type FeedFilter = 'all' | 'buy' | 'sell';

interface SignalEntry {
  id: string;
  token: string;
  tokenAddress: string;
  direction: 'buy' | 'sell';
  confidence: number;
  compositeScore: number;
  technicalScore: number | null;
  onChainScore: number | null;
  sentimentScore: number | null;
  regime: string | null;
  createdAt: string;
}

export default function FeedPage() {
  const { getAccessToken, authenticated } = useAuth();
  const [signals, setSignals] = useState<SignalEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FeedFilter>('all');

  useEffect(() => {
    if (!authenticated) return;

    (async () => {
      try {
        const token = await getAccessToken();
        const { signals: data } = await apiFetch<{ signals: SignalEntry[] }>('/signals', {
          token: token ?? undefined,
        });
        setSignals(data);
      } catch {
        // silently fail
      } finally {
        setLoading(false);
      }
    })();
  }, [authenticated, getAccessToken]);

  const filtered = signals.filter((s) => {
    if (filter === 'all') return true;
    return s.direction === filter;
  });

  const approved = signals.filter((s) => !s.regime?.startsWith('rejected'));
  const rejected = signals.filter((s) => s.regime?.startsWith('rejected'));

  if (loading) {
    return (
      <div className="flex flex-col gap-8">
        <Skeleton className="h-8 w-32" />
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={`skeleton-${i.toString()}`} className="h-24" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1>Signal Feed</h1>
          <Badge variant="secondary" className="gap-1">
            {signals.length} signals
          </Badge>
        </div>
        <Tabs value={filter} onValueChange={(v) => setFilter(v as FeedFilter)}>
          <TabsList>
            <TabsTrigger value="all">All ({signals.length})</TabsTrigger>
            <TabsTrigger value="buy">
              <TrendingUp className="mr-1 h-3 w-3" />
              Approved ({approved.length})
            </TabsTrigger>
            <TabsTrigger value="sell">
              <TrendingDown className="mr-1 h-3 w-3" />
              Rejected ({rejected.length})
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {filtered.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12">
            <Activity className="h-8 w-8 text-muted-foreground" />
            <p className="text-muted-foreground text-sm">
              No signals yet. Start the agent to begin scanning.
            </p>
          </CardContent>
        </Card>
      )}

      <div className="space-y-3">
        {filtered.map((signal) => {
          const isRejected = signal.regime?.startsWith('rejected');
          const rejectionReason = isRejected
            ? signal.regime?.replace('rejected:', '').replace(/_/g, ' ')
            : null;

          return (
            <Card key={signal.id}>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={isRejected ? 'destructive' : 'default'}
                      className="gap-1"
                    >
                      {isRejected ? (
                        <TrendingDown className="h-3 w-3" />
                      ) : (
                        <TrendingUp className="h-3 w-3" />
                      )}
                      {isRejected ? 'REJECTED' : signal.direction.toUpperCase()}
                    </Badge>
                    <span className="font-bold text-lg">{signal.token}</span>
                  </div>
                  <span className="text-muted-foreground text-xs">
                    {signal.createdAt ? formatTimeAgo(signal.createdAt) : 'just now'}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-4 gap-4">
                  <div>
                    <p className="text-muted-foreground text-xs">Composite</p>
                    <p className="font-semibold">
                      {(signal.compositeScore * 100).toFixed(0)}%
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground text-xs">Technical</p>
                    <p className="font-semibold">
                      {signal.technicalScore !== null
                        ? `${(signal.technicalScore * 100).toFixed(0)}%`
                        : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground text-xs">On-Chain</p>
                    <p className="font-semibold">
                      {signal.onChainScore !== null
                        ? `${(signal.onChainScore * 100).toFixed(0)}%`
                        : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground text-xs">Status</p>
                    <p className="font-semibold capitalize">
                      {rejectionReason ?? signal.regime?.replace('_', ' ') ?? 'approved'}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
