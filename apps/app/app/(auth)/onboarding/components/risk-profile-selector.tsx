'use client';

import { Shield, TrendingUp, Flame } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@repo/design-system/components/ui/card';
import { cn } from '@repo/design-system/lib/utils';
import type { RiskProfile } from '../../../../lib/types';

const PROFILES: {
  value: RiskProfile;
  label: string;
  description: string;
  icon: typeof Shield;
  details: string[];
}[] = [
  {
    value: 'conservative',
    label: 'Conservative',
    description: 'Low risk, steady gains',
    icon: Shield,
    details: [
      'Max 3% of portfolio per trade',
      '5% daily drawdown limit',
      'Tight stop-losses',
      'Best for cautious allocators',
    ],
  },
  {
    value: 'balanced',
    label: 'Balanced',
    description: 'Moderate risk and reward',
    icon: TrendingUp,
    details: [
      'Max 8% of portfolio per trade',
      '10% daily drawdown limit',
      'Moderate stop-losses',
      'Default for most traders',
    ],
  },
  {
    value: 'degen',
    label: 'Degen',
    description: 'High risk, high potential',
    icon: Flame,
    details: [
      'Max 15% of portfolio per trade',
      '20% daily drawdown limit',
      'Wider stops for volatile plays',
      'For experienced traders only',
    ],
  },
];

interface RiskProfileSelectorProps {
  value: RiskProfile;
  onChange: (value: RiskProfile) => void;
}

export function RiskProfileSelector({ value, onChange }: RiskProfileSelectorProps) {
  return (
    <div className="grid w-full max-w-3xl gap-4 sm:grid-cols-3">
      {PROFILES.map((profile) => {
        const Icon = profile.icon;
        const isSelected = value === profile.value;
        return (
          <Card
            key={profile.value}
            className={cn(
              'cursor-pointer transition-all',
              isSelected && 'border-primary ring-1 ring-primary'
            )}
            onClick={() => onChange(profile.value)}
          >
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Icon className={cn('h-5 w-5', isSelected ? 'text-primary' : 'text-muted-foreground')} />
                <CardTitle className="text-lg">{profile.label}</CardTitle>
              </div>
              <CardDescription>{profile.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="flex flex-col gap-1.5">
                {profile.details.map((detail) => (
                  <li key={detail} className="text-muted-foreground text-xs">
                    • {detail}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
