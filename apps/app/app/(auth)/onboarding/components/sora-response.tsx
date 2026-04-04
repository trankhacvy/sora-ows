"use client";

import { useEffect, useState } from "react";

interface SoraResponseProps {
  text: string;
}

export function SoraResponse({ text }: SoraResponseProps) {
  const [visible, setVisible] = useState(false);
  const [displayText, setDisplayText] = useState("");

  useEffect(() => {
    setVisible(false);
    setDisplayText("");
    const timer = setTimeout(() => setVisible(true), 300);
    return () => clearTimeout(timer);
  }, [text]);

  useEffect(() => {
    if (!visible) {
      return;
    }
    let i = 0;
    setDisplayText("");
    const interval = setInterval(() => {
      i++;
      setDisplayText(text.slice(0, i));
      if (i >= text.length) {
        clearInterval(interval);
      }
    }, 15);
    return () => clearInterval(interval);
  }, [visible, text]);

  if (!visible) {
    return null;
  }

  return (
    <div className="fade-in slide-in-from-bottom-2 flex animate-in items-start gap-3 duration-300">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary">
        <svg
          className="h-4 w-4 text-primary-foreground"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2.5"
          viewBox="0 0 24 24"
        >
          <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
        </svg>
      </div>
      <div className="rounded-2xl rounded-tl-sm bg-muted px-4 py-3 text-base leading-relaxed">
        {displayText}
        {displayText.length < text.length && (
          <span className="ml-0.5 inline-block h-4 w-1 animate-pulse bg-primary" />
        )}
      </div>
    </div>
  );
}
