import React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "verified" | "warning" | "danger" | "outline" | "product" | "service";
}

export function Badge({ className, variant = "default", children, ...props }: BadgeProps) {
  const variants = {
    default: "bg-slate-100 text-slate-800 border-slate-200",
    verified: "bg-emerald-50 text-emerald-800 border-emerald-300 font-semibold",
    warning: "bg-amber-50 text-amber-800 border-amber-300",
    danger: "bg-red-50 text-red-800 border-red-300",
    outline: "bg-transparent text-slate-700 border-slate-300",
    product: "bg-orange-50 text-orange-800 border-orange-300 font-medium",
    service: "bg-blue-50 text-blue-800 border-blue-300 font-medium",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-wide",
        variants[variant],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
