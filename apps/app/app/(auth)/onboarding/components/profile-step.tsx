"use client";

import { Card, CardContent } from "@repo/design-system/components/ui/card";
import { cn } from "@repo/design-system/lib/utils";
import type { LucideIcon } from "lucide-react";
import {
  Crown,
  GraduationCap,
  Landmark,
  Moon,
  Sprout,
  TrendingUp,
  Zap,
} from "lucide-react";
import { getProfileResponse } from "../lib/onboarding-responses";
import type { ExperienceLevel, TradingGoal } from "../lib/onboarding-types";
import { SoraResponse } from "./sora-response";

const EXPERIENCE_OPTIONS: {
  value: ExperienceLevel;
  label: string;
  description: string;
  icon: LucideIcon;
}[] = [
  {
    value: "beginner",
    label: "First time on Solana",
    description: "Never traded crypto or just exploring DeFi",
    icon: Sprout,
  },
  {
    value: "intermediate",
    label: "Traded a few times",
    description: "Swapped tokens before, know the basics of wallets and DEXs",
    icon: TrendingUp,
  },
  {
    value: "experienced",
    label: "DeFi veteran",
    description: "Run strategies, read charts, and manage risk actively",
    icon: Crown,
  },
];

const GOAL_OPTIONS: {
  value: TradingGoal;
  label: string;
  description: string;
  icon: LucideIcon;
}[] = [
  {
    value: "long_term",
    label: "Stack and hold",
    description: "Accumulate strong tokens over weeks and months",
    icon: Landmark,
  },
  {
    value: "active",
    label: "Catch every move",
    description: "Scan trending tokens and trade momentum in real-time",
    icon: Zap,
  },
  {
    value: "passive",
    label: "Set it and forget it",
    description: "Let Sora run autonomously while you do other things",
    icon: Moon,
  },
  {
    value: "learning",
    label: "Watch and learn",
    description: "See how an AI agent analyzes tokens and makes decisions",
    icon: GraduationCap,
  },
];

interface ProfileStepProps {
  experience: ExperienceLevel | null;
  goal: TradingGoal | null;
  onExperienceChange: (value: ExperienceLevel) => void;
  onGoalChange: (value: TradingGoal) => void;
}

export function ProfileStep({
  experience,
  goal,
  onExperienceChange,
  onGoalChange,
}: ProfileStepProps) {
  const response =
    experience && goal ? getProfileResponse(experience, goal) : null;

  return (
    <div className="flex w-full max-w-2xl flex-col gap-8">
      <div className="flex flex-col gap-3">
        <h3 className="font-medium text-base text-muted-foreground">
          How well do you know Solana?
        </h3>
        <div className="grid gap-3 sm:grid-cols-3">
          {EXPERIENCE_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const selected = experience === opt.value;
            return (
              <Card
                className={cn(
                  "cursor-pointer transition-all hover:border-primary/50",
                  selected && "border-primary ring-1 ring-primary"
                )}
                key={opt.value}
                onClick={() => onExperienceChange(opt.value)}
              >
                <CardContent className="flex flex-col gap-2 p-4">
                  <Icon
                    className={cn(
                      "h-5 w-5",
                      selected ? "text-primary" : "text-muted-foreground"
                    )}
                  />
                  <span className="font-medium text-base">{opt.label}</span>
                  <span className="text-muted-foreground text-sm">
                    {opt.description}
                  </span>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <h3 className="font-medium text-base text-muted-foreground">
          What should Sora optimize for?
        </h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {GOAL_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const selected = goal === opt.value;
            return (
              <Card
                className={cn(
                  "cursor-pointer transition-all hover:border-primary/50",
                  selected && "border-primary ring-1 ring-primary"
                )}
                key={opt.value}
                onClick={() => onGoalChange(opt.value)}
              >
                <CardContent className="flex items-center gap-3 p-4">
                  <Icon
                    className={cn(
                      "h-5 w-5 shrink-0",
                      selected ? "text-primary" : "text-muted-foreground"
                    )}
                  />
                  <div>
                    <span className="font-medium text-base">{opt.label}</span>
                    <p className="text-muted-foreground text-sm">
                      {opt.description}
                    </p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      {response && <SoraResponse text={response} />}
    </div>
  );
}
