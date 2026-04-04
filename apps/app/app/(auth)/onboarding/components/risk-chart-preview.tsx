"use client";

import { cn } from "@repo/design-system/lib/utils";
import type { RiskLevel } from "../lib/onboarding-types";

const CHART_PATHS: Record<
  RiskLevel,
  { path: string; color: string; endY: number }
> = {
  conservative: {
    path: "M0,60 Q15,58 30,56 T60,54 T90,52 T120,50 T150,49 T180,47 T210,48 T240,45 T270,44 T300,42",
    color: "text-blue-400",
    endY: 42,
  },
  balanced: {
    path: "M0,60 Q15,55 30,52 T60,48 T90,54 T120,44 T150,40 T180,46 T210,38 T240,42 T270,35 T300,32",
    color: "text-primary",
    endY: 32,
  },
  aggressive: {
    path: "M0,60 Q15,50 30,42 T60,55 T90,35 T120,28 T150,45 T180,22 T210,38 T240,18 T270,30 T300,15",
    color: "text-orange-400",
    endY: 15,
  },
};

interface RiskChartPreviewProps {
  risk: RiskLevel;
}

export function RiskChartPreview({ risk }: RiskChartPreviewProps) {
  const chart = CHART_PATHS[risk];

  return (
    <div className="relative h-24 w-full overflow-hidden rounded-lg bg-muted/50 p-2">
      <svg
        className="h-full w-full"
        preserveAspectRatio="none"
        viewBox="0 0 300 80"
      >
        <line
          stroke="currentColor"
          strokeDasharray="4"
          strokeOpacity="0.1"
          x1="0"
          x2="300"
          y1="60"
          y2="60"
        />
        <path
          className={cn("transition-all duration-700", chart.color)}
          d={chart.path}
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="2.5"
        />
        <circle
          className={chart.color}
          cx="300"
          cy={chart.endY}
          fill="currentColor"
          r="3"
        />
      </svg>
      <div className="absolute bottom-1 left-2 text-[10px] text-muted-foreground">
        Day 1
      </div>
      <div className="absolute right-2 bottom-1 text-[10px] text-muted-foreground">
        Day 30
      </div>
    </div>
  );
}
