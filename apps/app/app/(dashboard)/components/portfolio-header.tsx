'use client';

import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { Card, CardContent } from '@repo/design-system/components/ui/card';
import { Badge } from '@repo/design-system/components/ui/badge';
import { Skeleton } from '@repo/design-system/components/ui/skeleton';
import { cn } from '@repo/design-system/lib/utils';
import { usePortfolio } from '../../../lib/hooks';
import { formatUsd, formatPct } from '../../../lib/formatters';

function PnlIndicator({ value, label }: { value: number; label: string }) {
  const isPositive = value > 0;
  const isNeutral = value === 0;

  return (
    <div className="flex flex-col gap-1">
      <span className="text-muted-foreground text-xs">{label}</span>
      <span
        className={cn(
          'font-medium text-sm',
          isPositive && 'text-green-500',
          !isPositive && !isNeutral && 'text-red-500',
          isNeutral && 'text-muted-foreground'
        )}
      >
        {formatPct(value)}
      </span>
    </div>
  );
}

export function PortfolioHeader() {
  const { data, loading } = usePortfolio();

  if (loading || !data) {
    return (
      <Card>
        <CardContent className="flex flex-col gap-4 p-6">
          <Skeleton className="h-10 w-48" />
          <div className="flex gap-6">
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-8 w-20" />
          </div>
        </CardContent>
      </Card>
    );
  }

  const isPositive = data.dailyPnl > 0;

  return (
    <Card>
      <CardContent className="flex flex-col gap-4 p-6">
        <div className="flex items-center justify-between">
          <div className="flex flex-col gap-1">
            <span className="text-muted-foreground text-sm">Portfolio Value</span>
            <div className="flex items-center gap-3">
              <span className="font-bold text-3xl tracking-tight">
                {formatUsd(data.totalValueUsdc)}
              </span>
              <div
                className={cn(
                  'flex items-center gap-1 rounded-md px-2 py-1 text-sm',
                  isPositive
                    ? 'bg-green-500/10 text-green-500'
                    : data.dailyPnl < 0
                      ? 'bg-red-500/10 text-red-500'
                      : 'bg-muted text-muted-foreground'
                )}
              >
                {isPositive ? (
                  <TrendingUp className="h-4 w-4" />
                ) : data.dailyPnl < 0 ? (
                  <TrendingDown className="h-4 w-4" />
                ) : (
                  <Minus className="h-4 w-4" />
                )}
                <span>{formatUsd(Math.abs(data.dailyPnl))}</span>
              </div>
            </div>
          </div>
          {data.activeStrategyName && (
            <Badge variant="secondary">{data.activeStrategyName}</Badge>
          )}
        </div>
        <div className="flex gap-6">
          <PnlIndicator value={data.dailyPnlPct} label="24h" />
          <PnlIndicator value={data.weeklyPnlPct} label="7d" />
          <PnlIndicator value={data.monthlyPnlPct} label="30d" />
        </div>
      </CardContent>
    </Card>
  );
}
