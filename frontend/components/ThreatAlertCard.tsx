"use client";

import React, { useState } from "react";
import { ShieldAlert, AlertTriangle, ChevronDown, ChevronUp, Activity } from "lucide-react";
import { ThreatAlert } from "../hooks/useTelemetrySocket";
import { ProcessGraph } from "./ProcessGraph";
import { AIChatDrawer } from "./AIChatDrawer";

interface ThreatAlertCardProps {
  alert: ThreatAlert;
}

export const ThreatAlertCard: React.FC<ThreatAlertCardProps> = ({ alert }) => {
  const [expanded, setExpanded] = useState(true);
  const [showChat, setShowChat] = useState(false);

  const isCritical = alert.threat_level === "Critical" || alert.threat_level === "High";

  return (
    <div
      className={`bento-card p-5 transition-all duration-300 ${
        isCritical ? "border-[#ea4c1d]/50" : "border-zinc-200"
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div
            className={`p-2.5 rounded-2xl ${
              isCritical
                ? "bg-orange-50 text-[#ea4c1d] border border-orange-200"
                : "bg-amber-50 text-amber-600 border border-amber-200"
            }`}
          >
            {isCritical ? <ShieldAlert className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-zinc-900 text-sm tracking-wide">
                {alert.threat_level.toUpperCase()} SEVERITY: {alert.trigger_comm}
              </h3>
              <span className="text-[10px] px-2 py-0.5 rounded-full font-mono bg-zinc-100 text-zinc-700">
                PID {alert.trigger_pid}
              </span>
            </div>
            <p className="text-xs text-zinc-500 mt-0.5">
              Detected at {new Date(alert.timestamp).toLocaleTimeString()} • Anomaly Score:{" "}
              <span className="font-bold text-[#ea4c1d]">{(alert.anomaly_score * 100).toFixed(1)}%</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowChat(!showChat)}
            className="text-xs px-3 py-1 rounded-full bg-zinc-900 hover:bg-zinc-800 text-white font-medium transition-colors"
          >
            {showChat ? "Close Chat" : "AI Interrogate"}
          </button>
          <button
            onClick={() => setExpanded(!expanded)}
            className="p-1.5 rounded-full hover:bg-zinc-100 text-zinc-500 transition-colors"
          >
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Body */}
      {expanded && (
        <div className="mt-4 space-y-4">
          <div className="p-3.5 rounded-2xl bg-zinc-50 border border-zinc-200 text-xs leading-relaxed text-zinc-700">
            <div className="font-semibold text-zinc-500 uppercase text-[10px] tracking-wider mb-1 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-[#ea4c1d]" />
              Forensic LLM Analysis
            </div>
            {alert.analysis}
          </div>

          <div className="flex items-center justify-between p-3 rounded-2xl bg-zinc-50 border border-zinc-200 text-xs">
            <span className="text-zinc-500 font-medium">Recommended Action:</span>
            <span
              className={`font-mono font-bold px-2.5 py-0.5 rounded-full text-[11px] ${
                alert.recommended_action === "KILL_PROCESS"
                  ? "bg-rose-100 text-rose-700"
                  : "bg-emerald-100 text-emerald-700"
              }`}
            >
              {alert.recommended_action}
            </span>
          </div>

          <ProcessGraph tree={alert.process_tree} triggerPid={alert.trigger_pid} />

          {showChat && <AIChatDrawer alert={alert} />}
        </div>
      )}
    </div>
  );
};
