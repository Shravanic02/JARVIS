import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { FileText, Loader2, Search, Trash2, Upload } from 'lucide-react';
import { KnowledgeDocument } from '../types';

export interface RetrievedSource {
  documentName: string;
  pageNumber: number;
  chunkIndex: number;
  text: string;
  score: number;
}

interface DocumentsSectionProps {
  documents: KnowledgeDocument[];
  selectedDocId: string | 'all';
  isUploading: boolean;
  isQuerying: boolean;
  answer: string;
  sources: RetrievedSource[];
  onSelectDoc: (id: string | 'all') => void;
  onUploadFile: (file: File) => void;
  onDeleteDoc: (id: string) => void;
  onAskQuestion: (question: string) => void;
}

export function DocumentsSection({
  documents,
  selectedDocId,
  isUploading,
  isQuerying,
  answer,
  sources,
  onSelectDoc,
  onUploadFile,
  onDeleteDoc,
  onAskQuestion,
}: DocumentsSectionProps) {
  const [question, setQuestion] = useState('');
  const [dragActive, setDragActive] = useState(false);

  const selectedDoc = documents.find((d) => d.id === selectedDocId);

  const handleFiles = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    onUploadFile(file);
  };

  const handleAsk = (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || isQuerying || documents.length === 0) return;
    onAskQuestion(question.trim());
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Upload & Document Library */}
      <aside className="lg:col-span-4 space-y-4">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            handleFiles(e.dataTransfer.files);
          }}
          className={`bg-[#0A1018] border border-dashed rounded-2xl p-6 text-center transition-colors ${
            dragActive ? 'border-cyan-400 bg-cyan-500/10' : 'border-sky-400/25'
          }`}
        >
          <Upload className="w-6 h-6 text-cyan-400 mx-auto mb-2" />
          <h2 className="text-sm font-semibold text-slate-100">Upload PDF or TXT</h2>
          <p className="text-xs text-slate-400 mt-1 mb-4">
            Extracts pages, splits into chunks, generates vector embeddings, and summarizes automatically.
          </p>
          <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-cyan-400 text-slate-950 hover:bg-cyan-300 cursor-pointer">
            {isUploading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Indexing Document...
              </>
            ) : (
              'Choose File'
            )}
            <input
              type="file"
              accept=".pdf,.txt,application/pdf,text/plain"
              disabled={isUploading}
              onChange={(e) => {
                handleFiles(e.target.files);
                e.target.value = '';
              }}
              className="hidden"
            />
          </label>
        </div>

        <div className="bg-[#0A1018] border border-sky-400/15 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-200">Indexed Library</h3>
            <button
              type="button"
              onClick={() => onSelectDoc('all')}
              className={`text-xs cursor-pointer ${
                selectedDocId === 'all' ? 'text-cyan-300 font-medium' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Search All ({documents.length})
            </button>
          </div>

          {documents.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">
              No documents indexed yet. Upload a PDF or TXT file above.
            </p>
          ) : (
            <ul className="space-y-2">
              {documents.map((docItem) => {
                const active = selectedDocId === docItem.id;
                return (
                  <li
                    key={docItem.id}
                    className={`flex items-start justify-between gap-2 p-3 rounded-xl border transition-colors ${
                      active
                        ? 'bg-cyan-500/15 border-cyan-400/40'
                        : 'bg-[#070B12] border-sky-400/10 hover:border-sky-400/30'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectDoc(docItem.id)}
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-cyan-400 shrink-0" />
                        <span className="text-xs font-medium text-slate-200 truncate">
                          {docItem.name}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 font-mono tabular-nums">
                        {docItem.fileType.toUpperCase()} · {docItem.chunkCount} chunks ·{' '}
                        {Math.max(1, Math.round(docItem.sizeBytes / 1024))} KB
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteDoc(docItem.id)}
                      aria-label={`Delete ${docItem.name}`}
                      className="text-slate-500 hover:text-rose-400 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>

      {/* Summary & Grounded RAG Question Answering */}
      <section className="lg:col-span-8 space-y-6">
        {selectedDoc && (
          <div className="bg-[#0A1018] border border-sky-400/15 rounded-2xl p-6 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-base font-semibold text-slate-100 truncate">
                {selectedDoc.name} — Summary
              </h3>
              <span className="text-xs font-mono text-slate-400 shrink-0">
                {selectedDoc.chunkCount} embedded chunks
              </span>
            </div>
            <div className="prose prose-invert prose-sm max-w-none text-slate-300">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{selectedDoc.summary}</ReactMarkdown>
            </div>
          </div>
        )}

        <div className="bg-[#0A1018] border border-sky-400/15 rounded-2xl p-6 space-y-5">
          <div>
            <h3 className="text-base font-semibold text-slate-100">
              Ask Your Documents (RAG)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Semantic vector retrieval finds the most relevant sections and cites page & chunk sources.
            </p>
          </div>

          <form onSubmit={handleAsk} className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              disabled={documents.length === 0}
              placeholder={
                documents.length === 0
                  ? 'Upload a PDF or TXT document first...'
                  : 'Ask a question grounded in your uploaded documents...'
              }
              className="flex-1 bg-[#05080D] border border-sky-400/20 rounded-xl px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={isQuerying || documents.length === 0}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold bg-cyan-400 text-slate-950 hover:bg-cyan-300 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
            >
              {isQuerying ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              {isQuerying ? 'Searching...' : 'Query Docs'}
            </button>
          </form>

          {answer && (
            <div className="bg-[#070C13] border border-cyan-400/25 rounded-xl p-5 space-y-3">
              <h4 className="text-xs font-semibold text-cyan-300">Grounded Answer</h4>
              <div className="prose prose-invert prose-sm max-w-none text-slate-200">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{answer}</ReactMarkdown>
              </div>
            </div>
          )}

          {sources.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-xs font-semibold text-slate-400">
                Retrieved Source References
              </h4>
              <div className="grid grid-cols-1 gap-3">
                {sources.map((src, i) => (
                  <div
                    key={`${src.documentName}-${src.chunkIndex}-${i}`}
                    className="bg-[#070B12] border border-sky-400/10 rounded-xl p-4 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                      <span className="font-medium text-cyan-300">
                        Source {i + 1}: {src.documentName} · Page {src.pageNumber} · Chunk {src.chunkIndex}
                      </span>
                      <span className="font-mono tabular-nums">
                        Match {(src.score * 100).toFixed(1)}%
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{src.text}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
