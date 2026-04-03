import { Button } from "@repo/design-system/components/ui/button";
import { ArrowRight, Lock, TrendingUp } from "lucide-react";
import Link from "next/link";

export function Hero() {
  return (
    <section className="relative overflow-hidden pt-32 pb-16 md:pt-44 md:pb-24">
      {/* ── Background effects ── */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {/* Grid pattern */}
        <div
          className="absolute inset-0 opacity-60"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)",
            backgroundSize: "64px 64px",
          }}
        />
        {/* Main blue orb */}
        <div className="absolute top-0 left-1/2 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/4 animate-landing-glow rounded-full bg-primary/20 blur-[128px]" />
        {/* Purple accent orb */}
        <div className="absolute top-1/3 -right-32 h-[400px] w-[400px] animate-landing-glow rounded-full bg-[oklch(0.50_0.18_290)]/15 blur-[100px] [animation-delay:2s]" />
        {/* Small cyan orb */}
        <div className="absolute top-2/3 -left-16 h-[250px] w-[250px] animate-landing-float rounded-full bg-[oklch(0.65_0.15_200)]/10 blur-[80px]" />
      </div>

      <div className="relative mx-auto max-w-7xl px-6 lg:px-8">
        {/* ── Hero content ── */}
        <div className="mx-auto max-w-3xl text-center">
          {/* Badge */}
          <div className="mb-8 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-4 py-1.5 text-primary text-sm">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
            Solana&apos;s #1 AI Trading Agent
          </div>

          {/* Headline */}
          <h1 className="!leading-[1.1] font-bold text-4xl tracking-tight sm:text-6xl lg:text-7xl">
            Trade Smarter.{" "}
            <span className="bg-gradient-to-r from-foreground to-primary bg-clip-text text-transparent">
              Sleep Better.
            </span>
          </h1>

          {/* Subtitle */}
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground leading-relaxed md:text-xl">
            The only Solana trading agent with a verifiable on-chain track
            record &mdash; secured by wallet-level risk enforcement that{" "}
            <span className="font-medium text-foreground">
              can&apos;t be bypassed
            </span>
            .
          </p>

          {/* CTAs */}
          <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Button asChild className="h-12 px-8 text-base" size="lg">
              <Link href="/login">
                Start Trading Free
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Link>
            </Button>
            <Button
              asChild
              className="h-12 px-8 text-base"
              size="lg"
              variant="outline"
            >
              <a href="#how-it-works">See How It Works</a>
            </Button>
          </div>
        </div>

        {/* ── Trust bar ── */}
        <div className="mt-16 flex flex-wrap items-center justify-center gap-6 md:gap-10">
          <span className="font-medium text-muted-foreground/60 text-xs uppercase tracking-wider">
            Powered by
          </span>
          <div className="flex items-center gap-2">
            <div className="h-5 w-5 rounded-full bg-gradient-to-br from-[#9945FF] to-[#14F195]" />
            <span className="font-medium text-muted-foreground text-sm">
              Solana
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-5 w-5 rounded-full bg-gradient-to-br from-[#C7F284] to-[#00BEF0]" />
            <span className="font-medium text-muted-foreground text-sm">
              Jupiter
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-5 w-5 rounded-full bg-gradient-to-br from-[#E8590C] to-[#FFC53D]" />
            <span className="font-medium text-muted-foreground text-sm">
              Helius
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-muted-foreground" />
            <span className="hidden font-medium text-muted-foreground text-sm sm:inline">
              Open Wallet Standard
            </span>
            <span className="font-medium text-muted-foreground text-sm sm:hidden">
              OWS
            </span>
          </div>
        </div>

        {/* ── Dashboard mockup ── */}
        <div className="relative mt-20">
          {/* Glow underneath */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-12 left-1/2 h-40 w-3/4 -translate-x-1/2 rounded-full bg-primary/15 blur-[80px]"
          />

          {/* Gradient border wrapper */}
          <div className="relative mx-auto max-w-4xl overflow-hidden rounded-2xl bg-gradient-to-b from-white/15 via-white/5 to-transparent p-px">
            <div
              className="rounded-2xl bg-card/90 shadow-2xl backdrop-blur-xl"
              style={{ transform: "perspective(2000px) rotateX(2deg)" }}
            >
              {/* Fake browser chrome */}
              <div className="flex items-center gap-2 border-border/50 border-b px-5 py-3">
                <div className="h-2.5 w-2.5 rounded-full bg-white/10" />
                <div className="h-2.5 w-2.5 rounded-full bg-white/10" />
                <div className="h-2.5 w-2.5 rounded-full bg-white/10" />
                <div className="ml-4 flex-1 rounded-md bg-white/[0.04] px-3 py-1">
                  <span className="text-[11px] text-muted-foreground/60">
                    sora.xyz/portfolio
                  </span>
                </div>
              </div>

              {/* Dashboard content */}
              <div className="space-y-5 p-5 md:p-8">
                {/* Top bar */}
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-muted-foreground text-xs">
                      Portfolio Value
                    </p>
                    <p className="font-bold text-2xl tracking-tight md:text-3xl">
                      $47,382.50
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-success text-xs">
                      <TrendingUp className="h-3 w-3" />
                      +$5,204.30 (+12.4%) today
                    </p>
                  </div>
                  <div className="flex items-center gap-2 rounded-full bg-success/10 px-3 py-1.5">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-success" />
                    <span className="font-medium text-success text-xs">
                      Agent Active
                    </span>
                  </div>
                </div>

                {/* Chart */}
                <div className="rounded-xl bg-muted/20 p-4">
                  <svg
                    aria-hidden="true"
                    className="h-20 w-full"
                    preserveAspectRatio="none"
                    viewBox="0 0 400 80"
                  >
                    <defs>
                      <linearGradient
                        id="heroChartFill"
                        x1="0"
                        x2="0"
                        y1="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor="oklch(0.60 0.22 264)"
                          stopOpacity="0.3"
                        />
                        <stop
                          offset="100%"
                          stopColor="oklch(0.60 0.22 264)"
                          stopOpacity="0"
                        />
                      </linearGradient>
                    </defs>
                    <path
                      d="M0,65 C20,62 40,58 60,55 C80,52 100,48 130,42 C160,36 180,38 210,32 C240,26 270,30 300,22 C330,16 360,12 380,9 L400,6"
                      fill="none"
                      stroke="oklch(0.60 0.22 264)"
                      strokeWidth="2"
                    />
                    <path
                      d="M0,65 C20,62 40,58 60,55 C80,52 100,48 130,42 C160,36 180,38 210,32 C240,26 270,30 300,22 C330,16 360,12 380,9 L400,6 V80 H0 Z"
                      fill="url(#heroChartFill)"
                    />
                  </svg>
                </div>

                {/* Position cards */}
                <div className="grid grid-cols-3 gap-3">
                  {[
                    {
                      token: "BONK/SOL",
                      pnl: "+47.2%",
                      value: "$2,840",
                      confidence: "78%",
                    },
                    {
                      token: "WIF/SOL",
                      pnl: "+23.8%",
                      value: "$1,560",
                      confidence: "71%",
                    },
                    {
                      token: "JUP/SOL",
                      pnl: "+8.4%",
                      value: "$4,200",
                      confidence: "84%",
                    },
                  ].map((pos) => (
                    <div className="rounded-lg bg-muted/20 p-3" key={pos.token}>
                      <div className="flex items-center justify-between">
                        <p className="font-semibold text-xs">{pos.token}</p>
                        <span className="text-[10px] text-muted-foreground">
                          {pos.confidence}
                        </span>
                      </div>
                      <p className="mt-1 font-bold text-sm text-success">
                        {pos.pnl}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {pos.value}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Bottom status bar */}
                <div className="flex items-center justify-between rounded-lg bg-muted/20 px-4 py-2.5 text-muted-foreground text-xs">
                  <span>
                    Strategy:{" "}
                    <span className="font-medium text-foreground">
                      Sora Balanced
                    </span>
                  </span>
                  <span>
                    Risk:{" "}
                    <span className="font-medium text-foreground">
                      Balanced
                    </span>
                  </span>
                  <span className="hidden sm:inline">
                    Open:{" "}
                    <span className="font-medium text-foreground">
                      3 positions
                    </span>
                  </span>
                  <span className="hidden md:inline">
                    Win rate:{" "}
                    <span className="font-medium text-success">68.4%</span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
