export type NavSection =
  | 'home'
  | 'chat'
  | 'voice'
  | 'automation'
  | 'documents'
  | 'memory'
  | 'vision'
  | 'tasks'
  | 'settings';

export type CoreStatus = 'idle' | 'listening' | 'thinking' | 'speaking';

export interface UserProfile {
  uid: string;
  displayName: string;
  wakeWord: string;
  voiceEngine: 'web' | 'gemini';
  voiceName: string;
  autoSpeak: boolean;
  autoMemory: boolean;
  agentUrl: string;
}

export interface Conversation {
  id: string;
  ownerId: string;
  title: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChatMessage {
  id: string;
  ownerId: string;
  role: 'user' | 'assistant';
  content: string;
  sourceUrls?: string[];
  createdAt?: unknown;
}

export type MemoryCategory = 'preference' | 'conversation' | 'note' | 'project' | 'command';

export interface MemoryItem {
  id: string;
  ownerId: string;
  title: string;
  content: string;
  category: MemoryCategory;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type TaskCategory = 'task' | 'reminder' | 'schedule';
export type TaskPriority = 'low' | 'medium' | 'high';

export interface TaskItem {
  id: string;
  ownerId: string;
  title: string;
  notes: string;
  category: TaskCategory;
  priority: TaskPriority;
  dueAt: string;
  completed: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface KnowledgeDocument {
  id: string;
  ownerId: string;
  name: string;
  fileType: 'pdf' | 'txt';
  sizeBytes: number;
  chunkCount: number;
  summary: string;
  createdAt?: unknown;
}

export interface DocumentChunk {
  id: string;
  ownerId: string;
  documentId: string;
  documentName: string;
  chunkIndex: number;
  pageNumber: number;
  text: string;
  embedding: number[];
}

export interface AutomationLog {
  id: string;
  ownerId: string;
  prompt: string;
  action: string;
  risk: 'safe' | 'sensitive';
  status: 'executed' | 'cancelled' | 'preview' | 'failed';
  detail: string;
  createdAt?: unknown;
}

export interface ParsedAutomation {
  action: string;
  risk: 'safe' | 'sensitive';
  summary: string;
  params: Record<string, string | number>;
}

export interface ToastNotice {
  id: string;
  type: 'info' | 'success' | 'error';
  message: string;
}
