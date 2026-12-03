"use client";

import React, { useState } from "react";
import { MessageSquare, Send, Bot, User } from "lucide-react";
import { ThreatAlert } from "../hooks/useTelemetrySocket";

interface AIChatDrawerProps {
  alert: ThreatAlert;
  backendUrl?: string;
}

interface ChatMessage {
  sender: "user" | "ai";
  text: string;
}

export const AIChatDrawer: React.FC<AIChatDrawerProps> = ({ alert, backendUrl = "http://127.0.0.1:8000" }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      sender: "ai",
      text: `Forensic session initialized for PID ${alert.trigger_pid} (${alert.trigger_comm}). Threat verdict: ${alert.threat_level}. How can I assist with your investigation?`,
    },
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userText = input.trim();
    setInput("");
    setMessages((prev) => [...prev, { sender: "user", text: userText }]);
    setIsLoading(true);

    try {
      const response = await fetch(`${backendUrl}/api/ai/interrogate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pid: alert.trigger_pid, user_query: userText }),
      });
      const data = await response.json();
      setMessages((prev) => [...prev, { sender: "ai", text: data.reply || "No response received from AI engine." }]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { sender: "ai", text: "Unable to retrieve real-time forensic context. Ensure DEFENx backend is running." },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="mt-4 border-t border-zinc-200 pt-4 flex flex-col h-72">
      <div className="flex items-center gap-2 mb-2 text-xs font-semibold text-zinc-700">
        <MessageSquare className="w-3.5 h-3.5 text-[#ea4c1d]" />
        Interactive AI Forensic Interrogation
      </div>

      <div className="flex-1 overflow-y-auto space-y-2.5 pr-2 font-mono text-xs">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`flex gap-2 items-start ${m.sender === "user" ? "justify-end" : "justify-start"}`}
          >
            {m.sender === "ai" && <Bot className="w-4 h-4 text-[#ea4c1d] shrink-0 mt-0.5" />}
            <div
              className={`p-2.5 rounded-xl max-w-[85%] leading-relaxed ${
                m.sender === "user"
                  ? "bg-zinc-900 text-white"
                  : "bg-zinc-100 text-zinc-800 border border-zinc-200"
              }`}
            >
              {m.text}
            </div>
            {m.sender === "user" && <User className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />}
          </div>
        ))}
        {isLoading && (
          <div className="flex gap-2 items-center text-xs text-zinc-500 italic">
            <Bot className="w-4 h-4 text-[#ea4c1d] animate-spin" />
            DEFENx AI reasoning over execution trace...
          </div>
        )}
      </div>

      <form onSubmit={handleSend} className="mt-3 flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask forensic questions (e.g. 'Analyze binary arguments')..."
          className="flex-1 bg-zinc-50 border border-zinc-200 rounded-full px-4 py-1.5 text-xs text-zinc-800 focus:outline-none focus:border-zinc-900 transition-colors"
        />
        <button
          type="submit"
          disabled={isLoading || !input.trim()}
          className="bg-zinc-900 hover:bg-zinc-800 text-white px-4 py-1.5 rounded-full text-xs font-medium flex items-center gap-1 transition-colors disabled:opacity-50"
        >
          <Send className="w-3.5 h-3.5" />
          Query
        </button>
      </form>
    </div>
  );
};
