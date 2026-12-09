import { useState } from 'react';
import { Mic, MicOff, Radio, Send, VolumeX } from 'lucide-react';
import { JarvisCore } from '../components/JarvisCore';
import { VoiceWaveform } from '../components/VoiceWaveform';
import { ChatMessage, CoreStatus } from '../types';

interface VoiceSectionProps {
  supported: boolean;
  coreStatus: CoreStatus;
  audioLevel: number;
  waveform: number[];
  isListening: boolean;
  wakeWordEnabled: boolean;
  continuousMode: boolean;
  isSpeaking: boolean;
  wakeWord: string;
  interimTranscript: string;
  voiceError: string | null;
  recentMessages: ChatMessage[];
  onStartDirect: () => void;
  onStartWakeWord: () => void;
  onStopListening: () => void;
  onStopSpeaking: () => void;
  onToggleContinuous: (val: boolean) => void;
  onSendTextAlternative: (text: string) => void;
}

export function VoiceSection({
  supported,
  coreStatus,
  audioLevel,
  waveform,
  isListening,
  wakeWordEnabled,
  continuousMode,
  isSpeaking,
  wakeWord,
  interimTranscript,
  voiceError,
  recentMessages,
  onStartDirect,
  onStartWakeWord,
  onStopListening,
  onStopSpeaking,
  onToggleContinuous,
  onSendTextAlternative,
}: VoiceSectionProps) {
  const [textAlt, setTextAlt] = useState('');

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textAlt.trim()) return;
    onSendTextAlternative(textAlt.trim());
    setTextAlt('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <section className="lg:col-span-7 bg-[#0A1018] border border-sky-400/15 rounded-2xl p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-100">Voice Assistant Console</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Wake phrase: <span className="font-mono text-cyan-300">"{wakeWord}"</span> · Interrupt anytime by speaking or clicking Interrupt
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={continuousMode}
              onChange={(e) => onToggleContinuous(e.target.checked)}
              className="accent-cyan-400 rounded cursor-pointer"
            />
            Continuous conversation
          </label>
        </div>

        <div className="flex flex-col items-center py-4 space-y-6">
          <JarvisCore
            status={coreStatus}
            audioLevel={audioLevel}
            size="lg"
            onClick={isListening ? onStopListening : onStartDirect}
          />

          <VoiceWaveform levels={waveform} status={coreStatus} />

          <div className="w-full min-h-[48px] bg-[#070B12] border border-sky-400/10 rounded-xl px-4 py-3 text-sm text-slate-300 flex items-center justify-center text-center">
            {interimTranscript ||
              (isListening
                ? wakeWordEnabled
                  ? `Listening for "${wakeWord}"...`
                  : 'Listening for your voice command...'
                : 'Microphone idle. Start direct voice or wake-word mode below.')}
          </div>

          {!supported && (
            <div className="w-full p-3 rounded-xl bg-amber-500/10 border border-amber-400/30 text-xs text-amber-200">
              Speech recognition is not supported in this browser. Use Google Chrome or Microsoft Edge for voice input, or use the text input below.
            </div>
          )}

          {voiceError && (
            <div className="w-full p-3 rounded-xl bg-rose-500/10 border border-rose-400/30 text-xs text-rose-200">
              {voiceError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3">
            {isListening && !wakeWordEnabled ? (
              <button
                type="button"
                onClick={onStopListening}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-rose-500/20 border border-rose-400/40 text-rose-200 hover:bg-rose-500/30 cursor-pointer whitespace-nowrap"
              >
                <MicOff className="w-4 h-4" />
                Stop Listening
              </button>
            ) : (
              <button
                type="button"
                onClick={onStartDirect}
                disabled={!supported}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-cyan-400 text-slate-950 hover:bg-cyan-300 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                <Mic className="w-4 h-4" />
                Talk Now
              </button>
            )}

            {isListening && wakeWordEnabled ? (
              <button
                type="button"
                onClick={onStopListening}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium bg-cyan-500/20 border border-cyan-400 text-cyan-200 cursor-pointer whitespace-nowrap"
              >
                <Radio className="w-4 h-4" />
                Disable Wake-Word
              </button>
            ) : (
              <button
                type="button"
                onClick={onStartWakeWord}
                disabled={!supported}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium bg-[#0F1722] border border-sky-400/20 text-slate-200 hover:border-cyan-400/50 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                <Radio className="w-4 h-4" />
                Listen for "{wakeWord}"
              </button>
            )}

            {isSpeaking && (
              <button
                type="button"
                onClick={onStopSpeaking}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-amber-500/20 border border-amber-400/40 text-amber-200 hover:bg-amber-500/30 cursor-pointer whitespace-nowrap"
              >
                <VolumeX className="w-4 h-4" />
                Interrupt Voice
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleTextSubmit} className="pt-4 border-t border-sky-400/10 flex gap-2.5">
          <input
            type="text"
            value={textAlt}
            onChange={(e) => setTextAlt(e.target.value)}
            placeholder="Text input alternative (speaks reply aloud)..."
            className="flex-1 bg-[#05080D] border border-sky-400/20 rounded-xl px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-cyan-400 text-slate-950 hover:bg-cyan-300 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Send className="w-4 h-4" />
            Ask
          </button>
        </form>
      </section>

      {/* Voice Transcript Feed */}
      <section className="lg:col-span-5 bg-[#0A1018] border border-sky-400/15 rounded-2xl p-6 flex flex-col max-h-[640px]">
        <h3 className="text-sm font-semibold text-slate-100 pb-3 border-b border-sky-400/10">
          Spoken Conversation Feed
        </h3>
        <div className="flex-1 overflow-y-auto mt-4 space-y-3 pr-1">
          {recentMessages.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">
              Your spoken questions and JARVISX replies will appear here.
            </p>
          ) : (
            recentMessages.slice(-12).map((m) => (
              <div
                key={m.id}
                className={`p-3 rounded-xl text-xs leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-cyan-500/10 border border-cyan-400/20 text-cyan-100'
                    : 'bg-[#070B12] border border-sky-400/10 text-slate-300'
                }`}
              >
                <span className="block font-medium text-slate-400 mb-1">
                  {m.role === 'user' ? 'You' : 'JARVISX'}
                </span>
                <p className="whitespace-pre-wrap">{m.content}</p>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
