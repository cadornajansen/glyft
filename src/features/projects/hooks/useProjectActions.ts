import { useCallback, useEffect, useRef, useState } from "react";
import {
  createNewProject,
  deleteProject as deletePersistedProject,
  getAllProjects,
} from "../persistence/projectDb";
import { duplicateLatestProject, renameProject } from "../persistence/updateProjectMetadata";
import type { Project } from "../../../types";
import type { SessionActionResult } from "../session/projectSessionTypes";

interface UseProjectActionsOptions {
  activeProjectId: string | null;
  refreshSignal: number;
  loadProject(projectId: string): Promise<SessionActionResult>;
  deleteActiveProject(projectId: string): Promise<SessionActionResult>;
  onActiveProjectUpdated(project: Project): void;
}

export function useProjectActions({
  activeProjectId,
  refreshSignal,
  loadProject,
  deleteActiveProject,
  onActiveProjectUpdated,
}: UseProjectActionsOptions) {
  const [projects, setProjects] = useState<Project[]>([]);
  const refreshGeneration = useRef(0);

  const refreshProjects = useCallback(async () => {
    const generation = ++refreshGeneration.current;
    const nextProjects = await getAllProjects();
    if (generation === refreshGeneration.current) setProjects(nextProjects);
    return nextProjects;
  }, []);

  useEffect(() => {
    void refreshProjects();
  }, [refreshProjects, activeProjectId, refreshSignal]);

  const openProject = useCallback(async (projectId: string) => {
    await loadProject(projectId);
    await refreshProjects();
  }, [loadProject, refreshProjects]);

  const createProject = useCallback(async (name: string, width: number, height: number) => {
    const project = await createNewProject(name, width, height);
    await refreshProjects();
    await loadProject(project.id);
  }, [loadProject, refreshProjects]);

  const rename = useCallback(async (projectId: string, name: string) => {
    const updated = await renameProject(projectId, name);
    if (updated && activeProjectId === projectId) onActiveProjectUpdated(updated);
    await refreshProjects();
  }, [activeProjectId, onActiveProjectUpdated, refreshProjects]);

  const duplicate = useCallback(async (projectId: string) => {
    await duplicateLatestProject(projectId);
    await refreshProjects();
  }, [refreshProjects]);

  const remove = useCallback(async (projectId: string) => {
    if (activeProjectId === projectId) {
      await deleteActiveProject(projectId);
    } else {
      await deletePersistedProject(projectId);
    }
    await refreshProjects();
  }, [activeProjectId, deleteActiveProject, refreshProjects]);

  return { projects, refreshProjects, openProject, createProject, rename, duplicate, remove };
}
