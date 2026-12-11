import type { HTMLAttributes, ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Tabs({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("space-y-3", className)} {...props} />;
}

export function TabsList({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div role="tablist" className={cn("inline-flex gap-1 rounded-lg bg-muted p-1", className)} {...props} />;
}

export function TabsTrigger({ className, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" role="tab" className={cn("rounded-md px-3 py-2 text-sm hover:bg-background", className)} {...props} />;
}

export function TabsContent({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div role="tabpanel" className={cn("text-sm", className)} {...props} />;
}
