import { useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Clock,
  Download,
  FilePlus,
  FolderOpen,
  Globe,
  Monitor,
  Power,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Volume2,
} from 'lucide-react';
import { AutomationLog, ParsedAutomation } from '../types';

interface AutomationSectionProps {
  agentUrl: string;
  agentToken: string;
  agentConnected: boolean;
  logs: AutomationLog[];
  isParsing: boolean;
  pendingAction: { prompt: string; parsed: ParsedAutomation } | null;
  onRefreshAgent: () => void;
  onSubmitCommand: (commandText: string) => void;
  onConfirmSensitive: () => void;
  onCancelSensitive: () => void;
  onOpenSettings: () => void;
}

const QUICK_COMMANDS = [
  { label: 'Open Google Chrome', cmd: 'Open Google Chrome', icon: Globe, sensitive: false },
  { label: 'Open VS Code', cmd: 'Open VS Code', icon: Monitor, sensitive: false },
  { label: 'Open Notepad', cmd: 'Open Notepad', icon: FilePlus, sensitive: false },
  { label: 'Open Downloads Folder', cmd: 'Open Downloads folder', icon: FolderOpen, sensitive: false },
  { label: 'Take Screenshot', cmd: 'Take a screenshot', icon: Camera, sensitive: false },
  { label: 'Volume Up', cmd: 'Increase system volume', icon: Volume2, sensitive: false },
  { label: 'Current Date & Time', cmd: 'Tell me the current date and time', icon: Clock, sensitive: false },
  { label: 'Delete Workspace File', cmd: 'Delete note.txt from workspace', icon: Trash2, sensitive: true },
  { label: 'System Shutdown', cmd: 'Shut down my computer', icon: Power, sensitive: true },
];

export function AutomationSection({
  agentUrl,
  agentToken,
  agentConnected,
  logs,
  isParsing,
  pendingAction,
  onRefreshAgent,
  onSubmitCommand,
  onConfirmSensitive,
  onCancelSensitive,
  onOpenSettings,
}: AutomationSectionProps) {
  const [command, setCommand] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!command.trim() || isParsing) return;
    onSubmitCommand(command.trim());
    setCommand('');
  };

  return (
    <div className="space-y-6">
      {/* Top Status & Download Banner */}
      <section className="bg-[#0A1018] border border-sky-400/15 rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>Windows Companion Bridge</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{agentUrl}</span>
            <span aria-hidden="true">·</span>
            <span className={agentConnected ? 'text-emerald-400' : 'text-amber-300'}>
              {agentConnected ? 'Connected' : 'Not Running Locally'}
            </span>
          </div>
          <h2 className="text-lg font-semibold text-slate-100">
            Allowlist-Secured Computer Automation
          </h2>
          <p className="text-sm text-slate-400 max-w-2xl">
            Natural language requests are validated against a strict command allowlist. Arbitrary
            terminal commands are blocked, and sensitive actions always pause for your approval.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onRefreshAgent}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium bg-[#0F1722] border border-sky-400/20 text-slate-200 hover:border-cyan-400/50 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Check Connection
          </button>

          <a
            href="/api/agent/download"
            download="jarvisx_agent.py"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-cyan-400 text-slate-950 hover:bg-cyan-300 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Download jarvisx_agent.py
          </a>

          {!agentToken && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="text-xs text-cyan-300 hover:text-cyan-200 underline underline-offset-4 cursor-pointer whitespace-nowrap"
            >
              Pair Token in Settings
            </button>
          )}
        </div>
      </section>

      {/* Natural Language Input + Quick Actions */}
      <section className="bg-[#0A1018] border border-sky-400/15 rounded-2xl p-6 space-y-5">
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            placeholder='Command e.g. "Open VS Code", "Search Google for FastAPI docs", "Organize Downloads"'
            className="flex-1 bg-[#05080D] border border-sky-400/20 rounded-xl px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
          />
          <button
            type="submit"
            disabled={isParsing}
            className="px-5 py-3 rounded-xl text-sm font-semibold bg-cyan-400 text-slate-950 hover:bg-cyan-300 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            {isParsing ? 'Validating...' : 'Run Command'}
          </button>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {QUICK_COMMANDS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => onSubmitCommand(item.cmd)}
                className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#070B12] border border-sky-400/10 hover:border-cyan-400/40 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      item.sensitive ? 'text-amber-400' : 'text-cyan-400'
                    }`}
                  />
                  <span className="text-sm text-slate-200 truncate">{item.label}</span>
                </div>
                <span className="text-[11px] text-slate-500 shrink-0">
                  {item.sensitive ? 'Requires Approval' : 'Safe'}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Beginner Windows Setup Guide + Audit Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 bg-[#0A1018] border border-sky-400/15 rounded-2xl p-6 space-y-3">
          <h3 className="text-sm font-semibold text-slate-100">Windows Setup Instructions</h3>
          <ol className="text-xs text-slate-300 space-y-2 list-decimal list-inside leading-relaxed">
            <li>Install Python 3.11+ on Windows (check "Add python.exe to PATH").</li>
            <li>Download <span className="font-mono text-cyan-300">jarvisx_agent.py</span> above into <span className="font-mono">C:\jarvisx-agent</span>.</li>
            <li>Open Windows PowerShell in that folder and run:</li>
          </ol>
          <pre className="bg-[#05080D] border border-sky-400/15 rounded-xl p-3.5 text-[11px] font-mono text-cyan-200 overflow-x-auto">
{`python -m venv venv
.\\venv\\Scripts\\Activate.ps1
pip install fastapi uvicorn pyautogui mss pillow pycaw comtypes pydantic
uvicorn jarvisx_agent:app --host 127.0.0.1 --port 8765`}
          </pre>
          <p className="text-xs text-slate-400">
            Copy the pairing token printed in PowerShell and save it under Settings to unlock live Windows execution.
          </p>
        </section>

        <section className="lg:col-span-7 bg-[#0A1018] border border-sky-400/15 rounded-2xl p-6 space-y-4">
          <h3 className="text-sm font-semibold text-slate-100">Automation Audit Log</h3>
          {logs.length === 0 ? (
            <p className="text-sm text-slate-400 py-6">
              No automation commands executed yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-sky-400/15 text-slate-400">
                    <th className="py-2 pr-4 font-medium">Request</th>
                    <th className="py-2 pr-4 font-medium">Action</th>
                    <th className="py-2 pr-4 font-medium">Risk</th>
                    <th className="py-2 font-medium">Outcome</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-400/10">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-[#0F1722]/60">
                      <td className="py-2.5 pr-4 text-slate-200 max-w-[200px] truncate">
                        {log.prompt}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-cyan-300">{log.action}</td>
                      <td className="py-2.5 pr-4 text-slate-300">{log.risk}</td>
                      <td className="py-2.5 text-slate-300">{log.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Confirmation Gate Modal for Sensitive Actions */}
      {pendingAction && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="max-w-md w-full bg-[#0A1018] border border-amber-400/40 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-3 text-amber-300">
              <ShieldAlert className="w-5 h-5 shrink-0" />
              <h3 className="text-base font-semibold">Confirm Sensitive Action</h3>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">
              {pendingAction.parsed.summary}
            </p>
            <div className="bg-[#05080D] border border-sky-400/15 rounded-xl p-3 text-xs font-mono text-slate-300 space-y-1">
              <div>Action: {pendingAction.parsed.action}</div>
              <div>Parameters: {JSON.stringify(pendingAction.parsed.params)}</div>
            </div>
            <div className="flex items-start gap-2 text-xs text-amber-200/90">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>This action modifies files, external messages, or system power state.</span>
            </div>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onCancelSensitive}
                className="px-4 py-2 rounded-xl text-xs font-medium bg-[#0F1722] border border-sky-400/20 text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onConfirmSensitive}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 cursor-pointer"
              >
                Approve & Execute
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
