"use client";

import { useAuth } from "@repo/auth/hooks";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { apiFetch } from "../../../lib/api";

interface SessionResponse {
  isNewUser: boolean;
  user: { id: string };
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginContent />
    </Suspense>
  );
}

function LoginContent() {
  const searchParams = useSearchParams();
  const isNewMode = searchParams.get("new") === "true";
  const [isSignUp, setIsSignUp] = useState(isNewMode);
  const {
    signInWithGoogle,
    signUpWithPassword,
    signInWithPassword,
    getAccessToken,
    ready,
    authenticated,
  } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const sessionChecked = useRef(false);

  useEffect(() => {
    if (!(ready && authenticated) || sessionChecked.current) {
      return;
    }
    sessionChecked.current = true;

    (async () => {
      try {
        const token = await getAccessToken();
        const { isNewUser } = await apiFetch<SessionResponse>("/auth/session", {
          method: "POST",
          token: token ?? undefined,
          body: JSON.stringify({}),
        });
        router.replace(isNewUser ? "/onboarding" : "/portfolio");
      } catch {
        router.replace("/portfolio");
      }
    })();
  }, [ready, authenticated, getAccessToken, router]);

  async function handleSubmit() {
    setError("");
    setLoading(true);
    try {
      const { error: authError } = isSignUp
        ? await signUpWithPassword(email, password)
        : await signInWithPassword(email, password);
      if (authError) {
        setError(authError.message);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-dvh flex-col bg-background">
      {/* Top gradient line */}
      <div className="absolute top-0 right-0 left-0 h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent" />

      {/* Header */}
      <header className="flex items-center justify-between px-8 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary">
            <svg
              className="h-4.5 w-4.5 text-primary-foreground"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2.5"
              viewBox="0 0 24 24"
            >
              <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
            </svg>
          </div>
          <span className="font-bold text-lg tracking-tight">Sora</span>
        </div>
        <div className="flex items-center gap-4">
          <button
            className={`font-medium text-sm tracking-wide transition-colors ${
              isSignUp
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
            onClick={() => setIsSignUp(true)}
            type="button"
          >
            New Account
          </button>
          <button
            className={`rounded-lg border px-5 py-2 font-medium text-sm tracking-wide transition-colors ${
              isSignUp
                ? "border-muted-foreground/30 text-muted-foreground hover:border-foreground hover:text-foreground"
                : "border-foreground text-foreground"
            }`}
            onClick={() => setIsSignUp(false)}
            type="button"
          >
            Sign In
          </button>
        </div>
      </header>

      {/* Main content — split layout */}
      <main className="flex flex-1 items-center justify-center px-8 pb-16">
        <div className="flex w-full max-w-5xl items-center gap-20">
          {/* Left side — headline */}
          <div className="hidden flex-1 flex-col gap-6 lg:flex">
            <h1 className="font-bold text-5xl leading-tight tracking-tight">
              {isSignUp
                ? "Start trading\nwith AI on\nSolana"
                : "Welcome\nback to\nSora"}
            </h1>
            <p className="max-w-sm text-lg text-muted-foreground leading-relaxed">
              {isSignUp
                ? "Set up your AI trading agent in under a minute. Sora scans, analyzes, and trades 24/7 with on-chain proof."
                : "Your AI agent has been watching the market. Sign in to see what it found."}
            </p>
          </div>

          {/* Right side — form card with gradient border */}
          <div className="w-full max-w-md">
            <div className="relative rounded-2xl bg-gradient-to-br from-[#89F9E8] via-[#D87CEE] to-[#FACB7B] p-px">
              <div className="rounded-2xl bg-card p-8">
                {/* Mobile headline */}
                <h2 className="mb-6 font-bold text-2xl tracking-tight lg:hidden">
                  {isSignUp ? "Create your account" : "Sign in to Sora"}
                </h2>

                <div className="flex flex-col gap-4">
                  <input
                    autoComplete="off"
                    className="w-full border-border border-b bg-transparent py-3 text-base outline-none transition-colors placeholder:text-muted-foreground focus:border-foreground"
                    data-1p-ignore
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email"
                    type="email"
                    value={email}
                  />

                  <input
                    autoComplete="new-password"
                    className="w-full border-border border-b bg-transparent py-3 text-base outline-none transition-colors placeholder:text-muted-foreground focus:border-foreground"
                    data-1p-ignore
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                    type="password"
                    value={password}
                  />

                  {error && <p className="text-red-400 text-sm">{error}</p>}

                  <button
                    className="mt-2 flex h-12 items-center justify-center rounded-xl bg-foreground font-semibold text-background text-sm uppercase tracking-widest transition-opacity hover:opacity-90 disabled:pointer-events-none disabled:opacity-50"
                    disabled={!(ready && email && password) || loading}
                    onClick={handleSubmit}
                    type="button"
                  >
                    {loading
                      ? isSignUp
                        ? "Creating account..."
                        : "Signing in..."
                      : isSignUp
                        ? "Sign Up Now"
                        : "Sign In"}
                  </button>

                  <div className="flex items-center gap-3 pt-2">
                    <div className="h-px flex-1 bg-border" />
                    <span className="text-muted-foreground text-sm">
                      Or continue with
                    </span>
                    <div className="h-px flex-1 bg-border" />
                  </div>

                  <div className="flex items-center justify-center gap-4 pt-1">
                    <button
                      className="flex h-12 w-12 items-center justify-center rounded-full border border-border transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-50"
                      disabled={!ready}
                      onClick={() => signInWithGoogle()}
                      type="button"
                    >
                      <svg className="h-5 w-5" viewBox="0 0 24 24">
                        <path
                          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
                          fill="#4285F4"
                        />
                        <path
                          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                          fill="#34A853"
                        />
                        <path
                          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                          fill="#FBBC05"
                        />
                        <path
                          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                          fill="#EA4335"
                        />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Bottom gradient line */}
      <div className="absolute right-0 bottom-0 left-0 h-px bg-gradient-to-r from-transparent via-primary/20 to-transparent" />
    </div>
  );
}
