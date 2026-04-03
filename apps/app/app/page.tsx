import type { Metadata } from "next";
import { Features } from "./_components/features";
import { Footer } from "./_components/footer";
import { Hero } from "./_components/hero";
import { HowItWorks } from "./_components/how-it-works";
import { Marketplace } from "./_components/marketplace";
import { Navbar } from "./_components/navbar";
import { Pricing } from "./_components/pricing";
import { Security } from "./_components/security";

const title = "Sora — AI Trading Co-pilot for Solana";
const description =
  "The only Solana trading agent with a verifiable on-chain track record. AI-powered analysis, automated execution, and wallet-level risk enforcement.";

export const metadata: Metadata = {
  title,
  description,
};

export default function LandingPage() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <Navbar />
      <main>
        <Hero />
        <Features />
        <HowItWorks />
        <Security />
        <Marketplace />
        <Pricing />
      </main>
      <Footer />
    </div>
  );
}
