import { useState } from 'react';
import { Check, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { MemoryCategory, MemoryItem } from '../types';

interface MemorySectionProps {
  memories: MemoryItem[];
  onCreateMemory: (title: string, content: string, category: MemoryCategory) => Promise<void>;
  onUpdateMemory: (id: string, updates: { title: string; content: string; category: MemoryCategory }) => Promise<void>;
  onDeleteMemory: (id: string) => Promise<void>;
}

const CATEGORIES: Array<{ value: 'all' | MemoryCategory; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'preference', label: 'Preferences' },
  { value: 'project', label: 'Projects' },
  { value: 'note', label: 'Notes' },
  { value: 'command', label: 'Commands' },
  { value: 'conversation', label: 'Conversations' },
];

export function MemorySection({
  memories,
  onCreateMemory,
  onUpdateMemory,
  onDeleteMemory,
}: MemorySectionProps) {
  const [filter, setFilter] = useState<'all' | MemoryCategory>('all');
  const [search, setSearch] = useState('');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<MemoryCategory>('preference');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editCategory, setEditCategory] = useState<MemoryCategory>('note');

  const filtered = memories.filter((m) => {
    const matchCat = filter === 'all' || m.category === filter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q || m.title.toLowerCase().includes(q) || m.content.toLowerCase().includes(q);
    return matchCat && matchSearch;
  });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    await onCreateMemory(title.trim(), content.trim(), category);
    setTitle('');
    setContent('');
  };

  const startEdit = (m: MemoryItem) => {
    setEditingId(m.id);
    setEditTitle(m.title);
    setEditContent(m.content);
    setEditCategory(m.category);
  };

  const saveEdit = async () => {
    if (!editingId || !editTitle.trim() || !editContent.trim()) return;
    await onUpdateMemory(editingId, {
      title: editTitle.trim(),
      content: editContent.trim(),
      category: editCategory,
    });
    setEditingId(null);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Add Memory Form */}
      <section className="lg:col-span-4 bg-[#0A1018] border border-sky-400/15 rounded-2xl p-6 space-y-4 h-fit">
        <div>
          <h2 className="text-base font-semibold text-slate-100">Store Long-Term Memory</h2>
          <p className="text-xs text-slate-400 mt-1">
            Saved items are synced to your cloud account and automatically referenced in JARVISX replies.
          </p>
        </div>

        <form onSubmit={handleAdd} className="space-y-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as MemoryCategory)}
              className="w-full bg-[#05080D] border border-sky-400/20 rounded-xl px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
            >
              <option value="preference">Preference</option>
              <option value="project">Project Info</option>
              <option value="note">Important Note</option>
              <option value="command">Frequent Command</option>
              <option value="conversation">Conversation Fact</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Preferred Python stack"
              className="w-full bg-[#05080D] border border-sky-400/20 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Details</label>
            <textarea
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="What should JARVISX remember?"
              className="w-full bg-[#05080D] border border-sky-400/20 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-cyan-400 text-slate-950 hover:bg-cyan-300 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Save Memory
          </button>
        </form>
      </section>

      {/* Memory Inspector */}
      <section className="lg:col-span-8 bg-[#0A1018] border border-sky-400/15 rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#070B12] rounded-xl border border-sky-400/10">
            {CATEGORIES.map((c) => (
              <button
                key={c.value}
                type="button"
                onClick={() => setFilter(c.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  filter === c.value
                    ? 'bg-cyan-400/20 text-cyan-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter memories..."
              className="bg-[#05080D] border border-sky-400/20 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <p className="text-sm text-slate-400 py-10 text-center">
            No matching memories found. Add preferences, project details, or notes on the left.
          </p>
        ) : (
          <ul className="divide-y divide-sky-400/10">
            {filtered.map((mem) => (
              <li key={mem.id} className="py-4">
                {editingId === mem.id ? (
                  <div className="space-y-3 bg-[#070B12] p-4 rounded-xl border border-cyan-400/30">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="flex-1 bg-[#05080D] border border-sky-400/20 rounded-lg px-3 py-1.5 text-sm text-slate-100"
                      />
                      <select
                        value={editCategory}
                        onChange={(e) => setEditCategory(e.target.value as MemoryCategory)}
                        className="bg-[#05080D] border border-sky-400/20 rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
                      >
                        <option value="preference">Preference</option>
                        <option value="project">Project</option>
                        <option value="note">Note</option>
                        <option value="command">Command</option>
                        <option value="conversation">Conversation</option>
                      </select>
                    </div>
                    <textarea
                      rows={3}
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      className="w-full bg-[#05080D] border border-sky-400/20 rounded-lg px-3 py-2 text-sm text-slate-100"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs text-slate-300 bg-[#0F1722] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" /> Cancel
                      </button>
                      <button
                        type="button"
                        onClick={saveEdit}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-950 bg-cyan-400 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" /> Save
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <span className="font-medium text-cyan-300 capitalize">{mem.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-200 font-semibold text-sm">{mem.title}</span>
                      </div>
                      <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">
                        {mem.content}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEdit(mem)}
                        aria-label={`Edit ${mem.title}`}
                        className="p-1.5 text-slate-400 hover:text-cyan-300 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteMemory(mem.id)}
                        aria-label={`Delete ${mem.title}`}
                        className="p-1.5 text-slate-400 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
