import type { CanvasDocumentWarning } from "../../editor/canvas/CanvasDocumentValidator";
import type { CanvasController } from "../../editor/canvas/CanvasController";
import type { Project } from "../../../types";

export type SessionActionResult =
  | { status: "success" }
  | { status: "stale" }
  | { status: "failed"; error: Error };

export interface ProjectSessionController extends Pick<
  CanvasController,
  "readyPromise" | "dispose" | "zoomToFit" | "saveToHistory" | "triggerAutosave"
> {}

export interface SessionControllerRef<TController> {
  current: TController | null;
}

export interface ProjectSessionStore {
  getCurrentProjectId(): string | null;
  getCurrentProject(): Project | null;
  setCurrentProjectId(projectId: string | null): void;
  setCurrentProject(project: Project | null): void;
  resetEditorSession(): void;
  setCanvasLoadError(message: string | null): void;
  getCanvasLoadError(): string | null;
  setCanvasLoadWarnings(warnings: CanvasDocumentWarning[]): void;
  setHistoryError(message: string | null): void;
  notifyAutosaved(timestamp: number): void;
}

export interface ProjectSessionControllerCallbacks {
  onSave(thumbnail: string, canvasData: string): void;
  onLoadError(error: Error): void;
  onLoadWarnings(warnings: CanvasDocumentWarning[]): void;
  onHistoryError(message: string | null): void;
}

export interface ProjectSessionRepository {
  getAllProjects(): Promise<Project[]>;
  getProjectById(projectId: string): Promise<Project | undefined>;
  saveProject(project: Project): Promise<string>;
  deleteProject(projectId: string): Promise<void>;
  saveCanvasState(
    projectId: string,
    canvasData: string,
    thumbnail: string | undefined,
    updatedAt: number,
  ): Promise<Project | null>;
}

export interface ProjectSessionCoordinatorOptions {
  controllerRef: SessionControllerRef<ProjectSessionController>;
  store: ProjectSessionStore;
  repository: ProjectSessionRepository;
  createController(
    project: Project,
    callbacks: ProjectSessionControllerCallbacks,
  ): ProjectSessionController;
  createSeedProject(): Project;
  seedProjectId: string;
  seedTemplateVersion: number;
  downloadRecovery(project: Project): void;
  setIsSaving(isSaving: boolean): void;
  now?: () => number;
  schedule?: (callback: () => void, delay: number) => ReturnType<typeof setTimeout>;
  cancelSchedule?: (timer: ReturnType<typeof setTimeout>) => void;
}

export interface UseProjectSessionOptions {
  canvasId: string;
  containerId: string;
}

export interface ProjectSession {
  controllerRef: SessionControllerRef<CanvasController>;
  isSaving: boolean;
  loadProject(projectId: string): Promise<SessionActionResult>;
  deleteProject(projectId: string): Promise<SessionActionResult>;
  resetToProjects(): void;
  replaceCorruptDocumentWithBlank(): Promise<SessionActionResult>;
  deleteCorruptProject(): Promise<SessionActionResult>;
  leaveCorruptProject(): void;
  downloadCorruptProjectData(): SessionActionResult;
}
