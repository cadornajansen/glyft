import { describe, expect, it, vi } from "vitest";
import { CanvasController } from "./CanvasController";

function createRectangleTarget() {
  const rectangle: any = {
    type: "rect",
    width: 100,
    height: 80,
    scaleX: 2,
    scaleY: 0.5,
    rx: 20,
    ry: 20,
    cornerRadius: 20,
    set(values: Record<string, unknown>) { Object.assign(this, values); },
    getCenterPoint: () => ({ x: 100, y: 80 }),
    setPositionByOrigin: vi.fn(),
    setCoords: vi.fn(),
    toObject: vi.fn((properties: string[]) => ({
      type: "rect",
      width: rectangle.width,
      height: rectangle.height,
      scaleX: rectangle.scaleX,
      scaleY: rectangle.scaleY,
      rx: rectangle.rx,
      ry: rectangle.ry,
      cornerRadius: properties.includes("cornerRadius") ? rectangle.cornerRadius : undefined,
    })),
  };
  return rectangle;
}

describe("CanvasController rectangle handling", () => {
  it("creates rectangles with uniform strokes and a canonical corner radius", () => {
    const added: any[] = [];
    const controller = Object.create(CanvasController.prototype) as any;
    controller.canvas = {
      add: (object: unknown) => added.push(object),
      setActiveObject: vi.fn(),
      renderAll: vi.fn(),
    };
    controller.artboard = {};
    controller.saveToHistory = vi.fn();
    controller.triggerAutosave = vi.fn();

    controller.addRectangle();

    expect(added[0].strokeUniform).toBe(true);
    expect(added[0].cornerRadius).toBe(8);
  });

  it("serializes rectangles with normalized dimensions and cornerRadius", () => {
    const rectangle = createRectangleTarget();
    let serialized: any;
    const controller = Object.create(CanvasController.prototype) as any;
    rectangle.locked = true;
    controller.canvas = { getObjects: () => [rectangle] };
    controller.artboard = { fill: "#ffffff" };
    controller.documentTemplateVersion = 1;
    controller.services = {
      documents: { serialize: (document: unknown) => { serialized = document; return JSON.stringify(document); } },
    };

    controller.getCleanCanvasJSON();

    expect(serialized.objects[0]).toMatchObject({
      width: 200,
      height: 40,
      scaleX: 1,
      scaleY: 1,
      rx: 20,
      ry: 20,
      cornerRadius: 20,
    });
  });

  it("clamps a property-panel corner radius through the canonical rectangle value", () => {
    const rectangle = createRectangleTarget();
    rectangle.width = 100;
    rectangle.height = 40;
    rectangle.scaleX = 1;
    rectangle.scaleY = 1;
    const controller = Object.create(CanvasController.prototype) as any;
    controller.canvas = {
      getActiveObjects: () => [rectangle],
      renderAll: vi.fn(),
    };
    controller.updateZundandUI = vi.fn();
    controller.saveToHistory = vi.fn();
    controller.triggerAutosave = vi.fn();

    controller.setProperty("cornerRadius", 80);

    expect(rectangle.cornerRadius).toBe(20);
    expect(rectangle.rx).toBe(20);
    expect(rectangle.ry).toBe(20);
    expect(controller.saveToHistory).toHaveBeenCalledTimes(1);
  });

  it("commits one history entry after a completed rectangle resize", () => {
    const handlers: Record<string, (event: any) => void> = {};
    const rectangle = createRectangleTarget();
    const controller = Object.create(CanvasController.prototype) as any;
    controller.canvas = {
      on: (name: string, handler: (event: any) => void) => { handlers[name] = handler; },
      requestRenderAll: vi.fn(),
    };
    controller.services = { snapping: { reset: vi.fn() } };
    controller.updateZundandUI = vi.fn();
    controller.updateLayersList = vi.fn();
    controller.saveToHistory = vi.fn();
    controller.triggerAutosave = vi.fn();

    controller.setupEvents();
    handlers["object:scaling"]({ target: rectangle });
    handlers["object:modified"]({ target: rectangle });

    expect(controller.saveToHistory).toHaveBeenCalledTimes(1);
    expect(rectangle.scaleX).toBe(1);
    expect(rectangle.scaleY).toBe(1);
  });
});
