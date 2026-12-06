"use client";

import { Bot } from "lucide-react";
import { Button } from "@/components/ui";

/** Opens the help chat (the floating bubble listens for this). Used on the Support page and in Settings. */
export const HELP_OPEN_EVENT = "coachflow-open-help";

export function OpenHelpButton({ label = "Ask the help assistant", variant = "secondary" }: { label?: string; variant?: "primary" | "secondary" | "ghost" }) {
  return (
    <Button variant={variant} onClick={() => window.dispatchEvent(new Event(HELP_OPEN_EVENT))}>
      <Bot size={16} /> {label}
    </Button>
  );
}
