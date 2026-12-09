import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { CheckSquare, Loader2, Plus, Sparkles, Square, Trash2 } from 'lucide-react';
import { generateDailyBriefing } from '../services/apiService';
import { TaskCategory, TaskItem, TaskPriority } from '../types';

interface TasksSectionProps {
  tasks: TaskItem[];
  userName: string;
  onCreateTask: (input: {
    title: string;
    notes: string;
    category: TaskCategory;
    priority: TaskPriority;
    dueAt: string;
  }) => Promise<void>;
  onToggleTask: (id: string, completed: boolean) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
  onToast: (type: 'info' | 'success' | 'error', message: string) => void;
}

export function TasksSection({
  tasks,
  userName,
  onCreateTask,
  onToggleTask,
  onDeleteTask,
  onToast,
}: TasksSectionProps) {
  const [filter, setFilter] = useState<'all' | 'active' | 'completed'>('active');
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [category, setCategory] = useState<TaskCategory>('task');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [dueAt, setDueAt] = useState('');
  const [briefing, setBriefing] = useState('');
  const [isBriefing, setIsBriefing] = useState(false);

  const visibleTasks = tasks.filter((t) => {
    if (filter === 'active') return !t.completed;
    if (filter === 'completed') return t.completed;
    return true;
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onCreateTask({
      title: title.trim(),
      notes: notes.trim(),
      category,
      priority,
      dueAt: dueAt.trim(),
    });
    setTitle('');
    setNotes('');
    setDueAt('');
  };

  const handleGenerateBriefing = async () => {
    setIsBriefing(true);
    try {
      const result = await generateDailyBriefing(
        tasks.map((t) => ({
          title: t.title,
          priority: t.priority,
          category: t.category,
          dueAt: t.dueAt,
          completed: t.completed,
        })),
        userName,
      );
      setBriefing(result);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to generate daily summary.');
    } finally {
      setIsBriefing(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* New Task / Reminder Form */}
      <section className="lg:col-span-4 bg-[#0A1018] border border-sky-400/15 rounded-2xl p-6 space-y-4 h-fit">
        <h2 className="text-base font-semibold text-slate-100">Add Task or Reminder</h2>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Review Python FastAPI endpoints"
              className="w-full bg-[#05080D] border border-sky-400/20 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Type</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as TaskCategory)}
                className="w-full bg-[#05080D] border border-sky-400/20 rounded-xl px-3 py-2 text-xs text-slate-100"
              >
                <option value="task">To-Do Task</option>
                <option value="reminder">Reminder</option>
                <option value="schedule">Scheduled Activity</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full bg-[#05080D] border border-sky-400/20 rounded-xl px-3 py-2 text-xs text-slate-100"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Due Date / Time (Optional)</label>
            <input
              type="text"
              value={dueAt}
              onChange={(e) => setDueAt(e.target.value)}
              placeholder="e.g. Today 5:00 PM"
              className="w-full bg-[#05080D] border border-sky-400/20 rounded-xl px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Extra details..."
              className="w-full bg-[#05080D] border border-sky-400/20 rounded-xl px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-cyan-400 text-slate-950 hover:bg-cyan-300 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Item
          </button>
        </form>
      </section>

      {/* Task List & AI Daily Briefing */}
      <section className="lg:col-span-8 space-y-6">
        <div className="bg-[#0A1018] border border-sky-400/15 rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#070B12] rounded-xl border border-sky-400/10">
              {(['active', 'all', 'completed'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer ${
                    filter === tab
                      ? 'bg-cyan-400/20 text-cyan-200'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleGenerateBriefing}
              disabled={isBriefing}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[#0F1722] border border-cyan-400/35 text-cyan-200 hover:bg-cyan-500/15 cursor-pointer whitespace-nowrap"
            >
              {isBriefing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              Generate Daily Summary
            </button>
          </div>

          {briefing && (
            <div className="bg-[#070C13] border border-cyan-400/25 rounded-xl p-4 space-y-2">
              <p className="text-xs font-semibold text-cyan-300">Daily Productivity Briefing</p>
              <div className="prose prose-invert prose-sm max-w-none text-slate-200">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{briefing}</ReactMarkdown>
              </div>
            </div>
          )}

          {visibleTasks.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">
              No items in this view. Add a task, reminder, or scheduled activity to get started.
            </p>
          ) : (
            <ul className="divide-y divide-sky-400/10">
              {visibleTasks.map((task) => (
                <li key={task.id} className="py-3.5 flex items-start justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => onToggleTask(task.id, !task.completed)}
                    className="flex items-start gap-3 text-left min-w-0 flex-1 cursor-pointer"
                  >
                    {task.completed ? (
                      <CheckSquare className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium ${
                          task.completed ? 'line-through text-slate-500' : 'text-slate-100'
                        }`}
                      >
                        {task.title}
                      </p>
                      {task.notes && (
                        <p className="text-xs text-slate-400 mt-0.5">{task.notes}</p>
                      )}
                      <p className="text-[11px] text-slate-400 mt-1 capitalize">
                        {task.category} ·{' '}
                        <span
                          className={
                            task.priority === 'high'
                              ? 'text-amber-300'
                              : task.priority === 'medium'
                                ? 'text-cyan-300'
                                : 'text-slate-400'
                          }
                        >
                          {task.priority} priority
                        </span>
                        {task.dueAt ? ` · Due ${task.dueAt}` : ''}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteTask(task.id)}
                    aria-label={`Delete ${task.title}`}
                    className="p-1.5 text-slate-500 hover:text-rose-400 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
