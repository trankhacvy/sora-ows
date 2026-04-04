import type {
  ExperienceLevel,
  RiskLevel,
  TradingGoal,
} from "./onboarding-types";

const PROFILE_RESPONSES: Record<
  ExperienceLevel,
  Record<TradingGoal, string>
> = {
  beginner: {
    long_term:
      "Great starting point. I'll stick to established Solana tokens with proven on-chain traction and walk you through every trade I consider.",
    active:
      "Bold choice for a newcomer. I'll keep the risk tight and show you my reasoning for each signal so you build intuition fast.",
    passive:
      "That's what I'm designed for. Deposit, pick a strategy, and I'll handle the scanning, scoring, and execution around the clock.",
    learning:
      "Smart move. I'll narrate my entire decision process \u2014 from the 7-point safety gate to the final thesis. Your personal crypto masterclass.",
  },
  intermediate: {
    long_term:
      "You know enough to be patient. I'll scan for high-conviction entries with strong holder metrics and manage your TP/SL ladder automatically.",
    active:
      "You want the edge without the screen time. I'll run momentum scans 24/7 and generate trade theses you can review or let auto-execute.",
    passive:
      "Perfect setup. You understand the game, I do the work. Every decision is logged on-chain so you can audit anytime from the governance page.",
    learning:
      "Good instinct. I'll surface the data most traders miss \u2014 whale accumulation patterns, organic score trends, and how market regime shifts affect my signals.",
  },
  experienced: {
    long_term:
      "Disciplined. I'll focus on asymmetric setups with strict risk/reward, and every signal gets an on-chain commitment before execution. Full transparency.",
    active:
      "Let's run. Aggressive scans across all token sectors, structured theses from the AI pipeline, and real-time execution. You'll see everything on the feed.",
    passive:
      "You've earned the right to step back. I'll run the full pipeline autonomously \u2014 safety gate, scoring, risk engine, execution. Audit it all in governance.",
    learning:
      "Even veterans find edge in watching the process. I'll show you how my composite scoring, market regime detection, and adaptive weight system work under the hood.",
  },
};

export function getProfileResponse(
  experience: ExperienceLevel,
  goal: TradingGoal
): string {
  return PROFILE_RESPONSES[experience][goal];
}

const RISK_RESPONSES: Record<RiskLevel, string> = {
  conservative:
    "Capital preservation mode. Max 3% per trade, 5% daily drawdown circuit breaker, and a 3-tier TP ladder. Your signing key stays locked if any limit is breached.",
  balanced:
    "Solid middle ground. Up to 8% per trade, 10% daily drawdown tolerance, 3-tier TP ladder. Enough room for upside without exposing the portfolio.",
  aggressive:
    "Full send. 15% per trade, 20% daily drawdown tolerance, 4-tier TP ladder to ride winners. The risk engine still protects you \u2014 just with a longer leash.",
};

export function getRiskResponse(risk: RiskLevel): string {
  return RISK_RESPONSES[risk];
}

interface StrategyRecommendation {
  id: string;
  reason: string;
}

const STRATEGY_RECOMMENDATIONS: Record<RiskLevel, StrategyRecommendation> = {
  conservative: {
    id: "sora-conservative",
    reason:
      "For your risk profile, Sora Conservative is the best fit. It targets blue-chip Solana tokens with tight stops and only trades when the composite score is high.",
  },
  balanced: {
    id: "sora-balanced",
    reason:
      "Sora Balanced fits your profile well. It blends blue-chips with trending tokens, keeps drawdowns under 10%, and uses a 3-step take-profit ladder.",
  },
  aggressive: {
    id: "sora-momentum",
    reason:
      "For your profile, Sora Momentum is the play. It scans every token sector, captures short-term swings, and uses a 4-tier TP ladder to maximize winners.",
  },
};

export function getStrategyRecommendation(
  risk: RiskLevel
): StrategyRecommendation {
  return STRATEGY_RECOMMENDATIONS[risk];
}

export const DEMO_INTRO =
  "I'm pulling the top trending Solana tokens right now and running them through my safety gate...";

export const DEMO_COMPLETE_WITH_SIGNAL =
  "Pipeline complete. I found tokens worth watching. Once your agent is live, I'll generate full trade theses and execute when the scores are right.";

export const DEMO_COMPLETE_NO_SIGNAL =
  "None passed all my checks this round \u2014 that's by design. I reject ~76% of tokens at the safety gate alone. When I find a real opportunity, you'll see a full thesis with entry, TP, and SL.";
