'use client';

import { useState } from 'react';
import { useAuth } from '@repo/auth/hooks';
import { usePortfolio, useSubscriptions } from '../../../lib/hooks';
import { apiFetch } from '../../../lib/api';
import type { RiskProfile } from '../../../lib/types';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@repo/design-system/components/ui/card';
import { Button } from '@repo/design-system/components/ui/button';
import { Badge } from '@repo/design-system/components/ui/badge';
import { Separator } from '@repo/design-system/components/ui/separator';
import { Skeleton } from '@repo/design-system/components/ui/skeleton';
import {
  User,
  Wallet,
  Shield,
  Copy,
  Check,
  TrendingUp,
  Flame,
} from 'lucide-react';
import { cn } from '@repo/design-system/lib/utils';

const PROFILES: {
  value: RiskProfile;
  label: string;
  icon: typeof Shield;
  description: string;
}[] = [
  {
    value: 'conservative',
    label: 'Conservative',
    icon: Shield,
    description: 'Max 3% per position, 5% daily drawdown limit',
  },
  {
    value: 'balanced',
    label: 'Balanced',
    icon: TrendingUp,
    description: 'Max 8% per position, 10% daily drawdown limit',
  },
  {
    value: 'degen',
    label: 'Degen',
    icon: Flame,
    description: 'Max 15% per position, 20% daily drawdown limit',
  },
];

export default function SettingsPage() {
  const { user: authUser, getAccessToken } = useAuth();
  const { data: portfolio, loading: portfolioLoading, refetch } = usePortfolio();
  const { data: subsData } = useSubscriptions();
  const [copied, setCopied] = useState(false);
  const [updatingProfile, setUpdatingProfile] = useState(false);

  async function handleCopyAddress() {
    if (!portfolio?.walletAddress) return;
    await navigator.clipboard.writeText(portfolio.walletAddress);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleChangeRiskProfile(profile: RiskProfile) {
    setUpdatingProfile(true);
    try {
      const token = await getAccessToken();
      await apiFetch('/auth/session', {
        method: 'POST',
        token: token ?? undefined,
        body: JSON.stringify({ riskProfile: profile }),
      });
      await refetch();
    } finally {
      setUpdatingProfile(false);
    }
  }

  const subscriptions = subsData?.subscriptions?.filter((s) => s.status === 'active') ?? [];

  return (
    <div className="flex flex-col gap-8">
      <h1>Settings</h1>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <User className="h-4 w-4" />
              Profile
            </CardTitle>
            <CardDescription>Your account details</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="flex justify-between">
              <span className="text-muted-foreground text-sm">Email</span>
              <span className="text-sm">
                {authUser?.email ?? 'Not set'}
              </span>
            </div>
            <Separator />
            <div className="flex justify-between">
              <span className="text-muted-foreground text-sm">Agent Status</span>
              {portfolioLoading ? (
                <Skeleton className="h-5 w-16" />
              ) : (
                <Badge
                  variant={
                    portfolio?.agentStatus === 'active' ? 'default' : 'secondary'
                  }
                >
                  {portfolio?.agentStatus ?? 'unknown'}
                </Badge>
              )}
            </div>
            <Separator />
            <div className="flex justify-between">
              <span className="text-muted-foreground text-sm">
                Active Strategy
              </span>
              <span className="text-sm">
                {portfolio?.activeStrategyName ?? 'None'}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Wallet className="h-4 w-4" />
              Wallet
            </CardTitle>
            <CardDescription>
              Your embedded Solana wallet
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground text-sm">Address</span>
              <div className="flex items-center gap-2">
                <code className="rounded bg-muted px-2 py-1 text-xs">
                  {portfolio?.walletAddress
                    ? `${portfolio.walletAddress.slice(0, 6)}...${portfolio.walletAddress.slice(-4)}`
                    : '—'}
                </code>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={handleCopyAddress}
                  disabled={!portfolio?.walletAddress}
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-green-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </Button>
              </div>
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground text-sm">
                Delegation
              </span>
              <Badge variant="outline">Swap-only</Badge>
            </div>
            <p className="text-muted-foreground text-xs">
              Sora can only execute token swaps. SOL transfers are not permitted.
            </p>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Shield className="h-4 w-4" />
              Risk Profile
            </CardTitle>
            <CardDescription>
              Controls position sizing, drawdown limits, and stop-loss levels
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 md:grid-cols-3">
              {PROFILES.map((profile) => {
                const isActive = portfolio?.riskProfile === profile.value;
                const Icon = profile.icon;
                return (
                  <button
                    key={profile.value}
                    type="button"
                    onClick={() => handleChangeRiskProfile(profile.value)}
                    disabled={updatingProfile || isActive}
                    className={cn(
                      'flex flex-col gap-2 rounded-lg border p-4 text-left transition-colors',
                      isActive
                        ? 'border-primary bg-primary/5 ring-1 ring-primary'
                        : 'hover:border-muted-foreground/30'
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <Icon className="h-4 w-4" />
                      <span className="font-medium text-sm">
                        {profile.label}
                      </span>
                      {isActive && (
                        <Badge variant="secondary" className="ml-auto text-xs">
                          Active
                        </Badge>
                      )}
                    </div>
                    <p className="text-muted-foreground text-xs">
                      {profile.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {subscriptions.length > 0 && (
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-base">Active Subscriptions</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col gap-2">
                {subscriptions.map((sub) => (
                  <div
                    key={sub.id}
                    className="flex items-center justify-between rounded-md border p-3"
                  >
                    <div>
                      <span className="font-medium text-sm">
                        {sub.strategyName ?? 'Unknown Strategy'}
                      </span>
                      <p className="text-muted-foreground text-xs">
                        {sub.monthlyFeeUsdCents
                          ? `$${(sub.monthlyFeeUsdCents / 100).toFixed(2)}/mo`
                          : 'Free'}
                      </p>
                    </div>
                    <Badge variant="secondary">{sub.status}</Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
