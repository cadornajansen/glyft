import { useEffect, useRef, useState } from "react";
import { CanvasController } from "../../editor/canvas/CanvasController";
import { useEditorStore } from "../../editor/state/editorStore";
import {
  createDefaultOgTemplateProject,
  DEFAULT_OG_TEMPLATE_PROJECT_ID,
  DEFAULT_OG_TEMPLATE_VERSION,
} from "../../templates/catalog/defaultOgTemplate";
import { downloadProjectRecovery } from "../recovery/downloadProjectRecovery";
import { deleteProject, getAllProjects, getProjectById, saveProject } from "../persistence/projectDb";
import { saveProjectCanvasState } from "../persistence/saveProjectCanvasState";
import { ProjectSessionCoordinator } from "./ProjectSessionCoordinator";
import type {
  ProjectSession,
  ProjectSessionControllerCallbacks,
  ProjectSessionStore,
  UseProjectSessionOptions,
} from "./projectSessionTypes";

export function useProjectSession({ canvasId, containerId }: UseProjectSessionOptions): ProjectSession {
  const [isSaving, setIsSaving] = useState(false);
  const controllerRef = useRef<CanvasController | null>(null);
  const coordinatorRef = useRef<ProjectSessionCoordinator | null>(null);

  if (!coordinatorRef.current) {
    const store: ProjectSessionStore = {
      getCurrentProjectId: () => useEditorStore.getState().currentProjectId,
      getCurrentProject: () => useEditorStore.getState().currentProject,
      setCurrentProjectId: (projectId) => useEditorStore.getState().setCurrentProjectId(projectId),
      setCurrentProject: (project) => useEditorStore.getState().setCurrentProject(project),
      resetEditorSession: () => useEditorStore.getState().resetEditorSession(),
      setCanvasLoadError: (message) => useEditorStore.getState().setCanvasLoadError(message),
      getCanvasLoadError: () => useEditorStore.getState().canvasLoadError,
      setCanvasLoadWarnings: (warnings) => useEditorStore.getState().setCanvasLoadWarnings(warnings),
      setHistoryError: (message) => useEditorStore.getState().setHistoryError(message),
      notifyAutosaved: (timestamp) => useEditorStore.getState().notifyAutosaved(timestamp),
    };

    coordinatorRef.current = new ProjectSessionCoordinator({
      controllerRef,
      store,
      repository: {
        getAllProjects,
        getProjectById,
        saveProject,
        deleteProject,
        saveCanvasState: saveProjectCanvasState,
      },
      createController: (project, callbacks: ProjectSessionControllerCallbacks) => {
        const container = document.getElementById(containerId);
        return new CanvasController(
          canvasId,
          container?.clientWidth || 900,
          container?.clientHeight || 600,
          project,
          callbacks.onSave,
          callbacks.onLoadError,
          callbacks.onLoadWarnings,
          callbacks.onHistoryError,
        );
      },
      createSeedProject: createDefaultOgTemplateProject,
      seedProjectId: DEFAULT_OG_TEMPLATE_PROJECT_ID,
      seedTemplateVersion: DEFAULT_OG_TEMPLATE_VERSION,
      downloadRecovery: downloadProjectRecovery,
      setIsSaving,
    });
  }

  const coordinator = coordinatorRef.current;
  useEffect(() => {
    void coordinator.initialize();
  }, [coordinator]);

  return {
    controllerRef,
    isSaving,
    loadProject: (projectId) => coordinator.loadProject(projectId),
    deleteProject: (projectId) => coordinator.deleteProject(projectId),
    resetToProjects: () => coordinator.resetToProjects(),
    replaceCorruptDocumentWithBlank: () => coordinator.replaceCorruptDocumentWithBlank(),
    deleteCorruptProject: () => coordinator.deleteCorruptProject(),
    leaveCorruptProject: () => coordinator.leaveCorruptProject(),
    downloadCorruptProjectData: () => coordinator.downloadCorruptProjectData(),
  };
}
