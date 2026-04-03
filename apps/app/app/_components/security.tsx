import { Check, ChevronDown, Eye, Lock, ShieldCheck } from "lucide-react";

export function Security() {
  return (
    <section className="relative overflow-hidden py-24 md:py-32" id="security">
      {/* Background orb */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-0 h-[500px] w-[500px] translate-x-1/3 -translate-y-1/2 animate-landing-glow rounded-full bg-primary/10 blur-[120px]"
      />

      <div className="relative mx-auto max-w-7xl px-6 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
          {/* ── Left: Text ── */}
          <div>
            <p className="mb-3 font-medium text-primary text-sm uppercase tracking-wider">
              Security
            </p>
            <h2 className="font-bold text-3xl tracking-tight sm:text-4xl lg:text-5xl">
              Risk Management That{" "}
              <span className="bg-gradient-to-r from-primary to-chart-5 bg-clip-text text-transparent">
                Can&apos;t Be Bypassed
              </span>
            </h2>
            <p className="mt-4 text-lg text-muted-foreground leading-relaxed">
              Unlike every other trading bot where risk limits are just
              application code, Sora&apos;s risk engine is a cryptographic
              policy gate enforced by the Open Wallet Standard. The
              wallet&apos;s private key is{" "}
              <span className="font-medium text-foreground">
                physically inaccessible
              </span>{" "}
              until the risk policy approves the transaction.
            </p>

            <div className="mt-8 space-y-5">
              <div className="flex items-start gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
                  <ShieldCheck className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="font-semibold">
                    Key never decrypted unless every policy passes
                  </p>
                  <p className="mt-0.5 text-muted-foreground text-sm">
                    No bug, no AI hallucination, and no exploit can bypass
                    position limits or circuit breakers.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-chart-5/10">
                  <Lock className="h-5 w-5 text-chart-5" />
                </div>
                <div>
                  <p className="font-semibold">
                    Circuit breaker at the wallet level
                  </p>
                  <p className="mt-0.5 text-muted-foreground text-sm">
                    If your portfolio drops by the daily drawdown limit, the
                    wallet denies all further signing for 24 hours —
                    automatically.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-chart-2/10">
                  <Eye className="h-5 w-5 text-chart-2" />
                </div>
                <div>
                  <p className="font-semibold">
                    Full audit log of every attempt
                  </p>
                  <p className="mt-0.5 text-muted-foreground text-sm">
                    See every approved and denied signing request in the
                    Governance dashboard — complete transparency.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* ── Right: Policy evaluation flow diagram ── */}
          <div className="relative">
            <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-5 md:p-6">
              {/* Header */}
              <p className="mb-4 text-center font-medium text-muted-foreground text-xs uppercase tracking-wider">
                Live Policy Evaluation
              </p>

              {/* Agent request */}
              <div className="rounded-xl border border-primary/20 bg-primary/10 px-4 py-3 text-center">
                <p className="font-medium text-primary text-sm">
                  Agent Sign Request
                </p>
                <p className="mt-0.5 text-muted-foreground text-xs">
                  BONK/SOL swap &middot; $1,200 &middot; Balanced profile
                </p>
              </div>

              {/* Arrow */}
              <div className="flex justify-center py-2">
                <ChevronDown className="h-5 w-5 text-muted-foreground/50" />
              </div>

              {/* Policy checks */}
              <div className="space-y-2">
                {[
                  {
                    label: "Chain restriction",
                    detail: "Solana mainnet only",
                  },
                  {
                    label: "Position size",
                    detail: "2.5% of portfolio < 8% max",
                  },
                  {
                    label: "Open positions",
                    detail: "3 of 5 maximum",
                  },
                  {
                    label: "Daily drawdown",
                    detail: "1.2% used of 10% limit",
                  },
                  {
                    label: "Confidence threshold",
                    detail: "71% signal > 60% minimum",
                  },
                ].map((check) => (
                  <div
                    className="flex items-center justify-between rounded-lg bg-muted/20 px-4 py-2.5"
                    key={check.label}
                  >
                    <div>
                      <p className="font-medium text-sm">{check.label}</p>
                      <p className="text-muted-foreground text-xs">
                        {check.detail}
                      </p>
                    </div>
                    <div className="flex h-6 w-6 items-center justify-center rounded-full bg-success/15">
                      <Check className="h-3.5 w-3.5 text-success" />
                    </div>
                  </div>
                ))}
              </div>

              {/* Arrow */}
              <div className="flex justify-center py-2">
                <ChevronDown className="h-5 w-5 text-muted-foreground/50" />
              </div>

              {/* Result */}
              <div className="rounded-xl border border-success/20 bg-success/10 px-4 py-3 text-center">
                <p className="font-medium text-sm text-success">
                  All Policies Passed
                </p>
                <p className="mt-0.5 text-muted-foreground text-xs">
                  Key decrypted &rarr; Transaction signed &rarr; Key wiped from
                  memory
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
