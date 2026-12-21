"use client";

import { AlertCircle, Plus, Trash2 } from "lucide-react";
import React, { useEffect, useState } from "react";
import { Badge, Button, Input } from "@/components/ui/primitives";

interface TaskItem {
  id: string;
  title: string;
  assignedPerson: string;
  dueDate: string;
  priority: string;
  status: string;
  notes: string;
}

export default function TasksPage() {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [form, setForm] = useState({
    title: "",
    assignedPerson: "",
    dueDate: "",
    priority: "Medium",
  });

  const load = async () => {
    const res = await fetch("/api/tasks");
    const data = await res.json();
    if (res.ok) setTasks(data.tasks || []);
  };

  useEffect(() => {
    let active = true;
    fetch("/api/tasks")
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (active && ok) setTasks(d.tasks || []);
      });
    return () => {
      active = false;
    };
  }, []);

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-luxury text-2xl font-semibold text-[#641E32]">
          Wedding Tasks &amp; Checklist
        </h1>
        <p className="text-xs text-[#292020]/70">
          {tasks.filter((t) => t.status === "Completed").length} of{" "}
          {tasks.length} tasks completed
        </p>
      </div>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          await fetch("/api/tasks", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(form),
          });
          setForm({
            title: "",
            assignedPerson: "",
            dueDate: "",
            priority: "Medium",
          });
          load();
        }}
        className="rounded-2xl bg-white border border-[#D6B879]/35 p-4 grid grid-cols-1 sm:grid-cols-5 gap-2.5"
      >
        <Input
          required
          placeholder="New Task Title *"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          className="sm:col-span-2"
        />
        <Input
          placeholder="Assigned To"
          value={form.assignedPerson}
          onChange={(e) => setForm({ ...form, assignedPerson: e.target.value })}
        />
        <Input
          type="date"
          value={form.dueDate}
          onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
        />
        <Button type="submit" variant="primary">
          <Plus className="w-3.5 h-3.5" />
          Add Task
        </Button>
      </form>

      <div className="space-y-2">
        {tasks.map((t) => {
          const isOverdue =
            t.dueDate && t.dueDate < today && t.status !== "Completed";
          return (
            <div
              key={t.id}
              className="rounded-xl bg-white border border-[#D6B879]/30 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              <div className="flex items-center gap-3 min-w-0">
                <input
                  type="checkbox"
                  checked={t.status === "Completed"}
                  onChange={async (e) => {
                    await fetch("/api/tasks", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        id: t.id,
                        status: e.target.checked ? "Completed" : "Pending",
                      }),
                    });
                    load();
                  }}
                />
                <div className="min-w-0">
                  <p
                    className={`font-semibold ${
                      t.status === "Completed"
                        ? "line-through text-zinc-400"
                        : "text-[#292020]"
                    }`}
                  >
                    {t.title}
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    {t.assignedPerson ? `Assigned: ${t.assignedPerson} • ` : ""}
                    {t.dueDate ? `Due: ${t.dueDate}` : "No due date"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {isOverdue && (
                  <Badge variant="red">
                    <AlertCircle className="w-3 h-3 mr-0.5" />
                    Overdue
                  </Badge>
                )}
                <select
                  value={t.status}
                  onChange={async (e) => {
                    await fetch("/api/tasks", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ id: t.id, status: e.target.value }),
                    });
                    load();
                  }}
                  className="h-7 rounded border border-zinc-200 bg-white px-2 text-xs"
                >
                  <option>Pending</option>
                  <option>In Progress</option>
                  <option>Completed</option>
                </select>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={async () => {
                    await fetch(`/api/tasks?id=${t.id}`, { method: "DELETE" });
                    load();
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5 text-red-600" />
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
