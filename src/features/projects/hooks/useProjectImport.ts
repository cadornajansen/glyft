import { useCallback, useRef } from "react";
import { getProjectById, saveProject } from "../persistence/projectDb";
import { useEditorStore } from "../../editor/state/editorStore";
import type { Project } from "../../../types";
import type { SessionActionResult } from "../session/projectSessionTypes";

interface UseProjectImportOptions {
  refreshProjects(): Promise<unknown>;
  loadProject(projectId: string): Promise<SessionActionResult>;
}

export function useProjectImport({ refreshProjects, loadProject }: UseProjectImportOptions) {
  const importGeneration = useRef(0);

  return useCallback(async (candidate: Project): Promise<SessionActionResult> => {
    const generation = ++importGeneration.current;
    const sessionBeforeImport = useEditorStore.getState().currentProjectId;
    let project = candidate;
    if (await getProjectById(project.id)) project = { ...project, id: crypto.randomUUID() };
    await saveProject(project);
    await refreshProjects();

    if (
      generation !== importGeneration.current ||
      useEditorStore.getState().currentProjectId !== sessionBeforeImport
    ) {
      return { status: "stale" };
    }
    return loadProject(project.id);
  }, [loadProject, refreshProjects]);
}
