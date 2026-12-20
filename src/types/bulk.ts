export interface BulkNameRow {
  id: string;
  name: string;
  selected: boolean;
  isEmpty: boolean;
  isDuplicate: boolean;
}

export interface BulkGeneratedItem {
  id: string;
  name: string;
  filenameBase: string;
  pngDataUrl?: string;
  jpgDataUrl?: string;
  width: number;
  height: number;
  status: "pending" | "processing" | "done" | "error";
  error?: string;
}

export interface BulkProgress {
  total: number;
  completed: number;
  failed: number;
  percentage: number;
  isRunning: boolean;
  isCancelled: boolean;
  currentName: string;
}
