'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { useAuth } from '@repo/auth/hooks';
import { apiFetch } from '../../../lib/api';
import { formatUsd, formatPct, formatNumber } from '../../../lib/formatters';
import type { BacktestResult, BacktestStatus } from '../../../lib/types';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@repo/design-system/components/ui/dialog';
import { Button } from '@repo/design-system/components/ui/button';
import { Input } from '@repo/design-system/components/ui/input';
import { Label } from '@repo/design-system/components/ui/label';
import { Progress } from '@repo/design-system/components/ui/progress';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@repo/design-system/components/ui/card';
import { Badge } from '@repo/design-system/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@repo/design-system/components/ui/table';
import { cn } from '@repo/design-system/lib/utils';
import { FlaskConical, TrendingUp, TrendingDown } from 'lucide-react';

interface BacktestModalProps {
  strategyId: string;
}

export function BacktestModal({ strategyId }: BacktestModalProps) {
  const { getAccessToken } = useAuth();
  const [open, setOpen] = useState(false);
  const [startDate, setStartDate] = useState(
    () => {
      const d = new Date();
      d.setMonth(d.getMonth() - 6);
      return d.toISOString().split('T')[0]!;
    }
  );
  const [endDate, setEndDate] = useState(
    () => new Date().toISOString().split('T')[0]!
  );
  const [initialCapital, setInitialCapital] = useState(10000);
  const [status, setStatus] = useState<'idle' | 'running' | 'completed' | 'failed'>('idle');
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<BacktestResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const cleanup = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  useEffect(() => cleanup, [cleanup]);

  async function handleRun() {
    setStatus('running');
    setProgress(0);
    setResult(null);
    setError(null);

    try {
      const token = await getAccessToken();
      const { jobId } = await apiFetch<{ jobId: string }>('/backtest', {
        method: 'POST',
        token: token ?? undefined,
        body: JSON.stringify({
          strategyId,
          startDate: new Date(startDate).toISOString(),
          endDate: new Date(endDate).toISOString(),
          initialCapitalUsdc: initialCapital,
        }),
      });

      pollRef.current = setInterval(async () => {
        try {
          const pollToken = await getAccessToken();
          const res = await apiFetch<BacktestStatus>(`/backtest/${jobId}`, {
            token: pollToken ?? undefined,
          });

          if (res.status === 'completed' && res.result) {
            setResult(res.result);
            setStatus('completed');
            setProgress(100);
            cleanup();
          } else if (res.status === 'failed') {
            setError(res.error ?? 'Backtest failed');
            setStatus('failed');
            cleanup();
          } else {
            setProgress(typeof res.progress === 'number' ? res.progress : 0);
          }
        } catch {
          setError('Failed to poll backtest status');
          setStatus('failed');
          cleanup();
        }
      }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start backtest');
      setStatus('failed');
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) cleanup(); }}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <FlaskConical className="mr-1 h-4 w-4" />
          Backtest
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Backtest Strategy</DialogTitle>
        </DialogHeader>

        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-3 gap-4">
            <div>
              <Label htmlFor="start-date">Start Date</Label>
              <Input
                id="start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                disabled={status === 'running'}
              />
            </div>
            <div>
              <Label htmlFor="end-date">End Date</Label>
              <Input
                id="end-date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                disabled={status === 'running'}
              />
            </div>
            <div>
              <Label htmlFor="capital">Initial Capital ($)</Label>
              <Input
                id="capital"
                type="number"
                min={100}
                max={1000000}
                value={initialCapital}
                onChange={(e) => setInitialCapital(Number(e.target.value))}
                disabled={status === 'running'}
              />
            </div>
          </div>

          <Button onClick={handleRun} disabled={status === 'running'}>
            {status === 'running' ? 'Running...' : 'Run Backtest'}
          </Button>

          {status === 'running' && (
            <div className="space-y-2">
              <Progress value={progress} />
              <p className="text-center text-muted-foreground text-sm">
                {progress}% complete
              </p>
            </div>
          )}

          {error && (
            <p className="text-red-500 text-sm">{error}</p>
          )}

          {result && (
            <div className="space-y-4">
              <div className="grid gap-4 md:grid-cols-3">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-muted-foreground text-xs font-normal">
                      Total Return
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <span className={cn('font-bold text-xl', result.totalReturnPct >= 0 ? 'text-green-500' : 'text-red-500')}>
                      {formatPct(result.totalReturnPct)}
                    </span>
                    <p className="text-muted-foreground text-xs">
                      {formatUsd(result.totalReturn)}
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-muted-foreground text-xs font-normal">
                      Win Rate
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <span className="font-bold text-xl">
                      {(result.winRate * 100).toFixed(1)}%
                    </span>
                    <p className="text-muted-foreground text-xs">
                      {result.tradeCount} trades
                    </p>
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
                      {formatNumber(result.sharpeRatio)}
                    </span>
                  </CardContent>
                </Card>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-muted-foreground text-xs font-normal">
                      Max Drawdown
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <span className="font-bold text-red-500 text-xl">
                      {(result.maxDrawdown * 100).toFixed(1)}%
                    </span>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-muted-foreground text-xs font-normal">
                      Benchmarks
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex gap-3">
                      <Badge variant="outline" className={cn(result.benchmarks.solReturn >= 0 ? 'text-green-500' : 'text-red-500')}>
                        SOL {formatPct(result.benchmarks.solReturn)}
                      </Badge>
                      <Badge variant="outline" className={cn(result.benchmarks.btcReturn >= 0 ? 'text-green-500' : 'text-red-500')}>
                        BTC {formatPct(result.benchmarks.btcReturn)}
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {result.trades.length > 0 && (
                <div>
                  <h3 className="mb-2 font-semibold text-sm">
                    Recent Trades ({result.tradeCount} total)
                  </h3>
                  <div className="max-h-60 overflow-y-auto rounded-md border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead>Token</TableHead>
                          <TableHead>Entry</TableHead>
                          <TableHead>Exit</TableHead>
                          <TableHead className="text-right">PnL</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {result.trades.slice(0, 20).map((trade, i) => (
                          <TableRow key={`${trade.date}-${i}`}>
                            <TableCell className="text-xs">{trade.date}</TableCell>
                            <TableCell>
                              <div className="flex items-center gap-1">
                                {trade.direction === 'buy' ? (
                                  <TrendingUp className="h-3 w-3 text-green-500" />
                                ) : (
                                  <TrendingDown className="h-3 w-3 text-red-500" />
                                )}
                                {trade.token}
                              </div>
                            </TableCell>
                            <TableCell className="text-xs">{formatUsd(trade.entryPrice, true)}</TableCell>
                            <TableCell className="text-xs">{formatUsd(trade.exitPrice, true)}</TableCell>
                            <TableCell className={cn('text-right text-xs font-medium', trade.pnl >= 0 ? 'text-green-500' : 'text-red-500')}>
                              {formatUsd(trade.pnl)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
