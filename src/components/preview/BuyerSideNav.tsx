"use client";

import React from "react";
import Link from "next/link";
import { SvgIcon } from "./SvgIcon";

export interface BuyerSideNavProps {
  /** Label of the currently active menu entry. */
  active: string;
  /** Optional live count rendered next to the Quotes entry. */
  quotesCount?: number;
  /** Optional tab handler for entries without a dedicated route (dashboard tabs). */
  onSelect?: (label: string) => void;
}

const BUYER_MENU: { label: string; icon: string; href?: string }[] = [
  { label: "Overview", icon: "home" },
  { label: "My Requirements", icon: "file" },
  { label: "Quotes", icon: "layers", href: "/buyer/quotes" },
  { label: "Messages", icon: "message", href: "/messages" },
  { label: "Saved Listings", icon: "heart" },
  { label: "Settings", icon: "settings" },
];

/**
 * Shared buyer workspace sidebar. Route entries render as links (so the buyer
 * dashboard links into /buyer/quotes and /messages), local tabs stay buttons.
 */
export function BuyerSideNav({ active, quotesCount, onSelect }: BuyerSideNavProps) {
  return (
    <aside className="dash-sidebar">
      <div className="side-eyebrow">Buyer Workspace</div>
      {BUYER_MENU.map((item) => {
        const isActive = active === item.label;
        const count =
          item.label === "Quotes" && typeof quotesCount === "number"
            ? quotesCount || undefined
            : undefined;
        const inner = (
          <>
            <SvgIcon name={item.icon} size="sm" />
            <span>{item.label}</span>
            {count ? <span className="count">{count}</span> : null}
          </>
        );
        if (item.href) {
          return (
            <Link
              key={item.label}
              href={item.href}
              className={`side-item ${isActive ? "active" : ""}`}
              aria-current={isActive ? "page" : undefined}
            >
              {inner}
            </Link>
          );
        }
        return (
          <button
            key={item.label}
            type="button"
            className={`side-item ${isActive ? "active" : ""}`}
            disabled={!onSelect}
            onClick={onSelect ? () => onSelect(item.label) : undefined}
          >
            {inner}
          </button>
        );
      })}
    </aside>
  );
}
