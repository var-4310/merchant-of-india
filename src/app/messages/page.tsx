"use client";

import React, { useState } from "react";
import { SvgIcon } from "@/components/preview/SvgIcon";

export default function MessagesPage() {
  const [activeThread, setActiveThread] = useState(0);
  const [inputMsg, setInputMsg] = useState("");

  const threads = [
    {
      id: "th-1",
      partner: "Acme Textiles Pvt. Ltd.",
      item: "500 Cotton T-Shirts Plain",
      lastMsg: "We can confirm dispatch within 5 working days.",
      time: "10:30 AM",
      messages: [
        { sender: "them", text: "Hello! We saw your requirement for 500 cotton t-shirts.", time: "10:15 AM" },
        { sender: "me", text: "Hi, what would be the per-piece rate including 18% GST and shipping to Delhi?", time: "10:20 AM" },
        { sender: "them", text: "We can confirm dispatch within 5 working days at ₹125/piece + GST.", time: "10:30 AM" },
      ],
    },
    {
      id: "th-2",
      partner: "Southline Engineering",
      item: "3-Phase Electric Motor",
      lastMsg: "The technical specification sheet is attached.",
      time: "Yesterday",
      messages: [
        { sender: "them", text: "The technical specification sheet is attached for your review.", time: "Yesterday" },
      ],
    },
    {
      id: "th-3",
      partner: "Greenfield Agro Exports",
      item: "500 kg Basmati Rice",
      lastMsg: "Payment terms are 30% advance with Purchase Order.",
      time: "2 days ago",
      messages: [
        { sender: "them", text: "Payment terms are 30% advance with Purchase Order.", time: "2 days ago" },
      ],
    },
  ];

  const current = threads[activeThread] || threads[0];

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!inputMsg.trim()) return;
    current.messages.push({
      sender: "me",
      text: inputMsg,
      time: "Just now",
    });
    setInputMsg("");
  }

  return (
    <main>
      <div className="container">
        <div className="messages-shell">
          {/* Conversation List Sidebar */}
          <div className="conversation-sidebar">
            <div className="conversation-top">
              <h2>Messages</h2>
              <input placeholder="Search conversations..." aria-label="Search conversations" />
            </div>

            {threads.map((t, idx) => (
              <button
                key={t.id}
                className={`conversation-item ${idx === activeThread ? "active" : ""}`}
                onClick={() => setActiveThread(idx)}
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
          </div>

          {/* Active Conversation Thread */}
          <div className="thread">
            <div className="thread-head">
              <div>
                <h3>{current.partner}</h3>
                <span style={{ fontSize: 11, color: "var(--muted)" }}>Regarding: {current.item}</span>
              </div>
              <span className="badge verified">
                <SvgIcon name="shield" size="sm" /> Direct Channel
              </span>
            </div>

            <div className="thread-context">
              <span>Notice: Never share credit card numbers or account passwords over chat. All commercial deals are negotiated directly.</span>
            </div>

            <div className="thread-messages">
              {current.messages.map((m, idx) => (
                <div key={idx} className={`bubble ${m.sender === "me" ? "mine" : ""}`}>
                  <p>{m.text}</p>
                  <time>{m.time}</time>
                </div>
              ))}
            </div>

            <form onSubmit={handleSend} className="composer">
              <input
                placeholder="Type your message to the supplier..."
                value={inputMsg}
                onChange={(e) => setInputMsg(e.target.value)}
              />
              <button type="submit" className="btn primary sm">
                Send <SvgIcon name="send" size="sm" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </main>
  );
}
