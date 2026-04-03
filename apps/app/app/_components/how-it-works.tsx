import { SlidersHorizontal, UserPlus, Wallet, Zap } from "lucide-react";

const STEPS = [
  {
    number: "01",
    icon: UserPlus,
    title: "Sign Up in 60 Seconds",
    description:
      "Google, email, or magic link. No wallet setup, no seed phrases, no crypto knowledge required.",
  },
  {
    number: "02",
    icon: Wallet,
    title: "Fund Your Wallet",
    description:
      "Credit card via MoonPay or transfer from an existing wallet. Your OWS wallet is created automatically.",
  },
  {
    number: "03",
    icon: SlidersHorizontal,
    title: "Pick Your Risk Profile",
    description:
      "Conservative, Balanced, or Degen. The risk policy is cryptographically enforced from your very first trade.",
  },
  {
    number: "04",
    icon: Zap,
    title: "Watch Sora Trade",
    description:
      "24/7 automated analysis and execution with full transparency. Every trade explained, every prediction verified on-chain.",
  },
];

export function HowItWorks() {
  return (
    <section className="relative py-24 md:py-32" id="how-it-works">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        {/* Section heading */}
        <div className="mx-auto max-w-2xl text-center">
          <p className="mb-3 font-medium text-primary text-sm uppercase tracking-wider">
            How It Works
          </p>
          <h2 className="font-bold text-3xl tracking-tight sm:text-4xl lg:text-5xl">
            From zero to AI-managed portfolio in 5&nbsp;minutes
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            No crypto experience needed. Sora handles the complexity so you
            don&apos;t have to.
          </p>
        </div>

        {/* Steps grid */}
        <div className="relative mt-16 grid gap-8 md:grid-cols-2 lg:grid-cols-4">
          {/* Connector line (desktop) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-10 right-[calc(12.5%+24px)] left-[calc(12.5%+24px)] hidden h-px border-border/60 border-t border-dashed lg:block"
          />

          {STEPS.map((step) => (
            <div
              className="relative flex flex-col items-center text-center"
              key={step.number}
            >
              {/* Number circle */}
              <div className="relative z-10 mb-5 flex h-12 w-12 items-center justify-center rounded-full border-2 border-primary/40 bg-primary/10 font-bold text-primary text-sm">
                {step.number}
              </div>

              {/* Icon */}
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-muted/40">
                <step.icon className="h-5 w-5 text-muted-foreground" />
              </div>

              <h3 className="mb-2 font-semibold text-lg">{step.title}</h3>
              <p className="max-w-xs text-muted-foreground text-sm leading-relaxed">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
