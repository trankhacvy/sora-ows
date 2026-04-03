'use client';

import { useEffect, useState, useCallback } from 'react';
import { useSubscriptions } from '../../../lib/hooks';
import { subscribeToSignals, type SignalLogPayload } from '../../../lib/realtime';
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
import { cn } from '@repo/design-system/lib/utils';
import {
  TrendingUp,
  TrendingDown,
  Activity,
  Radio,
  Zap,
} from 'lucide-react';

type FeedFilter = 'all' | 'buy' | 'sell';

export default function FeedPage() {
  const { data: subData, loading: subLoading } = useSubscriptions();
  const [signals, setSignals] = useState<SignalLogPayload[]>([]);
  const [filter, setFilter] = useState<FeedFilter>('all');
  const [connected, setConnected] = useState(false);

  const strategyIds = subData?.subscriptions
    ?.filter((s) => s.status === 'active')
    .map((s) => s.strategyId) ?? [];

  const handleSignal = useCallback((signal: SignalLogPayload) => {
    setSignals((prev) => [signal, ...prev].slice(0, 200));
  }, []);

  useEffect(() => {
    if (strategyIds.length === 0) return;

    const channel = subscribeToSignals(strategyIds, handleSignal);
    setConnected(true);

    return () => {
      channel.unsubscribe();
      setConnected(false);
    };
  }, [strategyIds.join(','), handleSignal]);

  const filtered = signals.filter((s) => {
    if (filter === 'all') return true;
    return s.direction === filter;
  });

  if (subLoading) {
    return (
      <div className="flex flex-col gap-8">
        <Skeleton className="h-8 w-32" />
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1>Feed</h1>
          <Badge variant={connected ? 'default' : 'secondary'} className="gap-1">
            <Radio className={cn('h-3 w-3', connected && 'animate-pulse')} />
            {connected ? 'Live' : 'Disconnected'}
          </Badge>
        </div>
        <Tabs value={filter} onValueChange={(v) => setFilter(v as FeedFilter)}>
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="buy">
              <TrendingUp className="mr-1 h-3 w-3" />
              Buys
            </TabsTrigger>
            <TabsTrigger value="sell">
              <TrendingDown className="mr-1 h-3 w-3" />
              Sells
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {strategyIds.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12">
            <Activity className="h-8 w-8 text-muted-foreground" />
            <p className="text-muted-foreground text-sm">
              Subscribe to a strategy to see live signals here.
            </p>
          </CardContent>
        </Card>
      )}

      {strategyIds.length > 0 && filtered.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12">
            <Zap className="h-8 w-8 text-muted-foreground" />
            <p className="text-muted-foreground text-sm">
              Waiting for new signals...
            </p>
            <p className="text-muted-foreground text-xs">
              Signals will appear here in real-time as the AI analyzes tokens.
            </p>
          </CardContent>
        </Card>
      )}

      <div className="space-y-3">
        {filtered.map((signal) => (
          <Card key={signal.id}>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Badge
                    variant={signal.direction === 'buy' ? 'default' : 'destructive'}
                    className="gap-1"
                  >
                    {signal.direction === 'buy' ? (
                      <TrendingUp className="h-3 w-3" />
                    ) : (
                      <TrendingDown className="h-3 w-3" />
                    )}
                    {signal.direction.toUpperCase()}
                  </Badge>
                  <span className="font-bold text-lg">{signal.token}</span>
                </div>
                <span className="text-muted-foreground text-xs">
                  {signal.createdAt ? formatTimeAgo(signal.createdAt) : 'just now'}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <p className="text-muted-foreground text-xs">Confidence</p>
                  <p className="font-semibold">
                    {(signal.confidence * 100).toFixed(0)}%
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs">Composite Score</p>
                  <p className="font-semibold">
                    {signal.compositeScore.toFixed(2)}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs">Regime</p>
                  <p className="font-semibold capitalize">
                    {signal.regime?.replace('_', ' ') ?? '—'}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
