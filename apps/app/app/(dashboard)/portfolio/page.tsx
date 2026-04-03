"use client";

import { AgentControls } from "../components/agent-controls";
import { PortfolioHeader } from "../components/portfolio-header";
import { PositionsList } from "../components/positions-list";

export default function PortfolioPage() {
  return (
    <div className="flex flex-col gap-6 p-6">
      <PortfolioHeader />
      <AgentControls />
      <PositionsList />
    </div>
  );
}
