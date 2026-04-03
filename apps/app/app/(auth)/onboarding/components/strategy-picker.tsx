'use client';

import { Check } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@repo/design-system/components/ui/card';
import { Badge } from '@repo/design-system/components/ui/badge';
import { cn } from '@repo/design-system/lib/utils';

interface OfficialStrategy {
  id: string;
  name: string;
  description: string;
  riskLevel: string;
}

const OFFICIAL_STRATEGIES: OfficialStrategy[] = [
  {
    id: 'sora-conservative',
    name: 'Sora Conservative',
    description: 'Blue-chip focus with tight risk controls. Ideal for capital preservation.',
    riskLevel: 'Conservative',
  },
  {
    id: 'sora-balanced',
    name: 'Sora Balanced',
    description: 'Mix of blue-chips and trending tokens. The default strategy for most users.',
    riskLevel: 'Balanced',
  },
  {
    id: 'sora-momentum',
    name: 'Sora Momentum',
    description: 'Aggressive trend-following across all token sectors.',
    riskLevel: 'Degen',
  },
];

interface StrategyPickerProps {
  value: string;
  onChange: (value: string) => void;
}

export function StrategyPicker({ value, onChange }: StrategyPickerProps) {
  return (
    <div className="flex w-full max-w-2xl flex-col gap-3">
      {OFFICIAL_STRATEGIES.map((strategy) => {
        const isSelected = value === strategy.id;
        return (
          <Card
            key={strategy.id}
            className={cn(
              'cursor-pointer transition-all',
              isSelected && 'border-primary ring-1 ring-primary'
            )}
            onClick={() => onChange(strategy.id)}
          >
            <CardHeader className="flex-row items-center justify-between p-4">
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <CardTitle className="text-base">{strategy.name}</CardTitle>
                  <Badge variant="outline" className="text-[10px]">{strategy.riskLevel}</Badge>
                  {strategy.id === 'sora-balanced' && (
                    <Badge variant="secondary" className="text-[10px]">Recommended</Badge>
                  )}
                </div>
                <CardDescription className="text-xs">{strategy.description}</CardDescription>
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
