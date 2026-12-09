import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AutomationLog,
  ChatMessage,
  Conversation,
  DocumentChunk,
  KnowledgeDocument,
  MemoryCategory,
  MemoryItem,
  TaskCategory,
  TaskItem,
  TaskPriority,
  UserProfile,
} from '../types';

export async function ensureUserProfile(uid: string, displayName: string): Promise<UserProfile> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as UserProfile;
      return data;
    }
    const defaults: UserProfile = {
      uid,
      displayName: (displayName || 'User').slice(0, 120),
      wakeWord: 'hey jarvis',
      voiceEngine: 'web',
      voiceName: 'Charon',
      autoSpeak: true,
      autoMemory: true,
      agentUrl: 'http://127.0.0.1:8765',
    };
    await setDoc(ref, {
      ...defaults,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return defaults;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: Partial<Omit<UserProfile, 'uid'>>,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    await updateDoc(ref, {
      ...updates,
      ...(updates.displayName !== undefined ? { displayName: updates.displayName.slice(0, 120) } : {}),
      ...(updates.wakeWord !== undefined ? { wakeWord: updates.wakeWord.slice(0, 40) } : {}),
      ...(updates.agentUrl !== undefined ? { agentUrl: updates.agentUrl.slice(0, 200) } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// Conversations & Messages
export async function listConversations(uid: string): Promise<Conversation[]> {
  const path = `users/${uid}/conversations`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(25),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Conversation, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createConversation(uid: string, title: string): Promise<string> {
  const path = `users/${uid}/conversations`;
  try {
    const ref = await addDoc(collection(db, path), {
      ownerId: uid,
      title: title.trim().slice(0, 160) || 'New Conversation',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteConversation(uid: string, conversationId: string): Promise<void> {
  const path = `users/${uid}/conversations/${conversationId}`;
  try {
    const msgsPath = `${path}/messages`;
    const msgsSnap = await getDocs(query(collection(db, msgsPath), where('ownerId', '==', uid), limit(200)));
    const batch = writeBatch(db);
    msgsSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'users', uid, 'conversations', conversationId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function listMessages(uid: string, conversationId: string): Promise<ChatMessage[]> {
  const path = `users/${uid}/conversations/${conversationId}/messages`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'asc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChatMessage, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addChatMessage(
  uid: string,
  conversationId: string,
  role: 'user' | 'assistant',
  content: string,
  sourceUrls?: string[],
): Promise<string> {
  const path = `users/${uid}/conversations/${conversationId}/messages`;
  try {
    const payload: Record<string, unknown> = {
      ownerId: uid,
      role,
      content: content.slice(0, 32000),
      createdAt: serverTimestamp(),
    };
    if (sourceUrls && sourceUrls.length > 0) {
      payload.sourceUrls = sourceUrls.slice(0, 10).map((u) => u.slice(0, 500));
    }
    const ref = await addDoc(collection(db, path), payload);
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// Long-Term Memories
export async function listMemories(uid: string): Promise<MemoryItem[]> {
  const path = `users/${uid}/memories`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MemoryItem, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createMemory(
  uid: string,
  title: string,
  content: string,
  category: MemoryCategory,
): Promise<MemoryItem> {
  const path = `users/${uid}/memories`;
  try {
    const cleanTitle = title.trim().slice(0, 120) || 'Saved Memory';
    const cleanContent = content.trim().slice(0, 4000);
    const ref = await addDoc(collection(db, path), {
      ownerId: uid,
      title: cleanTitle,
      content: cleanContent,
      category,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id: ref.id, ownerId: uid, title: cleanTitle, content: cleanContent, category };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateMemory(
  uid: string,
  memoryId: string,
  updates: { title: string; content: string; category: MemoryCategory },
): Promise<void> {
  const path = `users/${uid}/memories/${memoryId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'memories', memoryId), {
      title: updates.title.trim().slice(0, 120),
      content: updates.content.trim().slice(0, 4000),
      category: updates.category,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteMemory(uid: string, memoryId: string): Promise<void> {
  const path = `users/${uid}/memories/${memoryId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'memories', memoryId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// Tasks & Reminders
export async function listTasks(uid: string): Promise<TaskItem[]> {
  const path = `users/${uid}/tasks`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TaskItem, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createTask(
  uid: string,
  input: {
    title: string;
    notes: string;
    category: TaskCategory;
    priority: TaskPriority;
    dueAt: string;
  },
): Promise<TaskItem> {
  const path = `users/${uid}/tasks`;
  try {
    const payload = {
      ownerId: uid,
      title: input.title.trim().slice(0, 160),
      notes: input.notes.trim().slice(0, 1000),
      category: input.category,
      priority: input.priority,
      dueAt: input.dueAt.trim().slice(0, 64),
      completed: false,
    };
    const ref = await addDoc(collection(db, path), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id: ref.id, ...payload };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function toggleTaskCompleted(
  uid: string,
  taskId: string,
  completed: boolean,
): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tasks', taskId), {
      completed,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteTask(uid: string, taskId: string): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'tasks', taskId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// Documents & Chunks (RAG)
export async function listDocuments(uid: string): Promise<KnowledgeDocument[]> {
  const path = `users/${uid}/documents`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<KnowledgeDocument, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveDocumentWithChunks(
  uid: string,
  meta: {
    name: string;
    fileType: 'pdf' | 'txt';
    sizeBytes: number;
    summary: string;
  },
  chunks: Array<{ chunkIndex: number; pageNumber: number; text: string; embedding: number[] }>,
): Promise<KnowledgeDocument> {
  const docsPath = `users/${uid}/documents`;
  try {
    const cleanName = meta.name.trim().slice(0, 200);
    const docRef = await addDoc(collection(db, docsPath), {
      ownerId: uid,
      name: cleanName,
      fileType: meta.fileType,
      sizeBytes: Math.min(meta.sizeBytes, 52428800),
      chunkCount: Math.min(chunks.length, 500),
      summary: meta.summary.slice(0, 8000),
      createdAt: serverTimestamp(),
    });

    const chunksPath = `${docsPath}/${docRef.id}/chunks`;
    for (let i = 0; i < chunks.length; i += 20) {
      const batch = writeBatch(db);
      const slice = chunks.slice(i, i + 20);
      for (const ch of slice) {
        const chunkRef = doc(collection(db, chunksPath));
        batch.set(chunkRef, {
          ownerId: uid,
          documentId: docRef.id,
          documentName: cleanName,
          chunkIndex: ch.chunkIndex,
          pageNumber: Math.max(1, ch.pageNumber),
          text: ch.text.slice(0, 4000),
          embedding: ch.embedding,
          createdAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }

    return {
      id: docRef.id,
      ownerId: uid,
      name: cleanName,
      fileType: meta.fileType,
      sizeBytes: meta.sizeBytes,
      chunkCount: chunks.length,
      summary: meta.summary,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, docsPath);
  }
}

export async function listDocumentChunks(uid: string, documentId: string): Promise<DocumentChunk[]> {
  const path = `users/${uid}/documents/${documentId}/chunks`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DocumentChunk, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function deleteKnowledgeDocument(uid: string, documentId: string): Promise<void> {
  const path = `users/${uid}/documents/${documentId}`;
  try {
    const chunksSnap = await getDocs(
      query(collection(db, `${path}/chunks`), where('ownerId', '==', uid), limit(200)),
    );
    const batch = writeBatch(db);
    chunksSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'users', uid, 'documents', documentId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// Automation Logs
export async function listAutomationLogs(uid: string): Promise<AutomationLog[]> {
  const path = `users/${uid}/automationLogs`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(40),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AutomationLog, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createAutomationLog(
  uid: string,
  entry: Omit<AutomationLog, 'id' | 'ownerId' | 'createdAt'>,
): Promise<AutomationLog> {
  const path = `users/${uid}/automationLogs`;
  try {
    const payload = {
      ownerId: uid,
      prompt: entry.prompt.slice(0, 400),
      action: entry.action.slice(0, 80),
      risk: entry.risk,
      status: entry.status,
      detail: entry.detail.slice(0, 500),
    };
    const ref = await addDoc(collection(db, path), {
      ...payload,
      createdAt: serverTimestamp(),
    });
    return { id: ref.id, ...payload };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}
