'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@repo/auth/hooks';
import { apiFetch } from '../../../../lib/api';
import { useStrategy } from '../../../../lib/hooks';
import type { TokenBucket, StrategyConfig, StrategyDetail } from '../../../../lib/types';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@repo/design-system/components/ui/card';
import { Button } from '@repo/design-system/components/ui/button';
import { Input } from '@repo/design-system/components/ui/input';
import { Label } from '@repo/design-system/components/ui/label';
import { Textarea } from '@repo/design-system/components/ui/textarea';
import { Slider } from '@repo/design-system/components/ui/slider';
import { Badge } from '@repo/design-system/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@repo/design-system/components/ui/select';
import { ArrowLeft, Save } from 'lucide-react';

const TOKEN_BUCKETS: { value: TokenBucket; label: string }[] = [
  { value: 'blue_chips', label: 'Blue Chips' },
  { value: 'memes', label: 'Memes' },
  { value: 'defi', label: 'DeFi' },
  { value: 'custom_watchlist', label: 'Custom Watchlist' },
];

export default function CreateStrategyPage() {
  const { getAccessToken } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const forkId = searchParams.get('fork');
  const { data: forkData } = useStrategy(forkId ?? '');
  const [saving, setSaving] = useState(false);
  const [prefilled, setPrefilled] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [tokenBuckets, setTokenBuckets] = useState<TokenBucket[]>(['blue_chips']);
  const [minConfidence, setMinConfidence] = useState(0.6);
  const [maxPositions, setMaxPositions] = useState(5);
  const [maxPositionSizePct, setMaxPositionSizePct] = useState(0.08);
  const [trendingBehavior, setTrendingBehavior] = useState<'momentum' | 'breakout'>('momentum');
  const [rangingBehavior, setRangingBehavior] = useState<'mean_reversion' | 'reduce_exposure'>('mean_reversion');
  const [crashBehavior, setCrashBehavior] = useState<'pause' | 'hedge' | 'reduce'>('pause');
  const [strategyPrompt, setStrategyPrompt] = useState('');
  const [monthlyFee, setMonthlyFee] = useState(0);

  useEffect(() => {
    if (forkData?.strategy && !prefilled) {
      const s = forkData.strategy;
      setName(s.name);
      setDescription(s.description ?? '');
      setTokenBuckets(s.config.tokenBuckets);
      setMinConfidence(s.config.minConfidence);
      setMaxPositions(s.config.maxPositions);
      setMaxPositionSizePct(s.config.maxPositionSizePct);
      setTrendingBehavior(s.config.regimeBehavior.trending);
      setRangingBehavior(s.config.regimeBehavior.ranging);
      setCrashBehavior(s.config.regimeBehavior.crash);
      setStrategyPrompt(s.config.strategyPrompt ?? '');
      setPrefilled(true);
    }
  }, [forkData, prefilled]);

  function toggleBucket(bucket: TokenBucket) {
    setTokenBuckets((prev) =>
      prev.includes(bucket) ? prev.filter((b) => b !== bucket) : [...prev, bucket]
    );
  }

  async function handleSave() {
    if (!name.trim() || tokenBuckets.length === 0) return;

    setSaving(true);
    try {
      const token = await getAccessToken();
      const config: StrategyConfig = {
        tokenBuckets,
        minConfidence,
        maxPositions,
        maxPositionSizePct,
        regimeBehavior: {
          trending: trendingBehavior,
          ranging: rangingBehavior,
          crash: crashBehavior,
        },
        ...(strategyPrompt.trim() && { strategyPrompt: strategyPrompt.trim() }),
      };

      const payload = {
        name: name.trim(),
        description: description.trim() || undefined,
        config,
        monthlyFee: Math.round(monthlyFee * 100),
      };

      if (forkId) {
        await apiFetch<{ strategy: { id: string } }>(`/strategies/${forkId}`, {
          method: 'PUT',
          token: token ?? undefined,
          body: JSON.stringify(payload),
        });
        router.push(`/strategies/${forkId}`);
      } else {
        const result = await apiFetch<{ strategy: { id: string } }>('/strategies', {
          method: 'POST',
          token: token ?? undefined,
          body: JSON.stringify(payload),
        });
        router.push(`/strategies/${result.strategy.id}`);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center gap-2">
        <Link
          href="/strategies/mine"
          className="flex items-center gap-1 text-muted-foreground text-sm hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          My Strategies
        </Link>
      </div>

      <h1>
        {forkId ? 'Edit Forked Strategy' : 'Create Strategy'}
      </h1>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Basic Info</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="name">Strategy Name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="My Alpha Strategy"
                maxLength={100}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="desc">Description</Label>
              <Textarea
                id="desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe your trading edge..."
                rows={3}
                maxLength={1000}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="fee">Monthly Fee (USD)</Label>
              <Input
                id="fee"
                type="number"
                min={0}
                step={1}
                value={monthlyFee}
                onChange={(e) => setMonthlyFee(Number(e.target.value))}
              />
              <p className="text-muted-foreground text-xs">
                Set to 0 for a free strategy. You earn 70% of subscription revenue.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Token Focus</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label>Token Buckets</Label>
              <div className="flex flex-wrap gap-2">
                {TOKEN_BUCKETS.map((bucket) => (
                  <Badge
                    key={bucket.value}
                    variant={
                      tokenBuckets.includes(bucket.value) ? 'default' : 'outline'
                    }
                    className="cursor-pointer"
                    onClick={() => toggleBucket(bucket.value)}
                  >
                    {bucket.label}
                  </Badge>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <Label>
                Min Confidence: {(minConfidence * 100).toFixed(0)}%
              </Label>
              <Slider
                min={50}
                max={90}
                step={5}
                value={[minConfidence * 100]}
                onValueChange={([v]) => setMinConfidence((v ?? 60) / 100)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label>Max Positions: {maxPositions}</Label>
              <Slider
                min={1}
                max={20}
                step={1}
                value={[maxPositions]}
                onValueChange={([v]) => setMaxPositions(v ?? 5)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label>
                Max Position Size: {(maxPositionSizePct * 100).toFixed(0)}%
              </Label>
              <Slider
                min={1}
                max={30}
                step={1}
                value={[maxPositionSizePct * 100]}
                onValueChange={([v]) => setMaxPositionSizePct((v ?? 8) / 100)}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Regime Behavior</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label>Trending Market</Label>
              <Select
                value={trendingBehavior}
                onValueChange={(v) => setTrendingBehavior(v as 'momentum' | 'breakout')}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="momentum">Momentum</SelectItem>
                  <SelectItem value="breakout">Breakout</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label>Ranging Market</Label>
              <Select
                value={rangingBehavior}
                onValueChange={(v) =>
                  setRangingBehavior(v as 'mean_reversion' | 'reduce_exposure')
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="mean_reversion">Mean Reversion</SelectItem>
                  <SelectItem value="reduce_exposure">Reduce Exposure</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label>Crash Market</Label>
              <Select
                value={crashBehavior}
                onValueChange={(v) =>
                  setCrashBehavior(v as 'pause' | 'hedge' | 'reduce')
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pause">Pause Trading</SelectItem>
                  <SelectItem value="hedge">Hedge</SelectItem>
                  <SelectItem value="reduce">Reduce Exposure</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Strategy Prompt</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="prompt">Trading Edge (Plain English)</Label>
              <Textarea
                id="prompt"
                value={strategyPrompt}
                onChange={(e) => setStrategyPrompt(e.target.value)}
                placeholder="Focus on tokens with strong holder growth and volume spikes. Prefer tokens that have been trending for at least 2 days..."
                rows={6}
                maxLength={2000}
              />
              <p className="text-muted-foreground text-xs">
                Describe your trading edge in plain English. The AI will use this to
                refine signal selection.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex justify-end gap-2">
        <Link href="/strategies/mine">
          <Button variant="outline">Cancel</Button>
        </Link>
        <Button
          onClick={handleSave}
          disabled={saving || !name.trim() || tokenBuckets.length === 0}
        >
          <Save className="mr-1 h-4 w-4" />
          {saving ? 'Saving...' : forkId ? 'Save Forked Strategy' : 'Create Strategy'}
        </Button>
      </div>
    </div>
  );
}
