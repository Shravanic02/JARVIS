import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const app = express();
app.use(express.json({ limit: '15mb' }));

// Module-scope Gemini SDK clients (server-side only)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

function formatApiError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || !process.env.GEMINI_API_KEY) {
    return 'Gemini API key is missing or invalid. Please verify GEMINI_API_KEY in Settings > Secrets.';
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return 'API rate limit reached. Please wait a moment and try again.';
  }
  return msg;
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, hasKey: Boolean(process.env.GEMINI_API_KEY) });
});

// Download Windows Companion Agent script
app.get('/api/agent/download', (_req, res) => {
  const agentPath = path.join(__dirname, 'agent', 'jarvisx_agent.py');
  if (!fs.existsSync(agentPath)) {
    res.status(404).json({ error: 'Windows agent script not found.' });
    return;
  }
  res.setHeader('Content-Disposition', 'attachment; filename="jarvisx_agent.py"');
  res.setHeader('Content-Type', 'text/x-python; charset=utf-8');
  res.sendFile(agentPath);
});

// Streaming AI Chat (with optional Google Search Grounding + Long-Term Memory context)
app.post('/api/chat', async (req, res) => {
  const { messages = [], memories = [], useSearch = false, userName = 'User' } = req.body ?? {};
  if (!Array.isArray(messages) || messages.length === 0) {
    res.status(400).json({ error: 'Messages array is required.' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');

  try {
    const memoryContext =
      Array.isArray(memories) && memories.length > 0
        ? `\n\nSaved User Long-Term Memories:\n${memories
            .slice(0, 15)
            .map((m: { category?: string; title?: string; content?: string }) => `- [${m.category ?? 'note'}] ${m.title ?? ''}: ${m.content ?? ''}`)
            .join('\n')}`
        : '';

    const systemInstruction = `You are JARVISX, an intelligent, articulate personal AI desktop assistant inspired by JARVIS.
Address the user (${String(userName)}) clearly and respectfully.
Capabilities:
- General knowledge, step-by-step programming explanations, and clean runnable code (Python, Java, C++, JavaScript, TypeScript).
- Mathematical reasoning with clear steps.
- Summarization and contextual follow-ups across conversation turns.
- When Live Web Search is enabled, ground answers in retrieved web results and clearly distinguish verified facts from uncertain details.
- Never claim to have directly executed a local OS command unless the user used the Computer Automation module.${memoryContext}`;

    const contents = messages.slice(-16).map((m: { role?: string; content?: string }) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: String(m.content ?? '') }],
    }));

    const responseStream = await ai.models.generateContentStream({
      model: 'gemini-4-hydrogen',
      contents,
      config: {
        systemInstruction,
        ...(useSearch ? { tools: [{ googleSearch: {} }] } : {}),
      },
    });

    const sourceMap = new Map<string, { title: string; uri: string }>();

    for await (const chunk of responseStream) {
      const delta = chunk.text;
      if (delta) {
        res.write(`data: ${JSON.stringify({ type: 'delta', text: delta })}\n\n`);
      }
      const chunks = chunk.candidates?.[0]?.groundingMetadata?.groundingChunks;
      if (Array.isArray(chunks)) {
        for (const c of chunks) {
          if (c?.web?.uri) {
            sourceMap.set(c.web.uri, {
              title: c.web.title || c.web.uri,
              uri: c.web.uri,
            });
          }
        }
      }
    }

    res.write(
      `data: ${JSON.stringify({
        type: 'done',
        sources: Array.from(sourceMap.values()).slice(0, 8),
      })}\n\n`,
    );
    res.end();
  } catch (err) {
    res.write(`data: ${JSON.stringify({ type: 'error', error: formatApiError(err) })}\n\n`);
    res.end();
  }
});

// Extract long-term memory candidate from a conversation turn
app.post('/api/memory/extract', async (req, res) => {
  const { userMessage = '', assistantMessage = '' } = req.body ?? {};
  if (!userMessage) {
    res.status(400).json({ error: 'userMessage is required.' });
    return;
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Analyze this user message and assistant reply. Decide if the user shared a durable preference, personal project detail, important note, or recurring workflow worth saving to long-term memory. Do NOT save generic small talk or one-off trivia questions.\n\nUser: ${String(userMessage)}\nAssistant: ${String(assistantMessage)}`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            shouldSave: { type: Type.BOOLEAN, description: 'True only if durable preference/fact/project info exists.' },
            title: { type: Type.STRING, description: 'Short 3-6 word memory label.' },
            content: { type: Type.STRING, description: 'Concise 1-2 sentence memory summary.' },
            category: {
              type: Type.STRING,
              description: 'One of: preference, conversation, note, project, command',
            },
          },
          required: ['shouldSave', 'title', 'content', 'category'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    res.json(parsed);
  } catch (err) {
    res.status(500).json({ error: formatApiError(err) });
  }
});

// Gemini Neural Text-to-Speech (unary WAV)
app.post('/api/tts', async (req, res) => {
  const { text = '', voiceName = 'Charon' } = req.body ?? {};
  const cleanText = String(text).trim().slice(0, 1500);
  if (!cleanText) {
    res.status(400).json({ error: 'Text is required for TTS.' });
    return;
  }

  const allowedVoices = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);
  const safeVoice = allowedVoices.has(voiceName) ? voiceName : 'Charon';

  try {
    const response = await ttsAi.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: cleanText,
              speechMetadata: {
                style: 'Calm, intelligent, articulate personal AI assistant',
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: safeVoice },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      res.status(502).json({ error: 'No audio generated by speech model.' });
      return;
    }
    res.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
  } catch (err) {
    res.status(500).json({ error: formatApiError(err) });
  }
});

// RAG: Embed chunks + generate summary for uploaded PDF/TXT
app.post('/api/rag/ingest', async (req, res) => {
  const { documentName = 'Document', chunks = [], fullTextPreview = '' } = req.body ?? {};
  if (!Array.isArray(chunks) || chunks.length === 0) {
    res.status(400).json({ error: 'Document chunks are required.' });
    return;
  }

  try {
    const texts = chunks.slice(0, 120).map((c: { text?: string }) => String(c.text ?? '').slice(0, 3500));
    const embeddings: number[][] = [];

    // Embed in batches of 20
    for (let i = 0; i < texts.length; i += 20) {
      const batch = texts.slice(i, i + 20);
      const embedRes = await ai.models.embedContent({
        model: 'gemini-embedding-2',
        contents: batch,
        config: { outputDimensionality: 768 },
      });
      for (const item of embedRes.embeddings ?? []) {
        embeddings.push(item.values ?? []);
      }
    }

    const summaryRes = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Summarize the uploaded document "${String(documentName)}" clearly in 4-6 concise bullet points highlighting key topics, conclusions, and important figures.\n\nContent excerpt:\n${String(fullTextPreview).slice(0, 14000)}`,
    });

    res.json({
      embeddings,
      summary: summaryRes.text?.trim() || 'Summary unavailable.',
    });
  } catch (err) {
    res.status(500).json({ error: formatApiError(err) });
  }
});

// RAG: Embed a single search query
app.post('/api/rag/embed-query', async (req, res) => {
  const { question = '' } = req.body ?? {};
  const q = String(question).trim();
  if (!q) {
    res.status(400).json({ error: 'Question is required.' });
    return;
  }

  try {
    const embedRes = await ai.models.embedContent({
      model: 'gemini-embedding-2',
      contents: [q],
      config: { outputDimensionality: 768 },
    });
    const vector = embedRes.embeddings?.[0]?.values ?? [];
    res.json({ embedding: vector });
  } catch (err) {
    res.status(500).json({ error: formatApiError(err) });
  }
});

// RAG: Answer grounded strictly in top retrieved chunks
app.post('/api/rag/query', async (req, res) => {
  const { question = '', topChunks = [] } = req.body ?? {};
  if (!question || !Array.isArray(topChunks) || topChunks.length === 0) {
    res.status(400).json({ error: 'Question and retrieved document chunks are required.' });
    return;
  }

  try {
    const context = topChunks
      .map(
        (c: { documentName?: string; pageNumber?: number; chunkIndex?: number; text?: string }, idx: number) =>
          `[Source ${idx + 1}: ${c.documentName ?? 'Document'}, Page ${c.pageNumber ?? 1}, Chunk ${c.chunkIndex ?? 0}]\n${c.text ?? ''}`,
      )
      .join('\n\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Answer the user's question using ONLY the document excerpts below. Cite sources inline like [Source 1]. If the answer is not contained in the excerpts, state that clearly.\n\nDocument Excerpts:\n${context}\n\nQuestion: ${String(question)}`,
    });

    res.json({ answer: response.text?.trim() || 'No response generated.' });
  } catch (err) {
    res.status(500).json({ error: formatApiError(err) });
  }
});

// Computer Vision: Scene description, face/object detection, OCR
app.post('/api/vision/analyze', async (req, res) => {
  const { imageBase64 = '', mimeType = 'image/jpeg', mode = 'describe', customPrompt = '' } = req.body ?? {};
  if (!imageBase64) {
    res.status(400).json({ error: 'Captured image data is required.' });
    return;
  }

  const promptByMode: Record<string, string> = {
    describe:
      'Describe what you see in this image clearly and accurately. Note people, objects, environment, lighting, and any visible text.',
    objects_faces:
      'Identify all visible faces (count, approximate position, expression/orientation without guessing identity) and list every distinct common object in the scene with brief spatial locations.',
    ocr:
      'Extract all readable text visible in this image verbatim, preserving line structure where possible. If no text is visible, state "No readable text detected."',
    custom: String(customPrompt || 'Analyze this image carefully.'),
  };

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: String(mimeType),
              data: String(imageBase64),
            },
          },
          { text: promptByMode[mode] || promptByMode.describe },
        ],
      },
    });

    res.json({ analysis: response.text?.trim() || 'Unable to analyze image.' });
  } catch (err) {
    res.status(500).json({ error: formatApiError(err) });
  }
});

// Computer Automation: Parse natural language strictly into allowlisted action
const SENSITIVE_ACTIONS = new Set(['delete_file', 'send_message', 'system_power']);

app.post('/api/automation/parse', async (req, res) => {
  const { commandText = '' } = req.body ?? {};
  const cmd = String(commandText).trim();
  if (!cmd) {
    res.status(400).json({ error: 'Command text is required.' });
    return;
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Map the user's computer automation request strictly onto one of these allowlisted actions:
- open_app (params: { app: "chrome" | "vscode" | "notepad" | "calculator" | "explorer" })
- open_folder (params: { folder: "desktop" | "documents" | "downloads" | "pictures" })
- web_search (params: { query: string })
- take_screenshot (params: {})
- volume_control (params: { mode: "up" | "down" | "mute" | "unmute" | "set", level?: number })
- get_datetime (params: {})
- create_file (params: { filename: string, content: string })
- organize_folder (params: { folder: "downloads" | "documents" | "desktop" })
- delete_file (params: { filename: string }) [SENSITIVE]
- send_message (params: { recipient: string, body: string }) [SENSITIVE]
- system_power (params: { mode: "shutdown" | "restart" | "sleep" }) [SENSITIVE]
- unsupported (if the request asks for arbitrary terminal commands, registry edits, scripts, or anything outside the allowlist)

User request: "${cmd}"`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            action: { type: Type.STRING },
            summary: { type: Type.STRING },
            app: { type: Type.STRING },
            folder: { type: Type.STRING },
            query: { type: Type.STRING },
            mode: { type: Type.STRING },
            level: { type: Type.NUMBER },
            filename: { type: Type.STRING },
            content: { type: Type.STRING },
            recipient: { type: Type.STRING },
            body: { type: Type.STRING },
          },
          required: ['action', 'summary'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    const allowed = new Set([
      'open_app',
      'open_folder',
      'web_search',
      'take_screenshot',
      'volume_control',
      'get_datetime',
      'create_file',
      'organize_folder',
      'delete_file',
      'send_message',
      'system_power',
      'unsupported',
    ]);

    const action = allowed.has(parsed.action) ? parsed.action : 'unsupported';
    const risk: 'safe' | 'sensitive' = SENSITIVE_ACTIONS.has(action) ? 'sensitive' : 'safe';

    const params: Record<string, string | number> = {};
    if (parsed.app) params.app = String(parsed.app);
    if (parsed.folder) params.folder = String(parsed.folder);
    if (parsed.query) params.query = String(parsed.query);
    if (parsed.mode) params.mode = String(parsed.mode);
    if (typeof parsed.level === 'number') params.level = parsed.level;
    if (parsed.filename) params.filename = String(parsed.filename);
    if (parsed.content) params.content = String(parsed.content);
    if (parsed.recipient) params.recipient = String(parsed.recipient);
    if (parsed.body) params.body = String(parsed.body);

    res.json({
      action,
      risk,
      summary: String(parsed.summary || cmd),
      params,
    });
  } catch (err) {
    res.status(500).json({ error: formatApiError(err) });
  }
});

// Productivity: Daily Summary Briefing
app.post('/api/tasks/briefing', async (req, res) => {
  const { tasks = [], userName = 'User' } = req.body ?? {};
  try {
    const taskLines = Array.isArray(tasks)
      ? tasks
          .slice(0, 40)
          .map(
            (t: { title?: string; priority?: string; category?: string; dueAt?: string; completed?: boolean }) =>
              `- [${t.completed ? 'DONE' : 'OPEN'}] (${t.priority ?? 'medium'} · ${t.category ?? 'task'}) ${t.title ?? ''}${t.dueAt ? ` — Due: ${t.dueAt}` : ''}`,
          )
          .join('\n')
      : '';

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Generate a concise, motivating daily briefing for ${String(userName)} based on these tasks and reminders. Highlight top priorities, upcoming deadlines, and suggested order of execution.\n\nTasks:\n${taskLines || 'No tasks logged yet.'}`,
    });

    res.json({ briefing: response.text?.trim() || 'No briefing available.' });
  } catch (err) {
    res.status(500).json({ error: formatApiError(err) });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`JARVISX server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
