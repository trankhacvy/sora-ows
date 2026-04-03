'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useStrategies } from '../../../lib/hooks';
import { formatUsd } from '../../../lib/formatters';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@repo/design-system/components/ui/card';
import { Badge } from '@repo/design-system/components/ui/badge';
import { Button } from '@repo/design-system/components/ui/button';
import { Input } from '@repo/design-system/components/ui/input';
import { Skeleton } from '@repo/design-system/components/ui/skeleton';
import { Search, Users, Star, Plus } from 'lucide-react';

export default function StrategiesPage() {
  const { data, loading } = useStrategies();
  const [search, setSearch] = useState('');

  const strategies = data?.strategies ?? [];
  const filtered = strategies.filter(
    (s) =>
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.creatorUsername?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <div>
          <h1>Strategy Marketplace</h1>
          <p className="mt-1 text-muted-foreground">
            Browse and subscribe to trading strategies
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/strategies/mine">
              My Strategies
            </Link>
          </Button>
          <Button size="sm" asChild>
            <Link href="/strategies/create">
              <Plus className="h-4 w-4" />
              Create
            </Link>
          </Button>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search strategies or creators..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-48 rounded-xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <p className="py-12 text-center text-muted-foreground text-sm">
          No strategies found.
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((strategy) => (
            <Link key={strategy.id} href={`/strategies/${strategy.id}`}>
              <Card className="h-full transition-colors hover:border-primary/50">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <CardTitle className="text-base">{strategy.name}</CardTitle>
                      <CardDescription className="text-xs">
                        {strategy.creatorUsername
                          ? `by ${strategy.creatorUsername}`
                          : 'Official'}
                      </CardDescription>
                    </div>
                    <div className="flex gap-1">
                      {strategy.isOfficial && (
                        <Badge variant="secondary">
                          <Star className="mr-1 h-3 w-3" />
                          Official
                        </Badge>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {strategy.description && (
                    <p className="mb-3 line-clamp-2 text-muted-foreground text-xs">
                      {strategy.description}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-3 text-xs">
                    <div className="flex items-center gap-1 text-muted-foreground">
                      <Users className="h-3.5 w-3.5" />
                      {strategy.subscriberCount}
                    </div>
                    {strategy.totalReturnPct != null && (
                      <div
                        className={
                          strategy.totalReturnPct >= 0
                            ? 'text-green-500'
                            : 'text-red-500'
                        }
                      >
                        {strategy.totalReturnPct >= 0 ? '+' : ''}
                        {strategy.totalReturnPct.toFixed(1)}%
                      </div>
                    )}
                    {strategy.sharpeRatio != null && (
                      <div className="text-muted-foreground">
                        Sharpe {strategy.sharpeRatio.toFixed(2)}
                      </div>
                    )}
                    <div className="ml-auto font-medium">
                      {strategy.monthlyFee === 0
                        ? 'Free'
                        : `${formatUsd(strategy.monthlyFee / 100)}/mo`}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
