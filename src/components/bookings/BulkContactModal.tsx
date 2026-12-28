"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import React, { useRef, useState } from "react";
import { Badge, Button, Input, Textarea } from "@/components/ui/primitives";
import { parseCsvFile, parseExcelFile } from "@/lib/bulk/parsers";
import {
  ParsedContactRow,
  parseBulkContactLines,
  revalidateParsedContacts,
} from "@/lib/validation/phone";

interface BulkContactModalProps {
  existingPhones: Set<string>;
  categories: string[];
  events: Array<{ id: string; name: string }>;
  onClose: () => void;
  onSaved: () => void;
}

export function BulkContactModal({
  existingPhones,
  categories,
  events,
  onClose,
  onSaved,
}: BulkContactModalProps) {
  const [rawText, setRawText] = useState(
    "Rahul Singh, 9876543210\nAmit Sharma, 9826123456"
  );
  const [defaultCategory, setDefaultCategory] = useState("Other");
  const [defaultEventId, setDefaultEventId] = useState("");
  const [parsedRows, setParsedRows] = useState<ParsedContactRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<{
    savedCount: number;
    failedCount: number;
    failedRows: Array<{ name: string; phone: string; reason: string }>;
  } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleParseText = () => {
    setResult(null);
    setParsedRows(parseBulkContactLines(rawText, existingPhones));
  };

  const handleFileUpload = async (file: File) => {
    setResult(null);
    try {
      const lower = file.name.toLowerCase();
      const data = lower.endsWith(".csv")
        ? await parseCsvFile(file)
        : await parseExcelFile(file);
      const text = data.rows
        .map((r) => `${r[0] || ""}, ${r[1] || ""}`)
        .join("\n");
      setRawText(text);
      setParsedRows(parseBulkContactLines(text, existingPhones));
    } catch (err) {
      alert(err instanceof Error ? err.message : "Could not parse file.");
    }
  };

  const validCount = parsedRows.filter((r) => r.valid).length;
  const invalidCount = parsedRows.length - validCount;

  const handleSaveAll = async () => {
    if (parsedRows.length === 0) return;
    if (
      !window.confirm(
        `Save ${validCount} valid contact(s) to Bookings? (${invalidCount} invalid/duplicate rows will be skipped for review.)`
      )
    ) {
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/vendors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bulkContacts: parsedRows.map((r) => ({
            name: r.name,
            phone: r.phone,
            category: defaultCategory,
            eventId: defaultEventId || undefined,
          })),
          defaultCategory,
          defaultEventId: defaultEventId || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setResult(data);
        onSaved();
      } else {
        alert(data.error || "Bulk save failed.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRetryFailed = () => {
    if (!result || result.failedRows.length === 0) return;
    const text = result.failedRows
      .map((f) => `${f.name}, ${f.phone}`)
      .join("\n");
    setRawText(text);
    setParsedRows(parseBulkContactLines(text, existingPhones));
    setResult(null);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 sm:p-6">
      <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl border border-[#D6B879]/40">
        <div className="px-5 py-4 border-b border-zinc-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-[#641E32]" />
            <div>
              <h2 className="text-base font-semibold text-[#641E32]">
                Bulk Add Contacts
              </h2>
              <p className="text-[11px] text-zinc-500">
                Paste Name, Phone • Name - Phone • Tab-separated • or upload
                CSV / Excel
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-zinc-100 text-zinc-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-zinc-600 block mb-1">
                Default Category
              </label>
              <select
                value={defaultCategory}
                onChange={(e) => setDefaultCategory(e.target.value)}
                className="h-9 w-full rounded-lg border border-zinc-200 px-2.5 text-sm bg-white"
              >
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-zinc-600 block mb-1">
                Assign to Event (Optional)
              </label>
              <select
                value={defaultEventId}
                onChange={(e) => setDefaultEventId(e.target.value)}
                className="h-9 w-full rounded-lg border border-zinc-200 px-2.5 text-sm bg-white"
              >
                <option value="">No specific event</option>
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <Textarea
              rows={5}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={"Rahul Singh, 9876543210\nAmit Sharma - 9826123456\nRohit Rathore\t9301234567"}
              className="font-mono text-xs"
            />
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={handleParseText}>
                Parse Contacts
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept=".csv,.xlsx,.xls"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFileUpload(f);
                  e.target.value = "";
                }}
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => fileRef.current?.click()}
              >
                <Upload className="w-3.5 h-3.5" />
                Upload CSV / Excel
              </Button>
            </div>
          </div>

          {result && (
            <div className="p-3.5 rounded-xl bg-[#FFF9F0] border border-[#D6B879]/40 space-y-2 text-xs">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="font-semibold text-emerald-700 inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  Saved: {result.savedCount} • Failed/Skipped:{" "}
                  {result.failedCount}
                </span>
                {result.failedCount > 0 && (
                  <Button size="sm" variant="outline" onClick={handleRetryFailed}>
                    Retry Failed Rows
                  </Button>
                )}
              </div>
              {result.failedRows.length > 0 && (
                <div className="max-h-28 overflow-y-auto text-[11px] text-red-700 space-y-0.5">
                  {result.failedRows.map((f, i) => (
                    <p key={i}>
                      • {f.name || "(Empty)"} ({f.phone || "No phone"}) —{" "}
                      {f.reason}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}

          {parsedRows.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <div className="flex gap-1.5">
                  <Badge variant="emerald">{validCount} Valid</Badge>
                  {invalidCount > 0 && (
                    <Badge variant="red">{invalidCount} Invalid / Dup</Badge>
                  )}
                </div>
              </div>

              <div className="border border-zinc-200 rounded-xl overflow-hidden">
                <div className="max-h-60 overflow-y-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-zinc-50 border-b border-zinc-200 sticky top-0">
                      <tr>
                        <th className="p-2 text-left">Name</th>
                        <th className="p-2 text-left">Phone Number</th>
                        <th className="p-2 text-left">Status</th>
                        <th className="w-9 p-2" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {parsedRows.map((row) => (
                        <tr key={row.id}>
                          <td className="p-1.5">
                            <Input
                              value={row.name}
                              onChange={(e) =>
                                setParsedRows((prev) =>
                                  revalidateParsedContacts(
                                    prev.map((x) =>
                                      x.id === row.id
                                        ? { ...x, name: e.target.value }
                                        : x
                                    ),
                                    existingPhones
                                  )
                                )
                              }
                              className="h-7 text-xs px-2"
                            />
                          </td>
                          <td className="p-1.5">
                            <Input
                              value={row.phone}
                              onChange={(e) =>
                                setParsedRows((prev) =>
                                  revalidateParsedContacts(
                                    prev.map((x) =>
                                      x.id === row.id
                                        ? { ...x, phone: e.target.value }
                                        : x
                                    ),
                                    existingPhones
                                  )
                                )
                              }
                              className="h-7 text-xs px-2"
                            />
                          </td>
                          <td className="p-2">
                            {row.valid ? (
                              <Badge variant="emerald">Valid</Badge>
                            ) : (
                              <Badge variant="red">
                                <AlertTriangle className="w-3 h-3 mr-0.5" />
                                {row.error}
                              </Badge>
                            )}
                          </td>
                          <td className="p-1.5 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setParsedRows((prev) =>
                                  revalidateParsedContacts(
                                    prev.filter((x) => x.id !== row.id),
                                    existingPhones
                                  )
                                )
                              }
                              className="text-zinc-400 hover:text-red-600 p-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-zinc-100 flex items-center justify-end gap-2 bg-zinc-50">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button
            variant="primary"
            disabled={saving || validCount === 0}
            onClick={handleSaveAll}
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Saving...
              </>
            ) : (
              `Save All (${validCount})`
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
