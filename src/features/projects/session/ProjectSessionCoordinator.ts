import type {
  ProjectSessionController,
  ProjectSessionControllerCallbacks,
  ProjectSessionCoordinatorOptions,
  SessionActionResult,
} from "./projectSessionTypes";
import type { Project } from "../../../types";

const AUTOSAVE_DELAY_MS = 1200;

export class ProjectSessionCoordinator {
  private generation = 0;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  public constructor(private readonly options: ProjectSessionCoordinatorOptions) {}

  public async initialize(): Promise<SessionActionResult> {
    const generation = this.beginRequest();

    try {
      const seedProject = this.options.createSeedProject();
      let projects = await this.options.repository.getAllProjects();
      if (!this.isCurrentGeneration(generation)) return { status: "stale" };

      const existingSeed = projects.find((project) => project.id === this.options.seedProjectId);
      if (existingSeed && this.needsSeedRepair(existingSeed)) {
        await this.options.repository.saveProject({
          ...existingSeed,
          width: seedProject.width,
          height: seedProject.height,
          canvasData: seedProject.canvasData,
          updatedAt: this.now(),
        });
        if (!this.isCurrentGeneration(generation)) return { status: "stale" };
        projects = await this.options.repository.getAllProjects();
        if (!this.isCurrentGeneration(generation)) return { status: "stale" };
      }

      const project = projects[0] ?? seedProject;
      if (projects.length === 0) {
        await this.options.repository.saveProject(seedProject);
        if (!this.isCurrentGeneration(generation)) return { status: "stale" };
      }

      return this.activateProject(project, generation);
    } catch (error) {
      return this.failed(error);
    }
  }

  public async loadProject(projectId: string): Promise<SessionActionResult> {
    const generation = this.beginRequest();

    try {
      const project = await this.options.repository.getProjectById(projectId);
      if (!this.isCurrentGeneration(generation)) return { status: "stale" };
      if (!project) return { status: "success" };
      return this.activateProject(project, generation);
    } catch (error) {
      return this.failed(error);
    }
  }

  public resetToProjects(): void {
    this.beginRequest();
    this.disposeCurrentController();
    this.options.store.setCurrentProjectId(null);
    this.options.store.setCurrentProject(null);
  }

  public async deleteProject(projectId: string): Promise<SessionActionResult> {
    if (this.options.store.getCurrentProjectId() !== projectId) {
      try {
        await this.options.repository.deleteProject(projectId);
        return { status: "success" };
      } catch (error) {
        return this.failed(error);
      }
    }

    const activeProjectSnapshot = this.options.store.getCurrentProject();
    const generation = this.beginRequest();
    this.disposeCurrentController();

    try {
      await this.options.repository.deleteProject(projectId);
      if (!this.isCurrentGeneration(generation)) return { status: "stale" };

      const nextProject = (await this.options.repository.getAllProjects())[0] ?? null;
      if (!this.isCurrentGeneration(generation)) return { status: "stale" };

      if (nextProject) return this.activateProject(nextProject, generation);

      this.options.store.setCurrentProjectId(null);
      this.options.store.setCurrentProject(null);
      return { status: "success" };
    } catch (error) {
      if (!this.isCurrentGeneration(generation)) return { status: "stale" };

      if (activeProjectSnapshot) {
        this.options.store.setCurrentProjectId(activeProjectSnapshot.id);
        this.options.store.setCurrentProject(activeProjectSnapshot);
        const restored = await this.activateProject(activeProjectSnapshot, generation);
        return restored.status === "failed" ? restored : this.failed(error);
      }

      return this.failed(error);
    }
  }

  public async replaceCorruptDocumentWithBlank(): Promise<SessionActionResult> {
    const controller = this.options.controllerRef.current;
    const generation = this.generation;
    const projectId = this.options.store.getCurrentProjectId();
    if (!controller || !projectId) return { status: "stale" };

    this.options.store.setCanvasLoadError(null);
    controller.saveToHistory();
    await controller.triggerAutosave();

    return this.isCurrentController(generation, projectId, controller)
      ? { status: "success" }
      : { status: "stale" };
  }

  public async deleteCorruptProject(): Promise<SessionActionResult> {
    const projectId = this.options.store.getCurrentProjectId();
    if (!projectId) return { status: "stale" };

    const result = await this.deleteProject(projectId);
    if (result.status === "success") this.options.store.setCanvasLoadError(null);
    return result;
  }

  public leaveCorruptProject(): void {
    this.options.store.setCanvasLoadError(null);
    this.resetToProjects();
  }

  public downloadCorruptProjectData(): SessionActionResult {
    const project = this.options.store.getCurrentProject();
    if (!project) return { status: "stale" };
    this.options.downloadRecovery(project);
    return { status: "success" };
  }

  private async activateProject(project: Project, generation: number): Promise<SessionActionResult> {
    if (!this.isCurrentGeneration(generation)) return { status: "stale" };

    this.disposeCurrentController();
    if (!this.isCurrentGeneration(generation)) return { status: "stale" };

    this.options.store.setCanvasLoadError(null);
    this.options.store.setCanvasLoadWarnings([]);
    this.options.store.setHistoryError(null);
    this.options.store.setCurrentProjectId(project.id);
    this.options.store.setCurrentProject(project);

    let controller: ProjectSessionController | null = null;
    const callbacks: ProjectSessionControllerCallbacks = {
      onSave: (thumbnail, canvasData) => {
        if (controller) this.queueAutosave(generation, project.id, controller, thumbnail, canvasData);
      },
      onLoadError: (error) => {
        if (controller && this.isCurrentController(generation, project.id, controller)) {
          this.options.store.setCanvasLoadError(error.message);
        }
      },
      onLoadWarnings: (warnings) => {
        if (controller && this.isCurrentController(generation, project.id, controller)) {
          this.options.store.setCanvasLoadWarnings(warnings);
        }
      },
      onHistoryError: (message) => {
        if (controller && this.isCurrentController(generation, project.id, controller)) {
          this.options.store.setHistoryError(message);
        }
      },
    };

    try {
      controller = this.options.createController(project, callbacks);
      if (!this.isCurrentGeneration(generation)) {
        controller.dispose();
        return { status: "stale" };
      }
      this.options.controllerRef.current = controller;

      void controller.readyPromise.then(() => {
        if (this.isCurrentController(generation, project.id, controller!)) {
          controller?.zoomToFit();
        }
      });
      return { status: "success" };
    } catch (error) {
      return this.failed(error);
    }
  }

  private queueAutosave(
    generation: number,
    projectId: string,
    controller: ProjectSessionController,
    thumbnail: string,
    canvasData: string,
  ): void {
    if (!this.isCurrentController(generation, projectId, controller)) return;

    this.options.setIsSaving(true);
    this.clearPendingSave();
    this.saveTimer = this.schedule(async () => {
      this.saveTimer = null;
      if (!this.isCurrentController(generation, projectId, controller)) return;

      const currentProject = this.options.store.getCurrentProject();
      if (this.options.store.getCurrentProjectId() !== projectId || currentProject?.id !== projectId) {
        return;
      }
      if (this.options.store.getCanvasLoadError()) {
        this.options.setIsSaving(false);
        return;
      }

      try {
        const updatedProject = await this.options.repository.saveCanvasState(
          projectId,
          canvasData,
          thumbnail,
          this.now(),
        );
        if (!updatedProject || !this.isCurrentController(generation, projectId, controller)) {
          return;
        }
        if (this.options.store.getCurrentProjectId() === projectId) {
          this.options.store.setCurrentProject(updatedProject);
          this.options.store.notifyAutosaved(this.now());
        }
      } finally {
        if (this.isCurrentController(generation, projectId, controller)) {
          this.options.setIsSaving(false);
        }
      }
    }, AUTOSAVE_DELAY_MS);
  }

  private beginRequest(): number {
    this.generation += 1;
    this.clearPendingSave();
    return this.generation;
  }

  private disposeCurrentController(): void {
    this.clearPendingSave();
    this.options.controllerRef.current?.dispose();
    this.options.controllerRef.current = null;
    this.options.setIsSaving(false);
    this.options.store.resetEditorSession();
  }

  private clearPendingSave(): void {
    if (this.saveTimer) this.cancelSchedule(this.saveTimer);
    this.saveTimer = null;
  }

  private isCurrentGeneration(generation: number): boolean {
    return generation === this.generation;
  }

  private isCurrentController(
    generation: number,
    projectId: string,
    controller: ProjectSessionController,
  ): boolean {
    return this.isCurrentGeneration(generation)
      && this.options.controllerRef.current === controller
      && this.options.store.getCurrentProjectId() === projectId;
  }

  private needsSeedRepair(project: Project): boolean {
    try {
      const document = JSON.parse(project.canvasData) as { templateVersion?: unknown };
      return typeof document.templateVersion !== "number"
        || document.templateVersion < this.options.seedTemplateVersion;
    } catch {
      return true;
    }
  }

  private now(): number {
    return this.options.now?.() ?? Date.now();
  }

  private schedule(callback: () => void, delay: number): ReturnType<typeof setTimeout> {
    const schedule = this.options.schedule ?? ((scheduledCallback: () => void, scheduledDelay: number) =>
      window.setTimeout(scheduledCallback, scheduledDelay) as unknown as ReturnType<typeof setTimeout>);
    return schedule(callback, delay);
  }

  private cancelSchedule(timer: ReturnType<typeof setTimeout>): void {
    (this.options.cancelSchedule ?? window.clearTimeout)(timer);
  }

  private failed(error: unknown): SessionActionResult {
    return { status: "failed", error: error instanceof Error ? error : new Error(String(error)) };
  }
}
