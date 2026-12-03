"use client";

import React from "react";
import { ProcessTree, ProcessNode } from "../hooks/useTelemetrySocket";
import { GitBranch, Terminal, ShieldAlert } from "lucide-react";

interface ProcessGraphProps {
  tree: ProcessTree;
  triggerPid: number;
}

export const ProcessGraph: React.FC<ProcessGraphProps> = ({ tree, triggerPid }) => {
  if (!tree || !tree.nodes || tree.nodes.length === 0) {
    return (
      <div className="p-4 text-xs font-mono text-zinc-500 bg-zinc-50 rounded-2xl border border-zinc-200">
        No parent process chain detected in telemetry window.
      </div>
    );
  }

  return (
    <div className="w-full bg-zinc-50 p-4 rounded-2xl border border-zinc-200 font-mono text-xs overflow-x-auto">
      <div className="flex items-center gap-2 mb-3 text-zinc-500 font-semibold uppercase tracking-wider text-[11px]">
        <GitBranch className="w-4 h-4 text-[#ea4c1d]" />
        Execution Flow & Lineage (Parent ➔ Child)
      </div>

      <div className="flex items-center gap-3 py-2">
        {tree.nodes.map((node: ProcessNode, index: number) => {
          const isTrigger = node.pid === triggerPid;
          return (
            <React.Fragment key={`${node.pid}-${index}`}>
              <div
                className={`relative flex flex-col p-3 rounded-xl border transition-all duration-200 min-w-[170px] ${
                  isTrigger
                    ? "bg-orange-50 border-[#ea4c1d] shadow-sm text-zinc-900"
                    : "bg-white border-zinc-200 text-zinc-800"
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-1.5">
                  <span className="font-bold truncate text-[13px] flex items-center gap-1.5">
                    {isTrigger ? (
                      <ShieldAlert className="w-3.5 h-3.5 text-[#ea4c1d] shrink-0" />
                    ) : (
                      <Terminal className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                    )}
                    {node.comm}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                      isTrigger ? "bg-[#ea4c1d] text-white" : "bg-zinc-100 text-zinc-600"
                    }`}
                  >
                    PID:{node.pid}
                  </span>
                </div>

                <div className="text-[10px] text-zinc-500 truncate max-w-[150px]" title={node.path || ""}>
                  Path: {node.path || "kernel/daemon"}
                </div>
                <div className="text-[9px] text-zinc-400 mt-1">
                  PPID: {node.ppid}
                </div>
              </div>

              {index < tree.nodes.length - 1 && (
                <div className="flex items-center text-[#ea4c1d] shrink-0">
                  <span className="text-base font-bold">➔</span>
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>

      <div className="mt-3 pt-2 border-t border-zinc-200 text-[11px] text-zinc-500">
        <span className="text-zinc-400">Chain: </span>
        <span className="text-zinc-800 font-semibold">{tree.tree_text}</span>
      </div>
    </div>
  );
};
