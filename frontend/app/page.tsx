"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  ShieldCheck,
  ShieldAlert,
  Activity,
  Cpu,
  Network,
  Terminal,
  Search,
  Bell,
  HelpCircle,
  Settings,
  LayoutGrid,
  Layers,
  GitBranch,
  SlidersHorizontal,
  Play,
  RefreshCw,
  ArrowUpRight,
  Zap,
  CheckCircle2,
  AlertCircle,
  Pause,
  X,
} from "lucide-react";
import { useTelemetrySocket, TelemetryEvent, ProcessTree } from "../hooks/useTelemetrySocket";
import { ThreatAlertCard } from "../components/ThreatAlertCard";
import { ProcessGraph } from "../components/ProcessGraph";

export default function DashboardPage() {
  const { events, alerts, isConnected } = useTelemetrySocket();
  const [filter, setFilter] = useState("");
  const [activeNav, setActiveNav] = useState<"Overview" | "Activity" | "Alerts" | "Lineage">("Overview");
  const [activeTypeFilter, setActiveTypeFilter] = useState<"all" | "execve" | "connect">("all");
  const [selectedEvent, setSelectedEvent] = useState<TelemetryEvent | null>(null);
  const [trainingStatus, setTrainingStatus] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [lineageTree, setLineageTree] = useState<ProcessTree | null>(null);

  const [healthData, setHealthData] = useState<{
    status: string;
    events_ingested: number;
    anomalies_detected: number;
    model_loaded: boolean;
  }>({
    status: "ACTIVE",
    events_ingested: 0,
    anomalies_detected: 0,
    model_loaded: false,
  });

  useEffect(() => {
    const fetchHealth = async () => {
      try {
        const res = await fetch("http://127.0.0.1:8000/api/health");
        if (res.ok) {
          const data = await res.json();
          setHealthData(data);
        }
      } catch {
        // Backend offline
      }
    };
    fetchHealth();
    const interval = setInterval(fetchHealth, 4000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!selectedEvent && events.length > 0 && !isPaused) {
      setSelectedEvent(events[0]);
    }
  }, [events, selectedEvent, isPaused]);

  useEffect(() => {
    if (!selectedEvent) return;
    const fetchLineage = async () => {
      try {
        const res = await fetch(`http://127.0.0.1:8000/api/telemetry/lineage/${selectedEvent.pid}`);
        if (res.ok) {
          const data = await res.json();
          const nodes = (data.events || []).map((e: TelemetryEvent) => ({
            pid: e.pid,
            ppid: e.ppid || 0,
            comm: e.comm,
            path: e.path,
            timestamp: e.timestamp,
          }));
          setLineageTree({
            root_pid: nodes[0]?.pid || selectedEvent.pid,
            nodes,
            tree_text: nodes.map((n: { comm: string; pid: number }) => `${n.comm}(PID:${n.pid})`).join(" ➔ "),
          });
        }
      } catch {
        // Ignore transient errors
      }
    };
    fetchLineage();
  }, [selectedEvent]);

  const handleTrainBaseline = async () => {
    setTrainingStatus("Training...");
    try {
      const res = await fetch("http://127.0.0.1:8000/api/ml/train-baseline", { method: "POST" });
      if (res.ok) {
        setTrainingStatus("Model Trained");
        setHealthData((prev) => ({ ...prev, model_loaded: true }));
      } else {
        const err = await res.json();
        setTrainingStatus(err.detail || "Need 50+ events");
      }
    } catch {
      setTrainingStatus("Backend offline");
    }
    setTimeout(() => setTrainingStatus(null), 4000);
  };

  const filteredEvents = useMemo(() => {
    return events.filter((e) => {
      const matchesTab = activeTypeFilter === "all" ? true : e.event_type === activeTypeFilter;
      const matchesQuery =
        e.comm.toLowerCase().includes(filter.toLowerCase()) ||
        (e.path && e.path.toLowerCase().includes(filter.toLowerCase())) ||
        (e.dest_ip && e.dest_ip.includes(filter)) ||
        String(e.pid).includes(filter);
      return matchesTab && matchesQuery;
    });
  }, [events, activeTypeFilter, filter]);

  // Compute live distribution buckets for the bar chart from real events
  const chartBuckets = useMemo(() => {
    const labels = ["T-7", "T-6", "T-5", "T-4", "T-3", "T-2", "T-1", "Now"];
    const buckets = labels.map((label) => ({ label, execve: 0, connect: 0 }));
    events.forEach((ev, idx) => {
      const bucketIdx = Math.max(0, Math.min(7, 7 - Math.floor(idx / 12)));
      if (ev.event_type === "execve") buckets[bucketIdx].execve += 1;
      else buckets[bucketIdx].connect += 1;
    });
    return buckets;
  }, [events]);

  const maxBucket = Math.max(1, ...chartBuckets.map((b) => b.execve + b.connect));

  return (
    <div className="min-h-screen bg-[#f4f4f6] text-zinc-900 p-4 md:p-6">
      <div className="max-w-[1440px] mx-auto space-y-6">
        {/* Top Navigation Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          {/* Brand */}
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#f9683a] to-[#ea4c1d] flex items-center justify-center text-white shadow-sm">
              <Zap className="w-4 h-4 fill-white" />
            </div>
            <span className="text-lg font-bold tracking-tight text-zinc-900">DEFENx</span>
          </div>

          {/* Center Pill Tabs */}
          <nav className="hidden md:flex items-center bg-white border border-zinc-200/80 rounded-full p-1 shadow-sm">
            {(["Overview", "Activity", "Alerts", "Lineage"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveNav(tab)}
                className={`px-5 py-1.5 rounded-full text-xs font-medium transition-all ${
                  activeNav === tab
                    ? "bg-zinc-900 text-white shadow-sm"
                    : "text-zinc-500 hover:text-zinc-900"
                }`}
              >
                {tab}
              </button>
            ))}
          </nav>

          {/* Right Action Pills */}
          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1 bg-white border border-zinc-200/80 rounded-full px-3 py-1.5 shadow-sm">
              <Search className="w-3.5 h-3.5 text-zinc-500" />
              <input
                type="text"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Search PID or binary..."
                className="bg-transparent text-xs text-zinc-800 placeholder-zinc-400 focus:outline-none w-32 sm:w-40"
              />
              {filter && (
                <button onClick={() => setFilter("")} className="text-zinc-400 hover:text-zinc-700" title="Clear search">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              onClick={() => setActiveNav("Alerts")}
              className="relative w-9 h-9 rounded-full bg-white border border-zinc-200/80 flex items-center justify-center text-zinc-600 hover:text-zinc-900 shadow-sm"
              title="AI Alerts"
            >
              <Bell className="w-4 h-4" />
              {alerts.length > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#ea4c1d]" />
              )}
            </button>

            <div className="flex items-center gap-2 bg-white border border-zinc-200/80 rounded-full pl-1.5 pr-3 py-1 shadow-sm">
              <div className="w-7 h-7 rounded-full bg-zinc-900 text-white flex items-center justify-center text-[11px] font-bold">
                DX
              </div>
              <div className="hidden sm:block text-left leading-tight">
                <div className="text-xs font-semibold text-zinc-900">On-Device EDR</div>
                <div className="text-[10px] text-zinc-400">
                  {isConnected ? "Stream Online" : "Reconnecting"}
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Main Shell: Left Vertical Icon Rail + Bento Content */}
        <div className="flex gap-5 items-start">
          {/* Left Floating Icon Rail */}
          <aside className="hidden lg:flex flex-col items-center justify-between gap-6 sticky top-6">
            <div className="bg-white border border-zinc-200/80 rounded-full p-1.5 flex flex-col gap-2 shadow-sm">
              <button
                onClick={() => setActiveNav("Overview")}
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                  activeNav === "Overview" ? "bg-zinc-900 text-white" : "text-zinc-400 hover:text-zinc-900"
                }`}
                title="Overview"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setActiveNav("Activity")}
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                  activeNav === "Activity" ? "bg-zinc-900 text-white" : "text-zinc-400 hover:text-zinc-900"
                }`}
                title="Live Telemetry"
              >
                <Activity className="w-4 h-4" />
              </button>
              <button
                onClick={() => setActiveNav("Alerts")}
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                  activeNav === "Alerts" ? "bg-zinc-900 text-white" : "text-zinc-400 hover:text-zinc-900"
                }`}
                title="AI Threat Alerts"
              >
                <ShieldAlert className="w-4 h-4" />
              </button>
              <button
                onClick={() => setActiveNav("Lineage")}
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                  activeNav === "Lineage" ? "bg-zinc-900 text-white" : "text-zinc-400 hover:text-zinc-900"
                }`}
                title="Process Inspector"
              >
                <GitBranch className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-white border border-zinc-200/80 rounded-full p-1.5 flex flex-col gap-2 shadow-sm">
              <button
                onClick={handleTrainBaseline}
                className="w-9 h-9 rounded-full flex items-center justify-center text-zinc-400 hover:text-zinc-900"
                title="Train ML Baseline"
              >
                <Settings className="w-4 h-4" />
              </button>
              <button
                className="w-9 h-9 rounded-full flex items-center justify-center text-zinc-400 hover:text-zinc-900"
                title="System Info"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
            </div>
          </aside>

          {/* Main Bento Workspace */}
          <main className="flex-1 space-y-6 min-w-0">
            {/* Greeting Header */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900">
                  DEFENx Security Overview
                </h1>
                <p className="text-xs sm:text-sm text-zinc-500 mt-1">
                  Monitor live kernel telemetry, Isolation Forest baseline, and local Ollama verdicts.
                </p>
              </div>
              {trainingStatus && (
                <span className="text-xs font-medium px-3 py-1 rounded-full bg-zinc-900 text-white">
                  {trainingStatus}
                </span>
              )}
            </div>

            {/* Top 3-Column Bento Grid */}
            {activeNav === "Overview" && (
            <>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left Card: Total Telemetry & Quick Actions */}
              <div className="lg:col-span-4 bento-card p-5 flex flex-col justify-between space-y-5">
                <div>
                  <div className="flex items-center justify-between text-xs text-zinc-500">
                    <span className="font-medium">Total Events Logged</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-zinc-100 text-zinc-700 font-medium text-[11px]">
                      SQLite Live
                    </span>
                  </div>
                  <div className="text-3xl font-bold tracking-tight text-zinc-900 mt-2 font-mono">
                    {healthData.events_ingested.toLocaleString()}
                  </div>
                  <div className="flex items-center gap-1.5 mt-1 text-[11px] text-emerald-600 font-medium">
                    <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700">
                      {isConnected ? "● Live" : "○ Offline"}
                    </span>
                    <span className="text-zinc-400">real-time kernel stream</span>
                  </div>

                  {/* Action Buttons */}
                  <div className="grid grid-cols-2 gap-2.5 mt-4">
                    <button
                      onClick={handleTrainBaseline}
                      className="flex items-center justify-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium py-2.5 px-3 rounded-full transition-colors"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Train Baseline
                    </button>
                    <button
                      onClick={() => setActiveNav("Alerts")}
                      className="flex items-center justify-center gap-1.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-medium py-2.5 px-3 rounded-full transition-colors"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" />
                      View Alerts
                    </button>
                  </div>
                </div>

                {/* 3 Mini Status Cards (Wallets style) */}
                <div>
                  <div className="text-xs font-semibold text-zinc-800 mb-2.5">
                    Sensors <span className="text-zinc-400 font-normal">| 3 Active Tiers</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="bento-card-muted p-2.5">
                      <div className="text-[11px] font-semibold text-zinc-800">Agent</div>
                      <div className="text-xs font-bold text-zinc-900 mt-1 font-mono">
                        {events.length} ev
                      </div>
                      <div className={`text-[10px] mt-1 font-medium ${isConnected ? "text-emerald-600" : "text-rose-500"}`}>
                        {isConnected ? "Active" : "Offline"}
                      </div>
                    </div>
                    <div className="bento-card-muted p-2.5">
                      <div className="text-[11px] font-semibold text-zinc-800">ML Filter</div>
                      <div className="text-xs font-bold text-zinc-900 mt-1 font-mono">95th %</div>
                      <div className={`text-[10px] mt-1 font-medium ${healthData.model_loaded ? "text-emerald-600" : "text-amber-600"}`}>
                        {healthData.model_loaded ? "Active" : "Learning"}
                      </div>
                    </div>
                    <div className="bento-card-muted p-2.5">
                      <div className="text-[11px] font-semibold text-zinc-800">Ollama</div>
                      <div className="text-xs font-bold text-zinc-900 mt-1 font-mono">JSON</div>
                      <div className="text-[10px] mt-1 font-medium text-emerald-600">Ready</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Middle 2x2 KPI Grid */}
              <div className="lg:col-span-4 grid grid-cols-2 gap-4">
                {/* Highlighted Coral/Orange Card */}
                <div className="bento-card-accent p-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-white/90">In-Memory Buffer</span>
                    <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center">
                      <Activity className="w-3.5 h-3.5 text-white" />
                    </div>
                  </div>
                  <div className="text-3xl font-bold font-mono my-3">{events.length}</div>
                  <div className="text-[11px] text-white/85">Sliding window (max 100)</div>
                </div>

                {/* KPI 2 */}
                <div className="bento-card p-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-zinc-500">ML Deviations</span>
                    <div className="w-7 h-7 rounded-full bg-zinc-100 flex items-center justify-center">
                      <Cpu className="w-3.5 h-3.5 text-zinc-700" />
                    </div>
                  </div>
                  <div className="text-3xl font-bold font-mono text-zinc-900 my-3">
                    {healthData.anomalies_detected}
                  </div>
                  <div className="text-[11px] text-zinc-400">Isolation Forest flags</div>
                </div>

                {/* KPI 3 */}
                <div className="bento-card p-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-zinc-500">AI Alerts</span>
                    <div className="w-7 h-7 rounded-full bg-zinc-100 flex items-center justify-center">
                      <ShieldAlert className="w-3.5 h-3.5 text-zinc-700" />
                    </div>
                  </div>
                  <div className="text-3xl font-bold font-mono text-zinc-900 my-3">
                    {alerts.length}
                  </div>
                  <div className="text-[11px] text-emerald-600 font-medium">Ollama verified</div>
                </div>

                {/* KPI 4 */}
                <div className="bento-card p-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-zinc-500">Execve / Net</span>
                    <div className="w-7 h-7 rounded-full bg-zinc-100 flex items-center justify-center">
                      <Network className="w-3.5 h-3.5 text-zinc-700" />
                    </div>
                  </div>
                  <div className="text-3xl font-bold font-mono text-zinc-900 my-3">
                    {events.filter((e) => e.event_type === "execve").length}
                    <span className="text-sm text-zinc-400 font-normal">
                      /{events.filter((e) => e.event_type === "connect").length}
                    </span>
                  </div>
                  <div className="text-[11px] text-zinc-400">Process vs Socket</div>
                </div>
              </div>

              {/* Right Card: Telemetry Activity Chart */}
              <div className="lg:col-span-4 bento-card p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-zinc-900">Telemetry Distribution</h3>
                      <p className="text-[11px] text-zinc-400">Live execve vs connect activity</p>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] font-medium">
                      <span className="flex items-center gap-1 text-zinc-600">
                        <span className="w-2 h-2 rounded-full bg-[#ea4c1d]" /> Execve
                      </span>
                      <span className="flex items-center gap-1 text-zinc-600">
                        <span className="w-2 h-2 rounded-full bg-zinc-900" /> Connect
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-end justify-between gap-2 h-44 pt-6">
                  {chartBuckets.map((b) => {
                    const execHeight = Math.round((b.execve / maxBucket) * 100);
                    const connHeight = Math.round((b.connect / maxBucket) * 100);
                    return (
                      <div key={b.label} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                        <div className="w-full max-w-[26px] flex flex-col gap-1 justify-end h-full">
                          <div
                            style={{ height: `${Math.max(execHeight, b.execve > 0 ? 12 : 4)}%` }}
                            className="w-full rounded-t-lg bg-gradient-to-b from-[#f9683a] to-[#ea4c1d] transition-all"
                            title={`Execve: ${b.execve}`}
                          />
                          <div
                            style={{ height: `${Math.max(connHeight, b.connect > 0 ? 12 : 4)}%` }}
                            className="w-full rounded-b-lg bg-zinc-900 transition-all"
                            title={`Connect: ${b.connect}`}
                          />
                        </div>
                        <span className="text-[10px] text-zinc-400 font-mono">{b.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Bottom 2-Column Bento Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left Column: Buffer Capacity + Process Forensic Inspector + AI Alerts */}
              <div className="lg:col-span-5 space-y-5">
                {/* Buffer Limit Card (Monthly Spending Limit style) */}
                <div className="bento-card p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-zinc-900">Sliding Buffer Utilization</span>
                    <span className="text-xs font-mono text-zinc-500">{events.length} / 100</span>
                  </div>
                  <div className="w-full h-3 rounded-full striped-bar overflow-hidden bg-zinc-100">
                    <div
                      style={{ width: `${Math.min(100, events.length)}%` }}
                      className="h-full rounded-full bg-gradient-to-r from-[#f9683a] to-[#ea4c1d] transition-all"
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-zinc-500 font-mono">
                    <span>{events.length} active frames</span>
                    <span>100 max capacity</span>
                  </div>
                </div>

                {/* Selected Process Forensic Inspector */}
                {selectedEvent && (
                  <div className="bento-card p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-sm font-bold text-zinc-900">
                        <SlidersHorizontal className="w-4 h-4 text-[#ea4c1d]" />
                        Process Forensic Inspector
                      </div>
                      <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-zinc-100 text-zinc-700">
                        PID {selectedEvent.pid}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      <div className="bento-card-muted p-3">
                        <div className="text-[10px] text-zinc-400 uppercase">Binary</div>
                        <div className="font-bold text-zinc-900 truncate mt-0.5">{selectedEvent.comm}</div>
                      </div>
                      <div className="bento-card-muted p-3">
                        <div className="text-[10px] text-zinc-400 uppercase">Event Type</div>
                        <div className="font-bold text-[#ea4c1d] uppercase mt-0.5">{selectedEvent.event_type}</div>
                      </div>
                      <div className="bento-card-muted p-3">
                        <div className="text-[10px] text-zinc-400 uppercase">Parent PID</div>
                        <div className="font-mono font-semibold text-zinc-800 mt-0.5">{selectedEvent.ppid || "N/A"}</div>
                      </div>
                      <div className="bento-card-muted p-3">
                        <div className="text-[10px] text-zinc-400 uppercase">User ID</div>
                        <div className="font-mono font-semibold text-zinc-800 mt-0.5">UID {selectedEvent.uid}</div>
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-zinc-900 text-zinc-100 font-mono text-[11px] break-all">
                      <span className="text-zinc-500">$ </span>
                      {selectedEvent.path || selectedEvent.comm}
                      {selectedEvent.dest_ip && (
                        <span className="text-[#f9683a]"> ➔ {selectedEvent.dest_ip}:{selectedEvent.dest_port}</span>
                      )}
                    </div>
                  </div>
                )}

                {/* AI Forensic Alerts */}
                {alerts.length > 0 && (
                  <div className="space-y-3">
                    {alerts.map((alert) => (
                      <ThreatAlertCard key={alert.alert_id} alert={alert} />
                    ))}
                  </div>
                )}
              </div>

              {/* Right Column: Recent Kernel Activities Table */}
              <div className="lg:col-span-7 bento-card p-5 flex flex-col">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <h2 className="text-base font-bold text-zinc-900">Recent Kernel Activities</h2>

                  <div className="flex items-center gap-2">
                    {(["all", "execve", "connect"] as const).map((t) => (
                      <button
                        key={t}
                        onClick={() => setActiveTypeFilter(t)}
                        className={`px-3 py-1 rounded-full text-xs font-medium capitalize transition-colors ${
                          activeTypeFilter === t
                            ? "bg-zinc-900 text-white"
                            : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto flex-1 max-h-[520px] overflow-y-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-zinc-200 text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">
                        <th className="py-2.5 px-3">PID</th>
                        <th className="py-2.5 px-3">Activity / Binary</th>
                        <th className="py-2.5 px-3">Type</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3 text-right">Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 text-xs">
                      {filteredEvents.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-12 text-center text-zinc-400">
                            Awaiting live kernel telemetry events...
                          </td>
                        </tr>
                      ) : (
                        filteredEvents.map((ev, i) => {
                          const isSelected =
                            selectedEvent?.pid === ev.pid && selectedEvent?.timestamp === ev.timestamp;
                          return (
                            <tr
                              key={`${ev.pid}-${ev.timestamp}-${i}`}
                              onClick={() => setSelectedEvent(ev)}
                              className={`cursor-pointer transition-colors ${
                                isSelected ? "bg-orange-50/70" : "hover:bg-zinc-50"
                              }`}
                            >
                              <td className="py-3 px-3 font-mono font-medium text-zinc-700">
                                {ev.pid}
                              </td>
                              <td className="py-3 px-3">
                                <div className="font-semibold text-zinc-900">{ev.comm}</div>
                                <div className="text-[11px] text-zinc-400 truncate max-w-[220px]">
                                  {ev.event_type === "execve"
                                    ? ev.path
                                    : `${ev.dest_ip}:${ev.dest_port}`}
                                </div>
                              </td>
                              <td className="py-3 px-3 font-mono text-[11px] text-zinc-600">
                                {ev.event_type}
                              </td>
                              <td className="py-3 px-3">
                                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                  Logged
                                </span>
                              </td>
                              <td className="py-3 px-3 text-right font-mono text-[11px] text-zinc-500">
                                {new Date(ev.timestamp).toLocaleTimeString()}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
            </>
            )}

            {/* Activity Tab View */}
            {activeNav === "Activity" && (
              <div className="bento-card p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-zinc-900">Live Kernel Telemetry Stream</h2>
                    <p className="text-xs text-zinc-500">All real-time process executions and outbound socket connections</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {(["all", "execve", "connect"] as const).map((t) => (
                      <button
                        key={t}
                        onClick={() => setActiveTypeFilter(t)}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium capitalize transition-colors ${
                          activeTypeFilter === t ? "bg-zinc-900 text-white" : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-zinc-200 text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">
                        <th className="py-2.5 px-3">PID</th>
                        <th className="py-2.5 px-3">PPID</th>
                        <th className="py-2.5 px-3">Binary</th>
                        <th className="py-2.5 px-3">Path / Destination</th>
                        <th className="py-2.5 px-3">Type</th>
                        <th className="py-2.5 px-3 text-right">Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 text-xs">
                      {filteredEvents.map((ev, i) => (
                        <tr
                          key={`${ev.pid}-${ev.timestamp}-${i}`}
                          onClick={() => { setSelectedEvent(ev); setActiveNav("Lineage"); }}
                          className="cursor-pointer hover:bg-zinc-50 transition-colors"
                        >
                          <td className="py-3 px-3 font-mono font-medium text-zinc-700">{ev.pid}</td>
                          <td className="py-3 px-3 font-mono text-zinc-500">{ev.ppid || 0}</td>
                          <td className="py-3 px-3 font-semibold text-zinc-900">{ev.comm}</td>
                          <td className="py-3 px-3 text-zinc-500 truncate max-w-[300px]">
                            {ev.event_type === "execve" ? ev.path : `${ev.dest_ip}:${ev.dest_port}`}
                          </td>
                          <td className="py-3 px-3 font-mono text-zinc-600">{ev.event_type}</td>
                          <td className="py-3 px-3 text-right font-mono text-zinc-500">
                            {new Date(ev.timestamp).toLocaleTimeString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Alerts Tab View */}
            {activeNav === "Alerts" && (
              <div className="space-y-4">
                <div className="bento-card p-6 flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-zinc-900">AI Forensic Threat Alerts ({alerts.length})</h2>
                    <p className="text-xs text-zinc-500">Ollama-verified behavioral anomalies exceeding the 95th percentile</p>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-medium ${healthData.model_loaded ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                    ML Model: {healthData.model_loaded ? "Active" : "Learning"}
                  </span>
                </div>
                {alerts.length === 0 ? (
                  <div className="bento-card p-12 text-center">
                    <ShieldCheck className="w-10 h-10 text-emerald-600 mx-auto mb-3" />
                    <h3 className="text-sm font-bold text-zinc-900">No Active Threats Detected</h3>
                    <p className="text-xs text-zinc-500 mt-1">
                      All monitored processes are operating within your device&apos;s normal behavioral baseline.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {alerts.map((alert) => (
                      <ThreatAlertCard key={alert.alert_id} alert={alert} />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Lineage Tab View */}
            {activeNav === "Lineage" && (
              <div className="bento-card p-6 space-y-4">
                <h2 className="text-lg font-bold text-zinc-900">Process Forensic Inspector</h2>
                {selectedEvent ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      <div className="bento-card-muted p-3">
                        <div className="text-[10px] text-zinc-400 uppercase">Binary</div>
                        <div className="font-bold text-zinc-900 truncate mt-0.5">{selectedEvent.comm}</div>
                      </div>
                      <div className="bento-card-muted p-3">
                        <div className="text-[10px] text-zinc-400 uppercase">PID / PPID</div>
                        <div className="font-mono font-semibold text-zinc-800 mt-0.5">{selectedEvent.pid} / {selectedEvent.ppid || 0}</div>
                      </div>
                      <div className="bento-card-muted p-3">
                        <div className="text-[10px] text-zinc-400 uppercase">Event Type</div>
                        <div className="font-bold text-[#ea4c1d] uppercase mt-0.5">{selectedEvent.event_type}</div>
                      </div>
                      <div className="bento-card-muted p-3">
                        <div className="text-[10px] text-zinc-400 uppercase">User ID</div>
                        <div className="font-mono font-semibold text-zinc-800 mt-0.5">UID {selectedEvent.uid}</div>
                      </div>
                    </div>
                    <div className="p-4 rounded-2xl bg-zinc-900 text-zinc-100 font-mono text-xs break-all">
                      <span className="text-zinc-500">$ </span>
                      {selectedEvent.path || selectedEvent.comm}
                      {selectedEvent.dest_ip && (
                        <span className="text-[#f9683a]"> ➔ {selectedEvent.dest_ip}:{selectedEvent.dest_port}</span>
                      )}
                    </div>
                    {lineageTree && (
                      <ProcessGraph tree={lineageTree} triggerPid={selectedEvent.pid} />
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-zinc-500">Select any event from Overview or Activity to inspect its lineage.</p>
                )}
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
