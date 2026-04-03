'use client';

import { use, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useStrategy } from '../../../../lib/hooks';
import { useAuth } from '@repo/auth/hooks';
import { apiFetch } from '../../../../lib/api';
import { formatUsd, formatDate } from '../../../../lib/formatters';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@repo/design-system/components/ui/card';
import { Badge } from '@repo/design-system/components/ui/badge';
import { Button } from '@repo/design-system/components/ui/button';
import { Skeleton } from '@repo/design-system/components/ui/skeleton';
import { Separator } from '@repo/design-system/components/ui/separator';
import {
  ArrowLeft,
  Users,
  GitFork,
  Star,
  TrendingUp,
} from 'lucide-react';
import { cn } from '@repo/design-system/lib/utils';
import { BacktestModal } from '../../components/backtest-modal';

export default function StrategyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { data, loading } = useStrategy(id);
  const { getAccessToken } = useAuth();
  const router = useRouter();
  const [subscribing, setSubscribing] = useState(false);
  const [forking, setForking] = useState(false);

  async function handleSubscribe() {
    setSubscribing(true);
    try {
      const token = await getAccessToken();
      await apiFetch('/subscriptions', {
        method: 'POST',
        token: token ?? undefined,
        body: JSON.stringify({ strategyId: id }),
      });
      router.push('/portfolio');
    } catch {
      setSubscribing(false);
    }
  }

  async function handleFork() {
    setForking(true);
    try {
      const token = await getAccessToken();
      const result = await apiFetch<{ strategy: { id: string } }>(
        `/strategies/${id}/fork`,
        {
          method: 'POST',
          token: token ?? undefined,
        }
      );
      router.push(`/strategies/create?fork=${result.strategy.id}`);
    } catch {
      setForking(false);
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-6 p-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (!data?.strategy) {
    return (
      <div className="flex flex-col gap-6 p-6">
        <p className="text-muted-foreground">Strategy not found.</p>
        <Link href="/strategies" className="text-primary text-sm underline">
          Back to marketplace
        </Link>
      </div>
    );
  }

  const { strategy, snapshots } = data;

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-center gap-2">
        <Link
          href="/strategies"
          className="flex items-center gap-1 text-muted-foreground text-sm hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Marketplace
        </Link>
      </div>

      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-bold text-2xl tracking-tight">
              {strategy.name}
            </h1>
            {strategy.isOfficial && (
              <Badge variant="secondary">
                <Star className="mr-1 h-3 w-3" />
                Official
              </Badge>
            )}
          </div>
          <p className="text-muted-foreground text-sm">
            {strategy.creatorUsername
              ? `Created by ${strategy.creatorUsername}`
              : 'Sora Official'}
          </p>
        </div>
        <div className="flex gap-2">
          <BacktestModal strategyId={id} />
          <Button
            variant="outline"
            size="sm"
            onClick={handleFork}
            disabled={forking}
          >
            <GitFork className="mr-1 h-4 w-4" />
            {forking ? 'Forking...' : 'Fork'}
          </Button>
          <Button size="sm" onClick={handleSubscribe} disabled={subscribing}>
            <TrendingUp className="mr-1 h-4 w-4" />
            {subscribing
              ? 'Subscribing...'
              : strategy.monthlyFee
                ? `Subscribe ${formatUsd(strategy.monthlyFee / 100)}/mo`
                : 'Subscribe (Free)'}
          </Button>
        </div>
      </div>

      {strategy.description && (
        <p className="text-muted-foreground text-sm">{strategy.description}</p>
      )}

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-muted-foreground text-xs font-normal">
              Subscribers
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-1 font-bold text-xl">
              <Users className="h-4 w-4 text-muted-foreground" />
              {strategy.subscriberCount ?? 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-muted-foreground text-xs font-normal">
              Forks
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-1 font-bold text-xl">
              <GitFork className="h-4 w-4 text-muted-foreground" />
              {strategy.forkCount ?? 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-muted-foreground text-xs font-normal">
              Token Focus
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-1">
              {strategy.config.tokenBuckets.map((bucket) => (
                <Badge key={bucket} variant="outline" className="text-xs">
                  {bucket.replace('_', ' ')}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-muted-foreground text-xs font-normal">
              Min Confidence
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="font-bold text-xl">
              {(strategy.config.minConfidence * 100).toFixed(0)}%
            </div>
          </CardContent>
        </Card>
      </div>

      <Separator />

      <div>
        <h2 className="mb-4 font-semibold text-lg">
          Performance (90 days)
        </h2>
        {snapshots.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No performance data yet.
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            {(() => {
              const latest = snapshots[snapshots.length - 1];
              return (
                <>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-muted-foreground text-xs font-normal">
                        Total Return
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <span
                        className={cn('font-bold text-xl', (latest?.totalReturnPct ?? 0) >= 0 ? 'text-green-500' : 'text-red-500')}
                      >
                        {(latest?.totalReturnPct ?? 0) >= 0 ? '+' : ''}
                        {(latest?.totalReturnPct ?? 0).toFixed(1)}%
                      </span>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-muted-foreground text-xs font-normal">
                        Sharpe Ratio
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <span className="font-bold text-xl">
                        {(latest?.sharpeRatio ?? 0).toFixed(2)}
                      </span>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-muted-foreground text-xs font-normal">
                        Max Drawdown
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <span className="font-bold text-red-500 text-xl">
                        {((latest?.maxDrawdown ?? 0) * 100).toFixed(1)}%
                      </span>
                    </CardContent>
                  </Card>
                </>
              );
            })()}
          </div>
        )}
      </div>

      <div>
        <h2 className="mb-4 font-semibold text-lg">Strategy Config</h2>
        <Card>
          <CardContent className="pt-6">
            <dl className="grid gap-4 md:grid-cols-2">
              <div>
                <dt className="text-muted-foreground text-xs">Max Positions</dt>
                <dd className="font-medium">{strategy.config.maxPositions}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground text-xs">Max Position Size</dt>
                <dd className="font-medium">
                  {(strategy.config.maxPositionSizePct * 100).toFixed(0)}%
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground text-xs">Trending Regime</dt>
                <dd className="font-medium capitalize">
                  {strategy.config.regimeBehavior.trending}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground text-xs">Crash Regime</dt>
                <dd className="font-medium capitalize">
                  {strategy.config.regimeBehavior.crash}
                </dd>
              </div>
              {strategy.config.strategyPrompt && (
                <div className="md:col-span-2">
                  <dt className="text-muted-foreground text-xs">Strategy Prompt</dt>
                  <dd className="mt-1 rounded-md bg-muted p-3 text-sm">
                    {strategy.config.strategyPrompt}
                  </dd>
                </div>
              )}
            </dl>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
