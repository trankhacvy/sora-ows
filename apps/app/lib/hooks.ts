'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@repo/auth/hooks';
import { apiFetch } from './api';
import type {
  PortfolioData,
  PositionWithDiary,
  PositionDetail,
  StrategyListItem,
  StrategyDetail,
  PerformanceSnapshot,
  Subscription,
  PerformanceData,
} from './types';

export function useAuthFetch<T>(path: string) {
  const { getAccessToken, authenticated } = useAuth();
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    if (!authenticated) return;
    setLoading(true);
    setError(null);
    try {
      const token = await getAccessToken();
      const result = await apiFetch<T>(path, { token: token ?? undefined });
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }, [path, authenticated, getAccessToken]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  return { data, loading, error, refetch };
}

export function usePortfolio() {
  return useAuthFetch<PortfolioData>('/portfolio');
}

export function usePositions() {
  return useAuthFetch<{ positions: PositionWithDiary[] }>('/positions');
}

export function usePosition(id: string) {
  return useAuthFetch<PositionDetail>(`/positions/${id}`);
}

export function useStrategies() {
  return useAuthFetch<{ strategies: StrategyListItem[] }>('/strategies');
}

export function useStrategy(id: string) {
  return useAuthFetch<{ strategy: StrategyDetail; snapshots: PerformanceSnapshot[] }>(
    `/strategies/${id}`
  );
}

export function useSubscriptions() {
  return useAuthFetch<{ subscriptions: Subscription[] }>('/subscriptions');
}

export function useMyStrategies() {
  const { data, loading, error, refetch } = useAuthFetch<{ strategies: StrategyListItem[] }>('/strategies/mine');
  return { data, loading, error, refetch };
}

export function usePerformance(range = '90') {
  return useAuthFetch<PerformanceData>(`/portfolio/performance?range=${range}`);
}
