"use client";

import { useAuth } from "@repo/auth/hooks";
import { Button } from "@repo/design-system/components/ui/button";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch } from "../../../lib/api";
import { DemoStep } from "./components/demo-step";
import { ProfileStep } from "./components/profile-step";
import { RiskStep } from "./components/risk-step";
import { StrategyStep } from "./components/strategy-step";
import type {
  ExperienceLevel,
  RiskLevel,
  TradingGoal,
} from "./lib/onboarding-types";
import { RISK_TO_DB } from "./lib/onboarding-types";

type Step = "profile" | "risk" | "strategy" | "demo";
const STEP_ORDER: Step[] = ["profile", "risk", "strategy", "demo"];

const STEP_HEADERS: Record<Step, { title: string; subtitle: string }> = {
  profile: {
    title: "Tell Sora about yourself",
    subtitle:
      "Your answers shape how Sora scans, scores, and trades. There's no wrong setup.",
  },
  risk: {
    title: "Set your risk boundaries",
    subtitle:
      "This controls position sizing, stop-losses, and daily drawdown limits at the wallet level.",
  },
  strategy: {
    title: "Pick your trading strategy",
    subtitle:
      "Sora matched these to your profile. You can switch anytime from settings.",
  },
  demo: {
    title: "See Sora in action",
    subtitle:
      "A live preview of how Sora analyzes trending Solana tokens right now.",
  },
};

export default function OnboardingPage() {
  const [step, setStep] = useState<Step>("profile");
  const [experience, setExperience] = useState<ExperienceLevel | null>(null);
  const [goal, setGoal] = useState<TradingGoal | null>(null);
  const [risk, setRisk] = useState<RiskLevel | null>(null);
  const [strategyId, setStrategyId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { getAccessToken } = useAuth();
  const router = useRouter();

  const stepIndex = STEP_ORDER.indexOf(step);
  const header = STEP_HEADERS[step];

  const canContinue = (() => {
    switch (step) {
      case "profile":
        return experience !== null && goal !== null;
      case "risk":
        return risk !== null;
      case "strategy":
        return strategyId !== null;
      case "demo":
        return true;
    }
  })();

  async function handleFinish() {
    setIsSubmitting(true);
    try {
      const token = await getAccessToken();
      await apiFetch("/auth/session", {
        method: "POST",
        token: token ?? undefined,
        body: JSON.stringify({
          riskProfile: risk ? RISK_TO_DB[risk] : "balanced",
          strategyId: strategyId ?? undefined,
        }),
      });
      router.replace("/portfolio");
    } catch {
      setIsSubmitting(false);
    }
  }

  function handleNext() {
    const nextIndex = stepIndex + 1;
    if (nextIndex < STEP_ORDER.length) {
      setStep(STEP_ORDER[nextIndex]);
    } else {
      handleFinish();
    }
  }

  function handleBack() {
    const prevIndex = stepIndex - 1;
    if (prevIndex >= 0) {
      setStep(STEP_ORDER[prevIndex]);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-background p-8">
      <div className="flex items-center gap-2">
        {STEP_ORDER.map((s, i) => (
          <div className="flex items-center gap-2" key={s}>
            <div
              className={`flex h-2 w-2 rounded-full transition-all ${
                i <= stepIndex ? "scale-125 bg-primary" : "bg-muted"
              }`}
            />
            {i < STEP_ORDER.length - 1 && (
              <div
                className={`h-px w-6 ${i < stepIndex ? "bg-primary" : "bg-muted"}`}
              />
            )}
          </div>
        ))}
      </div>

      <div className="flex flex-col items-center gap-2">
        <h1 className="font-bold text-2xl tracking-tight">{header.title}</h1>
        <p className="max-w-lg text-center text-muted-foreground">
          {header.subtitle}
        </p>
      </div>

      {step === "profile" && (
        <ProfileStep
          experience={experience}
          goal={goal}
          onExperienceChange={setExperience}
          onGoalChange={setGoal}
        />
      )}
      {step === "risk" && <RiskStep onChange={setRisk} value={risk} />}
      {step === "strategy" && risk && (
        <StrategyStep onChange={setStrategyId} risk={risk} value={strategyId} />
      )}
      {step === "demo" && <DemoStep />}

      <div className="flex items-center gap-4">
        {stepIndex > 0 && (
          <Button onClick={handleBack} variant="outline">
            Back
          </Button>
        )}
        <Button disabled={!canContinue || isSubmitting} onClick={handleNext}>
          {step === "demo"
            ? isSubmitting
              ? "Setting up..."
              : "Go to Dashboard"
            : "Continue"}
        </Button>
      </div>
    </div>
  );
}
