"use client";

import { Badge } from "@repo/design-system/components/ui/badge";
import { Card, CardContent } from "@repo/design-system/components/ui/card";
import { cn } from "@repo/design-system/lib/utils";
import { Check, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { apiFetch } from "../../../../lib/api";
import { getStrategyRecommendation } from "../lib/onboarding-responses";
import type { RiskLevel } from "../lib/onboarding-types";
import { SoraResponse } from "./sora-response";

interface StrategyItem {
  id: string;
  name: string;
  description: string | null;
}

interface StrategyStepProps {
  onChange: (strategyId: string) => void;
  risk: RiskLevel;
  value: string | null;
}

const RISK_TO_STRATEGY_NAME: Record<RiskLevel, string> = {
  conservative: "Sora Conservative",
  balanced: "Sora Balanced",
  aggressive: "Sora Momentum",
};

export function StrategyStep({ risk, value, onChange }: StrategyStepProps) {
  const [analyzing, setAnalyzing] = useState(true);
  const [strategies, setStrategies] = useState<StrategyItem[]>([]);
  const loaded = useRef(false);
  const recommendation = getStrategyRecommendation(risk);
  const recommendedName = RISK_TO_STRATEGY_NAME[risk];

  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;

    apiFetch<{ strategies: StrategyItem[] }>("/strategies")
      .then(({ strategies: s }) => setStrategies(s))
      .catch(() => {});
  }, []);

  useEffect(() => {
    setAnalyzing(true);
    const timer = setTimeout(() => setAnalyzing(false), 2000);
    return () => clearTimeout(timer);
  }, [risk]);

  // Auto-select recommended strategy when strategies load
  useEffect(() => {
    if (!value && strategies.length > 0) {
      const match = strategies.find((s) => s.name === recommendedName);
      if (match) onChange(match.id);
    }
  }, [strategies, value, recommendedName, onChange]);

  if (analyzing) {
    return (
      <div className="flex w-full max-w-2xl flex-col items-center gap-4 py-12">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
          <Sparkles className="h-6 w-6 animate-pulse text-primary" />
        </div>
        <p className="animate-pulse text-muted-foreground text-sm">
          Analyzing your profile...
        </p>
      </div>
    );
  }

  return (
    <div className="flex w-full max-w-2xl flex-col gap-6">
      <SoraResponse text={recommendation.reason} />

      <div className="flex flex-col gap-3">
        {strategies.map((strategy) => {
          const isRecommended = strategy.name === recommendedName;
          const isSelected = value === strategy.id;
          return (
            <Card
              className={cn(
                "cursor-pointer transition-all hover:border-primary/50",
                isSelected && "border-primary ring-1 ring-primary",
                isRecommended && !isSelected && "border-primary/30"
              )}
              key={strategy.id}
              onClick={() => onChange(strategy.id)}
            >
              <CardContent className="flex items-center justify-between p-4">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-lg">{strategy.name}</span>
                    {isRecommended && (
                      <Badge className="border-0 bg-primary/10 text-primary text-xs">
                        Recommended for you
                      </Badge>
                    )}
                  </div>
                  <p className="text-muted-foreground text-sm">
                    {strategy.description}
                  </p>
                </div>
                {isSelected && (
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary">
                    <Check className="h-4 w-4 text-primary-foreground" />
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <p className="text-center text-muted-foreground text-sm">
        You can always change your strategy in settings
      </p>
    </div>
  );
}
