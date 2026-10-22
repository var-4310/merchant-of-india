import React from "react";
import { PREVIEW_ICONS } from "@/data/svgIcons";

interface SvgIconProps {
  name: string;
  size?: "sm" | "lg";
  className?: string;
}

export function SvgIcon({ name, size, className = "" }: SvgIconProps) {
  const innerHtml = PREVIEW_ICONS[name] || PREVIEW_ICONS["sparkles"] || "";
  const sizeClass = size === "sm" ? "sm" : size === "lg" ? "lg" : "";
  const combinedClass = `ico ${sizeClass} ${className}`.trim();

  return (
    <svg
      className={combinedClass}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      dangerouslySetInnerHTML={{ __html: innerHtml }}
    />
  );
}
