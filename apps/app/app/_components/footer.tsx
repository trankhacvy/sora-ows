import { Button } from "@repo/design-system/components/ui/button";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

/* ─────────────────────────── CTA Section ─────────────────────────── */

function CallToAction() {
  return (
    <section className="relative overflow-hidden py-24 md:py-32">
      {/* Background glow */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute top-1/2 left-1/2 h-[500px] w-[700px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/15 blur-[120px]" />
      </div>

      <div className="relative mx-auto max-w-3xl px-6 text-center lg:px-8">
        <h2 className="font-bold text-3xl tracking-tight sm:text-5xl lg:text-6xl">
          Start Trading with{" "}
          <span className="bg-gradient-to-r from-foreground to-primary bg-clip-text text-transparent">
            AI Today
          </span>
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-lg text-muted-foreground">
          Join thousands of traders who trust Sora with their Solana portfolio.
          Every prediction verified. Every risk enforced.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row">
          <Button asChild className="h-12 px-8 text-base" size="lg">
            <Link href="/login">
              Get Started Free
              <ArrowRight className="ml-1.5 h-4 w-4" />
            </Link>
          </Button>
        </div>
        <p className="mt-4 text-muted-foreground text-xs">
          No credit card required &middot; Free tier available &middot; Cancel
          anytime
        </p>
      </div>
    </section>
  );
}

/* ─────────────────────────── Footer Links ─────────────────────────── */

const FOOTER_LINKS = {
  Product: [
    { label: "Features", href: "#features" },
    { label: "Pricing", href: "#pricing" },
    { label: "Security", href: "#security" },
    { label: "How It Works", href: "#how-it-works" },
  ],
  Resources: [
    { label: "Documentation", href: "#" },
    { label: "API Reference", href: "#" },
    { label: "Help Center", href: "#" },
    { label: "Blog", href: "#" },
  ],
  Legal: [
    { label: "Terms of Service", href: "#" },
    { label: "Privacy Policy", href: "#" },
    { label: "Risk Disclaimer", href: "#" },
  ],
};

function FooterLinks() {
  return (
    <footer className="border-border/50 border-t">
      <div className="mx-auto max-w-7xl px-6 py-12 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div>
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary shadow-lg shadow-primary/20">
                <svg
                  aria-hidden="true"
                  className="h-[18px] w-[18px] text-primary-foreground"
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
            <p className="mt-3 max-w-xs text-muted-foreground text-sm leading-relaxed">
              AI-powered trading co-pilot for Solana with a verifiable on-chain
              track record.
            </p>
          </div>

          {/* Link columns */}
          {Object.entries(FOOTER_LINKS).map(([heading, links]) => (
            <div key={heading}>
              <h4 className="mb-4 font-semibold text-sm">{heading}</h4>
              <ul className="space-y-2.5">
                {links.map((link) => (
                  <li key={link.label}>
                    <a
                      className="text-muted-foreground text-sm transition-colors hover:text-foreground"
                      href={link.href}
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom bar */}
        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-border/50 border-t pt-8 sm:flex-row">
          <p className="text-muted-foreground text-xs">
            &copy; {new Date().getFullYear()} Sora. All rights reserved.
          </p>
          <p className="text-muted-foreground text-xs">
            Trading involves risk. Past performance does not guarantee future
            results.
          </p>
        </div>
      </div>
    </footer>
  );
}

/* ─────────────────────────── Combined Export ─────────────────────────── */

export function Footer() {
  return (
    <>
      <CallToAction />
      <FooterLinks />
    </>
  );
}
