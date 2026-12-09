import { useState } from 'react';
import { Download, LogOut, RefreshCw, Save, ShieldCheck } from 'lucide-react';
import { MemoryItem, TaskItem, UserProfile } from '../types';

interface SettingsSectionProps {
  profile: UserProfile;
  agentToken: string;
  agentConnected: boolean;
  isSignedIn: boolean;
  memories: MemoryItem[];
  tasks: TaskItem[];
  onSaveProfile: (updates: Partial<Omit<UserProfile, 'uid'>>) => Promise<void>;
  onSaveAgentToken: (token: string) => void;
  onTestAgent: () => void;
  onSignOut: () => void;
}

export function SettingsSection({
  profile,
  agentToken,
  agentConnected,
  isSignedIn,
  memories,
  tasks,
  onSaveProfile,
  onSaveAgentToken,
  onTestAgent,
  onSignOut,
}: SettingsSectionProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [wakeWord, setWakeWord] = useState(profile.wakeWord);
  const [voiceEngine, setVoiceEngine] = useState<'web' | 'gemini'>(profile.voiceEngine);
  const [voiceName, setVoiceName] = useState(profile.voiceName);
  const [autoSpeak, setAutoSpeak] = useState(profile.autoSpeak);
  const [autoMemory, setAutoMemory] = useState(profile.autoMemory);
  const [agentUrl, setAgentUrl] = useState(profile.agentUrl);
  const [tokenInput, setTokenInput] = useState(agentToken);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      onSaveAgentToken(tokenInput.trim());
      await onSaveProfile({
        displayName: displayName.trim() || 'User',
        wakeWord: wakeWord.trim().toLowerCase() || 'hey jarvis',
        voiceEngine,
        voiceName,
        autoSpeak,
        autoMemory,
        agentUrl: agentUrl.trim() || 'http://127.0.0.1:8765',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      memories,
      tasks,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jarvisx_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <form onSubmit={handleSave} className="max-w-3xl space-y-6">
      <section className="bg-[#0A1018] border border-sky-400/15 rounded-2xl p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-100">Assistant & Voice Preferences</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Your Name</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full bg-[#05080D] border border-sky-400/20 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Wake-Word Phrase</label>
            <input
              type="text"
              value={wakeWord}
              onChange={(e) => setWakeWord(e.target.value)}
              className="w-full bg-[#05080D] border border-sky-400/20 rounded-xl px-3.5 py-2.5 text-sm font-mono text-slate-100 focus:outline-none focus:border-cyan-400"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Text-to-Speech Engine</label>
            <select
              value={voiceEngine}
              onChange={(e) => setVoiceEngine(e.target.value as 'web' | 'gemini')}
              className="w-full bg-[#05080D] border border-sky-400/20 rounded-xl px-3.5 py-2.5 text-sm text-slate-100"
            >
              <option value="web">Browser SpeechSynthesis (Instant, Free)</option>
              <option value="gemini">Gemini Neural TTS (Studio Voice)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Gemini Neural Voice</label>
            <select
              value={voiceName}
              onChange={(e) => setVoiceName(e.target.value)}
              className="w-full bg-[#05080D] border border-sky-400/20 rounded-xl px-3.5 py-2.5 text-sm text-slate-100"
            >
              <option value="Charon">Charon (Calm Baritone)</option>
              <option value="Kore">Kore (Clear Neutral)</option>
              <option value="Puck">Puck (Energetic)</option>
              <option value="Fenrir">Fenrir (Deep)</option>
              <option value="Zephyr">Zephyr (Warm)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-6 pt-2">
          <label className="inline-flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={autoSpeak}
              onChange={(e) => setAutoSpeak(e.target.checked)}
              className="accent-cyan-400 cursor-pointer"
            />
            Speak replies aloud in Voice mode
          </label>
          <label className="inline-flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={autoMemory}
              onChange={(e) => setAutoMemory(e.target.checked)}
              className="accent-cyan-400 cursor-pointer"
            />
            Automatically extract useful memories from chat
          </label>
        </div>
      </section>

      <section className="bg-[#0A1018] border border-sky-400/15 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-100">Windows Companion Agent Pairing</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Connects locally to <span className="font-mono">jarvisx_agent.py</span> on your Windows PC. Token stays strictly in your browser.
            </p>
          </div>
          <span className={`text-xs font-medium ${agentConnected ? 'text-emerald-400' : 'text-slate-400'}`}>
            {agentConnected ? 'Connected' : 'Offline'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Local Agent URL</label>
            <input
              type="text"
              value={agentUrl}
              onChange={(e) => setAgentUrl(e.target.value)}
              className="w-full bg-[#05080D] border border-sky-400/20 rounded-xl px-3.5 py-2.5 text-sm font-mono text-slate-100 focus:outline-none focus:border-cyan-400"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Pairing Token</label>
            <input
              type="password"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="Paste token printed by jarvisx_agent.py"
              className="w-full bg-[#05080D] border border-sky-400/20 rounded-xl px-3.5 py-2.5 text-sm font-mono text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <ShieldCheck className="w-4 h-4 text-cyan-400" />
            <span>Sensitive actions (delete file, send message, shutdown) always require confirmation.</span>
          </div>
          <button
            type="button"
            onClick={onTestAgent}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-[#0F1722] border border-sky-400/20 text-slate-200 hover:border-cyan-400/50 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Test Bridge
          </button>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium bg-[#0A1018] border border-sky-400/20 text-slate-200 hover:border-cyan-400/50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Memories & Tasks
          </button>

          {isSignedIn && (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium bg-[#0A1018] border border-rose-400/30 text-rose-300 hover:bg-rose-500/10 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          )}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-cyan-400 text-slate-950 hover:bg-cyan-300 disabled:opacity-50 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>
    </form>
  );
}
