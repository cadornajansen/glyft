import { describe, expect, it, vi } from "vitest";
import { ProjectSessionCoordinator } from "./ProjectSessionCoordinator";
import type {
  ProjectSessionController,
  ProjectSessionControllerCallbacks,
  ProjectSessionStore,
} from "./projectSessionTypes";
import type { Project } from "../../../types";

const documentData = JSON.stringify({ templateVersion: 1, objects: [] });

function makeProject(id: string): Project {
  return { id, name: id, width: 1200, height: 630, canvasData: documentData, createdAt: 1, updatedAt: 1 };
}

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolvePromise) => { resolve = resolvePromise; });
  return { promise, resolve };
}

function makeController(readyPromise = Promise.resolve()): ProjectSessionController {
  return {
    readyPromise,
    dispose: vi.fn(),
    zoomToFit: vi.fn(),
    saveToHistory: vi.fn(),
    triggerAutosave: vi.fn().mockResolvedValue(undefined),
  };
}

function createTestSession(
  initialProjects: Project[] = [makeProject("a")],
  firstReadyPromise?: Promise<void>,
) {
  const projects = [...initialProjects];
  let currentProject: Project | null = null;
  let currentProjectId: string | null = null;
  let canvasLoadError: string | null = null;
  const warnings: unknown[][] = [];
  const historyErrors: Array<string | null> = [];
  const callbacks: ProjectSessionControllerCallbacks[] = [];
  const controllers: ProjectSessionController[] = [];
  const scheduled: Array<() => void> = [];
  const cancelled: unknown[] = [];
  const downloads: Project[] = [];
  const controllerRef: { current: ProjectSessionController | null } = { current: null };
  const store: ProjectSessionStore = {
    getCurrentProjectId: () => currentProjectId,
    getCurrentProject: () => currentProject,
    setCurrentProjectId: (value) => { currentProjectId = value; },
    setCurrentProject: (value) => { currentProject = value; },
    resetEditorSession: vi.fn(),
    setCanvasLoadError: (value) => { canvasLoadError = value; },
    getCanvasLoadError: () => canvasLoadError,
    setCanvasLoadWarnings: (value) => { warnings.push(value); },
    setHistoryError: (value) => { historyErrors.push(value); },
    notifyAutosaved: vi.fn(),
  };
  const repository = {
    getAllProjects: vi.fn(async () => [...projects]),
    getProjectById: vi.fn(async (id: string) => projects.find((entry) => entry.id === id)),
    saveProject: vi.fn(async (value: Project) => { projects.push(value); return value.id; }),
    deleteProject: vi.fn(async (id: string) => {
      const index = projects.findIndex((entry) => entry.id === id);
      if (index >= 0) projects.splice(index, 1);
    }),
    saveCanvasState: vi.fn(async (id: string, canvasData: string, thumbnail: string | undefined, updatedAt: number) => {
      const existing = projects.find((entry) => entry.id === id);
      return existing ? { ...existing, canvasData, thumbnail, updatedAt } : null;
    }),
  };
  const coordinator = new ProjectSessionCoordinator({
    controllerRef,
    store,
    repository,
    createController: vi.fn((_project: Project, callbackSet: ProjectSessionControllerCallbacks) => {
      callbacks.push(callbackSet);
      const controller = makeController(controllers.length === 0 && firstReadyPromise ? firstReadyPromise : Promise.resolve());
      controllers.push(controller);
      return controller;
    }),
    createSeedProject: () => makeProject("seed"),
    seedProjectId: "seed",
    seedTemplateVersion: 1,
    downloadRecovery: (value) => downloads.push(value),
    setIsSaving: vi.fn(),
    now: () => 10,
    schedule: (callback) => { scheduled.push(callback); return callback as unknown as ReturnType<typeof setTimeout>; },
    cancelSchedule: (timer) => { cancelled.push(timer); },
  });
  return {
    coordinator, repository, controllerRef, callbacks, controllers, scheduled, cancelled, downloads, warnings, historyErrors,
    get currentProject() { return currentProject; },
    get canvasLoadError() { return canvasLoadError; },
  };
}

describe("ProjectSessionCoordinator", () => {
  it("seeds and activates exactly one project/controller", async () => {
    const test = createTestSession([]);
    await expect(test.coordinator.initialize()).resolves.toEqual({ status: "success" });
    expect(test.repository.saveProject).toHaveBeenCalledOnce();
    expect(test.controllers).toHaveLength(1);
    expect(test.currentProject?.id).toBe("seed");
  });

  it("activates only the latest rapid project load", async () => {
    const test = createTestSession([makeProject("a"), makeProject("b")]);
    const oldResult = createDeferred<Project | undefined>();
    const newResult = createDeferred<Project | undefined>();
    test.repository.getProjectById.mockImplementationOnce(() => oldResult.promise).mockImplementationOnce(() => newResult.promise);
    const oldLoad = test.coordinator.loadProject("a");
    const newLoad = test.coordinator.loadProject("b");
    newResult.resolve(makeProject("b"));
    await expect(newLoad).resolves.toEqual({ status: "success" });
    oldResult.resolve(makeProject("a"));
    await expect(oldLoad).resolves.toEqual({ status: "stale" });
    expect(test.currentProject?.id).toBe("b");
    expect(test.controllers).toHaveLength(1);
  });

  it("switching disposes the old controller and cancels its pending autosave", async () => {
    const test = createTestSession([makeProject("a"), makeProject("b")]);
    await test.coordinator.loadProject("a");
    test.callbacks[0].onSave("thumbnail", "canvas");
    await test.coordinator.loadProject("b");
    expect(test.controllers[0].dispose).toHaveBeenCalledOnce();
    expect(test.cancelled).toHaveLength(1);
  });

  it("does not persist an autosave emitted by a stale controller", async () => {
    const test = createTestSession([makeProject("a"), makeProject("b")]);
    await test.coordinator.loadProject("a");
    test.callbacks[0].onSave("thumbnail", "canvas");
    const staleSave = test.scheduled[0];
    await test.coordinator.loadProject("b");
    await staleSave();
    expect(test.repository.saveCanvasState).not.toHaveBeenCalled();
  });

  it("ignores stale controller warnings", async () => {
    const test = createTestSession([makeProject("a"), makeProject("b")]);
    await test.coordinator.loadProject("a");
    await test.coordinator.loadProject("b");
    test.callbacks[0].onLoadWarnings([{ code: "invalid-object", message: "bad", objectPath: "objects[0]" }]);
    expect(test.warnings).toEqual([[], []]);
  });

  it("ignores stale controller fatal errors", async () => {
    const test = createTestSession([makeProject("a"), makeProject("b")]);
    await test.coordinator.loadProject("a");
    await test.coordinator.loadProject("b");
    test.callbacks[0].onLoadError(new Error("old"));
    expect(test.canvasLoadError).toBeNull();
  });

  it("ignores stale controller history errors", async () => {
    const test = createTestSession([makeProject("a"), makeProject("b")]);
    await test.coordinator.loadProject("a");
    await test.coordinator.loadProject("b");
    test.callbacks[0].onHistoryError("old");
    expect(test.historyErrors).toEqual([null, null]);
  });

  it("reloads the prior active project when deletion fails", async () => {
    const test = createTestSession();
    await test.coordinator.loadProject("a");
    test.repository.deleteProject.mockRejectedValueOnce(new Error("delete failed"));
    await expect(test.coordinator.deleteProject("a")).resolves.toMatchObject({ status: "failed" });
    expect(test.currentProject?.id).toBe("a");
    expect(test.controllers).toHaveLength(2);
  });

  it("replaces a corrupted document with a blank canvas through the controller", async () => {
    const test = createTestSession();
    await test.coordinator.loadProject("a");
    test.callbacks[0].onLoadError(new Error("corrupt"));
    await expect(test.coordinator.replaceCorruptDocumentWithBlank()).resolves.toEqual({ status: "success" });
    expect(test.controllers[0].saveToHistory).toHaveBeenCalledOnce();
    expect(test.controllers[0].triggerAutosave).toHaveBeenCalledOnce();
  });

  it("deletes a corrupted active project", async () => {
    const test = createTestSession();
    await test.coordinator.loadProject("a");
    test.callbacks[0].onLoadError(new Error("corrupt"));
    await expect(test.coordinator.deleteCorruptProject()).resolves.toEqual({ status: "success" });
    expect(test.currentProject).toBeNull();
  });

  it("leaves a corrupted project and returns to projects", async () => {
    const test = createTestSession();
    await test.coordinator.loadProject("a");
    test.callbacks[0].onLoadError(new Error("corrupt"));
    test.coordinator.leaveCorruptProject();
    expect(test.currentProject).toBeNull();
    expect(test.controllers[0].dispose).toHaveBeenCalledOnce();
  });

  it("downloads the untouched corrupted project record", async () => {
    const damaged = { ...makeProject("a"), canvasData: "{not-json" };
    const test = createTestSession([damaged]);
    await test.coordinator.loadProject("a");
    expect(test.coordinator.downloadCorruptProjectData()).toEqual({ status: "success" });
    expect(test.downloads).toEqual([damaged]);
  });

  it("returns stale when recovery completes after a project switch", async () => {
    const test = createTestSession([makeProject("a"), makeProject("b")]);
    await test.coordinator.loadProject("a");
    const autosave = createDeferred<void>();
    (test.controllers[0].triggerAutosave as ReturnType<typeof vi.fn>).mockReturnValueOnce(autosave.promise);
    const recovery = test.coordinator.replaceCorruptDocumentWithBlank();
    await test.coordinator.loadProject("b");
    autosave.resolve();
    await expect(recovery).resolves.toEqual({ status: "stale" });
  });

  it("does not zoom or save from a controller disposed during async initialization", async () => {
    const ready = createDeferred<void>();
    const test = createTestSession([makeProject("a"), makeProject("b")], ready.promise);
    const firstLoad = test.coordinator.loadProject("a");
    await firstLoad;
    const staleController = test.controllers[0];
    await test.coordinator.loadProject("b");
    ready.resolve();
    await Promise.resolve();
    test.callbacks[0].onSave("thumbnail", "stale");
    expect(staleController.zoomToFit).not.toHaveBeenCalled();
    expect(test.repository.saveCanvasState).not.toHaveBeenCalled();
  });
});
