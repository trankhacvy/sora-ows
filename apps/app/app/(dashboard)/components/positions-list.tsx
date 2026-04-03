'use client';

import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@repo/design-system/components/ui/card';
import { Badge } from '@repo/design-system/components/ui/badge';
import { Skeleton } from '@repo/design-system/components/ui/skeleton';
import { cn } from '@repo/design-system/lib/utils';
import { usePositions } from '../../../lib/hooks';
import { formatUsd, formatTimeAgo } from '../../../lib/formatters';
import type { PositionWithDiary } from '../../../lib/types';

function PositionRow({ position }: { position: PositionWithDiary }) {
  const pnl = position.unrealizedPnl ?? (position.realizedPnl ? Number.parseFloat(position.realizedPnl) : 0);
  const pnlPct = position.unrealizedPnlPct ?? 0;
  const isPositive = pnl >= 0;

  return (
    <Link
      href={`/positions/${position.id}`}
      className="flex items-center justify-between rounded-lg border p-4 transition-colors hover:bg-muted/50"
    >
      <div className="flex items-center gap-4">
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <span className="font-medium">{position.token}</span>
            <Badge variant={position.status === 'open' ? 'default' : 'secondary'} className="text-[10px]">
              {position.status}
            </Badge>
          </div>
          <span className="text-muted-foreground text-xs">
            Entry: {formatUsd(position.entryPrice)} · Size: {formatUsd(position.sizeUsdc)}
          </span>
        </div>
      </div>
      <div className="flex items-center gap-6">
        <div className="flex flex-col items-end gap-0.5">
          <span
            className={cn(
              'font-medium text-sm',
              isPositive ? 'text-green-500' : 'text-red-500'
            )}
          >
            {isPositive ? '+' : ''}{formatUsd(pnl)}
          </span>
          <span
            className={cn(
              'text-xs',
              isPositive ? 'text-green-500' : 'text-red-500'
            )}
          >
            {isPositive ? '+' : ''}{pnlPct.toFixed(2)}%
          </span>
        </div>
        <span className="text-muted-foreground text-xs">{formatTimeAgo(position.openedAt)}</span>
        <ExternalLink className="h-4 w-4 text-muted-foreground" />
      </div>
    </Link>
  );
}

export function PositionsList() {
  const { data, loading } = usePositions();

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">Open Positions</CardTitle>
          <Link href="/positions" className="text-muted-foreground text-sm hover:underline">
            View all
          </Link>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {loading && (
          <>
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </>
        )}
        {!loading && (!data?.positions || data.positions.length === 0) && (
          <p className="py-8 text-center text-muted-foreground text-sm">
            No open positions. The agent will open positions when it finds opportunities.
          </p>
        )}
        {data?.positions?.filter((p) => p.status === 'open').map((position) => (
          <PositionRow key={position.id} position={position} />
        ))}
      </CardContent>
    </Card>
  );
}
