import { Button } from "@repo/design-system/components/ui/button";
import { ArrowRight, Copy, Star, TrendingUp, Users } from "lucide-react";
import Link from "next/link";

const STRATEGIES = [
  {
    name: "Sora Balanced",
    creator: "Official",
    return30d: "+47.2%",
    sharpe: "2.1",
    maxDrawdown: "-6.4%",
    subscribers: "1,247",
    risk: "Balanced",
    official: true,
  },
  {
    name: "Degen Alpha",
    creator: "whale_hunter.sol",
    return30d: "+123.5%",
    sharpe: "1.4",
    maxDrawdown: "-18.2%",
    subscribers: "892",
    risk: "Degen",
    official: false,
  },
  {
    name: "Blue Chip Steady",
    creator: "quant_dao",
    return30d: "+18.9%",
    sharpe: "2.8",
    maxDrawdown: "-3.1%",
    subscribers: "2,105",
    risk: "Conservative",
    official: false,
  },
];

const RISK_COLORS: Record<string, string> = {
  Conservative: "text-chart-2 bg-chart-2/10",
  Balanced: "text-primary bg-primary/10",
  Degen: "text-chart-5 bg-chart-5/10",
};

export function Marketplace() {
  return (
    <section className="relative py-24 md:py-32">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.2fr] lg:gap-16">
          {/* ── Left: Text ── */}
          <div>
            <p className="mb-3 font-medium text-primary text-sm uppercase tracking-wider">
              Strategy Marketplace
            </p>
            <h2 className="font-bold text-3xl tracking-tight sm:text-4xl lg:text-5xl">
              Copy Strategies from Proven Traders
            </h2>
            <p className="mt-4 text-lg text-muted-foreground leading-relaxed">
              Browse strategies ranked by verified on-chain returns. Every trade
              a strategy makes is recorded with a full thesis — no black boxes.
            </p>

            <div className="mt-8 space-y-4">
              <div className="flex items-center gap-3 text-sm">
                <TrendingUp className="h-4 w-4 text-chart-2" />
                <span className="text-muted-foreground">
                  <span className="font-medium text-foreground">
                    Verified performance
                  </span>{" "}
                  — all returns backed by on-chain proofs
                </span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <Copy className="h-4 w-4 text-chart-3" />
                <span className="text-muted-foreground">
                  <span className="font-medium text-foreground">
                    Fork any strategy
                  </span>{" "}
                  — copy and customize to fit your style
                </span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <Star className="h-4 w-4 text-chart-4" />
                <span className="text-muted-foreground">
                  <span className="font-medium text-foreground">
                    Earn as a creator
                  </span>{" "}
                  — publish strategies, earn 70% of subscriber fees
                </span>
              </div>
            </div>

            <div className="mt-8">
              <Button asChild className="gap-2" variant="outline">
                <Link href="/login">
                  Explore Marketplace
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>

          {/* ── Right: Strategy cards ── */}
          <div className="space-y-4">
            {STRATEGIES.map((strategy) => (
              <div
                className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-5 transition-all duration-300 hover:border-white/[0.12] hover:bg-white/[0.04]"
                key={strategy.name}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold">{strategy.name}</h3>
                      {strategy.official && (
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 font-semibold text-[10px] text-primary uppercase tracking-wide">
                          Official
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-muted-foreground text-xs">
                      by {strategy.creator}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-medium text-[11px] ${RISK_COLORS[strategy.risk] ?? "bg-muted text-muted-foreground"}`}
                  >
                    {strategy.risk}
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-4 gap-4 text-center">
                  <div>
                    <p className="font-bold text-lg text-success">
                      {strategy.return30d}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      30d Return
                    </p>
                  </div>
                  <div>
                    <p className="font-bold text-lg">{strategy.sharpe}</p>
                    <p className="text-[11px] text-muted-foreground">Sharpe</p>
                  </div>
                  <div>
                    <p className="font-bold text-destructive text-lg">
                      {strategy.maxDrawdown}
                    </p>
                    <p className="text-[11px] text-muted-foreground">Max DD</p>
                  </div>
                  <div>
                    <p className="font-bold text-lg">{strategy.subscribers}</p>
                    <p className="text-[11px] text-muted-foreground">
                      <Users className="mr-0.5 inline h-3 w-3" />
                      Subs
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
