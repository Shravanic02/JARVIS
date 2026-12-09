import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  Brain,
  CheckSquare,
  Eye,
  FileText,
  Home,
  LogIn,
  Menu,
  MessageSquare,
  Mic,
  Settings,
  Terminal,
  X,
} from 'lucide-react';
import { auth, googleProvider } from './firebase';
import { useVoiceEngine } from './hooks/useVoiceEngine';
import { AutomationSection } from './sections/AutomationSection';
import { ChatSection } from './sections/ChatSection';
import { DocumentsSection, RetrievedSource } from './sections/DocumentsSection';
import { HomeSection } from './sections/HomeSection';
import { MemorySection } from './sections/MemorySection';
import { SettingsSection } from './sections/SettingsSection';
import { TasksSection } from './sections/TasksSection';
import { VisionSection } from './sections/VisionSection';
import { VoiceSection } from './sections/VoiceSection';
import {
  checkWindowsAgentHealth,
  embedRagQuery,
  executeWindowsAgentAction,
  extractMemoryCandidate,
  ingestDocumentChunks,
  parseAutomationCommand,
  queryRagChunks,
  streamChatResponse,
} from './services/apiService';
import {
  addChatMessage,
  createAutomationLog,
  createConversation,
  createMemory,
  createTask,
  deleteConversation,
  deleteKnowledgeDocument,
  deleteMemory,
  deleteTask,
  ensureUserProfile,
  listAutomationLogs,
  listConversations,
  listDocumentChunks,
  listDocuments,
  listMemories,
  listMessages,
  listTasks,
  saveDocumentWithChunks,
  toggleTaskCompleted,
  updateMemory,
  updateUserProfile,
} from './services/firestoreService';
import {
  AutomationLog,
  ChatMessage,
  Conversation,
  CoreStatus,
  DocumentChunk,
  KnowledgeDocument,
  MemoryCategory,
  MemoryItem,
  NavSection,
  ParsedAutomation,
  TaskCategory,
  TaskItem,
  TaskPriority,
  ToastNotice,
  UserProfile,
} from './types';
import { cosineSimilarity, extractDocumentChunks } from './utils/pdfExtractor';

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Home Dashboard', icon: Home },
  { id: 'chat', label: 'AI Chat', icon: MessageSquare },
  { id: 'voice', label: 'Voice Assistant', icon: Mic },
  { id: 'automation', label: 'Computer Automation', icon: Terminal },
  { id: 'documents', label: 'Document Intelligence', icon: FileText },
  { id: 'memory', label: 'Memory Management', icon: Brain },
  { id: 'vision', label: 'Computer Vision', icon: Eye },
  { id: 'tasks', label: 'Task Manager', icon: CheckSquare },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const DEFAULT_PROFILE: UserProfile = {
  uid: 'local',
  displayName: 'Commander',
  wakeWord: 'hey jarvis',
  voiceEngine: 'web',
  voiceName: 'Charon',
  autoSpeak: true,
  autoMemory: true,
  agentUrl: 'http://127.0.0.1:8765',
};

export default function App() {
  const [section, setSection] = useState<NavSection>('home');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [nowClock, setNowClock] = useState(() => new Date());

  // Auth & Profile
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);

  // Core state
  const [coreStatus, setCoreStatus] = useState<CoreStatus>('idle');
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  // Chat state
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streamingText, setStreamingText] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [useSearch, setUseSearch] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Memories, Tasks, Docs, Automation
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [documents, setDocuments] = useState<KnowledgeDocument[]>([]);
  const [localChunksByDoc, setLocalChunksByDoc] = useState<Record<string, DocumentChunk[]>>({});
  const [selectedDocId, setSelectedDocId] = useState<string | 'all'>('all');
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);
  const [isQueryingDoc, setIsQueryingDoc] = useState(false);
  const [ragAnswer, setRagAnswer] = useState('');
  const [ragSources, setRagSources] = useState<RetrievedSource[]>([]);

  // Windows Companion Agent
  const [agentToken, setAgentToken] = useState<string>(() =>
    typeof window !== 'undefined' ? localStorage.getItem('jarvisx_agent_token') || '' : '',
  );
  const [agentConnected, setAgentConnected] = useState(false);
  const [automationLogs, setAutomationLogs] = useState<AutomationLog[]>([]);
  const [isParsingCmd, setIsParsingCmd] = useState(false);
  const [pendingAction, setPendingAction] = useState<{
    prompt: string;
    parsed: ParsedAutomation;
  } | null>(null);

  const addToast = useCallback((type: 'info' | 'success' | 'error', message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  // Real-time clock
  useEffect(() => {
    const timer = setInterval(() => setNowClock(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Auth listener & initial cloud hydration
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (!firebaseUser) {
        setProfile(DEFAULT_PROFILE);
        setConversations([]);
        setActiveConvId(null);
        setMessages([]);
        setMemories([]);
        setTasks([]);
        setDocuments([]);
        setAutomationLogs([]);
        return;
      }

      try {
        const [prof, convs, mems, taskList, docs, logs] = await Promise.all([
          ensureUserProfile(firebaseUser.uid, firebaseUser.displayName || 'Commander'),
          listConversations(firebaseUser.uid),
          listMemories(firebaseUser.uid),
          listTasks(firebaseUser.uid),
          listDocuments(firebaseUser.uid),
          listAutomationLogs(firebaseUser.uid),
        ]);

        setProfile(prof);
        setConversations(convs);
        setMemories(mems);
        setTasks(taskList);
        setDocuments(docs);
        setAutomationLogs(logs);

        if (convs.length > 0) {
          setActiveConvId(convs[0].id);
          const msgs = await listMessages(firebaseUser.uid, convs[0].id);
          setMessages(msgs);
        }
      } catch (err) {
        addToast('error', err instanceof Error ? err.message : 'Failed to load cloud profile.');
      }
    });
    return unsub;
  }, [addToast]);

  const refreshAgentStatus = useCallback(async () => {
    const ok = await checkWindowsAgentHealth(profile.agentUrl);
    setAgentConnected(ok);
  }, [profile.agentUrl]);

  useEffect(() => {
    refreshAgentStatus();
  }, [refreshAgentStatus]);

  // Handle sending AI Chat / Voice prompt
  const sendPromptRef = useRef<(text: string, fromVoice?: boolean) => Promise<void>>(async () => {});

  const voice = useVoiceEngine({
    wakeWord: profile.wakeWord,
    voiceEngine: profile.voiceEngine,
    voiceName: profile.voiceName,
    onCommandDetected: (transcript) => {
      sendPromptRef.current(transcript, true);
    },
    onStatusChange: (status) => {
      setCoreStatus((prev) => (prev === 'thinking' ? prev : status));
    },
  });

  const handleSendPrompt = useCallback(
    async (rawText: string, fromVoice = false) => {
      const text = rawText.trim();
      if (!text || isGenerating) return;

      let convId = activeConvId;
      if (user && !convId) {
        try {
          convId = await createConversation(user.uid, text.slice(0, 60));
          setConversations((prev) => [
            { id: convId!, ownerId: user.uid, title: text.slice(0, 60) },
            ...prev,
          ]);
          setActiveConvId(convId);
        } catch (err) {
          addToast('error', err instanceof Error ? err.message : 'Failed to create thread.');
          return;
        }
      } else if (!user && !convId) {
        convId = 'local-thread';
        setActiveConvId(convId);
        setConversations([{ id: convId, ownerId: 'local', title: text.slice(0, 60) }]);
      }

      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        ownerId: user?.uid || 'local',
        role: 'user',
        content: text,
      };
      const nextHistory = [...messages, userMsg];
      setMessages(nextHistory);
      setIsGenerating(true);
      setCoreStatus('thinking');
      setStreamingText('');

      if (user && convId) {
        addChatMessage(user.uid, convId, 'user', text).catch(() => {});
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;
      let accumulated = '';

      try {
        await streamChatResponse(
          {
            messages: nextHistory.map((m) => ({ role: m.role, content: m.content })),
            memories: memories.map((m) => ({
              category: m.category,
              title: m.title,
              content: m.content,
            })),
            useSearch,
            userName: profile.displayName,
          },
          {
            onDelta: (delta) => {
              accumulated += delta;
              setStreamingText(accumulated);
            },
            onDone: async (sources) => {
              const sourceUrls = sources.map((s) => s.uri);
              const assistantMsg: ChatMessage = {
                id: `a-${Date.now()}`,
                ownerId: user?.uid || 'local',
                role: 'assistant',
                content: accumulated || 'Completed.',
                sourceUrls,
              };
              setMessages((prev) => [...prev, assistantMsg]);
              setStreamingText('');
              setIsGenerating(false);
              setCoreStatus(voice.isListening ? 'listening' : 'idle');

              if (user && convId) {
                addChatMessage(user.uid, convId, 'assistant', assistantMsg.content, sourceUrls).catch(
                  () => {},
                );
              }

              if ((fromVoice || profile.autoSpeak) && (fromVoice || section === 'voice')) {
                voice.speak(assistantMsg.content);
              }

              // Background auto-memory extraction
              if (profile.autoMemory && accumulated.length > 15) {
                try {
                  const candidate = await extractMemoryCandidate(text, accumulated);
                  if (candidate.shouldSave && candidate.title && candidate.content) {
                    if (user) {
                      const saved = await createMemory(
                        user.uid,
                        candidate.title,
                        candidate.content,
                        candidate.category,
                      );
                      setMemories((prev) => [saved, ...prev]);
                    } else {
                      setMemories((prev) => [
                        {
                          id: `mem-${Date.now()}`,
                          ownerId: 'local',
                          title: candidate.title,
                          content: candidate.content,
                          category: candidate.category,
                        },
                        ...prev,
                      ]);
                    }
                    addToast('info', `Memory stored: ${candidate.title}`);
                  }
                } catch {
                  // Ignore optional memory extraction failures
                }
              }
            },
            onError: (err) => {
              setIsGenerating(false);
              setStreamingText('');
              setCoreStatus('idle');
              addToast('error', err);
            },
          },
          controller.signal,
        );
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          addToast('error', err instanceof Error ? err.message : 'Streaming failed.');
        }
        setIsGenerating(false);
        setStreamingText('');
        setCoreStatus('idle');
      }
    },
    [
      activeConvId,
      addToast,
      isGenerating,
      memories,
      messages,
      profile.autoMemory,
      profile.autoSpeak,
      profile.displayName,
      section,
      useSearch,
      user,
      voice,
    ],
  );

  useEffect(() => {
    sendPromptRef.current = handleSendPrompt;
  }, [handleSendPrompt]);

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      addToast('success', 'Signed in to JARVISX Cloud Sync.');
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Google Sign-In failed.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    addToast('info', 'Signed out.');
  };

  // Document RAG Handlers
  const handleUploadDocument = async (file: File) => {
    setIsUploadingDoc(true);
    try {
      const { chunks, fullTextPreview, fileType } = await extractDocumentChunks(file);
      if (chunks.length === 0) {
        addToast('error', 'No readable text could be extracted from this file.');
        return;
      }

      const { embeddings, summary } = await ingestDocumentChunks(file.name, chunks, fullTextPreview);
      const merged = chunks.map((c, idx) => ({
        ...c,
        embedding: embeddings[idx] || [],
      }));

      if (user) {
        const savedDoc = await saveDocumentWithChunks(
          user.uid,
          { name: file.name, fileType, sizeBytes: file.size, summary },
          merged,
        );
        setDocuments((prev) => [savedDoc, ...prev]);
        setSelectedDocId(savedDoc.id);
      } else {
        const docId = `doc-${Date.now()}`;
        const localDoc: KnowledgeDocument = {
          id: docId,
          ownerId: 'local',
          name: file.name,
          fileType,
          sizeBytes: file.size,
          chunkCount: merged.length,
          summary,
        };
        setDocuments((prev) => [localDoc, ...prev]);
        setLocalChunksByDoc((prev) => ({
          ...prev,
          [docId]: merged.map((c, idx) => ({
            id: `${docId}-${idx}`,
            ownerId: 'local',
            documentId: docId,
            documentName: file.name,
            chunkIndex: c.chunkIndex,
            pageNumber: c.pageNumber,
            text: c.text,
            embedding: c.embedding,
          })),
        }));
        setSelectedDocId(docId);
      }
      addToast('success', `Indexed "${file.name}" (${merged.length} chunks).`);
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Document indexing failed.');
    } finally {
      setIsUploadingDoc(false);
    }
  };

  const handleAskDocument = async (question: string) => {
    setIsQueryingDoc(true);
    try {
      const queryVec = await embedRagQuery(question);
      const targetDocs =
        selectedDocId === 'all' ? documents : documents.filter((d) => d.id === selectedDocId);

      let allChunks: DocumentChunk[] = [];
      for (const d of targetDocs) {
        if (user) {
          const list = await listDocumentChunks(user.uid, d.id);
          allChunks = allChunks.concat(list);
        } else {
          allChunks = allChunks.concat(localChunksByDoc[d.id] || []);
        }
      }

      const ranked: RetrievedSource[] = allChunks
        .map((ch) => ({
          documentName: ch.documentName,
          pageNumber: ch.pageNumber,
          chunkIndex: ch.chunkIndex,
          text: ch.text,
          score: cosineSimilarity(queryVec, ch.embedding),
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 5);

      if (ranked.length === 0) {
        setRagAnswer('No indexed document chunks found.');
        setRagSources([]);
        return;
      }

      const answer = await queryRagChunks(question, ranked);
      setRagAnswer(answer);
      setRagSources(ranked);
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Document query failed.');
    } finally {
      setIsQueryingDoc(false);
    }
  };

  // Automation Dispatch & Confirmation Gate
  const recordAutomationLog = async (
    entry: Omit<AutomationLog, 'id' | 'ownerId' | 'createdAt'>,
  ) => {
    if (user) {
      const saved = await createAutomationLog(user.uid, entry);
      setAutomationLogs((prev) => [saved, ...prev]);
    } else {
      setAutomationLogs((prev) => [
        { id: `log-${Date.now()}`, ownerId: 'local', ...entry },
        ...prev,
      ]);
    }
  };

  const dispatchAutomation = async (
    prompt: string,
    parsed: ParsedAutomation,
    confirmed: boolean,
  ) => {
    if (parsed.action === 'get_datetime') {
      const detail = `Local time: ${new Date().toLocaleString()}`;
      addToast('info', detail);
      await recordAutomationLog({
        prompt,
        action: parsed.action,
        risk: parsed.risk,
        status: 'executed',
        detail,
      });
      return;
    }

    if (parsed.action === 'web_search' && !agentConnected) {
      const q = String(parsed.params.query || prompt);
      const detail = `Ready for browser search: ${q}`;
      addToast('info', detail);
      await recordAutomationLog({
        prompt,
        action: parsed.action,
        risk: parsed.risk,
        status: 'preview',
        detail,
      });
      return;
    }

    if (!agentConnected || !agentToken) {
      const detail = !agentConnected
        ? 'Previewed safely (start jarvisx_agent.py on Windows for live OS execution).'
        : 'Previewed safely (paste Pairing Token in Settings to authorize Windows execution).';
      addToast('info', detail);
      await recordAutomationLog({
        prompt,
        action: parsed.action,
        risk: parsed.risk,
        status: 'preview',
        detail,
      });
      return;
    }

    try {
      const res = await executeWindowsAgentAction(
        profile.agentUrl,
        agentToken,
        parsed.action,
        parsed.params,
        confirmed,
      );
      addToast('success', res.message);
      await recordAutomationLog({
        prompt,
        action: parsed.action,
        risk: parsed.risk,
        status: 'executed',
        detail: res.message,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Agent execution error.';
      addToast('error', msg);
      await recordAutomationLog({
        prompt,
        action: parsed.action,
        risk: parsed.risk,
        status: 'failed',
        detail: msg,
      });
    }
  };

  const handleSubmitAutomation = async (commandText: string) => {
    setIsParsingCmd(true);
    try {
      const parsed = await parseAutomationCommand(commandText);
      if (parsed.action === 'unsupported') {
        addToast(
          'error',
          'Blocked: arbitrary terminal commands or actions outside the allowlist are not permitted.',
        );
        await recordAutomationLog({
          prompt: commandText,
          action: 'unsupported',
          risk: 'sensitive',
          status: 'cancelled',
          detail: 'Blocked by allowlist policy.',
        });
        return;
      }

      if (parsed.risk === 'sensitive') {
        setPendingAction({ prompt: commandText, parsed });
        return;
      }

      await dispatchAutomation(commandText, parsed, false);
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Automation parsing failed.');
    } finally {
      setIsParsingCmd(false);
    }
  };

  const activeNavItem = NAV_ITEMS.find((n) => n.id === section) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-[#05080D] text-[#E6F1F8] flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col border-r border-sky-400/15 bg-[#070B12] shrink-0">
        <div className="h-16 px-6 flex items-center border-b border-sky-400/10">
          <span className="font-display text-lg font-bold tracking-tight text-cyan-300">
            JARVISX
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-cyan-500/15 text-cyan-200 border border-cyan-400/30'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-[#0C131F]'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-cyan-300' : 'text-slate-500'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-sky-400/10 text-xs text-slate-400 space-y-1">
          <div className="flex items-center justify-between">
            <span>Cloud Sync</span>
            <span className={user ? 'text-emerald-400' : 'text-slate-500'}>
              {user ? 'Synced' : 'Local'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>Windows Agent</span>
            <span className={agentConnected ? 'text-emerald-400' : 'text-slate-500'}>
              {agentConnected ? 'Online' : 'Offline'}
            </span>
          </div>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-[#070B12] border-r border-sky-400/15 flex flex-col">
            <div className="h-16 px-5 flex items-center justify-between border-b border-sky-400/10">
              <span className="font-display text-lg font-bold text-cyan-300">JARVISX</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation"
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-cyan-500/15 text-cyan-200 border border-cyan-400/30'
                        : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb — Live Clock — Primary Auth Action */}
        <header className="h-16 px-5 lg:px-8 border-b border-sky-400/15 bg-[#070B12]/90 backdrop-blur-sm flex items-center justify-between gap-8 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 -ml-2 text-slate-300 hover:text-white cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm whitespace-nowrap truncate">
              <span className="text-slate-500 hidden sm:inline">JARVISX</span>
              <span className="text-slate-600 hidden sm:inline">/</span>
              <span className="font-semibold text-slate-100 truncate">{activeNavItem.label}</span>
            </div>
          </div>

          <div className="hidden md:block text-xs font-mono tabular-nums text-slate-400 whitespace-nowrap shrink-0">
            {nowClock.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}{' '}
            ·{' '}
            {nowClock.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </div>

          <div className="flex items-center shrink-0">
            {!authReady ? (
              <span className="text-xs text-slate-500">Connecting...</span>
            ) : user ? (
              <button
                type="button"
                onClick={() => setSection('settings')}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#0F1722] border border-sky-400/20 text-xs font-medium text-slate-200 hover:border-cyan-400/50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{user.displayName || profile.displayName}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-400 text-slate-950 text-xs font-semibold hover:bg-cyan-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-5 lg:p-8 max-w-[1360px] w-full mx-auto">
          {section === 'home' && (
            <HomeSection
              coreStatus={coreStatus}
              audioLevel={voice.audioLevel}
              isListening={voice.isListening}
              isSpeaking={voice.isSpeaking}
              isSignedIn={Boolean(user)}
              userName={profile.displayName}
              agentConnected={agentConnected}
              tasks={tasks}
              memories={memories}
              documents={documents}
              onQuickPrompt={(p) => {
                setSection('chat');
                handleSendPrompt(p, false);
              }}
              onToggleMic={() => {
                if (voice.isListening) voice.stopListening();
                else voice.startDirectListening();
              }}
              onStopSpeaking={voice.stopSpeaking}
              onNavigate={setSection}
              onSignIn={handleSignIn}
            />
          )}

          {section === 'chat' && (
            <ChatSection
              conversations={conversations}
              activeConversationId={activeConvId}
              messages={messages}
              streamingText={streamingText}
              isGenerating={isGenerating}
              useSearch={useSearch}
              onToggleSearch={setUseSearch}
              onSelectConversation={async (id) => {
                setActiveConvId(id);
                if (user) {
                  const loaded = await listMessages(user.uid, id);
                  setMessages(loaded);
                }
              }}
              onNewConversation={async () => {
                setMessages([]);
                if (user) {
                  const id = await createConversation(user.uid, 'New Conversation');
                  setConversations((prev) => [
                    { id, ownerId: user.uid, title: 'New Conversation' },
                    ...prev,
                  ]);
                  setActiveConvId(id);
                } else {
                  setActiveConvId(null);
                }
              }}
              onDeleteConversation={async (id) => {
                if (user) {
                  await deleteConversation(user.uid, id);
                }
                setConversations((prev) => prev.filter((c) => c.id !== id));
                if (activeConvId === id) {
                  setActiveConvId(null);
                  setMessages([]);
                }
              }}
              onSendMessage={(text) => handleSendPrompt(text, false)}
              onStopGeneration={() => abortControllerRef.current?.abort()}
              onSpeakText={(txt) => voice.speak(txt)}
              onSaveMemoryFromMessage={async (txt) => {
                const snippet = txt.slice(0, 600);
                if (user) {
                  const saved = await createMemory(user.uid, 'Chat Highlight', snippet, 'conversation');
                  setMemories((prev) => [saved, ...prev]);
                } else {
                  setMemories((prev) => [
                    {
                      id: `mem-${Date.now()}`,
                      ownerId: 'local',
                      title: 'Chat Highlight',
                      content: snippet,
                      category: 'conversation',
                    },
                    ...prev,
                  ]);
                }
                addToast('success', 'Saved message to long-term memory.');
              }}
              onStartVoiceInput={() => {
                if (voice.isListening) voice.stopListening();
                else voice.startDirectListening();
              }}
            />
          )}

          {section === 'voice' && (
            <VoiceSection
              supported={voice.supported}
              coreStatus={coreStatus}
              audioLevel={voice.audioLevel}
              waveform={voice.waveform}
              isListening={voice.isListening}
              wakeWordEnabled={voice.wakeWordEnabled}
              continuousMode={voice.continuousMode}
              isSpeaking={voice.isSpeaking}
              wakeWord={profile.wakeWord}
              interimTranscript={voice.interimTranscript}
              voiceError={voice.voiceError}
              recentMessages={messages}
              onStartDirect={voice.startDirectListening}
              onStartWakeWord={voice.startWakeWordListening}
              onStopListening={voice.stopListening}
              onStopSpeaking={voice.stopSpeaking}
              onToggleContinuous={voice.setContinuousMode}
              onSendTextAlternative={(text) => handleSendPrompt(text, true)}
            />
          )}

          {section === 'automation' && (
            <AutomationSection
              agentUrl={profile.agentUrl}
              agentToken={agentToken}
              agentConnected={agentConnected}
              logs={automationLogs}
              isParsing={isParsingCmd}
              pendingAction={pendingAction}
              onRefreshAgent={refreshAgentStatus}
              onSubmitCommand={handleSubmitAutomation}
              onConfirmSensitive={async () => {
                if (!pendingAction) return;
                const current = pendingAction;
                setPendingAction(null);
                await dispatchAutomation(current.prompt, current.parsed, true);
              }}
              onCancelSensitive={async () => {
                if (!pendingAction) return;
                const current = pendingAction;
                setPendingAction(null);
                addToast('info', 'Sensitive action cancelled.');
                await recordAutomationLog({
                  prompt: current.prompt,
                  action: current.parsed.action,
                  risk: 'sensitive',
                  status: 'cancelled',
                  detail: 'Cancelled by user confirmation gate.',
                });
              }}
              onOpenSettings={() => setSection('settings')}
            />
          )}

          {section === 'documents' && (
            <DocumentsSection
              documents={documents}
              selectedDocId={selectedDocId}
              isUploading={isUploadingDoc}
              isQuerying={isQueryingDoc}
              answer={ragAnswer}
              sources={ragSources}
              onSelectDoc={setSelectedDocId}
              onUploadFile={handleUploadDocument}
              onDeleteDoc={async (id) => {
                if (user) {
                  await deleteKnowledgeDocument(user.uid, id);
                }
                setDocuments((prev) => prev.filter((d) => d.id !== id));
                if (selectedDocId === id) setSelectedDocId('all');
                addToast('info', 'Document removed.');
              }}
              onAskQuestion={handleAskDocument}
            />
          )}

          {section === 'memory' && (
            <MemorySection
              memories={memories}
              onCreateMemory={async (title, content, category: MemoryCategory) => {
                if (user) {
                  const saved = await createMemory(user.uid, title, content, category);
                  setMemories((prev) => [saved, ...prev]);
                } else {
                  setMemories((prev) => [
                    { id: `mem-${Date.now()}`, ownerId: 'local', title, content, category },
                    ...prev,
                  ]);
                }
                addToast('success', 'Memory saved.');
              }}
              onUpdateMemory={async (id, updates) => {
                if (user) {
                  await updateMemory(user.uid, id, updates);
                }
                setMemories((prev) => prev.map((m) => (m.id === id ? { ...m, ...updates } : m)));
                addToast('success', 'Memory updated.');
              }}
              onDeleteMemory={async (id) => {
                if (user) {
                  await deleteMemory(user.uid, id);
                }
                setMemories((prev) => prev.filter((m) => m.id !== id));
                addToast('info', 'Memory deleted.');
              }}
            />
          )}

          {section === 'vision' && <VisionSection onToast={addToast} />}

          {section === 'tasks' && (
            <TasksSection
              tasks={tasks}
              userName={profile.displayName}
              onCreateTask={async (input: {
                title: string;
                notes: string;
                category: TaskCategory;
                priority: TaskPriority;
                dueAt: string;
              }) => {
                if (user) {
                  const saved = await createTask(user.uid, input);
                  setTasks((prev) => [saved, ...prev]);
                } else {
                  setTasks((prev) => [
                    { id: `task-${Date.now()}`, ownerId: 'local', ...input, completed: false },
                    ...prev,
                  ]);
                }
                addToast('success', 'Task added.');
              }}
              onToggleTask={async (id, completed) => {
                if (user) {
                  await toggleTaskCompleted(user.uid, id, completed);
                }
                setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, completed } : t)));
              }}
              onDeleteTask={async (id) => {
                if (user) {
                  await deleteTask(user.uid, id);
                }
                setTasks((prev) => prev.filter((t) => t.id !== id));
              }}
              onToast={addToast}
            />
          )}

          {section === 'settings' && (
            <SettingsSection
              profile={profile}
              agentToken={agentToken}
              agentConnected={agentConnected}
              isSignedIn={Boolean(user)}
              memories={memories}
              tasks={tasks}
              onSaveProfile={async (updates) => {
                const next = { ...profile, ...updates };
                setProfile(next);
                if (user) {
                  await updateUserProfile(user.uid, updates);
                }
                addToast('success', 'Settings saved.');
              }}
              onSaveAgentToken={(tok) => {
                setAgentToken(tok);
                localStorage.setItem('jarvisx_agent_token', tok);
              }}
              onTestAgent={async () => {
                const ok = await checkWindowsAgentHealth(profile.agentUrl);
                setAgentConnected(ok);
                addToast(
                  ok ? 'success' : 'error',
                  ok
                    ? 'Windows Companion Agent is online.'
                    : 'Unable to reach Windows Agent. Ensure jarvisx_agent.py is running locally.',
                );
              }}
              onSignOut={handleSignOut}
            />
          )}
        </main>
      </div>

      {/* Non-Blocking Toast Stack */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-3 rounded-xl border text-xs shadow-lg backdrop-blur-md ${
              t.type === 'error'
                ? 'bg-rose-950/90 border-rose-400/40 text-rose-100'
                : t.type === 'success'
                  ? 'bg-emerald-950/90 border-emerald-400/40 text-emerald-100'
                  : 'bg-[#0A1018]/95 border-cyan-400/35 text-slate-100'
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );
}
