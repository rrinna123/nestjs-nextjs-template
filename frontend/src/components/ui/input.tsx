import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  /** Кнопка или значок внутри поля справа. */
  endAdornment?: React.ReactNode;
}

export function Input({ className, label, error, id, endAdornment, ...props }: InputProps) {
  const generatedId = React.useId();
  const inputId = id ?? generatedId;
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={inputId} className="text-sm font-medium">
          {label}
        </label>
      )}
      <div className="relative">
        <input
          id={inputId}
          aria-invalid={!!error}
          aria-describedby={error ? `${inputId}-error` : undefined}
          className={cn(
            "h-10 w-full rounded-md border border-input bg-card px-3 text-sm transition-colors " +
              "placeholder:text-muted-foreground hover:border-primary/50 " +
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring " +
              "disabled:cursor-not-allowed disabled:opacity-50",
            endAdornment && "pr-11",
            error && "border-danger focus-visible:ring-danger",
            className,
          )}
          {...props}
        />
        {endAdornment && <div className="absolute inset-y-0 right-0 flex items-center pr-1">{endAdornment}</div>}
      </div>
      {error && (
        <p id={`${inputId}-error`} className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}