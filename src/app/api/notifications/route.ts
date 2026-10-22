import { NextRequest, NextResponse } from "next/server";
import type { SessionUser } from "@/lib/auth/session";
import { resolveDemoSession } from "@/lib/auth/demo-session";
import { getActiveDataAdapter } from "@/lib/db";
import {
  getPostgresUnreadCount,
  getUnreadCount,
  listNotifications,
  listPostgresNotifications,
  markNotificationsRead,
  markPostgresNotificationsRead,
} from "@/modules/messaging/notifications";

/**
 * [A6 / Phase 5 + Phase-1.5 cutover] Notification inbox API.
 *
 * GET /api/notifications → the current person's notifications + unread count.
 * The "current person" is the HMAC `mo_session` user; while the in-memory demo
 * adapter is active and no cookie is present, the demo-preview buyer identity
 * is resolved (same posture as quotations — src/lib/auth/demo-session.ts), so
 * the preview dashboards show the notification feed without a login.
 *
 * Seller sessions read BOTH mailboxes: their own user inbox AND the business
 * mailbox (`biz-*`) that triggered events address (RFQ match, quote decision),
 * mirroring the "one account, merchant profile" architecture.
 *
 * [Phase-1.5] When the postgres adapter is active the feed is served from the
 * `notifications` table (persistent read-state, same record shapes) and
 * degrades to the in-memory log when PostgreSQL is unreachable.
 */
function resolvePersonRecipients(user: SessionUser | null): string[] {
  return user ? [user.id, ...(user.businessId ? [user.businessId] : [])] : ["guest-user"];
}

export async function GET(request: NextRequest) {
  const { user } = resolveDemoSession(request);
  const recipients = resolvePersonRecipients(user);

  if (getActiveDataAdapter() === "postgres") {
    try {
      const [notifications, unread] = await Promise.all([
        listPostgresNotifications(recipients),
        getPostgresUnreadCount(recipients),
      ]);
      return NextResponse.json({
        success: true,
        data: {
          recipientIds: recipients,
          notifications,
          unread,
        },
        meta: {
          total: notifications.length,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.warn("[api/notifications] PostgreSQL feed read failed; serving the in-memory log.", error);
      // fall through to the in-memory feed (graceful degradation, never a 500)
    }
  }

  const notifications = listNotifications(recipients);

  return NextResponse.json({
    success: true,
    data: {
      recipientIds: recipients,
      notifications,
      unread: getUnreadCount(recipients),
    },
    meta: {
      total: notifications.length,
      timestamp: new Date().toISOString(),
    },
  });
}

/**
 * PATCH /api/notifications → mark notifications read (all by default, or by
 * `ids`). Returns the refreshed unread count so the badge can update in one
 * round-trip. Postgres mode persists the read-state on the `notifications`
 * rows (and keeps the in-process mirror coherent).
 */
export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as { ids?: unknown };
    const ids = Array.isArray(body.ids)
      ? body.ids.filter((i): i is string => typeof i === "string")
      : undefined;

    const { user } = resolveDemoSession(request);
    const recipients = resolvePersonRecipients(user);

    if (getActiveDataAdapter() === "postgres") {
      try {
        const marked = await markPostgresNotificationsRead(recipients, ids);
        const unread = await getPostgresUnreadCount(recipients);
        return NextResponse.json({
          success: true,
          data: {
            marked,
            unread,
          },
        });
      } catch (error) {
        console.warn("[api/notifications] PostgreSQL mark-read failed; using the in-memory log.", error);
        // fall through to the in-memory mirror (graceful degradation)
      }
    }

    const marked = markNotificationsRead(recipients, ids);

    return NextResponse.json({
      success: true,
      data: {
        marked,
        unread: getUnreadCount(recipients),
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: { code: "SERVER_ERROR", message: "Failed to mark notifications read", details: String(error) },
      },
      { status: 500 }
    );
  }
}
