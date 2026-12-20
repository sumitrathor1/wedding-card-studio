"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BUILT_IN_SAMPLES } from "@/constants/export";
import { createDefaultTextLayer } from "@/lib/canvas/fabricHelpers";
import { loadBuiltInSampleAsTemplate } from "@/lib/image/templateUtils";
import {
  clearAllLocalData,
  createEmptyProject,
  deleteProject as idbDeleteProject,
  duplicateProject as idbDuplicateProject,
  getLastActiveProjectId,
  getProject,
  listProjects,
  saveProject,
  setLastActiveProjectId,
} from "@/lib/storage/indexedDb";
import { WeddingProject } from "@/types/project";

export function useProjectStorage(requestedProjectId?: string | null) {
  const [project, setProject] = useState<WeddingProject | null>(null);
  const [recentProjects, setRecentProjects] = useState<WeddingProject[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState<"saved" | "saving" | "idle">("idle");
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refreshProjectList = useCallback(async () => {
    try {
      const list = await listProjects();
      setRecentProjects(list);
    } catch {
      // Ignore if IndexedDB is unavailable
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function init() {
      setIsLoading(true);
      try {
        let target: WeddingProject | null = null;
        const targetId = requestedProjectId || (await getLastActiveProjectId());

        if (targetId) {
          target = await getProject(targetId);
        }

        if (!target) {
          const all = await listProjects();
          if (all.length > 0 && !requestedProjectId) {
            target = all[0];
          }
        }

        if (!target) {
          // Bootstrap a ready-to-use project with Sample Page 1
          target = createEmptyProject("Royal Wedding Invitation");
          try {
            const firstSample = BUILT_IN_SAMPLES[0];
            const tpl = await loadBuiltInSampleAsTemplate(
              firstSample.id,
              firstSample.name,
              firstSample.url
            );
            target.templates = [tpl];
            target.activeTemplateId = tpl.id;
            target.textLayers = [createDefaultTextLayer(tpl)];
          } catch {
            // If sample image fails, start with empty project
            target.textLayers = [createDefaultTextLayer(null)];
          }
          await saveProject(target);
        }

        if (active) {
          setProject(target);
          setSaveStatus("saved");
          await refreshProjectList();
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    init();
    return () => {
      active = false;
    };
  }, [requestedProjectId, refreshProjectList]);

  const updateProject = useCallback(
    (updater: (prev: WeddingProject) => WeddingProject) => {
      setProject((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        setSaveStatus("saving");
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        saveTimerRef.current = setTimeout(async () => {
          try {
            await saveProject(next);
            setSaveStatus("saved");
            refreshProjectList();
          } catch {
            setSaveStatus("idle");
          }
        }, 400);
        return next;
      });
    },
    [refreshProjectList]
  );

  const createNewProject = useCallback(
    async (name = "Untitled Wedding Card") => {
      const fresh = createEmptyProject(name);
      try {
        const firstSample = BUILT_IN_SAMPLES[0];
        const tpl = await loadBuiltInSampleAsTemplate(
          firstSample.id,
          firstSample.name,
          firstSample.url
        );
        fresh.templates = [tpl];
        fresh.activeTemplateId = tpl.id;
        fresh.textLayers = [createDefaultTextLayer(tpl)];
      } catch {
        fresh.textLayers = [createDefaultTextLayer(null)];
      }
      await saveProject(fresh);
      setProject(fresh);
      await refreshProjectList();
      return fresh;
    },
    [refreshProjectList]
  );

  const openProjectById = useCallback(
    async (id: string) => {
      const loaded = await getProject(id);
      if (loaded) {
        await setLastActiveProjectId(loaded.id);
        setProject(loaded);
        setSaveStatus("saved");
      }
      return loaded;
    },
    []
  );

  const duplicateExistingProject = useCallback(
    async (id: string) => {
      const copy = await idbDuplicateProject(id);
      await refreshProjectList();
      return copy;
    },
    [refreshProjectList]
  );

  const deleteExistingProject = useCallback(
    async (id: string) => {
      await idbDeleteProject(id);
      await refreshProjectList();
    },
    [refreshProjectList]
  );

  const importProject = useCallback(
    async (imported: WeddingProject) => {
      await saveProject(imported);
      setProject(imported);
      setSaveStatus("saved");
      await refreshProjectList();
    },
    [refreshProjectList]
  );

  const wipeAllData = useCallback(async () => {
    await clearAllLocalData();
    const fresh = await createNewProject("Wedding Card Project");
    return fresh;
  }, [createNewProject]);

  return {
    project,
    recentProjects,
    isLoading,
    saveStatus,
    updateProject,
    createNewProject,
    openProjectById,
    duplicateExistingProject,
    deleteExistingProject,
    importProject,
    wipeAllData,
    refreshProjectList,
  };
}
