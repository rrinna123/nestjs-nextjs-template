import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const tones = {
  error: "border-danger/30 bg-danger/5 text-danger",
  success: "border-success/30 bg-success/10 text-foreground",
  info: "border-border bg-muted text-foreground",
};

export function Alert({ tone = "info", className, ...props }: HTMLAttributes<HTMLDivElement> & { tone?: keyof typeof tones }) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("rounded-md border px-3 py-2 text-sm leading-5", tones[tone], className)}
      {...props}
    />
  );
}
