'use client';

import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@repo/design-system/components/ui/card';
import { Badge } from '@repo/design-system/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@repo/design-system/components/ui/tabs';
import { Skeleton } from '@repo/design-system/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@repo/design-system/components/ui/table';
import { cn } from '@repo/design-system/lib/utils';
import { usePositions } from '../../../lib/hooks';
import { formatUsd, formatDate } from '../../../lib/formatters';
import type { PositionWithDiary } from '../../../lib/types';

function PositionsTable({ positions }: { positions: PositionWithDiary[] }) {
  if (positions.length === 0) {
    return (
      <p className="py-16 text-center text-muted-foreground">
        No positions found.
      </p>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow className="border-border/50">
          <TableHead className="px-6 py-4 text-muted-foreground">Token</TableHead>
          <TableHead className="px-6 py-4 text-muted-foreground">Status</TableHead>
          <TableHead className="px-6 py-4 text-right text-muted-foreground">Entry Price</TableHead>
          <TableHead className="px-6 py-4 text-right text-muted-foreground">Size (USDC)</TableHead>
          <TableHead className="px-6 py-4 text-right text-muted-foreground">PnL</TableHead>
          <TableHead className="px-6 py-4 text-right text-muted-foreground">Opened</TableHead>
          <TableHead className="px-6 py-4" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {positions.map((pos) => {
          const pnl = pos.unrealizedPnl ?? (pos.realizedPnl ? Number.parseFloat(pos.realizedPnl) : 0);
          const isPositive = pnl >= 0;
          return (
            <TableRow key={pos.id} className="border-border/30 hover:bg-muted/30">
              <TableCell className="px-6 py-5 font-semibold text-base">{pos.token}</TableCell>
              <TableCell className="px-6 py-5">
                <Badge variant={pos.status === 'open' ? 'default' : 'secondary'} className="text-xs rounded-lg px-2.5 py-0.5">
                  {pos.status}
                </Badge>
              </TableCell>
              <TableCell className="px-6 py-5 text-right">{formatUsd(pos.entryPrice)}</TableCell>
              <TableCell className="px-6 py-5 text-right font-medium">{formatUsd(pos.sizeUsdc)}</TableCell>
              <TableCell className={cn('px-6 py-5 text-right font-semibold', isPositive ? 'text-green-400' : 'text-red-400')}>
                {isPositive ? '+' : ''}{formatUsd(pnl)}
              </TableCell>
              <TableCell className="px-6 py-5 text-right text-muted-foreground text-sm">
                {formatDate(pos.openedAt)}
              </TableCell>
              <TableCell className="px-6 py-5">
                <Link href={`/positions/${pos.id}`}>
                  <ExternalLink className="h-4.5 w-4.5 text-muted-foreground transition-colors hover:text-primary" />
                </Link>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

export default function PositionsPage() {
  const { data, loading } = usePositions();

  const openPositions = data?.positions?.filter((p) => p.status === 'open') ?? [];
  const closedPositions = data?.positions?.filter((p) => p.status !== 'open') ?? [];

  return (
    <div className="flex flex-col gap-8">
      <h1>Positions</h1>
      <Card className="border-0 bg-card shadow-none">
        <CardContent className="p-0">
          {loading ? (
            <div className="flex flex-col gap-3 p-8">
              <Skeleton className="h-12 w-full rounded-xl" />
              <Skeleton className="h-12 w-full rounded-xl" />
              <Skeleton className="h-12 w-full rounded-xl" />
            </div>
          ) : (
            <Tabs defaultValue="open">
              <div className="border-b border-border/50 px-6 pt-3">
                <TabsList>
                  <TabsTrigger value="open" className="text-[15px]">Open ({openPositions.length})</TabsTrigger>
                  <TabsTrigger value="closed" className="text-[15px]">Closed ({closedPositions.length})</TabsTrigger>
                </TabsList>
              </div>
              <TabsContent value="open" className="mt-0">
                <PositionsTable positions={openPositions} />
              </TabsContent>
              <TabsContent value="closed" className="mt-0">
                <PositionsTable positions={closedPositions} />
              </TabsContent>
            </Tabs>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
