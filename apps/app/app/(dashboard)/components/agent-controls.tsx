'use client';

import { useState } from 'react';
import { Play, Pause, Square, AlertTriangle } from 'lucide-react';
import { Button } from '@repo/design-system/components/ui/button';
import { Card, CardContent } from '@repo/design-system/components/ui/card';
import { Badge } from '@repo/design-system/components/ui/badge';
import { cn } from '@repo/design-system/lib/utils';
import { useAuth } from '@repo/auth/hooks';
import { usePortfolio } from '../../../lib/hooks';
import { apiFetch } from '../../../lib/api';
import type { AgentStatus } from '../../../lib/types';

const STATUS_CONFIG: Record<AgentStatus, { label: string; color: string }> = {
  active: { label: 'Active', color: 'bg-green-500' },
  paused: { label: 'Paused', color: 'bg-yellow-500' },
  stopped: { label: 'Stopped', color: 'bg-red-500' },
};

export function AgentControls() {
  const { data, loading, refetch } = usePortfolio();
  const { getAccessToken } = useAuth();
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  if (loading || !data) return null;

  const status = data.agentStatus;
  const config = STATUS_CONFIG[status];

  async function handleAction(action: 'start' | 'pause' | 'stop' | 'exit-all') {
    setActionLoading(action);
    try {
      const token = await getAccessToken();
      await apiFetch(`/agent/${action}`, {
        method: 'POST',
        token: token ?? undefined,
      });
      await refetch();
    } finally {
      setActionLoading(null);
    }
  }

  return (
    <Card>
      <CardContent className="flex items-center justify-between p-4">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className={cn('h-2.5 w-2.5 rounded-full', config.color)} />
            <span className="font-medium text-sm">Agent: {config.label}</span>
          </div>
          <Badge variant="outline" className="text-xs">
            {data.riskProfile}
          </Badge>
          <span className="text-muted-foreground text-xs">
            {data.openPositionCount} open position{data.openPositionCount !== 1 ? 's' : ''}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {status !== 'active' && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleAction('start')}
              disabled={actionLoading !== null}
            >
              <Play className="mr-1 h-3.5 w-3.5" />
              Start
            </Button>
          )}
          {status === 'active' && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleAction('pause')}
              disabled={actionLoading !== null}
            >
              <Pause className="mr-1 h-3.5 w-3.5" />
              Pause
            </Button>
          )}
          {status !== 'stopped' && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleAction('stop')}
              disabled={actionLoading !== null}
            >
              <Square className="mr-1 h-3.5 w-3.5" />
              Stop
            </Button>
          )}
          <Button
            size="sm"
            variant="destructive"
            onClick={() => handleAction('exit-all')}
            disabled={actionLoading !== null}
          >
            <AlertTriangle className="mr-1 h-3.5 w-3.5" />
            Exit All
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
