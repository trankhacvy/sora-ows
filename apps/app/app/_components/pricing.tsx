import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";

const PLANS = [
  {
    name: "Free",
    tagline: "Get started with AI trading",
    price: "$0",
    period: "forever",
    features: [
      "1 official strategy (Sora Conservative)",
      "Up to $1,000 managed capital",
      "0.75% trading fee per trade",
      "Basic performance dashboard",
      "5 backtests per month",
    ],
    cta: "Get Started Free",
    featured: false,
  },
  {
    name: "Pro",
    tagline: "For serious traders",
    price: "$99",
    period: "/month",
    features: [
      "All 5 official strategies",
      "Up to $50,000 managed capital",
      "0.50% trading fee (reduced)",
      "Full marketplace access",
      "Unlimited backtests",
      "Co-pilot chat on all positions",
      "Priority execution queue",
    ],
    cta: "Start Pro Trial",
    featured: true,
  },
  {
    name: "Unlimited",
    tagline: "For professionals & creators",
    price: "$299",
    period: "/month",
    features: [
      "Unlimited managed capital",
      "0.25% trading fee",
      "Everything in Pro",
      "Custom strategy creation & publishing",
      "Creator revenue program (70% rev share)",
      "API access for programmatic management",
      "Early access to new features",
    ],
    cta: "Go Unlimited",
    featured: false,
  },
];

export function Pricing() {
  return (
    <section className="relative py-24 md:py-32" id="pricing">
      {/* Background orb */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/10 blur-[140px]"
      />

      <div className="relative mx-auto max-w-7xl px-6 lg:px-8">
        {/* Section heading */}
        <div className="mx-auto max-w-2xl text-center">
          <p className="mb-3 font-medium text-primary text-sm uppercase tracking-wider">
            Pricing
          </p>
          <h2 className="font-bold text-3xl tracking-tight sm:text-4xl lg:text-5xl">
            Simple, transparent pricing
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Start free. Upgrade when you&apos;re ready to get serious. No hidden
            fees.
          </p>
        </div>

        {/* Pricing grid */}
        <div className="mt-16 grid gap-6 lg:grid-cols-3">
          {PLANS.map((plan) => (
            <div
              className={cn(
                "relative flex flex-col rounded-2xl border p-6 transition-all duration-300 md:p-8",
                plan.featured
                  ? "scale-[1.02] border-primary/30 bg-primary/[0.04] shadow-lg shadow-primary/5 lg:scale-105"
                  : "border-white/[0.06] bg-white/[0.02] hover:border-white/[0.12]"
              )}
              key={plan.name}
            >
              {/* Popular badge */}
              {plan.featured && (
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-primary px-4 py-1 font-semibold text-primary-foreground text-xs">
                  Most Popular
                </div>
              )}

              {/* Header */}
              <div className="mb-6">
                <h3 className="font-bold text-xl">{plan.name}</h3>
                <p className="mt-1 text-muted-foreground text-sm">
                  {plan.tagline}
                </p>
              </div>

              {/* Price */}
              <div className="mb-6">
                <span className="font-bold text-4xl tracking-tight">
                  {plan.price}
                </span>
                <span className="ml-1 text-muted-foreground text-sm">
                  {plan.period}
                </span>
              </div>

              {/* CTA */}
              <Button
                asChild
                className="mb-8 w-full"
                variant={plan.featured ? "default" : "outline"}
              >
                <Link href="/login">
                  {plan.cta}
                  {plan.featured && <ArrowRight className="ml-1.5 h-4 w-4" />}
                </Link>
              </Button>

              {/* Features */}
              <ul className="flex-1 space-y-3">
                {plan.features.map((feature) => (
                  <li className="flex items-start gap-3 text-sm" key={feature}>
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span className="text-muted-foreground">{feature}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Strategy subscriptions note */}
        <p className="mt-12 text-center text-muted-foreground text-sm">
          Community strategies: $9–$99/month per strategy (set by creator).
          Creators earn 70% of subscription revenue.
        </p>
      </div>
    </section>
  );
}
