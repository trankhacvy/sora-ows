import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import type { PositionWithDiary } from './types';
import { env } from '../env';

let supabase: SupabaseClient | null = null;

function getClient(): SupabaseClient {
  if (!supabase) {
    const url = env.NEXT_PUBLIC_SUPABASE_URL;
    const key = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) {
      throw new Error('NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are required for realtime subscriptions');
    }
    supabase = createClient(url, key);
  }
  return supabase;
}

export function subscribeToPositions(
  userId: string,
  onUpdate: (position: Partial<PositionWithDiary>) => void
): RealtimeChannel {
  return getClient()
    .channel(`positions:${userId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'positions',
        filter: `user_id=eq.${userId}`,
      },
      (payload) => onUpdate(payload.new as Partial<PositionWithDiary>)
    )
    .subscribe();
}

export interface SignalLogPayload {
  id: string;
  token: string;
  tokenAddress: string;
  direction: 'buy' | 'sell';
  confidence: number;
  compositeScore: number;
  regime: string | null;
  createdAt: string;
}

export function subscribeToSignals(
  strategyIds: string[],
  onSignal: (signal: SignalLogPayload) => void
): RealtimeChannel {
  return getClient()
    .channel('signals')
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'signal_logs',
        filter: `strategy_id=in.(${strategyIds.join(',')})`,
      },
      (payload) => onSignal(payload.new as SignalLogPayload)
    )
    .subscribe();
}
