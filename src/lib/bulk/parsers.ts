import Papa from "papaparse";
import * as XLSX from "xlsx";
import { BulkNameRow } from "@/types/bulk";

export interface ParsedTabularData {
  headers: string[];
  rows: string[][];
}

export function normalizeBulkRows(rawNames: string[]): BulkNameRow[] {
  const seen = new Map<string, number>();
  const trimmedList = rawNames.map((n) => n.trim());

  for (const name of trimmedList) {
    if (name.length > 0) {
      seen.set(name, (seen.get(name) ?? 0) + 1);
    }
  }

  return trimmedList.map((name, idx) => {
    const isEmpty = name.length === 0;
    const isDuplicate = !isEmpty && (seen.get(name) ?? 0) > 1;
    return {
      id: `row-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      selected: !isEmpty,
      isEmpty,
      isDuplicate,
    };
  });
}

export function recomputeRowFlags(rows: BulkNameRow[]): BulkNameRow[] {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const trimmed = row.name.trim();
    if (trimmed.length > 0) {
      counts.set(trimmed, (counts.get(trimmed) ?? 0) + 1);
    }
  }

  return rows.map((row) => {
    const trimmed = row.name.trim();
    const isEmpty = trimmed.length === 0;
    const isDuplicate = !isEmpty && (counts.get(trimmed) ?? 0) > 1;
    return {
      ...row,
      isEmpty,
      isDuplicate,
      selected: isEmpty ? false : row.selected,
    };
  });
}

export function parseManualNames(rawText: string): BulkNameRow[] {
  const lines = rawText.split(/\r?\n/);
  // Drop trailing blank line if user pressed enter at the end
  while (lines.length > 0 && lines[lines.length - 1].trim() === "") {
    lines.pop();
  }
  return normalizeBulkRows(lines);
}

export function parseCsvFile(file: File): Promise<ParsedTabularData> {
  return new Promise((resolve, reject) => {
    Papa.parse<string[]>(file, {
      skipEmptyLines: false,
      complete: (results) => {
        if (results.errors.length > 0 && results.data.length === 0) {
          reject(new Error(results.errors[0].message));
          return;
        }
        const raw = results.data as string[][];
        if (raw.length === 0) {
          reject(new Error("The CSV file is empty."));
          return;
        }
        const firstRow = raw[0] ?? [];
        const headers = firstRow.map((h, i) =>
          String(h ?? "").trim() || `Column ${i + 1}`
        );
        resolve({
          headers,
          rows: raw.slice(1).map((r) => r.map((c) => String(c ?? "").trim())),
        });
      },
      error: (err) => reject(err),
    });
  });
}

export async function parseExcelFile(file: File): Promise<ParsedTabularData> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error("No worksheets found in this Excel file.");
  }
  const sheet = workbook.Sheets[firstSheetName];
  const raw = XLSX.utils.sheet_to_json<string[]>(sheet, {
    header: 1,
    defval: "",
    raw: false,
  });

  if (raw.length === 0) {
    throw new Error("The Excel worksheet is empty.");
  }

  const firstRow = raw[0] ?? [];
  const headers = firstRow.map((h, i) =>
    String(h ?? "").trim() || `Column ${i + 1}`
  );

  return {
    headers,
    rows: raw.slice(1).map((r) => r.map((c) => String(c ?? "").trim())),
  };
}

export function extractColumnAsBulkRows(
  data: ParsedTabularData,
  columnIndex: number,
  includeHeaderAsName = false
): BulkNameRow[] {
  const names: string[] = [];
  if (includeHeaderAsName && data.headers[columnIndex]) {
    names.push(data.headers[columnIndex]);
  }
  for (const row of data.rows) {
    names.push(row[columnIndex] ?? "");
  }
  return normalizeBulkRows(names);
}

const SAMPLE_GUEST_NAMES = [
  "श्री राहुल सिंह",
  "श्रीमती पूजा शर्मा",
  "श्री अमित कुमार",
  "श्री रोहित जैन",
  "सुश्री नेहा गुप्ता",
  "Mr. Vikram Mehta",
  "Mrs. Anjali Verma",
  "Mr. & Mrs. Rajesh Patel",
];

export function downloadSampleCsv(): void {
  const content = ["Name", ...SAMPLE_GUEST_NAMES].join("\n");
  const blob = new Blob(["\uFEFF" + content], {
    type: "text/csv;charset=utf-8;",
  });
  triggerBlobDownload(blob, "sample-wedding-guests.csv");
}

export function downloadSampleExcel(): void {
  const rows = [["Name"], ...SAMPLE_GUEST_NAMES.map((n) => [n])];
  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Guests");
  const arrayBuffer = XLSX.write(workbook, {
    bookType: "xlsx",
    type: "array",
  });
  const blob = new Blob([arrayBuffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  triggerBlobDownload(blob, "sample-wedding-guests.xlsx");
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
