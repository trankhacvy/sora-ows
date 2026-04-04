"use client";

import { Card, CardContent } from "@repo/design-system/components/ui/card";
import { cn } from "@repo/design-system/lib/utils";
import type { LucideIcon } from "lucide-react";
import { Flame, Shield, TrendingUp } from "lucide-react";
import { getRiskResponse } from "../lib/onboarding-responses";
import type { RiskLevel } from "../lib/onboarding-types";
import { RiskChartPreview } from "./risk-chart-preview";
import { SoraResponse } from "./sora-response";

const RISK_OPTIONS: {
  value: RiskLevel;
  label: string;
  tagline: string;
  icon: LucideIcon;
  details: string[];
}[] = [
  {
    value: "conservative",
    label: "Conservative",
    tagline: "Protect capital first. Steady, lower-risk trades.",
    icon: Shield,
    details: [
      "Max 3% per trade",
      "5% daily drawdown limit",
      "3-step TP ladder",
    ],
  },
  {
    value: "balanced",
    label: "Balanced",
    tagline: "Mix of safety and opportunity. Moderate risk.",
    icon: TrendingUp,
    details: [
      "Max 8% per trade",
      "10% daily drawdown limit",
      "3-step TP ladder",
    ],
  },
  {
    value: "aggressive",
    label: "Aggressive",
    tagline: "Higher risk for higher reward potential.",
    icon: Flame,
    details: [
      "Max 15% per trade",
      "20% daily drawdown limit",
      "4-step TP ladder",
    ],
  },
];

interface RiskStepProps {
  onChange: (value: RiskLevel) => void;
  value: RiskLevel | null;
}

export function RiskStep({ value, onChange }: RiskStepProps) {
  const response = value ? getRiskResponse(value) : null;

  return (
    <div className="flex w-full max-w-2xl flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-3">
        {RISK_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const selected = value === opt.value;
          return (
            <Card
              className={cn(
                "cursor-pointer transition-all hover:border-primary/50",
                selected && "border-primary ring-1 ring-primary"
              )}
              key={opt.value}
              onClick={() => onChange(opt.value)}
            >
              <CardContent className="flex flex-col gap-3 p-4">
                <div className="flex items-center gap-2">
                  <Icon
                    className={cn(
                      "h-5 w-5",
                      selected ? "text-primary" : "text-muted-foreground"
                    )}
                  />
                  <span className="font-medium text-base">{opt.label}</span>
                </div>
                <p className="text-muted-foreground text-sm">{opt.tagline}</p>
                <ul className="flex flex-col gap-1 italic">
                  {opt.details.map((d) => (
                    <li
                      className="font-medium text-secondary-foreground text-xs"
                      key={d}
                    >
                      {d}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {value && <RiskChartPreview risk={value} />}
      {response && <SoraResponse text={response} />}
    </div>
  );
}
