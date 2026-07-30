import { describe, expect, it } from "vitest";
import { CanvasViewportController } from "./CanvasViewportController";

function createCanvas(width: number, height: number) {
  let zoom = 1;
  const canvas = {
    viewportTransform: [1, 0, 0, 1, 0, 0],
    getWidth: () => width,
    getHeight: () => height,
    getZoom: () => zoom,
    setViewportTransform: (transform: number[]) => {
      canvas.viewportTransform = transform;
      zoom = transform[0];
    },
    zoomToPoint: (_point: unknown, nextZoom: number) => {
      canvas.viewportTransform[0] = nextZoom;
      canvas.viewportTransform[3] = nextZoom;
      zoom = nextZoom;
    },
    requestRenderAll: () => undefined,
  };

  return canvas;
}

describe("CanvasViewportController", () => {
  it("fits the document inside the open-sidebar reference area while the canvas remains full-width", () => {
    const canvas = createCanvas(1600, 1000);
    let fitZoom = 0;
    const viewport = new CanvasViewportController({
      canvas: canvas as never,
      getDocumentSize: () => ({ width: 800, height: 600 }),
      leftInset: 320,
      onFitZoomChange: (zoom) => { fitZoom = zoom; },
    });

    const zoom = viewport.zoomToFit();

    // This matches fitting into a 1280px-wide viewport that begins at x=320.
    expect(zoom).toBeCloseTo(1.45);
    expect(fitZoom).toBeCloseTo(1.45);
    expect(canvas.viewportTransform).toEqual([1.45, 0, 0, 1.45, 380, 65]);

    expect(viewport.zoomIn()).toBeCloseTo(1.595);
  });
});
