import { useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  Cpu,
  FileText,
  Mic,
  MicOff,
  Send,
  ShieldCheck,
  Terminal,
  VolumeX,
} from 'lucide-react';
import { JarvisCore } from '../components/JarvisCore';
import { CoreStatus, KnowledgeDocument, MemoryItem, NavSection, TaskItem } from '../types';

interface HomeSectionProps {
  coreStatus: CoreStatus;
  audioLevel: number;
  isListening: boolean;
  isSpeaking: boolean;
  isSignedIn: boolean;
  userName: string;
  agentConnected: boolean;
  tasks: TaskItem[];
  memories: MemoryItem[];
  documents: KnowledgeDocument[];
  onQuickPrompt: (prompt: string) => void;
  onToggleMic: () => void;
  onStopSpeaking: () => void;
  onNavigate: (section: NavSection) => void;
  onSignIn: () => void;
}

export function HomeSection({
  coreStatus,
  audioLevel,
  isListening,
  isSpeaking,
  isSignedIn,
  userName,
  agentConnected,
  tasks,
  memories,
  documents,
  onQuickPrompt,
  onToggleMic,
  onStopSpeaking,
  onNavigate,
  onSignIn,
}: HomeSectionProps) {
  const [prompt, setPrompt] = useState('');
  const openTasks = tasks.filter((t) => !t.completed);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    onQuickPrompt(prompt.trim());
    setPrompt('');
  };

  return (
    <div className="space-y-8">
      {/* Primary Focal Anchor: AI Core & Command Bar */}
      <section className="bg-[#0A1018] border border-sky-400/15 rounded-2xl p-6 lg:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-4 flex justify-center">
            <JarvisCore
              status={coreStatus}
              audioLevel={audioLevel}
              size="lg"
              onClick={onToggleMic}
            />
          </div>

          <div className="lg:col-span-8 space-y-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span>Welcome, {userName}</span>
                <span aria-hidden="true">·</span>
                <span>{isSignedIn ? 'Cloud Sync Active' : 'Local Session'}</span>
                <span aria-hidden="true">·</span>
                <span>{agentConnected ? 'Windows Agent Connected' : 'Windows Agent Offline'}</span>
              </div>
              <h1 className="text-2xl lg:text-3xl font-semibold tracking-tight text-slate-100">
                Personal AI Command Center
              </h1>
              <p className="text-sm text-slate-400 max-w-2xl leading-relaxed">
                Ask questions, search the web with cited sources, inspect uploaded PDFs, run
                approved Windows desktop tasks, or speak naturally with wake-word activation.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Ask JARVISX anything or type a task..."
                className="flex-1 bg-[#05080D] border border-sky-400/20 rounded-xl px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
              />
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onToggleMic}
                  className={`inline-flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isListening
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                      : 'bg-[#0F1722] border-sky-400/20 text-slate-200 hover:border-cyan-400/50'
                  }`}
                >
                  {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  {isListening ? 'Stop Mic' : 'Speak'}
                </button>

                {isSpeaking && (
                  <button
                    type="button"
                    onClick={onStopSpeaking}
                    className="inline-flex items-center gap-2 px-3.5 py-3 rounded-xl text-sm font-medium bg-amber-500/15 border border-amber-400/40 text-amber-200 hover:bg-amber-500/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <VolumeX className="w-4 h-4" />
                    Interrupt
                  </button>
                )}

                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold bg-cyan-400 text-slate-950 hover:bg-cyan-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  Send
                </button>
              </div>
            </form>

            {!isSignedIn && (
              <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-sky-400/10 text-xs text-slate-400">
                <span>Sign in with Google to sync memories, tasks, chats, and PDF knowledge across devices.</span>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="text-cyan-300 font-medium hover:text-cyan-200 underline underline-offset-4 cursor-pointer whitespace-nowrap"
                >
                  Connect Google Account
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Real System Capabilities & Live Counts */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('tasks')}
          className="text-left bg-[#0A1018] border border-sky-400/15 hover:border-cyan-400/40 rounded-xl p-5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Open Tasks</span>
            <CheckCircle2 className="w-4 h-4 text-cyan-400" />
          </div>
          <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-100">
            {openTasks.length}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {tasks.length} total tracked items
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('memory')}
          className="text-left bg-[#0A1018] border border-sky-400/15 hover:border-cyan-400/40 rounded-xl p-5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Long-Term Memories</span>
            <Cpu className="w-4 h-4 text-cyan-400" />
          </div>
          <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-100">
            {memories.length}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Injected into AI context
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('documents')}
          className="text-left bg-[#0A1018] border border-sky-400/15 hover:border-cyan-400/40 rounded-xl p-5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Indexed Documents</span>
            <FileText className="w-4 h-4 text-cyan-400" />
          </div>
          <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-100">
            {documents.length}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            PDF & TXT RAG library
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('automation')}
          className="text-left bg-[#0A1018] border border-sky-400/15 hover:border-cyan-400/40 rounded-xl p-5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Desktop Bridge</span>
            <ShieldCheck className="w-4 h-4 text-cyan-400" />
          </div>
          <p className="mt-2 text-lg font-semibold text-slate-100">
            {agentConnected ? 'Connected' : 'Standby'}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Allowlist + sensitive gate
          </p>
        </button>
      </section>

      {/* Two-Column Actionable Lists */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#0A1018] border border-sky-400/15 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-100">Upcoming Priorities</h2>
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="inline-flex items-center gap-1 text-xs text-cyan-300 hover:text-cyan-200 cursor-pointer"
            >
              Manage Tasks <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {openTasks.length === 0 ? (
            <p className="text-sm text-slate-400 py-4">
              No active tasks yet. Add reminders or schedule items in the Task Manager.
            </p>
          ) : (
            <ul className="divide-y divide-sky-400/10">
              {openTasks.slice(0, 5).map((task) => (
                <li key={task.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-200 truncate">{task.title}</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {task.category} · {task.priority} priority
                      {task.dueAt ? ` · Due ${task.dueAt}` : ''}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-[#0A1018] border border-sky-400/15 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-100">Quick Workflows</h2>
            <Terminal className="w-4 h-4 text-slate-500" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { label: 'AI Chat & Web Search', desc: 'Coding, math, live cited answers', target: 'chat' as NavSection },
              { label: 'Wake-Word Voice HUD', desc: 'Hands-free "Hey Jarvis" mode', target: 'voice' as NavSection },
              { label: 'PDF & TXT Intelligence', desc: 'Upload docs and ask with citations', target: 'documents' as NavSection },
              { label: 'Webcam Vision & OCR', desc: 'Permission-gated scene & text scan', target: 'vision' as NavSection },
            ].map((item) => (
              <button
                key={item.target}
                type="button"
                onClick={() => onNavigate(item.target)}
                className="text-left p-3.5 rounded-xl bg-[#070B12] border border-sky-400/10 hover:border-cyan-400/40 transition-colors cursor-pointer"
              >
                <p className="text-sm font-medium text-slate-200">{item.label}</p>
                <p className="text-xs text-slate-400 mt-1">{item.desc}</p>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
