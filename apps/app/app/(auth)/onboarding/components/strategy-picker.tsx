"use client";

import { Badge } from "@repo/design-system/components/ui/badge";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@repo/design-system/components/ui/card";
import { cn } from "@repo/design-system/lib/utils";
import { Check } from "lucide-react";

interface OfficialStrategy {
  description: string;
  id: string;
  name: string;
  riskLevel: string;
}

const OFFICIAL_STRATEGIES: OfficialStrategy[] = [
  {
    id: "sora-conservative",
    name: "Sora Conservative",
    description:
      "Blue-chip focus with tight risk controls. Ideal for capital preservation.",
    riskLevel: "Conservative",
  },
  {
    id: "sora-balanced",
    name: "Sora Balanced",
    description:
      "Mix of blue-chips and trending tokens. The default strategy for most users.",
    riskLevel: "Balanced",
  },
  {
    id: "sora-momentum",
    name: "Sora Momentum",
    description: "Aggressive trend-following across all token sectors.",
    riskLevel: "Degen",
  },
];

interface StrategyPickerProps {
  onChange: (value: string) => void;
  value: string;
}

export function StrategyPicker({ value, onChange }: StrategyPickerProps) {
  return (
    <div className="flex w-full max-w-2xl flex-col gap-3">
      {OFFICIAL_STRATEGIES.map((strategy) => {
        const isSelected = value === strategy.id;
        return (
          <Card
            className={cn(
              "cursor-pointer transition-all",
              isSelected && "border-primary ring-1 ring-primary"
            )}
            key={strategy.id}
            onClick={() => onChange(strategy.id)}
          >
            <CardHeader className="flex-row items-center justify-between p-4">
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <CardTitle className="text-lg!">{strategy.name}</CardTitle>
                  <Badge className="text-sm" variant="outline">
                    {strategy.riskLevel}
                  </Badge>
                  {strategy.id === "sora-balanced" && (
                    <Badge className="text-sm" variant="secondary">
                      Recommended
                    </Badge>
                  )}
                </div>
                <CardDescription className="text-sm">
                  {strategy.description}
                </CardDescription>
              </div>
              {isSelected && (
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary">
                  <Check className="h-4 w-4 text-primary-foreground" />
                </div>
              )}
            </CardHeader>
          </Card>
        );
      })}
    </div>
  );
}
