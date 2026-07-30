import { beforeEach, describe, expect, it, vi } from "vitest";

const fabricMock = vi.hoisted(() => {
  const instances: Array<{
    element: unknown;
    options: Record<string, unknown>;
    objects: Array<Record<string, unknown>>;
    viewportTransforms: number[][];
    dataUrlOptions: Array<Record<string, unknown>>;
    svgOptions: Array<Record<string, unknown>>;
    add: ReturnType<typeof vi.fn>;
    setViewportTransform: ReturnType<typeof vi.fn>;
    renderAll: ReturnType<typeof vi.fn>;
    dispose: ReturnType<typeof vi.fn>;
    toDataURL: ReturnType<typeof vi.fn>;
    toSVG: ReturnType<typeof vi.fn>;
  }> = [];

  class StaticCanvas {
    public objects: Array<Record<string, unknown>> = [];
    public viewportTransforms: number[][] = [];
    public dataUrlOptions: Array<Record<string, unknown>> = [];
    public svgOptions: Array<Record<string, unknown>> = [];
    public add = vi.fn((...objects: Array<Record<string, unknown>>) => {
      this.objects.push(...objects);
    });
    public setViewportTransform = vi.fn((viewportTransform: number[]) => {
      this.viewportTransforms.push(viewportTransform);
    });
    public renderAll = vi.fn();
    public dispose = vi.fn();
    public toDataURL = vi.fn((options: Record<string, unknown>) => {
      this.dataUrlOptions.push(options);
      return "data:image/png;base64,export";
    });
    public toSVG = vi.fn((options: Record<string, unknown>) => {
      this.svgOptions.push(options);
      return "<svg />";
    });

    public constructor(
      public element: unknown,
      public options: Record<string, unknown>,
    ) {
      instances.push(this);
    }
  }

  return {
    Canvas: class Canvas {},
    StaticCanvas,
    instances,
  };
});

vi.mock("fabric", () => ({
  Canvas: fabricMock.Canvas,
  StaticCanvas: fabricMock.StaticCanvas,
}));

import { ExportCanvasService } from "./ExportCanvasService";

interface ShapeFixture {
  id: string;
  left: number;
  top: number;
  visible?: boolean;
  isArtboard?: boolean;
}

function createShape({ id, left, top, visible = true, isArtboard = false }: ShapeFixture) {
  const clone = {
    id,
    left,
    top,
    set: vi.fn(function set(properties: Record<string, unknown>) {
      Object.assign(this, properties);
    }),
    setCoords: vi.fn(),
  };

  return {
    id,
    left,
    top,
    visible,
    isArtboard,
    clone: vi.fn(async () => clone),
    cloneResult: clone,
  };
}

function createService({
  objects = [createShape({ id: "shape", left: 100, top: 200 })],
  documentWidth = 1200,
  documentHeight = 630,
  documentBackground = "#ffffff",
  documentOriginX = 0,
  documentOriginY = 0,
  viewportTransform = [1, 0, 0, 1, 0, 0],
}: {
  objects?: ReturnType<typeof createShape>[];
  documentWidth?: number;
  documentHeight?: number;
  documentBackground?: string;
  documentOriginX?: number;
  documentOriginY?: number;
  viewportTransform?: number[];
} = {}) {
  const sourceCanvas = {
    backgroundColor: "#202124",
    viewportTransform,
    getObjects: vi.fn(() => objects),
  };

  return {
    service: new ExportCanvasService({
      sourceCanvas: sourceCanvas as never,
      documentWidth,
      documentHeight,
      documentBackground,
      documentOriginX,
      documentOriginY,
    }),
    sourceCanvas,
  };
}

function latestExportCanvas() {
  const exportCanvas = fabricMock.instances.at(-1);
  if (!exportCanvas) {
    throw new Error("Expected an export canvas instance");
  }
  return exportCanvas;
}

describe("ExportCanvasService", () => {
  beforeEach(() => {
    fabricMock.instances.splice(0);
    vi.stubGlobal("document", {
      createElement: vi.fn(() => ({
        getContext: vi.fn(() => ({
          imageSmoothingEnabled: false,
          imageSmoothingQuality: "low",
        })),
      })),
    });
  });

  it("exports a 1x raster with the exact document dimensions", async () => {
    const { service } = createService();

    await service.exportRaster("png", 1);

    const exportCanvas = latestExportCanvas();
    expect(exportCanvas.options).toMatchObject({ width: 1200, height: 630 });
    expect(exportCanvas.toDataURL).toHaveBeenCalledWith({
      format: "png",
      quality: 1,
      multiplier: 1,
      left: 0,
      top: 0,
      width: 1200,
      height: 630,
      enableRetinaScaling: false,
    });
  });

  it("uses an identity viewport and ignores editor pan and zoom", async () => {
    const shape = createShape({ id: "shape", left: 140, top: 90 });
    const { service, sourceCanvas } = createService({
      objects: [shape],
      documentOriginX: 100,
      documentOriginY: 50,
      viewportTransform: [2.5, 0, 0, 2.5, 480, -320],
    });

    await service.exportRaster("png", 1);

    const exportCanvas = latestExportCanvas();
    expect(sourceCanvas.viewportTransform).toEqual([2.5, 0, 0, 2.5, 480, -320]);
    expect(exportCanvas.viewportTransforms).toEqual([[1, 0, 0, 1, 0, 0]]);
    expect(shape.cloneResult).toMatchObject({ left: 40, top: 40 });
  });

  it("normalizes objects at each document edge relative to the document origin", async () => {
    const edgeShapes = [
      createShape({ id: "left", left: 100, top: 300 }),
      createShape({ id: "right", left: 1300, top: 300 }),
      createShape({ id: "top", left: 700, top: 200 }),
      createShape({ id: "bottom", left: 700, top: 830 }),
    ];
    const { service } = createService({
      objects: edgeShapes,
      documentOriginX: 100,
      documentOriginY: 200,
    });

    await service.exportRaster("png", 1);

    expect(edgeShapes.map(({ cloneResult }) => ({
      id: cloneResult.id,
      left: cloneResult.left,
      top: cloneResult.top,
    }))).toEqual([
      { id: "left", left: 0, top: 100 },
      { id: "right", left: 1200, top: 100 },
      { id: "top", left: 600, top: 0 },
      { id: "bottom", left: 600, top: 630 },
    ]);
  });

  it("excludes hidden and workspace-only objects while retaining document objects", async () => {
    const visible = createShape({ id: "visible", left: 20, top: 20 });
    const hidden = createShape({ id: "hidden", left: 30, top: 30, visible: false });
    const artboard = createShape({ id: "artboard", left: 0, top: 0, isArtboard: true });
    const { service } = createService({ objects: [visible, hidden, artboard] });

    await service.exportRaster("png", 1);

    expect(latestExportCanvas().objects.map((object) => object.id)).toEqual(["visible"]);
    expect(hidden.clone).not.toHaveBeenCalled();
    expect(artboard.clone).not.toHaveBeenCalled();
  });

  it("applies the document background without copying the workspace background", async () => {
    const { service, sourceCanvas } = createService({ documentBackground: "#db2777" });

    await service.exportRaster("png", 1);

    expect(sourceCanvas.backgroundColor).toBe("#202124");
    expect(latestExportCanvas().options.backgroundColor).toBe("#db2777");
  });

  it("keeps partially out-of-bounds objects and crops the raster export to document bounds", async () => {
    const partial = createShape({ id: "partial", left: 80, top: 180 });
    const { service } = createService({
      objects: [partial],
      documentOriginX: 100,
      documentOriginY: 200,
    });

    await service.exportRaster("png", 1);

    expect(partial.cloneResult).toMatchObject({ left: -20, top: -20 });
    expect(latestExportCanvas().toDataURL).toHaveBeenCalledWith(expect.objectContaining({
      left: 0,
      top: 0,
      width: 1200,
      height: 630,
    }));
  });

  it("uses exact document bounds and matching filtered composition for SVG and raster exports", async () => {
    const visible = createShape({ id: "visible", left: 10, top: 20 });
    const hidden = createShape({ id: "hidden", left: 30, top: 40, visible: false });
    const artboard = createShape({ id: "artboard", left: 0, top: 0, isArtboard: true });
    const { service } = createService({ objects: [visible, hidden, artboard] });

    await service.exportRaster("png", 1);
    await service.exportSvg();

    const [rasterCanvas, svgCanvas] = fabricMock.instances;
    expect(rasterCanvas.objects.map((object) => object.id)).toEqual(["visible"]);
    expect(svgCanvas.objects.map((object) => object.id)).toEqual(["visible"]);
    expect(svgCanvas.toSVG).toHaveBeenCalledWith({
      width: "1200",
      height: "630",
      viewBox: { x: 0, y: 0, width: 1200, height: 630 },
    });
  });

  it("delegates thumbnails to raster export with a document-relative scale", async () => {
    const { service } = createService({ documentWidth: 1200, documentHeight: 630 });
    const exportRaster = vi.spyOn(service, "exportRaster").mockResolvedValue("thumbnail-data");

    await expect(service.createThumbnail(320)).resolves.toBe("thumbnail-data");
    expect(exportRaster).toHaveBeenCalledWith("png", 320 / 1200);
  });
});
