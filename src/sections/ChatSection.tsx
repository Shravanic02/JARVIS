import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  BookmarkPlus,
  ExternalLink,
  Globe,
  Mic,
  Plus,
  Send,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import { ChatMessage, Conversation } from '../types';

interface ChatSectionProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  messages: ChatMessage[];
  streamingText: string;
  isGenerating: boolean;
  useSearch: boolean;
  onToggleSearch: (val: boolean) => void;
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
  onDeleteConversation: (id: string) => void;
  onSendMessage: (text: string) => void;
  onStopGeneration: () => void;
  onSpeakText: (text: string) => void;
  onSaveMemoryFromMessage: (text: string) => void;
  onStartVoiceInput: () => void;
}

export function ChatSection({
  conversations,
  activeConversationId,
  messages,
  streamingText,
  isGenerating,
  useSearch,
  onToggleSearch,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
  onSendMessage,
  onStopGeneration,
  onSpeakText,
  onSaveMemoryFromMessage,
  onStartVoiceInput,
}: ChatSectionProps) {
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, streamingText]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isGenerating) return;
    onSendMessage(input.trim());
    setInput('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[calc(100vh-11rem)] min-h-[540px]">
      {/* Thread Sidebar */}
      <aside className="lg:col-span-3 bg-[#0A1018] border border-sky-400/15 rounded-xl p-4 flex flex-col min-h-0">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-sky-400/10">
          <h2 className="text-sm font-semibold text-slate-200">Conversations</h2>
          <button
            type="button"
            onClick={onNewConversation}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-cyan-400/15 text-cyan-200 hover:bg-cyan-400/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            New Chat
          </button>
        </div>

        <div className="flex-1 overflow-y-auto mt-3 space-y-1.5 pr-1">
          {conversations.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">
              Send a message to begin a conversation.
            </p>
          ) : (
            conversations.map((conv) => {
              const active = conv.id === activeConversationId;
              return (
                <div
                  key={conv.id}
                  className={`group flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs transition-colors ${
                    active
                      ? 'bg-cyan-500/15 text-cyan-200 border border-cyan-400/30'
                      : 'text-slate-300 hover:bg-[#0F1722]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectConversation(conv.id)}
                    className="flex-1 text-left truncate cursor-pointer"
                  >
                    {conv.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteConversation(conv.id)}
                    aria-label="Delete conversation"
                    className="opacity-60 hover:opacity-100 text-slate-400 hover:text-rose-400 p-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* Active Chat Panel */}
      <section className="lg:col-span-9 bg-[#0A1018] border border-sky-400/15 rounded-xl flex flex-col min-h-0">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-sky-400/10">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">AI Intelligence Workspace</h2>
            <p className="text-xs text-slate-400">
              Code generation, math reasoning, summarization & live web search
            </p>
          </div>

          <button
            type="button"
            onClick={() => onToggleSearch(!useSearch)}
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              useSearch
                ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                : 'bg-[#070B12] border-sky-400/15 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            {useSearch ? 'Web Search Enabled' : 'Enable Web Search'}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {messages.length === 0 && !streamingText && (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-3 py-10">
              <h3 className="text-lg font-semibold text-slate-100">Ready to Assist</h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                Ask for Python, Java, C++, or JavaScript code, step-by-step math solutions, or
                enable Web Search for up-to-date facts with source links.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                {[
                  'Write a Python binary search function',
                  'Explain async/await simply',
                  'Latest breakthroughs in fusion energy',
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => onSendMessage(sample)}
                    className="px-3 py-1.5 rounded-lg bg-[#0F1722] border border-sky-400/15 text-xs text-slate-300 hover:border-cyan-400/40 cursor-pointer"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-3xl rounded-xl px-4 py-3 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-cyan-500/15 border border-cyan-400/30 text-slate-100'
                    : 'bg-[#070C13] border border-sky-400/15 text-slate-200'
                }`}
              >
                <div className="prose prose-invert prose-sm max-w-none prose-pre:bg-[#04070B] prose-pre:border prose-pre:border-sky-400/15 prose-code:text-cyan-200">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
                </div>

                {msg.sourceUrls && msg.sourceUrls.length > 0 && (
                  <div className="mt-3 pt-2.5 border-t border-sky-400/10 space-y-1">
                    <p className="text-xs font-medium text-slate-400">Verified Web Sources</p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1">
                      {msg.sourceUrls.map((url) => (
                        <a
                          key={url}
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-cyan-300 hover:text-cyan-200 underline underline-offset-2 truncate max-w-xs"
                        >
                          <ExternalLink className="w-3 h-3 shrink-0" />
                          <span className="truncate">{url}</span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {msg.role === 'assistant' && (
                  <div className="mt-3 pt-2 border-t border-sky-400/10 flex items-center gap-3 text-xs text-slate-400">
                    <button
                      type="button"
                      onClick={() => onSpeakText(msg.content)}
                      className="inline-flex items-center gap-1 hover:text-cyan-300 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      Read Aloud
                    </button>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() => onSaveMemoryFromMessage(msg.content)}
                      className="inline-flex items-center gap-1 hover:text-cyan-300 cursor-pointer"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5" />
                      Save as Memory
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}

          {streamingText && (
            <div className="flex flex-col items-start">
              <div className="max-w-3xl rounded-xl px-4 py-3 text-sm leading-relaxed bg-[#070C13] border border-cyan-400/30 text-slate-200">
                <div className="prose prose-invert prose-sm max-w-none prose-pre:bg-[#04070B] prose-pre:border prose-pre:border-sky-400/15">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{streamingText}</ReactMarkdown>
                </div>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-4 border-t border-sky-400/10 flex items-center gap-2.5"
        >
          <button
            type="button"
            onClick={onStartVoiceInput}
            aria-label="Dictate message"
            className="p-2.5 rounded-xl bg-[#070B12] border border-sky-400/20 text-slate-300 hover:border-cyan-400/50 hover:text-cyan-200 cursor-pointer shrink-0"
          >
            <Mic className="w-4 h-4" />
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type your message, coding question, or math problem..."
            className="flex-1 bg-[#05080D] border border-sky-400/20 rounded-xl px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
          />

          {isGenerating ? (
            <button
              type="button"
              onClick={onStopGeneration}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-rose-500/20 border border-rose-400/40 text-rose-200 hover:bg-rose-500/30 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" />
              Stop
            </button>
          ) : (
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-cyan-400 text-slate-950 hover:bg-cyan-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              Send
            </button>
          )}
        </form>
      </section>
    </div>
  );
}
