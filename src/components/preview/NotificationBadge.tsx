"use client";

import React, { useEffect, useState } from "react";

/**
 * [A6 / Phase 5] Tiny unread-alerts badge for the header inbox icon.
 * Polls GET /api/notifications lightly; renders nothing when there is no
 * unread count (or the feed is unreachable), so the header layout never shifts.
 * The heavyweight realtime experience lives on /messages via the SSE stream —
 * this badge intentionally stays fetch-based for resilience.
 */

const POLL_INTERVAL_MS = 45_000;

export function NotificationBadge() {
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const res = await fetch("/api/notifications");
        if (!res.ok) return;
        const json = await res.json();
        if (!cancelled && json?.success && typeof json.data?.unread === "number") {
          setUnread(json.data.unread);
        }
      } catch {
        // Graceful: badge simply stays hidden on transient failures.
      }
    }

    load();
    const timer = setInterval(load, POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  if (unread <= 0) return null;

  return (
    <span
      aria-label={`${unread} unread notifications`}
      style={{
        position: "absolute",
        top: -5,
        right: -5,
        minWidth: 17,
        height: 17,
        padding: "0 4px",
        borderRadius: 999,
        background: "var(--orange)",
        color: "#172238",
        fontSize: 10,
        fontWeight: 800,
        display: "grid",
        placeItems: "center",
        border: "2px solid #fff",
        boxShadow: "0 2px 6px rgba(0,0,0,0.18)",
        pointerEvents: "none",
      }}
    >
      {unread > 9 ? "9+" : unread}
    </span>
  );
}
