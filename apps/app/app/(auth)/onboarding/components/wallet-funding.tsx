'use client';

import { Copy, Check, Wallet } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@repo/design-system/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@repo/design-system/components/ui/card';

export function WalletFunding() {
  const [copied, setCopied] = useState(false);

  function handleCopy() {
    // Wallet address will be assigned by the backend after onboarding
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="flex w-full max-w-lg flex-col gap-4">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Wallet className="h-5 w-5 text-primary" />
            <CardTitle className="text-lg">Your Sora Wallet</CardTitle>
          </div>
          <CardDescription>
            Sora will create a Solana wallet for you after setup. You can fund it from your dashboard.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex items-center gap-2 rounded-md bg-muted px-3 py-2">
            <code className="flex-1 truncate text-xs">Wallet will be assigned after setup</code>
          </div>
          <div className="flex flex-col gap-2 text-muted-foreground text-xs">
            <p>Transfer SOL or USDC to your wallet from any wallet or exchange.</p>
            <p>Your funds stay in YOUR wallet — Sora only has permission to swap tokens.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
