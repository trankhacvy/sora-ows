import { cn } from "@repo/design-system/lib/utils";
import {
  BadgeCheck,
  Bot,
  Lock,
  MessageCircle,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";

const FEATURES = [
  {
    icon: Bot,
    title: "AutoTrade Mode",
    description:
      "Fully autonomous 24/7 trading. Sora scans hundreds of tokens, analyzes signals, and executes — you get notified of every move with a full investment thesis.",
    iconClass: "text-primary bg-primary/10",
  },
  {
    icon: ShieldCheck,
    title: "7-Point Safety Gate",
    description:
      "Every token passes 7 automated checks — freeze authority, mint authority, liquidity lock, organic volume, and more. Filters 76% of tokens before analysis even begins.",
    iconClass: "text-chart-2 bg-chart-2/10",
  },
  {
    icon: BadgeCheck,
    title: "Verifiable Track Record",
    description:
      "Every signal is cryptographically logged on Solana before execution. Verify on Solscan that Sora predicted the trade before making it — not after.",
    iconClass: "text-chart-3 bg-chart-3/10",
  },
  {
    icon: MessageCircle,
    title: "Co-pilot Chat",
    description:
      '"Why are you confident about this?" "What\'s the worst case?" "Should I hold overnight?" Ask your agent anything and get reasoned, contextual answers.',
    iconClass: "text-chart-4 bg-chart-4/10",
  },
  {
    icon: Lock,
    title: "Wallet-Level Risk Control",
    description:
      "Risk limits aren't just app code — they're enforced cryptographically by the Open Wallet Standard. The private key never decrypts unless every policy passes.",
    iconClass: "text-chart-5 bg-chart-5/10",
  },
  {
    icon: TrendingUp,
    title: "Smart Regime Detection",
    description:
      "Automatically adapts to market conditions. Momentum strategies in bull trends, mean-reversion when sideways, capital protection in crashes. No manual switching.",
    iconClass: "text-primary bg-primary/10",
  },
];

export function Features() {
  return (
    <section className="relative py-24 md:py-32" id="features">
      {/* Subtle background orb */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 h-[400px] w-[400px] -translate-x-1/2 rounded-full bg-[oklch(0.50_0.18_290)]/10 blur-[120px]"
      />

      <div className="relative mx-auto max-w-7xl px-6 lg:px-8">
        {/* Section heading */}
        <div className="mx-auto max-w-2xl text-center">
          <p className="mb-3 font-medium text-primary text-sm uppercase tracking-wider">
            Features
          </p>
          <h2 className="font-bold text-3xl tracking-tight sm:text-4xl lg:text-5xl">
            Everything you need to trade with confidence
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Sora combines AI analysis, autonomous execution, and cryptographic
            risk enforcement into a single trading agent.
          </p>
        </div>

        {/* Feature grid */}
        <div className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <div
              className="group relative rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6 transition-all duration-300 hover:border-white/[0.12] hover:bg-white/[0.04]"
              key={feature.title}
            >
              <div
                className={cn(
                  "mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl",
                  feature.iconClass
                )}
              >
                <feature.icon className="h-5 w-5" />
              </div>
              <h3 className="mb-2 font-semibold text-lg">{feature.title}</h3>
              <p className="text-muted-foreground text-sm leading-relaxed">
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
