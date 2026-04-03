'use client';

import { useState, useEffect, useCallback } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { useSupabase } from './provider';

export function useAuth() {
  const supabase = useSupabase();
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setUser(data.session?.user ?? null);
      setReady(true);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      setUser(newSession?.user ?? null);
      setReady(true);
    });

    return () => subscription.unsubscribe();
  }, [supabase]);

  const signInWithGoogle = useCallback(() => {
    return supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/` },
    });
  }, [supabase]);

  const signInWithEmail = useCallback((email: string) => {
    return supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${window.location.origin}/` },
    });
  }, [supabase]);

  const signUpWithPassword = useCallback((email: string, password: string) => {
    return supabase.auth.signUp({ email, password });
  }, [supabase]);

  const signInWithPassword = useCallback((email: string, password: string) => {
    return supabase.auth.signInWithPassword({ email, password });
  }, [supabase]);

  const signOut = useCallback(() => {
    return supabase.auth.signOut();
  }, [supabase]);

  const getAccessToken = useCallback(async (): Promise<string | null> => {
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
  }, [supabase]);

  return {
    session,
    user,
    ready,
    authenticated: !!session,
    signInWithGoogle,
    signInWithEmail,
    signUpWithPassword,
    signInWithPassword,
    signOut,
    getAccessToken,
  };
}
