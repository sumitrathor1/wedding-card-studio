"use client";

import { AlertCircle, CheckCircle2, Plus, Search, Trash2, X } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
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
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [search, setSearch] = useState<string>("");
  const [form, setForm] = useState({
    title: "",
    assignedPerson: "",
    dueDate: "",
    priority: "Medium",
  });

  const load = async () => {
    const res = await fetch("/api/tasks", { cache: "no-store" });
    const data = await res.json();
    if (res.ok) setTasks(data.tasks || []);
  };

  useEffect(() => {
    let active = true;
    fetch("/api/tasks", { cache: "no-store" })
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (active && ok) setTasks(d.tasks || []);
      });
    return () => {
      active = false;
    };
  }, []);

  const today = new Date().toISOString().slice(0, 10);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (statusFilter !== "All" && t.status !== statusFilter) return false;
      if (q) {
        const hay = `${t.title} ${t.assignedPerson} ${t.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tasks, statusFilter, search]);

  const completedCount = tasks.filter((t) => t.status === "Completed").length;
  const pendingCount = tasks.filter((t) => t.status === "Pending").length;
  const inProgressCount = tasks.filter((t) => t.status === "In Progress").length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-luxury text-2xl font-semibold text-[#641E32]">
            Wedding To-Do List
          </h1>
          <p className="text-xs text-[#292020]/70">
            {completedCount} of {tasks.length} tasks completed • {pendingCount} pending • {inProgressCount} in progress
          </p>
        </div>
      </div>

      {/* Add Task Bar */}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!form.title.trim()) return;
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
          await load();
        }}
        className="rounded-2xl bg-white border border-[#D6B879]/35 p-4 grid grid-cols-1 sm:grid-cols-6 gap-2.5 shadow-sm"
      >
        <Input
          required
          placeholder="New To-Do Task *"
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
        <select
          value={form.priority}
          onChange={(e) => setForm({ ...form, priority: e.target.value })}
          className="h-9 rounded-lg border border-zinc-200 bg-white px-2.5 text-sm"
        >
          <option value="High">High Priority</option>
          <option value="Medium">Medium Priority</option>
          <option value="Low">Low Priority</option>
        </select>
        <Button type="submit" variant="primary">
          <Plus className="w-3.5 h-3.5" />
          Add To-Do
        </Button>
      </form>

      {/* Search & Status Tabs */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {(["All", "Pending", "In Progress", "Completed"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                statusFilter === st
                  ? "bg-[#641E32] text-white"
                  : "bg-white border border-[#E8DCD0] text-[#451526] hover:bg-[#FAF4EC]"
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks..."
            className="w-full rounded-xl border border-[#E8DCD0] bg-white py-1.5 pl-8 pr-8 text-xs text-[#292020] focus:border-[#641E32] focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Task List */}
      {filteredTasks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D6B879] bg-white p-8 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-[#D6B879]" />
          <p className="mt-2 text-sm font-semibold text-[#451526]">No tasks found</p>
          <p className="mt-1 text-xs text-zinc-500">
            Add a new to-do item above or clear your filter.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredTasks.map((t) => {
            const isOverdue =
              t.dueDate && t.dueDate < today && t.status !== "Completed";
            return (
              <div
                key={t.id}
                className="rounded-xl bg-white border border-[#D6B879]/30 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs shadow-xs"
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
                      await load();
                    }}
                    className="h-4 w-4 rounded border-[#D6B879] accent-[#641E32]"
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

                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      t.priority === "High"
                        ? "bg-rose-50 text-rose-700 border border-rose-200"
                        : t.priority === "Low"
                        ? "bg-stone-100 text-stone-600 border border-stone-200"
                        : "bg-amber-50 text-amber-700 border border-amber-200"
                    }`}
                  >
                    {t.priority || "Medium"}
                  </span>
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
                      await load();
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
                      await load();
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5 text-red-600" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
