'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@repo/auth/hooks';

export default function LoginPage() {
  const { signInWithGoogle, signInWithEmail, signUpWithPassword, signInWithPassword, ready, authenticated } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'magic' | 'password'>('password');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (ready && authenticated) {
      router.replace('/portfolio');
    }
  }, [ready, authenticated, router]);

  async function handleMagicLink() {
    await signInWithEmail(email);
    setSent(true);
  }

  async function handlePasswordAuth(isSignUp: boolean) {
    setError('');
    setLoading(true);
    try {
      const { error: authError } = isSignUp
        ? await signUpWithPassword(email, password)
        : await signInWithPassword(email, password);
      if (authError) setError(authError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-background p-8">
      <div className="flex flex-col items-center gap-2">
        <h1 className="font-bold text-4xl tracking-tight">Sora</h1>
        <p className="max-w-md text-center text-muted-foreground">
          The only Solana trading agent with a verifiable track record.
        </p>
      </div>

      <div className="flex w-full max-w-sm flex-col gap-3">
        <button
          type="button"
          onClick={() => signInWithGoogle()}
          disabled={!ready}
          className="inline-flex h-11 items-center justify-center rounded-md border border-input bg-background px-8 font-medium text-sm transition-colors hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-50"
        >
          Continue with Google
        </button>

        <div className="flex items-center gap-3">
          <div className="h-px flex-1 bg-border" />
          <span className="text-muted-foreground text-xs">or</span>
          <div className="h-px flex-1 bg-border" />
        </div>

        <input
          type="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        />

        {mode === 'password' && (
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          />
        )}

        {error && (
          <p className="text-red-500 text-xs">{error}</p>
        )}

        {mode === 'password' ? (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => handlePasswordAuth(false)}
              disabled={!ready || !email || !password || loading}
              className="inline-flex h-10 flex-1 items-center justify-center rounded-md bg-primary px-4 font-medium text-primary-foreground text-sm transition-colors hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-50"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
            <button
              type="button"
              onClick={() => handlePasswordAuth(true)}
              disabled={!ready || !email || !password || loading}
              className="inline-flex h-10 flex-1 items-center justify-center rounded-md border border-input bg-background px-4 font-medium text-sm transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-50"
            >
              {loading ? 'Creating...' : 'Sign Up'}
            </button>
          </div>
        ) : sent ? (
          <p className="text-center text-muted-foreground text-sm">
            Check your email for a magic link.
          </p>
        ) : (
          <button
            type="button"
            onClick={handleMagicLink}
            disabled={!ready || !email}
            className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 font-medium text-primary-foreground text-sm transition-colors hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-50"
          >
            Send magic link
          </button>
        )}

        <button
          type="button"
          onClick={() => setMode(mode === 'password' ? 'magic' : 'password')}
          className="text-center text-muted-foreground text-xs hover:text-foreground transition-colors"
        >
          {mode === 'password' ? 'Use magic link instead' : 'Use password instead'}
        </button>
      </div>
    </div>
  );
}
