'use client';

import { useState } from 'react';
import { usePerformance } from '../../../lib/hooks';
import { formatUsd, formatPct, formatNumber, formatDate } from '../../../lib/formatters';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@repo/design-system/components/ui/card';
import { Button } from '@repo/design-system/components/ui/button';
import { Skeleton } from '@repo/design-system/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@repo/design-system/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@repo/design-system/components/ui/tabs';
import { Progress } from '@repo/design-system/components/ui/progress';
import { cn } from '@repo/design-system/lib/utils';
import {
  TrendingUp,
  TrendingDown,
  BarChart3,
  Target,
  Activity,
  Trophy,
} from 'lucide-react';

const RANGES = [
  { label: '7d', value: '7' },
  { label: '30d', value: '30' },
  { label: '90d', value: '90' },
  { label: 'All', value: '365' },
] as const;

export default function PerformancePage() {
  const [range, setRange] = useState('90');
  const { data, loading } = usePerformance(range);

  if (loading) {
    return (
      <div className="flex flex-col gap-8">
        <Skeleton className="h-8 w-48" />
        <div className="grid gap-4 md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex flex-col gap-8">
        <h1>Performance</h1>
        <p className="text-muted-foreground">No performance data available yet.</p>
      </div>
    );
  }

  const { stats, snapshots, closedPositions, confidenceCalibration } = data;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <h1>Performance</h1>
        <Tabs value={range} onValueChange={setRange}>
          <TabsList>
            {RANGES.map((r) => (
              <TabsTrigger key={r.value} value={r.value}>
                {r.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-muted-foreground text-xs font-normal">
              Total Return
            </CardTitle>
            {stats.totalReturnPct >= 0 ? (
              <TrendingUp className="h-4 w-4 text-green-500" />
            ) : (
              <TrendingDown className="h-4 w-4 text-red-500" />
            )}
          </CardHeader>
          <CardContent>
            <span className={cn('font-bold text-2xl', stats.totalReturnPct >= 0 ? 'text-green-500' : 'text-red-500')}>
              {formatPct(stats.totalReturnPct)}
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-muted-foreground text-xs font-normal">
              Win Rate
            </CardTitle>
            <Trophy className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <span className="font-bold text-2xl">
              {(stats.winRate * 100).toFixed(1)}%
            </span>
            <p className="text-muted-foreground text-xs">{stats.totalTrades} total trades</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-muted-foreground text-xs font-normal">
              Sharpe Ratio
            </CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <span className="font-bold text-2xl">
              {formatNumber(stats.sharpeRatio)}
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-muted-foreground text-xs font-normal">
              Max Drawdown
            </CardTitle>
            <Activity className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <span className="font-bold text-red-500 text-2xl">
              {(stats.maxDrawdown * 100).toFixed(1)}%
            </span>
          </CardContent>
        </Card>
      </div>

      {snapshots.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Portfolio Value Over Time</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex h-48 items-end gap-px">
              {(() => {
                const values = snapshots.map((s) => Number(s.portfolioValueUsdc ?? 0));
                const maxVal = Math.max(...values, 1);
                const minVal = Math.min(...values, 0);
                const range = maxVal - minVal || 1;

                return snapshots.map((snapshot, i) => {
                  const value = Number(snapshot.portfolioValueUsdc ?? 0);
                  const height = ((value - minVal) / range) * 100;
                  const isPositive = (snapshot.totalReturnPct ?? 0) >= 0;

                  return (
                    <div
                      key={snapshot.id}
                      className={cn(
                        'flex-1 min-w-[2px] rounded-t-sm transition-colors',
                        isPositive ? 'bg-green-500/70 hover:bg-green-500' : 'bg-red-500/70 hover:bg-red-500'
                      )}
                      style={{ height: `${Math.max(height, 2)}%` }}
                      title={`${snapshot.snapshotDate}: ${formatUsd(value)}`}
                    />
                  );
                });
              })()}
            </div>
            <div className="mt-2 flex justify-between text-muted-foreground text-xs">
              <span>{snapshots[0]?.snapshotDate}</span>
              <span>{snapshots[snapshots.length - 1]?.snapshotDate}</span>
            </div>
          </CardContent>
        </Card>
      )}

      {confidenceCalibration.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Target className="h-4 w-4" />
              Confidence Calibration
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-4 text-muted-foreground text-xs">
              Did signals at X% confidence actually win X% of the time?
            </p>
            <div className="space-y-3">
              {confidenceCalibration.map((bucket) => {
                const actualWinRate = bucket.totalTrades > 0
                  ? (bucket.wins / bucket.totalTrades) * 100
                  : 0;
                return (
                  <div key={bucket.bucket} className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span>{bucket.bucket}</span>
                      <span className="text-muted-foreground">
                        {bucket.wins}/{bucket.totalTrades} wins ({actualWinRate.toFixed(0)}%)
                      </span>
                    </div>
                    <Progress value={actualWinRate} className="h-2" />
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {closedPositions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Position History</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="max-h-96 overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Token</TableHead>
                    <TableHead>Entry</TableHead>
                    <TableHead>Exit</TableHead>
                    <TableHead>Size</TableHead>
                    <TableHead>Confidence</TableHead>
                    <TableHead className="text-right">PnL</TableHead>
                    <TableHead>Closed</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {closedPositions.map((pos) => {
                    const pnl = Number(pos.realizedPnl ?? 0);
                    return (
                      <TableRow key={pos.id}>
                        <TableCell className="font-medium">{pos.token}</TableCell>
                        <TableCell className="text-xs">{formatUsd(pos.entryPrice, true)}</TableCell>
                        <TableCell className="text-xs">{formatUsd(pos.exitPrice, true)}</TableCell>
                        <TableCell className="text-xs">{formatUsd(pos.sizeUsdc)}</TableCell>
                        <TableCell className="text-xs">
                          {pos.confidence !== null ? `${(pos.confidence * 100).toFixed(0)}%` : '—'}
                        </TableCell>
                        <TableCell className={cn('text-right text-xs font-medium', pnl >= 0 ? 'text-green-500' : 'text-red-500')}>
                          {formatUsd(pnl)}
                        </TableCell>
                        <TableCell className="text-xs">
                          {pos.closedAt ? formatDate(pos.closedAt) : '—'}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
