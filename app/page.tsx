"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type Priority = "low" | "medium" | "high";

type Task = {
  id: string;
  title: string;
  notes: string;
  tags: string[];
  due?: string; // ISO date string
  priority: Priority;
  done: boolean;
  color: string;
  createdAt: number;
  updatedAt: number;
};

const COLORS = ["#8b5cf6", "#06b6d4", "#22c55e", "#eab308", "#f43f5e", "#f97316", "#3b82f6"];

function uid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function useLocalStorage<T>(key: string, initial: T) {
  const [state, setState] = useState<T>(initial);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) setState(JSON.parse(raw));
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {}
  }, [key, state]);
  return [state, setState] as const;
}

export default function Page() {
  const [tasks, setTasks] = useLocalStorage<Task[]>("prism-todos", []);
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"masonry" | "list">("masonry");
  const [filter, setFilter] = useState<"all" | "active" | "done">("all");
  const [sort, setSort] = useState<"created" | "priority" | "due">("created");

  const titleRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const visible = tasks.filter(t => {
      if (filter === "active" && t.done) return false;
      if (filter === "done" && !t.done) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.notes.toLowerCase().includes(q) ||
        t.tags.some(tag => tag.toLowerCase().includes(q))
      );
    });
    const sorted = [...visible].sort((a, b) => {
      if (sort === "created") return b.createdAt - a.createdAt;
      if (sort === "priority") {
        const order: Record<Priority, number> = { high: 0, medium: 1, low: 2 };
        return order[a.priority] - order[b.priority];
      }
      if (sort === "due") {
        const ad = a.due ? new Date(a.due).getTime() : Infinity;
        const bd = b.due ? new Date(b.due).getTime() : Infinity;
        return ad - bd;
      }
      return 0;
    });
    return sorted;
  }, [tasks, filter, query, sort]);

  function addTask(data?: Partial<Task>) {
    const now = Date.now();
    const newTask: Task = {
      id: uid(),
      title: data?.title?.trim() || "Untitled",
      notes: data?.notes || "",
      tags: data?.tags || [],
      due: data?.due,
      priority: data?.priority || "medium",
      done: false,
      color: data?.color || COLORS[Math.floor(Math.random() * COLORS.length)],
      createdAt: now,
      updatedAt: now
    };
    setTasks(prev => [newTask, ...prev]);
  }

  function updateTask(id: string, changes: Partial<Task>) {
    setTasks(prev => prev.map(t => (t.id === id ? { ...t, ...changes, updatedAt: Date.now() } : t)));
  }

  function removeTask(id: string) {
    setTasks(prev => prev.filter(t => t.id !== id));
  }

  function toggleDone(id: string) {
    setTasks(prev => prev.map(t => (t.id === id ? { ...t, done: !t.done, updatedAt: Date.now() } : t)));
  }

  function clearDone() {
    setTasks(prev => prev.filter(t => !t.done));
  }

  function exportJson() {
    const data = JSON.stringify(tasks, null, 2);
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "prism-todos.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  function importJson(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Task[];
        if (Array.isArray(parsed)) setTasks(parsed);
      } catch {}
    };
    reader.readAsText(file);
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        titleRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <main className="shell">
      <AnimatedBackground />

      <header className="header">
        <div className="brand">
          <span className="logo">?</span>
          <h1>Prism Todo</h1>
        </div>
        <div className="controls">
          <div className="search">
            <input
              ref={titleRef}
              placeholder="Quick add or search? (Ctrl/Cmd+K)"
              onKeyDown={(e) => {
                if (e.key === "Enter" && e.currentTarget.value.trim()) {
                  addTask({ title: e.currentTarget.value.trim() });
                  e.currentTarget.value = "";
                }
              }}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="segmented">
            <button className={view === "masonry" ? "active" : ""} onClick={() => setView("masonry")}>Masonry</button>
            <button className={view === "list" ? "active" : ""} onClick={() => setView("list")}>List</button>
          </div>
          <select value={filter} onChange={(e) => setFilter(e.target.value as any)}>
            <option value="all">All</option>
            <option value="active">Active</option>
            <option value="done">Done</option>
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value as any)}>
            <option value="created">Newest</option>
            <option value="priority">Priority</option>
            <option value="due">Due date</option>
          </select>
          <div className="actions">
            <label className="import-btn">
              <input type="file" accept="application/json" onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) importJson(f);
              }} />
              Import
            </label>
            <button onClick={exportJson}>Export</button>
            <button onClick={clearDone} title="Remove completed">Clear ?</button>
          </div>
        </div>
      </header>

      <section className={view === "masonry" ? "grid" : "list"}>
        <Composer onCreate={addTask} />
        {filtered.map(task => (
          <Card
            key={task.id}
            task={task}
            onToggle={() => toggleDone(task.id)}
            onDelete={() => removeTask(task.id)}
            onUpdate={(changes) => updateTask(task.id, changes)}
          />
        ))}
      </section>

      <footer className="footer">
        <span>{tasks.filter(t => !t.done).length} active</span>
        <span>?</span>
        <span>{tasks.length} total</span>
      </footer>
    </main>
  );
}

function AnimatedBackground() {
  return (
    <div className="bg">
      <div className="blob b1" />
      <div className="blob b2" />
      <div className="blob b3" />
      <div className="grain" />
    </div>
  );
}

function Composer({ onCreate }: { onCreate: (p: Partial<Task>) => void }) {
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
  const [due, setDue] = useState<string>("");
  const [tags, setTags] = useState<string>("");

  function submit() {
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    onCreate({ title: cleanTitle, notes, priority, due: due || undefined, tags: splitTags(tags) });
    setTitle("");
    setNotes("");
    setPriority("medium");
    setDue("");
    setTags("");
  }

  return (
    <div className="card composer">
      <input className="title" placeholder="Add a task title?" value={title} onChange={(e) => setTitle(e.target.value)} />
      <textarea className="notes" placeholder="Add details, steps, or notes?" value={notes} onChange={(e) => setNotes(e.target.value)} />
      <div className="row">
        <select value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </select>
        <input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
        <input placeholder="tags (comma or #tag)" value={tags} onChange={(e) => setTags(e.target.value)} />
        <button onClick={submit}>Add</button>
      </div>
    </div>
  );
}

function splitTags(input: string): string[] {
  return input
    .split(/[,#]/g)
    .map(s => s.trim())
    .filter(Boolean);
}

function Pill({ color, children }: { color: string; children: React.ReactNode }) {
  return <span className="pill" style={{ background: color }}>{children}</span>;
}

function PriorityBadge({ p }: { p: Priority }) {
  const map: Record<Priority, { label: string; color: string }> = {
    low: { label: "Low", color: "#22c55e" },
    medium: { label: "Med", color: "#eab308" },
    high: { label: "High", color: "#f43f5e" }
  };
  return <span className="priority" style={{ color: map[p].color }}>{map[p].label}</span>;
}

function Card({ task, onToggle, onDelete, onUpdate }: {
  task: Task;
  onToggle: () => void;
  onDelete: () => void;
  onUpdate: (changes: Partial<Task>) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(task.title);
  const [notes, setNotes] = useState(task.notes);

  useEffect(() => { setTitle(task.title); setNotes(task.notes); }, [task.title, task.notes]);

  function save() {
    onUpdate({ title: title.trim() || task.title, notes });
    setEditing(false);
  }

  return (
    <article className={"card" + (task.done ? " done" : "")} style={{ borderColor: task.color }}>
      <div className="card-bar" style={{ background: task.color }} />
      <div className="card-head">
        <button className="check" onClick={onToggle} aria-label="toggle done">
          {task.done ? "?" : "?"}
        </button>
        {editing ? (
          <input className="title" value={title} onChange={(e) => setTitle(e.target.value)} />
        ) : (
          <h3 className="title">{task.title}</h3>
        )}
        <PriorityBadge p={task.priority} />
      </div>

      {editing ? (
        <textarea className="notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
      ) : (
        task.notes && <p className="notes">{task.notes}</p>
      )}

      <div className="meta">
        <div className="tags">
          {task.tags.map((t, i) => (
            <Pill key={i} color={task.color + "22"}>#{t}</Pill>
          ))}
        </div>
        <div className="dates">
          {task.due && <span className="due">Due {new Date(task.due).toLocaleDateString()}</span>}
        </div>
      </div>

      <div className="row">
        {editing ? (
          <>
            <button onClick={save}>Save</button>
            <button onClick={() => setEditing(false)}>Cancel</button>
          </>
        ) : (
          <>
            <button onClick={() => setEditing(true)}>Edit</button>
            <button onClick={onDelete}>Delete</button>
          </>
        )}
      </div>
    </article>
  );
}
