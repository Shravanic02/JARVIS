import { ParsedAutomation } from '../types';

export interface StreamCallbacks {
  onDelta: (text: string) => void;
  onDone: (sources: Array<{ title: string; uri: string }>) => void;
  onError: (error: string) => void;
}

export async function streamChatResponse(
  payload: {
    messages: Array<{ role: 'user' | 'assistant'; content: string }>;
    memories: Array<{ category: string; title: string; content: string }>;
    useSearch: boolean;
    userName: string;
  },
  callbacks: StreamCallbacks,
  signal?: AbortSignal,
): Promise<void> {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });

  if (!res.ok || !res.body) {
    const errText = await res.text().catch(() => 'Failed to reach JARVISX server.');
    callbacks.onError(errText);
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n\n');
    buffer = lines.pop() || '';

    for (const block of lines) {
      const dataLine = block.split('\n').find((l) => l.startsWith('data: '));
      if (!dataLine) continue;
      try {
        const parsed = JSON.parse(dataLine.slice(6));
        if (parsed.type === 'delta' && parsed.text) {
          callbacks.onDelta(parsed.text);
        } else if (parsed.type === 'done') {
          callbacks.onDone(parsed.sources || []);
        } else if (parsed.type === 'error') {
          callbacks.onError(parsed.error || 'Chat stream error.');
        }
      } catch {
        // Ignore partial frames
      }
    }
  }
}

export async function extractMemoryCandidate(
  userMessage: string,
  assistantMessage: string,
): Promise<{
  shouldSave: boolean;
  title: string;
  content: string;
  category: 'preference' | 'conversation' | 'note' | 'project' | 'command';
}> {
  const res = await fetch('/api/memory/extract', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userMessage, assistantMessage }),
  });
  if (!res.ok) {
    throw new Error('Failed to analyze memory candidate.');
  }
  return res.json();
}

export async function generateGeminiTts(text: string, voiceName: string): Promise<string> {
  const res = await fetch('/api/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, voiceName }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Text-to-speech generation failed.');
  }
  return data.audioBase64 as string;
}

export async function ingestDocumentChunks(
  documentName: string,
  chunks: Array<{ text: string; pageNumber: number; chunkIndex: number }>,
  fullTextPreview: string,
): Promise<{ embeddings: number[][]; summary: string }> {
  const res = await fetch('/api/rag/ingest', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ documentName, chunks, fullTextPreview }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Document indexing failed.');
  }
  return data;
}

export async function embedRagQuery(question: string): Promise<number[]> {
  const res = await fetch('/api/rag/embed-query', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to embed query.');
  }
  return data.embedding as number[];
}

export async function queryRagChunks(
  question: string,
  topChunks: Array<{
    documentName: string;
    pageNumber: number;
    chunkIndex: number;
    text: string;
    score: number;
  }>,
): Promise<string> {
  const res = await fetch('/api/rag/query', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, topChunks }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Document query failed.');
  }
  return data.answer as string;
}

export async function analyzeVisionImage(
  imageBase64: string,
  mimeType: string,
  mode: 'describe' | 'objects_faces' | 'ocr' | 'custom',
  customPrompt?: string,
): Promise<string> {
  const res = await fetch('/api/vision/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imageBase64, mimeType, mode, customPrompt }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Vision analysis failed.');
  }
  return data.analysis as string;
}

export async function parseAutomationCommand(commandText: string): Promise<ParsedAutomation> {
  const res = await fetch('/api/automation/parse', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ commandText }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Automation parsing failed.');
  }
  return data as ParsedAutomation;
}

export async function checkWindowsAgentHealth(agentUrl: string): Promise<boolean> {
  try {
    const clean = agentUrl.replace(/\/+$/, '');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    const res = await fetch(`${clean}/health`, { signal: controller.signal });
    clearTimeout(timer);
    return res.ok;
  } catch {
    return false;
  }
}

export async function executeWindowsAgentAction(
  agentUrl: string,
  token: string,
  action: string,
  params: Record<string, string | number>,
  confirmed: boolean,
): Promise<{ ok: boolean; message: string }> {
  const clean = agentUrl.replace(/\/+$/, '');
  const res = await fetch(`${clean}/execute`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ action, params, confirmed }),
  });
  const data = await res.json().catch(() => ({ detail: 'Invalid response from Windows agent.' }));
  if (!res.ok) {
    throw new Error(data.detail || 'Windows agent rejected request.');
  }
  return data as { ok: boolean; message: string };
}

export async function generateDailyBriefing(
  tasks: Array<{ title: string; priority: string; category: string; dueAt: string; completed: boolean }>,
  userName: string,
): Promise<string> {
  const res = await fetch('/api/tasks/briefing', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tasks, userName }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to generate daily briefing.');
  }
  return data.briefing as string;
}
