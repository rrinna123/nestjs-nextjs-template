import type { Outcome } from "@/lib/api/types";

export const OUTCOMES: Record<Outcome, { letter: string; label: string; className: string }> = {
  win: { letter: "В", label: "Победа", className: "bg-success/15 text-primary" },
  draw: { letter: "Н", label: "Ничья", className: "bg-muted text-muted-foreground" },
  loss: { letter: "П", label: "Поражение", className: "bg-danger/10 text-danger" },
};
