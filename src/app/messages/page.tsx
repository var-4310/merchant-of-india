"use client";

import React, { useState, useEffect, Suspense, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { SvgIcon } from "@/components/preview/SvgIcon";

interface Message {
  id?: string;
  sender: "me" | "them";
  text: string;
  time: string;
}

interface Thread {
  id: string;
  partner: string;
  item: string;
  lastMsg: string;
  time: string;
  verified?: boolean;
  messages: Message[];
}

const DEFAULT_THREADS: Thread[] = [
  {
    id: "th-1",
    partner: "Acme Textiles Pvt. Ltd.",
    item: "500 Cotton T-Shirts Plain",
    lastMsg: "We can confirm dispatch within 5 working days at ₹125/piece + GST.",
    time: "10:30 AM",
    verified: true,
    messages: [
      { id: "m-1", sender: "them", text: "Hello! We saw your requirement for 500 cotton t-shirts.", time: "10:15 AM" },
      { id: "m-2", sender: "me", text: "Hi, what would be the per-piece rate including 18% GST and shipping to Delhi?", time: "10:20 AM" },
      { id: "m-3", sender: "them", text: "We can confirm dispatch within 5 working days at ₹125/piece + GST.", time: "10:30 AM" },
    ],
  },
  {
    id: "th-2",
    partner: "Southline Engineering",
    item: "3-Phase Electric Motor",
    lastMsg: "The technical specification sheet is attached for your review.",
    time: "Yesterday",
    verified: true,
    messages: [
      { id: "m-4", sender: "them", text: "The technical specification sheet is attached for your review.", time: "Yesterday" },
    ],
  },
  {
    id: "th-3",
    partner: "Greenfield Agro Exports",
    item: "500 kg Basmati Rice",
    lastMsg: "Payment terms are 30% advance with Purchase Order.",
    time: "2 days ago",
    verified: true,
    messages: [
      { id: "m-5", sender: "them", text: "Payment terms are 30% advance with Purchase Order.", time: "2 days ago" },
    ],
  },
  {
    id: "th-4",
    partner: "Bharat Fasteners & Alloys Ltd.",
    item: "SS-304 Hex Head Bolts",
    lastMsg: "Quotation sent for ₹3,42,200 total incl. 18% GST.",
    time: "11:00 AM",
    verified: true,
    messages: [
      { id: "m-6", sender: "them", text: "Quotation sent for ₹3,42,200 total incl. 18% GST.", time: "11:00 AM" },
    ],
  },
];

function formatTime(isoOrTime?: string): string {
  if (!isoOrTime) return "Just now";
  if (isoOrTime.includes("AM") || isoOrTime.includes("PM") || isoOrTime.includes("day") || isoOrTime === "Yesterday") {
    return isoOrTime;
  }
  try {
    const d = new Date(isoOrTime);
    if (isNaN(d.getTime())) return isoOrTime;
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return isoOrTime;
  }
}

function MessagesContent() {
  const searchParams = useSearchParams();
  const withParam = searchParams.get("with") || "";

  const [threads, setThreads] = useState<Thread[]>(DEFAULT_THREADS);
  const [activeThreadId, setActiveThreadId] = useState<string>("th-1");
  const [searchFilter, setSearchFilter] = useState<string>("");
  const [inputMsg, setInputMsg] = useState<string>("");
  const [isSending, setIsSending] = useState<boolean>(false);
  const [, startTransition] = useTransition();

  // 1. Fetch real threads and messages from /api/messages
  useEffect(() => {
    let isCancelled = false;

    async function loadThreads() {
      try {
        const url = withParam ? `/api/messages?with=${encodeURIComponent(withParam)}` : "/api/messages";
        const res = await fetch(url);
        if (!res.ok) return;
        const json = await res.json();
        if (json.success && Array.isArray(json.data) && json.data.length > 0) {
          const transformed: Thread[] = json.data.map((t: any) => {
            const rawMsgs = Array.isArray(t.messages) ? t.messages : [];
            const msgs: Message[] = rawMsgs.map((m: any) => {
              const isMine = m.senderId === "guest-user" || m.senderId === "me" || m.senderName?.toLowerCase().includes("buyer");
              return {
                id: m.id,
                sender: isMine ? "me" : "them",
                text: m.content || m.text || "",
                time: formatTime(m.createdAt || m.time),
              };
            });

            return {
              id: t.id,
              partner: t.partner,
              item: t.item || "Direct Inquiry",
              lastMsg: t.lastMsg || (msgs.length > 0 ? msgs[msgs.length - 1].text : "No messages yet"),
              time: formatTime(t.time),
              verified: t.verified ?? true,
              messages: msgs,
            };
          });

          if (!isCancelled) {
            setThreads(transformed);

            // Handle pre-selecting conversation when ?with=Supplier+Name is present
            if (withParam) {
              const needle = withParam.trim().toLowerCase();
              const matched = transformed.find(
                (tr) =>
                  tr.partner.toLowerCase().includes(needle) ||
                  needle.includes(tr.partner.toLowerCase())
              );
              if (matched) {
                setActiveThreadId(matched.id);
                return;
              }
            }

            if (transformed.length > 0) {
              setActiveThreadId((prev) => {
                const stillExists = transformed.some((tr) => tr.id === prev);
                return stillExists ? prev : transformed[0].id;
              });
            }
          }
        }
      } catch (err) {
        console.error("Failed to fetch messages from API:", err);
      }
    }

    loadThreads();

    return () => {
      isCancelled = true;
    };
  }, [withParam]);

  // Handle ?with query param if threads were initialized before fetch
  useEffect(() => {
    if (!withParam || threads.length === 0) return;
    const needle = withParam.trim().toLowerCase();
    const matched = threads.find(
      (t) =>
        t.partner.toLowerCase().includes(needle) ||
        needle.includes(t.partner.toLowerCase())
    );
    if (matched) {
      setActiveThreadId(matched.id);
    } else {
      // Create temporary UI thread if not yet created on backend
      const newThread: Thread = {
        id: "th-direct-" + Date.now(),
        partner: withParam.trim(),
        item: "Direct Channel",
        lastMsg: "New Conversation",
        time: "Just now",
        verified: true,
        messages: [],
      };
      setThreads((prev) => [newThread, ...prev]);
      setActiveThreadId(newThread.id);
    }
  }, [withParam]);

  const currentThread = threads.find((t) => t.id === activeThreadId) || threads[0] || {
    id: "empty",
    partner: "Supplier",
    item: "Direct Inquiry",
    lastMsg: "",
    time: "Now",
    messages: [],
  };

  // 2. Send message via POST /api/messages
  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const textToSend = inputMsg.trim();
    if (!textToSend || isSending) return;

    setInputMsg("");
    setIsSending(true);

    const tempMessage: Message = {
      id: "msg-" + Date.now(),
      sender: "me",
      text: textToSend,
      time: "Just now",
    };

    // Optimistically update active thread
    setThreads((prevThreads) =>
      prevThreads.map((thread) => {
        if (thread.id === currentThread.id) {
          return {
            ...thread,
            lastMsg: textToSend,
            time: "Just now",
            messages: [...thread.messages, tempMessage],
          };
        }
        return thread;
      })
    );

    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: currentThread.id,
          partner: currentThread.partner,
          item: currentThread.item,
          content: textToSend,
        }),
      });

      if (!res.ok) {
        console.warn("Message POST returned non-ok status:", res.status);
      }
    } catch (err) {
      console.error("Failed to send message to API:", err);
    } finally {
      setIsSending(false);
    }
  }

  const filteredThreads = searchFilter.trim()
    ? threads.filter(
        (t) =>
          t.partner.toLowerCase().includes(searchFilter.toLowerCase()) ||
          t.item.toLowerCase().includes(searchFilter.toLowerCase()) ||
          t.lastMsg.toLowerCase().includes(searchFilter.toLowerCase())
      )
    : threads;

  return (
    <main>
      <div className="container">
        <div className="messages-shell">
          {/* Conversation List Sidebar */}
          <div className="conversation-sidebar">
            <div className="conversation-top">
              <h2>Messages</h2>
              <input
                placeholder="Search conversations..."
                aria-label="Search conversations"
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
              />
            </div>

            {filteredThreads.map((t) => (
              <button
                key={t.id}
                className={`conversation-item ${t.id === currentThread.id ? "active" : ""}`}
                onClick={() => {
                  startTransition(() => {
                    setActiveThreadId(t.id);
                  });
                }}
              >
                <div className="conversation-avatar">
                  {t.partner.substring(0, 2).toUpperCase()}
                </div>
                <div>
                  <h4>{t.partner}</h4>
                  <p>{t.lastMsg}</p>
                </div>
                <time>{t.time}</time>
              </button>
            ))}

            {filteredThreads.length === 0 && (
              <div style={{ padding: "1.5rem", textAlign: "center", color: "var(--muted)", fontSize: 13 }}>
                No conversations found.
              </div>
            )}
          </div>

          {/* Active Conversation Thread */}
          <div className="thread">
            <div className="thread-head">
              <div>
                <h3>{currentThread.partner}</h3>
                <span style={{ fontSize: 11, color: "var(--muted)" }}>Regarding: {currentThread.item}</span>
              </div>
              <span className="badge verified">
                <SvgIcon name="shield" size="sm" /> Direct Channel
              </span>
            </div>

            <div className="thread-context">
              <span>Notice: Never share credit card numbers or account passwords over chat. All commercial deals are negotiated directly.</span>
            </div>

            <div className="thread-messages">
              {currentThread.messages.length === 0 ? (
                <div style={{ textAlign: "center", padding: "2rem", color: "var(--muted)", fontSize: 13 }}>
                  No messages in this conversation yet. Send a greeting below!
                </div>
              ) : (
                currentThread.messages.map((m, idx) => (
                  <div key={m.id || idx} className={`bubble ${m.sender === "me" ? "mine" : ""}`}>
                    <p>{m.text}</p>
                    <time>{m.time}</time>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleSend} className="composer">
              <input
                placeholder="Type your message to the supplier..."
                value={inputMsg}
                onChange={(e) => setInputMsg(e.target.value)}
                disabled={isSending}
              />
              <button type="submit" className="btn primary sm" disabled={isSending || !inputMsg.trim()}>
                {isSending ? "Sending..." : "Send"} <SvgIcon name="send" size="sm" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function MessagesPage() {
  return (
    <Suspense
      fallback={
        <main>
          <div className="container" style={{ padding: "3rem 1rem", textAlign: "center" }}>
            <p>Loading messages...</p>
          </div>
        </main>
      }
    >
      <MessagesContent />
    </Suspense>
  );
}