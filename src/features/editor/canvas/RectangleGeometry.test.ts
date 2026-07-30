import { describe, expect, it } from "vitest";
import {
  bakeRectangleScale,
  counterScaleRectangleRadius,
  getCanonicalCornerRadius,
  isCanvasRectangle,
  isEditableRectangle,
} from "./RectangleGeometry";

function createRectangle(properties: Record<string, unknown> = {}) {
  const center = { x: 120, y: 80 };
  const rectangle: any = {
    type: "rect",
    width: 100,
    height: 80,
    scaleX: 1,
    scaleY: 1,
    rx: 12,
    ry: 12,
    flipX: false,
    flipY: false,
    set(values: Record<string, unknown>) {
      Object.assign(this, values);
    },
    getCenterPoint: () => center,
    setPositionByOrigin: (position: unknown, originX: string, originY: string) => {
      rectangle.restoredPosition = { position, originX, originY };
    },
    setCoords: () => { rectangle.coordsUpdated = true; },
    ...properties,
  };
  return rectangle;
}

describe("RectangleGeometry", () => {
  it("uses the smaller non-negative legacy radius when rx and ry differ", () => {
    expect(getCanonicalCornerRadius(createRectangle({ rx: 18, ry: 24 }))).toBe(18);
  });

  it("keeps the visible radius fixed during horizontal scaling", () => {
    const rectangle = createRectangle({ cornerRadius: 20, scaleX: 2, scaleY: 1 });

    counterScaleRectangleRadius(rectangle);

    expect(rectangle.rx).toBe(10);
    expect(rectangle.ry).toBe(20);
    expect(rectangle.rx * rectangle.scaleX).toBe(20);
    expect(rectangle.strokeUniform).toBe(true);
  });

  it("keeps the visible radius fixed during vertical and non-uniform scaling", () => {
    const rectangle = createRectangle({ cornerRadius: 40, scaleX: 2, scaleY: 0.5 });

    counterScaleRectangleRadius(rectangle);

    expect(rectangle.cornerRadius).toBe(20);
    expect(rectangle.rx * rectangle.scaleX).toBe(20);
    expect(rectangle.ry * rectangle.scaleY).toBe(20);
  });

  it("bakes dimensions, clamps the radius, resets scale, and preserves center", () => {
    const rectangle = createRectangle({
      cornerRadius: 50,
      width: 100,
      height: 80,
      scaleX: 2,
      scaleY: 0.5,
    });

    bakeRectangleScale(rectangle);

    expect(rectangle).toMatchObject({
      width: 200,
      height: 40,
      scaleX: 1,
      scaleY: 1,
      cornerRadius: 20,
      rx: 20,
      ry: 20,
      strokeUniform: true,
    });
    expect(rectangle.restoredPosition).toEqual({
      position: { x: 120, y: 80 },
      originX: "center",
      originY: "center",
    });
    expect(rectangle.coordsUpdated).toBe(true);
  });

  it("preserves flips represented by negative scale", () => {
    const rectangle = createRectangle({ scaleX: -2, scaleY: -0.5 });

    bakeRectangleScale(rectangle);

    expect(rectangle.flipX).toBe(true);
    expect(rectangle.flipY).toBe(true);
  });

  it("does not classify circles or the artboard as editable rectangles", () => {
    expect(isEditableRectangle(createRectangle({ type: "circle" }) as never)).toBe(false);
    expect(isEditableRectangle(createRectangle({ isArtboard: true }) as never)).toBe(false);
    expect(isCanvasRectangle(createRectangle({ locked: true }) as never)).toBe(true);
    expect(isEditableRectangle(createRectangle({ locked: true }) as never)).toBe(false);
  });
});
