'use client';

import { use } from 'react';
import Link from 'next/link';
import { ArrowLeft, ExternalLink, MessageSquare } from 'lucide-react';
import { Button } from '@repo/design-system/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@repo/design-system/components/ui/card';
import { Badge } from '@repo/design-system/components/ui/badge';
import { Progress } from '@repo/design-system/components/ui/progress';
import { Separator } from '@repo/design-system/components/ui/separator';
import { Skeleton } from '@repo/design-system/components/ui/skeleton';
import { cn } from '@repo/design-system/lib/utils';
import { usePosition } from '../../../../lib/hooks';
import { formatUsd } from '../../../../lib/formatters';
import type { TpLevel, Order } from '../../../../lib/types';

function ConfidenceMeter({ confidence }: { confidence: number }) {
  const pct = Math.round(confidence * 100);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground text-xs">Confidence</span>
        <span className="font-medium text-sm">{pct}%</span>
      </div>
      <Progress value={pct} className="h-2" />
    </div>
  );
}

function TpSlLadder({ tpLevels, slLevel, entryPrice }: { tpLevels: TpLevel[]; slLevel: { price: number; pctLoss: number }; entryPrice: number }) {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="font-medium text-sm">TP/SL Ladder</h3>
      <div className="flex flex-col gap-2">
        {tpLevels.map((tp, i) => (
          <div key={`tp-${tp.pctGain}`} className="flex items-center justify-between rounded-md bg-green-500/10 px-3 py-2 text-sm">
            <span className="text-green-600">TP{i + 1}: +{(tp.pctGain * 100).toFixed(0)}%</span>
            <span className="text-muted-foreground">
              {formatUsd(tp.price, true)} · Sell {(tp.sellPct * 100).toFixed(0)}%
            </span>
            {tp.hit && <Badge variant="outline" className="ml-2 text-[10px] text-green-500">Hit</Badge>}
          </div>
        ))}
        <div className="flex items-center justify-between rounded-md bg-red-500/10 px-3 py-2 text-sm">
          <span className="text-red-500">SL: -{(slLevel.pctLoss * 100).toFixed(0)}%</span>
          <span className="text-muted-foreground">{formatUsd(slLevel.price, true)}</span>
        </div>
      </div>
    </div>
  );
}

function OrdersTable({ orders }: { orders: Order[] }) {
  if (orders.length === 0) return null;

  return (
    <div className="flex flex-col gap-3">
      <h3 className="font-medium text-sm">Orders</h3>
      <div className="flex flex-col gap-1">
        {orders.map((order) => (
          <div key={order.id} className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
            <div className="flex items-center gap-2">
              <Badge
                variant={order.status === 'triggered' ? 'default' : 'outline'}
                className="text-[10px]"
              >
                {order.type.replace('_', ' ')}
              </Badge>
              <span className="text-muted-foreground">{formatUsd(order.triggerPrice, true)}</span>
            </div>
            <Badge variant="secondary" className="text-[10px]">{order.status}</Badge>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function PositionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, loading } = usePosition(id);

  if (loading) {
    return (
      <div className="flex flex-col gap-8">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex flex-col items-center gap-4">
        <p className="text-muted-foreground">Position not found.</p>
        <Link href="/positions">
          <Button variant="outline" size="sm">
            <ArrowLeft className="mr-1 h-4 w-4" />
            Back to positions
          </Button>
        </Link>
      </div>
    );
  }

  const entryPrice = data.entryPrice ? Number.parseFloat(data.entryPrice) : 0;
  const diary = data.tradeDiary;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center gap-4">
        <Link href="/positions">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="mr-1 h-4 w-4" />
            Back
          </Button>
        </Link>
        <h1>{data.token}</h1>
        <Badge variant={data.status === 'open' ? 'default' : 'secondary'}>
          {data.status}
        </Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Position Details</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="flex flex-col gap-0.5">
                <span className="text-muted-foreground text-xs">Entry Price</span>
                <span className="font-medium">{formatUsd(data.entryPrice, true)}</span>
              </div>
              {data.exitPrice && (
                <div className="flex flex-col gap-0.5">
                  <span className="text-muted-foreground text-xs">Exit Price</span>
                  <span className="font-medium">{formatUsd(data.exitPrice, true)}</span>
                </div>
              )}
              <div className="flex flex-col gap-0.5">
                <span className="text-muted-foreground text-xs">Size (USDC)</span>
                <span className="font-medium">{formatUsd(data.sizeUsdc)}</span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-muted-foreground text-xs">Size (Tokens)</span>
                <span className="font-medium">{data.sizeTokens ?? '—'}</span>
              </div>
              {data.realizedPnl && (
                <div className="flex flex-col gap-0.5">
                  <span className="text-muted-foreground text-xs">Realized PnL</span>
                  <span className={cn(
                    'font-medium',
                    Number.parseFloat(data.realizedPnl) >= 0 ? 'text-green-500' : 'text-red-500'
                  )}>
                    {formatUsd(data.realizedPnl)}
                  </span>
                </div>
              )}
            </div>

            {data.signalLog?.onChainTxSignature && (
              <>
                <Separator />
                <a
                  href={`https://solscan.io/tx/${data.signalLog.onChainTxSignature}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-muted-foreground text-xs hover:text-foreground"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Verify on Solscan
                </a>
              </>
            )}
          </CardContent>
        </Card>

        {diary && (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">Trade Diary</CardTitle>
                <Badge variant="outline">{diary.recommendation}</Badge>
              </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <ConfidenceMeter confidence={diary.confidence} />
              <div className="flex flex-col gap-1">
                <span className="text-muted-foreground text-xs">Thesis</span>
                <p className="text-sm leading-relaxed">{diary.thesis}</p>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-muted-foreground text-xs">Invalidation</span>
                <p className="text-sm">{diary.invalidationCondition}</p>
              </div>
              <div className="grid grid-cols-2 gap-4 text-sm">
                {diary.timeHorizon && (
                  <div className="flex flex-col gap-0.5">
                    <span className="text-muted-foreground text-xs">Time Horizon</span>
                    <span>{diary.timeHorizon}</span>
                  </div>
                )}
                {diary.riskReward !== null && (
                  <div className="flex flex-col gap-0.5">
                    <span className="text-muted-foreground text-xs">Risk/Reward</span>
                    <span>{diary.riskReward.toFixed(1)}x</span>
                  </div>
                )}
              </div>
              {diary.outcome && (
                <div className="flex flex-col gap-1 rounded-md bg-muted p-3">
                  <span className="text-muted-foreground text-xs">Outcome</span>
                  <p className="text-sm">{diary.outcome}</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {diary && (
        <Card>
          <CardContent className="flex flex-col gap-6 p-6">
            <TpSlLadder tpLevels={diary.tpLevels} slLevel={diary.slLevel} entryPrice={entryPrice} />
            <OrdersTable orders={data.orders} />
          </CardContent>
        </Card>
      )}

      <div className="flex justify-end">
        <Link href={`/chat?position=${id}`}>
          <Button variant="outline">
            <MessageSquare className="mr-2 h-4 w-4" />
            Ask Co-pilot about this position
          </Button>
        </Link>
      </div>
    </div>
  );
}
