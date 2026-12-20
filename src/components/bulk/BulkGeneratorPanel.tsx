"use client";

import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  Play,
  Plus,
  StopCircle,
  Trash2,
  Upload,
} from "lucide-react";
import React, { useMemo, useRef, useState } from "react";
import { Badge, Button, Input, Textarea } from "@/components/ui/primitives";
import { useBulkGeneration } from "@/hooks/useBulkGeneration";
import {
  downloadSampleCsv,
  downloadSampleExcel,
  extractColumnAsBulkRows,
  ParsedTabularData,
  parseCsvFile,
  parseExcelFile,
  parseManualNames,
  recomputeRowFlags,
  triggerBlobDownload,
} from "@/lib/bulk/parsers";
import {
  dataUrlToBlob,
  exportBulkCombinedPdf,
  exportBulkZip,
} from "@/lib/export/exportUtils";
import { BulkNameRow } from "@/types/bulk";
import { TextLayerConfig } from "@/types/canvas";
import { ExportSettings } from "@/types/export";
import { CardTemplate } from "@/types/template";

interface BulkGeneratorPanelProps {
  template: CardTemplate | null;
  layers: TextLayerConfig[];
  rows: BulkNameRow[];
  exportSettings: ExportSettings;
  onChangeRows: (rows: BulkNameRow[]) => void;
  compact?: boolean;
}

export function BulkGeneratorPanel({
  template,
  layers,
  rows,
  exportSettings,
  onChangeRows,
  compact = false,
}: BulkGeneratorPanelProps) {
  const [inputTab, setInputTab] = useState<"manual" | "csv" | "excel">("manual");
  const [manualText, setManualText] = useState(
    "श्री राहुल सिंह\nश्रीमती पूजा शर्मा\nश्री अमित कुमार\nMr. Vikram Mehta\nMrs. Anjali Verma"
  );
  const [tabularData, setTabularData] = useState<ParsedTabularData | null>(null);
  const [selectedColumn, setSelectedColumn] = useState<number>(0);
  const [includeHeader, setIncludeHeader] = useState<boolean>(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [targetLayerId, setTargetLayerId] = useState<string>("");
  const [zipProgress, setZipProgress] = useState<number | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { items, progress, generateBatch, cancel, clearResults } =
    useBulkGeneration();

  const stats = useMemo(() => {
    const valid = rows.filter((r) => !r.isEmpty);
    const selected = valid.filter((r) => r.selected);
    const emptyCount = rows.filter((r) => r.isEmpty).length;
    const duplicateCount = rows.filter((r) => r.isDuplicate).length;
    return {
      total: rows.length,
      validCount: valid.length,
      selectedCount: selected.length,
      emptyCount,
      duplicateCount,
    };
  }, [rows]);

  const handleImportManual = () => {
    setImportError(null);
    const parsed = parseManualNames(manualText);
    if (parsed.length === 0) {
      setImportError("Please enter at least one name (one per line).");
      return;
    }
    onChangeRows(parsed);
  };

  const handleFileUpload = async (file: File) => {
    setImportError(null);
    setTabularData(null);
    const lower = file.name.toLowerCase();
    try {
      let data: ParsedTabularData;
      if (lower.endsWith(".csv")) {
        data = await parseCsvFile(file);
      } else if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) {
        data = await parseExcelFile(file);
      } else {
        throw new Error("Please upload a .csv, .xlsx, or .xls file.");
      }
      setTabularData(data);
      setSelectedColumn(0);
      const extracted = extractColumnAsBulkRows(data, 0, includeHeader);
      onChangeRows(extracted);
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : "Failed to parse file."
      );
    }
  };

  const handleColumnChange = (colIdx: number, withHeader: boolean) => {
    setSelectedColumn(colIdx);
    setIncludeHeader(withHeader);
    if (tabularData) {
      onChangeRows(extractColumnAsBulkRows(tabularData, colIdx, withHeader));
    }
  };

  const handleRowEdit = (id: string, name: string) => {
    const updated = rows.map((r) => (r.id === id ? { ...r, name } : r));
    onChangeRows(recomputeRowFlags(updated));
  };

  const handleRowToggle = (id: string) => {
    onChangeRows(
      rows.map((r) => (r.id === id ? { ...r, selected: !r.selected } : r))
    );
  };

  const handleDeleteRow = (id: string) => {
    onChangeRows(recomputeRowFlags(rows.filter((r) => r.id !== id)));
  };

  const handleAddRow = () => {
    const newRow: BulkNameRow = {
      id: `row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: "",
      selected: false,
      isEmpty: true,
      isDuplicate: false,
    };
    onChangeRows([...rows, newRow]);
  };

  const handleSelectAll = (checked: boolean) => {
    onChangeRows(
      rows.map((r) => ({ ...r, selected: r.isEmpty ? false : checked }))
    );
  };

  const handleStartGeneration = async () => {
    if (!template) {
      setImportError("Please select or upload a card template first.");
      return;
    }
    if (layers.length === 0) {
      setImportError("Please add at least one text layer on the card first.");
      return;
    }
    setImportError(null);
    try {
      await generateBatch(
        template,
        layers,
        rows,
        exportSettings,
        targetLayerId || undefined
      );
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : "Bulk generation failed."
      );
    }
  };

  const doneItems = items.filter((i) => i.status === "done");

  return (
    <div className="space-y-4">
      {/* Input Method Tabs */}
      <div className="space-y-3">
        <div className="flex items-center gap-1 bg-zinc-100 p-1 rounded-lg">
          {(
            [
              { id: "manual", label: "Manual List" },
              { id: "csv", label: "CSV Upload" },
              { id: "excel", label: "Excel (.xlsx)" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setInputTab(tab.id)}
              className={`flex-1 py-1.5 px-2 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                inputTab === tab.id
                  ? "bg-white text-zinc-900 shadow-2xs"
                  : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {inputTab === "manual" && (
          <div className="space-y-2">
            <Textarea
              rows={compact ? 4 : 5}
              value={manualText}
              onChange={(e) => setManualText(e.target.value)}
              placeholder="Paste guest names, one per line..."
              className="text-sm"
            />
            <Button
              variant="secondary"
              size="sm"
              className="w-full"
              onClick={handleImportManual}
            >
              Load Names into Table
            </Button>
          </div>
        )}

        {(inputTab === "csv" || inputTab === "excel") && (
          <div className="space-y-2.5">
            <input
              ref={fileInputRef}
              type="file"
              accept={inputTab === "csv" ? ".csv" : ".xlsx,.xls"}
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileUpload(file);
                e.target.value = "";
              }}
            />
            <div
              onClick={() => fileInputRef.current?.click()}
              className="rounded-xl border-2 border-dashed border-zinc-300 bg-zinc-50/70 hover:border-rose-400 p-4 text-center cursor-pointer transition-colors"
            >
              <Upload className="w-6 h-6 text-rose-600 mx-auto mb-1.5" />
              <p className="text-xs font-medium text-zinc-800">
                Click to upload {inputTab === "csv" ? "CSV" : "Excel (.xlsx/.xls)"}
              </p>
              <p className="text-[11px] text-zinc-500 mt-0.5">
                Supports Hindi Unicode & English names
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="flex-1"
                onClick={downloadSampleCsv}
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Sample CSV
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="flex-1"
                onClick={downloadSampleExcel}
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Sample Excel
              </Button>
            </div>

            {tabularData && tabularData.headers.length > 0 && (
              <div className="p-2.5 rounded-lg bg-zinc-50 border border-zinc-200 space-y-2">
                <div>
                  <label className="text-[11px] font-semibold text-zinc-700 block mb-1">
                    Select Name Column
                  </label>
                  <select
                    value={selectedColumn}
                    onChange={(e) =>
                      handleColumnChange(Number(e.target.value), includeHeader)
                    }
                    className="h-8 w-full rounded-md border border-zinc-200 bg-white px-2 text-xs"
                  >
                    {tabularData.headers.map((h, i) => (
                      <option key={i} value={i}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
                <label className="flex items-center gap-2 text-[11px] text-zinc-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeHeader}
                    onChange={(e) =>
                      handleColumnChange(selectedColumn, e.target.checked)
                    }
                  />
                  Include first row as a guest name
                </label>
              </div>
            )}
          </div>
        )}
      </div>

      {importError && (
        <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {importError}
        </div>
      )}

      {/* Imported Names Table */}
      <div className="space-y-2 pt-2 border-t border-zinc-200">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-semibold text-zinc-700">
              Guest List
            </span>
            <Badge variant="emerald">{stats.validCount} valid</Badge>
            <Badge variant="rose">{stats.selectedCount} selected</Badge>
            {stats.emptyCount > 0 && (
              <Badge variant="red">{stats.emptyCount} empty</Badge>
            )}
            {stats.duplicateCount > 0 && (
              <Badge variant="amber">{stats.duplicateCount} duplicate</Badge>
            )}
          </div>
          <Button variant="outline" size="sm" onClick={handleAddRow}>
            <Plus className="w-3.5 h-3.5" />
            Add Row
          </Button>
        </div>

        {rows.length > 0 && (
          <div className="border border-zinc-200 rounded-xl overflow-hidden bg-white">
            <div className="max-h-64 overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="bg-zinc-50 border-b border-zinc-200 sticky top-0 z-10">
                  <tr>
                    <th className="w-8 p-2 text-left">
                      <input
                        type="checkbox"
                        checked={
                          stats.validCount > 0 &&
                          stats.selectedCount === stats.validCount
                        }
                        onChange={(e) => handleSelectAll(e.target.checked)}
                      />
                    </th>
                    <th className="p-2 text-left font-semibold text-zinc-600">
                      Guest Name
                    </th>
                    <th className="w-20 p-2 text-left font-semibold text-zinc-600">
                      Status
                    </th>
                    <th className="w-9 p-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {rows.map((row) => (
                    <tr key={row.id} className="hover:bg-zinc-50/70">
                      <td className="p-2">
                        <input
                          type="checkbox"
                          disabled={row.isEmpty}
                          checked={row.selected}
                          onChange={() => handleRowToggle(row.id)}
                        />
                      </td>
                      <td className="p-1.5">
                        <Input
                          value={row.name}
                          onChange={(e) => handleRowEdit(row.id, e.target.value)}
                          placeholder="Enter name..."
                          className="h-7 text-xs px-2"
                        />
                      </td>
                      <td className="p-2">
                        {row.isEmpty ? (
                          <Badge variant="red">Empty</Badge>
                        ) : row.isDuplicate ? (
                          <Badge variant="amber">Dup</Badge>
                        ) : (
                          <Badge variant="emerald">OK</Badge>
                        )}
                      </td>
                      <td className="p-1.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteRow(row.id)}
                          className="text-zinc-400 hover:text-red-600 p-1 cursor-pointer"
                          title="Delete row"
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
        )}
      </div>

      {/* Target Layer & Generate Controls */}
      {layers.length > 1 && (
        <div>
          <label className="text-xs font-semibold text-zinc-700 block mb-1">
            Personalize Which Text Layer?
          </label>
          <select
            value={targetLayerId}
            onChange={(e) => setTargetLayerId(e.target.value)}
            className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-xs"
          >
            <option value="">Auto (First Unlocked Layer)</option>
            {layers.map((l, i) => (
              <option key={l.id} value={l.id}>
                Layer {i + 1}: {l.text || "(Empty)"}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="flex items-center gap-2">
        <Button
          variant="primary"
          size="lg"
          className="flex-1"
          disabled={
            progress.isRunning || stats.selectedCount === 0 || !template
          }
          onClick={handleStartGeneration}
        >
          {progress.isRunning ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Generating ({progress.completed}/{progress.total})...
            </>
          ) : (
            <>
              <Play className="w-4 h-4" />
              Generate {stats.selectedCount} Card
              {stats.selectedCount === 1 ? "" : "s"}
            </>
          )}
        </Button>

        {progress.isRunning && (
          <Button variant="danger" size="lg" onClick={cancel}>
            <StopCircle className="w-4 h-4" />
            Cancel
          </Button>
        )}
      </div>

      {/* Progress Indicator */}
      {(progress.isRunning || items.length > 0) && (
        <div className="p-3 rounded-xl bg-white border border-zinc-200 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-zinc-800">
              {progress.isRunning
                ? `Processing: ${progress.currentName}`
                : progress.isCancelled
                ? "Batch Cancelled"
                : "Generation Complete"}
            </span>
            <span className="font-semibold text-rose-700 tabular-nums">
              {progress.percentage}%
            </span>
          </div>
          <div className="w-full h-2 bg-zinc-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-rose-600 transition-all duration-150"
              style={{ width: `${progress.percentage}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-zinc-500">
            <span className="flex items-center gap-1 text-emerald-700">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {progress.completed} completed
            </span>
            {progress.failed > 0 && (
              <span className="flex items-center gap-1 text-red-600">
                <AlertTriangle className="w-3.5 h-3.5" />
                {progress.failed} failed
              </span>
            )}
            {!progress.isRunning && items.length > 0 && (
              <button
                type="button"
                onClick={clearResults}
                className="text-zinc-500 hover:text-zinc-900 underline cursor-pointer"
              >
                Clear batch
              </button>
            )}
          </div>
        </div>
      )}

      {/* Bulk Download Actions */}
      {doneItems.length > 0 && !progress.isRunning && (
        <div className="space-y-3 pt-2 border-t border-zinc-200">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <Button
              variant="secondary"
              onClick={async () => {
                setZipProgress(0);
                try {
                  await exportBulkZip(doneItems, "png", setZipProgress);
                } finally {
                  setZipProgress(null);
                }
              }}
            >
              <Archive className="w-4 h-4" />
              {zipProgress !== null
                ? `Zipping ${zipProgress}%`
                : `Download ZIP (PNG)`}
            </Button>

            <Button
              variant="outline"
              onClick={async () => {
                setZipProgress(0);
                try {
                  await exportBulkZip(doneItems, "jpg", setZipProgress);
                } finally {
                  setZipProgress(null);
                }
              }}
            >
              <Archive className="w-4 h-4" />
              Download ZIP (JPG)
            </Button>
          </div>

          <Button
            variant="primary"
            className="w-full"
            disabled={isExportingPdf}
            onClick={async () => {
              setIsExportingPdf(true);
              try {
                await exportBulkCombinedPdf(
                  doneItems,
                  exportSettings.pdfPageSize
                );
              } finally {
                setIsExportingPdf(false);
              }
            }}
          >
            {isExportingPdf ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Building Combined PDF...
              </>
            ) : (
              <>
                <FileText className="w-4 h-4" />
                Download Combined Multi-Page PDF ({doneItems.length} pages)
              </>
            )}
          </Button>

          {/* Individual Card Downloads */}
          <div className="grid grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1">
            {doneItems.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-zinc-200 bg-white p-2 space-y-1.5"
              >
                <div className="aspect-[3/4] rounded-lg overflow-hidden bg-zinc-100">
                  {item.jpgDataUrl && (
                    <img
                      src={item.jpgDataUrl}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
                <p className="text-[11px] font-medium text-zinc-800 truncate">
                  {item.name}
                </p>
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1 h-7 text-[11px]"
                    onClick={() =>
                      item.pngDataUrl &&
                      triggerBlobDownload(
                        dataUrlToBlob(item.pngDataUrl),
                        `${item.filenameBase}.png`
                      )
                    }
                  >
                    <Download className="w-3 h-3" />
                    PNG
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1 h-7 text-[11px]"
                    onClick={() =>
                      item.jpgDataUrl &&
                      triggerBlobDownload(
                        dataUrlToBlob(item.jpgDataUrl),
                        `${item.filenameBase}.jpg`
                      )
                    }
                  >
                    <Download className="w-3 h-3" />
                    JPG
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
