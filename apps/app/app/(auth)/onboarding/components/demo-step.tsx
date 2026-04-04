"use client";

import { cn } from "@repo/design-system/lib/utils";
import { AlertTriangle, CheckCircle, Loader2, XCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { apiFetch } from "../../../../lib/api";
import {
  DEMO_COMPLETE_NO_SIGNAL,
  DEMO_COMPLETE_WITH_SIGNAL,
  DEMO_INTRO,
} from "../lib/onboarding-responses";
import type { DemoToken } from "../lib/onboarding-types";
import { SoraResponse } from "./sora-response";

type AnimState = "waiting" | "checking" | "done";

export function DemoStep() {
  const [tokens, setTokens] = useState<DemoToken[]>([]);
  const [animStates, setAnimStates] = useState<AnimState[]>([]);
  const [phase, setPhase] = useState<"intro" | "scanning" | "complete">(
    "intro"
  );
  const loaded = useRef(false);

  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;

    apiFetch<{ tokens: DemoToken[] }>("/onboarding/demo-tokens")
      .then(({ tokens: t }) => {
        setTokens(t);
        setAnimStates(t.map(() => "waiting" as const));
      })
      .catch(() => {
        setPhase("complete");
      });
  }, []);

  useEffect(() => {
    if (phase !== "intro" || tokens.length === 0) return;
    const timer = setTimeout(() => setPhase("scanning"), 2000);
    return () => clearTimeout(timer);
  }, [phase, tokens.length]);

  useEffect(() => {
    if (phase !== "scanning") return;

    let current = 0;
    const interval = setInterval(() => {
      if (current >= tokens.length) {
        clearInterval(interval);
        setTimeout(() => setPhase("complete"), 800);
        return;
      }

      const idx = current;
      setAnimStates((prev) => {
        const next = [...prev];
        next[idx] = "checking";
        return next;
      });

      setTimeout(() => {
        setAnimStates((prev) => {
          const next = [...prev];
          next[idx] = "done";
          return next;
        });
      }, 600);

      current++;
    }, 1200);

    return () => clearInterval(interval);
  }, [phase, tokens]);

  const hasSignal = tokens.some((t) => t.status === "passed");

  return (
    <div className="flex w-full max-w-2xl flex-col gap-6">
      <SoraResponse text={DEMO_INTRO} />

      <div className="flex flex-col gap-2">
        {tokens.map((token, i) => {
          const anim = animStates[i];
          const isDone = anim === "done";

          return (
            <div
              className={cn(
                "flex items-center justify-between rounded-lg border px-4 py-3 transition-all duration-300",
                anim === "waiting" && "opacity-40",
                anim === "checking" && "border-primary/50 bg-primary/5",
                isDone && token.status === "passed" && "border-green-500/30 bg-green-500/5",
                isDone && token.status === "weak" && "border-yellow-500/30 bg-yellow-500/5",
                isDone && token.status === "failed" && "border-red-500/30 bg-red-500/5"
              )}
              key={token.address}
            >
              <div className="flex items-center gap-3">
                <span className="font-medium font-mono text-sm">
                  {token.symbol}
                </span>
                {isDone && token.status === "passed" && token.score !== undefined && (
                  <span className="text-green-400 text-xs">
                    Score: {(token.score * 100).toFixed(0)}%
                  </span>
                )}
                {isDone && token.status === "weak" && token.score !== undefined && (
                  <span className="text-yellow-400 text-xs">
                    Score: {(token.score * 100).toFixed(0)}% — too low
                  </span>
                )}
                {isDone && token.status === "failed" && token.reason && (
                  <span className="text-red-400 text-xs">{token.reason}</span>
                )}
              </div>
              <div>
                {anim === "waiting" && <div className="h-5 w-5" />}
                {anim === "checking" && (
                  <Loader2 className="h-5 w-5 animate-spin text-primary" />
                )}
                {isDone && token.status === "passed" && (
                  <CheckCircle className="h-5 w-5 text-green-500" />
                )}
                {isDone && token.status === "weak" && (
                  <AlertTriangle className="h-5 w-5 text-yellow-500" />
                )}
                {isDone && token.status === "failed" && (
                  <XCircle className="h-5 w-5 text-red-500" />
                )}
              </div>
            </div>
          );
        })}
      </div>

      {phase === "complete" && (
        <SoraResponse
          text={hasSignal ? DEMO_COMPLETE_WITH_SIGNAL : DEMO_COMPLETE_NO_SIGNAL}
        />
      )}
    </div>
  );
}
