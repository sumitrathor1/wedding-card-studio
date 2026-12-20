"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CanvasHistorySnapshot } from "@/types/canvas";

const MAX_HISTORY = 40;

export function useHistory(initial: CanvasHistorySnapshot) {
  const [past, setPast] = useState<CanvasHistorySnapshot[]>([]);
  const [present, setPresent] = useState<CanvasHistorySnapshot>(initial);
  const [future, setFuture] = useState<CanvasHistorySnapshot[]>([]);

  const presentRef = useRef(present);
  useEffect(() => {
    presentRef.current = present;
  }, [present]);

  const commit = useCallback((next: CanvasHistorySnapshot) => {
    setPast((prev) => [...prev.slice(-(MAX_HISTORY - 1)), presentRef.current]);
    setPresent(next);
    setFuture([]);
  }, []);

  const reset = useCallback((snapshot: CanvasHistorySnapshot) => {
    setPast([]);
    setPresent(snapshot);
    setFuture([]);
  }, []);

  const undo = useCallback((): CanvasHistorySnapshot | null => {
    if (past.length === 0) return null;
    const previous = past[past.length - 1];
    setPast((prev) => prev.slice(0, -1));
    setFuture((prev) => [presentRef.current, ...prev]);
    setPresent(previous);
    return previous;
  }, [past]);

  const redo = useCallback((): CanvasHistorySnapshot | null => {
    if (future.length === 0) return null;
    const next = future[0];
    setFuture((prev) => prev.slice(1));
    setPast((prev) => [...prev, presentRef.current]);
    setPresent(next);
    return next;
  }, [future]);

  return {
    present,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    commit,
    reset,
    undo,
    redo,
  };
}
