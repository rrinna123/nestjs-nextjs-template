import type { ReactNode, HTMLAttributes, ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** Basic semantic dialog building blocks. For an interactive modal example, see DialogDemo. */
export function Dialog({ children, className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("space-y-3", className)} data-slot="dialog" {...props}>{children}</div>;
}

export function DialogTrigger({ children, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={cn("rounded-md border border-border px-3 py-2 text-sm hover:bg-muted", className)} {...props}>{children}</button>;
}

export function DialogPortal({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

export function DialogOverlay({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("fixed inset-0 z-40 bg-black/40", className)} {...props} />;
}

export function DialogContent({ children, className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div role="dialog" className={cn("rounded-xl border border-border bg-card p-5 text-card-foreground shadow-xl", className)} {...props}>{children}</div>;
}

export function DialogClose({ children, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={cn("rounded-md px-3 py-2 text-sm hover:bg-muted", className)} {...props}>{children}</button>;
}

export function DialogHeader({ children, className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex flex-col gap-2", className)} {...props}>{children}</div>;
}

export function DialogFooter({ children, className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mt-5 flex flex-wrap justify-end gap-2 border-t border-border pt-4", className)} {...props}>{children}</div>;
}

export function DialogTitle({ children, className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return <h2 className={cn("text-lg font-semibold", className)} {...props}>{children}</h2>;
}

export function DialogDescription({ children, className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("text-sm text-muted-foreground", className)} {...props}>{children}</p>;
}
