'use client';

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const SupabaseContext = createContext<SupabaseClient | null>(null);

export function useSupabase(): SupabaseClient {
  const client = useContext(SupabaseContext);
  if (!client) throw new Error('useSupabase must be used within AuthProvider');
  return client;
}

interface AuthProviderProps {
  supabaseUrl: string;
  supabaseAnonKey: string;
  children: ReactNode;
}

export function AuthProvider({ supabaseUrl, supabaseAnonKey, children }: AuthProviderProps) {
  const supabase = useMemo(
    () => createClient(supabaseUrl, supabaseAnonKey),
    [supabaseUrl, supabaseAnonKey]
  );

  return (
    <SupabaseContext value={supabase}>
      {children}
    </SupabaseContext>
  );
}
