import { describe, expect, it } from "vitest";
import {
  CanvasHistoryManager,
  type CanvasRestoreResult,
} from "./CanvasHistoryManager";
import { CanvasController } from "./CanvasController";
import { CanvasDocumentSerializer } from "./CanvasDocumentSerializer";

const success = (): CanvasRestoreResult => ({ status: "success", warnings: [] });

function createHistory(
  restore: (snapshot: string) => Promise<CanvasRestoreResult> | CanvasRestoreResult,
) {
  const history = new CanvasHistoryManager({ restore });
  history.push("snapshot-a");
  history.push("snapshot-b");
  history.push("snapshot-c");
  return history;
}

function createRestoreController() {
  const objects: any[] = [];
  const artboard = {
    isArtboard: true,
    fill: "#111111",
    set: (properties: Record<string, unknown>) => Object.assign(artboard, properties),
  };
  const currentObject = { id: "current-object" };
  objects.push(artboard, currentObject);

  const controller = Object.create(CanvasController.prototype) as any;
  controller.disposed = false;
  controller.documentTemplateVersion = 7;
  controller.artboard = artboard;
  controller.canvas = {
    getObjects: () => objects,
    remove: (object: unknown) => {
      const index = objects.indexOf(object);
      if (index >= 0) objects.splice(index, 1);
    },
    add: (object: unknown) => objects.push(object),
    requestRenderAll: () => undefined,
    renderAll: () => undefined,
  };
  controller.services = {
    documents: new CanvasDocumentSerializer(),
    objects: {
      create: async (objectData: unknown) => ({ objectData }),
    },
  };
  controller.getCleanCanvasJSON = () =>
    JSON.stringify({
      version: 3,
      templateVersion: 7,
      background: "#111111",
      objects: [{ type: "rect", left: 1, top: 1, width: 10, height: 10 }],
    });
  controller.updateLayersList = () => undefined;
  controller.updateZundandUI = () => undefined;
  controller.enforceDocumentOrigin = () => undefined;

  return { controller, objects, artboard, currentObject };
}

describe("CanvasHistoryManager", () => {
  it("resets applying state and preserves both stacks after a failed undo", async () => {
    const history = createHistory(() => {
      throw new Error("unexpected restore failure");
    });
    const before = history.getSnapshotStacks();

    const result = await history.undo("snapshot-c");

    expect(result).toMatchObject({ status: "failed" });
    expect(history.isApplying).toBe(false);
    expect(history.getSnapshotStacks()).toEqual(before);
  });

  it("resets applying state and preserves both stacks after a failed redo", async () => {
    let shouldFail = false;
    const history = createHistory(() =>
      shouldFail ? { status: "failed", error: new Error("bad snapshot") } : success(),
    );

    await history.undo("snapshot-c");
    const before = history.getSnapshotStacks();
    shouldFail = true;
    const result = await history.redo("snapshot-b");

    expect(result).toMatchObject({ status: "failed" });
    expect(history.isApplying).toBe(false);
    expect(history.getSnapshotStacks()).toEqual(before);
  });

  it("allows a successful undo after an earlier failed undo", async () => {
    let shouldFail = true;
    const history = createHistory(() =>
      shouldFail ? { status: "failed", error: new Error("bad snapshot") } : success(),
    );

    await history.undo("snapshot-c");
    shouldFail = false;
    const result = await history.undo("snapshot-c");

    expect(result).toEqual(success());
    expect(history.getSnapshotStacks()).toEqual({
      undo: ["snapshot-a", "snapshot-b"],
      redo: ["snapshot-c"],
    });
  });

  it("allows a successful redo after an earlier failed redo", async () => {
    let shouldFail = false;
    const history = createHistory(() =>
      shouldFail ? { status: "failed", error: new Error("bad snapshot") } : success(),
    );

    await history.undo("snapshot-c");
    shouldFail = true;
    await history.redo("snapshot-b");
    shouldFail = false;
    const result = await history.redo("snapshot-b");

    expect(result).toEqual(success());
    expect(history.getSnapshotStacks().redo).toEqual([]);
  });

  it("leaves the current canvas model unchanged when a fatal snapshot fails", async () => {
    let canvasModel = "snapshot-b";
    const history = createHistory((snapshot) => {
      if (snapshot === "snapshot-c") {
        return { status: "failed", error: new Error("Canvas document must be an object.") };
      }
      canvasModel = snapshot;
      return success();
    });

    await history.undo("snapshot-c");
    const before = history.getSnapshotStacks();
    const result = await history.redo("snapshot-b");

    expect(result).toMatchObject({ status: "failed" });
    expect(canvasModel).toBe("snapshot-b");
    expect(history.getSnapshotStacks()).toEqual(before);
  });

  it("keeps a valid portion of a snapshot and returns validation warnings", async () => {
    const warnings = [
      {
        code: "unsupported-object-type" as const,
        message: "Unsupported object type: triangle.",
        objectPath: "objects[1]",
      },
    ];
    const history = createHistory(() => ({ status: "success", warnings }));

    const result = await history.undo("snapshot-c");

    expect(result).toEqual({ status: "success", warnings });
    expect(history.getSnapshotStacks().redo).toEqual(["snapshot-c"]);
  });

  it("does not create another history entry while restoration is active", async () => {
    let history: CanvasHistoryManager;
    history = createHistory(() => {
      history.push("unexpected-snapshot");
      return success();
    });

    await history.undo("snapshot-c");

    expect(history.getSnapshotStacks()).toEqual({
      undo: ["snapshot-a", "snapshot-b"],
      redo: ["snapshot-c"],
    });
  });

  it("treats controller disposal during restoration as an aborted operation", async () => {
    const history = createHistory(() => ({ status: "aborted" }));
    const before = history.getSnapshotStacks();

    const result = await history.undo("snapshot-c");

    expect(result).toEqual({ status: "aborted" });
    expect(history.isApplying).toBe(false);
    expect(history.getSnapshotStacks()).toEqual(before);
  });

  it("leaves the real canvas state unchanged when history snapshot validation fails", async () => {
    const { controller, objects, artboard, currentObject } = createRestoreController();

    const result = await controller.loadCanvasStateFromJSON("[]");

    expect(result).toMatchObject({ status: "failed" });
    expect(objects).toEqual([artboard, currentObject]);
    expect(artboard.fill).toBe("#111111");
    expect(controller.documentTemplateVersion).toBe(7);
  });

  it("returns validation warnings while loading the valid portion of a history snapshot", async () => {
    const { controller, objects } = createRestoreController();

    const result = await controller.loadCanvasStateFromJSON(
      JSON.stringify({
        version: 3,
        objects: [
          { type: "rect", left: 1, top: 1, width: 10, height: 10 },
          { type: "triangle" },
        ],
      }),
    );

    expect(result).toMatchObject({
      status: "success",
      warnings: [expect.objectContaining({ code: "unsupported-object-type" })],
    });
    expect(objects).toHaveLength(2);
  });

  it("returns aborted when the controller is disposed during object restoration", async () => {
    const { controller } = createRestoreController();
    controller.services.objects.create = async () => {
      controller.disposed = true;
      return { id: "late-object" };
    };

    const result = await controller.loadCanvasStateFromJSON(
      JSON.stringify({
        version: 3,
        objects: [{ type: "rect", left: 1, top: 1, width: 10, height: 10 }],
      }),
    );

    expect(result).toEqual({ status: "aborted" });
  });
});
