import React from "react";
import { cn } from "@/lib/utils";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  hoverEffect?: boolean;
}

export function Card({ className, hoverEffect = false, children, ...props }: CardProps) {
  return (
    <div
      className={cn(
        "rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm transition-all",
        hoverEffect && "hover:border-orange-300 hover:shadow-md",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
