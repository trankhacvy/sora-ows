'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@repo/auth/hooks';
import { useMyStrategies } from '../../../../lib/hooks';
import { apiFetch } from '../../../../lib/api';
import { formatUsd } from '../../../../lib/formatters';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@repo/design-system/components/ui/card';
import { Badge } from '@repo/design-system/components/ui/badge';
import { Button } from '@repo/design-system/components/ui/button';
import { Skeleton } from '@repo/design-system/components/ui/skeleton';
import { ArrowLeft, Plus, Users, Globe, Pencil } from 'lucide-react';

export default function MyStrategiesPage() {
  const { data, loading, refetch } = useMyStrategies();
  const { getAccessToken } = useAuth();
  const [publishing, setPublishing] = useState<string | null>(null);

  const strategies = data?.strategies ?? [];

  async function handlePublish(strategyId: string) {
    setPublishing(strategyId);
    try {
      const token = await getAccessToken();
      await apiFetch(`/strategies/${strategyId}/publish`, {
        method: 'POST',
        token: token ?? undefined,
      });
      await refetch();
    } finally {
      setPublishing(null);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center gap-2">
        <Link
          href="/strategies"
          className="flex items-center gap-1 text-muted-foreground text-sm hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Marketplace
        </Link>
      </div>

      <div className="flex items-center justify-between">
        <h1>My Strategies</h1>
        <Link href="/strategies/create">
          <Button size="sm">
            <Plus className="mr-1 h-4 w-4" />
            Create Strategy
          </Button>
        </Link>
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-40 rounded-xl" />
          ))}
        </div>
      ) : strategies.length === 0 ? (
        <div className="flex flex-col items-center gap-4 py-12">
          <p className="text-muted-foreground text-sm">
            You haven&apos;t created any strategies yet.
          </p>
          <Link href="/strategies/create">
            <Button>
              <Plus className="mr-1 h-4 w-4" />
              Create Your First Strategy
            </Button>
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {strategies.map((strategy) => (
            <Card key={strategy.id}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <CardTitle className="text-base">{strategy.name}</CardTitle>
                  <div className="flex gap-1">
                    {strategy.isOfficial && (
                      <Badge variant="secondary">Official</Badge>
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
                <div className="flex items-center gap-3 text-xs">
                  <div className="flex items-center gap-1 text-muted-foreground">
                    <Users className="h-3.5 w-3.5" />
                    {strategy.subscriberCount} subscribers
                  </div>
                  {strategy.monthlyFee > 0 && (
                    <div className="text-muted-foreground">
                      {formatUsd(strategy.monthlyFee / 100)}/mo
                    </div>
                  )}
                </div>
                <div className="mt-3 flex gap-2">
                  <Link href={`/strategies/${strategy.id}`}>
                    <Button variant="outline" size="sm">
                      <Pencil className="mr-1 h-3 w-3" />
                      View
                    </Button>
                  </Link>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePublish(strategy.id)}
                    disabled={publishing === strategy.id}
                  >
                    <Globe className="mr-1 h-3 w-3" />
                    {publishing === strategy.id ? 'Publishing...' : 'Publish'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
