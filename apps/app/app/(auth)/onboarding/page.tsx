'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@repo/auth/hooks';
import { Button } from '@repo/design-system/components/ui/button';
import { apiFetch } from '../../../lib/api';
import type { RiskProfile } from '../../../lib/types';
import { RiskProfileSelector } from './components/risk-profile-selector';
import { StrategyPicker } from './components/strategy-picker';
import { WalletFunding } from './components/wallet-funding';

type Step = 'risk' | 'strategy' | 'fund';

const STEPS: { key: Step; title: string; subtitle: string }[] = [
  {
    key: 'risk',
    title: 'Choose Your Risk Profile',
    subtitle: 'This controls position sizing, stop-losses, and daily drawdown limits. You can change it later.',
  },
  {
    key: 'strategy',
    title: 'Pick a Strategy',
    subtitle: 'Choose a default strategy or browse the marketplace later.',
  },
  {
    key: 'fund',
    title: 'Fund Your Wallet',
    subtitle: 'Transfer SOL or USDC to get started. You can skip this and do it later.',
  },
];

export default function OnboardingPage() {
  const [step, setStep] = useState<Step>('risk');
  const [riskProfile, setRiskProfile] = useState<RiskProfile>('balanced');
  const [strategyId, setStrategyId] = useState('sora-balanced');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { getAccessToken } = useAuth();
  const router = useRouter();

  const currentStep = STEPS.findIndex((s) => s.key === step);
  const stepConfig = STEPS[currentStep];

  async function handleFinish() {
    setIsSubmitting(true);
    try {
      const token = await getAccessToken();
      await apiFetch('/auth/session', {
        method: 'POST',
        token: token ?? undefined,
        body: JSON.stringify({ riskProfile, strategyId }),
      });
      router.replace('/portfolio');
    } catch {
      setIsSubmitting(false);
    }
  }

  function handleNext() {
    if (step === 'risk') setStep('strategy');
    else if (step === 'strategy') setStep('fund');
    else handleFinish();
  }

  function handleBack() {
    if (step === 'strategy') setStep('risk');
    else if (step === 'fund') setStep('strategy');
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-background p-8">
      <div className="flex items-center gap-2">
        {STEPS.map((s, i) => (
          <div key={s.key} className="flex items-center gap-2">
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-medium ${
                i <= currentStep
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground'
              }`}
            >
              {i + 1}
            </div>
            {i < STEPS.length - 1 && (
              <div className={`h-px w-8 ${i < currentStep ? 'bg-primary' : 'bg-muted'}`} />
            )}
          </div>
        ))}
      </div>

      <div className="flex flex-col items-center gap-2">
        <h1 className="font-bold text-2xl tracking-tight">{stepConfig.title}</h1>
        <p className="max-w-lg text-center text-muted-foreground text-sm">
          {stepConfig.subtitle}
        </p>
      </div>

      {step === 'risk' && <RiskProfileSelector value={riskProfile} onChange={setRiskProfile} />}
      {step === 'strategy' && <StrategyPicker value={strategyId} onChange={setStrategyId} />}
      {step === 'fund' && <WalletFunding />}

      <div className="flex items-center gap-4">
        {step !== 'risk' && (
          <Button variant="outline" onClick={handleBack}>
            Back
          </Button>
        )}
        <Button onClick={handleNext} disabled={isSubmitting}>
          {step === 'fund' ? (isSubmitting ? 'Setting up...' : 'Go to Dashboard') : 'Continue'}
        </Button>
        {step === 'fund' && (
          <Button variant="ghost" onClick={handleFinish} disabled={isSubmitting}>
            Skip for now
          </Button>
        )}
      </div>
    </div>
  );
}
